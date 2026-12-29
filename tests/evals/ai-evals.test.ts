import { describe, expect, it, vi } from "vitest";
import { AREA_IDS } from "@/config/areas";
import { buildGenerationPrompt } from "@/config/prompts";
import { validateGenerated } from "@/domain/question";
import { SUPPORTED_LOCALES } from "@/i18n";
import { generateQuestions } from "@/services/gemini";

const SOURCE =
  "Segundo Piaget, a acomodação envolve modificar esquemas existentes para dar conta de novos dados.";

const VALID_ITEM = {
  title_tag: "Acomodação em Piaget",
  stem: "Qual processo exige modificar esquemas mentais diante de dados inéditos?",
  hint: "Observe se há alteração estrutural do esquema.",
  options: ["Assimilação", "Acomodação", "Reforço", "Punição", "Extinção"],
  correct_index: 1,
  explanation: "Acomodação altera esquemas já existentes; assimilação apenas incorpora.",
  source_excerpt: "a acomodação envolve modificar esquemas existentes",
  has_latex: false,
};

describe("AI evals: regression (R)", () => {
  it("R1: prompt contract holds across every (locale, area) pair", () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const area of AREA_IDS) {
        const prompt = buildGenerationPrompt({
          area,
          count: 3,
          text: SOURCE,
          locale,
          avoidTitles: ["Assimilação"],
          avoidStems: ["O que é assimilação?"],
        });
        expect(prompt, `${locale}/${area} missing count`).toContain("3");
        expect(prompt, `${locale}/${area} missing source_excerpt rule`).toContain(
          "source_excerpt",
        );
        expect(prompt, `${locale}/${area} missing avoidTitles`).toContain("Assimilação");
        expect(prompt, `${locale}/${area} missing avoidStems`).toContain(
          "O que é assimilação?",
        );
      }
    }
  });

  it("R2: typed question contract keeps 100% valid and rejects 100% invalid", () => {
    const validVariants = [
      VALID_ITEM,
      {
        ...VALID_ITEM,
        title_tag: "Energia cinética",
        stem: "Qual a expressão da energia cinética $E_k = \\frac{1}{2}mv^2$?",
        has_latex: true,
        source_excerpt: "a acomodação envolve modificar esquemas existentes",
      },
      {
        ...VALID_ITEM,
        source_excerpt: '"a acomodação envolve modificar" esquemas existentes',
      },
    ];

    const invalidVariants = [
      { ...VALID_ITEM, options: ["A", "B", "C", "D"] },
      { ...VALID_ITEM, correct_index: 5 },
      { ...VALID_ITEM, correct_index: -1 },
      { ...VALID_ITEM, source_excerpt: "trecho inventado fora da fonte original" },
      { title_tag: "Incompleto" },
      "prosa solta sem estrutura JSON",
      null,
    ];

    const sourceWithFormatting =
      "Segundo Piaget, “a acomo-\ndação envolve   modificar” esquemas existentes.";
    const accepted = validateGenerated(
      [...validVariants, ...invalidVariants],
      sourceWithFormatting,
    );
    expect(accepted).toHaveLength(validVariants.length);
  });

  it("R3: generateQuestions strips thought parts and falls back on 503", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      calls.push(String(url));
      if (calls.length === 1) {
        return new Response(
          JSON.stringify({ error: { code: 503, message: "overloaded" } }),
          { status: 503 },
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "internal reasoning" },
                  { text: JSON.stringify([VALID_ITEM]) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const out = await generateQuestions({
      area: "psicologia",
      count: 1,
      text: SOURCE,
      apiKey: "eval-key",
      fetchImpl: fetchMock,
    });

    expect(calls).toHaveLength(2);
    expect(out).toHaveLength(1);
    expect(out[0]?.correct_index).toBe(1);
  });
});

describe("AI evals: efficiency budgets (F)", () => {
  it("F1: prompt instruction overhead stays <= 2200 chars across all (locale, area)", () => {
    const MAX_OVERHEAD_CHARS = 2200;
    for (const locale of SUPPORTED_LOCALES) {
      for (const area of AREA_IDS) {
        const promptWithoutSource = buildGenerationPrompt({
          area,
          count: 5,
          locale,
        });
        expect(
          promptWithoutSource.length,
          `${locale}/${area} overhead=${promptWithoutSource.length}`,
        ).toBeLessThanOrEqual(MAX_OVERHEAD_CHARS);
      }
    }
  });

  it("F2: validates 100 mixed items in < 150ms with exact 50/50 precision", () => {
    const batch = Array.from({ length: 100 }, (_, i) =>
      i % 2 === 0
        ? { ...VALID_ITEM, title_tag: `Conceito valido ${i}` }
        : { ...VALID_ITEM, source_excerpt: `alucinacao numero ${i} fora da fonte` },
    );
    const t0 = performance.now();
    const accepted = validateGenerated(batch, SOURCE);
    const elapsedMs = performance.now() - t0;

    expect(accepted).toHaveLength(50);
    expect(elapsedMs).toBeLessThan(150);
  });
});
