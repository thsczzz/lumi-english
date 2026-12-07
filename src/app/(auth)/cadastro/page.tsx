import Link from "next/link";
import { SignUpForm } from "../forms";

export const metadata = { title: "Criar conta" };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight">Crie sua conta</h1>
      <p className="mb-8 mt-2 text-muted">Leva menos de um minuto. Depois descobrimos seu nível.</p>
      <SignUpForm />
      <p className="mt-8 text-center text-sm text-muted">
        Já tem conta? <Link href="/entrar" className="font-semibold text-lilac hover:underline">Entrar</Link>
      </p>
    </>
  );
}
