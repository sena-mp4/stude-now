import { describe, expect, it } from "vitest";
import type { StoredQuestion } from "@/domain/question";
import {
  clearLocalState,
  createDefaultState,
  loadLocalState,
  mergeRemoteStudyData,
  saveLocalState,
  upsertLocalMaterial,
  type LocalMaterial,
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

function makeQuestion(id: string, materialId?: string): StoredQuestion {
  return {
    id,
    area: "psicologia",
    materialId,
    title_tag: "Conceito teste",
    stem: `Enunciado ${id}`,
    hint: "Dica",
    options: ["A", "B", "C", "D", "E"],
    correct_index: 0,
    explanation: "Explicacao",
    source_excerpt: "Trecho",
    has_latex: false,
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

  it("persiste LocalMaterial com UUID e vincula questionIds sem duplicar por id ou contentHash", () => {
    const storage = createMemoryStorage();
    const matUuid = "11111111-1111-4111-8111-111111111111";
    const q1Uuid = "22222222-2222-4222-8222-222222222222";
    const q2Uuid = "33333333-3333-4333-8333-333333333333";
    const hash = "a".repeat(64);

    const matWave1: LocalMaterial = {
      id: matUuid,
      kind: "nota",
      label: "Nota Piaget",
      contentHash: hash,
      excerpt: "Acomodacao e assimilacao",
      questionIds: [q1Uuid],
      status: "partial",
      createdAt: "2026-12-27T01:00:00Z",
    };

    const matWave2SameHash: LocalMaterial = {
      id: "44444444-4444-4444-8444-444444444444",
      kind: "nota",
      label: "Nota Piaget",
      contentHash: hash,
      questionIds: [q2Uuid],
      status: "ready",
      createdAt: "2026-12-27T01:01:00Z",
    };

    let materials = upsertLocalMaterial([], matWave1);
    materials = upsertLocalMaterial(materials, matWave2SameHash);

    expect(materials).toHaveLength(1);
    expect(materials[0].id).toBe(matUuid);
    expect(materials[0].status).toBe("ready");
    expect(materials[0].questionIds).toEqual([q1Uuid, q2Uuid]);

    const state = createDefaultState(new Date("2026-12-27T01:00:00Z"));
    state.materials = materials;
    state.questions = [makeQuestion(q1Uuid, matUuid), makeQuestion(q2Uuid, matUuid)];

    saveLocalState(state, storage);
    const reloaded = loadLocalState(storage, new Date("2026-12-27T01:05:00Z"));
    expect(reloaded.materials).toHaveLength(1);
    expect(reloaded.materials[0].questionIds).toEqual([q1Uuid, q2Uuid]);
    expect(reloaded.questions.map((q) => q.id)).toEqual([q1Uuid, q2Uuid]);
  });

  it("mescla dados remotos sem duplicar materiais nem perder progresso local", () => {
    const localMatId = "55555555-5555-4555-8555-555555555555";
    const remoteMatId = "66666666-6666-4666-8666-666666666666";
    const qLocalId = "77777777-7777-4777-8777-777777777777";
    const qRemoteId = "88888888-8888-4888-8888-888888888888";

    const prev = createDefaultState(new Date("2026-12-27T01:00:00Z"));
    prev.materials = [
      {
        id: localMatId,
        kind: "pdf",
        label: "Apostila.pdf",
        contentHash: "b".repeat(64),
        questionIds: [qLocalId],
        status: "ready",
        createdAt: "2026-12-27T01:00:00Z",
      },
    ];
    prev.questions = [makeQuestion(qLocalId, localMatId)];

    const merged = mergeRemoteStudyData(prev, {
      materials: [
        {
          id: localMatId,
          kind: "pdf",
          label: "Apostila.pdf",
          contentHash: "b".repeat(64),
          questionIds: [qLocalId],
          status: "ready",
          createdAt: "2026-12-27T01:00:00Z",
        },
        {
          id: remoteMatId,
          kind: "foto",
          label: "Lousa.webp",
          contentHash: "c".repeat(64),
          questionIds: [qRemoteId],
          status: "ready",
          createdAt: "2026-12-27T02:00:00Z",
        },
      ],
      questions: [makeQuestion(qRemoteId, remoteMatId)],
      cards: {},
      profile: {
        plan: "mensal",
        trialEndsAt: "2027-01-13T00:00:00Z",
        planEndsAt: "2027-01-26T00:00:00Z",
        creditsUsed: 3,
      },
    });

    expect(merged.materials).toHaveLength(2);
    expect(merged.questions.map((q) => q.id)).toEqual([qRemoteId, qLocalId]);
    expect(merged.remoteProfile?.plan).toBe("mensal");
  });

  it("preserva existing.id ao tentar reenviar material com mesmo contentHash e kind", () => {
    const existingId = "99999999-9999-4999-8999-999999999999";
    const retryId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const hash = "d".repeat(64);

    const initial: LocalMaterial[] = [
      {
        id: existingId,
        kind: "pdf",
        label: "Resumo.pdf",
        contentHash: hash,
        questionIds: ["q-1"],
        status: "pending",
        pendingReason: "Sem internet",
        createdAt: "2026-12-27T01:00:00Z",
      },
    ];

    const retried = upsertLocalMaterial(initial, {
      id: retryId,
      kind: "pdf",
      label: "Resumo.pdf",
      contentHash: hash,
      questionIds: ["q-2"],
      status: "ready",
      createdAt: "2026-12-27T01:05:00Z",
    });

    expect(retried).toHaveLength(1);
    expect(retried[0].id).toBe(existingId);
    expect(retried[0].questionIds).toEqual(["q-1", "q-2"]);
    expect(retried[0].status).toBe("ready");
  });
});
