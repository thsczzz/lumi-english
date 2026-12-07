"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { CEFR_INFO, levelIndex, type Cefr } from "@/lib/cefr";

export function LevelSuggestion({ current, suggested }: { current: Cefr; suggested: Cefr }) {
  const [busy, setBusy] = useState<"yes" | "no" | null>(null);
  const router = useRouter();
  const toast = useToast();
  const up = levelIndex(suggested) > levelIndex(current);
  async function answer(accept: boolean) {
    setBusy(accept ? "yes" : "no");
    try {
      await api("/api/profile/level-suggestion", { json: { accept } });
      if (accept) toast({ kind: "success", title: `Nível atualizado para ${suggested}` });
      router.refresh();
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
      setBusy(null);
    }
  }
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-primary/30 bg-primary-soft p-4 sm:flex-row sm:items-center">
      <Icon className="h-6 w-6 shrink-0 text-lilac" />
      <p className="flex-1 text-sm">
        {up
          ? <>Seu desempenho nas últimas atividades foi excelente. Quer passar para o nível <b>{suggested}</b> ({CEFR_INFO[suggested].name})?</>
          : <>As últimas atividades estão difíceis. Quer ajustar para <b>{suggested}</b> ({CEFR_INFO[suggested].name}) por um tempo?</>}
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" loading={busy === "no"} onClick={() => answer(false)}>Agora não</Button>
        <Button size="sm" loading={busy === "yes"} onClick={() => answer(true)}>Mudar para {suggested}</Button>
      </div>
    </div>
  );
}
