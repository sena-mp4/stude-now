# Guia de Estilo Mestre de Motion Graphics — `stude.now`

**Referência Mestre Visual:** `https://www.instagram.com/p/DgFl0KIC3Tq/` (`@floofysocials`, 86,72s, 720×1280, 30 fps)  
**Complemento Técnico de Pipeline:** `#8` (`@viralex.aii`) + `#12` (`@joanna.stoffregen` — Regra das 3 Camadas: Design + Motion + Taste em HyperFrames) + `#13` (`@arjay_the_dev` — diagramas editoriais claros)  
**Catálogo Detalhado de Referências em Reels:** [`reel-style-references.md`](./reel-style-references.md)

| Reel / Perfil | Prioridade | Specs | Uso no `stude.now` |
|---|---|---|---|
| `DhUoS1tNWP9` (`@rdutkevych`) | Alta | 30,14s · 24 fps · 720×1280 | Simulação tática aérea com HUD editorial, contadores tabulares e barra de fases |
| `DgFl0KIC3Tq` (`@floofysocials`) | Mestre | 86,72s · 30 fps · 720×1280 | Colagem Swiss-Pop, cortes secos e gancho radial |
| `DhXyAOuxExj` (`@directorhafez`) | Secundária | 56,16s · 20 fps · 720×1280 | Esquete narrativa retrô noturna com cortes secos de diálogo |
| `Dg_AUNSu01C` (`@remonbiz`) | Secundária | 51,62s · 30 fps · 720×1280 | Quadro fixo escuro com provas à esquerda, legenda serifada e CTA por palavra-chave |

---

## 1. Essência da Referência Mestre (`#1` `@floofysocials`)

O que torna `#1` imediatamente reconhecível no feed (evitando a estética genérica bege/roxa de "IA SaaS"):
1. **Colagem editorial Swiss-Pop em alto contraste:** fundo branco de papel limpo alternando em **cortes secos** com telas cheias da cor-acento vibrante e preto absoluto.
2. **Tipografia neo-grotesca em caixa baixa (`lowercase-first`):** direta, conversacional, sem excesso de pontuação ou maiúsculas gritadas (`para de estudar no caos`, `seu pdf virou 10 questões`).
3. **Gancho radial nos primeiros 3 segundos (`0.0s–3.5s`):** frame central do apresentador ou tela do produto cercado por 6 a 8 recortes/prints que entram em "pop" a cada `0,33s` (10 frames a 30 fps).
4. **Legendas centrais de 1 a 3 palavras por batida:** legibilidade instantânea no celular, sem blocos de parágrafo.
5. **Etiquetas em caixas retas/pílulas com borda marcada (`2px–3px`)** e setas de transformação (`antes → depois`) ligando dois frames recortados.
6. **Cortes secos com causa (sem dissolve preguiçoso):** entrada seca (`scale 0.85 → 1.0` ou pop instantâneo de 2–3 frames) sincronizada com SFX de `pop`, `whoosh` ou `tick`.

---

## 2. Sistema de Cores `stude.now` Adaptado ao Estilo `#1`

Mantemos a identidade editorial de papel do `stude.now` (`src/app/globals.css`), com contraste calibrado para leitura rápida em `1080×1920`:

