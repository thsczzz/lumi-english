import { createAdminClient } from "@/server/supabase/server";
import { Card, CardHeader } from "@/components/ui/card";
import { formatDuration, isoDaysAgo } from "@/lib/format";

type Metrics = Record<string, number | null>;

const STATS: { key: string; label: string; fmt?: (v: number) => string }[] = [
  { key: "users_total", label: "Usuários" },
  { key: "users_new_7d", label: "Novos (7 dias)" },
  { key: "active_today", label: "Ativos hoje" },
  { key: "active_7d", label: "Ativos (7 dias)" },
  { key: "premium_users", label: "Assinantes Premium" },
  { key: "videos_published", label: "Conteúdos publicados" },
  { key: "watch_hours_7d", label: "Horas assistidas (7 dias)", fmt: (v) => `${v} h` },
  { key: "activities_7d", label: "Atividades geradas (7 dias)" },
  { key: "answers_7d", label: "Respostas (7 dias)" },
  { key: "accuracy_7d", label: "Taxa de acerto (7 dias)", fmt: (v) => `${Math.round(v * 100)}%` },
];
const AI: typeof STATS = [
  { key: "ai_calls_30d", label: "Chamadas de IA (30 dias)" },
  { key: "ai_failures_30d", label: "Falhas de IA (30 dias)" },
  { key: "ai_cost_30d", label: "Custo de IA (30 dias)", fmt: (v) => `US$ ${v.toFixed(2)}` },
  { key: "ai_cost_per_active_user_30d", label: "Custo médio por usuário", fmt: (v) => `US$ ${v.toFixed(4)}` },
];

export default async function AdminHome() {
  const db = createAdminClient();
  const [{ data: m }, { data: byFeature }, { data: recent }] = await Promise.all([
    db.rpc("admin_metrics"),
    db.from("ai_usage_log").select("feature, cost_usd, success").gte("created_at", isoDaysAgo(30)).limit(5000),
    db.from("videos").select("title, duration_seconds, is_published, updated_at").order("updated_at", { ascending: false }).limit(5),
  ]);
  const metrics = (m ?? {}) as Metrics;
  const features = new Map<string, { calls: number; cost: number }>();
  for (const r of byFeature ?? []) {
    const f = features.get(r.feature) ?? { calls: 0, cost: 0 };
    f.calls++; f.cost += Number(r.cost_usd ?? 0);
    features.set(r.feature, f);
  }
  const tile = (s: (typeof STATS)[number]) => {
    const v = metrics[s.key];
    return (
      <Card key={s.key} className="p-4">
        <p className="text-xs text-muted">{s.label}</p>
        <p className="mt-1 font-display text-2xl font-bold">{v == null ? "—" : s.fmt ? s.fmt(Number(v)) : Number(v).toLocaleString("pt-BR")}</p>
      </Card>
    );
  };
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{STATS.map(tile)}</div>
      <Card className="p-5">
        <CardHeader className="mb-4 p-0" title="Uso de inteligência artificial" subtitle="Custos estimados a partir dos tokens registrados em cada chamada." />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{AI.map(tile)}</div>
        {features.size > 0 && (
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Recurso</th><th>Chamadas</th><th>Custo</th></tr></thead>
            <tbody>
              {[...features].map(([k, v]) => (
                <tr key={k} className="border-t border-line"><td className="py-2">{k}</td><td>{v.calls}</td><td>US$ {v.cost.toFixed(4)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card className="p-5">
        <CardHeader className="mb-4 p-0" title="Conteúdos editados recentemente" />
        <ul className="divide-y divide-line text-sm">
          {(recent ?? []).map((v) => (
            <li key={v.title} className="flex justify-between py-2"><span>{v.title}</span><span className="text-muted">{formatDuration(v.duration_seconds)} · {v.is_published ? "Publicado" : "Rascunho"}</span></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
