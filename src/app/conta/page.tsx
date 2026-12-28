"use client";

import {
  CheckCircle2,
  CreditCard,
  Download,
  FileJson,
  FileText,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PLANS, TRIAL_DAYS } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import { computeLevel } from "@/domain/gamification";
import { getEntitlements } from "@/domain/trial";
import { useI18n } from "@/i18n/context";
import { getLocalizedDemoQuestions } from "@/i18n/demo-bank";
import {
  clearLocalState,
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type LocalAppState,
  type RemoteProfileCache,
} from "@/services/local-store";
import { subscribeToWebPush } from "@/services/push";
import { playSfx } from "@/services/sfx";
import { getSupabaseBrowser } from "@/services/supabase-browser";
import { AppShell } from "@/ui/AppShell";
import { LanguageSelector } from "@/ui/LanguageSelector";
import { OnboardingModal } from "@/ui/OnboardingModal";
import { SketchBellIcon } from "@/ui/SketchIcons";
import { StreakBadge } from "@/ui/StreakBadge";

const MS_PER_DAY = 86_400_000;
const DAILY_GOAL_OPTIONS = [5, 10, 15] as const;

interface CheckoutProviders {
  pix: boolean;
  stripe: boolean;
  polar: boolean;
}

export default function ContaPage() {
  const { locale, t, tr, formatDate } = useI18n();
  const [state, setState] = useState<LocalAppState | null>(null);
  const [remoteProfile, setRemoteProfile] = useState<RemoteProfileCache | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [trickIndex, setTrickIndex] = useState(0);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const [exportJsonMessage, setExportJsonMessage] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [showDeletePrivacy, setShowDeletePrivacy] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [loadingPlanKey, setLoadingPlanKey] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [needsLoginForCheckout, setNeedsLoginForCheckout] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [providers, setProviders] = useState<CheckoutProviders>({
    pix: true,
    stripe: false,
    polar: false,
  });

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
    setTrickIndex(new Date().getDate() % t.account.tricks.length);

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const checkoutParam = params.get("checkout");
      if (checkoutParam === "pago") {
        setCheckoutNotice(t.account.checkoutPaidNotice);
      } else if (checkoutParam === "cancelado") {
        setCheckoutNotice(t.account.checkoutCanceledNotice);
      }
    }

    fetch("/api/checkout/providers")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<CheckoutProviders> | null) => {
        if (data && typeof data === "object") {
          setProviders({
            pix: Boolean(data.pix),
            stripe: Boolean(data.stripe),
            polar: Boolean(data.polar),
          });
        }
      })
      .catch(() => {});

    void hydrateRemoteProfile();
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      setPushSubscribed(true);
    }
  }, [hydrateRemoteProfile, t.account.checkoutCanceledNotice, t.account.checkoutPaidNotice, t.account.tricks.length]);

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
        const localizedPlanName =
          t.account.plans[activeProfile.plan as keyof typeof t.account.plans]?.name ??
          PLANS.find((p) => p.id === activeProfile.plan)?.name ??
          activeProfile.plan;
        return {
          phase: "paid" as const,
          activePlanId: activeProfile.plan,
          label: tr(t.account.planActiveTitle, { name: localizedPlanName }),
          detail: tr(t.account.validUntil, { date: formatDate(activeProfile.planEndsAt) }),
        };
      }

      if (entitlements.phase === "trial") {
        const daysLeft = Math.max(1, TRIAL_DAYS - entitlements.day + 1);
        const dayWord =
          daysLeft === 1 ? t.common.streakDaySingular : t.common.streakDayPlural;
        return {
          phase: "trial" as const,
          activePlanId: null,
          label: t.account.trialOpenLabel,
          detail: tr(t.account.trialDaysLeftAccount, { days: daysLeft, dayWord }),
        };
      }

      return {
        phase: "soft_wall" as const,
        activePlanId: null,
        label: t.account.freeModeLabel,
        detail: t.account.freeModeDetail,
      };
    }

    if (state) {
      const entitlements = getEntitlements({ trialStartedAt: state.trialStartedAt });
      if (entitlements.phase === "trial") {
        const daysLeft = Math.max(1, TRIAL_DAYS - entitlements.day + 1);
        const dayWord =
          daysLeft === 1 ? t.common.streakDaySingular : t.common.streakDayPlural;
        return {
          phase: "trial" as const,
          activePlanId: null,
          label: t.account.trialOpenLabel,
          detail: tr(t.account.trialDaysLeftDevice, { days: daysLeft, dayWord }),
        };
      }
      return {
        phase: "soft_wall" as const,
        activePlanId: null,
        label: t.account.freeModeLabel,
        detail: t.account.freeModeDetail,
      };
    }

    return null;
  }, [activeProfile, formatDate, state, t, tr]);

  function handleExportAnki() {
    playSfx("tap", state?.soundEnabled ?? true);
    const base = state ?? createDefaultState();
    const list =
      base.questions.length > 0
        ? base.questions
        : getLocalizedDemoQuestions(base.selectedArea, locale);
    const csv = toAnkiCsv(list);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `studenow-anki-${base.selectedArea}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportJson() {
    playSfx("tap", state?.soundEnabled ?? true);
    const localSnapshot = loadLocalState();
    const payload = {
      exportedAt: new Date().toISOString(),
      app: "stude.now",
      userEmail,
      remoteProfile: activeProfile,
      localState: localSnapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "studenow-dados-lgpd.json";
    a.click();
    URL.revokeObjectURL(url);
    setExportJsonMessage(t.account.exportJsonDone);
  }

  async function handleEnablePush() {
    playSfx("tap", state?.soundEnabled ?? true);
    const res = await subscribeToWebPush();
    if (res.code === "subscribed") {
      setPushSubscribed(true);
    }
    const pushByCode: Record<typeof res.code, string> = {
      vapid_missing: t.account.pushUnavailable,
      unsupported: t.account.pushUnsupported,
      permission_denied: t.account.pushDenied,
      subscribed: t.account.pushSubscribed,
      error: t.account.pushError,
    };
    setPushMessage(pushByCode[res.code] || res.message);
  }

  function handleToggleSound() {
    const current = state ?? loadLocalState();
    const nextSound = !current.soundEnabled;
    const nextState = { ...current, soundEnabled: nextSound };
    setState(nextState);
    saveLocalState(nextState);
    if (nextSound) {
      playSfx("tap", true);
    }
  }

  function handleDailyGoalChange(goal: number) {
    const current = state ?? loadLocalState();
    playSfx("tap", current.soundEnabled);
    const nextState = { ...current, dailyGoal: goal };
    setState(nextState);
    saveLocalState(nextState);
  }

  async function handleGoogleLogin() {
    setCheckoutError(null);
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setCheckoutError(t.common.googleDemoUnavailable);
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
        setCheckoutError(t.common.googleLoginError);
      }
    } catch {
      setCheckoutError(t.common.googleConnectError);
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleSubscribePix(planId: (typeof PLANS)[number]["id"]) {
    playSfx("tap", state?.soundEnabled ?? true);
    setCheckoutError(null);
    setCheckoutNotice(null);
    setNeedsLoginForCheckout(false);
    setLoadingPlanKey(`pix:${planId}`);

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
        setNeedsLoginForCheckout(true);
        setCheckoutError(data.error || t.account.checkoutLoginRequired);
        return;
      }

      setCheckoutError(data.error || t.account.checkoutErrorDefault);
    } catch {
      setCheckoutError(t.account.checkoutOfflineError);
    } finally {
      setLoadingPlanKey(null);
    }
  }

  async function handleSubscribeGlobal(planId: (typeof PLANS)[number]["id"]) {
    playSfx("tap", state?.soundEnabled ?? true);
    setCheckoutError(null);
    setCheckoutNotice(null);
    setNeedsLoginForCheckout(false);
    setLoadingPlanKey(`global:${planId}`);

    const chosenProvider = providers.polar && !providers.stripe ? "polar" : "stripe";

    try {
      const response = await fetch("/api/checkout/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, provider: chosenProvider, locale }),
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
        setNeedsLoginForCheckout(true);
        setCheckoutError(data.error || t.account.checkoutLoginRequired);
        return;
      }

      setCheckoutError(data.error || t.account.checkoutErrorDefault);
    } catch {
      setCheckoutError(t.account.checkoutOfflineError);
    } finally {
      setLoadingPlanKey(null);
    }
  }

  async function handleDeleteAccount() {
    setDeleteStatus(null);

    const supabase = getSupabaseBrowser();
    if (supabase) {
      let hasUser = false;
      try {
        const { data } = await supabase.auth.getUser();
        hasUser = Boolean(data.user);
        if (hasUser) {
          const res = await fetch("/api/account/delete", { method: "POST" });
          if (!res.ok) {
            setDeleteStatus(t.account.deleteServerError);
            setShowDeletePrivacy(false);
            return;
          }
        }
      } catch {
        setDeleteStatus(t.account.deleteServerError);
        setShowDeletePrivacy(false);
        return;
      }
      if (hasUser) {
        await supabase.auth.signOut().catch(() => {});
      }
    }

    clearLocalState();
    setState(createDefaultState());
    setRemoteProfile(null);
    setUserEmail(null);
    setShowDeletePrivacy(false);
    setDeleteStatus(t.account.deleteSuccess);
  }

  const trick = t.account.tricks[trickIndex] ?? t.account.tricks[0];
  const answeredToday = state?.answeredToday.count ?? 0;
  const savedQuestions = state?.questions.length ?? 0;
  const xpTotal = state?.xp ?? 0;
  const levelInfo = computeLevel(xpTotal);
  const soundEnabled = state?.soundEnabled ?? true;
  const dailyGoal = state?.dailyGoal ?? 5;
  const isPtBr = locale === "pt-BR";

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

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-3 text-center">
                <p className="font-mono text-xl font-extrabold text-[var(--ink)]">{answeredToday}</p>
                <p className="text-[11px] font-bold text-[var(--ink-muted)]">
                  {t.account.doneToday}
                </p>
              </div>
              <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-3 text-center">
                <p className="font-mono text-xl font-extrabold text-[var(--ink)]">{savedQuestions}</p>
                <p className="text-[11px] font-bold text-[var(--ink-muted)]">
                  {t.account.fromYourMaterial}
                </p>
              </div>
              <div className="rounded-2xl border-2 border-[var(--amber)] bg-[var(--amber-soft)]/70 p-3 text-center">
                <p className="inline-flex items-center justify-center gap-1 font-mono text-xl font-extrabold text-[var(--amber-ink)]">
                  <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {xpTotal}
                </p>
                <p className="text-[11px] font-bold text-[var(--amber-ink)]">
                  {tr(t.common.levelLabel, { level: levelInfo.level })}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-[var(--plum)] bg-[var(--plum-soft)] p-5 shadow-[var(--shadow-card)]">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-extrabold text-[var(--plum-ink)]">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {trick.title}
              </span>
              <p className="font-serif text-lg leading-snug text-[var(--ink)]">
                {trick.body}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                playSfx("tap", soundEnabled);
                setTrickIndex((i) => (i + 1) % t.account.tricks.length);
              }}
              className="tactile-btn min-h-[44px] self-start rounded-xl border-[var(--plum)] border-b-[var(--plum-dark)] bg-[var(--surface)] px-3.5 text-xs font-extrabold text-[var(--plum-ink)]"
            >
              {t.account.anotherTrick}
            </button>
          </div>
        </section>

        {/* Preferences: Language, Sound & Daily Goal */}
        <section className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-[var(--ink-muted)]">
                {t.common.languageLabel}
              </p>
              <LanguageSelector compact />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-[var(--ink-muted)]">
                {t.common.soundToggleAria}
              </p>
              <button
                type="button"
                onClick={handleToggleSound}
                data-testid="sound-toggle-btn"
                className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-extrabold text-[var(--ink)]"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                )}
                <span>{soundEnabled ? t.common.soundOn : t.common.soundOff}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--line)] pt-3">
            <p className="text-xs font-extrabold text-[var(--ink-muted)]">
              {t.account.dailyGoalLabel}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DAILY_GOAL_OPTIONS.map((goal) => {
                const active = dailyGoal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => handleDailyGoalChange(goal)}
                    data-testid={`daily-goal-${goal}`}
                    className={`tactile-btn min-h-[44px] rounded-xl px-2 text-xs font-extrabold ${
                      active
                        ? "border-[var(--cobalt-accent)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]"
                        : "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-soft)]"
                    }`}
                  >
                    {tr(t.account.dailyGoalOption, { count: goal })}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Actions: Reminder, Anki Export, Quick Tour */}
        <section className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleEnablePush}
            className="tactile-btn flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl border-[var(--amber)] border-b-[var(--amber-dark)] bg-[var(--amber-soft)] px-4 py-3 text-sm font-extrabold text-[var(--ink)]"
          >
            <SketchBellIcon className="h-6 w-6 shrink-0" />
            <span>{t.account.reminders}</span>
          </button>

          <button
            type="button"
            onClick={handleExportAnki}
            className="tactile-btn flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-extrabold text-[var(--ink)]"
          >
            <Download className="h-5 w-5 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
            <span>{t.account.exportAnki}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx("tap", soundEnabled);
              setShowOnboarding(true);
            }}
            className="tactile-btn flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-extrabold text-[var(--ink)]"
          >
            <HelpCircle className="h-5 w-5 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
            <span>{t.account.viewQuickGuide}</span>
          </button>
        </section>

        {pushMessage && (
          <p className="rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-xs font-semibold text-[var(--ink-soft)]">
            {pushMessage}
          </p>
        )}

        {/* Plans: Strictly Cheapest -> Most Expensive */}
        <section className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="text-2xl font-black text-[var(--ink)]">
                {t.account.plansHeading}
              </h2>
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {t.account.softWallSummary}
              </p>
              <p
                data-testid="legal-refund-notice"
                className="text-xs font-semibold text-[var(--emerald-ink)]"
              >
                {t.account.plansRefundNotice}
              </p>
            </div>

            {planSummary && (
              <div
                data-testid="account-plan-status"
                className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-right"
              >
                <p className="text-xs font-extrabold text-[var(--ink)]">{planSummary.label}</p>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {planSummary.detail}
                  {userEmail ? ` · ${userEmail}` : ""}
                </p>
              </div>
            )}
          </div>

          {checkoutNotice && (
            <div
              data-testid="checkout-notice"
              className="flex items-start gap-2 rounded-2xl border-2 border-[var(--emerald)] bg-[var(--emerald-soft)] px-4 py-3 text-xs font-semibold text-[var(--emerald-ink)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{checkoutNotice}</span>
            </div>
          )}

          {checkoutError && (
            <div
              data-testid="checkout-status"
              className="space-y-2.5 rounded-2xl border-2 border-[var(--coral)] bg-[var(--coral-soft)] px-4 py-3 text-xs font-semibold text-[var(--ink)]"
            >
              <p>{checkoutError}</p>
              {needsLoginForCheckout && hasSupabase && (
                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={handleGoogleLogin}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--ink)] bg-[var(--ink)] px-4 text-xs font-extrabold text-[var(--paper)] disabled:opacity-50"
                >
                  {loginLoading ? t.common.googleConnecting : t.common.googleLogin}
                </button>
              )}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {PLANS.map((plan) => {
              const localized = t.account.plans[plan.id];
              const isCurrentPlan = planSummary?.activePlanId === plan.id;
              const isLoadingPix = loadingPlanKey === `pix:${plan.id}`;
              const isLoadingGlobal = loadingPlanKey === `global:${plan.id}`;
              const priceText = isPtBr ? plan.priceLabel : plan.usdPriceLabel;
              const monthlyText = isPtBr
                ? localized.monthlyEquivalent
                : localized.usdMonthlyEquivalent;

              const pixButton = (
                <button
                  type="button"
                  disabled={loadingPlanKey !== null}
                  onClick={() => handleSubscribePix(plan.id)}
                  data-testid={`plan-pix-${plan.id}`}
                  className={
                    isPtBr
                      ? "tactile-btn min-h-[44px] w-full rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-3 text-xs font-extrabold text-white disabled:opacity-60"
                      : "tactile-btn min-h-[44px] w-full rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-extrabold text-[var(--ink)] disabled:opacity-60"
                  }
                >
                  {isLoadingPix
                    ? t.account.generatingPix
                    : isPtBr
                      ? t.account.subscribePix
                      : t.account.pixBrazilOption}
                </button>
              );

              const globalButton = (
                <button
                  type="button"
                  disabled={loadingPlanKey !== null}
                  onClick={() => handleSubscribeGlobal(plan.id)}
                  data-testid={`plan-global-${plan.id}`}
                  className={
                    isPtBr
                      ? "tactile-btn flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] px-3 text-xs font-extrabold text-[var(--cobalt-ink)] disabled:opacity-60"
                      : "tactile-btn flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-3 text-xs font-extrabold text-white disabled:opacity-60"
                  }
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isLoadingGlobal ? t.account.openingCheckout : t.account.payGlobalCard}
                  </span>
                </button>
              );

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
                      <h3 className="text-sm font-extrabold text-[var(--ink)]">
                        {localized.name}
                      </h3>
                      {isCurrentPlan ? (
                        <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--emerald-ink)]">
                          {t.common.active}
                        </span>
                      ) : (
                        localized.badge && (
                          <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--emerald-ink)]">
                            {localized.badge}
                          </span>
                        )
                      )}
                    </div>
                    <p className="font-serif text-3xl font-bold text-[var(--ink)]">
                      {priceText}
                    </p>
                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                      {localized.cadenceLabel}
                      {monthlyText ? ` · ${monthlyText}` : ""}
                    </p>
                    <ul className="space-y-1 pt-1.5 text-xs font-medium text-[var(--ink-soft)]">
                      {localized.features.map((f) => (
                        <li key={f}>• {f}</li>
                      ))}
                    </ul>
                  </div>

                  {plan.available ? (
                    <div className="mt-4 space-y-2">
                      {isPtBr ? (
                        <>
                          {pixButton}
                          {globalButton}
                        </>
                      ) : (
                        <>
                          {globalButton}
                          {pixButton}
                        </>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="mt-4 min-h-[44px] w-full cursor-not-allowed rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-extrabold text-[var(--ink-muted)]"
                    >
                      {t.common.comingSoon}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Privacy & Terms Card + JSON Portability */}
        <section
          data-testid="account-privacy-terms-card"
          className="space-y-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
              <span>{t.account.privacyTermsTitle}</span>
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
              {t.account.privacyTermsDesc}
            </p>
            <p className="font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
              {tr(t.account.storageSummaryActive, {
                materials: state?.materials.length ?? 0,
                push: pushSubscribed ? t.common.active : t.common.soundOff,
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/privacidade"
              data-testid="link-privacidade"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-xs font-extrabold text-[var(--ink)]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
              <span>{t.account.privacyLinkLabel}</span>
            </Link>

            <Link
              href="/termos"
              data-testid="link-termos"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-xs font-extrabold text-[var(--ink)]"
            >
              <FileText className="h-4 w-4 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
              <span>{t.account.termsLinkLabel}</span>
            </Link>

            <button
              type="button"
              onClick={handleExportJson}
              data-testid="export-json-btn"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] px-3.5 text-xs font-extrabold text-[var(--cobalt-ink)]"
            >
              <FileJson className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.account.exportJson}</span>
            </button>
          </div>

          {exportJsonMessage && (
            <p className="text-xs font-bold text-[var(--emerald-ink)]" data-testid="export-json-status">
              {exportJsonMessage}
            </p>
          )}
        </section>

        {/* Quiet Delete Account trigger — expands privacy details ONLY when clicked */}
        <section className="space-y-3 pt-2 text-center">
          {!showDeletePrivacy ? (
            <button
              type="button"
              onClick={() => setShowDeletePrivacy(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-[var(--ink-muted)] underline underline-offset-4 hover:text-[var(--coral-ink)]"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.account.deleteAccountTrigger}</span>
            </button>
          ) : (
            <div className="animate-drawer-up mx-auto max-w-lg space-y-3 rounded-3xl border-2 border-[var(--coral)] bg-[var(--coral-soft)] p-5 text-left">
              <p className="text-sm font-extrabold text-[var(--ink)]">
                {t.account.deletePrivacyTitle}
              </p>
              <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                {t.account.deletePrivacyBody}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--coral-dark)] bg-[var(--coral)] px-4 text-xs font-extrabold text-white"
                >
                  {t.account.confirmDelete}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeletePrivacy(false)}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-extrabold text-[var(--ink)]"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          )}

          {deleteStatus && (
            <p className="text-xs font-bold text-[var(--ink)]">{deleteStatus}</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
