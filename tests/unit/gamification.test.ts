import { describe, expect, it } from "vitest";
import {
  FOCUS_HEARTS_MAX,
  XP_REWARDS,
  computeLevel,
  createDefaultQuests,
  recordBatchCompleteGamification,
  recordMaterialAddedGamification,
  recordQuizAnswerGamification,
  syncQuestsForDay,
} from "@/domain/gamification";
import {
  LOCAL_STORE_KEY,
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type StorageLike,
} from "@/services/local-store";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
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

describe("gamification domain", () => {
  it("exposes expected XP rewards, max hearts, and default daily quests", () => {
    expect(FOCUS_HEARTS_MAX).toBe(5);
    expect(XP_REWARDS).toEqual({
      correct: 10,
      wrongReviewed: 5,
      comboBonus: 5,
      batchComplete: 15,
      questBatch: 20,
      questCorrect: 15,
      questMaterial: 15,
    });

    const quests = createDefaultQuests("2026-12-28");
    expect(quests).toEqual([
      {
        id: "batch",
        progress: 0,
        target: 1,
        xpReward: 20,
        completed: false,
      },
      {
        id: "correct",
        progress: 0,
        target: 3,
        xpReward: 15,
        completed: false,
      },
      {
        id: "material",
        progress: 0,
        target: 1,
        xpReward: 15,
        completed: false,
      },
    ]);
  });

  it("syncs quests on same day with clamping and resets on day rollover", () => {
    const partial = [
      { id: "batch" as const, progress: 1, target: 1, xpReward: 20, completed: true },
      { id: "correct" as const, progress: 99, target: 3, xpReward: 15, completed: false },
    ];

    const sameDay = syncQuestsForDay(partial, "2026-12-28", "2026-12-28");
    expect(sameDay.questsDate).toBe("2026-12-28");
    expect(sameDay.quests).toHaveLength(3);
    expect(sameDay.quests[0].completed).toBe(true);
    expect(sameDay.quests[1]).toMatchObject({ progress: 3, completed: true });
    expect(sameDay.quests[2]).toMatchObject({ progress: 0, completed: false });

    const nextDay = syncQuestsForDay(sameDay.quests, "2026-12-28", "2026-12-29");
    expect(nextDay.questsDate).toBe("2026-12-29");
    expect(nextDay.quests.every((q) => q.progress === 0 && !q.completed)).toBe(true);

    const empty = syncQuestsForDay(undefined, undefined, "2026-12-29");
    expect(empty.questsDate).toBe("2026-12-29");
    expect(empty.quests).toHaveLength(3);
  });

  it("awards XP for answers, combo bonus at 3+ streak, and one-time daily quest bonus", () => {
    const day = "2026-12-28";
    let xp = 0;
    let quests = createDefaultQuests(day);

    // Wrong answer gives wrongReviewed XP and does not advance 'correct' quest
    const wrongRes = recordQuizAnswerGamification({
      xp,
      quests,
      questsDate: day,
      isCorrect: false,
      comboCount: 0,
      today: day,
    });
    expect(wrongRes.earnedXp).toBe(XP_REWARDS.wrongReviewed);
    expect(wrongRes.newlyCompletedQuests).toEqual([]);
    xp = wrongRes.xp;
    quests = wrongRes.quests;

    // 1st and 2nd correct answers: +10 each, no combo bonus yet
    const c1 = recordQuizAnswerGamification({
      xp,
      quests,
      questsDate: day,
      isCorrect: true,
      comboCount: 1,
      today: day,
    });
    expect(c1.earnedXp).toBe(10);
    xp = c1.xp;
    quests = c1.quests;

    const c2 = recordQuizAnswerGamification({
      xp,
      quests,
      questsDate: day,
      isCorrect: true,
      comboCount: 2,
      today: day,
    });
    expect(c2.earnedXp).toBe(10);
    xp = c2.xp;
    quests = c2.quests;

    // 3rd correct answer triggers combo (+5) AND completes 'correct' quest (+15)
    const c3 = recordQuizAnswerGamification({
      xp,
      quests,
      questsDate: day,
      isCorrect: true,
      comboCount: 3,
      today: day,
    });
    expect(c3.earnedXp).toBe(10 + 5 + 15);
    expect(c3.newlyCompletedQuests).toEqual(["correct"]);
    xp = c3.xp;
    quests = c3.quests;

    // 4th correct answer gets combo (+5), no duplicate quest bonus
    const c4 = recordQuizAnswerGamification({
      xp,
      quests,
      questsDate: day,
      isCorrect: true,
      comboCount: 4,
      today: day,
    });
    expect(c4.earnedXp).toBe(10 + 5);
    expect(c4.newlyCompletedQuests).toEqual([]);
    expect(c4.xp).toBe(5 + 10 + 10 + 30 + 15);
  });

  it("awards batch completion and material added quest XP once per day", () => {
    const day = "2026-12-28";
    const quests = createDefaultQuests(day);

    const b1 = recordBatchCompleteGamification({
      xp: 20,
      quests,
      questsDate: day,
      today: day,
    });
    expect(b1.earnedXp).toBe(XP_REWARDS.batchComplete + XP_REWARDS.questBatch);
    expect(b1.newlyCompletedQuests).toEqual(["batch"]);

    const b2 = recordBatchCompleteGamification({
      xp: b1.xp,
      quests: b1.quests,
      questsDate: day,
      today: day,
    });
    expect(b2.earnedXp).toBe(XP_REWARDS.batchComplete);
    expect(b2.newlyCompletedQuests).toEqual([]);

    const m1 = recordMaterialAddedGamification({
      xp: b2.xp,
      quests: b2.quests,
      questsDate: day,
      today: day,
    });
    expect(m1.earnedXp).toBe(XP_REWARDS.questMaterial);
    expect(m1.newlyCompletedQuests).toEqual(["material"]);

    const m2 = recordMaterialAddedGamification({
      xp: m1.xp,
      quests: m1.quests,
      questsDate: day,
      today: day,
    });
    expect(m2.earnedXp).toBe(0);
    expect(m2.newlyCompletedQuests).toEqual([]);
  });

  it("computes levels cleanly including boundaries and invalid inputs", () => {
    expect(computeLevel(0)).toEqual({
      level: 1,
      currentXp: 0,
      nextLevelXp: 100,
      progress: 0,
    });
    expect(computeLevel(99)).toEqual({
      level: 1,
      currentXp: 99,
      nextLevelXp: 100,
      progress: 0.99,
    });
    expect(computeLevel(100)).toEqual({
      level: 2,
      currentXp: 0,
      nextLevelXp: 100,
      progress: 0,
    });
    expect(computeLevel(250)).toEqual({
      level: 3,
      currentXp: 50,
      nextLevelXp: 100,
      progress: 0.5,
    });
    expect(computeLevel(-40)).toEqual({
      level: 1,
      currentXp: 0,
      nextLevelXp: 100,
      progress: 0,
    });
    expect(computeLevel(Number.NaN)).toEqual({
      level: 1,
      currentXp: 0,
      nextLevelXp: 100,
      progress: 0,
    });
  });

  it("maintains backward compatibility when loading legacy caderno:v1 local state", () => {
    const storage = createMemoryStorage();
    const legacyState = {
      version: 1,
      selectedArea: "humanas",
      trialStartedAt: "2026-12-01T10:00:00.000Z",
      streak: {
        count: 7,
        lastActiveDay: "2026-12-27",
        freezeAvailable: true,
        freezeMonth: "2026-12",
        freezeUsedAt: null,
      },
      classes: [],
      materials: [],
      questions: [],
      cards: {},
      wrongQuestionIds: ["q-legacy-1"],
      answeredToday: { day: "2026-12-27", count: 5 },
      hasSeenLoginPrompt: true,
      pendingMaterials: [],
      theme: "dark",
    };

    storage.setItem(LOCAL_STORE_KEY, JSON.stringify(legacyState));
    const loaded = loadLocalState(storage, new Date("2026-12-28T12:00:00Z"));

    expect(loaded.version).toBe(1);
    expect(loaded.selectedArea).toBe("humanas");
    expect(loaded.streak.count).toBe(7);
    expect(loaded.wrongQuestionIds).toEqual(["q-legacy-1"]);
    expect(loaded.answeredToday).toEqual({ day: "2026-12-28", count: 0 });
    expect(loaded.locale).toBe("pt-BR");
    expect(loaded.xp).toBe(0);
    expect(loaded.dailyGoal).toBe(5);
    expect(loaded.soundEnabled).toBe(true);
    expect(loaded.questsDate).toBe("2026-12-28");
    expect(loaded.quests).toHaveLength(3);

    // Invalid additive fields fall back safely without wiping valid progress
    const corrupted = {
      ...legacyState,
      locale: "xx-INVALID",
      xp: -99,
      dailyGoal: 2,
      soundEnabled: "yes",
    };
    storage.setItem(LOCAL_STORE_KEY, JSON.stringify(corrupted));
    const recovered = loadLocalState(storage, new Date("2026-12-28T12:00:00Z"));
    expect(recovered.locale).toBe("pt-BR");
    expect(recovered.xp).toBe(0);
    expect(recovered.dailyGoal).toBe(5);
    expect(recovered.soundEnabled).toBe(true);

    // Roundtrip with new fields persisted
    const fresh = createDefaultState(new Date("2026-12-28T12:00:00Z"));
    fresh.locale = "ja";
    fresh.xp = 140;
    fresh.dailyGoal = 10;
    fresh.soundEnabled = false;
    saveLocalState(fresh, storage);

    const reloaded = loadLocalState(storage, new Date("2026-12-28T15:00:00Z"));
    expect(reloaded.locale).toBe("ja");
    expect(reloaded.xp).toBe(140);
    expect(reloaded.dailyGoal).toBe(10);
    expect(reloaded.soundEnabled).toBe(false);
  });
});
