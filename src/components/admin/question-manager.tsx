"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, Upload, CheckCircle2, Sparkles, Send } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";
import { CEFR_LEVELS } from "@/lib/cefr";
import { SKILLS, SKILL_LABELS, type Skill } from "@/lib/adaptive";
import { activeCueIndex, formatClock, type Cue } from "@/lib/vtt";

export type AdminQuestion = {
  id: string; time_seconds: number; skill: Skill; cefr_level: string | null; prompt: string; quote: string | null;
  options: string[]; correct_index: number; explanation_pt: string; structure_note: string | null;
  examples: { en: string; pt: string }[]; is_active: boolean;
};

type Form = {
  time: string; skill: Skill; cefr_level: string; prompt: string; quote: string; options: string[]; correct_index: number;
  explanation_pt: string; structure_note: string; ex_en: string; ex_pt: string; is_active: boolean;
};

const empty: Form = { time: "", skill: "vocabulary", cefr_level: "", prompt: "", quote: "", options: ["", "", "", ""], correct_index: 0, explanation_pt: "", structure_note: "", ex_en: "", ex_pt: "", is_active: true };

/** "5:30", "1:02:03" ou "330" → segundos */
export function parseClock(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  const parts = t.split(":").map(Number);
  if (parts.some((p) => !Number.isFinite(p)) || parts.length > 3) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

function toForm(q: AdminQuestion): Form {
  const opts = [...q.options, "", "", "", ""].slice(0, 4);
  return {
    time: formatClock(q.time_seconds), skill: q.skill, cefr_level: q.cefr_level ?? "", prompt: q.prompt, quote: q.quote ?? "",
    options: opts, correct_index: q.correct_index, explanation_pt: q.explanation_pt, structure_note: q.structure_note ?? "",
    ex_en: q.examples[0]?.en ?? "", ex_pt: q.examples[0]?.pt ?? "", is_active: q.is_active,
  };
}

const IMPORT_EXAMPLE = `[
  {
    "time_seconds": 95,
    "skill": "vocabulary",
    "prompt": "O que significa \\"hurry\\" na fala \\"Hurry, Emo!\\"?",
    "quote": "Hurry, Emo!",
    "options": ["Apressar-se", "Esconder-se", "Parar", "Gritar"],
    "correct_index": 0,
    "explanation_pt": "\\"Hurry\\" é pedir para alguém se apressar.",
    "examples": [{ "en": "Hurry up, we're late!", "pt": "Anda logo, estamos atrasados!" }]
  }
]`;

export function QuestionManager({ videoId, questions, cues, intervalSeconds, maxPerPause, aiEnabled }: { videoId: string; questions: AdminQuestion[]; cues: Cue[]; intervalSeconds: number; maxPerPause: number; aiEnabled: boolean }) {
  const [aiOpen, setAiOpen] = useState(false);
  const [aiGlossary, setAiGlossary] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const drafts = questions.filter((q) => !q.is_active).length;
  const [editing, setEditing] = useState<AdminQuestion | "new" | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const toast = useToast();
  const router = useRouter();

  const timeSec = parseClock(form.time);
  const cueAtTime = useMemo(() => {
    if (timeSec === null || !cues.length) return null;
    const i = activeCueIndex(cues, timeSec);
    if (i >= 0) return cues[i];
    return [...cues].reverse().find((c) => c.e <= timeSec) ?? null; // última fala antes do momento
  }, [cues, timeSec]);

  const byPause = useMemo(() => {
    const groups = new Map<number, AdminQuestion[]>();
    for (const q of [...questions].sort((a, b) => a.time_seconds - b.time_seconds)) {
      const pause = Math.floor(q.time_seconds / intervalSeconds) + 1;
      groups.set(pause, [...(groups.get(pause) ?? []), q]);
    }
    return [...groups];
  }, [questions, intervalSeconds]);

  function open(q: AdminQuestion | "new") {
    setEditing(q);
    setErrors({});
    setForm(q === "new" ? empty : toForm(q));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (timeSec === null) return setErrors({ time_seconds: "Informe o momento, ex.: 5:30" });
    const options = form.options.map((o) => o.trim()).filter(Boolean);
    const filledIdx = form.options.map((o, i) => (o.trim() ? i : -1)).filter((i) => i >= 0);
    const correct = filledIdx.indexOf(form.correct_index);
    if (correct < 0) return setErrors({ correct_index: "Marque uma alternativa preenchida como correta." });
    const body = {
      time_seconds: timeSec, skill: form.skill, cefr_level: form.cefr_level || null, prompt: form.prompt, quote: form.quote || null,
      options, correct_index: correct, explanation_pt: form.explanation_pt, structure_note: form.structure_note || null,
      examples: form.ex_en.trim() && form.ex_pt.trim() ? [{ en: form.ex_en, pt: form.ex_pt }] : [], is_active: form.is_active,
    };
    setBusy(true);
    try {
      if (editing === "new") await api(`/api/admin/videos/${videoId}/questions`, { json: body });
      else if (editing) await api(`/api/admin/questions/${editing.id}`, { method: "PUT", json: body });
      toast({ kind: "success", title: "Pergunta salva" });
      setEditing(null);
      router.refresh();
    } catch (err) {
      const issues = (err as ApiError).data?.issues as { path: string; message: string }[] | undefined;
      if (issues) setErrors(Object.fromEntries(issues.map((i) => [i.path.split(".")[0], i.message])));
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(q: AdminQuestion) {
    if (!window.confirm("Excluir esta pergunta? As respostas antigas dos alunos continuam no histórico.")) return;
    await api(`/api/admin/questions/${q.id}`, { method: "DELETE" });
    router.refresh();
  }

  async function runImport() {
    let parsed: unknown;
    try { parsed = JSON.parse(importText); } catch { return toast({ kind: "error", title: "JSON inválido. Confira vírgulas e aspas." }); }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    setBusy(true);
    try {
      const r = await api<{ created: number }>(`/api/admin/videos/${videoId}/questions`, { json: { questions: list } });
      toast({ kind: "success", title: `${r.created} pergunta(s) importada(s)` });
      setImportOpen(false); setImportText("");
      router.refresh();
    } catch (err) {
      const issues = (err as ApiError).data?.issues as { path: string; message: string }[] | undefined;
      toast({ kind: "error", title: (err as Error).message, description: issues?.slice(0, 2).map((i) => `${i.path}: ${i.message}`).join(" · ") });
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setAiBusy(true);
    try {
      const r = await api<{ created: number; glossaryCreated: number; skipped: number }>(`/api/admin/videos/${videoId}/generate-questions`, { json: { glossary: aiGlossary } });
      toast({
        kind: "success",
        title: `${r.created} pergunta(s) criada(s) como rascunho`,
        description: [r.glossaryCreated ? `${r.glossaryCreated} termo(s) no glossário` : "", r.skipped ? `${r.skipped} trecho(s) falharam; gere de novo para completar` : "", "Revise e clique em Publicar rascunhos."].filter(Boolean).join(" · "),
      });
      setAiOpen(false);
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setAiBusy(false);
    }
  }

  async function publishDrafts() {
    if (!window.confirm(`Publicar ${drafts} pergunta(s) em rascunho? Elas passam a aparecer para os alunos.`)) return;
    try {
      const r = await api<{ published: number }>(`/api/admin/videos/${videoId}/questions/publish`, { method: "POST" });
      toast({ kind: "success", title: `${r.published} pergunta(s) publicada(s)` });
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    }
  }

  const setOpt = (i: number, v: string) => setForm((f) => ({ ...f, options: f.options.map((o, j) => (j === i ? v : o)) }));

  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title={`Perguntas (${questions.length})`}
        subtitle={`O vídeo pausa a cada ${Math.round(intervalSeconds / 60)} min de reprodução e mostra até ${maxPerPause} perguntas cadastradas até aquele ponto que o aluno ainda não respondeu. Sem perguntas, o vídeo não pausa.`}
        action={<div className="flex flex-wrap gap-2">{drafts > 0 && <Button size="sm" variant="secondary" onClick={publishDrafts}><Send className="size-4" /> Publicar rascunhos ({drafts})</Button>}<Button size="sm" variant="secondary" onClick={() => setAiOpen(true)}><Sparkles className="size-4" /> Gerar com IA</Button><Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}><Upload className="size-4" /> Importar</Button><Button size="sm" onClick={() => open("new")}><Plus className="size-4" /> Nova pergunta</Button></div>} />

      {questions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">Nenhuma pergunta ainda. Este vídeo toca sem pausas até você cadastrar perguntas.</p>
      ) : (
        <div className="space-y-5">
          {byPause.map(([pause, list]) => (
            <div key={pause}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-lilac">
                Pausa {pause} · {formatClock((pause - 1) * intervalSeconds)}–{formatClock(pause * intervalSeconds)}
                {list.filter((q) => q.is_active).length > maxPerPause && <span className="ml-2 normal-case text-warning">({list.filter((q) => q.is_active).length} perguntas: as que passarem de {maxPerPause} vão para a pausa seguinte)</span>}
              </p>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {list.map((q) => (
                  <li key={q.id} className="flex items-start gap-3 p-3 text-sm">
                    <span className="mt-0.5 w-12 shrink-0 font-mono text-xs text-muted">{formatClock(q.time_seconds)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{q.prompt}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-success"><CheckCircle2 className="size-3.5" /> {q.options[q.correct_index]}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Badge tone="primary">{SKILL_LABELS[q.skill]}</Badge>
                      {q.cefr_level && <Badge>{q.cefr_level}</Badge>}
                      {!q.is_active && <Badge tone="warning">Rascunho</Badge>}
                      <Button size="sm" variant="ghost" aria-label="Editar" onClick={() => open(q)}><Pencil className="size-4" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => remove(q)}><Trash2 className="size-4" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova pergunta" : "Editar pergunta"} className="sm:max-w-2xl">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Momento do vídeo" htmlFor="q-time" error={errors.time_seconds} hint="Ex.: 5:30">
              <Input id="q-time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="5:30" required />
            </Field>
            <Field label="Habilidade" htmlFor="q-skill">
              <Select id="q-skill" value={form.skill} onChange={(e) => setForm({ ...form, skill: e.target.value as Skill })}>
                {SKILLS.map((s) => <option key={s} value={s}>{SKILL_LABELS[s]}</option>)}
              </Select>
            </Field>
            <Field label="Nível (opcional)" htmlFor="q-level">
              <Select id="q-level" value={form.cefr_level} onChange={(e) => setForm({ ...form, cefr_level: e.target.value })}>
                <option value="">Qualquer</option>
                {CEFR_LEVELS.map((l) => <option key={l}>{l}</option>)}
              </Select>
            </Field>
          </div>
          {cueAtTime && (
            <button type="button" onClick={() => setForm((f) => ({ ...f, quote: cueAtTime.t.replace(/\n/g, " ") }))} className="w-full rounded-xl bg-surface-2 p-3 text-left text-sm hover:bg-surface-3">
              <span className="text-xs text-subtle">Fala em {formatClock(cueAtTime.s)} (clique para usar como citação)</span>
              <span className="block italic">&ldquo;{cueAtTime.t.replace(/\n/g, " ")}&rdquo;</span>
            </button>
          )}
          <Field label="Pergunta (em português)" htmlFor="q-prompt" error={errors.prompt}>
            <Textarea id="q-prompt" rows={2} value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} required />
          </Field>
          <Field label="Fala citada (opcional)" htmlFor="q-quote">
            <Input id="q-quote" value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} />
          </Field>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Alternativas <span className="text-xs text-subtle">(marque a correta; mínimo 2)</span></legend>
            {form.options.map((o, i) => (
              <label key={i} className="flex items-center gap-2">
                <input type="radio" name="correct" className="size-4 accent-[#3ddc97]" checked={form.correct_index === i} onChange={() => setForm({ ...form, correct_index: i })} aria-label={`Alternativa ${String.fromCharCode(65 + i)} é a correta`} />
                <span className="w-5 text-sm text-muted">{String.fromCharCode(65 + i)}</span>
                <Input value={o} onChange={(e) => setOpt(i, e.target.value)} placeholder={i < 2 ? "Obrigatória" : "Opcional"} />
              </label>
            ))}
            {(errors.correct_index || errors.options) && <p className="text-sm text-ukred">{errors.correct_index ?? errors.options}</p>}
          </fieldset>
          <Field label="Explicação da resposta (em português)" htmlFor="q-exp" error={errors.explanation_pt}>
            <Textarea id="q-exp" rows={3} value={form.explanation_pt} onChange={(e) => setForm({ ...form, explanation_pt: e.target.value })} required />
          </Field>
          <Field label="Estrutura usada na frase (opcional)" htmlFor="q-struct" hint="Ex.: Present perfect: have/has + particípio">
            <Input id="q-struct" value={form.structure_note} onChange={(e) => setForm({ ...form, structure_note: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Exemplo em inglês (opcional)" htmlFor="q-exen"><Input id="q-exen" value={form.ex_en} onChange={(e) => setForm({ ...form, ex_en: e.target.value })} /></Field>
            <Field label="Tradução do exemplo" htmlFor="q-expt"><Input id="q-expt" value={form.ex_pt} onChange={(e) => setForm({ ...form, ex_pt: e.target.value })} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#3a5bdc]" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Publicada (aparece para os alunos). Desmarcada = rascunho.</label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button type="submit" loading={busy}>Salvar pergunta</Button>
          </div>
        </form>
      </Modal>

      <Modal open={aiOpen} onClose={() => !aiBusy && setAiOpen(false)} title="Gerar perguntas com IA">
        {!aiEnabled ? (
          <p className="text-sm text-muted">A IA ainda não está ligada. Coloque a chave <code>ANTHROPIC_API_KEY</code> nas variáveis de ambiente da Vercel e faça um novo deploy (veja o README, seção &ldquo;Perguntas com IA&rdquo;).</p>
        ) : !cues.length ? (
          <p className="text-sm text-muted">Este vídeo ainda não tem legenda em inglês. Envie a legenda (mais abaixo) e depois gere as perguntas.</p>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted">A IA lê a legenda em inglês e cria perguntas nos momentos certos, no nível do vídeo, com explicação em português. Elas entram como <strong>rascunho</strong>: revise, edite o que quiser e clique em <strong>Publicar rascunhos</strong>. Perguntas já cadastradas não são apagadas nem repetidas.</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#3a5bdc]" checked={aiGlossary} onChange={(e) => setAiGlossary(e.target.checked)} /> Sugerir também termos para o glossário (entram direto, dá para apagar depois)</label>
            {aiBusy && <p className="rounded-xl bg-surface-2 p-3 text-sm">Gerando… em filmes longos isso pode levar de 1 a 4 minutos. Não feche a página.</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setAiOpen(false)} disabled={aiBusy}>Cancelar</Button>
              <Button onClick={generate} loading={aiBusy}><Sparkles className="size-4" /> Gerar perguntas</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Importar perguntas (JSON)" className="sm:max-w-2xl">
        <p className="mb-3 text-sm text-muted">Cole uma lista de perguntas no formato abaixo. Campos opcionais: <code>cefr_level</code>, <code>quote</code>, <code>structure_note</code>, <code>examples</code>. Habilidades: vocabulary, listening, grammar, interpretation, expressions.</p>
        <Textarea rows={14} className="font-mono text-xs" value={importText} onChange={(e) => setImportText(e.target.value)} placeholder={IMPORT_EXAMPLE} />
        <div className="mt-3 flex justify-between gap-2">
          <Button type="button" variant="ghost" onClick={() => setImportText(IMPORT_EXAMPLE)}>Ver exemplo</Button>
          <Button onClick={runImport} loading={busy} disabled={!importText.trim()}>Importar</Button>
        </div>
      </Modal>
    </Card>
  );
}
