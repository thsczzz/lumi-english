import { requirePaidPage } from "@/server/access";
import { requireUserId } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { WordList } from "./word-list";

export const metadata = { title: "Minhas palavras" };

export default async function WordsPage() {
  // O layout já confere perfil e onboarding; aqui basta o id para buscar as palavras.
  const uid = await requireUserId();
  await requirePaidPage(uid);
  const { data } = await createAdminClient()
    .from("saved_vocabulary")
    .select("id,term,translation,context_meaning,pronunciation,example_en,example_pt,source_quote,due_at,learned,repetitions,created_at,videos:source_video_id(title,slug)")
    .eq("user_id", uid)
    .order("created_at", { ascending: false });
  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Minhas palavras</h1>
        <p className="mt-1 text-muted">Tudo o que você salvou das legendas. As palavras voltam para revisão em intervalos cada vez maiores.</p>
      </div>
      <WordList words={(data ?? []) as unknown as Word[]} />
    </div>
  );
}

export type Word = {
  id: string; term: string; translation: string; context_meaning: string; pronunciation: string; example_en: string; example_pt: string;
  source_quote: string | null; due_at: string; learned: boolean; repetitions: number; created_at: string; videos: { title: string; slug: string } | null;
};
