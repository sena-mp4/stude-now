"use client";

import { Check, X } from "lucide-react";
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
  return (
    <div className="space-y-3" role="radiogroup" aria-label="Alternativas de A a E">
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
            "border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--cobalt-dark)] bg-[var(--cobalt)] text-white";
        } else if (revealed && isCorrect) {
          cardClass =
            "border-[var(--emerald)] border-b-[var(--emerald-dark)] bg-[var(--emerald-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--emerald-dark)] bg-[var(--emerald)] text-white";
        } else if (isWrongSelected) {
          cardClass =
            "border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--coral-dark)] bg-[var(--coral)] text-white";
        }

        return (
          <button
            key={idx}
            type="button"
            disabled={revealed}
            onClick={() => onSelect(idx)}
            data-testid={`option-${idx}`}
            aria-pressed={isSelected}
            className={`tactile-btn flex min-h-[60px] w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left text-[15px] leading-snug sm:px-5 sm:py-4 sm:text-base disabled:cursor-default ${cardClass}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 font-mono text-xs font-bold transition-colors ${badgeClass}`}
            >
              {LETTERS[idx]}
            </span>
            <span className="min-w-0 flex-1">
              <MathText text={opt} enableLatex={hasLatex} />
            </span>
            {revealed && isCorrect && (
              <Check className="h-5 w-5 shrink-0 text-[var(--emerald-ink)]" aria-label="Resposta correta" />
            )}
            {isWrongSelected && (
              <X className="h-5 w-5 shrink-0 text-[var(--coral-ink)]" aria-label="Resposta incorreta" />
            )}
          </button>
        );
      })}
    </div>
  );
}
