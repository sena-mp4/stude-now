"use client";

import { MathText } from "./MathText";

interface SourceExcerptProps {
  excerpt: string;
  sourceLabel?: string;
  hasLatex?: boolean;
}

export function SourceExcerpt({ excerpt, sourceLabel, hasLatex = false }: SourceExcerptProps) {
  return (
    <aside
      className="rounded-2xl border-2 border-dashed border-[var(--amber)] bg-[var(--amber-soft)]/70 px-4 py-3.5"
      data-testid="source-excerpt"
    >
      <p className="text-xs font-bold text-[var(--amber-ink)]">
        No material{sourceLabel ? ` · ${sourceLabel}` : ""}
      </p>
      <p className="mt-1 font-serif text-[15px] leading-relaxed text-[var(--ink)]">
        &ldquo;<MathText text={excerpt} enableLatex={hasLatex} />&rdquo;
      </p>
    </aside>
  );
}
