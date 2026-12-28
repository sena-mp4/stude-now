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
  Share2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AreaId } from "@/config/areas";
import { DAILY_MIN_BATCH, TRIAL_DAYS } from "@/config/plans";
import { toAnkiCsv } from "@/domain/anki";
import { DEMO_QUESTIONS } from "@/domain/demo-bank";
import type { StoredQuestion } from "@/domain/question";
import { computeReadiness } from "@/domain/readiness";
import { getEntitlements } from "@/domain/trial";
import { useI18n } from "@/i18n/context";
import { getLocalizedDemoQuestions } from "@/i18n/demo-bank";
import {
  buildShareSlug,
  loadLocalState,
  mergeRemoteStudyData,
  saveLocalState,
  type LocalAppState,
  type LocalClass,
  type LocalMaterial,
} from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { fetchRemoteStudyData } from "@/services/sync";
import { AppShell } from "@/ui/AppShell";
import { DailyQuestsCard } from "@/ui/DailyQuestsCard";
import { FlashcardDeck } from "@/ui/FlashcardDeck";
import { PixelCardsIcon } from "@/ui/PixelIcons";
import { QuizSession } from "@/ui/QuizSession";
import { ReadinessRing } from "@/ui/ReadinessRing";

interface StudyClientProps {
  demoArea?: AreaId;
  onlyErrors?: boolean;
  startPractice?: boolean;
}

interface ActiveQuizSession {
  key: string;
  queue: StoredQuestion[];
  errorsOnly: boolean;
}

