"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/toast";

export const GOAL_OPTIONS = [5, 10, 15, 20, 30, 45, 60];

/** Troca a meta diária ali mesmo, sem ir ao perfil. */
export function GoalPicker({ value }: { value: number }) {
  const [goal, setGoal] = useState(value);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const toast = useToast();

  async function change(next: number) {
    const prev = goal;
    setGoal(next);
    setSaving(true);
    try {
      await api("/api/profile", { json: { daily_goal_minutes: next } });
      toast({ kind: "success", title: `Meta diária: ${next} minutos` });
      router.refresh();
    } catch (err) {
      setGoal(prev);
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <label className="inline-flex items-center gap-2 text-sm text-muted">
      Meta
      <select
        aria-label="Meta diária em minutos"
        value={goal}
        disabled={saving}
        onChange={(e) => change(Number(e.target.value))}
        className="rounded-lg border border-line-strong bg-surface px-2 py-1 font-semibold text-ink disabled:opacity-60"
      >
        {(GOAL_OPTIONS.includes(goal) ? GOAL_OPTIONS : [...GOAL_OPTIONS, goal].sort((a, b) => a - b)).map((m) => (
          <option key={m} value={m}>{m} min/dia</option>
        ))}
      </select>
    </label>
  );
}
