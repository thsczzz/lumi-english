import { AppShell } from "@/components/layout/app-shell";
import { redirect } from "next/navigation";
import { getUser, requirePageUser } from "@/server/auth";
import { getUserPlan } from "@/server/plans";
import { createAdminClient } from "@/server/supabase/server";
import { effectiveStreak, localDay } from "@/lib/gamification";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getUser();
  if (!user) redirect("/entrar");
  // Perfil, plano e revisões pendentes saem juntos (uma ida ao banco em vez de três em fila).
  const [{ profile }, plan, { count }] = await Promise.all([
    requirePageUser(),
    getUserPlan(user.id),
    createAdminClient().from("saved_vocabulary").select("id", { count: "exact", head: true }).eq("user_id", user.id).lte("due_at", new Date().toISOString()),
  ]);
  return (
    <AppShell
      user={{
        name: profile.full_name.split(" ")[0] ?? "",
        level: profile.cefr_level,
        streak: effectiveStreak(profile.last_study_date, localDay(new Date(), profile.timezone), profile.current_streak, profile.streak_freezes ?? 0),
        xp: profile.xp,
        isAdmin: profile.is_admin,
        plan: plan.name,
        dueReviews: count ?? 0,
      }}
    >
      {children}
    </AppShell>
  );
}
