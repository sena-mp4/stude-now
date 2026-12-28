# Playbook de Princípios de Marketing — `stude.now`

Guia operacional que consolida psicologia comportamental (`@charles.unemployed` / `DgK53zbSRlh`), regras de paywall e onboarding (`Dgs1esqSXBx`), crescimento com privacidade e conformidade legal (`@ryannaghib` / `Df_WqQ2OdkT`, `DgxygUcOb7F`) e os loops de distribuição FitFolio + Ziggur para o `stude.now`.

Documentos ligados a este playbook:
- Estratégia de funil e scripts iniciais: [`docs/marketing/scripts-and-distribution.md`](../docs/marketing/scripts-and-distribution.md)
- Posicionamento e checkout global (`$3.90`–`$34.90`): [`docs/marketing/global-strategy-and-checkout.md`](../docs/marketing/global-strategy-and-checkout.md)
- Guia de estilo visual (`#FBF8F1` + `#158A43`): [`docs/marketing/master-style-guide.md`](../docs/marketing/master-style-guide.md)

---

## 1. Os 20 gatilhos comportamentais aplicados ao `stude.now` (`DgK53zbSRlh`)

Cada princípio abaixo precisa corresponder a um comportamento real da interface ou do funil, sem truques de retenção artificial nem promessas exageradas.

1. **Progresso já iniciado (Endowed Progress):** A barra de progresso da sessão já começa em `18%` ao abrir o lote de 5 questões, reduzindo a sensação de folha em branco.
2. **Aversão à perda:** O contador de ofensiva diária e o escudo de congelamento mensal dão peso concreto a voltar no dia seguinte para revisar 5 questões.
3. **Recompensa variável:** Pops de XP por combo e animação de celebração do mascote `Brio` aparecem nos acertos seguidos, mantendo a sessão curta até o fim do lote.
4. **Efeito IKEA:** O estudante cola o próprio PDF, foto da lousa, nota ou áudio na `CaptureBox`. Como o material veio da aula dele, o valor percebido do quiz sobe na hora.
5. **Lacuna de curiosidade (Curiosity Gap):** A dica progressiva e a revelação do `source_excerpt` após a resposta mostram exatamente de qual parágrafo a pergunta saiu.
6. **Gatilho carregado (Loading the Trigger):** A meta diária e o opt-in explícito de notificações Web Push trazem o aluno de volta apenas quando há revisões FSRS vencidas.
7. **Ancoragem e enquadramento de preço:** Na aba `/conta`, os planos ficam ordenados do mais barato para o mais caro, com equivalência mensal clara (`Semestral` a `R$ 11,65/mês` e `Anual` a `R$ 9,99/mês`) ao lado do `Semana de Prova` (`R$ 14,90`).
8. **Redução de atrito nos primeiros 5 segundos:** A Home (`/`) abre direto na caixa `Nota | PDF | Foto | Áudio`, sem mural de cards por área nem cadastro obrigatório antes da primeira questão.
9. **Micro-compromisso antes da conta:** O aluno resolve as primeiras 5 questões antes de ver qualquer tela de login ou plano pago.
10. **Feedback tátil imediato:** Cada clique, acerto e erro responde com transição física leve e som procedural via Web Audio (`src/services/sfx.ts`), sem atraso perceptível.
11. **Regra do erro útil (Zero punição bloqueante):** Errar manda a questão para a fila de revisão espaçada em vez de travar o estudo atrás de espera paga.
12. **Moeda social (Social Currency):** Ao fim do lote, o `ShareResultCard` resume taxa de acerto e prontidão para compartilhar no WhatsApp, Stories ou Discord da turma.
13. **Prova coletiva por grupo:** O link `/t/[share_slug]` permite que uma sala inteira responda ao mesmo material sem cada pessoa precisar subir o PDF de novo.
14. **Previsibilidade de esforço:** O lote padrão de 5 questões comunica que dá para terminar em cerca de 2 minutos no ônibus ou entre aulas.
15. **Transparência de limite (17 dias + modo livre):** Informar desde o início que há 17 dias com tudo liberado e que depois o material salvo continua acessível evita surpresa desagradável no Dia 18.
16. **Reversão explícita de risco:** Mostrar a garantia legal de 7 dias para reembolso (`oi@stude.now`) e a ausência de renovação automática nos pagamentos avulsos reduz a trava na hora do Pix ou cartão.
17. **Prova de uso real no lugar de promessa:** Todo anúncio ou post curto mostra a `CaptureBox` recebendo um PDF ou foto real e devolvendo uma pergunta corrigida.
18. **Identidade visual reconhecível sem cópia:** Papel `#FBF8F1`, fonte `Nunito`, bordas definidas e o caderno geométrico `Brio` criam assinatura própria, sem usar coruja, penas ou marcas do Duolingo.
19. **Localização nativa nos 10 idiomas:** Mudar o idioma do app adapta interface, termos legais e hooks de vídeo para o exame real de cada país (`P1`, `Midterms`, `Parciales`, `Klausuren`, `定期試験`, `수능`).
20. **Portabilidade visível:** Botões claros de exportação para Anki CSV e JSON dos próprios dados em `/conta` mostram que o aluno não fica preso na plataforma.

---

## 2. Paywall e Onboarding (`Dgs1esqSXBx`)

A regra central da referência é simples: o onboarding constrói o argumento e o paywall só faz o pedido. No `stude.now`, o argumento acontece na própria tela inicial.

