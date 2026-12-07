import "server-only";
import { createAdminClient } from "../supabase/server";
import { getUserPlan } from "../plans";
import { getSkillStats } from "../learning/activities";
import { scoreVideoForUser } from "@/lib/adaptive";
import type { Cefr } from "@/lib/cefr";

export type CatalogVideo = {
  id: string; slug: string; title: string; description: string; kind: string; cefr_level: Cefr; difficulty: number;
  duration_seconds: number; cover_url: string | null; audio_language: string; release_year: number | null;
  category: { id: string; slug: string; name: string } | null; subtitle_languages: string[];
  license: string; source_name: string; is_demo: boolean; is_premium: boolean;
  progress: { position: number; pct: number; completed: boolean } | null;
  locked: boolean;
};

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
  const [{ data: videos }, { data: progress }, { data: categories }, plan] = await Promise.all([
    db.from("videos").select(VIDEO_COLS).eq("is_published", true).order("created_at", { ascending: true }),
    db.from("viewing_progress").select("video_id,position_seconds,completed,last_watched_at").eq("user_id", userId),
    db.from("video_categories").select("id,slug,name,sort_order").order("sort_order"),
    getUserPlan(userId),
  ]);
  const pmap = new Map((progress ?? []).map((p) => [p.video_id, p]));
  const premium = Boolean(plan.features.premium_catalog);
  const list = ((videos ?? []) as unknown as Row[]).map((v) => shape(v, pmap, premium));
  return { videos: list, categories: categories ?? [], plan, progress: progress ?? [] };
}

export async function getVideoBySlug(userId: string, slug: string) {
  const db = createAdminClient();
  const { data: v } = await db.from("videos").select(VIDEO_COLS + ",video_url,video_url_fallback,source_url,license_url,attribution,authorization_notes").eq("slug", slug).eq("is_published", true).maybeSingle();
  if (!v) return null;
  const [{ data: p }, plan, { data: subs }] = await Promise.all([
    db.from("viewing_progress").select("video_id,position_seconds,completed").eq("user_id", userId).eq("video_id", (v as unknown as Row).id).maybeSingle(),
    getUserPlan(userId),
    db.from("subtitles").select("id,language,label,is_default").eq("video_id", (v as unknown as Row).id),
  ]);
  const pmap = new Map(p ? [[p.video_id, p]] : []);
  const base = shape(v as unknown as Row, pmap, Boolean(plan.features.premium_catalog));
  const raw = v as unknown as Record<string, string | null>;
  return {
    ...base,
    video_url: raw.video_url, video_url_fallback: raw.video_url_fallback, source_url: raw.source_url,
    license_url: raw.license_url, attribution: raw.attribution,
    subtitles: subs ?? [],
  };
}

export async function getRecommendations(userId: string, level: Cefr, catalog: CatalogVideo[], limit = 8) {
  const db = createAdminClient();
  const [{ data: prog }, stats] = await Promise.all([
    db.from("viewing_progress").select("video_id,completed,total_credited_seconds").eq("user_id", userId),
    getSkillStats(userId),
  ]);
  const completed = new Set((prog ?? []).filter((p) => p.completed).map((p) => p.video_id));
  const inProgress = new Set((prog ?? []).filter((p) => !p.completed && Number(p.total_credited_seconds) > 30).map((p) => p.video_id));
  const fav = new Map<string, number>();
  for (const p of prog ?? []) {
    const v = catalog.find((c) => c.id === p.video_id);
    if (v?.category) fav.set(v.category.id, (fav.get(v.category.id) ?? 0) + 1);
  }
  const listening = stats.find((s) => s.skill === "listening");
  const weakListening = Boolean(listening && listening.attempts >= 4 && listening.recentAccuracy < 0.6);
  return catalog
    .filter((v) => !v.locked)
    .map((v) => ({ v, score: scoreVideoForUser({ id: v.id, cefr_level: v.cefr_level, category_id: v.category?.id ?? null, duration_seconds: v.duration_seconds, difficulty: v.difficulty }, { level, completed, inProgress, favoriteCategories: fav, weakListening }) }))
    .filter((x) => x.score > -50)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.v);
}
