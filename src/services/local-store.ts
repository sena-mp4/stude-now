import type { AreaId } from "@/config/areas";
import {
  clampDailyGoal,
  normalizeCommitmentTarget,
  type CommitmentTargetDays,
} from "@/domain/commitment";
import {
  createDefaultQuests,
  syncQuestsForDay,
  type DailyQuest,
} from "@/domain/gamification";
import {
  DEFAULT_REMINDER_PREFS,
  normalizeReminderPrefs,
  type ReminderPrefs,
} from "@/domain/retention";
import type { StoredQuestion } from "@/domain/question";
import type { SerializedCard } from "@/domain/fsrs";
import { emptyStreakState, toDayKey, type StreakState } from "@/domain/streak";
import { slugify } from "@/domain/sanitize";
import { DEFAULT_LOCALE, isValidLocale, type Locale } from "@/i18n";
import { clearMaterialSources } from "./material-source-cache";

export const LOCAL_STORE_KEY = "caderno:v1";

export interface LocalClass {
  id: string;
  title: string;
  area: AreaId;
  examDate: string | null; // YYYY-MM-DD
  examLabel: string;
  shareSlug: string;
  isPublicLink: boolean;
}

export interface LocalMaterial {
  id: string; // crypto.randomUUID()
  classId?: string;
  kind: "nota" | "pdf" | "foto" | "audio";
  label: string;
  contentHash: string;
  excerpt?: string;
  questionIds: string[];
  status: "ready" | "partial" | "pending";
  pendingReason?: string;
  createdAt: string;
}

export interface RemoteProfileCache {
  plan: string;
  trialEndsAt: string;
  planEndsAt: string | null;
  creditsUsed: number;
}

export interface PendingMaterial {
  id: string;
  classId: string;
  area: AreaId;
  kind: "pdf" | "foto" | "nota" | "audio";
  label: string;
  contentHash: string;
  text?: string;
  reason: string;
  createdAt: string;
}

