import "server-only";
import { parseVideoSource, youtubeThumbnail } from "@/lib/video-source";
import { z } from "zod";
import { createAdminClient } from "./supabase/server";
import { HttpError } from "./http";
import { parseSubtitles, toWebVtt } from "@/lib/vtt";
import { CEFR_LEVELS } from "@/lib/cefr";

const url = z.url({ protocol: /^https?$/ }).max(2000);
const optUrl = z.union([url, z.literal("")]).nullable().optional().transform((v) => (v ? v : null));

export const VideoInput = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/, "Use apenas letras minúsculas, números e hífens."),
  title: z.string().trim().min(1).max(160),
  description: z.string().max(2000).default(""),
  kind: z.enum(["movie", "series", "episode", "short"]),
  category_id: z.uuid().nullable().optional(),
  cefr_level: z.enum(CEFR_LEVELS),
  difficulty: z.number().int().min(1).max(5),
  duration_seconds: z.number().int().min(0).max(60 * 60 * 6),
  release_year: z.number().int().min(1880).max(2100).nullable().optional(),
  cover_url: optUrl,
  video_url: optUrl,
  video_url_fallback: optUrl,
  audio_language: z.string().min(2).max(8).default("en"),
  source_name: z.string().max(200).default(""),
  source_url: z.union([url, z.literal("")]).default(""),
  license: z.string().max(120).default(""),
  license_url: optUrl,
  attribution: z.string().max(500).nullable().optional(),
  authorization_notes: z.string().max(2000).nullable().optional(),
  is_demo: z.boolean().default(false),
  is_published: z.boolean().default(true),
  is_premium: z.boolean().default(false),
  series_id: z.uuid().nullable().optional(),
  season: z.number().int().min(1).max(99).nullable().optional(),
  episode_number: z.number().int().min(1).max(999).nullable().optional(),
});
export type VideoInput = z.infer<typeof VideoInput>;

export async function upsertVideo(input: VideoInput, id?: string) {
  if (input.kind === "episode" && (!input.series_id || !input.episode_number)) {
    throw new HttpError(400, "Para um episódio, escolha a série e informe o número do episódio.");
  }
  const db = createAdminClient();
  const { series_id, season, episode_number, ...row } = input;
  // Vídeo do YouTube sem capa: usa a miniatura pública do próprio YouTube.
  const src = row.video_url ? parseVideoSource(row.video_url) : null;
  if (src?.kind === "youtube" && !row.cover_url) row.cover_url = youtubeThumbnail(src.id);
  if (src && src.kind !== "file") row.video_url_fallback = null;
  const q = id ? db.from("videos").update(row).eq("id", id).select("id").single() : db.from("videos").insert(row).select("id").single();
  const { data, error } = await q;
  if (error) {
    if (error.code === "23505") throw new HttpError(409, "Já existe um conteúdo com este identificador (slug).");
    throw new HttpError(400, `Não foi possível salvar: ${error.message}`);
  }
  const videoId = data.id as string;
  if (input.kind === "episode" && series_id && episode_number) {
    const { error: epErr } = await db.from("video_episodes").upsert({ series_id, episode_id: videoId, season: season ?? 1, episode_number }, { onConflict: "episode_id" });
    if (epErr) {
      throw new HttpError(epErr.code === "23505" ? 409 : 400, epErr.code === "23505"
        ? `O conteúdo foi salvo, mas já existe o episódio ${episode_number} da temporada ${season ?? 1} nesta série. Troque o número e salve de novo.`
        : `O conteúdo foi salvo, mas não deu para ligar à série: ${epErr.message}`);
    }
  } else {
    await db.from("video_episodes").delete().eq("episode_id", videoId);
  }
  return videoId;
}

/** Bloqueia URLs internas (SSRF) ao importar legendas por URL. */
export function assertPublicUrl(raw: string) {
  let u: URL;
  try { u = new URL(raw); } catch { throw new HttpError(400, "URL inválida."); }
  if (u.protocol !== "https:") throw new HttpError(400, "Use uma URL https.");
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h) || h.includes(":") || /^\d+$/.test(h)) {
    throw new HttpError(400, "Endereço não permitido.");
  }
  return u;
}

export async function fetchSubtitleText(raw: string) {
  const u = assertPublicUrl(raw);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(u, { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": "LumiEnglish/1.0 (subtitle import)" } });
    if (!res.ok) throw new HttpError(400, `Não foi possível baixar a legenda (HTTP ${res.status}).`);
    const text = await res.text();
    if (text.length > 3_000_000) throw new HttpError(400, "Arquivo de legenda muito grande.");
    return text;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "Falha ao baixar a legenda da URL informada.");
  } finally {
    clearTimeout(t);
  }
}

export async function saveSubtitle(videoId: string, input: { language: string; label: string; content: string; source_url?: string | null; is_default?: boolean }) {
  const cues = parseSubtitles(input.content);
  if (!cues.length) throw new HttpError(400, "Nenhuma fala encontrada. Envie um arquivo WebVTT (.vtt) ou SRT (.srt) válido.");
  const { error } = await createAdminClient().from("subtitles").upsert({
    video_id: videoId,
    language: input.language,
    label: input.label,
    source_url: input.source_url ?? null,
    content_vtt: toWebVtt(cues),
    cues,
    cue_count: cues.length,
    is_default: input.is_default ?? input.language === "en",
  }, { onConflict: "video_id,language" });
  if (error) throw new HttpError(400, `Não foi possível salvar a legenda: ${error.message}`);
  return { cueCount: cues.length, lastCueEnd: cues[cues.length - 1].e };
}

export const GlossaryInput = z.object({
  term: z.string().trim().min(1).max(80),
  translation: z.string().trim().min(1).max(200),
  context_meaning: z.string().trim().max(500).default(""),
  part_of_speech: z.string().trim().max(40).default(""),
  pronunciation: z.string().trim().max(120).default(""),
  example_en: z.string().trim().max(300).default(""),
  example_pt: z.string().trim().max(300).default(""),
});
export type GlossaryInput = z.infer<typeof GlossaryInput>;

export function dbError(error: { code?: string; message: string }, duplicate = "Registro duplicado.") {
  return new HttpError(error.code === "23505" ? 409 : 400, error.code === "23505" ? duplicate : `Não foi possível salvar: ${error.message}`);
}
