import { describe, expect, it, vi } from "vitest";
import { AREA_IDS } from "@/config/areas";
import { buildGenerationPrompt } from "@/config/prompts";
import {
  DICTIONARIES,
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
  formatLocaleDate,
  formatLocaleNumber,
  getDictionary,
  interpolate,
  normalizeLocale,
  type Locale,
} from "@/i18n";
import { getLocalizedDemoQuestions } from "@/i18n/demo-bank";
import {
  handleGenerateRequest,
  type GenerateHandlerDeps,
} from "@/services/generate-handler";

const EXPECTED_LOCALES: readonly Locale[] = [
  "pt-BR",
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "zh-CN",
  "hi",
];

function collectLeafEntries(
  node: unknown,
  prefix = "",
): Array<{ path: string; value: unknown }> {
  if (Array.isArray(node)) {
    return node.flatMap((item, idx) =>
      collectLeafEntries(item, `${prefix}[${idx}]`),
    );
  }
  if (node !== null && typeof node === "object") {
    return Object.entries(node as Record<string, unknown>).flatMap(([k, v]) =>
      collectLeafEntries(v, prefix ? `${prefix}.${k}` : k),
    );
  }
  return [{ path: prefix, value: node }];
}

function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return [...new Set(matches)].sort();
}

function getValueAtPath(obj: unknown, path: string): unknown {
  const tokens = path
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean);
  let cur: unknown = obj;
  for (const token of tokens) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[token];
  }
  return cur;
}

