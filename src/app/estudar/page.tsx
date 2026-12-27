import { AREAS, type AreaId } from "@/config/areas";
import { StudyClient } from "./StudyClient";

interface EstudarPageProps {
  searchParams: Promise<{ area?: string; modo?: string; praticar?: string }>;
}

export default async function EstudarPage({ searchParams }: EstudarPageProps) {
  const params = await searchParams;
  const rawArea = params.area;
  const isValid = AREAS.some((a) => a.id === rawArea);
  const demoArea: AreaId = isValid ? (rawArea as AreaId) : "psicologia";
  const onlyErrors = params.modo === "erradas";
  const startPractice = onlyErrors || params.praticar === "1";

  return (
    <StudyClient
      demoArea={demoArea}
      onlyErrors={onlyErrors}
      startPractice={startPractice}
    />
  );
}
