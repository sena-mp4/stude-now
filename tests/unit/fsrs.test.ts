import { describe, expect, it } from "vitest";
import {
  deserializeCard,
  formatDueDelta,
  newCard,
  previewDue,
  review,
  serializeCard,
} from "@/domain/fsrs";

describe("fsrs wrapper (ts-fsrs)", () => {
  it("calcula 4 datas crescentes em previewDue", async () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const card = newCard(now);
    const preview = await previewDue(card, now);

    expect(preview.errei.getTime()).toBeLessThanOrEqual(preview.dificil.getTime());
    expect(preview.dificil.getTime()).toBeLessThanOrEqual(preview.bom.getTime());
    expect(preview.bom.getTime()).toBeLessThanOrEqual(preview.facil.getTime());
    expect(preview.facil.getTime()).toBeGreaterThan(now.getTime());
  });

  it("review nao muta o card de entrada e preserva ida e volta na serializacao", async () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const card = newCard(now);
    const snapshot = serializeCard(card);

    const result = await review(card, "bom", now);
    expect(serializeCard(card)).toEqual(snapshot);
    expect(result.card.reps).toBe(1);

    const roundTrip = deserializeCard(serializeCard(result.card));
    expect(roundTrip.reps).toBe(result.card.reps);
    expect(roundTrip.dueAt.toISOString()).toBe(result.card.dueAt.toISOString());
    expect(roundTrip.stability).toBeCloseTo(result.card.stability, 6);
    expect(roundTrip.stabilityFast).toBeCloseTo(result.card.stabilityFast, 6);
  });

  it("formata intervalos legiveis em portugues", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(formatDueDelta(new Date(now.getTime() + 10 * 60_000), now)).toBe("10 min");
    expect(formatDueDelta(new Date(now.getTime() + 2 * 86_400_000), now)).toBe("2 d");
  });
});
