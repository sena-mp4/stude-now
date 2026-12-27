"use client";

import { Flame, Snowflake } from "lucide-react";

interface StreakBadgeProps {
  count: number;
  freezeAvailable: boolean;
  compact?: boolean;
}

export function StreakBadge({ count, freezeAvailable, compact = false }: StreakBadgeProps) {
  const dayWord = count === 1 ? "dia" : "dias";
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink)]">
        <Flame className="h-3.5 w-3.5 text-[var(--terracotta)]" aria-hidden="true" />
        {count} {dayWord}
      </span>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
      <div className="flex items-center gap-2 text-base font-medium text-[var(--ink)]">
        <Flame className="h-4 w-4 text-[var(--terracotta)]" aria-hidden="true" />
        <span>
          Sua sequência: {count} {dayWord}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
        <Snowflake className="h-3.5 w-3.5 text-[var(--slate)]" aria-hidden="true" />
        {freezeAvailable
          ? "1 congelamento mensal disponível"
          : "Congelamento mensal já utilizado"}
      </p>
    </div>
  );
}
