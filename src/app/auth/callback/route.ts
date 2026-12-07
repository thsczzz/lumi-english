import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/server/supabase/server";

/** Recebe o link de e-mail (confirmação de cadastro / recuperação de senha) e cria a sessão. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const nextParam = url.searchParams.get("next") ?? "/dashboard";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";
  const supabase = await createClient();

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as "recovery" | "signup" | "email" })).error;

  if (!ok) return NextResponse.redirect(new URL("/entrar?erro=link", url.origin));
  return NextResponse.redirect(new URL(next, url.origin));
}
