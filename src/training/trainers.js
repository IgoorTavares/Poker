import { createDeck, evaluateHand, chenScore, startingHandLabel, HAND_CATEGORIES, makeCard } from '../core/pokerRules.js';
import { drawProbability, monteCarloEquity } from '../core/equityEngine.js';
import { basicStrategy, bjHandInfo, rouletteBetInfo } from '../core/casinoRules.js';
import { cryptoRandomInt, cryptoShuffle } from '../core/rng.js';
import { OPEN_THRESHOLD } from '../ai/aiCoach.js';
import { positionGroup } from '../ai/botProfiles.js';
import { fmtPct } from '../utils/format.js';
import { generateAdvanced } from './advancedTrainers.js';
import { OMAHA_TRAINERS, generateOmaha } from './omahaTrainers.js';

/**
 * Geradores de exercícios. Cada chamada cria um exercício novo e aleatório (repetível à vontade).
 * Retorno: { kind, title, cards?, board?, prompt, options: [{label, correct}], explanation, category }
 */

const pick = arr => arr[cryptoRandomInt(arr.length)];

export const TRAINERS = [
  { id: 'situations', title: 'Simulações de Situações', icon: '▶', desc: 'Mãos completas, uma decisão por rua.', category: 'situations' },
  { id: 'dealer', title: 'Sequência da Mesa (Dealer)', icon: 'D', desc: 'Blinds, distribuição e quem fala primeiro.', category: 'dealer' },
  { id: 'callworth', title: 'Vale a Pena Pagar?', icon: '⚖', desc: 'Mão boa contra o range de cada perfil.', category: 'callworth' },
  { id: 'bluff', title: 'Identificar Blefes', icon: '?', desc: 'Matemática, ranges e linhas suspeitas.', category: 'bluff' },
  { id: 'handid', title: 'Identificação de Mãos', icon: '♠', desc: 'Qual é a melhor mão de 5 cartas?', category: 'hands' },
  { id: 'potodds', title: 'Pot Odds & Outs', icon: '%', desc: 'Pagar ou desistir com um projeto?', category: 'potodds' },
  { id: 'preflop', title: 'Decisão Pré-Flop por Posição', icon: '◷', desc: 'Abrir ou desistir em cada posição.', category: 'preflop' },
  { id: 'equity', title: 'Estimativa de Equidade', icon: '≈', desc: 'Adivinhe sua chance real de vencer.', category: 'equity' },
  ...OMAHA_TRAINERS,
  { id: 'blackjack', title: 'Estratégia Básica do Blackjack', icon: '21', desc: 'Hit, Stand, Double ou Split?', category: 'blackjack' },
  { id: 'casinoedge', title: 'Vantagem da Casa', icon: '◎', desc: 'Roleta e Baccarat: quanto custa cada aposta?', category: 'casino' }
];

export function generateExercise(kind) {
  switch (kind) {
    case 'handid': return handIdExercise();
    case 'potodds': return potOddsExercise();
    case 'preflop': return preflopExercise();
    case 'equity': return equityExercise();
    case 'blackjack': return blackjackExercise();
    case 'casinoedge': return casinoEdgeExercise();
    default: {
      const ex = generateAdvanced(kind) || generateOmaha(kind);
      if (ex) return ex;
      throw new Error(`Exercício desconhecido: ${kind}`);
    }
  }
}

function handIdExercise() {
  // força mãos variadas: às vezes sorteia até achar uma categoria menos comum
  const wantRare = cryptoRandomInt(3) === 0;
  let deck, hole, board, ev, tries = 0;
  do {
    deck = createDeck();
    hole = [deck.pop(), deck.pop()];
    board = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    ev = evaluateHand([...hole, ...board]);
    tries++;
  } while (wantRare && ev.tier < 3 && tries < 60);
  const correct = ev.tier === 8 && ev.category === 'Royal Flush' ? 'Straight Flush' : HAND_CATEGORIES[ev.tier];
  const others = cryptoShuffle(HAND_CATEGORIES.filter(c => c !== correct)).slice(0, 3);
  const options = cryptoShuffle([correct, ...others]).map(label => ({ label, correct: label === correct }));
  return {
    kind: 'handid', cards: hole, board,
    prompt: 'Suas cartas e a mesa estão abaixo. Qual é a sua melhor mão de 5 cartas?',
    options,
    explanation: `Melhor mão: ${ev.name}.`,
    category: 'hands'
  };
}

