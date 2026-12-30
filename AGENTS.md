# AGENTS.md — stude-now

Local-first active recall study app with `ts-fsrs` spaced repetition, 10-language i18n, and Cloudflare Workers edge runtime.

## Stack
- Runtime & framework: Vite 8, Vinext (`vinext`), `@vinext/cloudflare`, Cloudflare Workers (`wrangler.jsonc`)
- UI: React 19, Tailwind CSS v4, Lucide icons, KaTeX, `pdfjs-dist`, Fontsource variable fonts
- Data & auth: Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PGlite (`@electric-sql/pglite` for local DB tests)
- Domain: `ts-fsrs`, `zod` v4, `@pushforge/builder`
- Testing: Vitest 5 (unit/integration), Playwright (E2E)

## Commands
- `npm run dev` — local Vite dev server
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest run
- `npm run evals` — AI prompt & contract eval suite (`vitest run tests/evals`)
- `npm run build` — production Vite build
- `npm run start` — local Worker via `wrangler dev --config dist/server/wrangler.json`
- `npm run test:e2e` — Playwright E2E tests
- `npm run deploy` — deploy via `vinext-cloudflare deploy`

## Module Boundaries
- `src/`: Next/Vinext app routes, UI components, i18n locales (`src/i18n/locales/`), services (`safe-fetch.ts`, `sfx.ts`), and plan config (`src/config/plans.ts`).
- `workers/`: Cloudflare Workers entrypoints and edge helpers.
- `supabase/`: database migrations, RLS policies, and local config.
- `tests/`: unit, integration, contract evals (`tests/evals`), and E2E specs.
- `automations/` & `research/`: standalone operational scripts and `node --test` checks.
- `.agents/skills/stude-playbooks/SKILL.md`: deploy, Supabase migration/RLS, and prompt-eval playbooks.

## Critical Invariants
- Keep progress local-first in `localStorage` (`caderno:v1`) and usable without external API keys (demo question bank fallback).
- Validate `/api/generate` payloads and model outputs with `zod` v4; keep literal `source_excerpt` citations and KaTeX rendering intact.
- Preserve 1:1 parity across all 10 locales (`pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`), including `/privacidade` and `/termos`.
- Keep payments prepaid with signed webhook verification (Mercado Pago, Stripe, Polar) and no auto-renewal.
- Keep route requests resilient via `src/services/safe-fetch.ts` (offline, timeout, retry handling).

## Conventions & Safety
- Pin dependencies with semver (`^`); never use `"latest"` in `package.json`.
- Keep `next.config.ts`, `vite.config.ts`, and `wrangler.jsonc` in sync when changing runtime/Vinext options.
- Never commit `.env.local`, keys, or secrets; update `.env.example` when adding env vars.
- Do not store or process real patient records or identifiable third-party PII.
- Validate edits with `npm run typecheck`, `npm run evals`, and `npm test` before marking work complete.
- Never run `git push --force`.
