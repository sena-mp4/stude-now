import { NextResponse } from "next/server";
import { getEnvFlags, readEnv } from "@/config/env";
import { sendPaymentConfirmedEmail } from "@/services/email";
import { handlePolarWebhookRequest } from "@/services/global-checkout";
import type { PlanId } from "@/services/mercadopago";
import { getSupabaseAdmin } from "@/services/supabase-server";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookId = request.headers.get("webhook-id");
  const webhookTimestamp = request.headers.get("webhook-timestamp");
  const webhookSignature = request.headers.get("webhook-signature");
  const flags = getEnvFlags();
  const webhookSecret = readEnv("POLAR_WEBHOOK_SECRET");

  try {
    const result = await handlePolarWebhookRequest(
      {
        rawBody,
        webhookId,
        webhookTimestamp,
        webhookSignature,
      },
      {
        webhookSecret,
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
      { error: "Erro interno ao processar webhook Polar." },
      { status: 500 },
    );
  }
}
