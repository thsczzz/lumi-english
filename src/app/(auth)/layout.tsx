import { Logo } from "@/components/ui/logo";
import { Mascot } from "@/components/mascot/mascot";
import { brand } from "@/config/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-primary/25 blur-[120px]" />
        <Logo />
        <div className="relative">
          <Mascot variant="music" size={260} float priority />
          <h2 className="mt-8 max-w-md font-display text-4xl font-bold leading-tight tracking-tight">
            Assista. Pause. <span className="text-lilac">Aprenda.</span>
          </h2>
          <p className="mt-3 max-w-md text-muted">{brand.tagline}</p>
        </div>
        <p className="text-xs text-subtle">Conteúdos de domínio público e Creative Commons, com licença identificada.</p>
      </aside>
      <main id="conteudo" className="flex flex-col items-center justify-center px-5 py-10">
        <div className="mb-8 lg:hidden"><Logo /></div>
        <div className="w-full max-w-sm animate-fade-up">{children}</div>
      </main>
    </div>
  );
}
