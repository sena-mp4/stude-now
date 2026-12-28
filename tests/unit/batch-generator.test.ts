import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredQuestion } from "@/domain/question";
import {
  clearMaterialSources,
  getMaterialSource,
  saveMaterialSource,
  type RetainedMaterialSource,
} from "@/services/material-source-cache";

const turnstileMocks = vi.hoisted(() => ({
  isTurnstileEnabled: vi.fn(() => false),
  obtainTurnstileToken: vi.fn(async (): Promise<string | undefined> => undefined),
  resetTurnstile: vi.fn(),
}));

vi.mock("@/services/turnstile-client", () => turnstileMocks);

import { requestNextMaterialBatch } from "@/services/batch-generator";

function makeStoredQuestion(idx: number, stemOverride?: string): StoredQuestion {
  return {
    id: `00000000-0000-4000-8000-${String(idx).padStart(12, "0")}`,
    area: "psicologia",
    title_tag: `Tag ${idx}`,
    stem: stemOverride ?? `Enunciado armazenado numero ${idx} para evitar repeticao.`,
    hint: "Dica",
    options: ["A", "B", "C", "D", "E"],
    correct_index: 0,
    explanation: "Explicacao",
    source_excerpt: "trecho",
    has_latex: false,
  };
}

function makeRawQuestion(idx: number, stemOverride?: string) {
  return {
    title_tag: `Nova Tag ${idx}`,
    stem: stemOverride ?? `Enunciado inedito gerado numero ${idx} para novo lote.`,
    hint: "Dica nova",
    options: ["A", "B", "C", "D", "E"],
    correct_index: 2,
    explanation: "Explicacao nova",
    source_excerpt: "trecho novo",
    has_latex: false,
  };
}

function makeSavedSource(overrides?: Partial<RetainedMaterialSource>): RetainedMaterialSource {
  return saveMaterialSource({
    materialId: "mat-batch-1",
    contentHash: "f".repeat(64),
    kind: "pdf",
    label: "prova teresinha 3.pdf",
    area: "psicologia",
    chunks: ["Bloco 0 texto.", "Bloco 1 texto.", "Bloco 2 texto."],
    nextBatchIndex: 1,
    ...overrides,
  });
}

