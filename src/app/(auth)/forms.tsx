"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { signIn, signUp, requestPasswordReset, updatePassword, type AuthState } from "./actions";

function FormError({ state }: { state: AuthState }) {
  if (!state?.error) return null;
  return <div role="alert" className="rounded-xl border border-ukred/40 bg-ukred/10 px-4 py-3 text-sm text-[#ffb3ba]">{state.error}</div>;
}
function FormSuccess({ message }: { message: string }) {
  return (
    <div role="status" className="flex gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-[#b6f5d8]">
      <MailCheck className="h-5 w-5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function PasswordInput({ name, id, error, autoComplete }: { name: string; id: string; error?: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required aria-invalid={!!error} className="pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-subtle hover:text-ink" aria-label={show ? "Ocultar senha" : "Mostrar senha"}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function SignInForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && !state && <div role="alert" className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">O link expirou ou é inválido. Peça um novo.</div>}
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-mail" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state?.fieldErrors?.email} />
      </Field>
      <Field label="Senha" htmlFor="password" error={state?.fieldErrors?.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" error={state?.fieldErrors?.password} />
      </Field>
      <div className="flex justify-end">
        <Link href="/esqueci-senha" className="text-sm text-lilac hover:underline">Esqueci minha senha</Link>
      </div>
      <Button type="submit" loading={pending} className="w-full">Entrar</Button>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  if (state?.success) return <FormSuccess message={state.success} />;
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError state={state} />
      <Field label="Nome" htmlFor="name" error={state?.fieldErrors?.name}>
        <Input id="name" name="name" autoComplete="given-name" required aria-invalid={!!state?.fieldErrors?.name} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state?.fieldErrors?.email} />
      </Field>
      <Field label="Senha" htmlFor="password" error={state?.fieldErrors?.password} hint="Mínimo de 8 caracteres, com letras e números.">
        <PasswordInput id="password" name="password" autoComplete="new-password" error={state?.fieldErrors?.password} />
      </Field>
      <Button type="submit" loading={pending} className="w-full">Criar conta grátis</Button>
      <p className="text-center text-xs text-subtle">Ao criar a conta você concorda com o uso dos seus dados para acompanhar seu aprendizado.</p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  if (state?.success) return <FormSuccess message={state.success} />;
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError state={state} />
      <Field label="E-mail da conta" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" loading={pending} className="w-full">Enviar link</Button>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, undefined);
  if (state?.success) {
    return (
      <div className="space-y-4">
        <FormSuccess message={state.success} />
        <Link href="/dashboard" className="block text-center text-sm text-lilac hover:underline">Ir para o app</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError state={state} />
      <Field label="Nova senha" htmlFor="password" error={state?.fieldErrors?.password} hint="Mínimo de 8 caracteres, com letras e números.">
        <PasswordInput id="password" name="password" autoComplete="new-password" error={state?.fieldErrors?.password} />
      </Field>
      <Field label="Confirme a nova senha" htmlFor="confirm" error={state?.fieldErrors?.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" error={state?.fieldErrors?.confirm} />
      </Field>
      <Button type="submit" loading={pending} className="w-full">Salvar nova senha</Button>
    </form>
  );
}
