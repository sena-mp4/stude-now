# Especificação do Produto — Aplicativo Universitário de Estudo (`specs.md`)

Este documento define o produto, a experiência do aluno, a identidade visual, a arquitetura em custo zero inicial, o modelo de dados, a economia unitária, a estratégia de aquisição e o plano de execução em etapas do aplicativo universitário de estudo.

## 1. Tese central, público e problema

### Tese central
O aplicativo vende três entregas concretas para o estudante universitário: **memorização científica**, **efeito de rede da turma** e **controle de estudo até a prova**. O produto nunca se posiciona como "IA mais barata" nem como um chat genérico que envolve um prompt.

### Dor real
O estudante procrastina diante de PDFs densos e cadernos de papel que acumulam anotações, mas não avisam quando chega a hora de revisar. Sem lembrete ativo e sem uma meta curta de entrada, o material vira arquivo morto até a véspera da prova.

### Motor comportamental (referência Duolingo)
Para transformar estudo em hábito diário, o aplicativo adota o seguinte ciclo:
- Reduz a meta diária mínima para lotes de **5 questões (~2 minutos)**.
- Sustenta a sequência diária (*streak*).
- Oferece **1 congelamento mensal** (*streak freeze*) para proteger a sequência em dias atípicos.
- Aciona lembretes humanos antes de a sequência quebrar.
- Puxa responsabilidade social leve entre colegas da mesma sala, sem competição tóxica.

### Público e foco de lançamento
O motor nasce preparado para atender **Psicologia**, **Ciências Sociais**, **Humanas** e **Exatas**. O lançamento inicial e os primeiros **20 vídeos** concentram-se exclusivamente em **Psicologia**, validando retenção e efeito de turma antes de abrir comunicação ampla para os demais cursos.

### Métrica principal de validação
A validação do produto mede **quantos usuários voltam sozinhos no Dia 2 ou no Dia 3** para fechar um lote pendente de 5 questões, acompanhada pelos **primeiros pagamentos reais**.

### Fora do escopo da primeira versão (v1)
Ficam explicitamente fora da primeira versão:
- Aplicativo nativo em loja (iOS/Android).
- Ranking global.
- Chat aberto.
- Videoaulas.
- Rede social completa.
- Qualquer custo fixo antes de entrar receita.

### Referência visual
O arquivo [loop-habito-turma.jpeg](docs/design-refs/03-fases-marketing/loop-habito-turma.jpeg) confirma o ciclo de hábito (meta de 5 questões em ~2 minutos, sequência diária, congelamento mensal, foco em Psicologia e retorno no Dia 2 e Dia 3). Embora a imagem mencione "ranking/meta", prevalece a decisão acima: sem ranking global na v1.

---

## 2. Experiência do aluno e funcionalidades do MVP

### Regra dos 5 segundos sem login na capa
A capa do aplicativo não exige login. Exibe quatro botões de área: **`Psicologia`**, **`Ciências Sociais`**, **`Humanas`** e **`Exatas`**. Ao tocar em um botão, o aluno abre imediatamente uma questão pronta para responder. O **Login Google em um clique** só é solicitado depois do primeiro acerto.

### Caixa única de captura de materiais
A entrada de conteúdo concentra-se em uma caixa única que aceita quatro formatos:
- **PDF**, com texto extraído no navegador via `pdf.js`.
- **Foto de caderno ou lousa**, comprimida em WebP de aproximadamente `1280 px` no próprio aparelho.
- **Anotação curta em texto**.
- **Áudio curto** da aula ou resumo.

### Anatomia da questão
Cada questão entrega:
- Enunciado claro e focado em compreensão real.
- Botão opcional de pista progressiva (**"Me dê uma pista"**).
- Cinco alternativas (**A–E**), operáveis por toque ou teclado (teclas `1–5` e `Enter`).
- Explicação concisa da resposta certa e da principal pegadinha.
- Caixa destacada copiando literalmente o trecho da fonte (`source_excerpt`).

