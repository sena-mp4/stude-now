export type AreaId = "psicologia" | "ciencias-sociais" | "humanas" | "exatas";

export interface AreaConfig {
  id: AreaId;
  label: string;
  shortLabel: string;
  description: string;
  icon: "Brain" | "Users" | "BookOpen" | "FlaskConical";
  accentToken: "ink" | "sage" | "slate";
  launchPriority: boolean;
}

/**
 * Icones distintos para cada area (resolve divergencia visual 6 em docs/design-refs/README.md).
 * Azul-ardosia (#2D4F6C) reservado apenas para Exatas e links de turma.
 */
export const AREAS: readonly AreaConfig[] = [
  {
    id: "psicologia",
    label: "Psicologia",
    shortLabel: "Psico",
    description: "Autores, teorias e abordagens em cenários práticos.",
    icon: "Brain",
    accentToken: "sage",
    launchPriority: true,
  },
  {
    id: "ciencias-sociais",
    label: "Ciências Sociais",
    shortLabel: "Sociais",
    description: "Matrizes teóricas comparadas com distratores sutis.",
    icon: "Users",
    accentToken: "ink",
    launchPriority: false,
  },
  {
    id: "humanas",
    label: "Humanas",
    shortLabel: "Humanas",
    description: "Tese central, recorte histórico e exceções do texto.",
    icon: "BookOpen",
    accentToken: "ink",
    launchPriority: false,
  },
  {
    id: "exatas",
    label: "Exatas",
    shortLabel: "Exatas",
    description: "Fórmulas em LaTeX com verificação interna de cálculo.",
    icon: "FlaskConical",
    accentToken: "slate",
    launchPriority: false,
  },
] as const;

export const AREA_IDS = AREAS.map((a) => a.id) as [AreaId, ...AreaId[]];

export function getAreaConfig(id: string | null | undefined): AreaConfig {
  return AREAS.find((a) => a.id === id) ?? AREAS[0];
}
