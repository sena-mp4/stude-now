import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAreaConfig } from "@/config/areas";
import { getEnvFlags } from "@/config/env";
import { getSupabaseAdmin } from "@/services/supabase-server";
import { ThemeToggle } from "@/ui/ThemeToggle";
import { ClassJoinClient } from "./ClassJoinClient";

interface ClassPageProps {
  params: Promise<{ share_slug: string }>;
}

export default async function ClassPage({ params }: ClassPageProps) {
  const { share_slug: shareSlug } = await params;
  const { appUrl } = getEnvFlags();

  let serverClass: {
    id: string;
    title: string;
    areaLabel: string;
    memberCount: number;
  } | null = null;

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: cls } = await admin
      .from("classes")
      .select("id, title, area_profile, is_public_link")
      .eq("share_slug", shareSlug)
      .eq("is_public_link", true)
      .maybeSingle();

    if (cls) {
      const { count } = await admin
        .from("class_members")
        .select("*", { count: "exact", head: true })
        .eq("class_id", cls.id);

      serverClass = {
        id: cls.id,
        title: cls.title,
        areaLabel: getAreaConfig(cls.area_profile).label,
        memberCount: count ?? 0,
      };
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md space-y-6 px-5 py-6">
      <header className="flex items-center justify-between">
        <Link
          href="/painel"
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Painel
        </Link>
        <ThemeToggle />
      </header>

      <ClassJoinClient shareSlug={shareSlug} serverClass={serverClass} appUrl={appUrl} />
    </main>
  );
}