### Calibração FSRS após a resposta
Logo após responder, o aluno vê os quatro botões de calibração FSRS: **`Errei`**, **`Difícil`**, **`Bom`** e **`Fácil`**. Cada botão exibe a próxima data prevista de revisão calculada dinamicamente via `preview()`.

### Anel de prontidão até a prova
A tela principal mostra um anel de prontidão calculado a partir da data da prova (`exam_date`) de cada disciplina. O anel converte pendências e dias restantes em uma meta realista do dia (por exemplo: *"P1 em 9 dias · 5 questões agora"*).

### Link compartilhável de turma (`/t/[share_slug]`)
Cada disciplina gera um link compartilhável (`/t/[share_slug]`) que exibe quantos colegas participam da turma e um botão que monta uma mensagem pronta para enviar a revisão de 2 minutos no grupo de WhatsApp da sala.

### Notificações Web Push ("Caderno Cobrador")
O aplicativo traz o aluno de volta com notificações Web Push nativas do PWA, seguindo uma escada de tom inspirada no Duolingo:

| Marco | Tom | Objetivo da mensagem |
| --- | --- | --- |
| **Dia 1** | Amigável | Salva a sequência em 90s. |
| **Dia 3** | Controle de prova | Avisa que a memória está caindo em conceitos da P1. |
| **Dia 5** | Irônico | Lembra que o caderno de papel não avisou. |
| **Dia 15** | Aviso de fim de teste | Destaca os cartões FSRS e os dias acumulados. |
| **Dia 18** | Resgate após Soft Wall | Preserva os cadernos existentes e apresenta os planos. |

### Exportação Anki e conformidade LGPD
- Permite exportar qualquer lista em **CSV compatível com Anki** diretamente no navegador.
- Exibe aviso visível para **não enviar dados pessoais reais de pacientes ou terceiros**.
- Oferece botão para **excluir conta e materiais** (LGPD).

### Referência visual
O arquivo [telas-aluno-pwa.jpeg](docs/design-refs/02-front-ui/telas-aluno-pwa.jpeg) confirma as três telas centrais do MVP: capa sem login com quatro áreas, tela de questão com anel de prontidão, pista, alternativas A–E, caixa tracejada do trecho da fonte e botões FSRS, além da tela de turma com link `/t/[share_slug]`, botão de WhatsApp, sequência, congelamento mensal e exportação Anki CSV. Os intervalos exibidos nos botões da imagem (`12h`, `2d`, `4d`, `8d`) e a contagem `28 colegas` são apenas ilustrativos; em produção valem os valores calculados por `preview()` e os dados reais do banco.

---

## 3. Identidade visual editorial do front-end

### Direção estética
O PWA segue a estética de um **caderno editorial calmo, claro e tátil**. Evita fundo escuro neon, gradientes saturados, sombras pesadas e telas vazias de chat.

### Paleta de tokens (modo claro e derivação escura)

| Token / uso | Cor clara | Observação |
| --- | --- | --- |
| Fundo papel | `#FAF8F4` | Base quente e confortável para leitura longa. |
| Cartões | `#FFFFFF` | Superfície elevada com contraste sutil sobre o papel. |
| Bordas finas (1 px) | `#E7E2D9` | Separa blocos sem recorrer a sombras pesadas. |
| Tinta principal (carvão) | `#1C1917` | Texto principal e estados neutros de alta leitura. |
| Acerto e progresso (verde-sálvia) | `#2F6F5E` | Respostas corretas, conclusão e reforço positivo. |
| Revisão pendente e erro gentil (terracota) | `#C2593F` | Alertas leves, pendências e erro sem punição visual. |
| Exatas e links de turma (azul-ardósia) | `#2D4F6C` | Destaque funcional para Exatas e URLs `/t/[share_slug]`. |

