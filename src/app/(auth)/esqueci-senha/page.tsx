import Link from "next/link";
import { ForgotForm } from "../forms";

export const metadata = { title: "Recuperar senha" };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight">Recuperar senha</h1>
      <p className="mb-8 mt-2 text-muted">Enviaremos um link para você criar uma nova senha.</p>
      <ForgotForm />
      <p className="mt-8 text-center text-sm text-muted"><Link href="/entrar" className="font-semibold text-lilac hover:underline">Voltar para o login</Link></p>
    </>
  );
}
