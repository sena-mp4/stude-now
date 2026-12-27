"use client";

import { useEffect, useState } from "react";
import type { StoredQuestion } from "@/domain/question";
import type { FsrsRatingKey } from "@/domain/fsrs";
import { HintButton } from "./HintButton";
import { MathText } from "./MathText";
import { OptionList } from "./OptionList";
import { SketchCheckIcon } from "./SketchIcons";
import { SourceExcerpt } from "./SourceExcerpt";
import { FsrsButtons } from "./FsrsButtons";

interface QuestionCardProps {
  question: StoredQuestion;
  previewDates: Record<FsrsRatingKey, Date> | null;
  hintsLocked?: boolean;
  onAnswered: (isCorrect: boolean) => void;
  onRate: (grade: FsrsRatingKey) => void;
}

export function QuestionCard({
  question,
  previewDates,
  hintsLocked = false,
  onAnswered,
  onRate,
}: QuestionCardProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setSelectedIndex(null);
    setRevealed(false);
  }, [question.id]);

  useEffect(() => {
    function handleKeyDown(ev: KeyboardEvent) {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (!revealed && ev.key >= "1" && ev.key <= "5") {
        ev.preventDefault();
        setSelectedIndex(Number(ev.key) - 1);
        return;
      }

      if (!revealed && ev.key === "Enter" && selectedIndex !== null) {
        ev.preventDefault();
        setRevealed(true);
        onAnswered(selectedIndex === question.correct_index);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onAnswered, question.correct_index, revealed, selectedIndex]);

  function handleConfirm() {
    if (selectedIndex === null || revealed) return;
    setRevealed(true);
    onAnswered(selectedIndex === question.correct_index);
  }

  return (
    <article className="space-y-5">
      <div className="space-y-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-7">
        <span className="inline-block rounded-full bg-[var(--paper-elevated)] px-3 py-1 text-xs font-bold text-[var(--ink-soft)]">
          {question.title_tag}
        </span>

        <h2
          className="font-serif text-[22px] leading-[1.38] text-[var(--ink)] sm:text-[26px]"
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
        onSelect={(idx) => {
          setSelectedIndex(idx);
        }}
      />

      {!revealed && (
        <button
          type="button"
          disabled={selectedIndex === null}
          onClick={handleConfirm}
          data-testid="confirm-answer"
          className="tactile-btn flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-6 py-3 text-base font-bold text-white disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:bg-[var(--paper-elevated)] disabled:text-[var(--ink-muted)]"
        >
          <SketchCheckIcon className="h-5 w-5" />
          <span>Confirmar</span>
        </button>
      )}

      {revealed && (
        <div className="space-y-4" data-testid="answer-feedback">
          <div
            className={`rounded-2xl border-2 px-5 py-4 text-[15px] leading-relaxed ${
              selectedIndex === question.correct_index
                ? "border-[var(--emerald)] bg-[var(--emerald-soft)]"
                : "border-[var(--coral)] bg-[var(--coral-soft)]"
            }`}
          >
            <p className="font-bold text-[var(--ink)]">
              {selectedIndex === question.correct_index
                ? "Mandou bem!"
                : "Quase! Dá uma olhada:"}
            </p>
            <p className="mt-1.5 text-[var(--ink)]">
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
