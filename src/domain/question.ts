import { z } from "zod";
import { normalizeForMatch } from "./sanitize";

function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export const GeneratedQuestionSchema = z.object({
  title_tag: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .refine((v) => {
      const count = wordCount(v);
      return count >= 1 && count <= 6;
    }, "title_tag deve ter de 1 a 6 palavras"),
  stem: z.string().trim().min(10).max(1200),
  hint: z.string().trim().min(5).max(400),
  options: z.array(z.string().trim().min(1).max(400)).length(5),
  correct_index: z.number().int().min(0).max(4),
  explanation: z.string().trim().min(10).max(1200),
  source_excerpt: z.string().trim().min(5).max(800),
  has_latex: z.boolean(),
});

export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>;

export interface StoredQuestion extends GeneratedQuestion {
  id: string;
  area: "psicologia" | "ciencias-sociais" | "humanas" | "exatas";
  classId?: string;
  materialId?: string;
  contentHash?: string;
  sourceLabel?: string;
  isDemo?: boolean;
}

function extractMatchTokens(value: string): string[] {
  return value
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3);
}

export function validateGenerated(
  items: unknown,
  sourceText?: string,
): GeneratedQuestion[] {
  if (!Array.isArray(items)) return [];

  const normalizedSource =
    sourceText && sourceText.trim().length > 0
      ? normalizeForMatch(sourceText)
      : null;
  const sourceTokenSet = normalizedSource
    ? new Set(extractMatchTokens(normalizedSource))
    : null;

  const valid: GeneratedQuestion[] = [];
  for (const item of items) {
    const parsed = GeneratedQuestionSchema.safeParse(item);
    if (!parsed.success) continue;

    if (normalizedSource) {
      const excerpt = normalizeForMatch(parsed.data.source_excerpt);
      if (!excerpt) continue;

      if (!normalizedSource.includes(excerpt)) {
        const excerptTokens = extractMatchTokens(excerpt);
        if (excerptTokens.length < 3 || !sourceTokenSet) continue;
        let matched = 0;
        for (const token of excerptTokens) {
          if (sourceTokenSet.has(token)) matched += 1;
        }
        if (matched / excerptTokens.length < 0.75) {
          continue;
        }
      }
    }

    valid.push(parsed.data);
  }
  return valid;
}
