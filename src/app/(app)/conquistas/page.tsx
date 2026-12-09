import { requirePaidPage } from "@/server/access";
import * as Icons from "lucide-react";
import { requirePageUser, requireUserId } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { Mascot } from "@/components/mascot/mascot";
import { ProgressBar } from "@/components/ui/progress";
import { progressLevel } from "@/lib/gamification";
import type { MascotVariant } from "@/config/brand";
import { cn } from "@/lib/cn";

export const metadata = { title: "Conquistas" };

function iconFor(name: string) {
  const key = name.split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join("") as keyof typeof Icons;
  return (Icons[key] as Icons.LucideIcon) ?? Icons.Trophy;
}

export default async function AchievementsPage() {
  const uid = await requireUserId();
  await requirePaidPage(uid);
  const db = createAdminClient();
  const [{ profile }, { data: all }, { data: mine }, { data: metrics }] = await Promise.all([
    requirePageUser(),
    db.from("achievements").select("*").order("sort_order"),
    db.from("user_achievements").select("achievement_id,unlocked_at").eq("user_id", uid),
    db.rpc("achievement_metrics", { p_user: uid }),
  ]);
  const unlocked = new Map((mine ?? []).map((m) => [m.achievement_id, m.unlocked_at]));
  const m = (metrics ?? {}) as Record<string, number>;
  const lvl = progressLevel(profile.xp);
  return (
    <div className="space-y-8 animate-fade-up">
      <section className="flex flex-col items-center gap-6 rounded-3xl border-2 border-ink bg-surface p-6 shadow-[6px_6px_0_var(--color-stamp)] md:flex-row md:p-8">
        <Mascot variant="laugh" size={130} float />
        <div className="flex-1 text-center md:text-left">
          <h1 className="font-display text-3xl font-bold tracking-tight">Conquistas</h1>
          <p className="mt-1 text-muted">{unlocked.size} de {all?.length ?? 0} desbloqueadas · Nível de progresso {lvl.level} · {profile.xp} XP</p>
          <div className="mt-4 max-w-md"><ProgressBar value={lvl.pct} /><p className="mt-1 text-xs text-subtle">{lvl.needed - lvl.intoLevel} XP para o nível {lvl.level + 1}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-2xl bg-ukred/10 px-5 py-3"><p className="font-display text-2xl font-bold">{profile.current_streak}</p><p className="text-xs text-muted">sequência atual</p></div>
          <div className="rounded-2xl bg-ukblue/10 px-5 py-3"><p className="font-display text-2xl font-bold">{profile.longest_streak}</p><p className="text-xs text-muted">melhor sequência</p></div>
        </div>
      </section>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(all ?? []).map((a) => {
          const Icon = iconFor(a.icon);
          const at = unlocked.get(a.id);
          const value = Math.min(m[a.metric] ?? 0, a.threshold);
          return (
            <li key={a.id} className={cn("relative overflow-hidden rounded-2xl border p-5", at ? "border-ink bg-[var(--color-sun-soft)] shadow-[3px_3px_0_var(--color-stamp)]" : "border-line bg-surface")}>
              <div className="flex items-start gap-4">
                <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl", at ? "bg-warning/20 text-warning" : "bg-ink/5 text-subtle")}><Icon className="h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold">{a.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{a.description}</p>
                  {at ? (
                    <p className="mt-3 text-xs text-warning">Desbloqueada em {new Date(at).toLocaleDateString("pt-BR")} · +{a.xp_reward} XP</p>
                  ) : (
                    <div className="mt-3"><ProgressBar value={(value / a.threshold) * 100} /><p className="mt-1 text-xs text-subtle">{value}/{a.threshold}</p></div>
                  )}
                </div>
                {at && <Mascot variant={a.mascot as MascotVariant} size={44} className="absolute -bottom-1 -right-1 opacity-90" />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
