import Link from "next/link";
import { createAdminClient } from "@/server/supabase/server";
import { Card, CardHeader } from "@/components/ui/card";
import { formatDuration } from "@/lib/format";

type Metrics = Record<string, number | null>;

const STATS: { key: string; label: string; fmt?: (v: number) => string }[] = [
  { key: "users_total", label: "Usuários" },
  { key: "users_new_7d", label: "Novos (7 dias)" },
  { key: "active_today", label: "Ativos hoje" },
  { key: "active_7d", label: "Ativos (7 dias)" },
  { key: "premium_users", label: "Assinantes Premium" },
  { key: "watch_hours_7d", label: "Horas assistidas (7 dias)", fmt: (v) => `${v} h` },
  { key: "activities_7d", label: "Atividades geradas (7 dias)" },
  { key: "answers_7d", label: "Respostas (7 dias)" },
  { key: "accuracy_7d", label: "Taxa de acerto (7 dias)", fmt: (v) => `${Math.round(v * 100)}%` },
];
const CONTENT: typeof STATS = [
  { key: "videos_published", label: "Conteúdos publicados" },
  { key: "questions_total", label: "Perguntas cadastradas" },
  { key: "glossary_total", label: "Termos no glossário" },
];

export default async function AdminHome() {
  const db = createAdminClient();
  const [{ data: m }, { data: recent }, { data: vids }, { data: qs }] = await Promise.all([
    db.rpc("admin_metrics"),
    db.from("videos").select("title, duration_seconds, is_published, updated_at").order("updated_at", { ascending: false }).limit(5),
    db.from("videos").select("id, title, slug").eq("is_published", true).order("title"),
    db.from("video_questions").select("video_id").eq("is_active", true),
  ]);
  const metrics = (m ?? {}) as Metrics;
  const qCount = new Map<string, number>();
  for (const q of qs ?? []) qCount.set(q.video_id, (qCount.get(q.video_id) ?? 0) + 1);
  const withoutQuestions = (vids ?? []).filter((v) => !qCount.get(v.id));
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
        <CardHeader className="mb-4 p-0" title="Conteúdo pedagógico" subtitle="Perguntas e glossário são cadastrados em cada conteúdo." />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{CONTENT.map(tile)}</div>
        {withoutQuestions.length > 0 && (
          <div className="mt-4 rounded-xl border border-warning/30 bg-warning/5 p-3 text-sm">
            <p className="font-medium text-warning">Publicados sem perguntas (tocam sem pausas):</p>
            <p className="mt-1 text-muted">{withoutQuestions.map((v, i) => <span key={v.id}>{i > 0 && ", "}<Link href={`/admin/videos/${v.id}`} className="hover:text-ink">{v.title}</Link></span>)}</p>
          </div>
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
