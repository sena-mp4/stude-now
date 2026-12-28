# UI, Layout Responsivo & Tokens Visuais 1:1 — `stude.now` × Duolingo

**Referências Observadas:** `design.duolingo.com`, protótipos analisados em `@valeria_uxui` (`7585205524824673592`) e `@osoas.editor` (`7665876390020992276`), e regras de design craft de `charles-unslop`.

---

## 1. Anatomia Tátil 1:1 (Chunky 3D Controls)

O elemento mais reconhecível da interface do Duolingo é o **controle físico pressionável** com profundidade inferior (`border-bottom: 4px`) que afunda ao toque.

### Especificação CSS (`.tactile-btn`)
- **Raio de borda:** `16px` (`rounded-2xl`) em botões primários, cards de opção (`A`–`E`) e tabs de modo; `9999px` (`rounded-full`) em pílulas de status (`Streak`, `XP`, `Hearts`, badges de progresso); `20px–24px` (`rounded-3xl`) em containers principais (`CaptureBox`, `QuestionCard`, `batch-complete`).
- **Bordas e profundidade:**
  - `border-width: 2px; border-bottom-width: 4px;`
  - Estado padrão: borda inferior em tom mais escuro do mesmo matiz (`--emerald-dark`, `--cobalt-dark`, `--line-strong`).
  - Estado `:active:not(:disabled)`: `transform: translateY(2px); border-bottom-width: 2px;` (resposta imediata no mesmo frame do clique/toque — Doherty threshold `< 16ms`).
  - Alvo mínimo de toque: `min-height: 44px` em todo botão, link de navegação, chip e botão de fechamento (`48px–52px` para CTAs primários).
- **Cantos concêntricos (`charles-unslop`):**
  - Container externo `rounded-3xl` (`24px`) com `padding: 16px` ou `20px` acomoda cards internos `rounded-2xl` (`16px`) mantendo espaçamento uniforme nas curvas.

---

## 2. Tipografia 1:1 sem Ativos Proprietários

| Papel | Fonte no Duolingo | Substituto Livre 1:1 no `stude.now` | Pesos & Escala |
|---|---|---|---|
| **Display, Botões & UI Principal** | `Feather Bold` / `DIN Round` *(proprietárias — proibidas)* | **`@fontsource-variable/nunito`** (`--font-sans`, SIL OFL) | `700`–`900` em títulos (`h1`, `h2`), labels de botão e contagem de XP; `500`–`600` em corpo de texto legível. |
| **Texto de Leitura / Preços** | Sans geométrica | **`Newsreader Variable`** (`--font-serif`) preservada para trechos citados/editorial e seletor `font-serif` existente | `500`–`600` |
| **Contadores, Atalhos & Deltas** | Monoespaçada / tabular | **`JetBrains Mono Variable`** (`--font-mono`) | `600`–`700` com `tabular-nums` para evitar tremor horizontal durante contagem de XP, tempo e intervalos FSRS. |

---

## 3. Paleta Semântica & Guardrail Estrito WCAG `>= 4.5:1`

> **Lição crítica de contraste:** O verde vibrante clássico do Duolingo (`#58CC02`) com texto branco puro `#FFFFFF` atinge apenas `~2.1:1`, reprovando em auditorias WCAG AA (`>= 4.5:1`) e nos testes E2E em modo escuro. Por isso, separamos **cor de superfície com texto branco** da **cor de brilho/indicador visual**.

| Papel Semântico | Token Claro | Token Escuro | Uso na Interface | Contraste com `#FFFFFF` |
|---|---|---|---|---|
| **Papel / Fundo Principal** | `--paper: #FBF8F1` | `--paper: #13161B` | Fundo base com micro-grade pontilhada (`22px`) | — |
| **Superfície / Card** | `--surface: #FFFFFF` | `--surface: #1A1E25` | `CaptureBox`, `QuestionCard`, opções, modais | — |
| **Borda Estrutural** | `--line: #E4DCCE` / `--line-strong: #CFC4B0` | `--line: #2D333F` / `--line-strong: #3B4252` | Contornos `2px` dos cards e botões neutros | — |
| **Ação Primária / Sucesso** | `--emerald: #158A43` · `--emerald-dark: #0F6631` | `--emerald: #15803D` · `--emerald-dark: #0D5B2A` | Botões primários (`Confirmar`, `Começar`), feedback positivo | **`>= 4.5:1` garantido** |
| **Brilho / Progresso Duolingo** | `--emerald-bright: #58CC02` · `--emerald-glow: #89E219` | `--emerald-bright: #58CC02` · `--emerald-glow: #89E219` | **Apenas** preenchimento da barra de progresso gloss, ícones de check e acentos gráficos (nunca fundo de texto branco) | Decorativo / gráfico |
| **Seleção / Pista / Info** | `--cobalt: #225DA0` (`--cobalt-accent: #1CB0F6` só borda/ícone) | `--cobalt: #2563EB` (`--cobalt-accent: #38BDF8` só borda/ícone) | Estado selecionado da alternativa, link secundário, botão `Pista`, checkout global | **`>= 4.5:1` com branco** |
| **Sequência / XP / Metas** | `--amber: #E59008` · `--amber-dark: #B46200` | `--amber: #D97706` · `--amber-dark: #9A4E00` | Chama de ofensiva, badges de XP, metas diárias, escudo | — |
| **Erro / Coração / Exclusão** | `--coral: #D42C3D` · `--coral-dark: #A61B2B` | `--coral: #DC2638` · `--coral-dark: #9F1239` | Feedback de erro, corações de foco, FSRS `Errei`, gatilho de exclusão | **`>= 4.5:1` com branco** |
| **Bônus / Pro / Dica** | `--plum: #6D28D9` | `--plum: #7C3AED` | Combo 3x+, multiplicador XP, selos de economia | **`>= 4.5:1` com branco** |

