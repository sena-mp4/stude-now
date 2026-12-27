"use client";

import { Download, HelpCircle, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { PLANS, SOFT_WALL_SUMMARY } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import { DEMO_QUESTIONS } from "@/domain/demo-bank";
import {
  clearLocalState,
  createDefaultState,
  loadLocalState,
  type LocalAppState,
} from "@/services/local-store";
import { subscribeToWebPush } from "@/services/push";
import { getSupabaseBrowser } from "@/services/supabase-browser";
import { AppShell } from "@/ui/AppShell";
import { OnboardingModal } from "@/ui/OnboardingModal";
import { SketchBellIcon } from "@/ui/SketchIcons";
import { StreakBadge } from "@/ui/StreakBadge";

const STUDY_TRICKS = [
  {
    title: "Truque dos 2 minutos",
    body: "Responder 5 questões logo depois da aula fixa até o dobro do conteúdo comparado a reler o caderno na véspera.",
  },
  {
    title: "Errar cedo ajuda",
    body: "Quando você erra uma alternativa e lê o trecho exato da fonte, seu cérebro marca aquele ponto com mais força na próxima revisão.",
  },
  {
    title: "Pequenas pausas",
    body: "Estudar um pouco todo dia cansa menos e rende mais do que virar a noite antes da P1.",
  },
] as const;

export default function ContaPage() {
  const [state, setState] = useState<LocalAppState | null>(null);
  const [trickIndex, setTrickIndex] = useState(0);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const [showDeletePrivacy, setShowDeletePrivacy] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    setState(loadLocalState());
    setTrickIndex(new Date().getDate() % STUDY_TRICKS.length);
  }, []);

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
    a.download = `rascunho-anki-${base.selectedArea}.csv`;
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
          setDeleteStatus("Dados locais apagados. Não foi possível excluir no servidor.");
          setShowDeletePrivacy(false);
          return;
        }
        await supabase.auth.signOut();
      }
    }

    setShowDeletePrivacy(false);
    setDeleteStatus("Sua conta e seus materiais foram excluídos.");
  }

  const trick = STUDY_TRICKS[trickIndex];
  const answeredToday = state?.answeredToday.count ?? 0;
  const savedQuestions = state?.questions.length ?? 0;

  return (
    <AppShell>
      {showOnboarding && (
        <OnboardingModal
          forceOpen
          onCloseExternal={() => setShowOnboarding(false)}
        />
      )}

      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Top Student Profile & Study Tricks (NOT prices!) */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
            <StreakBadge
              count={state?.streak.count ?? 0}
              freezeAvailable={state?.streak.freezeAvailable ?? true}
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-3.5 text-center">
                <p className="font-mono text-2xl font-bold text-[var(--ink)]">{answeredToday}</p>
                <p className="text-xs font-medium text-[var(--ink-muted)]">feitas hoje</p>
              </div>
              <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-3.5 text-center">
                <p className="font-mono text-2xl font-bold text-[var(--ink)]">{savedQuestions}</p>
                <p className="text-xs font-medium text-[var(--ink-muted)]">do seu material</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-[var(--plum)] bg-[var(--plum-soft)] p-5 shadow-[var(--shadow-card)]">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-bold text-[var(--plum-ink)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {trick.title}
              </span>
              <p className="font-serif text-lg leading-snug text-[var(--ink)]">
                {trick.body}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setTrickIndex((i) => (i + 1) % STUDY_TRICKS.length)}
              className="tactile-btn min-h-[44px] self-start rounded-xl border-[var(--plum)] border-b-[var(--plum-dark)] bg-[var(--surface)] px-3.5 text-xs font-bold text-[var(--plum-ink)]"
            >
              Outro truque
            </button>
          </div>
        </section>

        {/* Actions: Cute Bell Reminder, Anki Export, Quick Tour */}
        <section className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleEnablePush}
            className="tactile-btn flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl border-[var(--amber)] border-b-[var(--amber-dark)] bg-[var(--amber-soft)] px-4 py-3 text-sm font-bold text-[var(--ink)]"
          >
            <SketchBellIcon className="h-6 w-6 shrink-0" />
            <span>Lembretes</span>
          </button>

          <button
            type="button"
            onClick={handleExportAnki}
            className="tactile-btn flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-bold text-[var(--ink)]"
          >
            <Download className="h-5 w-5 text-[var(--cobalt)]" aria-hidden="true" />
            <span>Exportar Anki</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className="tactile-btn flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-bold text-[var(--ink)]"
          >
            <HelpCircle className="h-5 w-5 text-[var(--emerald-ink)]" aria-hidden="true" />
            <span>Ver guia rápido</span>
          </button>
        </section>

        {pushMessage && (
          <p className="rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-xs font-medium text-[var(--ink-soft)]">
            {pushMessage}
          </p>
        )}

        {/* Plans: Strictly Lowest -> Highest Price, Student-Friendly Copy */}
        <section className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">Planos</h2>
            <p className="text-xs text-[var(--ink-muted)]">{SOFT_WALL_SUMMARY}</p>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[var(--ink)]">{plan.name}</h3>
                    {plan.badge && (
                      <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--emerald-ink)]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-3xl font-bold text-[var(--ink)]">
                    {plan.priceLabel}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {plan.cadenceLabel}
                    {plan.monthlyEquivalent ? ` · ${plan.monthlyEquivalent}` : ""}
                  </p>
                  <ul className="space-y-1 pt-1.5 text-xs text-[var(--ink-soft)]">
                    {plan.features.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled
                  className="mt-4 min-h-[44px] w-full cursor-not-allowed rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink-muted)]"
                >
                  Em breve
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Quiet Delete Account trigger — expands privacy details ONLY when clicked */}
        <section className="space-y-3 pt-2 text-center">
          {!showDeletePrivacy ? (
            <button
              type="button"
              onClick={() => setShowDeletePrivacy(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-4 hover:text-[var(--coral-ink)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Exclua sua conta
            </button>
          ) : (
            <div className="mx-auto max-w-lg space-y-3 rounded-3xl border-2 border-[var(--coral)] bg-[var(--coral-soft)] p-5 text-left">
              <p className="text-sm font-bold text-[var(--ink)]">
                Privacidade e exclusão (LGPD)
              </p>
              <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                Não envie dados pessoais reais de pacientes ou terceiros nos seus materiais. Ao
                confirmar abaixo, apagamos sua conta, seu histórico de revisão e todos os
                materiais salvos neste aparelho e no servidor.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--coral-dark)] bg-[var(--coral)] px-4 text-xs font-bold text-white"
                >
                  Confirmar exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeletePrivacy(false)}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)]"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {deleteStatus && (
            <p className="text-xs font-semibold text-[var(--ink)]">{deleteStatus}</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
