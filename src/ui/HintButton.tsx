"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { MathText } from "./MathText";
import { PixelHintIcon } from "./PixelIcons";

interface HintButtonProps {
  hint: string;
  hasLatex?: boolean;
  locked?: boolean;
}

export function HintButton({ hint, hasLatex = false, locked = false }: HintButtonProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  if (locked) {
    return null;
  }

  return (
    <div className="space-y-2.5 pt-1">
      <button
        type="button"
        onClick={() => {
          playSfx("tap", loadLocalState().soundEnabled);
          setOpen((v) => !v);
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-xs font-medium text-[var(--ink-soft)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
      >
        <PixelHintIcon className="h-4 w-4 shrink-0 text-[var(--amber-ink)]" />
        <span>{open ? t.quiz.hideHint : t.quiz.showHint}</span>
      </button>

      {open && (
        <div className="animate-drawer-up rounded-r-xl border-y border-r border-[var(--line)] border-l-2 border-l-[var(--amber)] bg-[var(--paper)] px-4 py-3 text-sm leading-relaxed text-[var(--ink)]">
          <MathText text={hint} enableLatex={hasLatex} />
        </div>
      )}
    </div>
  );
}
