"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Play,
  Plus,
  RotateCcw,
  Share2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AREAS, getAreaConfig, type AreaId } from "@/config/areas";
import { DAILY_MIN_BATCH } from "@/config/plans";
import { getDemoQuestions } from "@/domain/demo-bank";
import {
  deserializeCard,
  newCard,
  previewDue,
  review,
  serializeCard,
  type FsrsRatingKey,
} from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";
import { computeReadiness } from "@/domain/readiness";
import { registerStudyDay, toDayKey } from "@/domain/streak";
import { getEntitlements } from "@/domain/trial";
import {
  buildShareSlug,
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type LocalAppState,
  type LocalClass,
  type PendingMaterial,
} from "@/services/local-store";
import { syncQuestionReview } from "@/services/sync";
import { AppShell } from "@/ui/AppShell";
import { CaptureBox } from "@/ui/CaptureBox";
import { LoginPrompt } from "@/ui/LoginPrompt";
import { ProgressBar } from "@/ui/ProgressBar";
import { QuestionCard } from "@/ui/QuestionCard";
import { ReadinessRing } from "@/ui/ReadinessRing";
import { SketchAreaIcon } from "@/ui/SketchIcons";

interface StudyClientProps {
  initialArea: AreaId;
  onlyErrors?: boolean;
  startInQuiz?: boolean;
}

type StudyMode = "material" | "questoes";

