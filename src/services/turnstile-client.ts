export interface TurnstileInstance {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  execute: (widgetId: string) => void;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileInstance;
  }
}

const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_SCRIPT_TIMEOUT_MS = 8000;
const TURNSTILE_EXECUTE_TIMEOUT_MS = 10000;

let widgetId: string | null = null;
let hostElement: HTMLElement | null = null;
let ownsHostElement = false;
let warmAttempted = false;
let scriptFailed = false;
let pendingExecution: {
  resolve: (token: string | undefined) => void;
  timer: number;
} | null = null;

export function isTurnstileEnabled(): boolean {
  return TURNSTILE_SITE_KEY.length > 0;
}

export function getTurnstileSiteKey(): string {
  return TURNSTILE_SITE_KEY;
}

function settlePendingExecution(token: string | undefined): void {
  if (!pendingExecution) return;
  const current = pendingExecution;
  pendingExecution = null;
  if (typeof window !== "undefined") {
    window.clearTimeout(current.timer);
  }
  current.resolve(token);
}

function removeWidgetInstance(): void {
  if (widgetId && typeof window !== "undefined" && window.turnstile) {
    try {
      window.turnstile.remove(widgetId);
    } catch {
      // ignore widget removal errors
    }
  }
  widgetId = null;
}

function ensureWidgetHost(container?: HTMLElement | null): HTMLElement | null {
  if (typeof document === "undefined") return null;

  if (container) {
    if (hostElement && hostElement !== container) {
      removeWidgetInstance();
      if (ownsHostElement && hostElement.parentNode) {
        hostElement.parentNode.removeChild(hostElement);
      }
    }
    hostElement = container;
    ownsHostElement = false;
    return container;
  }

  if (hostElement && hostElement.isConnected) {
    return hostElement;
  }

  removeWidgetInstance();
  if (ownsHostElement && hostElement?.parentNode) {
    hostElement.parentNode.removeChild(hostElement);
  }
  hostElement = null;
  ownsHostElement = false;

  if (!document.body) return null;

  const div = document.createElement("div");
  div.className = "flex justify-center empty:hidden";
  div.dataset.turnstileHost = "managed";
  div.style.position = "fixed";
  div.style.bottom = "12px";
  div.style.right = "12px";
  div.style.zIndex = "50";
  document.body.appendChild(div);
  hostElement = div;
  ownsHostElement = true;
  return div;
}

export async function ensureTurnstileScript(): Promise<TurnstileInstance | null> {
  if (typeof window === "undefined" || !TURNSTILE_SITE_KEY) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  if (window.turnstile) {
    scriptFailed = false;
    return window.turnstile;
  }
  if (scriptFailed) return null;

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
  );
  if (existing?.dataset.turnstileFailed === "1") {
    scriptFailed = true;
    return null;
  }
  if (existing?.dataset.turnstileLoaded === "1") {
    return window.turnstile ?? null;
  }

  return await new Promise<TurnstileInstance | null>((resolve) => {
    let settled = false;
    const finish = (api: TurnstileInstance | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(api);
    };

    const timer = window.setTimeout(() => {
      finish(window.turnstile ?? null);
    }, TURNSTILE_SCRIPT_TIMEOUT_MS);

    if (existing) {
      existing.addEventListener(
        "load",
        () => {
          existing.dataset.turnstileLoaded = "1";
          delete existing.dataset.turnstileFailed;
          scriptFailed = false;
          finish(window.turnstile ?? null);
        },
        { once: true },
      );
      existing.addEventListener(
        "error",
        () => {
          existing.dataset.turnstileFailed = "1";
          scriptFailed = true;
          finish(null);
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.dataset.turnstileLoaded = "1";
      delete script.dataset.turnstileFailed;
      scriptFailed = false;
      finish(window.turnstile ?? null);
    };
    script.onerror = () => {
      script.dataset.turnstileFailed = "1";
      scriptFailed = true;
      finish(null);
    };
    document.head.appendChild(script);
  });
}

export function warmTurnstile(): void {
  if (typeof window === "undefined") return;
  if (
    warmAttempted ||
    !TURNSTILE_SITE_KEY ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  ) {
    return;
  }
  warmAttempted = true;
  scriptFailed = false;
  void ensureTurnstileScript();
}

export async function obtainTurnstileToken(
  container?: HTMLElement | null,
): Promise<string | undefined> {
  if (typeof window === "undefined" || !TURNSTILE_SITE_KEY) return undefined;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return undefined;

  const api = await ensureTurnstileScript();
  const host = ensureWidgetHost(container);
  if (!api || !host) return undefined;

  if (pendingExecution) {
    settlePendingExecution(undefined);
  }

  return await new Promise<string | undefined>((resolve) => {
    const timer = window.setTimeout(() => {
      settlePendingExecution(undefined);
    }, TURNSTILE_EXECUTE_TIMEOUT_MS);

    pendingExecution = { resolve, timer };

    try {
      if (!widgetId) {
        widgetId = api.render(host, {
          sitekey: TURNSTILE_SITE_KEY,
          action: "generate",
          execution: "execute",
          appearance: "interaction-only",
          callback: (token: string) => {
            settlePendingExecution(token || undefined);
          },
          "error-callback": () => {
            settlePendingExecution(undefined);
          },
          "expired-callback": () => {
            settlePendingExecution(undefined);
          },
        });
      } else {
        api.reset(widgetId);
      }
      api.execute(widgetId);
    } catch {
      settlePendingExecution(undefined);
    }
  });
}

export function resetTurnstile(): void {
  if (!widgetId || typeof window === "undefined" || !window.turnstile) return;
  try {
    window.turnstile.reset(widgetId);
  } catch {
    // ignore reset errors
  }
}

export function teardownTurnstile(container?: HTMLElement | null): void {
  if (container && hostElement && container !== hostElement) {
    return;
  }
  settlePendingExecution(undefined);
  removeWidgetInstance();
  if (ownsHostElement && hostElement?.parentNode) {
    hostElement.parentNode.removeChild(hostElement);
  }
  hostElement = null;
  ownsHostElement = false;
}
