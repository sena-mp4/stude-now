# Handoff — `stude.now`

**Atualizado em:** 2026-12-28  
**Último commit de código:** `ea10408` (`fix(css): wrap base html/body/a rules in @layer base so link colors work`)  
**Último deploy de produção:** `a7972567-5d39-4057-a5e1-3f96a0e3feeb`

Este documento resume o estado real do projeto, as decisões travadas, onde colocar novos exemplos de design e o que falta para finalizar o lançamento. Nenhum valor de segredo ou token está incluído aqui.

---

## 1. Visão Geral e URLs Live

- **Repositório local real:** `C:\Users\casa\Desktop\projeto\stude-now`
- **GitHub:** `https://github.com/sena-mp4/stude-now` (branch `main`)
- **App Worker (`stude-now`):** `https://stude-now.estudo-sistema.workers.dev`
- **Cron Worker (`stude-now-cron`):** `https://stude-now-cron.estudo-sistema.workers.dev` (agendamento `0 9 */3 * *`)
- **Avisos de ambiente:**
  - A URL antiga `https://estudo-sistema.estudo-sistema.workers.dev` foi deletada e não deve ser usada.
  - A pasta placeholder `C:\Users\casa\Desktop\projeto\estudo-sistema` existe apenas para evitar erro de diretório de trabalho enquanto o editor não for reaberto diretamente em `C:\Users\casa\Desktop\projeto\stude-now`. Sempre execute `Set-Location C:\Users\casa\Desktop\projeto\stude-now` antes de rodar comandos.

---

## 2. Stack, Segredos e Decisões Travadas (Não Reverter)

### Stack técnica
- **Frontend / Server:** Next.js App Router (`vinext`) + Tailwind CSS v4 + TypeScript, publicado em Cloudflare Workers.
- **Banco e Auth:** Supabase Free (`mmjyhdtdzzmpewzwublh.supabase.co`). As migrações `0001` e `0002_materials_payments.sql` já foram aplicadas.
- **IA (geração de questões):** Gemini `gemini-3.5-flash-lite` com fallback automático em falhas transitórias (`429/5xx`/timeout) para `gemini-3.1-flash-lite` e `gemini-flash-lite-latest` (`src/services/gemini.ts`). **Não usar `gemini-2.5-*`** (retorna HTTP 404 na conta atual).
- **Repetição espaçada:** `ts-fsrs` (FSRS-7) com cálculo dinâmico de datas via `preview()`.
- **Anti-bot:** Cloudflare Turnstile (site key pública `0x4AAAAAAHDWudwVlVA7GFZL`), pré-renderizado no mount com `execution: "render"`, `appearance: "interaction-only"`, `refresh-expired: "auto"`, timeout `15s` padrão e `60s` em desafio interativo (`before-interactive-callback`).
- **E-mail transacional:** Resend (`RESEND_FROM_EMAIL` ainda em `onboarding@resend.dev` até compra e verificação do domínio próprio no Bloco II).
- **Notificações:** Web Push VAPID com validação SSRF em `src/app/api/push/subscribe/route.ts`.

### Pagamentos
- **Ativos em produção:**
  - **Mercado Pago Pix** (`pix: true`): app `studenow` em produção no Brasil, validação de moeda `BRL` e janela `ts` de 300s (`src/services/mercadopago.ts`).
  - **Stripe Production** (`stripe: true`, conta `acct_1UrgAPKWWc0KZ8Vz`): `Idempotency-Key`, `CF-IPCountry` (BRL apenas para `BR`, USD fora), suporte a `checkout.session.async_payment_succeeded` (`src/services/global-checkout.ts`).
- **Descartados permanentemente:**
  - **AbacatePay:** exige CNPJ (usuário não possui).
  - **Polar.sh:** sem payouts disponíveis para o Brasil no momento.
- **Nota sobre chave Stripe:** `STRIPE_SECRET_KEY` atual é uma chave restrita (`rk_live_`). No primeiro teste real de cartão, confirmar se ela possui permissão `Checkout Sessions: Write`.