const DRAWS = [
  { name: 'flush draw', outs: 9 },
  { name: 'sequência aberta (open-ended)', outs: 8 },
  { name: 'sequência por dentro (gutshot)', outs: 4 },
  { name: 'duas cartas mais altas que a mesa (overcards)', outs: 6 },
  { name: 'flush draw + sequência aberta', outs: 15 },
  { name: 'flush draw + overcard', outs: 12 }
];

function potOddsExercise() {
  const draw = pick(DRAWS);
  const onTurn = cryptoRandomInt(2) === 0;
  const pot = (6 + cryptoRandomInt(35)) * 10;
  const fractions = [0.25, 0.33, 0.5, 0.66, 0.75, 1, 1.5];
  const bet = Math.max(10, Math.round((pot * pick(fractions)) / 10) * 10);
  const potOdds = (bet / (pot + 2 * bet)) * 100;
  const equity = drawProbability(draw.outs, onTurn ? 1 : 2);
  const shouldCall = equity >= potOdds;
  const rule = onTurn ? draw.outs * 2 : draw.outs * 4;
  return {
    kind: 'potodds',
    prompt: `${onTurn ? 'Turn' : 'Flop (o vilão está all-in: você verá turn e river)'}. Você tem <strong>${draw.name}</strong> = <strong>${draw.outs} outs</strong>. O pote tem <strong>${pot}</strong> e o vilão aposta <strong>${bet}</strong>. Pagar ou desistir?`,
    options: [
      { label: `Call (pagar ${bet})`, correct: shouldCall },
      { label: 'Fold (desistir)', correct: !shouldCall }
    ],
    explanation: `Pot odds = ${bet} ÷ (${pot} + ${bet} + ${bet}) = ${fmtPct(potOdds)}. Equidade exata com ${draw.outs} outs e ${onTurn ? '1 carta' : '2 cartas'} por vir = ${fmtPct(equity)} (regra do ${onTurn ? '2' : '4'}: ≈ ${rule}%). ${shouldCall ? 'Equidade ≥ pot odds → Call é +EV.' : 'Equidade < pot odds → Call é −EV (sem implied odds).'}`,
    category: 'potodds'
  };
}

const POSITIONS_6MAX = ['UTG', 'HJ', 'CO', 'BTN', 'SB'];
const GROUP_PT = { early: 'posição inicial', middle: 'posição média', late: 'posição final', blinds: 'blinds' };

function preflopExercise() {
  let deck, c1, c2, chen, pos, th;
  // evita mãos exatamente no limite para não gerar dúvidas
  do {
    deck = createDeck();
    c1 = deck.pop(); c2 = deck.pop();
    chen = chenScore(c1, c2);
    pos = pick(POSITIONS_6MAX);
    th = OPEN_THRESHOLD[positionGroup(pos === 'HJ' ? 'HJ' : pos)];
  } while (chen === th - 1);
  const group = positionGroup(pos);
  const open = chen >= th;
  return {
    kind: 'preflop', cards: [c1, c2],
    prompt: `Mesa 6-max, blinds 10/20. Todos desistiram até você, que está em <strong>${pos}</strong> (${GROUP_PT[group]}). Você recebe <strong>${startingHandLabel(c1, c2)}</strong>. Qual a melhor ação?`,
    options: [
      { label: 'Raise para 3 BB', correct: open },
      { label: 'Fold', correct: !open }
    ],
    explanation: `Pela fórmula de Chen, ${startingHandLabel(c1, c2)} vale ${chen}. Na ${GROUP_PT[group]} o mínimo para abrir é ${th} (range simplificado). ${open ? 'Está no range: abra com raise.' : 'Fora do range: desista.'}`,
    category: 'preflop'
  };
}

