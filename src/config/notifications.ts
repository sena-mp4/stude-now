export interface PushStep {
  day: number;
  tone: string;
  title: string;
  body: string;
}

/**
 * Escada de notificacoes Web Push "Caderno Cobrador" (spec §2).
 */
export const PUSH_LADDER: readonly PushStep[] = [
  {
    day: 1,
    tone: "amigavel",
    title: "Salve sua sequência em 90s",
    body: "Só 5 questões rápidas para manter o ritmo hoje antes de dormir.",
  },
  {
    day: 3,
    tone: "controle-de-prova",
    title: "Conceitos da P1 começando a cair",
    body: "A curva de memória pede uma revisão curta agora para segurar o conteúdo até a prova.",
  },
  {
    day: 5,
    tone: "ironico",
    title: "O caderno de papel não avisou",
    body: "As anotações ficaram paradas na mochila. Que tal resgatar 5 questões em 2 minutos?",
  },
  {
    day: 15,
    tone: "fim-de-teste",
    title: "Seu teste gratuito está chegando ao fim",
    body: "Você já acumulou cartões FSRS e dias de sequência. Continue revisando sem perder o histórico.",
  },
  {
    day: 18,
    tone: "soft-wall",
    title: "Seus cadernos estão preservados",
    body: "O Soft Wall começou, mas suas leituras e turmas seguem livres. Confira os planos quando quiser.",
  },
] as const;

export function pickPushStep(daysSinceLastStudy: number, daysSinceTrialStart: number): PushStep | null {
  if (daysSinceTrialStart >= 18) return PUSH_LADDER[4];
  if (daysSinceTrialStart >= 15) return PUSH_LADDER[3];
  if (daysSinceLastStudy >= 5) return PUSH_LADDER[2];
  if (daysSinceLastStudy >= 3) return PUSH_LADDER[1];
  if (daysSinceLastStudy >= 1) return PUSH_LADDER[0];
  return null;
}
