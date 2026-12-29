"use client";

import Link from "next/link";
import { ArrowRight, Check, Flame, Shield, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import {
  COMMITMENT_TARGETS,
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  computeCommitmentProgress,
  estimateDailyMinutes,
  type CommitmentTargetDays,
} from "@/domain/commitment";
import { useI18n } from "@/i18n/context";
import { loadLocalState, saveLocalState, type LocalAppState } from "@/services/local-store";
import { playSfx } from "@/services/sfx";
import { BottomSheet } from "./BottomSheet";
import { Popover } from "./Popover";
import { Stepper } from "./Stepper";
import { showToast } from "./Toast";

interface CommitmentTrackCardProps {
  state: LocalAppState;
  onStateChange: (updater: (prev: LocalAppState) => LocalAppState) => void;
}

export function CommitmentTrackCard({ state, onStateChange }: CommitmentTrackCardProps) {
  const { t, tr } = useI18n();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftTarget, setDraftTarget] = useState<CommitmentTargetDays>(state.commitmentTargetDays);
  const [draftGoal, setDraftGoal] = useState<number>(state.dailyGoal);

  useEffect(() => {
    if (!sheetOpen) {
      setDraftTarget(state.commitmentTargetDays);
      setDraftGoal(state.dailyGoal);
    }
  }, [sheetOpen, state.commitmentTargetDays, state.dailyGoal]);

  const progress = computeCommitmentProgress({
    streakCount: state.streak.count,
    targetDays: state.commitmentTargetDays,
    answeredToday: state.answeredToday.count,
    dailyGoal: state.dailyGoal,
    signedAt: state.commitmentSignedAt,
    freezeAvailable: state.streak.freezeAvailable,
  });

  const stageLabel = t.commitment.stages[progress.stage];

  function openEditor() {
    playSfx("tap", state.soundEnabled);
    setDraftTarget(state.commitmentTargetDays);
    setDraftGoal(state.dailyGoal);
    setSheetOpen(true);
  }

  function handleSaveCommitment() {
    const signedAt = new Date().toISOString();
    onStateChange((prev) => ({
      ...prev,
      commitmentTargetDays: draftTarget,
      dailyGoal: draftGoal,
      commitmentSignedAt: signedAt,
    }));
    playSfx("streak", state.soundEnabled);
    setSheetOpen(false);
    showToast({
      message: tr(t.commitment.toastSaved, { days: draftTarget, goal: draftGoal }),
      tone: "success",
    });
  }

  return (
    <>
      <section
        data-testid="commitment-track-card"
        className="notebook-card space-y-4 rounded-2xl p-5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <Flame
                className={`h-4 w-4 shrink-0 ${
                  progress.streakCount > 0 ? "text-[var(--amber-ink)]" : "text-[var(--ink-muted)]"
                }`}
                aria-hidden="true"
              />
              <h2 className="text-base font-medium text-[var(--ink)]">{t.commitment.title}</h2>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-soft)]">{stageLabel}</p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Popover
              title={t.commitment.shieldPopoverTitle}
              triggerAriaLabel={t.commitment.streakShieldInfo}
              triggerClassName={
                progress.freezeAvailable
                  ? "border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] text-[var(--emerald-ink)] hover:opacity-90"
                  : "border border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }
              trigger={<Shield className="h-4 w-4" aria-hidden="true" />}
            >
              <p>{t.commitment.shieldPopoverBody}</p>
            </Popover>

            <button
              type="button"
              onClick={openEditor}
              data-testid="commitment-edit-btn"
              className="tactile-btn inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>{t.commitment.editGoalButton}</span>
            </button>
          </div>
        </div>

        {/* Duolingo-style horizontal milestone track */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono font-medium tabular-nums text-[var(--ink)]">
              {progress.clampedDays}/{progress.targetDays}{" "}
              {t.commitment.daysShort.replace("{days}", "").trim() || "d"}
            </span>
            <span className="text-[var(--ink-muted)]">
              {progress.nextMilestone !== null
                ? tr(
                    progress.nextMilestone === 1
                      ? t.commitment.nextMilestoneSingular
                      : t.commitment.nextMilestone,
                    { days: progress.nextMilestone },
                  )
                : t.commitment.achievedTitle}
            </span>
          </div>

          <div
            className="relative flex items-center justify-between py-2"
            role="list"
            aria-label={t.commitment.targetLabel}
          >
            {/* Base track */}
            <div
              className="pointer-events-none absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[var(--paper-elevated)]"
              aria-hidden="true"
            >
              <div
                className="milestone-track-fill h-full w-full rounded-full bg-[var(--emerald-bright)]"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress.percent / 100))})` }}
              />
            </div>

            {progress.milestones.map((node) => (
              <div
                key={node.day}
                role="listitem"
                className="relative z-10 flex flex-col items-center gap-1"
              >
                <span
                  className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                    node.reached
                      ? "border-[var(--emerald-bright)] bg-[var(--emerald)] text-white"
                      : node.isCurrent
                        ? "milestone-pulse border-[var(--emerald-bright)] bg-[var(--surface)] text-[var(--emerald-ink)]"
                        : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)]"
                  }`}
                >
                  {node.reached ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : node.day}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                  {tr(t.commitment.daysShort, { days: node.day })}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Today's micro-session progress */}
        <div className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3.5 py-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--ink)]">
              {tr(t.commitment.todayProgress, {
                done: progress.todayCount,
                goal: progress.dailyGoal,
              })}
            </span>
            {progress.todayMet ? (
              <span className="animate-xp-pop inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] px-2.5 py-0.5 font-medium text-[var(--emerald-ink)]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {t.commitment.todayDoneBadge}
              </span>
            ) : (
              <span className="font-mono tabular-nums text-[var(--ink-muted)]">
                {tr(t.commitment.minutesApprox, { minutes: progress.estimatedMinutes })}
              </span>
            )}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-elevated)]">
            <div
              className="milestone-track-fill h-full w-full rounded-full bg-[var(--emerald-bright)]"
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, progress.todayPercent / 100))})`,
              }}
            />
          </div>
        </div>

        {progress.isSigned && (
          <p className="font-mono text-[11px] tabular-nums text-[var(--emerald-ink)]">
            {tr(t.commitment.pledgeActive, { days: progress.targetDays })}
          </p>
        )}
      </section>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t.commitment.sheetTitle}
        subtitle={t.commitment.sheetSubtitle}
        testId="commitment-sheet"
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {t.commitment.targetLabel}
            </p>
            <div
              className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-1"
              role="radiogroup"
              aria-label={t.commitment.targetLabel}
            >
              {COMMITMENT_TARGETS.map((days) => {
                const active = draftTarget === days;
                return (
                  <button
                    key={days}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`commitment-target-${days}`}
                    onClick={() => {
                      playSfx("tap", state.soundEnabled);
                      setDraftTarget(days);
                    }}
                    className={`min-h-[44px] rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? "border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald-ink)]"
                        : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {tr(t.commitment.daysShort, { days })}
                  </button>
                );
              })}
            </div>
          </div>

          <Stepper
            label={t.commitment.paceLabel}
            value={draftGoal}
            min={DAILY_GOAL_MIN}
            max={DAILY_GOAL_MAX}
            step={DAILY_GOAL_STEP}
            valueText={`${tr(t.commitment.paceValue, { count: draftGoal })} · ${tr(
              t.commitment.minutesApprox,
              { minutes: estimateDailyMinutes(draftGoal) },
            )}`}
            onChange={(next) => {
              playSfx("tap", state.soundEnabled);
              setDraftGoal(next);
            }}
          />

          <button
            type="button"
            onClick={handleSaveCommitment}
            data-testid="commitment-save-btn"
            className="tactile-btn btn-primary-sheen flex min-h-[48px] w-full items-center justify-center whitespace-nowrap rounded-xl border-[var(--emerald-dark)] bg-[var(--emerald)] px-4 text-sm font-medium text-white hover:opacity-95"
          >
            {t.commitment.pledgeButton}
          </button>
        </div>
      </BottomSheet>
    </>
  );
}

