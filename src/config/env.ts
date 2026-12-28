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
  const mpToken = readEnv("MERCADOPAGO_ACCESS_TOKEN");
  const mpWebhookSecret = readEnv("MERCADOPAGO_WEBHOOK_SECRET");
  const stripeSecret = readEnv("STRIPE_SECRET_KEY");
  const stripeWebhookSecret = readEnv("STRIPE_WEBHOOK_SECRET");
  const polarToken = readEnv("POLAR_ACCESS_TOKEN");
  const polarWebhookSecret = readEnv("POLAR_WEBHOOK_SECRET");
  const polarProductMap = readEnv("POLAR_PRODUCT_MAP_JSON");

  return {
    hasSupabase: Boolean(supabaseUrl && supabaseAnon),
    hasSupabaseAdmin: Boolean(supabaseUrl && serviceRole),
    hasGemini: Boolean(geminiKey),
    hasTurnstile: Boolean(turnstileSite && turnstileSecret),
    hasVapid: Boolean(vapidPublic && vapidPrivate),
    hasResend: Boolean(resendKey),
    resendFromEmail: readEnv("RESEND_FROM_EMAIL") || "stude.now <oi@stude.now>",
    hasMercadoPago: Boolean(mpToken),
    hasMercadoPagoWebhookSecret: Boolean(mpWebhookSecret),
    hasStripe: Boolean(stripeSecret),
    hasStripeWebhookSecret: Boolean(stripeWebhookSecret),
    hasPolar: Boolean(polarToken && polarProductMap),
    hasPolarWebhookSecret: Boolean(polarWebhookSecret),
    geminiModel: readEnv("GEMINI_MODEL") || "gemini-3.5-flash-lite",
    appUrl: readEnv("NEXT_PUBLIC_APP_URL") || "http://localhost:5173",
  };
}
