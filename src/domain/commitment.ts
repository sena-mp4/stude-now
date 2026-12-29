export const COMMITMENT_TARGETS = [7, 14, 30, 50] as const;
export type CommitmentTargetDays = (typeof COMMITMENT_TARGETS)[number];

export const DAILY_GOAL_MIN = 5;
export const DAILY_GOAL_MAX = 30;
export const DAILY_GOAL_STEP = 5;

export type CommitmentStage =
  | "start"
  | "momentum"
  | "halfway"
  | "almost"
  | "achieved";

export interface CommitmentMilestone {
  day: number;
  reached: boolean;
  isCurrent: boolean;
}

export interface CommitmentProgressInput {
  streakCount: number;
  targetDays: CommitmentTargetDays;
  answeredToday: number;
  dailyGoal: number;
  signedAt: string | null;
  freezeAvailable: boolean;
}

export interface CommitmentProgress {
  targetDays: CommitmentTargetDays;
  streakCount: number;
  clampedDays: number;
  percent: number;
  milestones: CommitmentMilestone[];
  nextMilestone: number | null;
  daysRemaining: number;
  todayCount: number;
  dailyGoal: number;
  todayPercent: number;
  todayMet: boolean;
  estimatedMinutes: number;
  isSigned: boolean;
  freezeAvailable: boolean;
  stage: CommitmentStage;
}

const MILESTONES_BY_TARGET: Record<CommitmentTargetDays, readonly number[]> = {
  7: [1, 3, 5, 7],
  14: [3, 7, 10, 14],
  30: [3, 7, 14, 21, 30],
  50: [7, 14, 30, 50],
};

export function normalizeCommitmentTarget(v: unknown): CommitmentTargetDays {
  if (typeof v === "number" && (COMMITMENT_TARGETS as readonly number[]).includes(v)) {
    return v as CommitmentTargetDays;
  }
  return 7;
}

export function clampDailyGoal(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    return DAILY_GOAL_MIN;
  }
  const rounded = Math.floor(v);
  if (rounded < DAILY_GOAL_MIN) return DAILY_GOAL_MIN;
  if (rounded > DAILY_GOAL_MAX) return DAILY_GOAL_MAX;
  return rounded;
}

export function getCommitmentMilestones(targetDays: CommitmentTargetDays): number[] {
  const normalized = normalizeCommitmentTarget(targetDays);
  return [...MILESTONES_BY_TARGET[normalized]];
}

export function estimateDailyMinutes(dailyGoal: number): number {
  const clamped = clampDailyGoal(dailyGoal);
  return Math.max(3, Math.round(clamped * 0.6));
}

export function computeCommitmentProgress(
  input: CommitmentProgressInput,
): CommitmentProgress {
  const targetDays = normalizeCommitmentTarget(input.targetDays);
  const streakCount =
    typeof input.streakCount === "number" && Number.isFinite(input.streakCount)
      ? Math.max(0, Math.floor(input.streakCount))
      : 0;
  const clampedDays = Math.min(targetDays, streakCount);
  const percent = Math.min(100, Math.round((clampedDays / targetDays) * 100));

  const milestoneDays = getCommitmentMilestones(targetDays);
  const nextMilestone = milestoneDays.find((day) => day > streakCount) ?? null;
  const milestones: CommitmentMilestone[] = milestoneDays.map((day) => ({
    day,
    reached: streakCount >= day,
    isCurrent: nextMilestone !== null && day === nextMilestone,
  }));

  const daysRemaining = Math.max(0, targetDays - clampedDays);
  const dailyGoal = clampDailyGoal(input.dailyGoal);
  const todayCount =
    typeof input.answeredToday === "number" && Number.isFinite(input.answeredToday)
      ? Math.max(0, Math.floor(input.answeredToday))
      : 0;
  const todayPercent = Math.min(100, Math.round((todayCount / dailyGoal) * 100));
  const todayMet = todayCount >= dailyGoal;
  const estimatedMinutes = estimateDailyMinutes(dailyGoal);
  const isSigned =
    typeof input.signedAt === "string" && input.signedAt.trim().length > 0;

  let stage: CommitmentStage;
  if (clampedDays >= targetDays) {
    stage = "achieved";
  } else if (percent >= 75) {
    stage = "almost";
  } else if (percent >= 50) {
    stage = "halfway";
  } else if (clampedDays >= 1) {
    stage = "momentum";
  } else {
    stage = "start";
  }

  return {
    targetDays,
    streakCount,
    clampedDays,
    percent,
    milestones,
    nextMilestone,
    daysRemaining,
    todayCount,
    dailyGoal,
    todayPercent,
    todayMet,
    estimatedMinutes,
    isSigned,
    freezeAvailable: Boolean(input.freezeAvailable),
    stage,
  };
}
