import { requirePaidPage } from "@/server/access";
import { notFound, redirect } from "next/navigation";
import { getUser, requirePageUser } from "@/server/auth";
import { getVideoBySlug } from "@/server/data/catalog";
import { WatchExperience } from "@/components/player/watch-experience";
import { EmptyState } from "@/components/ui/empty-state";

export default async function WatchPage({ params, searchParams }: PageProps<"/assistir/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const user = await getUser();
  if (!user) redirect("/entrar");
  await requirePaidPage(user.id);
  // Perfil e vídeo (com legendas, progresso e glossário) saem juntos.
  const [{ profile }, v] = await Promise.all([requirePageUser(), getVideoBySlug(user.id, slug, { glossary: true })]);
  if (!v) notFound();
  if (v.locked) redirect(`/catalogo/${slug}`);
  if (!v.video_url) return <EmptyState title="Vídeo indisponível" description="Este conteúdo ainda não tem uma URL de vídeo autorizada cadastrada." />;
  const pref = profile.preferences?.subtitles ?? "en";
  return (
    <WatchExperience
      startFromBeginning={sp.t === "0"}
      defaultSubtitles={pref}
      isAdmin={profile.is_admin}
      video={{
        id: v.id, slug: v.slug, title: v.title, video_url: v.video_url, video_url_fallback: v.video_url_fallback,
        duration_seconds: v.duration_seconds, cover_url: v.cover_url, subtitleLanguages: v.subtitles.map((s) => s.language),
        license: v.license, source_name: v.source_name, glossary: v.glossary, questionCount: v.questionCount,
        back: v.seriesInfo ? { href: `/catalogo/${v.seriesInfo.slug}`, label: `${v.seriesInfo.title} · T${v.seriesInfo.season}:E${v.seriesInfo.episode_number} ${v.title}` } : undefined,
      }}
    />
  );
}
