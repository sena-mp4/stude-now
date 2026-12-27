# Engenharia Reversa dos 14 Vídeos de Referência — `stude.now`

**Data:** 2026-12-27  
**Método de Inspeção:** Todos os 14 links fornecidos (13 referências de vídeo + 1 referência mestre de estilo `#1`) foram baixados localmente com `python -m yt_dlp` (MP4 + `.info.json` + `.vtt` quando disponível), analisados por `ffprobe` e detector de cortes de cena do `ffmpeg`, e inspecionados quadro a quadro + áudio. Nenhum dado foi fabricado.

---

## Mapa Resumo dos 14 Formatos Aplicados ao `stude.now`

| # | Criador / Link | Duração / FPS / Dimensão | Status de Acesso | Papel no Sistema `stude.now` |
|---|---|---|---|---|
| **1** | `@floofysocials` (`DgFl0KIC3Tq`) | 86,72s · 30 fps · 720×1280 | Baixado e inspecionado | **Referência mestre visual:** colagem editorial Swiss-Pop, gancho radial, cortes secos |
| **2** | `@chris.raroque` (`DgswHamCAz6`) | 65,15s · 30 fps · 720×1280 | Baixado e inspecionado | Série de produto/fundador (*"Por que o stude.now abre direto na caixa de envio"*) |
| **3** | `@mutazdotdev` (`DhN9uF8Cm2f`) | 33,21s · 30 fps · 720×1280 | Baixado e inspecionado | Contraste de UX / offline-first (*"Quando a internet cai no meio da revisão"*) |
| **4** | `@arshan.adili` (`DhLgVZEyEfT`) | 30,30s · 30 fps · 720×1280 | Baixado e inspecionado | Showcase rápido de 30s anti-"ferramenta genérica de IA" |
| **5** | `@ek.nechaevaa` (`7703358546783636758`) | 7,81s · 30 fps · 1080×1920 | Baixado e inspecionado | Micro-gancho de 8s em loop para TikTok (*"80 slides faltando 2 dias pra prova"*) |
| **6** | `@brandlogistics` (`7705003035159694625`) | 28,76s · 60 fps · 1080×1920 | Baixado e inspecionado | Vídeo 60 fps sobre estudo ativo vs resumo passivo de IA |
| **7** | `@corazon.ae` (`7718948991106501901`) | 10,24s · 60 fps · 1080×1920 | Baixado e inspecionado | Teaser curto de 10s sincronizado ao beat para drops de recurso/lançamento |
| **8** | `@viralex.aii` (`7703911645583592736`) | 84,18s · 30 fps · 1080×1920 | Baixado e inspecionado | Blueprint de tutorial dark-mode com capítulos em pílula e PiP inferior |
| **9** | `@ayoships` (`Dc2UeNSg-Lo`) | 44,93s · 30 fps · 720×1280 | Baixado e inspecionado | Storytelling com prova numérica (taxa de acerto / prontidão antes e depois) |
| **10** | `@lingify.eng` (`DhYF1M6nAsP`) | 24,32s · 30 fps · 720×1280 | Baixado e inspecionado | Revelação progressiva em camadas (PDF bruto → estrutura → questões → FSRS) |
| **11** | `@okauanbattista` (`DgKzRTctIUW`) | 45,88s · 30 fps · 720×1280 | Baixado e inspecionado | Lista rápida PT-BR com cronômetro circular regressivo + CTA por palavra-chave |
| **12** | `@joanna.stoffregen` (`DhBPLwkAc78`) | 56,54s · 30 fps · 720×1280 | Baixado e inspecionado | Regra das 3 camadas em HyperFrames + leque de 6 cards na abertura |
| **13** | `@arjay_the_dev` (`DefHIfUp_jw`) | 93,20s · 30 fps · 720×1280 | Baixado e inspecionado | Split-screen Antes/Depois + diagramas em fundo papel claro (`#F5F3EE`) |
| **14** | `@chris.raroque` (`Dfk4kZ6iCye`) | 40,40s · 30 fps · 720×1280 | Baixado e inspecionado | Prova de onboarding antes do cadastro (alinhado ao fluxo direto da Home do `stude.now`) |

