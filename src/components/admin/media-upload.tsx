"use client";
import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

/** Envia o arquivo direto do navegador para o Supabase Storage, com barra de progresso. */
function putWithProgress(url: string, file: File, onProgress: (p: number) => void, signal: { xhr?: XMLHttpRequest }) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    signal.xhr = xhr;
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = `O envio falhou (código ${xhr.status}).`;
      try {
        const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
        const raw = body.message ?? body.error ?? "";
        if (xhr.status === 413 || /maximum allowed size|too large/i.test(raw)) {
          msg = "O arquivo é maior que o limite do seu Supabase. No plano gratuito o limite é 50 MB por arquivo; no plano Pro dá para subir em Storage > Settings.";
        } else if (raw) msg += ` ${raw}`;
      } catch { /* resposta sem JSON */ }
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("A conexão caiu durante o envio. Tente de novo."));
    xhr.onabort = () => reject(new Error("Envio cancelado."));
    const form = new FormData();
    form.append("cacheControl", "31536000");
    form.append("", file);
    xhr.send(form);
  });
}

/** Pede o link de envio ao servidor e manda o arquivo; devolve o link público. */
export async function uploadMedia(file: File, kind: "video" | "cover", onProgress: (p: number) => void, signal: { xhr?: XMLHttpRequest } = {}) {
  const { uploadUrl, publicUrl } = await api<{ uploadUrl: string; publicUrl: string }>("/api/admin/uploads", { json: { filename: file.name, kind } });
  await putWithProgress(uploadUrl, file, onProgress, signal);
  return publicUrl;
}

/** Lê a duração de um arquivo de vídeo local (sem enviar nada), para preencher o formulário. */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (d: number | null) => { URL.revokeObjectURL(url); resolve(d); };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.round(v.duration) : null);
    v.onerror = () => done(null);
    v.src = url;
  });
}

export function MediaUpload({ kind, accept, label, onUploaded, onFile }: {
  kind: "video" | "cover";
  accept: string;
  label: string;
  onUploaded: (publicUrl: string) => void;
  onFile?: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const signal = useRef<{ xhr?: XMLHttpRequest }>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(file: File) {
    setError(null);
    setName(file.name);
    setProgress(0);
    onFile?.(file);
    try {
      onUploaded(await uploadMedia(file, kind, setProgress, signal.current));
      setProgress(1);
    } catch (e) {
      setError((e as Error).message);
      setProgress(null);
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  const busy = progress !== null && progress < 1;
  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void send(f); }} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}><Upload className="size-4" /> {label}</Button>
        {busy && <Button type="button" variant="ghost" size="sm" onClick={() => signal.current.xhr?.abort()}><X className="size-4" /> Cancelar</Button>}
        {name && <span className="truncate text-xs text-muted">{name}</span>}
      </div>
      {progress !== null && (
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          <p className="text-xs text-muted">{progress >= 1 ? "Enviado. Clique em Salvar conteúdo para publicar." : `Enviando… ${Math.round(progress * 100)}%`}</p>
        </div>
      )}
      {error && <p className="text-xs text-ukred" role="alert">{error}</p>}
      {kind === "video" && !name && <p className="text-xs text-subtle">MP4 (H.264) toca em qualquer navegador. Arquivos grandes podem levar vários minutos; não feche a página. Limite por arquivo: o do seu plano do Supabase.</p>}
    </div>
  );
}
