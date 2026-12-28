import { NextResponse } from "next/server";
import { getEnvFlags, readEnv } from "@/config/env";
import { handlePixCheckoutRequest } from "@/services/mercadopago";
import { getSupabaseAdmin, getSupabaseServer } from "@/services/supabase-server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const flags = getEnvFlags();
  if (!flags.hasSupabaseAdmin || !flags.hasMercadoPagoWebhookSecret) {
    return NextResponse.json(
      { error: "Serviço de pagamento indisponível no momento." },
      { status: 503 },
    );
  }
  const accessToken = readEnv("MERCADOPAGO_ACCESS_TOKEN");

  let result;
  try {
    result = await handlePixCheckoutRequest(body, {
      hasMercadoPago: flags.hasMercadoPago,
      accessToken,
      appUrl: flags.appUrl,
      async getUser() {
        const supabase = await getSupabaseServer();
        if (!supabase) return null;
        const { data } = await supabase.auth.getUser();
        if (!data.user) return null;
        return { id: data.user.id, email: data.user.email };
      },
      async recordPendingPayment(input) {
        const admin = getSupabaseAdmin();
        if (!admin) {
          throw new Error("Supabase admin não configurado.");
        }
        const { error } = await admin.from("payment_events").upsert(
          {
            provider: "mercadopago",
            external_id: input.externalId,
            user_id: input.userId,
            plan_id: input.planId,
            amount_cents: input.amountCents,
            status: "pending",
            raw_payload: input.rawPayload,
          },
          { onConflict: "external_id", ignoreDuplicates: true },
        );
        if (error) {
          throw new Error(error.message);
        }
      },
    });
  } catch (err) {
    console.error("[checkout/pix] Falha interna:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Falha interna ao iniciar checkout Pix." }, { status: 500 });
  }

  return NextResponse.json(result.body, { status: result.status });
}
