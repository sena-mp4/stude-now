"use client";

import { formatDueDelta, type FsrsRatingKey } from "@/domain/fsrs";

interface FsrsButtonsProps {
  previewDates: Record<FsrsRatingKey, Date> | null;
  now?: Date;
  onRate: (grade: FsrsRatingKey) => void;
  disabled?: boolean;
}

const ITEMS: ReadonlyArray<{
  key: FsrsRatingKey;
  label: string;
  classes: string;
}> = [
  {
    key: "errei",
    label: "Errei",
    classes:
      "border-[var(--coral)] border-b-[var(--coral-dark)] bg-[var(--coral-soft)] text-[var(--coral-ink)]",
  },
  {
    key: "dificil",
    label: "Difícil",
    classes:
      "border-[var(--amber)] border-b-[var(--amber-dark)] bg-[var(--amber-soft)] text-[var(--amber-ink)]",
  },
  {
    key: "bom",
    label: "Bom",
    classes:
      "border-[var(--emerald)] border-b-[var(--emerald-dark)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]",
  },
  {
    key: "facil",
    label: "Fácil",
    classes:
      "border-[var(--cobalt)] border-b-[var(--cobalt-dark)] bg-[var(--cobalt-soft)] text-[var(--cobalt-ink)]",
  },
];

export function FsrsButtons({ previewDates, now, onRate, disabled = false }: FsrsButtonsProps) {
  const refNow = now ?? new Date();

  return (
    <div className="space-y-2.5" data-testid="fsrs-buttons">
      <p className="text-center text-xs font-semibold text-[var(--ink-muted)]">
        Como foi lembrar?
      </p>
      <div className="grid grid-cols-4 gap-2">
        {ITEMS.map((item) => {
          const due = previewDates?.[item.key];
          const delta = due ? formatDueDelta(due, refNow) : "…";
          return (
            <button
              key={item.key}
              type="button"
              disabled={disabled || !previewDates}
              onClick={() => onRate(item.key)}
              data-testid={`fsrs-${item.key}`}
              className={`tactile-btn flex min-h-[60px] flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-center disabled:opacity-50 ${item.classes}`}
            >
              <span className="text-sm font-bold">{item.label}</span>
              <span className="font-mono text-[11px] opacity-80">{delta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
