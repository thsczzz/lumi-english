import { describe, expect, it } from "vitest";
import { classifyVideoUrl, explainVideoProblem, looksTemporary, normalizeVideoUrl } from "@/lib/video-link-check";

describe("video-link-check", () => {
  it("reconhece arquivos de vídeo e links sem extensão", () => {
    expect(classifyVideoUrl("https://cdn.example.com/a/filme.mp4")).toBe("file");
    expect(classifyVideoUrl("https://upload.wikimedia.org/x/y.webm.480p.vp9.webm")).toBe("file");
    expect(classifyVideoUrl("https://cdn.example.com/stream/abc123")).toBe("file");
  });
  it("reconhece páginas que o player não toca", () => {
    expect(classifyVideoUrl("https://drive.google.com/file/d/abc/view")).toBe("drive");
    expect(classifyVideoUrl("https://www.netflix.com/watch/123")).toBe("streaming");
    expect(classifyVideoUrl("https://example.com/filme.html")).toBe("page");
    expect(classifyVideoUrl("não é url")).toBe("page");
  });
  it("converte link de compartilhamento do Dropbox em link direto", () => {
    expect(normalizeVideoUrl("https://www.dropbox.com/s/abc/f.mp4?dl=0")).toBe("https://www.dropbox.com/s/abc/f.mp4?raw=1");
    expect(normalizeVideoUrl("https://cdn.example.com/f.mp4")).toBe("https://cdn.example.com/f.mp4");
  });
  it("explica link temporário e link de página", () => {
    expect(looksTemporary("https://x.cloudfront.net/f.mp4?Expires=1765000000&Signature=abc")).toBe(true);
    expect(explainVideoProblem("https://x.cloudfront.net/f.mp4?Expires=1").title).toMatch(/expirou/);
    expect(explainVideoProblem("https://drive.google.com/file/d/abc/view").title).toMatch(/não é um arquivo/);
    expect(explainVideoProblem("https://cdn.example.com/f.mp4").title).toMatch(/Não foi possível/);
  });
});
