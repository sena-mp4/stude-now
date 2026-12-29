# Abordagens Humanizadas de Vendas & Parcerias — DRAFT (2026-12-29)

> Status: `DRAFT` · Gate: `G-03` (`PENDING`) · **ENVIO 100% MANUAL.** Zero disparo automático, zero scraping de LinkedIn, zero PII.  
> Branch (`prospecting.md`): **Demand-signal**. Confiança dos sinais App Store US: **Medium** (1 fonte pública; X/Reddit degradados sem bypass).  
> Preços Fase B: `R$ 14,90–R$ 149,90` / `$3.90–$39.90`, trial `17 dias` sem cartão, reembolso `7 dias`. URL live: `https://stude-now.estudo-sistema.workers.dev`.

### Qualificação rápida (Demand-signal)
- **ICP:** universitários, med/health e criadores de rotina de estudo (2k–30k seguidores) ou representantes de turma frustrados com paywall, anúncios ou avanço automático em flashcards.
- **Passa:** sinal público recente (< 14d) citando paywall, perda de deck ou atrito de revisão.
- **Descarta:** ruído sem dor (`appstore-8d44adbccd24`), autopromo de ferramenta adjacente (`hn-f4f6c523d1b1`, LinguaMiner), qualquer traço sensível (saúde, finança pessoal, política).
- **Evidências usadas (2026-12-29):** `appstore-71fbfbdb5bbc` (71/100, 5d), `appstore-fa7ce9e71040` (71/100, 5d), `appstore-f7f687e63304` (71/100, 3d), `appstore-e3f4d6b7fc2b` (71/100, 6d).

---

## 1. Micro-Influenciador Universitário (2k–30k seguidores · Permuta PT-BR)
**Assunto:** Acesso Anual pro seu semestre pra testar no stude.now

Oi [Nome], acompanho seus posts de [Curso] e gosto de como você mostra revisão de prova sem enrolação.

Essa semana li várias reclamações de gente que passou horas montando flashcard e travou num paywall antes da prova ("I took HOURS to make flashcards in Quizlet. Now I can’t even do anything with t…"). No stude.now você sobe o PDF da aula ou foto da lousa sem cadastro, responde 5 questões com o trecho da fonte e exporta CSV pro Anki grátis se quiser.

Queria te liberar o plano Anual (ou um link de Turma pra sua sala) sem custo pra testar numa matéria real. Se fizer sentido, topa mostrar em 1 vídeo curto? Sem obrigação.

## 2. Representante de Turma (Comissão 50% recorrente · Plano Turma R$ 99,00/mês)
**Assunto:** Link da sala pra P1 + 50% recorrente no stude.now

Oi [Nome], vi que você ajuda a organizar os resumos de [Curso].

No modo Turma (`/t/`) do stude.now, você sobe o PDF da aula uma vez e até 50 alunos revisam as mesmas questões pelo celular sem caçar arquivo no WhatsApp.

Pra representantes de sala oferecemos 50% recorrente nas renovações do plano Turma (R$ 99,00/mês, R$ 1,98 por aluno) ou teste grátis pra próxima P1. Se quiser, manda o tema da prova que eu monto um link de exemplo.

## 3. Global Study Creator (EN · StudyTok / Med / Exam Prep)
**Subject:** Free Annual pass to test stude.now with your real lecture PDFs

Hi [Name], I follow your exam prep notes and like how practical your study routines are.

A lot of students this week hit paywalls after spending years on flashcard apps ("not worth money. Used quizlet for 10+ years. Just not a platform worth spending…"), or complained the app "keeps auto advancing me on the flash cards when i can barely read…". We built stude.now so you drop a PDF or whiteboard photo with zero signup wall, get 5 source-backed questions, FSRS review, and free Anki CSV export in 10 languages.

Happy to unlock a free Annual pass ($39.90 value; RemNote Pro runs $8/month billed annually) or a 50-student class link to test on your next lecture. If it helps, would you be open to a quick 20s clip? No strings attached.

## 4. Resposta Rápida em DM (Comentário `PROVA` / `PDF` / `EXAM`)
Oi! Link direto do stude.now: https://stude-now.estudo-sistema.workers.dev

Não precisa criar conta pra testar. Cola uma nota, sobe o PDF ou manda foto da lousa e saem 5 questões curtas na hora. Se rodar numa matéria hoje, me conta o que achou.

## 5. Respostas Curtas a Objeções
- **LGPD:** "Não vendemos dado e o app não usa pixel de anúncio. Evite subir nome, CPF ou prontuário de paciente (LGPD Art. 11). Dá pra exportar JSON e apagar a conta em `/conta`."
- **'Já uso Anki':** "Ótimo. O stude.now não prende seu material. Você gera as questões do PDF e exporta CSV compatível com Anki grátis no navegador."
- **'Não quero assinatura':** "Tem 17 dias livres sem cartão. Pra só a semana de prova, o passe de 14 dias é R$ 14,90 ($3.90) pagamento único, sem renovação automática e com 7 dias de reembolso."

## 6. Follow-up Manual (D+3 / D+7)
- **D+3:** "Oi [Nome], conseguiu testar com algum PDF dessa semana? Se quiser, preparo 1 link da sua matéria."
- **D+7:** "Fechando por aqui pra não lotar sua caixa. Se ajudar na próxima P1, o acesso fica de pé."

*Nota operacional:* e-mail transacional ainda sai de `onboarding@resend.dev` até domínio próprio (Bloco II). Validar envio manual e checar opt-out/não-contato antes de cada mensagem.
