import { handler, ok, HttpError } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { createAdminClient } from "@/server/supabase/server";

function shuffle<T>(a: T[]) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/** Teste rápido só com as palavras salvas (sem IA): escolha a tradução correta. */
export const GET = handler("vocabulary.quiz", async (req) => {
  const profile = await requirePaidApiProfile();
  const size = Math.min(15, Math.max(4, Number(new URL(req.url).searchParams.get("size") ?? 8)));
  const { data } = await createAdminClient().from("saved_vocabulary").select("id,term,translation,example_en,due_at").eq("user_id", profile.id).order("due_at").limit(200);
  const words = (data ?? []).filter((w) => w.translation);
  if (words.length < 4) throw new HttpError(400, "Salve pelo menos 4 palavras para fazer um teste.", "not_enough_words");
  // Prioriza palavras vencidas, depois aleatórias
  const pool = [...words.filter((w) => new Date(w.due_at) <= new Date()), ...shuffle(words.filter((w) => new Date(w.due_at) > new Date()))].slice(0, size);
  const items = pool.map((w) => {
    const distractors = shuffle(words.filter((o) => o.id !== w.id && o.translation.toLowerCase() !== w.translation.toLowerCase())).slice(0, 3).map((o) => o.translation);
    const options = shuffle([w.translation, ...distractors]);
    return { id: w.id, term: w.term, example: w.example_en, options, correctIndex: options.indexOf(w.translation) };
  });
  return ok({ items });
});
