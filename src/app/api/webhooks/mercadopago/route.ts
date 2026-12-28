import { NextResponse } from "next/server";
import { getEnvFlags, readEnv } from "@/config/env";
import {
  handleMercadoPagoWebhookRequest,
  type PlanId,
} from "@/services/mercadopago";
import { sendPaymentConfirmedEmail } from "@/services/email";
import { getSupabaseAdmin } from "@/services/supabase-server";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const url = new URL(request.url);
  const queryType = url.searchParams.get("type") ?? url.searchParams.get("topic");
  const queryDataId = url.searchParams.get("data.id") ?? url.searchParams.get("id");
  const signatureHeader = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");

  const flags = getEnvFlags();
  if (!flags.hasSupabaseAdmin) {
    return NextResponse.json(
      { error: "Banco administrativo não configurado." },
      { status: 503 },
    );
  }
  const webhookSecret = readEnv("MERCADOPAGO_WEBHOOK_SECRET");
  const accessToken = readEnv("MERCADOPAGO_ACCESS_TOKEN");

  try {
    const result = await handleMercadoPagoWebhookRequest(
      {
        rawBody,
        queryType,
        queryDataId,
        signatureHeader,
        requestId,
      },
      {
        webhookSecret,
        accessToken,
        appUrl: flags.appUrl,
        async findPendingPayment(externalId) {
          const admin = getSupabaseAdmin();
          if (!admin) return null;
          const { data, error } = await admin
            .from("payment_events")
            .select("user_id, plan_id")
            .eq("external_id", externalId)
            .eq("status", "pending")
            .maybeSingle();
          if (error || !data || !data.user_id) return null;
          return {
            userId: data.user_id as string,
            planId: data.plan_id as PlanId,
          };
        },
        async activatePlan(input) {
          const admin = getSupabaseAdmin();
          if (!admin) {
            throw new Error("Supabase admin não configurado.");
          }
          const { data, error } = await admin.rpc("activate_plan_from_payment", {
            p_external_id: input.externalId,
            p_user_id: input.userId,
            p_plan_id: input.planId,
            p_amount_cents: input.amountCents,
            p_duration_days: input.durationDays,
            p_raw_payload: input.rawPayload,
          });
          if (error) {
            throw new Error(error.message);
          }
          return Boolean(data);
        },
        async getUserEmailById(userId) {
          const admin = getSupabaseAdmin();
          if (!admin) return null;
          const { data, error } = await admin.auth.admin.getUserById(userId);
          if (error) return null;
          return data.user?.email ?? null;
        },
        async sendConfirmationEmail(payload) {
          return sendPaymentConfirmedEmail(payload, {
            fromEmail: flags.resendFromEmail,
          });
        },
      },
    );

    return NextResponse.json(result.body, { status: result.status });
  } catch {
    return NextResponse.json(
      { error: "Erro interno ao processar webhook." },
      { status: 500 },
    );
  }
}
