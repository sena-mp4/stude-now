import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSupabaseServer } from "@/services/supabase-server";

export async function POST() {
  const supabase = await getSupabaseServer();
  const admin = getSupabaseAdmin();
  if (!supabase || !admin) {
    return NextResponse.json({ ok: true, mode: "demo" });
  }

  const { data: userData, error: authError } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (authError || !userId) {
    return NextResponse.json({ error: "Usuário não autenticado." }, { status: 401 });
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json({ error: "Não foi possível excluir a conta." }, { status: 500 });
  }

  await supabase.auth.signOut().catch(() => {});

  return NextResponse.json({ ok: true });
}
