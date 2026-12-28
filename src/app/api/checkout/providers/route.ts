import { NextResponse } from "next/server";
import { getEnvFlags } from "@/config/env";

export async function GET() {
  const flags = getEnvFlags();
  return NextResponse.json({
    pix: flags.hasMercadoPago && flags.hasMercadoPagoWebhookSecret && flags.hasSupabaseAdmin,
    stripe: flags.hasStripe && flags.hasStripeWebhookSecret && flags.hasSupabaseAdmin,
    polar: flags.hasPolar && flags.hasPolarWebhookSecret && flags.hasSupabaseAdmin,
  });
}
