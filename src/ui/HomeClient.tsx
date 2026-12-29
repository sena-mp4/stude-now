"use client";

import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TRIAL_DAYS } from "@/config/plans";
import { recordMaterialAddedGamification } from "@/domain/gamification";
import type { StoredQuestion } from "@/domain/question";
import { normalizeForMatch } from "@/domain/sanitize";
import { getEntitlements } from "@/domain/trial";
import { useI18n } from "@/i18n/context";
import { requestNextMaterialBatch } from "@/services/batch-generator";
import {
  loadLocalState,
  mergeRemoteStudyData,
  saveLocalState,
  upsertLocalMaterial,
  type LocalAppState,
  type LocalMaterial,
  type PendingMaterial,
} from "@/services/local-store";
import {
  getMaterialSource,
  saveMaterialSource,
} from "@/services/material-source-cache";
import { fetchRemoteStudyData, syncMaterialAndQuestions } from "@/services/sync";
import { CaptureBox } from "./CaptureBox";
import { CommitmentMiniStrip } from "./CommitmentTrackCard";
import { QuizSession } from "./QuizSession";

const MS_PER_DAY = 86_400_000;

function appendUniqueQuestions(
  existing: StoredQuestion[],
  incoming: StoredQuestion[],
  prepend = false,
): StoredQuestion[] {
  const seenIds = new Set(existing.map((q) => q.id));
  const seenStems = new Set(
    existing.map((q) => normalizeForMatch(q.stem)).filter(Boolean),
  );
  const fresh = incoming.filter((q) => {
    const stemKey = normalizeForMatch(q.stem);
    if (seenIds.has(q.id) || (stemKey && seenStems.has(stemKey))) return false;
    seenIds.add(q.id);
    if (stemKey) seenStems.add(stemKey);
    return true;
  });
  return prepend ? [...fresh, ...existing] : [...existing, ...fresh];
}

