import "server-only";
import { createAdminClient } from "../supabase/server";
import { HttpError } from "../http";
import { consumeUsage, refundUsage, getSetting } from "../plans";
import { getAIProvider } from "../ai";
import { AIError } from "../ai/types";
import { assertBudget, logAIUsage } from "../ai/usage";
import { QUESTIONS_SYSTEM, questionsPrompt } from "../ai/prompts";
import { QuestionSetOutput, validateQuestionSet } from "../ai/schemas";
import { env } from "../env";
import { log } from "../log";
import { planQuestionSkills, questionCountFor, strengthsAndWeaknesses, suggestLevelChange, updateEwma, SKILL_LABELS, type Skill, type SkillStat } from "@/lib/adaptive";
import { wordCount } from "@/lib/vtt";
import { XP } from "@/lib/gamification";
import type { Cefr } from "@/lib/cefr";
import { recordStudy, checkAchievements } from "./progress";

const STALE_GENERATION_SECONDS = 120;

async function loadActivity(userId: string, id: string) {
  const { data } = await createAdminClient().from("learning_activities").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) throw new HttpError(404, "Atividade não encontrada.");
  return data;
}

export async function getSkillStats(userId: string): Promise<SkillStat[]> {
  const { data } = await createAdminClient().from("user_skill_stats").select("skill,attempts,correct,recent_accuracy").eq("user_id", userId);
  return (data ?? []).map((r) => ({ skill: r.skill as Skill, attempts: r.attempts, correct: r.correct, recentAccuracy: Number(r.recent_accuracy) }));
}

/**
 * Gera as perguntas da atividade. Idempotente: apenas uma requisição
 * "reivindica" a geração; as demais recebem o status atual.
 */
export async function generateActivity(userId: string, profile: { cefr_level: Cefr | null; timezone: string }, activityId: string) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  if (["ready", "completed", "skipped"].includes(act.status)) return { status: act.status };
  if (act.status === "generating" && act.generation_started_at && Date.now() - new Date(act.generation_started_at).getTime() < STALE_GENERATION_SECONDS * 1000) {
    return { status: "generating" };
  }

  // Trecho sem diálogo suficiente: não gasta IA, segue o vídeo.
  const minWords = Number(await getSetting("min_transcript_words", 12));
  if (wordCount(act.transcript_excerpt) < minWords) {
    await db.from("learning_activities").update({
      status: "skipped",
      completed_at: new Date().toISOString(),
      feedback: { reason: "no_dialogue", message: "Esse trecho quase não tem falas, então não há perguntas desta vez. Continue assistindo!" },
    }).eq("id", act.id).in("status", ["pending", "failed"]);
    return { status: "skipped" };
  }

  // Reivindica a geração (compare-and-set)
  const staleBefore = new Date(Date.now() - STALE_GENERATION_SECONDS * 1000).toISOString();
  const { data: claimed } = await db.from("learning_activities")
    .update({ status: "generating", generation_started_at: new Date().toISOString(), generation_attempts: act.generation_attempts + 1, error_message: null })
    .eq("id", act.id)
    .or(`status.in.(pending,failed),and(status.eq.generating,generation_started_at.lt.${staleBefore})`)
    .select("id");
  if (!claimed?.length) {
    const again = await loadActivity(userId, activityId);
    return { status: again.status };
  }

  try {
    await consumeUsage(userId, "ai_activities", profile.timezone);
  } catch (e) {
    await db.from("learning_activities").update({ status: "pending" }).eq("id", act.id);
    throw e;
  }

  const model = env.model("questions");
  try {
    await assertBudget();
    const [{ data: video }, stats, { data: vocab }, { data: wrong }] = await Promise.all([
      db.from("videos").select("title,description").eq("id", act.video_id).single(),
      getSkillStats(userId),
      db.from("saved_vocabulary").select("term").eq("user_id", userId).eq("learned", false).order("created_at", { ascending: false }).limit(25),
      db.from("user_answers").select("skill,generated_questions(prompt)").eq("user_id", userId).eq("is_correct", false).order("answered_at", { ascending: false }).limit(8),
    ]);
    const range = (await getSetting("questions_per_checkpoint", { min: 3, max: 5 })) as { min: number; max: number };
    const count = questionCountFor(wordCount(act.transcript_excerpt), range.min, range.max);
    const skills = planQuestionSkills(stats, count);
    const { weaknesses } = strengthsAndWeaknesses(stats);
    const level = profile.cefr_level ?? "B1";
    const prompt = questionsPrompt({
      videoTitle: video?.title ?? "",
      videoContext: video?.description ?? "",
      level,
      skills,
      transcript: act.transcript_excerpt,
      weakSkills: weaknesses,
      unknownWords: (vocab ?? []).map((v) => v.term),
      recentMistakes: (wrong ?? []).map((w) => `${SKILL_LABELS[w.skill as Skill]}: ${(w.generated_questions as unknown as { prompt: string } | null)?.prompt ?? ""}`),
    });

    const ai = getAIProvider();
    let questions;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2 && !questions; attempt++) {
      try {
        const { data, usage } = await ai.generateObject({ feature: "questions", model, system: QUESTIONS_SYSTEM, prompt, schema: QuestionSetOutput, maxTokens: 6000, effort: "medium" });
        await logAIUsage(userId, "questions", usage);
        questions = validateQuestionSet(data, skills.length);
      } catch (e) {
        lastErr = e;
        if (e instanceof AIError && e.kind !== "invalid_output") break;
      }
    }
    if (!questions) throw lastErr ?? new Error("Falha ao gerar perguntas");

    const rows = questions.map((q, i) => ({
      activity_id: act.id,
      user_id: userId,
      position: i,
      skill: q.skill,
      prompt: q.prompt,
      quote: q.quote,
      quote_time: q.quote_time_seconds,
      options: q.options,
      correct_index: q.correct_index,
      explanation_pt: q.explanation_pt,
      structure_note: q.structure_note,
      examples: q.examples,
      difficulty: level,
    }));
    const { error: insErr } = await db.from("generated_questions").upsert(rows, { onConflict: "activity_id,position", ignoreDuplicates: true });
    if (insErr) throw new Error(insErr.message);
    await db.from("learning_activities").update({ status: "ready", question_count: rows.length }).eq("id", act.id);
    return { status: "ready" };
  } catch (e) {
    const message = e instanceof AIError ? e.message : "Não foi possível gerar as perguntas agora.";
    log.error("activity.generate", { activityId: act.id, error: e instanceof Error ? e.message : String(e) });
    if (!(e instanceof AIError && e.kind === "budget")) await logAIUsage(userId, "questions", null, e instanceof Error ? e.message : String(e), model);
    await refundUsage(userId, "ai_activities", profile.timezone);
    await db.from("learning_activities").update({ status: "failed", error_message: message }).eq("id", act.id);
    return { status: "failed", error: message };
  }
}

