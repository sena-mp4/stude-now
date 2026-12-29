# stude.now

`stude.now` turns class notes, PDFs, notebook photos, and short audio clips into multiple-choice active recall quizzes with `ts-fsrs` spaced repetition, instant grading, and Anki export. It runs on Cloudflare Workers using `vinext` and stores progress offline in `localStorage` (`caderno:v1`) before an account is created.

Live app: [stude-now.estudo-sistema.workers.dev](https://stude-now.estudo-sistema.workers.dev)

## Product and UX

- Opening `/` lands directly on `CaptureBox` (`Nota`, `PDF`, `Foto`, `Áudio`). Navigation stays limited to three tabs (`Início`, `Estudar`, `Conta`), with one optional onboarding modal suppressed on `/t/`, `/privacidade`, and `/termos`.
- On `/estudar`, learners get a 7, 14, 30, or 50-day commitment track (`CommitmentTrackCard`), daily quests (`DailyQuestsCard`), search and filter chips, an error queue, a readiness ring, and shared class links at `/t/[share_slug]`. Legacy `/painel` links redirect to `/estudar`.
- Typography uses `DM Sans Variable`, `Newsreader Variable`, and `JetBrains Mono Variable` (loaded from `@fontsource-variable/*`). Sound effects use procedural Web Audio (`src/services/sfx.ts`), paired with the geometric stationery mascot `Brio` (`src/ui/MascotCompanion.tsx`). All copy, audio, and SVG assets are original.
- `/api/generate` streams a fast first wave of 2 questions while generating the remaining 8 in a second wave (`gemini-3.5-flash-lite`, or the local demo bank when no API key is set). Output is validated with Zod, includes literal `source_excerpt` citations and KaTeX math rendering, and schedules reviews with `ts-fsrs`.
- Requests go through `src/services/safe-fetch.ts` to handle offline mode, timeouts, captive portals, invalid JSON, and retries cleanly. `AppShell` shows offline and back-online toasts while keeping local progress intact.
- Full UI, paywall, onboarding, and legal copy ship 1:1 across 10 locales in `src/i18n/locales/`: `pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, and `hi`.

## Legal, LGPD, and Privacy Controls

- `/privacidade` and `/termos` return HTTP 200 in all 10 languages and are linked from both the main footer and `/conta`.
- Documents cover Brazilian LGPD (Lei nº 13.709/2018), Marco Civil da Internet (Lei nº 12.965/2014), CDC consumer and 7-day refund rules (Lei nº 8.078/1990), and Google API Services User Data Policy (Limited Use) for Google OAuth sign-in.
- `/conta` provides consent and storage disclosures, Anki CSV flashcard export, full JSON portability export (`studenow-dados-lgpd.json`), and account deletion via `/api/account/delete` (server deletion finishes before local state is cleared).
- Users are warned in `CaptureBox`, `/conta`, `/privacidade`, and `/termos` not to upload real patient records or identifiable third-party personal data.

## Payment Architecture

Checkouts issue prepaid extensions to `plan_ends_at` with no automatic renewal and a 7-day refund window via `oi@stude.now`:

- Brazil (Pix): Mercado Pago checkout and signed webhook verification (`/api/checkout/pix`, `/api/webhooks/mercadopago`).
- Global (USD/Card): Stripe and Polar.sh checkout with verified webhooks (`/api/checkout/global`, `/api/webhooks/stripe`, `/api/webhooks/polar`).
- Plan ladder (`src/config/plans.ts`):
  - `boost` (`Semana de Prova`): R$ 14,90 / $3.90 (14 days, one-time)
  - `mensal`: R$ 34,90 / $8.90 (30 days)
  - `semestral`: R$ 89,90 / $24.90 (180 days, R$ 14,98/mês)
  - `turma`: R$ 99,00 / $29.90 (30 days, up to 50 students)
  - `anual`: R$ 149,90 / $39.90 (365 days, R$ 12,49/mês)

## Local Setup and Demo Mode

The app runs locally with no external API keys. Without Supabase or Gemini credentials, it stores progress in `localStorage` (`caderno:v1`) and serves the built-in demo question bank.

```bash
npm install
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Never commit `.env.local` or secrets. Runtime environment variables are listed in [`.env.example`](.env.example) and read in [`src/config/env.ts`](src/config/env.ts):

- Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- AI generation: `GEMINI_API_KEY`, `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`)
- Turnstile: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- Web Push (VAPID): `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK`, `VAPID_SUBJECT`
- Transactional email (Resend): `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- Payments: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_MAP_JSON`
- Public URL: `NEXT_PUBLIC_APP_URL` (defaults to `http://localhost:5173`)

### Supabase Schema

Apply the migrations in [`supabase/migrations/`](supabase/migrations/) (`0001_init.sql` and `0002_materials_payments.sql`) to provision `profiles`, `classes`, `class_members`, `question_caches`, `generation_leases`, `materials`, `questions`, `push_subscriptions`, and `payment_events` with Row Level Security (RLS) and server-side atomic functions.

## Marketing Pipeline (`marketing/`)

`marketing/` contains growth playbooks, creator setup guides, faceless `9:16` HyperFrames motion templates, and Node ESM automation scripts (`marketing/automations/`). Scripts default to `--dry-run` with no paid API calls:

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
npm run typecheck      # TypeScript check (tsc --noEmit)
npm run evals          # AI prompt and contract eval suite (vitest run tests/evals)
npm test               # Unit and PGlite RLS tests (Vitest)
npm run build          # Production build via vinext + @cloudflare/vite-plugin
npm run test:e2e       # Chromium E2E suite against wrangler dev (Playwright)
npm run content:test   # Marketing content-pack tests
npm run ops:test       # Weekly ops automation tests
npm run startup:test   # Startup OS automation tests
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
