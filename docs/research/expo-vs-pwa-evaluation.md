# Avaliação Técnica e Comercial: Expo vs. PWA Atual (`stude.now`)

**Data:** 2026-12-27  
**Escopo:** Avaliar se vale adotar Expo/React Native neste estágio para distribuir o `stude.now` na App Store e Google Play versus manter o PWA atual (`vinext` + Cloudflare Workers), **sem criar aplicativo nativo**.

> **Padrão de Evidência:** Cada ponto abaixo separa **Evidência Observada** (código-fonte do repositório, especificações de plataforma e dossiê de Ziggur/FitFolio) de **Inferência Analítica** (conclusões sobre custos, conversão e cronograma).

---

## 1. Retrato Técnico do `stude.now` Hoje (Evidência Observada)

Inspeção direta do repositório `c:\Users\casa\Desktop\projeto\estudo-sistema`:
- **Stack Web / Edge:** `vinext` (`^1.4.9`), `@vinext/cloudflare` (`^1.5.1`), React, Tailwind CSS v4, Zod (`^4.6.7`), publicado em Cloudflare Workers (`https://estudo-sistema.estudo-sistema.workers.dev`) com Worker de Cron separado (`estudo-sistema-cron`).
- **Extração de PDF no cliente (`src/services/pdf.ts`):** Usa `pdfjs-dist` (`^6.5.438`) com worker `/pdf.worker.min.mjs` no navegador (até 40 páginas).
- **Fórmulas matemáticas (`src/ui/MathText.tsx`):** Renderiza `$...$` inline com `katex.renderToString()` em HTML.
- **Repetição espaçada (`src/domain/fsrs.ts`):** Wrapper TypeScript puro sobre `ts-fsrs` (`^6.0.1`), sem dependência de DOM. O mesmo vale para `question.ts`, `readiness.ts`, `streak.ts`, `trial.ts`, `anki.ts` e `sanitize.ts`.
- **Áudio e Imagem (`src/services/audio.ts`, `src/services/image.ts`):** `MediaRecorder` (`audio/webm;codecs=opus`, limite de 90s) e `createImageBitmap` + `<canvas>` para WebP (`1280px`, qualidade `0.8`).
- **Autenticação e Banco:** `@supabase/ssr` + `@supabase/supabase-js` com OAuth em `/auth/callback` e sincronização offline-first em `localStorage` (`caderno:v1`).
- **Push e PWA (`src/services/push.ts`, `public/sw.js`, `public/manifest.webmanifest`):** Service Worker `studenow-shell-v1` com Web Push VAPID (`@pushforge/builder`).
- **Monetização (`src/config/plans.ts`):** Checkout Pix via AbacatePay (`R$ 14,90` a `R$ 119,90`), recém-ativado (`available: true`), com custo de transação fixo baixo (~R$ 0,80/Pix) e zero comissão de loja.

---

## 2. Comparativo Direto: PWA Atual vs. Expo (Lojas Oficiais)

| Dimensão | PWA Atual (`vinext` + Cloudflare Workers) | Expo / React Native (App Store + Google Play) |
|---|---|---|
| **Fricção na aquisição** | **< 2 segundos**: clique no link do TikTok/IG/WhatsApp abre o app funcionando. [Observado] | Redireciona para App Store/Play, download de ~100–230 MB, login Apple/Google; perda típica de 30–60% no funil. [Inferência baseada em benchmarks de loja e tamanho de binário observado no FitFolio 231,7 MB / Ziggur 108,7 MB] |
| **Percepção de confiança e ASO** | Sem selo de loja oficial; depende de link direto e boca a boca (`/t/[share_slug]`). | Selo de App Store/Play aumenta confiança para busca por marca e captura buscas orgânicas ("flashcards", "questões pdf"). [Observado em FitFolio/Ziggur] |
| **Expo Go (uso atual do usuário)** | Não se aplica. | **Insuficiente para produção no `stude.now`:** desde o Expo SDK 53+, push remoto Android (FCM) foi removido do Expo Go; APNs iOS, IAP (`react-native-purchases`), Share Extension e leitura nativa de PDF exigem `expo-dev-client` + EAS Build. [Observado na documentação Expo] |
| **Push Notifications (iOS vs Android)** | **Ponto fraco no iOS:** Safari em abas não expõe Web Push; o estudante precisa adicionar à Tela de Início manualmente (conversão líquida típica de apenas 2–5% no iOS). Android funciona bem. [Observado] | **Maior vantagem nativa:** diálogo nativo de permissão APNs/FCM em 1 toque no onboarding, elevando retenção D7/D30 de hábito FSRS. [Inferência] |
| **`pdfjs-dist` (`src/services/pdf.ts`)** | Funciona pronto no navegador do aluno. [Observado] | **Incompatível direto no Hermes** (exige DOM/`canvas`). Exige mover extração de PDF para o servidor/Worker ou usar `WebView` oculto. [Observado] |
| **`katex` (`src/ui/MathText.tsx`)** | HTML/CSS nativo no DOM, rápido em listas e alternativas. [Observado] | **Incompatível com `<Text>` nativo:** exige múltiplos `WebView` ou renderizar o card inteiro em HTML/WebView, causando atraso de scroll e bugs de altura. [Observado] |
| **Áudio, Foto, Auth, Push** | Prontos e testados. [Observado] | Reescrita obrigatória para `expo-audio`, `expo-image-picker`, `expo-image-manipulator`, `expo-secure-store` (deep link `studenow://auth/callback`) e `expo-notifications`. [Observado] |
| **Taxas de pagamento (AbacatePay Pix vs IAP)** | **0% de taxa de loja.** Pix AbacatePay (~R$ 0,80 fixo) preserva ~94–97% de margem bruta mesmo no plano de `R$ 14,90`. [Observado] | **15% a 30% de comissão** (15% no Small Business Program < US$ 1M/ano na Apple e Google Play; mesmo com alternativa externa no Brasil via CADE/TCC, Apple cobra 10%–25% e Google reduz apenas 4%, restando ~11% + taxa do PSP). Payout em ~30–45 dias. [Observado em regras Apple/Google 2025–2026] |
| **Custo fixo e velocidade de deploy** | **R$ 0/mês incremental de loja**; deploy em segundos via `wrangler deploy`. [Observado] | Apple Developer **US$ 99/ano** (~R$ 550–600/ano), Google Play **US$ 25** (~R$ 145) + regra de **12 testadores por 14 dias** para contas pessoais novas; EAS Free limitado a **15 builds iOS + 15 Android/mês** (sem Mac local no Windows) e **1.000 MAUs** OTA (depois **US$ 19/mês**). Revisão de loja atrasa correções. [Observado] |

