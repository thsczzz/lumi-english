import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyAccessToken, signIdentity, readIdentity } from "@/lib/auth-token";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function hs256(payload: object, secret: string, alg = "HS256") {
  const head = b64({ alg, typ: "JWT" });
  const body = b64(payload);
  const sig = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}
const SECRET = "segredo-de-teste-com-mais-de-32-caracteres";
const future = Math.floor(Date.now() / 1000) + 3600;

describe("verificação local do token", () => {
  it("aceita token HS256 válido", async () => {
    const t = hs256({ sub: "u1", email: "a@b.c", role: "authenticated", exp: future }, SECRET);
    expect(await verifyAccessToken(t, SECRET)).toEqual({ sub: "u1", email: "a@b.c" });
  });
  it("recusa assinatura errada, token vencido e papel anônimo", async () => {
    expect(await verifyAccessToken(hs256({ sub: "u1", role: "authenticated", exp: future }, "outro-segredo-qualquer-com-32-chars!!"), SECRET)).toBeNull();
    expect(await verifyAccessToken(hs256({ sub: "u1", role: "authenticated", exp: 1000 }, SECRET), SECRET)).toBeNull();
    expect(await verifyAccessToken(hs256({ sub: "u1", role: "anon", exp: future }, SECRET), SECRET)).toBeNull();
  });
  it("sem segredo ou com chave assimétrica, delega ao Supabase", async () => {
    expect(await verifyAccessToken(hs256({ sub: "u1", role: "authenticated", exp: future }, SECRET), undefined)).toBeUndefined();
    expect(await verifyAccessToken(hs256({ sub: "u1", role: "authenticated", exp: future }, SECRET, "ES256"), SECRET)).toBeUndefined();
  });
});

describe("identidade repassada pelo proxy", () => {
  it("lê o que foi assinado e recusa adulteração", async () => {
    const v = await signIdentity({ sub: "u1", email: null }, "chave");
    expect(await readIdentity(v, "chave")).toEqual({ sub: "u1", email: null });
    expect(await readIdentity(v, "outra-chave")).toBeNull();
    const [p, s] = v.split(".");
    const forged = Buffer.from(JSON.stringify({ s: "admin", e: null, x: Date.now() + 60000 })).toString("base64url");
    expect(await readIdentity(`${forged}.${s}`, "chave")).toBeNull();
    expect(await readIdentity(`${p}.x`, "chave")).toBeNull();
    expect(await readIdentity(null, "chave")).toBeNull();
  });
});
