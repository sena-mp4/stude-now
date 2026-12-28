import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import { DICTIONARIES, SUPPORTED_LOCALES } from "@/i18n";
import { handlePixCheckoutRequest, type PixCheckoutDeps } from "@/services/mercadopago";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SW_PATH = path.join(ROOT, "public/sw.js");
const MIDDLEWARE_PATH = path.join(ROOT, "src/middleware.ts");
const HEADERS_PATH = path.join(ROOT, "public/_headers");

const USER_ID = "11111111-1111-4111-8111-111111111111";

function makePixDeps(overrides?: Partial<PixCheckoutDeps>): PixCheckoutDeps {
  return {
    hasMercadoPago: true,
    accessToken: "APP_USR-test-token",
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    getUser: vi.fn(async () => ({ id: USER_ID, email: "aluno@faculdade.edu.br" })),
    recordPendingPayment: vi.fn(async () => {}),
    fetchImpl: vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "pref_ok_1",
          init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_ok_1",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    ),
    ...overrides,
  };
}

function loadServiceWorkerHarness(origin = "https://stude.now") {
  const source = fs.readFileSync(SW_PATH, "utf8");
  const listeners = new Map<string, (event: unknown) => void>();
  const openWindow = vi.fn(async () => null);

  const selfMock = {
    location: { origin },
    skipWaiting: vi.fn(async () => {}),
    clients: {
      claim: vi.fn(async () => {}),
      openWindow,
    },
    registration: {
      showNotification: vi.fn(async () => {}),
    },
    addEventListener: vi.fn((type: string, handler: (event: unknown) => void) => {
      listeners.set(type, handler);
    }),
  };

  const context = {
    self: selfMock,
    URL,
    caches: {
      open: vi.fn(async () => ({ addAll: vi.fn(async () => {}), put: vi.fn(async () => {}) })),
      keys: vi.fn(async () => []),
      delete: vi.fn(async () => true),
      match: vi.fn(async () => undefined),
    },
    fetch: vi.fn(),
  };

  const exported = vm.runInNewContext(
    `${source}\n;({ CACHE_NAME, SHELL_URLS, sanitizeNotificationTarget })`,
    context,
  ) as {
    CACHE_NAME: string;
    SHELL_URLS: string[];
    sanitizeNotificationTarget: (rawTarget: unknown) => string;
  };

  return {
    ...exported,
    listeners,
    openWindow,
  };
}

describe("Pix checkout DB failure resilience", () => {
  it("returns HTTP 500 JSON when recordPendingPayment throws (matching global-checkout)", async () => {
    const res = await handlePixCheckoutRequest(
      { planId: "boost" },
      makePixDeps({
        recordPendingPayment: vi.fn(async () => {
          throw new Error("supabase connection refused");
        }),
      }),
    );

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: "Erro interno ao registrar pagamento pendente.",
    });
  });
});

describe("Service Worker (public/sw.js) hardening", () => {
  it("uses studenow-shell-v3 cache and includes /privacidade and /termos in SHELL_URLS", () => {
    const sw = loadServiceWorkerHarness();
    expect(sw.CACHE_NAME).toBe("studenow-shell-v3");
    expect(sw.SHELL_URLS).toEqual(
      expect.arrayContaining(["/", "/estudar", "/conta", "/privacidade", "/termos"]),
    );
  });

  it("sanitizes notificationclick URLs to same-origin paths and blocks external/protocol-relative redirects", () => {
    const sw = loadServiceWorkerHarness("https://estudo-sistema.estudo-sistema.workers.dev");

    expect(sw.sanitizeNotificationTarget("/estudar?area=exatas")).toBe("/estudar?area=exatas");
    expect(
      sw.sanitizeNotificationTarget(
        "https://estudo-sistema.estudo-sistema.workers.dev/conta?checkout=pago#planos",
      ),
    ).toBe("/conta?checkout=pago#planos");

    const blockedInputs: unknown[] = [
      "https://evil.test/phish",
      "http://evil.test/login",
      "//evil.test/steal",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "",
      "   ",
      null,
      undefined,
      42,
    ];
    for (const bad of blockedInputs) {
      expect(sw.sanitizeNotificationTarget(bad), `failed for ${String(bad)}`).toBe("/estudar");
    }

    const clickHandler = sw.listeners.get("notificationclick");
    expect(clickHandler).toBeTypeOf("function");

    const close = vi.fn();
    const waitUntil = vi.fn();
    clickHandler!({
      notification: { close, data: { url: "https://evil.test/redirect" } },
      waitUntil,
    });
    expect(close).toHaveBeenCalledTimes(1);
    expect(sw.openWindow).toHaveBeenCalledWith("/estudar");

    clickHandler!({
      notification: { close, data: { url: "//evil.test/scheme-relative" } },
      waitUntil,
    });
    expect(sw.openWindow).toHaveBeenLastCalledWith("/estudar");

    clickHandler!({
      notification: { close, data: { url: "/privacidade" } },
      waitUntil,
    });
    expect(sw.openWindow).toHaveBeenLastCalledWith("/privacidade");
  });
});

