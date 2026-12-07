"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";

export type AdminTerm = { id: string; term: string; translation: string; context_meaning: string; part_of_speech: string; pronunciation: string; example_en: string; example_pt: string };
type Form = Omit<AdminTerm, "id">;
const empty: Form = { term: "", translation: "", context_meaning: "", part_of_speech: "", pronunciation: "", example_en: "", example_pt: "" };

/** Uma linha por termo: termo ; tradução ; sentido na cena ; exemplo em inglês ; tradução do exemplo */
export function parseGlossaryLines(text: string): Form[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => {
    const [term = "", translation = "", context_meaning = "", example_en = "", example_pt = ""] = l.split(/\s*[;\t]\s*/);
    return { ...empty, term, translation, context_meaning, example_en, example_pt };
  });
}

export function GlossaryManager({ videoId, terms, subtitleText }: { videoId: string; terms: AdminTerm[]; subtitleText: string }) {
  const [editing, setEditing] = useState<AdminTerm | "new" | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const toast = useToast();
  const router = useRouter();
  const lower = subtitleText.toLowerCase();

  function open(t: AdminTerm | "new") {
    setEditing(t);
    setForm(t === "new" ? empty : { term: t.term, translation: t.translation, context_meaning: t.context_meaning, part_of_speech: t.part_of_speech, pronunciation: t.pronunciation, example_en: t.example_en, example_pt: t.example_pt });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing === "new") await api(`/api/admin/videos/${videoId}/glossary`, { json: form });
      else if (editing) await api(`/api/admin/glossary/${editing.id}`, { method: "PUT", json: form });
      toast({ kind: "success", title: "Termo salvo" });
      setEditing(null);
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(t: AdminTerm) {
    if (!window.confirm(`Remover "${t.term}" do glossário?`)) return;
    await api(`/api/admin/glossary/${t.id}`, { method: "DELETE" });
    router.refresh();
  }

  async function runImport() {
    const list = parseGlossaryLines(importText);
    if (!list.length) return;
    setBusy(true);
    try {
      const r = await api<{ created: number }>(`/api/admin/videos/${videoId}/glossary`, { json: { terms: list } });
      toast({ kind: "success", title: `${r.created} termo(s) importado(s)` });
      setImportOpen(false); setImportText("");
      router.refresh();
    } catch (err) {
      const issues = (err as ApiError).data?.issues as { path: string; message: string }[] | undefined;
      toast({ kind: "error", title: (err as Error).message, description: issues?.slice(0, 2).map((i) => `linha ${Number(i.path.split(".")[1] ?? 0) + 1}: ${i.message}`).join(" · ") });
    } finally {
      setBusy(false);
    }
  }

  const input = (k: keyof Form, label: string, hint?: string, required = false) => (
    <Field label={label} htmlFor={`g-${k}`} hint={hint}><Input id={`g-${k}`} value={form[k]} required={required} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>
  );

  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title={`Glossário (${terms.length})`}
        subtitle="Palavras e expressões explicadas neste vídeo. Elas aparecem sublinhadas na legenda em inglês; o aluno clica, vê a explicação e pode salvar para revisar."
        action={<div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}><Upload className="size-4" /> Importar</Button><Button size="sm" onClick={() => open("new")}><Plus className="size-4" /> Novo termo</Button></div>} />
      {terms.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">Nenhum termo ainda. Sem glossário, a legenda aparece normalmente, sem palavras clicáveis.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {[...terms].sort((a, b) => a.term.localeCompare(b.term)).map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-2 rounded-xl border border-line p-3 text-sm">
              <div className="min-w-0">
                <p><strong>{t.term}</strong> <span className="text-muted">· {t.translation}</span></p>
                {subtitleText && !lower.includes(t.term.toLowerCase()) && <p className="text-xs text-warning">Não aparece na legenda em inglês</p>}
              </div>
              <div className="flex shrink-0">
                <Button size="sm" variant="ghost" aria-label={`Editar ${t.term}`} onClick={() => open(t)}><Pencil className="size-4" /></Button>
                <Button size="sm" variant="ghost" aria-label={`Remover ${t.term}`} onClick={() => remove(t)}><Trash2 className="size-4" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Novo termo" : "Editar termo"}>
        <form onSubmit={save} className="space-y-3">
          {input("term", "Palavra ou expressão (como aparece na legenda)", undefined, true)}
          {input("translation", "Tradução", undefined, true)}
          {input("context_meaning", "Sentido nesta cena (opcional)")}
          <div className="grid gap-3 sm:grid-cols-2">
            {input("part_of_speech", "Classe (opcional)", "Ex.: verbo, expressão")}
            {input("pronunciation", "Pronúncia (opcional)", "Ex.: /stiːl/ ou “stíl”")}
          </div>
          {input("example_en", "Exemplo em inglês (opcional)")}
          {input("example_pt", "Tradução do exemplo (opcional)")}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button type="submit" loading={busy}>Salvar termo</Button>
          </div>
        </form>
      </Modal>

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Importar glossário" className="sm:max-w-2xl">
        <p className="mb-3 text-sm text-muted">Uma linha por termo, separando os campos com ponto e vírgula (ou cole direto de uma planilha):<br /><code>termo ; tradução ; sentido na cena ; exemplo em inglês ; tradução do exemplo</code><br />Só termo e tradução são obrigatórios. Termos que já existem são atualizados.</p>
        <Textarea rows={10} className="font-mono text-xs" value={importText} onChange={(e) => setImportText(e.target.value)} placeholder={"watch out ; cuidado ; aviso de perigo ; Watch out, the floor is wet! ; Cuidado, o chão está molhado!\nsteel ; aço"} />
        <div className="mt-3 flex justify-end"><Button onClick={runImport} loading={busy} disabled={!importText.trim()}>Importar {parseGlossaryLines(importText).length || ""} termo(s)</Button></div>
      </Modal>
    </Card>
  );
}
