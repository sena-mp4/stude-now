import { AREAS, type AreaId } from "@/config/areas";
import { StudyClient } from "./StudyClient";

interface EstudarPageProps {
  searchParams: Promise<{ area?: string; modo?: string; praticar?: string }>;
}

export default async function EstudarPage({ searchParams }: EstudarPageProps) {
  const params = await searchParams;
  const rawArea = params.area;
  const isValid = AREAS.some((a) => a.id === rawArea);
  const initialArea: AreaId = isValid ? (rawArea as AreaId) : "psicologia";
  const onlyErrors = params.modo === "erradas";
  const startInQuiz = onlyErrors || params.praticar === "1";

  return (
    <StudyClient
      initialArea={initialArea}
      onlyErrors={onlyErrors}
      startInQuiz={startInQuiz}
    />
  );
}
