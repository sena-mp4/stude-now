"use client";

import { useI18n } from "@/i18n/context";
import { PixelFlameIcon, PixelSnowflakeIcon } from "./PixelIcons";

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
        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
          active
            ? "border-[var(--amber)]/40 bg-[var(--amber-soft)] text-[var(--amber-ink)]"
            : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink-soft)]"
        }`}
      >
        <PixelFlameIcon active={active} className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap font-mono tabular-nums">
          {count} {dayWord}
        </span>
      </span>
    );
  }

  return (
    <div
      className={`rounded-xl border px-4 py-3.5 ${
        active
          ? "border-[var(--amber)]/35 bg-[var(--amber-soft)]"
          : "border-[var(--line)] bg-[var(--paper)]"
      }`}
    >
      <div className="flex items-center gap-2.5 text-base font-medium text-[var(--ink)]">
        <PixelFlameIcon active={active} className="h-5 w-5 shrink-0" />
        <span>{tr(t.streak.daysInARow, { count, dayWord })}</span>
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
        <PixelSnowflakeIcon className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
        <span>{freezeAvailable ? t.streak.freezeReady : t.streak.freezeUsed}</span>
      </p>
    </div>
  );
}
