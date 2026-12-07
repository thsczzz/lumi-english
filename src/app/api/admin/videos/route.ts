import { handler, ok, parseBody, requireApiAdmin } from "@/server/http";
import { VideoInput, upsertVideo } from "@/server/admin";

export const POST = handler("admin.video.create", async (req) => {
  await requireApiAdmin();
  const body = await parseBody(req, VideoInput);
  return ok({ id: await upsertVideo(body) });
});
