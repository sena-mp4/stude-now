import type { StoredQuestion } from "@/domain/question";
import { normalizeForMatch } from "@/domain/sanitize";
import type { Locale } from "@/i18n";
import {
  advanceMaterialBatchCursor,
  type RetainedMaterialSource,
} from "./material-source-cache";
import { safeFetchJson } from "./safe-fetch";
import {
  isTurnstileEnabled,
  obtainTurnstileToken,
  resetTurnstile,
} from "./turnstile-client";

const MAX_AVOID_ITEMS = 60;
const MAX_SERVER_BATCH_INDEX = 50;
const GENERATE_TIMEOUT_MS = 35_000;

export interface RequestNextBatchInput {
  source: RetainedMaterialSource;
  locale: Locale;
  existingQuestions: readonly StoredQuestion[];
  signal?: AbortSignal;
  onWave2Appended?: (newQuestions: StoredQuestion[]) => void;
}

export type NextBatchResult =
  | {
      ok: true;
      batchIndex: number;
      materialId: string;
      wave1Questions: StoredQuestion[];
      wave2Promise: Promise<StoredQuestion[]>;
    }
  | {
      ok: false;
      reason:
        | "aborted"
        | "offline"
        | "turnstile"
        | "demo"
        | "auth"
        | "limit"
        | "insufficient_text"
        | "error";
      status?: number;
      message?: string;
    };

type RawGeneratedItem = Omit<StoredQuestion, "id" | "area">;

interface GenerateApiPayload {
  mode?: string;
  questions?: RawGeneratedItem[];
  error?: string;
  reason?: string;
  message?: string;
}

function mapAndDedupeQuestions(
  rawItems: RawGeneratedItem[] | undefined,
  source: RetainedMaterialSource,
  seenStems: Set<string>,
): StoredQuestion[] {
  const out: StoredQuestion[] = [];
  for (const item of rawItems ?? []) {
    const stemKey = normalizeForMatch(item.stem ?? "");
    if (!stemKey || seenStems.has(stemKey)) continue;
    seenStems.add(stemKey);
    out.push({
      ...item,
      id: crypto.randomUUID(),
      area: source.area,
      classId: source.classId,
      materialId: source.materialId,
      contentHash: source.contentHash,
      sourceLabel: source.label,
    });
  }
  return out;
}

function normalizeServerBatchIndex(nextBatchIndex: number): number {
  const safe = Math.max(0, Math.floor(nextBatchIndex));
  if (safe <= MAX_SERVER_BATCH_INDEX) return safe;
  return ((safe - 1) % MAX_SERVER_BATCH_INDEX) + 1;
}

