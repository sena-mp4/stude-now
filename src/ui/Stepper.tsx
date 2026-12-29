"use client";

import { Minus, Plus } from "lucide-react";

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueText?: string;
  onChange: (nextValue: number) => void;
  decrementLabel?: string;
  incrementLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  valueText,
  onChange,
  decrementLabel = "Diminuir",
  incrementLabel = "Aumentar",
  disabled = false,
  className = "",
}: StepperProps) {
  const canDecrement = !disabled && value - step >= min;
  const canIncrement = !disabled && value + step <= max;

  const handleDecrement = () => {
    if (!canDecrement) return;
    onChange(Math.max(min, value - step));
  };

  const handleIncrement = () => {
    if (!canIncrement) return;
    onChange(Math.min(max, value + step));
  };

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 ${className}`}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--ink-muted)]">{label}</p>
        <p
          aria-live="polite"
          className="font-mono text-sm font-medium tabular-nums text-[var(--ink)]"
        >
          {valueText ?? String(value)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label={label}>
        <button
          type="button"
          onClick={handleDecrement}
          disabled={!canDecrement}
          aria-label={decrementLabel}
          className="tactile-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-raised)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <span
          className="min-w-[2.25rem] text-center font-mono text-sm font-semibold tabular-nums text-[var(--ink)]"
          aria-hidden="true"
        >
          {value}
        </span>
        <button
          type="button"
          onClick={handleIncrement}
          disabled={!canIncrement}
          aria-label={incrementLabel}
          className="tactile-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-raised)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
