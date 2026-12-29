# Referências de Estilo em Reels — `stude.now`

Análise direta de quatro Reels do Instagram usados como referência de produção para o `stude.now`. Todos foram baixados localmente em `720×1280` com `yt-dlp`, medidos com `ffprobe` e inspecionados frame a frame com áudio ou transcrição. Nenhum dado foi estimado.

**Área segura obrigatória nos templates do `stude.now` (`1080×1920`):** `x:[120..770]`, `y:[296..1240]`. Tudo o que carrega informação (título, placar, badge, legenda, card de UI e CTA) precisa caber nessa janela para não ficar atrás dos botões do Reels/TikTok ou da barra inferior.

---

## Resumo comparativo

| ID / Perfil | Prioridade | Specs reais (`ffprobe`) | Engajamento observado (`.info.json`) | Papel na produção `stude.now` |
|---|---|---|---|---|
| `DhUoS1tNWP9` (`@rdutkevych`, Roman Dutkevych) | **Alta (prioridade)** | 30,14s · 24 fps · 720×1280 · H.264 + AAC 44,1 kHz estéreo (9,49 MB) | 415.079 curtidas · 3.475 comentários (24/12/2026) | Simulação tática aérea com HUD editorial, placar em tempo real e barra de fases |
| `DgFl0KIC3Tq` (`@floofysocials`, mia rees-king) | **Mestre visual** | 86,72s · 30 fps · 720×1280 · H.264 + AAC 44,1 kHz estéreo (7,99 MB) | 50.576 curtidas · 813 comentários (23/11/2026) | Colagem editorial Swiss-Pop, cortes secos e gancho radial (ver também [`video-reverse-engineering-14.md`](./video-reverse-engineering-14.md)) |
| `DhXyAOuxExj` (`@directorhafez`, Mr. Moss) | Secundária | 56,16s · 20 fps · 720×1280 · H.264 + AAC 96 kHz estéreo (6,42 MB) | 19.367 curtidas · 144 comentários (25/12/2026) | Esquete narrativa com estética low-poly PS2, diálogo seco e corte de reação |
| `Dg_AUNSu01C` (`@remonbiz`, Legasse Remon) | Secundária | 51,62s · 30 fps · 720×1280 · H.264 + AAC 44,1 kHz estéreo (3,10 MB) | 16.937 curtidas · 6.037 comentários (15/12/2026) | Estrutura de vídeo-investigação em tela escura com provas flutuantes e CTA por palavra-chave |

---

## 1. `DhUoS1tNWP9` — `@rdutkevych` (**Prioridade**)

- **Link:** `https://www.instagram.com/rdutkevych/reel/DhUoS1tNWP9/`
- **Descrição original:** `"My best work so far"`
- **Specs observadas:** `30,136s`, `720×1280`, `24 fps` (cadência cinematográfica), H.264, AAC `44100 Hz` estéreo, `9.494.369 bytes`.
- **O que aparece na tela:** Reconstrução aérea da Batalha de Canas (`CANNAE · 216 BC`). Um plano contínuo de cima mostra blocos de infantaria romana (vermelho-escuro) avançando contra a formação cartaginesa (preto/carvão) e sendo cercados pela cavalaria em tempo real até o placar romano zerar (`76,000 → 0`).

