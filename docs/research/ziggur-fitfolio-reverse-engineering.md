# Engenharia Reversa: Ziggur & FitFolio (Aquisição, Funil, Paywall e Distribuição Orgânica)

**Data:** 2026-12-27  
**Alvos analisados:**
- **Ziggur:** `@bernardogalmeida` · `@ziggur.app` · `ziggur.app` · `app.ziggur.app` · App Store (`id6760080292`) · Google Play (`com.ziggur.app`) · `appbuilders.com.br/mentoria-bernardo`
- **FitFolio:** `@matheusgobbi` · `@fitfolio.app` · `fitfolio.com.br` · `matheusgobbi.com/notas` · App Store (`id6745530812`) · Google Play (`com.fitfolio.app`)

> **Padrão de Evidência:** Dados abaixo distinguem **Evidência Observada** (páginas públicas inspecionadas, notas técnicas publicadas pelos fundadores, listagens das lojas e avaliações verificadas) de **Inferência** (conclusões onde código fechado ou métricas internas não são públicos).

---

## 1. Matriz Comparativa Executiva

| Dimensão | FitFolio (`@matheusgobbi` / `@fitfolio.app`) | Ziggur (`@bernardogalmeida` / `@ziggur.app`) |
|---|---|---|
| **Empresa / Fundadores** | Matheus Vasconcelos Gobbi Fernandes (`FITFOLIO SERVICOS DIGITAIS LTDA`) [Observado] | Bernardo Golin Almeida e Gregório Nascimento Galindo (`Ziggur LTDA`; publicador nas lojas: Yuri Matsumoto Nunes) [Observado] |
| **Tração Declarada & Lojas** | **+150 mil downloads** declarados; **4,8★ (2 mil notas)** App Store BR; **+50 mil downloads / 1,61 mil avaliações** Google Play [Observado] | **100k+ usuários** declarados na bio/site; **4,6★ (256 notas)** App Store BR; **+50 mil downloads / 648 avaliações** Google Play [Observado] |
| **Motor Orgânico Principal** | **Fazenda de 16 contas de carrossel no TikTok (80 posts/dia)** + build-in-public do fundador (`@matheusgobbi` 65,4k IG, YouTube) + **afiliados 50% recorrente** [Observado] | **Reels de meme/leitura do fundador** (`@bernardogalmeida` 10,5k IG, `@gregoriongalindo`) + **playbook App Builders (perfis dark, UGC com IA, influenciadores por permuta)** + **expansão multilíngue** (`🇪🇸/🇵🇹/🇺🇸`, 16 idiomas) [Observado] |
| **Loop Viral Dentro do App** | Cards compartilháveis de treino para Stories, ofensiva (streaks), clubes, ranking PRO semanal com prêmios físicos (Whey/Creatina DUX), importação CSV Strava/Hevy [Observado] | **"Card pronto para os stories"** ao fim de cada leitura (tempo, páginas, principal insight), ranking entre amigos, notas em áudio com IA ("Zig"), **Livrômetro** (tokens de leitura → doação/resgate de livros físicos) [Observado] |
| **Onboarding & Paywall** | **Quiz de onboarding na web** (`fitfolio.com.br/onboarding/fitfolio-pro?step=0`) + onboarding mobile suavizado na v1.8.18 (**1º treino grátis e repetível**, sem tutoriais iniciais) [Observado] | **Hard paywall no mobile** (confirmado por várias avaliações 1★ de dez/2026 no Google Play relatando tela de pagamento sem saída nem modo grátis) [Observado] |
| **Escada de Preços (App Store BR)** | Mensal `R$ 39,90` · Oferta Especial `R$ 19,90` · Semestral `R$ 199,00` · Desconto Anual `R$ 149,90` · Anual `R$ 299,90` · Black Friday `R$ 399,00` [Observado] | PRO Mensal `R$ 39,90` / `R$ 49,90` · PRO Anual `R$ 129,90` / `R$ 169,90` · Desconto Anual `R$ 99,90` / `R$ 109,90` [Observado] |
| **Stack Técnico** | **Expo + React Native + TypeScript** (prescrito no guia `criar-app-com-ia` do Matheus; binário iOS 231,7 MB) [Observado no blueprint / Inferido no binário] | **Web (`app.ziggur.app`) em Next.js + Turbopack** (`self.__next_f` observado). Mobile (108,7 MB iOS) multiplataforma [Observado na web / Inferido no mobile] |

---

