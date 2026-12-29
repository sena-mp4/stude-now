"use client";

import {
  PixelArrowLeftIcon,
  PixelHeartIcon,
} from "./PixelIcons";
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  deserializeCard,
  newCard,
  previewDue,
  review,
  serializeCard,
  type FsrsRatingKey,
} from "@/domain/fsrs";
import {
  FOCUS_HEARTS_MAX,
  recordBatchCompleteGamification,
  recordQuizAnswerGamification,
} from "@/domain/gamification";
import type { StoredQuestion } from "@/domain/question";
import { computeReadiness } from "@/domain/readiness";
import { recordStudyHour } from "@/domain/retention";
import { registerStudyDay, toDayKey } from "@/domain/streak";
import { useI18n } from "@/i18n/context";
import {
  createDefaultState,
  loadLocalState,
  type LocalAppState,
} from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { syncQuestionReview } from "@/services/sync";
import { CelebrationBurst } from "@/ui/CelebrationBurst";
import { LoginPrompt } from "@/ui/LoginPrompt";
import { MascotCompanion } from "@/ui/MascotCompanion";
import { ProgressBar } from "@/ui/ProgressBar";
import { QuestionCard } from "@/ui/QuestionCard";
import { ShareResultCard } from "@/ui/ShareResultCard";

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
  onRestart?: () => void | Promise<void>;
  restartLabel?: string;
  isRestarting?: boolean;
  restartStatus?: string | null;
  onBatchComplete?: (answeredQuestionIds: string[]) => void;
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
  exitLabel,
  onRestart,
  restartLabel,
  isRestarting = false,
  restartStatus = null,
  onBatchComplete,
  extraCompleteAction,
}: QuizSessionProps) {
  const { locale, t, tr, formatNumber } = useI18n();
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hearts, setHearts] = useState(FOCUS_HEARTS_MAX);
  const [sessionXp, setSessionXp] = useState(0);
  const [lastEarnedXp, setLastEarnedXp] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [lastStreakEvent, setLastStreakEvent] = useState<string | null>(null);
  const [previewDates, setPreviewDates] = useState<Record<FsrsRatingKey, Date> | null>(null);
  const answeredIdsRef = useRef<string[]>([]);
  const ratingInFlightRef = useRef(false);

  useEffect(() => {
    setIndex(0);
    setCorrectCount(0);
    setCombo(0);
    setHearts(FOCUS_HEARTS_MAX);
    setSessionXp(0);
    setLastEarnedXp(0);
    setCompleted(false);
    setLastStreakEvent(null);
    answeredIdsRef.current = [];
    ratingInFlightRef.current = false;
  }, [sessionKey]);

  useEffect(() => {
    ratingInFlightRef.current = false;
  }, [index]);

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
      const nextCombo = isCorrect ? combo + 1 : 0;
      setCombo(nextCombo);
      if (isCorrect) {
        setCorrectCount((c) => c + 1);
      } else {
        setHearts((h) => Math.max(0, h - 1));
      }

      let earnedThisQuestion = 0;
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

        const gami = recordQuizAnswerGamification({
          xp: base.xp,
          quests: base.quests,
          questsDate: base.questsDate,
          isCorrect,
          comboCount: nextCombo,
        });
        earnedThisQuestion = gami.earnedXp;

        return {
          ...base,
          wrongQuestionIds: Array.from(wrongSet),
          hasSeenLoginPrompt: base.hasSeenLoginPrompt || shouldPromptLogin,
          xp: gami.xp,
          quests: gami.quests,
          questsDate: gami.questsDate,
        };
      });

      setLastEarnedXp(earnedThisQuestion);
      setSessionXp((x) => x + earnedThisQuestion);
    },
    [combo, currentQuestion, onStateChange],
  );

  const handleRate = useCallback(
    async (grade: FsrsRatingKey) => {
      if (!currentQuestion || ratingInFlightRef.current) return;
      ratingInFlightRef.current = true;
      const now = new Date();
      const baseState = state ?? loadLocalState();
      const storedCard = baseState.cards[currentQuestion.id];
      const inputCard = storedCard ? deserializeCard(storedCard) : newCard(now);

      let serialized;
      try {
        const { card: nextCard } = await review(inputCard, grade, now);
        serialized = serializeCard(nextCard);
      } catch (err) {
        ratingInFlightRef.current = false;
        throw err;
      }

      const todayKey = toDayKey(now);
      const doneToday =
        baseState.answeredToday.day === todayKey ? baseState.answeredToday.count + 1 : 1;

      const isLastInBatch = index + 1 >= queue.length;
      let nextStreak = baseState.streak;
      let streakChanged = false;
      let batchBonusXp = 0;

      if (isLastInBatch) {
        const streakRes = registerStudyDay(baseState.streak, now);
        nextStreak = streakRes.state;
        streakChanged = streakRes.changed;
        if (streakRes.usedFreeze) {
          setLastStreakEvent(t.streak.shieldRestoredNotice);
        } else if (streakRes.changed) {
          const dayWord =
            nextStreak.count === 1
              ? t.common.streakDaySingular
              : t.common.streakDayPlural;
          setLastStreakEvent(
            tr(t.streak.updatedNotice, { count: nextStreak.count, dayWord }),
          );
        } else {
          setLastStreakEvent(t.streak.batchClosedNotice);
        }
      }

      onStateChange((prev) => {
        let nextXp = prev.xp;
        let nextQuests = prev.quests;
        let nextQuestsDate = prev.questsDate;

        if (isLastInBatch) {
          const gami = recordBatchCompleteGamification({
            xp: prev.xp,
            quests: prev.quests,
            questsDate: prev.questsDate,
            today: now,
          });
          nextXp = gami.xp;
          nextQuests = gami.quests;
          nextQuestsDate = gami.questsDate;
          batchBonusXp = gami.earnedXp;
        }

        return {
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
          xp: nextXp,
          quests: nextQuests,
          questsDate: nextQuestsDate,
          reminderPrefs: recordStudyHour(prev.reminderPrefs),
        };
      });

      void syncQuestionReview(currentQuestion, serialized);

      if (!answeredIdsRef.current.includes(currentQuestion.id)) {
        answeredIdsRef.current.push(currentQuestion.id);
      }

      if (isLastInBatch) {
        setSessionXp((x) => x + batchBonusXp);
        playSfx(streakChanged ? "streak" : "complete", baseState.soundEnabled);
        setCompleted(true);
        onBatchComplete?.([...answeredIdsRef.current]);
      } else {
        playSfx("tap", baseState.soundEnabled);
        setLastEarnedXp(0);
        setIndex((i) => i + 1);
      }
    },
    [currentQuestion, index, onBatchComplete, onStateChange, queue.length, state, t, tr],
  );

  const readiness = computeReadiness({
    examDate,
    examLabel,
    pendingCount: Math.max(0, queue.length - index),
    doneToday: state.answeredToday.count ?? 0,
    locale,
  });

  const rawScore = queue.length > 0 ? (correctCount / queue.length) * 10 : 0;
  const gradeScore = formatNumber(rawScore, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const resolvedExitLabel = exitLabel ?? t.common.back;
  const resolvedRestartLabel = restartLabel ?? t.quiz.doAnotherBatch;
  const streakCount = state.streak.count;
  const streakDayWord =
    streakCount === 1 ? t.common.streakDaySingular : t.common.streakDayPlural;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top Lesson Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {onExit ? (
            <button
              type="button"
              aria-label={`${resolvedExitLabel} — ${t.quiz.sessionTitle}`}
              onClick={() => {
                playSfx("tap", state.soundEnabled);
                onExit();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
            >
              <PixelArrowLeftIcon className="h-4 w-4 shrink-0" />
              <span className="truncate">{resolvedExitLabel}</span>
            </button>
          ) : (
            <span className="text-xs font-medium text-[var(--ink-soft)]">
              {t.quiz.sessionTitle}
            </span>
          )}

          {errorsOnly && (
            <span className="text-xs font-medium text-[var(--coral-ink)]">
              · {t.quiz.onlyWrongBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {hearts > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[var(--coral-ink)]"
              title={t.quiz.heartsLabel}
              data-testid="focus-hearts"
            >
              <PixelHeartIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{hearts}</span>
            </span>
          )}
          <span>
            +{sessionXp} {t.common.xpUnit}
          </span>
        </div>
      </div>

      {!completed && !currentQuestion && (
        <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--ink-soft)]">
            {t.capture.noQuestionsGenerated}
          </p>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-xl border-[var(--line)] bg-[var(--paper)] px-5 py-2 text-xs font-medium text-[var(--ink)]"
            >
              {resolvedExitLabel}
            </button>
          )}
        </div>
      )}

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
            xpEarnedOnCurrent={lastEarnedXp}
            onAnswered={handleAnswered}
            onRate={handleRate}
          />
        </>
      )}

      {completed && (
        <section
          className="notebook-card relative space-y-5 overflow-hidden rounded-2xl p-6 text-center sm:p-8"
          data-testid="batch-complete"
        >
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--emerald)]/70"
            aria-hidden="true"
          />
          <CelebrationBurst active />

          <div className="flex flex-col items-center gap-2">
            <MascotCompanion mood="celebrate" size="md" />
            <p className="text-sm font-medium text-[var(--emerald-ink)]">
              {t.gamification.mascot.celebrate}
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs text-[var(--ink-muted)]">
              {t.quiz.yourGrade}
            </span>
            <span
              className="block font-serif text-6xl font-normal leading-none tracking-[-0.03em] tabular-nums text-[var(--ink)]"
              data-testid="batch-grade"
            >
              {gradeScore}
            </span>
            <span className="block font-mono text-xs tabular-nums text-[var(--ink-soft)]">
              {tr(t.quiz.correctOfTotal, {
                correct: correctCount,
                total: queue.length,
              })}{" "}
              · +{sessionXp} {t.common.xpUnit} · {streakCount} {streakDayWord}
            </span>
          </div>

          <p className="text-sm text-[var(--ink-soft)]">
            {lastStreakEvent ?? t.quiz.batchCompletedDefault}
          </p>

          <ShareResultCard
            gradeScore={gradeScore}
            correctCount={correctCount}
            totalCount={queue.length}
            xpEarned={sessionXp}
            streakCount={streakCount}
            readinessPercent={readiness.percent}
            soundEnabled={state.soundEnabled}
          />

          <div className="mx-auto flex max-w-sm flex-col gap-2.5 pt-1">
            {restartStatus && (
              <p
                role="status"
                data-testid="restart-status"
                className="rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-soft)]"
              >
                {restartStatus}
              </p>
            )}
            <button
              type="button"
              disabled={isRestarting}
              data-testid="restart-batch-btn"
              onClick={() => {
                if (isRestarting) return;
                playSfx("tap", state.soundEnabled);
                if (onRestart) {
                  void onRestart();
                } else {
                  setIndex(0);
                  setCorrectCount(0);
                  setCombo(0);
                  setHearts(FOCUS_HEARTS_MAX);
                  setSessionXp(0);
                  setLastEarnedXp(0);
                  setCompleted(false);
                  setLastStreakEvent(null);
                  answeredIdsRef.current = [];
                }
              }}
              className="tactile-btn btn-primary-sheen flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-medium text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw
                className={isRestarting ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                aria-hidden="true"
              />
              <span>
                {isRestarting ? t.quiz.generatingAnotherBatch : resolvedRestartLabel}
              </span>
            </button>
            {extraCompleteAction}
            {onExit && (
              <button
                type="button"
                aria-label={`${resolvedExitLabel} — ${t.quiz.yourGrade}`}
                onClick={() => {
                  playSfx("tap", state.soundEnabled);
                  onExit();
                }}
                className="tactile-btn flex min-h-[44px] w-full items-center justify-center rounded-xl border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
              >
                {resolvedExitLabel}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
