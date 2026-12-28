import { getDictionary, type Locale } from "@/i18n";

export interface PushStep {
  day: number;
  tone: string;
  title: string;
  body: string;
}

const PUSH_METADATA: readonly Pick<PushStep, "day" | "tone">[] = [
  { day: 1, tone: "amigavel" },
  { day: 3, tone: "controle-de-prova" },
  { day: 5, tone: "ironico" },
  { day: 15, tone: "fim-de-teste" },
  { day: 18, tone: "soft-wall" },
];

export function getPushLadder(locale: Locale = "pt-BR"): readonly PushStep[] {
  const dict = getDictionary(locale);
  return PUSH_METADATA.map((meta, idx) => ({
    ...meta,
    title: dict.notifications.steps[idx].title,
    body: dict.notifications.steps[idx].body,
  }));
}

/**
 * Escada de notificações Web Push do stude.now.
 */
export const PUSH_LADDER: readonly PushStep[] = getPushLadder("pt-BR");

export function pickPushStep(
  daysSinceLastStudy: number,
  daysSinceTrialStart: number,
  locale: Locale = "pt-BR",
): PushStep | null {
  const ladder = locale === "pt-BR" ? PUSH_LADDER : getPushLadder(locale);
  if (daysSinceTrialStart >= 18) return ladder[4];
  if (daysSinceTrialStart >= 15) return ladder[3];
  if (daysSinceLastStudy >= 5) return ladder[2];
  if (daysSinceLastStudy >= 3) return ladder[1];
  if (daysSinceLastStudy >= 1) return ladder[0];
  return null;
}
