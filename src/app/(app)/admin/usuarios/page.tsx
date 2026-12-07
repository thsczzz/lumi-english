import { createAdminClient } from "@/server/supabase/server";
import { Card } from "@/components/ui/card";
import { LevelBadge, Badge } from "@/components/ui/badge";
import { PlanSelect } from "@/components/admin/plan-select";
import type { Cefr } from "@/lib/cefr";

export default async function AdminUsers({ searchParams }: PageProps<"/admin/usuarios">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Number(sp.p) || 1);
  const db = createAdminClient();
  let query = db.from("users_profiles").select("id, full_name, cefr_level, xp, current_streak, is_admin, created_at, last_study_date", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * 50, page * 50 - 1);
  if (q) query = query.ilike("full_name", `%${q.replace(/[%_]/g, "")}%`);
  const [{ data: users, count }, { data: plans }] = await Promise.all([query, db.from("plans").select("id, name").order("sort_order")]);
  const ids = (users ?? []).map((u) => u.id);
  const [{ data: subs }, emails] = await Promise.all([
    db.from("subscriptions").select("user_id, plan_id, current_period_end").in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
    Promise.all(ids.map((id) => db.auth.admin.getUserById(id).then((r) => [id, r.data.user?.email ?? ""] as const))),
  ]);
  const emailOf = Object.fromEntries(emails);
  const subOf = Object.fromEntries((subs ?? []).map((s) => [s.user_id, s]));
  return (
    <div className="space-y-4">
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nome" className="h-11 w-full max-w-sm rounded-xl border border-line bg-surface-2 px-4 text-sm outline-none focus:border-primary" />
        <button className="rounded-xl border border-line px-4 text-sm">Buscar</button>
      </form>
      <p className="text-sm text-muted">{count ?? 0} usuário(s)</p>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-muted"><tr><th className="p-3">Nome</th><th>E-mail</th><th>Nível</th><th>XP</th><th>Sequência</th><th>Último estudo</th><th>Plano</th></tr></thead>
          <tbody>
            {(users ?? []).map((u) => (
              <tr key={u.id} className="border-t border-line">
                <td className="p-3">{u.full_name || "—"} {u.is_admin && <Badge tone="primary">admin</Badge>}</td>
                <td className="text-muted">{emailOf[u.id]}</td>
                <td>{u.cefr_level ? <LevelBadge level={u.cefr_level as Cefr} /> : <span className="text-subtle">—</span>}</td>
                <td>{u.xp}</td>
                <td>{u.current_streak} dia(s)</td>
                <td>{u.last_study_date ? new Date(u.last_study_date + "T12:00:00").toLocaleDateString("pt-BR") : "—"}</td>
                <td><PlanSelect userId={u.id} plans={plans ?? []} current={subOf[u.id]?.plan_id ?? "free"} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="flex gap-2 text-sm">
        {page > 1 && <a className="text-lilac" href={`?q=${encodeURIComponent(q)}&p=${page - 1}`}>← Anterior</a>}
        {(count ?? 0) > page * 50 && <a className="text-lilac" href={`?q=${encodeURIComponent(q)}&p=${page + 1}`}>Próxima →</a>}
      </div>
    </div>
  );
}
