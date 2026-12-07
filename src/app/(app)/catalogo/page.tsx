import { requirePageUser, requireUserId } from "@/server/auth";
import { getCatalog, getRecommendations } from "@/server/data/catalog";
import { CatalogBrowser } from "@/components/learning/catalog-browser";
import { EmptyState } from "@/components/ui/empty-state";
import { Info } from "lucide-react";

export const metadata = { title: "Catálogo" };

export default async function CatalogPage() {
  const uid = await requireUserId();
  const [{ profile }, catalog] = await Promise.all([requirePageUser(), getCatalog(uid)]);
  const { videos, categories } = catalog;
  const level = profile.cefr_level ?? "A1";
  const recommended = getRecommendations(level, catalog);
  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Catálogo</h1>
        <p className="mt-1 text-muted">Escolha algo para assistir. A cada 10 minutos, o Lumi pausa e faz perguntas sobre o trecho.</p>
      </div>
      <div className="flex items-start gap-2.5 rounded-xl border border-ukblue/25 bg-ukblue/8 px-4 py-3 text-sm text-[#c5cffd]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Catálogo demonstrativo com obras em <b>domínio público</b> ou <b>Creative Commons</b>, hospedadas no Wikimedia Commons. Cada título mostra a licença e a origem.</p>
      </div>
      {videos.length ? (
        <CatalogBrowser videos={videos} categories={categories} recommended={recommended} level={level} />
      ) : (
        <EmptyState title="Nenhum conteúdo publicado ainda" description="Um administrador precisa cadastrar e publicar vídeos no painel administrativo." />
      )}
    </div>
  );
}
