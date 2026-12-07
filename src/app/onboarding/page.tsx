import { redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth";
import { publicPlacementItems } from "@/lib/placement";
import { Onboarding } from "./onboarding";
import { Logo } from "@/components/ui/logo";

export const metadata = { title: "Boas-vindas" };

export default async function OnboardingPage() {
  const { profile } = await requirePageUser({ allowOnboarding: true });
  if (profile.onboarding_completed) redirect("/dashboard");
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-6">
      <Logo href="/onboarding" />
      <main id="conteudo" className="flex flex-1 flex-col justify-center py-8">
        <Onboarding name={profile.full_name.split(" ")[0] ?? ""} items={publicPlacementItems()} />
      </main>
    </div>
  );
}
