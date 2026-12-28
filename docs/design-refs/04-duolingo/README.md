# Arquivo de Engenharia Reversa 1:1 — Duolingo para `stude.now` (`04-duolingo/`)

**Data:** 2026-12-28  
**Fontes:** Inspeção direta dos padrões públicos do Duolingo (`design.duolingo.com`, fluxos mobile/desktop web), análise quadro a quadro dos 9 links do TikTok (`docs/research/tiktok-9-links-analysis.md`) e alinhamento estrito aos guardrails de `SPEC.md`.

---

## Índice desta Pasta

| Arquivo | Escopo Documentado |
|---|---|
| [`ui-layout-tokens.md`](./ui-layout-tokens.md) | Sistema visual 1:1: botões táteis 3D (`border-b-4`), geometria arredondada, tipografia `Nunito Variable`, grade responsiva Desktop (`lg:`) + Mobile (`320px–390px`) e calibração WCAG `>= 4.5:1`. |
| [`gamification-retention.md`](./gamification-retention.md) | Mecânicas de hábito e retenção: micro-lote de 5 questões, XP & combo, Sequência + Escudo, Corações de Foco **não-bloqueantes**, 3 Missões Diárias, Trial Reverso 17d + Soft Wall Dia 18, escada Push (`Caderno Cobrador`) e cards de compartilhamento. |
| [`motion-audio-choreography.md`](./motion-audio-choreography.md) | Coreografia de movimento (`spring`, drawer slide-up, barra de progresso gloss, burst de celebração), sintetizador procedural Web Audio (`sfx.ts`), paridade `prefers-reduced-motion` e sincronia com o guia de vídeo `DgFl0KIC3Tq`. |
| [`ip-compliance-map.md`](./ip-compliance-map.md) | Fronteira estrita de propriedade intelectual: tabela 1:1 de tudo que é proibido (coruja Duo, `Feather Bold`, áudio/ilustrações Duolingo) e seu substituto original no `stude.now` (mascote `"Brio"`, `Nunito`, Web Audio synth, marcas próprias). |

---

## Alinhamento Arquitetural com os Guardrails do `stude.now`

Replicamos o **acabamento tátil, clareza de fluxo, micro-feedback e psicologia de retenção** do Duolingo sem quebrar nenhuma regra do MVP material-first do `stude.now`:

1. **Apenas 3 Abas de Navegação:** `Início` (`/`), `Estudar` (`/estudar`) e `Conta` (`/conta`) — localizadas nos 10 idiomas suportados, mantendo sempre exatamente 3 links na barra inferior mobile e na barra lateral desktop.
2. **Abertura Direta na Caixa de Material (`CaptureBox`):** `/` abre imediatamente no envio (`Nota` / `PDF` / `Foto` / `Áudio`), sem árvore de lições competitiva, sem cards de área (`[data-testid^='area-btn-'] = 0`) e sem seletores de disciplina.
3. **Princípio da Continuidade (Gestalt, ref. `@miawmiawstudio`):** Um fluxo linear claro substitui menus fragmentados:
   `Início (Capturar Material)` → `Estudar (Fila + Prontidão)` → `Sessão de 5 Questões` → `Feedback Slide-up + FSRS` → `Tela de Celebração + Share`.
4. **Onboarding Modal Único:** O `OnboardingModal` segue sendo a única explicação inicial (reaberta apenas por `"Ver guia rápido"` em `/conta`).
5. **Ordem dos Planos e Privacidade LGPD:** Planos em `src/config/plans.ts` ordenados estritamente do menor ao maior valor (`boost` → `mensal` → `semestral` → `turma` → `anual`) e seção de privacidade/LGPD oculta até o clique em `"Exclua sua conta"`.
6. **Zero Strings Legadas ou Proibidas:** Marca exclusiva `stude.now`; zero menções a `rascunho`, `Trial Reverso` ou `Bloco II` na UI renderizada em `/conta`; zero ativos protegidos do Duolingo.
