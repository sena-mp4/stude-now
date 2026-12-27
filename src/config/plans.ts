export const TRIAL_DAYS = 17;
export const SOFT_WALL_DAY = 18;
export const DAILY_MIN_BATCH = 5;
export const TRIAL_MONTHLY_MATERIALS = 50;
export const SOFT_WALL_WEEKLY_MATERIALS = 1;

export interface PlanConfig {
  id: "semestral" | "anual" | "mensal" | "boost" | "turma";
  name: string;
  priceLabel: string;
  cadenceLabel: string;
  monthlyEquivalent?: string;
  highlight?: boolean;
  badge?: string;
  features: readonly string[];
  available: boolean;
}

/**
 * Escada de planos Pix (Bloco II - spec §6).
 * Todos os planos ficam com available: false ate validacao de retencao e receita.
 */
export const PLANS: readonly PlanConfig[] = [
  {
    id: "semestral",
    name: "Passe Semestral",
    priceLabel: "R$ 69,90",
    cadenceLabel: "por 6 meses",
    monthlyEquivalent: "equivalente a R$ 11,65/mês",
    highlight: true,
    badge: "Opção principal",
    features: [
      "50 novos materiais por mês",
      "FSRS ilimitado e fila 'só erradas'",
      "1 congelamento de sequência por mês",
      "Áudio curto e exportação CSV para Anki",
    ],
    available: false,
  },
  {
    id: "anual",
    name: "Plano Anual",
    priceLabel: "R$ 119,90",
    cadenceLabel: "por 12 meses",
    monthlyEquivalent: "equivalente a R$ 9,99/mês",
    features: [
      "Todos os recursos do Passe Semestral",
      "Melhor valor mensal para o ano letivo",
    ],
    available: false,
  },
  {
    id: "mensal",
    name: "Plano Mensal",
    priceLabel: "R$ 24,90",
    cadenceLabel: "por mês",
    badge: "Âncora",
    features: [
      "50 novos materiais por mês",
      "Sem fidelidade",
    ],
    available: false,
  },
  {
    id: "boost",
    name: "Boost Semana de Prova",
    priceLabel: "R$ 14,90",
    cadenceLabel: "por 14 dias (avulso)",
    features: [
      "Sem renovação automática",
      "Ideal para reta final de P1 ou P2",
    ],
    available: false,
  },
  {
    id: "turma",
    name: "Plano Turma / Docente",
    priceLabel: "R$ 99/mês",
    cadenceLabel: "ou R$ 399/semestre",
    features: [
      "Até 50 alunos",
      "Painel de acompanhamento da sala",
    ],
    available: false,
  },
] as const;

export const SOFT_WALL_SUMMARY =
  "A partir do Dia 18 você mantém a leitura dos cadernos antigos e o acesso às turmas grátis. Novas gerações passam para 1 por semana e modo erro, dicas, áudio e lembretes personalizados ficam bloqueados.";
