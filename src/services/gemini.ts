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

const FALLBACK_MODELS = ["gemini-3.1-flash-lite", "gemini-flash-lite-latest"];
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);
const REQUEST_TIMEOUT_MS = 25_000;

export async function generateQuestions(
  input: GeminiGenerateInput,
): Promise<GeneratedQuestion[]> {
  const apiKey = input.apiKey ?? readEnv("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY não configurada.");
  }

  const primaryModel =
    input.model ?? (readEnv("GEMINI_MODEL") || "gemini-3.5-flash-lite");
  const modelsToTry = input.model
    ? [primaryModel, primaryModel]
    : Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));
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

  const body = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: QUESTION_RESPONSE_SCHEMA,
    },
  });

  let lastError: Error | null = null;
  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    const isLast = i === modelsToTry.length - 1;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    try {
      const response = await fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        console.error(
          "[gemini]",
          model,
          response.status,
          errBody.slice(0, 300),
        );
        lastError = new Error(`Gemini (${model}) retornou status ${response.status}`);
        if (!isLast && TRANSIENT_STATUSES.has(response.status)) {
          continue;
        }
        throw lastError;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string; thought?: boolean }>;
          };
        }>;
      };

      const responseParts = payload.candidates?.[0]?.content?.parts ?? [];
      const nonThoughtText = responseParts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text ?? "")
        .join("");
      const rawText = nonThoughtText || responseParts[0]?.text || "[]";

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return [];
      }

      return validateGenerated(parsed, input.text);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const isAbortOrNetwork =
        lastError.name === "TimeoutError" ||
        lastError.name === "AbortError" ||
        lastError.name === "TypeError";
      if (!isLast && isAbortOrNetwork) {
        console.warn("[gemini] transient failure on", model, lastError.message);
        continue;
      }
      if (isLast) throw lastError;
      if (!/status (429|500|502|503|504)/.test(lastError.message)) {
        throw lastError;
      }
    }
  }

  throw lastError ?? new Error("Falha ao consultar Gemini.");
}