### Nomes dos segredos no Worker `stude-now` (10/10 configurados — sem valores)
- `GEMINI_API_KEY`
- `MERCADOPAGO_ACCESS_TOKEN`
- `MERCADOPAGO_WEBHOOK_SECRET`
- `RESEND_API_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
- `VAPID_PRIVATE_JWK`
- `VAPID_SUBJECT`

### Decisões de produto e UI travadas
- **Navegação:** estritamente **3 abas** (`Início`, `Estudar`, `Conta`).
- **Home (`/`):** abre direto na `CaptureBox` (`Nota`, `PDF`, `Foto`, `Áudio`), sem cards de área/disciplina nem aba de raciocínio.
- **Estudar (`/estudar`):** agregador dos materiais enviados, questões geradas, `Quiz` e `Flashcards`, `ReadinessRing`, exportação Anki CSV e ferramentas opcionais de data de prova/turma (`/t/[share_slug]`).
- **Conta (`/conta`):** streak, estatísticas, idioma, som, meta diária, lembretes, planos em ordem estritamente crescente (Fase B), privacidade/termos, exportação JSON (LGPD) e exclusão expansível.
- **Preços Fase B (em produção):**
  - `boost` (Semana de Prova): `R$ 14,90` / `$3.90`
  - `mensal`: `R$ 34,90` / `$8.90`
  - `semestral`: `R$ 89,90` / `$24.90`
  - `turma`: `R$ 99,00` / `$29.90`
  - `anual` (único card com destaque esmeralda): `R$ 149,90` / `$39.90`
- **Idiomas:** **10 locales** com paridade 1:1 (`pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`).
- **Marca e IP:** mascote original em pixel art **Brio**; zero ativos, marcas ou IP de terceiros.
- **Design System atual (`7bcb6bc` + `ea10408`):** estética **Warm Editorial** — claro `#F7F4EE` (papel creme), escuro `#151412` (carvão quente), hairlines 9% (`--line`), tipografia `Newsreader` (títulos, enunciados e nota) + `DM Sans` (UI; `Nunito` removido) + `JetBrains Mono` (`tabular-nums` e `.kbd-cap`), esmeralda como único acento de chrome, fio editorial `2px` de margem de caderno e regras base de CSS (`html`, `body`, `a`) dentro de `@layer base`.

---

## 3. Onde Estão e Onde Colocar Referências de Design

A pasta de referências já existe em `docs/design-refs/`.

- **`docs/design-refs/05-exemplos-usuario/`** — **PASTA OFICIAL para novos exemplos de design enviados pelo usuário** (prints PNG/JPG/WebP, mockups, PDFs, clipes e `links.md`). O guia de uso está em `docs/design-refs/05-exemplos-usuario/README.md`.
- `docs/design-refs/01-arquitetura/` — esquema visual de arquitetura e fluxo de dados.
- `docs/design-refs/02-front-ui/` — telas mobile iniciais de referência.
- `docs/design-refs/03-fases-marketing/` — esquema do loop de hábito e turma.
- `docs/design-refs/04-duolingo/` — análise de tokens, gamificação, retenção, áudio/motion e conformidade de IP.
- `docs/marketing/` — estratégia global/checkout, guia mestre de estilo visual de vídeos, roteiros e distribuição.
- `docs/research/` — avaliação Expo vs PWA, engenharia reversa Ziggur/FitFolio e análise de links de referência.

**Regra para a próxima IA:** quando o usuário enviar novos exemplos de design, salve-os em `docs/design-refs/05-exemplos-usuario/`, inspecione as imagens antes de alterar `src/app/globals.css` ou `src/ui/` e preserve `data-testid`s, as 3 abas, os 10 idiomas e alvos de toque `>= 44px`.

---

## 4. O Que Já Foi Feito (Marcos Recentes)

- **`ea10408`:** moveu `html`, `body` e `a` para `@layer base` em `src/app/globals.css` (corrigiu contraste do `<Link>` `Enviar primeiro material` no `/estudar`).
- **`7bcb6bc`:** redesign completo Warm Editorial + 9-pass unslop (`globals.css`, `layout.tsx`, `AppShell`, `HomeClient`, `CaptureBox` com drag-and-drop e `Ctrl+Enter`, `StudyClient`, `ReadinessRing`, `ProgressBar` segmentada, `QuestionCard`, `HintButton` 44px, `OptionList`, `SourceExcerpt`, `FsrsButtons`, `QuizSession`, `FlashcardDeck`, `ShareResultCard`, `LoginPrompt`, `conta/page.tsx` com foco único no plano `Anual`, `StreakBadge`, `OnboardingModal`, `LegalPageView`, `ClassJoinClient`, `DailyQuestsCard`, `MascotCompanion`).
- **`1f34904`:** corrigiu erro anti-bot do Turnstile (`execution: "render"`, `appearance: "interaction-only"`, pré-solve no mount, cache de token de uso único, timeout `15s`/`60s` interativo, guardas de unmount/concorrência e 5 testes unitários em `tests/unit/turnstile-client.test.ts`).
- **`9da261a`:** corrigiu `"Fazer outro lote"` (extraiu `turnstile-client.ts`, criou `material-source-cache.ts` e `batch-generator.ts`, `batchIndex` + `avoidStems`/`avoidTitles`) e executou varredura red team com CSP, HSTS e proteção SSRF em push subscribe.
- **`c7173b3`:** endureceu pipeline PDF/Gemini (timeout `25s`, fallback entre modelos Gemini, filtro `!p.thought`, limpeza `pdf.js`, `sanitizeText` 40k chars).
- **`125a286` / `becf1fc`:** endureceu Mercado Pago Pix e Stripe (`BRL`, replay window `300s`, `Idempotency-Key`, `CF-IPCountry`, `async_payment_succeeded` e gating de webhooks).

