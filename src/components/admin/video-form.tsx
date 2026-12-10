"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { CEFR_LEVELS } from "@/lib/cefr";
import { KIND_LABELS } from "@/lib/format";
import { EMBED_MARK, extractIframeSrc, parseVideoSource, sourcePlatformLabel, youtubeThumbnail } from "@/lib/video-source";
import { isHlsUrl } from "@/lib/video-link-check";
import { MediaUpload, readVideoDuration } from "./media-upload";

type Opt = { id: string; title?: string; name?: string };
type Form = Record<string, string | boolean>;

const TEXT_FIELDS = ["slug", "title", "description", "cover_url", "video_url", "video_url_fallback", "source_name", "source_url", "license", "license_url", "attribution", "authorization_notes", "audio_language", "category_id", "series_id"] as const;

function toForm(v?: Record<string, unknown>): Form {
  const f: Form = {
    kind: "movie", cefr_level: "B1", difficulty: "3", duration_seconds: "0", release_year: "", audio_language: "en",
    is_demo: false, is_published: true, is_premium: false, season: "1", episode_number: "",
  };
  for (const k of TEXT_FIELDS) f[k] = "";
  f.audio_language = "en";
  if (v) for (const [k, val] of Object.entries(v)) if (k in f && val != null) f[k] = typeof val === "boolean" ? val : String(val);
  return f;
}

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export function VideoForm({ initial, categories, series }: { initial?: Record<string, unknown> & { id?: unknown }; categories: Opt[]; series: Opt[] }) {
  const id = initial?.id as string | undefined;
  const [f, setF] = useState<Form>(() => toForm(initial));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const router = useRouter();
  const toast = useToast();
  const set = (k: string, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const text = (k: string) => (f[k] as string) ?? "";
  const num = (k: string) => (text(k) === "" ? null : Number(text(k)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const body = {
      ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, text(k).trim()])),
      category_id: text("category_id") || null,
      series_id: f.kind === "episode" ? text("series_id") || null : null,
      kind: f.kind, cefr_level: f.cefr_level,
      difficulty: Number(f.difficulty), duration_seconds: Number(f.duration_seconds), release_year: num("release_year"),
      season: num("season"), episode_number: num("episode_number"),
      is_demo: f.is_demo, is_published: f.is_published, is_premium: f.is_premium,
    };
    try {
      const res = await api<{ id: string }>(id ? `/api/admin/videos/${id}` : "/api/admin/videos", { method: id ? "PUT" : "POST", json: body });
      toast({ kind: "success", title: "Conteúdo salvo" });
      if (!id) router.push(`/admin/videos/${res.id}`);
      else router.refresh();
    } catch (err) {
      const data = (err as { data?: { issues?: { path: string; message: string }[] } }).data;
      if (data?.issues) setErrors(Object.fromEntries(data.issues.map((i) => [i.path, i.message])));
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id || !window.confirm("Excluir este conteúdo? O progresso e as atividades dos alunos ligados a ele também serão removidos.")) return;
    await api(`/api/admin/videos/${id}`, { method: "DELETE" });
    toast({ kind: "success", title: "Conteúdo excluído" });
    router.push("/admin/videos");
    router.refresh();
  }

  const input = (k: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <Field label={label} htmlFor={k} error={errors[k]} hint={hint}>
      <Input id={k} value={text(k)} onChange={(e) => set(k, e.target.value)} {...props} />
    </Field>
  );
  const check = (k: string, label: string, hint: string) => (
    <label className="flex items-start gap-3 rounded-xl border border-line p-3">
      <input type="checkbox" className="mt-1 size-4 accent-[#3a5bdc]" checked={Boolean(f[k])} onChange={(e) => set(k, e.target.checked)} />
      <span><span className="font-medium">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
    </label>
  );

  const rawUrl = text("video_url").trim();
  const forcedEmbed = rawUrl.endsWith(EMBED_MARK);
  const shownUrl = forcedEmbed ? rawUrl.slice(0, -EMBED_MARK.length) : rawUrl;
  const parsed = rawUrl ? parseVideoSource(rawUrl) : null;
  const embedSource = parsed && parsed.kind !== "file" ? parsed : null;
  const autoEmbed = Boolean(shownUrl) && parseVideoSource(shownUrl).kind !== "file";

  /** Aceita link ou código <iframe> colado; o código vira só o endereço. */
  function setVideoUrl(value: string, keepForced = forcedEmbed) {
    const v = extractIframeSrc(value) ?? value;
    const base = v.trim().endsWith(EMBED_MARK) ? v.trim().slice(0, -EMBED_MARK.length) : v.trim();
    const isIframeCode = /<iframe/i.test(value);
    const needsMark = (keepForced || isIframeCode) && base && parseVideoSource(base).kind === "file";
    set("video_url", needsMark ? base + EMBED_MARK : base);
  }

  const mediaHint = !parsed ? "Cole o link do YouTube/Vimeo, um link direto (.mp4, .webm, .m3u8), a página de outro site ou o código <iframe> de incorporação."
    : parsed.kind === "youtube" || parsed.kind === "vimeo"
      ? `Vídeo do ${sourcePlatformLabel(parsed)}: toca no player oficial, com legendas, glossário e perguntas do Lumi embaixo.${parsed.kind === "youtube" && !text("cover_url") ? " A capa do YouTube será usada se você não informar outra." : ""}`
      : parsed.kind === "iframe"
        ? `Página incorporada (${sourcePlatformLabel(parsed)}): o vídeo aparece dentro do Lumi, e as legendas e pausas seguem um relógio que o aluno liga junto com o vídeo. Se o site bloquear incorporação, a área fica em branco.`
        : isHlsUrl(parsed.url)
          ? "Transmissão HLS (.m3u8): toca no player do Lumi, com tudo sincronizado."
          : "Arquivo de vídeo: toca no player do Lumi, com legendas, glossário e perguntas sincronizados.";

  return (
    <form onSubmit={save} className="space-y-6">
      <Card className="p-5">
        <CardHeader className="mb-4 p-0" title={id ? "Editar conteúdo" : "Novo conteúdo"} subtitle="Título, nível e duração. Legendas, glossário e perguntas ficam na página do conteúdo depois de salvar." />
        <div className="grid gap-4 md:grid-cols-2">
          {input("title", "Título", { required: true, onBlur: () => !text("slug") && set("slug", slugify(text("title"))) })}
          {input("slug", "Identificador na URL (slug)", { required: true, pattern: "[a-z0-9-]+" }, "Letras minúsculas, números e hífens.")}
          <div className="md:col-span-2">
            <Field label="Descrição" htmlFor="description" error={errors.description}>
              <Textarea id="description" rows={3} value={text("description")} onChange={(e) => set("description", e.target.value)} />
            </Field>
          </div>
          <Field label="Tipo" htmlFor="kind">
            <Select id="kind" value={text("kind")} onChange={(e) => set("kind", e.target.value)}>
              {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Categoria" htmlFor="category_id">
            <Select id="category_id" value={text("category_id")} onChange={(e) => set("category_id", e.target.value)}>
              <option value="">Sem categoria</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          {f.kind === "episode" && (
            <>
              <Field label="Série" htmlFor="series_id">
                <Select id="series_id" value={text("series_id")} onChange={(e) => set("series_id", e.target.value)}>
                  <option value="">Selecione…</option>
                  {series.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                {input("season", "Temporada", { type: "number", min: 1 })}
                {input("episode_number", "Episódio", { type: "number", min: 1 })}
              </div>
            </>
          )}
          <Field label="Nível (CEFR)" htmlFor="cefr_level">
            <Select id="cefr_level" value={text("cefr_level")} onChange={(e) => set("cefr_level", e.target.value)}>
              {CEFR_LEVELS.map((l) => <option key={l}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Dificuldade (1 a 5)" htmlFor="difficulty">
            <Select id="difficulty" value={text("difficulty")} onChange={(e) => set("difficulty", e.target.value)}>
              {[1, 2, 3, 4, 5].map((d) => <option key={d}>{d}</option>)}
            </Select>
          </Field>
          {input("duration_seconds", "Duração (segundos)", { type: "number", min: 0, required: true })}
          {input("release_year", "Ano de lançamento", { type: "number", min: 1880, max: 2100 })}
          {input("audio_language", "Idioma do áudio", { maxLength: 8 })}
        </div>
      </Card>

      <Card className="p-5">
        <CardHeader className="mb-4 p-0" title="Vídeo" subtitle="Qualquer fonte: link do YouTube ou Vimeo, link direto do arquivo (MP4, WebM, MOV, HLS .m3u8), página ou código de incorporação de outro site, ou um arquivo enviado do seu computador." />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3 md:col-span-2">
            <Field label="Link do vídeo ou código de incorporação" htmlFor="video_url" error={errors.video_url} hint={mediaHint}>
              <Input id="video_url" value={shownUrl} placeholder="https://..." onChange={(e) => setVideoUrl(e.target.value)} />
            </Field>
            {shownUrl && !autoEmbed && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 size-4 accent-[#3a5bdc]" checked={forcedEmbed} onChange={(e) => setVideoUrl(shownUrl, e.target.checked)} />
                <span>Este link abre uma página (não é o arquivo do vídeo): mostrar a página dentro do Lumi</span>
              </label>
            )}
            <div className="rounded-xl border border-dashed border-line-strong p-3">
              <p className="mb-2 text-sm font-medium">Ou envie o arquivo do seu computador</p>
              <MediaUpload kind="video" accept="video/*,.mkv,.m3u8" label="Escolher vídeo"
                onFile={(file) => {
                  void readVideoDuration(file).then((d) => { if (d && (!Number(f.duration_seconds) || Number(f.duration_seconds) === 0)) set("duration_seconds", String(d)); });
                  if (!text("title")) { const t = file.name.replace(/\.[^.]+$/, "").replace(/[._-]+/g, " ").trim(); set("title", t); if (!text("slug")) set("slug", slugify(t)); }
                }}
                onUploaded={(url) => setVideoUrl(url, false)} />
            </div>
          </div>
          {!embedSource && input("video_url_fallback", "Link alternativo (opcional)", { type: "url" }, "Usado se o principal falhar ou se o navegador não tocar o formato (ex.: WebM no Safari antigo).")}
          <div className="space-y-2">
            {input("cover_url", "Capa (link da imagem)", { type: "url" })}
            <MediaUpload kind="cover" accept="image/*" label="Enviar capa" onUploaded={(url) => set("cover_url", url)} />
          </div>
          {(text("cover_url") || embedSource?.kind === "youtube") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={text("cover_url") || (embedSource?.kind === "youtube" ? youtubeThumbnail(embedSource.id) : "")} alt="Pré-visualização da capa" className="h-28 rounded-xl object-cover" />
          )}
        </div>
        <p className="mt-4 rounded-xl bg-sun-soft p-3 text-xs text-muted">
          Você é responsável pelos direitos do que cadastra. Publique só o que você pode exibir: conteúdo próprio, licença aberta, domínio público, autorização do dono ou vídeos oficiais que permitem incorporação.
        </p>
      </Card>

      <Card className="p-5">
        <CardHeader className="mb-4 p-0" title="Origem, licença e autorização" subtitle="Opcionais. Quando preenchidos, aparecem para o aluno na página do conteúdo." />
        <div className="grid gap-4 md:grid-cols-2">
          {input("source_name", "Fonte (ex.: Wikimedia Commons)")}
          {input("source_url", "Página de origem", { type: "url" })}
          {input("license", "Licença (ex.: CC BY 3.0, Domínio público)")}
          {input("license_url", "Link da licença", { type: "url" })}
          {input("attribution", "Atribuição/créditos")}
          <div className="md:col-span-2">
            <Field label="Notas de autorização (interno)" htmlFor="authorization_notes" hint="Ex.: número do contrato, e-mail de autorização, data da verificação.">
              <Textarea id="authorization_notes" rows={2} value={text("authorization_notes")} onChange={(e) => set("authorization_notes", e.target.value)} />
            </Field>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {check("is_published", "Publicado", "Entra no ar na hora. Desmarque só se quiser esconder.")}
          {check("is_premium", "Somente Premium", "Disponível apenas para assinantes.")}
          {check("is_demo", "Conteúdo de demonstração", "Marcado como demonstração (licença aberta).")}
        </div>
      </Card>

      <div className="flex flex-wrap justify-between gap-3">
        {id ? <Button type="button" variant="ghost" onClick={remove}><Trash2 className="size-4" /> Excluir</Button> : <span />}
        <Button type="submit" loading={saving}>Salvar conteúdo</Button>
      </div>
    </form>
  );
}
