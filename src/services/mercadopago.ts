import { z } from "zod";
import { PLANS, type PlanConfig } from "@/config/plans";

export const PLAN_IDS = ["boost", "mensal", "semestral", "turma", "anual"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

const MS_PER_DAY = 86_400_000;
const MP_PREFERENCES_URL = "https://api.mercadopago.com/checkout/preferences";
const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

export const PixCheckoutBodySchema = z.object({
  planId: z.enum(PLAN_IDS),
  customer: z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      cellphone: z.string().trim().min(8).max(32).optional(),
      email: z.string().trim().email().optional(),
      taxId: z.string().trim().min(11).max(20).optional(),
    })
    .optional(),
});

const PreferenceResponseSchema = z.object({
  id: z.string().min(1),
  init_point: z.string().url(),
});

const PaymentResponseSchema = z.object({
  id: z.union([z.number().int(), z.string().min(1)]),
  status: z.string().min(1),
  currency_id: z.string().min(1),
  transaction_amount: z.number().nonnegative(),
  external_reference: z.string().nullable().optional(),
  metadata: z
    .object({
      user_id: z.string().uuid().optional(),
      userId: z.string().uuid().optional(),
      plan_id: z.enum(PLAN_IDS).optional(),
      planId: z.enum(PLAN_IDS).optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
  payer: z
    .object({
      email: z.string().email().nullable().optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
});

const WebhookBodySchema = z
  .object({
    type: z.string().optional(),
    action: z.string().optional(),
    data: z
      .object({
        id: z.union([z.string(), z.number()]).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export interface MercadoPagoChargeResult {
  billingId: string;
  externalReference: string;
  url: string;
  amountCents: number;
}

export interface MercadoPagoPaymentInfo {
  id: string;
  status: string;
  currencyId?: string;
  amountCents: number;
  externalReference: string | null;
  userId?: string;
  planId?: PlanId;
  payerEmail?: string | null;
}

export interface CreateMercadoPagoCheckoutInput {
  accessToken: string;
  plan: PlanConfig;
  userId: string;
  userEmail?: string | null;
  appUrl: string;
  customerEmail?: string;
  customerName?: string;
  idempotencyKey?: string;
  fetchImpl?: typeof fetch;
}

export interface HandlerResponse {
  status: number;
  body: Record<string, unknown>;
}

const encoder = new TextEncoder();

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0 && a.length > 0;
}

/**
 * Valida o header `x-signature` do Mercado Pago (`ts=...,v1=...`).
 * Manifesto oficial: `id:<dataId>;request-id:<requestId>;ts:<ts>;` (campos ausentes omitidos).
 */
export async function verifyMercadoPagoSignature(input: {
  dataId?: string | null;
  requestId?: string | null;
  signatureHeader?: string | null;
  secret: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): Promise<boolean> {
  if (!input.secret || !input.signatureHeader) return false;

  let ts = "";
  let v1 = "";
  for (const part of input.signatureHeader.split(",")) {
    const [rawKey, ...rest] = part.split("=");
    const key = rawKey?.trim().toLowerCase();
    const val = rest.join("=").trim();
    if (key === "ts") ts = val;
    if (key === "v1") v1 = val;
  }

  if (!ts || !v1) return false;

  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || tsNum <= 0) return false;
  const tsSec = tsNum >= 1e12 ? Math.floor(tsNum / 1000) : tsNum;
  const nowSec = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? 300;
  if (Math.abs(nowSec - tsSec) > tolerance) return false;

  const segments: string[] = [];
  const dataId = input.dataId?.trim();
  const requestId = input.requestId?.trim();
  if (dataId) segments.push(`id:${dataId.toLowerCase()}`);
  if (requestId) segments.push(`request-id:${requestId}`);
  segments.push(`ts:${ts}`);
  const manifest = `${segments.join(";")};`;

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(input.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(manifest)));
  const expectedHex = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");

  return constantTimeEqual(
    encoder.encode(v1.toLowerCase()),
    encoder.encode(expectedHex),
  );
}

function parseExternalReference(ref: string | null | undefined): {
  userId?: string;
  planId?: PlanId;
} {
  if (!ref) return {};
  const parts = ref.split(":");
  if (parts.length < 2) return {};
  const [userId, planId] = parts;
  const validUser = z.string().uuid().safeParse(userId).success ? userId : undefined;
  const validPlan = z.enum(PLAN_IDS).safeParse(planId).success ? (planId as PlanId) : undefined;
  return { userId: validUser, planId: validPlan };
}

export async function createMercadoPagoCheckout(
  input: CreateMercadoPagoCheckoutInput,
): Promise<MercadoPagoChargeResult> {
  const fetchFn = input.fetchImpl ?? fetch;
  const baseUrl = input.appUrl.replace(/\/+$/, "");
  const externalReference = `${input.userId}:${input.plan.id}:${crypto.randomUUID()}`;
  const payerEmail = input.customerEmail ?? input.userEmail ?? undefined;

  const payload: Record<string, unknown> = {
    items: [
      {
        id: input.plan.id,
        title: `stude.now ${input.plan.name}`,
        quantity: 1,
        currency_id: "BRL",
        unit_price: Number((input.plan.priceCents / 100).toFixed(2)),
      },
    ],
    external_reference: externalReference,
    metadata: {
      user_id: input.userId,
      plan_id: input.plan.id,
    },
    back_urls: {
      success: `${baseUrl}/conta?checkout=pago&plan=${input.plan.id}`,
      pending: `${baseUrl}/conta?checkout=pendente&plan=${input.plan.id}`,
      failure: `${baseUrl}/conta?checkout=cancelado`,
    },
    auto_return: "approved",
    notification_url: `${baseUrl}/api/webhooks/mercadopago`,
  };

  if (payerEmail || input.customerName) {
    payload.payer = {
      ...(payerEmail ? { email: payerEmail } : {}),
      ...(input.customerName ? { name: input.customerName } : {}),
    };
  }

  const idempotencyKey =
    input.idempotencyKey ??
    `stude:mp:${input.userId}:${input.plan.id}:${Math.floor(Date.now() / 60_000)}`;

  const response = await fetchFn(MP_PREFERENCES_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`MercadoPago HTTP ${response.status}`);
  }

  const json: unknown = await response.json();
  const parsed = PreferenceResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("Resposta inválida do Mercado Pago.");
  }

  return {
    billingId: parsed.data.id,
    externalReference,
    url: parsed.data.init_point,
    amountCents: input.plan.priceCents,
  };
}

export async function fetchMercadoPagoPayment(input: {
  accessToken: string;
  paymentId: string;
  fetchImpl?: typeof fetch;
}): Promise<MercadoPagoPaymentInfo> {
  const fetchFn = input.fetchImpl ?? fetch;
  const response = await fetchFn(
    `${MP_PAYMENTS_URL}/${encodeURIComponent(input.paymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        Accept: "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`MercadoPago payment lookup HTTP ${response.status}`);
  }

  const json: unknown = await response.json();
  const parsed = PaymentResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("Dados inválidos no pagamento retornado pelo Mercado Pago.");
  }

  const data = parsed.data;
  const fromRef = parseExternalReference(data.external_reference);
  const userId = data.metadata?.user_id ?? data.metadata?.userId ?? fromRef.userId;
  const planId = data.metadata?.plan_id ?? data.metadata?.planId ?? fromRef.planId;

  return {
    id: String(data.id),
    status: data.status,
    currencyId: data.currency_id.toUpperCase(),
    amountCents: Math.round(data.transaction_amount * 100),
    externalReference: data.external_reference ?? null,
    userId,
    planId,
    payerEmail: data.payer?.email ?? null,
  };
}

export interface PixCheckoutDeps {
  hasMercadoPago: boolean;
  accessToken: string;
  appUrl: string;
  getUser: () => Promise<{ id: string; email?: string | null } | null>;
  createCharge?: (input: CreateMercadoPagoCheckoutInput) => Promise<MercadoPagoChargeResult>;
  recordPendingPayment: (input: {
    externalId: string;
    userId: string;
    planId: PlanId;
    amountCents: number;
    rawPayload: Record<string, unknown>;
  }) => Promise<void>;
  fetchImpl?: typeof fetch;
}

export async function handlePixCheckoutRequest(
  rawBody: unknown,
  deps: PixCheckoutDeps,
): Promise<HandlerResponse> {
  const parsed = PixCheckoutBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: "Dados inválidos para checkout Pix.",
        issues: parsed.error.issues.map((i) => i.message),
      },
    };
  }

  const plan = PLANS.find((p) => p.id === parsed.data.planId && p.available);
  if (!plan) {
    return {
      status: 400,
      body: { error: "Plano indisponível no momento." },
    };
  }

  if (!deps.hasMercadoPago || !deps.accessToken) {
    return {
      status: 503,
      body: { error: "Pagamento via Mercado Pago ainda não configurado no servidor." },
    };
  }

  const user = await deps.getUser();
  if (!user) {
    return {
      status: 401,
      body: { error: "Entre com Google para assinar um plano." },
    };
  }

  let charge: MercadoPagoChargeResult;
  try {
    const createFn = deps.createCharge ?? createMercadoPagoCheckout;
    charge = await createFn({
      accessToken: deps.accessToken,
      plan,
      userId: user.id,
      userEmail: user.email,
      appUrl: deps.appUrl,
      customerEmail: parsed.data.customer?.email,
      customerName: parsed.data.customer?.name,
      fetchImpl: deps.fetchImpl,
    });
  } catch {
    return {
      status: 502,
      body: { error: "Não foi possível gerar o checkout agora. Tente novamente." },
    };
  }

  try {
    await deps.recordPendingPayment({
      externalId: charge.externalReference,
      userId: user.id,
      planId: plan.id,
      amountCents: plan.priceCents,
      rawPayload: {
        event: "preference.created",
        status: "pending",
        preferenceId: charge.billingId,
      },
    });
  } catch {
    return {
      status: 500,
      body: {
        error: "Erro interno ao registrar pagamento pendente.",
      },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      billingId: charge.billingId,
      url: charge.url,
    },
  };
}

export interface MercadoPagoWebhookInput {
  rawBody: string;
  queryType?: string | null;
  queryDataId?: string | null;
  signatureHeader?: string | null;
  requestId?: string | null;
}

export interface MercadoPagoWebhookDeps {
  webhookSecret: string;
  accessToken: string;
  appUrl: string;
  fetchPayment?: (input: {
    accessToken: string;
    paymentId: string;
  }) => Promise<MercadoPagoPaymentInfo>;
  findPendingPayment: (externalId: string) => Promise<{ userId: string; planId: PlanId } | null>;
  activatePlan: (input: {
    externalId: string;
    userId: string;
    planId: PlanId;
    amountCents: number;
    durationDays: number;
    rawPayload: { event: string; status: string; paymentId: string };
  }) => Promise<boolean>;
  getUserEmailById: (userId: string) => Promise<string | null>;
  sendConfirmationEmail: (payload: {
    to: string;
    planName: string;
    amountLabel: string;
    planEndsAtIso: string;
    appUrl: string;
  }) => Promise<unknown>;
  now?: () => Date;
}

export async function handleMercadoPagoWebhookRequest(
  input: MercadoPagoWebhookInput,
  deps: MercadoPagoWebhookDeps,
): Promise<HandlerResponse> {
  if (!deps.webhookSecret || !deps.accessToken) {
    return {
      status: 503,
      body: { error: "Webhook do Mercado Pago não configurado." },
    };
  }

  let parsedBody: z.infer<typeof WebhookBodySchema> = {};
  if (input.rawBody.trim().length > 0) {
    let json: unknown;
    try {
      json = JSON.parse(input.rawBody);
    } catch {
      return {
        status: 400,
        body: { error: "JSON inválido." },
      };
    }
    const envelope = WebhookBodySchema.safeParse(json);
    if (!envelope.success) {
      return {
        status: 400,
        body: { error: "Payload de webhook inválido." },
      };
    }
    parsedBody = envelope.data;
  }

  const rawDataId =
    input.queryDataId?.trim() ||
    (parsedBody.data?.id !== undefined ? String(parsedBody.data.id) : "");

  const nowDate = deps.now ? deps.now() : new Date();
  const signatureOk = await verifyMercadoPagoSignature({
    dataId: rawDataId || null,
    requestId: input.requestId,
    signatureHeader: input.signatureHeader,
    secret: deps.webhookSecret,
    nowSeconds: Math.floor(nowDate.getTime() / 1000),
  });

  if (!signatureOk) {
    return {
      status: 401,
      body: { error: "Assinatura do webhook inválida." },
    };
  }

  const eventType = (input.queryType || parsedBody.type || "").toLowerCase();
  const isPaymentEvent =
    eventType === "payment" || Boolean(parsedBody.action?.toLowerCase().startsWith("payment."));

  if (!isPaymentEvent) {
    return {
      status: 200,
      body: { ok: true, activated: false, ignored: true },
    };
  }

  if (!rawDataId) {
    return {
      status: 400,
      body: { error: "Identificador do pagamento ausente." },
    };
  }

  const fetchPaymentFn = deps.fetchPayment ?? fetchMercadoPagoPayment;
  let payment: MercadoPagoPaymentInfo;
  try {
    payment = await fetchPaymentFn({
      accessToken: deps.accessToken,
      paymentId: rawDataId,
    });
  } catch {
    return {
      status: 502,
      body: { error: "Não foi possível confirmar o pagamento no Mercado Pago." },
    };
  }

  if (payment.status !== "approved") {
    return {
      status: 200,
      body: { ok: true, activated: false, status: payment.status },
    };
  }

  let userId = payment.userId;
  let planId = payment.planId;

  if ((!userId || !planId) && payment.externalReference) {
    const pending = await deps.findPendingPayment(payment.externalReference);
    if (pending) {
      userId = userId ?? pending.userId;
      planId = planId ?? pending.planId;
    }
  }

  if (!userId || !planId) {
    return {
      status: 400,
      body: { error: "Não foi possível identificar usuário e plano do pagamento." },
    };
  }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    return {
      status: 400,
      body: { error: "Plano inválido." },
    };
  }

  if (payment.currencyId?.toUpperCase() !== "BRL") {
    return {
      status: 400,
      body: { error: "Moeda não suportada." },
    };
  }

  if (payment.amountCents < plan.priceCents) {
    return {
      status: 400,
      body: { error: "Valor pago menor que o valor do plano." },
    };
  }

  const externalId = `mp:${payment.id}`;
  const activated = await deps.activatePlan({
    externalId,
    userId,
    planId: plan.id,
    amountCents: payment.amountCents,
    durationDays: plan.durationDays,
    rawPayload: {
      event: eventType || "payment",
      status: payment.status,
      paymentId: payment.id,
    },
  });

  if (activated) {
    try {
      const to = payment.payerEmail || (await deps.getUserEmailById(userId));
      if (to) {
        const now = deps.now ? deps.now() : new Date();
        const planEndsAtIso = new Date(
          now.getTime() + plan.durationDays * MS_PER_DAY,
        ).toISOString();
        await deps.sendConfirmationEmail({
          to,
          planName: plan.name,
          amountLabel: plan.priceLabel,
          planEndsAtIso,
          appUrl: deps.appUrl,
        });
      }
    } catch {
      // Email is best-effort and must not fail the webhook response.
    }
  }

  return {
    status: 200,
    body: { ok: true, activated },
  };
}
