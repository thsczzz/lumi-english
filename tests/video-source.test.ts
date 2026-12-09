import { describe, expect, it } from "vitest";
import { isEmbedSource, parseVideoSource } from "@/lib/video-source";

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
