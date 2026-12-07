import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";

export const Category = z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/),
  sort_order: z.number().int().min(0).max(1000).default(0),
});

export const POST = handler("admin.category.create", async (req) => {
  await requireApiAdmin();
  const body = await parseBody(req, Category);
  const { data, error } = await createAdminClient().from("video_categories").insert(body).select("id").single();
  if (error) throw new HttpError(400, error.code === "23505" ? "Já existe uma categoria com este slug." : error.message);
  return ok(data);
});
