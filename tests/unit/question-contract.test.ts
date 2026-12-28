import { describe, expect, it } from "vitest";
import { validateGenerated } from "@/domain/question";

const SOURCE =
  "Segundo Piaget, a acomodação envolve modificar esquemas existentes para dar conta de novos dados.";

const VALID = {
  title_tag: "Acomodação em Piaget",
  stem: "Qual processo exige modificar esquemas mentais diante de dados inéditos?",
  hint: "Observe se há alteração estrutural do esquema.",
  options: ["Assimilação", "Acomodação", "Reforço", "Punição", "Extinção"],
  correct_index: 1,
  explanation: "Acomodação altera esquemas já existentes; assimilação apenas incorpora.",
  source_excerpt: "a acomodação envolve modificar esquemas existentes",
  has_latex: false,
};

describe("validateGenerated", () => {
  it("aceita questao valida com source_excerpt literal", () => {
    const result = validateGenerated([VALID], SOURCE);
    expect(result).toHaveLength(1);
  });

  it("aceita source_excerpt com aspas curvas e quebras de linha normalizadas", () => {
    const sourceWithCurly = "Segundo Piaget, “a acomodação\nenvolve   modificar” esquemas existentes.";
    const item = {
      ...VALID,
      source_excerpt: '"a acomodação envolve modificar" esquemas existentes',
    };
    const result = validateGenerated([item], sourceWithCurly);
    expect(result).toHaveLength(1);
  });

  it("aceita hifenizacao de PDF e title_tag de 1 ou 5 palavras, mas rejeita excerpt alucinado", () => {
    const hyphenatedSource =
      "Segundo Piaget, a acomo-\ndação envolve modificar esquemas existentes para novos dados.";
    const item = {
      ...VALID,
      title_tag: "Acomodação",
      source_excerpt: "a acomodação envolve modificar esquemas existentes",
    };
    const fiveWordTitle = {
      ...VALID,
      title_tag: "Processo de acomodação cognitiva piagetiana",
    };
    const fakeExcerpt = {
      ...VALID,
      source_excerpt: "frase completamente inventada sem nenhuma relacao",
    };

    const result = validateGenerated([item, fiveWordTitle, fakeExcerpt], hyphenatedSource);
    expect(result).toHaveLength(2);
  });

  it("descarta questao com 4 opcoes, correct_index=5 ou excerpt fora da fonte", () => {
    const fourOptions = { ...VALID, options: ["A", "B", "C", "D"] };
    const badIndex = { ...VALID, correct_index: 5 };
    const fakeExcerpt = { ...VALID, source_excerpt: "frase que nao existe no texto" };

    const result = validateGenerated([VALID, fourOptions, badIndex, fakeExcerpt], SOURCE);
    expect(result).toHaveLength(1);
  });
});
