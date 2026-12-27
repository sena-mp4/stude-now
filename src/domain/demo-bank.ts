import type { AreaId } from "@/config/areas";
import type { StoredQuestion } from "./question";

export const DEMO_SOURCES: Record<AreaId, string> = {
  psicologia:
    "Material demonstrativo — Na epistemologia genética de Piaget, a assimilação ocorre quando o sujeito incorpora novas experiências a esquemas já existentes, enquanto a acomodação envolve modificar esses esquemas para dar conta de dados inéditos. A equilibração organiza a passagem entre os dois processos ao longo do desenvolvimento cognitivo. No condicionamento operante descrito por Skinner, o reforço aumenta a probabilidade de repetição de um comportamento, ao passo que a punição reduz essa frequência. Na psicanálise freudiana, o ego atua como mediador entre as exigências do id, as restrições do superego e a realidade externa.",
  "ciencias-sociais":
    "Material demonstrativo — Para Durkheim, o fato social caracteriza-se por três traços: coerção social, exterioridade em relação à consciência individual e generalidade no grupo. Já na sociologia compreensiva de Max Weber, o foco recai sobre a ação social dotada de sentido subjetivo orientado para outros indivíduos. Na tradição marxista, a análise parte das relações materiais de produção e da contradição entre classes sociais. No conceito de habitus de Bourdieu, disposições duráveis incorporadas pela socialização orientam práticas sem determinar mecanicamente cada escolha.",
  humanas:
    "Material demonstrativo — No estudo da história, fontes primárias são documentos produzidos no próprio período analisado, enquanto fontes secundárias resultam da interpretação posterior feita por pesquisadores. A tese central de um texto argumentativo expressa o posicionamento principal defendido pelo autor e costuma vir acompanhada de exceções ou recortes temporais que delimitam sua validade. Na hermenêutica, compreender uma obra exige considerar tanto o contexto histórico de produção quanto o horizonte de leitura de quem interpreta.",
  exatas:
    "Material demonstrativo — Em uma função quadrática $f(x) = ax^2 + bx + c$ com $a \\neq 0$, o discriminante é $\\Delta = b^2 - 4ac$ e determina o número de raízes reais. Quando $\\Delta > 0$, há duas raízes reais distintas; quando $\\Delta = 0$, há uma raiz real dupla. A derivada da função potência $g(x) = x^n$ é $g'(x) = nx^{n-1}$. Em probabilidade, para dois eventos independentes $A$ e $B$, vale $P(A \\cap B) = P(A) \\cdot P(B)$. A média aritmética de $n$ valores soma todos os termos e divide por $n$.",
};