export async function requestNextMaterialBatch(
  input: RequestNextBatchInput,
): Promise<NextBatchResult> {
  const { source, locale, existingQuestions, signal, onWave2Appended } = input;

  if (signal?.aborted) {
    return { ok: false, reason: "aborted" };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, reason: "offline" };
  }

  const rawBatchIndex = Math.max(1, Math.floor(source.nextBatchIndex || 1));
  const batchIndex = normalizeServerBatchIndex(rawBatchIndex);

  const textChunk =
    source.chunks.length > 0
      ? source.chunks[rawBatchIndex % source.chunks.length]
      : undefined;
  const inline = !textChunk ? source.inline : undefined;

  if (!textChunk && !inline) {
    return { ok: false, reason: "insufficient_text" };
  }

  const avoidStems = existingQuestions
    .map((q) => q.stem.trim().slice(0, 1200))
    .filter((s) => s.length >= 5)
    .slice(-MAX_AVOID_ITEMS);

  const avoidTitles = existingQuestions
    .map((q) => q.title_tag.trim().slice(0, 80))
    .filter((t) => t.length >= 2)
    .slice(-MAX_AVOID_ITEMS);

  const generationId = crypto.randomUUID();

  try {
    const turnstileToken = await obtainTurnstileToken();
    if (signal?.aborted) {
      return { ok: false, reason: "aborted" };
    }

    if (
      isTurnstileEnabled() &&
      (typeof navigator === "undefined" || navigator.onLine !== false) &&
      !turnstileToken
    ) {
      return { ok: false, reason: "turnstile" };
    }

    const baseBody = {
      generationId,
      contentHash: source.contentHash,
      area: source.area,
      locale,
      classId: source.classId,
      batchIndex,
      ...(textChunk ? { text: textChunk } : {}),
      ...(inline ? { inline } : {}),
      ...(avoidStems.length > 0 ? { avoidStems } : {}),
      ...(avoidTitles.length > 0 ? { avoidTitles } : {}),
    };

    const res1 = await safeFetchJson<GenerateApiPayload>("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      timeoutMs: GENERATE_TIMEOUT_MS,
      body: JSON.stringify({
        ...baseBody,
        wave: 1,
        ...(turnstileToken ? { turnstileToken } : {}),
      }),
    });

    if (signal?.aborted) {
      return { ok: false, reason: "aborted" };
    }

    if (!res1.ok) {
      if (res1.kind === "aborted") {
        return { ok: false, reason: "aborted" };
      }
      if (res1.kind === "offline") {
        return { ok: false, reason: "offline" };
      }
      if (res1.kind === "timeout") {
        return { ok: false, reason: "error", message: "timeout" };
      }
      if (res1.kind === "captive_portal") {
        return {
          ok: false,
          reason: "error",
          status: res1.status,
          message: "captive_portal",
        };
      }
      if (res1.kind === "invalid_json") {
        return {
          ok: false,
          reason: "error",
          status: res1.status,
          message: "invalid_json",
        };
      }
      if (res1.kind === "network") {
        return { ok: false, reason: "error", message: res1.message };
      }

      const errorMessage = res1.message ?? res1.data?.error;
      if (res1.status === 401) {
        return { ok: false, reason: "auth", status: 401, message: errorMessage };
      }
      if (res1.status === 402) {
        return { ok: false, reason: "limit", status: 402, message: errorMessage };
      }
      if (res1.status === 403) {
        return { ok: false, reason: "turnstile", status: 403, message: errorMessage };
      }
      if (res1.status === 422) {
        return {
          ok: false,
          reason: "insufficient_text",
          status: 422,
          message: errorMessage,
        };
      }
      return {
        ok: false,
        reason: "error",
        status: res1.status,
        message: errorMessage,
      };
    }

    const data1 = res1.data;

    if (data1.mode === "demo") {
      return { ok: false, reason: "demo", status: 200, message: data1.message };
    }

    const seenStems = new Set(
      existingQuestions.map((q) => normalizeForMatch(q.stem)).filter(Boolean),
    );
    const wave1Questions = mapAndDedupeQuestions(data1.questions, source, seenStems);

    if (wave1Questions.length === 0) {
      return { ok: false, reason: "error", message: data1.error };
    }

    advanceMaterialBatchCursor(source.materialId, source.contentHash);

    const wave2Promise = (async (): Promise<StoredQuestion[]> => {
      try {
        if (signal?.aborted) return [];
        const res2 = await safeFetchJson<GenerateApiPayload>("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          timeoutMs: GENERATE_TIMEOUT_MS,
          body: JSON.stringify({
            ...baseBody,
            wave: 2,
          }),
        });
        if (!res2.ok || signal?.aborted) return [];

        const wave2Questions = mapAndDedupeQuestions(res2.data.questions, source, seenStems);
        if (signal?.aborted) return [];
        if (wave2Questions.length > 0) {
          onWave2Appended?.(wave2Questions);
        }
        return wave2Questions;
      } catch {
        return [];
      }
    })();

    return {
      ok: true,
      batchIndex,
      materialId: source.materialId,
      wave1Questions,
      wave2Promise,
    };
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === "AbortError")) {
      return { ok: false, reason: "aborted" };
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { ok: false, reason: "offline" };
    }
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : undefined,
    };
  } finally {
    resetTurnstile();
  }
}
