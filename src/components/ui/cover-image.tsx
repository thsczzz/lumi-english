"use client";
import { useState } from "react";

/** Capa remota que some sem deixar ícone quebrado se a imagem não carregar (fica o gradiente do card). */
export function CoverImage({ src, className, alt = "", lazy }: { src: string; className?: string; alt?: string; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={lazy ? "lazy" : undefined} className={className} onError={() => setFailed(true)} />;
}
