"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";

export function UpgradeButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <Button className="w-full" loading={busy} onClick={async () => {
        setBusy(true);
        try { const r = await api<{ url: string }>("/api/billing/checkout", { method: "POST" }); location.href = r.url; }
        catch (e) { setMsg((e as ApiError).message); }
        finally { setBusy(false); }
      }}>Assinar Premium</Button>
      {msg && <p className="text-sm text-warning" role="status">{msg}</p>}
    </div>
  );
}
