import { describe, expect, it } from "vitest";
import {
  COMMITMENT_TARGETS,
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  clampDailyGoal,
  computeCommitmentProgress,
  estimateDailyMinutes,
  getCommitmentMilestones,
  normalizeCommitmentTarget,
} from "@/domain/commitment";
import {
  LOCAL_STORE_KEY,
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type StorageLike,
} from "@/services/local-store";

function createMemoryStorage(initial?: Record<string, string>): StorageLike {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("commitment domain", () => {
  it("exports expected constants", () => {
    expect(COMMITMENT_TARGETS).toEqual([7, 14, 30, 50]);
    expect(DAILY_GOAL_MIN).toBe(5);
    expect(DAILY_GOAL_MAX).toBe(30);
    expect(DAILY_GOAL_STEP).toBe(5);
  });

  it("normalizeCommitmentTarget accepts valid values and defaults to 7", () => {
    expect(normalizeCommitmentTarget(7)).toBe(7);
    expect(normalizeCommitmentTarget(14)).toBe(14);
    expect(normalizeCommitmentTarget(30)).toBe(30);
    expect(normalizeCommitmentTarget(50)).toBe(50);

    expect(normalizeCommitmentTarget(10)).toBe(7);
    expect(normalizeCommitmentTarget("14")).toBe(7);
    expect(normalizeCommitmentTarget(null)).toBe(7);
    expect(normalizeCommitmentTarget(undefined)).toBe(7);
    expect(normalizeCommitmentTarget(NaN)).toBe(7);
  });

  it("clampDailyGoal clamps integers into 5..30 and defaults to 5", () => {
    expect(clampDailyGoal(undefined)).toBe(5);
    expect(clampDailyGoal(null)).toBe(5);
    expect(clampDailyGoal("20")).toBe(5);
    expect(clampDailyGoal(NaN)).toBe(5);
    expect(clampDailyGoal(Infinity)).toBe(5);
    expect(clampDailyGoal(0)).toBe(5);
    expect(clampDailyGoal(3)).toBe(5);
    expect(clampDailyGoal(5)).toBe(5);
    expect(clampDailyGoal(12.9)).toBe(12);
    expect(clampDailyGoal(20)).toBe(20);
    expect(clampDailyGoal(30)).toBe(30);
    expect(clampDailyGoal(100)).toBe(30);
  });

  it("getCommitmentMilestones returns exact milestones per target", () => {
    expect(getCommitmentMilestones(7)).toEqual([1, 3, 5, 7]);
    expect(getCommitmentMilestones(14)).toEqual([3, 7, 10, 14]);
    expect(getCommitmentMilestones(30)).toEqual([3, 7, 14, 21, 30]);
    expect(getCommitmentMilestones(50)).toEqual([7, 14, 30, 50]);
  });

  it("estimateDailyMinutes returns at least 3 minutes", () => {
    expect(estimateDailyMinutes(5)).toBe(3);
    expect(estimateDailyMinutes(10)).toBe(6);
    expect(estimateDailyMinutes(15)).toBe(9);
    expect(estimateDailyMinutes(20)).toBe(12);
    expect(estimateDailyMinutes(30)).toBe(18);
    expect(estimateDailyMinutes(1)).toBe(3);
  });

  it("computeCommitmentProgress calculates stages, milestones, and daily goal", () => {
    const start = computeCommitmentProgress({
      streakCount: 0,
      targetDays: 7,
      answeredToday: 0,
      dailyGoal: 5,
      signedAt: null,
      freezeAvailable: false,
    });
    expect(start).toEqual({
      targetDays: 7,
      streakCount: 0,
      clampedDays: 0,
      percent: 0,
      milestones: [
        { day: 1, reached: false, isCurrent: true },
        { day: 3, reached: false, isCurrent: false },
        { day: 5, reached: false, isCurrent: false },
        { day: 7, reached: false, isCurrent: false },
      ],
      nextMilestone: 1,
      daysRemaining: 7,
      todayCount: 0,
      dailyGoal: 5,
      todayPercent: 0,
      todayMet: false,
      estimatedMinutes: 3,
      isSigned: false,
      freezeAvailable: false,
      stage: "start",
    });

    const momentum = computeCommitmentProgress({
      streakCount: 2,
      targetDays: 7,
      answeredToday: 4,
      dailyGoal: 10,
      signedAt: "2026-12-20T10:00:00Z",
      freezeAvailable: true,
    });
    expect(momentum.stage).toBe("momentum");
    expect(momentum.percent).toBe(29);
    expect(momentum.nextMilestone).toBe(3);
    expect(momentum.daysRemaining).toBe(5);
    expect(momentum.todayPercent).toBe(40);
    expect(momentum.todayMet).toBe(false);
    expect(momentum.estimatedMinutes).toBe(6);
    expect(momentum.isSigned).toBe(true);
    expect(momentum.freezeAvailable).toBe(true);
    expect(momentum.milestones).toEqual([
      { day: 1, reached: true, isCurrent: false },
      { day: 3, reached: false, isCurrent: true },
      { day: 5, reached: false, isCurrent: false },
      { day: 7, reached: false, isCurrent: false },
    ]);

    const halfway = computeCommitmentProgress({
      streakCount: 7,
      targetDays: 14,
      answeredToday: 10,
      dailyGoal: 10,
      signedAt: "2026-12-20T10:00:00Z",
      freezeAvailable: false,
    });
    expect(halfway.stage).toBe("halfway");
    expect(halfway.percent).toBe(50);
    expect(halfway.nextMilestone).toBe(10);
    expect(halfway.todayMet).toBe(true);
    expect(halfway.todayPercent).toBe(100);

    const almost = computeCommitmentProgress({
      streakCount: 23,
      targetDays: 30,
      answeredToday: 18,
      dailyGoal: 15,
      signedAt: "2026-12-20T10:00:00Z",
      freezeAvailable: true,
    });
    expect(almost.stage).toBe("almost");
    expect(almost.percent).toBe(77);
    expect(almost.nextMilestone).toBe(30);
    expect(almost.todayPercent).toBe(100);

    const achieved = computeCommitmentProgress({
      streakCount: 65,
      targetDays: 50,
      answeredToday: 20,
      dailyGoal: 20,
      signedAt: "2026-11-01T10:00:00Z",
      freezeAvailable: true,
    });
    expect(achieved.stage).toBe("achieved");
    expect(achieved.clampedDays).toBe(50);
    expect(achieved.percent).toBe(100);
    expect(achieved.daysRemaining).toBe(0);
    expect(achieved.nextMilestone).toBeNull();
    expect(achieved.milestones.every((m) => m.reached && !m.isCurrent)).toBe(true);
  });

  it("local-store defaults and backward-compatible normalization", () => {
    const def = createDefaultState(new Date("2026-12-29T10:00:00Z"));
    expect(def.commitmentTargetDays).toBe(7);
    expect(def.commitmentSignedAt).toBeNull();

    // Legacy snapshot missing commitment fields and with out-of-range dailyGoal
    const legacy = {
      version: 1,
      selectedArea: "psicologia",
      dailyGoal: 99,
      commitmentTargetDays: 21,
    };
    const storage = createMemoryStorage({
      [LOCAL_STORE_KEY]: JSON.stringify(legacy),
    });
    const loaded = loadLocalState(storage, new Date("2026-12-29T10:00:00Z"));
    expect(loaded.commitmentTargetDays).toBe(7);
    expect(loaded.commitmentSignedAt).toBeNull();
    expect(loaded.dailyGoal).toBe(30);

    // Valid commitment fields persist round-trip
    loaded.commitmentTargetDays = 30;
    loaded.commitmentSignedAt = "2026-12-29T10:00:00Z";
    loaded.dailyGoal = 15;
    saveLocalState(loaded, storage);

    const reloaded = loadLocalState(storage, new Date("2026-12-29T12:00:00Z"));
    expect(reloaded.commitmentTargetDays).toBe(30);
    expect(reloaded.commitmentSignedAt).toBe("2026-12-29T10:00:00Z");
    expect(reloaded.dailyGoal).toBe(15);
  });
});