## 2. FitFolio (`@matheusgobbi` / `@fitfolio.app`): O Sistema Industrial de Orgânico

Todas as regras abaixo foram documentadas pelo próprio Matheus Gobbi em `matheusgobbi.com/notas` (`carrosseis-no-tiktok`, `editar-com-ia`, `criar-app-com-ia`) e observadas em `fitfolio.com.br`.

### 2.1 O Motor de 16 Contas de Carrossel no TikTok (80 posts/dia)
- **Matemática do funil:** A conversão média observada por ele é de **~1 download a cada 2.000 views**. Em vez de depender de um viral isolado, ele opera **16 contas × 5 carrosséis/dia = 80 posts/dia** (1.000 views/post já gera 80.000 views/dia de base, além de outliers de 50k a 1M+ views).
- **Aquecimento e Higiene Anti-Shadowban:**
  - Cada conta nova passa por **20 minutos/dia de aquecimento** (seguindo, curtindo e salvando conteúdo do nicho) antes de postar.
  - **Regra absoluta de isolamento:** as 16 contas **nunca** curtem, comentam ou interagem entre si (evita detecção de comportamento coordenado).
  - Comentários de usuários reais recebem respostas humanas rápidas para puxar engajamento.
- **Contas de Persona (Nunca Marca):** Cada perfil é uma persona do nicho com rosto consistente gerado por IA a partir de referências do Pinterest (mesma luz, câmera e cenário). O nome do app **não** vai na bio nem no `@`.
- **Estrutura exata do Carrossel (5 a 10 slides):**
  - **Slide 1 (Gancho):** Formato de lista `"[5–7] [coisas] que [resultado]"` + segunda linha pequena entre parênteses dando um segundo motivo para deslizar (ex.: *"5 hábitos que me deixaram mais calmo (o 3º mudou tudo)"*). Primeira pessoa (`"Eu"`) vence `"Você"`. Máximo ~12 palavras. Sem perguntas soltas.
  - **Slides 2–3 e 5+:** Dicas numeradas (`"1."`, `"2."`…), quebras de linha curtas, números concretos (*"Caminhe 10 min depois do jantar"*), **zero emojis** (emojis dão cara de meme em vez de conselho salvável), texto nativo do app sobre fotos naturais. Legenda com 1–2 frases reais + 4–6 hashtags.
  - **Regra do Slide 4:** O app **nunca** aparece nos slides 1 a 3. Entra no **Slide 4** como **screenshot real do app** dentro da narrativa (*"o app que eu uso"*), nunca print de App Store nem UI inventada por IA.
  - **Último slide sem pitch:** Termina na última dica ou em CTA leve de salvamento (*"salva isso pra depois e me segue pra mais"*).
- **Sequenciamento de Plataforma e Stop-Loss:**
  - Testar primeiro no **TikTok** (maior taxa de descoberta e conversão orgânica); portar os formatos vencedores para o **Instagram**.
  - **Regra de Stop-Loss:** *"Se está vindo download mas ninguém está pagando, para de postar. Isso é problema de onboarding ou de paywall. Nenhuma quantidade de view resolve."*

### 2.2 Pipeline de Vídeo Talking-Head Editado com IA (`editar-com-ia`)
- Analisa 2 vídeos de referência para extrair cortes/minuto, palavras por minuto (WPM), layout e volume de áudio padronizado em **`-14 LUFS`**.
- Gera Reels `1080×1920` alternando janela de câmera + motion graphics em cima e câmera cheia para ênfase, com legendas palavra por palavra destacadas e **fechamento com palavra-chave nos comentários** (*"Comenta [PALAVRA] que eu te mando"* — disparo via DM/ManyChat).

### 2.3 Funil Web + Afiliados 50% Recorrente
- **Quiz Web (`fitfolio.com.br/onboarding/fitfolio-pro?step=0`):** Qualifica o usuário na web antes da tela de oferta PRO/download.
- **Suavização do Paywall Mobile (v1.8.18, dez/2026):** Removeu tutoriais iniciais e liberou o **1º treino grátis e repetível** para o usuário sentir o valor antes de bater no paywall — contraste direto com o hard paywall do Ziggur.
- **Programa de Afiliados (`fitfolio.com.br/afiliado`):** **50% de comissão recorrente** sobre novas assinaturas e renovações (excluindo trials grátis e estornos), com calculadora de ganhos, link e cupom próprio.

---

## 3. Ziggur (`@bernardogalmeida` / `@ziggur.app`) & Metodologia App Builders

