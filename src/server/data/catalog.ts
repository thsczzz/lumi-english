import "server-only";
import { createAdminClient } from "../supabase/server";
import { getUserPlan } from "../plans";
import { getSkillStats } from "../learning/activities";
import { scoreVideoForUser } from "@/lib/adaptive";
import type { GlossaryEntry as GlossaryRow } from "../learning/vocabulary";
import type { Cefr } from "@/lib/cefr";

export type CatalogVideo = {
  id: string; slug: string; title: string; description: string; kind: string; cefr_level: Cefr; difficulty: number;
  duration_seconds: number; cover_url: string | null; audio_language: string; release_year: number | null;
  category: { id: string; slug: string; name: string } | null; subtitle_languages: string[];
  license: string; source_name: string; is_demo: boolean; is_premium: boolean;
  progress: { position: number; pct: number; completed: boolean } | null;
  locked: boolean;
  /** Só em séries: quantos episódios publicados ela tem. */
  episode_count?: number;
};

export type SeriesEpisode = CatalogVideo & { season: number; episode_number: number };

const VIDEO_COLS = "id,slug,title,description,kind,cefr_level,difficulty,duration_seconds,cover_url,audio_language,release_year,license,source_name,is_demo,is_premium,category_id,video_categories(id,slug,name),subtitles(language)";

type Row = Record<string, unknown> & { id: string; duration_seconds: number; is_premium: boolean; category_id: string | null; cefr_level: Cefr; difficulty: number };

function shape(row: Row, progress: Map<string, { position_seconds: number; completed: boolean }>, premiumAccess: boolean): CatalogVideo {
  const p = progress.get(row.id);
  const dur = Number(row.duration_seconds) || 0;
  return {
    ...(row as unknown as CatalogVideo),
    category: (row.video_categories as CatalogVideo["category"]) ?? null,
    subtitle_languages: ((row.subtitles as { language: string }[]) ?? []).map((s) => s.language),
    progress: p ? { position: Number(p.position_seconds), pct: dur ? Math.min(100, Math.round((Number(p.position_seconds) / dur) * 100)) : 0, completed: p.completed } : null,
    locked: row.is_premium && !premiumAccess,
  };
}

export async function getCatalog(userId: string) {
  const db = createAdminClient();
  // Tudo em paralelo, inclusive o desempenho usado nas recomendações.
  const [{ data: videos }, { data: progress }, { data: categories }, plan, stats, { data: links }] = await Promise.all([
    db.from("videos").select(VIDEO_COLS).eq("is_published", true).order("created_at", { ascending: true }),
    db.from("viewing_progress").select("video_id,position_seconds,completed,last_watched_at,total_credited_seconds").eq("user_id", userId),
    db.from("video_categories").select("id,slug,name,sort_order").order("sort_order"),
    getUserPlan(userId),
    getSkillStats(userId),
    db.from("video_episodes").select("series_id,episode_id,season,episode_number"),
  ]);
  const pmap = new Map((progress ?? []).map((p) => [p.video_id, p]));
  const premium = Boolean(plan.features.premium_catalog);
  const all = ((videos ?? []) as unknown as Row[]).map((v) => shape(v, pmap, premium));
  // Episódios ligados a uma série aparecem dentro da página da série, não soltos no catálogo.
  const published = new Set(all.map((v) => v.id));
  const counts = new Map<string, number>();
  const inSeries = new Set<string>();
  const episodes: { series_id: string; episode_id: string; season: number; episode_number: number }[] = [];
  for (const l of links ?? []) {
    if (!published.has(l.episode_id) || !published.has(l.series_id)) continue;
    inSeries.add(l.episode_id);
    episodes.push(l);
    counts.set(l.series_id, (counts.get(l.series_id) ?? 0) + 1);
  }
  const list = all.filter((v) => !inSeries.has(v.id)).map((v) => (v.kind === "series" ? { ...v, episode_count: counts.get(v.id) ?? 0 } : v));
  episodes.sort((a, b) => a.season - b.season || a.episode_number - b.episode_number);
  return { videos: list, all, episodes, categories: categories ?? [], plan, progress: progress ?? [], stats };
}

