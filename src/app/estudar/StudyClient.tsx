"use client";

import Link from "next/link";
import {
  CalendarDays,
  ChevronDown,
  Download,
  FileText,
  Layers,
  Play,
  Plus,
  Search,
  Share2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AREAS, type AreaId } from "@/config/areas";
import { DAILY_MIN_BATCH, TRIAL_DAYS } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import { DEMO_QUESTIONS } from "@/domain/demo-bank";
import type { StoredQuestion } from "@/domain/question";
import { computeReadiness } from "@/domain/readiness";
import { normalizeForMatch } from "@/domain/sanitize";
import { getEntitlements } from "@/domain/trial";
import { useI18n } from "@/i18n/context";
import { getLocalizedDemoQuestions } from "@/i18n/demo-bank";
import { requestNextMaterialBatch } from "@/services/batch-generator";
import {
  buildShareSlug,
  loadLocalState,
  mergeRemoteStudyData,
  saveLocalState,
  upsertLocalMaterial,
  type LocalAppState,
  type LocalClass,
  type LocalMaterial,
} from "@/services/local-store";
import { getMaterialSource } from "@/services/material-source-cache";
import { playSfx } from "@/services/sfx";
import { fetchRemoteStudyData, syncMaterialAndQuestions } from "@/services/sync";
import { AppShell } from "@/ui/AppShell";
import { CommitmentTrackCard } from "@/ui/CommitmentTrackCard";
import { DailyQuestsCard } from "@/ui/DailyQuestsCard";
import { FlashcardDeck } from "@/ui/FlashcardDeck";
import { PixelCardsIcon } from "@/ui/PixelIcons";
import { QuizSession } from "@/ui/QuizSession";
import { ReadinessRing } from "@/ui/ReadinessRing";
import { StudyNudgeCard } from "@/ui/StudyNudgeCard";
import { showToast } from "@/ui/Toast";

interface StudyClientProps {
  demoArea?: AreaId;
  onlyErrors?: boolean;
  startPractice?: boolean;
}

interface ActiveQuizSession {
  key: string;
  queue: StoredQuestion[];
  errorsOnly: boolean;
  materialId?: string;
}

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

function isQuestionDue(
  questionId: string,
  cards: LocalAppState["cards"],
  nowMs: number,
): boolean {
  const card = cards[questionId];
  if (!card) return true;
  const dueMs = new Date(card.due).getTime();
  return Number.isNaN(dueMs) || dueMs <= nowMs;
}

