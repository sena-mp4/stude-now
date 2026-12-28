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
      "border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] text-[var(--coral-ink)]",
  },
  {
    key: "dificil",
    classes:
      "border-[var(--amber)] border-b-[var(--amber-dark)] bg-[var(--amber-soft)] text-[var(--amber-ink)]",
  },
  {
    key: "bom",
    classes:
      "border-[var(--emerald)] border-b-[var(--emerald-dark)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]",
  },
  {
    key: "facil",
    classes:
      "border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]",
  },
];

export function FsrsButtons({ previewDates, now, onRate, disabled = false }: FsrsButtonsProps) {
  const { locale, t } = useI18n();
  const refNow = now ?? new Date();

  return (
    <div className="space-y-2.5" data-testid="fsrs-buttons">
      <p className="text-center text-xs font-extrabold text-[var(--ink-muted)]">
        {t.quiz.howWasRecall}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ITEMS.map((item) => {
          const due = previewDates?.[item.key];
          const delta = due ? formatDueDelta(due, refNow, locale) : "…";
          return (
            <button
              key={item.key}
              type="button"
              disabled={disabled || !previewDates}
              onClick={() => onRate(item.key)}
              data-testid={`fsrs-${item.key}`}
              className={`tactile-btn flex min-h-[60px] min-w-0 flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-center disabled:opacity-50 ${item.classes}`}
            >
              <span className="max-w-full truncate text-sm font-extrabold">
                {t.quiz.fsrs[item.key]}
              </span>
              <span className="font-mono text-[11px] font-bold opacity-85">{delta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
