import { toDayKey } from "./streak";

export const FOCUS_HEARTS_MAX = 5;

export const XP_REWARDS = {
  correct: 10,
  wrongReviewed: 5,
  comboBonus: 5,
  batchComplete: 15,
  questBatch: 20,
  questCorrect: 15,
  questMaterial: 15,
} as const;

export type DailyQuestId = "batch" | "correct" | "material";

export interface DailyQuest {
  id: DailyQuestId;
  progress: number;
  target: number;
  xpReward: number;
  completed: boolean;
}

export interface LevelInfo {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progress: number;
}

export interface GamificationUpdateResult {
  xp: number;
  quests: DailyQuest[];
  questsDate: string;
  earnedXp: number;
  newlyCompletedQuests: DailyQuestId[];
}

function resolveDayKey(today?: Date | string): string {
  if (typeof today === "string") return today.slice(0, 10);
  return toDayKey(today ?? new Date());
}

export function createDefaultQuests(_today?: Date | string): DailyQuest[] {
  return [
    {
      id: "batch",
      progress: 0,
      target: 1,
      xpReward: XP_REWARDS.questBatch,
      completed: false,
    },
    {
      id: "correct",
      progress: 0,
      target: 3,
      xpReward: XP_REWARDS.questCorrect,
      completed: false,
    },
    {
      id: "material",
      progress: 0,
      target: 1,
      xpReward: XP_REWARDS.questMaterial,
      completed: false,
    },
  ];
}

export function syncQuestsForDay(
  quests: readonly DailyQuest[] | undefined,
  questsDate: string | undefined,
  today?: Date | string,
): { quests: DailyQuest[]; questsDate: string } {
  const todayKey = resolveDayKey(today);
  if (!Array.isArray(quests) || quests.length === 0 || questsDate !== todayKey) {
    return {
      quests: createDefaultQuests(todayKey),
      questsDate: todayKey,
    };
  }

  const byId = new Map(quests.map((q) => [q.id, q]));
  const defaults = createDefaultQuests(todayKey);
  const normalized = defaults.map((def) => {
    const existing = byId.get(def.id);
    if (!existing) return def;
    const progress = Math.max(0, Math.min(def.target, Math.floor(existing.progress || 0)));
    return {
      ...def,
      progress,
      completed: Boolean(existing.completed || progress >= def.target),
    };
  });

  return {
    quests: normalized,
    questsDate: todayKey,
  };
}

export function computeLevel(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  const nextLevelXp = 100;
  const level = Math.floor(safeXp / nextLevelXp) + 1;
  const currentXp = safeXp % nextLevelXp;
  const progress = currentXp / nextLevelXp;
  return {
    level,
    currentXp,
    nextLevelXp,
    progress,
  };
}

function advanceQuest(
  quests: DailyQuest[],
  questId: DailyQuestId,
  delta: number,
): { quests: DailyQuest[]; bonusXp: number; newlyCompleted: DailyQuestId[] } {
  let bonusXp = 0;
  const newlyCompleted: DailyQuestId[] = [];

  const next = quests.map((q) => {
    if (q.id !== questId) return q;
    const nextProgress = Math.min(q.target, q.progress + Math.max(0, delta));
    const nowCompleted = q.completed || nextProgress >= q.target;
    if (!q.completed && nowCompleted) {
      bonusXp += q.xpReward;
      newlyCompleted.push(q.id);
    }
    return {
      ...q,
      progress: nextProgress,
      completed: nowCompleted,
    };
  });

  return { quests: next, bonusXp, newlyCompleted };
}

export function recordQuizAnswerGamification(input: {
  xp: number;
  quests: readonly DailyQuest[];
  questsDate: string;
  isCorrect: boolean;
  comboCount: number;
  today?: Date | string;
}): GamificationUpdateResult {
  const synced = syncQuestsForDay(input.quests, input.questsDate, input.today);
  const baseXp = Math.max(0, Math.floor(input.xp || 0));

  let earnedXp = input.isCorrect ? XP_REWARDS.correct : XP_REWARDS.wrongReviewed;
  if (input.isCorrect && input.comboCount >= 3) {
    earnedXp += XP_REWARDS.comboBonus;
  }

  let nextQuests = synced.quests;
  let newlyCompletedQuests: DailyQuestId[] = [];

  if (input.isCorrect) {
    const res = advanceQuest(synced.quests, "correct", 1);
    nextQuests = res.quests;
    earnedXp += res.bonusXp;
    newlyCompletedQuests = res.newlyCompleted;
  }

  return {
    xp: baseXp + earnedXp,
    quests: nextQuests,
    questsDate: synced.questsDate,
    earnedXp,
    newlyCompletedQuests,
  };
}

export function recordBatchCompleteGamification(input: {
  xp: number;
  quests: readonly DailyQuest[];
  questsDate: string;
  today?: Date | string;
}): GamificationUpdateResult {
  const synced = syncQuestsForDay(input.quests, input.questsDate, input.today);
  const baseXp = Math.max(0, Math.floor(input.xp || 0));

  const res = advanceQuest(synced.quests, "batch", 1);
  const earnedXp = XP_REWARDS.batchComplete + res.bonusXp;

  return {
    xp: baseXp + earnedXp,
    quests: res.quests,
    questsDate: synced.questsDate,
    earnedXp,
    newlyCompletedQuests: res.newlyCompleted,
  };
}

export function recordMaterialAddedGamification(input: {
  xp: number;
  quests: readonly DailyQuest[];
  questsDate: string;
  today?: Date | string;
}): GamificationUpdateResult {
  const synced = syncQuestsForDay(input.quests, input.questsDate, input.today);
  const baseXp = Math.max(0, Math.floor(input.xp || 0));

  const res = advanceQuest(synced.quests, "material", 1);
  const earnedXp = res.bonusXp;

  return {
    xp: baseXp + earnedXp,
    quests: res.quests,
    questsDate: synced.questsDate,
    earnedXp,
    newlyCompletedQuests: res.newlyCompleted,
  };
}
