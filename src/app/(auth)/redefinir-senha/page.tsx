import { ResetForm } from "../forms";

export const metadata = { title: "Nova senha" };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight">Crie uma nova senha</h1>
      <p className="mb-8 mt-2 text-muted">Escolha uma senha que você não usa em outros sites.</p>
      <ResetForm />
    </>
  );
}
