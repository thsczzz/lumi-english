/** Esqueleto do player: a moldura escura aparece na hora. */
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando vídeo">
      <div className="skeleton h-6 w-48 rounded-lg" />
      <div className="aspect-video w-full rounded-2xl bg-[#0d1024]" />
      <div className="skeleton h-20 w-full rounded-2xl" />
    </div>
  );
}
