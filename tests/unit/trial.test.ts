import { describe, expect, it } from "vitest";
import { getEntitlements } from "@/domain/trial";

describe("trial & soft wall", () => {
  const start = "2026-12-01T00:00:00Z";

  it("mantem Trial Reverso completo no Dia 17", () => {
    const day17 = new Date("2026-12-17T23:59:00Z");
    const ent = getEntitlements({ trialStartedAt: start }, day17);
    expect(ent.day).toBe(17);
    expect(ent.phase).toBe("trial");
    expect(ent.hints).toBe(true);
    expect(ent.errorMode).toBe(true);
    expect(ent.audio).toBe(true);
    expect(ent.customReminders).toBe(true);
  });

  it("ativa Soft Wall no Dia 18 com limites corretos", () => {
    const day18 = new Date("2026-12-18T00:00:00Z");
    const ent = getEntitlements({ trialStartedAt: start, creditsUsed: 1 }, day18);
    expect(ent.day).toBe(18);
    expect(ent.phase).toBe("soft_wall");
    expect(ent.canGenerate).toBe(false);
    expect(ent.weeklyGenerations).toBe(1);
    expect(ent.hints).toBe(false);
    expect(ent.errorMode).toBe(false);
    expect(ent.audio).toBe(false);
    expect(ent.customReminders).toBe(false);
  });
});