describe("i18n dictionaries (10 locales)", () => {
  it("contains all 10 expected locales in SUPPORTED_LOCALES, LOCALE_META, and DICTIONARIES", () => {
    expect(SUPPORTED_LOCALES).toEqual(EXPECTED_LOCALES);
    expect(DEFAULT_LOCALE).toBe("pt-BR");
    expect(DICTIONARIES["pt-BR"].commitment.nextMilestoneSingular).toBe(
      "Próximo marco: {days} dia",
    );
    expect(DICTIONARIES["en"].commitment.nextMilestoneSingular).toBe(
      "Next milestone: {days} day",
    );
    for (const locale of EXPECTED_LOCALES) {
      expect(DICTIONARIES[locale]).toBeDefined();
      expect(LOCALE_META[locale]).toBeDefined();
      expect(LOCALE_META[locale].code).toBe(locale);
      expect(getDictionary(locale)).toBe(DICTIONARIES[locale]);
    }
  });

  it("enforces 1:1 recursive key parity, non-empty leaves, zero placeholders/TODOs, and identical {tokens} against pt-BR", () => {
    const sourceLeaves = collectLeafEntries(DICTIONARIES["pt-BR"]);
    expect(sourceLeaves.length).toBeGreaterThan(100);

    const forbiddenMarkers = /\b(TODO|TBD|FIXME|UNTRANSLATED)\b|\?\?\?/;

    for (const locale of EXPECTED_LOCALES) {
      const targetDict = DICTIONARIES[locale];
      const targetLeaves = collectLeafEntries(targetDict);

      expect(targetLeaves.map((e) => e.path)).toEqual(
        sourceLeaves.map((e) => e.path),
      );

      for (const src of sourceLeaves) {
        const val = getValueAtPath(targetDict, src.path);
        expect(typeof val, `${locale}:${src.path} must be a string`).toBe(
          "string",
        );
        const text = String(val);
        expect(
          text.trim().length,
          `${locale}:${src.path} must be non-empty`,
        ).toBeGreaterThan(0);
        expect(
          forbiddenMarkers.test(text),
          `${locale}:${src.path} contains untranslated marker: ${text}`,
        ).toBe(false);

        const srcTokens = extractPlaceholders(String(src.value));
        const tgtTokens = extractPlaceholders(text);
        expect(
          tgtTokens,
          `${locale}:${src.path} placeholder mismatch`,
        ).toEqual(srcTokens);
      }
    }
  });

  it("does not leave raw pt-BR fallback copy on key UI controls in non-pt-BR locales", () => {
    const pt = DICTIONARIES["pt-BR"];
    const keyPaths = [
      "nav.home",
      "nav.account",
      "onboarding.skip",
      "onboarding.next",
      "onboarding.start",
      "capture.notePlaceholder",
      "capture.createQuestions",
      "home.subtitle",
      "study.dueCountBadge",
      "study.reviewAll",
      "quiz.hideHint",
      "quiz.fsrs.errei",
      "quiz.fsrs.bom",
      "account.plansHeading",
      "account.subscribePix",
      "account.deleteAccountTrigger",
      "account.plans.boost.name",
      "account.plans.turma.name",
    ];

    for (const locale of EXPECTED_LOCALES) {
      if (locale === "pt-BR") continue;
      const dict = DICTIONARIES[locale];
      if (locale !== "es") {
        expect(dict.nav.study).not.toBe(pt.nav.study);
        expect(dict.quiz.confirm).not.toBe(pt.quiz.confirm);
        expect(dict.quiz.showHint).not.toBe(pt.quiz.showHint);
      }
      if (locale !== "es" && locale !== "it") {
        expect(dict.capture.tabs.nota).not.toBe(pt.capture.tabs.nota);
      }
      for (const path of keyPaths) {
        const ptVal = getValueAtPath(pt, path);
        const locVal = getValueAtPath(dict, path);
        expect(
          locVal,
          `${locale}:${path} fell back to pt-BR copy ("${String(ptVal)}")`,
        ).not.toBe(ptVal);
      }
    }
  });

  it("normalizes locale variants, interpolates variables, and formats dates/numbers", () => {
    expect(normalizeLocale("pt_BR")).toBe("pt-BR");
    expect(normalizeLocale("pt-PT")).toBe("pt-BR");
    expect(normalizeLocale("en-GB")).toBe("en");
    expect(normalizeLocale("zh_Hans")).toBe("zh-CN");
    expect(normalizeLocale("ja-JP")).toBe("ja");
    expect(normalizeLocale("unknown-xx")).toBe("pt-BR");
    expect(normalizeLocale(undefined)).toBe("pt-BR");

    expect(interpolate("Hello {name}, {count} XP", { name: "Ana", count: 25 })).toBe(
      "Hello Ana, 25 XP",
    );
    expect(interpolate("Keep {missing}", {})).toBe("Keep {missing}");

    expect(formatLocaleDate("2026-12-28T12:00:00Z", "en", "UTC")).toBe(
      "12/28/2026",
    );
    expect(formatLocaleDate("2026-12-28T12:00:00Z", "pt-BR", "UTC")).toBe(
      "28/12/2026",
    );
    expect(
      formatLocaleNumber(8.5, "pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    ).toBe("8,5");
    expect(
      formatLocaleNumber(8.5, "en", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    ).toBe("8.5");
  });
});

describe("getLocalizedDemoQuestions", () => {
  it("returns 5 valid StoredQuestions per area for all 10 locales and preserves LaTeX in exatas", () => {
    const seenStemsByArea: Record<string, Set<string>> = {};
    for (const area of AREA_IDS) {
      seenStemsByArea[area] = new Set();
    }

    for (const locale of EXPECTED_LOCALES) {
      for (const area of AREA_IDS) {
        const questions = getLocalizedDemoQuestions(area, locale);
        expect(questions, `${locale}:${area} should return 5 questions`).toHaveLength(
          5,
        );

        let exatasLatexCount = 0;
        for (const q of questions) {
          expect(q.area).toBe(area);
          expect(q.title_tag.trim().length).toBeGreaterThan(0);
          expect(q.stem.trim().length).toBeGreaterThan(10);
          expect(q.hint.trim().length).toBeGreaterThan(0);
          expect(q.options).toHaveLength(5);
          for (const opt of q.options) {
            expect(opt.trim().length).toBeGreaterThan(0);
          }
          expect(q.correct_index).toBeGreaterThanOrEqual(0);
          expect(q.correct_index).toBeLessThanOrEqual(4);
          expect(q.explanation.trim().length).toBeGreaterThan(0);
          expect(q.source_excerpt.trim().length).toBeGreaterThan(0);

          if (area === "exatas" && q.has_latex) {
            exatasLatexCount += 1;
            const combined = `${q.stem} ${q.options.join(" ")} ${q.explanation}`;
            expect(combined).toContain("$");
          }
        }

        if (area === "exatas") {
          expect(
            exatasLatexCount,
            `${locale}:exatas should preserve LaTeX questions`,
          ).toBeGreaterThan(0);
        }

        if (locale !== "pt-BR") {
          const ptStems = new Set(
            getLocalizedDemoQuestions(area, "pt-BR").map((q) => q.stem),
          );
          for (const q of questions) {
            expect(
              ptStems.has(q.stem),
              `${locale}:${area} question ${q.id} copied pt-BR stem`,
            ).toBe(false);
          }
        }
      }
    }
  });
});

describe("cross-locale prompt & cache namespacing", () => {
  const VALID_HASH = "b".repeat(64);
  const GEN_ID = "44444444-4444-4444-8444-444444444444";

  function makeQuestion(idx: number) {
    return {
      title_tag: `Concept ${idx}`,
      stem: `Unique test question stem number ${idx} for locale isolation check.`,
      hint: "Short hint.",
      options: ["A", "B", "C", "D", "E"],
      correct_index: 0,
      explanation: "Clear explanation.",
      source_excerpt: "source text excerpt",
      has_latex: false,
    };
  }

  function makeDeps(overrides?: Partial<GenerateHandlerDeps>): GenerateHandlerDeps {
    return {
      hasGemini: true,
      hasSupabase: true,
      verifyTurnstile: vi.fn(async () => ({ ok: true })),
      getUserId: vi.fn(async () => "user-locale-1"),
      getProfile: vi.fn(async () => ({
        plan: "trial",
        trial_ends_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
        plan_ends_at: null,
        credits_used: 0,
        credits_limit: 50,
        credits_period_start: new Date().toISOString(),
      })),
      getCached: vi.fn(async () => null),
      consumeCredit: vi.fn(async () => true),
      verifyGenerationAuth: vi.fn(async () => true),
      refundCredit: vi.fn(async () => true),
      generate: vi.fn(async () => [makeQuestion(1), makeQuestion(2)]),
      saveWaveCache: vi.fn(async () => {}),
      ...overrides,
    };
  }

  it("buildGenerationPrompt targets requested language while keeping source_excerpt verbatim", () => {
    const ptPrompt = buildGenerationPrompt({
      area: "humanas",
      count: 2,
      text: "Texto de historia.",
      locale: "pt-BR",
    });
    expect(ptPrompt).toContain("português brasileiro natural");

    for (const locale of ["en", "ja", "hi", "de"] as const) {
      const prompt = buildGenerationPrompt({
        area: "humanas",
        count: 2,
        text: "Texto de historia.",
        locale,
      });
      expect(prompt).toContain(LOCALE_META[locale].englishName);
      expect(prompt).toContain("source_excerpt");
    }
  });

  it("namespaces cacheHash by locale for non-pt-BR while passing raw contentHash to credit/auth leases", async () => {
    const getCachedPt = vi.fn(async () => null);
    const saveWaveCachePt = vi.fn(async () => {});
    const consumeCreditPt = vi.fn(async () => true);

    await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        locale: "pt-BR",
        wave: 1,
        text: "Material suficientemente longo para gerar questoes em portugues.",
      },
      null,
      makeDeps({
        getCached: getCachedPt,
        saveWaveCache: saveWaveCachePt,
        consumeCredit: consumeCreditPt,
      }),
    );

    expect(getCachedPt).toHaveBeenCalledWith(VALID_HASH, "psicologia");
    expect(consumeCreditPt).toHaveBeenCalledWith(
      GEN_ID,
      VALID_HASH,
      "psicologia",
    );
    expect(saveWaveCachePt).toHaveBeenCalledWith(
      expect.objectContaining({ contentHash: VALID_HASH }),
    );

    const getCachedJa = vi.fn(async () => null);
    const saveWaveCacheJa = vi.fn(async () => {});
    const consumeCreditJa = vi.fn(async () => true);
    const verifyAuthJa = vi.fn(async () => true);
    const generateJa = vi.fn(async () => [makeQuestion(1), makeQuestion(2)]);

    await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        locale: "ja",
        wave: 1,
        text: "Material suficientemente longo para gerar questoes em japones.",
      },
      null,
      makeDeps({
        getCached: getCachedJa,
        saveWaveCache: saveWaveCacheJa,
        consumeCredit: consumeCreditJa,
        generate: generateJa,
      }),
    );

    expect(getCachedJa).toHaveBeenCalledWith(`${VALID_HASH}:ja`, "psicologia");
    expect(consumeCreditJa).toHaveBeenCalledWith(
      GEN_ID,
      VALID_HASH,
      "psicologia",
    );
    expect(saveWaveCacheJa).toHaveBeenCalledWith(
      expect.objectContaining({ contentHash: `${VALID_HASH}:ja` }),
    );
    expect(generateJa).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "ja" }),
    );

    await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        locale: "ja",
        wave: 2,
        text: "Material suficientemente longo para gerar questoes em japones.",
      },
      null,
      makeDeps({
        getCached: getCachedJa,
        saveWaveCache: saveWaveCacheJa,
        verifyGenerationAuth: verifyAuthJa,
        generate: vi.fn(async () => [makeQuestion(3)]),
      }),
    );

    expect(verifyAuthJa).toHaveBeenCalledWith(
      GEN_ID,
      VALID_HASH,
      "psicologia",
    );
    expect(saveWaveCacheJa).toHaveBeenLastCalledWith(
      expect.objectContaining({ contentHash: `${VALID_HASH}:ja` }),
    );
  });
});
