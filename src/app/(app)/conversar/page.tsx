import { requirePageUser } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { getUserPlan, getUsageToday } from "@/server/plans";
import { Chat } from "./chat";

export const metadata = { title: "Conversar" };

export default async function ChatPage({ searchParams }: PageProps<"/conversar">) {
  const { profile } = await requirePageUser();
  const sp = await searchParams;
  const db = createAdminClient();
  const { data: conversations } = await db.from("chat_conversations").select("id,title,scenario,updated_at").eq("user_id", profile.id).order("updated_at", { ascending: false }).limit(30);
  const selected = typeof sp.c === "string" ? conversations?.find((c) => c.id === sp.c) ?? null : null;
  const { data: messages } = selected
    ? await db.from("chat_messages").select("id,role,content").eq("conversation_id", selected.id).order("created_at").limit(200)
    : { data: [] };
  const [plan, usage] = await Promise.all([getUserPlan(profile.id), getUsageToday(profile.id, profile.timezone)]);
  return (
    <Chat
      key={selected?.id ?? "new"}
      conversations={conversations ?? []}
      conversation={selected}
      initialMessages={(messages ?? []) as { id: string; role: "user" | "assistant"; content: string }[]}
      level={profile.cefr_level ?? "B1"}
      limit={plan.limits.chat_messages ?? null}
      used={usage.chat_messages ?? 0}
    />
  );
}
