-- Hábito: protetor de sequência, metas cumpridas e novos marcos.
-- Pode rodar mais de uma vez sem problema.

alter table public.users_profiles
  add column if not exists streak_freezes int not null default 1 check (streak_freezes between 0 and 2);

-- O usuário não pode se dar protetores pela API pública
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
    new.streak_freezes := old.streak_freezes;
  end if;
  return new;
end $$;

-- Registra estudo: soma XP e atualiza a sequência (mesma regra de updateStreak em src/lib/gamification.ts).
-- Dias perdidos são cobertos pelos protetores; a cada 7 dias seguidos ganha 1 (máximo 2).
create or replace function public.record_study(p_user uuid, p_day date, p_xp int)
returns table (xp int, current_streak int, longest_streak int)
language plpgsql security definer set search_path = public as $$
declare
  v_last date; v_cur int; v_freezes int; v_gap int; v_next int; v_used int := 0;
begin
  select p.last_study_date, p.current_streak, p.streak_freezes into v_last, v_cur, v_freezes
  from public.users_profiles p where p.id = p_user for update;

  if v_last is null then
    v_next := 1;
  elsif v_last >= p_day then
    v_next := v_cur;
  else
    v_gap := p_day - v_last;
    if v_gap = 1 then
      v_next := v_cur + 1;
    elsif v_gap - 1 <= v_freezes then
      v_used := v_gap - 1;
      v_next := v_cur + 1;
    else
      v_next := 1;
    end if;
    v_freezes := v_freezes - v_used;
    if v_next % 7 = 0 and v_freezes < 2 then v_freezes := v_freezes + 1; end if;
  end if;

  return query
  update public.users_profiles p set
    xp = p.xp + greatest(p_xp, 0),
    current_streak = v_next,
    longest_streak = greatest(p.longest_streak, v_next),
    streak_freezes = v_freezes,
    last_study_date = greatest(coalesce(p.last_study_date, p_day), p_day)
  where p.id = p_user
  returning p.xp, p.current_streak, p.longest_streak;

  if p_xp > 0 then
    perform public.bump_daily_stats(p_user, p_day, 0, 0, 0, 0, 0, p_xp);
  end if;
end $$;

-- Métricas das conquistas, agora com dias de meta cumprida e maior sequência
create or replace function public.achievement_metrics(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'activities_completed', (select count(*) from public.learning_activities where user_id = p_user and status = 'completed'),
    'videos_completed', (select count(*) from public.viewing_progress where user_id = p_user and completed),
    'words_saved', (select count(*) from public.saved_vocabulary where user_id = p_user),
    'streak', (select greatest(current_streak, longest_streak) from public.users_profiles where id = p_user),
    'days_active', (select count(*) from public.user_statistics where user_id = p_user and (watch_seconds > 0 or questions_answered > 0 or reviews_done > 0)),
    'goal_days', (select count(*) from public.user_statistics s join public.users_profiles p on p.id = s.user_id
                  where s.user_id = p_user and s.watch_seconds >= p.daily_goal_minutes * 60),
    'questions_answered', (select count(*) from public.user_answers where user_id = p_user),
    'reviews_done', (select count(*) from public.vocabulary_reviews where user_id = p_user)
  );
$$;

-- Conquistas (as antigas vinham só no seed; aqui garantimos todas em produção)
insert into public.achievements (slug, title, description, icon, mascot, xp_reward, metric, threshold, sort_order) values
  ('first-checkpoint','Primeira pausa','Complete sua primeira atividade de um vídeo.','sparkles','wave',20,'activities_completed',1,1),
  ('first-episode','Primeiro episódio','Assista um conteúdo até o fim.','clapperboard','happy',50,'videos_completed',1,2),
  ('words-10','Colecionador','Salve 10 palavras.','book-marked','happy',20,'words_saved',10,3),
  ('words-50','Primeiras 50 palavras','Salve 50 palavras na sua biblioteca.','library','happy',80,'words_saved',50,4),
  ('streak-3','Pegando ritmo','Estude 3 dias seguidos.','flame','wave',30,'streak',3,5),
  ('streak-7','7 dias seguidos','Estude 7 dias consecutivos.','flame','happy',100,'streak',7,6),
  ('first-week','Primeira semana','Estude em 7 dias diferentes.','calendar-check','happy',60,'days_active',7,7),
  ('questions-100','100 perguntas','Responda 100 perguntas.','target','wave',100,'questions_answered',100,8),
  ('reviews-50','Memória afiada','Faça 50 revisões de vocabulário.','brain','sleep',60,'reviews_done',50,9),
  ('videos-5','Maratonista','Assista 5 conteúdos até o fim.','popcorn','laugh',150,'videos_completed',5,10),
  ('goal-1','Meta batida','Cumpra sua meta diária pela primeira vez.','target','happy',20,'goal_days',1,11),
  ('goal-7','Uma semana de metas','Cumpra a meta diária em 7 dias.','calendar-check','wave',70,'goal_days',7,12),
  ('streak-14','Duas semanas firme','Estude 14 dias seguidos.','flame','laugh',150,'streak',14,13),
  ('goal-30','Mês de dedicação','Cumpra a meta diária em 30 dias.','calendar-check','happy',200,'goal_days',30,14),
  ('streak-30','30 dias seguidos','Estude 30 dias consecutivos. Hábito criado!','flame','laugh',300,'streak',30,15),
  ('words-150','Vocabulário de respeito','Salve 150 palavras.','library','happy',150,'words_saved',150,16),
  ('reviews-200','Memória de elefante','Faça 200 revisões de vocabulário.','brain','sleep',150,'reviews_done',200,17),
  ('streak-60','60 dias seguidos','Estude 60 dias consecutivos.','flame','laugh',500,'streak',60,18),
  ('streak-100','100 dias seguidos','Estude 100 dias consecutivos.','flame','laugh',1000,'streak',100,19)
on conflict (slug) do nothing;
