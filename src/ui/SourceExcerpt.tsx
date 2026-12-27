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
      className="rounded-xl border border-dashed border-[var(--terracotta)] bg-[var(--terracotta-soft)] px-4 py-3"
      data-testid="source-excerpt"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--terracotta)]">
        Trecho da fonte{sourceLabel ? ` · ${sourceLabel}` : ""}
      </p>
      <p className="mt-1 font-serif text-sm leading-relaxed text-[var(--ink)]">
        &ldquo;<MathText text={excerpt} enableLatex={hasLatex} />&rdquo;
      </p>
    </aside>
  );
}
