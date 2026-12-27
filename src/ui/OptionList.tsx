"use client";

import { Check } from "lucide-react";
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

        let className =
          "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-soft)]";
        if (!revealed && isSelected) {
          className = "border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)]";
        } else if (revealed && isCorrect) {
          className = "border-[var(--sage)] bg-[var(--sage-soft)] text-[var(--ink)]";
        } else if (revealed && isSelected && !isCorrect) {
          className = "border-[var(--terracotta)] bg-[var(--terracotta-soft)] text-[var(--ink)]";
        }

        return (
          <button
            key={idx}
            type="button"
            disabled={revealed}
            onClick={() => onSelect(idx)}
            data-testid={`option-${idx}`}
            aria-pressed={isSelected}
            className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage)] disabled:cursor-default ${className}`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--paper)] font-mono text-xs font-medium text-[var(--ink-muted)]">
              {LETTERS[idx]}
            </span>
            <span className="min-w-0 flex-1 leading-snug">
              <MathText text={opt} enableLatex={hasLatex} />
            </span>
            {revealed && isCorrect && (
              <Check className="h-4 w-4 shrink-0 text-[var(--sage)]" aria-label="Resposta correta" />
            )}
          </button>
        );
      })}
    </div>
  );
}
