import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, getSupabaseServer } from "@/services/supabase-server";

const JoinSchema = z.object({
  shareSlug: z.string().trim().min(2).max(80),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = JoinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Slug de turma inválido." }, { status: 400 });
  }

  const supabase = await getSupabaseServer();
  const admin = getSupabaseAdmin();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Turmas online indisponíveis no modo demonstração." },
      { status: 503 },
    );
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "Faça login com Google para entrar na turma." }, { status: 401 });
  }

  const { data: cls, error: clsError } = await admin
    .from("classes")
    .select("id, is_public_link")
    .eq("share_slug", parsed.data.shareSlug)
    .eq("is_public_link", true)
    .maybeSingle();

  if (clsError) {
    return NextResponse.json({ error: "Erro ao consultar turma." }, { status: 500 });
  }

  if (!cls) {
    return NextResponse.json({ error: "Turma não encontrada." }, { status: 404 });
  }

  const { error } = await supabase.from("class_members").upsert(
    {
      class_id: cls.id,
      user_id: userData.user.id,
    },
    { onConflict: "class_id,user_id", ignoreDuplicates: true },
  );

  if (error) {
    return NextResponse.json({ error: "Não foi possível entrar na turma." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "Você entrou na turma." });
}
