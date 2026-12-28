# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability, exposed credential, or privacy bug in `stude.now` (`estudo-sistema`), send an email to **oi@stude.now** instead of opening a public GitHub issue.

Include:
- A clear description of the affected route, component, or configuration
- Steps to reproduce or a minimal proof of concept
- Any potential impact on user accounts, payment webhooks, or stored study materials

We acknowledge reports promptly and coordinate fixes before public disclosure.

## Supported Scope

Security reports cover:
- The production Cloudflare Workers web app (`src/`) and Cron worker (`workers/cron/`)
- Supabase PostgreSQL schema and Row Level Security (RLS) policies (`supabase/migrations/`)
- Authentication, account deletion (`/api/account/delete`), Turnstile validation, and payment webhook signature verification (Mercado Pago, Stripe, Polar)

## Secret Hygiene

- Keep `.env.local` and any `.env.*` files (except `.env.example`) untracked and out of Git history.
- Production secrets belong only in Cloudflare Workers secrets (`wrangler secret put`), never in `wrangler.jsonc` `vars` or client bundles.
- Public keys (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) are intentionally client-side; server-only credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`, `VAPID_PRIVATE_JWK`, `RESEND_API_KEY`, payment tokens/webhook secrets) must remain server-side only.

## Privacy and Clinical Data Boundary

`stude.now` is an educational active-recall tool, not a clinical or patient-records platform. Users must not upload real patient records, medical charts, or identifiable third-party personal data (LGPD Art. 11).

Account deletion in `/conta` invokes `/api/account/delete`, removes `auth.users` and cascading study records, and preserves only anonymized `question_caches` entries and de-linked `payment_events` (`user_id = NULL`) required for tax and legal compliance.
