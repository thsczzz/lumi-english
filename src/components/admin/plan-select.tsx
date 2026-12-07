"use client";
import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";

export function PlanSelect({ userId, plans, current }: { userId: string; plans: { id: string; name: string }[]; current: string }) {
  const [value, setValue] = useState(current);
  const toast = useToast();
  async function change(plan_id: string) {
    const prev = value;
    setValue(plan_id);
    try {
      await api(`/api/admin/users/${userId}/plan`, { json: { plan_id, months: plan_id === "free" ? 0 : 1 } });
      toast({ kind: "success", title: plan_id === "free" ? "Plano alterado para Gratuito" : "Plano concedido por 30 dias (cortesia)" });
    } catch (e) {
      setValue(prev);
      toast({ kind: "error", title: (e as Error).message });
    }
  }
  return (
    <select aria-label="Plano" value={value} onChange={(e) => change(e.target.value)} className="h-9 rounded-lg border border-line bg-surface-2 px-2 text-sm">
      {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}
