import { ShieldCheck, Wallet, XCircle } from "lucide-react";
import { GUARANTEE_DAYS } from "@/lib/sales";
import { cn } from "@/lib/cn";

/** Três garantias curtas embaixo dos planos: tiram o medo de assinar. */
export function TrustRow({ className, dark }: { className?: string; dark?: boolean }) {
  const items = [
    { icon: ShieldCheck, text: `${GUARANTEE_DAYS} dias de garantia: não gostou, devolvemos o dinheiro` },
    { icon: XCircle, text: "Sem fidelidade: cancele quando quiser" },
    { icon: Wallet, text: "Pix ou cartão, em reais" },
  ];
  return (
    <ul className={cn("grid gap-3 text-sm sm:grid-cols-3", className)}>
      {items.map(({ icon: Icon, text }) => (
        <li key={text} className={cn("flex items-start gap-2", dark ? "text-white/80" : "text-muted")}>
          <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", dark ? "text-marker" : "text-success")} /> {text}
        </li>
      ))}
    </ul>
  );
}
