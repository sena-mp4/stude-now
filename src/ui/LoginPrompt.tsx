"use client";

import { useState } from "react";
import { getSupabaseBrowser } from "@/services/supabase-browser";

interface LoginPromptProps {
  onDismiss: () => void;
}

export function LoginPrompt({ onDismiss }: LoginPromptProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  async function handleGoogleLogin() {
    setError(null);
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthError) {
        setError("Não foi possível iniciar o login com Google.");
      }
    } catch {
      setError("Erro ao conectar ao serviço de login.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="rounded-2xl border border-[var(--sage)] bg-[var(--sage-soft)] p-4"
      data-testid="login-prompt"
    >
      <p className="text-sm font-medium text-[var(--ink)]">
        Primeiro acerto salvo! Quer guardar sua sequência entre dispositivos?
      </p>

      {hasSupabase ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="min-h-[44px] rounded-xl bg-[var(--ink)] px-4 py-2 text-sm font-medium text-[var(--paper)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "Conectando…" : "Entrar com Google"}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            Continuar agora
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--ink-muted)]">
            Login indisponível no modo demonstração · continuar local
          </p>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)]"
          >
            Continuar local
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-[var(--terracotta)]">{error}</p>}
    </div>
  );
}
