# Automações Locais de Marketing — `stude.now`

Suite local em Node ESM (sem dependências externas além da biblioteca padrão do Node) para operar a estratégia **FitFolio + Ziggur** e o pipeline faceless nos 10 idiomas com gasto **R$ 0** em APIs pagas.

## Guias de referência (`marketing/`)

- `../marketing-principles-playbook.md`: 20 gatilhos comportamentais, paywall/onboarding, conformidade LGPD/OAuth e distribuição hook-first.
- `../creator-setup-guide.md`: enquadramento, luz, áudio em `-14 LUFS`, gravação em lote de 30s e guardrails de LGPD/IP.
- `../faceless-video-pipeline.md`: pipeline completo de vídeo faceless `9:16` (`template-faceless-retro.html` + `template-base.html`), zonas seguras e validação HyperFrames.

## Arquivos da automação

- `hooks-catalog.json`: catálogo central de contas de persona, carrosséis de 7 slides, variantes de motion graphics, roteiros faceless nos 10 idiomas (`pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`) e rascunhos de DM.
- `generate-carousels.mjs`: gera decks HTML `1080×1350` (7 slides) + `caption.txt`.
- `render-motion-batch.mjs`: gera pastas HyperFrames parametrizadas a partir de `marketing/motion-templates/` (`template-base.html`, `template-faceless-retro.html`) e opcionalmente renderiza MP4 local com `--run-render`.
- `generate-faceless-scripts.mjs`: valida e gera roteiros faceless nos 10 idiomas, shotlists, legendas `captions.srt` e projetos HyperFrames (`--dry-run` padrão; `--write` para gravar em `marketing/output/faceless-scripts/`).
- `build-content-calendar.mjs`: gera calendário de 30 dias multi-conta, checklist anti-shadowban e pacote de rascunhos de DM/parcerias.
- `../motion-templates/generate-narration.mjs`: gerador de narração ElevenLabs (`--dry-run` padrão; só executa chamada paga com `--execute --confirm-paid`).

## Comandos

```bash
# 1. Validar sintaxe e rodar tudo em modo --dry-run (gasto R$ 0, sem gravar arquivos)
node marketing/automations/generate-carousels.mjs --dry-run
node marketing/automations/render-motion-batch.mjs --dry-run
node marketing/automations/generate-faceless-scripts.mjs --dry-run
node marketing/automations/build-content-calendar.mjs --dry-run
node marketing/motion-templates/generate-narration.mjs

# 2. Gerar os ativos locais em marketing/output/ (pasta ignorada pelo Git)
node marketing/automations/generate-carousels.mjs
node marketing/automations/render-motion-batch.mjs
node marketing/automations/generate-faceless-scripts.mjs --write
node marketing/automations/build-content-calendar.mjs --accounts=4

# 3. Filtrar um roteiro ou idioma específico no pipeline faceless
node marketing/automations/generate-faceless-scripts.mjs --write --id=retro-cram-23h40 --locale=en

# 4. Renderizar MP4 local de um motion draft (opcional, requer hyperframes + ffmpeg)
node marketing/automations/render-motion-batch.mjs --id=var-04-faceless-retro --run-render
```

## Guardrails

- **R$ 0 em APIs pagas:** nenhuma chamada automática à ElevenLabs ou serviços pagos sem `--execute --confirm-paid` explícito do usuário.
- **Somente rascunhos:** zero disparos externos automáticos (DMs, e-mails e postagens ficam em arquivo local para revisão humana).
- **Zero segredos nos logs:** nunca imprimir `ELEVENLABS_API_KEY` ou outros tokens em saída de terminal ou arquivos versionados.
