import type { AreaId } from "@/config/areas";
import type { StoredQuestion } from "@/domain/question";
import type { SerializedCard } from "@/domain/fsrs";
import { emptyStreakState, toDayKey, type StreakState } from "@/domain/streak";
import { slugify } from "@/domain/sanitize";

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
  questions: StoredQuestion[];
  cards: Record<string, SerializedCard>;
  wrongQuestionIds: string[];
  answeredToday: {
    day: string;
    count: number;
  };
  hasSeenLoginPrompt: boolean;
  pendingMaterials: PendingMaterial[];
  theme: "system" | "light" | "dark";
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
        title: "Psicologia Cognitiva",
        area: "psicologia",
        examDate: null,
        examLabel: "P1",
        shareSlug: "psico-cognitiva",
        isPublicLink: true,
      },
    ],
    questions: [],
    cards: {},
    wrongQuestionIds: [],
    answeredToday: {
      day: toDayKey(now),
      count: 0,
    },
    hasSeenLoginPrompt: false,
    pendingMaterials: [],
    theme: "system",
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

    return {
      ...fallback,
      ...parsed,
      streak: parsed.streak ? { ...fallback.streak, ...parsed.streak } : fallback.streak,
      classes: Array.isArray(parsed.classes) && parsed.classes.length > 0 ? parsed.classes : fallback.classes,
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      cards: parsed.cards && typeof parsed.cards === "object" ? parsed.cards : {},
      wrongQuestionIds: Array.isArray(parsed.wrongQuestionIds) ? parsed.wrongQuestionIds : [],
      pendingMaterials: Array.isArray(parsed.pendingMaterials) ? parsed.pendingMaterials : [],
      answeredToday,
    };
  } catch {
    return fallback;
  }
}

export function saveLocalState(
  state: LocalAppState,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LOCAL_STORE_KEY, JSON.stringify(state));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("rascunho:state"));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearLocalState(
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(LOCAL_STORE_KEY);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("rascunho:state"));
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
