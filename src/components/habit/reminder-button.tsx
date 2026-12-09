"use client";
import { useState, useSyncExternalStore } from "react";
import { BellRing, CalendarPlus, Download, X } from "lucide-react";
import { buildIcs, googleCalendarUrl, parseTime } from "@/lib/reminder";
import { Button, buttonClass } from "@/components/ui/button";

const KEY = "lumi-reminder-time";
const EVENT = "lumi-reminder-change";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}
function readSaved() {
  const t = localStorage.getItem(KEY);
  return t && parseTime(t) ? t : null;
}

/** Cria um lembrete diário no calendário do aluno (Google Agenda ou .ics). */
export function ReminderButton({ goal }: { goal: number }) {
  const [open, setOpen] = useState(false);
  const saved = useSyncExternalStore(subscribe, readSaved, () => null);
  const [edited, setTime] = useState<string | null>(null);
  const time = edited ?? saved ?? "20:00";

  const appUrl = typeof window !== "undefined" ? `${window.location.origin}/dashboard` : "/dashboard";
  const valid = Boolean(parseTime(time));

  function remember() {
    localStorage.setItem(KEY, time);
    window.dispatchEvent(new Event(EVENT));
  }

  function downloadIcs() {
    remember();
    const blob = new Blob([buildIcs(time, goal, appUrl)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lembrete-lumi.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  return (
    <div className="relative">
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <BellRing className="h-4 w-4" /> {saved ? `Lembrete às ${saved}` : "Criar lembrete diário"}
      </Button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-[min(20rem,85vw)] rounded-2xl border-2 border-ink bg-surface p-4 shadow-[4px_4px_0_var(--color-stamp)]">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">Lembrete todo dia</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="text-subtle hover:text-ink"><X className="h-4 w-4" /></button>
          </div>
          <p className="mt-1 text-sm text-muted">Quem estuda sempre no mesmo horário mantém a sequência por muito mais tempo. Escolha a hora e adicione na sua agenda: o celular avisa você.</p>
          <label className="mt-3 flex items-center gap-2 text-sm">
            Horário
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="rounded-lg border border-line-strong bg-surface px-2 py-1 font-semibold" />
          </label>
          <div className="mt-4 grid gap-2">
            <a href={valid ? googleCalendarUrl(time, goal, appUrl) : undefined} target="_blank" rel="noopener noreferrer" onClick={remember}
              className={buttonClass("primary", "sm", !valid ? "pointer-events-none opacity-50" : undefined)}>
              <CalendarPlus className="h-4 w-4" /> Adicionar no Google Agenda
            </a>
            <Button type="button" variant="secondary" size="sm" disabled={!valid} onClick={downloadIcs}>
              <Download className="h-4 w-4" /> iPhone, Outlook e outros (.ics)
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
