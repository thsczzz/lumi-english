import { requirePageUser, getUser } from "@/server/auth";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const { profile } = await requirePageUser();
  const user = await getUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-up">
      <h1 className="font-display text-3xl font-bold tracking-tight">Perfil e preferências</h1>
      <ProfileForm
        email={user?.email ?? ""}
        initial={{
          full_name: profile.full_name,
          daily_goal_minutes: profile.daily_goal_minutes,
          subtitles: profile.preferences?.subtitles ?? "en",
          level: profile.cefr_level ?? "A1",
          memberSince: profile.created_at,
        }}
      />
    </div>
  );
}
