"use client";

import { formatDueDelta, type FsrsRatingKey } from "@/domain/fsrs";
import { useI18n } from "@/i18n/context";

interface FsrsButtonsProps {
  previewDates: Record<FsrsRatingKey, Date> | null;
  now?: Date;
  onRate: (grade: FsrsRatingKey) => void;
  disabled?: boolean;
}

const ITEMS: ReadonlyArray<{
  key: FsrsRatingKey;
  classes: string;
}> = [
  {
    key: "errei",
    classes:
      "border-[var(--coral)]/40 bg-[var(--coral-soft)] text-[var(--coral-ink)] hover:border-[var(--coral)]",
  },
  {
    key: "dificil",
    classes:
      "border-[var(--amber)]/40 bg-[var(--amber-soft)] text-[var(--amber-ink)] hover:border-[var(--amber)]",
  },
  {
    key: "bom",
    classes:
      "border-[var(--emerald)]/40 bg-[var(--emerald-soft)] text-[var(--emerald-ink)] hover:border-[var(--emerald)]",
  },
  {
    key: "facil",
    classes:
      "border-[var(--cobalt)]/40 bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)] hover:border-[var(--cobalt)]",
  },
];

export function FsrsButtons({ previewDates, now, onRate, disabled = false }: FsrsButtonsProps) {
  const { locale, t } = useI18n();
  const refNow = now ?? new Date();

  return (
    <div className="space-y-2" data-testid="fsrs-buttons">
      <p className="text-center text-xs font-medium text-[var(--ink-muted)]">
        {t.quiz.howWasRecall}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ITEMS.map((item, idx) => {
          const due = previewDates?.[item.key];
          const delta = due ? formatDueDelta(due, refNow, locale) : "…";
          return (
            <button
              key={item.key}
              type="button"
              disabled={disabled || !previewDates}
              onClick={() => onRate(item.key)}
              data-testid={`fsrs-${item.key}`}
              className={`tactile-btn relative flex min-h-[56px] min-w-0 flex-col items-center justify-center rounded-xl px-2 py-2 text-center disabled:opacity-50 ${item.classes}`}
            >
              <kbd
                className="kbd-cap absolute top-1.5 right-1.5 hidden text-[10px] sm:inline-flex"
                aria-hidden="true"
              >
                {idx + 1}
              </kbd>
              <span className="max-w-full truncate text-sm font-medium">
                {t.quiz.fsrs[item.key]}
              </span>
              <span className="font-mono text-xs tabular-nums opacity-80">{delta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
