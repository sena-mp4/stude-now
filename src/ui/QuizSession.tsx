"use client";

import {
  PixelArrowLeftIcon,
  PixelBoltIcon,
  PixelHeartIcon,
  PixelShieldIcon,
} from "./PixelIcons";
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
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
import { ReadinessRing } from "@/ui/ReadinessRing";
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
  exitLabel,
  onRestart,
  restartLabel,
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

  useEffect(() => {
    setIndex(0);
    setCorrectCount(0);
    setCombo(0);
    setHearts(FOCUS_HEARTS_MAX);
    setSessionXp(0);
    setLastEarnedXp(0);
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
        };
      });

      void syncQuestionReview(currentQuestion, serialized);

      if (isLastInBatch) {
        setSessionXp((x) => x + batchBonusXp);
        playSfx(streakChanged ? "streak" : "complete", baseState.soundEnabled);
        setCompleted(true);
      } else {
        playSfx("tap", baseState.soundEnabled);
        setLastEarnedXp(0);
        setIndex((i) => i + 1);
      }
    },
    [currentQuestion, index, onStateChange, queue.length, state, t, tr],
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

  // Build 7-day weekly visual strip
  const weekDots = Array.from({ length: 7 }, (_, i) => {
    const daysLit = Math.min(7, streakCount);
    return i >= 7 - daysLit;
  });

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top Lesson Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[var(--shadow-paper)] sm:px-4">
        <div className="flex items-center gap-2">
          {onExit ? (
            <button
              type="button"
              onClick={() => {
                playSfx("tap", state.soundEnabled);
                onExit();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
            >
              <PixelArrowLeftIcon className="h-4 w-4 shrink-0" />
              <span className="truncate">{resolvedExitLabel}</span>
            </button>
          ) : (
            <span className="px-1 text-xs font-extrabold text-[var(--ink-soft)]">
              {t.quiz.sessionTitle}
            </span>
          )}

          {errorsOnly && (
            <span className="rounded-full bg-[var(--coral-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--coral-ink)]">
              {t.quiz.onlyWrongBadge}
            </span>
          )}
        </div>

        {/* Focus Hearts (Non-blocking!) + Live Session XP + ReadinessRing */}
        <div className="flex items-center gap-2.5">
          {hearts > 0 ? (
            <div
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border-2 border-[var(--coral)]/40 bg-[var(--coral-soft)] px-2.5 py-1 text-xs font-extrabold text-[var(--coral-ink)]"
              title={t.quiz.heartsLabel}
              data-testid="focus-hearts"
            >
              <PixelHeartIcon className="animate-heart-pulse h-3.5 w-3.5 shrink-0" />
              <span className="font-mono">{hearts}</span>
            </div>
          ) : (
            <div
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border-2 border-[var(--cobalt)] bg-[var(--cobalt-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--cobalt-ink)]"
              data-testid="free-focus-badge"
            >
              <PixelShieldIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[120px] truncate sm:max-w-none">{t.quiz.freeFocusMode}</span>
            </div>
          )}

          <span className="inline-flex min-h-[36px] items-center gap-1 rounded-full border-2 border-[var(--amber)] bg-[var(--amber-soft)] px-2.5 py-1 font-mono text-xs font-extrabold text-[var(--amber-ink)]">
            <PixelBoltIcon className="h-3.5 w-3.5 shrink-0" />
            <span>+{sessionXp}</span>
          </span>

          {combo >= 3 && (
            <span className="hidden rounded-full bg-[var(--plum-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--plum-ink)] sm:inline-flex">
              {tr(t.quiz.comboStreak, { count: combo })}
            </span>
          )}
        </div>
      </div>

      {!completed && !currentQuestion && (
        <div className="space-y-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-paper)]">
          <p className="text-sm font-extrabold text-[var(--ink-soft)]">
            {t.capture.noQuestionsGenerated}
          </p>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="tactile-btn inline-flex min-h-[44px] items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--paper)] px-5 py-2 text-xs font-extrabold text-[var(--ink)]"
            >
              {resolvedExitLabel}
            </button>
          )}
        </div>
      )}

      {!completed && currentQuestion && (
        <>
          <div className="space-y-3">
            <ProgressBar answered={index} total={queue.length} />
            <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)]/80 px-3.5 py-2.5">
              <ReadinessRing percent={readiness.percent} label={readiness.label} size={48} />
            </div>
          </div>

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
          className="relative space-y-5 overflow-hidden rounded-3xl border-2 border-[var(--emerald)] bg-[var(--emerald-soft)] p-5 text-center shadow-[var(--shadow-card)] sm:p-8"
          data-testid="batch-complete"
        >
          <CelebrationBurst active />

          <div className="flex flex-col items-center gap-3">
            <MascotCompanion mood="celebrate" size="lg" />
            <p className="text-sm font-extrabold text-[var(--emerald-ink)]">
              {t.gamification.mascot.celebrate}
            </p>
          </div>

          <div className="mx-auto inline-flex flex-col items-center rounded-3xl border-2 border-[var(--emerald)] bg-[var(--surface)] px-8 py-4 shadow-[var(--shadow-paper)]">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.quiz.yourGrade}
            </span>
            <span
              className="font-serif text-5xl font-bold text-[var(--emerald-ink)]"
              data-testid="batch-grade"
            >
              {gradeScore}
            </span>
            <span className="mt-1 text-xs font-bold text-[var(--ink-soft)]">
              {tr(t.quiz.correctOfTotal, {
                correct: correctCount,
                total: queue.length,
              })}
            </span>
          </div>

          {/* 3 Metric Mini-Cards */}
          <div className="mx-auto grid max-w-md grid-cols-1 gap-2 min-[360px]:grid-cols-3">
            <div className="rounded-2xl border-2 border-[var(--amber)] bg-[var(--surface)] p-2.5">
              <p className="font-mono text-lg font-extrabold text-[var(--amber-ink)]">
                +{sessionXp}
              </p>
              <p className="text-[11px] font-bold text-[var(--ink-muted)]">
                {t.common.xpUnit}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[var(--emerald)] bg-[var(--surface)] p-2.5">
              <p className="font-mono text-lg font-extrabold text-[var(--emerald-ink)]">
                {correctCount}/{queue.length}
              </p>
              <p className="text-[11px] font-bold text-[var(--ink-muted)]">
                {t.quiz.correctAria}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[var(--cobalt)] bg-[var(--surface)] p-2.5">
              <p className="font-mono text-lg font-extrabold text-[var(--cobalt-ink)]">
                {streakCount}
              </p>
              <p className="truncate text-[11px] font-bold text-[var(--ink-muted)]">
                {streakDayWord}
              </p>
            </div>
          </div>

          {/* 7-Day Mini Streak Bar */}
          <div className="mx-auto flex max-w-xs items-center justify-center gap-2">
            {weekDots.map((lit, i) => (
              <span
                key={i}
                className={`h-3 w-3 rounded-full border-2 ${
                  lit
                    ? "border-[var(--amber-dark)] bg-[var(--amber)]"
                    : "border-[var(--line-strong)] bg-[var(--surface)]"
                }`}
              />
            ))}
          </div>

          <p className="text-sm font-bold text-[var(--ink)]">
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
            <button
              type="button"
              onClick={() => {
                playSfx("tap", state.soundEnabled);
                if (onRestart) {
                  onRestart();
                } else {
                  setIndex(0);
                  setCorrectCount(0);
                  setCombo(0);
                  setHearts(FOCUS_HEARTS_MAX);
                  setSessionXp(0);
                  setLastEarnedXp(0);
                  setCompleted(false);
                  setLastStreakEvent(null);
                }
              }}
              className="tactile-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-extrabold text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{resolvedRestartLabel}</span>
            </button>
            {extraCompleteAction}
            {onExit && (
              <button
                type="button"
                onClick={() => {
                  playSfx("tap", state.soundEnabled);
                  onExit();
                }}
                className="tactile-btn flex min-h-[48px] w-full items-center justify-center rounded-2xl border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-extrabold text-[var(--ink)]"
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
