# Exemplos de Design do Usuário (`docs/design-refs/05-exemplos-usuario/`)

Esta pasta é o ponto oficial de entrada para novos exemplos visuais, referências de UI/UX e inspirações enviadas pelo usuário para evoluir o `stude.now`.

## O que colocar aqui

- Capturas de tela (`PNG`, `JPG`, `WebP`) de apps, sites, paywalls, cards, barras de progresso ou microinterações.
- Mockups, rascunhos, PDFs ou clipes curtos de referência visual/motion.
- Um arquivo `links.md` com URLs de inspiração e uma linha explicando o que aproveitar de cada referência (ex.: espaçamento, tipografia, hierarquia de preço, transição).

## Convenção de nomes

Nomeie os arquivos pela tela ou componente alvo para facilitar a leitura pelos agentes:

- `home-<descricao>.png` — tela inicial e `CaptureBox` (`Nota`, `PDF`, `Foto`, `Áudio`).
- `estudar-<descricao>.png` — agregador de materiais, revisão e `ReadinessRing`.
- `quiz-<descricao>.png` — enunciado, opções, pista, feedback e botões FSRS.
- `flashcards-<descricao>.png` — baralho e frente/verso dos flashcards.
- `conta-<descricao>.png` — perfil, streak, planos, checkout e privacidade.
- `mobile-<descricao>.png` — ajustes específicos para telas `320px–390px`.
- `motion-<descricao>.mp4` ou `.gif` — ritmo, transições e feedback tátil.

## Instruções para a próxima IA

Sempre que o usuário enviar novos exemplos de design no chat ou pedir para refinar/reestilizar a interface:

1. Salve ou organize as referências recebidas dentro de `docs/design-refs/05-exemplos-usuario/`.
2. Leia e inspecione visualmente os arquivos desta pasta antes de editar `src/app/globals.css` ou componentes em `src/ui/`.
3. Preserve os contratos existentes:
   - Estrutura fixa de **3 abas** (`Início`, `Estudar`, `Conta`), com a `Início` abrindo direto na `CaptureBox`.
   - Atributos `data-testid` e `aria-label` usados pelos testes E2E em `tests/e2e/study-flow.spec.ts`.
   - Paridade 1:1 dos **10 idiomas** (`pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`).
   - Alvos de toque `>= 44px`, ausência de overflow horizontal (`320px`, `390px`, `1280px`) e contraste `>= 4.5:1` nos modos claro e escuro.
   - Regras base de CSS (`html`, `body`, `a`) sempre dentro de `@layer base` em `src/app/globals.css` para não sobrescrever utilitários Tailwind.
   - Mascote original **Brio** e ícones próprios (zero IP/ativos de terceiros).
4. Registre abaixo, se útil, quais referências foram aplicadas ou descartadas e por quê.

## Referências registradas (2026-12-29)

### `motion-ui-duolingo-kinetic-ref1.mp4` (`@rocky_animates`)

- **Especificações:** 21,50s, 576×1024, 30 fps (0,77 MB).
- **Papel:** referência de motion para UI e vídeos curtos (HyperFrames).
- **O que aproveitar:** pílula flutuante `GOAL REACHED` com rolagem de contador, nós de marco em sequência, flash em tela cheia verde-esmeralda com ícone de confirmação, card 3D de marco de sequência e indicador de digitação (`...`) se transformando em pilha de mensagens com efeito elástico.
- **Limite de escopo:** o quadro de leaderboard serve apenas como referência de movimento. O `stude.now` v1 não tem ranking global.

### `retention-smart-notifications-ref2.mp4` (`@angusthenontechnical`)

- **Especificações:** 68,22s, 576×1024, 30 fps (6,98 MB).
- **Avaliação das 5 ideias do vídeo:**
  - **Adotadas (R$ 0, local-first, LGPD):**
    1. Mapa local de interesse, fraqueza e horário habitual (`src/domain/retention.ts`).
    2. Card contextual de próximo passo único em `/estudar` (`StudyNudgeCard`), com dispensa por 24h e cancelamento automático ao bater a meta do dia.
    3. Preferências de lembretes inteligentes em `/conta` (horário preferido, horário silencioso `22h–7h` e agendamento inteligente).
  - **Descartadas intencionalmente:**
    - Rastreamento em nuvem com PostHog e chamada de LLM por clique: adicionam custo, peso e atrito com LGPD. A lógica local resolve o mesmo problema sem API.
    - Bot de pareamento em Discord: fora do escopo v1. `/t/[share_slug]` e compartilhamento via WhatsApp já cobrem estudo em turma.