describe("Security headers configuration parity", () => {
  it("aligns middleware.ts and public/_headers on required security headers", () => {
    const middlewareSrc = fs.readFileSync(MIDDLEWARE_PATH, "utf8");
    const headersFile = fs.readFileSync(HEADERS_PATH, "utf8");

    const requiredPairs: Array<[string, string]> = [
      ["X-Content-Type-Options", "nosniff"],
      ["X-Frame-Options", "DENY"],
      ["Referrer-Policy", "strict-origin-when-cross-origin"],
      ["Permissions-Policy", "camera=(self), microphone=(self), geolocation=()"],
      ["X-DNS-Prefetch-Control", "off"],
    ];

    for (const [name, value] of requiredPairs) {
      expect(middlewareSrc).toContain(name);
      expect(middlewareSrc).toContain(value);
      expect(headersFile).toContain(`${name}: ${value}`);
    }
  });
});

describe("10-locale legal, 5-second UX & loader keys + PLANS invariants", () => {
  const forbiddenTerms = /\b(Duolingo|Lingots|Super Duolingo|Duolingo Max|Feather Bold)\b|rascunho|Trial Reverso|Bloco II/i;

  it("validates legal, home.valueCues, capture loader, and account portability keys across all 10 locales", () => {
    const pt = DICTIONARIES["pt-BR"];

    for (const locale of SUPPORTED_LOCALES) {
      const dict = DICTIONARIES[locale];

      expect(dict.home.valueCues).toHaveLength(3);
      for (const cue of dict.home.valueCues) {
        expect(cue.trim().length, `${locale}: home.valueCues entry empty`).toBeGreaterThan(0);
        expect(forbiddenTerms.test(cue), `${locale}: forbidden term in valueCues`).toBe(false);
      }

      for (const key of ["loaderReading", "loaderBuilding", "loaderHint"] as const) {
        const val = dict.capture[key];
        expect(val.trim().length, `${locale}: capture.${key} empty`).toBeGreaterThan(0);
        expect(forbiddenTerms.test(val)).toBe(false);
      }

      for (const key of [
        "plansRefundNotice",
        "exportJson",
        "exportJsonDone",
        "privacyTermsTitle",
        "privacyTermsDesc",
        "privacyLinkLabel",
        "termsLinkLabel",
        "storageSummaryActive",
        "deleteServerError",
      ] as const) {
        const val = dict.account[key];
        expect(val.trim().length, `${locale}: account.${key} empty`).toBeGreaterThan(0);
        expect(forbiddenTerms.test(val)).toBe(false);
      }

      expect(dict.legal.privacySections.length).toBe(pt.legal.privacySections.length);
      expect(dict.legal.termsSections.length).toBe(pt.legal.termsSections.length);

      const serializedLegal = JSON.stringify(dict.legal);
      expect(serializedLegal).toContain("oi@stude.now");
      expect(forbiddenTerms.test(serializedLegal), `${locale}: forbidden term in legal`).toBe(
        false,
      );

      for (const sec of [...dict.legal.privacySections, ...dict.legal.termsSections]) {
        expect(sec.title.trim().length).toBeGreaterThan(0);
        expect(sec.body.trim().length).toBeGreaterThan(20);
      }

      if (locale !== "pt-BR") {
        expect(dict.legal.privacyTitle).not.toBe(pt.legal.privacyTitle);
        expect(dict.legal.termsTitle).not.toBe(pt.legal.termsTitle);
        expect(dict.account.exportJson).not.toBe(pt.account.exportJson);
      }
    }
  });

  it("enforces PLANS ascending order (boost -> mensal -> semestral -> turma -> anual) and prepaid non-auto-renewal copy", () => {
    expect(PLANS.map((p) => p.id)).toEqual(["boost", "mensal", "semestral", "turma", "anual"]);

    for (let i = 1; i < PLANS.length; i++) {
      expect(PLANS[i].priceCents).toBeGreaterThan(PLANS[i - 1].priceCents);
      expect(PLANS[i].usdPriceCents).toBeGreaterThan(PLANS[i - 1].usdPriceCents);
    }

    for (const plan of PLANS) {
      expect(plan.available).toBe(true);
      const joined = `${plan.cadenceLabel} ${plan.features.join(" ")}`.toLowerCase();
      expect(joined).not.toContain("renovação automática recorrente");
    }

    const boost = PLANS.find((p) => p.id === "boost")!;
    expect(boost.cadenceLabel).toMatch(/pagamento único/i);
    expect(boost.features.join(" ")).toMatch(/Sem renovação automática/i);

    for (const locale of SUPPORTED_LOCALES) {
      const refundNotice = DICTIONARIES[locale].account.plansRefundNotice;
      expect(refundNotice).toContain("7");
      expect(refundNotice).toContain("oi@stude.now");
    }
  });
});
