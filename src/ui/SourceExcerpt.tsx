"use client";

import { useI18n } from "@/i18n/context";
import { MathText } from "./MathText";

interface SourceExcerptProps {
  excerpt: string;
  sourceLabel?: string;
  hasLatex?: boolean;
}

export function SourceExcerpt({ excerpt, sourceLabel, hasLatex = false }: SourceExcerptProps) {
  const { t } = useI18n();

  return (
    <aside
      className="rounded-r-xl border-y border-r border-[var(--line)] border-l-2 border-l-[var(--amber)] bg-[var(--paper)] px-4 py-3.5"
      data-testid="source-excerpt"
    >
      <p className="text-xs font-medium text-[var(--ink-muted)]">
        {t.quiz.inMaterial}
        {sourceLabel ? ` · ${sourceLabel}` : ""}
      </p>
      <p className="editorial-quote mt-1 font-serif text-[15px] leading-relaxed text-[var(--ink)]">
        &ldquo;<MathText text={excerpt} enableLatex={hasLatex} />&rdquo;
      </p>
    </aside>
  );
}
