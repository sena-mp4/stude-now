import { readEnv } from "@/config/env";

export async function verifyTurnstile(
  token: string | undefined,
  remoteIp?: string | null,
): Promise<{ ok: boolean; error?: string }> {
  const secret = readEnv("TURNSTILE_SECRET_KEY");
  if (!secret) {
    return { ok: true };
  }

  if (!token || token.trim().length === 0) {
    return { ok: false, error: "Verificação de segurança ausente." };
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
      body,
    });

    if (!res.ok) {
      return { ok: false, error: "Falha ao validar verificação de segurança." };
    }

    const data = (await res.json()) as { success?: boolean };
    return data.success
      ? { ok: true }
      : { ok: false, error: "Verificação de segurança recusada." };
  } catch {
    return { ok: false, error: "Erro de rede na verificação de segurança." };
  }
}
