# Estratégia de Marketing, Precificação e Distribuição — `stude.now` (Baseada em Ziggur + FitFolio)

**Data:** 2026-12-27  
**Base Estratégica Obrigatória:** Dossiê de engenharia reversa de Ziggur (`@bernardogalmeida`, `@ziggur.app`) e FitFolio (`@matheusgobbi`, `@fitfolio.app`), somado aos 14 formatos de vídeo em `docs/marketing/video-reverse-engineering-14.md` e ao guia visual `#1` em `docs/marketing/master-style-guide.md`.

> **Regra de Segurança e Outbound:** Todo e-mail de marketing, mensagem de DM, abordagem de influenciador ou proposta de representante de turma abaixo é **estritamente rascunho**. Zero envios externos automáticos ou gastos pagos sem revisão e confirmação humana.

---

## 1. Arquitetura Completa de Aquisição & Funil (Espelho Ziggur + FitFolio)

O crescimento do FitFolio (+150k downloads) e do Ziggur (100k+ usuários) não veio de um único vídeo viral ou de tráfego pago inicial. Veio da combinação de **4 engrenagens rodando juntas**:

```
[1] Motor de Carrosséis TikTok-First (FitFolio)     ──┐
[2] Reels Talking-Head / Motion + CTA Comentário     ──┼──► [Funil Web < 2s] ──► [Aha! em 30s na Home /]
[3] Perfis Dark / UGC / Permuta Universitária (Ziggur)──┤      (sem cadastro         (cola nota/PDF/foto ->
[4] Card de Stories pós-sessão + Representante 50%   ──┘       forçado no 1º uso)    5 questões na hora)
                                                                                         │
                                                                                         ▼
                                                                           [Trial 17d + Soft Wall Dia 18]
                                                                                         │
                                                                                         ▼
                                                                              [Checkout Pix Mercado Pago]
```

### Engrenagem 1 — Fazenda de Carrosséis TikTok-First (Playbook Matheus Gobbi / FitFolio)
- **Por que copiar igual:** A conversão média documentada pelo Matheus é de **~1 ação a cada 2.000 views**. Em vez de rezar por 1 milhão de views numa conta só, escala-se por volume disciplinado e reproduzível.
- **Estrutura de contas:** Começar com **4 a 8 contas de persona estudantil** (ex.: perfil de rotina de Medicina, Engenharia, Direito, OAB/Concurso, ENEM/Vestibular) e escalar para **16 contas** conforme a rotina estabiliza. O nome `stude.now` **não vai no `@` nem na bio** nas contas de persona.
- **Higiene Anti-Shadowban (obrigatória):**
  - Aquecer cada conta nova por **20 minutos/dia** antes de começar a postar (curtir, salvar, assistir vídeos de faculdade/prova/estudo até o fim).
  - **Zero interação cruzada:** nenhuma conta da fazenda curte, comenta ou segue outra conta da fazenda.
  - Responder comentários de pessoas reais rápido para puxar retenção do post.
- **Anatomia exata dos 7 slides (implementada em `marketing/automations/generate-carousels.mjs`):**
  - **Slide 1 (Gancho):** Lista `"[5–7] [coisas] que [resultado]"` + segunda linha menor entre parênteses (`"(o 3º mudou tudo)"`). Primeira pessoa (`"Eu"`) vence `"Você"`. Máximo ~12 palavras. Sem pergunta solta.
  - **Slides 2 e 3:** Dicas curtas, específicas e com números reais (`"15 min depois da aula"`, `"5 questões do seu próprio PDF"`). **Zero emojis** (emojis quebram o ar de conselho salvável).
  - **Slide 4 (Regra do Produto):** O `stude.now` **só entra aqui**, como **screenshot real** da tela inicial (`/`) ou do card de revisão (`/estudar`) dentro da história (*"o site que eu uso pra transformar o PDF do professor em questão"*). Nunca print de propaganda.
  - **Slides 5 e 6:** Continuação prática da lista com quebra de linha curta.
  - **Slide 7 (Sem pitch duro):** Fecha na última dica ou com CTA leve (`"salva isso antes da sua próxima p1 e segue pra mais"`).
