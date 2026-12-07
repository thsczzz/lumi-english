-- =====================================================================
-- Lumi English: schema principal
-- Convenções:
--  * Tabelas privadas do usuário têm user_id e RLS "dono lê".
--  * Escritas sensíveis (XP, notas, checkpoints) são feitas pelo servidor
--    com a service-role key; o usuário não tem policy de escrita nelas.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
create type public.cefr_level as enum ('A1','A2','B1','B2','C1','C2');
create type public.content_kind as enum ('movie','series','episode','short');
create type public.skill as enum ('vocabulary','listening','grammar','interpretation','expressions');
create type public.activity_status as enum ('pending','generating','ready','failed','completed','skipped');

-- ---------- Configurações gerais (chave/valor) ----------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

-- ---------- Perfis ----------
create table public.users_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  avatar_url text,
  cefr_level public.cefr_level,
  onboarding_completed boolean not null default false,
  is_admin boolean not null default false,
  daily_goal_minutes int not null default 10 check (daily_goal_minutes between 5 and 120),
  preferences jsonb not null default '{"subtitles":"en","autoPause":true,"explanations":"pt","focusSkills":[]}'::jsonb,
  timezone text not null default 'America/Sao_Paulo',
  xp int not null default 0,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  last_study_date date,
  level_suggestion public.cefr_level,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Histórico de nível (teste de nivelamento, ajustes adaptativos, manual)
create table public.user_levels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  level public.cefr_level not null,
  source text not null check (source in ('placement','self','adaptive','admin')),
  score numeric,
  details jsonb,
  created_at timestamptz not null default now()
);
create index on public.user_levels (user_id, created_at desc);

-- ---------- Catálogo ----------
create table public.video_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  description text not null default '',
  kind public.content_kind not null default 'movie',
  category_id uuid references public.video_categories(id) on delete set null,
  cefr_level public.cefr_level not null default 'B1',
  difficulty smallint not null default 3 check (difficulty between 1 and 5),
  duration_seconds int not null default 0 check (duration_seconds >= 0),
  release_year int,
  cover_url text,
  video_url text,               -- fonte principal (ex.: WebM)
  video_url_fallback text,      -- fonte alternativa (ex.: MP4/MOV p/ Safari antigo)
  audio_language text not null default 'en',
  -- Origem, licença e autorização de exibição (obrigatórios para publicar)
  source_name text not null default '',
  source_url text not null default '',
  license text not null default '',
  license_url text,
  attribution text,
  authorization_notes text,
  is_demo boolean not null default true,
  is_published boolean not null default false,
  is_premium boolean not null default false,
  search tsvector generated always as (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint publish_requires_license check (
    not is_published or (license <> '' and source_url <> '' and video_url is not null)
  )
);
create index on public.videos (is_published, cefr_level);
create index on public.videos (category_id);
create index videos_search_idx on public.videos using gin (search);

-- Séries → episódios (cada episódio é um registro em videos com kind='episode')
create table public.video_episodes (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.videos(id) on delete cascade,
  episode_id uuid not null unique references public.videos(id) on delete cascade,
  season int not null default 1,
  episode_number int not null,
  unique (series_id, season, episode_number)
);

create table public.subtitles (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  language text not null,               -- 'en', 'pt'...
  label text not null,
  source_url text,
  content_vtt text not null,            -- WebVTT normalizado
  cues jsonb not null default '[]'::jsonb, -- [{s,e,t}] para extrair transcrição por trecho
  cue_count int not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (video_id, language)
);

-- ---------- Visualização ----------
create table public.viewing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  last_seq int not null default 0,
  credited_seconds numeric(10,2) not null default 0,
  rejected_seconds numeric(10,2) not null default 0,
  ended_at timestamptz
);
create index on public.viewing_sessions (user_id, started_at desc);

create table public.viewing_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  position_seconds numeric(10,2) not null default 0,
  total_credited_seconds numeric(10,2) not null default 0,
  credited_since_checkpoint numeric(10,2) not null default 0,
  segment_ranges jsonb not null default '[]'::jsonb,   -- trechos assistidos desde o último checkpoint
  checkpoints_reached int not null default 0,
  completed boolean not null default false,
  last_watched_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create index on public.viewing_progress (user_id, last_watched_at desc);