/** Vídeo publicado + progresso do usuário + legendas (+ glossário) numa única consulta. */
export async function getVideoBySlug(userId: string, slug: string, opts: { glossary?: boolean } = {}) {
  const db = createAdminClient();
  const cols = VIDEO_COLS.replace(",subtitles(language)", "") +
    ",video_url,video_url_fallback,source_url,license_url,attribution,authorization_notes" +
    ",subtitles(id,language,label,is_default),viewing_progress(video_id,position_seconds,completed,user_id)" +
    ",video_episodes!episode_id(season,episode_number,series:videos!series_id(slug,title))" +
    (opts.glossary ? ",video_questions(count),video_glossary(id,term,translation,context_meaning,part_of_speech,pronunciation,example_en,example_pt)" : "");
  const [{ data: v }, plan] = await Promise.all([
    db.from("videos").select(cols).eq("slug", slug).eq("is_published", true).eq("viewing_progress.user_id", userId).maybeSingle(),
    getUserPlan(userId),
  ]);
  if (!v) return null;
  const raw = v as unknown as Record<string, unknown>;
  const subs = (raw.subtitles as { id: string; language: string; label: string; is_default: boolean }[]) ?? [];
  const prog = ((raw.viewing_progress as { video_id: string; position_seconds: number; completed: boolean; user_id: string }[]) ?? []).filter((p) => p.user_id === userId);
  const pmap = new Map(prog.map((p) => [p.video_id, p]));
  const base = shape({ ...raw, subtitles: subs } as unknown as Row, pmap, Boolean(plan.features.premium_catalog));
  const glossary = ((raw.video_glossary as GlossaryRow[]) ?? []).sort((x, y) => y.term.length - x.term.length);
  const epRaw = raw.video_episodes as unknown;
  const ep = (Array.isArray(epRaw) ? epRaw[0] : epRaw) as { season: number; episode_number: number; series: { slug: string; title: string } | null } | undefined;
  return {
    seriesInfo: ep?.series ? { slug: ep.series.slug, title: ep.series.title, season: ep.season, episode_number: ep.episode_number } : null,
    ...base,
    video_url: raw.video_url as string | null, video_url_fallback: raw.video_url_fallback as string | null, source_url: raw.source_url as string | null,
    license_url: raw.license_url as string | null, attribution: raw.attribution as string | null,
    subtitles: subs,
    glossary,
    questionCount: ((raw.video_questions as { count: number }[] | undefined) ?? [])[0]?.count ?? 0,
  };
}

/** Todos os episódios publicados de uma série, em ordem de temporada e número, com o progresso do usuário. */
export async function getSeriesEpisodes(userId: string, seriesId: string): Promise<SeriesEpisode[]> {
  const db = createAdminClient();
  const [{ data: rows }, plan] = await Promise.all([
    db.from("video_episodes").select(`season,episode_number,episode:videos!episode_id(${VIDEO_COLS},is_published)`).eq("series_id", seriesId)
      .order("season").order("episode_number"),
    getUserPlan(userId),
  ]);
  const eps = (rows ?? []).map((r) => ({ season: r.season as number, episode_number: r.episode_number as number, row: r.episode as unknown as (Row & { is_published?: boolean }) | null }))
    .filter((r): r is { season: number; episode_number: number; row: Row } => Boolean(r.row?.is_published));
  const ids = eps.map((e) => e.row.id);
  const { data: progress } = ids.length
    ? await db.from("viewing_progress").select("video_id,position_seconds,completed").eq("user_id", userId).in("video_id", ids)
    : { data: [] };
  const pmap = new Map((progress ?? []).map((p) => [p.video_id, p]));
  const premium = Boolean(plan.features.premium_catalog);
  return eps.map((e) => ({ ...shape(e.row, pmap, premium), season: e.season, episode_number: e.episode_number }));
}

/** Recomendações calculadas a partir do que getCatalog já trouxe (sem novas consultas). */
export function getRecommendations(level: Cefr, catalog: { videos: CatalogVideo[]; progress: { video_id: string; completed: boolean; total_credited_seconds?: number | string | null }[]; stats: Awaited<ReturnType<typeof getSkillStats>> }, limit = 8) {
  const prog = catalog.progress;
  const stats = catalog.stats;
  const completed = new Set((prog ?? []).filter((p) => p.completed).map((p) => p.video_id));
  const inProgress = new Set((prog ?? []).filter((p) => !p.completed && Number(p.total_credited_seconds) > 30).map((p) => p.video_id));
  const fav = new Map<string, number>();
  for (const p of prog ?? []) {
    const v = catalog.videos.find((c) => c.id === p.video_id);
    if (v?.category) fav.set(v.category.id, (fav.get(v.category.id) ?? 0) + 1);
  }
  const listening = stats.find((s) => s.skill === "listening");
  const weakListening = Boolean(listening && listening.attempts >= 4 && listening.recentAccuracy < 0.6);
  return catalog.videos
    .filter((v) => !v.locked)
    .map((v) => ({ v, score: scoreVideoForUser({ id: v.id, cefr_level: v.cefr_level, category_id: v.category?.id ?? null, duration_seconds: v.duration_seconds, difficulty: v.difficulty }, { level, completed, inProgress, favoriteCategories: fav, weakListening }) }))
    .filter((x) => x.score > -50)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.v);
}
