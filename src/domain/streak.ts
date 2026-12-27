const MS_PER_DAY = 86_400_000;

export interface StreakState {
  count: number;
  lastStudyDate: string | null; // YYYY-MM-DD
  freezeAvailable: boolean;
  freezeMonth: string | null; // YYYY-MM
}

export interface StreakResult {
  state: StreakState;
  changed: boolean;
  usedFreeze: boolean;
  reset: boolean;
}

export function toDayKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toMonthKey(date: Date): string {
  return toDayKey(date).slice(0, 7);
}

function dayDiff(fromDay: string, toDay: string): number {
  const a = Date.parse(`${fromDay}T00:00:00Z`);
  const b = Date.parse(`${toDay}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.round((b - a) / MS_PER_DAY);
}

export function emptyStreakState(today: Date = new Date()): StreakState {
  return {
    count: 0,
    lastStudyDate: null,
    freezeAvailable: true,
    freezeMonth: toMonthKey(today),
  };
}

/**
 * Registra um dia de estudo valido (somente apos fechar lote minimo de 5 questoes).
 * Renova 1 congelamento mensal quando muda o mes YYYY-MM.
 */
export function registerStudyDay(
  state: StreakState,
  today: Date = new Date(),
): StreakResult {
  const todayKey = toDayKey(today);
  const monthKey = toMonthKey(today);

  const renewedFreeze =
    state.freezeMonth !== monthKey ? true : state.freezeAvailable;

  if (state.lastStudyDate === todayKey) {
    return {
      state: {
        ...state,
        freezeAvailable: renewedFreeze,
        freezeMonth: monthKey,
      },
      changed: false,
      usedFreeze: false,
      reset: false,
    };
  }

  if (!state.lastStudyDate) {
    return {
      state: {
        count: 1,
        lastStudyDate: todayKey,
        freezeAvailable: renewedFreeze,
        freezeMonth: monthKey,
      },
      changed: true,
      usedFreeze: false,
      reset: false,
    };
  }

  const gap = dayDiff(state.lastStudyDate, todayKey);
  if (gap <= 0) {
    return {
      state: {
        ...state,
        freezeAvailable: renewedFreeze,
        freezeMonth: monthKey,
      },
      changed: false,
      usedFreeze: false,
      reset: false,
    };
  }

  if (gap === 1) {
    return {
      state: {
        count: state.count + 1,
        lastStudyDate: todayKey,
        freezeAvailable: renewedFreeze,
        freezeMonth: monthKey,
      },
      changed: true,
      usedFreeze: false,
      reset: false,
    };
  }

  if (gap === 2 && renewedFreeze) {
    return {
      state: {
        count: state.count + 1,
        lastStudyDate: todayKey,
        freezeAvailable: false,
        freezeMonth: monthKey,
      },
      changed: true,
      usedFreeze: true,
      reset: false,
    };
  }

  return {
    state: {
      count: 1,
      lastStudyDate: todayKey,
      freezeAvailable: renewedFreeze,
      freezeMonth: monthKey,
    },
    changed: true,
    usedFreeze: false,
    reset: true,
  };
}
