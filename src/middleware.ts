import { NextResponse, type NextRequest } from "next/server";

function getExtraSupabaseOrigins(): string[] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return [];
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" && !u.hostname.endsWith(".supabase.co")) {
      return [u.origin, `wss://${u.host}`];
    }
    if (
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    ) {
      return [u.origin, `ws://${u.host}`];
    }
  } catch {
    // ignore invalid NEXT_PUBLIC_SUPABASE_URL
  }
  return [];
}

function buildContentSecurityPolicy(): string {
  const connectSources = [
    "'self'",
    "https://challenges.cloudflare.com",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    ...getExtraSupabaseOrigins(),
  ];

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' blob: mediastream:",
    "worker-src 'self' blob:",
    "frame-src 'self' https://challenges.cloudflare.com",
    `connect-src ${connectSources.join(" ")}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "camera=(self), microphone=(self), geolocation=()"],
  ["X-DNS-Prefetch-Control", "off"],
  ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
  ["Content-Security-Policy", buildContentSecurityPolicy()],
];

export function middleware(_request: NextRequest) {
  const response = NextResponse.next();
  for (const [key, value] of SECURITY_HEADERS) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
