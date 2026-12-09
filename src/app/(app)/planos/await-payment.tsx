"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";

/** Depois do checkout: a Cakto avisa o app em segundos. Recarrega a página até o Premium aparecer. */
export function AwaitPayment() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 24) return;
    const t = setTimeout(() => { router.refresh(); setTries((n) => n + 1); }, 5000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return (
    <div role="status" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-sm">
      {tries < 24 ? <Spinner /> : null}
      <span>
        {tries < 24
          ? "Estamos confirmando seu pagamento. Isso costuma levar menos de um minuto (Pix e cartão). Esta página atualiza sozinha."
          : "Ainda não recebemos a confirmação. Se pagou com boleto, ela chega em até 3 dias úteis. Se pagou com Pix ou cartão e nada mudou, fale com o suporte."}
      </span>
    </div>
  );
}
