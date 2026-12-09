import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createAdminClient } from "../supabase/server";
import { getSetting } from "../plans";
import { QuestionInput } from "../learning/questions";
import { GlossaryInput } from "../admin";
import { HttpError } from "../http";
import { log } from "../log";
import { SKILLS } from "@/lib/adaptive";
import { CEFR_LEVELS, CEFR_INFO, type Cefr } from "@/lib/cefr";
import { dedupePrompts, snapTime, splitWindows, transcriptFor, type Window } from "@/lib/ai-questions";
import type { Cue } from "@/lib/vtt";

/** Formato que pedimos para a IA (validação fina acontece depois, com QuestionInput). */
const AiQuestion = z.object({
  time_seconds: z.number(),
  skill: z.enum(SKILLS),
  cefr_level: z.enum(CEFR_LEVELS),
  prompt: z.string(),
  quote: z.string(),
  options: z.array(z.string()),
  correct_index: z.number().int(),
  explanation_pt: z.string(),
  structure_note: z.string(),
  example_en: z.string(),
  example_pt: z.string(),
});
const AiTerm = z.object({
  term: z.string(),
  translation: z.string(),
  context_meaning: z.string(),
  part_of_speech: z.string(),
  example_en: z.string(),
  example_pt: z.string(),
});
const AiOutput = z.object({ questions: z.array(AiQuestion), glossary: z.array(AiTerm) });

const SYSTEM = `Você é professor(a) de inglês para brasileiros e escreve perguntas de compreensão para o app Lumi, em que o aluno assiste a filmes e séries em inglês.
O vídeo pausa de tempos em tempos e mostra perguntas de múltipla escolha sobre o que acabou de passar.

Regras para cada pergunta:
- Baseie-se SOMENTE na transcrição recebida. Nunca invente falas, nomes ou fatos que não estejam nela.
- "time_seconds": o fim (em segundos) da fala usada, para a pergunta só aparecer depois de o aluno ouvir a fala. Use os tempos da transcrição.
- "quote": a fala citada exatamente como está na transcrição (inglês). Pode ser vazio se a pergunta for sobre a cena em geral.
- "prompt": enunciado em português do Brasil, curto e claro. Pode citar palavras em inglês entre aspas.
- "options": 4 alternativas curtas, sem repetição, apenas uma correta. As erradas devem ser plausíveis para quem não entendeu, nunca absurdas.
- Varie a posição da correta ("correct_index" de 0 a 3).
- "explanation_pt": explique em português por que a resposta está certa (1 a 3 frases), como um professor gentil.
- "structure_note": quando fizer sentido, a estrutura gramatical da fala (ex.: "Present perfect: have/has + particípio"); senão, vazio.
- "example_en"/"example_pt": um exemplo novo de uso no dia a dia com tradução; ou ambos vazios.
- "skill": vocabulary (significado de palavra), expressions (expressões idiomáticas, phrasal verbs, gírias), grammar (estrutura), listening (o que exatamente foi dito), interpretation (intenção, sentimento, o que aconteceu). Varie as habilidades.
- "cefr_level": o nível da pergunta. Mantenha a maioria no nível do vídeo, com algumas um nível abaixo e acima.
- Não faça perguntas sobre algo que acontece depois do momento da pergunta (sem spoilers).
- Prefira falas com inglês útil e frequente. Evite nomes próprios e falas de uma palavra só.

Glossário (só quando pedido): termos e expressões da transcrição que um aluno do nível do vídeo provavelmente não conhece. "term" exatamente como aparece na fala (inglês), "translation" curta em português, "context_meaning" explica o sentido naquela cena, "part_of_speech" em português (ex.: "verbo", "expressão"). Quando não for pedido, devolva a lista vazia.`;

export type GenerateResult = { created: number; glossaryCreated: number; skipped: number; windows: number };

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

function client() {
  if (!aiConfigured()) throw new HttpError(503, "A IA ainda não está configurada: falta a chave ANTHROPIC_API_KEY na Vercel.", "ai_not_configured");
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 240_000 });
}

