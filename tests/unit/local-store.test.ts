import { describe, expect, it } from "vitest";
import {
  clearLocalState,
  createDefaultState,
  loadLocalState,
  saveLocalState,
  type StorageLike,
} from "@/services/local-store";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("local-store", () => {
  it("persiste, recarrega e limpa o estado com Storage injetado", () => {
    const storage = createMemoryStorage();
    const initial = createDefaultState(new Date("2026-12-01T10:00:00Z"));
    initial.streak.count = 4;
    initial.wrongQuestionIds = ["demo-psi-1"];

    expect(saveLocalState(initial, storage)).toBe(true);

    const loaded = loadLocalState(storage, new Date("2026-12-01T12:00:00Z"));
    expect(loaded.streak.count).toBe(4);
    expect(loaded.wrongQuestionIds).toEqual(["demo-psi-1"]);

    clearLocalState(storage);
    const afterClear = loadLocalState(storage, new Date("2026-12-01T12:00:00Z"));
    expect(afterClear.streak.count).toBe(0);
  });
});
