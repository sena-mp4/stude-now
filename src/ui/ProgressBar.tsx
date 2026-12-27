"use client";

interface ProgressBarProps {
  answered: number;
  total: number;
}

/**
 * Inicia preenchida entre 15% e 20% (18%) ja no primeiro toque (spec §3).
 */
export function ProgressBar({ answered, total }: ProgressBarProps) {
  const safeTotal = Math.max(1, total);
  const ratio = Math.min(1, Math.max(0, answered / safeTotal));
  const percent = Math.round(18 + 82 * ratio);

  return (
    <div className="space-y-1.5" aria-label={`Progresso do lote: ${percent}%`}>
      <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
        <span className="font-medium text-[var(--ink)]">
          {percent}% · {Math.min(answered + 1, safeTotal)} de {safeTotal} questões
        </span>
        <span>~2 min</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--line)] bg-[var(--surface)]">
        <div
          className="h-full rounded-full bg-[var(--sage)] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
