# Estratégia Global de Produto, Go-to-Market & Checkout R$0 — `stude.now`

**Data:** 2026-12-28  
**Escopo:** Expansão do `stude.now` além do Brasil para mercados universitários e de exames globais (10 idiomas), combinando o playbook orgânico Ziggur + FitFolio com uma arquitetura de checkout internacional de **custo inicial R$0** e **zero alterações no schema remoto do Supabase**.

> **Regra de Segurança & Custos:** Custo inicial no Bloco I estritamente **R$0**. Nenhum segredo é gravado no repositório. Todas as mensagens externas, abordagens a creators e e-mails de distribuição permanecem **estritamente em rascunho** até aprovação humana explícita.

---

## 1. Posicionamento Global (JTBD + `product-marketing` + `antialgorithm`)

### 1.1 Proposta Central Universal (Sem Jargão de "App de IA")
- **Em uma linha:** Jogue o PDF da aula, a foto da lousa, suas anotações ou um áudio curto e responda 5 questões reais com repetição espaçada (FSRS) antes da prova — sem cadastro obrigatório na entrada.
- **Anti-Posicionamento (`antialgorithm`):** Não competir como "chatbot que resume PDF" (leitura passiva cria falsa fluência). O `stude.now` vende **teste ativo imediato + revisão no dia exato em que você esqueceria**.
- **Forças JTBD para Estudantes Globais:**
  - **Push (Dor):** 80 slides acumulados na véspera da prova; PDFs densos em inglês/alemão/japonês; cadernos bonitos que nunca são testados.
  - **Pull (Atração):** Aha! em `< 30 segundos` na tela inicial (`CaptureBox`), micro-lotes de 5 questões (~2 min) e corações não-bloqueantes.
  - **Habit (Inércia atual):** Reler grifos no Notion/PDF ou criar decks lentos manualmente no Anki.
  - **Anxiety (Objeção):** "Mais um app que exige cartão antes de testar" → quebrado abrindo direto na `CaptureBox` + 17 dias livres + exportação Anki CSV.

### 1.2 Mapa de Mercados Prioritários (10 Idiomas 1:1)

| Região / Cluster | Idiomas (`src/i18n/`) | Exames & Momentos de Urgência Reais | Ângulo de Hook Nativo (Anti-Clichê) |
|---|---|---|---|
| **Brasil (Base)** | `pt-BR` | P1/P2 da faculdade, ENEM, OAB, Residência, Concursos | *"Para de ler 40 páginas de PDF sem lembrar na P1."* · Pix R$ 14,90–R$ 119,90 |
| **Anglófono (US / UK / CA / AU)** | `en` | Midterms, Finals, MCAT, LSAT, USMLE, Bar Exam, A-Levels | *"Stop rereading 80 lecture slides the night before midterms."* · `$3.90`–`$34.90` |
| **América Latina & Espanha** | `es` | Parciales, Finales, EBAU/Selectividad, MIR, EXANI | *"Convierte la foto del pizarrón o tu PDF en 5 preguntas antes del parcial."* |
| **Europa Ocidental** | `fr`, `de`, `it` | Partiels / Licence / PASS (`fr`); Klausurenphase / Staatsexamen (`de`); Esami universitari / CFU (`it`) | *"Klausurenphase: 5 Fragen aus deinem Skript in 2 Minuten statt endlos markieren."* |
| **Ásia-Pacífico (Alta Intensidade de Exames)** | `ja`, `ko`, `zh-CN`, `hi` | 定期試験 / 国家試験 (`ja`); 수능 / 중간고사 (`ko`); 期末考 / 考研 (`zh-CN`); JEE / NEET / UPSC / Semester Exams (`hi`) | Foco em densidade de revisão diária, exportação Anki e leitura limpa em scripts CJK/Devanagari. |

---

## 2. Matriz de Checkout Global com Custo Inicial R$0

Avaliação técnica e tributária para fundador operando **a partir do Brasil** sem gastar R$1 em mensalidades ou taxas de abertura:

