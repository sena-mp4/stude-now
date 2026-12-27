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
  accent: string;
  topBar: string;
}> = [
  {
    key: "errei",
    label: "Errei",
    accent: "hover:border-[var(--terracotta)] hover:bg-[var(--terracotta-soft)]",
    topBar: "bg-[var(--terracotta)]",
  },
  {
    key: "dificil",
    label: "Difícil",
    accent: "hover:border-[var(--ink-soft)] hover:bg-[var(--paper-elevated)]",
    topBar: "bg-[var(--ink-muted)]",
  },
  {
    key: "bom",
    label: "Bom",
    accent: "hover:border-[var(--sage)] hover:bg-[var(--sage-soft)]",
    topBar: "bg-[var(--sage)]",
  },
  {
    key: "facil",
    label: "Fácil",
    accent: "hover:border-[var(--slate)] hover:bg-[var(--slate-soft)]",
    topBar: "bg-[var(--slate)]",
  },
];

export function FsrsButtons({ previewDates, now, onRate, disabled = false }: FsrsButtonsProps) {
  const refNow = now ?? new Date();

  return (
    <div className="space-y-2.5" data-testid="fsrs-buttons">
      <p className="text-center text-xs text-[var(--ink-muted)]">
        Como foi lembrar deste conceito? Próxima revisão prevista:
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
              className={`relative flex min-h-[56px] flex-col items-center justify-center overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 py-2.5 text-center transition-colors disabled:opacity-60 ${item.accent}`}
            >
              <span
                className={`absolute inset-x-0 top-0 h-[3px] ${item.topBar}`}
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-[var(--ink)]">{item.label}</span>
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">{delta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
