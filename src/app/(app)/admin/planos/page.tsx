import { createAdminClient } from "@/server/supabase/server";
import { PlansEditor, SettingsEditor } from "@/components/admin/plans-editor";

export default async function AdminPlans() {
  const db = createAdminClient();
  const [{ data: plans }, { data: limits }, { data: settings }] = await Promise.all([
    db.from("plans").select("*").order("sort_order"),
    db.from("usage_limits").select("*"),
    db.from("app_settings").select("key, value"),
  ]);
  const s = Object.fromEntries((settings ?? []).map((r) => [r.key, r.value]));
  const qpc = (s.questions_per_checkpoint ?? { min: 3, max: 5 }) as { min: number; max: number };
  return (
    <div className="space-y-6">
      <SettingsEditor initial={{
        checkpoint_interval_seconds: Number(s.checkpoint_interval_seconds ?? 300),
        questions_min: qpc.min, questions_max: qpc.max,
        min_transcript_words: Number(s.min_transcript_words ?? 12),
        level_change_min_answers: Number(s.level_change_min_answers ?? 30),
      }} />
      <PlansEditor plans={(plans ?? []).map((p) => ({
        ...p,
        limits: Object.fromEntries((limits ?? []).filter((l) => l.plan_id === p.id).map((l) => [l.metric, l.daily_limit])),
      }))} />
    </div>
  );
}