---

## 3. O que Ziggur e FitFolio Ensinam Sobre Isso

- **FitFolio (`@matheusgobbi`)** usa Expo + React Native + TypeScript (confirmado no blueprint `matheusgobbi.com/criar-app-com-ia`), mas **mesmo tendo app nativo, ele roda funil de quiz na web (`fitfolio.com.br/onboarding/fitfolio-pro?step=0`)** e prega a **Regra de Stop-Loss**: se o tráfego entra mas ninguém paga, o problema é onboarding ou paywall — nenhuma quantidade de views ou wrapper nativo resolve.
- **Ziggur (`@bernardogalmeida`)** tem app nativo nas lojas e **também mantém web app em Next.js (`app.ziggur.app`)**.
- **Diferença crítica para o `stude.now` agora:** O `stude.now` está em estágio pré-escala de receita web, com ticket de entrada de **R$ 14,90 (Semana de Prova)** e **R$ 24,90/mês**, onde pagar 15% de loja + US$ 99/ano + 3 a 6 semanas de reescrita (KaTeX, PDF, Auth, Push, IAP) drena tempo de engenharia antes de provar retenção no Dia 18 e conversão no Pix.

---

## 4. Recomendação Explícita

**Veredito: NÃO adotar Expo neste estágio. Manter o PWA atual (`vinext` + Cloudflare Workers) e focar 100% em distribuição orgânica, ativação do primeiro lote de questões e validação de pagamento Pix.**

### Como mitigar a principal fraqueza do PWA (Push no iOS) sem app nativo
- O Worker `estudo-sistema-cron` já dispara **e-mails transacionais via Resend** (`trial_ending_soon`, `soft_wall`, `study_review`) além de Web Push. Para estudantes no iOS que não instalam o PWA na Tela de Início, o e-mail de revisão + link direto de turma (`/t/[share_slug]`) no WhatsApp suprem o lembrete diário com custo zero de loja.

### Gatilhos Objetivos para Migrar para Expo na Fase 2
Só iniciar um projeto Expo (`expo-dev-client` + EAS) quando **pelo menos 2 destes 3 gatilhos** acontecerem na web:
1. **Gatilho de Receita/PMF:** `stude.now` atingir **≥ 50 a 100 assinantes pagantes na web** (ou **≥ R$ 3.000–5.000 de MRR**) com conversão comprovada após o Soft Wall do Dia 18.
2. **Gatilho de Retenção iOS:** Métricas mostrarem que a retenção D7/D14 no iOS fica **> 30% abaixo** do Android/Desktop especificamente pela falta de notificações push nativas (APNs).
3. **Gatilho de Escala/Produto:** O conteúdo orgânico passar de **50k–100k views/dia** com demanda recorrente nos comentários (*"cadê na App Store?"*) ou necessidade de recursos nativos reais (widget FSRS na tela inicial, Share Sheet do iOS para "Abrir PDF no stude.now", bloqueio de distrações estilo Ziggur).

### Caminho Limpo de Migração Futura (Quando os Gatilhos Forem Batidos)
- Reaproveitar `src/domain/*` (`fsrs.ts`, `question.ts`, `readiness.ts`, `streak.ts`, `trial.ts`, `anki.ts`) integralmente sem reescrita.
- Mover a extração de PDF (`pdfjs-dist`) para um endpoint no servidor/Worker para o app móvel não empacotar `pdfjs-dist`.
- Adotar modelo híbrido estilo FitFolio/Ziggur: **funil web com Pix (0% taxa de loja)** para tráfego de redes sociais + **app Expo com RevenueCat/IAP (15% Small Business)** para tráfego orgânico das lojas.
