import { describe, expect, it, vi } from "vitest";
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

describe("generateQuestions", () => {
  it("faz fallback de modelo em 503 transitorio e ignora part thought:true", async () => {
    const calledUrls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      calledUrls.push(String(url));
      if (calledUrls.length === 1) {
        return new Response(JSON.stringify({ error: { code: 503, message: "high demand" } }), {
          status: 503,
        });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "thinking..." },
                  { text: JSON.stringify([VALID_ITEM]) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const result = await generateQuestions({
      area: "psicologia",
      count: 1,
      text: SOURCE,
      apiKey: "test-key",
      fetchImpl: fetchMock,
    });

    expect(calledUrls.length).toBe(2);
    expect(calledUrls[0]).toContain("gemini-3.5-flash-lite");
    expect(calledUrls[1]).toContain("gemini-3.1-flash-lite");
    expect(result).toHaveLength(1);
    expect(result[0]?.title_tag).toBe("Acomodação em Piaget");
  });
});
