import type { Metadata } from "next";
import { getEnvFlags } from "@/config/env";
import { getSupabaseAdmin } from "@/services/supabase-server";
import { AppShell } from "@/ui/AppShell";
import { ClassJoinClient } from "./ClassJoinClient";

interface ClassPageProps {
  params: Promise<{ share_slug: string }>;
}

export async function generateMetadata({ params }: ClassPageProps): Promise<Metadata> {
  const { share_slug: shareSlug } = await params;
  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: cls } = await admin
      .from("classes")
      .select("title")
      .eq("share_slug", shareSlug)
      .eq("is_public_link", true)
      .maybeSingle();
    if (cls?.title) {
      return {
        title: `${cls.title} — stude.now`,
        description: `Entre na turma ${cls.title} no stude.now e revise com questões rápidas.`,
      };
    }
  }
  return {
    title: "Turma — stude.now",
    description: "Entre na turma no stude.now e revise com questões rápidas.",
  };
}

export default async function ClassPage({ params }: ClassPageProps) {
  const { share_slug: shareSlug } = await params;
  const { appUrl } = getEnvFlags();

  let serverClass: {
    id: string;
    title: string;
    memberCount: number;
  } | null = null;

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: cls, error: clsError } = await admin
      .from("classes")
      .select("id, title, is_public_link")
      .eq("share_slug", shareSlug)
      .eq("is_public_link", true)
      .maybeSingle();

    if (clsError) {
      console.error("[class-page] Erro ao consultar turma:", clsError.message);
    } else if (cls) {
      const { count } = await admin
        .from("class_members")
        .select("*", { count: "exact", head: true })
        .eq("class_id", cls.id);

      serverClass = {
        id: cls.id,
        title: cls.title,
        memberCount: count ?? 0,
      };
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-lg py-4">
        <ClassJoinClient shareSlug={shareSlug} serverClass={serverClass} appUrl={appUrl} />
      </div>
    </AppShell>
  );
}
