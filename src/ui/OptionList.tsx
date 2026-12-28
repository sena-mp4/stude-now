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
    <div className="space-y-2.5" role="radiogroup" aria-label={t.quiz.optionsAria}>
      {options.map((opt, idx) => {
        const isSelected = selectedIndex === idx;
        const isCorrect = idx === correctIndex;
        const isWrongSelected = revealed && isSelected && !isCorrect;

        let cardClass =
          "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--paper)]";
        let badgeClass =
          "border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-soft)]";

        if (!revealed && isSelected) {
          cardClass =
            "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--emerald-dark)] bg-[var(--emerald)] text-white";
        } else if (revealed && isCorrect) {
          cardClass =
            "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--emerald-dark)] bg-[var(--emerald)] text-white";
        } else if (isWrongSelected) {
          cardClass =
            "animate-card-shake border-[var(--coral)] bg-[var(--coral-soft)] text-[var(--ink)]";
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
            className={`tactile-btn flex min-h-[56px] w-full items-center gap-3.5 rounded-xl px-4 py-3.5 text-left text-[15px] font-normal leading-snug sm:gap-4 sm:px-5 disabled:cursor-default ${cardClass}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-medium transition-colors ${badgeClass}`}
            >
              {LETTERS[idx]}
            </span>
            <span className="min-w-0 flex-1 overflow-x-auto break-words">
              <MathText text={opt} enableLatex={hasLatex} />
            </span>
            <kbd className="kbd-cap hidden shrink-0 sm:inline-flex" aria-hidden="true">
              {idx + 1}
            </kbd>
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
