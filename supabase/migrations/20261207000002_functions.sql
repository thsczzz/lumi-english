-- Controle de concorrência do progresso (duas abas, reenvios)
alter table public.viewing_progress add column version int not null default 0;

-- Registra estudo: soma XP, atualiza sequência de dias e estatística diária (atômico).
create or replace function public.record_study(p_user uuid, p_day date, p_xp int)
returns table (xp int, current_streak int, longest_streak int)
language plpgsql security definer set search_path = public as $$
begin
  return query
  update public.users_profiles p set
    xp = p.xp + greatest(p_xp, 0),
    current_streak = case
      when p.last_study_date = p_day then p.current_streak
      when p.last_study_date = p_day - 1 then p.current_streak + 1
      when p.last_study_date > p_day then p.current_streak
      else 1 end,
    longest_streak = greatest(p.longest_streak, case
      when p.last_study_date = p_day then p.current_streak
      when p.last_study_date = p_day - 1 then p.current_streak + 1
      when p.last_study_date > p_day then p.current_streak
      else 1 end),
    last_study_date = greatest(coalesce(p.last_study_date, p_day), p_day)
  where p.id = p_user
  returning p.xp, p.current_streak, p.longest_streak;
  if p_xp > 0 then
    perform public.bump_daily_stats(p_user, p_day, 0, 0, 0, 0, 0, p_xp);
  end if;
end $$;

create or replace function public.ai_cost_since(p_since timestamptz)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(cost_usd), 0) from public.ai_usage_log where created_at >= p_since;
$$;

-- Métricas para conquistas em uma só ida ao banco
create or replace function public.achievement_metrics(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'activities_completed', (select count(*) from public.learning_activities where user_id = p_user and status = 'completed'),
    'videos_completed', (select count(*) from public.viewing_progress where user_id = p_user and completed),
    'words_saved', (select count(*) from public.saved_vocabulary where user_id = p_user),
    'streak', (select current_streak from public.users_profiles where id = p_user),
    'days_active', (select count(*) from public.user_statistics where user_id = p_user and (watch_seconds > 0 or questions_answered > 0 or reviews_done > 0)),
    'questions_answered', (select count(*) from public.user_answers where user_id = p_user),
    'reviews_done', (select count(*) from public.vocabulary_reviews where user_id = p_user)
  );
$$;

-- Métricas do painel administrativo
create or replace function public.admin_metrics()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users_total', (select count(*) from public.users_profiles),
    'users_new_7d', (select count(*) from public.users_profiles where created_at > now() - interval '7 days'),
    'active_today', (select count(distinct user_id) from public.user_statistics where day = current_date),
    'active_7d', (select count(distinct user_id) from public.user_statistics where day > current_date - 7),
    'premium_users', (select count(*) from public.subscriptions where plan_id <> 'free' and status in ('active','trialing')),
    'videos_published', (select count(*) from public.videos where is_published),
    'activities_7d', (select count(*) from public.learning_activities where created_at > now() - interval '7 days'),
    'answers_7d', (select count(*) from public.user_answers where answered_at > now() - interval '7 days'),
    'accuracy_7d', (select round(avg(case when is_correct then 1 else 0 end)::numeric, 3) from public.user_answers where answered_at > now() - interval '7 days'),
    'watch_hours_7d', (select round(coalesce(sum(watch_seconds),0) / 3600.0, 1) from public.user_statistics where day > current_date - 7),
    'ai_cost_30d', (select round(coalesce(sum(cost_usd),0), 4) from public.ai_usage_log where created_at > now() - interval '30 days'),
    'ai_calls_30d', (select count(*) from public.ai_usage_log where created_at > now() - interval '30 days'),
    'ai_failures_30d', (select count(*) from public.ai_usage_log where created_at > now() - interval '30 days' and not success),
    'ai_cost_per_active_user_30d', (select round(coalesce(sum(cost_usd),0) / nullif(count(distinct user_id),0), 4) from public.ai_usage_log where created_at > now() - interval '30 days' and user_id is not null)
  );
$$;

revoke execute on function public.record_study(uuid,date,int) from public, anon, authenticated;
revoke execute on function public.ai_cost_since(timestamptz) from public, anon, authenticated;
revoke execute on function public.achievement_metrics(uuid) from public, anon, authenticated;
revoke execute on function public.admin_metrics() from public, anon, authenticated;
