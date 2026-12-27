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
    <div className="space-y-2.5" role="radiogroup" aria-label="Alternativas de A a E">
      {options.map((opt, idx) => {
        const isSelected = selectedIndex === idx;
        const isCorrect = idx === correctIndex;
        const isWrongSelected = revealed && isSelected && !isCorrect;

        let cardClass =
          "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-soft)]";
        let badgeClass =
          "border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]";

        if (!revealed && isSelected) {
          cardClass = "border-[var(--ink)] bg-[var(--paper-elevated)] text-[var(--ink)]";
          badgeClass = "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]";
        } else if (revealed && isCorrect) {
          cardClass = "border-[var(--sage)] bg-[var(--sage-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--sage)] bg-[var(--sage)] text-white";
        } else if (isWrongSelected) {
          cardClass = "border-[var(--terracotta)] bg-[var(--terracotta-soft)] text-[var(--ink)]";
          badgeClass = "border-[var(--terracotta)] bg-[var(--terracotta)] text-white";
        }

        return (
          <button
            key={idx}
            type="button"
            disabled={revealed}
            onClick={() => onSelect(idx)}
            data-testid={`option-${idx}`}
            aria-pressed={isSelected}
            className={`flex min-h-[52px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-sm transition-colors disabled:cursor-default ${cardClass}`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-medium transition-colors ${badgeClass}`}
            >
              {LETTERS[idx]}
            </span>
            <span className="min-w-0 flex-1 leading-snug">
              <MathText text={opt} enableLatex={hasLatex} />
            </span>
            {revealed && isCorrect && (
              <Check className="h-4 w-4 shrink-0 text-[var(--sage)]" aria-label="Resposta correta" />
            )}
            {isWrongSelected && (
              <X className="h-4 w-4 shrink-0 text-[var(--terracotta)]" aria-label="Resposta incorreta" />
            )}
          </button>
        );
      })}
    </div>
  );
}
