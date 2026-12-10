import { describe, expect, it } from "vitest";
import { EMBED_MARK, extractIframeSrc, isEmbedSource, parseVideoSource } from "@/lib/video-source";
import { isHlsUrl } from "@/lib/video-link-check";

describe("parseVideoSource", () => {
  it.each([
    ["https://www.youtube.com/watch?v=eRsGyueVLvQ", "eRsGyueVLvQ"],
    ["https://youtu.be/eRsGyueVLvQ", "eRsGyueVLvQ"],
    ["https://m.youtube.com/watch?v=eRsGyueVLvQ&list=x", "eRsGyueVLvQ"],
    ["https://www.youtube.com/embed/eRsGyueVLvQ", "eRsGyueVLvQ"],
    ["https://www.youtube-nocookie.com/embed/eRsGyueVLvQ?rel=0", "eRsGyueVLvQ"],
    ["https://www.youtube.com/shorts/eRsGyueVLvQ", "eRsGyueVLvQ"],
  ])("reconhece YouTube %s", (url, id) => {
    expect(parseVideoSource(url)).toMatchObject({ kind: "youtube", id });
  });

  it("lê o tempo inicial do YouTube", () => {
    expect(parseVideoSource("https://youtu.be/eRsGyueVLvQ?t=42")).toEqual({ kind: "youtube", id: "eRsGyueVLvQ", start: 42 });
  });

  it.each([
    ["https://vimeo.com/1084537", { kind: "vimeo", id: "1084537" }],
    ["https://player.vimeo.com/video/1084537?h=abc123def", { kind: "vimeo", id: "1084537", hash: "abc123def" }],
    ["https://vimeo.com/1084537/abc123def", { kind: "vimeo", id: "1084537", hash: "abc123def" }],
    ["https://vimeo.com/channels/staffpicks/1084537", { kind: "vimeo", id: "1084537" }],
  ])("reconhece Vimeo %s", (url, expected) => {
    expect(parseVideoSource(url)).toEqual(expected);
  });

  it("trata o resto como arquivo de vídeo", () => {
    const u = "https://upload.wikimedia.org/x/Sintel.webm";
    expect(parseVideoSource(u)).toEqual({ kind: "file", url: u });
    expect(parseVideoSource("https://www.youtube.com/channel/UCabc")).toMatchObject({ kind: "file" });
    expect(parseVideoSource("nada")).toMatchObject({ kind: "file" });
    expect(isEmbedSource(u)).toBe(false);
    expect(isEmbedSource("https://youtu.be/eRsGyueVLvQ")).toBe(true);
  });
});

describe("qualquer fonte de vídeo", () => {
  it("transforma links de sites conhecidos em página incorporada", () => {
    expect(parseVideoSource("https://drive.google.com/file/d/1AbC_dEf/view?usp=sharing")).toEqual({ kind: "iframe", url: "https://drive.google.com/file/d/1AbC_dEf/preview" });
    expect(parseVideoSource("https://www.dailymotion.com/video/x8abcd")).toEqual({ kind: "iframe", url: "https://www.dailymotion.com/embed/video/x8abcd" });
    expect(parseVideoSource("https://archive.org/details/night_of_the_living_dead")).toEqual({ kind: "iframe", url: "https://archive.org/embed/night_of_the_living_dead" });
    expect(parseVideoSource("https://iframe.mediadelivery.net/embed/123/abc")).toMatchObject({ kind: "iframe" });
    expect(parseVideoSource("https://exemplo.com/player/abc")).toMatchObject({ kind: "iframe" });
  });

  it("respeita a marca de página incorporada escolhida pelo admin", () => {
    expect(parseVideoSource("https://cdn.exemplo.com/v/abc" + EMBED_MARK)).toEqual({ kind: "iframe", url: "https://cdn.exemplo.com/v/abc" });
    expect(parseVideoSource("https://cdn.exemplo.com/v/abc")).toMatchObject({ kind: "file" });
  });

  it("aceita link direto, HLS e arquivo enviado ao Storage como arquivo", () => {
    for (const u of ["https://x.supabase.co/storage/v1/object/public/media/videos/a1-filme.mp4", "https://cdn.exemplo.com/live/index.m3u8", "https://exemplo.com/f.mov"]) {
      expect(parseVideoSource(u)).toEqual({ kind: "file", url: u });
    }
    expect(isHlsUrl("https://cdn.exemplo.com/live/index.m3u8?token=1")).toBe(true);
    expect(isHlsUrl("https://exemplo.com/f.mp4")).toBe(false);
  });

  it("pega o endereço de um código <iframe> colado", () => {
    expect(extractIframeSrc('<iframe width="560" src="https://player.exemplo.com/e/1?a=1&amp;b=2" allowfullscreen></iframe>')).toBe("https://player.exemplo.com/e/1?a=1&b=2");
    expect(extractIframeSrc("https://youtu.be/eRsGyueVLvQ")).toBeNull();
  });
});

describe("episódios enviados em lote", () => {
  it("lê temporada e episódio do nome do arquivo", async () => {
    const { episodeFromFilename } = await import("@/components/admin/bulk-episodes");
    expect(episodeFromFilename("Minha.Serie.S02E05.1080p.mp4")).toMatchObject({ season: 2, episode: 5 });
    expect(episodeFromFilename("serie 1x03.mkv")).toMatchObject({ season: 1, episode: 3 });
    expect(episodeFromFilename("Episódio 4 - O Retorno.mp4")).toEqual({ title: "Episódio 4 - O Retorno", season: null, episode: null });
  });
});
