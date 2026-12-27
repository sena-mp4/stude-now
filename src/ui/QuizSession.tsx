"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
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
import {
  createDefaultState,
  loadLocalState,
  type LocalAppState,
} from "@/services/local-store";
import { syncQuestionReview } from "@/services/sync";
import { LoginPrompt } from "@/ui/LoginPrompt";
import { ProgressBar } from "@/ui/ProgressBar";
import { QuestionCard } from "@/ui/QuestionCard";
import { ReadinessRing } from "@/ui/ReadinessRing";

interface QuizSessionProps {
  queue: StoredQuestion[];
  state: LocalAppState;
  onStateChange: (updater: (prev: LocalAppState) => LocalAppState) => void;
  sessionKey: string;
  hintsLocked?: boolean;
  examDate?: string | null;
  examLabel?: string;
  errorsOnly?: boolean;
  onExit?: () => void;
  exitLabel?: string;
  onRestart?: () => void;
  restartLabel?: string;
  extraCompleteAction?: ReactNode;
}

export function QuizSession({
  queue,
  state,
  onStateChange,
  sessionKey,
  hintsLocked = false,
  examDate = null,
  examLabel = "P1",
  errorsOnly = false,
  onExit,
  exitLabel = "Voltar",
  onRestart,
  restartLabel = "Fazer outro lote",
  extraCompleteAction,
}: QuizSessionProps) {
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [lastStreakEvent, setLastStreakEvent] = useState<string | null>(null);
  const [previewDates, setPreviewDates] = useState<Record<FsrsRatingKey, Date> | null>(null);

  useEffect(() => {
    setIndex(0);
    setCorrectCount(0);
    setCompleted(false);
    setLastStreakEvent(null);
  }, [sessionKey]);

  const currentQuestion = queue[index] ?? null;

  useEffect(() => {
    let active = true;
    if (completed || !currentQuestion) {
      setPreviewDates(null);
      return;
    }

    const storedCard = state.cards[currentQuestion.id];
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
  }, [completed, currentQuestion, state.cards]);

  const handleAnswered = useCallback(
    (isCorrect: boolean) => {
      if (!currentQuestion) return;
      if (isCorrect) {
        setCorrectCount((c) => c + 1);
      }

      onStateChange((prev) => {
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

        return {
          ...base,
          wrongQuestionIds: Array.from(wrongSet),
          hasSeenLoginPrompt: base.hasSeenLoginPrompt || shouldPromptLogin,
        };
      });
    },
    [currentQuestion, onStateChange],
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

      onStateChange((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [currentQuestion.id]: serialized,
        },
        streak: nextStreak,
        answeredToday: {
          day: todayKey,
          count: doneToday,
        },
      }));

      void syncQuestionReview(currentQuestion, serialized);

      if (isLastInBatch) {
        setCompleted(true);
      } else {
        setIndex((i) => i + 1);
      }
    },
    [currentQuestion, index, onStateChange, queue.length, state],
  );

  const readiness = computeReadiness({
    examDate,
    examLabel,
    pendingCount: Math.max(0, queue.length - index),
    doneToday: state.answeredToday.count ?? 0,
  });

  const gradeScore =
    queue.length > 0
      ? ((correctCount / queue.length) * 10).toFixed(1).replace(".", ",")
      : "0,0";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-paper)]">
        {onExit ? (
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {exitLabel}
          </button>
        ) : (
          <span className="text-xs font-bold text-[var(--ink-soft)]">Sessão de questões</span>
        )}

        <ReadinessRing percent={readiness.percent} label={readiness.label} size={64} />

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
            hintsLocked={hintsLocked}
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
              onClick={() => {
                if (onRestart) {
                  onRestart();
                } else {
                  setIndex(0);
                  setCorrectCount(0);
                  setCompleted(false);
                  setLastStreakEvent(null);
                }
              }}
              className="tactile-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {restartLabel}
            </button>
            {extraCompleteAction}
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="tactile-btn flex min-h-[48px] w-full items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-bold text-[var(--ink)]"
              >
                {exitLabel}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
