import { describe, expect, it } from "vitest";
import { toAnkiCsv } from "@/domain/anki";

describe("toAnkiCsv", () => {
  it("adiciona BOM UTF-8 e escapa aspas, virgulas e quebras de linha", () => {
    const csv = toAnkiCsv([
      {
        title_tag: "Teste de CSV",
        stem: 'Qual conceito envolve "esquemas", segundo o autor?\nResponda.',
        hint: "Pense no trecho literal.",
        options: ["A, um", "B", "C", "D", "E"],
        correct_index: 0,
        explanation: 'Explicação com "aspas".',
        source_excerpt: "Trecho literal, linha 1\nlinha 2",
        has_latex: false,
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('""esquemas""');
    expect(csv).toContain('"teste-de-csv"');
    expect(csv).toContain("Fonte: Trecho literal, linha 1\nlinha 2");
  });
});
