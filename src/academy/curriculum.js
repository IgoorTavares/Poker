import { HOLDEM_PRO } from './holdemPro.js';

/**
 * Conteúdo da Academia. Cada módulo tem: teoria em seções, exemplo ilustrado,
 * prática sugerida (link para mesa/simulador) e questionário (aprovação: 2 de 3 ou mais).
 * Para adicionar conteúdo sem alterar o código, use o Painel Administrativo (Perfil → Admin).
 */

export const TRACKS = [
  { id: 'poker', icon: '♠', title: 'Poker — Texas Hold\'em', desc: 'Do básico ao GTO, em 15 módulos.' },
  { id: 'holdem-pro', icon: '♛', title: 'Hold\'em na Prática e Avançado', desc: 'Dealer, pot odds na prática, blefes, sizing, SPR e combinatória.' },
  { id: 'omaha', icon: '♣', title: 'Omaha', desc: 'Quatro cartas, exatamente duas na mão final.' },
  { id: 'blackjack', icon: '21', title: 'Blackjack', desc: 'Regras, estratégia básica e probabilidades.' },
  { id: 'roulette', icon: '◎', title: 'Roleta', desc: 'Tipos de roleta, apostas, EV e vantagem da casa.' },
  { id: 'baccarat', icon: '♦', title: 'Baccarat', desc: 'Player, Banker, Empate e vantagem da casa.' },
  { id: 'craps', icon: '⚄', title: 'Craps (dados)', desc: 'Pass Line, Don\'t Pass e probabilidades dos dados.' },
  { id: 'videopoker', icon: '▣', title: 'Video Poker', desc: 'Jacks or Better, Deuces Wild e estratégia.' },
  { id: 'slots', icon: '7', title: 'Slots', desc: 'RNG, RTP, volatilidade e variância.' }
];

const q = (question, opts, ans, explain) => ({ q: question, opts, ans, explain });

