import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import {
  createMercadoPagoCheckout,
  fetchMercadoPagoPayment,
  handleMercadoPagoWebhookRequest,
  handlePixCheckoutRequest,
  verifyMercadoPagoSignature,
  type MercadoPagoWebhookDeps,
  type PixCheckoutDeps,
} from "@/services/mercadopago";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const SECRET = "mp_wh_secret_test";
const TOKEN = "APP_USR-test-token";
const NOW_DATE = new Date("2026-12-27T12:00:00Z");
const NOW_SEC = Math.floor(NOW_DATE.getTime() / 1000);
const NOW_TS = String(NOW_SEC);

function signMpHeader(dataId: string, requestId: string, ts: string, secret: string): string {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest, "utf8").digest("hex");
  return `ts=${ts},v1=${v1}`;
}

function baseCheckoutDeps(overrides?: Partial<PixCheckoutDeps>): PixCheckoutDeps {
  return {
    hasMercadoPago: true,
    accessToken: TOKEN,
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    getUser: vi.fn(async () => ({ id: USER_ID, email: "aluno@faculdade.edu.br" })),
    recordPendingPayment: vi.fn(async () => {}),
    ...overrides,
  };
}

function baseWebhookDeps(overrides?: Partial<MercadoPagoWebhookDeps>): MercadoPagoWebhookDeps {
  return {
    webhookSecret: SECRET,
    accessToken: TOKEN,
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    fetchPayment: vi.fn(async () => ({
      id: "987654321",
      status: "approved",
      currencyId: "BRL",
      amountCents: 1490,
      externalReference: `${USER_ID}:boost:ref-1`,
      userId: USER_ID,
      planId: "boost" as const,
      payerEmail: "aluno@faculdade.edu.br",
    })),
    findPendingPayment: vi.fn(async () => null),
    activatePlan: vi.fn(async () => true),
    getUserEmailById: vi.fn(async () => "aluno@faculdade.edu.br"),
    sendConfirmationEmail: vi.fn(async () => ({ ok: true, mode: "live" })),
    now: () => NOW_DATE,
    ...overrides,
  };
}

