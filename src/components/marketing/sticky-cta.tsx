"use client";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";

/** Barra fixa no celular, que aparece depois que o botão principal sai da tela. */
export function StickyCta({ href, label, note }: { href: string; label: string; note?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div aria-hidden={!show} className={`fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-surface/95 px-4 py-3 backdrop-blur transition-transform md:hidden ${show ? "translate-y-0" : "translate-y-full"}`}>
      <div className="flex items-center gap-3">
        {note && <p className="flex-1 text-xs leading-tight text-muted">{note}</p>}
        <ButtonLink href={href} className={note ? "" : "w-full"} tabIndex={show ? 0 : -1}>{label}</ButtonLink>
      </div>
    </div>
  );
}
