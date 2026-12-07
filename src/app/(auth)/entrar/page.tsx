import Link from "next/link";
import { SignInForm } from "../forms";

export const metadata = { title: "Entrar" };

export default async function Page({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight">Bem-vindo de volta</h1>
      <p className="mb-8 mt-2 text-muted">Continue de onde parou.</p>
      <SignInForm next={typeof sp.next === "string" ? sp.next : undefined} linkError={sp.erro === "link"} />
      <p className="mt-8 text-center text-sm text-muted">
        Ainda não tem conta? <Link href="/cadastro" className="font-semibold text-lilac hover:underline">Criar conta</Link>
      </p>
    </>
  );
}