- **Entrega antes da cobrança:** A pessoa abre `/`, vê a `CaptureBox` e gera um lote de 5 questões sem digitar e-mail nem cadastrar cartão. Só existe 1 modal de onboarding (`OnboardingModal`), suprimido nas rotas `/privacidade`, `/termos` e `/t/`.
- **Escada fixa de planos (`src/config/plans.ts`):** Os 5 planos aparecem em `/conta` sempre em ordem crescente:
  1. `boost` (Semana de Prova · 14 dias únicos): `R$ 14,90` / `$3.90`
  2. `mensal` (30 dias): `R$ 24,90` / `$6.90`
  3. `semestral` (180 dias): `R$ 69,90` / `$19.90`
  4. `turma` (30 dias · até 50 alunos): `R$ 99,00` / `$29.90`
  5. `anual` (365 dias): `R$ 119,90` / `$34.90`
- **Tratamento de objeções direto ao lado dos planos:**
  - Pagamento pré-pago por período fixo (Mercado Pago Pix, Stripe ou Polar.sh), sem renovação automática surpresa.
  - Direito de arrependimento de 7 dias corridos pelo e-mail `oi@stude.now` (Art. 49 do CDC).
  - Após os 17 dias iniciais, os materiais e históricos já salvos permanecem disponíveis, com cota gratuita semanal de 1 novo material.
- **Disciplina visual no paywall:** Manter no máximo dois destaques por tela (o plano atual/recomendado e o badge de menor valor mensal no `anual`), sem contagens regressivas falsas nem botões com texto vago.

---

## 3. Marketing com privacidade e conformidade legal (`Df_WqQ2OdkT` e `DgxygUcOb7F`)

Crescer sem depender de rastreamento oculto evita bloqueios de OAuth, reclamações de LGPD e desconfiança de estudantes.

- **Zero dark patterns e zero tracking oculto:** O aplicativo funciona sem cookies de anúncios nem pixels invasivos. O que fica no aparelho (`caderno:v1`, `studenow:onboarded:v1`, `caderno:theme`, cache do Service Worker e sessão Supabase quando logado) está listado em `/privacidade`.
- **Consentimento explícito antes da coleta:** Web Push só pede permissão quando o usuário clica para ativar lembretes em `/conta`. Links discretos para `/privacidade` e `/termos` ficam no rodapé de `/` e dentro de `/conta`.
- **Proibição de dados clínicos e de terceiros (LGPD Art. 11):** Materiais de estudantes de saúde frequentemente vêm de casos reais. Vídeos, carrosséis, prints de demo e a própria `CaptureBox` devem lembrar de apagar nomes, CPFs, prontuários e fotos de pacientes antes do envio.
- **Política de dados do Google OAuth:** Os escopos se limitam a autenticação e sincronização básica; dados não são vendidos nem usados para treinar modelos externos.
- **Outbound humano apenas em rascunho:** DMs de comentário-chave (`PROVA`, `ESTUDO`, `TURMA`), convites para representantes de sala e permutas com criadores ficam em arquivos locais para revisão manual. Nenhum script do repositório envia mensagens externas sozinho.

---

## 4. Distribuição Hook-First e Loops FitFolio + Ziggur

1. **Primeiros 3 segundos com prova real:** Cada vídeo curto ou carrossel abre com uma cena de prova ou aula que qualquer estudante reconhece (`80 slides às 23:40`, `foto da lousa esquecida na galeria`) e corta em até 4 segundos para a `CaptureBox` rodando de verdade.
2. **Volume disciplinado sem interação cruzada:** As contas de persona em `marketing/automations/hooks-catalog.json` (Medicina, Direito, Engenharia, Vestibular, Psicologia, Negócios, Enfermagem, Concursos) publicam primeiro no TikTok. Contas da operação nunca curtem ou comentam umas nas outras.
3. **Regra do Slide 4 nos carrosséis:** Nos decks de 7 slides (`generate-carousels.mjs`), os slides 1–3 entregam dicas concretas sem emojis; o `stude.now` entra apenas no Slide 4 com captura real da interface no idioma daquele perfil.
4. **Loop orgânico dentro do produto:** `ShareResultCard` gera imagem pronta para Stories após o lote de 5 questões, e os links `/t/[share_slug]` levam o fluxo para dentro dos grupos de WhatsApp das turmas.
5. **Gate Stop-Loss semanal:** Se uma conta gerar cliques para `/` e quase ninguém terminar o primeiro lote de 5 questões, o foco muda imediatamente da produção de posts para revisar a clareza da primeira pergunta ou a qualidade da tradução naquele idioma.

---

## 5. Regras de escrita para toda peça (`humanizer` + `antialgorithm`)

- **Escreva para um estudante cansado, não para um slide de startup:** Troque *"potencialize sua jornada de aprendizado com IA"* por *"joga o PDF da aula aqui e responde 5 questões antes de dormir"*.
- **Corte fórmulas de IA:** Remova aberturas ensaiadas (*"Aqui está o segredo"*), falsos contrastes (*"não é só um quiz, é uma transformação"*), trios decorativos de adjetivos e frases de efeito no último parágrafo.
- **Mantenha os números reais:** `5 questões`, `17 dias`, `7 dias de reembolso`, `R$ 14,90` a `R$ 119,90`, `10 idiomas`. Não invente porcentagens de aprovação nem depoimentos fictícios.
- **Zero marca de terceiros:** Nunca citar ou imitar visualmente Duolingo, mascote de coruja, nomes de planos concorrentes ou fontes proprietárias externas.
