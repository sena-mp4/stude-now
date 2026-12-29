import { DefaultScheduler, Rating } from "ts-fsrs";
import { getDictionary, interpolate, type Locale } from "@/i18n";

export type FsrsRatingKey = "errei" | "dificil" | "bom" | "facil";

const RATING_MAP: Record<FsrsRatingKey, 1 | 2 | 3 | 4> = {
  errei: Rating.Again as 1,
  dificil: Rating.Hard as 2,
  bom: Rating.Good as 3,
  facil: Rating.Easy as 4,
};

const REVERSE_RATING_MAP: Record<number, FsrsRatingKey> = {
  [Rating.Again]: "errei",
  [Rating.Hard]: "dificil",
  [Rating.Good]: "bom",
  [Rating.Easy]: "facil",
};

type SchedulerInstance = Awaited<ReturnType<typeof DefaultScheduler>>;

export interface FsrsCard {
  cardId: string | number;
  state: 0 | 1 | 2 | 3;
  scheduleStatus: "new" | "learning" | "review";
  dueAt: Date;
  lastReviewAt: Date | null;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
}

let schedulerPromise: Promise<SchedulerInstance> | null = null;

export function getScheduler(): Promise<SchedulerInstance> {
  if (!schedulerPromise) {
    schedulerPromise = DefaultScheduler();
  }
  return schedulerPromise;
}

export function newCard(now: Date = new Date(), cardId = "local-card"): FsrsCard {
  return {
    cardId,
    state: 0,
    scheduleStatus: "new",
    dueAt: new Date(now.getTime()),
    lastReviewAt: null,
    stability: 0,
    stabilityFast: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    scheduledDays: 0,
    learningStep: 0,
  };
}

export async function previewDue(
  card: FsrsCard,
  now: Date = new Date(),
): Promise<Record<FsrsRatingKey, Date>> {
  const scheduler = await getScheduler();
  const results = scheduler.preview({ card, now });

  const out: Partial<Record<FsrsRatingKey, Date>> = {};
  for (const item of results) {
    const key = REVERSE_RATING_MAP[item.grade as number];
    if (key) {
      out[key] = new Date(item.card.dueAt);
    }
  }

  return {
    errei: out.errei ?? new Date(now.getTime() + 60_000),
    dificil: out.dificil ?? new Date(now.getTime() + 5 * 60_000),
    bom: out.bom ?? new Date(now.getTime() + 10 * 60_000),
    facil: out.facil ?? new Date(now.getTime() + 86_400_000),
  };
}

export async function review(
  card: FsrsCard,
  grade: FsrsRatingKey,
  now: Date = new Date(),
): Promise<{ card: FsrsCard; revlog: unknown }> {
  const scheduler = await getScheduler();
  const result = scheduler.review({
    card,
    grade: RATING_MAP[grade],
    now,
  });
  return { card: result.card as FsrsCard, revlog: result.revlog };
}

export interface SerializedCard {
  cardId: string | number;
  state: 0 | 1 | 2 | 3;
  scheduleStatus: "new" | "learning" | "review";
  due: string;
  lastReviewAt: string | null;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
}

export function serializeCard(card: FsrsCard): SerializedCard {
  return {
    cardId: card.cardId,
    state: card.state,
    scheduleStatus: card.scheduleStatus,
    due: card.dueAt instanceof Date ? card.dueAt.toISOString() : new Date(card.dueAt).toISOString(),
    lastReviewAt: card.lastReviewAt
      ? (card.lastReviewAt instanceof Date
          ? card.lastReviewAt.toISOString()
          : new Date(card.lastReviewAt).toISOString())
      : null,
    stability: card.stability,
    stabilityFast: card.stabilityFast,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep ?? 0,
  };
}

export function deserializeCard(raw: SerializedCard): FsrsCard {
  return {
    cardId: raw.cardId ?? "local-card",
    state: (raw.state ?? 0) as 0 | 1 | 2 | 3,
    scheduleStatus: raw.scheduleStatus ?? "new",
    dueAt: new Date(raw.due),
    lastReviewAt: raw.lastReviewAt ? new Date(raw.lastReviewAt) : null,
    stability: raw.stability ?? 0,
    stabilityFast: raw.stabilityFast ?? 0,
    difficulty: raw.difficulty ?? 0,
    reps: raw.reps ?? 0,
    lapses: raw.lapses ?? 0,
    scheduledDays: raw.scheduledDays ?? 0,
    learningStep: raw.learningStep ?? 0,
  };
}

export function isCardDue(
  card: SerializedCard | undefined,
  now: Date = new Date(),
): boolean {
  if (!card) return true;
  const dueMs = new Date(card.due).getTime();
  return Number.isNaN(dueMs) || dueMs <= now.getTime();
}

export function formatDueDelta(
  due: Date,
  now: Date = new Date(),
  locale: Locale = "pt-BR",
): string {
  const { quiz } = getDictionary(locale);
  const diffMs = Math.max(0, due.getTime() - now.getTime());
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return quiz.dueNow;
  if (minutes < 60) return interpolate(quiz.dueMin, { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return interpolate(quiz.dueHours, { n: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return interpolate(quiz.dueDays, { n: days });
  const months = Math.round(days / 30);
  return interpolate(quiz.dueMonths, { n: months });
}
