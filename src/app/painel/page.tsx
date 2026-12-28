import { redirect } from "next/navigation";

interface PainelRedirectProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function PainelRedirectPage({ searchParams }: PainelRedirectProps) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string") qs.set(k, v);
    else if (Array.isArray(v)) v.forEach((item) => qs.append(k, item));
  }
  const suffix = qs.toString();
  redirect(suffix ? `/estudar?${suffix}` : "/estudar");
}
