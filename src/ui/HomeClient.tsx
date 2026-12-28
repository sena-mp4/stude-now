"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Check, Zap } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TRIAL_DAYS } from "@/config/plans";
import { recordMaterialAddedGamification } from "@/domain/gamification";
import type { StoredQuestion } from "@/domain/question";
import { getEntitlements } from "@/domain/trial";
import { useI18n } from "@/i18n/context";
import {
  loadLocalState,
  mergeRemoteStudyData,
  saveLocalState,
  upsertLocalMaterial,
  type LocalAppState,
  type LocalMaterial,
  type PendingMaterial,
} from "@/services/local-store";
import { fetchRemoteStudyData, syncMaterialAndQuestions } from "@/services/sync";
import { CaptureBox } from "./CaptureBox";
import { MascotCompanion } from "./MascotCompanion";
import { QuizSession } from "./QuizSession";

const MS_PER_DAY = 86_400_000;

function appendUniqueQuestions(
  existing: StoredQuestion[],
  incoming: StoredQuestion[],
  prepend = false,
): StoredQuestion[] {
  const seenIds = new Set(existing.map((q) => q.id));
  const seenStems = new Set(
    existing.map((q) => q.stem.trim().toLowerCase().replace(/\s+/g, " ")),
  );
  const fresh = incoming.filter((q) => {
    const stemKey = q.stem.trim().toLowerCase().replace(/\s+/g, " ");
    if (seenIds.has(q.id) || seenStems.has(stemKey)) return false;
    seenIds.add(q.id);
    seenStems.add(stemKey);
    return true;
  });
  return prepend ? [...fresh, ...existing] : [...existing, ...fresh];
}

