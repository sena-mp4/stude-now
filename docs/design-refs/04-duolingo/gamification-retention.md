# Gamificação, Hábito & Retenção 1:1 — Duolingo para `stude.now`

**Referências Observadas:** Loops de retenção públicos do Duolingo, vídeos analisados (`@lfxstudios`, `@angusthenontechnical`, `@valeria_uxui`, `@freelance.ken`), `docs/research/ziggur-fitfolio-reverse-engineering.md` e `src/domain/trial.ts` + `src/config/notifications.ts`.

---

## 1. Arquitetura do Loop de Hábito Diário

```
[Gatilho Externo: Push "Caderno Cobrador" / WhatsApp da Turma]
                           │
                           ▼
[Ação Mínima (< 2 min): Lote de 5 questões na tela inicial/Estudar]
                           │
                           ▼
[Recompensa Imediata: +10 XP · Combo 3x · Barra Gloss · Feedback "Brio"]
                           │
                           ▼
[Investimento & Perda Evitada: FSRS agenda próxima revisão + Sequência + Escudo + 3 Missões]
                           │
                           ▼
[Loop Orgânico: Share Card pós-lote / Link /t/[share_slug] da turma]
```

---

## 2. Mecânicas Replicadas 1:1 (Calibradas para Estudante Universitário)

### 2.1 Micro-Lote de 5 Questões (`DAILY_MIN_BATCH = 5`)
- **Por que 5:** No Duolingo, lições curtas de ~2 minutos reduzem a fricção de início ("só 5 questões antes de dormir"). No `stude.now`, o lote de 5 questões já é a unidade mínima diária para manter a sequência viva e recalcular a prontidão (`ReadinessRing`).
- **Meta Diária Configurável:** Padrão `5` questões/dia, ajustável em `/conta` para `5` (Leve · ~2 min), `10` (Focado · ~5 min) ou `15` (Semana de Prova · ~8 min).

### 2.2 Sistema de XP & Combo (`src/domain/gamification.ts`)
- **Regra de Pontuação:**
  - `+10 XP` por questão respondida corretamente.
  - `+5 XP` por questão errada revisada com leitura do trecho/explicação (incentiva aprender com o erro, nunca desistir no meio).
  - `+5 XP` bônus de combo ao acertar **3+ questões seguidas** na mesma sessão (`streakCombo >= 3`).
  - `+15 XP` bônus ao concluir o lote completo de 5 questões.
- **Persistência compatível:** Armazenado de forma aditiva em `localStorage` (`"caderno:v1"`) com defaults seguros (`xpTotal: 0`, `xpToday: 0`, `dailyGoal: 5`, `hearts: 5`) para não quebrar estados antigos já salvos.

### 2.3 Sequência (Streak) + Escudo de Sequência (Streak Freeze)
- **Aversão à perda (`StreakBadge`):** Contador de dias consecutivos com chama acesa em âmbar (`--amber`) quando ativo hoje e estado em alerta suave quando pendente no dia.
- **Escudo Mensal (`1` congelamento gratuito por mês):** Já previsto no modelo de domínio (`src/domain/streak.ts`), exibido como item protetor claro (em vez de punitivo) caso o aluno falhe um dia na semana de provas.
- **Calendário Semanal (7 dias):** Na tela `batch-complete`, 7 marcadores circulares mostram os dias concluídos na semana atual, reforçando continuidade visual.

### 2.4 Corações de Foco **Não-Bloqueantes** (`Focus Hearts`)
- **Adaptação ética crucial:** O Duolingo tradicional bloqueia usuários gratuitos quando chegam a 0 corações para forçar paywall imediato — exatamente o tipo de bloqueio agressivo que gera avaliações 1★ (como observado no Ziggur em `docs/research/ziggur-fitfolio-reverse-engineering.md`).
- **Regra no `stude.now`:**
  - O aluno inicia a sessão com **5 Corações de Foco** exibidos no topo da `QuizSession`.
  - Errar uma questão anima o coração (`-1` visual + encorajamento empático do `"Brio"`).
  - Se chegar a `0` corações, o app **NÃO bloqueia o lote**: ativa automaticamente o estado **"Modo Foco Livre"** (escudo azul cobalto), permitindo terminar todas as 5 questões, registrar as notas no `ts-fsrs` e concluir a sessão normalmente.

### 2.5 Missões Diárias (`Daily Quests` — 3 Missões Determinísticas)
Inspirado diretamente no card `Daily Tasks` observado em `@lfxstudios` (`0/1`, `0/10`, `0/5`):
1. **Concluir 1 lote de estudo hoje** (`0/1`) → `+20 XP`
2. **Acertar 3 questões em sequência ou na sessão** (`0/3`) → `+15 XP`
3. **Adicionar ou revisar 1 material** (`0/1`) → `+15 XP`
Exibidas de forma limpa em `/estudar` (`DailyQuestsCard`) com barras de progresso e marcação automática ao completar.

### 2.6 Economia de Conversão: Trial Reverso 17 Dias + Soft Wall Dia 18
Alinhado com `src/domain/trial.ts` e `src/config/plans.ts`:
- **Dias 1 a 17 (`trial`):** Acesso liberado (até 50 materiais/mês, pistas, modo de erros, áudio, lembretes customizados) para o estudante sentir o valor antes de qualquer cobrança (lição de `@chris.raroque` e FitFolio v1.8.18).
- **Dia 18+ (`soft_wall`):** Materiais salvos continuam acessíveis e `1` novo material/semana segue liberado; recursos avançados de aceleração mostram convite claro para os 5 planos em `/conta`.
- **Proibição de Copy:** Nunca exibir as expressões internas `"Trial Reverso"` ou `"Bloco II"` na UI de `/conta` (usar linguagem natural focada no aluno: *"17 dias com tudo liberado"* / *"Seus materiais continuam salvos"*).

### 2.7 Escada de Reengajamento Push (`Caderno Cobrador`)
Conforme `src/config/notifications.ts` (`PUSH_LADDER`) e o padrão analisado em `@angusthenontechnical`:
- **Dia 1 inativo (`amigavel`):** *"Salve sua sequência em 90s — Só 5 questões rápidas para manter o ritmo hoje antes de dormir."*
- **Dia 3 inativo (`controle-de-prova`):** *"Conceitos da P1 começando a cair — A curva de memória pede uma revisão curta agora..."*
- **Dia 5 inativo (`ironico` — assinatura "Caderno Cobrador"):** *"O caderno de papel não avisou — As anotações ficaram paradas na mochila..."*
- **Dia 15 (`fim-de-teste`):** *"Seu teste gratuito está chegando ao fim..."*
- **Dia 18 (`soft-wall`):** *"Seus materiais estão preservados..."*

### 2.8 Cards Compartilháveis Pós-Sessão (`ShareResultCard`)
Inspirado no card laranja `365 day streak` (`@lfxstudios`) e no *"card pronto para os stories"* (Ziggur):
- Na tela `batch-complete`, o aluno gera um cartão visual limpo (via `<canvas>` client-side 100% offline, zero servidor) ou copia um resumo formatado contendo:
  - Marca `stude.now`, Nota do lote (`batch-grade`), `+XP`, dias de sequência e prontidão (`%`) — **sem** ranking público global.
