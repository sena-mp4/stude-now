# Pipeline Reproduzível de Vídeo Faceless (Gasto R$ 0) — `stude.now`

Método ponta a ponta para gerar vídeos verticais `1080×1920` (9:16) sem aparecer na câmera e sem gastar com APIs pagas. O fluxo une duas linhas visuais já testadas:
- **Estética noturna retrô / PS2 (`@directorhafez` / `DhXyAOuxExj`):** fundo escuro `#0B0E14`, grade sutil e scanlines em CSS puro, HUD de horário (`23:40 · VÉSPERA DE P1`), tensão real de véspera de prova e o mascote geométrico `Brio` em `marketing/motion-templates/template-faceless-retro.html`.
- **Colagem editorial Swiss-Pop (`@floofysocials` / `template-base.html`):** papel `#FBF8F1`, cortes secos, recortes com borda marcada e tela cheia `#158A43` / `#225DA0`.

---

## 1. Estrutura do fluxo (do gancho à validação local)

```
[1] hooks-catalog.json        -> escolhe o gancho e o idioma (10 idiomas)
[2] generate-faceless-scripts -> gera roteiro, shotlist, SRT e index.html (--dry-run padrão)
[3] Captura real do app       -> grava CaptureBox / QuizSession em 9:16 sem dados reais
[4] Narração R$ 0             -> microfone local ou dry-run (ElevenLabs travada sem --execute --confirm-paid)
[5] hyperframes check --json  -> valida timeline GSAP, fontes e zonas seguras 9:16
[6] render local opcional     -> exporta MP4 via FFmpeg/HyperFrames sem custo de nuvem
```

Para adaptar referências visuais novas mantendo fidelidade de ritmo, siga os contratos das skills locais `reverse-any-video` (desmontar vídeo de referência quadro a quadro em composições editáveis) e `style-sampling` (produzir novo episódio mantendo paleta, cadência e zona segura sem copiar marca de terceiros).

---

## 2. Etapa 1 — Selecionar gancho e gerar ativos nos 10 idiomas

Todos os roteiros estruturados ficam em `marketing/automations/hooks-catalog.json` dentro de `facelessScripts`, com cobertura 1:1 para:
`pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`.

Validar todos os 10 idiomas sem gravar nada no disco (`--dry-run` padrão, gasto R$ 0):

```bash
node marketing/automations/generate-faceless-scripts.mjs --dry-run
```

Materializar HTML parametrizado, arquivo `captions.srt`, `script.md` e `manifest.json` dentro de `marketing/output/faceless-scripts/` (pasta ignorada pelo Git):

```bash
node marketing/automations/generate-faceless-scripts.mjs --write
```

Filtrar apenas um roteiro ou um idioma específico:

```bash
node marketing/automations/generate-faceless-scripts.mjs --write --id=retro-cram-23h40 --locale=en
```

---

## 3. Etapa 2 — Captura real do `stude.now` (sem mocks falsos)

1. Abrir `https://estudo-sistema.estudo-sistema.workers.dev` (ou servidor local `npm run dev`) em viewport mobile `390×844` ou desktop reduzido sem barra lateral de navegação poluída.
2. Selecionar no topo de `/conta` (ou seletor de idioma) o mesmo código de idioma do vídeo (`pt-BR`, `en`, `ja`, etc.) para que botões (`Nota | PDF | Foto | Áudio`) e feedback batam 1:1 com a legenda.
3. Usar exclusivamente PDFs ou anotações fictícias de aula (nunca dados reais de pacientes ou colegas).
4. Gravar o momento exato da `CaptureBox` gerando as 5 questões + correção da primeira alternativa em 1 clipe curto de 5–8 segundos.

---

## 4. Etapa 3 — Narração, SFX e normalização em `-14 LUFS` (R$ 0)

- **Regra de gasto R$ 0:** `marketing/motion-templates/generate-narration.mjs` roda em `--dry-run` por padrão e nunca envia chamadas à ElevenLabs a menos que `--execute --confirm-paid` sejam passados explicitamente por um humano.
- **Opção gratuita local (recomendada na fase R$ 0):** Gravar a narração direto no celular/microfone USB seguindo o bloco `Narration` de `script.md` em ritmo de `155–175 WPM`, ou usar o vídeo sem voz apoiado em batida lo-fi/synth livre de direitos + SFX curtos (`pop`, `whoosh`, `tick`, `chime`).
- **Normalização e mixagem local com FFmpeg:**

```bash
ffmpeg -i video_sem_audio.mp4 -i narracao_ou_beat.wav \
  -filter_complex "[1:a]loudnorm=I=-14:TP=-1.0:LRA=11[aout]" \
  -map 0:v -map "[aout]" -c:v copy -c:a aac -b:a 192k -shortest final_9x16.mp4
```

---

## 5. Etapa 4 — Legendas e zonas seguras `1080×1920`

Os dois templates (`template-base.html` e `template-faceless-retro.html`) posicionam conteúdo e legendas fora dos botões nativos de TikTok, Instagram Reels e YouTube Shorts:

- **Topo livre:** mínimo `300px` no `template-faceless-retro.html` (`180px` no `template-base.html` para elementos com badge superior).
- **Margem esquerda:** `>= 104px` (`template-faceless-retro.html`).
- **Margem direita livre (botões de curtida/comentário):** `>= 220px` no `template-faceless-retro.html` (`150px` no `template-base.html`).
- **Base livre (descrição e áudio):** legenda posicionada em `bottom: 430px` (`y ≈ 1400–1490px`) e palco principal terminando em `bottom: 560px`, evitando sobreposição entre texto do card e legenda.
- **Tamanho das legendas:** 3 a 5 palavras por batida no arquivo `captions.srt` gerado por `generate-faceless-scripts.mjs`.

---

## 6. Etapa 5 — Checagem técnica HyperFrames e renderização local

Antes de exportar qualquer MP4, validar o diretório gerado com o verificador local do HyperFrames (não faz chamadas externas pagas):

```bash
hyperframes check marketing/output/faceless-scripts/retro-cram-23h40/pt-BR --json
```

Critérios obrigatórios no JSON de saída:
- `lint.errorCount === 0` (`gsap.fromTo`, `window.__timelines["main"]`, zero `Date.now()`, zero `Math.random()` sem seed, zero `repeat: -1`).
- `runtime.ok === true` (zero erros de console ao buscar frames).
- `layout.ok === true` e `layout.errorCount === 0` (zero texto oculto ou sobreposto).

Renderização local (quando quiser gerar o `.mp4` na própria máquina):

```bash
hyperframes render marketing/output/faceless-scripts/retro-cram-23h40/pt-BR \
  --output marketing/output/faceless-scripts/retro-cram-23h40/pt-BR/retro-cram-23h40-pt-BR.mp4
```

Para validar todo o pacote de automações em modo `--dry-run` (gasto R$ 0):

```bash
node marketing/automations/generate-carousels.mjs --dry-run
node marketing/automations/render-motion-batch.mjs --dry-run
node marketing/automations/build-content-calendar.mjs --dry-run
node marketing/automations/generate-faceless-scripts.mjs --dry-run
node marketing/motion-templates/generate-narration.mjs
```
