import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { IDENTITY_HEADER, signIdentity, verifyAccessToken, type Identity } from "@/lib/auth-token";

const PROTECTED = ["/dashboard", "/catalogo", "/assistir", "/atividade", "/palavras", "/meu-filme", "/revisao", "/perfil", "/conquistas", "/progresso", "/planos", "/onboarding", "/admin"];
const AUTH_PAGES = ["/entrar", "/cadastro"];

/**
 * Roda antes de cada página e rota de API:
 * - renova a sessão quando o token venceu;
 * - verifica o usuário UMA vez (localmente quando possível) e repassa a
 *   identidade assinada para a página/rota, que não precisa verificar de novo;
 * - redireciona páginas protegidas para o login.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Nunca aceite este cabeçalho vindo do navegador.
  const headers = new Headers(request.headers);
  headers.delete(IDENTITY_HEADER);
  if (!url || !key || !serviceKey) return NextResponse.next({ request: { headers } });

  const cookiesToSet: { name: string; value: string; options: Parameters<NextResponse["cookies"]["set"]>[2] }[] = [];
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(toSet) {
        toSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          cookiesToSet.push({ name, value, options });
        });
      },
    },
  });

  let identity: Identity | null = null;
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (hasAuthCookie) {
    // getSession lê o cookie e só vai ao servidor se o token tiver vencido (para renovar).
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      const local = await verifyAccessToken(token, process.env.SUPABASE_JWT_SECRET);
      if (local !== undefined) identity = local;
      else {
        // Chaves assimétricas: verificação local; chave HS256 sem segredo: consulta o servidor.
        const { data: c } = await supabase.auth.getClaims();
        identity = c?.claims?.sub ? { sub: c.claims.sub, email: typeof c.claims.email === "string" ? c.claims.email : null } : null;
      }
    }
  }

  // Cookies atualizados também valem para o restante desta requisição.
  if (cookiesToSet.length) headers.set("cookie", request.cookies.toString());
  if (identity) headers.set(IDENTITY_HEADER, await signIdentity(identity, serviceKey));

  const path = request.nextUrl.pathname;
  let response: NextResponse;
  if (!identity && PROTECTED.some((p) => path === p || path.startsWith(p + "/"))) {
    const to = request.nextUrl.clone();
    to.pathname = "/entrar";
    to.search = `?next=${encodeURIComponent(path)}`;
    response = NextResponse.redirect(to);
  } else if (identity && AUTH_PAGES.includes(path)) {
    const to = request.nextUrl.clone();
    to.pathname = "/dashboard";
    to.search = "";
    response = NextResponse.redirect(to);
  } else {
    response = NextResponse.next({ request: { headers } });
  }
  cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  return response;
}

export const config = {
  // Inclui /api: as rotas também recebem a identidade já verificada.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|mascot/).*)"],
};
