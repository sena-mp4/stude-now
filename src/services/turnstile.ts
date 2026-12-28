import { readEnv } from "@/config/env";

const DEFAULT_ACTION = "generate";
const MAX_TOKEN_LENGTH = 2048;

function resolveExpectedHostnames(): Set<string> {
  const configured = readEnv("TURNSTILE_HOSTNAMES");
  if (configured) {
    return new Set(
      configured
        .split(",")
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean),
    );
  }
  const appUrl = readEnv("NEXT_PUBLIC_APP_URL");
  if (appUrl) {
    try {
      return new Set([new URL(appUrl).hostname.toLowerCase()]);
    } catch {
      return new Set();
    }
  }
  return new Set();
}

export async function verifyTurnstile(
  token: string | undefined,
  remoteIp?: string | null,
  expectedAction: string = DEFAULT_ACTION,
): Promise<{ ok: boolean; error?: string }> {
  const secret = readEnv("TURNSTILE_SECRET_KEY");
  if (!secret) {
    return { ok: true };
  }

  if (typeof token !== "string" || token.trim().length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, error: "Verificação de segurança ausente." };
  }

  const expectedHostnames = resolveExpectedHostnames();
  if (expectedHostnames.size === 0) {
    return { ok: false, error: "Configuração de segurança incompleta." };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
    });
    if (remoteIp) body.set("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });

    if (!res.ok) {
      return { ok: false, error: "Falha ao validar verificação de segurança." };
    }

    const data = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };
    const hostname = typeof data.hostname === "string" ? data.hostname.toLowerCase() : "";
    if (
      data.success !== true ||
      data.action !== expectedAction ||
      !expectedHostnames.has(hostname)
    ) {
      return { ok: false, error: "Verificação de segurança recusada." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Erro de rede na verificação de segurança." };
  }
}
