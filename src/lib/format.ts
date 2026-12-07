export function formatDuration(seconds: number) {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}min` : `${h}h`;
}
export function formatStudyTime(seconds: number) {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}min`;
}
export const KIND_LABELS: Record<string, string> = { movie: "Filme", series: "Série", episode: "Episódio", short: "Curta" };
export const LANG_LABELS: Record<string, string> = { en: "Inglês", pt: "Português", es: "Espanhol" };
export function relativeDays(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Math.round((d.getTime() - Date.now()) / 86400_000);
  if (diff <= 0) return "hoje";
  if (diff === 1) return "amanhã";
  return `em ${diff} dias`;
}

export function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 86400_000).toISOString();
}