O modo escuro deriva tokens equivalentes preservando o mesmo contraste calmo e legível. Todos os alvos interativos de toque mantêm no mínimo **44 px**.

### Tipografia e fórmulas
- **Enunciados de leitura longa:** *Newsreader* ou *Instrument Serif*.
- **Interface e botões:** *DM Sans*.
- **Fórmulas de Exatas:** *JetBrains Mono* com **KaTeX**, renderizadas como livro didático.

### Microinterações editoriais
- A barra de progresso de cada lote inicia já preenchida em **15% a 20%** no primeiro toque, reduzindo a fricção de começo.
- Erros recebem **borda terracota suave** em vez de alertas vermelhos agressivos.
- O trecho original da fonte (`source_excerpt`) aparece destacado em **caixa tracejada**.

### Referência visual
O arquivo [telas-aluno-pwa.jpeg](docs/design-refs/02-front-ui/telas-aluno-pwa.jpeg) valida o uso de papel claro, enunciado em serifa, barra inicial em `15%`, acerto em verde-sálvia e caixa tracejada terracota. Divergências anotadas em `docs/design-refs/README.md`: o estado selecionado do botão "Psicologia" na imagem usa azul-ardósia (reservar `#2D4F6C` para Exatas e links de turma), e "Ciências Sociais" e "Humanas" repetem o mesmo ícone (definir ícones distintos na implementação).

---

## 4. Arquitetura técnica em custo zero inicial (Bloco I vs. Bloco II)

A arquitetura separa explicitamente o período de validação sem custo fixo (**Bloco I**) da camada ativada somente após receita real (**Bloco II**).

| Camada | Bloco I (`R$ 0,00` até validar retorno e primeiros pagamentos) | Bloco II (ativado somente após receita real) |
| --- | --- | --- |
| Front-end e rotas de API | Next.js com Tailwind via `vinext` na Cloudflare Workers Free (`100.000` requisições/dia, `10 ms` de CPU por invocação). | Plano pago Workers a partir de `US$ 5/mês` (`10 milhões` de requisições/mês), quando o volume exigir. |
| Banco, Auth e Storage | Supabase Free (`50.000` usuários ativos/mês, `500 MB` de banco, `1 GB` de arquivos) com Google OAuth. | Supabase Pro a partir de `US$ 25/mês`, quando o volume justificar. |
| Manutenção do banco | Cron leve a cada **3 dias** para impedir pausa automática após 7 dias de baixa atividade. | Continua ativo enquanto houver necessidade operacional. |
| Modelo de IA | Gemini `gemini-3.5-flash-lite` no Google AI Studio (camada gratuita para validação). | Faturamento pago no AI Studio (incluindo os `US$ 10/mês` de créditos inclusos no Google AI Pro mediante ativação de billing) assim que entrarem clientes reais. |
| Cobrança Pix | Desativada no Bloco I. | AbacatePay (Pix a `R$ 0,80` fixo por transação paga, sem mensalidade, saldo na hora e liberação automática via webhook). |

### Empacotamento e deploy
A aplicação nasce com `create-vinext-app` ou `vinext init` e publica na Cloudflare Workers por meio de `@vinext/cloudflare`.

### Algoritmo de memorização
O agendamento utiliza a biblioteca aberta **`ts-fsrs`** com `DefaultScheduler()`, padrão **FSRS-7** e suporte de FSRS-3 a FSRS-7, mantendo resultados imutáveis, `preview()` preguiçoso e `rollback()`.

### Deduplicação client-side com SHA-256
Antes de chamar a API, o aparelho do aluno calcula o hash **SHA-256** do material enviado. Quando colegas da mesma turma sobem o mesmo PDF ou conteúdo, o servidor devolve as questões do cache em milissegundos, sem gastar cota do modelo.

