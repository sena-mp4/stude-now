import { describe, expect, it } from "vitest";
import { emptyStreakState, registerStudyDay } from "@/domain/streak";

describe("streak", () => {
  it("inicia em 1 e nao duplica no mesmo dia", () => {
    const d1 = new Date("2026-11-10T10:00:00Z");
    const s1 = registerStudyDay(emptyStreakState(d1), d1);
    expect(s1.state.count).toBe(1);
    expect(s1.changed).toBe(true);

    const s1Again = registerStudyDay(s1.state, new Date("2026-11-10T22:00:00Z"));
    expect(s1Again.state.count).toBe(1);
    expect(s1Again.changed).toBe(false);
  });

  it("consome congelamento ao pular exatamente 1 dia e renova no mes seguinte", () => {
    let state = registerStudyDay(
      emptyStreakState(new Date("2026-11-28T10:00:00Z")),
      new Date("2026-11-28T10:00:00Z"),
    ).state;

    // Pula dia 29 -> gap de 2 dias -> usa congelamento
    const frozen = registerStudyDay(state, new Date("2026-11-30T10:00:00Z"));
    expect(frozen.usedFreeze).toBe(true);
    expect(frozen.state.count).toBe(2);
    expect(frozen.state.freezeAvailable).toBe(false);
    state = frozen.state;

    // Novo mes (dezembro) renova 1 congelamento mensal mesmo pulando 1 dia (gap 2)
    const renewed = registerStudyDay(state, new Date("2026-12-02T10:00:00Z"));
    expect(renewed.usedFreeze).toBe(true);
    expect(renewed.state.count).toBe(3);
    expect(renewed.state.freezeMonth).toBe("2026-12");
  });

  it("reseta para 1 quando pula mais de 1 dia sem cobertura", () => {
    const start = registerStudyDay(
      emptyStreakState(new Date("2026-11-01T10:00:00Z")),
      new Date("2026-11-01T10:00:00Z"),
    ).state;
    const afterGap = registerStudyDay(start, new Date("2026-11-05T10:00:00Z"));
    expect(afterGap.reset).toBe(true);
    expect(afterGap.state.count).toBe(1);
  });
});