- **Sequência de publicação e Stop-Loss:**
  - Publicar e testar **primeiro no TikTok**; os carrosséis que passarem de 2x a média de views vão para o **Instagram** (Carrossel ou Reels).
  - **Regra de Stop-Loss do FitFolio:** se o tráfego chegar no `stude.now` e ninguém passar da 1ª questão ou assinar no Pix, **parar de escalar post e corrigir ativação/oferta** antes de queimar mais ganchos.

### Engrenagem 2 — Reels Talking-Head + Motion Graphics + Comentário-Chave (FitFolio `#11` + Master `#1`)
- **Estética:** Seguir `docs/marketing/master-style-guide.md` (`#FBF8F1` + `#158A43` + `#1F1D1A`, caixa baixa, legendas centrais de 1–3 palavras, cortes secos com `pop`/`whoosh`/`tick`, áudio normalizado em **`-14 LUFS`**).
- **Formatos prioritários dos 14 analisados:**
  1. **Colagem Manifesto `#1` (`DgFl0KIC3Tq`):** `marketing/motion-templates/draft-01-pdf-em-questoes.html`
  2. **Leque de 6 Cards `#12` (`DhBPLwkAc78`):** `marketing/motion-templates/draft-02-cemiterio-caderno.html`
  3. **Lista PT-BR com Cronômetro `#11` (`DgKzRTctIUW`):** `marketing/motion-templates/draft-03-turma-whatsapp.html`
  4. **Split-Screen Antes/Depois `#13` (`DefHIfUp_jw`):** 45 min lendo PDF vs 3 min respondendo questões.
- **CTA de palavra-chave nos comentários (FitFolio `editar-com-ia` + `#11`):** Em vez de só mandar *"link na bio"*, encerrar os Reels principais com *"Comenta **PROVA** (ou **PDF**) que eu te mando o link direto"*. Os rascunhos de resposta em DM ficam em `marketing/automations/` (envio humano ou automação aprovada depois).

### Engrenagem 3 — Perfis Dark + UGC com IA + Micro-Influenciadores por Permuta (Ziggur / App Builders)
- **Fórmula Ziggur (`Hook + Demo real + CTA`):** Vídeos de 15–30s com gancho de dor acadêmica nos primeiros 3s, gravação real da tela do celular colando um resumo/PDF no `stude.now` e vendo as questões surgirem, fechando com CTA direto para o link.
- **Reels de Fundador estilo `@bernardogalmeida`:** Vídeos curtos (7–15s) de humor universitário real (ex.: véspera de P1, grupo da sala pedindo resumo às 23h, professor subindo 80 slides antes da prova) com legenda simples.
- **Micro-influenciadores universitários por permuta:** Creators de 2k–30k seguidores em Medicina, Direito, Engenharia e OAB/ENEM recebem acesso **Anual** ou **Turma** gratuito em troca de 2 Reels/TikToks + 1 sequência de Stories mostrando um PDF real da faculdade virando simulado. Rascunho de abordagem na Seção 5.

### Engrenagem 4 — Loops Virais Dentro do Produto & Representantes de Turma (Ziggur + FitFolio)
- **Web Quiz / Aha! sem cadastro (`FitFolio` + `#14`):** Já alinhado ao MVP do `stude.now`: a Home (`/`) abre direto na caixa de envio e entrega questões sem pedir cartão nem cadastro na entrada.
- **Card pronto para Stories ao final do lote (Ziggur):** O Ziggur coloca um *"card pronto para os stories"* ao terminar cada leitura. **Recomendação de evolução de produto (Fase B):** adicionar no `QuizSession` do `stude.now` um botão *"Gerar card para Stories"* (PNG 1080×1920 com taxa de acerto, dias de ofensiva, prontidão % e `stude.now`), transformando cada sessão de revisão em mídia gratuita no Instagram.
- **Programa de Afiliados / Representante de Turma 50% (FitFolio):** FitFolio paga **50% recorrente** sobre assinaturas e renovações. No universo universitário do `stude.now`, isso casa com o plano **Turma (`R$ 99,00/mês`)** e com **representantes de sala / donos de drive da turma**: cada representante que levar a sala ganha **50% recorrente sobre renovações** (ou 1 mês de Turma grátis + comissão em Pix quando validado manualmente).

