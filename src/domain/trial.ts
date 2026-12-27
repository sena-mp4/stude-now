import { SOFT_WALL_WEEKLY_MATERIALS, TRIAL_DAYS, TRIAL_MONTHLY_MATERIALS } from "@/config/plans";

const MS_PER_DAY = 86_400_000;

export type AccessPhase = "trial" | "soft_wall" | "paid";

export interface EntitlementProfile {
  plan?: string | null;
  trialStartedAt: string; // ISO date
  planEndsAt?: string | null;
  creditsUsed?: number;
}

export interface Entitlements {
  phase: AccessPhase;
  day: number;
  canGenerate: boolean;
  hints: boolean;
  errorMode: boolean;
  audio: boolean;
  customReminders: boolean;
  weeklyGenerations: number;
  monthlyGenerations: number;
}

export function getEntitlements(
  profile: EntitlementProfile,
  now: Date = new Date(),
): Entitlements {
  const start = new Date(profile.trialStartedAt);
  const elapsedMs = Math.max(0, now.getTime() - start.getTime());
  const day = Math.floor(elapsedMs / MS_PER_DAY) + 1;

  const isPaid =
    Boolean(profile.plan) &&
    profile.plan !== "free" &&
    profile.plan !== "trial" &&
    Boolean(profile.planEndsAt && new Date(profile.planEndsAt).getTime() > now.getTime());

  const creditsUsed = Math.max(0, profile.creditsUsed ?? 0);

  if (isPaid) {
    return {
      phase: "paid",
      day,
      canGenerate: creditsUsed < TRIAL_MONTHLY_MATERIALS,
      hints: true,
      errorMode: true,
      audio: true,
      customReminders: true,
      weeklyGenerations: TRIAL_MONTHLY_MATERIALS,
      monthlyGenerations: TRIAL_MONTHLY_MATERIALS,
    };
  }

  if (day <= TRIAL_DAYS) {
    return {
      phase: "trial",
      day,
      canGenerate: creditsUsed < TRIAL_MONTHLY_MATERIALS,
      hints: true,
      errorMode: true,
      audio: true,
      customReminders: true,
      weeklyGenerations: TRIAL_MONTHLY_MATERIALS,
      monthlyGenerations: TRIAL_MONTHLY_MATERIALS,
    };
  }

  return {
    phase: "soft_wall",
    day,
    canGenerate: creditsUsed < SOFT_WALL_WEEKLY_MATERIALS,
    hints: false,
    errorMode: false,
    audio: false,
    customReminders: false,
    weeklyGenerations: SOFT_WALL_WEEKLY_MATERIALS,
    monthlyGenerations: SOFT_WALL_WEEKLY_MATERIALS * 4,
  };
}
