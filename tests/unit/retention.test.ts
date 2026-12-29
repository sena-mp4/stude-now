import { describe, expect, it } from "vitest";
import { newCard, serializeCard } from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";
import {
  DEFAULT_REMINDER_PREFS,
  buildStudyProfile,
  inferPreferredStudyHour,
  isWithinQuietHours,
  normalizeReminderPrefs,
  pickSmartStudyNudge,
  recordStudyHour,
  shouldSendReminderNow,
} from "@/domain/retention";

function makeQuestion(id: string, titleTag: string): StoredQuestion {
  return {
    id,
    area: "psicologia",
    title_tag: titleTag,
    stem: `Questão ${id} sobre ${titleTag}.`,
    hint: "Dica curta.",
    options: ["A", "B", "C", "D", "E"],
    correct_index: 0,
    explanation: "Explicação objetiva.",
    source_excerpt: "Trecho do material.",
    has_latex: false,
  };
}

describe("retention domain (local-first, R$ 0)", () => {
  it("normalizes reminder preferences and clamps bounds", () => {
    expect(normalizeReminderPrefs(null)).toEqual(DEFAULT_REMINDER_PREFS);
    expect(
      normalizeReminderPrefs({
        reminderHour: 3,
        quietHoursEnabled: false,
        smartScheduling: false,
        nudgeDismissedUntil: "invalid-date",
        studyHoursHistory: [-1, 24, 9.5, 18, 20, ...Array.from({ length: 25 }, () => 19)],
      }),
    ).toEqual({
      reminderHour: 6,
      quietHoursEnabled: false,
      smartScheduling: false,
      nudgeDismissedUntil: null,
      studyHoursHistory: Array.from({ length: 20 }, () => 19),
    });
  });

  it("handles quiet hours across midnight wraparound cleanly", () => {
    expect(isWithinQuietHours(22)).toBe(true);
    expect(isWithinQuietHours(23)).toBe(true);
    expect(isWithinQuietHours(0)).toBe(true);
    expect(isWithinQuietHours(6)).toBe(true);
    expect(isWithinQuietHours(7)).toBe(false);
    expect(isWithinQuietHours(19)).toBe(false);
    expect(isWithinQuietHours(21)).toBe(false);
  });

  it("infers preferred study hour from history (>= 3 entries) and tie-breaks to most recent", () => {
    expect(inferPreferredStudyHour([8, 8], 19)).toBe(19);
    expect(inferPreferredStudyHour([9, 18, 9, 18], 19)).toBe(18);
    expect(inferPreferredStudyHour([14, 14, 14, 20, 20], 19)).toBe(14);
    expect(inferPreferredStudyHour([23, 23, 23], 19)).toBe(21);
    expect(inferPreferredStudyHour([2, 2, 2], 19)).toBe(7);

    const updated = recordStudyHour(
      { ...DEFAULT_REMINDER_PREFS, studyHoursHistory: [10, 10] },
      new Date(2026, 11, 29, 10, 15, 0),
    );
    expect(updated.studyHoursHistory).toEqual([10, 10, 10]);
    expect(updated.reminderHour).toBe(10);
  });

  it("returns null nudge for empty state, daily goal achieved, or active 24h dismiss cooldown", () => {
    const now = new Date("2026-12-29T15:00:00Z");

    // Empty state
    expect(
      pickSmartStudyNudge(
        {
          materials: [],
          questions: [],
          cards: {},
          wrongQuestionIds: [],
          streakCount: 3,
          answeredTodayCount: 0,
          dailyGoal: 5,
          reminderPrefs: DEFAULT_REMINDER_PREFS,
        },
        now,
      ),
    ).toBeNull();

    const q1 = makeQuestion("q1", "Piaget");
    const baseInput = {
      materials: [
        {
          id: "m1",
          label: "Resumo de Piaget",
          status: "ready" as const,
          questionIds: ["q1"],
        },
      ],
      questions: [q1],
      cards: {},
      wrongQuestionIds: ["q1"],
      streakCount: 4,
      answeredTodayCount: 0,
      dailyGoal: 5,
      reminderPrefs: DEFAULT_REMINDER_PREFS,
    };

    // Goal already met -> auto-cancel
    expect(
      pickSmartStudyNudge({ ...baseInput, answeredTodayCount: 5 }, now),
    ).toBeNull();

    // Active dismiss cooldown
    expect(
      pickSmartStudyNudge(
        {
          ...baseInput,
          reminderPrefs: {
            ...DEFAULT_REMINDER_PREFS,
            nudgeDismissedUntil: new Date(now.getTime() + 3600_000).toISOString(),
          },
        },
        now,
      ),
    ).toBeNull();

    // Expired dismiss cooldown -> shows nudge again
    expect(
      pickSmartStudyNudge(
        {
          ...baseInput,
          reminderPrefs: {
            ...DEFAULT_REMINDER_PREFS,
            nudgeDismissedUntil: new Date(now.getTime() - 1000).toISOString(),
          },
        },
        now,
      )?.kind,
    ).toBe("streak_rescue");
  });

  it("prioritizes streak_rescue > unfinished_material > weak_topic > due_review", () => {
    const now = new Date("2026-12-29T15:00:00Z");
    const q1 = makeQuestion("q1", "Memória");
    const q2 = makeQuestion("q2", "Atenção");
    const pastDue = serializeCard({
      ...newCard(new Date("2026-12-20T10:00:00Z")),
      dueAt: new Date("2026-12-28T10:00:00Z"),
    });

    // streak_rescue wins (score 10)
    const rescue = pickSmartStudyNudge(
      {
        materials: [
          {
            id: "m1",
            label: "PDF Memória",
            status: "ready",
            questionIds: ["q1"],
          },
        ],
        questions: [q1, q2],
        cards: { q2: pastDue },
        wrongQuestionIds: ["q2"],
        streakCount: 5,
        answeredTodayCount: 0,
        dailyGoal: 5,
        reminderPrefs: DEFAULT_REMINDER_PREFS,
      },
      now,
    );
    expect(rescue?.kind).toBe("streak_rescue");
    expect(rescue?.score).toBe(10);

    // unfinished_material wins when answeredToday > 0 (score 8)
    const unfinished = pickSmartStudyNudge(
      {
        materials: [
          {
            id: "m1",
            label: "PDF Memória",
            status: "ready",
            questionIds: ["q1"],
          },
        ],
        questions: [q1, q2],
        cards: { q2: pastDue },
        wrongQuestionIds: ["q2"],
        streakCount: 5,
        answeredTodayCount: 1,
        dailyGoal: 5,
        reminderPrefs: DEFAULT_REMINDER_PREFS,
      },
      now,
    );
    expect(unfinished?.kind).toBe("unfinished_material");
    expect(unfinished?.score).toBe(8);
    expect(unfinished?.materialId).toBe("m1");

    // weak_topic wins when material is already started (score 7)
    const weak = pickSmartStudyNudge(
      {
        materials: [
          {
            id: "m1",
            label: "PDF Memória",
            status: "ready",
            questionIds: ["q1"],
          },
        ],
        questions: [q1, q2],
        cards: { q1: pastDue, q2: pastDue },
        wrongQuestionIds: ["q2"],
        streakCount: 5,
        answeredTodayCount: 1,
        dailyGoal: 5,
        reminderPrefs: DEFAULT_REMINDER_PREFS,
      },
      now,
    );
    expect(weak?.kind).toBe("weak_topic");
    expect(weak?.topic).toBe("Atenção");

    // due_review when nothing is wrong and material started (score 5)
    const due = pickSmartStudyNudge(
      {
        materials: [
          {
            id: "m1",
            label: "PDF Memória",
            status: "ready",
            questionIds: ["q1"],
          },
        ],
        questions: [q1],
        cards: { q1: pastDue },
        wrongQuestionIds: [],
        streakCount: 5,
        answeredTodayCount: 1,
        dailyGoal: 5,
        reminderPrefs: DEFAULT_REMINDER_PREFS,
      },
      now,
    );
    expect(due?.kind).toBe("due_review");
    expect(due?.count).toBe(1);

    const profile = buildStudyProfile(
      {
        materials: [],
        questions: [q1, q2],
        cards: { q1: pastDue, q2: pastDue },
        wrongQuestionIds: ["q2"],
        streakCount: 2,
        answeredTodayCount: 0,
        dailyGoal: 5,
        reminderPrefs: DEFAULT_REMINDER_PREFS,
      },
      now,
    );
    expect(profile.weakestTopic).toBe("Atenção");
    expect(profile.dueCount).toBe(2);
    expect(profile.wrongCount).toBe(1);
  });

  it("shouldSendReminderNow respects studiedToday, quiet hours, and effective hour", () => {
    const prefs = {
      ...DEFAULT_REMINDER_PREFS,
      reminderHour: 19,
      quietHoursEnabled: true,
      smartScheduling: true,
      studyHoursHistory: [18, 18, 18],
    };

    expect(shouldSendReminderNow(prefs, new Date(2026, 11, 29, 18, 0), false)).toBe(true);
    expect(shouldSendReminderNow(prefs, new Date(2026, 11, 29, 18, 0), true)).toBe(false);
    expect(shouldSendReminderNow(prefs, new Date(2026, 11, 29, 19, 0), false)).toBe(false);

    // Quiet hours block even if manually set inside quiet window
    expect(
      shouldSendReminderNow(
        {
          reminderHour: 22,
          quietHoursEnabled: true,
          smartScheduling: false,
          nudgeDismissedUntil: null,
          studyHoursHistory: [],
        },
        new Date(2026, 11, 29, 22, 0),
        false,
      ),
    ).toBe(false);

    // With quiet hours disabled, 22:00 fires
    expect(
      shouldSendReminderNow(
        {
          reminderHour: 22,
          quietHoursEnabled: false,
          smartScheduling: false,
          nudgeDismissedUntil: null,
          studyHoursHistory: [],
        },
        new Date(2026, 11, 29, 22, 0),
        false,
      ),
    ).toBe(true);
  });
});
