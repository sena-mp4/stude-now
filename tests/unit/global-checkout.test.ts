import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import {
  handleGlobalCheckoutRequest,
  handlePolarWebhookRequest,
  handleStripeWebhookRequest,
  parsePolarProductMap,
  verifyPolarSignature,
  verifyStripeSignature,
  type GlobalCheckoutDeps,
  type GlobalWebhookDeps,
} from "@/services/global-checkout";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const STRIPE_KEY = "sk_test_mock_key";
const STRIPE_WH_SECRET = "whsec_stripe_test_secret";
const POLAR_TOKEN = "polar_oat_mock_token";
const POLAR_RAW_SECRET = "polar_raw_secret_key";
const POLAR_WHSEC_SECRET = `whsec_${Buffer.from("polar_whsec_bytes_123").toString("base64")}`;
const POLAR_MAP_JSON = JSON.stringify({
  boost: "prod_boost",
  mensal: "prod_mensal",
  semestral: "prod_semestral",
});

function signStripe(rawBody: string, ts: number, secret: string): string {
  const sig = createHmac("sha256", secret)
    .update(`${ts}.${rawBody}`, "utf8")
    .digest("hex");
  return `t=${ts},v1=${sig}`;
}

function signPolar(
  rawBody: string,
  webhookId: string,
  ts: number,
  secret: string,
): string {
  const key = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice(6), "base64")
    : Buffer.from(secret, "utf8");
  const sig = createHmac("sha256", key)
    .update(`${webhookId}.${ts}.${rawBody}`, "utf8")
    .digest("base64");
  return `v1,${sig}`;
}

function baseCheckoutDeps(
  overrides?: Partial<GlobalCheckoutDeps>,
): GlobalCheckoutDeps {
  return {
    stripeSecretKey: STRIPE_KEY,
    polarAccessToken: POLAR_TOKEN,
    polarProductMapJson: POLAR_MAP_JSON,
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    getUser: vi.fn(async () => ({ id: USER_ID, email: "student@uni.edu" })),
    recordPendingPayment: vi.fn(async () => {}),
    ...overrides,
  };
}

