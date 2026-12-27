"use client";

import { Snowflake } from "lucide-react";
import { SketchFlameIcon } from "./SketchIcons";

interface StreakBadgeProps {
  count: number;
  freezeAvailable: boolean;
  compact?: boolean;
}

export function StreakBadge({ count, freezeAvailable, compact = false }: StreakBadgeProps) {
  const dayWord = count === 1 ? "dia" : "dias";
  const active = count > 0;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-bold transition-colors ${
          active
            ? "border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber-ink)]"
            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]"
        }`}
      >
        <SketchFlameIcon active={active} className="h-4 w-4" />
        <span>
          {count} {dayWord}
        </span>
      </span>
    );
  }

  return (
    <div
      className={`rounded-2xl border-2 px-4 py-3.5 ${
        active
          ? "border-[var(--amber)] bg-[var(--amber-soft)]"
          : "border-[var(--line)] bg-[var(--surface)]"
      }`}
    >
      <div className="flex items-center gap-2.5 text-base font-bold text-[var(--ink)]">
        <SketchFlameIcon active={active} className="h-6 w-6" />
        <span>
          {count} {dayWord} seguidos
        </span>
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--ink-soft)]">
        <Snowflake className="h-3.5 w-3.5 text-[var(--cobalt)]" aria-hidden="true" />
        {freezeAvailable
          ? "1 escudo de sequência pronto"
          : "Escudo usado neste mês"}
      </p>
    </div>
  );
}