---

## 2. Estratégia de Precificação & Recomendação (Ziggur + FitFolio vs `src/config/plans.ts`)

### 2.1 Comparativo Direto das Escadas de Preço

| Faixa / Papel na Escada | FitFolio (App Store BR — Observado) | Ziggur (App Store BR — Observado) | `stude.now` Atual (`src/config/plans.ts` — Ativo) | Leitura Estratégica |
|---|---|---|---|---|
| **Entrada / Impulso / Downsell** | Oferta Especial `R$ 19,90` (mensal promocional) | — | **Semana de Prova:** `R$ 14,90` (14 dias, único) | Excelente porta de entrada no Pix (`R$ 0,80` custo fixo = ~94,6% margem antes de IA). Funciona como gatilho de urgência de P1/P2. |
| **Âncora Mensal** | PRO Mensal `R$ 39,90/mês` | PRO Mensal `R$ 39,90` a `R$ 49,90/mês` | **Mensal:** `R$ 24,90/mês` | `stude.now` está **37% a 50% abaixo** da âncora mensal de FitFolio/Ziggur. Bom para validação inicial, mas deixa o Anual menos contrastado. |
| **Semestral** | Semestral `R$ 199,00` (`R$ 33,17/mês`) | — | **Semestral:** `R$ 69,90` (`R$ 11,65/mês`) | `R$ 69,90` equivale a 1 semestre letivo inteiro por menos de 3 mensalidades. |
| **B2B / Sala de Aula** | Clubes (gamificação) | Ranking de amigos | **Turma:** `R$ 99,00/mês` (até 50 alunos) | Diferencial próprio do `stude.now` para grupos de WhatsApp de faculdade (`~R$ 1,98/aluno`). |
| **Âncora Anual + Desconto** | Anual `R$ 299,90` · Desconto Anual `R$ 149,90` | Anual `R$ 129,90`–`R$ 169,90` · Desconto `R$ 99,90`–`R$ 109,90` | **Anual:** `R$ 119,90/ano` (`R$ 9,99/mês`) | Muito próximo do **SKU de desconto** do Ziggur (`R$ 99,90–109,90`), porém sem um plano mais caro ancorando o valor acima. |

### 2.2 Recomendação em Duas Fases (Preservando `src/config/plans.ts` Intacto Agora)

1. **Fase A (Agora — Produção Recém-Ativada):**
   - **Manter `src/config/plans.ts` exatamente como está** (`R$ 14,90` → `R$ 24,90` → `R$ 69,90` → `R$ 99,00` → `R$ 119,90`, todos `available: true`).
   - **Motivo:** Os preços atuais já passaram nos testes E2E, o webhook Mercado Pago e a tabela `payment_events` já validam `amount_cents >= plan.priceCents` em produção, e estudantes universitários no Brasil têm menor poder aquisitivo imediato que o público fitness/negócios de Ziggur/FitFolio. Primeiro validamos conversão do Trial de 17 dias para o primeiro Pix pago.
