import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";

const MEDIA_BUCKET = "media";

const Body = z.object({
  filename: z.string().trim().min(1).max(200),
  kind: z.enum(["video", "cover", "subtitle"]),
});

/** Nome de arquivo seguro para o Storage: sem acentos, espaços ou barras. */
function safeName(name: string) {
  const clean = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
  return clean.slice(-120) || "arquivo";
}

/**
 * Gera um link de envio (válido por 2 horas) para o navegador do admin mandar o arquivo direto ao
 * Supabase Storage, sem passar pelo servidor do Lumi (a Vercel limita o corpo da requisição a ~4 MB).
 */
export const POST = handler("admin.upload.sign", async (req) => {
  await requireApiAdmin();
  const body = await parseBody(req, Body);
  const folder = body.kind === "video" ? "videos" : body.kind === "cover" ? "capas" : "legendas";
  const path = `${folder}/${crypto.randomUUID().slice(0, 8)}-${safeName(body.filename)}`;
  const storage = createAdminClient().storage.from(MEDIA_BUCKET);
  const { data, error } = await storage.createSignedUploadUrl(path);
  if (error || !data) {
    const missing = /not found/i.test(error?.message ?? "");
    throw new HttpError(missing ? 503 : 400, missing
      ? "O espaço de arquivos ainda não foi criado. Rode a migração 20261210000003_media_uploads.sql no SQL Editor do Supabase."
      : `Não foi possível preparar o envio: ${error?.message ?? "erro desconhecido"}`);
  }
  return ok({ uploadUrl: data.signedUrl, publicUrl: storage.getPublicUrl(path).data.publicUrl });
});
