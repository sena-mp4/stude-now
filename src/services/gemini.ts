import type { AreaId } from "@/config/areas";
import { readEnv } from "@/config/env";
import { buildGenerationPrompt } from "@/config/prompts";
import { validateGenerated, type GeneratedQuestion } from "@/domain/question";
import type { Locale } from "@/i18n";

export interface InlineMaterial {
  mime: string;
  base64: string;
}

export interface GeminiGenerateInput {
  area: AreaId;
  count: number;
  text?: string;
  inline?: InlineMaterial;
  avoidTitles?: string[];
  avoidStems?: string[];
  locale?: Locale;
  fetchImpl?: typeof fetch;
  apiKey?: string;
  model?: string;
}

const QUESTION_RESPONSE_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      title_tag: { type: "STRING" },
      stem: { type: "STRING" },
      hint: { type: "STRING" },
      options: {
        type: "ARRAY",
        items: { type: "STRING" },
      },
      correct_index: { type: "INTEGER" },
      explanation: { type: "STRING" },
      source_excerpt: { type: "STRING" },
      has_latex: { type: "BOOLEAN" },
    },
    required: [
      "title_tag",
      "stem",
      "hint",
      "options",
      "correct_index",
      "explanation",
      "source_excerpt",
      "has_latex",
    ],
  },
};

export async function generateQuestions(
  input: GeminiGenerateInput,
): Promise<GeneratedQuestion[]> {
  const apiKey = input.apiKey ?? readEnv("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY não configurada.");
  }

  const model = input.model ?? (readEnv("GEMINI_MODEL") || "gemini-3.5-flash-lite");
  const fetchFn = input.fetchImpl ?? fetch;

  const promptText = buildGenerationPrompt({
    area: input.area,
    count: input.count,
    text: input.text,
    avoidTitles: input.avoidTitles,
    avoidStems: input.avoidStems,
    locale: input.locale,
  });

  const parts: Array<Record<string, unknown>> = [{ text: promptText }];
  if (input.inline) {
    parts.push({
      inlineData: {
        mimeType: input.inline.mime,
        data: input.inline.base64,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: QUESTION_RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini retornou status ${response.status}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return [];
  }

  return validateGenerated(parsed, input.text);
}