---

## Análise Profunda por Vídeo

### 1. `https://www.instagram.com/p/DgFl0KIC3Tq/` — `@floofysocials` (Referência Mestre)
- **Status:** Baixado e inspecionado (`86,72s`, `720×1280`, `30 fps`, AAC, `18` cortes secos).
- **Fala / Transcrição observada:** Crítica direta a criadores que terceirizam toda a edição para templates genéricos de ChatGPT/Claude fazendo todo vídeo parecer igual; explica que IA ajuda nos bastidores e na velocidade, mas identidade visual e critério humano (manter um lugar fixo, um formato, uma fonte, um posicionamento de texto, uma camada visual) fazem uma marca ser reconhecida. Legendas centrais em caixa baixa de 1–3 palavras + etiquetas bordadas em magenta (`storytime:`, `i am so sorry`, `business baddie -> human editor`).
- **Gancho (0–3s):** Frame 16:9 do apresentador centralizado em tela branca `#FFFFFF`, título em magenta `"don't let ai steal / ur editing style"` acima e abaixo, com 8 vídeos verticais pipocando em volta a cada `~0,33s`.
- **Ritmo e áudio:** 18 cortes secos sem dissolve (`3–5s` por plano, sequência cinética de `0,5–1,0s` em `1:02`: `one spot` → `one format` → `one font` → `one text placement` → `one overlay`). Voz brilhante de microfone de mão com espuma rosa, batida seca baixa (-20 dB) e SFX `pop` em cada recorte.
- **Decomposição visual:** Fundo `#F8F8F8`/`#FFFFFF` + `#F800B0` + `#080808`, fonte neo-grotesca em caixa baixa, recortes PNG com borda, grade 3×3 e cascata vertical de templates.
- **Requisitos de reprodução:** Câmera A-roll + 8–12 recortes PNG/prints + timeline HyperFrames + pacote `pop`/`whoosh` + narração humana ou ElevenLabs.
- **Adaptação `stude.now`:** Vídeo manifesto contra resumos genéricos de IA: *"para de estudar com resumo genérico de chat"* — 8 prints de paredes de texto pipocando em volta, corte seco para a caixa simples do `stude.now` transformando um PDF em questões curtas. Implementado em `marketing/motion-templates/template-base.html` e `draft-01-pdf-em-questoes.html`.

---

### 2. `https://www.instagram.com/p/DgswHamCAz6/` — `@chris.raroque` ("I hide features on purpose...")
- **Status:** Baixado e inspecionado (`65,15s`, `720×1280`, `30 fps`, AAC, `4` cortes/inserts visuais em `33,47s`, `35,33s`, `44,0s`, `49,7s`).
- **Fala / Transcrição observada:** Explica "progressive disclosure" (método Chipotle) no app Ellie: esconder recursos avançados (gráficos, anexos, prioridades) por padrão para a experiência do dia 1 ser simples, como no Linear. Resolve descoberta depois via e-mail/dicas pontuais sem jogar 5 popups na abertura.
- **Gancho (0–3s):** Criador na mesa com microfone de lapela na mão + mockup flutuante do app com toggle + legenda `"Part 4 of 7 ✶ I hide features on purpose..."`.
- **Ritmo e áudio:** Fala calma de fundador (~145 WPM), pouquíssimos cortes, música lo-fi discreta.
- **Decomposição visual:** Luz natural de janela sobre notebook, cards arredondados de UI iOS/desktop e pílulas de logo (Linear) surgindo no centro.
- **Requisitos de reprodução:** Gravação em mesa + prints reais de toggles de UI + cards flutuantes em HyperFrames + trilha lo-fi.
- **Adaptação `stude.now`:** *"Por que a tela inicial do stude.now só tem uma caixa?"* — explicar que removemos abas e seletores coloridos para o estudante colar o PDF ou foto e responder questões em menos de 30 segundos.

