import Link from "next/link";
import { Subtitles, BookMarked, Target, Flame, ShieldCheck, Volume2, Pause, Languages, TriangleAlert, QrCode } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { brand } from "@/config/brand";
import { getUser } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { LevelPath } from "@/components/learning/level-path";

const brl = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

/** Planos à venda (sem o estado interno "free"). Se o banco falhar, a página abre sem preços. */
async function getPlans(): Promise<{ id: string; name: string; price_cents: number }[]> {
  try {
    const { data } = await createAdminClient().from("plans").select("id,name,price_cents").eq("is_active", true).neq("id", "free").order("sort_order");
    return data ?? [];
  } catch {
    return [];
  }
}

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

export default async function Landing() {
  const [user, plans] = await Promise.all([getUser(), getPlans()]);
  const brazil = [
    { icon: Languages, title: "Explicação em português", text: "Toda resposta vem explicada em português claro, com a estrutura da frase e exemplos. Nada de inglês para explicar inglês." },
    { icon: TriangleAlert, title: "Alerta de falso amigo", text: "\"Actually\" não é \"atualmente\", \"push\" não é \"puxar\". O Lumi marca na legenda as palavras que mais enganam brasileiros." },
    { icon: QrCode, title: "Preço em reais, com Pix", text: "Assinatura mensal em reais, paga com Pix ou cartão. Sem dólar, sem IOF, cancele quando quiser." },
  ];
  const features = [
    { icon: Subtitles, title: "Glossário dentro da legenda", text: "As palavras importantes da cena vêm marcadas. Um toque mostra tradução, sentido naquela fala, pronúncia e exemplo." },
    { icon: Target, title: "Perguntas sobre o que você ouviu", text: "Vocabulário, listening, gramática, interpretação e expressões, sempre sobre o trecho que já passou." },
    { icon: BookMarked, title: "Suas palavras voltam na hora certa", text: "Revisão espaçada: quanto melhor você lembra, mais tempo a palavra demora para voltar." },
    { icon: Flame, title: "Ritmo de todo dia", text: "Meta diária, sequência de dias, XP e conquistas para manter o hábito." },
  ];
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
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
            <span className="caption-tag">[ inglês com filmes e séries ]</span>
            <h1 className="mt-5 font-display text-[2.7rem] leading-[1.04] text-balance md:text-[3.6rem]">
              Assista. Pause. <span className="marker">Entenda</span> cada fala.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">{brand.tagline} As palavras difíceis vêm explicadas na própria legenda.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={user ? "/dashboard" : "/cadastro"} size="lg">{user ? "Continuar aprendendo" : "Começar agora"}</ButtonLink>
              <ButtonLink href="#como-funciona" variant="secondary" size="lg">Como funciona</ButtonLink>
            </div>
            <p className="mt-4 text-sm text-subtle">Teste de nível gratuito · trilha do A1 ao B2 · explicações em português</p>
          </div>
          <PlayerScene />
        </section>

        <section id="como-funciona" className="bg-night text-white">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="font-display text-3xl md:text-4xl">Dez minutos de filme, uma pausa para praticar</h2>
            <p className="mt-3 max-w-2xl text-white/70">O Lumi conta só o tempo que você realmente assistiu. Avançar o vídeo não conta.</p>
            <div className="mt-12">
              <div className="relative h-2 rounded-full bg-white/15">
                <div className="absolute inset-y-0 left-0 w-[48%] rounded-full bg-primary" />
                <span className="absolute left-[48%] top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-night bg-marker text-night"><Pause className="h-4 w-4 fill-night" /></span>
              </div>
              <div className="mt-3 flex justify-between text-xs text-white/50"><span>0:00</span><span className="pl-6">10:00</span><span>20:00</span></div>
            </div>
            <ol className="mt-12 grid gap-8 md:grid-cols-3">
              {[
                ["Escolha um vídeo", "Filmes, curtas e documentários com licença para exibição, organizados por nível."],
                ["Responda sobre a cena", "Três a cinco perguntas sobre o trecho que você acabou de ver, citando a fala original."],
                ["Entenda o porquê", "Explicação em português, a estrutura da frase e exemplos. Depois o filme continua de onde parou."],
              ].map(([t, d], i) => (
                <li key={t} className="border-t border-white/15 pt-5">
                  <span className="font-display text-4xl text-marker">{i + 1}</span>
                  <h3 className="mt-2 text-lg font-semibold">{t}</h3>
                  <p className="mt-1 text-white/65">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid items-center gap-12 md:grid-cols-[0.8fr_1.2fr]">
            <div className="flex justify-center"><Mascot variant="laugh" size={280} /></div>
            <div>
              <h2 className="font-display text-3xl md:text-4xl">Um professor que assistiu <span className="marker">junto com você</span></h2>
              <div className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
                {features.map(({ icon: Icon, title, text }) => (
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

        <section id="feito-para-brasileiros" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <span className="caption-tag">[ feito para brasileiros ]</span>
            <h2 className="mt-4 font-display text-3xl md:text-4xl">Do A1 ao B2, <span className="marker">em português</span> do começo ao fim</h2>
            <p className="mt-3 max-w-2xl text-muted">Os outros apps são feitos para o mundo todo. O Lumi foi pensado para quem fala português e quer entender séries e filmes em inglês.</p>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {brazil.map(({ icon: Icon, title, text }) => (
                <div key={title}>
                  <span className="grid h-10 w-10 place-items-center rounded-lg border-2 border-ink bg-marker shadow-[2px_2px_0_var(--color-stamp)]"><Icon className="h-5 w-5 text-night" /></span>
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </div>
              ))}
            </div>
            <h3 className="mt-14 font-display text-2xl">Sua trilha, etapa por etapa</h3>
            <p className="mt-1 text-sm text-muted">Você faz o teste de nível, começa na etapa certa e o Lumi avisa quando é hora de subir.</p>
            <div className="mt-6"><LevelPath /></div>
            {plans.length > 0 && (
              <div className="mt-14 flex flex-col gap-4 rounded-2xl border-2 border-ink bg-bg p-6 shadow-[4px_4px_0_var(--color-stamp)] md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-display text-2xl">Planos a partir de {brl(Math.min(...plans.map((p) => p.price_cents)))}/mês</p>
                  <p className="mt-1 text-sm text-muted">
                    {plans.map((p) => `${p.name}: ${brl(p.price_cents)}`).join(" · ")} · Pix ou cartão · cancele quando quiser
                  </p>
                </div>
                <ButtonLink href={user ? "/planos" : "/cadastro"} size="lg">{user ? "Ver planos" : "Começar agora"}</ButtonLink>
              </div>
            )}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-col items-center gap-8 rounded-[1.75rem] bg-primary p-10 text-white md:flex-row md:p-12">
            <Mascot variant="wave" size={140} className="shrink-0" />
            <div className="flex-1 text-center md:text-left">
              <h2 className="font-display text-3xl md:text-4xl">Pronto para o primeiro episódio?</h2>
              <p className="mt-2 text-white/80">Crie sua conta, descubra seu nível em 4 minutos e comece a assistir.</p>
            </div>
            <ButtonLink href={user ? "/dashboard" : "/cadastro"} size="lg" variant="secondary" className="shrink-0">{user ? "Ir para o app" : "Criar minha conta"}</ButtonLink>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-subtle md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Somente conteúdos próprios, licenciados, Creative Commons ou de domínio público.</p>
          <p>© {new Date().getFullYear()} {brand.fullName} · <Link href="/entrar" className="hover:text-ink">Entrar</Link></p>
        </div>
      </footer>
    </div>
  );
}
