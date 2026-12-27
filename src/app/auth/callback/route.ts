import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/services/supabase-server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/painel";

  if (code) {
    const supabase = await getSupabaseServer();
    if (supabase) {
      await supabase.auth.exchangeCodeForSession(code);
    }
  }

  const safePath = next.startsWith("/") ? next : "/painel";
  return NextResponse.redirect(`${origin}${safePath}`);
}
