# Inventário — Vídeo TikTok `@nocode.joshua` (5 New Claude Skills)

- **Fonte:** https://www.tiktok.com/@nocode.joshua/video/7719625750252702996
- **Criador:** `@nocode.joshua` (duração `01:12`, 150 comentários, sem comentário fixado nem resposta do criador)
- **Título/Tema:** `5 New Claude Skills` — `Claude AI tools: make 3D models, cartoons & interactive websites`
- **Hashtags:** `#claude` `#aitools` `#claudetips` `#learnai` `#nocode`
- **Destino local dos clones:** `C:\Users\casa\Desktop\projeto\_refs\` (fora do repositório `estudo-sistema`, `--depth 1`)

## Inventário dos Itens

| Nome | O que faz | Link | Grátis ou pago | Relevância para `stude.now` | Ação tomada |
| --- | --- | --- | --- | --- | --- |
| **Antialgorithm** | Skill criativa que força o agente a nomear e descartar a primeira ideia média antes de gerar nomes, histórias, pôsteres ou UI. Inclui scripts Python (`seed.py`, `moves.py`, `rough.py`, `check.py`). | https://github.com/mankidev/antialgorithm | Grátis (MIT) | Média/Alta — útil para variar ganchos, criativos e pôsteres de marketing sem repetir cara de IA. | Instalado em `~/.agents/skills/antialgorithm` (clone em `_refs/antialgorithm`). |
| **AI Studio by Scrolltide** | Skill de sites guiados por scroll com 12 builds reais grátis (`library/`), `house-style.md` (medido em 317 sites), padrões vanilla (`patterns/`) e `scripts/scrollshot.mjs` (Playwright). | https://github.com/scrolltide/ai-studio-skill | Freemium (skill + 12 builds grátis; biblioteca completa 700+ e Scrolltide MCP pagos) | Média — referência para landing page futura de conversão do `stude.now`. | Instalado em `~/.agents/skills/scrolltide-ai-studio` (clone em `_refs/ai-studio-skill`). Parte paga ignorada (`pendente: decisão do usuário`). |
| **Visualize** | Skill compatível com Antigravity, Claude Code e Codex que gera cortes 3D WebGL interativos e diagramas táteis offline (estilo Braun/Rams) com tour narrado em HTML único. | https://github.com/Aaryan1524/Visualize | Grátis (MIT) | Média/Alta — útil para vídeos/demos educativos e visualizações conceituais de Exatas/Ciências no futuro. | Instalado em `~/.agents/skills/visualize` (clone em `_refs/Visualize`). |
| **Claude Shorts (`shorts-studio-skills`)** | 4 skills (`cartoon-3d-short`, `captions`, `minecraft-shorts`, `minecraft-story`) + `engines/minecraft` para renderizar Shorts/Reels/TikTok verticais com three.js + Remotion + ffmpeg, sem gerador de vídeo IA. | https://github.com/fahniazz/claude-shorts-skills (redireciona para `fahniazz/shorts-studio-skills`) | Grátis (MIT; texturas do Minecraft não inclusas) | Alta — alinha com produção de vídeos verticais programáticos e legendas sincronizadas (sem custo de API de vídeo). | Instalado em `~/.agents/skills/` (`captions`, `cartoon-3d-short`, `minecraft-shorts`, `minecraft-story`; clone em `_refs/claude-shorts-skills`). |
| **Sprite Stacking (`ply2d`)** | Motor 2.5D pixel-art sem WebGL (6,9 KiB gzip, zero deps em runtime) que empilha fatias PNG/VOX/GLB/Aseprite em canvas 2D + skill para agentes. | https://github.com/danielwh2/sprite-stacking (atual `danielwh2/ply2d`) | Grátis (MIT) | Baixa — interessante apenas para gamificação/micro-interações futuras, fora do MVP. | Instalado em `~/.agents/skills/sprite-stacking` (clone em `_refs/sprite-stacking`). **Alerta Snyk: Critical (1 issue)** — revisar em https://skills.sh/danielwh2/ply2d/sprite-stacking antes de executar scripts. |

## Outras Ferramentas Citadas nos Slides (não são pacotes do criador)

- **Claude / Opus 5.5:** interface mostrada nas demonstrações.
- **three.js:** biblioteca WebGL usada pelo `Visualize` e pelo `shorts-studio-skills`.
- **Remotion:** renderizador React→vídeo usado pelo `shorts-studio-skills`.

## Comandos de Instalação (se decidir ativar como skill/lib depois)

- `npx skills add mankidev/antialgorithm`
- `npx skills add Aaryan1524/Visualize -g -y`
- `npx skills add danielwh2/ply2d` / `npm i ply2d`
- `shorts-studio-skills`: `node C:\Users\casa\Desktop\projeto\_refs\claude-shorts-skills\install.mjs shared` (requer Remotion + `@remotion/three` + Python 3 + ffmpeg para render)
- `scrolltide/ai-studio-skill`: copiar `skills/scrolltide-ai-studio` para o diretório de skills do agente ou subir o `.zip` de release no Claude.

## O que foi ignorado / pendente

- **Scrolltide biblioteca completa / MCP pago (`scrolltide.co/pricing`):** `pendente: decisão do usuário` (não ativado por custo).
- **Texturas do Minecraft (`engines/minecraft`):** não incluídas no repo por licença; requer extração local de uma cópia própria do Minecraft Java Edition.
- **Dependências pesadas de render (`Remotion`, `cairosvg`, `playwright chromium` extra):** não instaladas globalmente para manter o ambiente leve.
