/**
 * Verificação rápida de identidade, sem ida ao servidor de autenticação.
 *
 * 1. verifyAccessToken: confere o token de acesso do Supabase aqui mesmo quando
 *    o projeto usa a chave HS256 antiga e SUPABASE_JWT_SECRET está configurada.
 *    Sem a chave (ou com chaves assimétricas), devolve `undefined` e quem chamou
 *    usa supabase.auth.getClaims() (que já é local com chaves assimétricas).
 * 2. signIdentity / readIdentity: o proxy, depois de verificar o usuário, passa a
 *    identidade para as páginas e rotas num cabeçalho assinado (HMAC). Assim a
 *    mesma requisição não verifica o login duas vezes. O proxy sempre apaga esse
 *    cabeçalho quando ele vem do navegador.
 *
 * Usa só Web Crypto, então funciona no proxy e no servidor.
 */

export const IDENTITY_HEADER = "x-lumi-identity";

export type Identity = { sub: string; email: string | null };

const enc = new TextEncoder();

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = s.length % 4 === 2 ? "==" : s.length % 4 === 3 ? "=" : "";
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64url(bytes: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const keyCache = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string): Promise<CryptoKey> {
  let k = keyCache.get(secret);
  if (!k) {
    k = crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    keyCache.set(secret, k);
  }
  return k;
}

/**
 * Resultado: Identity (válido), null (inválido/expirado) ou undefined (não dá
 * para verificar localmente: use getClaims()).
 */
export async function verifyAccessToken(token: string, jwtSecret: string | undefined): Promise<Identity | null | undefined> {
  try {
    return await verifyAccessTokenUnsafe(token, jwtSecret);
  } catch {
    return null; // token malformado
  }
}

async function verifyAccessTokenUnsafe(token: string, jwtSecret: string | undefined): Promise<Identity | null | undefined> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  let header: { alg?: string };
  try { header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))); } catch { return null; }
  if (header.alg !== "HS256" || !jwtSecret) return undefined;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(jwtSecret), b64urlToBytes(parts[2]), enc.encode(`${parts[0]}.${parts[1]}`));
  if (!ok) return null;
  let claims: { sub?: string; email?: string; exp?: number; role?: string };
  try { claims = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))); } catch { return null; }
  if (!claims.sub || claims.role !== "authenticated") return null;
  if (!claims.exp || claims.exp * 1000 < Date.now()) return null;
  return { sub: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
}

/** Cabeçalho assinado com a identidade já verificada (válido por 60 s). */
export async function signIdentity(id: Identity, secret: string): Promise<string> {
  const payload = bytesToB64url(enc.encode(JSON.stringify({ s: id.sub, e: id.email, x: Date.now() + 60_000 })).buffer as ArrayBuffer);
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(payload));
  return `${payload}.${bytesToB64url(sig)}`;
}

export async function readIdentity(value: string | null, secret: string): Promise<Identity | null> {
  try {
    return await readIdentityUnsafe(value, secret);
  } catch {
    return null; // cabeçalho malformado
  }
}

async function readIdentityUnsafe(value: string | null, secret: string): Promise<Identity | null> {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), b64urlToBytes(sig), enc.encode(payload));
  if (!ok) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(b64urlToBytes(payload))) as { s: string; e: string | null; x: number };
    if (!d.s || d.x < Date.now()) return null;
    return { sub: d.s, email: d.e };
  } catch { return null; }
}
