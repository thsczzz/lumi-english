import { requirePaidPage } from "@/server/access";
import { requirePageUser, requireUserId } from "@/server/auth";
import { getCatalog, getRecommendations } from "@/server/data/catalog";
import { CatalogBrowser } from "@/components/learning/catalog-browser";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Catálogo" };

export default async function CatalogPage() {
  const uid = await requireUserId();
  await requirePaidPage(uid);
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
      {videos.length ? (
        <CatalogBrowser videos={videos} categories={categories} recommended={recommended} level={level} />
      ) : (
        <EmptyState title="Nenhum conteúdo publicado ainda" description="Um administrador precisa cadastrar e publicar vídeos no painel administrativo." />
      )}
    </div>
  );
}
