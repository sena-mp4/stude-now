import { z } from "zod";
import { AREA_IDS, type AreaId } from "@/config/areas";
import type { GeneratedQuestion } from "@/domain/question";
import { normalizeForMatch, sanitizeText } from "@/domain/sanitize";
import { SUPPORTED_LOCALES, type Locale } from "@/i18n";
import type { InlineMaterial } from "./gemini";

const ALLOWED_INLINE_MIMES = [
  "image/webp",
  "image/jpeg",
  "image/png",
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
] as const;

const GenerateBodySchema = z
  .object({
    generationId: z.string().uuid("generationId inválido (UUID esperado)"),
    contentHash: z.string().regex(/^[a-fA-F0-9]{64}$/, "contentHash inválido (SHA-256 hex)"),
    area: z.enum(AREA_IDS).optional().default("psicologia"),
    locale: z.enum(SUPPORTED_LOCALES).optional().default("pt-BR"),
    wave: z.union([z.literal(1), z.literal(2)]),
    batchIndex: z.number().int().min(0).max(50).optional().default(0),
    avoidStems: z.array(z.string().trim().min(5).max(1200)).max(60).optional(),
    avoidTitles: z.array(z.string().trim().min(2).max(80)).max(60).optional(),
    text: z.string().max(120000).optional(),
    inline: z
      .object({
        mime: z
          .string()
          .min(3)
          .max(80)
          .refine(
            (v) => {
              const base = v.split(";")[0]?.trim().toLowerCase() ?? "";
              return (ALLOWED_INLINE_MIMES as readonly string[]).includes(base);
            },
            { message: "Tipo de mídia não suportado." },
          ),
        base64: z.string().min(10).max(8_000_000),
      })
      .optional(),
    classId: z.string().max(80).optional(),
    turnstileToken: z.string().max(4096).optional(),
  })
  .refine((v) => Boolean((v.text && v.text.trim().length > 0) || v.inline), {
    message: "Envie texto ou anexo para gerar questões.",
  });

export interface ServerProfileEntitlement {
  plan: string;
  trial_ends_at: string;
  plan_ends_at: string | null;
  credits_used: number;
  credits_limit: number;
  credits_period_start: string;
}

export interface CachedWaveEntry {
  wave1: GeneratedQuestion[];
  wave2: GeneratedQuestion[];
  questions: GeneratedQuestion[];
  isComplete: boolean;
}

export interface GenerateHandlerDeps {
  hasGemini: boolean;
  hasSupabase: boolean;
  now?: () => Date;
  verifyTurnstile: (token: string | undefined, ip: string | null) => Promise<{ ok: boolean; error?: string }>;
  getUserId: () => Promise<string | null>;
  getProfile: () => Promise<ServerProfileEntitlement | null>;
  getCached: (contentHash: string, area: AreaId) => Promise<CachedWaveEntry | null>;
  consumeCredit: (generationId: string, contentHash: string, area: AreaId) => Promise<boolean>;
  verifyGenerationAuth: (generationId: string, contentHash: string, area: AreaId) => Promise<boolean>;
  refundCredit: (generationId: string) => Promise<boolean>;
  generate: (input: {
    area: AreaId;
    count: number;
    text?: string;
    inline?: InlineMaterial;
    avoidTitles?: string[];
    avoidStems?: string[];
    locale?: Locale;
  }) => Promise<GeneratedQuestion[]>;
  saveWaveCache: (input: {
    contentHash: string;
    area: AreaId;
    wave: 1 | 2;
    wave1?: GeneratedQuestion[];
    items: GeneratedQuestion[];
    merged: GeneratedQuestion[];
    isComplete: boolean;
  }) => Promise<void>;
}

export interface GenerateHandlerResponse {
  status: number;
  body: Record<string, unknown>;
}

const MS_PER_DAY = 86_400_000;
const MIN_TEXT_CHARS = 25;

export function sliceTextForWave(text: string, wave: 1 | 2): string {
  if (text.length < 400) return text;
  const approxSplit = Math.floor(text.length * 0.35);
  const nextBreak = text.indexOf(" ", approxSplit);
  const splitAt = nextBreak > 0 && nextBreak < text.length - 40 ? nextBreak : approxSplit;

  if (wave === 1) {
    return text.slice(0, splitAt).trim();
  }
  return text.slice(splitAt).trim();
}

