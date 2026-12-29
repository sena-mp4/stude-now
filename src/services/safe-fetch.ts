export type SafeFetchFailureKind =
  | "offline"
  | "timeout"
  | "captive_portal"
  | "network"
  | "invalid_json"
  | "http_error"
  | "aborted";

export type SafeFetchResult<T> =
  | { ok: true; status: number; data: T }
  | {
      ok: false;
      kind: SafeFetchFailureKind;
      status?: number;
      data?: Partial<T>;
      message?: string;
    };

export type SafeFetchOptions = RequestInit & {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

const DEFAULT_TIMEOUT_MS = 20_000;
const HTML_LEADING_PATTERN = /^<!doctype\s+html|^<html[\s>]/i;

export async function safeFetchJson<T = Record<string, unknown>>(
  url: string,
  init: SafeFetchOptions = {},
): Promise<SafeFetchResult<T>> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = fetch,
    signal: callerSignal,
    ...restInit
  } = init;

  if (callerSignal?.aborted) {
    return { ok: false, kind: "aborted" };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, kind: "offline" };
  }

  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => {
    controller.abort();
  };

  if (callerSignal) {
    callerSignal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const effectiveTimeout =
    typeof timeoutMs === "number" && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? timeoutMs
      : DEFAULT_TIMEOUT_MS;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, effectiveTimeout);

  try {
    const res = await fetchImpl(url, {
      ...restInit,
      signal: controller.signal,
    });

    const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
    const rawText = await res.text();
    const trimmed = rawText.trim();

    if (
      contentType.includes("text/html") ||
      HTML_LEADING_PATTERN.test(trimmed)
    ) {
      return { ok: false, kind: "captive_portal", status: res.status };
    }

    if (trimmed.length === 0) {
      if (res.ok) {
        return { ok: true, status: res.status, data: {} as T };
      }
      return { ok: false, kind: "http_error", status: res.status };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ok: false, kind: "invalid_json", status: res.status };
    }

    if (!res.ok) {
      const record =
        parsed && typeof parsed === "object"
          ? (parsed as Record<string, unknown>)
          : undefined;
      const errorMessage =
        typeof record?.error === "string" ? record.error : undefined;

      return {
        ok: false,
        kind: "http_error",
        status: res.status,
        data: parsed as Partial<T>,
        ...(errorMessage ? { message: errorMessage } : {}),
      };
    }

    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    if (timedOut) {
      return { ok: false, kind: "timeout" };
    }
    if (
      callerSignal?.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      return { ok: false, kind: "aborted" };
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { ok: false, kind: "offline" };
    }
    return {
      ok: false,
      kind: "network",
      message: err instanceof Error ? err.message : undefined,
    };
  } finally {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  }
}