export const CURRICULUM = {
  'holdem-pro': HOLDEM_PRO,
  poker: [
    {
      id: 'pk-1', level: 'Iniciante', title: 'Introdução ao Poker',
      sections: [
        ['O que é o poker', 'Poker é um jogo de cartas de informação incompleta: você não vê as cartas dos adversários. Combina matemática (probabilidades), psicologia (leitura de comportamento) e disciplina.'],
        ['Sorte x habilidade', 'Em uma mão, qualquer um pode ganhar. Em milhares de mãos, quem toma decisões melhores vence. Uma decisão é boa quando tem Valor Esperado positivo (+EV), mesmo que perca daquela vez.'],
        ['Fichas virtuais', 'Aqui as fichas não têm valor em dinheiro. O objetivo é aprender a decidir bem, não “ganhar dinheiro”.']
      ],
      example: 'Você paga 100 para disputar um pote de 300 com 40% de chance de ganhar. Em 10 vezes iguais: ganha 4 × 400 = 1.600 e investe 10 × 100 = 1.000 → lucro médio de 60 por vez. É +EV, mesmo perdendo 6 de cada 10.',
      practice: { label: 'Jogar uma mão no modo Iniciante', action: 'play:holdem:beginner' },
      quiz: [
        q('O que define um jogador lucrativo no longo prazo?', ['Ganhar a maioria das mãos', 'Tomar decisões com Valor Esperado positivo (+EV)', 'Nunca blefar'], 1, 'Ganhar muitas mãos pequenas e perder as grandes dá prejuízo. O que conta é o EV das decisões.'),
        q('Uma decisão +EV que perdeu nesta mão foi…', ['Um erro', 'Uma boa decisão com resultado ruim (variância)', 'Impossível'], 1, 'Resultado e qualidade da decisão são coisas diferentes no curto prazo.'),
        q('O poker é um jogo de…', ['Informação completa', 'Informação incompleta', 'Pura sorte'], 1, 'Você não vê as cartas dos adversários.')
      ]
    },
    {
      id: 'pk-2', level: 'Iniciante', title: 'Hierarquia das Mãos',
      sections: [
        ['Do mais forte ao mais fraco', 'Royal Flush > Straight Flush > Quadra > Full House > Flush > Sequência > Trinca > Dois Pares > Um Par > Carta Alta.'],
        ['Kickers (desempate)', 'Com a mesma combinação, vence quem tem as cartas restantes mais altas. Ex.: par de Ases com Rei vence par de Ases com Dama.'],
        ['A mão é sempre de 5 cartas', 'Mesmo vendo 7 cartas, só as 5 melhores contam. Se a melhor mão está toda na mesa, os jogadores empatam e dividem o pote.']
      ],
      example: 'Mesa: K♠ K♦ 7♣ 7♥ 2♠. Você: A♣ 3♦. Adversário: Q♥ J♥. Os dois têm Dois Pares (K e 7); seu kicker Ás vence a Dama.',
      practice: { label: 'Treinar identificação de mãos', action: 'train:handid' },
      quiz: [
        q('Qual combinação vence um Flush?', ['Sequência', 'Trinca', 'Full House'], 2, 'Full House (trinca + par) é mais rara que Flush.'),
        q('A♠ 2♥ 3♦ 4♣ 5♠ é…', ['Carta alta', 'Sequência (a menor possível)', 'Não é sequência'], 1, 'O Ás pode ser a carta mais baixa da sequência (a “wheel”).'),
        q('Dois jogadores com par de Reis. Quem ganha?', ['Sempre empatam', 'Quem tiver os kickers mais altos', 'Quem apostou primeiro'], 1, 'Os kickers desempatam.')
      ]
    },
    {
      id: 'pk-3', level: 'Iniciante', title: 'Regras do Texas Hold\'em',
      sections: [
        ['Cartas', 'Cada jogador recebe 2 cartas fechadas (hole cards). Na mesa saem até 5 cartas comunitárias, que todos usam.'],
        ['Blinds', 'Antes das cartas, o Small Blind (SB) e o Big Blind (BB) colocam apostas obrigatórias. Elas garantem que sempre haja algo em disputa.'],
        ['Ações', 'Fold (desistir), Check (passar, se ninguém apostou), Call (pagar), Raise (aumentar) e All-in (apostar todas as fichas). No No-Limit, o aumento mínimo é igual ao último aumento.']
      ],
      example: 'Blinds 10/20. Você aumenta para 60 (aumento de 40). O próximo jogador que quiser reaumentar precisa ir a pelo menos 100.',
      practice: { label: 'Jogar Texas Hold\'em', action: 'play:holdem:beginner' },
      quiz: [
        q('Quantas cartas formam a mão final?', ['2', '5', '7'], 1, 'Sempre as 5 melhores entre as 7 disponíveis.'),
        q('Quando você pode dar Check?', ['Sempre', 'Quando não há aposta para pagar', 'Só no river'], 1, 'Se alguém apostou, você precisa pagar, aumentar ou desistir.'),
        q('Com blinds 10/20, alguém aumenta para 60. Qual o re-raise mínimo?', ['80', '100', '120'], 1, 'Último aumento foi de 40 (20→60), então o mínimo é 60 + 40 = 100.')
      ]
    },
    {
      id: 'pk-4', level: 'Iniciante', title: 'Funcionamento das Rodadas',
      sections: [
        ['Quatro rodadas de apostas', 'Pré-flop (só as cartas na mão), Flop (3 cartas na mesa), Turn (4ª carta) e River (5ª carta). Depois, o Showdown: quem sobrou mostra as cartas.'],
        ['Quem age primeiro', 'No pré-flop, o jogador à esquerda do Big Blind. Nas demais rodadas, o primeiro jogador ativo à esquerda do botão (dealer).'],
        ['Potes paralelos', 'Se alguém vai all-in com menos fichas, só pode ganhar de cada adversário o que apostou. O excedente forma um pote paralelo (side pot) entre os outros.']
      ],
      example: 'A tem 100 e vai all-in; B e C pagam 300 cada. Pote principal: 300 (A, B, C disputam). Pote paralelo: 400 (só B e C).',
      practice: { label: 'Jogar uma mesa 6-max', action: 'play:holdem:intermediate' },
      quiz: [
        q('Quantas cartas saem no Flop?', ['1', '3', '5'], 1, 'Flop = 3 cartas de uma vez.'),
        q('Quem age primeiro no Flop?', ['O Big Blind sempre', 'O primeiro ativo à esquerda do botão', 'Quem ganhou a última mão'], 1, 'A posição gira com o botão.'),
        q('Um jogador all-in com menos fichas pode ganhar…', ['O pote inteiro', 'Só o que cobriu de cada adversário', 'Nada'], 1, 'O restante vai para o pote paralelo.')
      ]
    },
    {
      id: 'pk-5', level: 'Iniciante', title: 'Posições na Mesa',
      sections: [
        ['Os nomes', 'Em uma mesa cheia: UTG, UTG+1, MP, LJ, HJ, CO (Cutoff), BTN (Button), SB e BB. O botão gira a cada mão.'],
        ['Por que importa', 'Quem age por último vê o que todos fizeram antes de decidir. Isso vale muito: no Button você joga mais mãos com lucro.'],
        ['Na prática', 'Posição inicial (UTG): poucas mãos, fortes. Posição final (CO/BTN): range mais amplo, inclusive para roubar os blinds.']
      ],
      example: 'K♣ 9♦ é fold em UTG numa mesa de 9, mas um raise razoável no Button quando todos desistiram antes.',
      practice: { label: 'Simulador de decisão pré-flop por posição', action: 'train:preflop' },
      quiz: [
        q('Qual é a posição mais lucrativa pós-flop?', ['SB', 'UTG', 'Button'], 2, 'O Button age por último em todas as rodadas pós-flop.'),
        q('Por que jogar menos mãos em UTG?', ['Porque é proibido', 'Porque muitos jogadores ainda vão agir depois de você', 'Porque o UTG paga blind'], 1, 'Mais jogadores atrás = mais chance de alguém ter mão forte.'),
        q('No heads-up (2 jogadores), o botão é…', ['O Big Blind', 'O Small Blind', 'Nenhum blind'], 1, 'Regra especial: botão = SB e age primeiro no pré-flop.')
      ]
    },
    {
      id: 'pk-6', level: 'Intermediário', title: 'Estratégias Pré-Flop',
      sections: [
        ['Abra com raise', 'Evite o limp (só pagar o BB). O raise toma a iniciativa, tira mãos fracas e pode ganhar o pote na hora.'],
        ['Ranges por posição', 'Uma régua simples é a fórmula de Chen. Abra com Chen ≥ 9 nas posições iniciais, ≥ 8 nas médias, ≥ 6 no Cutoff/Button.'],
        ['Contra aumento', 'Pague com mãos que jogam bem pós-flop e dê 3-bet com as premium (QQ+, AK). Mãos como K-9 contra aumento costumam estar dominadas.']
      ],
      example: 'A♥ K♥ = Chen 12 (premium). 7♣ 2♦ = Chen −1 (a pior mão). 8♠ 8♦ = Chen 8.',
      practice: { label: 'Simulador pré-flop', action: 'train:preflop' },
      quiz: [
        q('Por que evitar o limp como primeiro a entrar?', ['É proibido', 'Você perde a iniciativa e deixa os blinds verem o flop barato', 'Diminui seus outs'], 1, ''),
        q('Qual mão é mais forte pela fórmula de Chen?', ['A♥ K♥', '9♣ 9♦', '7♠ 6♠'], 0, 'AKs = 12, 99 = 9, 76s = 7.'),
        q('K♣ 9♦ contra um aumento de 4 BB em posição inicial:', ['3-bet', 'Fold', 'Call sempre'], 1, 'Fica dominada por AK, KQ, KJ…')
      ]
    },
    {
      id: 'pk-7', level: 'Intermediário', title: 'Estratégias Pós-Flop',
      sections: [
        ['C-bet', 'A continuation bet é a aposta no flop de quem aumentou no pré-flop. Funciona melhor em boards secos (ex.: K-7-2 de naipes diferentes).'],
        ['Valor x blefe', 'Aposte por valor quando mãos piores podem pagar. Aposte como blefe quando mãos melhores podem desistir. Se nenhum dos dois acontece, check.'],
        ['Controle do pote', 'Mãos médias (ex.: par médio) preferem pote pequeno: check e call em vez de aumentar.']
      ],
      example: 'Você aumentou com A♠ Q♠; flop K♦ 7♣ 2♥. Uma c-bet de 1/3 do pote costuma levar, porque o board favorece quem aumentou.',
      practice: { label: 'Jogar contra bots Intermediários', action: 'play:holdem:intermediate' },
      quiz: [
        q('Em qual board uma c-bet pequena funciona melhor?', ['Seco e desconectado (A-8-3)', 'Muito conectado e com 3 do mesmo naipe', 'Quando 4 jogadores pagaram'], 0, ''),
        q('Apostar por valor significa…', ['Fazer mãos melhores desistirem', 'Ser pago por mãos piores', 'Apostar o mínimo'], 1, ''),
        q('Com par médio, geralmente você deve…', ['Aumentar sempre', 'Controlar o tamanho do pote', 'Ir all-in'], 1, '')
      ]
    },
    {
      id: 'pk-8', level: 'Intermediário', title: 'Pot Odds e Outs',
      sections: [
        ['Pot odds', 'Pot odds = valor a pagar ÷ (pote + valor a pagar). Se você paga 50 num pote de 100, precisa vencer 50/150 = 33,3% das vezes.'],
        ['Outs', 'Outs são as cartas que melhoram sua mão para provavelmente vencer. Flush draw = 9 outs; sequência aberta = 8 outs.'],
        ['Regra do 4 e do 2', 'Estimativa rápida: no flop (2 cartas por vir), outs × 4; no turn (1 carta), outs × 2. O exato para 9 outs: 35,0% e 19,6%.']
      ],
      example: 'Turn: pote 120, vilão aposta 60. Você paga 60 para um pote de 240 → precisa de 25%. Flush draw com 1 carta: 19,6% → fold (sem implied odds).',
      practice: { label: 'Simulador de Pot Odds', action: 'train:potodds' },
      quiz: [
        q('Com 9 outs no turn, sua chance aproximada no river é…', ['9%', '18–20%', '36%'], 1, '9/46 = 19,6%.'),
        q('Pagar 50 num pote de 150 exige qual equidade?', ['25%', '33%', '50%'], 0, '50 / (150 + 50) = 25%.'),
        q('Equidade 30% e pot odds 25%: o call é…', ['+EV', '−EV', 'Indiferente'], 0, 'Equidade maior que as pot odds = call lucrativo.')
      ]
    },
    {
      id: 'pk-9', level: 'Intermediário', title: 'Probabilidades e Matemática do Poker',
      sections: [
        ['Números que todo jogador sabe', 'Receber um par: 5,9% (1 em 17). Receber AA: 0,45% (1 em 221). Par no bolso vira trinca no flop: 11,8%.'],
        ['Confrontos clássicos', 'Par vs duas cartas mais altas ≈ 55% x 45%. Par maior vs par menor ≈ 80% x 20%. AK vs par médio é quase cara ou coroa.'],
        ['Implied odds', 'São as fichas que você espera ganhar depois, se acertar. Justificam pagar um pouco abaixo das pot odds quando sua mão é “escondida” e o adversário tem muitas fichas.']
      ],
      example: 'Com 6♠ 6♥ você paga um aumento para tentar a trinca (11,8%). Só compensa se o adversário tiver fichas suficientes para pagar bem quando você acertar.',
      practice: { label: 'Calculadora de equidade', action: 'train:equity' },
      quiz: [
        q('Chance de receber um par no bolso?', ['1 em 17', '1 em 50', '1 em 221'], 0, ''),
        q('Quando as implied odds justificam um call?', ['Quando o adversário tem muitas fichas e tende a pagar se você acertar', 'Com carta alta sem outs', 'Nunca'], 0, ''),
        q('Par de 8 contra A-K (sem par) antes do flop é aproximadamente…', ['55% x 45%', '80% x 20%', '95% x 5%'], 0, '')
      ]
    },
    {
      id: 'pk-10', level: 'Intermediário', title: 'Leitura de Adversários',
      sections: [
        ['Perfis', 'Recreativo (joga muito e paga demais), Conservador/Nit (poucas mãos), Agressivo/LAG (aposta e blefa muito), Estratégico/TAG (seleciona e agride), GTO (equilibrado).'],
        ['Ajustes', 'Contra o recreativo, aposte por valor e blefe menos. Contra o conservador, respeite apostas grandes e roube mais blinds. Contra o agressivo, deixe-o apostar e pague com mãos médias-fortes.'],
        ['Sinais objetivos', 'Use o que é observável: frequência de entrada (VPIP), de aumento e tamanho das apostas.']
      ],
      example: 'Um jogador Conservador dá raise no river depois de só pagar a mão inteira: o range dele é quase só mãos muito fortes. Desista dos “bluff catchers”.',
      practice: { label: 'Jogar contra o modo Misto', action: 'play:holdem:mixed' },
      quiz: [
        q('Melhor ajuste contra um jogador conservador que aumenta no river?', ['Pagar com qualquer par', 'Desistir de mãos marginais', 'Blefar all-in'], 1, ''),
        q('Contra um jogador que paga tudo, você deve…', ['Blefar muito', 'Apostar mais por valor e blefar menos', 'Nunca apostar'], 1, ''),
        q('VPIP alto indica…', ['Jogador que entra em muitas mãos', 'Jogador muito seletivo', 'Jogador que nunca aposta'], 0, '')
      ]
    },
    {
      id: 'pk-11', level: 'Avançado', title: 'Blefe e Identificação de Blefes',
      sections: [
        ['Semi-blefe', 'Apostar com um projeto (draw) que ainda pode virar a melhor mão. Ganha de duas formas: o adversário desiste ou você acerta.'],
        ['Blefe que conta história', 'Seu blefe precisa ser coerente com as ações anteriores e com as cartas que completaram o board.'],
        ['Bloqueadores', 'Ter uma carta que reduz as combinações fortes do adversário (ex.: o Ás do naipe do flush) torna o blefe — e o hero call — melhores.']
      ],
      example: 'Board A♥ 9♥ 4♣ 2♠ K♥. Com Q♥ você bloqueia o flush de Dama; um blefe grande representa o flush que chegou no river.',
      practice: { label: 'Jogar contra o perfil Agressivo', action: 'play:holdem:aggressive' },
      quiz: [
        q('O que torna um blefe no river mais crível?', ['Apostar sem história', 'Ter bloqueadores e representar cartas que completaram o board', 'Apostar 1 ficha'], 1, ''),
        q('Semi-blefe é…', ['Blefe sem nenhuma chance de melhorar', 'Aposta com projeto que ainda pode vencer', 'Um call pequeno'], 1, ''),
        q('Um bloqueador…', ['Aumenta as mãos fortes do vilão', 'Reduz as combinações fortes do vilão', 'Não tem efeito'], 1, '')
      ]
    },
    {
      id: 'pk-12', level: 'Avançado', title: 'Construção de Ranges',
      sections: [
        ['Pense em ranges', 'Em vez de “ele tem AK”, pense “ele tem este conjunto de mãos”. Você joga sua mão contra o range inteiro.'],
        ['Range polarizado', 'Mãos muito fortes + blefes; usado em apostas grandes. As mãos médias ficam no check/call.'],
        ['Range linear', 'As melhores mãos em ordem, sem blefes puros; comum em apostas pequenas e contra jogadores que pagam demais.']
      ],
      example: 'Aposta de 2× o pote no river: geralmente nuts ou blefe. Raramente um par médio.',
      practice: { label: 'Calculadora de equidade', action: 'train:equity' },
      quiz: [
        q('Range polarizado contém…', ['Só pares médios', 'Mãos muito fortes e blefes', 'Todas as mãos'], 1, ''),
        q('Contra um jogador que paga tudo, prefira um range…', ['Linear, por valor', 'Só de blefes', 'Polarizado com muitos blefes'], 0, ''),
        q('Pensar em ranges significa…', ['Adivinhar a mão exata', 'Considerar todas as mãos possíveis do adversário', 'Ignorar o adversário'], 1, '')
      ]
    },
    {
      id: 'pk-13', level: 'Avançado', title: 'Estratégia de Torneios',
      sections: [
        ['Blinds crescentes', 'Os blinds sobem; o tamanho do seu stack em big blinds (BB) define o jogo. Com menos de ~15 BB, a estratégia vira “push/fold”.'],
        ['ICM', 'O Independent Chip Model converte fichas em valor de premiação. Perto do prêmio, perder fichas custa mais do que ganhar a mesma quantidade vale.'],
        ['Bolha', 'Perto da premiação, stacks médios devem evitar confrontos arriscados; stacks grandes podem pressionar.']
      ],
      example: 'Com 10 BB no Button e A♦ 8♣, o padrão é all-in em vez de um raise pequeno.',
      practice: { label: 'Jogar um Sit & Go', action: 'play:holdem:intermediate:6:sng' },
      quiz: [
        q('O que é ICM?', ['O valor em premiação do seu stack', 'A velocidade do baralho', 'Um tipo de blefe'], 0, ''),
        q('Com ~10 BB, a estratégia mais comum é…', ['Limp e fold', 'Push/fold (all-in ou desistir)', 'Raise mínimo'], 1, ''),
        q('Na bolha, um stack médio deve…', ['Arriscar tudo', 'Evitar confrontos marginais', 'Pagar todos os all-ins'], 1, '')
      ]
    },
    {
      id: 'pk-14', level: 'Avançado', title: 'Introdução ao GTO',
      sections: [
        ['O que é', 'Game Theory Optimal: estratégia equilibrada que não pode ser explorada. Não tenta “ler” o adversário; tenta não dar brechas.'],
        ['Equilíbrio valor/blefe', 'Para uma aposta de tamanho s (fração do pote), a proporção de blefes que deixa o adversário indiferente é s ÷ (1 + 2s). Aposta do tamanho do pote: 1/3 de blefes.'],
        ['MDF', 'Minimum Defense Frequency = pote ÷ (pote + aposta). Contra uma aposta do tamanho do pote, defenda ~50% do range para não ser explorado por blefes.']
      ],
      example: 'Vilão aposta 50 num pote de 100. MDF = 100/150 = 67%: desistir mais do que 33% das vezes deixa os blefes dele lucrativos.',
      practice: { label: 'Jogar contra o Pro GTO', action: 'play:holdem:gto' },
      quiz: [
        q('Objetivo principal do GTO?', ['Adivinhar cartas', 'Ser equilibrado e difícil de explorar', 'Jogar todas as mãos'], 1, ''),
        q('Aposta do tamanho do pote: proporção equilibrada de blefes?', ['1/3', '1/2', '2/3'], 0, '1 / (1 + 2) = 1/3.'),
        q('MDF contra aposta de meio pote?', ['50%', '67%', '33%'], 1, '100 / (100 + 50) ≈ 67%.')
      ]
    },
    {
      id: 'pk-15', level: 'Avançado', title: 'Análise Avançada de Mãos',
      sections: [
        ['SPR', 'Stack-to-Pot Ratio = stack efetivo ÷ pote no flop. SPR baixo (< 4) favorece compromisso com top pair; SPR alto pede mãos mais fortes para ir all-in.'],
        ['Textura do board', 'Boards secos mudam pouco; boards molhados (conectados/naipados) mudam muito a cada carta.'],
        ['Revisão', 'Revise as mãos com o Professor IA: compare equidade × pot odds em cada decisão e identifique padrões de erro.']
      ],
      example: 'Pote 200 no flop, stacks de 600: SPR 3. Com top pair e bom kicker, ir all-in é geralmente correto.',
      practice: { label: 'Mesa Avançada 9 jogadores', action: 'play:holdem:advanced:9' },
      quiz: [
        q('O que mede o SPR?', ['Stack efetivo em relação ao pote', 'Número de jogadores', 'Tempo da rodada'], 0, ''),
        q('Com SPR baixo e top pair forte, normalmente…', ['Desiste', 'Se compromete com o pote', 'Só dá check'], 1, ''),
        q('Board “molhado” é…', ['Seco e desconectado', 'Conectado e com naipes que permitem muitos projetos', 'Com par'], 1, '')
      ]
    }
  ],

  omaha: [
    {
      id: 'om-1', level: 'Iniciante', title: 'Regras do Omaha',
      sections: [
        ['Quatro cartas', 'Cada jogador recebe 4 cartas fechadas. As rodadas são iguais às do Hold\'em.'],
        ['Regra de ouro', 'A mão final usa EXATAMENTE 2 cartas da mão e 3 da mesa. Quatro copas na mão + uma na mesa não é flush.'],
        ['Pot-Limit', 'O Omaha costuma ser Pot-Limit: o aumento máximo é o tamanho do pote (contando o seu call).']
      ],
      example: 'Mão: A♥ K♥ Q♥ J♥. Mesa: 2♥ 7♣ 8♦ 9♠ 3♣. Você NÃO tem flush (só uma copas na mesa).',
      practice: { label: 'Jogar Omaha', action: 'play:omaha:beginner' },
      quiz: [
        q('Quantas cartas da mão você usa no Omaha?', ['De 0 a 4', 'Exatamente 2', 'Exatamente 3'], 1, ''),
        q('No Pot-Limit, o aumento máximo é…', ['Todas as fichas', 'O tamanho do pote', '2× o big blind'], 1, ''),
        q('Mesa com 4 copas e você tem uma copas na mão: é flush?', ['Sim', 'Não', 'Só se for Ás'], 1, 'Precisaria de 2 copas na mão.')
      ]
    },
    {
      id: 'om-2', level: 'Intermediário', title: 'Estratégia no Omaha',
      sections: [
        ['Equidades próximas', 'Como todos têm 4 cartas, as equidades pré-flop ficam próximas (raramente acima de 65% heads-up). Jogue mãos conectadas e de duplo naipe.'],
        ['Jogue pelas nuts', 'No Omaha, mãos boas no Hold\'em (como top pair) perdem valor. Projetos para a melhor mão possível (nuts) são o que vence.'],
        ['Cuidado com o segundo melhor', 'Flush que não é de Ás costuma perder em potes grandes multiway.']
      ],
      example: 'A♠ A♥ K♠ Q♥ (duplo naipe e conectada) é uma das melhores mãos iniciais.',
      practice: { label: 'Jogar Omaha Intermediário', action: 'play:omaha:intermediate' },
      quiz: [
        q('Melhores mãos iniciais de Omaha são…', ['Desconectadas', 'Conectadas e de duplo naipe', 'Quatro cartas do mesmo naipe'], 1, 'Quatro do mesmo naipe reduz as chances de flush.'),
        q('Por que jogar pelas nuts?', ['Porque mãos médias perdem com frequência', 'Porque é obrigatório', 'Porque o pote é pequeno'], 0, ''),
        q('Equidades pré-flop no Omaha são…', ['Muito distantes', 'Próximas entre si', 'Sempre 50%'], 1, '')
      ]
    }
  ],

  blackjack: [
    {
      id: 'bj-1', level: 'Iniciante', title: 'Regras e Valor das Cartas',
      sections: [
        ['Objetivo', 'Somar mais que o dealer sem passar de 21. Passou de 21, perdeu (estourou).'],
        ['Valores', 'Cartas 2–10 valem o número; J, Q e K valem 10; o Ás vale 1 ou 11. Mão com Ás contando 11 é “soft” (ex.: A-6 = soft 17).'],
        ['Blackjack', 'Ás + carta de valor 10 nas duas primeiras cartas. Paga 3:2. Após um split, 21 em duas cartas não é blackjack.']
      ],
      example: 'A♠ 6♦ = soft 17. Pedindo um 9: 1 + 6 + 9 = 16 (o Ás passou a valer 1).',
      practice: { label: 'Jogar Blackjack', action: 'play:blackjack' },
      quiz: [
        q('Quanto vale A + 6?', ['7 ou 17 (soft 17)', 'Só 17', 'Só 7'], 0, ''),
        q('Blackjack paga…', ['1:1', '3:2', '2:1'], 1, ''),
        q('J + Q + 5 =', ['25 (estourou)', '15', '21'], 0, '')
      ]
    },
    {
      id: 'bj-2', level: 'Iniciante', title: 'Hit, Stand, Double e Split',
      sections: [
        ['Hit e Stand', 'Hit: pedir carta. Stand: parar com o total atual.'],
        ['Double', 'Dobra a aposta e recebe exatamente mais uma carta. Bom com 10 ou 11 contra dealer fraco.'],
        ['Split', 'Com duas cartas iguais, separa em duas mãos com aposta igual. Sempre divida Ases e 8s; nunca divida 10s e 5s.']
      ],
      example: '8♠ 8♥ contra 10 do dealer: 16 é a pior mão; dividir dá duas mãos que começam com 8 — perde menos no longo prazo.',
      practice: { label: 'Flashcards de estratégia básica', action: 'train:blackjack' },
      quiz: [
        q('Quando dobrar com 11?', ['Contra 2 a 10 do dealer', 'Nunca', 'Só contra Ás'], 0, 'Com 6 baralhos e dealer parando em soft 17, 11 contra Ás é hit.'),
        q('Par de 10 deve ser…', ['Dividido', 'Mantido (stand em 20)', 'Dobrado'], 1, ''),
        q('Par de 8 contra qualquer carta:', ['Dividir', 'Stand', 'Hit'], 0, '')
      ]
    },
    {
      id: 'bj-3', level: 'Intermediário', title: 'Estratégia Básica',
      sections: [
        ['O que é', 'A tabela matemática da melhor ação para cada mão contra cada carta do dealer. Seguida à risca, reduz a vantagem da casa para cerca de 0,5% (regras desta mesa).'],
        ['Hard 12–16', 'Pare contra 2–6 (o dealer tende a estourar); peça contra 7–Ás. Exceção: 12 pede contra 2 e 3.'],
        ['Soft hands', 'Soft 17 ou menos nunca para. Soft 18 para contra 2, 7 e 8, dobra contra 3–6 e pede contra 9, 10 e Ás.']
      ],
      example: '16 contra 10 do dealer: pedir estoura muito, mas parar perde ainda mais. A estratégia básica manda pedir.',
      practice: { label: 'Flashcards de estratégia básica', action: 'train:blackjack' },
      quiz: [
        q('16 contra 5 do dealer:', ['Hit', 'Stand', 'Double'], 1, ''),
        q('12 contra 3 do dealer:', ['Hit', 'Stand', 'Split'], 0, ''),
        q('Soft 18 contra 9 do dealer:', ['Stand', 'Hit', 'Double'], 1, '')
      ]
    },
    {
      id: 'bj-4', level: 'Intermediário', title: 'Probabilidades do Blackjack',
      sections: [
        ['Chance de o dealer estourar', 'Aproximadamente: 2 → 35%, 3 → 37%, 4 → 40%, 5 e 6 → 42%, 7 → 26%, 8 → 24%, 9 → 23%, 10 → 21%, Ás → 12–17%.'],
        ['Seguro (insurance)', 'Apostar que o dealer tem blackjack quando mostra Ás. Tem vantagem da casa de ~7% para quem não conta cartas: evite.'],
        ['Variância', 'Mesmo jogando perfeitamente, você perde no curto prazo com frequência. A casa mantém a vantagem no longo prazo.']
      ],
      example: 'Dealer mostra 6: é a carta que mais estoura (42%). Por isso paramos com 12–16 contra ela.',
      practice: { label: 'Jogar Blackjack', action: 'play:blackjack' },
      quiz: [
        q('Qual carta do dealer estoura com mais frequência?', ['5 ou 6', '10', 'Ás'], 0, ''),
        q('O seguro é…', ['Sempre recomendado', 'Uma aposta com vantagem alta para a casa', 'Gratuito'], 1, ''),
        q('Seguir a estratégia básica garante lucro?', ['Sim', 'Não — reduz a vantagem da casa, mas ela continua existindo', 'Só em 6 baralhos'], 1, '')
      ]
    }
  ],

  roulette: [
    {
      id: 'rl-1', level: 'Iniciante', title: 'Tipos de Roleta',
      sections: [
        ['Europeia', '37 casas: 0 a 36. Vantagem da casa de 2,70% em todas as apostas.'],
        ['Americana', '38 casas: 0, 00 e 1 a 36. Os pagamentos são os mesmos, mas a casa extra eleva a vantagem para 5,26%.'],
        ['Consequência', 'Se for jogar, a roleta europeia é matematicamente melhor que a americana.']
      ],
      example: 'Aposta de 100 no vermelho: na europeia você perde, em média, 2,70 por giro; na americana, 5,26.',
      practice: { label: 'Mesa de Roleta', action: 'play:roulette' },
      quiz: [
        q('Quantas casas tem a roleta europeia?', ['36', '37', '38'], 1, ''),
        q('Vantagem da casa na americana?', ['2,70%', '5,26%', '1,35%'], 1, ''),
        q('Qual é melhor para o jogador?', ['Europeia', 'Americana', 'São iguais'], 0, '')
      ]
    },
    {
      id: 'rl-2', level: 'Iniciante', title: 'Apostas Internas e Externas',
      sections: [
        ['Internas', 'Pleno (1 número) paga 35:1; Cavalo (2) 17:1; Transversal (3) 11:1; Quadrado (4) 8:1; Linha (6) 5:1.'],
        ['Externas', 'Vermelho/Preto, Par/Ímpar, 1–18/19–36 pagam 1:1. Dúzias e Colunas pagam 2:1.'],
        ['O zero', 'Quando sai 0 (ou 00), todas as apostas externas perdem. É daí que vem a vantagem da casa.']
      ],
      example: 'Pleno no 17 com 10 fichas: se sair 17, você recebe 350 de prêmio + 10 de volta.',
      practice: { label: 'Mesa de Roleta', action: 'play:roulette' },
      quiz: [
        q('Pleno paga…', ['17:1', '35:1', '36:1'], 1, ''),
        q('Uma dúzia paga…', ['1:1', '2:1', '3:1'], 1, ''),
        q('Saiu 0 e você apostou no vermelho:', ['Ganha', 'Perde', 'Empata'], 1, '')
      ]
    },
    {
      id: 'rl-3', level: 'Intermediário', title: 'Valor Esperado e Vantagem da Casa',
      sections: [
        ['EV', 'EV = (chance de ganhar × prêmio) − (chance de perder × aposta). No vermelho europeu: 18/37 × 1 − 19/37 × 1 = −0,027 → −2,7% por aposta.'],
        ['Todas iguais', 'Na europeia, todas as apostas têm o mesmo EV (−2,70%). Mudar de aposta muda a variância, não a vantagem.'],
        ['Longo prazo', 'Quanto mais você joga, mais o resultado se aproxima do EV negativo.']
      ],
      example: '1.000 giros de 10 fichas no vermelho: perda esperada ≈ 270 fichas.',
      practice: { label: 'Mesa de Roleta (veja o EV de cada aposta)', action: 'play:roulette' },
      quiz: [
        q('EV de um pleno na europeia?', ['+2,70%', '−2,70%', '0%'], 1, '1/37 × 35 − 36/37 = −1/37.'),
        q('Trocar de vermelho para dúzia muda a vantagem da casa?', ['Sim', 'Não, muda só a variância', 'Elimina a vantagem'], 1, ''),
        q('No longo prazo, o resultado tende a…', ['Zero', 'Ao EV negativo', 'Lucro'], 1, '')
      ]
    },
    {
      id: 'rl-4', level: 'Intermediário', title: 'Falácia do Apostador e Sistemas',
      sections: [
        ['Giros independentes', 'A roleta não tem memória. Depois de 10 vermelhos seguidos, a chance do preto continua 18/37 = 48,65%.'],
        ['Martingale e outros sistemas', 'Dobrar após perder não muda o EV. Você ganha pouco muitas vezes e perde muito de uma vez quando bate no limite da mesa ou do bankroll.'],
        ['Importante', 'Nenhum sistema de apostas ou padrão de resultados anteriores garante resultados futuros.']
      ],
      example: 'Martingale começando em 10: 7 derrotas seguidas (≈1% de chance a cada sequência) exigem aposta de 1.280 para recuperar 10.',
      practice: { label: 'Mesa de Roleta', action: 'play:roulette' },
      quiz: [
        q('Após 8 vermelhos seguidos, a chance do preto na europeia é…', ['Mais de 80%', '48,65% (18/37)', '50%'], 1, ''),
        q('O Martingale…', ['Garante lucro', 'Não muda o EV e expõe a perdas grandes', 'Elimina o zero'], 1, ''),
        q('Padrões passados preveem o próximo giro?', ['Sim', 'Não', 'Às vezes'], 1, '')
      ]
    }
  ],

  baccarat: [
    {
      id: 'bc-1', level: 'Iniciante', title: 'Regras do Baccarat',
      sections: [
        ['Objetivo', 'Apostar em qual mão chega mais perto de 9: Player, Banker ou Empate (Tie). Você não toma decisões durante a rodada.'],
        ['Valores', 'Ás = 1; 2–9 = valor; 10, J, Q, K = 0. Só conta o último dígito: 7 + 8 = 15 → 5.'],
        ['Terceira carta', 'Natural (8 ou 9) encerra. Player compra com 0–5. A Banca segue uma tabela que depende da terceira carta do Player.']
      ],
      example: 'Player: 4 + 3 = 7 (para). Banker: K + 5 = 5 (compra, porque o Player parou e a banca tem 0–5).',
      practice: { label: 'Mesa de Baccarat', action: 'play:baccarat' },
      quiz: [
        q('Quanto vale K + 7?', ['17', '7', '0'], 1, ''),
        q('Com 6 ou 7, o Player…', ['Compra', 'Para', 'Perde'], 1, ''),
        q('Você decide comprar cartas no Baccarat?', ['Sim', 'Não, as regras são fixas', 'Só no Banker'], 1, '')
      ]
    },
    {
      id: 'bc-2', level: 'Iniciante', title: 'Player, Banker e Empate',
      sections: [
        ['Pagamentos', 'Player paga 1:1. Banker paga 0,95:1 (comissão de 5%). Empate paga 8:1. Em empate, apostas em Player e Banker são devolvidas.'],
        ['Frequências (8 baralhos)', 'Banker vence 45,86%, Player 44,62%, Empate 9,52%.'],
        ['Vantagem da casa', 'Banker 1,06%; Player 1,24%; Empate 14,36%.']
      ],
      example: 'Aposta de 100 no Banker que vence: recebe 195 (100 + 95).',
      practice: { label: 'Mesa de Baccarat', action: 'play:baccarat' },
      quiz: [
        q('Qual aposta tem a menor vantagem da casa?', ['Tie', 'Banker', 'Player'], 1, ''),
        q('Deu empate e você apostou no Player:', ['Perde', 'Recebe a aposta de volta', 'Recebe 8:1'], 1, ''),
        q('Vantagem da casa do Empate (8:1)?', ['1,06%', '14,36%', '5%'], 1, '')
      ]
    },
    {
      id: 'bc-3', level: 'Intermediário', title: 'Probabilidades e Mitos',
      sections: [
        ['Rodadas (quase) independentes', 'Sequências como “o Banker saiu 6 vezes” não indicam o próximo resultado de forma útil.'],
        ['Roads e registros', 'Os registros de resultados são só história. Não existe padrão que vença a vantagem da casa.'],
        ['Escolha racional', 'Se for jogar, Banker tem o menor custo esperado. O Empate é a pior aposta.']
      ],
      example: 'Apostar 100 no Empate 100 vezes custa, em média, 1.436 fichas; no Banker, 106.',
      practice: { label: 'Mesa de Baccarat', action: 'play:baccarat' },
      quiz: [
        q('Uma sequência de 6 Bankers torna o Player mais provável?', ['Sim', 'Não', 'Só no sapato novo'], 1, ''),
        q('Pior aposta do Baccarat?', ['Banker', 'Player', 'Empate'], 2, ''),
        q('Registros de resultados (roads) permitem vencer a casa?', ['Sim', 'Não', 'Com sorte'], 1, '')
      ]
    }
  ],

  craps: [
    {
      id: 'cr-1', level: 'Iniciante', title: 'Regras dos Dados',
      sections: [
        ['Dois dados', 'São 36 combinações. O 7 é o total mais comum (6 combinações = 16,7%); 2 e 12 os mais raros (1 combinação cada).'],
        ['Come-out', 'Primeiro lançamento: 7 ou 11 ganha a Pass Line; 2, 3 ou 12 (craps) perde. Outro número vira o “point”.'],
        ['Point', 'Depois do point, a Pass Line ganha se o point sair antes do 7.']
      ],
      example: 'Point = 4 (3 combinações) contra o 7 (6 combinações): a chance de fazer o point é 3/9 = 33,3%.',
      practice: { label: 'Mesa de Craps', action: 'play:craps' },
      quiz: [
        q('Total mais provável com dois dados?', ['6', '7', '12'], 1, ''),
        q('No come-out, 7 ou 11 na Pass Line…', ['Ganha', 'Perde', 'Vira point'], 0, ''),
        q('Quantas combinações têm dois dados?', ['12', '36', '21'], 1, '')
      ]
    },
    {
      id: 'cr-2', level: 'Intermediário', title: 'Pass Line, Don\'t Pass e Tipos de Aposta',
      sections: [
        ['Pass e Don\'t Pass', 'Pass Line: vantagem da casa de 1,41%. Don\'t Pass: 1,36% (o 12 no come-out empata).'],
        ['Odds', 'Depois do point, a aposta “Odds” paga na proporção real: é a única aposta de cassino sem vantagem da casa.'],
        ['Apostas de centro', 'Any 7, Hardways e proposições têm vantagens altas (9% a 17%). Evite.']
      ],
      example: 'Any 7 paga 4:1, mas a chance é 1/6: EV = 1/6 × 4 − 5/6 = −16,7%.',
      practice: { label: 'Mesa de Craps', action: 'play:craps' },
      quiz: [
        q('Vantagem da casa da Pass Line?', ['1,41%', '5,26%', '16,7%'], 0, ''),
        q('Qual aposta não tem vantagem da casa?', ['Any 7', 'Odds', 'Hardway'], 1, ''),
        q('Apostas de centro (proposições) são…', ['As melhores', 'As de maior vantagem da casa', 'Sem risco'], 1, '')
      ]
    },
    {
      id: 'cr-3', level: 'Avançado', title: 'Come, Place, Field e a Jogada de Menor Custo',
      sections: [
        ['Come e Don\'t Come', 'Funcionam como uma Pass/Don\'t Pass particular que começa no lançamento seguinte: 7 ou 11 ganha o Come, 2/3/12 perde; outro número faz a aposta “viajar” para aquele número e esperar por ele antes do 7.'],
        ['Odds 3-4-5x', 'Com point 4 ou 10 você pode pôr até 3x a aposta da linha em Odds (paga 2:1); no 5/9, até 4x (paga 3:2); no 6/8, até 5x (paga 6:5). Em todos os casos a vitória máxima das Odds é 6x a aposta da linha. Pass Line + Odds máximas baixa a vantagem total para cerca de 0,37%.'],
        ['Place', 'Aposta direta num número contra o 7, sem passar pelo come-out. 6 e 8 pagam 7:6 (casa 1,52%) — use múltiplos de 6. 5/9 pagam 7:5 (4%) e 4/10 pagam 9:5 (6,67%). Ficam “off” no come-out.'],
        ['Field e Hardways', 'O Field ganha em 7 totais, mas eles somam só 16 das 36 combinações; com o 12 pagando 3:1 a casa fica com 2,78%. Hard 6/8 (9:1) custa 9,09% e Hard 4/10 (7:1) custa 11,11%: perdem para o 7 e também para o mesmo total “fácil”.'],
        ['Um plano barato', 'Pass Line no come-out → Odds máximas quando o point marcar → até dois Come com Odds. Tudo o mais na mesa custa mais caro, por mais emocionante que pareça.']
      ],
      example: 'Point 6, Pass Line 10 e Odds 50: se o 6 sair, a linha paga 10 e as Odds pagam 60 (6:5). Se o 7 sair primeiro, perde 60. Nas Odds, a chance (5/11) compensa exatamente o pagamento.',
      practice: { label: 'Praticar na mesa de Craps', action: 'play:craps' },
      quiz: [
        q('Com point 5, quanto paga a aposta de Odds da Pass Line?', ['1:1', '3:2', '6:5'], 1, 'O 5 tem 4 combinações contra 6 do 7: proporção real 3:2.'),
        q('Qual Place tem a menor vantagem da casa?', ['Place 4', 'Place 6', 'Place 9'], 1, 'Place 6/8: 1,52%.'),
        q('Hard 8 perde quando sai…', ['Só o 7', 'O 7 ou um 8 “fácil” (ex.: 5+3)', 'Qualquer número'], 1, 'Hardway só ganha com o par exato (4+4).'),
        q('Por que o Field não é tão bom quanto parece?', ['Ganha em 7 totais, mas eles somam só 16 de 36 combinações', 'Porque só paga no 12', 'Porque fica off no come-out'], 0, 'Os 4 totais que perdem (5, 6, 7, 8) somam 20 combinações.')
      ]
    }
  ],

  videopoker: [
    {
      id: 'vp-1', level: 'Iniciante', title: 'Combinações e Jacks or Better',
      sections: [
        ['Como funciona', 'Você recebe 5 cartas, escolhe quais segurar e troca as outras uma vez. O pagamento segue uma tabela.'],
        ['Jacks or Better', 'Paga a partir de um par de Valetes. A versão “9/6” (Full House paga 9, Flush paga 6) tem retorno de 99,54% com estratégia perfeita.'],
        ['Royal Flush', 'Sai cerca de 1 vez a cada 40.000 mãos, por isso a aposta máxima de moedas (que melhora o prêmio do Royal) importa no retorno teórico.']
      ],
      example: 'Com 4 cartas para um Royal e um par de Valetes, a estratégia ótima é buscar o Royal.',
      practice: { label: 'Jogar Video Poker', action: 'play:videopoker' },
      quiz: [
        q('Jacks or Better paga a partir de…', ['Qualquer par', 'Par de Valetes ou melhor', 'Dois pares'], 1, ''),
        q('Retorno da tabela 9/6 com estratégia perfeita?', ['99,54%', '90%', '105%'], 0, ''),
        q('Quantas trocas por mão?', ['Uma', 'Duas', 'Ilimitadas'], 0, '')
      ]
    },
    {
      id: 'vp-3', level: 'Intermediário', title: 'Estratégia Perfeita no Jacks or Better',
      sections: [
        ['Valor esperado de cada escolha', 'Há 32 formas de segurar 5 cartas. Para cada uma dá para calcular, testando todas as cartas que podem vir, quanto ela devolve em média. A jogada certa é a de maior valor esperado — é exatamente o que o Professor IA calcula na mesa.'],
        ['A ordem que resolve quase tudo', 'Mão pronta forte (Royal, Straight Flush, Quadra) → 4 para Royal → Trinca, Full House, Flush, Sequência → 4 para Straight Flush → Dois pares → Par alto → 3 para Royal → 4 para Flush → Par baixo → 4 para sequência aberta → 2 cartas altas do mesmo naipe → 3 para Straight Flush → 2 cartas altas → 1 carta alta → trocar tudo.'],
        ['Erros comuns', 'Segurar um “kicker” junto com o par (diminui as chances de trinca); quebrar um par baixo para buscar sequência aberta; segurar 3 cartas altas em vez de 2 (a terceira atrapalha); trocar uma sequência pronta para buscar um Royal com 4 cartas — só vale com 4 para Royal.'],
        ['Por que 5 moedas', 'O Royal paga 250 por moeda com 1 a 4 moedas, mas 800 por moeda com 5. Sem a aposta máxima, o retorno cai de 99,54% para cerca de 98,4%.']
      ],
      example: 'Mão K♥ Q♥ J♠ 7♣ 3♦: segure K♥ Q♥ (2 altas do mesmo naipe, com chance de Royal e Flush) e não K♥ Q♥ J♠.',
      practice: { label: 'Treinar na mesa com o Professor IA', action: 'play:videopoker' },
      quiz: [
        q('8♥ 8♣ 2♥ 5♥ K♥ — par de 8 ou 4 para Flush?', ['O par de 8', 'As 4 cartas de copas', 'As 5 cartas'], 1, '4 para Flush devolve em média mais (≈ 1,2 por moeda) do que o par baixo (≈ 0,8).'),
        q('Par de Valetes contra 4 para Royal Flush:', ['Segurar o par', 'Buscar o Royal', 'Tanto faz'], 1, '4 para Royal tem VE muito maior que o par alto.'),
        q('K♦ Q♦ J♣ 6♠ 2♥ — melhor jogada:', ['K Q J', 'K♦ Q♦', 'Trocar tudo'], 1, 'Duas altas do mesmo naipe superam três altas de naipes mistos.'),
        q('Por que apostar sempre 5 moedas?', ['O Royal paga proporcionalmente mais', 'Aumenta a chance de Royal', 'Não faz diferença'], 0, 'A chance é a mesma; o prêmio do Royal sobe de 250 para 800 por moeda.')
      ]
    },
    {
      id: 'vp-2', level: 'Intermediário', title: 'Deuces Wild e Estratégia',
      sections: [
        ['Deuces Wild', 'Os 2 são coringas. A tabela começa em Trinca. A versão “full pay” pode passar de 100% de retorno teórico com estratégia perfeita, mas é rara e exige jogo sem erros.'],
        ['Estratégia', 'Cada combinação de cartas seguradas tem um EV calculável. Erros pequenos e frequentes reduzem bastante o retorno.'],
        ['Variância', 'Grande parte do retorno vem de prêmios raros. No curto prazo, perdas longas são normais.']
      ],
      example: 'Com 2♣ e um par de 5, segure os três (trinca garantida com o coringa).',
      practice: null,
      quiz: [
        q('No Deuces Wild, os 2 são…', ['Cartas mortas', 'Coringas', 'Valem 20'], 1, ''),
        q('Pequenos erros de estratégia…', ['Não importam', 'Reduzem o retorno', 'Aumentam o retorno'], 1, ''),
        q('Retorno teórico acima de 100% garante lucro na sessão?', ['Sim', 'Não — a variância domina o curto prazo', 'Só com aposta máxima'], 1, '')
      ]
    }
  ],

  slots: [
    {
      id: 'sl-1', level: 'Iniciante', title: 'Como Funcionam os Slots (RNG)',
      sections: [
        ['RNG', 'Cada giro é decidido por um gerador de números aleatórios no instante do giro. Os rolos são só animação.'],
        ['Independência', 'Não existe máquina “quente” ou “fria”. Um prêmio recente não muda a chance do próximo giro.'],
        ['“Quase ganhou”', 'Símbolos parando perto da linha não significam que o prêmio estava próximo. É só apresentação.']
      ],
      example: 'Uma máquina que não paga há 500 giros tem a mesma chance de pagar no próximo do que tinha no primeiro.',
      practice: null,
      quiz: [
        q('O resultado do slot é definido…', ['Pela posição física dos rolos', 'Pelo RNG no momento do giro', 'Pelo horário'], 1, ''),
        q('Máquina “quente” existe?', ['Sim', 'Não', 'Só à noite'], 1, ''),
        q('“Quase ganhou” significa…', ['Que vai pagar em breve', 'Nada — é só apresentação', 'Que a máquina está fria'], 1, '')
      ]
    },
    {
      id: 'sl-2', level: 'Intermediário', title: 'RTP, Volatilidade e Variância',
      sections: [
        ['RTP', 'Return to Player: percentual devolvido no longo prazo. RTP 96% = vantagem da casa de 4%: em média, a cada 100 apostados, 96 voltam — ao longo de milhões de giros.'],
        ['Volatilidade', 'Alta volatilidade: prêmios raros e grandes. Baixa: prêmios pequenos e frequentes. O RTP pode ser o mesmo.'],
        ['Variância e sessões', 'Em uma sessão curta, o resultado pode ficar muito longe do RTP, para cima ou para baixo. O longo prazo sempre favorece a casa.']
      ],
      example: '1.000 giros de 1 ficha num slot de RTP 95%: perda esperada de 50 fichas, com resultados reais muito dispersos.',
      practice: null,
      quiz: [
        q('RTP 96% significa…', ['Você ganha 96% das vezes', 'Em média 96% do que é apostado volta, no longo prazo', 'Lucro de 4%'], 1, ''),
        q('Alta volatilidade =', ['Prêmios frequentes e pequenos', 'Prêmios raros e grandes', 'RTP maior'], 1, ''),
        q('Algum padrão de apostas vence o RTP?', ['Sim', 'Não', 'Às vezes'], 1, '')
      ]
    }
  ]
};

export function allModules(customModules = []) {
  const out = {};
  for (const t of TRACKS) out[t.id] = [...(CURRICULUM[t.id] || []), ...customModules.filter(m => m.track === t.id)];
  return out;
}

export function findModule(id, customModules = []) {
  const mods = allModules(customModules);
  for (const t of Object.keys(mods)) {
    const m = mods[t].find(x => x.id === id);
    if (m) return { track: t, module: m, index: mods[t].indexOf(m) };
  }
  return null;
}
