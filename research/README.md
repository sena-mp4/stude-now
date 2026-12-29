# Departamento de Research — `stude.now`

Automação somente-leitura inspirada no modelo de 4 agentes de tarefa única do departamento de **Research**, operando em **R$ 0** com **Scrapling 0.5.4**, **Pydantic v2** e **SQLite local** (`research/output/research.db`).

## Os 4 agentes

1. **`pricing_monitor.py`** — Busca páginas públicas de planos em `targets.json` via `FetcherSession` + `resp.markdown(main_content_only=True)`, extrai linhas de preço/plano, compara SHA-256 e faz diff (`+` / `-`) contra o último snapshot no SQLite.
2. **`reviews_monitor.py`** — Coleta feeds públicos RSS JSON da App Store (`itunes.apple.com/.../rss/customerreviews`), deduplica por `review_id` no SQLite e descarta nomes de autores (**zero PII**).
3. **`requests_tracker.py`** — Classifica dores e pedidos recorrentes (`1–3★` ou frases de desejo/dor) por tema e conecta com o ângulo do `stude.now`. Em execução live (se `SUPABASE_SERVICE_ROLE_KEY` existir no `.env.local`), consulta apenas contagens agregadas via `HEAD` (`Prefer: count=exact`).
4. **`monday_brief.py`** — Gera o relatório semanal `YYYY-MM-DD-monday-brief.md`. Opcionalmente adiciona síntese curta via Gemini (`--with-gemini`) e envio via Resend (`--send-email`).

## Comandos

```bash
# Testes unitários e end-to-end (sem rede)
npm run research:test

# Simulação completa com fixtures locais (zero rede)
npm run research:dry

# Execução real (salva snapshots em research/output/research.db e brief em research/output/briefs/)
npm run research:run

# Execução real gravando também em docs/research/briefs/
node research/run.mjs --write-docs

# Filtrar mercado ou agentes
node research/run.mjs --market br --agents pricing,reviews,requests,brief

# Opcionais (requerem chaves no .env.local ou ambiente)
node research/run.mjs --with-gemini
node research/run.mjs --send-email
```

## Onde editar fontes

Edite `research/targets.json`:
- `pricing_targets`: URLs públicas de planos (`id`, `name`, `market`, `url`).
- `review_targets`: IDs públicos da App Store (`app_id`, `country`, `market`).
- `request_themes`: temas, palavras-chave PT-BR/EN e ângulo do `stude.now`.

## Agendamento semanal

- **GitHub Actions:** `.github/workflows/research-monday-brief.yml` roda toda segunda-feira às **07:00 BRT** (`0 10 * * 1` UTC), persiste `research/output/research.db` com `actions/cache` e publica o brief como artifact.
- **Windows Task Scheduler (opcional local):** agendar `node C:\dev\stude-now\research\run.mjs --write-docs` semanalmente no diretório `C:\dev\stude-now`.

## Guardrails

- **R$ 0:** Gemini e Resend são opt-in; o pipeline completo roda sem LLM e sem APIs pagas.
- **Sem bypass de anti-bot:** nunca usa `solve_cloudflare=True`; alvos bloqueados são registrados como `blocked`.
- **Zero PII e zero segredos:** nomes de autores de reviews são descartados; nenhum segredo de `.env.local` é impresso ou versionado; `research/output/` está no `.gitignore`.
- **Sem alterações no Supabase remoto:** leitura agregada opcional apenas via `HEAD count=exact`.