-- ---------- Atividades e perguntas ----------
create table public.learning_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  checkpoint_index int not null,
  segment_ranges jsonb not null,
  segment_start numeric(10,2) not null,
  segment_end numeric(10,2) not null,
  resume_position numeric(10,2) not null,
  transcript_excerpt text not null default '',
  status public.activity_status not null default 'pending',
  generation_started_at timestamptz,
  generation_attempts int not null default 0,
  error_message text,
  question_count int not null default 0,
  correct_count int not null default 0,
  xp_awarded int not null default 0,
  feedback jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, video_id, checkpoint_index)   -- idempotência do checkpoint
);
create index on public.learning_activities (user_id, created_at desc);

-- Perguntas: o gabarito NÃO é exposto via API pública (sem policy de select);
-- o servidor entrega o enunciado e só revela a correção após a resposta.
create table public.generated_questions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.learning_activities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position int not null,
  skill public.skill not null,
  prompt text not null,
  quote text,
  quote_time numeric(10,2),
  options jsonb not null,
  correct_index int not null,
  explanation_pt text not null,
  structure_note text,
  examples jsonb not null default '[]'::jsonb,
  difficulty public.cefr_level,
  created_at timestamptz not null default now(),
  unique (activity_id, position)
);

create table public.user_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.generated_questions(id) on delete cascade,
  activity_id uuid not null references public.learning_activities(id) on delete cascade,
  skill public.skill not null,
  selected_index int not null,
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  unique (user_id, question_id)
);
create index on public.user_answers (user_id, answered_at desc);

-- Desempenho por habilidade (base da personalização)
create table public.user_skill_stats (
  user_id uuid not null references auth.users(id) on delete cascade,
  skill public.skill not null,
  attempts int not null default 0,
  correct int not null default 0,
  recent_accuracy numeric(5,4) not null default 0.5,  -- média móvel exponencial
  updated_at timestamptz not null default now(),
  primary key (user_id, skill)
);

-- ---------- Vocabulário ----------
create table public.saved_vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term text not null check (char_length(term) between 1 and 80),
  term_key text generated always as (lower(trim(term))) stored,
  translation text not null default '',
  context_meaning text not null default '',
  pronunciation text not null default '',
  example_en text not null default '',
  example_pt text not null default '',
  source_video_id uuid references public.videos(id) on delete set null,
  source_quote text,
  -- Revisão espaçada (SM-2)
  ease numeric(4,2) not null default 2.5,
  interval_days int not null default 0,
  repetitions int not null default 0,
  lapses int not null default 0,
  due_at timestamptz not null default now(),
  learned boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, term_key)
);
create index on public.saved_vocabulary (user_id, due_at);

create table public.vocabulary_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references public.saved_vocabulary(id) on delete cascade,
  grade smallint not null check (grade between 0 and 5),
  mode text not null default 'flashcard' check (mode in ('flashcard','quiz')),
  previous_interval int not null,
  new_interval int not null,
  reviewed_at timestamptz not null default now()
);
create index on public.vocabulary_reviews (user_id, reviewed_at desc);

-- Cache global do dicionário (economiza chamadas de IA)
create table public.dictionary_cache (
  cache_key text primary key,
  term text not null,
  result jsonb not null,
  hits int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Estatísticas diárias ----------
create table public.user_statistics (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  watch_seconds numeric(10,2) not null default 0,
  questions_answered int not null default 0,
  questions_correct int not null default 0,
  words_saved int not null default 0,
  reviews_done int not null default 0,
  xp int not null default 0,
  primary key (user_id, day)
);

-- ---------- Gamificação ----------
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  icon text not null default 'trophy',
  mascot text not null default 'wave',
  xp_reward int not null default 0,
  metric text not null,     -- videos_completed, words_saved, streak, questions_answered, days_active, activities_completed, reviews_done
  threshold int not null,
  sort_order int not null default 0
);

create table public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  seen boolean not null default false,
  primary key (user_id, achievement_id)
);

