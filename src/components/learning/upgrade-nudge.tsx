import { Crown } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { brl } from "@/lib/launch";

/**
 * Lembrete de upgrade no Início para quem está no plano com limite.
 * Só aparece quando faz sentido: perto do limite do dia ou com títulos exclusivos bloqueados.
 */
export function UpgradeNudge({ used, limit, lockedTitles, planName, diffCents }: {
  used: number; limit: number | null; lockedTitles: number; planName: string; diffCents: number | null;
}) {
  const nearLimit = limit !== null && limit > 0 && used >= Math.ceil(limit * 0.6);
  if (!nearLimit && lockedTitles === 0) return null;
  const extra = diffCents && diffCents > 0 ? ` por mais ${brl(diffCents)}/mês` : "";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-night p-4 text-white shadow-[4px_4px_0_var(--color-marker)] sm:flex-row sm:items-center">
      <Crown className="hidden h-6 w-6 shrink-0 text-marker sm:block" />
      <p className="flex-1 text-sm">
        {nearLimit
          ? <><b>Você já fez {used} de {limit} atividades hoje.</b> No {planName} elas não têm limite{lockedTitles ? <> e você libera {lockedTitles} {lockedTitles === 1 ? "título exclusivo" : "títulos exclusivos"}</> : null}{extra}.</>
          : <><b>{lockedTitles} {lockedTitles === 1 ? "título exclusivo" : "títulos exclusivos"} esperando por você.</b> No {planName} eles ficam liberados, com atividades sem limite{extra}.</>}
      </p>
      <ButtonLink href="/planos?de=inicio" size="sm" className="bg-marker text-ink shadow-[0_2px_0_#b39200] hover:bg-[#ffd633]">Conhecer o {planName}</ButtonLink>
    </div>
  );
}
