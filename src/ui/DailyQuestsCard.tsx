"use client";

import { CheckCircle2, Target } from "lucide-react";
import type { DailyQuest } from "@/domain/gamification";
import { useI18n } from "@/i18n/context";

interface DailyQuestsCardProps {
  quests: readonly DailyQuest[];
}

export function DailyQuestsCard({ quests }: DailyQuestsCardProps) {
  const { t, tr } = useI18n();

  const titleById: Record<DailyQuest["id"], string> = {
    batch: t.gamification.quests.batchTitle,
    correct: t.gamification.quests.correctTitle,
    material: t.gamification.quests.materialTitle,
  };

  return (
    <section
      className="space-y-3 rounded-3xl border-2 border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]"
      data-testid="daily-quests-card"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
          <Target className="h-4 w-4 text-[var(--amber-dark)]" aria-hidden="true" />
          <span>{t.study.dailyQuestsTitle}</span>
        </span>
      </div>

      <ul className="space-y-2.5">
        {quests.map((quest) => {
          const ratio = Math.min(1, Math.max(0, quest.progress / Math.max(1, quest.target)));
          const percent = Math.round(ratio * 100);
          return (
            <li
              key={quest.id}
              className={`rounded-2xl border-2 p-3 transition-colors ${
                quest.completed
                  ? "border-[var(--emerald)] bg-[var(--emerald-soft)]/60"
                  : "border-[var(--line)] bg-[var(--paper)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="min-w-0 flex-1 text-[var(--ink)]">
                  {titleById[quest.id]}
                </span>
                {quest.completed ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--emerald-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--emerald-ink)]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.gamification.quests.doneBadge}
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-[var(--amber-soft)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--amber-ink)]">
                    {tr(t.gamification.quests.xpReward, { xp: quest.xpReward })}
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-center gap-2.5">
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(quest.progress > 0 ? 12 : 0, percent)}%`,
                      backgroundColor: quest.completed
                        ? "var(--emerald-bright)"
                        : "var(--amber)",
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold text-[var(--ink-muted)]">
                  {quest.progress}/{quest.target}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