### Receita visual
- **Paleta:** Areia/terra texturizada de fundo (`#A98B5E`–`#6E5638`), verde-oliva seco na margem do rio à direita, vermelho-tijolo (`#8E2420`) para Roma, carvão (`#1E1C1A`) para Aníbal, creme (`#F5F0E6`) nos textos principais, verde-menta/turquesa (`#6EC4A7`) na barra/callouts de Aníbal e âmbar/dourado (`#D9A441`) na barra de progresso das 7 fases.
- **Tipografia:** Sans geométrica condensada em caixa alta para título (`CANNAE`) e grandes contadores numéricos (`76,000` / `50,000`), combinada com monoespaçada para telemetria (`REC 00:00:23`, `INF 70,000`, `CAV 6,000`, `ALT 1553 M`, `PHASE 01 / 07`, `CAM 01`). Todos os números usam largura tabular para não tremer durante a contagem.
- **Enquadramento e camadas:** Câmera top-down única com leve zoom-in/rotação contínua (`ALT 1553 M → 995 M → 1014 M`). Moldura de visor aéreo com cantoneiras finas brancas delimitando a área de ação central. Rótulos rastreados no campo (`[ HANNIBAL ]`, `[ CAVALRY ]`) ligados por linha fina reta.
- **Cortes e movimento:** Zero cortes de cena. A retenção vem da mudança contínua de estado: o centro cede (`PHASE 02 / 07`), os flancos fecham (`PHASE 03 / 07`), a cavalaria fecha atrás (`PHASE 04 / 07`), o cerco encolhe (`PHASE 06 / 07`) e o placar despenca em aceleração até `0`.
- **Overlays:**
  - Topo: `REC 00:00:XX` à esquerda, `AERIAL RECON` à direita; título grande + ano; dois placares lado a lado com barra de proporção e sub-contagem (`INF` / `CAV`).
  - Base: `PHASE XX / 07` + `ALT XXXX M`, linha segmentada em 7 blocos âmbar, título curto da fase (`ROME ADVANCES`, `THE CENTER GIVES WAY`, `ROME SURROUNDED`, `HANNIBAL WINS`) e rodapé técnico (`BATTLE RECONSTRUCTION` / `CAM 01`).
- **Áudio e SFX:** Trilha épica tensa com pulso de bateria e coral/sintetizador crescente. Efeitos secos de impacto/boom nas viradas de fase e textura sonora densa na colisão final (`00:24–00:28`).

### Como reproduzir no HyperFrames / FFmpeg dentro de `x:[120..770]`, `y:[296..1240]`
- No `1080×1920`, colocar o fundo texturizado (papel/mesa de prova ou mapa de matéria) em tela cheia, mas travar o placar superior, o visor com cantoneiras e a barra de fases dentro de `x:[120..770]`, `y:[296..1240]`.
- Manter `24 fps` (ou `30 fps` quando misturado com capturas de UI real do `stude.now`).
- Usar `font-variant-numeric: tabular-nums` no HyperFrames e animar contadores com `gsap.fromTo` sobre um objeto numérico proxy (sem `Math.random()`).
- Usar linhas segmentadas de fase (`PHASE 01 / 04`) para dar sensação de progresso inevitável até o final do vídeo.

### Ângulos concretos de roteiro para `stude.now`
1. **Simulação de matéria acumulada:** `"SEMANA DE PROVA · D-3"` — 80 slides vermelhos no centro (`PÁGINAS PENDENTES: 80 → 0`) contra blocos de estudo ativo no `stude.now` (`QUESTÕES FEITAS: 0 → 20`), avançando em 4 fases (`PDF ENVIADO` → `5 QUESTÕES` → `FILA DE ERROS` → `PRONTIDÃO 87%`).
2. **Comparativo de retenção em 30s:** dois contadores lado a lado (`RELER RESUMO` vs `TESTE ATIVO + FSRS`) com pontos representando conceitos que somem em 7 dias contra pontos que ficam travados na fila de revisão.

---

## 2. `DgFl0KIC3Tq` — `@floofysocials` (Mestre Visual — referência cruzada)