describe("Mercado Pago Pix checkout & webhook", () => {
  it("valida checkout: 400 payload invalido, 503 sem token, 401 nao autenticado", async () => {
    const invalid = await handlePixCheckoutRequest({ planId: "inexistente" }, baseCheckoutDeps());
    expect(invalid.status).toBe(400);

    const noKey = await handlePixCheckoutRequest(
      { planId: "mensal" },
      baseCheckoutDeps({ hasMercadoPago: false, accessToken: "" }),
    );
    expect(noKey.status).toBe(503);

    const unauth = await handlePixCheckoutRequest(
      { planId: "mensal" },
      baseCheckoutDeps({ getUser: vi.fn(async () => null) }),
    );
    expect(unauth.status).toBe(401);
  });

  it("cria preferencia Checkout Pro e registra pending", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: "pref_123",
          init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_123",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const recordPendingPayment = vi.fn(async () => {});

    const res = await handlePixCheckoutRequest(
      { planId: "mensal" },
      baseCheckoutDeps({ fetchImpl: fetchMock, recordPendingPayment }),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      billingId: "pref_123",
      url: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_123",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.mercadopago.com/checkout/preferences");
    const sent = JSON.parse(String(init?.body ?? "{}")) as {
      items: Array<{ id: string; unit_price: number; currency_id: string }>;
      notification_url: string;
      metadata: { user_id: string; plan_id: string };
    };
    expect(sent.items[0]).toMatchObject({
      id: "mensal",
      unit_price: 34.9,
      currency_id: "BRL",
    });
    expect(sent.notification_url).toBe(
      "https://estudo-sistema.estudo-sistema.workers.dev/api/webhooks/mercadopago",
    );
    expect(sent.metadata).toEqual({ user_id: USER_ID, plan_id: "mensal" });
    expect(recordPendingPayment).toHaveBeenCalledTimes(1);
  });

  it("createMercadoPagoCheckout lanca erro quando provedor falha", async () => {
    const plan = PLANS.find((p) => p.id === "boost")!;
    await expect(
      createMercadoPagoCheckout({
        accessToken: TOKEN,
        plan,
        userId: USER_ID,
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
        fetchImpl: vi.fn(async () => new Response("fail", { status: 500 })) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/MercadoPago HTTP 500/);
  });

  it("fetchMercadoPagoPayment converte valor em centavos e extrai metadata", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: 555666,
          status: "approved",
          currency_id: "BRL",
          transaction_amount: 69.9,
          external_reference: `${USER_ID}:semestral:abc`,
          metadata: { user_id: USER_ID, plan_id: "semestral" },
          payer: { email: "maria@uni.br" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const info = await fetchMercadoPagoPayment({
      accessToken: TOKEN,
      paymentId: "555666",
      fetchImpl: fetchMock,
    });
    expect(info).toEqual({
      id: "555666",
      status: "approved",
      currencyId: "BRL",
      amountCents: 6990,
      externalReference: `${USER_ID}:semestral:abc`,
      userId: USER_ID,
      planId: "semestral",
      payerEmail: "maria@uni.br",
    });
  });

  it("verifica assinatura x-signature valida, rejeita invalida e valida janela ts (s e ms)", async () => {
    const header = signMpHeader("987654321", "req-1", NOW_TS, SECRET);
    expect(
      await verifyMercadoPagoSignature({
        dataId: "987654321",
        requestId: "req-1",
        signatureHeader: header,
        secret: SECRET,
        nowSeconds: NOW_SEC + 10,
      }),
    ).toBe(true);
    const msHeader = signMpHeader("987654321", "req-1", String(NOW_SEC * 1000), SECRET);
    expect(
      await verifyMercadoPagoSignature({
        dataId: "987654321",
        requestId: "req-1",
        signatureHeader: msHeader,
        secret: SECRET,
        nowSeconds: NOW_SEC + 10,
      }),
    ).toBe(true);
    expect(
      await verifyMercadoPagoSignature({
        dataId: "987654321",
        requestId: "req-1",
        signatureHeader: header,
        secret: SECRET,
        nowSeconds: NOW_SEC + 301,
      }),
    ).toBe(false);
    expect(
      await verifyMercadoPagoSignature({
        dataId: "987654321",
        requestId: "req-1",
        signatureHeader: `ts=${NOW_TS},v1=deadbeef`,
        secret: SECRET,
        nowSeconds: NOW_SEC,
      }),
    ).toBe(false);
  });

  it("rejeita webhook sem config (503), assinatura invalida (401), moeda nao-BRL (400) e valor menor (400)", async () => {
    const missing = await handleMercadoPagoWebhookRequest(
      { rawBody: "{}" },
      baseWebhookDeps({ webhookSecret: "" }),
    );
    expect(missing.status).toBe(503);

    const badSig = await handleMercadoPagoWebhookRequest(
      {
        rawBody: JSON.stringify({ type: "payment", data: { id: "987654321" } }),
        queryDataId: "987654321",
        signatureHeader: `ts=${NOW_TS},v1=bad`,
      },
      baseWebhookDeps(),
    );
    expect(badSig.status).toBe(401);

    const sig = signMpHeader("987654321", "req-2", NOW_TS, SECRET);
    const activatePlan = vi.fn(async () => true);
    const usdRes = await handleMercadoPagoWebhookRequest(
      {
        rawBody: JSON.stringify({ type: "payment", data: { id: "987654321" } }),
        queryType: "payment",
        queryDataId: "987654321",
        requestId: "req-2",
        signatureHeader: sig,
      },
      baseWebhookDeps({
        activatePlan,
        fetchPayment: vi.fn(async () => ({
          id: "987654321",
          status: "approved",
          currencyId: "USD",
          amountCents: 9999,
          externalReference: null,
          userId: USER_ID,
          planId: "mensal" as const,
        })),
      }),
    );
    expect(usdRes.status).toBe(400);
    expect(activatePlan).not.toHaveBeenCalled();

    const underpaid = await handleMercadoPagoWebhookRequest(
      {
        rawBody: JSON.stringify({ type: "payment", data: { id: "987654321" } }),
        queryType: "payment",
        queryDataId: "987654321",
        requestId: "req-2",
        signatureHeader: sig,
      },
      baseWebhookDeps({
        activatePlan,
        fetchPayment: vi.fn(async () => ({
          id: "987654321",
          status: "approved",
          currencyId: "BRL",
          amountCents: 500,
          externalReference: null,
          userId: USER_ID,
          planId: "mensal" as const,
        })),
      }),
    );
    expect(underpaid.status).toBe(400);
    expect(activatePlan).not.toHaveBeenCalled();
  });

  it("ativa plano aprovado e dispara email Resend uma unica vez (idempotente)", async () => {
    const sig = signMpHeader("987654321", "req-3", NOW_TS, SECRET);
    const sendConfirmationEmail = vi.fn(async () => ({ ok: true }));
    const activatePlan = vi
      .fn<MercadoPagoWebhookDeps["activatePlan"]>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const deps = baseWebhookDeps({ activatePlan, sendConfirmationEmail });
    const req = {
      rawBody: JSON.stringify({ type: "payment", data: { id: "987654321" } }),
      queryType: "payment",
      queryDataId: "987654321",
      requestId: "req-3",
      signatureHeader: sig,
    };

    const first = await handleMercadoPagoWebhookRequest(req, deps);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ ok: true, activated: true });
    expect(activatePlan).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "mp:987654321",
        userId: USER_ID,
        planId: "boost",
        amountCents: 1490,
        durationDays: 14,
      }),
    );
    expect(sendConfirmationEmail).toHaveBeenCalledTimes(1);

    const second = await handleMercadoPagoWebhookRequest(req, deps);
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ ok: true, activated: false });
    expect(sendConfirmationEmail).toHaveBeenCalledTimes(1);
  });
});