/** Atividade para o cliente: gabarito só aparece nas perguntas já respondidas. */
export async function getActivityForClient(userId: string, activityId: string) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  const [{ data: questions }, { data: answers }, { data: video }] = await Promise.all([
    db.from("generated_questions").select("*").eq("activity_id", act.id).order("position"),
    db.from("user_answers").select("question_id,selected_index,is_correct").eq("activity_id", act.id).eq("user_id", userId),
    db.from("videos").select("id,slug,title,cover_url").eq("id", act.video_id).single(),
  ]);
  const byQ = new Map((answers ?? []).map((a) => [a.question_id, a]));
  return {
    id: act.id,
    status: act.status,
    errorMessage: act.error_message,
    checkpointIndex: act.checkpoint_index,
    segmentStart: Number(act.segment_start),
    segmentEnd: Number(act.segment_end),
    resumePosition: Number(act.resume_position),
    feedback: act.feedback,
    correctCount: act.correct_count,
    xpAwarded: act.xp_awarded,
    video,
    questions: (questions ?? []).map((q) => {
      const a = byQ.get(q.id);
      return {
        id: q.id,
        position: q.position,
        skill: q.skill,
        prompt: q.prompt,
        quote: q.quote,
        quoteTime: q.quote_time === null ? null : Number(q.quote_time),
        options: q.options as string[],
        answer: a
          ? { selectedIndex: a.selected_index, isCorrect: a.is_correct, correctIndex: q.correct_index, explanation: q.explanation_pt, structureNote: q.structure_note, examples: q.examples }
          : null,
      };
    }),
  };
}

