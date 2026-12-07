import { createAdminClient } from "@/server/supabase/server";
import { VideoForm } from "@/components/admin/video-form";

export default async function NewVideo({ searchParams }: PageProps<"/admin/videos/novo">) {
  const sp = await searchParams;
  const serieId = typeof sp.serie === "string" && /^[0-9a-f-]{36}$/i.test(sp.serie) ? sp.serie : null;
  const db = createAdminClient();
  const [{ data: cats }, { data: series }, parent] = await Promise.all([
    db.from("video_categories").select("id, name").order("sort_order"),
    db.from("videos").select("id, title").eq("kind", "series").order("title"),
    serieId
      ? Promise.all([
          db.from("videos").select("id, title, cefr_level, difficulty, category_id, audio_language, cover_url, is_premium").eq("id", serieId).maybeSingle(),
          db.from("video_episodes").select("season, episode_number").eq("series_id", serieId).order("season", { ascending: false }).order("episode_number", { ascending: false }).limit(1),
        ])
      : null,
  ]);
  // "Adicionar episódio" a partir de uma série: já vem com a série, a temporada e o próximo número preenchidos.
  let initial: Record<string, unknown> | undefined;
  const s = parent?.[0].data;
  if (s) {
    const last = parent?.[1].data?.[0];
    initial = {
      kind: "episode", series_id: s.id, cefr_level: s.cefr_level, difficulty: s.difficulty, category_id: s.category_id,
      audio_language: s.audio_language, cover_url: s.cover_url, is_premium: s.is_premium,
      season: last?.season ?? 1, episode_number: (last?.episode_number ?? 0) + 1,
    };
  }
  return (
    <div className="space-y-4">
      {s && <p className="text-sm text-muted">Novo episódio de <b className="text-ink">{s.title}</b></p>}
      <VideoForm categories={cats ?? []} series={series ?? []} initial={initial} />
    </div>
  );
}