2. **Fase B (Teste de Ancoragem Ziggur + FitFolio — SOMENTE após aprovação explícita do usuário):**
   - Assim que o `stude.now` registrar os primeiros **30–50 pagamentos Pix reais** (ou se a taxa de escolha do Semestral/Anual ficar abaixo de 25%), aplicar a lógica de **ancoragem de preço + oferta de recuperação** observada no Ziggur e FitFolio:
     - Subir a âncora **Mensal** de `R$ 24,90` para **`R$ 34,90`** (ou `R$ 39,90` para empatar com Ziggur/FitFolio), mantendo **`R$ 19,90`** como oferta de recuperação pós-Soft Wall (Dia 18+).
     - Subir **Semestral** para **`R$ 89,90`** (`R$ 14,98/mês`) e **Anual** para **`R$ 149,90`** (`R$ 12,49/mês`, igual ao Desconto Anual do FitFolio e faixa do Ziggur PRO Anual `R$ 129,90–169,90`), mantendo **`R$ 14,90` (Semana de Prova)** e **`R$ 99,00` (Turma)** como diferenciais de entrada e sala.
   - **Resultado matemático esperado:** Com o Mensal em `R$ 34,90` ou `R$ 39,90`, o **Anual de `R$ 149,90` passa a parecer 62%–68% mais barato por mês**, replicando o exato efeito psicológico de conversão anual do Ziggur e FitFolio.

#### Proposta Pronta de Diff para Fase B (NÃO aplicada — aguarda confirmação humana)
```diff
--- a/src/config/plans.ts
+++ b/src/config/plans.ts
@@ -33,12 +33,12 @@ export const PLANS: readonly PlanConfig[] = [
   {
     id: "mensal",
     name: "Mensal",
-    priceCents: 2490,
+    priceCents: 3490,
     durationDays: 30,
-    priceLabel: "R$ 24,90",
+    priceLabel: "R$ 34,90",
     cadenceLabel: "por mês",
@@ -47,13 +47,13 @@ export const PLANS: readonly PlanConfig[] = [
   {
     id: "semestral",
     name: "Semestral",
-    priceCents: 6990,
+    priceCents: 8990,
     durationDays: 180,
-    priceLabel: "R$ 69,90",
+    priceLabel: "R$ 89,90",
     cadenceLabel: "por 6 meses",
-    monthlyEquivalent: "R$ 11,65/mês",
+    monthlyEquivalent: "R$ 14,98/mês",
@@ -71,12 +71,12 @@ export const PLANS: readonly PlanConfig[] = [
   {
     id: "anual",
     name: "Anual",
-    priceCents: 11990,
+    priceCents: 14990,
     durationDays: 365,
-    priceLabel: "R$ 119,90",
+    priceLabel: "R$ 149,90",
     cadenceLabel: "por 12 meses",
-    monthlyEquivalent: "R$ 9,99/mês",
+    monthlyEquivalent: "R$ 12,49/mês",
```
*Nota de Migração SQL para Fase B:* Caso seja adicionado um novo SKU promocional separado (ex.: `mensal_oferta` de `R$ 19,90` estilo FitFolio Oferta Especial), será necessário adicionar uma migration `0003_phase_b_pricing.sql` atualizando a constraint `check (plan_id in (...))` em `public.payment_events` e `public.activate_plan_from_payment` no Supabase, além de atualizar os assertions de preço em `tests/e2e/study-flow.spec.ts`. Se apenas ajustar os valores dos 5 `id`s já existentes, nenhuma alteração de schema SQL é necessária (apenas atualizar `src/config/plans.ts` e o teste E2E).

---

## 3. Roteiros Iniciais em Português Natural (Prontos para Gravação / ElevenLabs)

Todos os roteiros abaixo foram revisados para soar como conversa real de estudante/fundador brasileiro (sem jargão de IA ou exageros publicitários). Os 3 primeiros possuem templates HyperFrames correspondentes em `marketing/motion-templates/`.

### Roteiro 01 — Manifesto "PDF em Questões" (`draft-01-pdf-em-questoes.html` · Estilo `#1` `@floofysocials` · ~28s)
- **Gancho (0–3s):** *(Tela papel `#FBF8F1`, 6 prints de PDFs e resumos pipocando em volta)*  
  **Texto na tela:** `para de ler pdf sem lembrar nada`
- **Fala:**  
  "Para de ler 40 páginas de PDF achando que tá estudando. Quando você só passa o olho no resumo, na hora da prova dá branco. Eu prefiro jogar o arquivo direto no stude.now. Em segundos ele transforma a aula em cinco questões curtas, já mostra onde você errou e agenda sua revisão pro dia certo antes da P1."
