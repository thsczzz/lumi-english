"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Capa remota. Fica invisível até carregar (sem ícone de imagem quebrada) e,
 * se falhar, mostra o `fallback` (ou nada, deixando o fundo do card).
 */
export function CoverImage({ src, className, alt = "", lazy, fallback }: { src: string; className?: string; alt?: string; lazy?: boolean; fallback?: ReactNode }) {
  const [state, setState] = useState<"loading" | "ok" | "failed">("loading");
  const ref = useRef<HTMLImageElement>(null);
  // A imagem pode terminar (ou falhar) antes de o React assumir a página: confere o estado real.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? "ok" : "failed");
  }, []);
  if (state === "failed") return <>{fallback ?? null}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      loading={lazy ? "lazy" : undefined}
      className={cn(className, "transition-opacity duration-300", state === "ok" ? "opacity-100" : "opacity-0")}
      onLoad={() => setState("ok")}
      onError={() => setState("failed")}
    />
  );
}
