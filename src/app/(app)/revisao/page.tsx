import { requirePaidPage } from "@/server/access";
import { requireUserId } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { Review } from "./review";

export const metadata = { title: "Revisão" };

export default async function ReviewPage() {
  const uid = await requireUserId();
  await requirePaidPage(uid);
  const db = createAdminClient();
  const [{ data: due }, { count: total }, { data: upcoming }] = await Promise.all([
    db.from("saved_vocabulary").select("id,term,translation,context_meaning,example_en,example_pt,pronunciation,interval_days").eq("user_id", uid).lte("due_at", new Date().toISOString()).order("due_at").limit(50),
    db.from("saved_vocabulary").select("id", { count: "exact", head: true }).eq("user_id", uid),
    db.from("saved_vocabulary").select("due_at").eq("user_id", uid).gt("due_at", new Date().toISOString()).order("due_at").limit(1),
  ]);
  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Revisão</h1>
        <p className="mt-1 text-muted">Revisão espaçada: quanto melhor você lembra, mais tempo a palavra demora para voltar.</p>
      </div>
      <Review due={due ?? []} totalWords={total ?? 0} nextDue={upcoming?.[0]?.due_at ?? null} />
    </div>
  );
}
