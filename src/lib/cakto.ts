/**
 * Integração com a Cakto (checkout + webhook), sem dependências do servidor
 * para poder ser testada isoladamente. Só Web Crypto.
 *
 * - Link do checkout: o produto "APP ENG" (assinatura mensal). Pode ser trocado
 *   pela variável CAKTO_CHECKOUT_URL sem mexer no código.
 * - `?callback=<token>`: a Cakto devolve esse valor em `data.callback` no
 *   webhook. O token é `<id do usuário>.<assinatura HMAC>`, então só o app
 *   consegue gerar um token válido e o pagamento cai na conta certa mesmo se o
 *   e-mail usado no checkout for outro.
 * - Webhook: assinatura `X-Cakto-Signature: v1=<hex>` = HMAC-SHA256 de
 *   `{X-Cakto-Timestamp}.{corpo cru}` com o segredo do webhook. Sem esse
 *   cabeçalho, aceita o campo `secret` do corpo (formato antigo).
 */

/** Checkouts do produto "APP ENG" na Cakto. O link de cada plano fica em plans.checkout_url (editável no admin). */
export const DEFAULT_CHECKOUTS: Record<string, string> = {
  premium: "https://pay.cakto.com.br/33gc4sm_1439652",
  max: "https://pay.cakto.com.br/xiafcps",
};

const enc = new TextEncoder();

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function signCallback(userId: string, key: string): Promise<string> {
  return `${userId}.${(await hmacHex(`cakto-callback:${key}`, userId)).slice(0, 32)}`;
}

/** Id do usuário se o token foi gerado pelo app; senão null. */
export async function readCallback(token: unknown, key: string): Promise<string | null> {
  if (typeof token !== "string") return null;
  const [uid, sig] = token.split(".");
  if (!uid || !sig || !UUID.test(uid)) return null;
  const expected = (await signCallback(uid, key)).split(".")[1];
  return safeEqual(sig, expected) ? uid : null;
}

export async function checkoutUrl(base: string, userId: string, email: string | null, key: string): Promise<string> {
  const u = new URL(base);
  u.searchParams.set("callback", await signCallback(userId, key));
  if (email) u.searchParams.set("email", email);
  return u.toString();
}

/** Confere se o webhook veio mesmo da Cakto. */
export async function verifyCaktoWebhook(opts: {
  rawBody: string;
  signature: string | null;
  timestamp: string | null;
  bodySecret: unknown;
  secret: string;
  now?: number;
}): Promise<boolean> {
  const { rawBody, signature, timestamp, bodySecret, secret } = opts;
  if (signature) {
    const ts = Number(timestamp);
    const now = Math.floor((opts.now ?? Date.now()) / 1000);
    if (!Number.isFinite(ts) || Math.abs(now - ts) > 300) return false;
    const expected = await hmacHex(secret, `${timestamp}.${rawBody}`);
    return signature.split(",").some((part) => {
      const [v, hex] = part.trim().split("=");
      return v === "v1" && !!hex && safeEqual(hex.toLowerCase(), expected);
    });
  }
  return typeof bodySecret === "string" && safeEqual(bodySecret, secret);
}

export type CaktoAction = "activate" | "revoke" | "ignore";

/**
 * O que cada evento faz com o acesso:
 * - pagamento aprovado / renovação / atraso recuperado / retomada: libera (ou estende) o Premium;
 * - reembolso e chargeback: tira o acesso na hora;
 * - cancelamento, atraso e recusa da renovação: nada muda agora. O acesso
 *   termina sozinho no fim do período já pago (current_period_end).
 */
export function caktoAction(event: string): CaktoAction {
  switch (event) {
    case "purchase_approved":
    case "subscription_created":
    case "subscription_renewed":
    case "subscription_late_recovered":
    case "subscription_resumed":
      return "activate";
    case "refund":
    case "chargeback":
      return "revoke";
    default:
      return "ignore";
  }
}

export type SellablePlan = { id: string; name: string; price_cents: number; checkout_url: string | null };
type Offer = { id?: unknown; name?: unknown; price?: unknown } | null | undefined;

function checkoutCode(url: string | null): string | null {
  if (!url) return null;
  try { return new URL(url).pathname.split("/").filter(Boolean).pop() ?? null; } catch { return null; }
}

/**
 * Qual plano foi comprado: pelo id da oferta (o código do link do checkout),
 * depois pelo nome da oferta (ex.: "APP ENG Max"), depois pelo preço.
 * Sem pista nenhuma, o mais barato.
 */
export function resolveCaktoPlan(offer: Offer, plans: SellablePlan[]): string | null {
  if (!plans.length) return null;
  const byPrice = [...plans].sort((a, b) => a.price_cents - b.price_cents);
  const id = typeof offer?.id === "string" ? offer.id : null;
  if (id) {
    const hit = plans.find((p) => {
      const code = checkoutCode(p.checkout_url);
      return code && (code === id || code.split("_")[0] === id);
    });
    if (hit) return hit.id;
  }
  const name = typeof offer?.name === "string" ? offer.name.toLowerCase() : "";
  if (name) {
    // Nome mais longo primeiro, para "Max" não perder para um nome contido nele.
    const hit = [...plans].sort((a, b) => b.name.length - a.name.length).find((p) => new RegExp(`\\b${p.name.toLowerCase()}\\b`).test(name) && p.id !== byPrice[0].id);
    if (hit) return hit.id;
  }
  const price = typeof offer?.price === "number" ? Math.round(offer.price * 100) : typeof offer?.price === "string" ? Math.round(Number(offer.price) * 100) : NaN;
  const hit = plans.find((p) => p.price_cents === price);
  return hit ? hit.id : byPrice[0].id;
}

/** Cada pagamento libera 1 mês + 3 dias de folga para a renovação cair. */
export const PAID_PERIOD_DAYS = 33;
