import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceMaterialBatchCursor,
  clearMaterialSources,
  getMaterialSource,
  MAX_CAPTURE_TEXT_CHARS,
  saveMaterialSource,
  splitTextIntoChunks,
  type RetainedMaterialSource,
} from "@/services/material-source-cache";

function createMemoryStorage(options?: { failSetItem?: boolean; maxEntries?: number }): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.failSetItem) {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      }
      if (options?.maxEntries !== undefined) {
        const parsed = JSON.parse(value) as unknown[];
        if (Array.isArray(parsed) && parsed.length > options.maxEntries) {
          const err = new Error("QuotaExceededError");
          err.name = "QuotaExceededError";
          throw err;
        }
      }
      store.set(key, value);
    },
  };
}

function makePdfLikeText(minChars: number): string {
  const pages: string[] = [];
  let total = 0;
  let page = 1;
  while (total < minChars) {
    const line = `Pagina ${page} conceito de psicologia cognitiva desenvolvimento aprendizagem memoria esquema `;
    pages.push(line.repeat(20).trim());
    total = pages.join(" ").length;
    page += 1;
  }
  return pages.join(" ");
}

function makeSource(overrides?: Partial<RetainedMaterialSource>): RetainedMaterialSource {
  return {
    materialId: "mat-1",
    contentHash: "a".repeat(64),
    kind: "pdf",
    label: "prova.pdf",
    area: "psicologia",
    chunks: ["Primeiro bloco de texto valido para estudo."],
    nextBatchIndex: 1,
    ...overrides,
  };
}