-- ---------- Planos, assinaturas e limites ----------
create table public.plans (
  id text primary key,          -- 'free', 'premium'
  name text not null,
  description text not null default '',
  price_cents int not null default 0,
  currency text not null default 'BRL',
  interval text not null default 'month',
  features jsonb not null default '{}'::jsonb,   -- flags: dictionary, chat, full_stats, premium_catalog
  catalog_limit int,            -- null = catálogo inteiro (exceto premium se a flag estiver desligada)
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table public.usage_limits (
  plan_id text not null references public.plans(id) on delete cascade,
  metric text not null,         -- ai_activities, dictionary_lookups, chat_messages
  daily_limit int,              -- null = ilimitado
  primary key (plan_id, metric)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  status text not null default 'active' check (status in ('active','trialing','past_due','canceled')),
  provider text not null default 'manual',   -- futuro: stripe, mercadopago
  provider_reference text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.usage_counters (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  metric text not null,
  count int not null default 0,
  primary key (user_id, day, metric)
);

-- ---------- IA: custo e uso ----------
create table public.ai_usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  feature text not null,       -- questions, dictionary, chat
  provider text not null,
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cost_usd numeric(12,6) not null default 0,
  latency_ms int,
  success boolean not null default true,
  error text,
  created_at timestamptz not null default now()
);
create index on public.ai_usage_log (created_at desc);
create index on public.ai_usage_log (user_id, created_at desc);

-- ---------- Conversação ----------
create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Nova conversa',
  scenario text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.chat_conversations (user_id, updated_at desc);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 8000),
  created_at timestamptz not null default now()
);
create index on public.chat_messages (conversation_id, created_at);

-- ---------- Rate limiting (janela fixa, funciona em serverless) ----------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

-- =====================================================================
-- Funções
-- =====================================================================

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.users_profiles where id = auth.uid()), false);
$$;

-- Cria perfil + assinatura gratuita quando um usuário se cadastra
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users_profiles (id, full_name)
  values (new.id, coalesce(left(new.raw_user_meta_data->>'full_name', 80), ''));
  insert into public.subscriptions (user_id, plan_id) values (new.id, 'free');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Consome uma unidade de uso de forma atômica. Retorna o novo total ou -1 se excedeu.