- **Link:** `https://www.instagram.com/floofysocials/reel/DgFl0KIC3Tq/`
- **Registro anterior:** já catalogado como `#1` em [`video-reverse-engineering-14.md`](./video-reverse-engineering-14.md) e base do [`master-style-guide.md`](./master-style-guide.md).
- **Specs verificadas agora (`ffprobe`):** `86,724s`, `720×1280`, `30 fps`, H.264, AAC `44100 Hz` estéreo, `7.985.157 bytes`. Confirma os valores anteriores.
- **Resumo do que foi reconferido na inspeção:** Abertura em fundo branco `#FFFFFF` com frame central e 8 recortes verticais em volta (`"don't let ai steal / ur editing style"`). Alternância seca entre papel claro, tela cheia magenta `#F800B0` e câmera limpa. Na marca de `01:00–01:04`, sequência rápida de um conceito por vez (`one spot`, `one format`, `one font`, `one text placement`, `one overlay`). Na fala, a criadora defende usar IA nos bastidores, mas manter padrão visual fixo e repetível para não sumir no feed.
- **Reprodução na zona segura `x:[120..770]`, `y:[296..1240]`:** Posicionar headline superior, frame central e legenda de 1–3 palavras nessa caixa, mantendo apenas a cor cheia (`#FBF8F1` ou `#158A43`) e recortes decorativos secundários fora dela.
- **Ângulo `stude.now`:** Manifesto curto de 20–30s (`"para de estudar com resumo genérico"`), trocando o magenta por `--emerald` (`#158A43`) e papel `--paper` (`#FBF8F1`), fechando com a sequência rápida `um pdf` → `cinco questões` → `nota na hora` → `revisão marcada`.

---

## 3. `DhXyAOuxExj` — `@directorhafez`

- **Link:** `https://www.instagram.com/directorhafez/reel/DhXyAOuxExj/`
- **Descrição original:** `"5:20. You met me at a very Claude time in my life."`
- **Specs observadas:** `56,159s`, `720×1280`, `20 fps`, H.264, AAC `96000 Hz` estéreo, `6.422.172 bytes`.
- **O que aparece na tela:** Esquete de comédia seca em 3D low-poly estilo PS2. Um jovem de óculos escuros e moletom está no notebook às 5h19 esperando o limite do Claude resetar às 5h20 enquanto a mãe o confronta na cozinha. Ele entrega um site local de corte de grama ("Lawn Care") feito em segundos e repete a piada de *Clube da Luta*: `"Mom. You met me at a very Claude time in my life."`

### Receita visual
- **Paleta:** Cozinha noturna quente em marrom-escuro/oliva (`#3B2F23`, `#594632`), janela azul-acinzentada ao fundo (`#384A5E`), luz de tela fria no rosto e amarelo-gema (`#F7D13D`) nas legendas embutidas.
- **Tipografia:** Legenda simples em sans negrito amarelo com contorno/sombra escura leve, uma frase por fala, centralizada na base.
- **Enquadramento e cortes:** Campo e contracampo clássico de sitcom: plano aberto de dois personagens → close do filho → close da mãe → plano do relógio do micro-ondas virando `5:19 → 5:20` → tela do notebook virada para a câmera. Cada fala tem seu próprio corte seco (~2–3s por plano).
- **Motion e áudio:** Textura levemente facetada (low-poly), `20 fps` dando ar retrô de jogo antigo. Vozes secas e calmas com música eletrônica discreta no fundo e efeito de notificação no instante em que o site fica pronto (`00:28`).

### Reprodução no HyperFrames / FFmpeg dentro de `x:[120..770]`, `y:[296..1240]`
- O projeto já tem um template na direção retrô em `marketing/motion-templates/template-faceless-retro.html` (`retro-cram-23h40`).
- Em peças sem vídeo 3D gerado por ferramenta paga (mantendo R$ 0), reproduzir o clima com fundo escuro noturno, fonte monoespaçada para o relógio (`23:59 → 00:00`), cortes secos a cada fala (1,5–2,5s) e legendas amarelas curtas dentro de `x:[120..770]`, `y:[296..1240]`.

### Ângulos concretos para `stude.now`
1. **Esquete da véspera de prova:** diálogo rápido às `02:14` entre o aluno e o colega de quarto (`"Por que você tá acordado?"` / `"Faltam 80 slides pra P1"` / `"Joga no stude.now e vai dormir depois de 5 questões"`).
2. **Contraste de tempo no micro-ondas/relógio:** mostrar o relógio andando 1 minuto enquanto um PDF vira um lote pronto de questões.

---

## 4. `Dg_AUNSu01C` — `@remonbiz`