export const DEMO_QUESTIONS: readonly StoredQuestion[] = [
  // Psicologia (5 questoes)
  {
    id: "demo-psi-1",
    area: "psicologia",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Acomodação em Piaget",
    stem: "Uma criança que chama qualquer animal de quatro patas de 'cachorro' vê um cavalo pela primeira vez e precisa alterar sua categoria mental para diferenciá-los. Segundo Piaget, qual processo está em evidência?",
    hint: "Observe se a criança apenas encaixou o novo dado no esquema antigo ou se precisou modificar o esquema.",
    options: [
      "Assimilação",
      "Acomodação",
      "Reforço positivo",
      "Condicionamento clássico",
      "Mediação do superego",
    ],
    correct_index: 1,
    explanation:
      "A alternativa B está correta porque a acomodação exige modificar o esquema existente diante de um dado inédito. A principal pegadinha é marcar assimilação, que apenas incorpora o novo objeto sem alterar a estrutura prévia.",
    source_excerpt:
      "enquanto a acomodação envolve modificar esses esquemas para dar conta de dados inéditos",
    has_latex: false,
  },
  {
    id: "demo-psi-2",
    area: "psicologia",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Assimilação de esquemas",
    stem: "Quando um estudante aplica uma estratégia de leitura já dominada para entender um artigo novo da mesma área, sem precisar mudar seu método, qual processo piagetiano predomina?",
    hint: "Pense no movimento que encaixa novidades em estruturas mentais já prontas.",
    options: [
      "Assimilação",
      "Acomodação",
      "Punição negativa",
      "Dissociação cognitiva",
      "Sublimação",
    ],
    correct_index: 0,
    explanation:
      "A correta é A: assimilação integra novas experiências a esquemas já existentes. A pegadinha é confundir com acomodação, que requer reorganização do esquema.",
    source_excerpt:
      "a assimilação ocorre quando o sujeito incorpora novas experiências a esquemas já existentes",
    has_latex: false,
  },
  {
    id: "demo-psi-3",
    area: "psicologia",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Equilibração cognitiva",
    stem: "De acordo com o material demonstrativo, qual conceito organiza a passagem entre assimilação e acomodação durante o desenvolvimento cognitivo?",
    hint: "Trata-se do mecanismo autorregulador que articula os dois polos.",
    options: [
      "Reforço intermitente",
      "Transferência",
      "Equilibração",
      "Extinção",
      "Projeção",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: a equilibração articula a transição entre assimilação e acomodação. A pegadinha está em termos comportamentais ou psicanalíticos que não pertencem à teoria de Piaget.",
    source_excerpt:
      "A equilibração organiza a passagem entre os dois processos ao longo do desenvolvimento cognitivo",
    has_latex: false,
  },
  {
    id: "demo-psi-4",
    area: "psicologia",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Reforço em Skinner",
    stem: "No condicionamento operante de Skinner, um comportamento passa a ocorrer com maior frequência após uma consequência. Essa consequência atua como:",
    hint: "Separe o efeito que aumenta probabilidade daquele que reduz frequência.",
    options: [
      "Punição",
      "Acomodação",
      "Reforço",
      "Recalque",
      "Superego",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: o reforço aumenta a probabilidade de repetição de um comportamento. A pegadinha é confundir com punição, cuja função é reduzir a frequência.",
    source_excerpt:
      "o reforço aumenta a probabilidade de repetição de um comportamento, ao passo que a punição reduz essa frequência",
    has_latex: false,
  },
  {
    id: "demo-psi-5",
    area: "psicologia",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Mediação do ego",
    stem: "Em um conflito entre impulsos imediatos, normas morais internalizadas e limites concretos do ambiente, qual instância psíquica freudiana atua como mediadora?",
    hint: "Busque a instância que negocia entre as duas outras forças e a realidade.",
    options: [
      "Id",
      "Superego",
      "Ego",
      "Inconsciente coletivo",
      "Esquema motor",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: o ego medeia as exigências do id, as restrições do superego e a realidade externa. A pegadinha é atribuir esse papel ao superego, que representa apenas as restrições morais.",
    source_excerpt:
      "o ego atua como mediador entre as exigências do id, as restrições do superego e a realidade externa",
    has_latex: false,
  },

  // Ciencias Sociais (5 questoes)
  {
    id: "demo-cs-1",
    area: "ciencias-sociais",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Fato social Durkheim",
    stem: "Segundo Durkheim, qual trio define corretamente o fato social?",
    hint: "Pense no que existe fora do indivíduo, se impõe sobre ele e se repete no grupo.",
    options: [
      "Coerção social, exterioridade e generalidade",
      "Carisma, tradição e racionalidade",
      "Mais-valia, luta de classes e alienação",
      "Habitus, campo e capital simbólico",
      "Subjetividade, intenção e diálogo",
    ],
    correct_index: 0,
    explanation:
      "A correta é A: coerção social, exterioridade e generalidade caracterizam o fato social em Durkheim. As demais opções misturam conceitos de Weber, Marx e Bourdieu.",
    source_excerpt:
      "o fato social caracteriza-se por três traços: coerção social, exterioridade em relação à consciência individual e generalidade no grupo",
    has_latex: false,
  },
  {
    id: "demo-cs-2",
    area: "ciencias-sociais",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Ação social Weber",
    stem: "Qual aspecto distingue a sociologia compreensiva de Max Weber no estudo das relações sociais?",
    hint: "Observe a diferença entre uma força externa coercitiva e o sentido atribuído pelo agente.",
    options: [
      "A exclusão do sentido subjetivo",
      "A ação social dotada de sentido subjetivo orientado para outros",
      "A determinação exclusiva pelas relações de produção",
      "A coerção biológica hereditária",
      "A ausência de interação entre indivíduos",
    ],
    correct_index: 1,
    explanation:
      "A correta é B: Weber centraliza a ação social dotada de sentido subjetivo orientado para outros indivíduos. A pegadinha é importar a coerção exterior típica de Durkheim.",
    source_excerpt:
      "o foco recai sobre a ação social dotada de sentido subjetivo orientado para outros indivíduos",
    has_latex: false,
  },
  {
    id: "demo-cs-3",
    area: "ciencias-sociais",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Análise marxista",
    stem: "Na tradição marxista descrita no texto, qual é o ponto de partida da análise social?",
    hint: "Busque a dimensão ligada à produção material e ao conflito entre grupos.",
    options: [
      "O sentido subjetivo isolado",
      "As relações materiais de produção e a contradição entre classes",
      "A exterioridade moral da consciência coletiva",
      "A neutralidade afetiva do habitus",
      "O consenso simbólico sem disputas",
    ],
    correct_index: 1,
    explanation:
      "A correta é B: a análise marxista parte das relações materiais de produção e da contradição entre classes sociais.",
    source_excerpt:
      "a análise parte das relações materiais de produção e da contradição entre classes sociais",
    has_latex: false,
  },
  {
    id: "demo-cs-4",
    area: "ciencias-sociais",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Habitus em Bourdieu",
    stem: "Em relação às escolhas individuais, como funciona o conceito de habitus em Bourdieu?",
    hint: "Atenção à diferença entre orientar práticas e determiná-las de forma mecânica.",
    options: [
      "Determina mecanicamente cada decisão do sujeito",
      "É uma regra jurídica escrita pelo Estado",
      "Reúne disposições duráveis que orientam práticas sem determiná-las mecanicamente",
      "Elimina qualquer efeito da socialização",
      "Aplica-se apenas a sociedades sem classes",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: o habitus orienta práticas a partir de disposições duráveis sem determinar mecanicamente cada escolha. A pegadinha é marcar determinismo mecânico.",
    source_excerpt:
      "disposições duráveis incorporadas pela socialização orientam práticas sem determinar mecanicamente cada escolha",
    has_latex: false,
  },
  {
    id: "demo-cs-5",
    area: "ciencias-sociais",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Durkheim vs Weber",
    stem: "Ao comparar Durkheim e Weber segundo o texto, qual oposição é correta?",
    hint: "Compare exterioridade coercitiva com sentido subjetivo.",
    options: [
      "Durkheim prioriza sentido subjetivo; Weber prioriza coerção externa",
      "Ambos rejeitam o papel da sociedade sobre o comportamento",
      "Durkheim enfatiza exterioridade e coerção; Weber enfatiza sentido subjetivo da ação",
      "Weber estuda apenas classes econômicas; Durkheim apenas leis penais",
      "Ambos definem habitus como base da análise",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: Durkheim destaca coerção e exterioridade do fato social, enquanto Weber foca na ação social com sentido subjetivo.",
    source_excerpt:
      "coerção social, exterioridade em relação à consciência individual e generalidade no grupo",
    has_latex: false,
  },

  // Humanas (5 questoes)
  {
    id: "demo-hum-1",
    area: "humanas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Fontes históricas primárias",
    stem: "Uma carta escrita durante o período estudado por um pesquisador deve ser classificada como:",
    hint: "Considere se o documento nasceu no próprio momento histórico analisado.",
    options: [
      "Fonte secundária",
      "Fonte primária",
      "Tese interpretativa posterior",
      "Revisão bibliográfica",
      "Exceção textual",
    ],
    correct_index: 1,
    explanation:
      "A correta é B: fontes primárias são documentos produzidos no próprio período analisado. A pegadinha é confundir com fonte secundária, que nasce de interpretação posterior.",
    source_excerpt:
      "fontes primárias são documentos produzidos no próprio período analisado",
    has_latex: false,
  },
  {
    id: "demo-hum-2",
    area: "humanas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Fontes secundárias",
    stem: "Um artigo publicado hoje analisando documentos do século XIX exemplifica uma:",
    hint: "Pense em quem interpreta o passado depois que ele ocorreu.",
    options: [
      "Fonte primária",
      "Fonte secundária",
      "Tese atemporal",
      "Ata contemporânea",
      "Testemunha ocular",
    ],
    correct_index: 1,
    explanation:
      "A correta é B: fontes secundárias resultam da interpretação posterior feita por pesquisadores.",
    source_excerpt:
      "fontes secundárias resultam da interpretação posterior feita por pesquisadores",
    has_latex: false,
  },
  {
    id: "demo-hum-3",
    area: "humanas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Tese e exceções",
    stem: "Por que um texto argumentativo costuma apresentar exceções e recortes temporais junto da tese central?",
    hint: "Pense no efeito de um recorte sobre a abrangência de uma afirmação.",
    options: [
      "Para contradizer e anular o argumento inteiro",
      "Para delimitar a validade do posicionamento principal",
      "Para substituir a tese por uma lista de datas",
      "Para impedir qualquer interpretação histórica",
      "Para tornar o texto uma fonte primária",
    ],
    correct_index: 1,
    explanation:
      "A correta é B: exceções e recortes temporais delimitam a validade da tese central defendida pelo autor.",
    source_excerpt:
      "costuma vir acompanhada de exceções ou recortes temporais que delimitam sua validade",
    has_latex: false,
  },
  {
    id: "demo-hum-4",
    area: "humanas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Horizonte na hermenêutica",
    stem: "Na hermenêutica, compreender uma obra requer articular dois planos. Quais são eles?",
    hint: "Olhe tanto para quando a obra foi feita quanto para quem a lê hoje.",
    options: [
      "Apenas a biografia do leitor atual",
      "Apenas o número de páginas da obra",
      "O contexto histórico de produção e o horizonte de leitura de quem interpreta",
      "A fonte primária e a fórmula estatística",
      "O autor e o editor comercial",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: a hermenêutica considera tanto o contexto histórico de produção quanto o horizonte de leitura do intérprete.",
    source_excerpt:
      "exige considerar tanto o contexto histórico de produção quanto o horizonte de leitura de quem interpreta",
    has_latex: false,
  },
  {
    id: "demo-hum-5",
    area: "humanas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Recorte na argumentação",
    stem: "O que expressa a tese central de um texto argumentativo segundo o material?",
    hint: "Busque a ideia principal que o autor sustenta ao longo do texto.",
    options: [
      "O posicionamento principal defendido pelo autor",
      "Apenas a exceção citada no rodapé",
      "Uma citação sem opinião",
      "O título de uma fonte secundária",
      "O erro cronológico do leitor",
    ],
    correct_index: 0,
    explanation:
      "A correta é A: a tese central expressa o posicionamento principal defendido pelo autor.",
    source_excerpt:
      "A tese central de um texto argumentativo expressa o posicionamento principal defendido pelo autor",
    has_latex: false,
  },

  // Exatas (5 questoes com LaTeX)
  {
    id: "demo-exa-1",
    area: "exatas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Discriminante da quadrática",
    stem: "Para $f(x) = x^2 - 6x + 9$, o discriminante vale $\\Delta = (-6)^2 - 4(1)(9) = 0$. Quantas raízes reais a função possui?",
    hint: "Verifique a regra para $\\Delta = 0$.",
    options: [
      "Nenhuma raiz real",
      "Uma raiz real dupla",
      "Duas raízes reais distintas",
      "Três raízes reais",
      "Infinitas raízes",
    ],
    correct_index: 1,
    explanation:
      "A correta é B: quando $\\Delta = 0$, a equação quadrática possui uma raiz real dupla (aqui, $x = 3$). A pegadinha é confundir $\\Delta = 0$ com ausência de raiz real.",
    source_excerpt: "quando $\\Delta = 0$, há uma raiz real dupla",
    has_latex: true,
  },
  {
    id: "demo-exa-2",
    area: "exatas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Raízes reais distintas",
    stem: "Dada $f(x) = 2x^2 - 5x + 2$, calcule $\\Delta = b^2 - 4ac$ e indique o número de raízes reais.",
    hint: "Calcule $(-5)^2 - 4 \\cdot 2 \\cdot 2$ e compare com zero.",
    options: [
      "$\\Delta = 9$: duas raízes reais distintas",
      "$\\Delta = 0$: uma raiz real dupla",
      "$\\Delta = -9$: nenhuma raiz real",
      "$\\Delta = 41$: duas raízes reais distintas",
      "$\\Delta = 9$: nenhuma raiz real",
    ],
    correct_index: 0,
    explanation:
      "A correta é A: $(-5)^2 - 4(2)(2) = 25 - 16 = 9 > 0$, logo há duas raízes reais distintas.",
    source_excerpt: "Quando $\\Delta > 0$, há duas raízes reais distintas",
    has_latex: true,
  },
  {
    id: "demo-exa-3",
    area: "exatas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Derivada de potência",
    stem: "Aplicando a regra da potência, qual é a derivada de $g(x) = x^5$?",
    hint: "Desça o expoente multiplicando e subtraia $1$ do expoente.",
    options: [
      "$g'(x) = 5x^5$",
      "$g'(x) = 4x^5$",
      "$g'(x) = 5x^4$",
      "$g'(x) = x^4$",
      "$g'(x) = 5x^6$",
    ],
    correct_index: 2,
    explanation:
      "A correta é C: $g'(x) = 5x^{5-1} = 5x^4$. A pegadinha mais comum é esquecer de subtrair $1$ do expoente.",
    source_excerpt: "A derivada da função potência $g(x) = x^n$ é $g'(x) = nx^{n-1}$",
    has_latex: true,
  },
  {
    id: "demo-exa-4",
    area: "exatas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Eventos independentes",
    stem: "Se $A$ e $B$ são eventos independentes com $P(A) = 0,4$ e $P(B) = 0,5$, qual é $P(A \\cap B)$?",
    hint: "Para independência, multiplique as duas probabilidades.",
    options: ["$0,9$", "$0,1$", "$0,2$", "$0,45$", "$0,05$"],
    correct_index: 2,
    explanation:
      "A correta é C: $P(A \\cap B) = 0,4 \\cdot 0,5 = 0,2$. A pegadinha é somar as probabilidades ($0,9$), que só se aplica à união de eventos mutuamente exclusivos.",
    source_excerpt:
      "para dois eventos independentes $A$ e $B$, vale $P(A \\cap B) = P(A) \\cdot P(B)$",
    has_latex: true,
  },
  {
    id: "demo-exa-5",
    area: "exatas",
    isDemo: true,
    sourceLabel: "Material demonstrativo",
    title_tag: "Cálculo da média",
    stem: "A média aritmética de $4$ notas vale $6 + 8 + 7 + 9$ dividido por $4$. Qual é o resultado?",
    hint: "Some os quatro valores antes de dividir por $n = 4$.",
    options: ["$7,0$", "$7,5$", "$8,0$", "$6,5$", "$30$"],
    correct_index: 1,
    explanation:
      "A correta é B: $(6 + 8 + 7 + 9) / 4 = 30 / 4 = 7,5$. A pegadinha é esquecer a divisão por $n$ e marcar $30$.",
    source_excerpt:
      "A média aritmética de $n$ valores soma todos os termos e divide por $n$",
    has_latex: true,
  },
];

export function getDemoQuestions(area: AreaId): StoredQuestion[] {
  return DEMO_QUESTIONS.filter((q) => q.area === area);
}