### Geração no Gemini em duas ondas paralelas (`2 + 8`)
As chamadas usam **`gemini-3.5-flash-lite`** (`US$ 0,30` por 1M de tokens de entrada, `US$ 2,50` por 1M de saída e `US$ 0,03` por 1M em leitura de cache no Google AI Studio). A geração opera em duas ondas paralelas:
1. **Onda 1:** gera **2 questões rápidas** primeiro para aparecerem na tela em poucos segundos.
2. **Onda 2:** gera as **8 questões restantes** em segundo plano enquanto o aluno responde a primeira.

### Proteção e validação
Formulários e envios usam **Cloudflare Turnstile invisível**. Todos os payloads passam por **validação por schema estrito** na entrada e na saída.

### Riscos técnicos e operacionais

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Camada gratuita do AI Studio (uso de prompts para melhorar produtos fora da UE/Reino Unido) | Privacidade e conformidade quando houver alunos pagantes. | Migrar para faturamento pago no AI Studio assim que entrarem clientes reais, usando os `US$ 10/mês` de créditos inclusos no Google AI Pro (com billing ativado) ou depósito pré-pago mínimo. |
| Cota diária do Workers Free (`100.000` req/dia e `10 ms` CPU) | Erros ou lentidão em picos virais. | Monitorar consumo e migrar ao plano pago (`US$ 5/mês`) com receita do Bloco II. |
| Pausa automática do Supabase Free após 7 dias de baixa atividade | Indisponibilidade inesperada do banco durante o beta. | Manter o Cron leve rodando a cada 3 dias. |

### Referência visual
O arquivo [fluxo-dados-arquitetura.jpeg](docs/design-refs/01-arquitetura/fluxo-dados-arquitetura.jpeg) confirma a sequência entre entrada de materiais com cache SHA-256, Next.js + `vinext` na Cloudflare Workers Free com Turnstile e rota `/t/[share_slug]`, Supabase Postgres com RLS e Cron de 3 dias, `ts-fsrs` + Gemini `2 + 8` com validação por schema estrito e AbacatePay restrito ao Bloco II.

---

## 5. Modelo de dados, isolamento e contratos da geração

### Entidades relacionais no Postgres
O banco organiza-se em seis entidades relacionais (sem exposição de código SQL nesta especificação):

| Entidade | Campos principais | Escopo de acesso |
| --- | --- | --- |
| `profiles` | plano, área, `trial_ends_at`, `plan_ends_at`, créditos usados/limite, `streak_count`, `streak_freeze_available`, `last_study_date`, `daily_goal` | Próprio usuário (`auth.uid()`). |
| `classes` | `owner_id`, `share_slug`, `title`, `area_profile`, `exam_date`, `is_public_link` | Dono via `auth.uid()`; leitura controlada via rota server-side em `/t/[share_slug]`. |
| `class_members` | `class_id`, `user_id`, `joined_at` | Próprio usuário (`auth.uid()`). |
| `question_caches` | `content_hash`, `area_profile`, `questions_json` | Somente servidor (sem acesso direto do cliente). |
| `questions` | `class_id`, `user_id`, `title_tag`, `stem`, `hint`, `options`, `correct_index`, `explanation`, `source_excerpt`, `has_latex`, estado/campos nativos do FSRS e `due_at` | Próprio usuário (`auth.uid()`). |
| `push_subscriptions` | `user_id`, `endpoint`, `p256dh`, `auth` | Próprio usuário (`auth.uid()`). |

### Regras de isolamento e controle de crédito
- Todas as tabelas ligadas ao usuário ativam **Row Level Security (RLS)**, restringindo leitura e escrita ao próprio `auth.uid()`.
- `question_caches` permanece acessível **apenas pelo servidor**.
- Links públicos `/t/[share_slug]` passam por **rota server-side controlada**, sem abrir leitura direta de tabelas no cliente.
- Uma **função atômica de consumo de crédito** executa antes de acionar o Gemini, evitando gerações acima do limite em requisições simultâneas.

