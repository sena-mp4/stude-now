import { describe, expect, it } from "vitest";
import { computeReadiness } from "@/domain/readiness";

describe("computeReadiness", () => {
  it("calcula meta minima de 5 questoes e rotulo com dias restantes", () => {
    const result = computeReadiness({
      examDate: "2026-12-10",
      examLabel: "P1",
      pendingCount: 5,
      doneToday: 0,
      today: new Date("2026-12-01T12:00:00Z"),
    });

    expect(result.daysLeft).toBe(9);
    expect(result.target).toBe(5);
    expect(result.remainingToday).toBe(5);
    expect(result.percent).toBe(0);
    expect(result.label).toBe("P1 em 9 dias · 5 questões agora");
  });

  it("arredonda para cima em multiplos de 5 quando ha muitas pendencias", () => {
    const result = computeReadiness({
      examDate: "2026-12-03",
      examLabel: "P2",
      pendingCount: 13,
      doneToday: 5,
      today: new Date("2026-12-01T08:00:00Z"),
    });

    expect(result.daysLeft).toBe(2);
    expect(result.target).toBe(10); // ceil(13/2)=7 -> multiplo de 5 = 10
    expect(result.remainingToday).toBe(5);
    expect(result.percent).toBe(0.5);
  });

  it("usa rotulo amigavel sem data de prova definida", () => {
    const result = computeReadiness({
      examDate: null,
      pendingCount: 4,
      doneToday: 0,
    });

    expect(result.daysLeft).toBeNull();
    expect(result.target).toBe(5);
    expect(result.label).toContain("Defina a data da prova");
  });
});
