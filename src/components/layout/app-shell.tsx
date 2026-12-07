"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Clapperboard, BookMarked, Repeat2, MessageCircle, Trophy, BarChart3, Crown, Shield, Flame, Sparkles, LogOut, User } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LevelBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { Cefr } from "@/lib/cefr";
import { signOut } from "@/app/(auth)/actions";

const NAV = [
  { href: "/dashboard", label: "Início", icon: Home },
  { href: "/catalogo", label: "Catálogo", icon: Clapperboard },
  { href: "/palavras", label: "Minhas palavras", icon: BookMarked },
  { href: "/revisao", label: "Revisão", icon: Repeat2 },
  { href: "/conversar", label: "Conversar", icon: MessageCircle },
  { href: "/progresso", label: "Progresso", icon: BarChart3 },
  { href: "/conquistas", label: "Conquistas", icon: Trophy },
];
const MOBILE = ["/dashboard", "/catalogo", "/revisao", "/conversar", "/perfil"];

export type ShellUser = { name: string; level: Cefr | null; streak: number; xp: number; isAdmin: boolean; plan: string; dueReviews: number };

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  return (
    <div className="min-h-dvh md:pl-64">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface/70 px-4 py-5 backdrop-blur-xl md:flex">
        <div className="px-2"><Logo href="/dashboard" /></div>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Navegação principal">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={cn("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium transition",
                active(href) ? "bg-primary-soft text-ink" : "text-muted hover:bg-white/5 hover:text-ink")}>
              <Icon className={cn("h-[18px] w-[18px]", active(href) ? "text-lilac" : "text-subtle group-hover:text-muted")} />
              {label}
              {href === "/revisao" && user.dueReviews > 0 && (
                <span className="ml-auto rounded-full bg-ukred px-1.5 text-[11px] font-bold text-white">{user.dueReviews > 99 ? "99+" : user.dueReviews}</span>
              )}
            </Link>
          ))}
          <div className="my-3 border-t border-line" />
          <Link href="/planos" className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium", active("/planos") ? "bg-primary-soft" : "text-muted hover:bg-white/5 hover:text-ink")}>
            <Crown className="h-[18px] w-[18px] text-warning" /> Planos
            <span className="ml-auto text-xs text-subtle">{user.plan}</span>
          </Link>
          {user.isAdmin && (
            <Link href="/admin" className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium", active("/admin") ? "bg-primary-soft" : "text-muted hover:bg-white/5 hover:text-ink")}>
              <Shield className="h-[18px] w-[18px] text-ukblue" /> Administração
            </Link>
          )}
        </nav>
        <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
          <Link href="/perfil" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-primary to-lilac font-display text-base font-bold text-white">
              {user.name.slice(0, 1).toUpperCase() || <User className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.name || "Meu perfil"}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">{user.level && <LevelBadge level={user.level} />} {user.xp} XP</span>
            </span>
          </Link>
          <form action={signOut} className="mt-2">
            <button className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-subtle hover:bg-white/5 hover:text-ink"><LogOut className="h-3.5 w-3.5" /> Sair</button>
          </form>
        </div>
      </aside>

      {/* Topo (mobile) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/80 px-4 py-3 backdrop-blur-xl md:hidden">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-3 text-sm">
          <span className="flex items-center gap-1 font-semibold" title="Sequência de dias"><Flame className={cn("h-4 w-4", user.streak > 0 ? "text-ukred" : "text-subtle")} />{user.streak}</span>
          <span className="flex items-center gap-1 font-semibold" title="XP"><Sparkles className="h-4 w-4 text-lilac" />{user.xp}</span>
        </div>
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">{children}</main>

      {/* Barra inferior (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Navegação">
        {MOBILE.map((href) => {
          const item = NAV.find((n) => n.href === href) ?? { href: "/perfil", label: "Perfil", icon: User };
          const Icon = item.icon;
          return (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn("relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", active(href) ? "text-ink" : "text-subtle")}>
              <Icon className={cn("h-5 w-5", active(href) && "text-lilac")} />
              {item.label === "Minhas palavras" ? "Palavras" : item.label}
              {href === "/revisao" && user.dueReviews > 0 && <span className="absolute right-[28%] top-1.5 h-2 w-2 rounded-full bg-ukred" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
