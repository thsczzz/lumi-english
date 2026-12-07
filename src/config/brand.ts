/**
 * Identidade da marca em um só lugar. Para trocar o nome do app,
 * altere aqui (e as cores em src/app/globals.css → bloco @theme).
 */
export const brand = {
  name: "Lumi",
  fullName: "Lumi English",
  tagline: "Aprenda inglês assistindo séries e filmes, com pausas para praticar o que você acabou de ouvir.",
  mascotName: "Lumi",
  supportEmail: "suporte@exemplo.com", // TODO: definir e-mail real quando houver domínio
} as const;

export const MASCOT = {
  happy: "/mascot/happy.webp",
  wave: "/mascot/wave.webp",
  music: "/mascot/music.webp",
  sleep: "/mascot/sleep.webp",
} as const;
export type MascotVariant = keyof typeof MASCOT;
