import Link from "next/link";
import Image from "next/image";
import { brand, MASCOT } from "@/config/brand";

export function Logo({ href = "/", compact }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label={`${brand.name} — início`}>
      <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-primary-soft ring-1 ring-primary/30 transition group-hover:ring-primary/60">
        <Image src={MASCOT.happy} alt="" width={30} height={30} className="translate-y-0.5" />
      </span>
      {!compact && (
        <span className="font-display text-xl font-bold tracking-tight">
          {brand.name}
          <span className="ml-1 align-super text-[10px] font-semibold text-lilac">EN</span>
        </span>
      )}
    </Link>
  );
}
