export const TRIAL_DAYS = 17;
export const SOFT_WALL_DAY = 18;
export const DAILY_MIN_BATCH = 5;
export const TRIAL_MONTHLY_MATERIALS = 50;
export const SOFT_WALL_WEEKLY_MATERIALS = 1;

export interface PlanConfig {
  id: "boost" | "mensal" | "semestral" | "turma" | "anual";
  name: string;
  priceCents: number;
  usdPriceCents: number;
  durationDays: number;
  priceLabel: string;
  usdPriceLabel: string;
  cadenceLabel: string;
  monthlyEquivalent?: string;
  highlight?: boolean;
  badge?: string;
  features: readonly string[];
  available: boolean;
}

/**
 * Planos do stude.now ordenados do menor para o maior valor.
 */
export const PLANS: readonly PlanConfig[] = [
  {
    id: "boost",
    name: "Semana de Prova",
    priceCents: 1490,
    usdPriceCents: 390,
    durationDays: 14,
    priceLabel: "R$ 14,90",
    usdPriceLabel: "$3.90",
    cadenceLabel: "por 14 dias · pagamento único",
    features: [
      "Sem renovação automática",
      "Ideal para reta final de provas",
    ],
    available: true,
  },
  {
    id: "mensal",
    name: "Mensal",
    priceCents: 3490,
    usdPriceCents: 890,
    durationDays: 30,
    priceLabel: "R$ 34,90",
    usdPriceLabel: "$8.90",
    cadenceLabel: "por mês",
    features: [
      "50 novos materiais por mês",
      "Cancele quando quiser",
    ],
    available: true,
  },
  {
    id: "semestral",
    name: "Semestral",
    priceCents: 8990,
    usdPriceCents: 2490,
    durationDays: 180,
    priceLabel: "R$ 89,90",
    usdPriceLabel: "$24.90",
    cadenceLabel: "por 6 meses",
    monthlyEquivalent: "R$ 14,98/mês",
    features: [
      "50 novos materiais por mês",
      "Revisão espaçada ilimitada e fila de erros",
      "Áudio curto e exportação para Anki",
    ],
    available: true,
  },
  {
    id: "turma",
    name: "Turma",
    priceCents: 9900,
    usdPriceCents: 2990,
    durationDays: 30,
    priceLabel: "R$ 99,00",
    usdPriceLabel: "$29.90",
    cadenceLabel: "por mês · até 50 alunos",
    features: [
      "Materiais compartilhados com a sala",
      "Acompanhamento do ritmo da turma",
    ],
    available: true,
  },
  {
    id: "anual",
    name: "Anual",
    priceCents: 14990,
    usdPriceCents: 3990,
    durationDays: 365,
    priceLabel: "R$ 149,90",
    usdPriceLabel: "$39.90",
    cadenceLabel: "por 12 meses",
    monthlyEquivalent: "R$ 12,49/mês",
    badge: "Menor valor mensal",
    features: [
      "Tudo do Semestral pelo ano inteiro",
      "Economia máxima para dois semestres",
    ],
    available: true,
  },
] as const;

export const SOFT_WALL_SUMMARY =
  "Você tem 17 dias com tudo liberado para estudar no seu ritmo. Depois, seus materiais continuam salvos e você escolhe se quer assinar.";