export function CommitmentMiniStrip({ state }: { state: LocalAppState }) {
  const { t, tr } = useI18n();
  const progress = computeCommitmentProgress({
    streakCount: state.streak.count,
    targetDays: state.commitmentTargetDays,
    answeredToday: state.answeredToday.count,
    dailyGoal: state.dailyGoal,
    signedAt: state.commitmentSignedAt,
    freezeAvailable: state.streak.freezeAvailable,
  });

  if (!progress.isSigned && progress.todayCount === 0 && progress.streakCount === 0) {
    return null;
  }

  return (
    <Link
      href="/estudar"
      data-testid="commitment-mini-strip"
      className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/80 px-4 py-2.5 text-xs transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised)]"
      onClick={() => playSfx("tap", loadLocalState().soundEnabled)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Flame
          className={`h-4 w-4 shrink-0 ${
            progress.streakCount > 0 ? "text-[var(--amber-ink)]" : "text-[var(--ink-muted)]"
          }`}
          aria-hidden="true"
        />
        <span className="truncate font-medium text-[var(--ink)]">
          {tr(t.commitment.todayProgress, {
            done: progress.todayCount,
            goal: progress.dailyGoal,
          })}
        </span>
        <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-[var(--paper-elevated)] sm:block">
          <span
            className="milestone-track-fill block h-full w-full rounded-full bg-[var(--emerald-bright)]"
            style={{
              transform: `scaleX(${Math.max(0, Math.min(1, progress.todayPercent / 100))})`,
            }}
          />
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums text-[var(--ink-muted)]">
        <span>
          {progress.clampedDays}/{progress.targetDays}d
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-[var(--emerald-ink)]" aria-hidden="true" />
      </div>
    </Link>
  );
}
