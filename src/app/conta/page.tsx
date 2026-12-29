"use client";

import {
  CheckCircle2,
  CreditCard,
  FileJson,
  FileText,
  HelpCircle,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PLANS, TRIAL_DAYS } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import {
  COMMITMENT_TARGETS,
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  clampDailyGoal,
  estimateDailyMinutes,
  type CommitmentTargetDays,
} from "@/domain/commitment";
import { computeLevel } from "@/domain/gamification";
import { DEFAULT_REMINDER_PREFS, type ReminderPrefs } from "@/domain/retention";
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
import { safeFetchJson } from "@/services/safe-fetch";
import { playSfx } from "@/services/sfx";
import { getSupabaseBrowser } from "@/services/supabase-browser";
import { AppShell } from "@/ui/AppShell";
import { LanguageSelector } from "@/ui/LanguageSelector";
import { OnboardingModal } from "@/ui/OnboardingModal";
import { PixelBellIcon, PixelBoltIcon, PixelDownloadIcon } from "@/ui/PixelIcons";
import { Stepper } from "@/ui/Stepper";
import { StreakBadge } from "@/ui/StreakBadge";
import { showToast } from "@/ui/Toast";

const MS_PER_DAY = 86_400_000;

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
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const [exportJsonMessage, setExportJsonMessage] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [showDeletePrivacy, setShowDeletePrivacy] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [loadingPlanKey, setLoadingPlanKey] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutParam, setCheckoutParam] = useState<string | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [needsLoginForCheckout, setNeedsLoginForCheckout] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const checkoutLockRef = useRef(false);
  const deleteLockRef = useRef(false);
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

    if (typeof window !== "undefined") {
      setIsOffline(navigator.onLine === false);
      const params = new URLSearchParams(window.location.search);
      const cp = params.get("checkout");
      setCheckoutParam(cp);
      if (cp === "pago") {
        setCheckoutNotice(t.account.checkoutPaidNotice);
      } else if (cp === "cancelado") {
        setCheckoutNotice(t.account.checkoutCanceledNotice);
      }
    }

    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    safeFetchJson<Partial<CheckoutProviders>>("/api/checkout/providers", {
      timeoutMs: 10_000,
    }).then((res) => {
      if (res.ok && res.data && typeof res.data === "object") {
        setProviders({
          pix: Boolean(res.data.pix),
          stripe: Boolean(res.data.stripe),
          polar: Boolean(res.data.polar),
        });
      }
    });

    void hydrateRemoteProfile();
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      setPushSubscribed(true);
    }

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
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
    const clamped = clampDailyGoal(goal);
    playSfx("tap", current.soundEnabled);
    const nextState = { ...current, dailyGoal: clamped };
    setState(nextState);
    saveLocalState(nextState);
  }

  function handleCommitmentTargetChange(targetDays: CommitmentTargetDays) {
    const current = state ?? loadLocalState();
    playSfx("tap", current.soundEnabled);
    const nextState = {
      ...current,
      commitmentTargetDays: targetDays,
      commitmentSignedAt: current.commitmentSignedAt ?? new Date().toISOString(),
    };
    setState(nextState);
    saveLocalState(nextState);
    showToast({
      message: tr(t.commitment.toastSaved, {
        days: targetDays,
        goal: nextState.dailyGoal,
      }),
      tone: "success",
    });
  }

  function handleReminderPrefsChange(patch: Partial<ReminderPrefs>) {
    const current = state ?? loadLocalState();
    playSfx("tap", current.soundEnabled);
    const nextState: LocalAppState = {
      ...current,
      reminderPrefs: {
        ...DEFAULT_REMINDER_PREFS,
        ...current.reminderPrefs,
        ...patch,
      },
    };
    setState(nextState);
    saveLocalState(nextState);
  }

  async function handleVerifyPayment() {
    if (verifyingPayment) return;
    setVerifyingPayment(true);
    playSfx("tap", state?.soundEnabled ?? true);
    try {
      await hydrateRemoteProfile();
      const latest = loadLocalState().remoteProfile;
      if (latest && latest.plan !== "trial") {
        showToast({ message: t.resilience.paymentVerifiedToast, tone: "success" });
      } else {
        showToast({ message: t.resilience.paymentStillPending, tone: "warning" });
      }
    } finally {
      setVerifyingPayment(false);
    }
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
    if (checkoutLockRef.current) return;
    checkoutLockRef.current = true;
    playSfx("tap", state?.soundEnabled ?? true);
    setCheckoutError(null);
    setCheckoutNotice(null);
    setNeedsLoginForCheckout(false);
    setLoadingPlanKey(`pix:${planId}`);

    try {
      const result = await safeFetchJson<{ ok?: boolean; url?: string; error?: string }>(
        "/api/checkout/pix",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planId }),
          timeoutMs: 15_000,
        },
      );

      if (result.ok && result.data.url) {
        window.location.href = result.data.url;
        return;
      }

      if (!result.ok) {
        if (result.status === 401) {
          setNeedsLoginForCheckout(true);
          setCheckoutError(result.message || t.account.checkoutLoginRequired);
          return;
        }
        if (result.kind === "captive_portal") {
          setCheckoutError(t.resilience.captivePortalError);
          return;
        }
        if (result.kind === "timeout") {
          setCheckoutError(t.resilience.timeoutError);
          return;
        }
        if (result.kind === "offline") {
          setCheckoutError(t.account.checkoutOfflineError);
          return;
        }
        setCheckoutError(result.message || t.account.checkoutErrorDefault);
        return;
      }

      setCheckoutError(t.account.checkoutErrorDefault);
    } finally {
      checkoutLockRef.current = false;
      setLoadingPlanKey(null);
    }
  }

  async function handleSubscribeGlobal(planId: (typeof PLANS)[number]["id"]) {
    if (checkoutLockRef.current) return;
    checkoutLockRef.current = true;
    playSfx("tap", state?.soundEnabled ?? true);
    setCheckoutError(null);
    setCheckoutNotice(null);
    setNeedsLoginForCheckout(false);
    setLoadingPlanKey(`global:${planId}`);

    const chosenProvider = providers.polar && !providers.stripe ? "polar" : "stripe";

    try {
      const result = await safeFetchJson<{ ok?: boolean; url?: string; error?: string }>(
        "/api/checkout/global",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planId, provider: chosenProvider, locale }),
          timeoutMs: 15_000,
        },
      );

      if (result.ok && result.data.url) {
        window.location.href = result.data.url;
        return;
      }

      if (!result.ok) {
        if (result.status === 401) {
          setNeedsLoginForCheckout(true);
          setCheckoutError(result.message || t.account.checkoutLoginRequired);
          return;
        }
        if (result.kind === "captive_portal") {
          setCheckoutError(t.resilience.captivePortalError);
          return;
        }
        if (result.kind === "timeout") {
          setCheckoutError(t.resilience.timeoutError);
          return;
        }
        if (result.kind === "offline") {
          setCheckoutError(t.account.checkoutOfflineError);
          return;
        }
        setCheckoutError(result.message || t.account.checkoutErrorDefault);
        return;
      }

      setCheckoutError(t.account.checkoutErrorDefault);
    } finally {
      checkoutLockRef.current = false;
      setLoadingPlanKey(null);
    }
  }

  async function handleDeleteAccount() {
    if (deleteLockRef.current) return;
    deleteLockRef.current = true;
    setDeleteStatus(null);

    try {
      const supabase = getSupabaseBrowser();
      if (supabase) {
        let hasUser = false;
        try {
          const { data } = await supabase.auth.getUser();
          hasUser = Boolean(data.user);
          if (hasUser) {
            const res = await safeFetchJson("/api/account/delete", {
              method: "POST",
              timeoutMs: 15_000,
            });
            if (!res.ok) {
              setDeleteStatus(
                res.kind === "captive_portal"
                  ? t.resilience.captivePortalError
                  : res.kind === "timeout"
                    ? t.resilience.timeoutError
                    : t.account.deleteServerError,
              );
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
    } finally {
      deleteLockRef.current = false;
    }
  }

  const answeredToday = state?.answeredToday.count ?? 0;
  const savedQuestions = state?.questions.length ?? 0;
  const xpTotal = state?.xp ?? 0;
  const levelInfo = computeLevel(xpTotal);
  const soundEnabled = state?.soundEnabled ?? true;
  const dailyGoal = state?.dailyGoal ?? 5;
  const commitmentTargetDays = state?.commitmentTargetDays ?? 7;
  const isPtBr = locale === "pt-BR";
  const showCheckoutVerifyCard =
    (checkoutParam === "pago" || checkoutParam === "pendente") &&
    (isOffline || !activeProfile || activeProfile.plan === "trial");

  return (
    <AppShell>
      {showOnboarding && (
        <OnboardingModal
          forceOpen
          onCloseExternal={() => setShowOnboarding(false)}
        />
      )}

      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Top Student Profile */}
        <section className="notebook-card space-y-4 rounded-2xl p-5">
          <StreakBadge
            count={state?.streak.count ?? 0}
            freezeAvailable={state?.streak.freezeAvailable ?? true}
          />

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-center">
              <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">{answeredToday}</p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {t.account.doneToday}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-center">
              <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">{savedQuestions}</p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {t.account.fromYourMaterial}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-center">
              <p className="inline-flex items-center justify-center gap-1.5 font-mono text-2xl font-medium tabular-nums text-[var(--amber-ink)]">
                <PixelBoltIcon className="h-4 w-4 shrink-0" />
                {xpTotal}
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {tr(t.common.levelLabel, { level: levelInfo.level })}
              </p>
            </div>
          </div>
        </section>

        {/* Preferences: Language, Sound & Daily Goal */}
        <section className="notebook-card space-y-4 rounded-2xl p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {t.common.languageLabel}
              </p>
              <LanguageSelector compact />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {t.common.soundToggleAria}
              </p>
              <button
                type="button"
                onClick={handleToggleSound}
                data-testid="sound-toggle-btn"
                className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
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

          <div className="space-y-3 border-t border-[var(--line)] pt-3">
            <Stepper
              label={t.account.dailyGoalLabel}
              value={dailyGoal}
              min={DAILY_GOAL_MIN}
              max={DAILY_GOAL_MAX}
              step={DAILY_GOAL_STEP}
              valueText={`${tr(t.commitment.paceValue, { count: dailyGoal })} · ${tr(
                t.commitment.minutesApprox,
                { minutes: estimateDailyMinutes(dailyGoal) },
              )}`}
              onChange={handleDailyGoalChange}
            />

            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t.account.dailyGoalLabel}>
              {([5, 10, 15, 20, 30] as const).map((goal) => {
                const active = dailyGoal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleDailyGoalChange(goal)}
                    data-testid={`daily-goal-${goal}`}
                    className={`tactile-btn min-h-[44px] rounded-xl px-1 font-mono text-xs tabular-nums ${
                      active
                        ? "border-[var(--emerald)] bg-[var(--emerald-soft)] font-medium text-[var(--emerald-ink)]"
                        : "border-[var(--line)] bg-[var(--paper)] font-normal text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {goal}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {t.commitment.targetLabel}
              </p>
              <div
                className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-1"
                role="radiogroup"
                aria-label={t.commitment.targetLabel}
              >
                {COMMITMENT_TARGETS.map((days) => {
                  const active = commitmentTargetDays === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleCommitmentTargetChange(days)}
                      data-testid={`account-target-${days}`}
                      className={`min-h-[44px] rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                          : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {tr(t.commitment.daysShort, { days })}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Actions: Reminder, Anki Export, Quick Tour */}
        <section className="grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleEnablePush}
            className="tactile-btn flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
          >
            <PixelBellIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            <span>{t.account.reminders}</span>
          </button>

          <button
            type="button"
            onClick={handleExportAnki}
            className="tactile-btn flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
          >
            <PixelDownloadIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            <span>{t.account.exportAnki}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx("tap", soundEnabled);
              setShowOnboarding(true);
            }}
            className="tactile-btn flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            <span>{t.account.viewQuickGuide}</span>
          </button>
        </section>

        {pushMessage && (
          <p className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-soft)]">
            {pushMessage}
          </p>
        )}

        {/* Smart Reminders Preferences (local-first, zero cloud tracking) */}
        <section
          data-testid="smart-reminders-card"
          className="notebook-card space-y-4 rounded-2xl p-5 sm:p-6"
        >
          <div className="space-y-1">
            <h2 className="text-base font-medium text-[var(--ink)]">
              {t.retention.prefsTitle}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              {t.retention.prefsSubtitle}
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[var(--ink)]">
              <span>{t.retention.preferredHourLabel}</span>
              <select
                data-testid="reminder-hour-select"
                value={state?.reminderPrefs.reminderHour ?? DEFAULT_REMINDER_PREFS.reminderHour}
                onChange={(e) =>
                  handleReminderPrefsChange({
                    reminderHour: Number(e.target.value),
                  })
                }
                className="code-slashed min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 font-mono text-xs text-[var(--ink)] focus:border-[var(--emerald)] focus:outline-none"
              >
                {Array.from({ length: 15 }, (_, idx) => idx + 7).map((hour) => (
                  <option key={hour} value={hour}>
                    {String(hour).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
              <span className="text-xs font-medium text-[var(--ink)]">
                {t.retention.quietHoursLabel}
              </span>
              <button
                type="button"
                role="switch"
                data-testid="quiet-hours-toggle"
                aria-checked={
                  state?.reminderPrefs.quietHoursEnabled ??
                  DEFAULT_REMINDER_PREFS.quietHoursEnabled
                }
                onClick={() =>
                  handleReminderPrefsChange({
                    quietHoursEnabled: !(
                      state?.reminderPrefs.quietHoursEnabled ??
                      DEFAULT_REMINDER_PREFS.quietHoursEnabled
                    ),
                  })
                }
                className={`relative inline-flex min-h-[44px] min-w-[56px] shrink-0 items-center justify-center rounded-xl border px-2 transition-colors ${
                  (state?.reminderPrefs.quietHoursEnabled ??
                    DEFAULT_REMINDER_PREFS.quietHoursEnabled)
                    ? "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]"
                }`}
              >
                <span className="font-mono text-[11px] font-medium">
                  {(state?.reminderPrefs.quietHoursEnabled ??
                    DEFAULT_REMINDER_PREFS.quietHoursEnabled)
                    ? t.common.active
                    : t.common.inactive}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
              <span className="text-xs font-medium text-[var(--ink)]">
                {t.retention.smartSchedulingLabel}
              </span>
              <button
                type="button"
                role="switch"
                data-testid="smart-scheduling-toggle"
                aria-checked={
                  state?.reminderPrefs.smartScheduling ??
                  DEFAULT_REMINDER_PREFS.smartScheduling
                }
                onClick={() =>
                  handleReminderPrefsChange({
                    smartScheduling: !(
                      state?.reminderPrefs.smartScheduling ??
                      DEFAULT_REMINDER_PREFS.smartScheduling
                    ),
                  })
                }
                className={`relative inline-flex min-h-[44px] min-w-[56px] shrink-0 items-center justify-center rounded-xl border px-2 transition-colors ${
                  (state?.reminderPrefs.smartScheduling ??
                    DEFAULT_REMINDER_PREFS.smartScheduling)
                    ? "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]"
                }`}
              >
                <span className="font-mono text-[11px] font-medium">
                  {(state?.reminderPrefs.smartScheduling ??
                    DEFAULT_REMINDER_PREFS.smartScheduling)
                    ? t.common.active
                    : t.common.inactive}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Plans: Strictly Cheapest -> Most Expensive */}
        <section className="notebook-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-serif text-2xl font-medium tracking-[-0.015em] text-[var(--ink)]">
                {t.account.plansHeading}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                {t.account.softWallSummary}
              </p>
              <p
                data-testid="legal-refund-notice"
                className="text-xs text-[var(--emerald-ink)]"
              >
                {t.account.plansRefundNotice}
              </p>
            </div>

            {planSummary && (
              <div
                data-testid="account-plan-status"
                className="rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-left sm:text-right"
              >
                <p className="text-xs font-medium text-[var(--ink)]">{planSummary.label}</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {planSummary.detail}
                  {userEmail ? ` · ${userEmail}` : ""}
                </p>
              </div>
            )}
          </div>

          {showCheckoutVerifyCard && (
            <div
              data-testid="checkout-verify-card"
              className="space-y-2.5 rounded-xl border border-[var(--amber)]/40 bg-[var(--amber-soft)] px-4 py-3 text-xs text-[var(--ink)]"
            >
              <p className="font-medium text-[var(--ink)]">
                {t.resilience.paymentPendingTitle}
              </p>
              <p className="leading-relaxed text-[var(--ink-soft)]">
                {t.resilience.paymentPendingDesc}
              </p>
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => void handleVerifyPayment()}
                data-testid="checkout-verify-btn"
                className="tactile-btn min-h-[44px] rounded-xl border-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-raised)] disabled:opacity-60"
              >
                {t.resilience.paymentVerifyButton}
              </button>
            </div>
          )}

          {checkoutNotice && !showCheckoutVerifyCard && (
            <div
              data-testid="checkout-notice"
              className="flex items-start gap-2 rounded-xl border border-[var(--emerald)]/40 bg-[var(--emerald-soft)] px-4 py-3 text-xs font-medium text-[var(--emerald-ink)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{checkoutNotice}</span>
            </div>
          )}

          {checkoutError && (
            <div
              data-testid="checkout-status"
              className="space-y-2.5 rounded-xl border border-[var(--coral)]/40 bg-[var(--coral-soft)] px-4 py-3 text-xs font-medium text-[var(--ink)]"
            >
              <p>{checkoutError}</p>
              {needsLoginForCheckout && hasSupabase && (
                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={handleGoogleLogin}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--ink)] bg-[var(--ink)] px-4 text-xs font-semibold text-[var(--paper)] disabled:opacity-50"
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
              const isFeatured = plan.id === "anual";
              const isLoadingPix = loadingPlanKey === `pix:${plan.id}`;
              const isLoadingGlobal = loadingPlanKey === `global:${plan.id}`;
              const priceText = isPtBr ? plan.priceLabel : plan.usdPriceLabel;
              const monthlyText = isPtBr
                ? localized.monthlyEquivalent
                : localized.usdMonthlyEquivalent;

              const pixLabel = isLoadingPix
                ? t.account.generatingPix
                : isPtBr
                  ? t.account.subscribePix
                  : t.account.pixBrazilOption;
              const globalLabel = isLoadingGlobal
                ? t.account.openingCheckout
                : t.account.payGlobalCard;

              const primaryCtaClass = isFeatured
                ? "tactile-btn btn-primary-sheen min-h-[44px] w-full rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-3 text-xs font-medium text-white hover:opacity-95 disabled:opacity-60"
                : "tactile-btn min-h-[44px] w-full rounded-xl border-[var(--ink)] bg-[var(--ink)] px-3 text-xs font-medium text-[var(--paper)] hover:opacity-90 disabled:opacity-60";
              const secondaryCtaClass =
                "tactile-btn min-h-[44px] w-full rounded-xl border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)] disabled:opacity-60";

              const pixButton = (
                <button
                  type="button"
                  disabled={loadingPlanKey !== null}
                  onClick={() => handleSubscribePix(plan.id)}
                  data-testid={`plan-pix-${plan.id}`}
                  aria-label={`${localized.name} — ${pixLabel}`}
                  className={isPtBr ? primaryCtaClass : secondaryCtaClass}
                >
                  {pixLabel}
                </button>
              );

              const globalButton = (
                <button
                  type="button"
                  disabled={loadingPlanKey !== null}
                  onClick={() => handleSubscribeGlobal(plan.id)}
                  data-testid={`plan-global-${plan.id}`}
                  aria-label={`${localized.name} — ${globalLabel}`}
                  className={`flex items-center justify-center gap-1.5 ${
                    isPtBr ? secondaryCtaClass : primaryCtaClass
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{globalLabel}</span>
                </button>
              );

              return (
                <div
                  key={plan.id}
                  data-testid={`plan-card-${plan.id}`}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 ${
                    isCurrentPlan || isFeatured
                      ? "border-[var(--emerald)]/50 bg-[var(--emerald-soft)]/30"
                      : "border-[var(--line)] bg-[var(--paper)]"
                  }`}
                >
                  {(isCurrentPlan || isFeatured) && (
                    <span
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--emerald)]/70"
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-[var(--ink)]">
                        {localized.name}
                      </h3>
                      {isCurrentPlan ? (
                        <span className="text-xs font-medium text-[var(--emerald-ink)]">
                          {t.common.active}
                        </span>
                      ) : (
                        localized.badge && (
                          <span className="text-xs font-medium text-[var(--emerald-ink)]">
                            {localized.badge}
                          </span>
                        )
                      )}
                    </div>
                    <p className="font-serif text-3xl font-normal tracking-[-0.02em] tabular-nums text-[var(--ink)]">
                      {priceText}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {localized.cadenceLabel}
                      {monthlyText ? ` · ${monthlyText}` : ""}
                    </p>
                    <ul className="space-y-1 pt-1.5 text-xs text-[var(--ink-soft)]">
                      {localized.features.map((f) => (
                        <li key={f}>· {f}</li>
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
                      className="mt-4 min-h-[44px] w-full cursor-not-allowed rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-muted)]"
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
          className="notebook-card space-y-3 rounded-2xl p-5"
        >
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-medium text-[var(--ink)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
              <span>{t.account.privacyTermsTitle}</span>
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
              {t.account.privacyTermsDesc}
            </p>
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              {tr(t.account.storageSummaryActive, {
                materials: state?.materials.length ?? 0,
                push: pushSubscribed ? t.common.active : t.common.inactive,
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/privacidade"
              data-testid="link-privacidade"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>{t.account.privacyLinkLabel}</span>
            </Link>

            <Link
              href="/termos"
              data-testid="link-termos"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
            >
              <FileText className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>{t.account.termsLinkLabel}</span>
            </Link>

            <button
              type="button"
              onClick={handleExportJson}
              data-testid="export-json-btn"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
            >
              <FileJson className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>{t.account.exportJson}</span>
            </button>
          </div>

          {exportJsonMessage && (
            <p className="text-xs font-medium text-[var(--emerald-ink)]" data-testid="export-json-status">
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
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[var(--ink-muted)] underline underline-offset-4 hover:text-[var(--coral-ink)]"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.account.deleteAccountTrigger}</span>
            </button>
          ) : (
            <div className="animate-drawer-up mx-auto max-w-lg space-y-3 rounded-2xl border border-[var(--coral)]/40 bg-[var(--coral-soft)] p-5 text-left">
              <p className="text-sm font-semibold text-[var(--ink)]">
                {t.account.deletePrivacyTitle}
              </p>
              <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                {t.account.deletePrivacyBody}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--coral-dark)] bg-[var(--coral)] px-4 text-xs font-medium text-white hover:opacity-95"
                >
                  {t.account.confirmDelete}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeletePrivacy(false)}
                  className="tactile-btn min-h-[44px] rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)]"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          )}

          {deleteStatus && (
            <p className="text-xs font-medium text-[var(--ink)]">{deleteStatus}</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
