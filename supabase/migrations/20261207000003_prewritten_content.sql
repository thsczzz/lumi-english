-- Sem IA: perguntas e glossário cadastrados pelo administrador, por vídeo.

-- ---------- Perguntas pré-programadas ----------
create table public.video_questions (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  time_seconds numeric(10,2) not null check (time_seconds >= 0),  -- momento do vídeo a que a pergunta se refere
  skill public.skill not null,
  cefr_level public.cefr_level,                                   -- opcional: nível sugerido da pergunta
  prompt text not null check (char_length(prompt) between 3 and 500),
  quote text,                                                     -- fala citada (opcional)
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  correct_index int not null check (correct_index between 0 and 3),
  explanation_pt text not null check (char_length(explanation_pt) between 3 and 2000),
  structure_note text,
  examples jsonb not null default '[]'::jsonb,                    -- [{en, pt}]
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (correct_index < jsonb_array_length(options))
);
create index on public.video_questions (video_id, time_seconds) where is_active;
alter table public.video_questions enable row level security;
-- Sem leitura pelo aluno (o gabarito fica protegido). O servidor usa a service role.
create policy "admin gerencia" on public.video_questions for all using (public.is_admin()) with check (public.is_admin());
create trigger touch_video_questions before update on public.video_questions for each row execute function public.touch_updated_at();

-- A pergunta da atividade é uma cópia da pergunta cadastrada (edições futuras não alteram respostas antigas)
alter table public.generated_questions add column source_question_id uuid references public.video_questions(id) on delete set null;
create index on public.generated_questions (user_id, source_question_id);

-- ---------- Glossário por vídeo ----------
create table public.video_glossary (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  term text not null check (char_length(term) between 1 and 80),
  term_key text generated always as (lower(trim(term))) stored,
  translation text not null check (char_length(translation) between 1 and 200),
  context_meaning text not null default '',
  part_of_speech text not null default '',
  pronunciation text not null default '',
  example_en text not null default '',
  example_pt text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (video_id, term_key)
);
alter table public.video_glossary enable row level security;
create policy "leitura de vídeos publicados" on public.video_glossary for select
  using (exists (select 1 from public.videos v where v.id = video_id and v.is_published) or public.is_admin());
create policy "admin gerencia" on public.video_glossary for all using (public.is_admin()) with check (public.is_admin());
create trigger touch_video_glossary before update on public.video_glossary for each row execute function public.touch_updated_at();

-- ---------- Remoção dos recursos de IA ----------
drop function if exists public.ai_cost_since(timestamptz);
drop table if exists public.chat_messages;
drop table if exists public.chat_conversations;
drop table if exists public.dictionary_cache;
drop table if exists public.ai_usage_log;
alter table public.learning_activities drop column if exists generation_started_at;
alter table public.learning_activities drop column if exists generation_attempts;

delete from public.usage_limits where metric in ('dictionary_lookups', 'chat_messages');
update public.usage_limits set metric = 'activities' where metric = 'ai_activities';
update public.plans set features = features - 'dictionary' - 'chat';
delete from public.app_settings where key = 'min_transcript_words';
update public.app_settings set value = '600' where key = 'checkpoint_interval_seconds' and value = '300'::jsonb;

create or replace function public.admin_metrics()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users_total', (select count(*) from public.users_profiles),
    'users_new_7d', (select count(*) from public.users_profiles where created_at > now() - interval '7 days'),
    'active_today', (select count(distinct user_id) from public.user_statistics where day = current_date),
    'active_7d', (select count(distinct user_id) from public.user_statistics where day > current_date - 7),
    'premium_users', (select count(*) from public.subscriptions where plan_id <> 'free' and status in ('active','trialing')),
    'videos_published', (select count(*) from public.videos where is_published),
    'questions_total', (select count(*) from public.video_questions where is_active),
    'glossary_total', (select count(*) from public.video_glossary),
    'activities_7d', (select count(*) from public.learning_activities where created_at > now() - interval '7 days'),
    'answers_7d', (select count(*) from public.user_answers where answered_at > now() - interval '7 days'),
    'accuracy_7d', (select round(avg(case when is_correct then 1 else 0 end)::numeric, 3) from public.user_answers where answered_at > now() - interval '7 days'),
    'watch_hours_7d', (select round(coalesce(sum(watch_seconds),0) / 3600.0, 1) from public.user_statistics where day > current_date - 7)
  );
$$;
revoke execute on function public.admin_metrics() from public, anon, authenticated;

-- Limite 0 bloqueia totalmente (antes a primeira unidade do dia passava)
create or replace function public.consume_usage(p_user uuid, p_metric text, p_day date, p_limit int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if p_limit is not null and p_limit <= 0 then return -1; end if;
  insert into public.usage_counters (user_id, day, metric, count)
  values (p_user, p_day, p_metric, 1)
  on conflict (user_id, day, metric) do update set count = usage_counters.count + 1
  where p_limit is null or usage_counters.count < p_limit
  returning count into v;
  if v is null then return -1; end if;
  return v;
end $$;
revoke execute on function public.consume_usage(uuid,text,date,int) from public, anon, authenticated;
