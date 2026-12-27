import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import {
  createAbacatePayPixCharge,
  handleAbacatePayWebhookRequest,
  handlePixCheckoutRequest,
  verifyAbacatePaySignature,
  type AbacatePayWebhookDeps,
  type PixCheckoutDeps,
} from "@/services/abacatepay";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const SECRET = "abacate_wh_secret_test";

function signHmacHex(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

function signHmacBase64(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
}

function baseCheckoutDeps(overrides?: Partial<PixCheckoutDeps>): PixCheckoutDeps {
  return {
    hasAbacatePay: true,
    apiKey: "abacate_live_key",
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    getUser: vi.fn(async () => ({ id: USER_ID, email: "aluno@faculdade.edu.br" })),
    recordPendingPayment: vi.fn(async () => {}),
    ...overrides,
  };
}

function baseWebhookDeps(overrides?: Partial<AbacatePayWebhookDeps>): AbacatePayWebhookDeps {
  return {
    webhookSecret: SECRET,
    appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
    findPendingPayment: vi.fn(async () => null),
    activatePlan: vi.fn(async () => true),
    getUserEmailById: vi.fn(async () => "aluno@faculdade.edu.br"),
    sendConfirmationEmail: vi.fn(async () => ({ ok: true, mode: "live" })),
    now: () => new Date("2026-12-27T12:00:00Z"),
    ...overrides,
  };
}

describe("AbacatePay Pix checkout & webhook", () => {
  it("valida checkout Pix: 400 payload invalido, 503 sem API key, 401 nao autenticado", async () => {
    const invalid = await handlePixCheckoutRequest({ planId: "inexistente" }, baseCheckoutDeps());
    expect(invalid.status).toBe(400);

    const noKey = await handlePixCheckoutRequest(
      { planId: "mensal" },
      baseCheckoutDeps({ hasAbacatePay: false, apiKey: "" }),
    );
    expect(noKey.status).toBe(503);

    const unauth = await handlePixCheckoutRequest(
      { planId: "mensal" },
      baseCheckoutDeps({ getUser: vi.fn(async () => null) }),
    );
    expect(unauth.status).toBe(401);
  });

  it("cria cobranca Pix via AbacatePay REST e registra pagamento pending", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          data: {
            id: "bill_abc123",
            url: "https://app.abacatepay.com/pay/bill_abc123",
            amount: 2490,
          },
          error: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const recordPendingPayment = vi.fn(async () => {});

    const res = await handlePixCheckoutRequest(
      {
        planId: "mensal",
        customer: { name: "Maria Silva", cellphone: "11999999999" },
      },
      baseCheckoutDeps({
        fetchImpl: fetchMock,
        recordPendingPayment,
      }),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      billingId: "bill_abc123",
      url: "https://app.abacatepay.com/pay/bill_abc123",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.abacatepay.com/v1/billing/create");
    const sent = JSON.parse(String(init?.body ?? "{}")) as {
      frequency: string;
      methods: string[];
      products: Array<{ externalId: string; name: string; price: number }>;
      metadata: { userId: string; planId: string };
      customer?: { name?: string; email?: string };
    };
    expect(sent.frequency).toBe("ONE_TIME");
    expect(sent.methods).toEqual(["PIX"]);
    expect(sent.products[0]).toMatchObject({
      externalId: "mensal",
      name: "stude.now Mensal",
      price: 2490,
    });
    expect(sent.metadata).toEqual({ userId: USER_ID, planId: "mensal" });
    expect(sent.customer?.email).toBe("aluno@faculdade.edu.br");

    expect(recordPendingPayment).toHaveBeenCalledWith({
      externalId: "bill_abc123",
      userId: USER_ID,
      planId: "mensal",
      amountCents: 2490,
      rawPayload: {
        event: "billing.created",
        status: "PENDING",
        billingId: "bill_abc123",
      },
    });
  });

  it("createAbacatePayPixCharge lanca erro quando provedor falha", async () => {
    const plan = PLANS.find((p) => p.id === "boost")!;
    await expect(
      createAbacatePayPixCharge({
        apiKey: "key",
        plan,
        userId: USER_ID,
        returnUrl: "https://stude.now/conta",
        completionUrl: "https://stude.now/conta",
        fetchImpl: vi.fn(async () => new Response("fail", { status: 500 })) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/AbacatePay HTTP 500/);
  });

  it("verifica assinatura HMAC-SHA256 (hex/base64/sha256=) e query secret", async () => {
    const rawBody = JSON.stringify({ event: "billing.paid", data: { id: "bill_1" } });
    const hex = signHmacHex(rawBody, SECRET);
    const b64 = signHmacBase64(rawBody, SECRET);

    expect(
      await verifyAbacatePaySignature({ rawBody, signatureHeader: hex, secret: SECRET }),
    ).toBe(true);
    expect(
      await verifyAbacatePaySignature({
        rawBody,
        signatureHeader: `sha256=${hex}`,
        secret: SECRET,
      }),
    ).toBe(true);
    expect(
      await verifyAbacatePaySignature({ rawBody, signatureHeader: b64, secret: SECRET }),
    ).toBe(true);
    expect(
      await verifyAbacatePaySignature({ rawBody, signatureHeader: "invalida", secret: SECRET }),
    ).toBe(false);
    expect(
      await verifyAbacatePaySignature({ rawBody, querySecret: SECRET, secret: SECRET }),
    ).toBe(true);
    expect(
      await verifyAbacatePaySignature({ rawBody, querySecret: "errado", secret: SECRET }),
    ).toBe(false);
    expect(
      await verifyAbacatePaySignature({ rawBody, querySecret: SECRET, secret: "" }),
    ).toBe(false);
  });

  it("rejeita webhook com assinatura invalida (401) ou secret ausente (503)", async () => {
    const rawBody = JSON.stringify({ event: "billing.paid", data: {} });

    const missingSecret = await handleAbacatePayWebhookRequest(
      { rawBody, signatureHeader: "abc" },
      baseWebhookDeps({ webhookSecret: "" }),
    );
    expect(missingSecret.status).toBe(503);

    const invalidSig = await handleAbacatePayWebhookRequest(
      { rawBody, signatureHeader: "deadbeef" },
      baseWebhookDeps(),
    );
    expect(invalidSig.status).toBe(401);
  });

  it("rejeita pagamento com valor menor que o plano (400)", async () => {
    const rawBody = JSON.stringify({
      event: "billing.paid",
      data: {
        id: "bill_underpaid",
        amount: 500,
        metadata: { userId: USER_ID, planId: "mensal" },
      },
    });
    const activatePlan = vi.fn(async () => true);

    const res = await handleAbacatePayWebhookRequest(
      { rawBody, signatureHeader: signHmacHex(rawBody, SECRET) },
      baseWebhookDeps({ activatePlan }),
    );

    expect(res.status).toBe(400);
    expect(activatePlan).not.toHaveBeenCalled();
  });

  it("usa fallback da linha pending quando webhook omite metadata", async () => {
    const rawBody = JSON.stringify({
      event: "pix.paid",
      data: {
        pixQrCode: {
          id: "pix_qr_999",
          amount: 1490,
          status: "PAID",
        },
      },
    });

    const findPendingPayment = vi.fn(async () => ({ userId: USER_ID, planId: "boost" as const }));
    const activatePlan = vi.fn(async () => true);
    const sendConfirmationEmail = vi.fn(async () => ({ ok: true }));

    const res = await handleAbacatePayWebhookRequest(
      { rawBody, querySecret: SECRET },
      baseWebhookDeps({ findPendingPayment, activatePlan, sendConfirmationEmail }),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, activated: true });
    expect(findPendingPayment).toHaveBeenCalledWith("pix_qr_999");
    expect(activatePlan).toHaveBeenCalledWith({
      externalId: "pix_qr_999",
      userId: USER_ID,
      planId: "boost",
      amountCents: 1490,
      durationDays: 14,
      rawPayload: {
        event: "pix.paid",
        status: "PAID",
        billingId: "pix_qr_999",
      },
    });
    expect(sendConfirmationEmail).toHaveBeenCalledTimes(1);
    expect(sendConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "aluno@faculdade.edu.br",
        planName: "Semana de Prova",
        amountLabel: "R$ 14,90",
      }),
    );
  });

  it("trata webhook duplicado de forma idempotente (200 com activated: false, sem reenviar e-mail)", async () => {
    const rawBody = JSON.stringify({
      event: "billing.paid",
      data: {
        billing: {
          id: "bill_dup",
          paidAmount: 6990,
          status: "PAID",
          metadata: { userId: USER_ID, planId: "semestral" },
        },
      },
    });

    const activatePlan = vi.fn(async () => false);
    const sendConfirmationEmail = vi.fn(async () => ({ ok: true }));

    const res = await handleAbacatePayWebhookRequest(
      { rawBody, signatureHeader: signHmacHex(rawBody, SECRET) },
      baseWebhookDeps({ activatePlan, sendConfirmationEmail }),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, activated: false });
    expect(sendConfirmationEmail).not.toHaveBeenCalled();
  });
});
