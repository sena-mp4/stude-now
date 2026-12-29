import { isCardDue, type SerializedCard } from "@/domain/fsrs";
import type { StoredQuestion } from "@/domain/question";

export interface ReminderPrefs {
  reminderHour: number;
  quietHoursEnabled: boolean;
  smartScheduling: boolean;
  nudgeDismissedUntil: string | null;
  studyHoursHistory: number[];
}

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  reminderHour: 19,
  quietHoursEnabled: true,
  smartScheduling: true,
  nudgeDismissedUntil: null,
  studyHoursHistory: [],
};

export interface RetentionMaterialInput {
  id: string;
  label: string;
  status: "ready" | "partial" | "pending";
  questionIds: readonly string[];
  createdAt?: string;
}

export interface RetentionInput {
  materials: readonly RetentionMaterialInput[];
  questions: readonly StoredQuestion[];
  cards: Record<string, SerializedCard>;
  wrongQuestionIds: readonly string[];
  streakCount: number;
  answeredTodayCount: number;
  dailyGoal: number;
  reminderPrefs: ReminderPrefs;
}

export interface StudyInterestProfile {
  primaryTopic: string | null;
  weakestTopic: string | null;
  unfinishedMaterialId: string | null;
  unfinishedMaterialLabel: string | null;
  dueCount: number;
  wrongCount: number;
  preferredHour: number;
}

export type SmartNudgeKind =
  | "unfinished_material"
  | "weak_topic"
  | "streak_rescue"
  | "due_review";

export interface SmartStudyNudge {
  kind: SmartNudgeKind;
  score: number;
  topic: string | null;
  count: number;
  materialId?: string;
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function normalizeReminderPrefs(raw: unknown): ReminderPrefs {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_REMINDER_PREFS, studyHoursHistory: [] };
  }
  const obj = raw as Partial<Record<keyof ReminderPrefs, unknown>>;

  const reminderHour =
    typeof obj.reminderHour === "number" && Number.isFinite(obj.reminderHour)
      ? clampInt(obj.reminderHour, 6, 22)
      : DEFAULT_REMINDER_PREFS.reminderHour;

  const quietHoursEnabled =
    typeof obj.quietHoursEnabled === "boolean"
      ? obj.quietHoursEnabled
      : DEFAULT_REMINDER_PREFS.quietHoursEnabled;

  const smartScheduling =
    typeof obj.smartScheduling === "boolean"
      ? obj.smartScheduling
      : DEFAULT_REMINDER_PREFS.smartScheduling;

  const nudgeDismissedUntil =
    typeof obj.nudgeDismissedUntil === "string" &&
    obj.nudgeDismissedUntil.trim().length > 0 &&
    !Number.isNaN(Date.parse(obj.nudgeDismissedUntil))
      ? obj.nudgeDismissedUntil
      : null;

  const studyHoursHistory = Array.isArray(obj.studyHoursHistory)
    ? obj.studyHoursHistory
        .filter(
          (h): h is number =>
            typeof h === "number" && Number.isInteger(h) && h >= 0 && h <= 23,
        )
        .slice(-20)
    : [];

  return {
    reminderHour,
    quietHoursEnabled,
    smartScheduling,
    nudgeDismissedUntil,
    studyHoursHistory,
  };
}

export function isWithinQuietHours(
  hour: number,
  startHour = 22,
  endHour = 7,
): boolean {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const s = ((Math.floor(startHour) % 24) + 24) % 24;
  const e = ((Math.floor(endHour) % 24) + 24) % 24;
  if (s === e) return false;
  if (s < e) {
    return h >= s && h < e;
  }
  return h >= s || h < e;
}

export function inferPreferredStudyHour(
  history: readonly number[],
  fallbackHour = 19,
): number {
  const valid = history.filter(
    (h) => typeof h === "number" && Number.isInteger(h) && h >= 0 && h <= 23,
  );
  if (valid.length < 3) {
    return clampInt(fallbackHour, 7, 21);
  }

  const counts = new Map<number, { count: number; lastIdx: number }>();
  valid.forEach((hour, idx) => {
    const prev = counts.get(hour);
    counts.set(hour, { count: (prev?.count ?? 0) + 1, lastIdx: idx });
  });

  let bestHour = valid[valid.length - 1];
  let bestCount = -1;
  let bestIdx = -1;
  for (const [hour, stats] of counts.entries()) {
    if (
      stats.count > bestCount ||
      (stats.count === bestCount && stats.lastIdx > bestIdx)
    ) {
      bestHour = hour;
      bestCount = stats.count;
      bestIdx = stats.lastIdx;
    }
  }

  return clampInt(bestHour, 7, 21);
}

export function recordStudyHour(
  prefs: ReminderPrefs,
  now: Date = new Date(),
): ReminderPrefs {
  const normalized = normalizeReminderPrefs(prefs);
  const hour = now.getHours();
  const studyHoursHistory = [...normalized.studyHoursHistory, hour].slice(-20);
  const reminderHour = normalized.smartScheduling
    ? inferPreferredStudyHour(studyHoursHistory, normalized.reminderHour)
    : normalized.reminderHour;

  return {
    ...normalized,
    reminderHour,
    studyHoursHistory,
  };
}

