# Referências Visuais (`docs/design-refs/`)

Esta pasta guarda os esquemas visuais de referência do aplicativo universitário de estudo, separados por camada. Os arquivos duplicados na raiz (`Gemini_Generated_Image_*.jpeg`) foram removidos após confirmação de hash SHA-256 idêntico, mantendo apenas as cópias organizadas abaixo.

> Os números de exemplo (como `28 colegas`, intervalos `12h`/`2d`/`4d`/`8d` e a questão/citação de Piaget) são apenas ilustrativos e não representam dados reais de produção. Todo o texto presente nas imagens está legível (sem acentuação gráfica na renderização original).

## Mapa de arquivos

| Arquivo | Pasta | Nome original (removido da raiz) | Conteúdo resumido |
| --- | --- | --- | --- |
| `fluxo-dados-arquitetura.jpeg` | `01-arquitetura/` | `Gemini_Generated_Image_2abd12eb90bbb343 (1).jpeg` | Fluxo ponta a ponta em custo zero no Bloco I: captura (`pdf.js`, WebP ~1280 px, notas, áudio) e cache SHA-256 → Next.js + `vinext` na Cloudflare Workers Free com Turnstile e `/t/[share_slug]` → Supabase Postgres com RLS e Cron de 3 dias → `ts-fsrs` (FSRS-7) e Gemini 3.5 Flash-Lite em `2 + 8` com validação por schema estrito → Checkout AbacatePay no Bloco II. |
| `telas-aluno-pwa.jpeg` | `02-front-ui/` | `Gemini_Generated_Image_2abd12eb90bbb343.jpeg` | Três telas mobile em estética editorial clara: capa sem login ("regra dos 5 segundos") com 4 áreas; tela de questão com anel de prontidão (`P1 em 9 dias`), progresso inicial em `15%`, enunciado em serif, pista, alternativas A–E, caixa tracejada terracota (`Trecho da fonte`) e botões FSRS; tela de turma (`/t/psico-3-periodo`) com sequência, congelamento mensal, botão de WhatsApp, meta diária e exportação Anki CSV. |
| `loop-habito-turma.jpeg` | `03-fases-marketing/` | `Gemini_Generated_Image_2abd12eb90bbb343 (2).jpeg` | Ciclo de aquisição e retenção: vídeos "Caderno Cobrador" (Psicologia), `/t/[share_slug]`, WhatsApp da sala e representantes → hábito diário (5 questões, ~2 min, streak, 1 congelamento mensal, Web Push) → Trial Reverso de 17 dias e Soft Wall no Dia 18 → escada de planos do Bloco II. |
| `README.md` + 4 guias `.md` | `04-duolingo/` | — | Engenharia reversa de layout/tokens, gamificação, retenção, coreografia de motion/áudio e conformidade de IP (zero cópia de ativos/marcas de terceiros). |
| `README.md` + `motion-ui-duolingo-kinetic-ref1.mp4` + `retention-smart-notifications-ref2.mp4` | `05-exemplos-usuario/` | — | **Pasta oficial para novos exemplos de design enviados pelo usuário** (prints, mockups, PDFs, clipes e `links.md`) para a próxima IA consultar e aplicar. Registra 2 referências `.mp4` de 2026-12-29 (motion cinético de UI/reels e retenção/lembretes inteligentes). |

## Histórico de divergências

Quando uma imagem diverge da especificação escrita em [specs.md](../../specs.md), prevalece sempre a decisão de `specs.md`.

| Data | Imagem | Elemento na imagem | Decisão adotada (`specs.md`) | Status |
| --- | --- | --- | --- | --- |
| 2026-12-26 | `03-fases-marketing/loop-habito-turma.jpeg` | Seta de loop exibe "Aluno compartilha ranking/meta → Colegas entram na turma". | O MVP exclui ranking global; manter compartilhamento apenas de meta e revisão da turma via `/t/[share_slug]`. | Resolvida (adotar `specs.md`) |
| 2026-12-26 | `01-arquitetura/fluxo-dados-arquitetura.jpeg` | Lista apenas 5 tabelas no Supabase Postgres (`profiles`, `classes`, `class_members`, `questions`, `question_caches`). | O modelo oficial inclui 6 entidades, acrescentando `push_subscriptions` (`user_id`, `endpoint`, `p256dh`, `auth`). | Resolvida (adotar `specs.md`) |
| 2026-12-26 | `03-fases-marketing/loop-habito-turma.jpeg` | Plano Turma/Docente exibe apenas `R$ 99/mês`. | O plano contempla `R$ 99/mês` ou `R$ 399/semestre` para até 50 alunos com painel da sala. | Resolvida (adotar `specs.md`) |
| 2026-12-26 | `02-front-ui/telas-aluno-pwa.jpeg` | Botões FSRS mostram rótulos fixos `Errei (12h)`, `Difícil (2d)`, `Bom (4d)` e `Fácil (8d)`. | As datas exibidas nos quatro botões devem ser calculadas dinamicamente via `preview()` do `ts-fsrs`; os valores da imagem são apenas ilustrativos. | Resolvida (adotar `specs.md`) |
| 2026-12-26 | `02-front-ui/telas-aluno-pwa.jpeg` | Botão selecionado "Psicologia" na capa usa destaque em azul-ardósia. | A paleta reserva azul-ardósia (`#2D4F6C`) para Exatas e links de turma; o estado selecionado das demais áreas deve usar tokens do sistema (como carvão `#1C1917` ou verde-sálvia `#2F6F5E`). | Resolvida (adotar `specs.md`) |
| 2026-12-26 | `02-front-ui/telas-aluno-pwa.jpeg` | Botões "Ciências Sociais" e "Humanas" repetem o mesmo ícone. | Lacuna visual: definir ícones distintos para cada uma das quatro áreas na implementação da capa. | Pendente (design) |
| 2026-12-26 | `01-arquitetura/fluxo-dados-arquitetura.jpeg` | Cita "Zod JSON Schema estrito" na etapa de geração. | Referência compatível com a exigência de validar payloads na entrada e na saída; descrita em `specs.md` como validação por schema estrito, sem fixar código. | Alinhada |
