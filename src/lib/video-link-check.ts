/**
 * Diz se uma URL cadastrada aponta para um ARQUIVO de vídeo (que a tag <video> consegue tocar)
 * ou para uma PÁGINA de um site (Google Drive, streaming...), que o player não consegue abrir.
 * YouTube e Vimeo não entram aqui: o player tem tratamento próprio para eles.
 * Também corrige links de compartilhamento do Dropbox para o link direto do arquivo.
 */
export type VideoSourceKind = "file" | "drive" | "streaming" | "page";

const PAGE_HOSTS: [RegExp, VideoSourceKind][] = [
  [/^(drive|docs)\.google\.com$/, "drive"],
  [/(^|\.)(netflix\.com|primevideo\.com|disneyplus\.com|max\.com|hbomax\.com|crunchyroll\.com|globoplay\.globo\.com|apple\.com|paramountplus\.com)$/, "streaming"],
];

const VIDEO_EXT = /\.(mp4|m4v|webm|mov|ogv|ogg|mkv|m3u8)$/i;
const PAGE_EXT = /\.(html?|php|aspx?)$/i;

export function classifyVideoUrl(raw: string): VideoSourceKind {
  let u: URL;
  try { u = new URL(raw); } catch { return "page"; }
  const host = u.hostname.toLowerCase();
  for (const [re, kind] of PAGE_HOSTS) if (re.test(host)) return kind;
  if (VIDEO_EXT.test(u.pathname)) return "file";
  if (PAGE_EXT.test(u.pathname)) return "page";
  // Sem extensão: muitos CDNs servem vídeo assim; deixa o navegador tentar.
  return "file";
}

/** Transmissão HLS (lista .m3u8): toca no Safari direto e nos outros navegadores com hls.js. */
export function isHlsUrl(raw: string): boolean {
  try { return /\.m3u8$/i.test(new URL(raw).pathname); } catch { return /\.m3u8(\?|$)/i.test(raw); }
}

/** Links "www.dropbox.com/...?dl=0" abrem uma página; com raw=1 entregam o arquivo. */
export function normalizeVideoUrl(raw: string): string {
  try {
    const u = new URL(raw);
    if (/(^|\.)dropbox\.com$/i.test(u.hostname) && !u.hostname.startsWith("dl.")) {
      u.searchParams.delete("dl");
      u.searchParams.set("raw", "1");
      return u.toString();
    }
  } catch { /* URL inválida: devolve como veio */ }
  return raw;
}

/** Links assinados (S3, CloudFront, Google...) param de funcionar depois de um tempo. */
export function looksTemporary(raw: string): boolean {
  try {
    const q = new URL(raw).searchParams;
    return ["Expires", "expires", "X-Amz-Expires", "X-Amz-Signature", "Signature", "exp", "token"].some((k) => q.has(k));
  } catch { return false; }
}

const PAGE_LABEL: Record<Exclude<VideoSourceKind, "file">, string> = {
  drive: "do Google Drive", streaming: "de um serviço de streaming", page: "de uma página da internet",
};

/** Mensagem em português para quando o vídeo não abre. */
export function explainVideoProblem(url: string): { title: string; detail: string } {
  const kind = classifyVideoUrl(url);
  if (kind !== "file") {
    return {
      title: "Este link não é um arquivo de vídeo.",
      detail: `O endereço cadastrado é ${PAGE_LABEL[kind]}, que abre um site, e não o arquivo do vídeo. O player precisa de um link direto para o arquivo (terminado em .mp4 ou .webm, por exemplo).`,
    };
  }
  if (looksTemporary(url)) {
    return {
      title: "O link deste vídeo expirou.",
      detail: "O endereço cadastrado era temporário e parou de funcionar. É preciso trocar por um link permanente no painel de admin.",
    };
  }
  return {
    title: "Não foi possível carregar o vídeo.",
    detail: "O endereço do vídeo não respondeu, saiu do ar ou está num formato que o navegador não toca.",
  };
}
