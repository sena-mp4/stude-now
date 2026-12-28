import { LOCALE_META, type Locale } from "@/i18n";
import type { AreaId } from "./areas";

const BASE_RULES = `
Você é um elaborador universitário rigoroso de questões de múltipla escolha (A–E) em português brasileiro.
Regras obrigatórias para cada questão:
- title_tag: de 2 a 4 palavras identificando o conceito.
- stem: enunciado claro, direto e focado em compreensão real.
- hint: frase curta que orienta o raciocínio sem entregar o gabarito.
- options: exatamente 5 alternativas distintas (índices 0 a 4 correspondendo a A–E).
- correct_index: inteiro de 0 a 4 indicando a única alternativa correta.
- explanation: justificativa concisa da resposta certa e explicação da principal pegadinha.
- source_excerpt: trecho LITERAL copiado exatamente da fonte fornecida, sem parafrasear.
- has_latex: booleano indicando se há notação LaTeX no enunciado, alternativas ou explicação.
- Sempre que o material envolver fórmulas, equações ou cálculos, use notação LaTeX entre $...$, marque has_latex como true e confira o cálculo passo a passo antes de definir correct_index.
Retorne exclusivamente um array JSON válido seguindo o schema solicitado.
`.trim();

function buildLocaleInstruction(locale: Locale): string {
  if (locale === "pt-BR") {
    return "Idioma de saída: escreva title_tag, stem, hint, options e explanation em português brasileiro natural.";
  }
  const meta = LOCALE_META[locale];
  return `Output language requirement: Write title_tag, stem, hint, options, and explanation strictly in ${meta.englishName} (${meta.nativeName}). Keep source_excerpt as an exact verbatim excerpt copied directly from the user's source material without translating or paraphrasing it.`;
}

const AREA_CALIBRATION: Record<AreaId, string> = {
  psicologia:
    "Foco em Psicologia: cobre diferenciação entre autores e abordagens em cenários práticos de clínica, desenvolvimento, cognição ou avaliação.",
  "ciencias-sociais":
    "Foco em Ciências Sociais: oponha matrizes teóricas (ex.: clássicos e contemporâneos) com distratores sutis.",
  humanas:
    "Foco em Humanas: explore tese central, recorte histórico e exceções presentes no texto-fonte.",
  exatas:
    "Foco em Exatas: use notação LaTeX (entre $...$) para fórmulas, marque has_latex como true quando usar LaTeX e verifique internamente o cálculo passo a passo antes de definir correct_index.",
};

export function buildGenerationPrompt(input: {
  area: AreaId;
  count: number;
  text?: string;
  avoidTitles?: string[];
  avoidStems?: string[];
  locale?: Locale;
}): string {
  const locale = input.locale ?? "pt-BR";
  const parts = [
    BASE_RULES,
    buildLocaleInstruction(locale),
    AREA_CALIBRATION[input.area],
    `Gere exatamente ${input.count} questão(ões).`,
  ];

  if (input.avoidTitles && input.avoidTitles.length > 0) {
    parts.push(
      `Evite repetir os conceitos já cobertos: ${input.avoidTitles.join(", ")}.`,
    );
  }

  if (input.avoidStems && input.avoidStems.length > 0) {
    parts.push(
      `Não repita nem parafraseie estes enunciados já gerados:\n- ${input.avoidStems.join("\n- ")}`,
    );
  }

  if (input.text) {
    parts.push("Material-fonte do aluno:");
    parts.push(input.text);
  } else {
    parts.push(
      "O material-fonte foi enviado como anexo (imagem ou áudio). Extraia fielmente o trecho usado em source_excerpt.",
    );
  }

  return parts.join("\n\n");
}
