/**
 * Oferta de lançamento e rastreamento de origem, sem dependências do servidor
 * (para poder ser testado isoladamente).
 */
import { z } from "zod";

export const REF_COOKIE = "lumi_ref";
export const VISITOR_COOKIE = "lumi_vid";

/** Origem vinda do link (?ref=instagram, ?utm_source=whatsapp). Só letras, números, - e _. */
export function cleanRef(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  return v || null;
}

const PlanOffer = z.object({
  price_cents: z.number().int().min(100).max(100000),
  checkout_url: z.url().refine((u) => u.startsWith("https://"), "Use um link https."),
});

export const LaunchOfferSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().max(80).default("Preço de fundador"),
  text: z.string().trim().max(240).default(""),
  spots_total: z.number().int().min(0).max(10000).nullable().default(null), // null = sem limite de vagas
  ends_at: z.string().trim().nullable().default(null),                     // AAAA-MM-DD, null = sem prazo
  plans: z.record(z.string(), PlanOffer).default({}),                      // preço especial por plano (premium, max)
});
export type LaunchOffer = z.infer<typeof LaunchOfferSchema>;

export const OFF: LaunchOffer = { enabled: false, title: "Preço de fundador", text: "", spots_total: null, ends_at: null, plans: {} };

export function parseOffer(raw: unknown): LaunchOffer {
  const r = LaunchOfferSchema.safeParse(raw);
  return r.success ? r.data : OFF;
}

/** A oferta vale agora? Desligada, vencida ou sem vagas = não. */
export function offerActive(o: LaunchOffer, spotsTaken: number, now = new Date()): boolean {
  if (!o.enabled || !Object.keys(o.plans).length) return false;
  if (o.ends_at) {
    const end = new Date(`${o.ends_at}T23:59:59-03:00`);
    if (!Number.isNaN(end.getTime()) && now > end) return false;
  }
  if (o.spots_total != null && spotsTaken >= o.spots_total) return false;
  return true;
}

export function spotsLeft(o: LaunchOffer, spotsTaken: number): number | null {
  return o.spots_total == null ? null : Math.max(0, o.spots_total - spotsTaken);
}

export const brl = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

export const STREAMING_SERVICES = [
  { id: "netflix", label: "Netflix" },
  { id: "prime", label: "Prime Video" },
  { id: "disney", label: "Disney+" },
  { id: "max", label: "Max" },
  { id: "youtube", label: "YouTube" },
  { id: "outro", label: "Outro" },
] as const;