- **CTA final:** "O link tá na bio, testa com a sua próxima matéria sem precisar cadastrar nada."

### Roteiro 02 — "Cemitério de Caderno e Anotações" (`draft-02-cemiterio-caderno.html` · Estilo `#12` `@joanna.stoffregen` · ~26s)
- **Gancho (0–3s):** *(Leque de 6 cards limpos do `stude.now` que trocam para 6 prints de caderno bagunçado)*  
  **Texto na tela:** `seu resumo não vira nota se você não testar`
- **Fala:**  
  "A maioria dos seus resumos morre dentro de uma pasta no Drive. Você gasta duas horas deixando o título bonito e cinco minutos testando o que realmente entrou na cabeça. Pega a foto da lousa, um trecho de nota ou o PDF da aula, joga aqui e responde cinco questões logo depois da aula. É assim que a nota sobe sem virar a madrugada."
- **CTA final:** "Comenta ESTUDO que eu te mando o link direto."

### Roteiro 03 — "10 Sinais Antes da Prova / Turma no WhatsApp" (`draft-03-turma-whatsapp.html` · Estilo `#11` `@okauanbattista` · ~32s)
- **Gancho (0–3s):** *(Cronômetro regressivo `30s` no topo direito + lista acumulando no topo esquerdo)*  
  **Texto na tela:** `5 erros na véspera da p1`
- **Fala:**  
  "Cinco erros que derrubam sua nota na semana de prova. Um: reler o slide inteiro três vezes sem fazer nenhuma questão. Dois: deixar tudo pra véspera e dormir quatro horas. Três: copiar resumo gigante do grupo da sala sem saber o que cai. Quatro: errar um conceito e não revisar dois dias depois. Cinco: não medir o que você realmente sabe. Joga o material da sua turma no stude.now e testa agora."
- **CTA final:** "Comenta PROVA que eu te mando no direct."

### Roteiro 04 — Série Fundador "Por Que Só Uma Caixa?" (Estilo `#2` `@chris.raroque` · ~40s)
- **Gancho (0–3s):** "A maioria dos apps de estudo te joga cinquenta botões no primeiro minuto. A gente tirou quase tudo."
- **Corpo:** "Quando você abre o stude.now, só vê uma caixa: nota, PDF, foto da lousa ou áudio da aula. Sem pasta pra configurar, sem tag obrigatória, sem escolher tema colorido. Você cola o conteúdo, responde cinco questões na hora e só depois o sistema organiza sua fila de revisão espaçada na aba Estudar."
- **CTA:** "Testa hoje com uma anotação sua e vê em quanto tempo termina o lote."

### Roteiro 05 — Split-Screen "Antes vs Depois" (Estilo `#13` `@arjay_the_dev` · ~35s)
- **Gancho (0–3s):** *(Split-screen: `ANTES 45 MIN` em âmbar vs `DEPOIS 3 MIN` em verde)*  
  "Eu reduzi meu tempo de revisão pós-aula de 45 minutos pra 3 minutos."
- **Corpo:** "Antes eu abria o slide do professor, passava pro caderno, grifava tudo e na sexta já não lembrava metade. Agora eu tiro uma foto da lousa ou subo o PDF no stude.now logo que saio da sala. Ele gera questões curtas daquele trecho exato e agenda a próxima revisão só do que eu errei."

### Roteiro 06 — Micro-Loop TikTok 8s (Estilo `#5` `@ek.nechaevaa` · ~8s)
- **Fala:** "É exatamente isso que eu faço quando o professor manda oitenta slides dois dias antes da prova: jogo tudo aqui, resolvo dez questões em cinco minutos e foco só no que eu errei."

---

## 4. Plano de Automação Local (`marketing/automations/`)

