# Ações Humanas — `stude.now`

**Regra de segurança:** Nenhum segredo, token ou chave privada está gravado neste repositório. Execute os comandos abaixo apenas no seu terminal ou painel local.

## Checklist Atual de Produção

1. **Upload real de PDF:** Envie 1 PDF real em [stude-now.estudo-sistema.workers.dev](https://stude-now.estudo-sistema.workers.dev), responda o lote e teste o botão **"Fazer outro lote"**.
2. **Checkout real (Pix + Stripe):** Em `/conta`, faça 1 pagamento real via Pix no plano `Semana de Prova` (`R$ 14,90`) e 1 checkout real no Stripe. Confirme compensação, extensão de `plan_ends_at` no Supabase e recebimento do webhook.
3. **Google Cloud OAuth Branding:** Preencha os 3 campos de **App Domain** (página inicial, política de privacidade `/privacidade` e termos de serviço `/termos`) na tela de consentimento OAuth do Google Cloud.
4. **Bloco II (pós-receita):** Registre/conecte o domínio próprio `stude.now` e conclua a verificação DNS (SPF, DKIM e DMARC) no Resend para tirar `oi@stude.now` de `dry-run`.

---

## Referência (já concluído em produção)

As etapas abaixo já foram executadas para o Worker `stude-now` (`0002_materials_payments.sql`, credenciais de produção do Mercado Pago e do Stripe, e segredos principais). Os comandos ficam mantidos aqui apenas como referência para futuras rotações ou novos ambientes.

### 1. Supabase — Migração `0002_materials_payments.sql`

Cria `public.materials`, colunas de e-mail/notificação em `public.profiles`, `public.payment_events` e o RPC idempotente `public.activate_plan_from_payment`.

- Painel: `https://supabase.com/dashboard/project/mmjyhdtdzzmpewzwublh/sql/new`
- Opção A (CLI):
```powershell
npx supabase login
npx supabase link --project-ref mmjyhdtdzzmpewzwublh
npx supabase db push
```
- Opção B (SQL Editor): copie e execute o conteúdo de `supabase/migrations/0002_materials_payments.sql` no SQL Editor do projeto `mmjyhdtdzzmpewzwublh`.

### 2. Cloudflare Workers — Rotação / Verificação de Segredos

```powershell
# Worker principal (raiz do repositório)
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN
npx wrangler secret put MERCADOPAGO_WEBHOOK_SECRET
npx wrangler secret put STRIPE_SECRET_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET

# Confirmar presença dos segredos (sem imprimir valores)
npx wrangler secret list

# Worker de Cron (pasta workers/cron)
Push-Location workers/cron
npx wrangler secret put RESEND_API_KEY
npx wrangler secret list
Pop-Location
```

Se `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY` ou `VAPID_PRIVATE_JWK` forem rotacionados, atualize os mesmos segredos nos respectivos Workers.

### 3. Webhooks de Pagamento (referência)

- Mercado Pago (eventos: `Pagamentos`): `https://stude-now.estudo-sistema.workers.dev/api/webhooks/mercadopago`
- Stripe (evento: `checkout.session.completed`): `https://stude-now.estudo-sistema.workers.dev/api/webhooks/stripe`
- Polar.sh (opcional, eventos: `order.paid`, `checkout.updated`): `https://stude-now.estudo-sistema.workers.dev/api/webhooks/polar`

Para habilitar Polar.sh no futuro, crie os 5 produtos equivalentes a `src/config/plans.ts` (`boost` `$3.90`, `mensal` `$8.90`, `semestral` `$24.90`, `turma` `$29.90`, `anual` `$39.90`) e configure:

```powershell
npx wrangler secret put POLAR_ACCESS_TOKEN
npx wrangler secret put POLAR_WEBHOOK_SECRET
npx wrangler secret put POLAR_PRODUCT_MAP_JSON
# Exemplo: {"boost":"prod_...","mensal":"prod_...","semestral":"prod_...","turma":"prod_...","anual":"prod_..."}
```

---

## Opcional: Marketing e Narração

### ElevenLabs (trava financeira ativa)

`marketing/motion-templates/generate-narration.mjs` roda em `--dry-run` por padrão. Antes de gastar cota (~1.152 caracteres para os 3 roteiros de `marketing/motion-templates/elevenlabs-narration-manifest.json`), confira a conta, a cota e o Voice ID PT-BR em `https://elevenlabs.io/app`.

```powershell
node marketing/motion-templates/generate-narration.mjs --execute --confirm-paid --voice-id=SEU_VOICE_ID
node marketing/automations/render-motion-batch.mjs --id=var-01-direito-p1 --run-render
```

### Distribuição e Outbound

Nenhuma mensagem externa ou postagem é disparada automaticamente. Revise os rascunhos em `docs/marketing/scripts-and-distribution.md` e `marketing/automations/` antes de publicar.