function topTag(tags: readonly string[]): string | null {
  const counts = new Map<string, number>();
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag) continue;
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [tag, count] of counts.entries()) {
    if (count > bestCount) {
      best = tag;
      bestCount = count;
    }
  }
  return best;
}

export function buildStudyProfile(
  input: RetentionInput,
  now: Date = new Date(),
): StudyInterestProfile {
  const prefs = normalizeReminderPrefs(input.reminderPrefs);
  const preferredHour = prefs.smartScheduling
    ? inferPreferredStudyHour(prefs.studyHoursHistory, prefs.reminderHour)
    : clampInt(prefs.reminderHour, 7, 21);

  const questionById = new Map<string, StoredQuestion>();
  for (const q of input.questions) {
    questionById.set(q.id, q);
  }

  const wrongSet = new Set(input.wrongQuestionIds);
  const wrongTags: string[] = [];
  const dueTags: string[] = [];
  let dueCount = 0;

  for (const q of input.questions) {
    const card = input.cards[q.id];
    const isDue = isCardDue(card, now);
    if (isDue) {
      dueCount += 1;
      if (q.title_tag) dueTags.push(q.title_tag);
    }
    if (wrongSet.has(q.id) && q.title_tag) {
      wrongTags.push(q.title_tag);
    }
  }

  const primaryTopic =
    topTag(input.questions.map((q) => q.title_tag)) ??
    (input.materials[0]?.label?.trim() || null);

  const weakestTopic = topTag(wrongTags) ?? topTag(dueTags) ?? null;

  let unfinishedMaterial: RetentionMaterialInput | null =
    input.materials.find((m) => m.status === "pending") ?? null;

  if (!unfinishedMaterial) {
    unfinishedMaterial =
      input.materials.find((m) => {
        if (m.status !== "ready" || m.questionIds.length === 0) return false;
        return m.questionIds.every((qid) => !input.cards[qid]);
      }) ?? null;
  }

  const wrongCount = input.wrongQuestionIds.filter((id) =>
    questionById.has(id),
  ).length;

  return {
    primaryTopic,
    weakestTopic,
    unfinishedMaterialId: unfinishedMaterial?.id ?? null,
    unfinishedMaterialLabel: unfinishedMaterial?.label?.trim() || null,
    dueCount,
    wrongCount,
    preferredHour,
  };
}

export function pickSmartStudyNudge(
  input: RetentionInput,
  now: Date = new Date(),
): SmartStudyNudge | null {
  if (input.answeredTodayCount >= input.dailyGoal) {
    return null;
  }

  const prefs = normalizeReminderPrefs(input.reminderPrefs);
  if (prefs.nudgeDismissedUntil) {
    const dismissedAt = Date.parse(prefs.nudgeDismissedUntil);
    if (!Number.isNaN(dismissedAt) && dismissedAt > now.getTime()) {
      return null;
    }
  }

  if (input.materials.length === 0 && input.questions.length === 0) {
    return null;
  }

  const profile = buildStudyProfile(input, now);
  const candidates: SmartStudyNudge[] = [];

  if (
    input.streakCount > 0 &&
    input.answeredTodayCount === 0 &&
    (profile.dueCount > 0 || profile.wrongCount > 0)
  ) {
    candidates.push({
      kind: "streak_rescue",
      score: 10,
      topic: profile.weakestTopic ?? profile.primaryTopic,
      count: input.streakCount,
    });
  }

  if (profile.unfinishedMaterialId && profile.unfinishedMaterialLabel) {
    candidates.push({
      kind: "unfinished_material",
      score: 8,
      topic: profile.unfinishedMaterialLabel,
      count: 1,
      materialId: profile.unfinishedMaterialId,
    });
  }

  if (profile.wrongCount > 0 && profile.weakestTopic) {
    candidates.push({
      kind: "weak_topic",
      score: 7,
      topic: profile.weakestTopic,
      count: profile.wrongCount,
    });
  }

  if (profile.dueCount > 0 && (profile.weakestTopic ?? profile.primaryTopic)) {
    candidates.push({
      kind: "due_review",
      score: 5,
      topic: profile.weakestTopic ?? profile.primaryTopic,
      count: profile.dueCount,
    });
  }

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}

export function shouldSendReminderNow(
  prefs: ReminderPrefs,
  now: Date,
  alreadyStudiedToday: boolean,
): boolean {
  if (alreadyStudiedToday) return false;
  const normalized = normalizeReminderPrefs(prefs);
  const currentHour = now.getHours();
  if (normalized.quietHoursEnabled && isWithinQuietHours(currentHour)) {
    return false;
  }
  const effectiveHour = normalized.smartScheduling
    ? inferPreferredStudyHour(
        normalized.studyHoursHistory,
        normalized.reminderHour,
      )
    : normalized.reminderHour;
  return currentHour === effectiveHour;
}
