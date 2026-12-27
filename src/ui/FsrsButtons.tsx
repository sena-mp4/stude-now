"use client";

import { formatDueDelta, type FsrsRatingKey } from "@/domain/fsrs";

interface FsrsButtonsProps {
  previewDates: Record<FsrsRatingKey, Date> | null;
  now?: Date;
  onRate: (grade: FsrsRatingKey) => void;
  disabled?: boolean;
}

const ITEMS: ReadonlyArray<{ key: FsrsRatingKey; label: string; accent: string }> = [
  { key: "errei", label: "Errei", accent: "border-[var(--terracotta)] hover:bg-[var(--terracotta-soft)]" },
  { key: "dificil", label: "Difícil", accent: "border-[var(--line)] hover:bg-[var(--paper)]" },
  { key: "bom", label: "Bom", accent: "border-[var(--sage)] hover:bg-[var(--sage-soft)]" },
  { key: "facil", label: "Fácil", accent: "border-[var(--slate)] hover:bg-[var(--slate-soft)]" },
];

export function FsrsButtons({ previewDates, now, onRate, disabled = false }: FsrsButtonsProps) {
  const refNow = now ?? new Date();

  return (
    <div className="space-y-2" data-testid="fsrs-buttons">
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
              className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border bg-[var(--surface)] px-2 py-2 text-center transition-colors disabled:opacity-60 ${item.accent}`}
            >
              <span className="text-sm font-medium text-[var(--ink)]">{item.label}</span>
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">{delta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