describe("requestNextMaterialBatch", () => {
  beforeEach(() => {
    clearMaterialSources();
    turnstileMocks.isTurnstileEnabled.mockReturnValue(false);
    turnstileMocks.obtainTurnstileToken.mockResolvedValue(undefined);
    turnstileMocks.resetTurnstile.mockReset();
  });

  afterEach(() => {
    clearMaterialSources();
    vi.unstubAllGlobals();
  });

  it("envia chunk rotacionado, snapshot avoidStems/avoidTitles(-60) igual nas ondas 1 e 2 e generationId novo", async () => {
    const source = makeSavedSource({ nextBatchIndex: 4 }); // 4 % 3 === 1
    const existing = Array.from({ length: 70 }, (_, i) => makeStoredQuestion(i + 1));
    const expectedStems = existing.slice(-60).map((q) => q.stem);
    const expectedTitles = existing.slice(-60).map((q) => q.title_tag);

    turnstileMocks.isTurnstileEnabled.mockReturnValue(true);
    turnstileMocks.obtainTurnstileToken.mockResolvedValue("ts-token-123");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            mode: "live",
            questions: [
              makeRawQuestion(1, existing[69].stem), // duplicate of existing
              makeRawQuestion(2, "Questao inedita onda 1 numero A."),
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            mode: "live",
            questions: [
              makeRawQuestion(3, "Questao inedita onda 1 numero A."), // duplicate of wave 1
              makeRawQuestion(4, "Questao inedita onda 2 numero B."),
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const onWave2Appended = vi.fn();
    const res = await requestNextMaterialBatch({
      source,
      locale: "pt-BR",
      existingQuestions: existing,
      onWave2Appended,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.batchIndex).toBe(4);
    expect(res.wave1Questions).toHaveLength(1);
    expect(res.wave1Questions[0].stem).toBe("Questao inedita onda 1 numero A.");
    expect(getMaterialSource(source.materialId)?.nextBatchIndex).toBe(5);

    const wave2 = await res.wave2Promise;
    expect(wave2).toHaveLength(1);
    expect(wave2[0].stem).toBe("Questao inedita onda 2 numero B.");
    expect(onWave2Appended).toHaveBeenCalledWith(wave2);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const body1 = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    const body2 = JSON.parse(fetchMock.mock.calls[1][1].body as string);

    expect(body1.wave).toBe(1);
    expect(body2.wave).toBe(2);
    expect(body1.batchIndex).toBe(4);
    expect(body2.batchIndex).toBe(4);
    expect(body1.generationId).toBe(body2.generationId);
    expect(body1.text).toBe("Bloco 1 texto.");
    expect(body2.text).toBe("Bloco 1 texto.");
    expect(body1.avoidStems).toEqual(expectedStems);
    expect(body2.avoidStems).toEqual(expectedStems);
    expect(body1.avoidTitles).toEqual(expectedTitles);
    expect(body2.avoidTitles).toEqual(expectedTitles);
    expect(body1.turnstileToken).toBe("ts-token-123");
    expect(body2.turnstileToken).toBeUndefined();
    expect(turnstileMocks.resetTurnstile).toHaveBeenCalledTimes(1);
  });

  it("normaliza batchIndex acima de 50 e suporta inline quando nao ha chunks de texto", async () => {
    const source = makeSavedSource({
      kind: "foto",
      chunks: [],
      inline: { mime: "image/jpeg", base64: "QUJDREVGR0hJSg==" },
      nextBatchIndex: 51,
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ mode: "live", questions: [makeRawQuestion(1)] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ mode: "live", questions: [] }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await requestNextMaterialBatch({
      source,
      locale: "en",
      existingQuestions: [],
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    await res.wave2Promise;

    expect(res.batchIndex).toBe(1);
    const body1 = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body1.batchIndex).toBe(1);
    expect(body1.inline).toEqual({ mime: "image/jpeg", base64: "QUJDREVGR0hJSg==" });
    expect(body1.text).toBeUndefined();
  });

  it.each([
    { status: 200, body: { mode: "demo", message: "Demo" }, expectedReason: "demo" as const },
    { status: 401, body: { error: "Login" }, expectedReason: "auth" as const },
    { status: 402, body: { error: "Limite" }, expectedReason: "limit" as const },
    { status: 403, body: { error: "Turnstile" }, expectedReason: "turnstile" as const },
    { status: 422, body: { error: "Curto" }, expectedReason: "insufficient_text" as const },
    { status: 502, body: { error: "Falha" }, expectedReason: "error" as const },
  ])("mapeia HTTP $status para reason '$expectedReason' sem avancar cursor", async ({
    status,
    body,
    expectedReason,
  }) => {
    const source = makeSavedSource({ nextBatchIndex: 2 });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await requestNextMaterialBatch({
      source,
      locale: "pt-BR",
      existingQuestions: [],
    });

    expect(res).toMatchObject({ ok: false, reason: expectedReason, status });
    expect(getMaterialSource(source.materialId)?.nextBatchIndex).toBe(2);
    expect(turnstileMocks.resetTurnstile).toHaveBeenCalledTimes(1);
  });

  it("retorna offline, turnstile ausente, insufficient_text e aborted antes/durante fetch", async () => {
    const source = makeSavedSource();

    // Pre-aborted
    const preController = new AbortController();
    preController.abort();
    expect(
      await requestNextMaterialBatch({
        source,
        locale: "pt-BR",
        existingQuestions: [],
        signal: preController.signal,
      }),
    ).toEqual({ ok: false, reason: "aborted" });

    // Offline
    vi.stubGlobal("navigator", { onLine: false });
    expect(
      await requestNextMaterialBatch({
        source,
        locale: "pt-BR",
        existingQuestions: [],
      }),
    ).toEqual({ ok: false, reason: "offline" });

    // Online + missing text & inline
    vi.stubGlobal("navigator", { onLine: true });
    const emptySource = makeSavedSource({ chunks: [], inline: undefined });
    expect(
      await requestNextMaterialBatch({
        source: emptySource,
        locale: "pt-BR",
        existingQuestions: [],
      }),
    ).toEqual({ ok: false, reason: "insufficient_text" });

    // Turnstile enabled but no token obtained
    turnstileMocks.isTurnstileEnabled.mockReturnValue(true);
    turnstileMocks.obtainTurnstileToken.mockResolvedValue(undefined);
    expect(
      await requestNextMaterialBatch({
        source,
        locale: "pt-BR",
        existingQuestions: [],
      }),
    ).toEqual({ ok: false, reason: "turnstile" });

    // Abort during fetch
    turnstileMocks.isTurnstileEnabled.mockReturnValue(false);
    const midController = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        midController.abort();
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        throw abortErr;
      }),
    );
    expect(
      await requestNextMaterialBatch({
        source,
        locale: "pt-BR",
        existingQuestions: [],
        signal: midController.signal,
      }),
    ).toEqual({ ok: false, reason: "aborted" });
  });
});
