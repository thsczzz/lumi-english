/**
 * De onde vem o vídeo de um conteúdo.
 *
 * - "file": arquivo de vídeo com URL direta (ex.: Wikimedia Commons, Internet Archive). Toca no <video> do Lumi.
 * - "youtube" / "vimeo": vídeo incorporado (embed) pelo player oficial da plataforma. O vídeo continua
 *   hospedado e exibido pelo dono do canal; o Lumi só coloca por cima legendas, glossário e pausas.
 *
 * O tipo é deduzido da própria URL cadastrada em `video_url`, então não há coluna nova no banco.
 */
export type VideoSource =
  | { kind: "file"; url: string }
  | { kind: "youtube"; id: string; start?: number }
  | { kind: "vimeo"; id: string; hash?: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseVideoSource(raw: string): VideoSource {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { kind: "file", url: raw };
  }
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, "");
  const parts = u.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be") {
    let id: string | null = null;
    if (host === "youtu.be") id = parts[0] ?? null;
    else if (parts[0] === "watch") id = u.searchParams.get("v");
    else if (["embed", "shorts", "live", "v"].includes(parts[0])) id = parts[1] ?? null;
    if (id && YT_ID.test(id)) {
      const t = Number.parseInt(u.searchParams.get("t") ?? u.searchParams.get("start") ?? "", 10);
      return Number.isFinite(t) && t > 0 ? { kind: "youtube", id, start: t } : { kind: "youtube", id };
    }
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    // vimeo.com/123456, vimeo.com/123456/abcdef (não listado), player.vimeo.com/video/123456?h=abcdef,
    // vimeo.com/channels/staffpicks/123456
    const idx = parts.findIndex((p) => /^\d{3,}$/.test(p));
    if (idx >= 0) {
      const next = parts[idx + 1];
      const hash = u.searchParams.get("h") ?? (next && /^[a-f0-9]{6,}$/i.test(next) ? next : undefined);
      return hash ? { kind: "vimeo", id: parts[idx], hash } : { kind: "vimeo", id: parts[idx] };
    }
  }

  return { kind: "file", url: raw };
}

export function isEmbedSource(raw: string | null | undefined) {
  return Boolean(raw) && parseVideoSource(raw!).kind !== "file";
}

/** Nome amigável da plataforma, para mensagens e para o rodapé do player. */
export function sourcePlatformLabel(s: VideoSource) {
  return s.kind === "youtube" ? "YouTube" : s.kind === "vimeo" ? "Vimeo" : null;
}

/** Miniatura pública do YouTube (sem chave de API), usada como capa quando o admin não informa uma. */
export function youtubeThumbnail(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
