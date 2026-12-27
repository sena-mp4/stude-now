# stude.now — Aplicativo Universitário de Estudo

O **stude.now** transforma PDFs, fotos de caderno, anotações e áudios curtos em questões de múltipla escolha com revisão espaçada (`ts-fsrs`), nota imediata e exportação para Anki.

## Modo demonstração (sem chaves)

O app funciona localmente sem credenciais externas:
- Tela inicial (`/`) direta na caixa de envio de material (`Nota`, `PDF`, `Foto`, `Áudio`) com entrega em duas ondas.
- Aba `Estudar` (`/estudar`) agregando materiais enviados, questões geradas, revisão FSRS, fila de erros, anel de prontidão, turmas (`/t/[share_slug]`) e exportação CSV para Anki.
- Banco demonstrativo local (incluindo LaTeX via KaTeX) com `source_excerpt` literal.
- Persistência em `localStorage` (`caderno:v1`), sequência diária com 1 escudo mensal e exclusão local LGPD.

## Variáveis de ambiente

Copie `.env.example` para `.env.local` (nunca commite valores reais):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (padrão `gemini-3.5-flash-lite`)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK`, `VAPID_SUBJECT`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `ABACATEPAY_API_KEY`, `ABACATEPAY_WEBHOOK_SECRET`
- `NEXT_PUBLIC_APP_URL`

## Banco Supabase

Aplique as migrations em [supabase/migrations/](supabase/migrations/) (`0001_init.sql` e `0002_materials_payments.sql`) no projeto Supabase. Elas definem `profiles`, `classes`, `class_members`, `question_caches`, `generation_leases`, `materials`, `questions`, `push_subscriptions` e `payment_events` com Row Level Security (RLS) e funções atômicas server-side.

## Comandos

```bash
npm run dev        # Servidor local vinext (Vite)
npm run typecheck  # TypeScript (tsc --noEmit)
npm test           # Testes unitários + RLS em PGlite (Vitest)
npm run build      # Build de produção vinext/Cloudflare
npm run test:e2e   # Testes E2E Chromium (Playwright)
```

## Deploy

Configure os segredos via `wrangler secret put` para o Worker principal (`wrangler.jsonc`) e para o Cron (`workers/cron/wrangler.jsonc`, agenda `0 9 */3 * *`). Em seguida, rode `npm run build` e `npm run deploy`, e publique o Cron em `workers/cron/` com `npx wrangler deploy`.
