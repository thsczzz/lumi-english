import Link from "next/link";
import { Plus, Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";
import { BulkEpisodes, type SeriesDefaults } from "./bulk-episodes";

export type AdminEpisode = { id: string; title: string; season: number; episode_number: number; duration_seconds: number; is_published: boolean };

export function SeriesEpisodesAdmin({ seriesId, episodes, series }: { seriesId: string; episodes: AdminEpisode[]; series: SeriesDefaults }) {
  const last = episodes.at(-1);
  return (
    <Card>
      <CardHeader
        title="Episódios da série"
        subtitle={episodes.length ? `${episodes.length} episódio(s). Os alunos veem todos na página da série.` : "Nenhum episódio ainda. Cada episódio é um vídeo próprio, com legenda, perguntas e glossário."}
        action={<ButtonLink href={`/admin/videos/novo?serie=${seriesId}`} size="sm"><Plus className="h-4 w-4" /> Adicionar episódio</ButtonLink>}
      />
      <div className="px-5 pb-4"><BulkEpisodes series={series} nextSeason={last?.season ?? 1} nextEpisode={(last?.episode_number ?? 0) + 1} /></div>
      {episodes.length > 0 && (
        <ul className="divide-y divide-line px-5 pb-3">
          {episodes.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-16 shrink-0 font-semibold text-primary">T{e.season}:E{e.episode_number}</span>
              <span className="min-w-0 flex-1 truncate">{e.title}</span>
              <span className="text-muted">{formatDuration(e.duration_seconds)}</span>
              {e.is_published ? <Badge tone="success">Publicado</Badge> : <Badge>Rascunho</Badge>}
              <Link href={`/admin/videos/${e.id}`} className="inline-flex items-center gap-1 text-lilac hover:underline"><Pencil className="h-3.5 w-3.5" /> Editar</Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
