"use client";

import { Bell, Download, ShieldAlert, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { PLANS, SOFT_WALL_SUMMARY } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import { DEMO_QUESTIONS } from "@/domain/demo-bank";
import { getEntitlements } from "@/domain/trial";
import {
  clearLocalState,
  createDefaultState,
  loadLocalState,
  type LocalAppState,
} from "@/services/local-store";
import { subscribeToWebPush } from "@/services/push";
import { getSupabaseBrowser } from "@/services/supabase-browser";
import { AppShell } from "@/ui/AppShell";

export default function ContaPage() {
  const [state, setState] = useState<LocalAppState | null>(null);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setState(loadLocalState());
  }, []);

  const entitlements = state
    ? getEntitlements({ trialStartedAt: state.trialStartedAt })
    : null;

  const trialProgressPercent = entitlements
    ? Math.min(100, Math.max(6, Math.round((entitlements.day / 17) * 100)))
    : 0;

  function handleExportAnki() {
    const base = state ?? createDefaultState();
    const list =
      base.questions.length > 0
        ? base.questions
        : DEMO_QUESTIONS.filter((q) => q.area === base.selectedArea);
    const csv = toAnkiCsv(list);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `caderno-anki-${base.selectedArea}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleEnablePush() {
    const res = await subscribeToWebPush();
    setPushMessage(res.message);
  }

  async function handleDeleteAccount() {
    setDeleteStatus(null);
    clearLocalState();
    setState(createDefaultState());

    const supabase = getSupabaseBrowser();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const res = await fetch("/api/account/delete", { method: "POST" });
        if (!res.ok) {
          setDeleteStatus("Dados locais apagados. Falha ao excluir no servidor.");
          setConfirmDelete(false);
          return;
        }
        await supabase.auth.signOut();
      }
    }

    setConfirmDelete(false);
    setDeleteStatus("Conta e materiais locais excluídos com sucesso (LGPD).");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
          <h1 className="font-serif text-3xl tracking-tight text-[var(--ink)]">
            Conta, exportação e privacidade
          </h1>

          {entitlements && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-[var(--ink-muted)]">Status atual</span>
                <strong className="text-[var(--ink)]">
                  {entitlements.phase === "trial"
                    ? `Trial Reverso · Dia ${entitlements.day} de 17`
                    : entitlements.phase === "paid"
                      ? "Plano ativo"
                      : `Soft Wall · Dia ${entitlements.day}`}
                </strong>
              </div>
              {entitlements.phase === "trial" && (
                <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--line)] bg-[var(--paper)]">
                  <div
                    className="h-full rounded-full bg-[var(--sage)] transition-all"
                    style={{ width: `${trialProgressPercent}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </header>

        <section className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportAnki}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-soft)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar para o Anki (CSV)
          </button>

          <button
            type="button"
            onClick={handleEnablePush}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-soft)]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            Ativar lembretes Web Push
          </button>
        </section>

        {pushMessage && (
          <p className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            {pushMessage}
          </p>
        )}

        <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
          <div className="space-y-1">
            <h2 className="font-serif text-xl text-[var(--ink)]">Planos Pix (Bloco II)</h2>
            <p className="text-xs text-[var(--ink-muted)]">{SOFT_WALL_SUMMARY}</p>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  plan.highlight
                    ? "border-[var(--sage)] bg-[var(--sage-soft)]"
                    : "border-[var(--line)] bg-[var(--paper)]"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--ink)]">{plan.name}</h3>
                    {plan.badge && (
                      <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-2xl text-[var(--ink)]">{plan.priceLabel}</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {plan.cadenceLabel}
                    {plan.monthlyEquivalent ? ` · ${plan.monthlyEquivalent}` : ""}
                  </p>
                  <ul className="space-y-1 pt-1 text-xs text-[var(--ink)]">
                    {plan.features.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled
                  className="mt-4 min-h-[44px] w-full cursor-not-allowed rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-muted)]"
                >
                  Pix em breve
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-[var(--terracotta)] bg-[var(--terracotta-soft)] p-5">
          <div className="flex items-start gap-2 text-xs text-[var(--ink)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--terracotta)]" aria-hidden="true" />
            <p>
              Privacidade (LGPD): não envie dados pessoais reais de pacientes ou terceiros. Você
              pode excluir sua conta e todos os materiais salvos a qualquer momento.
            </p>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--terracotta)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--terracotta)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Excluir conta e materiais
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="min-h-[44px] rounded-xl bg-[var(--terracotta)] px-4 text-xs font-medium text-white"
              >
                Confirmar exclusão definitiva
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-xs text-[var(--ink)]"
              >
                Cancelar
              </button>
            </div>
          )}

          {deleteStatus && <p className="text-xs font-medium text-[var(--ink)]">{deleteStatus}</p>}
        </section>
      </div>
    </AppShell>
  );
}
