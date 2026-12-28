"use client";

import { useCallback, useEffect, useState } from "react";
import type { FsrsRatingKey } from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { FsrsButtons } from "./FsrsButtons";
import { HintButton } from "./HintButton";
import { MascotCompanion } from "./MascotCompanion";
import { MathText } from "./MathText";
import { OptionList } from "./OptionList";
import { PixelCheckIcon } from "./PixelIcons";
import { SourceExcerpt } from "./SourceExcerpt";

interface QuestionCardProps {
  question: StoredQuestion;
  previewDates: Record<FsrsRatingKey, Date> | null;
  hintsLocked?: boolean;
  xpEarnedOnCurrent?: number;
  onAnswered: (isCorrect: boolean) => void;
  onRate: (grade: FsrsRatingKey) => void;
}

export function QuestionCard({
  question,
  previewDates,
  hintsLocked = false,
  xpEarnedOnCurrent = 0,
  onAnswered,
  onRate,
}: QuestionCardProps) {
  const { t, tr } = useI18n();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setSelectedIndex(null);
    setRevealed(false);
  }, [question.id]);

  const submitAnswer = useCallback(
    (idx: number) => {
      if (revealed) return;
      const isCorrect = idx === question.correct_index;
      setRevealed(true);
      playSfx(isCorrect ? "correct" : "incorrect", loadLocalState().soundEnabled);
      onAnswered(isCorrect);
    },
    [onAnswered, question.correct_index, revealed],
  );

  useEffect(() => {
    function handleKeyDown(ev: KeyboardEvent) {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (!revealed && ev.key >= "1" && ev.key <= "5") {
        ev.preventDefault();
        playSfx("tap", loadLocalState().soundEnabled);
        setSelectedIndex(Number(ev.key) - 1);
        return;
      }

      if (!revealed && ev.key === "Enter" && selectedIndex !== null) {
        ev.preventDefault();
        submitAnswer(selectedIndex);
        return;
      }

      if (revealed && previewDates && ev.key >= "1" && ev.key <= "4") {
        const keys: FsrsRatingKey[] = ["errei", "dificil", "bom", "facil"];
        const grade = keys[Number(ev.key) - 1];
        if (grade) {
          ev.preventDefault();
          onRate(grade);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onRate, previewDates, revealed, selectedIndex, submitAnswer]);

  const isCorrect = selectedIndex === question.correct_index;

  return (
    <article className="space-y-5">
      <div className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-7">
        <span className="inline-block max-w-full break-words rounded-full bg-[var(--paper-elevated)] px-3 py-1 text-xs font-extrabold text-[var(--ink-soft)]">
          {question.title_tag}
        </span>

        <h2
          className="text-[20px] font-bold leading-[1.38] text-[var(--ink)] sm:text-[24px]"
          data-testid="question-stem"
        >
          <MathText text={question.stem} enableLatex={question.has_latex} />
        </h2>

        <HintButton
          key={question.id}
          hint={question.hint}
          hasLatex={question.has_latex}
          locked={hintsLocked}
        />
      </div>

      <OptionList
        options={question.options}
        selectedIndex={selectedIndex}
        correctIndex={question.correct_index}
        revealed={revealed}
        hasLatex={question.has_latex}
        onSelect={(idx) => setSelectedIndex(idx)}
      />

      {!revealed && (
        <button
          type="button"
          disabled={selectedIndex === null}
          onClick={() => {
            if (selectedIndex !== null) submitAnswer(selectedIndex);
          }}
          data-testid="confirm-answer"
          className="tactile-btn flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-6 py-3 text-base font-extrabold text-white disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:bg-[var(--paper-elevated)] disabled:text-[var(--ink-muted)]"
        >
          <PixelCheckIcon className="h-5 w-5" />
          <span>{t.quiz.confirm}</span>
        </button>
      )}

      {revealed && (
        <div
          className="animate-drawer-up space-y-4 rounded-3xl border-2 border-[var(--line-strong)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-5"
          data-testid="answer-feedback"
        >
          <div
            className={`rounded-2xl border-2 px-4 py-4 text-[15px] leading-relaxed ${
              isCorrect
                ? "border-[var(--emerald)] bg-[var(--emerald-soft)]"
                : "border-[var(--coral)] bg-[var(--coral-soft)]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <MascotCompanion
                  mood={isCorrect ? "cheering" : "encouraging"}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-extrabold text-[var(--ink)]">
                    {isCorrect ? t.quiz.correctFeedback : t.quiz.incorrectFeedback}
                  </p>
                  <p className="text-xs font-semibold text-[var(--ink-soft)]">
                    {isCorrect
                      ? t.gamification.mascot.cheering
                      : t.gamification.mascot.encouraging}
                  </p>
                </div>
              </div>

              {xpEarnedOnCurrent > 0 && (
                <span className="animate-xp-pop shrink-0 rounded-full border-2 border-[var(--amber)] bg-[var(--amber-soft)] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[var(--amber-ink)]">
                  {tr(t.quiz.xpEarnedPop, { xp: xpEarnedOnCurrent })}
                </span>
              )}
            </div>

            <p className="mt-3 text-[var(--ink)]">
              <MathText text={question.explanation} enableLatex={question.has_latex} />
            </p>
          </div>

          <SourceExcerpt
            excerpt={question.source_excerpt}
            sourceLabel={question.sourceLabel}
            hasLatex={question.has_latex}
          />

          <FsrsButtons previewDates={previewDates} onRate={onRate} />
        </div>
      )}
    </article>
  );
}