Para viabilizar a operação estilo FitFolio + Ziggur sem esforço manual repetitivo (e **sem depender de ferramentas pagas externas nem disparos automáticos**), o repositório agora inclui uma suíte Node ESM executável localmente:

1. **`marketing/automations/hooks-catalog.json`:** Catálogo estruturado com ganchos de carrossel no padrão Matheus Gobbi (Slide 1 lista + parênteses, zero emojis, Slide 4 produto real, Slide 7 sem pitch), roteiros de motion graphics e triggers de comentário-chave.
2. **`marketing/automations/generate-carousels.mjs`:** Gera lotes completos de carrosséis em HTML 1080×1350 (7 slides por deck) + arquivos `.caption.txt` prontos para copiar no TikTok/Instagram.
3. **`marketing/automations/render-motion-batch.mjs`:** Gera variações parametrizadas das composições HyperFrames (`marketing/motion-templates/*.html`) a partir do catálogo e prepara (ou executa sob demanda local via `--run-render`) comandos `hyperframes render`.
4. **`marketing/automations/build-content-calendar.mjs`:** Gera um calendário operacional de 30 dias para múltiplas contas (distribuindo contas de persona TikTok-first, aquecimento de 20 min/dia, regra anti-shadowban, porta para Instagram Reels e revisão semanal Stop-Loss) + pasta de **rascunhos de DM / afiliados / permuta**.
5. **`marketing/motion-templates/generate-narration.mjs`:** Lê `elevenlabs-narration-manifest.json` e roda em **`--dry-run` por padrão**; só chama a API da ElevenLabs quando o humano passar explicitamente `--execute --confirm-paid`.

---

## 5. Rascunhos de E-mails, DMs e Parcerias (ESTRITAMENTE RASCUNHOS — Nunca Enviar Automaticamente)

### Rascunho A — Resposta em DM para Comentário-Chave (`PROVA` / `ESTUDO` / `PDF`)
> Oi! Vi seu comentário. Aqui está o link direto do stude.now: https://estudo-sistema.estudo-sistema.workers.dev
>
> Dá pra testar sem criar conta: você cola um trecho de resumo, sobe o PDF ou manda uma foto da lousa e ele gera 5 questões curtas na hora. Se testar com alguma matéria sua hoje, me conta o que achou.

### Rascunho B — E-mail / DM para Micro-Influenciador Universitário (Permuta Ziggur)
**Assunto:** Acesso liberado pro seu semestre + parceria rápida no stude.now  
> Oi [Nome], tudo bem? Acompanho sua rotina de [Medicina / Direito / Engenharia] por aqui e curto bastante o jeito direto que você mostra seus estudos.
>
> A gente lançou o stude.now pra resolver uma dor bem específica de faculdade: transformar PDF de aula, foto da lousa ou anotação em questões curtas na hora, com revisão espaçada pra não esquecer na P1.
>
> Queria te liberar o plano Anual (ou um link de Turma pra você usar com seus seguidores) sem custo, em troca de testar numa matéria real sua e gravar 1 vídeo curto mostrando como funciona se fizer sentido pra você. Posso te mandar o acesso pra você olhar primeiro, sem compromisso?

### Rascunho C — E-mail / Mensagem para Representante de Turma (Modelo Afiliado 50% FitFolio + Plano Turma)
**Assunto:** Link da turma pra P1 + 50% nas assinaturas da sala  
> Oi [Nome], vi que você organiza os materiais da turma de [Curso]. No stude.now criamos o modo Turma (`/t/`), onde o representante sobe os PDFs ou resumos da disciplina e todo mundo da sala consegue revisar as mesmas questões pelo celular sem precisar ficar caçando arquivo no WhatsApp.
>
> Estamos abrindo acesso de teste pros representantes com uma condição de parceiro: 50% de comissão recorrente sobre os planos pagos da sua sala (ou acesso gratuito pro seu grupo testar nesta semana de provas). Se quiser ver funcionando com um PDF da sua próxima prova, me responde aqui que eu gero um link da sua turma pra você testar.

