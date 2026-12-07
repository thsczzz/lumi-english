import { cn } from "@/lib/cn";
import { CEFR_INFO, type Cefr } from "@/lib/cefr";

type Tone = "default" | "primary" | "success" | "warning" | "danger" | "blue";
const tones: Record<Tone, string> = {
  default: "bg-ink/[0.06] text-muted border-line",
  primary: "bg-primary-soft text-lilac border-primary/30",
  success: "bg-success/10 text-success border-success/25",
  warning: "bg-warning/10 text-warning border-warning/25",
  danger: "bg-ukred/10 text-ukred border-ukred/30",
  blue: "bg-primary-soft text-ukblue border-ukblue/25",
};

export function Badge({ tone = "default", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>{children}</span>;
}

const levelTone: Record<Cefr, string> = {
  A1: "bg-[#dfe6fb] text-[#1f339a]",
  A2: "bg-[#c4d1f8] text-[#1f339a]",
  B1: "bg-[#8ea6f0] text-[#0f1a52]",
  B2: "bg-primary text-white",
  C1: "bg-primary-strong text-white",
  C2: "bg-night text-marker",
};

export function LevelBadge({ level, withName, className }: { level: Cefr; withName?: boolean; className?: string }) {
  return (
    <span title={`${level} — ${CEFR_INFO[level].name}`} className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold tracking-wide", levelTone[level], className)}>
      {level}
      {withName && <span className="font-medium opacity-80">· {CEFR_INFO[level].name}</span>}
    </span>
  );
}
