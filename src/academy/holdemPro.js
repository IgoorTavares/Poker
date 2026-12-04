/**
 * Trilha "Hold'em na Prática e Avançado": continua a trilha básica de Texas Hold'em
 * com a mecânica da mesa, decisões práticas (pagar ou não), leitura de blefes e jogo avançado.
 * Mesmo formato dos módulos de curriculum.js.
 */
const q = (question, opts, ans, explain) => ({ q: question, opts, ans, explain });

export const HOLDEM_PRO = [
  {
    id: 'hp-1', level: 'Iniciante', title: 'A Mesa e o Dealer: a Sequência de uma Mão',
    sections: [
      ['O botão (dealer)', 'O disco “D” marca quem é o dealer da mão. Ele define quem paga os blinds e a ordem em que todos falam. A cada mão o botão anda um lugar no sentido horário (para a esquerda).'],
      ['Antes das cartas', 'O jogador à esquerda do botão posta o Small Blind e o seguinte posta o Big Blind. Depois o dealer distribui UMA carta por vez, começando pelo Small Blind, até cada jogador ter duas.'],
      ['Quem fala primeiro', 'No pré-flop começa o jogador à esquerda do Big Blind (UTG) e o Big Blind fala por último. Do flop em diante, começa o primeiro jogador ativo à esquerda do botão, e o botão fala por último.'],
      ['Cartas queimadas', 'Antes de abrir o flop, o turn e o river, o dealer descarta (queima) 1 carta virada para baixo. São 3 cartas queimadas numa mão completa: isso impede que alguém se aproveite de uma carta marcada.'],
      ['Heads-up (2 jogadores)', 'Regra especial: o botão é o Small Blind. A primeira carta vai para o Big Blind; o botão fala primeiro no pré-flop e por último em todas as outras rodadas.']
    ],
    example: '6 jogadores: Ana (botão), Beto, Caio, Dani, Edu, Fabi. Beto posta o SB e Caio o BB. Beto recebe a primeira carta. No pré-flop Dani fala primeiro e Caio por último. No flop, se Beto ainda estiver na mão, ele fala primeiro; Ana fala por último. Na próxima mão, o botão vai para Beto.',
    practice: { label: 'Treino da sequência da mesa', action: 'train:dealer' },
    quiz: [
      q('Quem fala primeiro no pré-flop (mesa com 6 jogadores)?', ['O Small Blind', 'O jogador à esquerda do Big Blind', 'O botão'], 1, 'Os blinds já colocaram fichas; a ação começa logo depois do Big Blind.'),
      q('Quantas cartas o dealer queima numa mão que vai até o river?', ['1', '3', '5'], 1, 'Uma antes do flop, uma antes do turn e uma antes do river.'),
      q('No heads-up, o botão é…', ['O Big Blind', 'O Small Blind', 'Nenhum dos blinds'], 1, 'E por isso fala primeiro no pré-flop e por último depois do flop.'),
      q('Mesa com 6 jogadores, mão até o river. Quantas cartas saem do baralho?', ['17', '20', '23'], 1, '12 para os jogadores + 5 na mesa + 3 queimadas = 20.')
    ]
  },
  {
    id: 'hp-2', level: 'Iniciante', title: 'Showdown, Pote Dividido e Regras de Mesa',
    sections: [
      ['Quem mostra primeiro', 'No showdown, mostra primeiro quem fez a última aposta ou aumento na última rodada. Se todos deram check no river, mostra primeiro o jogador ativo mais à esquerda do botão.'],
      ['As cartas falam', 'Vale a mão que está nas cartas, não a que o jogador anunciou. Se alguém disser “tenho um par” mas tiver um flush, vale o flush. Nunca jogue suas cartas fora antes de o pote ser entregue.'],
      ['Pote dividido', 'Mãos de 5 cartas iguais dividem o pote. Se sobrar uma ficha que não divide, ela vai para o primeiro vencedor à esquerda do botão.'],
      ['Ação fora da vez e string bet', 'Agir antes da sua vez atrapalha a mão e pode prender você àquela ação. “String bet” é colocar fichas aos poucos sem anunciar o aumento: vale só o call. Anuncie em voz alta “aumento para X”.']
    ],
    example: 'River: Beto aposta e Caio paga. Beto mostra primeiro. Mesa A♠ K♦ Q♣ J♥ 10♠: os dois têm a sequência da mesa (Ás alto) e dividem o pote, mesmo com cartas diferentes na mão.',
    practice: { label: 'Jogar uma mesa 6-max', action: 'play:holdem:intermediate:6' },
    quiz: [
      q('Todos deram check no river. Quem mostra primeiro?', ['Quem apostou no turn', 'O jogador ativo mais à esquerda do botão', 'O botão'], 1, ''),
      q('Um jogador anuncia “dois pares”, mas tem uma sequência. O que vale?', ['Dois pares, porque ele anunciou', 'A sequência: as cartas falam', 'A mão é anulada'], 1, ''),
      q('Colocar fichas aos poucos sem anunciar o aumento vale como…', ['Aumento', 'Call (string bet)', 'Fold'], 1, 'Anuncie o valor antes de mexer nas fichas.')
    ]
  },
  {
    id: 'hp-3', level: 'Intermediário', title: 'Pot Odds na Prática: Vale a Pena Pagar?',
    sections: [
      ['O passo a passo', '1) Some tudo o que está no pote, incluindo a aposta do adversário. 2) Pot odds = o que você paga ÷ (pote + o que você paga). 3) Estime sua equidade (outs, regra do 2 e do 4 ou o range do adversário). 4) Se a equidade for maior ou igual às pot odds, pagar é lucrativo.'],
      ['Tabela de bolso', 'Quanto você precisa vencer para pagar cada tamanho de aposta: 1/4 do pote → 16,7%; 1/3 → 20%; 1/2 → 25%; 2/3 → 28,6%; o pote → 33,3%; 2× o pote → 40%.'],
      ['Odds em “contra”', '“3 para 1” significa que você perde 3 vezes para cada 1 que ganha: 1 ÷ (3 + 1) = 25%. Para converter, divida 1 pela soma.'],
      ['Implied odds', 'Quando você vai ganhar MAIS fichas nas próximas rodadas se acertar, pode pagar com um pouco menos de equidade. Funciona com projetos escondidos e adversários que pagam. Reverse implied odds é o contrário: quando você acerta e mesmo assim perde para uma mão melhor.']
    ],
    example: 'Pote 100, vilão aposta 50. Você paga 50 para disputar 200: pot odds de 25%. Com flush draw no turn (9 outs, 1 carta): 9 ÷ 46 = 19,6% → sem implied odds, desista. Com 2 cartas por vir (vilão all-in no flop): ~35% → pague.',
    practice: { label: 'Treino “Vale a pena pagar?”', action: 'train:callworth' },
    quiz: [
      q('Pote 300, aposta de 100. Quais são as pot odds?', ['33%', '25%', '20%'], 2, '100 ÷ (300 + 100 + 100) = 20%.'),
      q('Contra uma aposta de meio pote, você precisa vencer pelo menos…', ['25%', '33%', '50%'], 0, '0,5 ÷ (1 + 0,5 + 0,5) = 25%.'),
      q('Sua equidade é 30% e as pot odds são 25%. Você deve…', ['Desistir', 'Pagar', 'Tanto faz'], 1, 'Equidade ≥ pot odds → +EV.'),
      q('“Implied odds” são…', ['As fichas que você espera ganhar depois, se acertar', 'A vantagem da casa', 'O valor do Big Blind'], 0, '')
    ]
  },
  {
    id: 'hp-4', level: 'Intermediário', title: 'Mão Boa Não Basta: Força Relativa',
    sections: [
      ['Absoluta x relativa', 'Top pair é uma mão “boa” no absoluto. Mas o que decide é como ela se sai contra as mãos que o adversário realmente pode ter NESSA situação.'],
      ['Dominação', 'A-J contra A-K perde por causa do kicker em cerca de 3 de cada 4 vezes. Mãos que jogam bem sozinhas viram armadilhas contra ranges fortes (ex.: K-J contra um aumento do UTG).'],
      ['A mesa muda o valor', 'Top pair numa mesa J♥ 10♥ 9♠ 8♥ quase não vale: muitas sequências e flushes já estão prontos. A mesma mão numa mesa J♦ 7♠ 2♣ é forte.'],
      ['Quem está apostando', 'O mesmo all-in significa coisas diferentes: um jogador conservador quase só faz isso com mãos muito fortes; um agressivo também com projetos e blefes. Ajuste seus calls ao perfil.']
    ],
    example: 'Você tem A♣ J♦ em J♥ 10♥ 9♠ 8♥. Você tem par de Valetes com o melhor kicker, mas qualquer Q, 7, dois copas ou dois pares melhores te vencem. Contra uma aposta grande de um jogador conservador, desista.',
    practice: { label: 'Treino “Vale a pena pagar?”', action: 'train:callworth' },
    quiz: [
      q('A-J contra A-K, sem par na mesa: quem está à frente?', ['A-J', 'A-K (kicker maior)', 'Empatam'], 1, 'Dominação: dividem o Ás, mas o kicker do A-K é maior.'),
      q('Um NIT vai all-in no river. Seu top pair deve…', ['Pagar sempre', 'Considerar desistir: o range dele é muito forte', 'Aumentar'], 1, ''),
      q('A mesma mão vale mais numa mesa…', ['Seca (J♦ 7♠ 2♣)', 'Conectada e de um naipe (J♥ 10♥ 9♥)', 'Tanto faz'], 0, '')
    ]
  },
  {
    id: 'hp-5', level: 'Intermediário', title: 'Textura do Board',
    sections: [
      ['Seco x molhado', 'Mesa seca: cartas desconectadas e de naipes diferentes (K♦ 7♣ 2♠). Poucos projetos, a mão que está na frente costuma continuar na frente. Mesa molhada: conectada e/ou com naipes iguais (9♥ 8♥ 6♣). Muitos projetos, tudo muda a cada carta.'],
      ['Mesa pareada e monotone', 'Mesa pareada (8♠ 8♦ 3♣) tem poucas mãos fortes; blefes funcionam melhor. Monotone (3 do mesmo naipe) assusta: quem não tem o naipe joga com cautela.'],
      ['Quem o flop favorece', 'Cartas altas (A, K, Q) favorecem quem aumentou no pré-flop, que tem mais AA, KK, AK. Cartas baixas e conectadas favorecem quem pagou no Big Blind, que tem mais 7-6, 5-4.'],
      ['Ajuste de aposta', 'Mesa seca e favorável: aposta pequena (1/3) com muita frequência. Mesa molhada: aposte maior e menos vezes, para cobrar dos projetos.']
    ],
    example: 'Você abriu no Button com K♣ Q♦ e o BB pagou. Flop A♠ 7♦ 2♣: seco e favorável a você. C-bet de 1/3 do pote. Se fosse 8♥ 7♥ 6♠, o BB acerta muito mais: dê check com mais frequência.',
    practice: { label: 'Jogar contra bots Estratégicos', action: 'play:holdem:strategic' },
    quiz: [
      q('Qual mesa é mais “molhada”?', ['K♦ 7♣ 2♠', '9♥ 8♥ 6♣', 'A♠ A♦ 3♣'], 1, 'Conectada e com dois do mesmo naipe.'),
      q('Um flop A-K-x costuma favorecer…', ['Quem pagou no BB', 'Quem aumentou no pré-flop', 'Ninguém'], 1, ''),
      q('Em mesa seca e favorável, a c-bet costuma ser…', ['Pequena e frequente', 'Sempre all-in', 'Nunca'], 0, '')
    ]
  },
  {
    id: 'hp-6', level: 'Intermediário', title: 'Gestão de Banca, Variância e Tilt',
    sections: [
      ['Variância', 'Mesmo jogando bem, você vai passar por sequências longas de derrotas. Em poucas centenas de mãos, a sorte pesa mais do que a habilidade.'],
      ['Gestão de banca', 'Jogadores profissionais mantêm muitos buy-ins na banca (por exemplo, 30 ou mais para cash game) para não quebrar numa fase ruim. Aqui as fichas são virtuais, mas o hábito é o mesmo: não coloque toda a banca numa mesa.'],
      ['Tilt', 'Tilt é jogar pior por causa de emoção: raiva depois de uma bad beat, pressa para recuperar. Sinais: pagar sem odds, blefar demais, aumentar os limites. A solução é parar e fazer uma pausa.'],
      ['Regras práticas', 'Defina um limite de perda e de tempo por sessão. Revise as mãos no dia seguinte, com calma. Julgue suas decisões pelo EV, não pelo resultado.']
    ],
    example: 'Você perdeu 3 all-ins seguidos sendo favorito. As decisões foram +EV; o resultado foi variância. Se sentir vontade de “recuperar” jogando mãos piores, é hora de pausa.',
    practice: { label: 'Treino de estimativa de equidade', action: 'train:equity' },
    quiz: [
      q('Perder com uma decisão +EV significa…', ['Que a decisão foi errada', 'Variância: a decisão foi boa', 'Que o jogo é injusto'], 1, ''),
      q('Um sinal clássico de tilt é…', ['Fazer pausas', 'Pagar sem odds para “recuperar”', 'Revisar mãos'], 1, ''),
      q('Gestão de banca serve para…', ['Não quebrar numa fase ruim', 'Ganhar todas as mãos', 'Evitar blefes'], 0, '')
    ]
  },
  {
    id: 'hp-7', level: 'Avançado', title: 'Tamanho de Apostas (Sizing)',
    sections: [
      ['Por que o tamanho importa', 'Apostas pequenas ganham mais vezes de mãos fracas e custam pouco quando você erra. Apostas grandes cobram mais dos projetos e das mãos médias, mas só são pagas por mãos boas.'],
      ['Linear x polarizado', 'Aposte pequeno com um range “linear” (muitas mãos de valor médio). Aposte grande com um range “polarizado” (nuts ou blefe): as mãos médias preferem check.'],
      ['Geometria até o all-in', 'Para colocar todas as fichas em duas rodadas, aposte a mesma fração f do pote: (1 + 2f)² = 1 + 2 × stack ÷ pote. Com pote 100 e stack 400: (1 + 2f)² = 9 → f = 1, ou seja, aposta do tamanho do pote no turn e no river.'],
      ['Overbet', 'Apostar mais que o pote faz sentido quando você tem muitas mãos nuts e o adversário tem poucas (ex.: a carta que completou o flush só está no seu range).']
    ],
    example: 'Pote 200 no turn, stacks de 800. Para chegar ao all-in no river: (1 + 2f)² = 1 + 1600/200 = 9 → f = 1. Aposte 200 no turn (pote vira 600) e 600 no river = 800, all-in.',
    practice: { label: 'Jogar contra o Pro GTO', action: 'play:holdem:gto' },
    quiz: [
      q('Range polarizado combina com aposta…', ['Pequena', 'Grande', 'Zero'], 1, ''),
      q('Pote 100, stacks de 400, duas rodadas até o all-in: que fração apostar?', ['1/3 do pote', '1/2 do pote', 'O pote'], 2, '(1 + 2f)² = 9 → f = 1.'),
      q('Overbet faz mais sentido quando…', ['Você tem muitas mãos nuts e o vilão poucas', 'Você tem par médio', 'Há vários adversários'], 0, '')
    ]
  },
  {
    id: 'hp-8', level: 'Avançado', title: 'Identificando Blefes na Prática',
    sections: [
      ['A história faz sentido?', 'Repasse a mão: que mãos o vilão pode ter que jogariam EXATAMENTE assim? Se a linha de valor é estranha (ex.: deu check-call com o nuts e agora aposta grande numa carta neutra), os blefes ganham peso.'],
      ['Projetos que falharam', 'Quando o river não completa flush nem sequência, quem apostou com projeto ficou sem nada — e só ganha blefando. Mesas cheias de projetos falhos têm mais blefes no river.'],
      ['Quanto o blefe precisa funcionar', 'Uma aposta B num pote P dá lucro se funcionar mais que B ÷ (P + B) das vezes. Meio pote: 33%. Pote: 50%. Por isso você precisa defender mais contra apostas pequenas.'],
      ['Perfis e tells', 'Conservadores quase não blefam o river; agressivos blefam muito; recreativos pagam demais e blefam pouco e mal. Padrões de aposta valem mais que tells físicos — que podem ser falsos.'],
      ['Bloqueadores', 'Se você tem cartas que o vilão precisaria para ter valor (ex.: o Ás do naipe do flush), sobram mais blefes no range dele: pagar fica melhor.']
    ],
    example: 'Mesa 9♥ 8♥ 3♣ 2♠ K♦. Um LAG apostou flop e turn e aposta 3/4 do pote no river. Os copas falharam: muitos dos projetos dele viraram blefe. Com A♣ 9♣ (par de Noves) você só precisa vencer 30%: pague.',
    practice: { label: 'Treino de identificação de blefes', action: 'train:bluff' },
    quiz: [
      q('Uma aposta do tamanho do pote precisa funcionar quantas vezes para dar lucro?', ['33%', '50%', '67%'], 1, 'B ÷ (P + B) = 1 ÷ 2.'),
      q('No river, os projetos de flush falharam. Isso tende a…', ['Diminuir os blefes', 'Aumentar os blefes de quem apostava o projeto', 'Não muda nada'], 1, ''),
      q('Qual perfil quase nunca blefa grande no river?', ['Agressivo (LAG)', 'Conservador (NIT)', 'Tubarão'], 1, ''),
      q('Ter o Ás do naipe do flush na mão…', ['Bloqueia o flush máximo do vilão', 'Não importa', 'Aumenta os flushes do vilão'], 0, '')
    ]
  },
  {
    id: 'hp-9', level: 'Avançado', title: '3-bet, 4-bet e a Guerra Pré-Flop',
    sections: [
      ['3-bet por valor e por blefe', '3-bet é o reaumento. Por valor: QQ+, AK (e mais mãos contra quem abre muito). Por blefe: mãos que jogam bem quando pagas e bloqueiam mãos fortes, como A-5 do mesmo naipe (bloqueia AA e AK).'],
      ['Tamanhos', 'Em posição, 3-bet de ~3× o aumento original. Fora de posição, ~4×, para cobrar a desvantagem. 4-bet costuma ser ~2,2× a 2,5× o 3-bet.'],
      ['Contra 3-bet', 'Pague com mãos que jogam bem pós-flop (pares médios, suited connectors fortes) quando estiver em posição e os stacks forem fundos. Desista das mãos dominadas (A-J, K-Q fora de posição contra um range forte).'],
      ['Stacks', 'Com 100 BB, um 4-bet já compromete boa parte das fichas. Com stacks curtos (~25 BB), 4-bet costuma ser all-in direto.']
    ],
    example: 'O CO abre para 60 e você está no Button com A♠ 5♠. Um 3-bet para 180 pressiona: se ele pagar, você joga em posição com uma mão de flush e sequência; e o A♠ diminui as combinações de AA e AK dele.',
    practice: { label: 'Jogar contra o perfil Agressivo', action: 'play:holdem:aggressive' },
    quiz: [
      q('Por que A-5 do mesmo naipe é um bom 3-bet de blefe?', ['É a melhor mão', 'Bloqueia AA e AK e joga bem quando paga', 'Porque 5 é carta alta'], 1, ''),
      q('Fora de posição, o 3-bet costuma ser…', ['Menor', 'Maior (~4×)', 'Igual ao limp'], 1, ''),
      q('Um 4-bet típico é cerca de…', ['1,2× o 3-bet', '2,2× a 2,5× o 3-bet', '10× o 3-bet'], 1, '')
    ]
  },
  {
    id: 'hp-10', level: 'Avançado', title: 'Posição e Iniciativa',
    sections: [
      ['Em posição (IP)', 'Quem fala por último vê a ação antes de decidir, controla o tamanho do pote e realiza mais equidade (vê cartas de graça quando quer).'],
      ['Fora de posição (OOP)', 'Jogue um range mais forte, use check-call e check-raise. Apostar primeiro (donk bet) só faz sentido quando a carta favorece muito o seu range.'],
      ['Iniciativa', 'Quem aumentou por último no pré-flop tem a “história” forte e pode apostar com frequência no flop (c-bet). Sem iniciativa, procure probe bets quando o agressor desiste de apostar.'],
      ['Delayed c-bet', 'Se o agressor deu check no flop, ele pode apostar no turn quando a carta ajuda o range dele — uma aposta atrasada que parece forte.']
    ],
    example: 'Você pagou no BB contra o Button. Flop 9♠ 6♦ 5♣ (bom para o BB). Você tem 8♣ 7♦ (sequência). Check-raise faz o pote crescer e protege sua mão contra cartas altas.',
    practice: { label: 'Jogar Heads-Up', action: 'play:holdem:advanced:2' },
    quiz: [
      q('A principal vantagem de jogar em posição é…', ['Pagar menos blinds', 'Ver a ação dos outros antes de decidir', 'Receber cartas melhores'], 1, ''),
      q('Fora de posição, prefira…', ['Um range mais forte e check-raise', 'Jogar todas as mãos', 'Apostar sempre primeiro'], 0, ''),
      q('Delayed c-bet é…', ['Apostar no turn depois de dar check no flop como agressor', 'Pagar atrasado', 'Desistir no river'], 0, '')
    ]
  },
  {
    id: 'hp-11', level: 'Expert', title: 'SPR e Comprometimento',
    sections: [
      ['Calculando o SPR', 'SPR = stack efetivo (o menor entre você e o adversário) ÷ pote no flop. Ele diz quantas apostas “cabem” até o all-in.'],
      ['Faixas práticas', 'SPR baixo (até ~3): top pair forte já se compromete. SPR médio (4 a 8): top pair joga pote médio; queira dois pares ou mais para ir all-in. SPR alto (10+): só mãos muito fortes vão all-in; projetos e mãos escondidas ganham valor.'],
      ['Planeje a mão', 'Antes de apostar no flop, decida: “se ele der raise, eu vou all-in?”. Se a resposta for não, aposte menos ou dê check, em vez de construir um pote que você não quer jogar.'],
      ['SPR muda o pré-flop', 'Pares baixos e suited connectors precisam de SPR alto (implied odds). Mãos de cartas altas como A-K jogam melhor com SPR baixo.']
    ],
    example: 'Pote 300 no flop, stacks efetivos de 900: SPR 3. Com A♥ K♣ em K♦ 8♠ 4♣, é plano de all-in. Com stacks de 3.000 (SPR 10), a mesma mão quer controlar o pote.',
    practice: { label: 'Mesa Expert', action: 'play:holdem:expert:6' },
    quiz: [
      q('Pote 200 no flop, stacks efetivos de 1.000. Qual o SPR?', ['2', '5', '10'], 1, '1.000 ÷ 200 = 5.'),
      q('Com SPR muito alto, top pair deve…', ['Ir all-in sempre', 'Controlar o pote', 'Desistir'], 1, ''),
      q('Que mãos ganham valor com SPR alto?', ['Pares baixos e suited connectors (implied odds)', 'Só A-K', 'Nenhuma'], 0, '')
    ]
  },
  {
    id: 'hp-12', level: 'Expert', title: 'Combinatória e Bloqueadores',
    sections: [
      ['Contando combinações', 'Cada par tem 6 combinações (AA = C(4,2)). Cada mão não pareada tem 16: 4 do mesmo naipe e 12 de naipes diferentes. No total, 1.326 mãos possíveis.'],
      ['Cartas da mesa removem combos', 'Se a mesa tem um Ás, sobram 3 Ases: AA passa a ter 3 combinações e A-K, 12 (3 × 4). Se você também tem um Ás, AA cai para 1 e A-K para 8.'],
      ['Valor x blefe em combos', 'Conte as combinações de valor e as de blefe que o vilão joga daquela forma. Se os blefes forem mais que as pot odds pedem, pagar é lucrativo.'],
      ['Bloqueadores na prática', 'Para pagar: prefira mãos que bloqueiam o valor dele e não bloqueiam os blefes. Para blefar: prefira cartas que bloqueiam as mãos com que ele pagaria.']
    ],
    example: 'Mesa K♠ 9♦ 4♣ 2♥ 7♠. Valor do vilão: KK (3 combos), 99 (3), 44 (3), K-9 (9) = 18 combos. Se ele também blefa com 8 combinações de Q-J/J-10 que falharam, 8 ÷ 26 ≈ 31% do range é blefe. Contra uma aposta de meio pote (precisa de 25%), um bluff-catcher paga.',
    practice: { label: 'Treino de identificação de blefes', action: 'train:bluff' },
    quiz: [
      q('Quantas combinações tem um par (ex.: QQ) sem cartas removidas?', ['4', '6', '12'], 1, 'C(4,2) = 6.'),
      q('Com um Ás na mesa, quantas combinações de A-K existem?', ['16', '12', '8'], 1, '3 Ases × 4 Reis = 12.'),
      q('Para blefar, é melhor ter cartas que…', ['Bloqueiam as mãos com que o vilão pagaria', 'Bloqueiam os blefes dele', 'Não importa'], 0, '')
    ]
  },
  {
    id: 'hp-13', level: 'Expert', title: 'Explorando Cada Perfil de Adversário',
    sections: [
      ['Recreativo (paga tudo)', 'Aposte valor grande e com frequência, até com mãos médias. Quase não blefe: ele não desiste. Quando ele muda de passivo para agressivo, acredite.'],
      ['Conservador (NIT)', 'Roube os blinds dele com frequência e desista quando ele mostrar força grande. Ele paga pouco: aposte valor menor.'],
      ['Agressivo (LAG)', 'Deixe ele apostar por você: pague mais vezes com bluff-catchers e faça armadilhas (check-raise) com mãos fortes. Evite blefar contra quem reaumenta muito.'],
      ['Estratégico, GTO e Tubarão', 'São difíceis de explorar. Jogue equilibrado: misture valor e blefe na proporção certa, defenda pela MDF e evite padrões fáceis de ler.']
    ],
    example: 'Mesma mão, dois rivais: com par de Reis no river, contra um Recreativo aposte 3/4 do pote por valor; contra um NIT que deu raise, desista. A mão é a mesma; o adversário muda a jogada certa.',
    practice: { label: 'Jogar mesa Mista', action: 'play:holdem:mixed:6' },
    quiz: [
      q('Contra um Recreativo que paga tudo, você deve…', ['Blefar muito', 'Apostar valor com frequência e blefar pouco', 'Dar check sempre'], 1, ''),
      q('Contra um NIT, uma boa estratégia é…', ['Roubar os blinds e respeitar a força dele', 'Pagar todos os all-ins', 'Nunca aumentar'], 0, ''),
      q('Contra um LAG que aposta muito…', ['Pague mais vezes e use armadilhas', 'Desista sempre', 'Blefe mais que ele'], 0, '')
    ]
  },
  {
    id: 'hp-14', level: 'Expert', title: 'Revisão de Mãos como um Profissional',
    sections: [
      ['Um método por rua', 'Para cada rua anote: o pote, o stack efetivo, as suas pot odds, o range provável do vilão e o que você queria alcançar (valor, blefe, controle do pote).'],
      ['Decisão x resultado', 'Avalie a decisão com a informação que você tinha na hora. Um call +EV que perdeu continua certo; um blefe que funcionou por sorte pode ter sido ruim.'],
      ['Procure padrões', 'Os erros repetidos valem mais que as mãos isoladas: pagar demais no river, c-bet em mesas ruins, abrir mãos fracas fora de posição.'],
      ['Ferramentas daqui', 'Use o Professor IA ao fim de cada mão, a calculadora de equidade e as Estatísticas (seus erros mais frequentes) para escolher o próximo módulo e treino.']
    ],
    example: 'Mão perdida com top pair contra um NIT: flop e turn com aposta de valor estavam certos. O erro foi pagar o all-in do river — o range dele naquela linha era quase só de mãos melhores.',
    practice: { label: 'Mesa Mestre (dificuldade máxima)', action: 'play:holdem:master:6' },
    quiz: [
      q('Ao revisar uma mão, você julga…', ['O resultado', 'A decisão com a informação da época', 'A sorte'], 1, ''),
      q('O que vale mais estudar?', ['Erros que se repetem', 'Uma mão rara', 'As mãos que você ganhou'], 0, ''),
      q('Na revisão, para cada rua anote…', ['Só as cartas', 'Pote, stacks, pot odds, range do vilão e objetivo', 'O nome do adversário'], 1, '')
    ]
  }
];
