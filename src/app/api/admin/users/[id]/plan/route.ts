import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";

const Body = z.object({ plan_id: z.string().min(1).max(40), months: z.number().int().min(0).max(36).default(1) });

/** Concede um plano manualmente (cortesia, suporte, testes). Pagamentos reais virão do gateway. */
export const POST = handler("admin.user.plan", async (req, ctx: RouteContext<"/api/admin/users/[id]/plan">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const { plan_id, months } = await parseBody(req, Body);
  const end = plan_id === "free" || months === 0 ? null : new Date(Date.now() + months * 30 * 86400_000).toISOString();
  const { error } = await createAdminClient().from("subscriptions").upsert({ user_id: id, plan_id, status: "active", provider: "manual", current_period_end: end }, { onConflict: "user_id" });
  if (error) throw new HttpError(400, error.message);
  return ok({ plan_id, current_period_end: end });
});
