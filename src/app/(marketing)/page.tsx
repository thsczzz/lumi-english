import Link from "next/link";
import { Play, PauseCircle, Brain, BookMarked, MessageCircle, Trophy, Subtitles, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { brand } from "@/config/brand";
import { getUser } from "@/server/auth";

export default async function Landing() {
  const user = await getUser();
  const steps = [
    { icon: Play, title: "Escolha um vídeo", text: "Filmes, curtas e documentários em inglês, organizados por nível e categoria." },
    { icon: PauseCircle, title: "A cada 10 minutos, uma pausa", text: "O Lumi conta só o tempo que você realmente assistiu e pausa para perguntas sobre o trecho." },
    { icon: Brain, title: "Correção na hora", text: "Explicações em português, a estrutura usada na fala e exemplos de outras situações." },
  ];
  const features = [
    { icon: Subtitles, title: "Glossário na legenda", text: "As palavras importantes da cena ficam sublinhadas: toque para ver tradução, sentido e exemplo." },
    { icon: BookMarked, title: "Revisão espaçada", text: "As palavras salvas voltam no momento certo para você não esquecer." },
    { icon: MessageCircle, title: "Perguntas por habilidade", text: "Vocabulário, listening, gramática, interpretação e expressões, com foco no que você mais erra." },
    { icon: Trophy, title: "Sequência, XP e conquistas", text: "Metas diárias e medalhas para manter o ritmo, sem perder o foco no inglês." },
  ];
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <ButtonLink href="/dashboard" size="sm">Ir para o app</ButtonLink>
          ) : (
            <>
              <ButtonLink href="/entrar" variant="ghost" size="sm">Entrar</ButtonLink>
              <ButtonLink href="/cadastro" size="sm">Criar conta</ButtonLink>
            </>
          )}
        </nav>
      </header>
      <main id="conteudo">
        <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 md:grid-cols-[1.15fr_1fr] md:pt-16">
          <div className="pointer-events-none absolute right-0 top-10 h-96 w-96 rounded-full bg-primary/30 blur-[140px]" />
          <div className="relative animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 text-xs font-semibold text-lilac">
              <span className="h-1.5 w-1.5 rounded-full bg-ukred" /> Inglês com séries e filmes
            </p>
            <h1 className="mt-5 font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">
              O entretenimento é o meio.<br /><span className="bg-gradient-to-r from-primary via-lilac to-white bg-clip-text text-transparent">O inglês é o resultado.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">{brand.tagline} As perguntas são sobre o trecho que você acabou de ver, e o Lumi dá mais atenção ao que você mais erra.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={user ? "/dashboard" : "/cadastro"} size="lg">{user ? "Continuar aprendendo" : "Começar grátis"}</ButtonLink>
              <ButtonLink href="#como-funciona" variant="outline" size="lg">Como funciona</ButtonLink>
            </div>
            <p className="mt-4 text-xs text-subtle">Teste de nível gratuito · Do A1 ao C2</p>
          </div>
          <div className="relative flex justify-center">
            <Mascot variant="happy" size={380} float priority />
          </div>
        </section>

        <section id="como-funciona" className="border-y border-line bg-surface/50">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Como funciona</h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {steps.map(({ icon: Icon, title, text }, i) => (
                <div key={title} className="rounded-3xl border border-line bg-surface p-6">
                  <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-soft text-lilac"><Icon className="h-5 w-5" /></span><span className="font-display text-sm font-bold text-subtle">0{i + 1}</span></div>
                  <h3 className="mt-5 font-display text-xl font-semibold">{title}</h3>
                  <p className="mt-2 text-muted">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid items-center gap-12 md:grid-cols-[1fr_1.2fr]">
            <div className="flex justify-center"><Mascot variant="music" size={300} /></div>
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Como ter um professor que assistiu junto com você</h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {features.map(({ icon: Icon, title, text }) => (
                  <div key={title}>
                    <Icon className="h-6 w-6 text-lilac" />
                    <h3 className="mt-3 font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-muted">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="relative overflow-hidden rounded-[2rem] border border-primary/30 bg-gradient-to-br from-primary/25 via-surface to-surface p-10 text-center md:p-14">
            <Mascot variant="wave" size={120} className="mx-auto" />
            <h2 className="mt-4 font-display text-3xl font-bold md:text-4xl">Pronto para o primeiro episódio?</h2>
            <p className="mx-auto mt-3 max-w-lg text-muted">Crie sua conta, descubra seu nível em 4 minutos e comece a assistir.</p>
            <ButtonLink href={user ? "/dashboard" : "/cadastro"} size="lg" className="mt-8">{user ? "Ir para o app" : "Criar conta grátis"}</ButtonLink>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-subtle md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Somente conteúdos próprios, licenciados, Creative Commons ou de domínio público.</p>
          <p>© {new Date().getFullYear()} {brand.fullName} · <Link href="/entrar" className="hover:text-muted">Entrar</Link></p>
        </div>
      </footer>
    </div>
  );
}