### Última validação executada
- `npm run typecheck`: `0` erros.
- `npm test`: `24/24` arquivos, `145/145` testes passando.
- `npm run build`: concluído sem erros.
- `npm run test:e2e`: `21/21` testes Playwright passando (executados em `7bcb6bc`; após `ea10408` foi feito rebuild, deploy e verificação visual claro/escuro de `/estudar`).
- Screenshots ao vivo conferidos após deploy em desktop (claro/escuro) e mobile `390x844`.

---

## 5. O Que Falta Fazer (Checklist Priorizado)

### A. Validação humana em produção
- [ ] Recarregar `https://stude-now.estudo-sistema.workers.dev` (`Ctrl+Shift+R`), subir um PDF real (ex.: `prova teresinha 3.pdf`), concluir o lote 1 e clicar em **"Fazer outro lote"** para validar geração contínua ponta a ponta (Turnstile + Gemini + Wave 2 + Batch 2).
- [ ] Executar **1 pagamento real via Pix** (`R$ 14,90`) e **1 teste real via cartão Stripe** em `/conta`, confirmando: permissão `Checkout Sessions: Write` na chave `rk_live_`, ativação automática do plano no Supabase via webhook e chegada do e-mail pelo Resend.
- [ ] Conferir visualmente `/privacidade`, `/termos` e `/t/[slug]` após o redesign Warm Editorial.

### B. Ajustes manuais rápidos
- [ ] **Google Cloud OAuth Branding:** preencher os 3 campos vazios em **Domínio do app** (`https://stude-now.estudo-sistema.workers.dev`, `/privacidade`, `/termos`) e clicar em **Salvar**.
- [ ] **Workspace local:** reabrir o editor diretamente em `C:\Users\casa\Desktop\projeto\stude-now` e remover a pasta placeholder `C:\Users\casa\Desktop\projeto\estudo-sistema`.

### C. Iteração visual com exemplos do usuário
- [ ] Receber novos exemplos visuais do usuário em `docs/design-refs/05-exemplos-usuario/`, analisar e aplicar ajustes pontuais sem quebrar os contratos de E2E, i18n e acessibilidade.

### D. Marketing orgânico — Bloco I (R$ 0)
- [ ] Revisar rascunhos em `docs/marketing/scripts-and-distribution.md` e iniciar postagens orgânicas + loop de turma via WhatsApp (`/t/[share_slug]`).
- [ ] Narração ElevenLabs (voz salva: `Sena`, ID `AjC0rRkNIraImppOhfMf`) **somente após aprovação explícita de gasto** pelo usuário.

### E. Pós-receita — Bloco II
- [ ] Comprar domínio próprio (`stude.now` ou `.com.br`), verificar DNS no Resend (`oi@stude.now`) e atualizar `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL`, `TURNSTILE_HOSTNAMES`, Cloudflare Turnstile, Supabase Auth, Google OAuth e URLs de webhook no Mercado Pago e Stripe.
- [ ] Ativar billing pago no Google AI Studio e campanhas pagas controladas quando houver receita validada.

---

## 6. Regras de Operação e Comandos Úteis

### Regras obrigatórias
- **Zero segredos expostos:** nunca imprimir, logar ou commitar chaves, tokens ou `.env.local`.
- **Trava financeira:** não executar APIs pagas, cobranças reais ou consumo de ElevenLabs sem confirmação explícita do usuário.
- **Outbound somente rascunho:** não enviar e-mails ou mensagens externas de marketing automaticamente.
- **Segurança de dados e Git:** sem comandos destrutivos (`git push --force`, `git reset --hard`) e sem alterações remotas de schema Supabase sem aprovação explícita.
- **Fluxo de entrega:** após validar alterações de código, fazer `git commit`, `git push origin main` e `npx wrangler deploy`.

### Comandos (PowerShell)
```powershell
Set-Location C:\Users\casa\Desktop\projeto\stude-now
npm run typecheck
npm test
npm run build
npm run test:e2e
npx wrangler deploy
```

### Prompt inicial para colar na próxima IA
```text
Leia HANDOFF.md e docs/design-refs/05-exemplos-usuario/README.md no repositório C:\Users\casa\Desktop\projeto\stude-now.
O código está em produção (commit ea10408, deploy a7972567-5d39-4057-a5e1-3f96a0e3feeb).
Sempre rode comandos com Set-Location C:\Users\casa\Desktop\projeto\stude-now.
Vou enviar novos exemplos de design para colocar em docs/design-refs/05-exemplos-usuario/.
Antes de editar código, inspecione essas referências e preserve: 3 abas, data-testids, 10 idiomas 1:1, alvos >= 44px, @layer base no globals.css e zero segredos no Git.
Aguarde meus próximos exemplos ou escolha de tarefa da seção 5 do HANDOFF.md.
```
