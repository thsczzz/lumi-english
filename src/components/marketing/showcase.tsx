import { Crown } from "lucide-react";
import { CoverImage } from "@/components/ui/cover-image";
import { KIND_LABELS } from "@/lib/format";
import type { ShowcaseItem } from "@/server/sales";

/** Grade de capas reais do catálogo: mostra o que a pessoa vai assistir. */
export function Showcase({ items, premiumLabel }: { items: ShowcaseItem[]; premiumLabel?: string }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((v) => (
        <li key={v.id} className="group relative aspect-[16/10] overflow-hidden rounded-xl border-2 border-ink bg-night shadow-[3px_3px_0_var(--color-stamp)]">
          <CoverImage src={v.cover_url} lazy className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
          {v.is_premium && premiumLabel && (
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded bg-marker px-1.5 py-0.5 text-[10px] font-bold uppercase text-night"><Crown className="h-3 w-3" /> {premiumLabel}</span>
          )}
          <div className="absolute inset-x-0 bottom-0 p-3 text-white">
            <p className="line-clamp-1 font-semibold">{v.title}</p>
            <p className="text-xs text-white/70">{KIND_LABELS[v.kind] ?? v.kind} · {v.cefr_level}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
