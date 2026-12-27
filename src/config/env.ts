export function readEnv(key: string): string {
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return process.env[key] as string;
  }
  return "";
}

export function getEnvFlags() {
  const supabaseUrl = readEnv("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseAnon = readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const serviceRole = readEnv("SUPABASE_SERVICE_ROLE_KEY");
  const geminiKey = readEnv("GEMINI_API_KEY");
  const turnstileSite = readEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  const turnstileSecret = readEnv("TURNSTILE_SECRET_KEY");
  const vapidPublic = readEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
  const vapidPrivate = readEnv("VAPID_PRIVATE_JWK");
  const resendKey = readEnv("RESEND_API_KEY");
  const abacateKey = readEnv("ABACATEPAY_API_KEY");
  const abacateWebhookSecret = readEnv("ABACATEPAY_WEBHOOK_SECRET");

  return {
    hasSupabase: Boolean(supabaseUrl && supabaseAnon),
    hasSupabaseAdmin: Boolean(supabaseUrl && serviceRole),
    hasGemini: Boolean(geminiKey),
    hasTurnstile: Boolean(turnstileSite && turnstileSecret),
    hasVapid: Boolean(vapidPublic && vapidPrivate),
    hasResend: Boolean(resendKey),
    resendFromEmail: readEnv("RESEND_FROM_EMAIL") || "stude.now <oi@stude.now>",
    hasAbacatePay: Boolean(abacateKey),
    hasAbacatePayWebhookSecret: Boolean(abacateWebhookSecret),
    geminiModel: readEnv("GEMINI_MODEL") || "gemini-3.5-flash-lite",
    appUrl: readEnv("NEXT_PUBLIC_APP_URL") || "http://localhost:5173",
  };
}
