# Ações Humanas Consolidadas — `stude.now`

> [!NOTE]
> Este arquivo é um registro histórico de 2026-12-27. A migração `0002_materials_payments.sql`, as credenciais de produção do Mercado Pago e do Stripe e os 10 segredos do Worker `stude-now` já foram concluídos. Consulte [HANDOFF.md](../HANDOFF.md) na raiz para o estado atual e as pendências reais.

**Data:** 2026-12-27  
**Regra de Segurança:** Nenhum segredo, token ou chave privada está gravado ou impresso no repositório. Execute os comandos abaixo apenas no seu terminal/painel local.

---

## 1. Supabase — Aplicar Migração `0002_materials_payments.sql`

A migração `supabase/migrations/0002_materials_payments.sql` cria `public.materials`, colunas de e-mail/notificação em `public.profiles`, `public.payment_events` e o RPC idempotente `public.activate_plan_from_payment`.

- **Painel:** `https://supabase.com/dashboard/project/mmjyhdtdzzmpewzwublh/sql/new`
- **Opção A (CLI):**
```powershell
npx supabase login
npx supabase link --project-ref mmjyhdtdzzmpewzwublh
npx supabase db push
```
- **Opção B (SQL Editor):** copiar e executar o conteúdo de `supabase/migrations/0002_materials_payments.sql` no SQL Editor do projeto `mmjyhdtdzzmpewzwublh`.

---

## 2. Resend — Domínio `stude.now` e Chave de API

O serviço transacional `src/services/email.ts` e o Worker `workers/cron/src/index.ts` usam `stude.now <oi@stude.now>` (`RESEND_FROM_EMAIL`) e entram em `dry-run` seguro até `RESEND_API_KEY` estar configurada.

1. Acesse `https://resend.com/login` e conclua login/2FA.
2. Em `https://resend.com/domains`, adicione o domínio `stude.now` e publique os registros DNS (SPF, DKIM e DMARC) no seu provedor de DNS até o status ficar **Verified**.
3. Em `https://resend.com/api-keys`, gere uma chave de envio (`RESEND_API_KEY`) com permissão de envio para `stude.now`.

---

## 3. Mercado Pago Pix — Chave de API, Webhook e Teste Real

O checkout Pix (`POST /api/checkout/pix`) e o webhook (`POST /api/webhooks/mercadopago`) já estão implementados e com os 5 planos ativos (`available: true`) em `src/config/plans.ts`.

1. Acesse `https://www.mercadopago.com.br/developers/panel/app` e abra o app `stude.now`.
2. Em **Credenciais de produção**, copie o **Access Token** (`MERCADOPAGO_ACCESS_TOKEN`).
3. Em **Webhooks → Modo de produção**, configure:
   - **URL do Webhook:** `https://stude-now.estudo-sistema.workers.dev/api/webhooks/mercadopago`
   - **Eventos:** `Pagamentos`
   - **Assinatura secreta:** copie para `MERCADOPAGO_WEBHOOK_SECRET`.
4. Após injetar os segredos no passo 4 abaixo, faça **1 teste real de Pix** (ex.: plano `Semana de Prova` de `R$ 14,90`) em `https://stude-now.estudo-sistema.workers.dev/conta` para validar compensação, ativação automática do plano no Supabase e envio do e-mail de confirmação via Resend.

---

## 4. Cloudflare Workers — Injeção de Segredos

Injete os segredos nos Workers publicados (`stude-now` na raiz e `stude-now-cron` em `workers/cron/`):

```powershell
# 1. Worker principal (raiz do repositorio)
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN
npx wrangler secret put MERCADOPAGO_WEBHOOK_SECRET

# Confirmar presenca dos segredos (sem imprimir valores)
npx wrangler secret list

# 2. Worker de Cron (pasta workers/cron)
Push-Location workers/cron
npx wrangler secret put RESEND_API_KEY
npx wrangler secret list
Pop-Location
```

*(Caso `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY` ou `VAPID_PRIVATE_JWK` ainda não constem em `npx wrangler secret list`, inclua-os nos respectivos Workers.)*

---

## 5. ElevenLabs (`jonas14bbb14@gmail.com`) — Conferência Visual, Saldo e Voice ID

A variável `ELEVENLABS_API_KEY` existe no ambiente Windows local, porém os processos do Chrome estavam sem janela visível e a extensão `browse` estava offline. O script `marketing/motion-templates/generate-narration.mjs` trava em `--dry-run` por padrão para respeitar a trava financeira.