export function StudyClient({
  initialArea,
  onlyErrors = false,
  startInQuiz = false,
}: StudyClientProps) {
  const [area, setArea] = useState<AreaId>(initialArea);
  const [mode, setMode] = useState<StudyMode>(startInQuiz ? "questoes" : "material");
  const [errorsOnly, setErrorsOnly] = useState(onlyErrors);
  const [state, setState] = useState<LocalAppState | null>(null);
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [lastStreakEvent, setLastStreakEvent] = useState<string | null>(null);
  const [previewDates, setPreviewDates] = useState<Record<FsrsRatingKey, Date> | null>(null);
  const [showFolderTools, setShowFolderTools] = useState(false);
  const [newClassTitle, setNewClassTitle] = useState("");
  const [newClassDate, setNewClassDate] = useState("");

  useEffect(() => {
    setArea((prev) => {
      if (prev !== initialArea) {
        setIndex(0);
        setCorrectCount(0);
        setCompleted(false);
        setErrorsOnly(false);
      }
      return initialArea;
    });
  }, [initialArea]);

  useEffect(() => {
    setState(loadLocalState());
  }, []);

  const areaConfig = getAreaConfig(area);

  const entitlements = useMemo(() => {
    if (!state) return null;
    return getEntitlements({ trialStartedAt: state.trialStartedAt });
  }, [state]);

  const activeClass = useMemo(() => {
    if (!state) return null;
    return state.classes.find((c) => c.area === area) ?? state.classes[0] ?? null;
  }, [area, state]);

  const queue: StoredQuestion[] = useMemo(() => {
    const demo = getDemoQuestions(area);
    if (!state) return demo.slice(0, DAILY_MIN_BATCH);

    const custom = state.questions.filter((q) => q.area === area);
    const pool = custom.length > 0 ? [...custom, ...demo] : demo;

    if (errorsOnly && entitlements?.errorMode) {
      const wrongSet = new Set(state.wrongQuestionIds);
      const filtered = pool.filter((q) => wrongSet.has(q.id));
      if (filtered.length > 0) return filtered.slice(0, DAILY_MIN_BATCH);
    }

    return pool.slice(0, DAILY_MIN_BATCH);
  }, [area, entitlements?.errorMode, errorsOnly, state]);

  const currentQuestion = queue[index] ?? null;

  useEffect(() => {
    let active = true;
    if (mode !== "questoes" || !currentQuestion) {
      setPreviewDates(null);
      return;
    }

    const storedCard = state?.cards[currentQuestion.id];
    const card = storedCard ? deserializeCard(storedCard) : newCard(new Date());

    previewDue(card, new Date())
      .then((dates) => {
        if (active) setPreviewDates(dates);
      })
      .catch(() => {
        if (active) setPreviewDates(null);
      });

    return () => {
      active = false;
    };
  }, [currentQuestion, mode, state?.cards]);

  function updateState(updater: (prev: LocalAppState) => LocalAppState) {
    setState((prev) => {
      const base = prev ?? loadLocalState();
      const next = updater(base);
      saveLocalState(next);
      return next;
    });
  }

  function switchArea(nextArea: AreaId) {
    setArea(nextArea);
    setIndex(0);
    setCorrectCount(0);
    setCompleted(false);
    setErrorsOnly(false);
    updateState((prev) => ({ ...prev, selectedArea: nextArea }));
  }

  function startQuiz(withErrorsOnly = false) {
    setErrorsOnly(withErrorsOnly);
    setIndex(0);
    setCorrectCount(0);
    setCompleted(false);
    setLastStreakEvent(null);
    setMode("questoes");
  }

  function handleQuestionsGenerated(
    questions: StoredQuestion[],
    _label: string,
    options?: { autoStart?: boolean },
  ) {
    const autoStart = options?.autoStart ?? true;
    updateState((prev) => {
      const seenIds = new Set(prev.questions.map((q) => q.id));
      const seenStems = new Set(
        prev.questions.map((q) => q.stem.trim().toLowerCase().replace(/\s+/g, " ")),
      );
      const fresh = questions.filter((q) => {
        const stemKey = q.stem.trim().toLowerCase().replace(/\s+/g, " ");
        if (seenIds.has(q.id) || seenStems.has(stemKey)) return false;
        seenIds.add(q.id);
        seenStems.add(stemKey);
        return true;
      });
      return {
        ...prev,
        selectedArea: area,
        questions: autoStart ? [...fresh, ...prev.questions] : [...prev.questions, ...fresh],
      };
    });
    if (autoStart) {
      startQuiz(false);
    }
  }

  function handlePendingSaved(material: PendingMaterial) {
    updateState((prev) => ({
      ...prev,
      pendingMaterials: [material, ...prev.pendingMaterials],
    }));
  }

  function handleCreateClass(ev: React.FormEvent) {
    ev.preventDefault();
    const title = newClassTitle.trim();
    if (!title) return;

    const created: LocalClass = {
      id: `local-${Date.now()}`,
      title,
      area,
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

  const handleAnswered = useCallback(
    (isCorrect: boolean) => {
      if (!currentQuestion) return;
      if (isCorrect) {
        setCorrectCount((c) => c + 1);
      }

      setState((prev) => {
        const base = prev ?? createDefaultState();
        const wrongSet = new Set(base.wrongQuestionIds);
        if (isCorrect) {
          wrongSet.delete(currentQuestion.id);
        } else {
          wrongSet.add(currentQuestion.id);
        }

        const shouldPromptLogin = isCorrect && !base.hasSeenLoginPrompt;
        if (shouldPromptLogin) {
          setShowLoginPrompt(true);
        }

        const next: LocalAppState = {
          ...base,
          selectedArea: area,
          wrongQuestionIds: Array.from(wrongSet),
          hasSeenLoginPrompt: base.hasSeenLoginPrompt || shouldPromptLogin,
        };
        saveLocalState(next);
        return next;
      });
    },
    [area, currentQuestion],
  );

  const handleRate = useCallback(
    async (grade: FsrsRatingKey) => {
      if (!currentQuestion) return;
      const now = new Date();
      const baseState = state ?? loadLocalState();
      const storedCard = baseState.cards[currentQuestion.id];
      const inputCard = storedCard ? deserializeCard(storedCard) : newCard(now);

      const { card: nextCard } = await review(inputCard, grade, now);
      const serialized = serializeCard(nextCard);

      const todayKey = toDayKey(now);
      const doneToday =
        baseState.answeredToday.day === todayKey ? baseState.answeredToday.count + 1 : 1;

      const isLastInBatch = index + 1 >= queue.length;
      let nextStreak = baseState.streak;
      if (isLastInBatch) {
        const streakRes = registerStudyDay(baseState.streak, now);
        nextStreak = streakRes.state;
        if (streakRes.usedFreeze) {
          setLastStreakEvent("Escudo mensal usado para manter sua sequência.");
        } else if (streakRes.changed) {
          setLastStreakEvent(`Sequência atualizada: ${nextStreak.count} dia(s).`);
        } else {
          setLastStreakEvent("Lote de hoje fechado.");
        }
      }

      const nextState: LocalAppState = {
        ...baseState,
        cards: {
          ...baseState.cards,
          [currentQuestion.id]: serialized,
        },
        streak: nextStreak,
        answeredToday: {
          day: todayKey,
          count: doneToday,
        },
      };

      saveLocalState(nextState);
      setState(nextState);
      void syncQuestionReview(currentQuestion, serialized);

      if (isLastInBatch) {
        setCompleted(true);
      } else {
        setIndex((i) => i + 1);
      }
    },
    [currentQuestion, index, queue.length, state],
  );

  const readiness = computeReadiness({
    examDate: activeClass?.examDate,
    examLabel: activeClass?.examLabel ?? "P1",
    pendingCount: Math.max(0, queue.length - index),
    doneToday: state?.answeredToday.count ?? 0,
  });

  const wrongCount = state?.wrongQuestionIds.length ?? 0;
  const customForArea = state?.questions.filter((q) => q.area === area).length ?? 0;
  const pendingCount = state?.pendingMaterials.length ?? 0;
  const gradeScore = queue.length > 0 ? ((correctCount / queue.length) * 10).toFixed(1).replace(".", ",") : "0,0";

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl space-y-5">
        {/* Theme switcher pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Temas">
            {AREAS.map((item) => {
              const selected = item.id === area;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchArea(item.id)}
                  aria-pressed={selected}
                  className={`tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-bold sm:text-sm ${
                    selected
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                      : "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  }`}
                >
                  <SketchAreaIcon area={item.id} className="h-5 w-5 shrink-0" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* 1-tap toggle between Material and Questões */}
          <div className="inline-flex rounded-2xl border-2 border-[var(--line)] bg-[var(--paper-elevated)] p-1">
            <button
              type="button"
              onClick={() => setMode("material")}
              aria-pressed={mode === "material"}
              data-testid="mode-material"
              className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm ${
                mode === "material"
                  ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-paper)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              Material
            </button>
            <button
              type="button"
              onClick={() => startQuiz(false)}
              aria-pressed={mode === "questoes"}
              data-testid="mode-questoes"
              className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm ${
                mode === "questoes"
                  ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-paper)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              Questões ({queue.length})
            </button>
          </div>
        </div>

        {/* VIEW 1: MATERIAL FIRST (default when opening Estudar) */}
        {mode === "material" && (
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-7">
              <CaptureBox
                area={area}
                classId={activeClass?.id ?? `local-${area}`}
                audioLocked={entitlements ? !entitlements.audio : false}
                onQuestionsGenerated={handleQuestionsGenerated}
                onPendingSaved={handlePendingSaved}
              />

              {pendingCount > 0 && (
                <div className="rounded-2xl border-2 border-dashed border-[var(--amber)] bg-[var(--amber-soft)]/70 px-4 py-3 text-xs font-medium text-[var(--ink)]">
                  {pendingCount} material(is) salvo(s) localmente aguardando geração.
                </div>
              )}
            </div>

            {/* Right column: Readiness + Instant Start Quiz + Optional Exam/Class Drawer */}
            <aside className="space-y-4 lg:col-span-5">
              <div className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-lg font-semibold text-[var(--ink)]">
                    {areaConfig.label}
                  </span>
                  {customForArea > 0 && (
                    <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--emerald-ink)]">
                      +{customForArea} suas
                    </span>
                  )}
                </div>

                <ReadinessRing percent={readiness.percent} label={readiness.label} size={76} />

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => startQuiz(false)}
                    data-testid="start-quiz-btn"
                    className="tactile-btn flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-5 py-3 text-sm font-bold text-white"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Responder {queue.length} questões</span>
                  </button>

                  {entitlements?.errorMode && wrongCount > 0 && (
                    <button
                      type="button"
                      onClick={() => startQuiz(true)}
                      className="tactile-btn flex min-h-[46px] w-full items-center justify-center rounded-2xl border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] px-4 text-xs font-bold text-[var(--coral-ink)]"
                    >
                      Refazer erradas ({wrongCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Optional exam date & turma link — tucked cleanly inside a toggle */}
              <div className="rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-4">
                <button
                  type="button"
                  onClick={() => setShowFolderTools((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-1 text-left text-sm font-bold text-[var(--ink)]"
                >
                  <span className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-[var(--cobalt)]" aria-hidden="true" />
                    Data da prova e turma
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[var(--ink-muted)] transition-transform ${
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
                          <span className="text-xs font-bold text-[var(--ink)]">
                            {activeClass.title}
                          </span>
                          <Link
                            href={`/t/${activeClass.shareSlug}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--cobalt)] bg-[var(--cobalt-soft)] px-3 text-xs font-bold text-[var(--cobalt-ink)]"
                          >
                            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Compartilhar turma
                          </Link>
                        </div>

                        <label className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-soft)]">
                          <span>Prova ({activeClass.examLabel})</span>
                          <input
                            type="date"
                            value={activeClass.examDate ?? ""}
                            onChange={(e) => handleExamDateChange(activeClass.id, e.target.value)}
                            className="min-h-[44px] rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)]"
                          />
                        </label>
                      </div>
                    )}

                    <form onSubmit={handleCreateClass} className="space-y-2 border-t border-[var(--line)] pt-3">
                      <input
                        type="text"
                        value={newClassTitle}
                        onChange={(e) => setNewClassTitle(e.target.value)}
                        placeholder="Nova pasta (ex.: Neuropsicologia)"
                        className="min-h-[44px] w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3 text-xs text-[var(--ink)]"
                      />
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={newClassDate}
                          onChange={(e) => setNewClassDate(e.target.value)}
                          className="min-h-[44px] flex-1 rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)]"
                        />
                        <button
                          type="submit"
                          className="tactile-btn inline-flex min-h-[44px] items-center gap-1 rounded-xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-bold text-[var(--ink)]"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Salvar
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* VIEW 2: SPACIOUS QUIZ CANVAS */}
        {mode === "questoes" && (
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-paper)]">
              <button
                type="button"
                onClick={() => setMode("material")}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Material
              </button>

              <ReadinessRing percent={readiness.percent} label={readiness.label} size={68} />

              {errorsOnly && (
                <span className="rounded-full bg-[var(--coral-soft)] px-3 py-1 text-xs font-bold text-[var(--coral-ink)]">
                  Só erradas
                </span>
              )}
            </div>

            {!completed && currentQuestion && (
              <>
                <ProgressBar answered={index} total={queue.length} />

                {showLoginPrompt && (
                  <LoginPrompt onDismiss={() => setShowLoginPrompt(false)} />
                )}

                <QuestionCard
                  question={currentQuestion}
                  previewDates={previewDates}
                  hintsLocked={entitlements ? !entitlements.hints : false}
                  onAnswered={handleAnswered}
                  onRate={handleRate}
                />
              </>
            )}

            {completed && (
              <section
                className="space-y-5 rounded-3xl border-2 border-[var(--emerald)] bg-[var(--emerald-soft)] p-6 text-center shadow-[var(--shadow-card)] sm:p-8"
                data-testid="batch-complete"
              >
                <div className="mx-auto inline-flex flex-col items-center rounded-3xl border-2 border-[var(--emerald)] bg-[var(--surface)] px-8 py-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Sua nota
                  </span>
                  <span
                    className="font-serif text-5xl font-bold text-[var(--emerald-ink)]"
                    data-testid="batch-grade"
                  >
                    {gradeScore}
                  </span>
                  <span className="mt-1 text-xs font-semibold text-[var(--ink-soft)]">
                    {correctCount} de {queue.length} acertos
                  </span>
                </div>

                <p className="text-sm font-medium text-[var(--ink)]">
                  {lastStreakEvent ?? "Lote concluído."}
                </p>

                <div className="mx-auto flex max-w-sm flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => startQuiz(false)}
                    className="tactile-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Fazer outro lote
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("material")}
                    className="tactile-btn flex min-h-[48px] w-full items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-bold text-[var(--ink)]"
                  >
                    Enviar novo material
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
