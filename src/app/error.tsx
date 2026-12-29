"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AppErrorBoundary({ error, reset }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error("[stude-now] Route error boundary caught:", error);
  }, [error]);

  return (
    <main
      role="alert"
      className="flex min-h-[100svh] items-center justify-center bg-[var(--paper)] px-5 py-10 text-[var(--ink)]"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--coral-soft)] text-[var(--coral-ink)]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="font-serif text-2xl font-medium tracking-tight text-[var(--ink)]">
          Algo interrompeu esta tela
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">
          Seu progresso salvo localmente continua intacto. Tente recarregar esta
          etapa ou volte para o início.
        </p>

        {error?.digest ? (
          <p className="mt-3 font-mono text-xs text-[var(--ink-muted)]">
            Código: {error.digest}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--emerald)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--emerald-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--emerald)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Tentar novamente
          </button>

          <Link
            href="/"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--emerald)]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Voltar ao início
          </Link>
        </div>
      </div>
    </main>
  );
}
