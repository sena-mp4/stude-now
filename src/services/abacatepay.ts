import { z } from "zod";
import { PLANS, type PlanConfig } from "@/config/plans";

export const PLAN_IDS = ["boost", "mensal", "semestral", "turma", "anual"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

const MS_PER_DAY = 86_400_000;
const ABACATEPAY_BILLING_URL = "https://api.abacatepay.com/v1/billing/create";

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

const MetadataSchema = z
  .object({
    userId: z.string().uuid().optional(),
    planId: z.enum(PLAN_IDS).optional(),
  })
  .passthrough();

const CustomerSchema = z
  .object({
    email: z.string().email().optional(),
    metadata: z
      .object({
        email: z.string().email().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const BillingEntitySchema = z
  .object({
    id: z.string().min(1).optional(),
    externalId: z.string().min(1).optional(),
    amount: z.number().int().nonnegative().optional(),
    paidAmount: z.number().int().nonnegative().optional(),
    status: z.string().optional(),
    metadata: MetadataSchema.optional(),
    customer: CustomerSchema.optional(),
  })
  .passthrough();

export const AbacatePayWebhookSchema = z.object({
  event: z.enum(["billing.paid", "pix.paid"]),
  devMode: z.boolean().optional(),
  data: z
    .object({
      id: z.string().min(1).optional(),
      externalId: z.string().min(1).optional(),
      amount: z.number().int().nonnegative().optional(),
      paidAmount: z.number().int().nonnegative().optional(),
      status: z.string().optional(),
      metadata: MetadataSchema.optional(),
      customer: CustomerSchema.optional(),
      billing: BillingEntitySchema.optional(),
      pixQrCode: BillingEntitySchema.optional(),
      payment: z
        .object({
          amount: z.number().int().nonnegative().optional(),
        })
        .passthrough()
        .optional(),
    })
    .passthrough(),
});

const WebhookEnvelopeSchema = z.object({
  event: z.string().min(1),
  data: z.record(z.string(), z.unknown()),
});

const AbacatePayApiResponseSchema = z.object({
  error: z.unknown().nullable().optional(),
  data: z
    .object({
      id: z.string().min(1),
      url: z.string().url(),
      amount: z.number().int().optional(),
    })
    .nullable()
    .optional(),
});

export interface AbacatePayCustomerInput {
  name?: string;
  cellphone?: string;
  email?: string;
  taxId?: string;
}

export interface CreateAbacatePayPixChargeInput {
  apiKey: string;
  plan: PlanConfig;
  userId: string;
  userEmail?: string | null;
  returnUrl: string;
  completionUrl: string;
  customer?: AbacatePayCustomerInput;
  fetchImpl?: typeof fetch;
}

export interface AbacatePayChargeResult {
  billingId: string;
  url: string;
  amountCents: number;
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

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function verifyAbacatePaySignature(input: {
  rawBody: string;
  signatureHeader?: string | null;
  querySecret?: string | null;
  secret: string;
}): Promise<boolean> {
  if (!input.secret) return false;

  const signature = input.signatureHeader?.trim();
  if (signature) {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(input.secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const mac = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, encoder.encode(input.rawBody)),
    );
    const expectedHex = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
    const expectedB64 = bytesToBase64(mac);
    const candidate = signature.replace(/^sha256=/i, "").trim();

    const hexMatch = constantTimeEqual(
      encoder.encode(candidate.toLowerCase()),
      encoder.encode(expectedHex),
    );
    const b64Match = constantTimeEqual(
      encoder.encode(candidate),
      encoder.encode(expectedB64),
    );
    return hexMatch || b64Match;
  }

  const querySecret = input.querySecret ?? "";
  if (querySecret.length > 0) {
    return constantTimeEqual(encoder.encode(querySecret), encoder.encode(input.secret));
  }

  return false;
}

export async function createAbacatePayPixCharge(
  input: CreateAbacatePayPixChargeInput,
): Promise<AbacatePayChargeResult> {
  const fetchFn = input.fetchImpl ?? fetch;

  const payload: Record<string, unknown> = {
    frequency: "ONE_TIME",
    methods: ["PIX"],
    products: [
      {
        externalId: input.plan.id,
        name: `stude.now ${input.plan.name}`,
        quantity: 1,
        price: input.plan.priceCents,
      },
    ],
    returnUrl: input.returnUrl,
    completionUrl: input.completionUrl,
    metadata: {
      userId: input.userId,
      planId: input.plan.id,
    },
  };

  if (input.customer) {
    const email = input.customer.email ?? input.userEmail ?? undefined;
    const customerPayload: Record<string, string> = {};
    if (input.customer.name) customerPayload.name = input.customer.name;
    if (input.customer.cellphone) customerPayload.cellphone = input.customer.cellphone;
    if (email) customerPayload.email = email;
    if (input.customer.taxId) customerPayload.taxId = input.customer.taxId;
    if (Object.keys(customerPayload).length > 0) {
      payload.customer = customerPayload;
    }
  }

  const response = await fetchFn(ABACATEPAY_BILLING_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`AbacatePay HTTP ${response.status}`);
  }

  const json: unknown = await response.json();
  const parsed = AbacatePayApiResponseSchema.safeParse(json);
  if (!parsed.success || !parsed.data.data) {
    throw new Error("Resposta inválida do provedor de pagamento.");
  }

  return {
    billingId: parsed.data.data.id,
    url: parsed.data.data.url,
    amountCents: parsed.data.data.amount ?? input.plan.priceCents,
  };
}

export interface PixCheckoutDeps {
  hasAbacatePay: boolean;
  apiKey: string;
  appUrl: string;
  getUser: () => Promise<{ id: string; email?: string | null } | null>;
  createCharge?: (input: CreateAbacatePayPixChargeInput) => Promise<AbacatePayChargeResult>;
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

  if (!deps.hasAbacatePay || !deps.apiKey) {
    return {
      status: 503,
      body: { error: "Pagamento via Pix ainda não configurado no servidor." },
    };
  }

  const user = await deps.getUser();
  if (!user) {
    return {
      status: 401,
      body: { error: "Entre com Google para assinar um plano." },
    };
  }

  const baseUrl = deps.appUrl.replace(/\/+$/, "");
  const returnUrl = `${baseUrl}/conta?checkout=cancelado`;
  const completionUrl = `${baseUrl}/conta?checkout=pago&plan=${plan.id}`;

  let charge: AbacatePayChargeResult;
  try {
    const createFn = deps.createCharge ?? createAbacatePayPixCharge;
    charge = await createFn({
      apiKey: deps.apiKey,
      plan,
      userId: user.id,
      userEmail: user.email,
      returnUrl,
      completionUrl,
      customer: parsed.data.customer,
      fetchImpl: deps.fetchImpl,
    });
  } catch {
    return {
      status: 502,
      body: { error: "Não foi possível gerar a cobrança Pix agora. Tente novamente." },
    };
  }

  await deps.recordPendingPayment({
    externalId: charge.billingId,
    userId: user.id,
    planId: plan.id,
    amountCents: plan.priceCents,
    rawPayload: {
      event: "billing.created",
      status: "PENDING",
      billingId: charge.billingId,
    },
  });

  return {
    status: 200,
    body: {
      ok: true,
      billingId: charge.billingId,
      url: charge.url,
    },
  };
}

export interface AbacatePayWebhookInput {
  rawBody: string;
  signatureHeader?: string | null;
  querySecret?: string | null;
}

export interface AbacatePayWebhookDeps {
  webhookSecret: string;
  appUrl: string;
  findPendingPayment: (externalId: string) => Promise<{ userId: string; planId: PlanId } | null>;
  activatePlan: (input: {
    externalId: string;
    userId: string;
    planId: PlanId;
    amountCents: number;
    durationDays: number;
    rawPayload: { event: string; status: string; billingId: string };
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

export async function handleAbacatePayWebhookRequest(
  input: AbacatePayWebhookInput,
  deps: AbacatePayWebhookDeps,
): Promise<HandlerResponse> {
  if (!deps.webhookSecret) {
    return {
      status: 503,
      body: { error: "Webhook do AbacatePay não configurado." },
    };
  }

  const signatureOk = await verifyAbacatePaySignature({
    rawBody: input.rawBody,
    signatureHeader: input.signatureHeader,
    querySecret: input.querySecret,
    secret: deps.webhookSecret,
  });

  if (!signatureOk) {
    return {
      status: 401,
      body: { error: "Assinatura do webhook inválida." },
    };
  }

  let json: unknown;
  try {
    json = JSON.parse(input.rawBody);
  } catch {
    return {
      status: 400,
      body: { error: "JSON inválido." },
    };
  }

  const envelope = WebhookEnvelopeSchema.safeParse(json);
  if (!envelope.success) {
    return {
      status: 400,
      body: { error: "Payload de webhook inválido." },
    };
  }

  if (envelope.data.event !== "billing.paid" && envelope.data.event !== "pix.paid") {
    return {
      status: 200,
      body: { ok: true, activated: false, ignored: true },
    };
  }

  const parsed = AbacatePayWebhookSchema.safeParse(json);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: "Payload de pagamento inválido.",
        issues: parsed.error.issues.map((i) => i.message),
      },
    };
  }

  const { event, data } = parsed.data;
  const entity = data.billing ?? data.pixQrCode;
  const externalId = entity?.id ?? data.id ?? entity?.externalId ?? data.externalId;
  const amountCents =
    data.payment?.amount ??
    entity?.paidAmount ??
    entity?.amount ??
    data.paidAmount ??
    data.amount;

  if (!externalId || typeof amountCents !== "number") {
    return {
      status: 400,
      body: { error: "Identificador ou valor da cobrança ausente." },
    };
  }

  let userId = entity?.metadata?.userId ?? data.metadata?.userId;
  let planId = entity?.metadata?.planId ?? data.metadata?.planId;

  if (!userId || !planId) {
    const pending = await deps.findPendingPayment(externalId);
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

  if (amountCents < plan.priceCents) {
    return {
      status: 400,
      body: { error: "Valor pago menor que o valor do plano." },
    };
  }

  const status = entity?.status ?? data.status ?? "PAID";
  const activated = await deps.activatePlan({
    externalId,
    userId,
    planId: plan.id,
    amountCents,
    durationDays: plan.durationDays,
    rawPayload: {
      event,
      status,
      billingId: externalId,
    },
  });

  if (activated) {
    try {
      const customerEmail =
        entity?.customer?.metadata?.email ??
        entity?.customer?.email ??
        data.customer?.metadata?.email ??
        data.customer?.email;
      const to = customerEmail || (await deps.getUserEmailById(userId));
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
