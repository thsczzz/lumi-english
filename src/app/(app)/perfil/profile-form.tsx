"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, KeyRound } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { ThemePicker } from "@/components/ui/theme-toggle";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { CEFR_INFO, CEFR_LEVELS, type Cefr } from "@/lib/cefr";
import { signOut } from "@/app/(auth)/actions";

export function ProfileForm({ email, initial }: { email: string; initial: { full_name: string; daily_goal_minutes: number; subtitles: string; level: Cefr; memberSince: string } }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [savingLevel, setSavingLevel] = useState(false);
  const toast = useToast();
  const router = useRouter();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/profile", { json: { full_name: form.full_name, daily_goal_minutes: form.daily_goal_minutes, preferences: { subtitles: form.subtitles }, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
      toast({ kind: "success", title: "Preferências salvas" });
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function saveLevel() {
    setSavingLevel(true);
    try {
      await api("/api/onboarding/level", { json: { level: form.level } });
      toast({ kind: "success", title: `Nível alterado para ${form.level}` });
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setSavingLevel(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Conta" subtitle={`${email} · membro desde ${new Date(initial.memberSince).toLocaleDateString("pt-BR")}`} />
        <form onSubmit={save} className="space-y-4 p-5">
          <Field label="Nome" htmlFor="name"><Input id="name" value={form.full_name} maxLength={80} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Meta diária" htmlFor="goal">
              <Select id="goal" value={form.daily_goal_minutes} onChange={(e) => setForm({ ...form, daily_goal_minutes: Number(e.target.value) })}>
                {[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutos por dia</option>)}
              </Select>
            </Field>
            <Field label="Legendas padrão" htmlFor="subs">
              <Select id="subs" value={form.subtitles} onChange={(e) => setForm({ ...form, subtitles: e.target.value })}>
                <option value="en">Inglês</option><option value="both">Inglês + Português</option><option value="pt">Português</option><option value="off">Desativadas</option>
              </Select>
            </Field>
          </div>
          <div className="flex justify-end"><Button type="submit" loading={saving}>Salvar</Button></div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Nível de inglês" subtitle="O Lumi também sugere mudanças com base no seu desempenho ao longo do tempo." />
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
          <Field label="Nível atual" htmlFor="level">
            <Select id="level" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Cefr })}>
              {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l} — {CEFR_INFO[l].name}</option>)}
            </Select>
          </Field>
          <Button variant="secondary" onClick={saveLevel} loading={savingLevel} disabled={form.level === initial.level}>Alterar nível</Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Aparência" subtitle="Fica salvo neste navegador." />
        <div className="p-5"><ThemePicker /></div>
      </Card>

      <Card>
        <CardHeader title="Segurança" />
        <div className="flex flex-wrap gap-3 p-5">
          <Link href="/esqueci-senha" className="inline-flex items-center gap-2 rounded-xl border border-line-strong px-4 py-2.5 text-sm hover:bg-ink/5"><KeyRound className="h-4 w-4" /> Trocar senha por e-mail</Link>
          <form action={signOut}><Button variant="outline" type="submit"><LogOut className="h-4 w-4" /> Sair da conta</Button></form>
        </div>
      </Card>
    </div>
  );
}
