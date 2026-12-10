import Link from "next/link";
import { Subtitles, BookMarked, Flame, ShieldCheck, Volume2, Pause, Languages, BadgeCheck, Wallet, Tv, Crown, Check, Sparkles } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { brand } from "@/config/brand";
import { getUser } from "@/server/auth";
import { getLaunchState } from "@/server/launch";
import { getPlansForSale, getShowcase, getTestimonials } from "@/server/sales";
import { brl } from "@/lib/launch";
import { perDayCents, planRows } from "@/lib/sales";
import { VisitTracker } from "@/components/marketing/visit-tracker";
import { Faq } from "@/components/marketing/faq";
import { TrustRow } from "@/components/marketing/guarantee";
import { Showcase } from "@/components/marketing/showcase";
import { Testimonials } from "@/components/marketing/testimonials";
import { StickyCta } from "@/components/marketing/sticky-cta";

/** Moldura de player com uma fala real de Tears of Steel e o cartão do glossário aberto. */
function PlayerScene() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] pb-10 pr-6">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-[#0d1024] shadow-[8px_8px_0_var(--color-stamp)]">
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_70%_20%,#2b3f9e_0%,#141a3d_55%,#0d1024_100%)]" />
        <div className="absolute left-4 top-4 flex items-center gap-2 text-[11px] font-semibold text-white/70">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white/15"><Pause className="h-3 w-3 fill-white text-white" /></span>
          Tears of Steel · 3:13
        </div>
        <div className="absolute inset-x-0 bottom-9 flex justify-center px-4">
          <p className="rounded-md bg-black/80 px-3 py-1.5 text-center text-[15px] font-semibold text-white sm:text-lg" lang="en">
            Of course you&apos;re ready, you&apos;re a{" "}
            <span className="rounded bg-marker px-1 text-night">rockstar</span>.
          </p>
        </div>
        <div className="absolute inset-x-4 bottom-4 h-1 rounded-full bg-white/20"><div className="h-full w-[27%] rounded-full bg-primary" /></div>
      </div>
      <div className="absolute -bottom-2 right-0 w-56 rotate-[2deg] rounded-xl border-2 border-ink bg-surface p-3.5 shadow-[4px_4px_0_var(--color-stamp)] sm:w-64">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-display text-xl leading-tight">rockstar</p>
            <p className="text-xs text-subtle">substantivo (informal)</p>
          </div>
          <Volume2 className="h-4 w-4 text-primary" />
        </div>
        <p className="mt-2 text-sm font-semibold">fera, gênio (elogio)</p>
        <p className="mt-0.5 text-xs text-muted">Elogio para encorajar alguém.</p>
      </div>
      <Mascot variant="happy" size={150} className="absolute -left-10 -top-14 hidden -rotate-6 sm:block" priority />
    </div>
  );
}

const WHY = [
  { icon: Languages, title: "Explicado em português", text: "Cada palavra difícil vem com tradução, o sentido naquela fala e um exemplo. Nada de dicionário em inglês para entender o dicionário." },
  { icon: BadgeCheck, title: "Seu nível, sem chute", text: "Teste de nível em 4 minutos, do A1 ao C2. O Lumi sugere o que assistir e sobe de nível com você." },
  { icon: Flame, title: "Hábito que fica", text: "Meta diária, sequência de dias e conquistas. Dez minutos por dia já contam, e o app mostra sua evolução." },
  { icon: BookMarked, title: "Palavras que voltam", text: "As palavras que você salva voltam para revisão na hora certa, até ficarem na memória." },
  { icon: Wallet, title: "Em reais, no Pix", text: "Pague em reais com Pix ou cartão. Sem dólar, sem IOF, cancele quando quiser." },
  { icon: Subtitles, title: "Perguntas sobre a cena", text: "A cada 10 minutos, perguntas rápidas sobre o que você acabou de ouvir, com a explicação em português." },
];