| Provedor | Modelo | Custo Mensal / Setup | Taxas por Transação | Impostos Globais (VAT/GST/Sales Tax) | Payout para Brasil & Adequação | Decisão para `stude.now` |
|---|---|---|---|---|---|---|
| **Polar.sh (Plano Starter)** | **Merchant of Record (MoR)** | **$0/mês · $0 setup** | `4%–5% + $0.50` (+`1.5%` cartões fora dos EUA; `$15` disputa) | **100% resolvido pela Polar** (revendedor legal que recolhe VAT/GST global) | Payout via Stripe Connect Express para países suportados (incl. Brasil) | **Recomendado #1 para vendas globais R$0 de founder no BR** (zera risco fiscal internacional) |
| **Stripe Checkout** | **Gateway Direto (PSP)** | **$0/mês · $0 setup** | `~2.9% + $0.30` base (+`1–2%` câmbio/internacional; +`0.5%` Stripe Tax) | **Responsabilidade do vendedor** (ou pagar Stripe Tax extra) | Requer conta Stripe ativa (BR/US LLC); aceita Apple Pay, Google Pay, Link, cartões globais em 135+ moedas | **Recomendado #1 quando houver conta/entidade Stripe configurada** (`POST /api/checkout/global` já suporta) |
| **Paddle** | Merchant of Record (MoR) | `$0/mês · $0 setup` | `5% + $0.50` (sem taxa extra internacional) | 100% resolvido pela Paddle | Exige aprovação/KYC rigorosa de negócio SaaS; menos ágil para validação inicial sem CNPJ/LLC estruturado | Alternativa pós-tração se volume não-US crescer muito |
| **Mercado Pago (Pix / Cartão BR)** | PSP Local (Brasil) | **R$0/mês · R$0 setup** | Taxas locais Pix / cartão BR | Brasil (local) | **Já integrado e ativo em produção** (`POST /api/checkout/pix`) | **Manter primário para `pt-BR`** (maior conversão e menor atrito no Brasil) |
| **Wise Business** | Conta Multimoeda / FX | Recebimento USD/EUR/GBP gratuito (abertura variável por região) | Spread baixo de câmbio (~0,4%–0,7%) | Não processa checkout de consumidor final | **Não é botão de checkout** — atua como conta receptora para reduzir spread cambial de payouts Stripe/MoR | Usar como rail bancário de recebimento, não como API de checkout |
| **Lemon Squeezy** | MoR (adquirida pela Stripe) | `$0/mês` | `5% + $0.50` (+taxa internacional/assinatura) | Resolvido pelo MoR | Transição/despriorização de novos cadastros em favor de Stripe Managed Payments / Polar | Evitar investir em nova integração |

### 2.1 Arquitetura Zero-Schema-Change (Compatível com `0002_materials_payments.sql`)
O schema atual em `supabase/migrations/0002_materials_payments.sql` já suporta provedores globais **sem nenhuma migração remota no banco**:
- `public.payment_events.provider` é `text not null` (sem constraint `CHECK` limitando a `'abacatepay'` ou `'mercadopago'`), aceitando `'stripe'` e `'polar'` nativamente.
- `public.activate_plan_from_payment(...)` faz `INSERT ... ON CONFLICT (external_id) DO UPDATE`, preservando o `provider` do registro pendente quando o `external_id` é determinístico (`"stripe:<session_id>"` / `"polar:<checkout_id>"`).
- **Preços Globais em USD (estritamente crescentes, espelhando `src/config/plans.ts`):**
  1. `boost` (**Exam Week / Semana de Prova** · 14d único): `$3.90` (`390` cents)
  2. `mensal` (**Monthly / Mensal** · 30d): `$6.90` (`690` cents)
  3. `semestral` (**Semester / Semestral** · 180d): `$19.90` (`1990` cents · `~$3.32/mo`)
  4. `turma` (**Class / Turma** · 30d · até 50 alunos): `$29.90` (`2990` cents)
  5. `anual` (**Annual / Anual** · 365d): `$34.90` (`3490` cents · `~$2.91/mo`)
- **Fluxo Híbrido na UI (`/conta`):**
  - Quando o idioma ativo for `pt-BR`: mantém preços em `R$ 14,90` → `R$ 119,90` e **Pix** (`plan-pix-<id>`) como botão primário, oferecendo botão secundário discreto para **Cartão Global / USD** (`plan-global-<id>`) quando configurado.
  - Quando o idioma ativo for global (`en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`): exibe preços em USD (`$3.90` → `$34.90`), define **Checkout Global (Stripe / Polar)** como botão primário (`plan-global-<id>`) e mantém Pix disponível como opção secundária.
  - Se `STRIPE_SECRET_KEY` e `POLAR_ACCESS_TOKEN` não estiverem configurados no ambiente (Bloco I R$0), a API retorna `503` limpo e a UI informa o usuário sem expor segredos nem quebrar o fluxo gratuito.

---

## 3. Funil Orgânico Global (Adaptação FitFolio + Ziggur + 9 TikToks)

1. **Multi-Conta TikTok-First por Região (`FitFolio` + `@charles.unemployed`):**
   - Operar contas de persona estudantil locais por idioma (ex.: `en` US Finals, `es` Medicina/Derecho LatAm, `de` Klausuren, `ja/ko` Study-With-Me).
   - **Regra dos 3 primeiros frames (`@charles.unemployed`):** Hook direto na dor do exame + prova visual da caixa `CaptureBox` + resultado da sessão.
   - **Regra do Slide 4 (`FitFolio`):** Print **real** do `stude.now` no idioma daquele mercado (aproveitando o suporte nativo aos 10 idiomas!).
2. **Loops Virais Nativos (`Ziggur` + `@lfxstudios`):**
   - `ShareResultCard` gera resumo/imagem no idioma ativo do estudante ao final de cada lote de 5 questões, pronto para Instagram Stories / WhatsApp / Discord / LINE / KakaoTalk.
   - Links de turma `/t/[share_slug]` permitem que representantes e grupos de estudo compartilhem materiais na mesma língua.
3. **Rule of Stop-Loss Global:**
   - Se o tráfego de um idioma atingir `1.000+` visitas na Home sem completar o primeiro lote de 5 questões, revisar primeiro a qualidade idiomática das questões de demo/prompt naquele idioma antes de escalar novos posts.
