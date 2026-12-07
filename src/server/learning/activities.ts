import "server-only";
import { createAdminClient } from "../supabase/server";
import { HttpError } from "../http";
import { consumeUsage, getSetting } from "../plans";
import { log } from "../log";
import { strengthsAndWeaknesses, suggestLevelChange, updateEwma, SKILL_LABELS, type Skill, type SkillStat } from "@/lib/adaptive";
import type { Range } from "@/lib/vtt";
import { availableQuestions, pickQuestions } from "./questions";
import { XP } from "@/lib/gamification";
import type { Cefr } from "@/lib/cefr";
import { recordStudy, checkAchievements } from "./progress";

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
 * Monta as perguntas da pausa a partir das perguntas cadastradas no vídeo (sem IA).
 * Idempotente: só a primeira requisição copia as perguntas; as demais recebem o status atual.
 */
export async function generateActivity(userId: string, profile: { cefr_level: Cefr | null; timezone: string }, activityId: string) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  if (["ready", "completed", "skipped"].includes(act.status)) return { status: act.status };

  // Reivindica a montagem (compare-and-set): evita duplicar com duas abas
  const { data: claimed } = await db.from("learning_activities")
    .update({ status: "generating", error_message: null })
    .eq("id", act.id).in("status", ["pending", "failed"]).select("id");
  if (!claimed?.length) return { status: (await loadActivity(userId, activityId)).status };

  try {
    const [pool, stats, range] = await Promise.all([
      availableQuestions(userId, act.video_id, Number(act.resume_position)),
      getSkillStats(userId),
      getSetting("questions_per_checkpoint", { min: 3, max: 5 }) as Promise<{ min: number; max: number }>,
    ]);
    if (!pool.length) {
      await db.from("learning_activities").update({
        status: "skipped", completed_at: new Date().toISOString(),
        feedback: { reason: "no_questions", message: "Não há perguntas cadastradas para este trecho. Continue assistindo!" },
      }).eq("id", act.id);
      return { status: "skipped" };
    }
    try {
      await consumeUsage(userId, "activities", profile.timezone);
    } catch (e) {
      await db.from("learning_activities").update({ status: "pending" }).eq("id", act.id);
      throw e;
    }
    const chosen = pickQuestions(pool, { ranges: act.segment_ranges as Range[], level: profile.cefr_level, stats, max: Math.max(1, range.max) });
    const rows = chosen.map((q, i) => ({
      activity_id: act.id, user_id: userId, position: i, source_question_id: q.id,
      skill: q.skill, prompt: q.prompt, quote: q.quote ?? null, quote_time: q.time_seconds,
      options: q.options, correct_index: q.correct_index, explanation_pt: q.explanation_pt,
      structure_note: q.structure_note ?? null, examples: q.examples ?? [], difficulty: q.cefr_level ?? null,
    }));
    const { error: insErr } = await db.from("generated_questions").upsert(rows, { onConflict: "activity_id,position", ignoreDuplicates: true });
    if (insErr) throw new Error(insErr.message);
    await db.from("learning_activities").update({ status: "ready", question_count: rows.length }).eq("id", act.id);
    return { status: "ready" };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    log.error("activity.prepare", { activityId: act.id, error: e instanceof Error ? e.message : String(e) });
    await db.from("learning_activities").update({ status: "failed", error_message: "Não foi possível carregar as perguntas agora." }).eq("id", act.id);
    return { status: "failed", error: "Não foi possível carregar as perguntas agora." };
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
    : "Mandou bem! Continue assim.";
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

/** Pular (ex.: limite diário do plano atingido). */
export async function skipActivity(userId: string, activityId: string) {
  const db = createAdminClient();
  const act = await loadActivity(userId, activityId);
  if (["completed", "skipped"].includes(act.status)) return { resumePosition: Number(act.resume_position) };
  if (act.status === "ready") throw new HttpError(409, "As perguntas já estão prontas. Responda para continuar.");
  await db.from("learning_activities").update({ status: "skipped", completed_at: new Date().toISOString(), feedback: { reason: "skipped" } }).eq("id", act.id);
  return { resumePosition: Number(act.resume_position) };
}
