import { z } from "zod";
import { PLANS, type PlanConfig } from "@/config/plans";
import { getDictionary, isValidLocale, type Locale } from "@/i18n";
import {
  PLAN_IDS,
  type HandlerResponse,
  type PlanId,
} from "./mercadopago";

const MS_PER_DAY = 86_400_000;
const STRIPE_SESSIONS_URL = "https://api.stripe.com/v1/checkout/sessions";
const POLAR_CHECKOUTS_URL = "https://api.polar.sh/v1/checkouts/";
const DEFAULT_TOLERANCE_SEC = 300;
const encoder = new TextEncoder();

export type GlobalProvider = "stripe" | "polar";

export const GlobalCheckoutBodySchema = z.object({
  planId: z.enum(PLAN_IDS),
  provider: z.enum(["stripe", "polar"]).optional().default("stripe"),
  currency: z.enum(["usd", "brl"]).optional(),
  locale: z.string().optional(),
});

const StripeSessionResponseSchema = z.object({
  id: z.string().min(1),
  url: z.string().url(),
});

const PolarCheckoutResponseSchema = z.object({
  id: z.string().min(1),
  url: z.string().url(),
});

export interface GlobalCheckoutChargeResult {
  provider: GlobalProvider;
  billingId: string;
  externalId: string;
  url: string;
  amountCents: number;
  currency: "usd" | "brl";
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0 && a.length > 0;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.trim();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function parsePolarProductMap(
  rawJson: string | undefined | null,
): Partial<Record<PlanId, string>> {
  if (!rawJson || !rawJson.trim()) return {};
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Partial<Record<PlanId, string>> = {};
    for (const id of PLAN_IDS) {
      const val = parsed[id];
      if (typeof val === "string" && val.trim().length > 0) {
        out[id] = val.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

function parseUserAndPlanFromMetadata(input: {
  metadata?: Record<string, unknown> | null;
  clientReferenceId?: string | null;
}): { userId?: string; planId?: PlanId; locale?: Locale } {
  const meta = input.metadata ?? {};
  const rawUserId =
    typeof meta.user_id === "string"
      ? meta.user_id
      : typeof meta.userId === "string"
        ? meta.userId
        : undefined;
  const rawPlanId =
    typeof meta.plan_id === "string"
      ? meta.plan_id
      : typeof meta.planId === "string"
        ? meta.planId
        : undefined;
  const rawLocale = typeof meta.locale === "string" ? meta.locale : undefined;

  let userId = z.string().uuid().safeParse(rawUserId).success ? rawUserId : undefined;
  let planId = z.enum(PLAN_IDS).safeParse(rawPlanId).success
    ? (rawPlanId as PlanId)
    : undefined;

  if ((!userId || !planId) && input.clientReferenceId) {
    const [refUser, refPlan] = input.clientReferenceId.split(":");
    if (!userId && z.string().uuid().safeParse(refUser).success) {
      userId = refUser;
    }
    if (!planId && z.enum(PLAN_IDS).safeParse(refPlan).success) {
      planId = refPlan as PlanId;
    }
  }

  return {
    userId,
    planId,
    locale: isValidLocale(rawLocale) ? rawLocale : undefined,
  };
}

export async function createStripeCheckoutSession(input: {
  secretKey: string;
  plan: PlanConfig;
  userId: string;
  userEmail?: string | null;
  appUrl: string;
  currency?: "usd" | "brl";
  locale?: Locale;
  idempotencyKey?: string;
  fetchImpl?: typeof fetch;
}): Promise<GlobalCheckoutChargeResult> {
  const fetchFn = input.fetchImpl ?? fetch;
  const baseUrl = input.appUrl.replace(/\/+$/, "");
  const currency = input.currency ?? "usd";
  const amountCents =
    currency === "brl" ? input.plan.priceCents : input.plan.usdPriceCents;
  const locale = input.locale ?? (currency === "brl" ? "pt-BR" : "en");
  const dict = getDictionary(locale);
  const localizedName = dict.account.plans[input.plan.id]?.name ?? input.plan.name;
  const idempotencyKey =
    input.idempotencyKey ??
    `stude:${input.userId}:${input.plan.id}:${currency}:${locale}:${Math.floor(Date.now() / 60_000)}`;

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("line_items[0][price_data][currency]", currency);
  params.set("line_items[0][price_data][unit_amount]", String(amountCents));
  params.set(
    "line_items[0][price_data][product_data][name]",
    `stude.now — ${localizedName}`,
  );
  params.set("line_items[0][quantity]", "1");
  params.set("client_reference_id", `${input.userId}:${input.plan.id}`);
  params.set("metadata[user_id]", input.userId);
  params.set("metadata[plan_id]", input.plan.id);
  params.set("metadata[locale]", locale);
  params.set(
    "success_url",
    `${baseUrl}/conta?checkout=pago&plan=${input.plan.id}&provider=stripe`,
  );
  params.set(
    "cancel_url",
    `${baseUrl}/conta?checkout=cancelado&provider=stripe`,
  );
  if (input.userEmail) {
    params.set("customer_email", input.userEmail);
  }

  const response = await fetchFn(STRIPE_SESSIONS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": idempotencyKey,
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe HTTP ${response.status}`);
  }

  const json: unknown = await response.json();
  const parsed = StripeSessionResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("Resposta inválida do Stripe.");
  }

  return {
    provider: "stripe",
    billingId: parsed.data.id,
    externalId: `stripe:${parsed.data.id}`,
    url: parsed.data.url,
    amountCents,
    currency,
  };
}

export async function createPolarCheckoutSession(input: {
  accessToken: string;
  productId: string;
  plan: PlanConfig;
  userId: string;
  userEmail?: string | null;
  appUrl: string;
  locale?: Locale;
  fetchImpl?: typeof fetch;
}): Promise<GlobalCheckoutChargeResult> {
  const fetchFn = input.fetchImpl ?? fetch;
  const baseUrl = input.appUrl.replace(/\/+$/, "");
  const locale = input.locale ?? "en";

  const payload: Record<string, unknown> = {
    products: [input.productId],
    success_url: `${baseUrl}/conta?checkout=pago&plan=${input.plan.id}&provider=polar`,
    metadata: {
      user_id: input.userId,
      plan_id: input.plan.id,
      locale,
    },
  };
  if (input.userEmail) {
    payload.customer_email = input.userEmail;
  }

  const response = await fetchFn(POLAR_CHECKOUTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Polar HTTP ${response.status}`);
  }

  const json: unknown = await response.json();
  const parsed = PolarCheckoutResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("Resposta inválida do Polar.");
  }

  return {
    provider: "polar",
    billingId: parsed.data.id,
    externalId: `polar:${parsed.data.id}`,
    url: parsed.data.url,
    amountCents: input.plan.usdPriceCents,
    currency: "usd",
  };
}

export interface GlobalCheckoutDeps {
  stripeSecretKey: string;
  polarAccessToken: string;
  polarProductMapJson: string;
  appUrl: string;
  countryCode?: string | null;
  getUser: () => Promise<{ id: string; email?: string | null } | null>;
  recordPendingPayment: (input: {
    provider: GlobalProvider;
    externalId: string;
    userId: string;
    planId: PlanId;
    amountCents: number;
    rawPayload: Record<string, unknown>;
  }) => Promise<void>;
  fetchImpl?: typeof fetch;
}

export async function handleGlobalCheckoutRequest(
  rawBody: unknown,
  deps: GlobalCheckoutDeps,
): Promise<HandlerResponse> {
  const parsed = GlobalCheckoutBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: "Dados inválidos para checkout global.",
        issues: parsed.error.issues.map((i) => i.message),
      },
    };
  }

  const { planId, provider, currency: requestedCurrency, locale: rawLocale } = parsed.data;
  const plan = PLANS.find((p) => p.id === planId && p.available);
  if (!plan) {
    return {
      status: 400,
      body: { error: "Plano indisponível no momento." },
    };
  }

  const locale: Locale = isValidLocale(rawLocale) ? rawLocale : "en";
  const isBrazil = deps.countryCode?.trim().toUpperCase() === "BR";
  const currency: "usd" | "brl" =
    requestedCurrency === "brl" && isBrazil ? "brl" : "usd";

  if (provider === "stripe" && !deps.stripeSecretKey) {
    return {
      status: 503,
      body: { error: "Checkout Stripe ainda não configurado no servidor." },
    };
  }

  let polarProductId: string | undefined;
  if (provider === "polar") {
    if (!deps.polarAccessToken) {
      return {
        status: 503,
        body: { error: "Checkout Polar ainda não configurado no servidor." },
      };
    }
    const productMap = parsePolarProductMap(deps.polarProductMapJson);
    polarProductId = productMap[plan.id];
    if (!polarProductId) {
      return {
        status: 503,
        body: {
          error: "Produto Polar não mapeado para este plano no servidor.",
        },
      };
    }
  }

  const user = await deps.getUser();
  if (!user) {
    return {
      status: 401,
      body: { error: "Entre com Google para assinar um plano." },
    };
  }

  let charge: GlobalCheckoutChargeResult;
  try {
    if (provider === "polar") {
      charge = await createPolarCheckoutSession({
        accessToken: deps.polarAccessToken,
        productId: polarProductId as string,
        plan,
        userId: user.id,
        userEmail: user.email,
        appUrl: deps.appUrl,
        locale,
        fetchImpl: deps.fetchImpl,
      });
    } else {
      charge = await createStripeCheckoutSession({
        secretKey: deps.stripeSecretKey,
        plan,
        userId: user.id,
        userEmail: user.email,
        appUrl: deps.appUrl,
        currency,
        locale,
        fetchImpl: deps.fetchImpl,
      });
    }
  } catch {
    return {
      status: 502,
      body: {
        error: "Não foi possível iniciar o checkout global agora. Tente novamente.",
      },
    };
  }

  try {
    await deps.recordPendingPayment({
      provider: charge.provider,
      externalId: charge.externalId,
      userId: user.id,
      planId: plan.id,
      amountCents: charge.amountCents,
      rawPayload: {
        event: `${charge.provider}.checkout.created`,
        status: "pending",
        billingId: charge.billingId,
        currency: charge.currency,
        locale,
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
      provider: charge.provider,
      billingId: charge.billingId,
      url: charge.url,
    },
  };
}

export async function verifyStripeSignature(input: {
  rawBody: string;
  signatureHeader?: string | null;
  secret: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): Promise<boolean> {
  if (!input.secret || !input.signatureHeader) return false;

  let timestamp = "";
  const signatures: string[] = [];

  for (const part of input.signatureHeader.split(",")) {
    const [rawKey, ...rest] = part.split("=");
    const key = rawKey?.trim();
    const val = rest.join("=").trim();
    if (key === "t") timestamp = val;
    if (key === "v1" && val) signatures.push(val.toLowerCase());
  }

  if (!timestamp || signatures.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || tsNum <= 0) return false;

  const nowSec = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SEC;
  if (Math.abs(nowSec - tsNum) > tolerance) return false;

  const signedPayload = `${timestamp}.${input.rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(input.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(signedPayload)),
  );
  const expectedHex = toHex(mac);
  const expectedBytes = encoder.encode(expectedHex);

  return signatures.some((sig) =>
    constantTimeEqual(encoder.encode(sig), expectedBytes),
  );
}

export async function verifyPolarSignature(input: {
  rawBody: string;
  webhookId?: string | null;
  webhookTimestamp?: string | null;
  webhookSignature?: string | null;
  secret: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): Promise<boolean> {
  if (
    !input.secret ||
    !input.webhookId ||
    !input.webhookTimestamp ||
    !input.webhookSignature
  ) {
    return false;
  }

  const tsNum = Number(input.webhookTimestamp.trim());
  if (!Number.isFinite(tsNum) || tsNum <= 0) return false;

  const nowSec = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SEC;
  if (Math.abs(nowSec - tsNum) > tolerance) return false;

  const signatures: string[] = [];
  for (const token of input.webhookSignature.trim().split(/\s+/)) {
    const [version, sig] = token.split(",");
    if (version === "v1" && sig) {
      signatures.push(sig.trim());
    }
  }
  if (signatures.length === 0) return false;

  let keyBytes: Uint8Array;
  if (input.secret.startsWith("whsec_")) {
    try {
      keyBytes = base64ToBytes(input.secret.slice(6));
    } catch {
      return false;
    }
  } else {
    keyBytes = encoder.encode(input.secret);
  }

  const signedContent = `${input.webhookId.trim()}.${input.webhookTimestamp.trim()}.${input.rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer.slice(
      keyBytes.byteOffset,
      keyBytes.byteOffset + keyBytes.byteLength,
    ) as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(signedContent)),
  );
  const expectedB64 = bytesToBase64(mac);
  const expectedBytes = encoder.encode(expectedB64);

  return signatures.some((sig) =>
    constantTimeEqual(encoder.encode(sig), expectedBytes),
  );
}

export interface GlobalWebhookDeps {
  webhookSecret: string;
  appUrl: string;
  findPendingPayment: (
    externalId: string,
  ) => Promise<{ userId: string; planId: PlanId } | null>;
  activatePlan: (input: {
    externalId: string;
    userId: string;
    planId: PlanId;
    amountCents: number;
    durationDays: number;
    rawPayload: Record<string, unknown>;
  }) => Promise<boolean>;
  getUserEmailById: (userId: string) => Promise<string | null>;
  sendConfirmationEmail: (payload: {
    to: string;
    planName: string;
    amountLabel: string;
    planEndsAtIso: string;
    appUrl: string;
    locale?: Locale;
  }) => Promise<unknown>;
  now?: () => Date;
}

const OptionalEmailSchema = z.preprocess(
  (v) => (v === "" ? null : v),
  z.string().email().nullable().optional(),
);

const StripeWebhookEventSchema = z.object({
  id: z.string().optional(),
  type: z.string().min(1),
  data: z.object({
    object: z
      .object({
        id: z.string().min(1),
        payment_status: z.string().optional(),
        currency: z.string().optional(),
        amount_total: z.number().nullable().optional(),
        client_reference_id: z.string().nullable().optional(),
        metadata: z.record(z.string(), z.unknown()).nullable().optional(),
        customer_email: OptionalEmailSchema,
        customer_details: z
          .object({
            email: OptionalEmailSchema,
          })
          .passthrough()
          .nullable()
          .optional(),
      })
      .passthrough(),
  }),
});

export async function handleStripeWebhookRequest(
  input: {
    rawBody: string;
    signatureHeader?: string | null;
  },
  deps: GlobalWebhookDeps,
): Promise<HandlerResponse> {
  if (!deps.webhookSecret) {
    return {
      status: 503,
      body: { error: "Webhook do Stripe não configurado." },
    };
  }

  const nowDate = deps.now ? deps.now() : new Date();
  const signatureOk = await verifyStripeSignature({
    rawBody: input.rawBody,
    signatureHeader: input.signatureHeader,
    secret: deps.webhookSecret,
    nowSeconds: Math.floor(nowDate.getTime() / 1000),
  });

  if (!signatureOk) {
    return {
      status: 401,
      body: { error: "Assinatura Stripe inválida." },
    };
  }

  let json: unknown;
  try {
    json = JSON.parse(input.rawBody);
  } catch {
    return { status: 400, body: { error: "JSON inválido." } };
  }

  const parsed = StripeWebhookEventSchema.safeParse(json);
  if (!parsed.success) {
    return { status: 400, body: { error: "Payload Stripe inválido." } };
  }

  const event = parsed.data;
  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return {
      status: 200,
      body: { ok: true, activated: false, ignored: true },
    };
  }

  const session = event.data.object;
  if (session.payment_status !== "paid") {
    return {
      status: 200,
      body: { ok: true, activated: false, status: session.payment_status ?? "unpaid" },
    };
  }

  const externalId = `stripe:${session.id}`;
  const extracted = parseUserAndPlanFromMetadata({
    metadata: session.metadata,
    clientReferenceId: session.client_reference_id,
  });
  let userId = extracted.userId;
  let planId = extracted.planId;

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
      body: { error: "Não foi possível identificar usuário e plano." },
    };
  }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    return { status: 400, body: { error: "Plano inválido." } };
  }

  const currency = session.currency?.toLowerCase();
  if (currency !== "usd" && currency !== "brl") {
    return { status: 400, body: { error: "Moeda não suportada." } };
  }

  const expectedCents = currency === "brl" ? plan.priceCents : plan.usdPriceCents;
  const amountTotal = session.amount_total;
  if (typeof amountTotal !== "number" || !Number.isFinite(amountTotal) || amountTotal < expectedCents) {
    return {
      status: 400,
      body: { error: "Valor pago menor que o valor do plano." },
    };
  }

  const activated = await deps.activatePlan({
    externalId,
    userId,
    planId: plan.id,
    amountCents: Math.round(amountTotal),
    durationDays: plan.durationDays,
    rawPayload: {
      event: event.type,
      provider: "stripe",
      sessionId: session.id,
      currency,
    },
  });

  if (activated) {
    try {
      const to =
        session.customer_details?.email ||
        session.customer_email ||
        (await deps.getUserEmailById(userId));
      if (to) {
        const emailLocale: Locale =
          extracted.locale ?? (currency === "brl" ? "pt-BR" : "en");
        const dict = getDictionary(emailLocale);
        const planEndsAtIso = new Date(
          nowDate.getTime() + plan.durationDays * MS_PER_DAY,
        ).toISOString();
        await deps.sendConfirmationEmail({
          to,
          planName: dict.account.plans[plan.id]?.name ?? plan.name,
          amountLabel: currency === "brl" ? plan.priceLabel : plan.usdPriceLabel,
          planEndsAtIso,
          appUrl: deps.appUrl,
          locale: emailLocale,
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

const PolarWebhookEventSchema = z.object({
  type: z.string().min(1),
  data: z
    .object({
      id: z.string().min(1),
      checkout_id: z.string().nullable().optional(),
      status: z.string().optional(),
      currency: z.string().optional(),
      amount: z.number().optional(),
      total_amount: z.number().optional(),
      metadata: z.record(z.string(), z.unknown()).nullable().optional(),
      customer_email: OptionalEmailSchema,
      customer: z
        .object({
          email: OptionalEmailSchema,
        })
        .passthrough()
        .nullable()
        .optional(),
    })
    .passthrough(),
});

export async function handlePolarWebhookRequest(
  input: {
    rawBody: string;
    webhookId?: string | null;
    webhookTimestamp?: string | null;
    webhookSignature?: string | null;
  },
  deps: GlobalWebhookDeps,
): Promise<HandlerResponse> {
  if (!deps.webhookSecret) {
    return {
      status: 503,
      body: { error: "Webhook do Polar não configurado." },
    };
  }

  const nowDate = deps.now ? deps.now() : new Date();
  const signatureOk = await verifyPolarSignature({
    rawBody: input.rawBody,
    webhookId: input.webhookId,
    webhookTimestamp: input.webhookTimestamp,
    webhookSignature: input.webhookSignature,
    secret: deps.webhookSecret,
    nowSeconds: Math.floor(nowDate.getTime() / 1000),
  });

  if (!signatureOk) {
    return {
      status: 401,
      body: { error: "Assinatura Polar inválida." },
    };
  }

  let json: unknown;
  try {
    json = JSON.parse(input.rawBody);
  } catch {
    return { status: 400, body: { error: "JSON inválido." } };
  }

  const parsed = PolarWebhookEventSchema.safeParse(json);
  if (!parsed.success) {
    return { status: 400, body: { error: "Payload Polar inválido." } };
  }

  const event = parsed.data;
  const eventType = event.type.toLowerCase();
  const data = event.data;

  if (eventType !== "order.paid" && eventType !== "checkout.updated") {
    return {
      status: 200,
      body: { ok: true, activated: false, ignored: true },
    };
  }

  if (eventType === "checkout.updated" && data.status !== "succeeded") {
    return {
      status: 200,
      body: { ok: true, activated: false, status: data.status ?? "pending" },
    };
  }

  const checkoutId = data.checkout_id || data.id;
  if (!checkoutId) {
    return { status: 400, body: { error: "Identificador de checkout ausente." } };
  }

  const externalId = `polar:${checkoutId}`;
  const extracted = parseUserAndPlanFromMetadata({ metadata: data.metadata });
  let userId = extracted.userId;
  let planId = extracted.planId;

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
      body: { error: "Não foi possível identificar usuário e plano." },
    };
  }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    return { status: 400, body: { error: "Plano inválido." } };
  }

  const currency = (data.currency ?? "usd").toLowerCase();
  if (currency !== "usd" && currency !== "brl") {
    return { status: 400, body: { error: "Moeda não suportada." } };
  }

  const expectedCents = currency === "brl" ? plan.priceCents : plan.usdPriceCents;
  const rawAmount = data.total_amount ?? data.amount;
  if (typeof rawAmount !== "number" || !Number.isFinite(rawAmount) || rawAmount < expectedCents) {
    return {
      status: 400,
      body: { error: "Valor pago menor que o valor do plano." },
    };
  }

  const activated = await deps.activatePlan({
    externalId,
    userId,
    planId: plan.id,
    amountCents: Math.round(rawAmount),
    durationDays: plan.durationDays,
    rawPayload: {
      event: event.type,
      provider: "polar",
      checkoutId,
      orderId: data.id,
      currency,
    },
  });

  if (activated) {
    try {
      const to =
        data.customer?.email ||
        data.customer_email ||
        (await deps.getUserEmailById(userId));
      if (to) {
        const emailLocale: Locale =
          extracted.locale ?? (currency === "brl" ? "pt-BR" : "en");
        const dict = getDictionary(emailLocale);
        const planEndsAtIso = new Date(
          nowDate.getTime() + plan.durationDays * MS_PER_DAY,
        ).toISOString();
        await deps.sendConfirmationEmail({
          to,
          planName: dict.account.plans[plan.id]?.name ?? plan.name,
          amountLabel: currency === "brl" ? plan.priceLabel : plan.usdPriceLabel,
          planEndsAtIso,
          appUrl: deps.appUrl,
          locale: emailLocale,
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