export function HomeClient() {
  const { locale, t, tr } = useI18n();
  const [state, setState] = useState<LocalAppState | null>(null);
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(null);
  const [activeQuestionIds, setActiveQuestionIds] = useState<string[]>([]);
  const [sessionKey, setSessionKey] = useState("");
  const [pendingNotice, setPendingNotice] = useState<LocalMaterial | null>(null);
  const [restartingBatch, setRestartingBatch] = useState(false);
  const [restartStatus, setRestartStatus] = useState<string | null>(null);

  const sessionEpochRef = useRef(0);
  const batch0EpochRef = useRef<number | null>(null);
  const activeMaterialIdRef = useRef<string | null>(null);
  const lastAnsweredBatchIdsRef = useRef<string[]>([]);
  const batchCompletedRef = useRef(false);
  const activeAbortRef = useRef<AbortController | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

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
      activeAbortRef.current?.abort();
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

  const getWave2Signal = useCallback(() => activeAbortRef.current?.signal, []);

  function handleExitSession() {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    sessionEpochRef.current += 1;
    batch0EpochRef.current = null;
    activeMaterialIdRef.current = null;
    lastAnsweredBatchIdsRef.current = [];
    batchCompletedRef.current = false;
    setRestartingBatch(false);
    setRestartStatus(null);
    setActiveMaterialId(null);
    setActiveQuestionIds([]);
    setSessionKey("");
  }

  function handleMaterialReady(material: LocalMaterial, questions: StoredQuestion[]) {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const epoch = ++sessionEpochRef.current;
    batch0EpochRef.current = epoch;
    lastAnsweredBatchIdsRef.current = [];
    batchCompletedRef.current = false;

    const latestMaterials = state?.materials ?? loadLocalState().materials;
    const existingMatch = latestMaterials.find(
      (m) =>
        m.id === material.id ||
        (Boolean(material.contentHash) &&
          m.contentHash === material.contentHash &&
          m.kind === material.kind),
    );
    const canonicalId = existingMatch?.id || material.id;
    const normalizedQuestions = questions.map((q) =>
      q.materialId === canonicalId ? q : { ...q, materialId: canonicalId },
    );
    const normalizedMaterial: LocalMaterial = {
      ...material,
      id: canonicalId,
      questionIds: normalizedQuestions.map((q) => q.id),
    };

    const retained = getMaterialSource(material.id, material.contentHash);
    if (retained && retained.materialId !== canonicalId) {
      saveMaterialSource({ ...retained, materialId: canonicalId });
    }

    activeMaterialIdRef.current = canonicalId;
    setPendingNotice(null);
    setRestartingBatch(false);
    setRestartStatus(null);
    updateState((prev) => {
      const gamification = recordMaterialAddedGamification({
        xp: prev.xp,
        quests: prev.quests,
        questsDate: prev.questsDate,
      });
      return {
        ...prev,
        materials: upsertLocalMaterial(prev.materials, normalizedMaterial),
        questions: appendUniqueQuestions(prev.questions, normalizedQuestions, true),
        pendingMaterials: prev.pendingMaterials.filter(
          (p) =>
            p.id !== canonicalId &&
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
    setActiveMaterialId(canonicalId);
    setActiveQuestionIds(normalizedQuestions.map((q) => q.id));
    setSessionKey(canonicalId);
    void syncMaterialAndQuestions(normalizedMaterial, normalizedQuestions);
  }

  function handleWave2Appended(material: LocalMaterial, newQuestions: StoredQuestion[]) {
    if (
      batch0EpochRef.current === null ||
      batch0EpochRef.current !== sessionEpochRef.current ||
      activeAbortRef.current?.signal.aborted
    ) {
      return;
    }

    const canonicalId = activeMaterialIdRef.current ?? material.id;
    const normalizedNewQuestions = newQuestions.map((q) =>
      q.materialId === canonicalId ? q : { ...q, materialId: canonicalId },
    );
    const normalizedMaterial: LocalMaterial = {
      ...material,
      id: canonicalId,
      questionIds: Array.from(
        new Set([
          ...(material.questionIds ?? []),
          ...normalizedNewQuestions.map((q) => q.id),
        ]),
      ),
    };

    updateState((prev) => ({
      ...prev,
      materials: upsertLocalMaterial(prev.materials, normalizedMaterial),
      questions: appendUniqueQuestions(prev.questions, normalizedNewQuestions, false),
    }));
    if (normalizedNewQuestions.length > 0) {
      setActiveQuestionIds((prev) => {
        const seen = new Set(prev);
        const extra = normalizedNewQuestions.map((q) => q.id).filter((id) => !seen.has(id));
        return [...prev, ...extra];
      });
      if (batchCompletedRef.current) {
        setRestartStatus(tRef.current.quiz.wave2ReadyNotice);
      }
    }
    void syncMaterialAndQuestions(normalizedMaterial, normalizedNewQuestions);
  }

  function handlePendingSaved(material: LocalMaterial, pendingLegacy: PendingMaterial) {
    const latestMaterials = state?.materials ?? loadLocalState().materials;
    const existingMatch = latestMaterials.find(
      (m) =>
        m.id === material.id ||
        (Boolean(material.contentHash) &&
          m.contentHash === material.contentHash &&
          m.kind === material.kind),
    );
    const canonicalId = existingMatch?.id || material.id;
    const normalizedMaterial: LocalMaterial = { ...material, id: canonicalId };
    const retained = getMaterialSource(material.id, material.contentHash);
    if (retained && retained.materialId !== canonicalId) {
      saveMaterialSource({ ...retained, materialId: canonicalId });
    }

    updateState((prev) => {
      const gamification = recordMaterialAddedGamification({
        xp: prev.xp,
        quests: prev.quests,
        questsDate: prev.questsDate,
      });
      return {
        ...prev,
        materials: upsertLocalMaterial(prev.materials, normalizedMaterial),
        pendingMaterials: [pendingLegacy, ...prev.pendingMaterials],
        xp: gamification.xp,
        quests: gamification.quests,
        questsDate: gamification.questsDate,
      };
    });
    setPendingNotice(normalizedMaterial);
    void syncMaterialAndQuestions(normalizedMaterial, []);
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

  async function handleAnotherBatch() {
    if (restartingBatch || !state || !activeMaterialId) return;

    const answeredSet = new Set(lastAnsweredBatchIdsRef.current);
    const unquizzed = activeQueue.filter((q) => !answeredSet.has(q.id));
    if (unquizzed.length > 0) {
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
      const nextEpoch = ++sessionEpochRef.current;
      batch0EpochRef.current = null;
      lastAnsweredBatchIdsRef.current = [];
      batchCompletedRef.current = false;
      setRestartStatus(null);
      setActiveQuestionIds(unquizzed.map((q) => q.id));
      setSessionKey(`${activeMaterialId}:w2-${nextEpoch}`);
      return;
    }

    const activeMaterial = state.materials.find((m) => m.id === activeMaterialId) ?? null;
    const source = getMaterialSource(activeMaterialId, activeMaterial?.contentHash);
    if (!source) {
      setRestartStatus(t.quiz.anotherBatchUnavailable);
      return;
    }

    const materialQuestions = state.questions.filter(
      (q) =>
        q.materialId === activeMaterialId ||
        (Boolean(activeMaterial?.contentHash) && q.contentHash === activeMaterial?.contentHash),
    );
    const canonicalSource =
      source.materialId === activeMaterialId
        ? source
        : { ...source, materialId: activeMaterialId };

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const epoch = ++sessionEpochRef.current;
    batch0EpochRef.current = null;
    setRestartingBatch(true);
    setRestartStatus(null);

    const result = await requestNextMaterialBatch({
      source: canonicalSource,
      locale,
      existingQuestions: materialQuestions,
      signal: controller.signal,
      onWave2Appended: (wave2Questions) => {
        if (epoch !== sessionEpochRef.current || controller.signal.aborted) return;
        if (wave2Questions.length === 0) return;

        let syncedMaterial: LocalMaterial | null = null;
        updateState((prev) => {
          const existingMat = prev.materials.find((m) => m.id === activeMaterialId);
          const updatedMat: LocalMaterial = existingMat
            ? {
                ...existingMat,
                questionIds: Array.from(
                  new Set([
                    ...existingMat.questionIds,
                    ...wave2Questions.map((q) => q.id),
                  ]),
                ),
                status: "ready",
              }
            : {
                id: activeMaterialId,
                classId: canonicalSource.classId,
                kind: canonicalSource.kind,
                label: canonicalSource.label,
                contentHash: canonicalSource.contentHash,
                questionIds: wave2Questions.map((q) => q.id),
                status: "ready",
                createdAt: new Date().toISOString(),
              };
          syncedMaterial = updatedMat;
          return {
            ...prev,
            materials: upsertLocalMaterial(prev.materials, updatedMat),
            questions: appendUniqueQuestions(prev.questions, wave2Questions, false),
          };
        });
        setActiveQuestionIds((prev) => {
          const seen = new Set(prev);
          const extra = wave2Questions.map((q) => q.id).filter((id) => !seen.has(id));
          return [...prev, ...extra];
        });
        if (batchCompletedRef.current) {
          setRestartStatus(tRef.current.quiz.wave2ReadyNotice);
        }
        if (syncedMaterial) {
          void syncMaterialAndQuestions(syncedMaterial, wave2Questions);
        }
      },
    });

    if (epoch !== sessionEpochRef.current || controller.signal.aborted) {
      return;
    }
    setRestartingBatch(false);

    if (!result.ok) {
      if (result.reason === "aborted") return;
      if (result.reason === "demo") {
        setRestartStatus(t.quiz.anotherBatchDemoNotice);
        return;
      }
      if (result.reason === "limit") {
        setRestartStatus(t.quiz.anotherBatchLimitNotice);
        return;
      }
      if (result.reason === "insufficient_text") {
        setRestartStatus(t.quiz.anotherBatchUnavailable);
        return;
      }
      if (result.reason === "auth" && result.message) {
        setRestartStatus(result.message);
        return;
      }
      setRestartStatus(t.quiz.anotherBatchError);
      return;
    }

    let syncedWave1Material: LocalMaterial | null = null;
    updateState((prev) => {
      const existingMat = prev.materials.find((m) => m.id === activeMaterialId);
      const updatedMat: LocalMaterial = existingMat
        ? {
            ...existingMat,
            questionIds: Array.from(
              new Set([
                ...existingMat.questionIds,
                ...result.wave1Questions.map((q) => q.id),
              ]),
            ),
            status: existingMat.status === "ready" ? "ready" : "partial",
          }
        : {
            id: activeMaterialId,
            classId: canonicalSource.classId,
            kind: canonicalSource.kind,
            label: canonicalSource.label,
            contentHash: canonicalSource.contentHash,
            questionIds: result.wave1Questions.map((q) => q.id),
            status: "partial",
            createdAt: new Date().toISOString(),
          };
      syncedWave1Material = updatedMat;
      return {
        ...prev,
        materials: upsertLocalMaterial(prev.materials, updatedMat),
        questions: appendUniqueQuestions(prev.questions, result.wave1Questions, false),
      };
    });

    if (syncedWave1Material) {
      void syncMaterialAndQuestions(syncedWave1Material, result.wave1Questions);
    }

    lastAnsweredBatchIdsRef.current = [];
    batchCompletedRef.current = false;
    setActiveQuestionIds(result.wave1Questions.map((q) => q.id));
    setSessionKey(`${activeMaterialId}:b${result.batchIndex}-${epoch}`);
    void result.wave2Promise;
  }

  const savedMaterialsCount = state?.materials.length ?? 0;

  if (state && activeMaterialId && activeQueue.length > 0) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleExitSession}
            className="tactile-btn inline-flex min-h-[44px] items-center rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-elevated)]"
          >
            {t.home.sendAnotherMaterial}
          </button>
          <Link
            href="/estudar"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[var(--emerald-ink)] hover:underline"
          >
            <span>{t.home.seeAllInStudy}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <QuizSession
          queue={activeQueue}
          state={state}
          onStateChange={updateState}
          sessionKey={sessionKey || activeMaterialId}
          hintsLocked={entitlements ? !entitlements.hints : false}
          onExit={handleExitSession}
          exitLabel={t.home.sendAnotherMaterial}
          onRestart={handleAnotherBatch}
          isRestarting={restartingBatch}
          restartStatus={restartStatus}
          onBatchComplete={(answeredIds) => {
            lastAnsweredBatchIdsRef.current = answeredIds;
            batchCompletedRef.current = true;
          }}
          extraCompleteAction={
            <Link
              href="/estudar"
              className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--paper-elevated)]"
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
    <div className="mx-auto w-full max-w-[660px] space-y-6 lg:pt-10">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl font-medium leading-[1.12] tracking-[-0.02em] text-[var(--ink)] sm:text-[38px]">
          {t.home.title}
        </h1>
        <p className="max-w-xl text-[15px] leading-relaxed text-[var(--ink-soft)]">
          {t.home.subtitle}
        </p>
      </header>

      <CaptureBox
        audioLocked={entitlements ? !entitlements.audio : false}
        onMaterialReady={handleMaterialReady}
        onWave2Appended={handleWave2Appended}
        onPendingSaved={handlePendingSaved}
        getWave2Signal={getWave2Signal}
      />

      {state && <CommitmentMiniStrip state={state} />}

      {pendingNotice && (
        <section
          className="animate-drawer-up space-y-3 rounded-r-2xl border-y border-r border-[var(--line)] border-l-2 border-l-[var(--amber)] bg-[var(--surface)] p-4 sm:p-5"
          data-testid="home-pending-card"
        >
          <p className="text-sm font-medium text-[var(--ink)]">
            {tr(t.home.materialSavedTitle, { label: pendingNotice.label })}
          </p>
          <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
            {t.home.materialSavedDesc}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/estudar"
              data-testid="home-go-estudar"
              className="tactile-btn btn-primary-sheen inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-xs font-medium text-white"
            >
              <span>{t.home.goToStudy}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/estudar?praticar=1"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-4 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
            >
              <span>{t.home.practiceExamples}</span>
            </Link>
          </div>
        </section>
      )}

      {savedMaterialsCount > 0 && !pendingNotice && (
        <div className="flex justify-center">
          <Link
            href="/estudar"
            className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
          >
            <BookOpen className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            <span>
              {tr(t.home.savedMaterialsCount, { count: savedMaterialsCount })}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
