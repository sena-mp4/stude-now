# Insights do Reel `Dg2mDu4Rx75` — 17 regras de acabamento de UI

- **Fonte:** `https://www.instagram.com/reel/Dg2mDu4Rx75/`
- **Autor:** Charles Liu (`@charles.unemployed`)
- **Publicado em:** 12/12/2026
- **Specs verificadas (`ffprobe`):** `39,703s`, `720×1280`, `30 fps`, H.264, AAC `44100 Hz` estéreo (`5.352.516 bytes`)
- **Engajamento observado (`.info.json`):** 15.230 curtidas · 5.684 comentários
- **Título na tela:** `17 Design Polish Tips to Give Claude (Before you publish)`
- **Descrição original:** `"How many of these does your site already do? Comment 'POLISH' and I'll send you my polish skill + the whole prompt"`

---

## Os 17 pontos falados no vídeo (transcrição direta)

Na fala de abertura, o autor monta um prompt direto para IA: *"Hey Claude, I really don't want my vibe-coded website to look vibe-coded, so please..."* e apresenta 17 pares de `Antes / Depois`:

1. **Menos linhas de alinhamento (`Fewer alignment lines`):** *"One stray edge is what looks off."* — evitar múltiplos recuos e desalinhamentos sutis entre ícones, texto e botões.
2. **Meta tags + imagem de preview (`Meta tags + preview image`):** adicionar metadados Open Graph e imagem de compartilhamento.
3. **24 fps ou mais em animações (`24 fps or more`):** *"Below that, motion looks choppy."* — não deixar animações caírem abaixo de 24 fps.
4. **Todos os tons na mesma matiz (`All shades the same hue`):** manter bordas, fundos e sombras derivando da mesma família cromática da superfície.
5. **Botões em uma linha (`Buttons on one line`):** *"Long labels break on small phones."* — nunca deixar o texto de botão quebrar em duas linhas no celular.
6. **Gradientes suavizados (`Eased gradients`):** *"Straight fades leave a hard line."* — evitar gradiente linear simples que cria faixa seca; usar paradas intermediárias suaves.
7. **Zeros cortados em código (`Slashed zeros in code`):** *"So nobody mixes up 0 and O."* — usar zero com barra/ponto em códigos de acesso, tokens e OTPs.
8. **Fade de elementos sobrepostos em grupo (`Fade overlaps as a group`):** *"Fading each one reveals the overlaps."* — em pilhas de avatares ou cards sobrepostos, aplicar `opacity` no contêiner pai e não em cada item separado.
9. **Destaques vazam além do texto (`Highlights stick out`):** *"Or the active row jumps sideways."* — em itens de menu ativos, usar padding horizontal no fundo destacado para que o texto permaneça alinhado na mesma coluna vertical.
10. **Usar o design system (`Use my design system`):** *"Keep the meaning, change the shade."* — reutilizar tokens semânticos de cor/superfície em vez de cores soltas de fora da paleta.
11. **Nunca remover o anel de foco (`Keep the focus ring`):** manter contorno visível de teclado (`:focus-visible`).
12. **Nada rola na horizontal (`Nothing scrolls sideways`):** *"Otherwise the page wiggles on phones."* — impedir overflow horizontal acidental no viewport móvel.
13. **Sem fonte fina em texto pequeno (`No thin small text`):** *"Thin strokes vanish at small sizes."* — evitar pesos `100`/`200` em rótulos pequenos.
14. **Urgência em palavras, não só em vermelho (`Urgency in words`):** *"Not everyone can see red."* — comunicar erro ou prazo com texto claro, não apenas cor.
15. **Telas cheias em `svh` (`Full screens in svh`):** *"Hiding the address bar moves nothing."* — preferir `100svh` ao invés de `100dvh`/`100vh` onde o salto da barra do navegador móvel incomoda.
16. **Sombras tingidas sobre fundo colorido (`Tint shadows on color`):** *"Gray shadows look dirty on color."* — sobre botões ou cards coloridos, tingir a sombra com a própria cor (mais escura/saturada) em vez de cinza neutro.
17. **Aspas pendentes fora da margem (`Hang quote marks`):** *"Then every line starts on one edge."* — deslocar aspas de abertura para fora da coluna principal de texto para alinhar o início das linhas.

Fechamento do vídeo: *"And please, as usual, make no mistakes. Comment polish and I'll send you my polish skill."*

---

## Mapeamento concreto para o `stude.now`

Mantendo os invariantes travados do produto (3 abas: `Início`, `Estudar`, `Conta`; `CaptureBox` direto na home `/`; 10 idiomas 1:1; 5 planos; gasto R$ 0,00):

### O que já está de acordo (verificado no código)
- **#10 Design system:** tokens semânticos em `src/app/globals.css` (`--paper`, `--ink`, `--emerald`, `--amber`, `--coral`, `--cobalt`, `--line-strong`).
- **#11 Focus ring:** `src/app/globals.css:186-188` define `:focus-visible { outline: 2px solid var(--emerald-ink); outline-offset: 2px; }`.
- **#12 Sem rolagem horizontal da página:** `src/app/globals.css:167` já define `overflow-x: clip`. (Rolagens horizontais intencionais existem apenas em chips de filtro e fórmulas KaTeX.)
- **#13 Sem texto pequeno fino:** nenhuma ocorrência de `font-thin` ou `font-extralight` nos principais componentes de `src/ui/` e `src/app/`.
- **#7 (parcial) Números tabulares:** `tabular-nums` já é aplicado em contadores, timers e badges (`AppShell.tsx`, `QuizSession.tsx`, `ReadinessRing.tsx`, `CommitmentTrackCard.tsx`, `DailyQuestsCard.tsx`, `StreakBadge.tsx`).

