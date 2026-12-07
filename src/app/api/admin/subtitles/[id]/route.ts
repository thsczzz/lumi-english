import { handler, ok, requireApiAdmin } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";

export const DELETE = handler("admin.subtitle.delete", async (_req, ctx: RouteContext<"/api/admin/subtitles/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  await createAdminClient().from("subtitles").delete().eq("id", id);
  return ok({ deleted: true });
});
