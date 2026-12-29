# Stude Now · Startup OS Unificado

Orquestrador único em loop fechado para o `stude-now` (Research + Social/X + Content + Sales + Support/Arch + Finance).

## Comandos

```powershell
Set-Location C:\dev\stude-now
npm run startup:test   # testes unitários, contratos, budget e segurança
npm run startup:dry    # simulação offline rápida (< 3s, sem writes em produção)
npm run startup:run    # ciclo completo ao vivo -> dossier + cockpit + 5 drafts
```

Flags úteis:
- `--mode=weekly|on-demand|dry-run`
- `--refresh-social` (força recoleta pública `research/run.mjs --agents social`)
- `--skip-probes` (pula probes HTTP em ambientes sem rede)
- `--out-dir=<dir>` / `--docs-dir=<dir>` (saída isolada para testes)

## Saídas geradas

- `automations/output/startup-os-dossier.json` — dossiê estruturado compacto (`<= 14 KB`, zero PII).
- `docs/automations/startup-os/YYYY-MM-DD-cockpit.md` — **Founder Attention Cockpit** (`<= 180 linhas`, 7 seções fixas, até 7 gates `PENDING` fail-closed).
- `docs/automations/startup-os/drafts/` — 5 rascunhos editáveis (`DRAFT`):
  - `hyperframes-reel-draft.html` (composição 9:16 editável; sem MP4 antes de `G-04 = GO`)
  - `carousel-fitfolio-pt-en.md` (7 slides PT-BR + EN; slides 2–3 sem emojis; produto no Slide 4)
  - `ziggur-short-script.md` (roteiros 15–30s PT-BR + EN; `-14 LUFS`, sem ElevenLabs pago)
  - `image-generator-brief.md` (4 prompts Warm Editorial + mascote Brio)
  - `sales-outreach-drafts.md` (barter 2k–30k, representante 50%, global EN, DM, objeções; envio 100% manual)

## Automação única no Antigravity

- **Nome no painel:** `Stude Now · Startup OS Semanal` (`stude-startup-os`)
- **Agenda:** toda segunda-feira às `08:00` (`CRON_TZ=America/Sao_Paulo 0 8 * * 1`), modelo `pro`
- **Estado inicial:** criada **DISABLED**. Ative apenas pelo card ou pelo painel **Automations**.
- **Nunca edite `config.json` diretamente.**

## Como desativar os 5 sidecars antigos (passo a passo manual)

Depois de ativar **`Stude Now · Startup OS Semanal`** no painel **Automations** e confirmar 1 execução bem-sucedida (**Run Now**):

1. Abra o painel **Automations** no Antigravity (`sidecar://dashboard`).
2. Desative (toggle **OFF**) cada um dos 5 sidecars legados abaixo — **não delete via `config.json`**:
   - `stude-research-weekly` (`Stude Now · Research Estratégico Semanal`)
   - `stude-content-weekly` (`Stude Now · Content & Hooks Semanal`)
   - `stude-sales-weekly` (`Stude Now · Sales & Parcerias Semanal`)
   - `stude-support-weekly` (`Stude Now · Arquitetura, Support & Evals`)
   - `stude-finance-weekly` (`Stude Now · Finance & Unit Economics`)
3. Confira no painel que apenas **`Stude Now · Startup OS Semanal`** permanece ativo.
4. *(Opcional)* Se quiser remover as pastas legadas depois de 2 semanas de operação estável, mova `C:\Users\casa\.gemini\config\sidecars\stude-*-weekly` para backup externo após desativá-las no painel.

## Travas obrigatórias (fail-closed)

- **Custo padrão:** `R$ 0,00` (zero APIs pagas, zero ElevenLabs, zero proxies pagos).
- **Zero PII e zero segredos:** nomes, e-mails, telefones e `@handles` são removidos/redigidos.
- **Zero bypass anti-bot:** nunca usa `solve_cloudflare=True`; fontes bloqueadas vão para `degraded_sources[]`.
- **Zero envio/render automático:** qualquer disparo externo ou render MP4 pesado exige aprovação explícita (`Gate = GO`).