- **Link:** `https://www.instagram.com/reels/Dg_AUNSu01C/`
- **Descrição original:** `"Comment LAUNCH for the full marketing playbook 🚀 ..."` (vídeo patrocinado pela LaunchVideo).
- **Specs observadas:** `51,615s`, `720×1280`, `30 fps`, H.264, AAC `44100 Hz` estéreo, `3.100.844 bytes`.
- **O que aparece na tela:** O apresentador usa terno e headset em fundo verde-escuro com vinheta pesada, no estilo transmissão vintage. Acima do quadro fica uma faixa preta fixa com título em branco (`"22yo engineer exposes how AI startups market & raise millions"`). Durante a fala, prints de tweets, logos (`YC`, `a16z`), manchetes e métricas (`13M Views`, `9.7M Views`, `7M Views`, `$280M`) entram e saem por cima do quadro.

### Receita visual
- **Paleta:** Preto absoluto (`#000000`) nas faixas superior/inferior, fundo esverdeado escuro no vídeo (`#1D231A`), texto creme/branco nas legendas e destaque dourado suave (`#F2D27A`) apenas no CTA final (`LAUNCH`).
- **Tipografia:** Sans bold branca com contorno fino no título fixo do topo; **serifa fina** (estilo editorial) nas legendas de 2–4 palavras no centro superior do quadro. Essa troca entre título sans fixo e legenda serifada cria um contraste visual limpo e fácil de copiar no `stude.now` (que já usa `DM Sans` + `Newsreader`).
- **Enquadramento e cortes:** Plano fixo do apresentador deslocado para a direita, deixando o lado esquerdo livre para os cards de prova (prints, logos, números). Zero troca de câmera; o ritmo vem dos overlays a cada 2–3s.
- **CTA:** Uma palavra grande em dourado (`LAUNCH`) nos últimos 2 segundos combinada com pedido direto para comentar e receber o documento.

### Reprodução no HyperFrames / FFmpeg dentro de `x:[120..770]`, `y:[296..1240]`
- Encaixar o título fixo (`DM Sans 800`), a legenda serifada (`Newsreader`), o card de prova à esquerda e a palavra-chave final (`PROVA` ou `ESTUDO`) dentro de `x:[120..770]`, `y:[296..1240]`.
- Ótimo formato para carrosséis em vídeo ou Reels educativos onde você mostra prints reais da interface (ou do fluxo de aprovação) sem precisar editar múltiplas câmeras.

### Ângulos concretos para `stude.now`
1. **Explicação em 4 passos:** `"Por que quem lê resumo na véspera esquece tudo na hora da prova"` — apresentador ou avatar à direita, prints curtos de PDF / revisão espaçada / prontidão à esquerda, fechando com `"Comenta PROVA"`.
2. **Bastidor de produto:** `"Como o stude.now transforma 1 foto de lousa em revisão agendada"` usando `Newsreader` na legenda principal e `DM Sans` no cabeçalho fixo.

---

## Referência suplementar de motion de UI (`@rocky_animates`)

- **Arquivo local:** [`../design-refs/05-exemplos-usuario/motion-ui-duolingo-kinetic-ref1.mp4`](../design-refs/05-exemplos-usuario/motion-ui-duolingo-kinetic-ref1.mp4)
- **Specs:** `21,50s`, `576×1024`, `30 fps`.
- **Papel:** referência de micro-animações de UI e transições para reels de celebração e reação de estudante (ver notas de produto em [`../design-refs/05-exemplos-usuario/README.md`](../design-refs/05-exemplos-usuario/README.md)).

### Elementos úteis para adaptar dentro de `x:[120..770]`, `y:[296..1240]`
- **Pílula flutuante elástica (`GOAL REACHED`):** selo pill com entrada em mola e rolagem rápida do contador (`tabular-nums`) para marcar meta diária batida ou lote concluído.
- **Colour-flood em verde `#158A43` com check:** corte seco em tela cheia verde com ícone de confirmação central antes de voltar para o card de UI.
- **Indicador de digitação (`...`) virando mensagens empilhadas:** bolha de digitação que abre em pilha de balões com mola (`spring`) — bom para reels de reação de alunos no grupo da turma.
- **Observação de escopo:** o quadro de leaderboard desse vídeo vale apenas como referência de movimento de lista; o `stude.now` v1 não tem ranking global.
