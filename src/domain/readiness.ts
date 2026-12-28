import { getDictionary, interpolate, type Locale } from "@/i18n";

const MS_PER_DAY = 86_400_000;

export interface ReadinessInput {
  examDate: string | null | undefined;
  examLabel?: string;
  pendingCount: number;
  doneToday: number;
  today?: Date;
  locale?: Locale;
}

export interface ReadinessResult {
  daysLeft: number | null;
  target: number;
  remainingToday: number;
  percent: number;
  label: string;
}

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function parseDateOnly(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month, day));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function roundUpToFive(value: number): number {
  return Math.max(5, Math.ceil(value / 5) * 5);
}

export function computeReadiness(input: ReadinessInput): ReadinessResult {
  const today = input.today ?? new Date();
  const locale = input.locale ?? "pt-BR";
  const dict = getDictionary(locale);
  const examLabel = input.examLabel?.trim() || "P1";
  const pending = Math.max(0, Math.floor(input.pendingCount));
  const doneToday = Math.max(0, Math.floor(input.doneToday));

  const parsedExam = input.examDate ? parseDateOnly(input.examDate) : null;
  if (!parsedExam) {
    const target = roundUpToFive(pending > 0 ? Math.min(pending, 5) : 5);
    const remainingToday = Math.max(0, target - doneToday);
    const percent = Math.min(1, doneToday / target);
    const action =
      remainingToday > 0
        ? interpolate(dict.readiness.questionsNow, { count: remainingToday })
        : dict.readiness.dailyGoalDone;
    const label = `${dict.readiness.defineExamDate} · ${action}`;
    return { daysLeft: null, target, remainingToday, percent, label };
  }

  const rawDays = Math.ceil((startOfUtcDay(parsedExam) - startOfUtcDay(today)) / MS_PER_DAY);
  const daysLeft = Math.max(1, rawDays);
  const dailyNeeded = pending > 0 ? Math.ceil(pending / daysLeft) : 5;
  const target = roundUpToFive(Math.max(5, dailyNeeded));
  const remainingToday = Math.max(0, target - doneToday);
  const percent = Math.min(1, doneToday / target);
  const dayWord = daysLeft === 1 ? dict.common.streakDaySingular : dict.common.streakDayPlural;
  const action =
    remainingToday > 0
      ? interpolate(dict.readiness.questionsNow, { count: remainingToday })
      : dict.readiness.todayGoalDone;

  return {
    daysLeft,
    target,
    remainingToday,
    percent,
    label: interpolate(dict.readiness.examCountdown, {
      exam: examLabel,
      days: daysLeft,
      dayWord,
      action,
    }),
  };
}
