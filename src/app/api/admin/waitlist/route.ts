import { handler, requireApiAdmin } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";

const csvCell = (v: unknown) => {
  const s = Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v);
  // Evita fórmulas ao abrir no Excel/Planilhas.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Baixa a lista de espera em CSV (abre no Excel ou Google Planilhas). */
export const GET = handler("admin.waitlist.csv", async () => {
  await requireApiAdmin();
  const { data } = await createAdminClient().from("waitlist").select("created_at,name,email,whatsapp,services,ref").order("created_at");
  const rows = [["data", "nome", "email", "whatsapp", "streamings", "origem"], ...(data ?? []).map((r) => [
    new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), r.name, r.email, r.whatsapp, r.services, r.ref,
  ])];
  const body = "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="lista-de-espera-lumi.csv"' } });
});