### Rascunho D — E-mail de Reativação / Boas-Vindas (Somente para lista opt-in aprovada manualmente)
**Assunto:** Seu próximo PDF vira revisão em 30 segundos  
> Oi [Nome],
>
> Em vez de guardar mais um resumo que você não vai reler antes da prova, pega o arquivo da sua aula de hoje e joga no stude.now. Em menos de um minuto você responde 5 questões daquele trecho e o app agenda a próxima revisão só do que você errar.
>
> Abrir agora: https://estudo-sistema.estudo-sistema.workers.dev

---

## 6. Expansão Global (Mercados Fora do Brasil & 10 Idiomas)

Ver estratégia completa de precificação em USD (`$3.90` → `$34.90`) e checkout R$0 (Polar.sh Starter MoR / Stripe Checkout) em [`docs/marketing/global-strategy-and-checkout.md`](./global-strategy-and-checkout.md).

### 6.1 Ganchos & Micro-Roteiros Localizados (Rascunhos — Zero Disparo Automático)

- **English (`en` — US/UK/CA/AU Finals, MCAT, LSAT):**
  - *Hook (0–3s):* `"Stop rereading 80 lecture slides the night before midterms."`
  - *Body:* `"Drop your PDF, photo of the whiteboard, or rough notes straight into stude.now. No signup wall. Five real multiple-choice questions in 20 seconds, and FSRS schedules what you missed before exam day."`
  - *Carousel Slide 1:* `"5 study habits that saved my GPA during finals week (number 3 takes 2 minutes)"`

- **Español (`es` — LatAm / España Parciales & Selectividad):**
  - *Hook (0–3s):* `"Deja de leer 40 páginas de apuntes sin recordar nada en el parcial."`
  - *Body:* `"Pega tu nota, sube el PDF o saca foto del pizarrón en stude.now. Respondes 5 preguntas al instante y el repaso espaciado agenda justo lo que fallaste."`
  - *Carousel Slide 1:* `"5 cosas que cambié antes de mis finales (la 4ta me ahorró horas de resumen)"`

- **Français (`fr` — Partiels / PASS / Prépas):**
  - *Hook (0–3s):* `"Arrête de relire tes fiches en boucle avant les partiels."`
  - *Body:* `"Importe ton PDF ou une photo du tableau sur stude.now. Cinq questions ciblées en quelques secondes, sans créer de compte pour tester."`

- **Deutsch (`de` — Klausurenphase / Staatsexamen):**
  - *Hook (0–3s):* `"Hör auf, vor der Klausur 100 Folien passiv zu markieren."`
  - *Body:* `"Lade dein Skript oder ein Tafelfoto bei stude.now hoch: 5 kurze Prüfungsfragen sofort, plus automatische Wiederholung für deine Fehler."`

- **Italiano (`it`), 日本語 (`ja`), 한국어 (`ko`), 简体中文 (`zh-CN`), हिन्दी (`hi`):**
  - Todos seguem a mesma estrutura anti-slop (`Hook de dor de exame` → `Screenshot real do app no idioma local` → `Lote de 5 questões em 2 min` → `Sem paywall na entrada`).
  - Usar sempre a versão real do `stude.now` com o seletor de idioma ativo para gravar telas nativas no Slide 4 dos carrosséis e nos Reels `9:16`.

### 6.2 Rascunho de Abordagem Global para Micro-Creators Universitários (Permuta — Rascunho)
**Subject:** Free Annual Study Pass + creator test for [University / Exam] students  
> Hey [Name], been following your finals/exam prep content and love how practical your study breakdowns are.
>
> We built **stude.now** to solve one specific problem: turning messy lecture slides, PDFs, or whiteboard photos into 5 active-recall questions in seconds with FSRS spaced repetition — no forced signup before trying it. It now runs natively in 10 languages.
>
> I'd love to unlock a free Annual pass (or a 50-student Class link for your study group) for you to test with your real notes, no strings attached. If it actually helps your prep, would you be open to sharing a quick 20s study-with-me clip?