describe("material-source-cache", () => {
  beforeEach(() => {
    clearMaterialSources();
  });

  afterEach(() => {
    clearMaterialSources();
    vi.unstubAllGlobals();
  });

  describe("splitTextIntoChunks", () => {
    it("divide texto longo (>84.431 chars) em >=3 blocos balanceados preservando todo o conteudo", () => {
      const longText = makePdfLikeText(84_431);
      expect(longText.length).toBeGreaterThanOrEqual(84_431);

      const chunks = splitTextIntoChunks(longText, MAX_CAPTURE_TEXT_CHARS);

      expect(chunks.length).toBeGreaterThanOrEqual(3);
      for (const chunk of chunks) {
        expect(chunk.length).toBeLessThanOrEqual(MAX_CAPTURE_TEXT_CHARS);
        expect(chunk.length).toBeGreaterThanOrEqual(1000);
      }

      const originalTokens = longText.trim().split(/\s+/);
      const chunkTokens = chunks.join(" ").trim().split(/\s+/);
      expect(chunkTokens).toEqual(originalTokens);
    });

    it("balanceia texto de 38.020 chars para evitar ultimo bloco minusculo (<400 chars)", () => {
      const word = "conceito ";
      const repeats = Math.ceil(38_020 / word.length);
      const text = word.repeat(repeats).trim();
      expect(text.length).toBeGreaterThanOrEqual(38_020);

      const chunks = splitTextIntoChunks(text, MAX_CAPTURE_TEXT_CHARS);

      expect(chunks).toHaveLength(2);
      expect(chunks[0].length).toBeLessThanOrEqual(MAX_CAPTURE_TEXT_CHARS);
      expect(chunks[1].length).toBeLessThanOrEqual(MAX_CAPTURE_TEXT_CHARS);
      expect(chunks[1].length).toBeGreaterThanOrEqual(400);
      expect(chunks.join(" ").split(/\s+/)).toEqual(text.split(/\s+/));
    });

    it("retorna array vazio para string vazia e bloco unico para texto curto", () => {
      expect(splitTextIntoChunks("   \n\t  ")).toEqual([]);
      expect(splitTextIntoChunks("Texto curto de estudo.", 38_000)).toEqual([
        "Texto curto de estudo.",
      ]);
    });

    it.each([
      { label: "37995 + ' ' + 10", text: `${"a".repeat(37_995)} ${"b".repeat(10)}` },
      { label: "37995 + ' ' + 204", text: `${"a".repeat(37_995)} ${"b".repeat(204)}` },
    ])("garante chunks entre 400 e 38000 chars sem perder caracteres para $label", ({ text }) => {
      const chunks = splitTextIntoChunks(text, MAX_CAPTURE_TEXT_CHARS);

      expect(chunks.length).toBeGreaterThanOrEqual(2);
      for (const chunk of chunks) {
        expect(chunk.length).toBeGreaterThanOrEqual(400);
        expect(chunk.length).toBeLessThanOrEqual(MAX_CAPTURE_TEXT_CHARS);
      }
      expect(chunks.join("").replace(/\s+/g, "")).toBe(text.replace(/\s+/g, ""));
    });
  });

  describe("SSR (typeof window === 'undefined')", () => {
    it("salva, consulta por materialId/contentHash, avanca cursor e limpa sem erro", () => {
      expect(typeof window).toBe("undefined");

      const src = makeSource({
        inline: { mime: "image/png", base64: "AQIDBAUGBwgJCg==" },
      });

      const saved = saveMaterialSource(src);
      expect(saved.nextBatchIndex).toBe(1);
      expect(getMaterialSource("mat-1")?.label).toBe("prova.pdf");
      expect(getMaterialSource("outro-id", src.contentHash)?.materialId).toBe("mat-1");

      const advanced = advanceMaterialBatchCursor("mat-1");
      expect(advanced?.nextBatchIndex).toBe(2);
      expect(getMaterialSource("mat-1")?.nextBatchIndex).toBe(2);

      clearMaterialSources();
      expect(getMaterialSource("mat-1", src.contentHash)).toBeNull();
    });
  });

  describe("Browser sessionStorage", () => {
    it("persiste chunks no sessionStorage, exclui inline e hidrata fallback por contentHash", () => {
      const storage = createMemoryStorage();
      vi.stubGlobal("window", { sessionStorage: storage });

      const photoSource = makeSource({
        materialId: "mat-photo",
        contentHash: "b".repeat(64),
        kind: "foto",
        chunks: ["Texto auxiliar extraido"],
        inline: { mime: "image/jpeg", base64: "BASE64_SECRETO_GRANDE" },
      });

      saveMaterialSource(photoSource);

      const persistedRaw = storage.getItem("studenow:material-sources:v1");
      expect(persistedRaw).toBeTruthy();
      expect(persistedRaw).not.toContain("BASE64_SECRETO_GRANDE");
      expect(persistedRaw).not.toContain('"inline"');

      // Memory copy still retains inline
      expect(getMaterialSource("mat-photo")?.inline?.base64).toBe("BASE64_SECRETO_GRANDE");

      const advanced = advanceMaterialBatchCursor("mat-photo");
      expect(advanced?.nextBatchIndex).toBe(2);
      expect(storage.getItem("studenow:material-sources:v1")).toContain('"nextBatchIndex":2');

      clearMaterialSources();
      expect(storage.getItem("studenow:material-sources:v1")).toBeNull();

      // Simulate reload hydration from pre-existing sessionStorage
      storage.setItem(
        "studenow:material-sources:v1",
        JSON.stringify([
          {
            materialId: "mat-reloaded",
            contentHash: "c".repeat(64),
            kind: "pdf",
            label: "reloaded.pdf",
            area: "psicologia",
            chunks: ["Bloco persistido"],
            nextBatchIndex: 3,
          },
        ]),
      );

      expect(getMaterialSource("unknown-id", "c".repeat(64))).toMatchObject({
        materialId: "mat-reloaded",
        nextBatchIndex: 3,
        chunks: ["Bloco persistido"],
      });
    });

    it("tolera QuotaExceededError sem lancar excecao e reduz entradas quando necessario", () => {
      const alwaysFail = createMemoryStorage({ failSetItem: true });
      vi.stubGlobal("window", { sessionStorage: alwaysFail });

      expect(() => saveMaterialSource(makeSource({ materialId: "mat-q1" }))).not.toThrow();
      expect(getMaterialSource("mat-q1")?.materialId).toBe("mat-q1");

      clearMaterialSources();

      const limitOne = createMemoryStorage({ maxEntries: 1 });
      vi.stubGlobal("window", { sessionStorage: limitOne });

      saveMaterialSource(makeSource({ materialId: "mat-a", contentHash: "d".repeat(64) }));
      expect(() =>
        saveMaterialSource(makeSource({ materialId: "mat-b", contentHash: "e".repeat(64) })),
      ).not.toThrow();

      const persisted = JSON.parse(
        limitOne.getItem("studenow:material-sources:v1") ?? "[]",
      ) as Array<{ materialId: string }>;
      expect(persisted.map((e) => e.materialId)).toEqual(["mat-b"]);
    });
  });
});
