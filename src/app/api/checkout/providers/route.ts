import { NextResponse } from "next/server";
import { getEnvFlags } from "@/config/env";

export async function GET() {
  const flags = getEnvFlags();
  return NextResponse.json({
    pix: flags.hasMercadoPago,
    stripe: flags.hasStripe,
    polar: flags.hasPolar,
  });
}
