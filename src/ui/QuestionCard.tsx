"use client";

import { useCallback, useEffect, useState } from "react";
import type { FsrsRatingKey } from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { FsrsButtons } from "./FsrsButtons";
import { HintButton } from "./HintButton";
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
    <article className="space-y-4">
      <div className="notebook-card space-y-4 rounded-2xl p-5 sm:p-7">
        <span className="block font-mono text-xs text-[var(--ink-muted)]">
          {question.title_tag}
        </span>

        <h2
          className="font-serif text-[21px] font-normal leading-[1.38] tracking-[-0.01em] text-[var(--ink)] sm:text-[25px]"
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
          className={`tactile-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium ${
            selectedIndex !== null
              ? "btn-primary-sheen border-[var(--emerald-dark)] bg-[var(--emerald)] text-white hover:opacity-95"
              : "cursor-not-allowed border-[var(--line)] bg-[var(--paper-elevated)] text-[var(--ink-muted)]"
          }`}
        >
          <PixelCheckIcon className="h-4 w-4" />
          <span>{t.quiz.confirm}</span>
        </button>
      )}

      {revealed && (
        <div
          className="animate-drawer-up notebook-card space-y-4 rounded-2xl p-5"
          data-testid="answer-feedback"
        >
          <div
            className={`space-y-2 border-l-2 pl-4 text-sm leading-relaxed ${
              isCorrect ? "border-[var(--emerald)]" : "border-[var(--coral)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p
                className={`font-medium ${
                  isCorrect ? "text-[var(--emerald-ink)]" : "text-[var(--coral-ink)]"
                }`}
              >
                {isCorrect ? t.quiz.correctFeedback : t.quiz.incorrectFeedback}
              </p>
              {xpEarnedOnCurrent > 0 && (
                <span className="font-mono text-xs tabular-nums text-[var(--amber-ink)]">
                  {tr(t.quiz.xpEarnedPop, { xp: xpEarnedOnCurrent })}
                </span>
              )}
            </div>

            <p className="text-[var(--ink)]">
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
