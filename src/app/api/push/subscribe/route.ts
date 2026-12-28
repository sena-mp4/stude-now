import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/services/supabase-server";

const PushSubSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine(
      (u) => {
        try {
          return new URL(u).protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "Endpoint deve usar HTTPS." },
    ),
  p256dh: z.string().min(10).max(512),
  auth: z.string().min(6).max(256),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = PushSubSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Inscrição Web Push inválida." }, { status: 400 });
  }

  const supabase = await getSupabaseServer();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase não configurado neste ambiente." },
      { status: 503 },
    );
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userData.user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    return NextResponse.json({ error: "Falha ao registrar inscrição." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
