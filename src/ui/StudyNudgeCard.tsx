"use client";

import { ArrowRight, Sparkles, X } from "lucide-react";
import { useMemo } from "react";
import { pickSmartStudyNudge, type SmartStudyNudge } from "@/domain/retention";
import { useI18n } from "@/i18n/context";
import type { LocalAppState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";

interface StudyNudgeCardProps {
  state: LocalAppState;
  onStateChange: (updater: (prev: LocalAppState) => LocalAppState) => void;
  onStartAction: (nudge: SmartStudyNudge) => void;
}

const DISMISS_MS = 24 * 60 * 60 * 1000;

export function StudyNudgeCard({
  state,
  onStateChange,
  onStartAction,
}: StudyNudgeCardProps) {
  const { t, tr } = useI18n();

  const nudge = useMemo(
    () =>
      pickSmartStudyNudge({
        materials: state.materials,
        questions: state.questions,
        cards: state.cards,
        wrongQuestionIds: state.wrongQuestionIds,
        streakCount: state.streak.count,
        answeredTodayCount: state.answeredToday.count,
        dailyGoal: state.dailyGoal,
        reminderPrefs: state.reminderPrefs,
      }),
    [
      state.materials,
      state.questions,
      state.cards,
      state.wrongQuestionIds,
      state.streak.count,
      state.answeredToday.count,
      state.dailyGoal,
      state.reminderPrefs,
    ],
  );

  if (!nudge) return null;

  const topic = nudge.topic ?? t.study.defaultClassTitle;

  let title = "";
  let body = "";
  let cta = "";

  if (nudge.kind === "streak_rescue") {
    title = tr(t.retention.streakRescueTitle, { topic });
    body = tr(t.retention.streakRescueBody, { days: nudge.count });
    cta = t.retention.streakRescueCta;
  } else if (nudge.kind === "unfinished_material") {
    title = tr(t.retention.unfinishedTitle, { topic });
    body = t.retention.unfinishedBody;
    cta = t.retention.unfinishedCta;
  } else if (nudge.kind === "weak_topic") {
    title = tr(t.retention.weakTopicTitle, { topic });
    body = tr(t.retention.weakTopicBody, { count: nudge.count });
    cta = t.retention.weakTopicCta;
  } else {
    title = tr(t.retention.dueReviewTitle, { topic });
    body = tr(t.retention.dueReviewBody, { count: nudge.count });
    cta = t.retention.dueReviewCta;
  }

  function handleDismiss() {
    playSfx("tap", state.soundEnabled);
    const until = new Date(Date.now() + DISMISS_MS).toISOString();
    onStateChange((prev) => ({
      ...prev,
      reminderPrefs: {
        ...prev.reminderPrefs,
        nudgeDismissedUntil: until,
      },
    }));
  }

  function handleCta() {
    playSfx("tap", state.soundEnabled);
    if (nudge) {
      onStartAction(nudge);
    }
  }

  return (
    <section
      data-testid="smart-nudge-card"
      className="notebook-card relative space-y-3 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--amber)]/30 bg-[var(--amber-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--amber-ink)]">
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t.retention.nudgeBadge}</span>
          </span>
          <h3 className="text-sm font-medium leading-snug text-[var(--ink)]">
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            {body}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.retention.nudgeDismissAria}
          data-testid="smart-nudge-dismiss"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-elevated)] hover:text-[var(--ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={handleCta}
        data-testid="smart-nudge-cta"
        className="tactile-btn btn-primary-sheen inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-xs font-medium text-white hover:opacity-95"
      >
        <span>{cta}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
    </section>
  );
}
