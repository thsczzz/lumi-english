import "server-only";
import { createAdminClient } from "../supabase/server";
import { localDay, streakStatus, nextStreakMilestone, progressLevel } from "@/lib/gamification";
import type { Profile } from "../auth";

/**
 * Começa todas as consultas só com o id do usuário (sem esperar o perfil):
 * a semana é buscada com folga de 8 dias e recortada pelo fuso depois.
 */
export async function getDashboard(uid: string, profileP: Promise<Profile>) {
  const db = createAdminClient();
  const start = new Date(Date.now() - 8 * 86400_000).toISOString().slice(0, 10);
  const [profile, week, totals, words, learned, due, nextReviews, last, recentAch] = await Promise.all([
    profileP,
    db.from("user_statistics").select("*").eq("user_id", uid).gte("day", start).order("day"),
    db.from("user_statistics").select("watch_seconds,questions_answered,questions_correct").eq("user_id", uid),
    db.from("saved_vocabulary").select("id", { count: "exact", head: true }).eq("user_id", uid),
    db.from("saved_vocabulary").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("learned", true),
    db.from("saved_vocabulary").select("id", { count: "exact", head: true }).eq("user_id", uid).lte("due_at", new Date().toISOString()),
    db.from("saved_vocabulary").select("id,term,translation,due_at").eq("user_id", uid).order("due_at").limit(5),
    db.from("viewing_progress").select("video_id,position_seconds,completed,last_watched_at,videos(id,slug,title,cover_url,duration_seconds,cefr_level)").eq("user_id", uid).order("last_watched_at", { ascending: false }).limit(1),
    db.from("user_achievements").select("unlocked_at,achievements(slug,title,icon,mascot)").eq("user_id", uid).order("unlocked_at", { ascending: false }).limit(3),
  ]);
  const today = localDay(new Date(), profile.timezone);
  const sum = (totals.data ?? []).reduce((a, r) => ({
    watch: a.watch + Number(r.watch_seconds), answered: a.answered + r.questions_answered, correct: a.correct + r.questions_correct,
  }), { watch: 0, answered: 0, correct: 0 });

  // Série dos últimos 7 dias (preenche dias vazios)
  const days: { day: string; minutes: number; xp: number; answered: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.parse(today + "T00:00:00Z") - i * 86400_000).toISOString().slice(0, 10);
    const row = (week.data ?? []).find((r) => r.day === d);
    days.push({ day: d, minutes: Math.round(Number(row?.watch_seconds ?? 0) / 60), xp: row?.xp ?? 0, answered: row?.questions_answered ?? 0 });
  }
  const todayRow = days[days.length - 1];
  const lastRow = last.data?.[0] as unknown as { position_seconds: number; completed: boolean; videos: { id: string; slug: string; title: string; cover_url: string | null; duration_seconds: number; cefr_level: string } } | undefined;
  const freezes = profile.streak_freezes ?? 0;
  const status = streakStatus(profile.last_study_date, today, profile.current_streak, freezes);
  return {
    today,
    streak: status.streak,
    studiedToday: status.studiedToday,
    streakAtRisk: status.atRisk,
    freezes,
    freezesPending: status.freezesPending,
    nextMilestone: nextStreakMilestone(status.streak),
    longestStreak: profile.longest_streak,
    xp: profile.xp,
    progress: progressLevel(profile.xp),
    totalStudySeconds: sum.watch,
    weekMinutes: days.reduce((a, d) => a + d.minutes, 0),
    todayMinutes: todayRow.minutes,
    dailyGoal: profile.daily_goal_minutes,
    answered: sum.answered,
    accuracy: sum.answered ? Math.round((sum.correct / sum.answered) * 100) : null,
    wordsSaved: words.count ?? 0,
    wordsLearned: learned.count ?? 0,
    dueReviews: due.count ?? 0,
    nextReviews: nextReviews.data ?? [],
    days,
    lastWatched: lastRow ? { ...lastRow.videos, position: Number(lastRow.position_seconds), completed: lastRow.completed } : null,
    recentAchievements: (recentAch.data ?? []).map((r) => ({ unlocked_at: r.unlocked_at, ...(r.achievements as unknown as { slug: string; title: string; icon: string; mascot: string }) })),
  };
}
