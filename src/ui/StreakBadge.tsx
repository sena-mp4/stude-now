"use client";

import { Snowflake } from "lucide-react";
import { useI18n } from "@/i18n/context";
import { SketchFlameIcon } from "./SketchIcons";

interface StreakBadgeProps {
  count: number;
  freezeAvailable: boolean;
  compact?: boolean;
}

export function StreakBadge({ count, freezeAvailable, compact = false }: StreakBadgeProps) {
  const { t, tr } = useI18n();
  const dayWord = count === 1 ? t.common.streakDaySingular : t.common.streakDayPlural;
  const active = count > 0;

  if (compact) {
    return (
      <span
        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border-2 px-2.5 py-0.5 text-xs font-extrabold transition-colors ${
          active
            ? "border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber-ink)]"
            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]"
        }`}
      >
        <SketchFlameIcon active={active} className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap">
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
      <div className="flex items-center gap-2.5 text-base font-extrabold text-[var(--ink)]">
        <SketchFlameIcon active={active} className="h-6 w-6 shrink-0" />
        <span>{tr(t.streak.daysInARow, { count, dayWord })}</span>
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-soft)]">
        <Snowflake className="h-3.5 w-3.5 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
        <span>{freezeAvailable ? t.streak.freezeReady : t.streak.freezeUsed}</span>
      </p>
    </div>
  );
}
