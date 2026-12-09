import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { startSession } from "@/server/learning/watch";

const Body = z.object({ videoId: z.uuid() });

export const POST = handler("watch.session", async (req) => {
  const profile = await requirePaidApiProfile();
  const { videoId } = await parseBody(req, Body);
  return ok(await startSession(profile.id, videoId));
}, { limit: { max: 30, windowSeconds: 60 } });