create or replace function public.consume_usage(p_user uuid, p_metric text, p_day date, p_limit int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.usage_counters (user_id, day, metric, count)
  values (p_user, p_day, p_metric, 1)
  on conflict (user_id, day, metric) do update set count = usage_counters.count + 1
  where p_limit is null or usage_counters.count < p_limit
  returning count into v;
  if v is null then return -1; end if;
  return v;
end $$;

create or replace function public.rate_limit_hit(p_key text, p_window_seconds int, p_max int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v int; w timestamptz;
begin
  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits (key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = rate_limits.hits + 1
  returning hits into v;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '1 day'; end if;
  return v <= p_max;
end $$;

-- Incrementa estatísticas diárias
create or replace function public.bump_daily_stats(
  p_user uuid, p_day date, p_watch numeric default 0, p_answered int default 0, p_correct int default 0,
  p_words int default 0, p_reviews int default 0, p_xp int default 0)
returns void language sql security definer set search_path = public as $$
  insert into public.user_statistics (user_id, day, watch_seconds, questions_answered, questions_correct, words_saved, reviews_done, xp)
  values (p_user, p_day, p_watch, p_answered, p_correct, p_words, p_reviews, p_xp)
  on conflict (user_id, day) do update set
    watch_seconds = user_statistics.watch_seconds + excluded.watch_seconds,
    questions_answered = user_statistics.questions_answered + excluded.questions_answered,
    questions_correct = user_statistics.questions_correct + excluded.questions_correct,
    words_saved = user_statistics.words_saved + excluded.words_saved,
    reviews_done = user_statistics.reviews_done + excluded.reviews_done,
    xp = user_statistics.xp + excluded.xp;
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger t_profiles_updated before update on public.users_profiles for each row execute function public.touch_updated_at();
create trigger t_videos_updated before update on public.videos for each row execute function public.touch_updated_at();
create trigger t_subs_updated before update on public.subscriptions for each row execute function public.touch_updated_at();

-- Impede que o próprio usuário altere campos protegidos do perfil via API pública
create or replace function public.protect_profile_fields()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := old.is_admin;
    new.xp := old.xp;
    new.current_streak := old.current_streak;
    new.longest_streak := old.longest_streak;
    new.last_study_date := old.last_study_date;
    new.cefr_level := old.cefr_level;
    new.level_suggestion := old.level_suggestion;
  end if;
  return new;
end $$;
create trigger t_protect_profile before update on public.users_profiles for each row execute function public.protect_profile_fields();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.app_settings enable row level security;
alter table public.users_profiles enable row level security;
alter table public.user_levels enable row level security;
alter table public.video_categories enable row level security;
alter table public.videos enable row level security;
alter table public.video_episodes enable row level security;
alter table public.subtitles enable row level security;
alter table public.viewing_sessions enable row level security;
alter table public.viewing_progress enable row level security;
alter table public.learning_activities enable row level security;
alter table public.generated_questions enable row level security;
alter table public.user_answers enable row level security;
alter table public.user_skill_stats enable row level security;
alter table public.saved_vocabulary enable row level security;
alter table public.vocabulary_reviews enable row level security;
alter table public.dictionary_cache enable row level security;
alter table public.user_statistics enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.plans enable row level security;
alter table public.usage_limits enable row level security;
alter table public.subscriptions enable row level security;
alter table public.usage_counters enable row level security;
alter table public.ai_usage_log enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.rate_limits enable row level security;

-- Leitura pública (conteúdo publicado e tabelas de referência)
create policy "categorias visíveis" on public.video_categories for select using (true);
create policy "vídeos publicados visíveis" on public.videos for select using (is_published or public.is_admin());
create policy "episódios visíveis" on public.video_episodes for select using (true);
create policy "legendas de vídeos publicados" on public.subtitles for select
  using (exists (select 1 from public.videos v where v.id = video_id and (v.is_published or public.is_admin())));
create policy "conquistas visíveis" on public.achievements for select using (true);
create policy "planos visíveis" on public.plans for select using (true);
create policy "limites visíveis" on public.usage_limits for select using (true);
create policy "configurações visíveis" on public.app_settings for select using (true);

-- Admin gerencia catálogo, planos e configurações
create policy "admin gerencia categorias" on public.video_categories for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia vídeos" on public.videos for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia episódios" on public.video_episodes for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia legendas" on public.subtitles for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia conquistas" on public.achievements for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia planos" on public.plans for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia limites" on public.usage_limits for all using (public.is_admin()) with check (public.is_admin());
create policy "admin gerencia configurações" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

-- Perfil: dono lê e edita campos permitidos (trigger protege os demais); admin lê todos
create policy "perfil: dono lê" on public.users_profiles for select using (id = auth.uid() or public.is_admin());
create policy "perfil: dono edita" on public.users_profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Dados privados: somente leitura pelo dono (escritas via servidor)
create policy "dono lê" on public.user_levels for select using (user_id = auth.uid());
create policy "dono lê" on public.viewing_sessions for select using (user_id = auth.uid());
create policy "dono lê" on public.viewing_progress for select using (user_id = auth.uid());
create policy "dono lê" on public.learning_activities for select using (user_id = auth.uid());
create policy "dono lê" on public.user_answers for select using (user_id = auth.uid());
create policy "dono lê" on public.user_skill_stats for select using (user_id = auth.uid());
create policy "dono lê" on public.vocabulary_reviews for select using (user_id = auth.uid());
create policy "dono lê" on public.user_statistics for select using (user_id = auth.uid());
create policy "dono lê" on public.user_achievements for select using (user_id = auth.uid());
create policy "dono lê" on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
create policy "dono lê" on public.usage_counters for select using (user_id = auth.uid());
create policy "dono lê" on public.chat_conversations for select using (user_id = auth.uid());
create policy "dono lê" on public.chat_messages for select using (user_id = auth.uid());

-- Vocabulário salvo: dono lê e apaga (salvar/revisar passa pelo servidor para validar)
create policy "dono lê" on public.saved_vocabulary for select using (user_id = auth.uid());
create policy "dono apaga" on public.saved_vocabulary for delete using (user_id = auth.uid());
create policy "dono apaga conversa" on public.chat_conversations for delete using (user_id = auth.uid());

-- generated_questions, dictionary_cache, ai_usage_log, rate_limits:
-- sem policies => inacessíveis pela API pública; apenas o servidor (service role).

-- Funções sensíveis: somente service role
revoke execute on function public.consume_usage(uuid,text,date,int) from public, anon, authenticated;
revoke execute on function public.rate_limit_hit(text,int,int) from public, anon, authenticated;
revoke execute on function public.bump_daily_stats(uuid,date,numeric,int,int,int,int,int) from public, anon, authenticated;