| Papel no Frame | Token `stude.now` | Hex | Uso no Motion Graphics |
|---|---|---|---|
| **Fundo Claro Editorial** | `--paper` / `--surface` | `#FBF8F1` / `#FFFFFF` | Fundo principal dos beats de colagem e cards recortados |
| **Fundo de Contraste / Ação** | `--emerald` | `#158A43` | Tela cheia de impacto (equivalente ao `#F800B0` de `#1`) e CTA principal |
| **Fundo Escuro (Modo Tutorial #8)** | `--ink` / Dark Canvas | `#13161B` / `#1F1D1A` | Textos de alto contraste, bordas `2.5px` e modo escuro técnico |
| **Erro / Dor / Antes** | `--coral` | `#D42C3D` | Selos de erro, alertas de procrastinação, estado "Antes" |
| **Destaque / Metadado** | `--amber` / `--cobalt` | `#E59008` / `#225DA0` | Badges de timer, contadores (`1..10`), setas e tags de PDF/Foto |
| **Texto sobre Verde/Escuro** | — | `#FFFFFF` / `#FBF8F1` | Legendas centrais e headlines em cards cheios |

---

## 3. Tipografia e Hierarquia (`1080×1920`, 30 fps)

Usa fontes já empacotadas no projeto (`src/app/globals.css`) e/ou suportadas nativamente pelo HyperFrames (`Inter`, `JetBrains Mono`):

| Elemento | Família | Peso / Estilo | Tamanho (1080×1920) | Regra |
|---|---|---|---|---|
| **Headline de Gancho** | `DM Sans` / `Inter` | `800–900`, **caixa baixa** | `76–96px`, `line-height: 0.96`, `letter-spacing: -0.03em` | Máx. 2 linhas acima e/ou abaixo do frame central |
| **Ênfase Editorial** | `Newsreader` | `600 Italic` | `64–84px` | Uma palavra-chave destacada por frase (inspirado em `#8` e `#12`) |
| **Etiquetas / Contadores / Badges** | `JetBrains Mono` | `700` | `24–30px` | Borda `2.5px solid #1F1D1A`, sombra sólida `4px 4px 0 #1F1D1A` |
| **Legendas Centrais** | `DM Sans` / `Inter` | `800`, caixa baixa | `54–66px` | 1 a 3 palavras por beat; área segura central (`y: 68%–78%`) |

### Zonas Seguras (Obrigatório para TikTok / Reels)
- **Action-safe:** margem externa mínima de `54px` nas laterais (`5%`) e `96px` no topo/base.
- **Title-safe / UI dos apps:** evitar os `260px` inferiores (descrição/música), `180px` à direita (botões de curtida/comentário) e `160px` no topo (barra de abas). Tudo que está nos templates em `marketing/motion-templates/` respeita essa caixa segura (`padding: 180px 160px 280px 72px` para conteúdo principal, ou centralização estrita).

---

## 4. Regras de Movimento & Ritmo (HyperFrames Contract)

1. **Cadência do Gancho (0.0s–3.5s):**
   - `t = 0.00s`: Canvas `#FBF8F1` + headline superior e inferior já legíveis (ou entrando em `0.12s` com `power4.out`).
   - `t = 0.25s` a `2.35s`: 6 a 7 cards/recortes radiais entram em **pop seco** a cada `0.33s` (`fromTo` `scale: 0.65, opacity: 0` → `scale: 1, opacity: 1` em `0.16s`, `back.out(1.6)`).
2. **Alternância de Batida (sem repetição monótona):**
   - Nunca usar o mesmo tipo de entrada em 3 cenas seguidas. Alternar entre:
     - **Colagem em papel `#FBF8F1`** (recortes com borda sólida e sombra dura);
     - **Tela cheia `#158A43` (Colour Flood)** com frase de 2–4 palavras em branco;
     - **Card de UI real do `stude.now`** (caixa de envio `Nota | PDF | Foto | Áudio` ou cartão de questão com gabarito verde).
3. **Lista Cinética Rápida (estilo `1:02` de `#1`):**
   - 4 a 5 frases curtas empilhadas no centro a cada `0.45s` (`um pdf` → `cinco questões` → `nota na hora` → `revisão marcada`).
4. **Regras Técnicas HyperFrames (`npx hyperframes check`):**
   - Todo elemento temporizado usa `class="clip"`, `data-start` e `data-duration`.
   - Sempre usar `gsap.fromTo(...)` (nunca `gsap.from(...)` sozinho) e nunca animar `display` ou `visibility` direto em `.clip` (animar wrapper interno).
   - Nunca colocar `transform` no CSS em elementos animados pelo GSAP.
   - Zero `Date.now()`, `Math.random()` sem seed ou `repeat: -1`.

---

## 5. Regras de Áudio, Voz (ElevenLabs) e SFX

- **Loudness alvo:** `-14 LUFS` integrado, true peak `-1.0 dBTP` (padrão observado em `#8`, `#12` e no playbook de Matheus Gobbi).
- **Trilha musical:** batida eletrônica seca ou lo-fi rítmico em `-20 dB` abaixo da voz (apenas para marcar pulso sem brigar com a narração).
- **Disciplina de SFX (inspirada em `#1` e `#12`):**
  - `pop.wav` seco a cada card/recorte que aparece no gancho;
  - `whoosh.wav` curto na troca de tela ou cascade de cards;
  - `tick.wav` no contador numérico (ex.: pontuação `0 → 85%` ou timer regressivo estilo `#11`);
  - `chime.wav` suave no acerto da questão dentro da demo.
- **Voz ElevenLabs:** narração em PT-BR natural, ritmo ágil (~155–175 WPM), sem tom de locutor de rádio institucional. O manifesto de áudio está em `marketing/motion-templates/elevenlabs-narration-manifest.json` e o gerador seguro (`--dry-run` padrão) em `marketing/motion-templates/generate-narration.mjs`.