---

### 3. `https://www.instagram.com/p/DhN9uF8Cm2f/` — `@mutazdotdev` ("Something went wrong is costing you users")
- **Status:** Baixado e inspecionado (`33,21s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** Crítica de UX: mensagens genéricas `"Something went wrong"` fazem o usuário achar que errou e abandonar o app. Regra prática em 1 frase: dizer o que falhou + próximo passo (`"No connection, we saved your draft, tap to retry."`) e nunca apagar o que o usuário digitou.
- **Gancho (0–3s):** Criador direto para a câmera com card de erro vermelho (`"Something went wrong"`) surgindo no centro do peito.
- **Ritmo e áudio:** Take único apertado de 33s; troca de cards a cada `4–6s`; voz limpa + cama ambiente leve.
- **Decomposição visual:** Talking-head limpo + comparação entre toast vermelho ruim e toast verde/limpo bom.
- **Requisitos de reprodução:** 1 take vertical + 3 cards HTML/CSS de toast + SFX `pop`.
- **Adaptação `stude.now`:** *"O que acontece se seu Wi-Fi da faculdade cair no meio do simulado?"* — mostrar estado offline-first salvando no aparelho (`localStorage` + sincronização automática depois).

---

### 4. `https://www.instagram.com/p/DhLgVZEyEfT/` — `@arshan.adili` ("Use these to make your app not look like slop")
- **Status:** Baixado e inspecionado (`30,30s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** Lista rápida de 30s de bibliotecas de componentes, ícones e referências visuais para sair do visual genérico de templates de IA.
- **Gancho (0–3s):** Flash comparativo em `2,57s` entre interface genérica e interface polida, com título forte no topo.
- **Ritmo e áudio:** Sprint de 30s; trocas de tela rápidas batendo nas palavras de ênfase + SFX `pop`.
- **Decomposição visual:** Recortes de navegador com cantos arredondados sobre fundo escuro/limpo e legenda em sans negrito.
- **Requisitos de reprodução:** Capturas de tela em alta resolução + transições de card em HyperFrames + roteiro enxuto de ~75 palavras.
- **Adaptação `stude.now`:** *"3 jeitos que todo estudante perde tempo antes da prova (e o atalho de 30 segundos)"*.

---

### 5. `https://www.tiktok.com/@ek.nechaevaa/video/7703358546783636758` — `@ek.nechaevaa` ("Claude edited this video. Before and after.")
- **Status:** Baixado e inspecionado (`7,81s`, `1080×1920`, `30 fps`, AAC + `eng-US.vtt`).
- **Fala / Transcrição exata (`.vtt`):** `"And this is exactly how I handle it when I'm on a sales call and the prospect just starts waffling. You have to actually learn how to use that waffle to close them."`
- **Gancho (0–3s):** Entra direto no meio da frase sem introdução (`"And this is exactly how I handle it..."`) com badges animados sobre um clipe simples.
- **Ritmo e áudio:** Micro-clipe em loop de 7,8s; palavras saltam no ritmo exato da fala + `pop`/`whoosh`.
- **Decomposição visual:** Clipe vertical simples elevado por badges HTML/motion e zoom sutil por keyframes.
- **Requisitos de reprodução:** 1 clipe curto de 8s + 3–4 badges sobrepostos em HyperFrames + timestamps por palavra.
- **Adaptação `stude.now`:** Micro-vídeo TikTok de 8s em loop: *"É exatamente isso que eu faço quando o professor joga 90 slides 2 dias antes da P1..."* + print real da caixa do `stude.now` gerando 10 questões.

---

### 6. `https://www.tiktok.com/@brandlogistics/video/7705003035159694625` — `@brandlogistics` ("POV: You discover what's possible with Claude Opus 5.5")
- **Status:** Baixado e inspecionado (`28,76s`, `1080×1920`, `60 fps`, AAC + `eng-US.vtt`).
- **Fala / Transcrição exata (`.vtt`):** `"Because it's cool. Like, I can say, write me a business plan for this business, and it'll create all the agents, it'll create the bots, it'll do all that stuff. But I've got to be the one to say, this is right, this is wrong, this is right. And then I've got to be the one that goes out and sells it or teaches the agents how to sell when we get to that point so that the business could actually work. AI is not smart. It's just grinds and grinds and grinds."`
- **Gancho (0–3s):** Trecho de podcast entrando no meio do raciocínio em **60 fps** com tipografia cinética cinematográfica e tratamento escuro.
- **Ritmo e áudio:** Animação fluida em 60 fps (nós visuais de agentes, batida verde/vermelha em `"this is right / this is wrong"`), voz grave + pulso eletrônico + SFX mecânico.
- **Decomposição visual:** Vídeo de estúdio + sobreposição SVG em 60 fps, contraste entre serifa e sans, movimentos suaves de câmera.
- **Requisitos de reprodução:** Canvas `60 fps`, tomada de estúdio/avatar, gráfico de árvore/nós SVG + grave eletrônico.
- **Adaptação `stude.now`:** *"A IA não faz a prova por você. Ela te força a descobrir o que você errou antes da prova."* — contraste verde (`acertou`) vs coral (`errou, leia o trecho`) em 60 fps.

---

### 7. `https://www.tiktok.com/@corazon.ae/video/7718948991106501901` — `@corazon.ae` ("Insane on this one")
- **Status:** Baixado e inspecionado (`10,24s`, `1080×1920`, `60 fps`, AAC).
- **Fala / Transcrição observada:** Peça guiada por música e ritmo (vocal mínimo/cortado + edição de alto impacto em 60 fps).
- **Gancho (0–3s):** Explosão visual imediata em 60 fps — zoom de alto contraste com motion blur e tipografia no drop do beat.
- **Ritmo e áudio:** 10s muito densos sincronizados aos transientes da música, curvas de velocidade agressivas, impactos e risers.
- **Decomposição visual:** 60 fps, `cubic-bezier(0.16, 1, 0.3, 1)`, motion blur direcional, máscaras e escala rápida de texto.
- **Requisitos de reprodução:** Timeline HyperFrames 60 fps com `data-motion-blur="on"`, marcação de batida por frame, SFX de impacto + riser.
- **Adaptação `stude.now`:** Teaser de 10s para feature drop (*"stude.now no ar: nota, pdf, foto ou áudio -> prova na hora"*).

---

### 8. `https://www.tiktok.com/@viralex.aii/video/7703911645583592736` — `@viralex.aii` / Arti Miller ("AI video editor in Claude Code: 3 prompts")
- **Status:** Baixado e inspecionado (`84,18s`, `1080×1920`, `30 fps`, AAC + `eng-US.vtt`).
- **Fala / Transcrição observada (`.vtt`):** Passo a passo completo em 3 prompts: pasta `AI Editor` (`raw`, `references`, `done`) → Prompt 1 instala `Remotion`, `HyperFrames`, `FFmpeg`, `faster-whisper`, `yt-dlp` → Prompt 2 analisa 3–5 vídeos de referência em `style.md` (`"Take inspiration, but don't copy"`) → Prompt 3 corta pausas, queima legendas palavra por palavra, mixa `music.mp3` e exporta `draft-v1.mp4`.
- **Gancho (0–3s):** Carrossel escuro de cards `"Claude"` + modal bloqueado `"AI Editing Masterclass"` carimbado vermelho `"PAID"` → transição aos 0:05 para cronômetro circular amarelo (`1:00 the whole setup`).
- **Ritmo e áudio:** Tutorial estruturado (~155 WPM), 11 pílulas numeradas em amarelo (`01 · App` até `11 · Notes in words`), voz limpa + cama eletrônica mínima + cliques/whoosh.
- **Decomposição visual:** Fundo carvão fosco (`#111111`–`#1A1A1A`), destaque amarelo `#F5D042`, webcam em PiP arredondado (`border-radius: 20px`) no terço inferior (`y ≈ 68%–88%`), legenda em **serifa mista** (branco normal + itálico colorido na palavra-chave) acima do PiP, mockups de terminal e waveform de áudio com marcações `"17 pauses cut"`.
- **Requisitos de reprodução:** HTML/CSS/SVG puro em HyperFrames + PiP inferior pequeno + VO (ElevenLabs ou humana) + biblioteca de mockups escuros.
- **Adaptação `stude.now`:** Template principal para tutoriais em modo escuro: *"Como transformar 1 mês de aula em revisão diária de 5 minutos"* com pílulas numeradas (`01 · Enviar PDF`, `02 · Responder lote`, `03 · Deixar o FSRS agendar`).

---

### 9. `https://www.instagram.com/p/Dc2UeNSg-Lo/` — `@ayoships` ("Things I wish I knew before designing my first app")
- **Status:** Baixado e inspecionado (`44,93s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** Explica por que não se deve desenhar onboarding e paywall "no achismo" quando apps grandes já testaram A/B em milhões de usuários (cita Mobbin e ScreensDesign — "Fast Followers Advantage").
- **Gancho (0–3s):** Texto superior `"Things I wish I knew before designing my first app"`, card do App Store Connect `App Units: 54.9K` preso em cima do microfone e texto inferior `"designers are going to be mad at me for saying this"`.
- **Ritmo e áudio:** Entrega direta em plano contínuo (1 corte seco aos `44,67s`), overlays entrando e saindo (`0:12` teste A/B de paywall, `0:19` rolagem de telas, `0:35` gráfico de curva).
- **Decomposição visual:** Moletom com microfone peludo na mão, cards brancos estilo iOS, comparação `A` vs `B` com check verde, tira vertical de gravação de tela.
- **Requisitos de reprodução:** A-roll contínuo + card de métrica PNG + mockup A/B + gravação de scroll + gráfico SVG.
- **Adaptação `stude.now`:** *"O que ninguém te conta sobre revisar na véspera da prova"* — abre com card de prontidão (`38%` antes vs `87%` com revisão espaçada) sobre o microfone, mostra comparação `Reler resumo` vs `Questão + erro explicado`.

---

### 10. `https://www.instagram.com/p/DhYF1M6nAsP/` — `@lingify.eng` / Setpiece3D ("Wireframe, clay, colour, light, grass, physics")
- **Status:** Baixado e inspecionado (`24,32s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** Demonstração em 24s de uma cena 3D montada camada por camada via script (`Wireframe, clay, colour, light, grass, physics`).
- **Gancho (0–3s):** Diorama isométrico 3D indo do aramado (wireframe) para argila (clay) e cena iluminada já nos 3 primeiros segundos.
- **Ritmo e áudio:** Cadência progressiva de 24s; cortes por máscara/wipe sincronizados à narração + som ambiente sutil.
- **Decomposição visual:** Passagens progressivas em camadas (`wireframe → clay → cor → luz → partículas`) com rótulos limpos.
- **Requisitos de reprodução:** Renderização em camadas ou transições de máscara CSS/clip-path em HyperFrames.
- **Adaptação `stude.now`:** *"O que acontece por baixo quando você joga um PDF no stude.now"* — camadas progressivas em UI 2D/isométrica: texto bruto → tópicos detectados → 10 questões com alternativas → agendamento FSRS.

---

### 11. `https://www.instagram.com/p/DgKzRTctIUW/` — `@okauanbattista` ("É assim que um hacker invadiria seu app")
- **Status:** Baixado e inspecionado (`45,88s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada (PT-BR):** *"Quer dizer que você criou um app com vibe code? E se eu digitar `/admin`, mudar o ID na URL, ou encontrar sua chave de API no teu navegador front-end..."* Lista **14 vulnerabilidades reais** em sequência veloz (IDOR, API key exposta, alteração de preço no cliente, curl falso, reuso de cupom, escalação de role em `/api/login`, OTP brute-force, prompt injection, XSS, upload `.jpg.php`, `.env` no Git, SQL injection) → *"Eu não vou fazer isso, eu sou teu brother, mas alguém vai."* → CTA `"Comenta SEGURANÇA"`.
- **Gancho (0–3s):** Texto `"É assim que um hacker invadiria seu app"` + GIF de reação desconfiada + microfone apontado para a câmera (`"Quer dizer que você criou um app com vibe code?"`).
- **Ritmo e áudio:** Metralhadora de 1,5–2,5s por item (14 itens em 32s!), **cronômetro circular vivo (`32s → 1s`)** no canto superior direito + **lista numerada acumulando (`1..14`)** no topo esquerdo + `tick` a cada troca.
- **Decomposição visual:** Close de talking-head em PT-BR + lista acumulativa no canto superior esquerdo + contador regressivo circular no superior direito + cards de UI/terminal no centro inferior.
- **Requisitos de reprodução:** Tomada contínua em PT-BR + 10–14 cards HTML curtos + contador SVG animado + lista dinâmica + SFX `tick`.
- **Adaptação `stude.now`:** **Formato campeão para listas virais em PT-BR** com CTA de comentário (funil estilo FitFolio/ManyChat): *"10 erros que estão derrubando sua nota mesmo estudando 4h por dia"* (cronômetro `30s`, lista acumulando à esquerda, cards de erro vs `stude.now` embaixo, fechamento `"Comenta ESTUDO que eu te mando o link"`).

---

### 12. `https://www.instagram.com/p/DhBPLwkAc78/` — `@joanna.stoffregen` ("Comment MOTION — Animation Skills Kit")
- **Status:** Baixado e inspecionado (`56,54s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** Mostra como bateu **33.352 seguidores e 1,97M de views em menos de 3 semanas** usando **HyperFrames** com 3 camadas: **1. Designer** (fontes do Fontshare/Google + ícones coerentes), **2. Motion Designer** (blocos do HyperFrames: kinetic type, gráficos animados, logos + **pop / whoosh / tick** em cada movimento), **3. Taste** (referências salvas no Pinterest/Cosmos para fugir do visual genérico bege de IA).
- **Gancho (0–3s):** 6 cards arredondados em leque na metade inferior sobre a criadora sentada (`"Claude can make animations like these..."`) → troca aos 0:04 para 6 cards genéricos carimbados `"AI slop"`.
- **Ritmo e áudio:** Estruturado e didático (56s), leque com mola suave (`back.out`), legendas centrais limpas com destaque azul em itálico, demonstração explícita de `pop` + `whoosh` + `tick`.
- **Decomposição visual:** Sala clara, adesivos em pixel-art (`designer`, `motion designer`, `taste`), papel quadriculado branco na metade superior, print real de Analytics (`1,971,126 Views`).
- **Requisitos de reprodução:** 100% reproduzível direto no **`hyperframes`** local com `pop`/`whoosh`/`tick`.
- **Adaptação `stude.now`:** Leque de 6 cards na abertura (`"Seu estudo pra prova devia ser assim [6 cards limpos de questão e prontidão]... mas na prática fica assim [6 PDFs e prints perdidos no WhatsApp]"`). Implementado como base do `draft-02-cemiterio-caderno.html`.

---

### 13. `https://www.instagram.com/p/DefHIfUp_jw/` — `@arjay_the_dev` ("I made my app load 10x faster")
- **Status:** Baixado e inspecionado (`93,20s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** História técnica de performance: o app `Devmaxx` levava 2,8s no Wi-Fi de casa e **35s no Wi-Fi de avião** por 20 chamadas sequenciais. Mostra as 3 correções (cache otimista de sessão, snapshot local, requisições paralelas `async let`) caindo para **0,2s** (35s → 3s em rede lenta).
- **Gancho (0–3s):** Tela dividida `BEFORE 0.2s..2.8s` (loading preto travado) vs `AFTER 0.2s` (dashboard instantâneo) acima do criador gesticulando (`"I just made my app load 10 times faster"`).
- **Ritmo e áudio:** Ritmo claro e acelerado (~165 WPM); 20 cortes alternando entre split 50/50 e slides inteiros em papel creme `#F5F3EE`; chimes sutis de confirmação.
- **Decomposição visual:** Fundo `#F5F3EE` (quase idêntico ao `#FBF8F1` do `stude.now`!), laranja `#F59E0B` para "antes/lento", verde `#84CC16` para "depois/rápido", diagramas de sequência `App ↔ Server` e gráfico de barras `35s → 3s`.
- **Requisitos de reprodução:** Diagramas HTML/SVG no topo + gravação de UI + voz ágil + chimes.
- **Adaptação `stude.now`:** Split-screen oficial de performance de estudo: `ANTES: 45 min lendo PDF sem lembrar nada` vs `DEPOIS: 10 questões em 3 minutos no stude.now`, usando exatamente a paleta papel `#FBF8F1` + `#158A43` (verde) + `#E59008` (âmbar).

---

### 14. `https://www.instagram.com/p/Dfk4kZ6iCye/` — `@chris.raroque` ("Why did nobody tell me to put signup AFTER onboarding")
- **Status:** Baixado e inspecionado (`40,40s`, `720×1280`, `30 fps`, AAC).
- **Fala / Transcrição observada:** Erro 5/10: exigir cadastro antes do onboarding dava 50% de conversão; inverter para `abrir app → onboarding → cadastro` subiu para 90%. Mostra fluxos do Grab, Hinge e Yazio.
- **Gancho (0–3s):** Texto branco no topo `"why did nobody tell me to put signup AFTER onboarding 🤦‍♂️"` sobre dois frames de iPhone (`Step 1` & `Step 2`) e criador digitando no MacBook atrás; corta aos 0:05 para gráfico de barras (`50% -> 90%`) com selo amarelo curvo `"My Top 10 App Mistakes / 5 of 10"`.
- **Ritmo e áudio:** Narração limpa (`40,40s`, 5 cortes em `5,0s`, `8,67s`, `14,73s`, `21,43s`, `32,53s`), batida leve, clique na troca de tela.
- **Decomposição visual:** Tomada sobre o notebook + selo curvo de série recorrente + mockups reais de tela + gráfico de barras simples.
- **Requisitos de reprodução:** Tomada no notebook + 2 frames móveis + gráfico de barras SVG + badge de série.
- **Adaptação `stude.now`:** Prova real do próprio MVP simplificado do `stude.now` (R1): estudante cola a matéria e responde questões **antes** de criar conta; também gera série de conteúdo para universitários (*"Erro 4/10 antes da prova: passar 2h montando resumo colorido antes de testar o que sabe"*).

---

## Status da Conta ElevenLabs (`jonas14bbb14@gmail.com`) e Ferramentas Locais

- **Verificado no ambiente local:** `ELEVENLABS_API_KEY` está configurada nas variáveis de ambiente do Windows (tamanho 51 caracteres; valor **não** impresso), `hyperframes` `0.10.75` está `renderReady: true` com `ffmpeg 9.1`, `ffprobe` e `chrome-headless-shell` operacionais.
- **Pendência humana de navegador:** Os processos do Chrome estão sem janela visível e a extensão `browse` está `paired-offline`. Portanto, a conferência visual da sessão `jonas14bbb14@gmail.com` em `https://elevenlabs.io/app`, saldo de caracteres e escolha final de Voice IDs fica consolidada em `docs/HUMAN_ACTIONS.md`, e o script local `marketing/motion-templates/generate-narration.mjs` roda estritamente em `--dry-run` por padrão até aprovação explícita (`--execute --confirm-paid`).
