/**
 * Importa o catálogo de demonstração (data/catalog.json) para o Supabase.
 *
 * Todos os itens têm licença aberta (CC BY / CC BY-SA) ou estão em domínio público.
 * Os vídeos NÃO são copiados: guardamos apenas as URLs públicas do Commons ou o link do
 * YouTube do canal oficial (tocado pelo player incorporado do YouTube).
 * As legendas (WebVTT) são baixadas do Commons e salvas no banco como texto + falas com tempo.
 *
 * Uso:  npm run catalog:import            (usa .env.local)
 *       npm run catalog:import -- --only=tears-of-steel,sintel
 *
 * Também importa perguntas e glossário de data/content/<slug>.json (quando existir).
 * Perguntas só entram se o vídeo ainda não tiver nenhuma (não sobrescreve o que foi editado no painel);
 * termos do glossário são atualizados pelo termo.
 *
 * Seguro para rodar várias vezes: atualiza pelo slug, sem duplicar.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { parseSubtitles, toWebVtt } from "../src/lib/vtt";

type Item = {
  slug: string; title: string; commons_file: string; description: string; kind: string; category: string;
  cefr_level: string; difficulty: number; duration_seconds: number; release_year: number;
  video_url: string; video_url_fallback: string | null; cover_url: string;
  source_name: string; source_url: string; license: string; license_url: string; attribution: string;
  subtitles: { language: string; label: string; url: string }[]; is_premium: boolean;
  /** Nota interna sobre a licença/autorização (ex.: embed do YouTube de canal oficial). */
  authorization_notes?: string;
};

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = resolve(process.cwd(), f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

async function fetchText(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "LumiEnglish/1.0 (catalog import; educational use)" }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function main() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local");
  const db = createClient(url, key, { auth: { persistSession: false } });

  const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
  const items: Item[] = JSON.parse(readFileSync(resolve("data/catalog.json"), "utf8")).filter((i: Item) => !only || only.includes(i.slug));
  const { data: cats, error: catErr } = await db.from("video_categories").select("id, slug");
  if (catErr) throw new Error(`Não consegui ler as categorias (o banco foi migrado?): ${catErr.message}`);
  const catId = Object.fromEntries((cats ?? []).map((c) => [c.slug, c.id]));

  let okCount = 0;
  for (const item of items) {
    const subs: { language: string; label: string; url: string; content: string }[] = [];
    for (const s of item.subtitles) {
      try {
        subs.push({ ...s, content: await fetchText(s.url) });
      } catch (e) {
        const fixture = resolve(`data/fixtures/${item.slug}.${s.language}.srt`);
        const fixtureVtt = fixture.replace(/\.srt$/, ".vtt");
        const local = [fixture, fixtureVtt].find((f) => existsSync(f));
        if (local) {
          console.warn(`  ! ${item.slug} (${s.language}): sem acesso ao Commons (${(e as Error).message}); usando cópia local ${local}`);
          subs.push({ ...s, content: readFileSync(local, "utf8") });
        } else {
          console.warn(`  ! ${item.slug} (${s.language}): não foi possível baixar a legenda (${(e as Error).message}).`);
        }
      }
    }
    const hasEnglish = subs.some((s) => s.language === "en" && parseSubtitles(s.content).length > 0);
    const row = {
      slug: item.slug, title: item.title, description: item.description, kind: item.kind,
      category_id: catId[item.category] ?? null, cefr_level: item.cefr_level, difficulty: item.difficulty,
      duration_seconds: item.duration_seconds, release_year: item.release_year,
      cover_url: item.cover_url, video_url: item.video_url, video_url_fallback: item.video_url_fallback,
      audio_language: "en", source_name: item.source_name, source_url: item.source_url,
      license: item.license, license_url: item.license_url, attribution: item.attribution,
      authorization_notes: item.authorization_notes ?? `Arquivo "${item.commons_file}" no Wikimedia Commons. Licença verificada na página do arquivo em 2026-12-07.`,
      is_demo: true, is_premium: item.is_premium,
      // Sem legenda em inglês não há perguntas: o conteúdo fica como rascunho até alguém subir a legenda.
      is_published: hasEnglish,
    };
    const { data: v, error } = await db.from("videos").upsert(row, { onConflict: "slug" }).select("id").single();
    if (error) { console.error(`  ✗ ${item.slug}: ${error.message}`); continue; }
    for (const s of subs) {
      const cues = parseSubtitles(s.content);
      if (!cues.length) { console.warn(`  ! ${item.slug} (${s.language}): legenda vazia, ignorada.`); continue; }
      const { error: se } = await db.from("subtitles").upsert({
        video_id: v.id, language: s.language, label: s.label, source_url: s.url,
        content_vtt: toWebVtt(cues), cues, cue_count: cues.length, is_default: s.language === "en",
      }, { onConflict: "video_id,language" });
      if (se) console.error(`  ✗ ${item.slug} (${s.language}): ${se.message}`);
    }
    const contentFile = resolve(`data/content/${item.slug}.json`);
    let contentNote = "";
    if (existsSync(contentFile)) {
      const content = JSON.parse(readFileSync(contentFile, "utf8")) as { questions?: Record<string, unknown>[]; glossary?: Record<string, unknown>[] };
      const { count } = await db.from("video_questions").select("id", { count: "exact", head: true }).eq("video_id", v.id);
      if (!count && content.questions?.length) {
        const { error: qe } = await db.from("video_questions").insert(content.questions.map((q) => ({ cefr_level: null, quote: null, structure_note: null, examples: [], ...q, video_id: v.id })));
        if (qe) console.error(`  ✗ ${item.slug} (perguntas): ${qe.message}`);
        else contentNote += `, ${content.questions.length} perguntas`;
      }
      if (content.glossary?.length) {
        const { error: ge } = await db.from("video_glossary").upsert(content.glossary.map((g) => ({ context_meaning: "", part_of_speech: "", pronunciation: "", example_en: "", example_pt: "", ...g, video_id: v.id })), { onConflict: "video_id,term_key" });
        if (ge) console.error(`  ✗ ${item.slug} (glossário): ${ge.message}`);
        else contentNote += `, ${content.glossary.length} termos no glossário`;
      }
    }
    okCount++;
    console.log(`  ✓ ${item.title} — legendas: ${subs.map((s) => s.language).join(", ") || "nenhuma"}${contentNote}${hasEnglish ? "" : " (rascunho: falta legenda em inglês)"}`);
  }
  console.log(`\nCatálogo importado: ${okCount}/${items.length} conteúdo(s).`);
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
