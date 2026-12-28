"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/context";
import { getSupabaseBrowser } from "@/services/supabase-browser";

interface LoginPromptProps {
  onDismiss: () => void;
}

export function LoginPrompt({ onDismiss }: LoginPromptProps) {
  const { t } = useI18n();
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
        setError(t.common.googleLoginError);
      }
    } catch {
      setError(t.common.googleConnectError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="animate-drawer-up rounded-2xl border-2 border-[var(--emerald)] bg-[var(--emerald-soft)] p-4"
      data-testid="login-prompt"
    >
      <p className="text-sm font-bold text-[var(--ink)]">{t.quiz.loginPromptTitle}</p>

      {hasSupabase ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="tactile-btn min-h-[44px] rounded-xl border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-sm font-bold text-[var(--paper)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? t.common.googleConnecting : t.common.googleLogin}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            {t.quiz.continueNow}
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {t.quiz.loginDemoUnavailable}
          </p>
          <button
            type="button"
            onClick={onDismiss}
            className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {t.quiz.continueLocal}
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-xs font-semibold text-[var(--coral-ink)]">{error}</p>}
    </div>
  );
}
