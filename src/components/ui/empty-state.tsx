import { Mascot } from "@/components/mascot/mascot";
import type { MascotVariant } from "@/config/brand";
import { cn } from "@/lib/cn";

export function EmptyState({ title, description, action, mascot = "sleep", className }: { title: string; description?: string; action?: React.ReactNode; mascot?: MascotVariant; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-12 text-center", className)}>
      <Mascot variant={mascot} size={110} />
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
