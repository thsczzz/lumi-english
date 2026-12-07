"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Upload } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { LANG_LABELS } from "@/lib/format";

type Sub = { id: string; language: string; label: string; cue_count: number; source_url: string | null };

export function SubtitleManager({ videoId, subtitles }: { videoId: string; subtitles: Sub[] }) {
  const [lang, setLang] = useState("en");
  const [label, setLabel] = useState("English");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file && !url) return toast({ kind: "error", title: "Escolha um arquivo .vtt/.srt ou informe uma URL." });
    setBusy(true);
    try {
      const content = file ? await file.text() : undefined;
      const r = await api<{ cueCount: number }>(`/api/admin/videos/${videoId}/subtitles`, { json: { language: lang, label, content, url: file ? undefined : url } });
      toast({ kind: "success", title: `Legenda salva: ${r.cueCount} falas` });
      setFile(null); setUrl("");
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remover esta legenda?")) return;
    await api(`/api/admin/subtitles/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title="Legendas (WebVTT)" subtitle="A legenda em inglês é obrigatória para gerar perguntas: a IA recebe só o texto com marcações de tempo do trecho assistido." />
      <ul className="mb-5 divide-y divide-line">
        {subtitles.length === 0 && <li className="py-2 text-sm text-warning">Nenhuma legenda cadastrada.</li>}
        {subtitles.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span><strong>{s.label}</strong> <span className="text-muted">({s.language}) · {s.cue_count} falas{s.source_url ? " · importada por URL" : ""}</span></span>
            <Button variant="ghost" size="sm" onClick={() => remove(s.id)} aria-label={`Remover legenda ${s.label}`}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <Field label="Idioma" htmlFor="sub-lang">
          <Select id="sub-lang" value={lang} onChange={(e) => { setLang(e.target.value); setLabel(e.target.value === "en" ? "English" : e.target.value === "pt" ? "Português" : LANG_LABELS[e.target.value] ?? e.target.value); }}>
            <option value="en">Inglês (en)</option><option value="pt">Português (pt)</option><option value="es">Espanhol (es)</option>
          </Select>
        </Field>
        <Field label="Rótulo exibido" htmlFor="sub-label"><Input id="sub-label" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
        <Field label="Arquivo (.vtt ou .srt)" htmlFor="sub-file">
          <Input id="sub-file" type="file" accept=".vtt,.srt,text/vtt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        <Field label="…ou URL pública da legenda" htmlFor="sub-url" hint="https apenas. Ex.: legenda do Wikimedia Commons.">
          <Input id="sub-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!!file} />
        </Field>
        <div className="md:col-span-2 flex justify-end"><Button type="submit" loading={busy}><Upload className="size-4" /> Salvar legenda</Button></div>
      </form>
    </Card>
  );
}