const MS_PER_DAY = 86_400_000;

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

  function startBatch(questions: StoredQuestion[], keyPrefix: string, errorsFlag = false) {
    if (questions.length === 0) return;
    playSfx("tap", state?.soundEnabled ?? true);
    setActiveSession({
      key: `${keyPrefix}-${Date.now()}`,
      queue: questions,
      errorsOnly: errorsFlag,
    });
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
            onExit={() => setActiveSession(null)}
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
            onExit={() => setActiveSession(null)}
            exitLabel={t.study.backToStudy}
            onRestart={() =>
              startBatch(
                activeSession.queue,
                activeSession.errorsOnly ? "errors" : "review",
                activeSession.errorsOnly,
              )
            }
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
            <h1 className="text-2xl font-black tracking-tight text-[var(--ink)] sm:text-3xl">
              {t.study.title}
            </h1>
            <p className="text-sm font-medium text-[var(--ink-soft)]">{t.study.subtitle}</p>
          </div>

          <Link
            href="/"
            className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-xs font-extrabold text-white sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.study.newMaterial}</span>
          </Link>
        </header>

        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          {/* Materials + Questions Aggregate */}
          <section className="space-y-4 lg:col-span-7" data-testid="materials-aggregate">
            {materialEntries.length === 0 ? (
              <div
                className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
                data-testid="estudar-empty"
              >
                <div className="space-y-1.5">
                  <h2 className="text-xl font-extrabold text-[var(--ink)]">
                    {t.study.emptyTitle}
                  </h2>
                  <p className="text-sm font-medium text-[var(--ink-soft)]">
                    {t.study.emptyDesc}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/"
                    className="tactile-btn inline-flex min-h-[46px] items-center justify-center rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 text-sm font-extrabold text-white"
                  >
                    {t.study.sendFirstMaterial}
                  </Link>
                  <button
                    type="button"
                    onClick={startDemoPractice}
                    data-testid="start-demo-quiz-btn"
                    className="tactile-btn inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 text-sm font-extrabold text-[var(--ink)]"
                  >
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.study.practiceExamples}</span>
                  </button>
                </div>
              </div>
            ) : (
              materialEntries.map(({ material, questions, dueCount }) => (
                <article
                  key={material.id}
                  data-testid={`material-card-${material.id}`}
                  className="space-y-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--paper-elevated)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--ink-soft)]">
                          <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {t.study.kinds[material.kind]}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            material.status === "pending"
                              ? "bg-[var(--amber-soft)] text-[var(--amber-ink)]"
                              : "bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                          }`}
                        >
                          {t.study.statuses[material.status]}
                        </span>
                        {dueCount > 0 && (
                          <span className="rounded-full bg-[var(--cobalt-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--cobalt-ink)]">
                            {tr(t.study.dueCountBadge, { count: dueCount })}
                          </span>
                        )}
                      </div>
                      <h2 className="truncate text-lg font-extrabold text-[var(--ink)]">
                        {material.label}
                      </h2>
                    </div>

                    {questions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => startBatch(questions, `mat-${material.id}`)}
                        data-testid={`respond-material-${material.id}`}
                        className="tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-xs font-extrabold text-white"
                      >
                        <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                        <span>{tr(t.study.respondBatch, { count: questions.length })}</span>
                      </button>
                    )}
                  </div>

                  {material.excerpt && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {material.excerpt}
                    </p>
                  )}

                  {material.status === "pending" && material.pendingReason && (
                    <p className="rounded-xl bg-[var(--amber-soft)]/60 px-3 py-2 text-xs font-semibold text-[var(--amber-ink)]">
                      {material.pendingReason}
                    </p>
                  )}

                  {questions.length > 0 && (
                    <ul className="space-y-1.5 border-t border-[var(--line)] pt-3">
                      {questions.slice(0, 4).map((q) => (
                        <li
                          key={q.id}
                          className="flex items-start justify-between gap-2 text-xs text-[var(--ink-soft)]"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            <strong className="font-bold text-[var(--ink)]">
                              {q.title_tag}:
                            </strong>{" "}
                            {q.stem}
                          </span>
                        </li>
                      ))}
                      {questions.length > 4 && (
                        <li className="text-[11px] font-bold text-[var(--ink-muted)]">
                          {tr(t.study.moreQuestionsInMaterial, {
                            count: questions.length - 4,
                          })}
                        </li>
                      )}
                    </ul>
                  )}
                </article>
              ))
            )}
          </section>

          {/* Right column: Readiness + Global Review + Daily Quests + Tools */}
          <aside className="order-first space-y-4 lg:order-last lg:col-span-5">
            <div className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-lg font-extrabold text-[var(--ink)]">
                  <Layers className="h-4 w-4 text-[var(--emerald-ink)]" aria-hidden="true" />
                  <span>{t.study.yourReviewTitle}</span>
                </span>
                {totalQuestions > 0 && (
                  <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--emerald-ink)]">
                    {tr(t.study.questionsCountBadge, { count: totalQuestions })}
                  </span>
                )}
              </div>

              <ReadinessRing percent={readiness.percent} label={readiness.label} size={74} />

              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={t.study.yourReviewTitle}>
                  <button
                    type="button"
                    aria-pressed={studyMode === "quiz"}
                    onClick={() => {
                      playSfx("tap", loadLocalState().soundEnabled);
                      setStudyMode("quiz");
                    }}
                    className={`tactile-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold ${
                      studyMode === "quiz"
                        ? "border-[var(--emerald-bright)] border-b-[var(--emerald-dark)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                        : "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-soft)]"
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
                    className={`tactile-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold ${
                      studyMode === "flashcards"
                        ? "border-[var(--cobalt-accent)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]"
                        : "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-soft)]"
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
                    className="tactile-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-3 text-sm font-extrabold text-white"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                    <span>{tr(t.study.reviewAll, { count: dueQueue.length })}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startDemoPractice}
                    data-testid="start-quiz-btn"
                    className="tactile-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-3 text-sm font-extrabold text-white"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                    <span>{t.study.practiceExamples}</span>
                  </button>
                )}

                {entitlements?.errorMode && wrongCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      startBatch(wrongQuestions.slice(0, DAILY_MIN_BATCH), "errors", true)
                    }
                    className="tactile-btn flex min-h-[46px] w-full items-center justify-center rounded-2xl border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] px-4 text-xs font-extrabold text-[var(--coral-ink)]"
                  >
                    {tr(t.study.redoWrong, { count: wrongCount })}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportAnki}
                  className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-4 text-xs font-extrabold text-[var(--ink)]"
                >
                  <Download className="h-4 w-4 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
                  <span>{t.study.exportAnkiCsv}</span>
                </button>
              </div>
            </div>

            {state && <DailyQuestsCard quests={state.quests} />}

            {/* Optional exam date & turma link */}
            <div className="rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-4">
              <button
                type="button"
                onClick={() => setShowFolderTools((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-1 text-left text-sm font-extrabold text-[var(--ink)]"
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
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
                <div className="mt-3 space-y-4 border-t-2 border-[var(--line)] pt-4">
                  {activeClass && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--ink)]">
                          {(activeClass.id === "turma-local" || activeClass.id === "local-psico-1") &&
                          activeClass.title === "Minha turma"
                            ? t.study.defaultClassTitle
                            : activeClass.title}
                        </span>
                        <Link
                          href={`/t/${activeClass.shareSlug}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--cobalt)] bg-[var(--cobalt-soft)] px-3 text-xs font-extrabold text-[var(--cobalt-ink)]"
                        >
                          <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.study.shareClass}</span>
                        </Link>
                      </div>

                      <label className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--ink-soft)]">
                        <span>{tr(t.study.examLabelPrefix, { label: activeClass.examLabel })}</span>
                        <input
                          type="date"
                          value={activeClass.examDate ?? ""}
                          onChange={(e) => handleExamDateChange(activeClass.id, e.target.value)}
                          className="min-h-[44px] rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)]"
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
                      className="min-h-[44px] w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3 text-xs text-[var(--ink)]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={newClassDate}
                        onChange={(e) => setNewClassDate(e.target.value)}
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)]"
                      />
                      <button
                        type="submit"
                        className="tactile-btn inline-flex min-h-[44px] items-center gap-1 rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-extrabold text-[var(--ink)]"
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