### Contrato JSON obrigatório da geração
Cada questão devolvida pelo modelo deve respeitar os campos abaixo e passar por validação por schema estrito:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `title_tag` | texto | De 2 a 4 palavras identificando o conceito. |
| `stem` | texto | Enunciado claro da questão. |
| `hint` | texto | Frase curta que orienta o raciocínio sem entregar o gabarito. |
| `options` | lista de 5 textos | Alternativas de **A** a **E**. |
| `correct_index` | inteiro | Índice de `0` a `4` apontando a alternativa correta. |
| `explanation` | texto | Justificativa da resposta certa e explicação da principal pegadinha. |
| `source_excerpt` | texto | Trecho literal copiado da fonte enviada pelo aluno. |
| `has_latex` | booleano | Indica se há fórmulas para renderização em KaTeX. |

### Calibração das instruções por curso
- **Psicologia:** cobra diferenciação entre autores e abordagens em cenários práticos.
- **Ciências Sociais:** opõe matrizes teóricas com distratores sutis.
- **Humanas:** explora tese central, recorte histórico e exceções do texto.
- **Exatas:** utiliza notação LaTeX com verificação interna do cálculo antes de definir o gabarito.

### Degradação graciosa
Quando não houver chaves externas configuradas ou quando faltar internet, a demonstração de 5 segundos e o estado salvo continuam funcionando localmente, sem quebrar a interface.

### Referência visual
O arquivo [fluxo-dados-arquitetura.jpeg](docs/design-refs/01-arquitetura/fluxo-dados-arquitetura.jpeg) confirma as tabelas com RLS e `question_caches` por `content_hash`. A imagem exibe apenas 5 tabelas; `specs.md` adiciona `push_subscriptions` como sexta entidade obrigatória (divergência registrada em `docs/design-refs/README.md`).

---

## 6. Concorrentes, escada de preços e economia unitária

### Posicionamento competitivo (Brasil e global)

| Alternativa | Referência de preço citada | Posicionamento frente ao aplicativo |
| --- | --- | --- |
| NotebookLM | Gratuito (referência citada) | Excelente para consultar e resumir PDFs, mas não agenda revisão científica nem cria hábito de turma até a prova. |
| ChatGPT Study Mode | Gratuito / pago | Chat aberto que ainda depende do aluno lembrar de voltar e conduzir a sessão. |
| Gemini Canvas | Gratuito / pago | Ambiente amplo de apoio com IA, sem anel de prontidão por `exam_date` nem fila FSRS pronta. |
| Google AI Plus (Brasil) | `R$ 24,99/mês` (com `400 GB`) | Pacote geral de IA e armazenamento, sem foco em memorização universitária nem efeito de sala. |
| Passei Direto Premium | `R$ 19,90/mês` no plano anual (`R$ 238,80`) | Banco com `+30 milhões` de materiais; forte em acervo, mas não transforma o material da própria aula em rotina de 2 minutos com FSRS. |
| Responde Aí | `R$ 25,90/mês` anual, `R$ 34,90/mês` semestral, `R$ 47,50/mês` mensal (cartão) | Forte em resolução guiada para Exatas no cartão; nosso app prioriza entrada sem cartão via Pix, hábito diário e cobertura inicial de Psicologia. |
| Anki | Gratuito (desktop/web) | Referência de repetição espaçada, mas exige criação manual de cartões e curva de configuração alta. |
| Quizlet | Sem preço fixo citado aqui | Cartões e quizzes conhecidos, porém menos ancorados em trecho literal da fonte (`source_excerpt`) e rotina de prova brasileira. |
| RemNote | Sem preço fixo citado aqui | Ferramenta completa de notas + SRS, mais complexa para o aluno que só quer abrir e revisar em 2 minutos. |
| Turbo AI | Sem preço fixo citado aqui | Geração rápida via IA sem o loop local de turma via WhatsApp e Pix sem fricção. |
| Gizmo | Sem preço fixo citado aqui | Experiência gamificada de flashcards, porém sem a combinação de `pdf.js` + `source_excerpt` + meta por `exam_date` + cobrança Pix. |

