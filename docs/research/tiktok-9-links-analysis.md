# Análise dos 9 Links do TikTok, Ecossistema de Skills e Auditoria Estática de Segurança (`sprite-stacking`)

**Data:** 2026-12-28  
**Escopo:** Engenharia reversa dos 9 links de referência do TikTok, extração e auditoria estática de segurança de repositórios/skills citados (sem executar scripts não auditados) e mapeamento prático para o `stude.now` (`estudo-sistema`).

---

## 1. Resumo Executivo & Método de Inspeção

Todas as 9 URLs foram inspecionadas diretamente sem burlar autenticação nem executar código remoto:
- **Metadados & transcrições de áudio:** extraídos via `yt-dlp --dump-single-json --skip-download` e faixas de áudio temporárias (removidas após análise) para os vídeos falados (`@angusthenontechnical`, `@charles.unemployed`, `@michelhilg`, `@allenbutts.ai`).
- **Análise quadro a quadro (`1 fps`):** inspecionada nos 4 vídeos de motion/UI de Duolingo (`@lfxstudios`, `@freelance.ken`, `@valeria_uxui`, `@osoas.editor`).
- **Carrossel de fotos (`@miawmiawstudio/photo/...`):** inspecionado via embed público `https://www.tiktok.com/player/v1/7720212041113292033?description=1` via Scrapling.
- **Repositórios citados:** `LemonFace0309/charles-skills` (inspecionado via GitHub/raw `SKILL.md` sem execução), `Graphify-Labs/graphify`, `Openverse`, `RealSFX` e `Earshot`.

---

## 2. Inventário Completo dos 9 Links do TikTok

