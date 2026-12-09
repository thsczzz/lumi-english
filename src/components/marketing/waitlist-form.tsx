"use client";
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { STREAMING_SERVICES } from "@/lib/launch";

export function WaitlistForm({ defaultEmail }: { defaultEmail?: string | null }) {
  const [services, setServices] = useState<string[]>(["netflix"]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <div className="rounded-2xl border-2 border-ink bg-surface p-6 text-ink shadow-[4px_4px_0_var(--color-marker)]" role="status">
        <p className="flex items-center gap-2 font-display text-2xl"><Check className="h-6 w-6 text-success" /> Você está na lista!</p>
        <p className="mt-2 text-muted">Avisamos assim que a extensão estiver pronta. Quem está na lista testa primeiro.</p>
      </div>
    );
  }

  return (
    <form
      className="space-y-4 rounded-2xl border-2 border-ink bg-surface p-5 text-ink shadow-[4px_4px_0_var(--color-marker)] sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        try {
          await api("/api/waitlist", { json: {
            email: String(f.get("email") ?? ""),
            name: String(f.get("name") ?? "") || undefined,
            whatsapp: String(f.get("whatsapp") ?? "") || undefined,
            services,
          } });
          setDone(true);
        } catch (err) {
          const e2 = err as ApiError;
          const issue = (e2.data?.issues as { message: string }[] | undefined)?.[0]?.message;
          setError(issue ?? e2.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">Seu nome
          <Input name="name" autoComplete="given-name" maxLength={80} className="mt-1" placeholder="Como te chamamos?" />
        </label>
        <label className="block text-sm font-medium">E-mail
          <Input name="email" type="email" required autoComplete="email" maxLength={254} defaultValue={defaultEmail ?? ""} className="mt-1" placeholder="voce@email.com" />
        </label>
      </div>
      <label className="block text-sm font-medium">WhatsApp <span className="font-normal text-subtle">(opcional, para avisarmos primeiro)</span>
        <Input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} className="mt-1" placeholder="(11) 91234-5678" />
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Onde você assiste?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {STREAMING_SERVICES.map((s) => {
            const on = services.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => setServices((cur) => on ? cur.filter((x) => x !== s.id) : [...cur, s.id])}
                className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition", on ? "border-ink bg-marker text-night" : "border-line-strong text-muted hover:text-ink")}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      {error && <p className="text-sm text-ukred" role="alert">{error}</p>}
      <Button type="submit" size="lg" loading={busy} className="w-full">Quero testar primeiro</Button>
      <p className="text-center text-xs text-subtle">Sem spam. Só avisamos quando a extensão sair.</p>
    </form>
  );
}