### Teste e escada de planos (Pix)

| Etapa / plano | Valor | Condições e recursos |
| --- | --- | --- |
| **Trial Reverso** | Gratuito por **17 dias** (sem cartão) | Libera todos os recursos para o FSRS acumular histórico real. |
| **Soft Wall (Dia 18)** | Gratuito (limitado) | Mantém leitura de cadernos antigos e acesso às turmas grátis; limita novas gerações a **1 por semana** e bloqueia modo erro, dicas, áudio e lembretes personalizados. |
| **Passe Semestral (destaque principal)** | **`R$ 69,90`** por 6 meses (`R$ 11,65/mês`) | **50 novos materiais/mês**, FSRS ilimitado, fila "só erradas", 1 congelamento mensal, áudio curto e exportação Anki. |
| **Plano Anual** | **`R$ 119,90`** por 12 meses (`R$ 9,99/mês`) | Melhor valor mensal para quem acompanha o ano letivo inteiro. |
| **Plano Mensal (âncora)** | **`R$ 24,90/mês`** | Referência de preço que evidencia a vantagem do Passe Semestral. |
| **Boost Semana de Prova** | **`R$ 14,90`** avulso por 14 dias | Sem renovação automática; pensado para reta final de P1/P2. |
| **Plano Turma/Docente** | **`R$ 99/mês`** ou **`R$ 399/semestre`** | Até **50 alunos** com painel da sala. |

### Economia unitária estimada (sem hit de cache e antes de impostos)
Considerando `~4.000` tokens de entrada e `~2.000` tokens de saída por geração (extraindo texto com `pdf.js` no `gemini-3.5-flash-lite`):
- Entrada: `4.000` tokens a `US$ 0,30` por 1M = `US$ 0,0012`.
- Saída: `2.000` tokens a `US$ 2,50` por 1M = `US$ 0,0050`.
- **Custo estimado por geração:** **`US$ 0,0062`**.
- **Referência de teto (derivada):** se um assinante do Passe Semestral consumir os 50 novos materiais/mês durante os 6 meses (300 gerações) sem nenhum hit de cache SHA-256, o custo de modelo fica em torno de `US$ 1,86` no semestre. O cache por turma derruba esse valor na prática.

### Ordem de reinvestimento após os primeiros pagamentos
1. Ativar faturamento no **AI Studio** (com os créditos do Google AI Pro ou depósito pré-pago mínimo).
2. Registrar domínio **`.com.br`** no Registro.br.
3. Testar tráfego pago **low ticket** usando lucro orgânico.
4. Migrar para **Supabase Pro** e **Cloudflare Workers pago** apenas quando o volume justificar.

### Referência visual
O arquivo [loop-habito-turma.jpeg](docs/design-refs/03-fases-marketing/loop-habito-turma.jpeg) confirma o Trial Reverso de 17 dias, Soft Wall no Dia 18 e os valores do Passe Semestral (`R$ 69,90`), Anual (`R$ 119,90`), Mensal (`R$ 24,90`) e Boost (`R$ 14,90`). Para o Plano Turma/Docente, a imagem mostra apenas `R$ 99/mês`; `specs.md` adiciona a opção `R$ 399/semestre` (divergência registrada em `docs/design-refs/README.md`).

---

## 7. Aquisição orgânica, efeito de turma e escala paga

### Série orgânica "Caderno Cobrador" (Bloco I)
Publicação diária no **TikTok**, **Reels** e **Shorts**, focada em **Psicologia nos primeiros 20 vídeos**, com duração de **20 a 30 segundos** e quatro formatos curtos:
1. **Tela dividida:** chat de IA vs. aplicativo com revisão pronta e `source_excerpt`.
2. **"Cemitério do Caderno":** folhas perdidas que nunca avisam vs. foto comprimida que cobra na hora certa.
3. **Relato direto:** dificuldade real para começar a estudar diante do PDF acumulado.
4. **Pegadinhas rápidas do curso:** micro-desafios de autores e conceitos de Psicologia.

