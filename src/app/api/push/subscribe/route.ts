import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/services/supabase-server";

const DISALLOWED_BASE_DOMAINS = [
  "localhost",
  "local",
  "internal",
  "localdomain",
  "arpa",
  "lan",
  "home",
  "corp",
  "intranet",
  "private",
  "nip.io",
  "sslip.io",
  "xip.io",
  "localtest.me",
  "lvh.me",
  "traefik.me",
] as const;

function matchesDomainOrSubdomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function isAllowedPushEndpoint(raw: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username !== "" || parsed.password !== "") return false;
  // WHATWG URL normalizes :443 to "", so any non-empty port is non-standard.
  if (parsed.port !== "") return false;

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (!host) return false;

  // Reject all bracketed IPv6 / IP-literal hosts (covers IPv4-compatible, NAT64, 6to4, site-local, etc.)
  if (host.startsWith("[") || host.endsWith("]") || host.includes(":")) {
    return false;
  }

  // Reject all dotted-quad IPv4 literals (WHATWG URL also normalizes hex/octal/decimal IPs to dotted-quad)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return false;
  }

  // Reject single-label hosts and malformed empty labels
  const labels = host.split(".");
  if (labels.length < 2 || labels.some((label) => label.length === 0)) {
    return false;
  }

  // Reject numeric/non-domain TLDs (e.g. purely numeric hosts or pseudo-TLDs)
  const tld = labels[labels.length - 1];
  if (!/[a-z]/.test(tld)) {
    return false;
  }

  // Reject localhost, internal TLDs, and wildcard/loopback DNS domains
  for (const blocked of DISALLOWED_BASE_DOMAINS) {
    if (matchesDomainOrSubdomain(host, blocked)) {
      return false;
    }
  }

  return true;
}

const PushSubSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine(isAllowedPushEndpoint, {
      message: "Endpoint Web Push inválido ou não permitido.",
    }),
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
