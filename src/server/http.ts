import "server-only";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { getUser, getProfile } from "./auth";
import { rateLimit } from "./security/rate-limit";
import { log } from "./log";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export async function parseBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Corpo da requisição inválido.");
  }
  const r = schema.safeParse(raw);
  if (!r.success) throw new HttpError(400, "Dados inválidos.", "validation", { issues: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
  return r.data;
}

export async function requireApiUser() {
  const user = await getUser();
  if (!user) throw new HttpError(401, "Faça login para continuar.", "unauthorized");
  return user;
}

export async function requireApiAdmin() {
  const user = await requireApiUser();
  const profile = await getProfile();
  if (!profile?.is_admin) throw new HttpError(403, "Acesso restrito a administradores.", "forbidden");
  return { user, profile: profile! };
}

/** Envolve um handler com tratamento de erros, logs e rate limit opcional. */
export function handler<C = unknown>(
  name: string,
  fn: (req: Request, ctx: C) => Promise<Response>,
  opts: { limit?: { max: number; windowSeconds: number } } = {},
) {
  return async (req: Request, ctx: C) => {
    const started = Date.now();
    try {
      if (opts.limit) {
        const user = await getUser();
        const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
        const key = `${name}:${user?.id ?? ip}`;
        if (!(await rateLimit(key, opts.limit.max, opts.limit.windowSeconds))) {
          throw new HttpError(429, "Muitas requisições. Aguarde um pouco e tente de novo.", "rate_limited");
        }
      }
      const res = await fn(req, ctx);
      return res;
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status >= 500) log.error(name, { status: e.status, message: e.message });
        return NextResponse.json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
      }
      if (e instanceof ZodError) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
      log.error(name, { error: e instanceof Error ? e.message : String(e), ms: Date.now() - started });
      return NextResponse.json({ error: "Erro inesperado. Tente novamente em instantes." }, { status: 500 });
    }
  };
}
