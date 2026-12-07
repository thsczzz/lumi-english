"use client";
import { useSyncExternalStore } from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/cn";

export type ThemeChoice = "light" | "dark" | "system";
const KEY = "lumi-theme";

/** Script que roda antes da página aparecer, para não piscar o tema errado. */
export const themeBootScript = `try{var t=localStorage.getItem("${KEY}");if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark"}catch(e){}`;

function apply(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

export function setTheme(choice: ThemeChoice) {
  try { localStorage.setItem(KEY, choice); } catch {}
  apply(choice);
  window.dispatchEvent(new Event("lumi-theme"));
}

function readChoice(): ThemeChoice {
  try {
    const t = localStorage.getItem(KEY);
    return t === "dark" || t === "system" ? t : "light";
  } catch { return "light"; }
}

function subscribe(cb: () => void) {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => { if (readChoice() === "system") apply("system"); cb(); };
  window.addEventListener("lumi-theme", cb);
  window.addEventListener("storage", cb);
  mq.addEventListener("change", onSystem);
  return () => { window.removeEventListener("lumi-theme", cb); window.removeEventListener("storage", cb); mq.removeEventListener("change", onSystem); };
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(subscribe, readChoice, () => "light");
}

/** Botão compacto: alterna entre claro e escuro. */
export function ThemeToggle({ className, onDark }: { className?: string; onDark?: boolean }) {
  const choice = useTheme();
  const isDark = choice === "dark" || (choice === "system" && typeof window !== "undefined" && document.documentElement.dataset.theme === "dark");
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Usar tema claro" : "Usar tema escuro"}
      title={isDark ? "Tema claro" : "Tema escuro"}
      className={cn("grid h-9 w-9 place-items-center rounded-lg transition", onDark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-muted hover:bg-ink/5 hover:text-ink", className)}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}

/** Seletor completo (perfil): claro, escuro ou igual ao sistema. */
export function ThemePicker() {
  const choice = useTheme();
  const opts: { v: ThemeChoice; label: string; icon: typeof Sun }[] = [
    { v: "light", label: "Claro", icon: Sun },
    { v: "dark", label: "Escuro", icon: Moon },
    { v: "system", label: "Igual ao sistema", icon: Monitor },
  ];
  return (
    <div role="radiogroup" aria-label="Tema" className="flex flex-wrap gap-2">
      {opts.map(({ v, label, icon: Icon }) => (
        <button key={v} type="button" role="radio" aria-checked={choice === v} onClick={() => setTheme(v)}
          className={cn("inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition",
            choice === v ? "border-primary bg-primary-soft text-ink" : "border-line-strong text-muted hover:text-ink")}>
          <Icon className="h-4 w-4" /> {label}
        </button>
      ))}
    </div>
  );
}