export function HomeClient() {
  const { t, tr } = useI18n();
  const [state, setState] = useState<LocalAppState | null>(null);
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(null);
  const [activeQuestionIds, setActiveQuestionIds] = useState<string[]>([]);
  const [pendingNotice, setPendingNotice] = useState<LocalMaterial | null>(null);

  useEffect(() => {
    setState(loadLocalState());
    let active = true;
    fetchRemoteStudyData().then((remote) => {
      if (!active || !remote) return;
      setState((prev) => {
        const base = prev ?? loadLocalState();
        const next = mergeRemoteStudyData(base, remote);
        saveLocalState(next);
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const updateState = useCallback((updater: (prev: LocalAppState) => LocalAppState) => {
    setState((prev) => {
      const base = prev ?? loadLocalState();
      const next = updater(base);
      saveLocalState(next);
      return next;
    });
  }, []);

  const entitlements = useMemo(() => {
    if (!state) return null;
    const remote = state.remoteProfile;
    if (remote) {
      const derivedTrialStart = new Date(
        new Date(remote.trialEndsAt).getTime() - TRIAL_DAYS * MS_PER_DAY,
      ).toISOString();
      return getEntitlements({
        plan: remote.plan,
        trialStartedAt: derivedTrialStart,
        planEndsAt: remote.planEndsAt,
        creditsUsed: remote.creditsUsed,
      });
    }
    return getEntitlements({ trialStartedAt: state.trialStartedAt });
  }, [state]);

  function handleMaterialReady(material: LocalMaterial, questions: StoredQuestion[]) {
    setPendingNotice(null);
    updateState((prev) => {
      const gamification = recordMaterialAddedGamification({
        xp: prev.xp,
        quests: prev.quests,
        questsDate: prev.questsDate,
      });
      return {
        ...prev,
        materials: upsertLocalMaterial(prev.materials, material),
        questions: appendUniqueQuestions(prev.questions, questions, true),
        pendingMaterials: prev.pendingMaterials.filter(
          (p) =>
            p.id !== material.id &&
            !(
              material.contentHash &&
              p.contentHash === material.contentHash &&
              p.kind === material.kind
            ),
        ),
        xp: gamification.xp,
        quests: gamification.quests,
        questsDate: gamification.questsDate,
      };
    });
    setActiveMaterialId(material.id);
    setActiveQuestionIds(questions.map((q) => q.id));
    void syncMaterialAndQuestions(material, questions);
  }

  function handleWave2Appended(material: LocalMaterial, newQuestions: StoredQuestion[]) {
    updateState((prev) => ({
      ...prev,
      materials: upsertLocalMaterial(prev.materials, material),
      questions: appendUniqueQuestions(prev.questions, newQuestions, false),
    }));
    if (newQuestions.length > 0) {
      setActiveQuestionIds((prev) => {
        const seen = new Set(prev);
        const extra = newQuestions.map((q) => q.id).filter((id) => !seen.has(id));
        return [...prev, ...extra];
      });
    }
    void syncMaterialAndQuestions(material, newQuestions);
  }

  function handlePendingSaved(material: LocalMaterial, pendingLegacy: PendingMaterial) {
    updateState((prev) => {
      const gamification = recordMaterialAddedGamification({
        xp: prev.xp,
        quests: prev.quests,
        questsDate: prev.questsDate,
      });
      return {
        ...prev,
        materials: upsertLocalMaterial(prev.materials, material),
        pendingMaterials: [pendingLegacy, ...prev.pendingMaterials],
        xp: gamification.xp,
        quests: gamification.quests,
        questsDate: gamification.questsDate,
      };
    });
    setPendingNotice(material);
    void syncMaterialAndQuestions(material, []);
  }

  const activeQueue = useMemo(() => {
    if (!state || !activeMaterialId) return [];
    const byId = new Map(state.questions.map((q) => [q.id, q]));
    const fromIds = activeQuestionIds
      .map((id) => byId.get(id))
      .filter((q): q is StoredQuestion => Boolean(q));
    if (fromIds.length > 0) return fromIds;
    return state.questions.filter((q) => q.materialId === activeMaterialId);
  }, [activeMaterialId, activeQuestionIds, state]);

  const savedMaterialsCount = state?.materials.length ?? 0;
  const doneToday = state?.answeredToday.count ?? 0;
  const dailyGoal = state?.dailyGoal ?? 5;
  const dailyRatio = Math.min(1, Math.max(0, doneToday / Math.max(1, dailyGoal)));

  if (state && activeMaterialId && activeQueue.length > 0) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveMaterialId(null);
              setActiveQuestionIds([]);
            }}
            className="tactile-btn inline-flex min-h-[44px] items-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-extrabold text-[var(--ink)]"
          >
            {t.home.sendAnotherMaterial}
          </button>
          <Link
            href="/estudar"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold text-[var(--emerald-ink)] hover:underline"
          >
            <span>{t.home.seeAllInStudy}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <QuizSession
          queue={activeQueue}
          state={state}
          onStateChange={updateState}
          sessionKey={activeMaterialId}
          hintsLocked={entitlements ? !entitlements.hints : false}
          onExit={() => {
            setActiveMaterialId(null);
            setActiveQuestionIds([]);
          }}
          exitLabel={t.home.sendAnotherMaterial}
          extraCompleteAction={
            <Link
              href="/estudar"
              className="tactile-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-extrabold text-[var(--ink)]"
            >
              <span>{t.home.openStudy}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <header className="space-y-2">
        <h1 className="text-2xl font-black tracking-tight text-[var(--ink)] sm:text-3xl">
          {t.home.title}
        </h1>
        <p className="text-sm font-medium text-[var(--ink-soft)]">{t.home.subtitle}</p>
        <ul
          data-testid="home-value-cues"
          className="flex flex-wrap items-center gap-1.5 pt-0.5"
        >
          {t.home.valueCues.map((cue, index) => (
            <li
              key={index}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)] shadow-[var(--shadow-paper)] sm:text-xs"
            >
              <Check
                className="h-3.5 w-3.5 shrink-0 text-[var(--emerald-ink)]"
                strokeWidth={2.8}
                aria-hidden="true"
              />
              <span className="truncate">{cue}</span>
            </li>
          ))}
        </ul>
      </header>

      <MascotCompanion
        mood={savedMaterialsCount > 0 ? "cheering" : "idle"}
        speech={savedMaterialsCount > 0 ? t.home.mascotReady : t.home.mascotGreeting}
        size="sm"
      />

      <CaptureBox
        audioLocked={entitlements ? !entitlements.audio : false}
        onMaterialReady={handleMaterialReady}
        onWave2Appended={handleWave2Appended}
        onPendingSaved={handlePendingSaved}
      />

      {pendingNotice && (
        <section
          className="animate-drawer-up space-y-3 rounded-3xl border-2 border-[var(--amber)] bg-[var(--amber-soft)]/70 p-4 sm:p-5"
          data-testid="home-pending-card"
        >
          <p className="text-sm font-extrabold text-[var(--ink)]">
            {tr(t.home.materialSavedTitle, { label: pendingNotice.label })}
          </p>
          <p className="text-xs font-medium text-[var(--ink-soft)]">
            {t.home.materialSavedDesc}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/estudar"
              data-testid="home-go-estudar"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-xs font-extrabold text-white"
            >
              <span>{t.home.goToStudy}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/estudar?praticar=1"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-extrabold text-[var(--ink)]"
            >
              <span>{t.home.practiceExamples}</span>
            </Link>
          </div>
        </section>
      )}

      {/* Compact Daily Goal & Saved Materials strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--amber-soft)] text-[var(--amber-ink)]">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--ink)]">
              <span className="truncate">{t.account.dailyGoalLabel}</span>
              <span className="font-mono text-[11px] text-[var(--emerald-ink)]">
                {doneToday}/{dailyGoal}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--line)]">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${Math.max(doneToday > 0 ? 10 : 0, Math.round(dailyRatio * 100))}%`,
                  backgroundColor: "var(--emerald-bright)",
                }}
              />
            </div>
          </div>
        </div>

        {savedMaterialsCount > 0 && !pendingNotice && (
          <Link
            href="/estudar"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-[var(--emerald-ink)] hover:underline"
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">
              {tr(t.home.savedMaterialsCount, { count: savedMaterialsCount })}
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