function baseWebhookDeps(
  secret: string,
  overrides?: Partial<GlobalWebhookDeps>,
): GlobalWebhookDeps {
  return {
    webhookSecret: secret,
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    findPendingPayment: vi.fn(async () => null),
    activatePlan: vi.fn(async () => true),
    getUserEmailById: vi.fn(async () => "student@uni.edu"),
    sendConfirmationEmail: vi.fn(async () => ({ ok: true })),
    now: () => new Date("2026-12-28T12:00:00Z"),
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("PLANS pricing order", () => {
  it("orders all 5 plans strictly ascending by both BRL (priceCents) and USD (usdPriceCents)", () => {
    expect(PLANS).toHaveLength(5);
    expect(PLANS.map((p) => p.id)).toEqual([
      "boost",
      "mensal",
      "semestral",
      "turma",
      "anual",
    ]);

    for (let i = 1; i < PLANS.length; i++) {
      expect(PLANS[i].priceCents).toBeGreaterThan(PLANS[i - 1].priceCents);
      expect(PLANS[i].usdPriceCents).toBeGreaterThan(
        PLANS[i - 1].usdPriceCents,
      );
    }

    for (const plan of PLANS) {
      expect(plan.priceLabel).toMatch(/^R\$\s/);
      expect(plan.usdPriceLabel).toMatch(/^\$\d+\.\d{2}$/);
    }
  });
});

describe("Stripe & Polar signature verification", () => {
  it("verifies valid Stripe signature and rejects tampered body, wrong secret, or expired timestamp", async () => {
    const body = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
    const nowSec = 1700000000;
    const validHeader = signStripe(body, nowSec, STRIPE_WH_SECRET);

    expect(
      await verifyStripeSignature({
        rawBody: body,
        signatureHeader: validHeader,
        secret: STRIPE_WH_SECRET,
        nowSeconds: nowSec + 30,
      }),
    ).toBe(true);

    expect(
      await verifyStripeSignature({
        rawBody: `${body} `,
        signatureHeader: validHeader,
        secret: STRIPE_WH_SECRET,
        nowSeconds: nowSec + 30,
      }),
    ).toBe(false);

    expect(
      await verifyStripeSignature({
        rawBody: body,
        signatureHeader: validHeader,
        secret: STRIPE_WH_SECRET,
        nowSeconds: nowSec + 400,
      }),
    ).toBe(false);

    expect(
      await verifyStripeSignature({
        rawBody: body,
        signatureHeader: "t=1700000000,v1=deadbeef",
        secret: STRIPE_WH_SECRET,
        nowSeconds: nowSec,
      }),
    ).toBe(false);
  });

  it("verifies Polar Standard Webhooks signatures for whsec_ base64 and raw secrets", async () => {
    const body = JSON.stringify({ type: "order.paid", data: { id: "ord_1" } });
    const webhookId = "msg_12345";
    const nowSec = 1700000000;

    const sigWhsec = signPolar(body, webhookId, nowSec, POLAR_WHSEC_SECRET);
    expect(
      await verifyPolarSignature({
        rawBody: body,
        webhookId,
        webhookTimestamp: String(nowSec),
        webhookSignature: `v1,invalidSig ${sigWhsec}`,
        secret: POLAR_WHSEC_SECRET,
        nowSeconds: nowSec + 10,
      }),
    ).toBe(true);

    const sigRaw = signPolar(body, webhookId, nowSec, POLAR_RAW_SECRET);
    expect(
      await verifyPolarSignature({
        rawBody: body,
        webhookId,
        webhookTimestamp: String(nowSec),
        webhookSignature: sigRaw,
        secret: POLAR_RAW_SECRET,
        nowSeconds: nowSec + 10,
      }),
    ).toBe(true);

    expect(
      await verifyPolarSignature({
        rawBody: body,
        webhookId: "msg_other",
        webhookTimestamp: String(nowSec),
        webhookSignature: sigWhsec,
        secret: POLAR_WHSEC_SECRET,
        nowSeconds: nowSec + 10,
      }),
    ).toBe(false);

    expect(
      await verifyPolarSignature({
        rawBody: body,
        webhookId,
        webhookTimestamp: String(nowSec - 500),
        webhookSignature: sigWhsec,
        secret: POLAR_WHSEC_SECRET,
        nowSeconds: nowSec,
      }),
    ).toBe(false);

    expect(
      await verifyPolarSignature({
        rawBody: body,
        webhookId,
        webhookTimestamp: String(nowSec),
        webhookSignature: sigWhsec,
        secret: "whsec_!!!not_base64!!!",
        nowSeconds: nowSec,
      }),
    ).toBe(false);
  });

  it("parses POLAR_PRODUCT_MAP_JSON safely", () => {
    expect(parsePolarProductMap(POLAR_MAP_JSON)).toEqual({
      boost: "prod_boost",
      mensal: "prod_mensal",
      semestral: "prod_semestral",
    });
    expect(parsePolarProductMap("not-json")).toEqual({});
    expect(parsePolarProductMap("")).toEqual({});
  });
});

describe("Global checkout handler & webhooks", () => {
  it("validates global checkout: 400 invalid plan/provider, 401 unauth, 503 unconfigured/unmapped", async () => {
    expect(
      (await handleGlobalCheckoutRequest({ planId: "bad" }, baseCheckoutDeps()))
        .status,
    ).toBe(400);
    expect(
      (
        await handleGlobalCheckoutRequest(
          { planId: "mensal", provider: "wise" },
          baseCheckoutDeps(),
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await handleGlobalCheckoutRequest(
          { planId: "mensal", provider: "stripe" },
          baseCheckoutDeps({ stripeSecretKey: "" }),
        )
      ).status,
    ).toBe(503);

    expect(
      (
        await handleGlobalCheckoutRequest(
          { planId: "mensal", provider: "polar" },
          baseCheckoutDeps({ polarAccessToken: "" }),
        )
      ).status,
    ).toBe(503);

    expect(
      (
        await handleGlobalCheckoutRequest(
          { planId: "anual", provider: "polar" },
          baseCheckoutDeps(),
        )
      ).status,
    ).toBe(503);

    expect(
      (
        await handleGlobalCheckoutRequest(
          { planId: "mensal", provider: "stripe" },
          baseCheckoutDeps({ getUser: vi.fn(async () => null) }),
        )
      ).status,
    ).toBe(401);
  });

  it("creates Stripe session and records stripe: externalId pending payment", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "cs_test_123",
          url: "https://checkout.stripe.com/c/pay/cs_test_123",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const recordPendingPayment = vi.fn(async () => {});

    const res = await handleGlobalCheckoutRequest(
      { planId: "mensal", provider: "stripe", locale: "en" },
      baseCheckoutDeps({ fetchImpl: fetchMock, recordPendingPayment }),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      provider: "stripe",
      billingId: "cs_test_123",
      url: "https://checkout.stripe.com/c/pay/cs_test_123",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.stripe.com/v1/checkout/sessions");
    const headers = new Headers(init?.headers);
    expect(headers.get("Idempotency-Key")).toMatch(
      new RegExp(`^stude:${USER_ID}:mensal:usd:en:\\d+$`),
    );
    const form = new URLSearchParams(String(init?.body ?? ""));
    expect(form.get("line_items[0][price_data][currency]")).toBe("usd");
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("890");
    expect(form.get("client_reference_id")).toBe(`${USER_ID}:mensal`);
    expect(recordPendingPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "stripe",
        externalId: "stripe:cs_test_123",
        userId: USER_ID,
        planId: "mensal",
        amountCents: 890,
      }),
    );
  });

  it("creates Polar checkout session and records polar: externalId pending payment", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "chk_polar_123",
          url: "https://buy.polar.sh/polar_cl_123",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const recordPendingPayment = vi.fn(async () => {});

    const res = await handleGlobalCheckoutRequest(
      { planId: "semestral", provider: "polar", locale: "de" },
      baseCheckoutDeps({ fetchImpl: fetchMock, recordPendingPayment }),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      provider: "polar",
      billingId: "chk_polar_123",
      url: "https://buy.polar.sh/polar_cl_123",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.polar.sh/v1/checkouts/");
    const sent = JSON.parse(String(init?.body ?? "{}")) as {
      products: string[];
      metadata: { user_id: string; plan_id: string; locale: string };
    };
    expect(sent.products).toEqual(["prod_semestral"]);
    expect(sent.metadata).toEqual({
      user_id: USER_ID,
      plan_id: "semestral",
      locale: "de",
    });
    expect(recordPendingPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "polar",
        externalId: "polar:chk_polar_123",
        userId: USER_ID,
        planId: "semestral",
        amountCents: 2490,
      }),
    );
  });

  it("validates currency & amount and activates plan cleanly on Stripe webhook", async () => {
    const nowSec = Math.floor(new Date("2026-12-28T12:00:00Z").getTime() / 1000);
    const activatePlan = vi
      .fn<GlobalWebhookDeps["activatePlan"]>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const sendConfirmationEmail = vi.fn(async () => ({ ok: true }));

    // Reject underpayment
    const underpaidBody = JSON.stringify({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_underpaid",
          payment_status: "paid",
          currency: "usd",
          amount_total: 100,
          client_reference_id: `${USER_ID}:mensal`,
          metadata: { user_id: USER_ID, plan_id: "mensal" },
        },
      },
    });
    const underpaidRes = await handleStripeWebhookRequest(
      {
        rawBody: underpaidBody,
        signatureHeader: signStripe(underpaidBody, nowSec, STRIPE_WH_SECRET),
      },
      baseWebhookDeps(STRIPE_WH_SECRET, { activatePlan }),
    );
    expect(underpaidRes.status).toBe(400);
    expect(activatePlan).not.toHaveBeenCalled();

    // Accept async_payment_succeeded when paid
    const asyncBody = JSON.stringify({
      type: "checkout.session.async_payment_succeeded",
      data: {
        object: {
          id: "cs_async_1",
          payment_status: "paid",
          currency: "usd",
          amount_total: 890,
          metadata: { user_id: USER_ID, plan_id: "mensal", locale: "en" },
          customer_details: { email: "async@uni.edu" },
        },
      },
    });
    const asyncActivate = vi.fn<GlobalWebhookDeps["activatePlan"]>(async () => true);
    const asyncRes = await handleStripeWebhookRequest(
      {
        rawBody: asyncBody,
        signatureHeader: signStripe(asyncBody, nowSec, STRIPE_WH_SECRET),
      },
      baseWebhookDeps(STRIPE_WH_SECRET, { activatePlan: asyncActivate }),
    );
    expect(asyncRes.status).toBe(200);
    expect(asyncRes.body).toEqual({ ok: true, activated: true });
    expect(asyncActivate).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "stripe:cs_async_1",
        userId: USER_ID,
        planId: "mensal",
        amountCents: 890,
      }),
    );

    // Reject unsupported currency
    const eurBody = JSON.stringify({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_eur",
          payment_status: "paid",
          currency: "eur",
          amount_total: 9999,
          metadata: { user_id: USER_ID, plan_id: "mensal" },
        },
      },
    });
    const eurRes = await handleStripeWebhookRequest(
      {
        rawBody: eurBody,
        signatureHeader: signStripe(eurBody, nowSec, STRIPE_WH_SECRET),
      },
      baseWebhookDeps(STRIPE_WH_SECRET, { activatePlan }),
    );
    expect(eurRes.status).toBe(400);
    expect(activatePlan).not.toHaveBeenCalled();

    // Valid USD payment activates and sends email once (idempotent)
    const validBody = JSON.stringify({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_valid_1",
          payment_status: "paid",
          currency: "usd",
          amount_total: 890,
          metadata: { user_id: USER_ID, plan_id: "mensal", locale: "fr" },
          customer_details: { email: "claire@sorbonne.fr" },
        },
      },
    });
    const deps = baseWebhookDeps(STRIPE_WH_SECRET, {
      activatePlan,
      sendConfirmationEmail,
    });
    const sig = signStripe(validBody, nowSec, STRIPE_WH_SECRET);

    const ok1 = await handleStripeWebhookRequest(
      { rawBody: validBody, signatureHeader: sig },
      deps,
    );
    expect(ok1.status).toBe(200);
    expect(ok1.body).toEqual({ ok: true, activated: true });
    expect(activatePlan).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "stripe:cs_valid_1",
        userId: USER_ID,
        planId: "mensal",
        amountCents: 890,
        durationDays: 30,
      }),
    );
    expect(sendConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "claire@sorbonne.fr",
        amountLabel: "$8.90",
        locale: "fr",
      }),
    );

    const ok2 = await handleStripeWebhookRequest(
      { rawBody: validBody, signatureHeader: sig },
      deps,
    );
    expect(ok2.status).toBe(200);
    expect(ok2.body).toEqual({ ok: true, activated: false });
    expect(sendConfirmationEmail).toHaveBeenCalledTimes(1);
  });

  it("validates currency & amount, resolves pending checkout_id, and activates on Polar webhook", async () => {
    const nowSec = Math.floor(new Date("2026-12-28T12:00:00Z").getTime() / 1000);
    const webhookId = "msg_polar_1";
    const activatePlan = vi.fn(async () => true);
    const findPendingPayment = vi.fn(async () => ({
      userId: USER_ID,
      planId: "boost" as const,
    }));
    const sendConfirmationEmail = vi.fn(async () => ({ ok: true }));

    // Underpaid Polar order rejected
    const underpaidBody = JSON.stringify({
      type: "order.paid",
      data: {
        id: "ord_bad",
        checkout_id: "chk_bad",
        currency: "usd",
        total_amount: 100,
        metadata: { user_id: USER_ID, plan_id: "boost" },
      },
    });
    const underpaid = await handlePolarWebhookRequest(
      {
        rawBody: underpaidBody,
        webhookId,
        webhookTimestamp: String(nowSec),
        webhookSignature: signPolar(
          underpaidBody,
          webhookId,
          nowSec,
          POLAR_WHSEC_SECRET,
        ),
      },
      baseWebhookDeps(POLAR_WHSEC_SECRET, { activatePlan }),
    );
    expect(underpaid.status).toBe(400);
    expect(activatePlan).not.toHaveBeenCalled();

    // Valid Polar order without metadata uses findPendingPayment("polar:<checkout_id>")
    const validBody = JSON.stringify({
      type: "order.paid",
      data: {
        id: "ord_ok_1",
        checkout_id: "chk_ok_1",
        currency: "usd",
        total_amount: 390,
        customer: { email: "kenji@tokyo.jp" },
      },
    });
    const okRes = await handlePolarWebhookRequest(
      {
        rawBody: validBody,
        webhookId,
        webhookTimestamp: String(nowSec),
        webhookSignature: signPolar(
          validBody,
          webhookId,
          nowSec,
          POLAR_WHSEC_SECRET,
        ),
      },
      baseWebhookDeps(POLAR_WHSEC_SECRET, {
        activatePlan,
        findPendingPayment,
        sendConfirmationEmail,
      }),
    );

    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({ ok: true, activated: true });
    expect(findPendingPayment).toHaveBeenCalledWith("polar:chk_ok_1");
    expect(activatePlan).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "polar:chk_ok_1",
        userId: USER_ID,
        planId: "boost",
        amountCents: 390,
        durationDays: 14,
      }),
    );
    expect(sendConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "kenji@tokyo.jp",
        amountLabel: "$3.90",
        locale: "en",
      }),
    );
  });

  it("accepts empty customer_email strings in Stripe and Polar webhook payloads and falls back to getUserEmailById", async () => {
    const nowSec = Math.floor(new Date("2026-12-28T12:00:00Z").getTime() / 1000);
    const stripeActivate = vi.fn(async () => true);
    const stripeSendEmail = vi.fn(async () => ({ ok: true }));

    const stripeEmptyEmailBody = JSON.stringify({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_empty_email",
          payment_status: "paid",
          currency: "usd",
          amount_total: 890,
          metadata: { user_id: USER_ID, plan_id: "mensal", locale: "en" },
          customer_email: "",
          customer_details: { email: "" },
        },
      },
    });
    const stripeRes = await handleStripeWebhookRequest(
      {
        rawBody: stripeEmptyEmailBody,
        signatureHeader: signStripe(stripeEmptyEmailBody, nowSec, STRIPE_WH_SECRET),
      },
      baseWebhookDeps(STRIPE_WH_SECRET, {
        activatePlan: stripeActivate,
        sendConfirmationEmail: stripeSendEmail,
        getUserEmailById: vi.fn(async () => "fallback-stripe@uni.edu"),
      }),
    );
    expect(stripeRes.status).toBe(200);
    expect(stripeRes.body).toEqual({ ok: true, activated: true });
    expect(stripeActivate).toHaveBeenCalledTimes(1);
    expect(stripeSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "fallback-stripe@uni.edu" }),
    );

    const polarActivate = vi.fn(async () => true);
    const polarSendEmail = vi.fn(async () => ({ ok: true }));
    const webhookId = "msg_polar_empty_email";
    const polarEmptyEmailBody = JSON.stringify({
      type: "order.paid",
      data: {
        id: "ord_empty_email",
        checkout_id: "chk_empty_email",
        currency: "usd",
        total_amount: 390,
        metadata: { user_id: USER_ID, plan_id: "boost" },
        customer_email: "",
        customer: { email: "" },
      },
    });
    const polarRes = await handlePolarWebhookRequest(
      {
        rawBody: polarEmptyEmailBody,
        webhookId,
        webhookTimestamp: String(nowSec),
        webhookSignature: signPolar(
          polarEmptyEmailBody,
          webhookId,
          nowSec,
          POLAR_WHSEC_SECRET,
        ),
      },
      baseWebhookDeps(POLAR_WHSEC_SECRET, {
        activatePlan: polarActivate,
        sendConfirmationEmail: polarSendEmail,
        getUserEmailById: vi.fn(async () => "fallback-polar@uni.edu"),
      }),
    );
    expect(polarRes.status).toBe(200);
    expect(polarRes.body).toEqual({ ok: true, activated: true });
    expect(polarActivate).toHaveBeenCalledTimes(1);
    expect(polarSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "fallback-polar@uni.edu" }),
    );
  });

  it("returns 500 cleanly in handleGlobalCheckoutRequest when recordPendingPayment throws", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "cs_db_fail",
          url: "https://checkout.stripe.com/c/pay/cs_db_fail",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await handleGlobalCheckoutRequest(
      { planId: "mensal", provider: "stripe", locale: "en" },
      baseCheckoutDeps({
        fetchImpl: fetchMock,
        recordPendingPayment: vi.fn(async () => {
          throw new Error("supabase upsert failed");
        }),
      }),
    );

    expect(res.status).toBe(500);
    expect(typeof res.body.error).toBe("string");
  });
});

