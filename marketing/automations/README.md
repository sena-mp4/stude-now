# Automações Locais de Marketing — `stude.now`

Suite local em Node ESM (sem novas dependências no `package.json`) para operar a estratégia baseada em **FitFolio + Ziggur** com custo zero de envio e controle humano obrigatório.

## Arquivos

- `hooks-catalog.json`: catálogo central de contas de persona, carrosséis de 7 slides (padrão Matheus Gobbi), variantes de motion graphics e rascunhos de DM por palavra-chave.
- `generate-carousels.mjs`: gera decks HTML 1080×1350 (7 slides) + `caption.txt`.
- `render-motion-batch.mjs`: gera pastas HyperFrames parametrizadas a partir de `marketing/motion-templates/` (e opcionalmente renderiza MP4 local com `--run-render`).
- `build-content-calendar.mjs`: gera calendário de 30 dias multi-conta, checklist anti-shadowban e pacote de rascunhos de DM/parcerias.
- `../motion-templates/generate-narration.mjs`: gerador de narração ElevenLabs (`--dry-run` padrão; só executa chamada paga com `--execute --confirm-paid`).

## Comandos

```bash
# 1. Conferir sintaxe e rodar em modo --dry-run (nao grava arquivos)
node marketing/automations/generate-carousels.mjs --dry-run
node marketing/automations/render-motion-batch.mjs --dry-run
node marketing/automations/build-content-calendar.mjs --dry-run
node marketing/motion-templates/generate-narration.mjs

# 2. Gerar os ativos locais em marketing/output/
node marketing/automations/generate-carousels.mjs
node marketing/automations/render-motion-batch.mjs
node marketing/automations/build-content-calendar.mjs --accounts=4

# 3. Renderizar MP4 local de um motion draft (opcional, requer hyperframes + ffmpeg)
node marketing/automations/render-motion-batch.mjs --id=var-01-direito-p1 --run-render
```

## Guardrails

- Zero disparos externos automáticos (DMs, e-mails e postagens ficam em rascunho/arquivo local para aprovação e publicação humana).
- Zero chamadas pagas automáticas na ElevenLabs sem `--execute --confirm-paid`.
- Nunca imprimir `ELEVENLABS_API_KEY` ou outros segredos em logs.
