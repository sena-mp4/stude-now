"use client";

import { Lightbulb } from "lucide-react";
import { useState } from "react";
import { MathText } from "./MathText";

interface HintButtonProps {
  hint: string;
  hasLatex?: boolean;
  locked?: boolean;
}

export function HintButton({ hint, hasLatex = false, locked = false }: HintButtonProps) {
  const [open, setOpen] = useState(false);

  if (locked) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--line)] px-4 py-2.5 text-xs text-[var(--ink-muted)]">
        Dicas progressivas ficam bloqueadas no Soft Wall (Dia 18).
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-sm text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-soft)] hover:text-[var(--ink)]"
      >
        <Lightbulb className="h-4 w-4 text-[var(--terracotta)]" aria-hidden="true" />
        {open ? "Ocultar pista" : "Me dê uma pista"}
      </button>
      {open && (
        <div className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink)]">
          <MathText text={hint} enableLatex={hasLatex} />
        </div>
      )}
    </div>
  );
}
