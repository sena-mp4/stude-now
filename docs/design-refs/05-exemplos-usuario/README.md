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
