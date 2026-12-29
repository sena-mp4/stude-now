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
const TURNSTILE_DEFAULT_TIMEOUT_MS = 15000;
const TURNSTILE_INTERACTIVE_TIMEOUT_MS = 60000;

let widgetId: string | null = null;
let hostElement: HTMLElement | null = null;
let ownsHostElement = false;
let warmInFlight = false;
let lifecycleGeneration = 0;
let readyToken: string | null = null;
let isInteractive = false;
let widgetState: "idle" | "solving" | "ready" | "consumed" = "idle";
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
  div.className =
    "fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+72px)] z-30 flex justify-center px-3 empty:hidden lg:inset-x-auto lg:right-3 lg:bottom-3";
  div.dataset.turnstileHost = "managed";
  document.body.appendChild(div);
  hostElement = div;
  ownsHostElement = true;
  return div;
}

export async function ensureTurnstileScript(): Promise<TurnstileInstance | null> {
  if (typeof window === "undefined" || !TURNSTILE_SITE_KEY) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  if (window.turnstile) {
    return window.turnstile;
  }

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
  );
  if (existing?.dataset.turnstileFailed === "1") {
    existing.parentNode?.removeChild(existing);
  } else if (existing?.dataset.turnstileLoaded === "1") {
    return window.turnstile ?? null;
  }

  const activeExisting = document.querySelector<HTMLScriptElement>(
    `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
  );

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

    if (activeExisting) {
      activeExisting.addEventListener(
        "load",
        () => {
          activeExisting.dataset.turnstileLoaded = "1";
          delete activeExisting.dataset.turnstileFailed;
          finish(window.turnstile ?? null);
        },
        { once: true },
      );
      activeExisting.addEventListener(
        "error",
        () => {
          activeExisting.dataset.turnstileFailed = "1";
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
      finish(window.turnstile ?? null);
    };
    script.onerror = () => {
      script.dataset.turnstileFailed = "1";
      finish(null);
    };
    document.head.appendChild(script);
  });
}

function resolveTurnstileTheme(): "light" | "dark" | "auto" {
  if (typeof document === "undefined") return "auto";
  const theme = document.documentElement?.getAttribute?.("data-theme");
  if (theme === "light" || theme === "dark") return theme;
  return "auto";
}

function renderWidget(api: TurnstileInstance, host: HTMLElement): string {
  return api.render(host, {
    sitekey: TURNSTILE_SITE_KEY,
    action: "generate",
    execution: "render",
    appearance: "interaction-only",
    theme: resolveTurnstileTheme(),
    "refresh-expired": "auto",
    callback: (token: string) => {
      isInteractive = false;
      if (pendingExecution) {
        readyToken = null;
        widgetState = "consumed";
        settlePendingExecution(token || undefined);
      } else {
        readyToken = token || null;
        widgetState = token ? "ready" : "idle";
      }
    },
    "before-interactive-callback": () => {
      isInteractive = true;
      if (pendingExecution && typeof window !== "undefined") {
        window.clearTimeout(pendingExecution.timer);
        pendingExecution.timer = window.setTimeout(() => {
          isInteractive = false;
          widgetState = "idle";
          settlePendingExecution(undefined);
        }, TURNSTILE_INTERACTIVE_TIMEOUT_MS);
      }
    },
    "after-interactive-callback": () => {
      isInteractive = false;
    },
    "expired-callback": () => {
      readyToken = null;
      isInteractive = false;
      widgetState = "solving";
    },
    "error-callback": () => {
      readyToken = null;
      isInteractive = false;
      widgetState = "idle";
      removeWidgetInstance();
      settlePendingExecution(undefined);
    },
  });
}

export function warmTurnstile(container?: HTMLElement | null): void {
  if (typeof window === "undefined") return;
  if (
    !TURNSTILE_SITE_KEY ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  ) {
    return;
  }
  if (widgetId && (!container || hostElement === container)) {
    return;
  }
  if (warmInFlight) return;
  warmInFlight = true;
  const gen = lifecycleGeneration;
  void ensureTurnstileScript()
    .then((api) => {
      if (!api || gen !== lifecycleGeneration) return;
      if (widgetId && (!container || hostElement === container)) return;
      const canAttach = container ? container.isConnected : Boolean(hostElement?.isConnected);
      if (!canAttach) return;
      const host = ensureWidgetHost(container);
      if (!host) return;
      try {
        readyToken = null;
        isInteractive = false;
        widgetState = "solving";
        widgetId = renderWidget(api, host);
      } catch {
        widgetState = "idle";
        removeWidgetInstance();
      }
    })
    .finally(() => {
      warmInFlight = false;
    });
}

export async function obtainTurnstileToken(
  container?: HTMLElement | null,
): Promise<string | undefined> {
  if (typeof window === "undefined" || !TURNSTILE_SITE_KEY) return undefined;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return undefined;

  if (readyToken) {
    const tok = readyToken;
    readyToken = null;
    widgetState = "consumed";
    return tok;
  }

  const gen = lifecycleGeneration;
  const api = await ensureTurnstileScript();
  if (!api || gen !== lifecycleGeneration) return undefined;
  if (container && !container.isConnected) return undefined;

  const host = ensureWidgetHost(container);
  if (!host) return undefined;

  if (readyToken) {
    const tok = readyToken;
    readyToken = null;
    widgetState = "consumed";
    return tok;
  }

  if (pendingExecution) {
    settlePendingExecution(undefined);
  }

  return await new Promise<string | undefined>((resolve) => {
    const timeoutMs = isInteractive
      ? TURNSTILE_INTERACTIVE_TIMEOUT_MS
      : TURNSTILE_DEFAULT_TIMEOUT_MS;
    const timer = window.setTimeout(() => {
      isInteractive = false;
      widgetState = "idle";
      settlePendingExecution(undefined);
    }, timeoutMs);

    pendingExecution = { resolve, timer };

    try {
      if (!widgetId) {
        widgetState = "solving";
        widgetId = renderWidget(api, host);
      } else if (widgetState === "consumed" || widgetState === "idle") {
        widgetState = "solving";
        isInteractive = false;
        api.reset(widgetId);
      }
    } catch {
      widgetState = "idle";
      removeWidgetInstance();
      settlePendingExecution(undefined);
    }
  });
}

export function resetTurnstile(): void {
  readyToken = null;
  isInteractive = false;
  if (!widgetId || typeof window === "undefined" || !window.turnstile) return;
  try {
    window.turnstile.reset(widgetId);
    widgetState = "solving";
  } catch {
    widgetState = "idle";
  }
}

export function teardownTurnstile(container?: HTMLElement | null): void {
  if (container && hostElement && container !== hostElement) {
    return;
  }
  lifecycleGeneration += 1;
  readyToken = null;
  isInteractive = false;
  widgetState = "idle";
  warmInFlight = false;
  settlePendingExecution(undefined);
  removeWidgetInstance();
  if (ownsHostElement && hostElement?.parentNode) {
    hostElement.parentNode.removeChild(hostElement);
  }
  hostElement = null;
  ownsHostElement = false;
}
