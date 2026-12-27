"use client";

import Link from "next/link";
import { ArrowLeft, Keyboard, RotateCcw } from "lucide-react";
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
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type LocalAppState,
} from "@/services/local-store";
import { syncQuestionReview } from "@/services/sync";
import { AppShell } from "@/ui/AppShell";
import { LoginPrompt } from "@/ui/LoginPrompt";
import { ProgressBar } from "@/ui/ProgressBar";
import { QuestionCard } from "@/ui/QuestionCard";
import { ReadinessRing } from "@/ui/ReadinessRing";
import { StreakBadge } from "@/ui/StreakBadge";

interface StudyClientProps {
  initialArea: AreaId;
  onlyErrors?: boolean;
}

export function StudyClient({ initialArea, onlyErrors = false }: StudyClientProps) {
  const [state, setState] = useState<LocalAppState | null>(null);
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [lastStreakEvent, setLastStreakEvent] = useState<string | null>(null);
  const [previewDates, setPreviewDates] = useState<Record<FsrsRatingKey, Date> | null>(null);

  useEffect(() => {
    const loaded = loadLocalState();
    setState(loaded);
  }, []);

  const areaConfig = getAreaConfig(initialArea);

  const entitlements = useMemo(() => {
    if (!state) return null;
    return getEntitlements({ trialStartedAt: state.trialStartedAt });
  }, [state]);

  const queue: StoredQuestion[] = useMemo(() => {
    const demo = getDemoQuestions(initialArea);
    if (!state) return demo.slice(0, DAILY_MIN_BATCH);

    const custom = state.questions.filter((q) => q.area === initialArea);
    const pool = custom.length > 0 ? [...custom, ...demo] : demo;

    if (onlyErrors && entitlements?.errorMode) {
      const wrongSet = new Set(state.wrongQuestionIds);
      const filtered = pool.filter((q) => wrongSet.has(q.id));
      if (filtered.length > 0) return filtered.slice(0, DAILY_MIN_BATCH);
    }

    return pool.slice(0, DAILY_MIN_BATCH);
  }, [entitlements?.errorMode, initialArea, onlyErrors, state]);

  const currentQuestion = queue[index] ?? null;

  useEffect(() => {
    let active = true;
    if (!currentQuestion) {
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
  }, [currentQuestion, state?.cards]);

  const handleAnswered = useCallback(
    (isCorrect: boolean) => {
      if (!currentQuestion) return;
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
          selectedArea: initialArea,
          wrongQuestionIds: Array.from(wrongSet),
          hasSeenLoginPrompt: base.hasSeenLoginPrompt || shouldPromptLogin,
        };
        saveLocalState(next);
        return next;
      });
    },
    [currentQuestion, initialArea],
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
          setLastStreakEvent("Congelamento mensal usado para salvar sua sequência.");
        } else if (streakRes.changed) {
          setLastStreakEvent(`Sequência atualizada: ${nextStreak.count} dia(s).`);
        } else {
          setLastStreakEvent("Lote de hoje concluído.");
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

  const activeClass = state?.classes.find((c) => c.area === initialArea) ?? state?.classes[0];
  const readiness = computeReadiness({
    examDate: activeClass?.examDate,
    examLabel: activeClass?.examLabel ?? "P1",
    pendingCount: Math.max(0, queue.length - index),
    doneToday: state?.answeredToday.count ?? 0,
  });

  function restartBatch() {
    setIndex(0);
    setCompleted(false);
    setLastStreakEvent(null);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl lg:grid lg:grid-cols-[minmax(0,640px)_280px] lg:items-start lg:gap-8">
        {/* Main Reading Column */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-soft)]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Áreas
              </Link>
              <span className="text-sm font-medium text-[var(--ink)]">{areaConfig.label}</span>
            </div>

            {onlyErrors && (
              <span className="rounded-full border border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-3 py-1 text-xs font-medium text-[var(--terracotta)]">
                Fila só erradas
              </span>
            )}
          </div>

          {/* Mobile compact readiness strip */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 lg:hidden">
            <ReadinessRing percent={readiness.percent} label={readiness.label} size={40} />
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
              className="space-y-4 rounded-2xl border border-[var(--sage)] bg-[var(--sage-soft)] p-6 text-center shadow-[var(--shadow-card)] sm:p-8"
              data-testid="batch-complete"
            >
              <h1 className="font-serif text-3xl text-[var(--ink)]">Lote concluído</h1>
              <p className="text-sm text-[var(--ink)]">
                {lastStreakEvent ?? "Você fechou o lote mínimo de hoje."}
              </p>
              <div className="mx-auto flex max-w-sm flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={restartBatch}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-4 py-2 text-sm font-medium text-[var(--paper)]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Revisar outro lote
                </button>
                <Link
                  href="/painel"
                  className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)]"
                >
                  Ir para cadernos e enviar material
                </Link>
              </div>
            </section>
          )}
        </div>

        {/* Desktop Context Rail */}
        <aside className="hidden space-y-4 lg:sticky lg:top-8 lg:block">
          <div className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-paper)]">
            <ReadinessRing percent={readiness.percent} label={readiness.label} />
            <div className="border-t border-[var(--line)] pt-4">
              <StreakBadge
                count={state?.streak.count ?? 0}
                freezeAvailable={state?.streak.freezeAvailable ?? true}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Trocar área</p>
            <div className="grid grid-cols-1 gap-1.5">
              {AREAS.map((a) => {
                const active = a.id === initialArea;
                return (
                  <Link
                    key={a.id}
                    href={`/estudar?area=${a.id}`}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm transition-colors ${
                      active
                        ? "bg-[var(--paper-elevated)] font-medium text-[var(--ink)]"
                        : "text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {a.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper-elevated)] p-4 text-xs text-[var(--ink-soft)]">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-[var(--ink)]">
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
              Atalhos de teclado
            </p>
            <p>
              Use <kbd className="rounded border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">1</kbd>–
              <kbd className="rounded border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">5</kbd>{" "}
              para escolher e{" "}
              <kbd className="rounded border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd>{" "}
              para confirmar.
            </p>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