const EQ_BINS = [[0, 25], [25, 50], [50, 75], [75, 100.01]];
function equityExercise() {
  const deck = createDeck();
  const hero = [deck.pop(), deck.pop()];
  const board = [deck.pop(), deck.pop(), deck.pop()];
  const r = monteCarloEquity({ hero, board, opponents: 1, iterations: 3000 });
  const bin = EQ_BINS.findIndex(([a, b]) => r.equity >= a && r.equity < b);
  return {
    kind: 'equity', cards: hero, board,
    prompt: 'Flop. Contra <strong>1 adversário com mão aleatória</strong>, qual a sua equidade (chance de vencer até o river)?',
    options: EQ_BINS.map(([a, b], i) => ({ label: `${a}% – ${Math.min(100, Math.round(b))}%`, correct: i === bin })),
    explanation: `Equidade por Monte Carlo (3.000 simulações): ${fmtPct(r.equity)} (vitória ${fmtPct(r.win)}, empate ${fmtPct(r.tie)}). Sua mão atual: ${evaluateHand([...hero, ...board]).name}.`,
    category: 'equity'
  };
}

function blackjackExercise() {
  const deck = createDeck();
  let player, dealer, info;
  do {
    player = [deck.pop(), deck.pop()];
    info = bjHandInfo(player);
  } while (info.blackjack);
  dealer = deck.pop();
  const isPair = player[0].rank === player[1].rank || (['10', 'J', 'Q', 'K'].includes(player[0].rank) && ['10', 'J', 'Q', 'K'].includes(player[1].rank));
  const adv = basicStrategy(player, dealer, { canDouble: true, canSplit: isPair });
  const choices = [['H', 'Hit (pedir)'], ['S', 'Stand (parar)'], ['D', 'Double (dobrar)']];
  if (isPair) choices.push(['P', 'Split (dividir)']);
  return {
    kind: 'blackjack', cards: player, dealerCard: dealer,
    prompt: `Você tem <strong>${info.soft && info.total <= 21 ? 'soft ' : ''}${info.total}</strong> e o dealer mostra <strong>${dealer.rank}${dealer.suit}</strong>. O que diz a estratégia básica (6 baralhos, dealer para em soft 17)?`,
    options: choices.map(([k, label]) => ({ label, correct: k === adv.action })),
    explanation: adv.reason,
    category: 'blackjack'
  };
}

function casinoEdgeExercise() {
  const items = [
    () => {
      const wheel = pick(['european', 'american']);
      const key = pick(['red', 'dozen1', 'n:17', 'col2', 'odd']);
      const info = rouletteBetInfo(key, wheel);
      const correct = info.houseEdge.toFixed(2).replace('.', ',') + '%';
      const opts = ['2,70%', '5,26%', '1,35%', '0,00%'];
      return {
        prompt: `Roleta ${wheel === 'european' ? 'Europeia' : 'Americana'}: qual a vantagem da casa na aposta <strong>${info.label}</strong> (paga ${info.payout}:1)?`,
        options: opts.map(o => ({ label: o, correct: o === correct })),
        explanation: `Cobre ${info.covered} de ${info.pockets} casas. EV = ${info.covered}/${info.pockets} × ${info.payout} − ${info.pockets - info.covered}/${info.pockets} = ${fmtPct(info.evPerUnit * 100, 2)} por ficha. Na ${wheel === 'european' ? 'europeia todas as apostas custam 2,70%' : 'americana quase todas custam 5,26%'}.`
      };
    },
    () => {
      const side = pick(['banker', 'player', 'tie']);
      const edges = { banker: '1,06%', player: '1,24%', tie: '14,36%' };
      const names = { banker: 'Banker', player: 'Player', tie: 'Empate (8:1)' };
      return {
        prompt: `Baccarat (8 baralhos): qual a vantagem da casa na aposta <strong>${names[side]}</strong>?`,
        options: cryptoShuffle(['1,06%', '1,24%', '14,36%', '5,00%']).map(o => ({ label: o, correct: o === edges[side] })),
        explanation: 'Banker 1,06% (já com a comissão de 5%), Player 1,24%, Empate pagando 8:1: 14,36%.'
      };
    }
  ];
  return { kind: 'casinoedge', ...pick(items)(), category: 'casino' };
}

/** Exemplo de cartas fixas para a calculadora de equidade. */
export const EQUITY_EXAMPLES = [
  { hero: 'Ah Kh', board: '', label: 'AK suited pré-flop' },
  { hero: 'Qs Qd', board: 'Ah 7c 2d', label: 'Damas com Ás no flop' },
  { hero: '9h 8h', board: 'Th 7c 2h', label: 'Monstro de projeto' }
];

export { makeCard };
