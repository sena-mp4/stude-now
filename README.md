# Caderno Cobrador — Aplicativo Universitário de Estudo

Implementação das **Etapas 1, 2 e 3** (e preparação da **Etapa 4**, sem deploy automático) descritas em [specs.md](specs.md). As Etapas 5 e 6 (Bloco II: pagamentos Pix via AbacatePay, mídia paga e expansão comercial) permanecem desativadas até a validação de retenção e receita.

## Modo demonstração (sem chaves)

O app funciona localmente sem nenhuma credencial externa:
- Capa de 5 segundos (`/`) com 4 áreas (`Psicologia`, `Ciências Sociais`, `Humanas` e `Exatas`).
- Banco demonstrativo com 5 questões por área (incluindo LaTeX em Exatas) e `source_excerpt` literal.
- Agendamento FSRS-7 via `ts-fsrs` (`DefaultScheduler()`, `preview()` dinâmico e `review()` imutável).
- Persistência em `localStorage` (`caderno:v1`), streak com 1 congelamento mensal, exportação CSV para Anki e exclusão local LGPD.

## Variáveis de ambiente

Copie `.env.example` para `.env.local` (nunca commite valores reais):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (padrão `gemini-3.5-flash-lite`)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK`, `VAPID_SUBJECT`
- `NEXT_PUBLIC_APP_URL`

## Banco Supabase (Etapa 2)

Aplique a migration [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql) no projeto Supabase (SQL Editor ou CLI). Ela cria as 6 entidades (`profiles`, `classes`, `class_members`, `question_caches`, `questions`, `push_subscriptions`), ativa RLS, bloqueia `question_caches` para clientes, cria o trigger de Trial Reverso (17 dias) e define a função atômica `consume_credit()`.

## Comandos

```bash
npm run dev        # Servidor local vinext (Vite)
npm run typecheck  # TypeScript (tsc --noEmit)
npm test           # Testes unitários + RLS em PGlite (Vitest)
npm run build      # Build de produção vinext/Cloudflare
npm run test:e2e   # Testes E2E Chromium (Playwright)
```

## Deploy manual (Etapa 4 — Bloco I)

Quando quiser publicar na Cloudflare Workers (conta gratuita):
1. Configure os segredos via `wrangler secret put` para o Worker principal (`wrangler.jsonc`) e para o Cron (`workers/cron/wrangler.jsonc`, agenda `0 9 */3 * *`).
2. Rode `npm run build` e depois `npm run deploy`.
3. Publique o Cron separado dentro de `workers/cron/` com `npx wrangler deploy`.
