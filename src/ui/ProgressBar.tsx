"use client";

import { useI18n } from "@/i18n/context";

interface ProgressBarProps {
  answered: number;
  total: number;
}

/**
 * Flat progress bar.
 * Starts visibly filled (18%) on step 1 for instant momentum.
 */
export function ProgressBar({ answered, total }: ProgressBarProps) {
  const { t, tr } = useI18n();
  const safeTotal = Math.max(1, total);
  const ratio = Math.min(1, Math.max(0, answered / safeTotal));
  const percent = Math.round(18 + 82 * ratio);
  const currentStep = Math.min(answered + 1, safeTotal);
  const useSegments = safeTotal <= 15;

  return (
    <div
      className="space-y-2"
      aria-label={tr(t.quiz.progressAria, { percent })}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-soft)]">
        <span className="font-medium">
          {tr(t.quiz.progressStep, { current: currentStep, total: safeTotal })}
        </span>
        <span className="font-mono tabular-nums text-[var(--emerald-ink)]">{percent}%</span>
      </div>

      {useSegments ? (
        <div
          className="grid gap-1.5 select-none"
          style={{ gridTemplateColumns: `repeat(${safeTotal}, minmax(0, 1fr))` }}
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {Array.from({ length: safeTotal }, (_, i) => {
            const isDone = i < answered;
            const isCurrent = i === answered;
            return (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-colors duration-200 ${
                  isDone
                    ? "bg-[var(--emerald)]"
                    : isCurrent
                      ? "bg-[var(--emerald-bright)]/70"
                      : "bg-[var(--paper-elevated)]"
                }`}
              />
            );
          })}
        </div>
      ) : (
        <div
          className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-elevated)] select-none"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-[width] duration-300 ease-out"
            style={{
              width: `${percent}%`,
              backgroundColor: "var(--emerald)",
            }}
          />
        </div>
      )}
    </div>
  );
}
