/**
 * De onde vem o vídeo de um conteúdo.
 *
 * - "file": arquivo de vídeo com URL direta (ex.: Wikimedia Commons, Internet Archive). Toca no <video> do Lumi.
 * - "youtube" / "vimeo": vídeo incorporado (embed) pelo player oficial da plataforma. O vídeo continua
 *   hospedado e exibido pelo dono do canal; o Lumi só coloca por cima legendas, glossário e pausas.
 *
 * - "iframe": página de outro site exibida dentro do Lumi (Google Drive, Dailymotion, Archive.org, player
 *   próprio de um CDN, código <iframe> colado pelo admin...). O Lumi não consegue ler o tempo desse player,
 *   então legendas e pausas seguem um relógio que o aluno liga junto com o vídeo.
 *
 * O tipo é deduzido da própria URL cadastrada em `video_url`, então não há coluna nova no banco.
 * Para forçar "página incorporada" numa URL qualquer, o admin marca a opção no formulário e a URL
 * ganha o final `#lumi-embed` (o fragmento não é enviado ao site, então não muda nada para ele).
 */
export type VideoSource =
  | { kind: "file"; url: string }
  | { kind: "youtube"; id: string; start?: number }
  | { kind: "vimeo"; id: string; hash?: string }
  | { kind: "iframe"; url: string };

export const EMBED_MARK = "#lumi-embed";

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseVideoSource(raw: string): VideoSource {
  const forced = raw.trim().endsWith(EMBED_MARK);
  const clean = forced ? raw.trim().slice(0, -EMBED_MARK.length) : raw.trim();
  let u: URL;
  try {
    u = new URL(clean);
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

  // Google Drive: o link de compartilhamento abre uma página; o /preview pode ser incorporado.
  if (host === "drive.google.com") {
    const id = parts[0] === "file" && parts[1] === "d" ? parts[2] : u.searchParams.get("id");
    if (id) return { kind: "iframe", url: `https://drive.google.com/file/d/${id}/preview` };
  }
  // Dailymotion: dailymotion.com/video/x8abc, dai.ly/x8abc
  if (host === "dailymotion.com" || host === "dai.ly") {
    const id = host === "dai.ly" ? parts[0] : parts[0] === "video" ? parts[1] : parts[0] === "embed" && parts[1] === "video" ? parts[2] : null;
    if (id) return { kind: "iframe", url: `https://www.dailymotion.com/embed/video/${id}` };
  }
  // Internet Archive: a página /details/ vira o player /embed/.
  if (host === "archive.org" && (parts[0] === "details" || parts[0] === "embed") && parts[1]) {
    return { kind: "iframe", url: `https://archive.org/embed/${parts.slice(1).join("/")}` };
  }
  if (forced || EMBED_HOSTS.test(host) || /\/(embed|player|iframe)(\/|$)/i.test(u.pathname) || /\.(html?|php|aspx?)$/i.test(u.pathname)) {
    return { kind: "iframe", url: clean };
  }

  return { kind: "file", url: clean };
}

/** Sites cujo link normal já é um player para incorporar. */
const EMBED_HOSTS = /(^|\.)(streamable\.com|loom\.com|wistia\.(com|net)|mediadelivery\.net|bunny\.net|cloudflarestream\.com|videodelivery\.net|twitch\.tv|facebook\.com|rumble\.com|odysee\.com|ted\.com|bilibili\.com|ok\.ru|vk\.com|globo\.com)$/;

/** O admin colou um código <iframe ...>? Pega só o endereço (src). */
export function extractIframeSrc(raw: string): string | null {
  const m = raw.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

export function isEmbedSource(raw: string | null | undefined) {
  return Boolean(raw) && parseVideoSource(raw!).kind !== "file";
}

/** Nome amigável da plataforma, para mensagens e para o rodapé do player. */
export function sourcePlatformLabel(s: VideoSource) {
  if (s.kind === "youtube") return "YouTube";
  if (s.kind === "vimeo") return "Vimeo";
  if (s.kind === "iframe") { try { return new URL(s.url).hostname.replace(/^www\./, ""); } catch { return "site externo"; } }
  return null;
}

/** Miniatura pública do YouTube (sem chave de API), usada como capa quando o admin não informa uma. */
export function youtubeThumbnail(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