export async function answerQuestion(userId: string, timezone: string, activityId: string, questionId: string, selectedIndex: number) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  if (act.status !== "ready") throw new HttpError(409, "Esta atividade não está aberta para respostas.");
  const { data: q } = await db.from("generated_questions").select("*").eq("id", questionId).eq("activity_id", act.id).maybeSingle();
  if (!q) throw new HttpError(404, "Pergunta não encontrada.");
  if (selectedIndex < 0 || selectedIndex >= (q.options as string[]).length) throw new HttpError(400, "Opção inválida.");

  const isCorrect = selectedIndex === q.correct_index;
  const { data: inserted } = await db.from("user_answers")
    .upsert({ user_id: userId, question_id: q.id, activity_id: act.id, skill: q.skill, selected_index: selectedIndex, is_correct: isCorrect }, { onConflict: "user_id,question_id", ignoreDuplicates: true })
    .select("id");
  const firstTime = Boolean(inserted?.length);
  let final = { selectedIndex, isCorrect };
  if (!firstTime) {
    const { data: prev } = await db.from("user_answers").select("selected_index,is_correct").eq("user_id", userId).eq("question_id", q.id).single();
    final = { selectedIndex: prev!.selected_index, isCorrect: prev!.is_correct };
  } else {
    // Atualiza estatística da habilidade (base da personalização)
    const { data: st } = await db.from("user_skill_stats").select("*").eq("user_id", userId).eq("skill", q.skill).maybeSingle();
    const attempts = (st?.attempts ?? 0) + 1;
    await db.from("user_skill_stats").upsert({
      user_id: userId, skill: q.skill, attempts, correct: (st?.correct ?? 0) + (isCorrect ? 1 : 0),
      recent_accuracy: updateEwma(Number(st?.recent_accuracy ?? 0.5), isCorrect, attempts), updated_at: new Date().toISOString(),
    });
    await recordStudy(userId, timezone, isCorrect ? XP.correctAnswer : XP.wrongAnswer, { answered: 1, correct: isCorrect ? 1 : 0 });
  }
  return {
    ...final,
    correctIndex: q.correct_index,
    explanation: q.explanation_pt,
    structureNote: q.structure_note,
    examples: q.examples,
    xp: firstTime ? (final.isCorrect ? XP.correctAnswer : XP.wrongAnswer) : 0,
  };
}

export async function completeActivity(userId: string, profile: { cefr_level: Cefr | null; timezone: string }, activityId: string) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  if (act.status === "completed") return getActivityForClient(userId, activityId).then((a) => ({ activity: a, achievements: [], levelSuggestion: null }));
  if (act.status !== "ready") throw new HttpError(409, "Atividade ainda não está pronta.");
  const [{ data: qs }, { data: ans }] = await Promise.all([
    db.from("generated_questions").select("id,skill").eq("activity_id", act.id),
    db.from("user_answers").select("question_id,is_correct,skill").eq("activity_id", act.id).eq("user_id", userId),
  ]);
  if ((ans?.length ?? 0) < (qs?.length ?? 0)) throw new HttpError(400, "Responda todas as perguntas para concluir.");
  const correct = (ans ?? []).filter((a) => a.is_correct).length;
  const total = qs?.length ?? 0;
  const perfect = total > 0 && correct === total;
  const xp = XP.activityCompleted + (perfect ? XP.perfectActivity : 0);

  const stats = await getSkillStats(userId);
  const { strengths, weaknesses } = strengthsAndWeaknesses(stats);
  const missedSkills = [...new Set((ans ?? []).filter((a) => !a.is_correct).map((a) => a.skill as Skill))];
  const recommendation = missedSkills.length
    ? `Vamos reforçar ${missedSkills.map((s) => SKILL_LABELS[s].toLowerCase()).join(" e ")} nos próximos trechos.`
    : "Mandou bem! As próximas perguntas vão ficar um pouco mais desafiadoras.";
  const feedback = { strengths, weaknesses, missedSkills, recommendation };

  const { data: done } = await db.from("learning_activities")
    .update({ status: "completed", completed_at: new Date().toISOString(), correct_count: correct, xp_awarded: xp, feedback })
    .eq("id", act.id).eq("status", "ready").select("id");
  if (done?.length) await recordStudy(userId, profile.timezone, xp);

  // Sugestão de nível com base no histórico (nunca uma atividade só)
  let levelSuggestion: Cefr | null = null;
  const minAnswers = Number(await getSetting("level_change_min_answers", 30));
  const { data: recent } = await db.from("user_answers").select("is_correct,activity_id").eq("user_id", userId).order("answered_at", { ascending: false }).limit(60);
  if (profile.cefr_level) {
    levelSuggestion = suggestLevelChange(profile.cefr_level, (recent ?? []).map((r) => ({ correct: r.is_correct, activityId: r.activity_id })), minAnswers);
    await db.from("users_profiles").update({ level_suggestion: levelSuggestion }).eq("id", userId);
  }
  const achievements = await checkAchievements(userId, profile.timezone);
  return { activity: await getActivityForClient(userId, activityId), achievements, levelSuggestion };
}

/** Pular (ex.: limite do plano atingido ou falha persistente da IA). */
export async function skipActivity(userId: string, activityId: string) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  if (["completed", "skipped"].includes(act.status)) return { resumePosition: Number(act.resume_position) };
  if (act.status === "ready") throw new HttpError(409, "As perguntas já estão prontas. Responda para continuar.");
  await db.from("learning_activities").update({ status: "skipped", completed_at: new Date().toISOString(), feedback: { reason: "skipped" } }).eq("id", act.id);
  return { resumePosition: Number(act.resume_position) };
}
