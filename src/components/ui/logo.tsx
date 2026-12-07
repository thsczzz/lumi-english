import Link from "next/link";
import Image from "next/image";
import { brand, MASCOT } from "@/config/brand";
import { cn } from "@/lib/cn";

/** Logotipo: o mascote + "Lumi" em serifa + "EN" no formato de uma legenda. */
export function Logo({ href = "/", compact, onDark }: { href?: string; compact?: boolean; onDark?: boolean }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2" aria-label={`${brand.name} — início`}>
      <Image src={MASCOT.wave} alt="" width={40} height={40} className="h-10 w-10 transition group-hover:-rotate-6" />
      {!compact && (
        <span className="flex items-center gap-1.5">
          <span className={cn("font-display text-[1.6rem] leading-none", onDark ? "text-white" : "text-ink")}>{brand.name}</span>
          <span className={cn("rounded px-1 py-px text-[10px] font-bold leading-tight", onDark ? "bg-marker text-ink" : "bg-ink text-white")}>EN</span>
        </span>
      )}
    </Link>
  );
}
