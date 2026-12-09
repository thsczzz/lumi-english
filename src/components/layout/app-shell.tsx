"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Clapperboard, Popcorn, BookMarked, Repeat2, Trophy, BarChart3, Crown, Shield, Flame, Sparkles, LogOut, User } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/cn";
import type { Cefr } from "@/lib/cefr";
import { signOut } from "@/app/(auth)/actions";

const NAV = [
  { href: "/dashboard", label: "Início", icon: Home },
  { href: "/catalogo", label: "Catálogo", icon: Clapperboard },
  { href: "/meu-filme", label: "Traga seu filme", icon: Popcorn },
  { href: "/palavras", label: "Minhas palavras", icon: BookMarked },
  { href: "/revisao", label: "Revisão", icon: Repeat2 },
  { href: "/progresso", label: "Progresso", icon: BarChart3 },
  { href: "/conquistas", label: "Conquistas", icon: Trophy },
];
const MOBILE = ["/dashboard", "/catalogo", "/palavras", "/revisao", "/perfil"];

export type ShellUser = { name: string; level: Cefr | null; streak: number; xp: number; isAdmin: boolean; plan: string; dueReviews: number };

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  return (
    <div className="min-h-dvh md:pl-64">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-night px-4 py-5 text-white md:flex">
        <div className="flex items-center justify-between px-2"><Logo href="/dashboard" onDark /><ThemeToggle onDark /></div>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Navegação principal">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={cn("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium transition",
                active(href) ? "bg-surface text-ink shadow-[3px_3px_0_var(--color-primary)]" : "text-white/70 hover:bg-white/10 hover:text-white")}>
              <Icon className={cn("h-[18px] w-[18px]", active(href) ? "text-primary" : "text-white/50 group-hover:text-white/80")} />
              {label}
              {href === "/revisao" && user.dueReviews > 0 && (
                <span className="ml-auto rounded-full bg-ukred px-1.5 text-[11px] font-bold text-white">{user.dueReviews > 99 ? "99+" : user.dueReviews}</span>
              )}
            </Link>
          ))}
          <div className="my-3 border-t border-white/10" />
          <Link href="/planos" className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium", active("/planos") ? "bg-surface text-ink shadow-[3px_3px_0_var(--color-primary)]" : "text-white/70 hover:bg-white/10 hover:text-white")}>
            <Crown className="h-[18px] w-[18px] text-marker" /> Planos
            <span className={cn("ml-auto text-xs", active("/planos") ? "text-subtle" : "text-white/45")}>{user.plan}</span>
          </Link>
          {user.isAdmin && (
            <Link href="/admin" className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium", active("/admin") ? "bg-surface text-ink shadow-[3px_3px_0_var(--color-primary)]" : "text-white/70 hover:bg-white/10 hover:text-white")}>
              <Shield className={cn("h-[18px] w-[18px]", active("/admin") ? "text-primary" : "text-white/50")} /> Administração
            </Link>
          )}
        </nav>
        <div className="rounded-2xl bg-white/[0.06] p-3">
          <Link href="/perfil" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary font-display text-base font-bold text-white">
              {user.name.slice(0, 1).toUpperCase() || <User className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.name || "Meu perfil"}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-white/60">{user.level && <span className="caption-tag !bg-marker !text-night">{user.level}</span>} {user.xp} XP</span>
            </span>
          </Link>
          <form action={signOut} className="mt-2">
            <button className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-white/50 hover:bg-white/10 hover:text-white"><LogOut className="h-3.5 w-3.5" /> Sair</button>
          </form>
        </div>
      </aside>

      {/* Topo (mobile) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/95 px-4 py-3 md:hidden">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-3 text-sm">
          <ThemeToggle className="-mr-1" />
          <span className="flex items-center gap-1 font-semibold" title="Sequência de dias"><Flame className={cn("h-4 w-4", user.streak > 0 ? "text-ukred" : "text-subtle")} />{user.streak}</span>
          <span className="flex items-center gap-1 font-semibold" title="XP"><Sparkles className="h-4 w-4 text-primary" />{user.xp}</span>
        </div>
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">{children}</main>

      {/* Barra inferior (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Navegação">
        {MOBILE.map((href) => {
          const item = NAV.find((n) => n.href === href) ?? { href: "/perfil", label: "Perfil", icon: User };
          const Icon = item.icon;
          return (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn("relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", active(href) ? "text-ink" : "text-subtle")}>
              <span className={cn("grid h-7 w-12 place-items-center rounded-full transition", active(href) && "bg-marker text-night")}><Icon className="h-5 w-5" /></span>
              {item.label === "Minhas palavras" ? "Palavras" : item.label}
              {href === "/revisao" && user.dueReviews > 0 && <span className="absolute right-[28%] top-1.5 h-2 w-2 rounded-full bg-ukred" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
