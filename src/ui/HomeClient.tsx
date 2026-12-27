"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { AREAS, getAreaConfig } from "@/config/areas";
import { getDemoQuestions } from "@/domain/demo-bank";
import { computeReadiness } from "@/domain/readiness";
import { loadLocalState, type LocalAppState } from "@/services/local-store";
import { AreaButton } from "./AreaButton";
import { ReadinessRing } from "./ReadinessRing";
import { StreakBadge } from "./StreakBadge";

export function HomeClient() {
  const [state, setState] = useState<LocalAppState | null>(null);

  useEffect(() => {
    setState(loadLocalState());
  }, []);

  const activeArea = getAreaConfig(state?.selectedArea);
  const activeClass =
    state?.classes.find((c) => c.area === activeArea.id) ?? state?.classes[0];

  const readiness = computeReadiness({
    examDate: activeClass?.examDate,
    examLabel: activeClass?.examLabel ?? "P1",
    pendingCount: 5,
    doneToday: state?.answeredToday.count ?? 0,
  });

  function countForArea(areaId: (typeof AREAS)[number]["id"]) {
    const custom = state?.questions.filter((q) => q.area === areaId).length ?? 0;
    return custom + getDemoQuestions(areaId).length;
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {/* Compact live status bar: useful, responsive, zero filler */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-5">
        <ReadinessRing percent={readiness.percent} label={readiness.label} size={64} />

        <div className="flex flex-wrap items-center gap-2.5">
          <StreakBadge
            compact
            count={state?.streak.count ?? 0}
            freezeAvailable={state?.streak.freezeAvailable ?? true}
          />
          <Link
            href={`/estudar?area=${activeArea.id}`}
            className="tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 py-2 text-sm font-bold text-white"
          >
            <span>Continuar {activeArea.shortLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Direct 2x2 Theme Grid */}
      <nav
        aria-label="Áreas de estudo"
        className="grid gap-3.5 sm:grid-cols-2 sm:gap-4"
      >
        {AREAS.map((area) => (
          <AreaButton
            key={area.id}
            area={area}
            href={`/estudar?area=${area.id}`}
            count={countForArea(area.id)}
          />
        ))}
      </nav>
    </div>
  );
}
