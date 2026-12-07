"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X, Trophy } from "lucide-react";
import { cn } from "@/lib/cn";

type ToastKind = "success" | "error" | "info" | "achievement";
type Toast = { id: number; kind: ToastKind; title: string; description?: string };
const Ctx = createContext<{ toast: (t: Omit<Toast, "id">) => void }>({ toast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { ...t, id }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), t.kind === "achievement" ? 6000 : 4200);
  }, []);
  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[90] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6" aria-live="polite">
        {items.map((t) => {
          const Icon = t.kind === "success" ? CheckCircle2 : t.kind === "error" ? AlertTriangle : t.kind === "achievement" ? Trophy : Info;
          return (
            <div key={t.id} className={cn("pointer-events-auto flex w-full max-w-sm animate-pop items-start gap-3 rounded-2xl border p-4 shadow-2xl backdrop-blur-md",
              t.kind === "error" ? "border-ukred/40 bg-[#2a1218]/95" : t.kind === "achievement" ? "border-warning/40 bg-[#231c10]/95" : "border-line-strong bg-surface-2/95")}>
              <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", t.kind === "error" ? "text-[#ff7a86]" : t.kind === "success" ? "text-success" : t.kind === "achievement" ? "text-warning" : "text-lilac")} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
              </div>
              <button aria-label="Fechar" className="text-subtle hover:text-ink" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))}>
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx).toast;
}
