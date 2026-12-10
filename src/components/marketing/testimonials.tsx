import { Quote } from "lucide-react";
import type { Testimonial } from "@/lib/sales";

/** Depoimentos reais cadastrados em Admin > Lançamento. Sem depoimentos, a seção não aparece. */
export function Testimonials({ items }: { items: Testimonial[] }) {
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20" aria-labelledby="depoimentos">
      <h2 id="depoimentos" className="font-display text-3xl md:text-4xl">Quem já está <span className="marker">usando</span></h2>
      <ul className="mt-8 grid gap-5 md:grid-cols-3">
        {items.map((t, i) => (
          <li key={i} className="rounded-2xl border-2 border-ink bg-surface p-5 shadow-[4px_4px_0_var(--color-stamp)]">
            <Quote className="h-5 w-5 text-primary" />
            <p className="mt-3 text-[0.95rem]">{t.text}</p>
            <p className="mt-4 font-semibold">{t.name}</p>
            {t.detail && <p className="text-xs text-subtle">{t.detail}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
