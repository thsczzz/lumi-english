import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { Category } from "../route";

export const PUT = handler("admin.category.update", async (req, ctx: RouteContext<"/api/admin/categories/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  const body = await parseBody(req, Category);
  const { error } = await createAdminClient().from("video_categories").update(body).eq("id", id);
  if (error) throw new HttpError(400, error.message);
  return ok({ id });
});

export const DELETE = handler("admin.category.delete", async (_req, ctx: RouteContext<"/api/admin/categories/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  await createAdminClient().from("video_categories").delete().eq("id", id);
  return ok({ deleted: true });
});
