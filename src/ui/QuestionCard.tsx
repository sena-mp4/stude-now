"use client";

import { useEffect, useState } from "react";
import type { StoredQuestion } from "@/domain/question";
import type { FsrsRatingKey } from "@/domain/fsrs";
import { HintButton } from "./HintButton";
import { MathText } from "./MathText";
import { OptionList } from "./OptionList";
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
    <article className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-xs font-medium text-[var(--ink-muted)]">
            {question.title_tag}
          </span>
          {question.isDemo && (
            <span className="text-[11px] text-[var(--ink-muted)]">Material demonstrativo</span>
          )}
        </div>

        <h2
          className="font-serif text-[21px] leading-snug text-[var(--ink)]"
          data-testid="question-stem"
        >
          <MathText text={question.stem} enableLatex={question.has_latex} />
        </h2>

        <HintButton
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
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--ink)] px-5 py-3 text-sm font-medium text-[var(--paper)] transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          Confirmar resposta (Enter)
        </button>
      )}

      {revealed && (
        <div className="space-y-4" data-testid="answer-feedback">
          <div
            className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${
              selectedIndex === question.correct_index
                ? "border-[var(--sage)] bg-[var(--sage-soft)]"
                : "border-[var(--terracotta)] bg-[var(--terracotta-soft)]"
            }`}
          >
            <p className="font-medium text-[var(--ink)]">
              {selectedIndex === question.correct_index
                ? "Acerto. Conceito consolidado."
                : "Quase lá. Vale revisar este detalhe."}
            </p>
            <p className="mt-1 text-[var(--ink)]">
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
