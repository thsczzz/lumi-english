import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/server/auth";
import { getUserPlan } from "@/server/plans";
import { createAdminClient } from "@/server/supabase/server";
import { effectiveStreak, localDay } from "@/lib/gamification";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { profile } = await requirePageUser();
  const [plan, { count }] = await Promise.all([
    getUserPlan(profile.id),
    createAdminClient().from("saved_vocabulary").select("id", { count: "exact", head: true }).eq("user_id", profile.id).lte("due_at", new Date().toISOString()),
  ]);
  return (
    <AppShell
      user={{
        name: profile.full_name.split(" ")[0] ?? "",
        level: profile.cefr_level,
        streak: effectiveStreak(profile.last_study_date, localDay(new Date(), profile.timezone), profile.current_streak),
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