export interface LocalAppState {
  version: 1;
  selectedArea: AreaId;
  trialStartedAt: string;
  streak: StreakState;
  classes: LocalClass[];
  materials: LocalMaterial[];
  questions: StoredQuestion[];
  cards: Record<string, SerializedCard>;
  wrongQuestionIds: string[];
  answeredToday: {
    day: string;
    count: number;
  };
  hasSeenLoginPrompt: boolean;
  pendingMaterials: PendingMaterial[];
  remoteProfile?: RemoteProfileCache | null;
  theme: "system" | "light" | "dark";
  locale: Locale;
  xp: number;
  dailyGoal: number;
  commitmentTargetDays: CommitmentTargetDays;
  commitmentSignedAt: string | null;
  soundEnabled: boolean;
  questsDate: string;
  quests: DailyQuest[];
  reminderPrefs: ReminderPrefs;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createDefaultState(now: Date = new Date()): LocalAppState {
  return {
    version: 1,
    selectedArea: "psicologia",
    trialStartedAt: now.toISOString(),
    streak: emptyStreakState(now),
    classes: [
      {
        id: "local-psico-1",
        title: "Minha turma",
        area: "psicologia",
        examDate: null,
        examLabel: "P1",
        shareSlug: "minha-turma",
        isPublicLink: true,
      },
    ],
    materials: [],
    questions: [],
    cards: {},
    wrongQuestionIds: [],
    answeredToday: {
      day: toDayKey(now),
      count: 0,
    },
    hasSeenLoginPrompt: false,
    pendingMaterials: [],
    remoteProfile: null,
    theme: "system",
    locale: DEFAULT_LOCALE,
    xp: 0,
    dailyGoal: 5,
    commitmentTargetDays: 7,
    commitmentSignedAt: null,
    soundEnabled: true,
    questsDate: toDayKey(now),
    quests: createDefaultQuests(now),
    reminderPrefs: { ...DEFAULT_REMINDER_PREFS, studyHoursHistory: [] },
  };
}

function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadLocalState(
  storage: StorageLike | null = getBrowserStorage(),
  now: Date = new Date(),
): LocalAppState {
  const fallback = createDefaultState(now);
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(LOCAL_STORE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LocalAppState>;
    if (!parsed || parsed.version !== 1) return fallback;

    const todayKey = toDayKey(now);
    const answeredToday =
      parsed.answeredToday && parsed.answeredToday.day === todayKey
        ? parsed.answeredToday
        : { day: todayKey, count: 0 };

    const syncedQuests = syncQuestsForDay(parsed.quests, parsed.questsDate, todayKey);
    const locale = isValidLocale(parsed.locale) ? parsed.locale : fallback.locale;
    const xp =
      typeof parsed.xp === "number" && Number.isFinite(parsed.xp) && parsed.xp >= 0
        ? Math.floor(parsed.xp)
        : fallback.xp;
    const dailyGoal = clampDailyGoal(parsed.dailyGoal);
    const commitmentTargetDays = normalizeCommitmentTarget(
      parsed.commitmentTargetDays,
    );
    const commitmentSignedAt =
      typeof parsed.commitmentSignedAt === "string" &&
      parsed.commitmentSignedAt.trim().length > 0
        ? parsed.commitmentSignedAt
        : null;
    const soundEnabled =
      typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : fallback.soundEnabled;
    const reminderPrefs = normalizeReminderPrefs(parsed.reminderPrefs);

    return {
      ...fallback,
      ...parsed,
      streak: parsed.streak ? { ...fallback.streak, ...parsed.streak } : fallback.streak,
      classes: Array.isArray(parsed.classes) && parsed.classes.length > 0 ? parsed.classes : fallback.classes,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      cards: parsed.cards && typeof parsed.cards === "object" ? parsed.cards : {},
      wrongQuestionIds: Array.isArray(parsed.wrongQuestionIds) ? parsed.wrongQuestionIds : [],
      pendingMaterials: Array.isArray(parsed.pendingMaterials) ? parsed.pendingMaterials : [],
      remoteProfile: parsed.remoteProfile ?? null,
      answeredToday,
      locale,
      xp,
      dailyGoal,
      commitmentTargetDays,
      commitmentSignedAt,
      soundEnabled,
      questsDate: syncedQuests.questsDate,
      quests: syncedQuests.quests,
      reminderPrefs,
    };
  } catch {
    return fallback;
  }
}

export function upsertLocalMaterial(
  materials: readonly LocalMaterial[],
  incoming: LocalMaterial,
): LocalMaterial[] {
  const idx = materials.findIndex(
    (m) =>
      m.id === incoming.id ||
      (Boolean(incoming.contentHash) &&
        m.contentHash === incoming.contentHash &&
        m.kind === incoming.kind),
  );

  if (idx === -1) {
    return [incoming, ...materials];
  }

  const existing = materials[idx];
  const mergedQuestionIds = Array.from(
    new Set([...existing.questionIds, ...incoming.questionIds]),
  );
  const nextStatus =
    incoming.status === "ready" || existing.status === "ready"
      ? "ready"
      : incoming.status === "partial" || existing.status === "partial"
        ? "partial"
        : incoming.status;

  const updated: LocalMaterial = {
    ...existing,
    ...incoming,
    id: existing.id || incoming.id,
    label: incoming.label || existing.label,
    excerpt: incoming.excerpt ?? existing.excerpt,
    classId: incoming.classId ?? existing.classId,
    questionIds: mergedQuestionIds,
    status: nextStatus,
    pendingReason: nextStatus === "pending" ? (incoming.pendingReason ?? existing.pendingReason) : undefined,
    createdAt: existing.createdAt || incoming.createdAt,
  };

  return materials.map((m, i) => (i === idx ? updated : m));
}

export function mergeRemoteStudyData(
  prev: LocalAppState,
  remote: {
    materials: LocalMaterial[];
    questions: StoredQuestion[];
    cards: Record<string, SerializedCard>;
    profile: RemoteProfileCache | null;
  },
): LocalAppState {
  let mergedMaterials = [...prev.materials];
  for (const mat of remote.materials) {
    mergedMaterials = upsertLocalMaterial(mergedMaterials, mat);
  }

  const questionMap = new Map<string, StoredQuestion>();
  for (const q of remote.questions) {
    questionMap.set(q.id, q);
  }
  for (const q of prev.questions) {
    if (!questionMap.has(q.id)) {
      questionMap.set(q.id, q);
    }
  }

  return {
    ...prev,
    materials: mergedMaterials,
    questions: Array.from(questionMap.values()),
    cards: { ...remote.cards, ...prev.cards },
    remoteProfile: remote.profile ?? prev.remoteProfile ?? null,
    trialStartedAt: remote.profile?.trialEndsAt
      ? prev.trialStartedAt
      : prev.trialStartedAt,
  };
}

export function saveLocalState(
  state: LocalAppState,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LOCAL_STORE_KEY, JSON.stringify(state));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("studenow:state"));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearLocalState(
  storage: StorageLike | null = getBrowserStorage(),
): void {
  clearMaterialSources();
  if (!storage) return;
  try {
    storage.removeItem(LOCAL_STORE_KEY);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("studenow:state"));
    }
  } catch {
    // ignore storage errors
  }
}

export function buildShareSlug(title: string): string {
  const base = slugify(title) || "turma";
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}
