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
      className="rounded-2xl border-2 border-dashed border-[var(--amber)] bg-[var(--amber-soft)]/70 px-4 py-3.5"
      data-testid="source-excerpt"
    >
      <p className="text-xs font-extrabold text-[var(--amber-ink)]">
        {t.quiz.inMaterial}
        {sourceLabel ? ` · ${sourceLabel}` : ""}
      </p>
      <p className="mt-1 font-serif text-[15px] leading-relaxed text-[var(--ink)]">
        &ldquo;<MathText text={excerpt} enableLatex={hasLatex} />&rdquo;
      </p>
    </aside>
  );
}