describe("API routes: /api/checkout/providers and /api/checkout/global", () => {
  function mockNextServer() {
    vi.doMock("next/server", () => ({
      NextResponse: {
        json: (body: unknown, init?: { status?: number }) =>
          new Response(JSON.stringify(body), {
            status: init?.status ?? 200,
            headers: { "Content-Type": "application/json" },
          }),
      },
    }));
  }

  it("GET /api/checkout/providers returns configured provider booleans", async () => {
    mockNextServer();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "srv_test_key");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "");
    vi.stubEnv("STRIPE_SECRET_KEY", STRIPE_KEY);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", STRIPE_WH_SECRET);
    vi.stubEnv("POLAR_ACCESS_TOKEN", POLAR_TOKEN);
    vi.stubEnv("POLAR_WEBHOOK_SECRET", POLAR_RAW_SECRET);
    vi.stubEnv("POLAR_PRODUCT_MAP_JSON", POLAR_MAP_JSON);

    const { GET } = await import("@/app/api/checkout/providers/route");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      pix: false,
      stripe: true,
      polar: true,
    });

    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    const resNoWh = await GET();
    expect(await resNoWh.json()).toEqual({
      pix: false,
      stripe: false,
      polar: true,
    });

    vi.stubEnv("STRIPE_WEBHOOK_SECRET", STRIPE_WH_SECRET);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const resNoAdmin = await GET();
    expect(await resNoAdmin.json()).toEqual({
      pix: false,
      stripe: false,
      polar: false,
    });
  });

  it("enforces geo currency in handleGlobalCheckoutRequest (BR allows brl; US/missing forces usd)", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "cs_geo_1",
          url: "https://checkout.stripe.com/c/pay/cs_geo_1",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await handleGlobalCheckoutRequest(
      { planId: "anual", provider: "stripe", currency: "brl", locale: "pt-BR" },
      baseCheckoutDeps({ countryCode: "US", fetchImpl: fetchMock }),
    );
    const usForm = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body ?? ""));
    expect(usForm.get("line_items[0][price_data][currency]")).toBe("usd");
    expect(usForm.get("line_items[0][price_data][unit_amount]")).toBe("3990");

    await handleGlobalCheckoutRequest(
      { planId: "anual", provider: "stripe", currency: "brl", locale: "pt-BR" },
      baseCheckoutDeps({ countryCode: "BR", fetchImpl: fetchMock }),
    );
    const brForm = new URLSearchParams(String(fetchMock.mock.calls[1]?.[1]?.body ?? ""));
    expect(brForm.get("line_items[0][price_data][currency]")).toBe("brl");
    expect(brForm.get("line_items[0][price_data][unit_amount]")).toBe("14990");
  });

  it("POST /api/checkout/global enforces 400 invalid payload, 503 missing keys/admin, and 401 unauth", async () => {
    mockNextServer();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("STRIPE_SECRET_KEY", STRIPE_KEY);
    vi.stubEnv("POLAR_ACCESS_TOKEN", POLAR_TOKEN);
    vi.stubEnv("POLAR_PRODUCT_MAP_JSON", JSON.stringify({ boost: "prod_b" }));
    vi.doMock("@/services/supabase-server", () => ({
      getSupabaseServer: vi.fn(async () => null),
      getSupabaseAdmin: vi.fn(() => null),
    }));

    const { POST } = await import("@/app/api/checkout/global/route");

    const noAdmin = await POST(
      new Request("https://app.local/api/checkout/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "mensal", provider: "stripe" }),
      }),
    );
    expect(noAdmin.status).toBe(503);

    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "srv_test_key");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", STRIPE_WH_SECRET);
    vi.stubEnv("POLAR_WEBHOOK_SECRET", POLAR_RAW_SECRET);

    const invalid = await POST(
      new Request("https://app.local/api/checkout/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "invalid", provider: "stripe" }),
      }),
    );
    expect(invalid.status).toBe(400);

    const unmappedPolar = await POST(
      new Request("https://app.local/api/checkout/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "mensal", provider: "polar" }),
      }),
    );
    expect(unmappedPolar.status).toBe(503);

    const unauth = await POST(
      new Request("https://app.local/api/checkout/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "mensal", provider: "stripe" }),
      }),
    );
    expect(unauth.status).toBe(401);
  });

  it("POST /api/checkout/global returns 500 when Supabase payment_events upsert returns an error", async () => {
    mockNextServer();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "srv_test_key");
    vi.stubEnv("STRIPE_SECRET_KEY", STRIPE_KEY);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", STRIPE_WH_SECRET);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            id: "cs_route_db_err",
            url: "https://checkout.stripe.com/c/pay/cs_route_db_err",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    vi.doMock("@/services/supabase-server", () => ({
      getSupabaseServer: vi.fn(async () => ({
        auth: {
          getUser: vi.fn(async () => ({
            data: { user: { id: USER_ID, email: "student@uni.edu" } },
          })),
        },
      })),
      getSupabaseAdmin: vi.fn(() => ({
        from: vi.fn(() => ({
          upsert: vi.fn(async () => ({
            error: { message: "permission denied for table payment_events" },
          })),
        })),
      })),
    }));

    const { POST } = await import("@/app/api/checkout/global/route");
    const res = await POST(
      new Request("https://app.local/api/checkout/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "mensal", provider: "stripe", locale: "en" }),
      }),
    );

    vi.unstubAllGlobals();
    expect(res.status).toBe(500);
  });
});
