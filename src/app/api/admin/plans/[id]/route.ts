import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { clearPlanCache } from "@/server/plans";

const Body = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().max(300),
  price_cents: z.number().int().min(0).max(1_000_000),
  features: z.record(z.string(), z.boolean()),
  is_active: z.boolean(),
  catalog_limit: z.number().int().min(0).max(100000).nullable(),
  checkout_url: z.url().startsWith("https://").max(300).nullable().optional(),
  limits: z.record(z.enum(["activities"]), z.number().int().min(0).max(100000).nullable()),
});

export const PUT = handler("admin.plan.update", async (req, ctx: RouteContext<"/api/admin/plans/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  const { limits, ...plan } = await parseBody(req, Body);
  const db = createAdminClient();
  const { error } = await db.from("plans").update(plan).eq("id", id);
  if (error) throw new HttpError(400, error.message);
  await db.from("usage_limits").upsert(Object.entries(limits).map(([metric, daily_limit]) => ({ plan_id: id, metric, daily_limit })));
  clearPlanCache();
  return ok({ id });
});
