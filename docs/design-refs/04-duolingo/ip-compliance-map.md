# Mapa Estrito de Conformidade de Propriedade Intelectual (IP Compliance) — `stude.now` × Duolingo

**Regra Inegociável (`ORIGINAL_REQUEST.md` / `SPEC.md`):** Replicar layout, responsividade, gamificação, retenção e motion do Duolingo 1:1 **exclusivamente por padrões de UX e mecânicas funcionais**, com **ZERO** marcas registradas, personagens protegidos, ilustrações, arquivos de áudio ou fontes proprietárias do Duolingo no código-fonte ou no bundle final (`dist/`).

---

## Tabela 1:1 — Ativo Proibido vs. Substituto Original `stude.now`

| Categoria | Ativo Proibido (Duolingo) | Substituto Original no `stude.now` | Onde Vive / Regra de Auditoria |
|---|---|---|---|
| **Mascote / Personagem** | Coruja verde "Duo", anatomia de ave/pássaro, penas, bico laranja, personagens da franquia (Lily, Zari, Falstaff, Eddy, etc.) | **Mascote geométrico original de papelaria `"Brio"`** — ponta de caneta/caderno amigável com brilho de faísca (`spark`) em SVG autoral (`idle`, `thinking`, `cheering`, `encouraging`, `streak`, `celebrate`). Zero anatomia de ave. | `src/ui/MascotCompanion.tsx` |
| **Logotipo / Wordmark** | Logotipo "Duolingo", ícone da cara da coruja verde no app/favicon | **Marca autoral `stude.now`** (`SketchBrandIcon`: pena/caderno + faísca minimalista). | `src/ui/SketchIcons.tsx`, `public/manifest.webmanifest` |
| **Tipografia Proprietária** | `Feather Bold`, `DIN Next Rounded` / `DIN Round` | **`@fontsource-variable/nunito`** (licença livre SIL OFL) para UI/títulos arredondados + `Newsreader Variable` + `JetBrains Mono Variable`. | `package.json`, `src/app/globals.css`, `src/app/layout.tsx` |
| **Efeitos Sonoros** | Arquivos `.mp3`/`.wav` extraídos do app Duolingo | **Sintetizador Web Audio API 100% procedural** gerando envelopes matemáticos puros no navegador (zero arquivos copiados). | `src/services/sfx.ts` |
| **Ilustrações & Stickers** | Imagens PNG/SVG/Lottie da biblioteca de arte do Duolingo | **SVGs inline originais** no estilo caderno tátil (`SketchIcons.tsx`, `CelebrationBurst.tsx`, `MascotCompanion.tsx`). | `src/ui/` |
| **Nomenclatura Comercial** | `"Duolingo"`, `"Super Duolingo"`, `"Duolingo Max"`, `"Lingots"`, `"Streak Society"` | Nomes próprios e descritivos do `stude.now` localizados em 10 idiomas (`Semana de Prova`, `Mensal`, `Semestral`, `Turma`, `Anual`, `Escudo de Sequência`, `Meta Diária`, `Corações de Foco`, `XP`). | `src/config/plans.ts`, `src/i18n/**` |
| **Screenshots / Copy de Marketing** | Usar prints ou mascote do Duolingo em anúncios como se fossem do `stude.now` | Screenshots **reais** do próprio `stude.now` (`/` e `/estudar`) e personagens/ilustrações autorais em `marketing/`. | `marketing/`, `docs/marketing/` |

---

## Checklist Automatizado de Auditoria (`dist/` + `src/` — Milestone 4)

A suíte de validação final deve garantir zero ocorrências (case-insensitive) na UI renderizada e nos artefatos de build (`dist/client`, `dist/server`) de:
- `Feather Bold` / `DIN Round` / `DINNextRounded`
- `Duolingo` / `Super Duolingo` / `Duolingo Max` / `Lingots`
- `rascunho` (nome legado substituído por `stude.now`)
- `Trial Reverso` / `Bloco II` em `/conta`
- Qualquer SVG/asset copiado de terceiros sem autoria própria.
