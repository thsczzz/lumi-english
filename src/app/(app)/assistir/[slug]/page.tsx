import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth";
import { getVideoBySlug } from "@/server/data/catalog";
import { WatchExperience } from "@/components/player/watch-experience";
import { EmptyState } from "@/components/ui/empty-state";
import { getGlossary } from "@/server/learning/vocabulary";

export default async function WatchPage({ params, searchParams }: PageProps<"/assistir/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const { profile } = await requirePageUser();
  const v = await getVideoBySlug(profile.id, slug);
  if (!v) notFound();
  if (v.locked) redirect(`/catalogo/${slug}`);
  if (!v.video_url) return <EmptyState title="Vídeo indisponível" description="Este conteúdo ainda não tem uma URL de vídeo autorizada cadastrada." />;
  const pref = profile.preferences?.subtitles ?? "en";
  const glossary = await getGlossary(v.id);
  return (
    <WatchExperience
      startFromBeginning={sp.t === "0"}
      defaultSubtitles={pref}
      video={{
        id: v.id, slug: v.slug, title: v.title, video_url: v.video_url, video_url_fallback: v.video_url_fallback,
        duration_seconds: v.duration_seconds, cover_url: v.cover_url, subtitleLanguages: v.subtitles.map((s) => s.language),
        license: v.license, source_name: v.source_name, glossary,
      }}
    />
  );
}
