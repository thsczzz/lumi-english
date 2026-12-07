"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Send, Plus, MessageCircle, Coffee, Plane, Briefcase, Stethoscope, ShoppingBag, BookOpen, Trash2 } from "lucide-react";
import { Mascot } from "@/components/mascot/mascot";
import { LevelBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { Spinner } from "@/components/ui/spinner";
import type { Cefr } from "@/lib/cefr";
import { cn } from "@/lib/cn";

type Msg = { id: string; role: "user" | "assistant"; content: string };
type Conv = { id: string; title: string; scenario: string | null; updated_at: string };

const SCENARIOS = [
  { icon: Coffee, label: "Pedir um café", scenario: "Ordering coffee at a café in London. You are the barista." },
  { icon: Plane, label: "No aeroporto", scenario: "Checking in at an airport. You are the airline agent." },
  { icon: Briefcase, label: "Entrevista de emprego", scenario: "A job interview for a junior position. You are the interviewer." },
  { icon: ShoppingBag, label: "Fazendo compras", scenario: "Shopping for clothes. You are the shop assistant." },
  { icon: Stethoscope, label: "Consulta médica", scenario: "A visit to the doctor. You are the doctor." },
];
const PROMPTS = ["Qual a diferença entre 'make' e 'do'?", "Me explica o present perfect com exemplos", "Let's talk about movies!", "Como digo 'estou com saudade' em inglês?"];

export function Chat({ conversations, conversation, initialMessages, level, limit, used }: { conversations: Conv[]; conversation: Conv | null; initialMessages: Msg[]; level: Cefr; limit: number | null; used: number }) {
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [convId, setConvId] = useState<string | null>(conversation?.id ?? null);
  const [scenario, setScenario] = useState<string | null>(conversation?.scenario ?? null);
  const [count, setCount] = useState(used);
  const bottom = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  async function send(text: string, sc: string | null = scenario) {
    const msg = text.trim();
    if (!msg || streaming) return;
    setInput("");
    setStreaming(true);
    const uid = `u${Date.now()}`;
    const aid = `a${Date.now()}`;
    setMessages((m) => [...m, { id: uid, role: "user", content: msg }, { id: aid, role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId: convId, message: msg, scenario: sc }) });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Não foi possível enviar.");
      }
      const newId = res.headers.get("X-Conversation-Id");
      if (newId && !convId) { setConvId(newId); window.history.replaceState(null, "", `/conversar?c=${newId}`); }
      setCount((c) => c + 1);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        setMessages((m) => m.map((x) => (x.id === aid ? { ...x, content: x.content + chunk } : x)));
      }
      router.refresh();
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== aid));
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setStreaming(false);
    }
  }

  async function removeConv(id: string) {
    if (!confirm("Apagar esta conversa?")) return;
    const { createBrowserClient } = await import("@supabase/ssr");
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { error } = await sb.from("chat_conversations").delete().eq("id", id);
    if (error) toast({ kind: "error", title: "Não foi possível apagar." });
    if (id === convId) router.push("/conversar"); else router.refresh();
  }

  const limitReached = limit !== null && count >= limit;

  return (
    <div className="grid h-[calc(100dvh-11rem)] gap-4 md:h-[calc(100dvh-5rem)] lg:grid-cols-[260px_1fr]">
      <aside className="hidden flex-col overflow-hidden rounded-2xl border border-line bg-surface lg:flex">
        <div className="border-b border-line p-3">
          <Link href="/conversar" className="flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"><Plus className="h-4 w-4" /> Nova conversa</Link>
        </div>
        <ul className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {conversations.length === 0 && <li className="p-3 text-sm text-subtle">Suas conversas aparecem aqui.</li>}
          {conversations.map((c) => (
            <li key={c.id} className="group flex items-center">
              <Link href={`/conversar?c=${c.id}`} className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm", c.id === convId ? "bg-primary-soft text-ink" : "text-muted hover:bg-white/5")}>
                <MessageCircle className="h-4 w-4 shrink-0" /><span className="truncate">{c.title}</span>
              </Link>
              <button onClick={() => removeConv(c.id)} aria-label="Apagar conversa" className="p-1.5 text-subtle opacity-0 hover:text-ukred group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <header className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Mascot variant="happy" size={36} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Lumi, seu professor</p>
            <p className="truncate text-xs text-muted">{scenario ? `Simulação: ${SCENARIOS.find((s) => s.scenario === scenario)?.label ?? scenario}` : "Pergunte em português ou converse em inglês"}</p>
          </div>
          <LevelBadge level={level} />
          <Link href="/conversar" className="rounded-lg p-2 text-muted hover:bg-white/5 lg:hidden" aria-label="Nova conversa"><Plus className="h-5 w-5" /></Link>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {messages.length === 0 ? (
            <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center">
              <Mascot variant="wave" size={120} float />
              <h1 className="mt-4 font-display text-2xl font-bold">Sobre o que vamos conversar?</h1>
              <p className="mt-1 text-sm text-muted">Eu adapto as respostas ao seu nível ({level}) e corrijo seus erros sem interromper a conversa.</p>
              <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                {PROMPTS.map((p) => <button key={p} onClick={() => send(p, null)} className="rounded-xl border border-line-strong px-3 py-2.5 text-left text-sm hover:border-primary/50 hover:bg-white/[0.03]">{p}</button>)}
              </div>
              <p className="mt-6 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-subtle"><BookOpen className="h-3.5 w-3.5" /> Simular uma situação real</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {SCENARIOS.map(({ icon: Icon, label, scenario: sc }) => (
                  <button key={label} onClick={() => { setScenario(sc); void send("Hi! Let's start.", sc); }} className="flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1.5 text-sm hover:border-primary/50"><Icon className="h-4 w-4 text-lilac" />{label}</button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed", m.role === "user" ? "rounded-br-md bg-primary text-white" : "rounded-bl-md bg-surface-2")}>
                  {m.content || <Spinner className="h-4 w-4 text-muted" />}
                </div>
              </div>
            ))
          )}
          <div ref={bottom} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="border-t border-line p-3">
          {limitReached ? (
            <p className="rounded-xl bg-warning/10 px-4 py-3 text-center text-sm text-warning">Você usou as {limit} mensagens de hoje do seu plano. <Link href="/planos" className="font-semibold underline">Ver planos</Link></p>
          ) : (
            <div className="flex items-end gap-2">
              <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={2000} placeholder="Escreva em inglês ou português…" aria-label="Mensagem"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
                className="max-h-36 min-h-11 flex-1 resize-none rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2.5 outline-none focus:border-primary" />
              <button type="submit" disabled={!input.trim() || streaming} aria-label="Enviar" className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-white transition hover:bg-primary-hover disabled:opacity-40">
                {streaming ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          )}
          {limit !== null && !limitReached && <p className="mt-1.5 text-right text-[11px] text-subtle">{Math.max(0, limit - count)} mensagens restantes hoje</p>}
        </form>
      </section>
    </div>
  );
}