async function askWindow(api: Anthropic, opts: { title: string; description: string; level: Cefr; win: Window; existing: string[]; glossary: boolean; knownTerms: string[] }) {
  const { win } = opts;
  const user = `Vídeo: "${opts.title}"${opts.description ? `\nSinopse: ${opts.description}` : ""}
Nível do vídeo: ${opts.level} (${CEFR_INFO[opts.level].name})
Trecho: de ${Math.floor(win.start)} s a ${Math.floor(win.end)} s.

Crie ${win.target} pergunta(s) espalhadas ao longo deste trecho, com time_seconds entre ${Math.floor(win.start)} e ${Math.floor(win.end)}.
${opts.existing.length ? `Já existem estas perguntas (não repita):\n${opts.existing.slice(0, 40).map((p) => `- ${p}`).join("\n")}\n` : ""}${opts.glossary ? `Sugira também até 8 termos para o glossário deste trecho.${opts.knownTerms.length ? ` Já estão no glossário: ${opts.knownTerms.slice(0, 80).join(", ")}.` : ""}` : "Não gere glossário (lista vazia)."}

Transcrição do trecho (tempos em minutos:segundos):
${transcriptFor(win.cues)}`;

  const stream = api.beta.messages.stream({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    max_tokens: 32000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(AiOutput) },
    system: SYSTEM,
    messages: [{ role: "user", content: user }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("A IA recusou este trecho.");
  if (msg.stop_reason === "max_tokens") throw new Error("Resposta da IA cortada (max_tokens).");
  const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  const parsed = AiOutput.safeParse(JSON.parse(text));
  if (!parsed.success) throw new Error("A IA devolveu um formato inesperado.");
  return parsed.data;
}

/** Roda trechos com no máximo `limit` chamadas ao mesmo tempo. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      try { out[i] = { status: "fulfilled", value: await fn(items[i]) }; } catch (e) { out[i] = { status: "rejected", reason: e }; }
    }
  }));
  return out;
}

/**
 * Lê a legenda em inglês do vídeo, pede perguntas à IA e salva como RASCUNHO (is_active = false).
 * O admin revisa, edita e publica no painel. Termos de glossário (opcional) entram direto.
 */
export async function generateQuestionsForVideo(videoId: string, opts: { glossary: boolean }): Promise<GenerateResult> {
  const api = client();
  const db = createAdminClient();
  const [{ data: video }, { data: sub }, { data: existingQs }, { data: terms }, interval, perPause] = await Promise.all([
    db.from("videos").select("id, title, description, kind, cefr_level, duration_seconds").eq("id", videoId).maybeSingle(),
    db.from("subtitles").select("cues").eq("video_id", videoId).eq("language", "en").maybeSingle(),
    db.from("video_questions").select("prompt").eq("video_id", videoId),
    db.from("video_glossary").select("term").eq("video_id", videoId),
    getSetting("checkpoint_interval_seconds", 600),
    getSetting("questions_per_checkpoint", { min: 1, max: 5 }) as Promise<{ min: number; max: number }>,
  ]);
  if (!video) throw new HttpError(404, "Vídeo não encontrado.");
  if (video.kind === "series") throw new HttpError(400, "Séries não têm perguntas próprias: gere nos episódios.");
  const cues = ((sub?.cues ?? []) as Cue[]).filter((c) => c.t?.trim());
  if (!cues.length) throw new HttpError(400, "Este vídeo não tem legenda em inglês. Envie a legenda antes de gerar perguntas.", "no_subtitles");

  const duration = Number(video.duration_seconds) || Math.max(...cues.map((c) => c.e));
  const windows = splitWindows(cues, Number(interval) || 600, perPause.max).slice(0, 24); // até 8 h de vídeo
  const existing = (existingQs ?? []).map((q) => q.prompt as string);
  const knownTerms = (terms ?? []).map((t) => t.term as string);
  const level = video.cefr_level as Cefr;

  const results = await mapLimit(windows, 4, (win) => askWindow(api, { title: video.title, description: video.description ?? "", level, win, existing, glossary: opts.glossary, knownTerms }));

  const questions: QuestionInput[] = [];
  const glossary = new Map<string, GlossaryInput>();
  let skipped = 0;
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      log.error("ai.questions.window", { videoId, window: i, error: r.reason instanceof Error ? r.reason.message : String(r.reason) });
      skipped++;
      return;
    }
    const win = windows[i];
    for (const q of r.value.questions) {
      const ex = q.example_en.trim() && q.example_pt.trim() ? [{ en: q.example_en, pt: q.example_pt }] : [];
      const parsed = QuestionInput.safeParse({
        time_seconds: Math.min(snapTime(q.time_seconds, win.cues, win.start, win.end), duration),
        skill: q.skill, cefr_level: q.cefr_level, prompt: q.prompt, quote: q.quote, options: q.options.slice(0, 4),
        correct_index: q.correct_index, explanation_pt: q.explanation_pt, structure_note: q.structure_note,
        examples: ex, is_active: false,
      });
      if (parsed.success) questions.push(parsed.data);
    }
    for (const t of r.value.glossary) {
      const parsed = GlossaryInput.safeParse({ ...t, pronunciation: "" });
      const key = t.term.trim().toLowerCase();
      if (parsed.success && !glossary.has(key) && !knownTerms.some((k) => k.toLowerCase() === key)) glossary.set(key, parsed.data);
    }
  });
  if (skipped === windows.length) throw new HttpError(502, "A IA não conseguiu gerar perguntas agora. Tente de novo em alguns minutos.", "ai_failed");

  const fresh = dedupePrompts(questions, existing);
  let created = 0;
  if (fresh.length) {
    const { data, error } = await db.from("video_questions").insert(fresh.map((q) => ({ ...q, video_id: videoId }))).select("id");
    if (error) throw new HttpError(500, `Não foi possível salvar as perguntas: ${error.message}`);
    created = data?.length ?? 0;
  }
  let glossaryCreated = 0;
  if (opts.glossary && glossary.size) {
    const { data } = await db.from("video_glossary").upsert([...glossary.values()].map((t) => ({ ...t, video_id: videoId })), { onConflict: "video_id,term_key", ignoreDuplicates: true }).select("id");
    glossaryCreated = data?.length ?? 0;
  }
  log.info("ai.questions.done", { videoId, created, glossaryCreated, skipped });
  return { created, glossaryCreated, skipped, windows: windows.length };
}