export function StudyClient({
  demoArea = "psicologia",
  onlyErrors = false,
  startPractice = false,
}: StudyClientProps) {
  const { locale, t, tr } = useI18n();
  const [state, setState] = useState<LocalAppState | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);
  const [studyMode, setStudyMode] = useState<"quiz" | "flashcards">("quiz");
  const [showFolderTools, setShowFolderTools] = useState(false);
  const [newClassTitle, setNewClassTitle] = useState("");
  const [newClassDate, setNewClassDate] = useState("");
  const [initializedAutoStart, setInitializedAutoStart] = useState(false);
  const [restartingBatch, setRestartingBatch] = useState(false);
  const [restartStatus, setRestartStatus] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "due" | "nota" | "pdf" | "foto" | "audio">("all");

  const sessionEpochRef = useRef(0);
  const lastAnsweredBatchIdsRef = useRef<string[]>([]);
  const seenDemoIdsRef = useRef<Set<string>>(new Set());
  const batchCompletedRef = useRef(false);
  const activeAbortRef = useRef<AbortController | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    const initial = loadLocalState();
    setState(initial);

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

  const activeClass = useMemo(() => {
    if (!state) return null;
    return state.classes[0] ?? null;
  }, [state]);

  const allMaterials = useMemo(() => {
    if (!state) return [];
    const seenIds = new Set(state.materials.map((m) => m.id));
    const seenKeys = new Set(
      state.materials
        .filter((m) => Boolean(m.contentHash))
        .map((m) => `${m.kind}:${m.contentHash}`),
    );
    const legacyConverted: LocalMaterial[] = state.pendingMaterials
      .filter(
        (p) =>
          !seenIds.has(p.id) &&
          !(p.contentHash && seenKeys.has(`${p.kind}:${p.contentHash}`)),
      )
      .map((p) => ({
        id: p.id,
        classId: p.classId,
        kind: p.kind,
        label: p.label,
        contentHash: p.contentHash,
        excerpt: p.text?.slice(0, 240),
        questionIds: [],
        status: "pending" as const,
        pendingReason: p.reason,
        createdAt: p.createdAt,
      }));
    return [...state.materials, ...legacyConverted];
  }, [state]);

  const questionsById = useMemo(() => {
    const map = new Map<string, StoredQuestion>();
    for (const q of state?.questions ?? []) {
      map.set(q.id, q);
    }
    return map;
  }, [state?.questions]);

  const materialEntries = useMemo(() => {
    const nowMs = Date.now();
    const cards = state?.cards ?? {};
    const linkedIds = new Set<string>();

    const entries = allMaterials.map((material) => {
      const linked: StoredQuestion[] = [];
      for (const qid of material.questionIds) {
        const q = questionsById.get(qid);
        if (q) {
          linked.push(q);
          linkedIds.add(q.id);
        }
      }
      for (const q of state?.questions ?? []) {
        if (q.materialId === material.id && !linkedIds.has(q.id)) {
          linked.push(q);
          linkedIds.add(q.id);
        }
      }
      const dueCount = linked.filter((q) => isQuestionDue(q.id, cards, nowMs)).length;
      return { material, questions: linked, dueCount };
    });

    const orphanQuestions = (state?.questions ?? []).filter((q) => !linkedIds.has(q.id));
    if (orphanQuestions.length > 0) {
      const dueCount = orphanQuestions.filter((q) => isQuestionDue(q.id, cards, nowMs)).length;
      entries.push({
        material: {
          id: "legacy-questions",
          kind: "nota",
          label: t.study.legacySavedLabel,
          contentHash: "",
          questionIds: orphanQuestions.map((q) => q.id),
          status: "ready",
          createdAt: new Date(0).toISOString(),
        },
        questions: orphanQuestions,
        dueCount,
      });
    }

    return entries;
  }, [allMaterials, questionsById, state?.cards, state?.questions, t.study.legacySavedLabel]);

  const filteredMaterialEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return materialEntries.filter(({ material, dueCount }) => {
      if (activeFilter === "due" && dueCount <= 0) return false;
      if (
        (activeFilter === "nota" ||
          activeFilter === "pdf" ||
          activeFilter === "foto" ||
          activeFilter === "audio") &&
        material.kind !== activeFilter
      ) {
        return false;
      }
      if (!query) return true;
      return (
        material.label.toLowerCase().includes(query) ||
        (material.excerpt?.toLowerCase().includes(query) ?? false) ||
        t.study.kinds[material.kind].toLowerCase().includes(query)
      );
    });
  }, [activeFilter, materialEntries, searchQuery, t.study.kinds]);

  const dueQueue = useMemo(() => {
    if (!state) return [];
    const nowMs = Date.now();
    const custom = state.questions;
    if (custom.length === 0) return [];
    const due = custom.filter((q) => isQuestionDue(q.id, state.cards, nowMs));
    return due.length > 0 ? due : custom;
  }, [state]);

  const wrongQuestions = useMemo(() => {
    if (!state) return [];
    const wrongSet = new Set(state.wrongQuestionIds);
    const localizedDemo = getLocalizedDemoQuestions(demoArea, locale);
    const pool = [...state.questions, ...localizedDemo, ...DEMO_QUESTIONS];
    const seen = new Set<string>();
    const out: StoredQuestion[] = [];
    for (const q of pool) {
      if (wrongSet.has(q.id) && !seen.has(q.id)) {
        seen.add(q.id);
        out.push(q);
      }
    }
    return out;
  }, [demoArea, locale, state]);

  useEffect(() => {
    if (!state || initializedAutoStart) return;
    setInitializedAutoStart(true);

    if (onlyErrors && wrongQuestions.length > 0 && entitlements?.errorMode) {
      setActiveSession({
        key: `errors-${Date.now()}`,
        queue: wrongQuestions.slice(0, DAILY_MIN_BATCH),
        errorsOnly: true,
      });
      return;
    }

    if (startPractice) {
      const demo = getLocalizedDemoQuestions(demoArea, state.locale ?? locale).slice(
        0,
        DAILY_MIN_BATCH,
      );
      const pool = dueQueue.length > 0 ? dueQueue.slice(0, DAILY_MIN_BATCH) : demo;
      setActiveSession({
        key: `practice-${demoArea}-${Date.now()}`,
        queue: pool,
        errorsOnly: false,
      });
    }
  }, [
    demoArea,
    dueQueue,
    entitlements?.errorMode,
    initializedAutoStart,
    locale,
    onlyErrors,
    startPractice,
    state,
    wrongQuestions,
  ]);

  function startBatch(
    questions: StoredQuestion[],
    keyPrefix: string,
    errorsFlag = false,
    materialId?: string,
  ) {
    if (questions.length === 0) return;
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    sessionEpochRef.current += 1;
    lastAnsweredBatchIdsRef.current = [];
    batchCompletedRef.current = false;
    setRestartingBatch(false);
    setRestartStatus(null);
    playSfx("tap", state?.soundEnabled ?? true);
    setActiveSession({
      key: `${keyPrefix}-${Date.now()}`,
      queue: questions,
      errorsOnly: errorsFlag,
      materialId,
    });
  }

  function handleExitSession() {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    sessionEpochRef.current += 1;
    lastAnsweredBatchIdsRef.current = [];
    seenDemoIdsRef.current.clear();
    batchCompletedRef.current = false;
    setRestartingBatch(false);
    setRestartStatus(null);
    setActiveSession(null);
  }

  async function handleRestartSession() {
    if (restartingBatch || !state || !activeSession) return;

    const answeredSet = new Set(lastAnsweredBatchIdsRef.current);

    if (activeSession.errorsOnly) {
      if (wrongQuestions.length === 0) {
        handleExitSession();
        return;
      }
      const nextWrong = wrongQuestions.filter((q) => !answeredSet.has(q.id));
      const batch =
        nextWrong.length > 0
          ? nextWrong.slice(0, DAILY_MIN_BATCH)
          : wrongQuestions.slice(0, DAILY_MIN_BATCH);
      startBatch(batch, "errors", true);
      return;
    }

    if (activeSession.materialId) {
      const materialId = activeSession.materialId;
      const material = state.materials.find((m) => m.id === materialId) ?? null;
      const materialQuestions =
        materialEntries.find((e) => e.material.id === materialId)?.questions ??
        state.questions.filter((q) => q.materialId === materialId);

      const unquizzedExisting = activeSession.queue.filter((q) => !answeredSet.has(q.id));
      if (unquizzedExisting.length > 0) {
        startBatch(unquizzedExisting, `mat-${materialId}`, false, materialId);
        return;
      }

      const source = getMaterialSource(materialId, material?.contentHash);
      if (!source) {
        setRestartStatus(t.quiz.anotherBatchUnavailable);
        return;
      }

      const canonicalSource =
        source.materialId === materialId
          ? source
          : { ...source, materialId };

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;
      const epoch = ++sessionEpochRef.current;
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
            const existingMat = prev.materials.find((m) => m.id === materialId);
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
                  id: materialId,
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
          setActiveSession((prev) =>
            prev && prev.materialId === materialId
              ? { ...prev, queue: appendUniqueQuestions(prev.queue, wave2Questions, false) }
              : prev,
          );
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
        const notice =
          result.reason === "demo"
            ? t.quiz.anotherBatchDemoNotice
            : result.reason === "limit"
              ? t.quiz.anotherBatchLimitNotice
              : result.reason === "insufficient_text"
                ? t.quiz.anotherBatchUnavailable
                : result.reason === "auth" && result.message
                  ? result.message
                  : t.quiz.anotherBatchError;

        const nowMs = Date.now();
        const fallbackDue = materialQuestions.filter(
          (q) => !answeredSet.has(q.id) && isQuestionDue(q.id, state.cards, nowMs),
        );
        if (fallbackDue.length > 0) {
          startBatch(fallbackDue.slice(0, DAILY_MIN_BATCH), `mat-${materialId}`, false, materialId);
        }
        setRestartStatus(notice);
        return;
      }

      let syncedWave1Material: LocalMaterial | null = null;
      updateState((prev) => {
        const existingMat = prev.materials.find((m) => m.id === materialId);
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
              id: materialId,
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
      setActiveSession({
        key: `mat-${materialId}:b${result.batchIndex}-${Date.now()}`,
        queue: result.wave1Questions,
        errorsOnly: false,
        materialId,
      });
      void result.wave2Promise;
      return;
    }

    // Global review or demo practice
    if (state.questions.length > 0) {
      const nextDue = dueQueue.filter((q) => !answeredSet.has(q.id));
      const fallbackUnanswered =
        nextDue.length > 0 ? nextDue : state.questions.filter((q) => !answeredSet.has(q.id));
      const batch =
        fallbackUnanswered.length > 0
          ? fallbackUnanswered.slice(0, 10)
          : dueQueue.slice(0, 10);
      startBatch(batch, "review-all", false);
      return;
    }

    for (const id of lastAnsweredBatchIdsRef.current) {
      seenDemoIdsRef.current.add(id);
    }

    const orderedAreas: AreaId[] = [
      demoArea,
      ...AREAS.map((a) => a.id).filter((id) => id !== demoArea),
    ];
    const demoPool: StoredQuestion[] = [];
    const seenPoolIds = new Set<string>();
    for (const areaId of orderedAreas) {
      for (const q of getLocalizedDemoQuestions(areaId, locale)) {
        if (!seenPoolIds.has(q.id)) {
          seenPoolIds.add(q.id);
          demoPool.push(q);
        }
      }
    }

    let nextDemo = demoPool.filter(
      (q) => !seenDemoIdsRef.current.has(q.id) && !answeredSet.has(q.id),
    );
    if (nextDemo.length === 0) {
      seenDemoIdsRef.current.clear();
      nextDemo = demoPool.filter((q) => !answeredSet.has(q.id));
      if (nextDemo.length === 0) {
        nextDemo = demoPool;
      }
    }
    startBatch(nextDemo.slice(0, DAILY_MIN_BATCH), `demo-${demoArea}`, false);
  }

  function startDemoPractice() {
    const demo = getLocalizedDemoQuestions(demoArea, locale).slice(0, DAILY_MIN_BATCH);
    startBatch(demo, `demo-${demoArea}`, false);
  }

  function handleExportAnki() {
    playSfx("tap", state?.soundEnabled ?? true);
    const base = state;
    const list =
      base && base.questions.length > 0
        ? base.questions
        : getLocalizedDemoQuestions(demoArea, locale);
    const csv = toAnkiCsv(list);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "studenow-anki.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast({ message: t.studyFilters.ankiExportedToast, tone: "success" });
  }

  function handleCreateClass(ev: React.FormEvent) {
    ev.preventDefault();
    const title = newClassTitle.trim();
    if (!title) return;

    const created: LocalClass = {
      id: `local-${Date.now()}`,
      title,
      area: "psicologia",
      examDate: newClassDate || null,
      examLabel: "P1",
      shareSlug: buildShareSlug(title),
      isPublicLink: true,
    };

    updateState((prev) => ({
      ...prev,
      classes: [created, ...prev.classes],
    }));
    setNewClassTitle("");
    setNewClassDate("");
  }

  function handleExamDateChange(classId: string, examDate: string) {
    updateState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, examDate: examDate || null } : c,
      ),
    }));
  }

  const totalPendingQuestions = dueQueue.length > 0 ? dueQueue.length : DAILY_MIN_BATCH;
  const readiness = computeReadiness({
    examDate: activeClass?.examDate,
    examLabel: activeClass?.examLabel ?? "P1",
    pendingCount: totalPendingQuestions,
    doneToday: state?.answeredToday.count ?? 0,
    locale,
  });

  if (state && activeSession) {
    return (
      <AppShell>
        {studyMode === "flashcards" ? (
          <FlashcardDeck
            key={activeSession.key}
            questions={activeSession.queue}
            onExit={handleExitSession}
            exitLabel={t.study.backToStudy}
          />
        ) : (
          <QuizSession
            queue={activeSession.queue}
            state={state}
            onStateChange={updateState}
            sessionKey={activeSession.key}
            hintsLocked={entitlements ? !entitlements.hints : false}
            examDate={activeClass?.examDate}
            examLabel={activeClass?.examLabel ?? "P1"}
            errorsOnly={activeSession.errorsOnly}
            onExit={handleExitSession}
            exitLabel={t.study.backToStudy}
            onRestart={handleRestartSession}
            isRestarting={restartingBatch}
            restartStatus={restartStatus}
            onBatchComplete={(answeredIds) => {
              lastAnsweredBatchIdsRef.current = answeredIds;
              batchCompletedRef.current = true;
            }}
          />
        )}
      </AppShell>
    );
  }

  const totalQuestions = state?.questions.length ?? 0;
  const wrongCount = wrongQuestions.length;

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="font-serif text-3xl font-medium leading-[1.15] tracking-[-0.02em] text-[var(--ink)] sm:text-[36px]">
              {t.study.title}
            </h1>
            <p className="text-sm text-[var(--ink-soft)]">{t.study.subtitle}</p>
          </div>

          <Link
            href="/"
            className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-raised)]"
          >
            <Plus className="h-4 w-4 shrink-0 text-[var(--emerald-ink)]" aria-hidden="true" />
            <span>{t.study.newMaterial}</span>
          </Link>
        </header>

        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          {/* Materials + Questions Aggregate */}
          <section className="space-y-3 lg:col-span-7" data-testid="materials-aggregate">
            {materialEntries.length === 0 ? (
              <div
                className="notebook-card space-y-4 rounded-2xl p-6"
                data-testid="estudar-empty"
              >
                <div className="space-y-1.5">
                  <h2 className="text-base font-medium text-[var(--ink)]">
                    {t.study.emptyTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--ink-soft)]">
                    {t.study.emptyDesc}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/"
                    className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--ink)] bg-[var(--ink)] px-5 text-sm font-medium text-[var(--paper)] hover:opacity-90"
                  >
                    {t.study.sendFirstMaterial}
                  </Link>
                  <button
                    type="button"
                    onClick={startDemoPractice}
                    data-testid="start-demo-quiz-btn"
                    aria-label={`${t.study.practiceExamples} — ${t.study.emptyTitle}`}
                    className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[var(--line)] bg-[var(--paper)] px-4 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
                  >
                    <Play className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                    <span>{t.study.practiceExamples}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  <div className="relative flex items-center">
                    <Search
                      className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--ink-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.studyFilters.searchPlaceholder}
                      data-testid="study-search-input"
                      className="min-h-[44px] w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] py-2 pl-10 pr-12 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--emerald)] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label={t.studyFilters.clearSearch}
                        className="absolute right-0 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div
                    data-testid="study-filter-chips"
                    className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    role="group"
                    aria-label={t.studyFilters.searchPlaceholder}
                  >
                    {(
                      [
                        { id: "all", label: t.studyFilters.allChip },
                        { id: "due", label: t.studyFilters.dueChip },
                        { id: "nota", label: t.study.kinds.nota },
                        { id: "pdf", label: t.study.kinds.pdf },
                        { id: "foto", label: t.study.kinds.foto },
                        { id: "audio", label: t.study.kinds.audio },
                      ] as const
                    ).map((chip) => {
                      const active = activeFilter === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            playSfx("tap", state?.soundEnabled ?? true);
                            setActiveFilter(chip.id);
                          }}
                          className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-xs font-medium transition-colors ${
                            active
                              ? "chip-active"
                              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredMaterialEntries.length === 0 ? (
                  <div className="notebook-card space-y-3 rounded-2xl p-6 text-center">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {t.studyFilters.noMatchesTitle}
                    </p>
                    <p className="text-xs text-[var(--ink-soft)]">
                      {t.studyFilters.noMatchesDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setActiveFilter("all");
                      }}
                      className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--line-strong)] bg-[var(--paper)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-raised)]"
                    >
                      {t.studyFilters.resetFilters}
                    </button>
                  </div>
                ) : (
                  filteredMaterialEntries.map(({ material, questions, dueCount }) => (
                    <article
                      key={material.id}
                      data-testid={`material-card-${material.id}`}
                      className="notebook-card space-y-2.5 rounded-2xl p-5 transition-colors hover:border-[var(--line-strong)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <h2 className="truncate text-base font-medium text-[var(--ink)]">
                            {material.label}
                          </h2>
                          <p className="flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.study.kinds[material.kind]}</span>
                            <span>·</span>
                            <span>{tr(t.study.questionsCountBadge, { count: questions.length })}</span>
                            {dueCount > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-[var(--emerald-ink)]">
                                  {tr(t.study.dueCountBadge, { count: dueCount })}
                                </span>
                              </>
                            )}
                            {material.status === "pending" && (
                              <>
                                <span>·</span>
                                <span className="text-[var(--amber-ink)]">
                                  {t.study.statuses[material.status]}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        {questions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => startBatch(questions, `mat-${material.id}`, false, material.id)}
                            data-testid={`respond-material-${material.id}`}
                            className="tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[var(--ink)] bg-[var(--ink)] px-4 text-xs font-medium text-[var(--paper)] hover:opacity-90"
                          >
                            <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                            <span>{tr(t.study.respondBatch, { count: questions.length })}</span>
                          </button>
                        )}
                      </div>

                      {material.status === "pending" && material.pendingReason && (
                        <p className="rounded-xl border border-[var(--amber)]/25 bg-[var(--amber-soft)] px-3 py-2 text-xs text-[var(--amber-ink)]">
                          {material.pendingReason}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </>
            )}
          </section>

          {/* Right column: Readiness + Global Review + Commitment + Daily Quests + Tools */}
          <aside className="order-first space-y-4 lg:order-last lg:col-span-5">
            {state && (
              <CommitmentTrackCard state={state} onStateChange={updateState} />
            )}

            {state && (
              <StudyNudgeCard
                state={state}
                onStateChange={updateState}
                onStartAction={(nudge) => {
                  if (nudge.kind === "unfinished_material" && nudge.materialId) {
                    const mat = state.materials.find((m) => m.id === nudge.materialId);
                    if (mat && mat.questionIds.length > 0) {
                      const matQs = state.questions.filter((q) =>
                        mat.questionIds.includes(q.id),
                      );
                      if (matQs.length > 0) {
                        startBatch(matQs.slice(0, 5), `nudge-mat-${mat.id}`, false, mat.id);
                        return;
                      }
                    }
                  }
                  if (nudge.kind === "weak_topic" && wrongQuestions.length > 0) {
                    startBatch(wrongQuestions.slice(0, 5), "nudge-wrong", true);
                    return;
                  }
                  if (dueQueue.length > 0) {
                    startBatch(dueQueue.slice(0, 5), "nudge-due", false);
                    return;
                  }
                  if (state.questions.length > 0) {
                    startBatch(state.questions.slice(0, 5), "nudge-review", false);
                    return;
                  }
                  startDemoPractice();
                }}
              />
            )}

            <div className="notebook-card space-y-4 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-base font-medium text-[var(--ink)]">
                <Layers className="h-4 w-4 text-[var(--emerald-ink)]" aria-hidden="true" />
                <span>{t.study.yourReviewTitle}</span>
              </div>

              <ReadinessRing percent={readiness.percent} label={readiness.label} size={68} />

              <div className="space-y-2.5 pt-1">
                <div
                  className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-1"
                  role="group"
                  aria-label={t.study.yourReviewTitle}
                >
                  <button
                    type="button"
                    aria-pressed={studyMode === "quiz"}
                    onClick={() => {
                      playSfx("tap", loadLocalState().soundEnabled);
                      setStudyMode("quiz");
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs transition-colors ${
                      studyMode === "quiz"
                        ? "border-[var(--line)] bg-[var(--surface-raised)] font-medium text-[var(--ink)] shadow-[var(--shadow-paper)]"
                        : "border-transparent font-normal text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                    <span>Quiz</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={studyMode === "flashcards"}
                    data-testid="study-mode-flashcards"
                    onClick={() => {
                      playSfx("tap", loadLocalState().soundEnabled);
                      setStudyMode("flashcards");
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs transition-colors ${
                      studyMode === "flashcards"
                        ? "border-[var(--line)] bg-[var(--surface-raised)] font-medium text-[var(--ink)] shadow-[var(--shadow-paper)]"
                        : "border-transparent font-normal text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <PixelCardsIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>Flashcards</span>
                  </button>
                </div>

                {dueQueue.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => startBatch(dueQueue.slice(0, 10), "review-all")}
                    data-testid="start-quiz-btn"
                    className="tactile-btn btn-primary-sheen flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-2.5 text-sm font-medium text-white hover:opacity-95"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                    <span>{tr(t.study.reviewAll, { count: dueQueue.length })}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startDemoPractice}
                    data-testid="start-quiz-btn"
                    aria-label={`${t.study.practiceExamples} — ${t.study.yourReviewTitle}`}
                    className="tactile-btn btn-primary-sheen flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-2.5 text-sm font-medium text-white hover:opacity-95"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                    <span>{t.study.practiceExamples}</span>
                  </button>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {entitlements?.errorMode && wrongCount > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        startBatch(wrongQuestions.slice(0, DAILY_MIN_BATCH), "errors", true)
                      }
                      className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-xs font-medium text-[var(--coral-ink)] hover:underline"
                    >
                      {tr(t.study.redoWrong, { count: wrongCount })}
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={handleExportAnki}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] hover:underline"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.study.exportAnkiCsv}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Optional exam date & turma link */}
            {state && <DailyQuestsCard quests={state.quests} />}

            <div className="notebook-card rounded-2xl p-4">
              <button
                type="button"
                onClick={() => setShowFolderTools((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-1 text-left text-sm font-medium text-[var(--ink)]"
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                  <span>{t.study.examAndClassToggle}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform ${
                    showFolderTools ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showFolderTools && (
                <div className="mt-3 space-y-4 border-t border-[var(--line)] pt-4">
                  {activeClass && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--ink)]">
                          {(activeClass.id === "turma-local" || activeClass.id === "local-psico-1") &&
                          activeClass.title === "Minha turma"
                            ? t.study.defaultClassTitle
                            : activeClass.title}
                        </span>
                        <Link
                          href={`/t/${activeClass.shareSlug}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
                        >
                          <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                          <span>{t.study.shareClass}</span>
                        </Link>
                      </div>

                      <label className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-soft)]">
                        <span>{tr(t.study.examLabelPrefix, { label: activeClass.examLabel })}</span>
                        <input
                          type="date"
                          value={activeClass.examDate ?? ""}
                          onChange={(e) => handleExamDateChange(activeClass.id, e.target.value)}
                          className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)] focus:border-[var(--emerald)] focus:outline-none"
                        />
                      </label>
                    </div>
                  )}

                  <form
                    onSubmit={handleCreateClass}
                    className="space-y-2 border-t border-[var(--line)] pt-3"
                  >
                    <input
                      type="text"
                      value={newClassTitle}
                      onChange={(e) => setNewClassTitle(e.target.value)}
                      placeholder={t.study.newClassPlaceholder}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--emerald)] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={newClassDate}
                        onChange={(e) => setNewClassDate(e.target.value)}
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)] focus:border-[var(--emerald)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="tactile-btn inline-flex min-h-[44px] items-center gap-1 rounded-xl border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
                      >
                        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t.study.saveClass}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
