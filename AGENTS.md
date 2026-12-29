# stude-now

## Stack
- Runtime & framework: Vite 8, Vinext (`vinext`), `@vinext/cloudflare`, Cloudflare Workers (`wrangler.jsonc`)
- UI: React 19, Tailwind CSS v4, Lucide icons, KaTeX, pdfjs-dist, Fontsource variable fonts
- Data & auth: Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PGlite (`@electric-sql/pglite` for local DB testing)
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

## Conventions
- Keep dependencies pinned with semver (`^`); never use `"latest"` in `package.json`.
- Follow `wrangler.jsonc` and `vinext` conventions for Cloudflare Workers; keep `next.config.ts` and `vite.config.ts` in sync when adding Next/Vinext options.
- Never commit `.env.local` or secrets; keep `.env.example` updated when adding env vars.
- Validate changes with `npm run typecheck`, `npm run evals`, and `npm test` before marking work complete.
- Deploy, Supabase migration/RLS, and prompt-eval playbooks live in `.agents/skills/stude-playbooks/SKILL.md`.
