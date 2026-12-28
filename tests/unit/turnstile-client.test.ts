import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type RenderOptions = {
  sitekey: string;
  action: string;
  execution: string;
  appearance: string;
  "refresh-expired"?: string;
  callback?: (token: string) => void;
  "before-interactive-callback"?: () => void;
  "after-interactive-callback"?: () => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
};

describe("turnstile-client", () => {
  const originalSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  let lastOptions: RenderOptions | null = null;
  let renderCount = 0;
  let removeCount = 0;
  let resetCount = 0;
  let container: HTMLElement;

  async function loadModule() {
    vi.resetModules();
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "test-sitekey";
    return await import("@/services/turnstile-client");
  }

  beforeEach(() => {
    vi.useFakeTimers();
    lastOptions = null;
    renderCount = 0;
    removeCount = 0;
    resetCount = 0;

    container = { isConnected: true, parentNode: null } as unknown as HTMLElement;

    const fakeWindow = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      turnstile: {
        render: vi.fn((_el: HTMLElement, opts: RenderOptions) => {
          renderCount += 1;
          lastOptions = opts;
          return `widget-${renderCount}`;
        }),
        execute: vi.fn(),
        reset: vi.fn(() => {
          resetCount += 1;
        }),
        remove: vi.fn(() => {
          removeCount += 1;
        }),
      },
    };

    const fakeDocument = {
      body: { appendChild: vi.fn() },
      head: { appendChild: vi.fn() },
      querySelector: vi.fn(() => null),
      createElement: vi.fn(() => ({
        dataset: {},
        style: {},
        isConnected: true,
        parentNode: null,
        addEventListener: vi.fn(),
      })),
    };

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: fakeWindow,
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      writable: true,
      value: fakeDocument,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: originalWindow,
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      writable: true,
      value: originalDocument,
    });
    if (originalSiteKey === undefined) {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    } else {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = originalSiteKey;
    }
    vi.restoreAllMocks();
  });

  it("warmTurnstile pre-renders with execution=render and interaction-only, and caches token for single use", async () => {
    const mod = await loadModule();
    mod.warmTurnstile(container);
    await Promise.resolve();

    expect(renderCount).toBe(1);
    expect(lastOptions?.execution).toBe("render");
    expect(lastOptions?.appearance).toBe("interaction-only");
    expect(lastOptions?.action).toBe("generate");
    expect(lastOptions?.["refresh-expired"]).toBe("auto");

    lastOptions?.callback?.("tok-warm-1");

    const tok = await mod.obtainTurnstileToken(container);
    expect(tok).toBe("tok-warm-1");

    // Token was consumed; next call must reset and wait for a new callback
    const nextPromise = mod.obtainTurnstileToken(container);
    await Promise.resolve();
    expect(resetCount).toBe(1);

    lastOptions?.callback?.("tok-warm-2");
    expect(await nextPromise).toBe("tok-warm-2");
  });

  it("extends timeout to 60s when before-interactive-callback fires", async () => {
    const mod = await loadModule();
    const tokenPromise = mod.obtainTurnstileToken(container);
    await Promise.resolve();

    lastOptions?.["before-interactive-callback"]?.();

    // Advance past the 15s default timeout to 25s
    vi.advanceTimersByTime(25_000);
    lastOptions?.callback?.("tok-interactive");

    expect(await tokenPromise).toBe("tok-interactive");
  });

  it("resets widget on retry after interactive timeout", async () => {
    const mod = await loadModule();
    const firstPromise = mod.obtainTurnstileToken(container);
    await Promise.resolve();

    lastOptions?.["before-interactive-callback"]?.();
    vi.advanceTimersByTime(60_000);
    expect(await firstPromise).toBeUndefined();

    const retryPromise = mod.obtainTurnstileToken(container);
    await Promise.resolve();
    expect(resetCount).toBe(1);

    lastOptions?.callback?.("tok-after-timeout");
    expect(await retryPromise).toBe("tok-after-timeout");
  });

  it("removes widget on error-callback and renders a fresh widget on next attempt", async () => {
    const mod = await loadModule();
    const firstPromise = mod.obtainTurnstileToken(container);
    await Promise.resolve();

    lastOptions?.["error-callback"]?.();
    expect(await firstPromise).toBeUndefined();
    expect(removeCount).toBe(1);

    const secondPromise = mod.obtainTurnstileToken(container);
    await Promise.resolve();
    expect(renderCount).toBe(2);

    lastOptions?.callback?.("tok-recovered");
    expect(await secondPromise).toBe("tok-recovered");
  });

  it("teardownTurnstile clears state so remounting re-renders cleanly", async () => {
    const mod = await loadModule();
    mod.warmTurnstile(container);
    await Promise.resolve();
    expect(renderCount).toBe(1);

    mod.teardownTurnstile(container);
    expect(removeCount).toBe(1);

    mod.warmTurnstile(container);
    await Promise.resolve();
    expect(renderCount).toBe(2);
  });
});
