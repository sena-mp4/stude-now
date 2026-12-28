"use client";

import { useI18n } from "@/i18n/context";

interface ProgressBarProps {
  answered: number;
  total: number;
}

/**
 * Glossy 3D pill progress bar.
 * Starts visibly filled (18%) on step 1 for instant momentum.
 */
export function ProgressBar({ answered, total }: ProgressBarProps) {
  const { t, tr } = useI18n();
  const safeTotal = Math.max(1, total);
  const ratio = Math.min(1, Math.max(0, answered / safeTotal));
  const percent = Math.round(18 + 82 * ratio);
  const currentStep = Math.min(answered + 1, safeTotal);

  return (
    <div
      className="space-y-1.5"
      aria-label={tr(t.quiz.progressAria, { percent })}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--ink-soft)]">
        <span>{tr(t.quiz.progressStep, { current: currentStep, total: safeTotal })}</span>
        <span className="font-mono text-[var(--emerald-ink)]">{percent}%</span>
      </div>

      <div
        className="relative h-4 w-full overflow-hidden rounded-full border-2 border-[var(--line-strong)] bg-[var(--paper-elevated)] p-0.5 select-none"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="relative h-full rounded-full transition-[width] duration-300 ease-out"
          style={{
            width: `${percent}%`,
            backgroundColor: "var(--emerald-bright)",
          }}
        >
          {/* Specular gloss strip */}
          <span
            className="pointer-events-none absolute inset-x-2 top-0.5 h-1 rounded-full bg-white/40"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
