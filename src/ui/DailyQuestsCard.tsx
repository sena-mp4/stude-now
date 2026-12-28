"use client";

import { PixelCheckIcon, PixelTargetIcon } from "./PixelIcons";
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
      className="notebook-card space-y-3 rounded-2xl p-5"
      data-testid="daily-quests-card"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-base font-medium text-[var(--ink)]">
          <PixelTargetIcon className="h-4 w-4 text-[var(--amber-ink)]" />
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
              className={`rounded-xl border p-3 transition-colors ${
                quest.completed
                  ? "border-[var(--emerald)]/40 bg-[var(--emerald-soft)]"
                  : "border-[var(--line)] bg-[var(--paper)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                <span className="min-w-0 flex-1 text-[var(--ink)]">
                  {titleById[quest.id]}
                </span>
                {quest.completed ? (
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--emerald-ink)]">
                    <PixelCheckIcon className="h-3.5 w-3.5" />
                    {t.gamification.quests.doneBadge}
                  </span>
                ) : (
                  <span className="shrink-0 font-mono tabular-nums text-[var(--amber-ink)]">
                    {tr(t.gamification.quests.xpReward, { xp: quest.xpReward })}
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-center gap-2.5">
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--paper-elevated)]">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.max(quest.progress > 0 ? 12 : 0, percent)}%`,
                      backgroundColor: quest.completed
                        ? "var(--emerald-bright)"
                        : "var(--amber)",
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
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
