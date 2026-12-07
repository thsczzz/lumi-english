"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Modal({ open, onClose, title, children, className, dismissable = true }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; className?: string; dismissable?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && dismissable) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose, dismissable]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && dismissable) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cn("max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line-strong bg-surface p-6 outline-none animate-fade-up sm:max-w-lg sm:rounded-3xl", className)}>
        {(title || dismissable) && (
          <div className="mb-4 flex items-center justify-between gap-4">
            {title ? <h2 className="font-display text-xl font-semibold">{title}</h2> : <span />}
            {dismissable && (
              <button onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-subtle hover:bg-white/5 hover:text-ink"><X className="h-5 w-5" /></button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
