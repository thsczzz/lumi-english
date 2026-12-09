"use client";
import { useEffect } from "react";
import { REF_COOKIE, VISITOR_COOKIE } from "@/lib/launch";

function getCookie(name: string) {
  return document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.split("=")[1];
}
function setCookie(name: string, value: string, days: number) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${days * 86400}; Path=/; SameSite=Lax`;
}

/**
 * Conta a visita na página inicial e guarda de onde a pessoa veio
 * (?ref=instagram ou ?utm_source=whatsapp) por 30 dias, para o admin
 * saber qual canal traz cadastros e pagamentos.
 */
export function VisitTracker() {
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const ref = sp.get("ref") ?? sp.get("utm_source");
    if (ref) setCookie(REF_COOKIE, ref.slice(0, 40), 30);
    let vid = getCookie(VISITOR_COOKIE);
    if (!vid) {
      vid = crypto.randomUUID();
      setCookie(VISITOR_COOKIE, vid, 365);
    }
    // Uma visita por pessoa a cada 30 minutos (recarregar a página não conta de novo).
    const last = Number(sessionStorage.getItem("lumi_view_at") ?? 0);
    if (Date.now() - last < 30 * 60_000) return;
    sessionStorage.setItem("lumi_view_at", String(Date.now()));
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "landing_view", ref: ref || decodeURIComponent(getCookie(REF_COOKIE) ?? "") || null, visitor: vid }),
      keepalive: true,
    }).catch(() => {});
  }, []);
  return null;
}