### Loop gratuito de WhatsApp e representantes de turma
Toda disciplina criada gera um link `/t/[share_slug]` com mensagem pronta para o grupo da sala. Para acelerar a entrada de turmas inteiras, o programa recruta **representantes de turma** oferecendo **6 meses de Passe Semestral** em troca de compartilhar a revisão da matéria no grupo da sala.

### Funil pago do Bloco II (ativado somente depois de validar retenção orgânica)
- **Oferta de entrada (low ticket):** Kit Psicologia *"Autores & Teorias"* (120 questões FSRS no app) por **`R$ 14,90`**.
- **Order Bump:** **`+R$ 7,90`** (exportação Anki + cronograma de P1).
- **Upsell pós-Pix:** **`R$ 14,90`** (30 dias completos sem renovar).
- **Canais de aquisição paga:**
  - **Meta Ads (Advantage+ aberto):** escalar apenas vídeos vencedores do orgânico.
  - **Google Search:** capturar intenção quente com termos como `"criar simulado com pdf"` e `"app revisão espaçada pdf"`.
  - **TikTok Spark Ads:** impulsionar posts nativos com bom desempenho orgânico.

### Referência visual
O arquivo [loop-habito-turma.jpeg](docs/design-refs/03-fases-marketing/loop-habito-turma.jpeg) confirma a entrada por vídeos "Caderno Cobrador" em Psicologia, o link `/t/[share_slug]` enviado no WhatsApp da sala e a atuação de representantes de turma.

---

## 8. Estrutura de pastas e plano de execução em etapas

### Estrutura de diretórios

```text
src/
  config/          Constantes de planos, áreas, cotas, tokens e feature flags
  domain/          Regras de negócio puras (FSRS, anel de prontidão, streak, validação)
  services/        Integrações externas (Supabase, Gemini, hash SHA-256, Web Push, AbacatePay)
  ui/              Componentes editoriais reutilizáveis (botões, cartões, anel, questão)
  app/             Rotas Next.js via vinext (capa, sessão, captura, /t/[share_slug], APIs)
supabase/
  migrations/      Evolução do esquema Postgres, políticas RLS e função atômica de crédito
workers/
  cron/            Rotina leve a cada 3 dias para evitar pausa do Supabase Free
tests/
  unit/            Testes de domínio, FSRS, cálculo de meta, sanitização e validação
  e2e/             Testes de fluxo (capa 5s, offline, persistência e isolamento RLS)
docs/
  design-refs/     Referências visuais organizadas e histórico de divergências
```

### Plano de execução em seis etapas

#### Etapa 1 — Núcleo local-first e demonstração de 5 segundos
- **Objetivo:** colocar a experiência editorial no ar localmente sem exigir backend externo.
- **Entregáveis:** estrutura base em `vinext` + Tailwind, tokens claros da paleta editorial, tipografia e capa com os 4 botões de área abrindo uma questão demonstrativa imediata.
- **Critério de conclusão:** aluno toca em uma área, responde a uma questão completa (com pista, A–E por toque/teclado, explicação e `source_excerpt`) e visualiza os botões FSRS sem login.

#### Etapa 2 — Backend gratuito, FSRS e captura real
- **Objetivo:** conectar dados persistentes, autenticação e geração inteligente em custo zero.
- **Entregáveis:** Supabase Auth (Google), 6 tabelas com RLS, função atômica de consumo de crédito, integração `ts-fsrs`, caixa única de captura (`pdf.js`, WebP `~1280 px`, nota e áudio), cache SHA-256, geração `2 + 8` no Gemini e link `/t/[share_slug]` em rota server-side.
- **Critério de conclusão:** aluno entra com Google após o primeiro acerto, envia material real, recebe as 2 primeiras questões rapidamente (e as 8 seguintes em segundo plano), compartilha o link da turma e não gasta cota ao repetir o mesmo arquivo.

