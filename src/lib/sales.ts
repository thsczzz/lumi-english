/**
 * Textos e contas de venda (página inicial e Planos), sem dependências do servidor
 * para poder ser testado isoladamente.
 */
import { z } from "zod";

/** Depoimento real, cadastrado pelo admin. A seção some enquanto não houver nenhum. */
export const TestimonialSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(60),
  detail: z.string().trim().max(80).default(""), // ex.: "Assinante desde dezembro · nível B1"
  text: z.string().trim().min(10, "O depoimento está muito curto.").max(400),
});
export const TestimonialsSchema = z.array(TestimonialSchema).max(12);
export type Testimonial = z.infer<typeof TestimonialSchema>;

export function parseTestimonials(raw: unknown): Testimonial[] {
  const r = TestimonialsSchema.safeParse(raw);
  return r.success ? r.data : [];
}

export type SalePlan = {
  id: string; name: string; description: string; price_cents: number; sort_order: number;
  features: Record<string, boolean>;
  /** Atividades com perguntas por dia. null = sem limite. */
  activities: number | null;
};

export type PlanRow = { key: string; label: string; on: boolean };

/** Lista do que vem em cada plano, igual na página inicial e em Planos. */
export function planRows(p: Pick<SalePlan, "features" | "activities">): PlanRow[] {
  const a = p.activities;
  return [
    { key: "activities", on: a !== 0, label: a === null ? "Atividades com perguntas sem limite" : `${a} atividades com perguntas por dia` },
    { key: "catalog", on: true, label: p.features.premium_catalog ? "Catálogo completo, com os títulos exclusivos" : "Catálogo de séries e filmes" },
    { key: "glossary", on: true, label: "Palavras explicadas em português e revisão espaçada" },
    { key: "stats", on: Boolean(p.features.full_stats), label: "Estatísticas completas" },
    { key: "progress", on: true, label: "Meta diária, sequência e conquistas" },
  ];
}

/** Preço por dia, arredondado (R$ 29,90/mês = cerca de R$ 1,00 por dia). */
export function perDayCents(monthlyCents: number): number {
  return Math.round(monthlyCents / 30);
}

/** Dias de garantia. É o direito de arrependimento do Código de Defesa do Consumidor (art. 49) para compras online. */
export const GUARANTEE_DAYS = 7;

export const FAQ: { q: string; a: string }[] = [
  { q: "Preciso já saber inglês?", a: "Não. O teste de nível mostra onde você está (do A1 ao C2) e o Lumi sugere vídeos no seu ponto. Toda palavra difícil vem explicada em português." },
  { q: "Como funciona o teste de nível?", a: "São perguntas rápidas, uns 4 minutos no total. É grátis e não pede cartão: você só cria a conta." },
  { q: "Funciona no celular?", a: "Sim. O Lumi abre no navegador do celular, do computador ou da TV com navegador. Não precisa instalar nada." },
  { q: "Qual a diferença entre o Premium e o Max?", a: "O Premium tem um limite de atividades com perguntas por dia. O Max não tem limite e libera os títulos exclusivos do catálogo." },
  { q: "Como eu pago?", a: "Pix ou cartão, em reais, na página segura da Cakto. O acesso libera sozinho logo depois do pagamento." },
  { q: "E se eu não gostar?", a: `Você tem ${GUARANTEE_DAYS} dias para pedir o reembolso pelo e-mail de compra da Cakto e recebe o valor de volta.` },
  { q: "Como cancelo?", a: "Quando quiser, pelo e-mail de compra que a Cakto envia. Sem multa e sem fidelidade; o acesso continua até o fim do mês já pago." },
  { q: "O preço de fundador sobe depois?", a: "Não. Quem assina com o preço de fundador continua pagando esse valor enquanto mantiver a assinatura ativa." },
];
