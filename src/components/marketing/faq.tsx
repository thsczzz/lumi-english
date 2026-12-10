import { ChevronDown } from "lucide-react";
import { FAQ } from "@/lib/sales";
import { cn } from "@/lib/cn";

/** Perguntas frequentes que travam a compra (preço, cancelamento, reembolso, nível). */
export function Faq({ className, only }: { className?: string; only?: number }) {
  const items = only ? FAQ.slice(0, only) : FAQ;
  return (
    <div className={cn("divide-y divide-line rounded-2xl border border-line bg-surface", className)}>
      {items.map(({ q, a }) => (
        <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
            {q}
            <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" />
          </summary>
          <p className="mt-2 text-sm text-muted">{a}</p>
        </details>
      ))}
    </div>
  );
}
