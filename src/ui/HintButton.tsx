"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/context";
import { loadLocalState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { MathText } from "./MathText";
import { SketchHintIcon } from "./SketchIcons";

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
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => {
          playSfx("tap", loadLocalState().soundEnabled);
          setOpen((v) => !v);
        }}
        className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--amber)] border-b-[var(--amber-dark)] bg-[var(--amber-soft)] px-4 py-2 text-sm font-extrabold text-[var(--amber-ink)]"
      >
        <SketchHintIcon className="h-5 w-5 shrink-0" />
        <span>{open ? t.quiz.hideHint : t.quiz.showHint}</span>
      </button>

      {open && (
        <div className="animate-drawer-up rounded-2xl border-2 border-dashed border-[var(--amber)] bg-[var(--amber-soft)]/70 px-4 py-3 text-sm leading-relaxed text-[var(--ink)]">
          <MathText text={hint} enableLatex={hasLatex} />
        </div>
      )}
    </div>
  );
}
