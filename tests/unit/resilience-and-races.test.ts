import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import {
  clearMaterialSources,
  getMaterialSource,
  saveMaterialSource,
} from "@/services/material-source-cache";
import { createMercadoPagoCheckout } from "@/services/mercadopago";
import { safeFetchJson } from "@/services/safe-fetch";

const turnstileMocks = vi.hoisted(() => ({
  isTurnstileEnabled: vi.fn(() => false),
  obtainTurnstileToken: vi.fn(async (): Promise<string | undefined> => undefined),
  resetTurnstile: vi.fn(),
}));

vi.mock("@/services/turnstile-client", () => turnstileMocks);

import { requestNextMaterialBatch } from "@/services/batch-generator";

describe("safeFetchJson resilience", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("retorna ok com JSON valido e aceita body vazio em 2xx", async () => {
    const jsonFetch = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ ok: true, count: 3 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const res = await safeFetchJson<{ ok: boolean; count: number }>("/api/test", {
      fetchImpl: jsonFetch,
    });
    expect(res).toEqual({ ok: true, status: 200, data: { ok: true, count: 3 } });

    const emptyFetch = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
    const emptyRes = await safeFetchJson("/api/empty", { fetchImpl: emptyFetch });
    expect(emptyRes).toEqual({ ok: true, status: 204, data: {} });
  });

  it("detecta offline antes do fetch", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const fetchMock = vi.fn<typeof fetch>();

    const res = await safeFetchJson("/api/test", { fetchImpl: fetchMock });
    expect(res).toEqual({ ok: false, kind: "offline" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("detecta captive portal por content-type text/html ou DOCTYPE/html no corpo", async () => {
    const htmlHeaderFetch = vi.fn<typeof fetch>(async () =>
      new Response("Portal de login Wi-Fi", {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
    );
    expect(await safeFetchJson("/api/test", { fetchImpl: htmlHeaderFetch })).toEqual({
      ok: false,
      kind: "captive_portal",
      status: 200,
    });

    const doctypeFetch = vi.fn<typeof fetch>(async () =>
      new Response("  <!DOCTYPE html><html><body>Login</body></html>", {
        status: 502,
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(await safeFetchJson("/api/test", { fetchImpl: doctypeFetch })).toEqual({
      ok: false,
      kind: "captive_portal",
      status: 502,
    });

    const bareHtmlFetch = vi.fn<typeof fetch>(async () =>
      new Response("<html><body>Gateway</body></html>", { status: 503 }),
    );
    expect(await safeFetchJson("/api/test", { fetchImpl: bareHtmlFetch })).toEqual({
      ok: false,
      kind: "captive_portal",
      status: 503,
    });
  });

  it("retorna invalid_json sem lancar erro em JSON corrompido", async () => {
    const badJsonFetch = vi.fn<typeof fetch>(async () =>
      new Response("{truncated", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(await safeFetchJson("/api/test", { fetchImpl: badJsonFetch })).toEqual({
      ok: false,
      kind: "invalid_json",
      status: 200,
    });
  });

  it("retorna http_error com data e message em respostas nao-2xx", async () => {
    const errFetch = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ error: "Limite atingido", code: "LIMIT" }), {
        status: 402,
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(await safeFetchJson("/api/test", { fetchImpl: errFetch })).toEqual({
      ok: false,
      kind: "http_error",
      status: 402,
      data: { error: "Limite atingido", code: "LIMIT" },
      message: "Limite atingido",
    });
  });

  it("diferencia timeout interno de abort do chamador", async () => {
    vi.useFakeTimers();

    const hangingFetch = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    );

    const timeoutPromise = safeFetchJson("/api/slow", {
      timeoutMs: 150,
      fetchImpl: hangingFetch,
    });
    await vi.advanceTimersByTimeAsync(160);
    expect(await timeoutPromise).toEqual({ ok: false, kind: "timeout" });

    const callerController = new AbortController();
    const abortPromise = safeFetchJson("/api/cancel", {
      timeoutMs: 5000,
      signal: callerController.signal,
      fetchImpl: hangingFetch,
    });
    callerController.abort();
    expect(await abortPromise).toEqual({ ok: false, kind: "aborted" });
  });

  it("retorna network quando fetch rejeita por erro de rede", async () => {
    const netFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await safeFetchJson("/api/net", { fetchImpl: netFetch })).toEqual({
      ok: false,
      kind: "network",
      message: "Failed to fetch",
    });
  });
});

describe("mercadopago idempotency header", () => {
  it("envia X-Idempotency-Key padrao por janela de minuto e respeita override", async () => {
    const plan = PLANS.find((p) => p.id === "mensal")!;
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "pref_idem_1",
          init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_idem_1",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );

    await createMercadoPagoCheckout({
      accessToken: "APP_USR-test",
      plan,
      userId: "11111111-1111-4111-8111-111111111111",
      appUrl: "https://stude.now",
      fetchImpl: fetchMock,
    });

    const defaultHeaders = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(defaultHeaders["X-Idempotency-Key"]).toMatch(
      /^stude:mp:11111111-1111-4111-8111-111111111111:mensal:\d+$/,
    );

    await createMercadoPagoCheckout({
      accessToken: "APP_USR-test",
      plan,
      userId: "11111111-1111-4111-8111-111111111111",
      appUrl: "https://stude.now",
      idempotencyKey: "custom-idem-key-42",
      fetchImpl: fetchMock,
    });

    const customHeaders = fetchMock.mock.calls[1][1]?.headers as Record<string, string>;
    expect(customHeaders["X-Idempotency-Key"]).toBe("custom-idem-key-42");
  });
});

describe("batch-generator safeFetchJson integration", () => {
  beforeEach(() => {
    clearMaterialSources();
    turnstileMocks.isTurnstileEnabled.mockReturnValue(false);
    turnstileMocks.obtainTurnstileToken.mockResolvedValue(undefined);
    turnstileMocks.resetTurnstile.mockReset();
  });

  afterEach(() => {
    clearMaterialSources();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("retorna reason limpo para captive_portal e invalid_json sem avancar cursor", async () => {
    const source = saveMaterialSource({
      materialId: "mat-res-1",
      contentHash: "a".repeat(64),
      kind: "nota",
      label: "Resumo",
      area: "psicologia",
      chunks: ["Texto valido para gerar questoes."],
      nextBatchIndex: 2,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("<!DOCTYPE html><html><body>Login</body></html>", {
            status: 200,
            headers: { "Content-Type": "text/html" },
          }),
      ),
    );
    const portalRes = await requestNextMaterialBatch({
      source,
      locale: "pt-BR",
      existingQuestions: [],
    });
    expect(portalRes).toEqual({
      ok: false,
      reason: "error",
      status: 200,
      message: "captive_portal",
    });
    expect(getMaterialSource(source.materialId)?.nextBatchIndex).toBe(2);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{broken-json", { status: 502 })),
    );
    const jsonRes = await requestNextMaterialBatch({
      source,
      locale: "pt-BR",
      existingQuestions: [],
    });
    expect(jsonRes).toEqual({
      ok: false,
      reason: "error",
      status: 502,
      message: "invalid_json",
    });
    expect(getMaterialSource(source.materialId)?.nextBatchIndex).toBe(2);
  });

  it("retorna reason error com message timeout quando /api/generate excede 35s", async () => {
    vi.useFakeTimers();
    const source = saveMaterialSource({
      materialId: "mat-res-timeout",
      contentHash: "b".repeat(64),
      kind: "nota",
      label: "Resumo lento",
      area: "psicologia",
      chunks: ["Texto valido para testar timeout."],
      nextBatchIndex: 1,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          }),
      ),
    );

    const promise = requestNextMaterialBatch({
      source,
      locale: "pt-BR",
      existingQuestions: [],
    });
    await vi.advanceTimersByTimeAsync(35_100);
    const res = await promise;
    expect(res).toEqual({ ok: false, reason: "error", message: "timeout" });
    expect(getMaterialSource(source.materialId)?.nextBatchIndex).toBe(1);
    expect(turnstileMocks.resetTurnstile).toHaveBeenCalledTimes(1);
  });
});
