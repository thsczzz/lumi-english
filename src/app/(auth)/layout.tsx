import { Logo } from "@/components/ui/logo";
import { Mascot } from "@/components/mascot/mascot";
import { brand } from "@/config/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-night text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo onDark />
        <div className="relative">
          <Mascot variant="happy" size={260} float priority />
          <h2 className="mt-8 max-w-md font-display text-5xl leading-[1.2]">
            Assista. Pause. <span className="rounded bg-marker px-1.5 text-night">Aprenda.</span>
          </h2>
          <p className="mt-4 max-w-md text-white/70">{brand.tagline}</p>
        </div>
        <p className="text-xs text-white/45">Conteúdos de domínio público e Creative Commons, com licença identificada.</p>
      </aside>
      <main id="conteudo" className="flex flex-col items-center justify-center px-5 py-10">
        <div className="mb-8 lg:hidden"><Logo /></div>
        <div className="w-full max-w-sm animate-fade-up">{children}</div>
      </main>
    </div>
  );
}
