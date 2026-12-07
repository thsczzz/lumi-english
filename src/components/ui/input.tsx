import { forwardRef } from "react";
import { cn } from "@/lib/cn";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={cn("h-11 w-full rounded-xl border border-line-strong bg-surface-2 px-3.5 text-[0.95rem] text-ink placeholder:text-subtle outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30 aria-[invalid=true]:border-ukred", className)}
      {...rest}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn("w-full rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-subtle outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30", className)}
      {...rest}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn("h-11 w-full rounded-xl border border-line-strong bg-surface-2 px-3 text-[0.95rem] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/30", className)} {...rest}>
      {children}
    </select>
  );
});

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor?: string; error?: string | null; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink/90">{label}</label>
      {children}
      {error ? <p className="text-sm text-[#ff7a86]" role="alert">{error}</p> : hint ? <p className="text-xs text-subtle">{hint}</p> : null}
    </div>
  );
}