### 3.1 Posicionamento, Conteúdo e Expansão
- **Reels do Fundador (`@bernardogalmeida` + `@gregoriongalindo`):** Reels curtos de humor/meme e rotina real de leitura (ex.: `/gregoriongalindo/reel/DgvCb5IRO0N/`, `/bernardogalmeida/reel/DgNbj9hTvrW/`), posicionando os fundadores como leitores reais que construíram a própria ferramenta.
- **Metodologia 3S / App Builders (`appbuilders.com.br/mentoria-bernardo`):**
  1. **Perfis dark + UGC com IA + influenciadores por permuta** para escalar topo de funil sem depender só do rosto do fundador.
  2. **Fórmula de vídeo curto:** **Gancho (Hook) + Demo real do app + CTA de download**.
  3. **Velocidade de lançamento ("App Base"):** Infraestrutura pronta (Auth, Pagamentos, Segurança) para colocar usuários em até 7 dias e iterar pela **"Central de viralização"** (troca de ganchos que já funcionaram entre builders).
- **Internacionalização precoce:** Destaques **`🇪🇸`**, **`🇵🇹`**, **`🇺🇸`** no IG do Bernardo + landing em PT/EN/ES + 16 idiomas no app (v1.5.4).

### 3.2 Retenção, Compartilhamento Nativo e Paywall
- **Card pronto para Stories:** Ao terminar uma sessão de leitura, o Ziggur gera um card visual pronto para postar no Instagram Stories com tempo, páginas e principal insight — transformando cada sessão de uso em anúncio orgânico gratuito.
- **Gamificação com propósito (Livrômetro):** Minutos lidos geram tokens que viram doação/resgate de livros físicos, somados a ranking de amigos e notas por voz com IA ("Zig").
- **Hard Paywall vs Risco de Avaliação:** Avaliações recentes (dez/2026) no Google Play criticam duramente a ausência de conta gratuita/teste antes da cobrança no Ziggur. Para compensar, o Ziggur usa âncoras de preço altas (`R$ 49,90/mês`, `R$ 169,90/ano`) com SKUs de desconto imediato (`R$ 99,90`–`R$ 109,90/ano`, `R$ 39,90/mês`).

---

## 4. O Que o `stude.now` Deve Copiar (e O Que Deve Evitar)

| Tática Observada | Decisão para o `stude.now` | Motivo |
|---|---|---|
| **Fazenda de carrosséis TikTok-first (FitFolio)** | **ADOTAR 100%** | Custo próximo de zero, 100% automatizável em HTML/PNG, perfeito para dores universitárias ("5 técnicas...", Slide 4 mostrando o `stude.now` gerando questões de um PDF real). |
| **Fórmula Gancho + Demo + CTA + Perfis Dark/UGC (Ziggur)** | **ADOTAR 100%** | Encaixa com os motion drafts em HyperFrames (`#1` a `#14`) e com micro-influenciadores de faculdade/medicina/direito por permuta (plano Anual/Turma grátis). |
| **Card pós-sessão pronto para Stories (Ziggur)** | **ADOTAR** | Ao concluir um lote no `Estudar`, um card com acertos, prontidão e ofensiva vira divulgação orgânica feita pelos próprios alunos no Instagram/WhatsApp. |
| **Afiliado / Representante 50% recorrente (FitFolio)** | **ADOTAR (adaptado)** | Em faculdades, o representante de turma + plano Turma (`R$ 99/mês`) + 50% recorrente ou meses grátis cria distribuição dentro dos grupos de WhatsApp da sala. |
| **Hard Paywall imediato (Ziggur)** | **EVITAR (manter modelo FitFolio v1.8.18 + Trial `stude.now`)** | Avaliações do Ziggur mostram desgaste com bloqueio total sem testar. O `stude.now` já permite experimentar na hora no `/` e tem trial de 17 dias antes do Soft Wall — deixando o usuário sentir o "aha!" do PDF virando questão antes de cobrar. |
| **Escada de preços e âncora alta (`R$ 39,90–49,90/mês` + downsell `R$ 19,90`)** | **TESTAR NA FASE B (com aprovação humana)** | Os planos atuais do `stude.now` (`R$ 14,90` / `R$ 24,90` / `R$ 119,90`) são competitivos para validação inicial, mas têm âncora menor que Ziggur/FitFolio (`R$ 39,90/mês` e `R$ 129,90–169,90/ano`). Documentado em `docs/marketing/scripts-and-distribution.md`. |
