# Coreografia de Motion & Áudio Procedural — Duolingo + `DgFl0KIC3Tq` para `stude.now`

**Referências:** `charles-ux-animation` (`LemonFace0309/charles-skills`), análise quadro a quadro de `@lfxstudios`, `@valeria_uxui`, `@osoas.editor`, `@freelance.ken`, `@michelhilg` (`Openverse/RealSFX/Earshot`) e Guia Mestre `docs/marketing/master-style-guide.md` (`DgFl0KIC3Tq`).

---

## 1. Regras Gerais de Movimento (Performance & Conforto)

1. **Somente propriedades compostas em GPU:** Animar apenas `transform` (`translate`, `scale`, `rotate`) e `opacity`. Nunca animar `width`, `height`, `top`, `left` ou `margin` (para o preenchimento da barra de progresso, animar `transform: scaleX(...)` ou `width` com `transition-duration: 280ms` isolado e sem reflow em irmãos).
2. **Zero `transition: all`:** Declarar explicitamente cada propriedade animada.
3. **Sem animação em carregamento de rota / atalhos de teclado:** Controles repetidos dezenas de vezes ao dia (navegação por teclado `1–5`, troca de abas, `ThemeToggle`) respondem no próximo frame sem atraso artificial.
4. **Curvas nomeadas (tokens em `globals.css`):**
   - `--ease-snappy`: `cubic-bezier(0.32, 0.72, 0, 1)` — entradas e saídas de drawers, modais, toasts (`200–280ms`).
   - `--ease-spring`: `cubic-bezier(0.34, 1.56, 0.64, 1)` — overshoot leve e controlado (`1.04–1.08`) para badges de XP, mascote `"Brio"`, burst de conclusão e checkmarks.
   - `--duration-press`: `90ms` — compressão imediata de `.tactile-btn`.

---

## 2. Coreografia Componente por Componente (1:1)

| Momento de UI | Gatilho | Movimento Exato | Duração & Curva |
|---|---|---|---|
| **Botão 3D Tátil (`.tactile-btn`)** | `:active` (toque/clique) | `translateY(2px)` + `border-bottom-width: 2px` | `90ms ease` (resposta instantânea) |
| **Seleção de Alternativa (`OptionList`)** | Clique ou tecla `1–5` | Borda muda para `--cobalt-accent` + fundo `--cobalt-soft` + micro-pulso no badge `A–E` (`scale: 1 → 1.08 → 1`) | `160ms var(--ease-spring)` |
| **Barra de Progresso Gloss (`ProgressBar`)** | Avanço de questão | Barra verde vibrante (`--emerald-bright`) expande com faixa superior translúcida de brilho (`rgba(255,255,255,0.35)`) + pulso rápido de brilho na ponta | `280ms var(--ease-snappy)` |
| **Drawer de Feedback (`answer-feedback`)** | Clique em `Confirmar` | **Acerto:** desliza de baixo (`translateY(16px) scale(0.98) opacity: 0` → `0, 1, 1`) em `--emerald-soft` + pílula `+10 XP` sobe `+12px` com spring.<br>**Erro:** desliza em `--coral-soft` + leve tremor horizontal (`±4px`, `240ms`, nunca agressivo) no card errado + `"Brio"` em estado `encouraging`. | `240ms var(--ease-snappy)` |
| **Coração de Foco** | Resposta errada | Coração sofre pulso rápido (`scale: 1 → 1.2 → 0.85`) e alterna para contorno apagado; ao zerar, transita para escudo `"Modo Foco Livre"`. | `220ms var(--ease-spring)` |
| **Tela de Conclusão (`batch-complete`)** | Fim da 5ª questão | 1. Mascote `"Brio"` salta (`translateY` + leve rotação `±4°`).<br>2. `CelebrationBurst` libera 12–16 partículas SVG leves nas cores do sistema (`--emerald-bright`, `--amber`, `--cobalt-accent`, `--plum`) em arco curto.<br>3. Os 3 mini-cards métricos entram em stagger (`0ms`, `60ms`, `120ms`). | Sequência total `<= 900ms` (não bloqueia botões) |
| **Mascote `"Brio"` (`MascotCompanion`)** | Mudança de estado | Estados `idle`, `thinking`, `cheering`, `encouraging`, `streak`, `celebrate` com troca limpa de expressão SVG e micro-balanço opcional apenas em momentos raros (`celebrate`/`streak`). | `260ms var(--ease-spring)` |

---

## 3. Sintetizador Procedural Web Audio (`src/services/sfx.ts`)

Inspirado na arquitetura **zero-asset** do `Earshot` (`@michelhilg`) para evitar qualquer arquivo de som proprietário do Duolingo e manter o bundle do Worker/PWA em `0 kB` de mídia estática:

- **Respeito ao usuário:** Toggle explícito `soundEnabled` (persistido em `localStorage`, acessível na sidebar desktop e em `/conta`). Nunca inicia áudio antes de um gesto do usuário (`pointerdown`/`keydown`) para respeitar políticas de autoplay dos navegadores.
- **Falha silenciosa segura:** Se `window.AudioContext` não existir (SSR, testes JSDOM ou navegador restrito), retorna `void` sem lançar erro.
- **Envelopes ADSR curtos e táteis (volume mestre suave `<= 0.14`):**

| Evento (`playSfx(name)`) | Forma de Onda | Notas / Envelope | Sensação |
|---|---|---|---|
| `tap` | `triangle` | `520 Hz → 420 Hz` em `35ms` | Clique físico de tecla macia |
| `select` | `sine` | `640 Hz` rápido (`45ms`) | Confirmação leve de seleção |
| `correct` | `triangle` + `sine` | Arpejo ascendente `C5 (523Hz) → E5 (659Hz) → G5 (784Hz)` (`70ms` cada, sobreposição limpa) | Brilho imediato de acerto |
| `incorrect` | `triangle` | Queda suave `330 Hz → 240 Hz` em `140ms` (sem buzina agressiva) | Alerta empático de revisão |
| `xp` | `sine` | `880 Hz → 1174 Hz` em `90ms` | Moeda/ponto leve |
| `streak` | `triangle` | Acorde quente `D5 → F#5 → A5 → D6` (`65ms` stagger) | Chama acesa |
| `complete` | `triangle` + `sine` | Fanfarra curta de 4 notas (`C5 → E5 → G5 → C6`) em `360ms` | Encerramento satisfatório |

---

## 4. Paridade de Acessibilidade (`prefers-reduced-motion: reduce`)

Conforme `charles-ux-animation` e `design-taste-frontend`:
- No CSS (`globals.css`), `@media (prefers-reduced-motion: reduce)` reduz durações de animação/transição para `0.01ms` e desliga animações contínuas (`MascotCompanion` idle sway, confetti burst).
- No JS, utilitário `prefersReducedMotion()` pula confetti e delays visuais, mantendo **100% da visibilidade do estado final** (badges, `+XP`, feedback drawer e nota final continuam aparecendo perfeitamente).

---

## 5. Sincronia com Motion Marketing (`DgFl0KIC3Tq` + TikTok)

- Os mesmos tokens de cor (`#FBF8F1`, `#158A43`, `#58CC02` só em barras/ícones, `#E59008`, `#225DA0`) e o ritmo de `pop`/`whoosh`/`tick`/`chime` definidos em `docs/marketing/master-style-guide.md` (`@floofysocials`) garantem que **o vídeo no TikTok/Reels pareça extensão exata da tela real do app** (princípio da **mera exposição** apontado por `@charles.unemployed`).
