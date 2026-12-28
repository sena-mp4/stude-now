import type { AreaId } from "@/config/areas";
import { getDemoQuestions } from "@/domain/demo-bank";
import type { StoredQuestion } from "@/domain/question";
import { ASIAN_DEMO_QUESTIONS } from "./demo-questions-asian";
import { WESTERN_DEMO_QUESTIONS } from "./demo-questions-western";
import type { Locale } from "./types";

export type StudyAreaId = AreaId;

export function getLocalizedDemoQuestions(
  area: StudyAreaId,
  locale: Locale = "pt-BR",
): StoredQuestion[] {
  if (locale === "pt-BR") {
    return getDemoQuestions(area);
  }
  const western = WESTERN_DEMO_QUESTIONS[locale as keyof typeof WESTERN_DEMO_QUESTIONS];
  if (western) {
    return western.filter((q) => q.area === area);
  }
  const asian = ASIAN_DEMO_QUESTIONS[locale as keyof typeof ASIAN_DEMO_QUESTIONS];
  if (asian) {
    return asian.filter((q) => q.area === area);
  }
  return getDemoQuestions(area);
}
