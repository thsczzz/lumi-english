import { describe, expect, it } from "vitest";
import { parseTestimonials, perDayCents, planRows, FAQ, GUARANTEE_DAYS } from "@/lib/sales";

describe("vendas", () => {
  it("preço por dia arredonda o mensal / 30", () => {
    expect(perDayCents(2990)).toBe(100);
    expect(perDayCents(3990)).toBe(133);
    expect(perDayCents(1990)).toBe(66);
  });

  it("lista do plano mostra limite ou sem limite", () => {
    expect(planRows({ features: {}, activities: 15 })[0].label).toBe("15 atividades com perguntas por dia");
    const max = planRows({ features: { premium_catalog: true, full_stats: true }, activities: null });
    expect(max[0].label).toMatch(/sem limite/);
    expect(max.find((r) => r.key === "catalog")!.label).toMatch(/exclusivos/);
  });

  it("depoimentos inválidos viram lista vazia (a seção some)", () => {
    expect(parseTestimonials(null)).toEqual([]);
    expect(parseTestimonials([{ name: "A", text: "curto" }])).toEqual([]);
    expect(parseTestimonials([{ name: "Ana", text: "Aprendi muitas palavras novas." }])).toEqual([{ name: "Ana", detail: "", text: "Aprendi muitas palavras novas." }]);
  });

  it("FAQ fala da garantia", () => {
    expect(FAQ.some((f) => f.a.includes(`${GUARANTEE_DAYS} dias`))).toBe(true);
  });
});
