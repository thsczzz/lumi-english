"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";

export function UpgradeButton({ plan, label, className }: { plan: string; label: string; className?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <Button className={cn("w-full", className)} loading={busy} onClick={async () => {
        setBusy(true);
        try { const r = await api<{ url: string }>("/api/billing/checkout", { json: { plan } }); location.href = r.url; }
        catch (e) { setMsg((e as ApiError).message); setBusy(false); }
      }}>{label}</Button>
      {msg && <p className="text-sm text-warning" role="status">{msg}</p>}
    </div>
  );
}
