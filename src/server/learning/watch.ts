import "server-only";
import { createAdminClient } from "../supabase/server";
import { HttpError } from "../http";
import { getSetting } from "../plans";
import { applyCredit, creditHeartbeat } from "@/lib/watch-time";
import type { Range } from "@/lib/vtt";
import { availableQuestions } from "./questions";
import { recordStudy, checkAchievements } from "./progress";
import { XP } from "@/lib/gamification";

export async function getIntervalSeconds() {
  const v = Number(await getSetting("checkpoint_interval_seconds", 300));
  return Number.isFinite(v) && v >= 30 ? v : 300;
}

/** Atividade em aberto (gerada e não concluída) para este vídeo. */
export async function getOpenActivity(userId: string, videoId: string) {
  const { data } = await createAdminClient()
    .from("learning_activities")
    .select("id,status,checkpoint_index,resume_position")
    .eq("user_id", userId)
    .eq("video_id", videoId)
    .in("status", ["pending", "generating", "ready", "failed"])
    .order("checkpoint_index", { ascending: true })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function startSession(userId: string, videoId: string) {
  const db = createAdminClient();
  const { data: video } = await db.from("videos").select("id,duration_seconds,is_published").eq("id", videoId).maybeSingle();
  if (!video || !video.is_published) throw new HttpError(404, "Conteúdo não encontrado.");
  // Encerra sessões antigas deste vídeo (outra aba/aparelho)
  await db.from("viewing_sessions").update({ ended_at: new Date().toISOString() }).eq("user_id", userId).eq("video_id", videoId).is("ended_at", null);
  const { data: session, error } = await db.from("viewing_sessions").insert({ user_id: userId, video_id: videoId }).select("id").single();
  if (error) throw new HttpError(500, "Não foi possível iniciar a sessão.");
  await db.from("viewing_progress").upsert({ user_id: userId, video_id: videoId }, { onConflict: "user_id,video_id", ignoreDuplicates: true });
  const [{ data: progress }, open, interval] = await Promise.all([
    db.from("viewing_progress").select("*").eq("user_id", userId).eq("video_id", videoId).single(),
    getOpenActivity(userId, videoId),
    getIntervalSeconds(),
  ]);
  return {
    sessionId: session.id as string,
    intervalSeconds: interval,
    position: Number(progress?.position_seconds ?? 0),
    creditedSinceCheckpoint: Number(progress?.credited_since_checkpoint ?? 0),
    completed: Boolean(progress?.completed),
    openActivity: open ? { id: open.id, status: open.status, resumePosition: Number(open.resume_position) } : null,
  };
}

export type HeartbeatResult = {
  accepted: boolean;
  credited: number;
  creditedSinceCheckpoint: number;
  intervalSeconds: number;
  activity: { id: string; status: string; resumePosition: number } | null;
  completedNow: boolean;
};

export async function heartbeat(
  userId: string,
  timezone: string | Promise<string>,
  input: { sessionId: string; seq: number; ranges: Range[]; position: number; ended?: boolean },
): Promise<HeartbeatResult> {
  const db = createAdminClient();
  // Sessão (com a duração do vídeo) e intervalo saem juntos.
  const [{ data: session }, interval] = await Promise.all([
    db.from("viewing_sessions").select("*, videos(duration_seconds)").eq("id", input.sessionId).eq("user_id", userId).maybeSingle(),
    getIntervalSeconds(),
  ]);
  if (!session) throw new HttpError(404, "Sessão não encontrada.");
  if (session.ended_at) throw new HttpError(409, "Esta sessão foi encerrada (o vídeo foi aberto em outra aba).", "session_ended");
  const duration = Number((session.videos as { duration_seconds: number } | null)?.duration_seconds ?? 0);

  // Reenvio/duplicado: não credita de novo
  if (input.seq <= session.last_seq) {
    const { data: p } = await db.from("viewing_progress").select("credited_since_checkpoint").eq("user_id", userId).eq("video_id", session.video_id).single();
    const open = await getOpenActivity(userId, session.video_id);
    return { accepted: false, credited: 0, creditedSinceCheckpoint: Number(p?.credited_since_checkpoint ?? 0), intervalSeconds: interval, activity: open ? { id: open.id, status: open.status, resumePosition: Number(open.resume_position) } : null, completedNow: false };
  }

  const now = new Date();
  const wall = (now.getTime() - new Date(session.last_heartbeat_at).getTime()) / 1000;
  const credit = creditHeartbeat({ ranges: input.ranges, wallSecondsSinceLast: wall, videoDuration: duration });

  const loadProgress = () => db.from("viewing_progress").select("*").eq("user_id", userId).eq("video_id", session.video_id).single();
  // Atualiza a sessão, procura atividade aberta e lê o progresso ao mesmo tempo.
  // Se já existe atividade pendente, o aluno deveria estar nela: não acumula para o próximo checkpoint.
  const [, existingOpen, firstProg] = await Promise.all([
    db.from("viewing_sessions").update({
      last_heartbeat_at: now.toISOString(),
      last_seq: input.seq,
      credited_seconds: Number(session.credited_seconds) + credit.credited,
      rejected_seconds: Number(session.rejected_seconds) + credit.rejected,
    }).eq("id", session.id),
    getOpenActivity(userId, session.video_id),
    loadProgress(),
  ]);

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: prog } = attempt === 0 ? firstProg : await loadProgress();
    if (!prog) throw new HttpError(500, "Progresso não encontrado.");
    const position = Math.max(0, Math.min(input.position, duration || input.position));
    const nearEnd = duration > 0 && (position >= duration - 20 || Boolean(input.ended));
    const totalCredited = Number(prog.total_credited_seconds) + credit.credited;
    const completeNow = !prog.completed && nearEnd && totalCredited >= Math.min(duration * 0.5, duration - 60);

    let nextState = { creditedSinceCheckpoint: Number(prog.credited_since_checkpoint), segmentRanges: prog.segment_ranges as Range[] };
    let checkpoint: { ranges: Range[] } | null = null;
    if (!existingOpen) {
      const applied = applyCredit(nextState, credit, interval);
      nextState = applied.state;
      checkpoint = applied.checkpoint;
      // Fim do vídeo com trecho relevante (≥ 30s) também vira atividade final
      if (!checkpoint && completeNow && nextState.creditedSinceCheckpoint >= 30) {
        checkpoint = { ranges: nextState.segmentRanges };
        nextState = { creditedSinceCheckpoint: 0, segmentRanges: [] };
      }
    }

    const { data: updated } = await db.from("viewing_progress").update({
      position_seconds: position,
      total_credited_seconds: totalCredited,
      credited_since_checkpoint: nextState.creditedSinceCheckpoint,
      segment_ranges: nextState.segmentRanges,
      checkpoints_reached: prog.checkpoints_reached + (checkpoint ? 1 : 0),
      completed: prog.completed || completeNow,
      last_watched_at: now.toISOString(),
      version: prog.version + 1,
    }).eq("user_id", userId).eq("video_id", session.video_id).eq("version", prog.version).select("version");
    if (!updated?.length) continue; // outra requisição atualizou antes: recalcula

    let activity = existingOpen ? { id: existingOpen.id, status: existingOpen.status, resumePosition: Number(existingOpen.resume_position) } : null;
    // Só pausa se houver perguntas cadastradas ainda não feitas até este ponto do vídeo
    if (checkpoint && (await availableQuestions(userId, session.video_id, position)).length === 0) checkpoint = null;
    if (checkpoint) {
      const ranges = checkpoint.ranges;
      const { data: act } = await db.from("learning_activities").upsert({
        user_id: userId,
        video_id: session.video_id,
        checkpoint_index: prog.checkpoints_reached + 1,
        segment_ranges: ranges,
        segment_start: ranges[0]?.[0] ?? position,
        segment_end: ranges[ranges.length - 1]?.[1] ?? position,
        resume_position: position,
      }, { onConflict: "user_id,video_id,checkpoint_index", ignoreDuplicates: true }).select("id,status,resume_position").maybeSingle();
      const row = act ?? (await db.from("learning_activities").select("id,status,resume_position").eq("user_id", userId).eq("video_id", session.video_id).eq("checkpoint_index", prog.checkpoints_reached + 1).single()).data;
      if (row) activity = { id: row.id, status: row.status, resumePosition: Number(row.resume_position) };
    }

    const tz = await timezone;
    await recordStudy(userId, tz, completeNow ? XP.videoCompleted : 0, { watch: credit.credited });
    if (completeNow) await checkAchievements(userId, tz);

    return {
      accepted: true,
      credited: credit.credited,
      creditedSinceCheckpoint: nextState.creditedSinceCheckpoint,
      intervalSeconds: interval,
      activity,
      completedNow: completeNow,
    };
  }
  throw new HttpError(409, "Conflito ao salvar o progresso. Tente novamente.", "conflict");
}