1. Abra o Google Chrome visivelmente e acesse `https://elevenlabs.io/app`.
2. Faça login com `jonas14bbb14@gmail.com` (conclua 2FA/CAPTCHA se solicitado).
3. Confira se a chave configurada em `ELEVENLABS_API_KEY` pertence a essa conta, verifique a cota de caracteres restante e escolha o **Voice ID** em PT-BR desejado.
4. Quando aprovar o consumo (~1.152 caracteres para os 3 roteiros de `marketing/motion-templates/elevenlabs-narration-manifest.json`), execute:
```powershell
node marketing/motion-templates/generate-narration.mjs --execute --confirm-paid --voice-id=SEU_VOICE_ID
```
5. *(Opcional)* Para renderizar vídeo localmente com HyperFrames e FFmpeg após gerar o áudio:
```powershell
node marketing/automations/render-motion-batch.mjs --id=var-01-direito-p1 --run-render
```

---

## 6. Distribuição, Outbound em Rascunho e Teste de Preço Fase B

Nenhuma mensagem externa, e-mail de marketing ou postagem social foi disparada automaticamente.

1. **Revisão de rascunhos:** revise os roteiros, carrosséis, respostas de comentário-chave (`PROVA`, `ESTUDO`, `TURMA`), abordagem de permuta para micro-influenciadores e proposta de 50% recorrente para representantes em `docs/marketing/scripts-and-distribution.md` e `marketing/automations/`.
2. **Contas de distribuição (FitFolio + Ziggur):** crie/autorize manualmente as contas de persona no TikTok e Instagram, execute o aquecimento manual de **20 min/dia** antes de postar e mantenha **zero interação cruzada** entre contas.
3. **Aprovação opcional de Precificação Fase B:** preços Fase B aplicados em `src/config/plans.ts` (`R$ 14,90` → `R$ 34,90` Mensal · `R$ 89,90` Semestral · `R$ 99,00` Turma · `R$ 149,90` Anual; USD `$3.90` → `$8.90` · `$24.90` · `$29.90` · `$39.90`).

---

## 7. Checkout Global R$0 (Opcional — Polar.sh Starter MoR e/ou Stripe Checkout)

> **Importante:** O schema remoto do Supabase (`0002_materials_payments.sql`) **não precisa de nenhuma alteração** (`payment_events.provider` já é `text` e `activate_plan_from_payment` já aceita pagamentos globais via `external_id`). Mantenha `.env.local` sempre fora do Git.

### Opção A — Polar.sh Starter (Recomendada para Founder no Brasil — $0/mês, MoR cuida de VAT/impostos globais)
1. Crie conta gratuita em `https://polar.sh/` (plano Starter, **$0/mês**).
2. Crie os 5 produtos equivalentes aos planos do `stude.now` (`boost` `$3.90`, `mensal` `$8.90`, `semestral` `$24.90`, `turma` `$29.90`, `anual` `$39.90`) e copie seus `product_id`.
3. Gere um Organization Access Token (`POLAR_ACCESS_TOKEN`) e configure um Webhook apontando para:
   - `https://stude-now.estudo-sistema.workers.dev/api/webhooks/polar`
   - Eventos: `order.paid`, `checkout.updated`
   - Copie o segredo (`POLAR_WEBHOOK_SECRET`).
4. Injete no Worker principal (sem imprimir valores nem commitar em `.env.local` no Git):
```powershell
npx wrangler secret put POLAR_ACCESS_TOKEN
npx wrangler secret put POLAR_WEBHOOK_SECRET
npx wrangler secret put POLAR_PRODUCT_MAP_JSON
# Exemplo de valor JSON para POLAR_PRODUCT_MAP_JSON:
# {"boost":"prod_...","mensal":"prod_...","semestral":"prod_...","turma":"prod_...","anual":"prod_..."}
```

### Opção B — Stripe Checkout ($0/mês de setup, cartões globais + Apple/Google Pay)
1. Caso já possua conta Stripe habilitada, obtenha sua `STRIPE_SECRET_KEY` (`sk_live_...` / `sk_test_...`).
2. Configure o Webhook apontando para:
   - `https://stude-now.estudo-sistema.workers.dev/api/webhooks/stripe`
   - Evento: `checkout.session.completed`
   - Copie o Signing Secret (`STRIPE_WEBHOOK_SECRET`).
3. Injete no Worker principal:
```powershell
npx wrangler secret put STRIPE_SECRET_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
```
