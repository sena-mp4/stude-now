import { getAreaConfig } from "@/config/areas";
import { getEnvFlags } from "@/config/env";
import { getSupabaseAdmin } from "@/services/supabase-server";
import { AppShell } from "@/ui/AppShell";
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
    <AppShell>
      <div className="mx-auto max-w-lg py-4">
        <ClassJoinClient shareSlug={shareSlug} serverClass={serverClass} appUrl={appUrl} />
      </div>
    </AppShell>
  );
}
