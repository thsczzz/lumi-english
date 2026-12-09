"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/videos", label: "Conteúdos" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/lancamento", label: "Lançamento" },
  { href: "/admin/usuarios", label: "Usuários" },
  { href: "/admin/planos", label: "Planos e configurações" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Seções do painel">
      {items.map((i) => {
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={cn("whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition", active ? "border-primary/40 bg-primary-soft text-ink" : "border-line text-muted hover:text-ink")}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