export default async function Landing() {
  const [user, launch, plans, showcase, testimonials] = await Promise.all([
    getUser(),
    getLaunchState(),
    getPlansForSale(),
    getShowcase(8),
    getTestimonials(),
  ]);
  const founder = launch.active ? launch.offer : null;
  const priceOf = (p: { id: string; price_cents: number }) => founder?.plans[p.id]?.price_cents ?? p.price_cents;
  const cheapest = plans[0];
  const cheapestFounder = cheapest && founder?.plans[cheapest.id];
  const top = plans.length > 1 ? plans[plans.length - 1] : null;
  const signupHref = user ? "/planos" : "/cadastro";
  const mainHref = user ? "/dashboard" : "/cadastro";
  const mainLabel = user ? "Continuar aprendendo" : "Fazer o teste de nível grátis";
  const spotsTotal = founder?.spots_total ?? null;
  const spotsTaken = spotsTotal != null && launch.spotsLeft != null ? spotsTotal - launch.spotsLeft : null;

  return (
    <div className="min-h-dvh pb-20 md:pb-0">
      <VisitTracker />
      {founder && (
        <a href="#planos" className="block bg-marker px-4 py-2 text-center text-sm font-semibold text-night hover:underline">
          {founder.title}{cheapestFounder ? <>: a partir de {brl(cheapestFounder.price_cents)}/mês para sempre</> : null}
          {launch.spotsLeft != null && <> · restam {launch.spotsLeft} vagas</>}
        </a>
      )}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <a href="#planos" className="hidden px-3 text-sm font-medium text-muted hover:text-ink sm:block">Planos</a>
          <a href="#como-funciona" className="hidden px-3 text-sm font-medium text-muted hover:text-ink sm:block">Como funciona</a>
          <a href="#duvidas" className="hidden px-3 text-sm font-medium text-muted hover:text-ink md:block">Dúvidas</a>
          <ThemeToggle />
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
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-8 md:grid-cols-[1fr_1.05fr] md:pt-14">
          <div className="animate-fade-up">
            <span className="caption-tag">[ streaming para aprender inglês ]</span>
            <h1 className="mt-5 font-display text-[2.6rem] leading-[1.04] text-balance md:text-[3.4rem]">
              Aprenda inglês <span className="marker">assistindo</span> filmes e séries.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              As palavras difíceis vêm explicadas em português na própria legenda. A cada 10 minutos, perguntas rápidas sobre a cena fixam o que você ouviu.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={mainHref} size="lg">{mainLabel}</ButtonLink>
              <ButtonLink href="#planos" variant="secondary" size="lg">Ver planos</ButtonLink>
            </div>
            <p className="mt-4 text-sm text-subtle">
              {user ? "Bom te ver de novo." : <>Teste grátis em 4 minutos · sem cartão{cheapest ? <> · planos a partir de {brl(priceOf(cheapest))}/mês</> : null}</>}
            </p>
          </div>
          <PlayerScene />
        </section>

        <section id="como-funciona" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-display text-3xl md:text-4xl">Dez minutos de filme, uma pausa para praticar</h2>
          <p className="mt-3 max-w-2xl text-muted">Filmes, séries e vídeos do catálogo do Lumi, com legenda em inglês e português.</p>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              ["Faça o teste de nível", "Em 4 minutos o Lumi descobre seu nível e sugere por onde começar."],
              ["Assista e toque nas palavras", "As palavras importantes vêm marcadas na legenda, com explicação em português."],
              ["Responda sobre a cena", "Perguntas rápidas sobre o trecho que você acabou de ver. Errou? A explicação mostra o porquê."],
            ].map(([t, d], i) => (
              <li key={t} className="border-t-2 border-ink pt-5">
                <span className="font-display text-4xl text-primary">{i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {showcase.items.length > 0 && (
          <section className="mx-auto max-w-6xl px-5 pb-20" aria-labelledby="catalogo">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="catalogo" className="font-display text-3xl md:text-4xl">O que tem para assistir</h2>
                <p className="mt-2 text-muted">{showcase.total} {showcase.total === 1 ? "título" : "títulos"} no catálogo, com títulos novos entrando sempre.</p>
              </div>
              <ButtonLink href={mainHref} variant="secondary"><Tv className="h-4 w-4" /> {user ? "Abrir o catálogo" : "Começar pelo teste grátis"}</ButtonLink>
            </div>
            <div className="mt-8"><Showcase items={showcase.items} premiumLabel={top?.name} /></div>
          </section>
        )}

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="grid items-center gap-12 md:grid-cols-[0.8fr_1.2fr]">
            <div className="flex justify-center"><Mascot variant="laugh" size={280} /></div>
            <div>
              <h2 className="font-display text-3xl md:text-4xl">Pensado para quem <span className="marker">fala português</span></h2>
              <div className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
                {WHY.map(({ icon: Icon, title, text }) => (
                  <div key={title}>
                    <span className="grid h-10 w-10 place-items-center rounded-lg border-2 border-ink bg-surface shadow-[2px_2px_0_var(--color-stamp)]"><Icon className="h-5 w-5 text-primary" /></span>
                    <h3 className="mt-3 font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-muted">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <Testimonials items={testimonials} />

        {plans.length > 0 && (
          <section id="planos" className="scroll-mt-4 border-y border-line bg-surface-2/50">
            <div className="mx-auto max-w-4xl px-5 py-20">
              <h2 className="text-center font-display text-3xl md:text-4xl">Planos</h2>
              {founder ? (
                <div className="mx-auto mt-3 max-w-xl text-center text-muted">
                  <p>
                    <b className="bg-marker px-1 text-night">{founder.title}</b>{" "}
                    {founder.text || "Quem assina agora paga o preço de lançamento enquanto continuar assinante."}
                  </p>
                  {/* A barra só aparece quando já há vagas ocupadas que valha mostrar ("0 de 30" afasta em vez de atrair). */}
                  {spotsTaken != null && spotsTotal && spotsTaken >= Math.min(5, spotsTotal) ? (
                    <div className="mx-auto mt-4 max-w-sm">
                      <div className="h-2.5 overflow-hidden rounded-full border border-ink bg-surface"><div className="h-full bg-ukred" style={{ width: `${Math.max(4, Math.round((spotsTaken / spotsTotal) * 100))}%` }} /></div>
                      <p className="mt-1.5 text-sm"><b className="text-ink">{spotsTaken} de {spotsTotal}</b> vagas ocupadas · restam <b className="text-ink">{launch.spotsLeft}</b></p>
                    </div>
                  ) : launch.spotsLeft != null ? (
                    <p className="mt-2 text-sm">Restam <b className="text-ink">{launch.spotsLeft} vagas</b>.</p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 text-center text-muted">Assinatura mensal, cancele quando quiser.</p>
              )}
              <div className="mt-10 grid items-center gap-6 md:grid-cols-2">
                {plans.map((p) => {
                  const special = founder?.plans[p.id];
                  const isTop = p.id === top?.id;
                  const price = priceOf(p);
                  const rows = planRows(p);
                  const baseRows = top && plans[0] ? planRows(plans[0]) : [];
                  const diff = isTop && plans[0] ? price - priceOf(plans[0]) : 0;
                  return (
                    <div key={p.id} className={isTop ? "relative order-first rounded-3xl border-2 border-ink bg-night p-7 text-white shadow-[8px_8px_0_var(--color-marker)] md:order-none md:-my-4 md:p-8" : "rounded-3xl border border-line-strong bg-surface p-7"}>
                      {isTop && (
                        <span className="absolute -top-4 left-6 rotate-[-2deg] rounded-md border-2 border-ink bg-marker px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink shadow-[2px_2px_0_var(--color-ink)]">Mais completo</span>
                      )}
                      <div className="flex items-center gap-2">
                        {isTop && <Crown className="h-5 w-5 text-marker" />}
                        <h3 className="font-display text-2xl">{p.name}</h3>
                      </div>
                      <p className={isTop ? "mt-1 text-sm text-white/70" : "mt-1 text-sm text-muted"}>{p.description}</p>
                      <p className="mt-5 font-display text-4xl">
                        {special && <span className={isTop ? "mr-2 text-xl text-white/50 line-through" : "mr-2 text-xl text-subtle line-through"}>{brl(p.price_cents)}</span>}
                        {brl(price)}
                        <span className={isTop ? "text-base text-white/60" : "text-base text-muted"}>/mês</span>
                      </p>
                      {special && <p className={isTop ? "mt-1 text-sm font-semibold text-marker" : "mt-1 text-sm font-semibold text-primary"}>Preço de fundador, para sempre</p>}
                      <p className={isTop ? "mt-1 text-sm text-white/70" : "mt-1 text-sm text-muted"}>
                        Cerca de {brl(perDayCents(price))} por dia
                        {diff > 0 && <> · só <b className="bg-marker px-1 text-ink">{brl(diff)} a mais</b></>}
                      </p>
                      <ul className="mt-5 space-y-2 text-sm">
                        {rows.filter((r) => r.on).map((r) => {
                          const extra = isTop && baseRows.find((b) => b.key === r.key)?.label !== r.label;
                          return (
                            <li key={r.key} className={extra ? "flex items-start gap-2 font-semibold" : "flex items-start gap-2"}>
                              {extra ? <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-marker" /> : <Check className={isTop ? "mt-0.5 h-4 w-4 shrink-0 text-marker/80" : "mt-0.5 h-4 w-4 shrink-0 text-success"} />}
                              {r.label}
                            </li>
                          );
                        })}
                      </ul>
                      <ButtonLink href={signupHref} size="lg" variant={isTop ? "secondary" : "primary"} className={isTop ? "mt-7 w-full border-ink bg-marker text-ink hover:bg-[#ffd633]" : "mt-7 w-full"}>
                        {user ? `Assinar o ${p.name}` : `Começar com o ${p.name}`}
                      </ButtonLink>
                    </div>
                  );
                })}
              </div>
              {!user && <p className="mt-6 text-center text-sm text-muted">Primeiro você cria a conta e faz o teste de nível grátis. O pagamento vem depois, quando você escolher o plano.</p>}
              <TrustRow className="mx-auto mt-8 max-w-3xl" />
              <p className="mt-6 text-center text-xs text-subtle">Pagamento seguro pela Cakto. O acesso libera logo depois do pagamento.</p>
            </div>
          </section>
        )}

        <section id="duvidas" className="mx-auto max-w-3xl scroll-mt-4 px-5 py-20">
          <h2 className="text-center font-display text-3xl md:text-4xl">Dúvidas frequentes</h2>
          <Faq className="mt-8" />
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-col items-center gap-8 rounded-[1.75rem] bg-primary p-10 text-white md:flex-row md:p-12">
            <Mascot variant="wave" size={140} className="shrink-0" />
            <div className="flex-1 text-center md:text-left">
              <h2 className="font-display text-3xl md:text-4xl">Seu inglês, no seu sofá</h2>
              <p className="mt-2 text-white/80">Crie sua conta, descubra seu nível em 4 minutos e comece a assistir hoje.</p>
            </div>
            <ButtonLink href={mainHref} size="lg" variant="secondary" className="shrink-0">{user ? "Ir para o app" : "Fazer o teste grátis"}</ButtonLink>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-subtle md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Os vídeos pertencem aos seus donos e são exibidos com autorização ou por fontes oficiais.</p>
          <p>© {new Date().getFullYear()} {brand.fullName} · <Link href="/entrar" className="hover:text-ink">Entrar</Link></p>
        </div>
      </footer>
      {!user && <StickyCta href="/cadastro" label="Teste de nível grátis" note={founder && launch.spotsLeft != null ? `${founder.title}: restam ${launch.spotsLeft} vagas` : "4 minutos, sem cartão"} />}
    </div>
  );
}
