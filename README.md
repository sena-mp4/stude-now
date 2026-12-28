# stude.now (`estudo-sistema`)

`stude.now` turns class notes, PDFs, notebook photos, and short audio clips into multiple-choice active recall quizzes with `ts-fsrs` spaced repetition, instant grading, and Anki export. It runs on Cloudflare Workers using `vinext` and works offline-first in local storage before an account is ever created.

Live app: [estudo-sistema.estudo-sistema.workers.dev](https://estudo-sistema.estudo-sistema.workers.dev)

## Product and UX Design

- **Direct capture in 5 seconds:** Opening `/` lands straight on `CaptureBox` (`Nota`, `PDF`, `Foto`, `Áudio`) with a compact value summary and no pre-gate area picker. Navigation stays limited to three tabs (`Início`, `Estudar`, `Conta`) plus a single optional onboarding modal.
- **Brand identity (`Brio`):** Tactile card feedback, `Nunito Variable`, `Newsreader Variable`, and `JetBrains Mono Variable` typography, procedural Web Audio sound effects (`src/services/sfx.ts`), and the geometric stationery mascot `Brio` (`src/ui/MascotCompanion.tsx`). All copy, audio, and SVG assets are original.
- **2+8 active recall & FSRS:** `/api/generate` sends a first wave of 2 questions quickly while generating the remaining 8 in a second wave (`gemini-3.5-flash-lite` or the local demo bank when no API key is configured). Output is validated against strict Zod schemas, includes literal `source_excerpt` citations and KaTeX math rendering, and feeds `ts-fsrs` review scheduling, an error queue, a readiness ring, and shared class links at `/t/[share_slug]`.
- **10-language i18n:** Full UI, paywall, onboarding, and legal translations across `pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, and `hi` (`src/i18n/locales/`).

## Legal, LGPD, and Privacy Controls

- **Public legal pages:** `/privacidade` and `/termos` return HTTP 200 in all 10 languages, suppress the auto-opening onboarding modal, and are linked from both the main footer and `/conta`.
- **Compliance scope:** Covers Brazilian LGPD (Lei nº 13.709/2018), Marco Civil da Internet (Lei nº 12.965/2014), CDC consumer and 7-day refund rules (Lei nº 8.078/1990), and Google API Services User Data Policy (Limited Use) for Google OAuth sign-in.
- **Account controls (`/conta`):** Includes consent/storage disclosures, Anki CSV flashcard export, full JSON data portability export (`studenow-dados-lgpd.json`), and safe account deletion via `/api/account/delete` (server deletion completes before local state is wiped).
- **Clinical data boundary:** Users are warned in `CaptureBox`, `/conta`, `/privacidade`, and `/termos` not to upload real patient records or identifiable third-party personal data.

## Payment Architecture

Checkouts issue one-time prepaid extensions to `plan_ends_at` with no automatic recurring renewal and a 7-day refund window via `oi@stude.now`:

- **Brazil (Pix):** Mercado Pago checkout and signed webhook verification (`/api/checkout/pix`, `/api/webhooks/mercadopago`).
- **Global (USD/Card):** Stripe and Polar.sh checkout with verified webhooks (`/api/checkout/global`, `/api/webhooks/stripe`, `/api/webhooks/polar`).
- **Ascending plan ladder (`src/config/plans.ts`):** `boost` (14 days, R$ 14,90 / $3.90) -> `mensal` (30 days, R$ 24,90 / $6.90) -> `semestral` (180 days, R$ 69,90 / $19.90) -> `turma` (30 days, up to 50 students, R$ 99,00 / $29.90) -> `anual` (365 days, R$ 119,90 / $34.90).

## Local Setup and Demo Mode

The app runs locally with zero external API keys. Without Supabase or Gemini credentials, it stores progress in `localStorage` (`caderno:v1`), serves a built-in demo question bank, and keeps all routes testable.

```bash
npm install
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Never commit `.env.local` or real secrets. All runtime environment variables are listed in [`.env.example`](.env.example) and read in [`src/config/env.ts`](src/config/env.ts):

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **AI generation:** `GEMINI_API_KEY`, `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`)
- **Turnstile:** `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- **Web Push (VAPID):** `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK`, `VAPID_SUBJECT`
- **Transactional email (Resend):** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- **Payments:** `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_MAP_JSON`
- **Public URL:** `NEXT_PUBLIC_APP_URL` (defaults to `http://localhost:5173`)

### Supabase Schema

Apply the migrations in [`supabase/migrations/`](supabase/migrations/) (`0001_init.sql` and `0002_materials_payments.sql`) to provision `profiles`, `classes`, `class_members`, `question_caches`, `generation_leases`, `materials`, `questions`, `push_subscriptions`, and `payment_events` with Row Level Security (RLS) and server-side atomic functions.

## Marketing Pipeline (`marketing/`)

`marketing/` holds the local growth playbooks, creator setup guide, faceless `9:16` HyperFrames motion templates, and Node ESM automation scripts (`marketing/automations/`). Scripts default to `--dry-run` with zero paid API calls:

```bash
node marketing/automations/generate-carousels.mjs --dry-run
node marketing/automations/render-motion-batch.mjs --dry-run
node marketing/automations/generate-faceless-scripts.mjs --dry-run
node marketing/automations/build-content-calendar.mjs --dry-run
node marketing/motion-templates/generate-narration.mjs
```

Generated output writes to `marketing/output/`, which is git-ignored.

## Scripts and Verification

```bash
npm run typecheck    # TypeScript check (tsc --noEmit)
npm test             # Unit + PGlite RLS tests (Vitest)
npm run build        # Production build via vinext + @cloudflare/vite-plugin
npm run test:e2e     # Chromium E2E suite against wrangler dev (Playwright)
```

## Deployment (Cloudflare Workers + Cron)

1. Set server secrets on both the main Worker (`wrangler.jsonc`) and the reminder Cron Worker (`workers/cron/wrangler.jsonc`, schedule `0 9 */3 * *`) using `wrangler secret put`.
2. Build and deploy the main app:

```bash
npm run build
npm run deploy
```

3. Deploy the Cron Worker from `workers/cron/`:

```bash
cd workers/cron
npx wrangler deploy
```

## License

[MIT](LICENSE)
