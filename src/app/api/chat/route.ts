import { z } from "zod";
import { handler, parseBody, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { createAdminClient } from "@/server/supabase/server";
import { consumeUsage, refundUsage } from "@/server/plans";
import { getAIProvider } from "@/server/ai";
import { AIError } from "@/server/ai/types";
import { assertBudget, logAIUsage } from "@/server/ai/usage";
import { chatSystem } from "@/server/ai/prompts";
import { env } from "@/server/env";
import { recordStudy } from "@/server/learning/progress";

export const maxDuration = 90;

const Body = z.object({
  conversationId: z.uuid().nullable().optional(),
  message: z.string().trim().min(1).max(2000),
  scenario: z.string().trim().max(200).nullable().optional(),
});

/** Conversa com o professor IA. Resposta em streaming de texto; o histórico fica salvo. */
export const POST = handler("chat", async (req) => {
  const profile = await requireApiProfile();
  const body = await parseBody(req, Body);
  const db = createAdminClient();

  let conversationId = body.conversationId ?? null;
  let scenario = body.scenario ?? null;
  if (conversationId) {
    const { data: conv } = await db.from("chat_conversations").select("id,scenario").eq("id", conversationId).eq("user_id", profile.id).maybeSingle();
    if (!conv) throw new HttpError(404, "Conversa não encontrada.");
    scenario = conv.scenario;
  } else {
    const title = body.message.slice(0, 60);
    const { data: conv } = await db.from("chat_conversations").insert({ user_id: profile.id, title, scenario }).select("id").single();
    conversationId = conv!.id;
  }

  await consumeUsage(profile.id, "chat_messages", profile.timezone);

  const { data: history } = await db.from("chat_messages").select("role,content").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(20);
  const messages = [...(history ?? []).reverse(), { role: "user" as const, content: body.message }] as { role: "user" | "assistant"; content: string }[];
  await db.from("chat_messages").insert({ conversation_id: conversationId, user_id: profile.id, role: "user", content: body.message });

  const model = env.model("chat");
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await assertBudget();
        const { text, usage } = await getAIProvider().streamChat({
          model,
          system: chatSystem(profile.cefr_level ?? "B1", profile.full_name.split(" ")[0] ?? "", scenario),
          messages,
          maxTokens: 1200,
          effort: "low",
          onText: (d) => controller.enqueue(encoder.encode(d)),
        });
        await logAIUsage(profile.id, "chat", usage);
        await db.from("chat_messages").insert({ conversation_id: conversationId, user_id: profile.id, role: "assistant", content: text.slice(0, 8000) || "…" });
        await db.from("chat_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
        await recordStudy(profile.id, profile.timezone, 1);
      } catch (e) {
        await refundUsage(profile.id, "chat_messages", profile.timezone);
        await logAIUsage(profile.id, "chat", null, e instanceof Error ? e.message : String(e), model);
        controller.enqueue(encoder.encode(`\n\n⚠️ ${e instanceof AIError ? e.message : "Não consegui responder agora. Tente de novo."}`));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Conversation-Id": conversationId! },
  });
}, { limit: { max: 20, windowSeconds: 60 } });
