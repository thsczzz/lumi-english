import "server-only";
import { createAdminClient } from "../supabase/server";
import { localDay } from "@/lib/gamification";

export type UnlockedAchievement = { slug: string; title: string; description: string; icon: string; mascot: string; xp_reward: number };

/** Soma XP, atualiza a sequência e as estatísticas do dia. */
export async function recordStudy(userId: string, timezone: string, xp: number, stats: Partial<{ watch: number; answered: number; correct: number; words: number; reviews: number }> = {}) {
  const db = createAdminClient();
  const day = localDay(new Date(), timezone);
  if (stats.watch || stats.answered || stats.correct || stats.words || stats.reviews) {
    await db.rpc("bump_daily_stats", {
      p_user: userId, p_day: day, p_watch: stats.watch ?? 0, p_answered: stats.answered ?? 0, p_correct: stats.correct ?? 0,
      p_words: stats.words ?? 0, p_reviews: stats.reviews ?? 0, p_xp: 0,
    });
  }
  const { data } = await db.rpc("record_study", { p_user: userId, p_day: day, p_xp: xp });
  return (data?.[0] ?? null) as { xp: number; current_streak: number; longest_streak: number } | null;
}

/** Verifica e desbloqueia conquistas. Retorna as novas (para mostrar ao usuário). */
export async function checkAchievements(userId: string, timezone: string): Promise<UnlockedAchievement[]> {
  const db = createAdminClient();
  const [{ data: metrics }, { data: all }, { data: mine }] = await Promise.all([
    db.rpc("achievement_metrics", { p_user: userId }),
    db.from("achievements").select("id,slug,title,description,icon,mascot,xp_reward,metric,threshold"),
    db.from("user_achievements").select("achievement_id").eq("user_id", userId),
  ]);
  const have = new Set((mine ?? []).map((m) => m.achievement_id));
  const m = (metrics ?? {}) as Record<string, number>;
  const newly = (all ?? []).filter((a) => !have.has(a.id) && (m[a.metric] ?? 0) >= a.threshold);
  if (!newly.length) return [];
  const { data: inserted } = await db
    .from("user_achievements")
    .upsert(newly.map((a) => ({ user_id: userId, achievement_id: a.id })), { onConflict: "user_id,achievement_id", ignoreDuplicates: true })
    .select("achievement_id");
  const got = new Set((inserted ?? []).map((r) => r.achievement_id));
  const unlocked = newly.filter((a) => got.has(a.id));
  const bonus = unlocked.reduce((s, a) => s + a.xp_reward, 0);
  if (bonus > 0) await recordStudy(userId, timezone, bonus);
  return unlocked.map(({ slug, title, description, icon, mascot, xp_reward }) => ({ slug, title, description, icon, mascot, xp_reward }));
}
