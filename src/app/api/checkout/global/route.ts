import { NextResponse } from "next/server";
import { getEnvFlags, readEnv } from "@/config/env";
import { handleGlobalCheckoutRequest } from "@/services/global-checkout";
import { getSupabaseAdmin, getSupabaseServer } from "@/services/supabase-server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const flags = getEnvFlags();
  try {
    const result = await handleGlobalCheckoutRequest(body, {
      stripeSecretKey: readEnv("STRIPE_SECRET_KEY"),
      polarAccessToken: readEnv("POLAR_ACCESS_TOKEN"),
      polarProductMapJson: readEnv("POLAR_PRODUCT_MAP_JSON"),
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
        if (!admin) return;
        const { error } = await admin.from("payment_events").upsert(
          {
            provider: input.provider,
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

    return NextResponse.json(result.body, { status: result.status });
  } catch {
    return NextResponse.json(
      { error: "Erro interno ao iniciar checkout global." },
      { status: 500 },
    );
  }
}