export function dedupeQuestionsByStem(items: GeneratedQuestion[]): GeneratedQuestion[] {
  const seen = new Set<string>();
  const out: GeneratedQuestion[] = [];
  for (const item of items) {
    const key = normalizeForMatch(item.stem);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function mergeAvoidList(
  primary?: string[],
  extra?: string[],
): string[] | undefined {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const value of [...(primary ?? []), ...(extra ?? [])]) {
    const trimmed = value.trim();
    const key = normalizeForMatch(trimmed);
    if (!trimmed || !key || seen.has(key)) continue;
    seen.add(key);
    merged.push(trimmed);
  }
  return merged.length > 0 ? merged : undefined;
}

function filterQuestionsByAvoidStems(
  items: GeneratedQuestion[],
  avoidStems?: string[],
): GeneratedQuestion[] {
  if (!avoidStems || avoidStems.length === 0) return items;
  const avoidSet = new Set(
    avoidStems.map((stem) => normalizeForMatch(stem)).filter(Boolean),
  );
  if (avoidSet.size === 0) return items;
  return items.filter((item) => !avoidSet.has(normalizeForMatch(item.stem)));
}

export async function handleGenerateRequest(
  rawBody: unknown,
  remoteIp: string | null,
  deps: GenerateHandlerDeps,
): Promise<GenerateHandlerResponse> {
  const parsed = GenerateBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: "Payload inválido.",
        issues: parsed.error.issues.map((i) => i.message),
      },
    };
  }

  const sanitizedText = parsed.data.text
    ? sanitizeText(parsed.data.text, 40_000)
    : undefined;
  const contentHash = parsed.data.contentHash.toLowerCase();
  const { generationId, area, locale, wave, inline, batchIndex } = parsed.data;
  const baseCacheHash = locale === "pt-BR" ? contentHash : `${contentHash}:${locale}`;
  const cacheHash = batchIndex > 0 ? `${baseCacheHash}:b${batchIndex}` : baseCacheHash;

  if (wave === 1) {
    const turnstile = await deps.verifyTurnstile(parsed.data.turnstileToken, remoteIp);
    if (!turnstile.ok) {
      return {
        status: 403,
        body: { error: turnstile.error || "Falha na verificação de segurança." },
      };
    }
  }

  if (!deps.hasGemini || !deps.hasSupabase) {
    return {
      status: 200,
      body: {
        mode: "demo",
        generationId,
        wave,
        questions: [],
        message: "Chaves externas não configuradas. Continue no modo demonstração local.",
      },
    };
  }

  const userId = await deps.getUserId();
  if (!userId) {
    return {
      status: 401,
      body: { error: "Faça login com Google para gerar questões do seu material." },
    };
  }

  const now = deps.now ? deps.now() : new Date();
  const profile = await deps.getProfile();
  if (profile) {
    const isPaid =
      profile.plan !== "trial" &&
      profile.plan !== "free" &&
      Boolean(profile.plan_ends_at && new Date(profile.plan_ends_at).getTime() > now.getTime());
    const inTrial = new Date(profile.trial_ends_at).getTime() > now.getTime();
    const isSoftWall = !isPaid && !inTrial;

    if (isSoftWall && inline?.mime?.startsWith("audio/")) {
      return {
        status: 403,
        body: {
          reason: "soft_wall_audio",
          error: "Áudio curto está disponível nos planos pagos.",
        },
      };
    }

    const windowMs = (isSoftWall ? 7 : 30) * MS_PER_DAY;
    const periodElapsed = now.getTime() - new Date(profile.credits_period_start).getTime();
    const limit = isSoftWall ? 1 : profile.credits_limit;

    if (wave === 1 && periodElapsed < windowMs && profile.credits_used >= limit) {
      return {
        status: 402,
        body: {
          reason: "limit",
          error: isSoftWall
            ? "Limite gratuito semanal atingido (1 material por semana)."
            : "Limite de gerações atingido para o seu período atual.",
        },
      };
    }
  }

  if (!inline && (!sanitizedText || sanitizedText.length < MIN_TEXT_CHARS)) {
    return {
      status: 422,
      body: {
        reason: "insufficient_text",
        error:
          "Texto extraído muito curto (PDF escaneado ou nota vazia). Envie uma foto da página ou mais texto.",
      },
    };
  }

  const cached = await deps.getCached(cacheHash, area);
  if (cached?.isComplete && cached.questions.length > 0) {
    const rawWaveSlice =
      wave === 1
        ? cached.wave1.length > 0
          ? cached.wave1
          : cached.questions.slice(0, 2)
        : cached.wave2.length > 0
          ? cached.wave2
          : cached.questions.slice(2, 10);
    const slice = filterQuestionsByAvoidStems(rawWaveSlice, parsed.data.avoidStems);
    if (slice.length > 0) {
      return {
        status: 200,
        body: {
          mode: "cache",
          generationId,
          wave,
          questions: slice,
        },
      };
    }
  }

  if (wave === 1) {
    const allowed = await deps.consumeCredit(generationId, contentHash, area);
    if (!allowed) {
      return {
        status: 402,
        body: {
          reason: "limit",
          error: "Limite de gerações atingido para o seu período atual.",
        },
      };
    }
  } else {
    const authorized = await deps.verifyGenerationAuth(generationId, contentHash, area);
    if (!authorized) {
      return {
        status: 403,
        body: { error: "Geração não autorizada para onda 2." },
      };
    }
  }

  const count = wave === 1 ? 2 : 8;
  const waveText = sanitizedText ? sliceTextForWave(sanitizedText, wave) : undefined;
  const avoidTitles = mergeAvoidList(
    parsed.data.avoidTitles,
    wave === 2 && cached?.wave1 ? cached.wave1.map((q) => q.title_tag) : undefined,
  );
  const avoidStems = mergeAvoidList(
    parsed.data.avoidStems,
    wave === 2 && cached?.wave1 ? cached.wave1.map((q) => q.stem) : undefined,
  );

  try {
    const rawGenerated = await deps.generate({
      area,
      count,
      text: waveText,
      inline,
      avoidTitles,
      avoidStems,
      locale,
    });

    const existingWave1 = cached?.wave1 ?? [];
    const excludedStems =
      wave === 2
        ? [...existingWave1.map((q) => q.stem), ...(parsed.data.avoidStems ?? [])]
        : (parsed.data.avoidStems ?? []);
    const generated = filterQuestionsByAvoidStems(
      dedupeQuestionsByStem(rawGenerated),
      excludedStems,
    );

    if (wave === 1 && generated.length === 0) {
      await deps.refundCredit(generationId);
      return {
        status: 502,
        body: {
          error: "Nenhuma questão válida retornada. Seu crédito foi estornado.",
        },
      };
    }

    const nextWave1 = wave === 1 ? generated : existingWave1;
    const nextWave2 = wave === 2 ? generated : (cached?.wave2 ?? []);
    const merged = dedupeQuestionsByStem([...nextWave1, ...nextWave2]).slice(0, 10);
    const isComplete =
      wave === 2 && (merged.length >= 10 || (nextWave1.length > 0 && nextWave2.length > 0));

    try {
      await deps.saveWaveCache({
        contentHash: cacheHash,
        area,
        wave,
        wave1: nextWave1,
        items: generated,
        merged,
        isComplete,
      });
    } catch (cacheErr) {
      console.warn(
        "[generate-handler] saveWaveCache falhou:",
        cacheErr instanceof Error ? cacheErr.message : cacheErr,
      );
    }

    return {
      status: 200,
      body: {
        mode: "live",
        generationId,
        wave,
        questions: generated,
      },
    };
  } catch (err) {
    console.error(
      "[generate-handler] wave",
      wave,
      "falhou:",
      err instanceof Error ? err.message : err,
    );
    if (wave === 1) {
      await deps.refundCredit(generationId);
    }
    return {
      status: 502,
      body: {
        error:
          wave === 1
            ? "Falha ao gerar questões. Seu crédito foi estornado e o material ficou salvo localmente."
            : "Falha ao concluir a onda 2 em segundo plano.",
      },
    };
  }
}
