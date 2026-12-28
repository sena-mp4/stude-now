"use client";

import { PixelCheckIcon, PixelCrossIcon } from "./PixelIcons";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { MathText } from "./MathText";

const LETTERS = ["A", "B", "C", "D", "E"] as const;

interface OptionListProps {
  options: readonly string[];
  selectedIndex: number | null;
  correctIndex: number;
  revealed: boolean;
  hasLatex?: boolean;
  onSelect: (index: number) => void;
}

export function OptionList({
  options,
  selectedIndex,
  correctIndex,
  revealed,
  hasLatex = false,
  onSelect,
}: OptionListProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-3" role="radiogroup" aria-label={t.quiz.optionsAria}>
      {options.map((opt, idx) => {
        const isSelected = selectedIndex === idx;
        const isCorrect = idx === correctIndex;
        const isWrongSelected = revealed && isSelected && !isCorrect;

        let cardClass =
          "border-[var(--line)] border-b-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-soft)]";
        let badgeClass =
          "border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-soft)]";

        if (!revealed && isSelected) {
          cardClass =
            "border-[var(--cobalt-accent)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--cobalt-dark)] bg-[var(--cobalt)] text-white";
        } else if (revealed && isCorrect) {
          cardClass =
            "border-[var(--emerald)] border-b-[var(--emerald-dark)] bg-[var(--emerald-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--emerald-dark)] bg-[var(--emerald)] text-white";
        } else if (isWrongSelected) {
          cardClass =
            "animate-card-shake border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--coral-dark)] bg-[var(--coral)] text-white";
        }

        return (
          <button
            key={idx}
            type="button"
            disabled={revealed}
            onClick={() => {
              playSfx("tap", loadLocalState().soundEnabled);
              onSelect(idx);
            }}
            data-testid={`option-${idx}`}
            aria-pressed={isSelected}
            className={`tactile-btn flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left text-[15px] font-semibold leading-snug sm:gap-4 sm:px-5 sm:py-4 sm:text-base disabled:cursor-default ${cardClass}`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 font-mono text-xs font-extrabold transition-transform ${
                !revealed && isSelected ? "scale-105" : ""
              } ${badgeClass}`}
            >
              {LETTERS[idx]}
            </span>
            <span className="min-w-0 flex-1 overflow-x-auto break-words">
              <MathText text={opt} enableLatex={hasLatex} />
            </span>
            <span
              className="hidden shrink-0 rounded-lg border border-[var(--line)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-muted)] sm:inline-flex"
              aria-hidden="true"
            >
              {idx + 1}
            </span>
            {revealed && isCorrect && (
              <span aria-label={t.quiz.correctAria} className="shrink-0 text-[var(--emerald-ink)]">
                <PixelCheckIcon className="h-5 w-5" />
              </span>
            )}
            {isWrongSelected && (
              <span aria-label={t.quiz.incorrectAria} className="shrink-0 text-[var(--coral-ink)]">
                <PixelCrossIcon className="h-5 w-5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
