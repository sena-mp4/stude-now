"use client";

import { CheckCircle2, Download, HelpCircle, Sparkles, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PLANS, SOFT_WALL_SUMMARY, TRIAL_DAYS } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import { DEMO_QUESTIONS } from "@/domain/demo-bank";
import { getEntitlements } from "@/domain/trial";
import {
  clearLocalState,
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type LocalAppState,
  type RemoteProfileCache,
} from "@/services/local-store";
import { subscribeToWebPush } from "@/services/push";
import { getSupabaseBrowser } from "@/services/supabase-browser";
import { AppShell } from "@/ui/AppShell";
import { OnboardingModal } from "@/ui/OnboardingModal";
import { SketchBellIcon } from "@/ui/SketchIcons";
import { StreakBadge } from "@/ui/StreakBadge";

const MS_PER_DAY = 86_400_000;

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

function formatDatePtBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

export default function ContaPage() {
  const [state, setState] = useState<LocalAppState | null>(null);
  const [remoteProfile, setRemoteProfile] = useState<RemoteProfileCache | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [trickIndex, setTrickIndex] = useState(0);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const [showDeletePrivacy, setShowDeletePrivacy] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [needsLoginForPix, setNeedsLoginForPix] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  const hydrateRemoteProfile = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) return;
      setUserEmail(user.email ?? null);

      const { data: profile } = await supabase
        .from("profiles")
        .select("plan, trial_ends_at, plan_ends_at, credits_used")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        const nextProfile: RemoteProfileCache = {
          plan: String(profile.plan ?? "trial"),
          trialEndsAt: String(profile.trial_ends_at ?? new Date().toISOString()),
          planEndsAt: profile.plan_ends_at ? String(profile.plan_ends_at) : null,
          creditsUsed: Number(profile.credits_used ?? 0),
        };
        setRemoteProfile(nextProfile);
        const current = loadLocalState();
        saveLocalState({ ...current, remoteProfile: nextProfile });
        setState((prev) => (prev ? { ...prev, remoteProfile: nextProfile } : prev));
      }
    } catch {
      // Keep local state offline-first
    }
  }, []);

  useEffect(() => {
    const loaded = loadLocalState();
    setState(loaded);
    if (loaded.remoteProfile) {
      setRemoteProfile(loaded.remoteProfile);
    }
    setTrickIndex(new Date().getDate() % STUDY_TRICKS.length);

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const checkoutParam = params.get("checkout");
      if (checkoutParam === "pago") {
        setCheckoutNotice(
          "Retorno do pagamento recebido. Assim que o Pix compensar, seu plano aparece ativo abaixo.",
        );
      } else if (checkoutParam === "cancelado") {
        setCheckoutNotice("Checkout Pix cancelado. Seus materiais seguem salvos.");
      }
    }

    void hydrateRemoteProfile();
  }, [hydrateRemoteProfile]);

  const activeProfile = remoteProfile ?? state?.remoteProfile ?? null;

  const planSummary = useMemo(() => {
    if (activeProfile) {
      const trialEndMs = new Date(activeProfile.trialEndsAt).getTime();
      const derivedTrialStart = Number.isNaN(trialEndMs)
        ? state?.trialStartedAt ?? new Date().toISOString()
        : new Date(trialEndMs - TRIAL_DAYS * MS_PER_DAY).toISOString();

      const entitlements = getEntitlements({
        plan: activeProfile.plan,
        trialStartedAt: derivedTrialStart,
        planEndsAt: activeProfile.planEndsAt,
        creditsUsed: activeProfile.creditsUsed,
      });

      if (entitlements.phase === "paid" && activeProfile.planEndsAt) {
        const matched = PLANS.find((p) => p.id === activeProfile.plan);
        return {
          phase: "paid" as const,
          activePlanId: activeProfile.plan,
          label: `Plano ${matched?.name ?? activeProfile.plan} ativo`,
          detail: `Válido até ${formatDatePtBr(activeProfile.planEndsAt)}.`,
        };
      }

      if (entitlements.phase === "trial") {
        const daysLeft = Math.max(1, TRIAL_DAYS - entitlements.day + 1);
        return {
          phase: "trial" as const,
          activePlanId: null,
          label: "Período gratuito liberado",
          detail: `${daysLeft} ${daysLeft === 1 ? "dia restante" : "dias restantes"} com tudo aberto.`,
        };
      }

      return {
        phase: "soft_wall" as const,
        activePlanId: null,
        label: "Modo gratuito",
        detail: "1 novo material por semana. Seus materiais antigos seguem salvos.",
      };
    }

    if (state) {
      const entitlements = getEntitlements({ trialStartedAt: state.trialStartedAt });
      if (entitlements.phase === "trial") {
        const daysLeft = Math.max(1, TRIAL_DAYS - entitlements.day + 1);
        return {
          phase: "trial" as const,
          activePlanId: null,
          label: "Período gratuito liberado",
          detail: `${daysLeft} ${daysLeft === 1 ? "dia restante" : "dias restantes"} neste aparelho.`,
        };
      }
      return {
        phase: "soft_wall" as const,
        activePlanId: null,
        label: "Modo gratuito",
        detail: "1 novo material por semana. Seus materiais antigos seguem salvos.",
      };
    }

    return null;
  }, [activeProfile, state]);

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
    a.download = `studenow-anki-${base.selectedArea}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleEnablePush() {
    const res = await subscribeToWebPush();
    setPushMessage(res.message);
  }

  async function handleGoogleLogin() {
    setCheckoutError(null);
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setCheckoutError("Login com Google indisponível no modo demonstração local.");
      return;
    }

    setLoginLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=/conta`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        setCheckoutError("Não foi possível iniciar o login com Google.");
      }
    } catch {
      setCheckoutError("Erro ao conectar ao serviço de login.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleSubscribePix(planId: (typeof PLANS)[number]["id"]) {
    setCheckoutError(null);
    setCheckoutNotice(null);
    setNeedsLoginForPix(false);
    setLoadingPlanId(planId);

    try {
      const response = await fetch("/api/checkout/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };

      if (response.ok && data.url) {
        window.location.href = data.url;
        return;
      }

      if (response.status === 401) {
        setNeedsLoginForPix(true);
        setCheckoutError(data.error || "Entre com Google para assinar um plano via Pix.");
        return;
      }

      setCheckoutError(
        data.error || "Não foi possível gerar a cobrança Pix agora. Tente novamente.",
      );
    } catch {
      setCheckoutError("Sem conexão para gerar a cobrança Pix agora.");
    } finally {
      setLoadingPlanId(null);
    }
  }

  async function handleDeleteAccount() {
    setDeleteStatus(null);
    clearLocalState();
    setState(createDefaultState());
    setRemoteProfile(null);
    setUserEmail(null);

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
        {/* Top Student Profile & Study Tricks */}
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

        {/* Actions: Reminder, Anki Export, Quick Tour */}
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

        {/* Plans: Strictly Lowest -> Highest Price, Plain Student Copy */}
        <section className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">Planos</h2>
              <p className="text-xs text-[var(--ink-muted)]">{SOFT_WALL_SUMMARY}</p>
            </div>

            {planSummary && (
              <div
                data-testid="account-plan-status"
                className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-right"
              >
                <p className="text-xs font-bold text-[var(--ink)]">{planSummary.label}</p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {planSummary.detail}
                  {userEmail ? ` · ${userEmail}` : ""}
                </p>
              </div>
            )}
          </div>

          {checkoutNotice && (
            <div
              data-testid="checkout-notice"
              className="flex items-start gap-2 rounded-2xl border-2 border-[var(--emerald)] bg-[var(--emerald-soft)] px-4 py-3 text-xs font-medium text-[var(--emerald-ink)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{checkoutNotice}</span>
            </div>
          )}

          {checkoutError && (
            <div
              data-testid="checkout-status"
              className="space-y-2.5 rounded-2xl border-2 border-[var(--coral)] bg-[var(--coral-soft)] px-4 py-3 text-xs font-medium text-[var(--ink)]"
            >
              <p>{checkoutError}</p>
              {needsLoginForPix && hasSupabase && (
                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={handleGoogleLogin}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--ink)] bg-[var(--ink)] px-4 text-xs font-bold text-[var(--paper)] disabled:opacity-50"
                >
                  {loginLoading ? "Conectando…" : "Entrar com Google"}
                </button>
              )}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {PLANS.map((plan) => {
              const isCurrentPlan = planSummary?.activePlanId === plan.id;
              const isLoading = loadingPlanId === plan.id;
              return (
                <div
                  key={plan.id}
                  data-testid={`plan-card-${plan.id}`}
                  className={`flex flex-col justify-between rounded-2xl border-2 p-4 ${
                    isCurrentPlan
                      ? "border-[var(--emerald)] bg-[var(--emerald-soft)]/35"
                      : "border-[var(--line)] bg-[var(--paper)]"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--ink)]">{plan.name}</h3>
                      {isCurrentPlan ? (
                        <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--emerald-ink)]">
                          Ativo
                        </span>
                      ) : (
                        plan.badge && (
                          <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--emerald-ink)]">
                            {plan.badge}
                          </span>
                        )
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

                  {plan.available ? (
                    <button
                      type="button"
                      disabled={loadingPlanId !== null}
                      onClick={() => handleSubscribePix(plan.id)}
                      data-testid={`plan-pix-${plan.id}`}
                      className="tactile-btn mt-4 min-h-[44px] w-full rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-3 text-xs font-bold text-white disabled:opacity-60"
                    >
                      {isLoading ? "Gerando Pix…" : "Assinar via Pix"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="mt-4 min-h-[44px] w-full cursor-not-allowed rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink-muted)]"
                    >
                      Em breve
                    </button>
                  )}
                </div>
              );
            })}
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
