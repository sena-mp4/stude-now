import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "@/services/turnstile";

describe("verifyTurnstile", () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    process.env.TURNSTILE_HOSTNAMES = "stude-now.estudo-sistema.workers.dev";
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("rejects empty or oversized tokens without calling siteverify", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    expect((await verifyTurnstile("")).ok).toBe(false);
    expect((await verifyTurnstile("   ")).ok).toBe(false);
    expect((await verifyTurnstile("a".repeat(2049))).ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fails closed when TURNSTILE_HOSTNAMES and NEXT_PUBLIC_APP_URL are missing", async () => {
    delete process.env.TURNSTILE_HOSTNAMES;
    delete process.env.NEXT_PUBLIC_APP_URL;
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const res = await verifyTurnstile("valid-token");
    expect(res.ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects mismatched action", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: "other",
          hostname: "stude-now.estudo-sistema.workers.dev",
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const res = await verifyTurnstile("valid-token");
    expect(res.ok).toBe(false);
  });

  it("rejects hostname outside allowlist including localhost in production", async () => {
    for (const badHost of ["evil.com", "localhost", "127.0.0.1"]) {
      globalThis.fetch = vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            action: "generate",
            hostname: badHost,
          }),
          { status: 200 },
        ),
      ) as unknown as typeof fetch;

      const res = await verifyTurnstile("valid-token");
      expect(res.ok).toBe(false);
    }
  });

  it("accepts valid response matching action and allowed hostname", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: "generate",
          hostname: "stude-now.estudo-sistema.workers.dev",
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const res = await verifyTurnstile("valid-token", "203.0.113.1");
    expect(res).toEqual({ ok: true });
  });

  it("fails closed on HTTP or network error", async () => {
    globalThis.fetch = vi.fn(async () => new Response("err", { status: 500 })) as unknown as typeof fetch;
    expect((await verifyTurnstile("valid-token")).ok).toBe(false);

    globalThis.fetch = vi.fn(async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    expect((await verifyTurnstile("valid-token")).ok).toBe(false);
  });
});