| # | Criador & Link | Formato / Duração / Métrica Observada | Tema Central & Técnicas Extraídas | Aplicação Direta no `stude.now` |
|---|---|---|---|---|
| **1** | `@lfxstudios` — [video/7599209914132630785](https://www.tiktok.com/@lfxstudios/video/7599209914132630785) | Motion UI Concept · `21s` · `3.038 views` | Micro-animações de recompensa: toast `Daily Lesson Completed! +10 XP` com selo `GOAL REACHED`, modal `XP Reward (+15 XP)`, lista `Daily Tasks` com barras `0/1`, `0/10`, `0/5` + baú, card laranja `365 day streak` com flip 3D e salto animado de ranking. | Incorporar toasts de meta atingida, 3 `Daily Tasks` determinísticas (`DailyQuestsCard`) e card compartilhável de sequência pós-lote — **sem** leaderboard global no MVP (`specs.md` proíbe ranking global). |
| **2** | `@freelance.ken` — [video/7592575262714301704](https://www.tiktok.com/@freelance.ken/video/7592575262714301704) | Motion Design UI · `33s` · `7.327 views` | Radial green ripple (`scale` em anéis concêntricos), pílulas empilhadas (`FREE` verde + `anytime` coral), trilha linear com pino e balão de fala, e banners de push (`"Hi! it's dou. just now"` / `"you haven't done Spanish in 3 days"`). | Sincronizar o visual de notificações e pílulas de valor (`R$ 0` inicial / `5 questões`, `2 min`) nos criativos em HyperFrames e refletir a escada de push `PUSH_LADDER` (`Dia 1`, `Dia 3`, `Dia 5`, `Dia 15`, `Dia 18`) no estilo direto do `Caderno Cobrador`. |
| **3** | `@miawmiawstudio` — [photo/7720212041113292033](https://www.tiktok.com/@miawmiawstudio/photo/7720212041113292033) | Carrossel UX · `800 likes` | Princípio da **Continuidade (Gestalt)**: Duolingo trocou a árvore ramificada por um único caminho linear para tornar óbvio qual é o próximo passo. | No `stude.now`, manter o caminho único linear dentro da regra das 3 abas: `Início (CaptureBox)` → `Estudar (fila + prontidão)` → `QuizSession (lote de 5 questões)` → `Conclusão + Share`. Zero árvores complexas ou seletores extras na Home. |
| **4** | `@angusthenontechnical` — [video/7699151384691674381](https://www.tiktok.com/@angusthenontechnical/video/7699151384691674381) | Talking-Head + Workflow · `68s` · `34.400 views` | Engenharia reversa do motor de retenção do Duolingo: rastrear cliques/páginas/eventos (ex.: PostHog) para identificar usuário travado ou inativo e disparar **a notificação/e-mail exato no momento certo**, de forma ética. | Reforça a arquitetura existente do `stude.now`: `workers/cron` + `PUSH_LADDER` + Resend (`email.ts`) reengajam o aluno no Dia 1/3/5/15/18 com contexto real da prova/sequência, mantendo opt-in explícito e LGPD. |
| **5** | `@valeria_uxui` — [video/7585205524824673592](https://www.tiktok.com/@valeria_uxui/video/7585205524824673592) | Protótipo Figma / UI Mobile · `12s` · `22.600 views` | Fluxo completo do Duolingo mobile: barra superior (`bandeira`, `chama`, `gemas`, `corações`), barra de progresso segmentada com brilho superior, blocos táteis com `border-b-4`, seleção azul cobalto (`#1CB0F6` suave), **drawer inferior slide-up** (`Excellent!` + `CONTINUĂ`), e tela final (`0 greșeli!`, 3 mini-cards `XP` / `100%` / `Tempo`, botão `REVENDICĂ XP` azul). | Base direta para o layout 1:1 de `QuizSession`, `OptionList`, `ProgressBar` com faixa specular, drawer `answer-feedback` slide-up e tela `batch-complete` com cartões métricos (`Nota`, `XP`, `Sequência`) — respeitando contraste WCAG >= 4.5:1 e tokens do `stude.now`. |
| **6** | `@osoas.editor` — [video/7665876390020992276](https://www.tiktok.com/@osoas.editor/video/7665876390020992276) | UI Motion Concept · `11s` · `7.797 views` | Banner inclinado 3D (`Ready to learn? Just one tap! LET'S GO!`), top bar compacta, grade `2×2` de cards táteis com badge de check verde e transição **colour flood** verde cheia (`correct!`). | Replica a transição de impacto nos Reels (`draft-01` / `draft-03`) e confirma o padrão de feedback positivo imediato (card selecionado em cobalto + badge de check + slide-up verde) no app. |
| **7** | `@charles.unemployed` — [video/7709561662524771590](https://www.tiktok.com/@charles.unemployed/video/7709561662524771590) | Design & App Store Psychology · `24s` · `15.000 views` | 6 técnicas em screenshots/UI estilo Duolingo: (1) **Efeito de mera exposição** (verde + fonte + blocos próprios); (2) **Lei de Hick** (1 headline curta por tela); (3) **Signature move** (palavras em blocos táteis); (4) **Prova social numérica** (`4.7 ★ from 5.6M ratings`); (5) **Efeito de primazia** (gancho, prova e melhor recurso nos 3 primeiros frames); (6) **Mascote memorável e expressivo**. | Aplicado tanto na UI (`MascotCompanion` original `"Brio"`, zero ave/coruja, títulos curtos por tela) quanto nos 3 primeiros slides de carrosséis/landing global (`docs/marketing/global-strategy-and-checkout.md`). |
| **8** | `@michelhilg` — [video/7723349874078453013](https://www.tiktok.com/@michelhilg/video/7723349874078453013) | Workflow PT-BR de Áudio + Claude Code · `33s` · `25.300 views` | Apresenta 3 ferramentas de SFX para automação de vídeo: **Openverse** (biblioteca CC/domínio público sem chave paga), **RealSFX** (encaixe no frame exato sem abafar voz/música) e **Earshot** (síntese por código de `pop`, `click`, `whoosh`, `riser` + auditoria de LUFS/sync). | Fundamenta o sintetizador Web Audio **zero-asset / R$0** do app (`src/services/sfx.ts` no Milestone 2) e o mix de SFX sincronizados nos templates HyperFrames sem depender de áudios protegidos do Duolingo. |
| **9** | `@allenbutts.ai` — [video/7723434538147253517](https://www.tiktok.com/@allenbutts.ai/video/7723434538147253517) | Dev Tooling · `50s` · `127.600 views` | Apresenta o **Graphify** (`Graphify-Labs/graphify`), compilador local de grafo de conhecimento (AST via tree-sitter + docs) que reduz releitura repetida de arquivos e consumo de tokens em sessões de agente. | Referência de produtividade/economia de tokens para engenharia local (opcional para uso de dev; não entra como dependência de runtime do `stude.now`). |

---

## 3. Análise & Vetting Estático dos Repositórios/Skills Encontrados nos Links

### 3.1 `LemonFace0309/charles-skills` (`@charles.unemployed`) — Vetting Estático
Inspecionado estaticamente via `README.md` e `SKILL.md` públicos (`MIT`, exceto `charles-unslop` `CC-BY-4.0`):
- **`charles-unslop`:** Guia de subtração antes de estilizar: remove divisórias desnecessárias, texto repetido, aninhamento excessivo e dois controles para a mesma função; exige um "momento" e uma "assinatura" próprios do produto; obriga contraste >= 4.5:1 e cantos concêntricos (`inner = outer - border - padding`).
- **`charles-ux-animation`:** Árvore de decisão rigorosa para motion:
  - Ações de teclado e controles usados dezenas de vezes ao dia **não devem** ter animação lenta.
  - Modais, drawers e toasts: `200–300ms` em `cubic-bezier(0.32, 0.72, 0, 1)` (nunca `transition: all`, nunca `scale(0)`, começar de `0.95–0.97`).
  - Pressão tátil imediata no mesmo frame (`Doherty threshold < 400ms`), respeito estrito a `prefers-reduced-motion: reduce` (substitui movimento por fade, preserva estado final).
- **`charles-app-audit`:** Checklist de auditoria de segurança e custos (`SEC-1..7`, `DB-1..7` RLS, `COST-1..7` limites de gasto, `PAY-*` validação de webhook e valor no servidor, `PRIV-*` LGPD/exclusão, `A11Y-1`).
- **Status de segurança:** Skills são documentos Markdown (`SKILL.md`) e referências declarativas. Nenhuma dependência externa adicionada ao runtime do `stude.now`.

### 3.2 `Openverse` / `RealSFX` / `Earshot` (`@michelhilg`) & `Graphify` (`@allenbutts.ai`)
- **Para o PWA (`stude.now`):** Não importamos pacotes pesados nem fazemos chamadas externas de áudio em runtime. Seguimos o princípio de **síntese procedural** inspirado no Earshot usando a **Web Audio API nativa** do navegador (`AudioContext`, osciladores + envelope ADSR curto), garantindo R$0 de custo, funcionamento 100% offline e zero risco de copyright do Duolingo.
- **Para produção de vídeo local (opcional):** Openverse usa catálogo público/CC (requer conferência individual de licença CC0/CC-BY antes de publicar) e Graphify é ferramenta local de AST para desenvolvimento (não altera código de produção).

---

## 4. Auditoria Estática de Segurança Completa do `sprite-stacking` (`ply2d`)

**Contexto:** Durante a instalação via `skills.sh`, o scanner **Snyk** emitiu alerta **Critical (1 issue)** para `danielwh2/ply2d` (`sprite-stacking`). Em conformidade com as regras de segurança, **nenhum script do `sprite-stacking` foi executado**; toda a auditoria abaixo foi feita estaticamente sobre `C:\Users\casa\.agents\skills\sprite-stacking\` e `C:\Users\casa\Desktop\projeto\_refs\sprite-stacking\`.

### 4.1 Mapeamento de Achados Estáticos (O Que Dispara Scanners de Segurança)

| Arquivo & Linha | Padrão Encontrado | Severidade Real / Contexto | Veredito Técnico |
|---|---|---|---|
| `tests/bugs-viewers.test.ts:18` | `const page = new Function(\`${script}\nreturn { ${names} };\`)();` | **Disparo típico de Critical SAST (Dynamic Code Execution / `eval` sink)** | O teste lê `<script>` de arquivos locais (`viewer.html`/`rig_viewer.html`) e executa via `new Function`. Embora restrito ao escopo de teste Vitest com arquivos locais confiáveis, scanners estáticos marcam `new Function` como execução dinâmica arbitrária (**Critical**). |
| `src/importers/load.ts:49,141` | `await fetch(url, { signal })` + `new URL(p, hintUrl)` | **High / SSRF potencial se exposto no servidor** | `loadVolume()` aceita `string \| URL` arbitrário e faz `fetch` sem allowlist de origem/protocolo nem bloqueio de IPs privados (`127.0.0.1`, `169.254.169.254`). Seguro apenas no browser com URLs controladas; perigoso em backend/Worker recebendo entrada de usuário. |
| `tests/bugs-cli.test.ts:1,12,21` & `tests/cli.test.ts:1,29` & `tests/check.py:408,412` | `execFileSync` / `spawnSync` / `subprocess.run` | **Info/Medium em SAST (Command Execution em suíte de teste)** | Usado apenas para testar o binário local `dist/cli.js` e `check_runtime.mjs` (sem shell interpolation direto nos testes auditados). |
| `scripts/postbuild.mjs:13` | `fs.chmodSync(cliPath, 0o755)` + build `esbuild` | **Low (Build-time only)** | Roda apenas durante `npm run build` do pacote `ply2d`. |
| `skills/sprite-stacking/scripts/rig_viewer.html:475` | `partsList.innerHTML = ""` | **Falso positivo / Limpeza** | Limpa container; demais atribuições devem ser monitoradas caso manifestos externos sejam carregados. |

### 4.2 Partes Seguras vs. Partes Que Não Devem Entrar no Runtime do `stude.now`
- **Seguras para uso conceitual ou geração offline (sob revisão humana):**
  - `skills/sprite-stacking/scripts/views_to_slices.py`, `articulate.py` e `vfx.py`: inspecionados estaticamente — não contêm `subprocess`, `os.system`, `eval`/`exec`, `requests` ou `urllib` (`base64` é usado apenas para embutir PNGs gerados localmente em HTML offline). Requerem apenas `numpy` e `Pillow` caso um humano queira gerar assets PNG offline.
- **Inadequadas para runtime do `stude.now`:**
  - **Não instalar `ply2d` no `package.json` do `estudo-sistema`:** evita superfície de SSRF (`load.ts`), evita dependência desnecessária no bundle da Cloudflare Worker/PWA e preserva a estética vetorial crisp e leve do `stude.now`.
- **Lições de engenharia absorvidas do `sprite-stacking`:**
  1. **Animação bottom-to-top / entrada física em camadas** (adaptada em CSS transforms para barras, drawer e mascote).
  2. **Contorno único e escala inteira sem borramento** nos ícones SVG (`SketchIcons.tsx`, `MascotCompanion.tsx`).
  3. **Validação estrita de dimensão/estado antes de renderizar** e respeito a eixos limpos sem jitter de subpixel.

---

## 5. Como Todas as Skills Instaladas se Aplicam ao `stude.now`

| Skill Instalada (`~/.agents/skills` / `~/.gemini/config/skills`) | Papel no `stude.now` |
|---|---|
| **`antialgorithm`** | Rejeitar copy e UI genéricos de "plataforma de estudos com IA". Focar em detalhes concretos da vida universitária (`P1 em 9 dias`, `80 slides na véspera`, `foto da lousa`, `5 questões em 2 min`). |
| **`design-taste-frontend`** | Garantir hierarquia clara nos primeiros 3 segundos (`CaptureBox` direto na `/`), linguagem direta sem jargão, verificação responsiva real em mobile (`320px`/`390px`) e desktop (`1280px`), e foco por teclado. |
| **`ponytail`** | Manter cada módulo com o menor código completo que resolve o problema: zero abstrações especulativas, zero bibliotecas pesadas de animação ou áudio quando CSS + Web Audio API nativa resolvem com 0 kB de dependência. |
| **`product-marketing`** | Estruturar ICP, dores, forças JTBD, anti-personas, posicionamento global e provas reais na atualização da estratégia em `docs/marketing/global-strategy-and-checkout.md`. |
| **`visualize`** | Guiar representações visuais explicativas (como `ReadinessRing`, progresso de retenção FSRS e diagramas de fluxo arquitetural) baseadas em dados reais da sessão do aluno. |
| **`sprite-stacking`** | Aplicado estaticamente (zero execução/dependência no app) para disciplina de pixel-snap, silhueta legível em tamanhos pequenos (`32px–64px`) e transições físicas por camadas. |
| **`captions` & `cartoon-3d-short`** | Referência de zonas seguras em `9:16` (topo 8%, direita 16%, base 25%) e legenda de 2–3 palavras sincronizada por voz para os criativos globais e BR em `marketing/`. |
| **`scrolltide-ai-studio`** | Referência de ritmo visual e checkpoints de responsividade para futuras páginas de aquisição/onboarding web fora do app principal. |
