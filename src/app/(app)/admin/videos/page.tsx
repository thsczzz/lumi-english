import Link from "next/link";
import { Plus } from "lucide-react";
import { createAdminClient } from "@/server/supabase/server";
import { ButtonLink } from "@/components/ui/button";
import { Badge, LevelBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDuration, KIND_LABELS } from "@/lib/format";
import type { Cefr } from "@/lib/cefr";
import { BatchAiQuestions } from "@/components/admin/batch-ai-questions";
import { aiConfigured } from "@/server/ai/question-generator";

export default async function AdminVideos() {
  const { data } = await createAdminClient()
    .from("videos")
    .select("id, slug, title, kind, cefr_level, duration_seconds, is_published, is_premium, is_demo, license, cover_url, subtitles(language), video_categories(name), video_questions(count), video_glossary(count)")
    .order("created_at", { ascending: false });
  const videos = data ?? [];
  const needQuestions = videos.filter((v) => v.kind !== "series"
    && ((v.subtitles as { language: string }[] | null) ?? []).some((s) => s.language === "en")
    && !(v.video_questions as unknown as { count: number }[])[0]?.count).map((v) => ({ id: v.id, title: v.title }));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-muted">{videos.length} conteúdo(s) cadastrado(s)</p>
        <ButtonLink href="/admin/videos/novo"><Plus className="size-4" /> Novo conteúdo</ButtonLink>
      </div>
      <BatchAiQuestions videos={needQuestions} aiEnabled={aiConfigured()} />
      {videos.length === 0 ? (
        <EmptyState title="Nenhum conteúdo ainda" description="Cadastre um vídeo autorizado ou rode `npm run catalog:import` para importar o catálogo de demonstração." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="text-left text-muted"><tr><th className="p-3">Título</th><th>Tipo</th><th>Nível</th><th>Duração</th><th>Legendas</th><th>Perguntas</th><th>Glossário</th><th>Licença</th><th>Status</th></tr></thead>
            <tbody>
              {videos.map((v) => {
                const subs = (v.subtitles as { language: string }[] | null) ?? [];
                return (
                  <tr key={v.id} className="border-t border-line hover:bg-ink/[0.03]">
                    <td className="p-3"><Link href={`/admin/videos/${v.id}`} className="font-medium hover:text-lilac">{v.title}</Link><div className="text-xs text-subtle">{(v.video_categories as unknown as { name: string } | null)?.name ?? "Sem categoria"}</div></td>
                    <td>{KIND_LABELS[v.kind]}</td>
                    <td><LevelBadge level={v.cefr_level as Cefr} /></td>
                    <td>{formatDuration(v.duration_seconds)}</td>
                    <td>{subs.length ? subs.map((s) => s.language.toUpperCase()).join(", ") : <span className="text-warning">nenhuma</span>}</td>
                    <td>{(v.video_questions as unknown as { count: number }[])[0]?.count || <span className="text-warning">0</span>}</td>
                    <td>{(v.video_glossary as unknown as { count: number }[])[0]?.count ?? 0}</td>
                    <td className="max-w-[160px] truncate">{v.license || <span className="text-warning">pendente</span>}</td>
                    <td className="space-x-1">
                      {v.is_published ? <Badge tone="success">Publicado</Badge> : <Badge>Rascunho</Badge>}
                      {v.is_premium && <Badge tone="primary">Premium</Badge>}
                      {v.is_demo && <Badge tone="blue">Demo</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