### O que vale atualizar em próxima rodada (sem quebrar invariantes)

| Prioridade | Regra do Reel | Estado atual no `stude.now` | Ajuste concreto |
|---|---|---|---|
| **Alta** | **#2 Meta tags + imagem de preview** | `src/app/layout.tsx:15-27` define `openGraph` e `twitter: { card: "summary" }`, mas **sem `images`** (quando o link é compartilhado no WhatsApp/Instagram/X não aparece miniatura do card). | Gerar `public/og-image.png` (`1200×630`, paleta papel `#FBF8F1` + verde `#158A43` + `DM Sans` + `Newsreader`), adicionar `images` em `openGraph` e `twitter`, e trocar `card` para `"summary_large_image"`. |
| **Alta** | **#5 Botões em uma linha** | Com 10 idiomas (especialmente `de`, `fr`, `es`, `hi`), labels de botão podem quebrar em telas de `360px` se não houver checagem ou `whitespace-nowrap`. | Auditar CTAs principais e botões de ação em `360px` nos idiomas longos (`de`, `fr`, `es`, `hi`) e aplicar textos curtos ou `whitespace-nowrap` com truncagem segura onde couber. |
| **Média** | **#15 `svh` em telas cheias** | `src/app/globals.css:173`, `src/app/layout.tsx:48`, `src/app/error.tsx:20` e `src/ui/OnboardingModal.tsx:107` usam `100dvh` / `min-h-dvh`. | Avaliar troca de `min-h-dvh` para `min-h-svh` (ou `min-h-svh` no shell fixo e modais) para evitar salto de altura quando a barra de endereço do Safari/Chrome retrai durante a rolagem. |
| **Média** | **#7 `slashed-zero` em códigos** | `tabular-nums` está presente, mas não há `slashed-zero` (`font-variant-numeric: slashed-zero tabular-nums`). | Aplicar `slashed-zero` especificamente em códigos de turma (`/t/...`), códigos de indicação/convite e campos de código de verificação para não confundir `0` com `O`. |
| **Média** | **#14 Urgência em palavras** | O app já descreve estados de erro em texto (`safe-fetch.ts` e avisos inline), mas vale revisar badges vermelhos/âmbar apenas numéricos ou icônicos. | Conferir se todo estado crítico (prazo de prova D-0/D-1, erro de envio, cota esgotada) traz palavra explícita (`Hoje`, `Atrasada`, `Sem conexão`) além da cor. |
| **Média** | **#16 Sombras tingidas sobre cor** | Botões e cards em fundo verde/âmbar/coral não devem herdar sombra cinza neutra. | Revisar `box-shadow` sobre superfícies coloridas (`.tactile-btn`, cards de plano/promo) para usar sombra derivada do próprio matiz (`rgba` do verde/âmbar escuro). |
| **Baixa** | **#1 / #9 Alinhamento e destaque ativo** | Revisar listas com item selecionado (abas/filtros/menu de idioma) para garantir que o texto não desloque horizontalmente ao ganhar fundo ativo. | Conferir padding horizontal fixo nos estados normal e ativo. |
| **Baixa** | **#8 Fade em grupo** | Sempre que houver avatares ou badges sobrepostos (ex.: prova social ou ícones empilhados), aplicar transição de opacidade no contêiner pai. | Regra de revisão para novos componentes de UI e templates HyperFrames. |
| **Baixa** | **#17 Aspas pendentes** | Nenhuma regra `hanging-punctuation` em `src/app/globals.css`. | Aplicar `hanging-punctuation: first allow-end;` ou recuo negativo leve onde houver citações longas em `Newsreader`. |
| **Baixa** | **#3 / #6 FPS e gradientes em marketing** | Templates HyperFrames já operam a `30 fps` (acima dos `24 fps` mínimos). | Incluir verificação de gradientes suaves (sem faixa seca) nos próximos templates em `marketing/motion-templates/`. |

---

## Como usar os insights no marketing do `stude.now`

1. **Formato de vídeo copiável:** o próprio `Dg2mDu4Rx75` é um ótimo molde de lista rápida (39s, título fixo no topo, lista numerada acumulando nos dois lados da cabeça, cards `Antes / Depois` entrando embaixo no ritmo da fala e CTA `"Comenta <PALAVRA>"`). Dá para adaptar direto para `"10 erros antes da prova (Antes / Depois)"`.
2. **Posicionamento de produto:** os pontos de acabamento acima reforçam uma narrativa honesta em PT-BR — *"estudar sem visual cansativo, sem botão quebrando no celular e sem perder progresso quando a internet cai"*.
3. **Checklist de pré-publicação:** as regras #2 (preview image), #3 (24+ fps), #5 (botões em uma linha), #11 (focus ring) e #12 (zero overflow horizontal) viram itens rápidos de verificação antes de divulgar cada lançamento do `stude.now`.