---

## 4. Grade Responsiva (Desktop `1280px+` · Mobile `390px` & `320px`)

### Desktop (`lg:` `>= 1024px`) — Espelho da Barra Lateral Esquerda Duolingo
- **Sidebar fixa à esquerda (`w-[244px]`):**
  - Topo: Marca `stude.now` + mini-avatar `"Brio"`.
  - Centro: Exatamente **3 itens de navegação** em pílula alta (`min-h-[48px]`, `rounded-2xl`, borda `2px` transparente no repouso e borda `--cobalt-accent` + fundo `--cobalt-soft` no ativo):
    1. `Início` (`/`)
    2. `Estudar` (`/estudar`)
    3. `Conta` (`/conta`)
  - Rodapé da sidebar: `StreakBadge compact` (`"1 dia"` como texto visível isolado), pílula de XP, seletor compacto de idioma (`LanguageSelector`), botão de som (`SFX`) e `ThemeToggle`.
- **Área principal:** Centralizada com largura máxima editorial (`max-w-3xl` na Home/Estudar/Conta e `max-w-2xl` durante `QuizSession` para leitura sem fadiga ocular).

### Mobile (`< 1024px`, validado de `320px` até `430px`)
- **Cabeçalho superior enxuto (sticky):**
  - Máximo de elementos para evitar quebra ou overflow horizontal em `320px`:
    - Esquerda: Marca `stude.now` (compacta).
    - Direita: Pílula compacta de `Streak + XP` + `ThemeToggle` (`>= 44×44px`).
  - *Regra de despoluição:* `LanguageSelector` e alternador de som ficam na barra lateral no desktop e na página `/conta` no mobile — nunca apertados no cabeçalho mobile.
- **Barra inferior fixa (3 abas):**
  - `grid-cols-3`, `min-h-[60px]`, respeitando `env(safe-area-inset-bottom)`.
  - Cada aba possui ícone claro + rótulo curto com `min-w-0` e `truncate`/`leading-snug` para comportar idiomas longos (`de`, `fr`, `pt-BR`) e scripts CJK/Devanagari (`ja`, `ko`, `zh-CN`, `hi`) sem overflow.
- **Regra universal de layout:** `overflow-x: clip` no container raiz; todos os flex/grid items com `min-w-0`; botões em `QuizSession` e `/conta` empilham limpos em `320px` e alinham em linha a partir de `sm:`.

---

## 5. Anatomia das 4 Telas Principais (1:1)

1. **`/` (`Início` — `HomeClient` + `CaptureBox`):**
   - Faixa sutil no topo com micro-fala do mascote `"Brio"` + indicador de meta diária (sem bloquear a caixa).
   - `CaptureBox` imediata com 4 tabs táteis (`Nota`, `PDF`, `Foto`, `Áudio`), área de colagem/upload limpa e CTA verde 3D `Gerar 5 questões`.
   - Zero cards de área na Home.
2. **`/estudar` (`StudyClient`):**
   - `ReadinessRing` + botão primário `Iniciar revisão` (`start-quiz-btn`) + contador de devidos + fila agregada de materiais (`materials-aggregate`) + modo erros + exportação Anki CSV + missões diárias (`DailyQuestsCard`).
3. **`QuizSession` (Tela de Lição Focada):**
   - **Cabeçalho da lição:** Botão fechar (`X`, `>= 44px`), barra de progresso segmentada gloss (`ProgressBar` exibindo `X de 5 questões`), indicador de combo/XP e corações de foco (`5` corações não-bloqueantes).
   - **Corpo:** `QuestionCard` com `question-stem`, botão `Ver pista` (`HintButton`) e `OptionList` (`A`–`E`, atalhos `1`–`5`, estado selecionado em cobalto suave + borda `2px` cobalto).
   - **Rodapé / Drawer de Feedback (`answer-feedback`):** Botão fixo `Confirmar` antes da resposta; ao confirmar, **drawer slide-up** colorido (`--emerald-soft` no acerto / `--coral-soft` no erro) com reação do `"Brio"`, pílula `+10 XP`, explicação curta, `SourceExcerpt` colapsável e 4 botões táteis FSRS (`Errei`, `Difícil`, `Bom`, `Fácil`).
   - **Tela de Conclusão (`batch-complete`):** Mascote celebrando + `CelebrationBurst`, nota em destaque (`batch-grade`), 3 mini-cards métricos (`XP Ganho`, `Acertos`, `Sequência`), calendário semanal de 7 bolinhas, botão `Compartilhar resumo` (`ShareResultCard`), `Fazer outro lote` e `Abrir Estudar`.
4. **`/conta` (`ContaPage`):**
   - Perfil, status do plano/trial, meta diária (`5 / 10 / 15`), seletor de idioma (10 línguas) + toggle de som, 5 planos estritamente do mais barato ao mais caro (`boost` → `anual`) com suporte a Pix (BR) e Cartão Global (Stripe/Polar USD), `"Ver guia rápido"`, e seção LGPD escondida atrás do botão `"Exclua sua conta"`.