#### Etapa 3 — Acabamento, retenção, LGPD e testes essenciais
- **Objetivo:** fechar os requisitos de qualidade, retenção e privacidade do MVP.
- **Entregáveis:** responsividade claro/escuro, Web Push VAPID ("Caderno Cobrador"), exportação CSV compatível com Anki, aviso visível contra dados pessoais de pacientes, botão de exclusão de conta/materiais (LGPD) e suíte de testes essenciais cobrindo modo offline/sem chaves, validação de payload, sanitização, cálculo FSRS/meta por prova, persistência e isolamento RLS entre dois usuários.
- **Critério de conclusão:** todos os testes essenciais passam e a interface degrada com segurança sem internet ou sem chaves externas.

#### Etapa 4 — Publicação no Bloco I e validação orgânica
- **Objetivo:** publicar em custo zero e medir retorno real em turmas de Psicologia.
- **Entregáveis:** deploy na Cloudflare Workers com `vinext`, ativação do Cron leve a cada 3 dias, Turnstile invisível e início do beta orgânico com turmas de Psicologia e primeiros vídeos "Caderno Cobrador".
- **Critério de conclusão:** aplicativo acessível em produção com custo fixo `R$ 0,00`, banco sem pausar e leitura clara da taxa de retorno no Dia 2 e no Dia 3.

#### Etapa 5 (Bloco II) — Monetização Pix e mídia paga controlada
- **Objetivo:** converter retenção validada nos primeiros pagamentos reais.
- **Entregáveis:** integração de checkout e webhook Pix da AbacatePay, ativação do Trial Reverso (17 dias) e Soft Wall (Dia 18), lançamento do Kit Psicologia low ticket (`R$ 14,90`, Order Bump `+R$ 7,90`, Upsell `R$ 14,90`) e testes controlados de mídia paga.
- **Critério de conclusão:** pagamentos Pix liberam planos automaticamente via webhook, billing do AI Studio é ativado e os primeiros ciclos de aquisição paga rodam com lucro orgânico.

#### Etapa 6 (Bloco II) — Expansão de cursos, B2B e formalização
- **Objetivo:** escalar para as demais áreas e estruturar a operação empresarial.
- **Entregáveis:** expansão de comunicação para Ciências Sociais, Humanas e Exatas, fechamento de planos Turma/Docente (`R$ 99/mês` ou `R$ 399/semestre`), avaliação de upgrade para Supabase Pro e Cloudflare Workers pago e formalização empresarial como **ME com CNAE de software** (MEI não enquadra desenvolvimento de software diretamente).
- **Critério de conclusão:** operação atendendo múltiplos cursos e turmas docentes com infraestrutura dimensionada ao volume e enquadramento fiscal adequado.

---

## Apêndice — Referências visuais e lacunas

As três referências inspecionadas foram organizadas em `docs/design-refs/`:
- [fluxo-dados-arquitetura.jpeg](docs/design-refs/01-arquitetura/fluxo-dados-arquitetura.jpeg)
- [telas-aluno-pwa.jpeg](docs/design-refs/02-front-ui/telas-aluno-pwa.jpeg)
- [loop-habito-turma.jpeg](docs/design-refs/03-fases-marketing/loop-habito-turma.jpeg)

Todos os números, citações e exemplos desenhados nas imagens (como a questão de Piaget, `28 colegas` e intervalos `12h`/`2d`/`4d`/`8d`) têm caráter ilustrativo. O registro completo das sete divergências e lacunas — incluindo o ícone repetido entre "Ciências Sociais" e "Humanas" — está na tabela de histórico em [docs/design-refs/README.md](docs/design-refs/README.md).
