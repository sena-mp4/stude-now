export type AreaId = "psicologia" | "ciencias-sociais" | "humanas" | "exatas";

export interface AreaConfig {
  id: AreaId;
  label: string;
  shortLabel: string;
  description: string;
  icon: "Brain" | "Users" | "BookOpen" | "FlaskConical";
  accentToken: "emerald" | "plum" | "amber" | "cobalt";
  launchPriority: boolean;
}

export const AREAS: readonly AreaConfig[] = [
  {
    id: "psicologia",
    label: "Psicologia",
    shortLabel: "Psico",
    description: "Teorias, autores e casos clínicos",
    icon: "Brain",
    accentToken: "emerald",
    launchPriority: true,
  },
  {
    id: "ciencias-sociais",
    label: "Ciências Sociais Humanizadas",
    shortLabel: "Sociais",
    description: "Sociedade, cultura e pensamento crítico",
    icon: "Users",
    accentToken: "plum",
    launchPriority: false,
  },
  {
    id: "humanas",
    label: "Humanas",
    shortLabel: "Humanas",
    description: "História, filosofia e interpretação",
    icon: "BookOpen",
    accentToken: "amber",
    launchPriority: false,
  },
  {
    id: "exatas",
    label: "Exatas",
    shortLabel: "Exatas",
    description: "Cálculo, física e raciocínio lógico",
    icon: "FlaskConical",
    accentToken: "cobalt",
    launchPriority: false,
  },
] as const;

export const AREA_IDS = AREAS.map((a) => a.id) as [AreaId, ...AreaId[]];

export function getAreaConfig(id: string | null | undefined): AreaConfig {
  return AREAS.find((a) => a.id === id) ?? AREAS[0];
}
