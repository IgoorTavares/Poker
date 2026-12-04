// Treinos específicos de Omaha Pot-Limit.
import { createDeck, evaluateHand, evaluateOmaha, HAND_CATEGORIES, makeCard, SUITS, cardId } from '../core/pokerRules.js';
import { cryptoRandomInt, cryptoShuffle } from '../core/rng.js';
import { fmtChips } from '../utils/format.js';

const pick = arr => arr[cryptoRandomInt(arr.length)];
const ids = cards => cards.map(cardId).join(' ');
const catOf = ev => (ev.tier === 8 ? 'Straight Flush' : HAND_CATEGORIES[ev.tier]);

export const OMAHA_TRAINERS = [
  { id: 'omahand', title: 'Omaha: Leia a sua Mão', icon: 'Ω', desc: 'Exatamente 2 da mão + 3 da mesa.', category: 'omaha' },
  { id: 'omahanuts', title: 'Omaha: Quem tem o Nuts?', icon: '◆', desc: 'Ache a melhor mão possível no river.', category: 'omaha' },
  { id: 'omahapot', title: 'Omaha: Aposta Pot-Limit', icon: 'P', desc: 'Calcule o raise máximo permitido.', category: 'omaha' },
  { id: 'omahastart', title: 'Omaha: Mãos Iniciais', icon: '4', desc: 'Naipes duplos, conexão e armadilhas.', category: 'omaha' }
];

export function generateOmaha(kind) {
  switch (kind) {
    case 'omahand': return omahaHandExercise();
    case 'omahanuts': return omahaNutsExercise();
    case 'omahapot': return omahaPotExercise();
    case 'omahastart': return omahaStartExercise();
    default: return null;
  }
}

/** Melhor combinação 2+3 com as cartas usadas. */
export function bestOmaha(hole, board) {
  let best = null;
  for (let a = 0; a < hole.length; a++) for (let b = a + 1; b < hole.length; b++) {
    for (let i = 0; i < board.length; i++) for (let j = i + 1; j < board.length; j++) for (let k = j + 1; k < board.length; k++) {
      const used = [hole[a], hole[b], board[i], board[j], board[k]];
      const ev = evaluateHand(used);
      if (!best || ev.score > best.ev.score) best = { ev, hole: [hole[a], hole[b]], board: [board[i], board[j], board[k]] };
    }
  }
  return best;
}

/* -------- 1. Leia a sua mão (com armadilhas típicas de quem vem do Hold'em) -------- */
function omahaHandExercise() {
  const wantTrap = cryptoRandomInt(3) !== 0;
  let hole, board, om, he, tries = 0;
  do {
    const deck = createDeck();
    hole = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    board = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    om = bestOmaha(hole, board);
    he = evaluateHand([...hole, ...board]);
    tries++;
  } while (wantTrap && catOf(he) === catOf(om.ev) && tries < 400);
  const correct = catOf(om.ev);
  const trap = catOf(he) !== correct;
  const others = cryptoShuffle(HAND_CATEGORIES.filter(c => c !== correct && c !== catOf(he))).slice(0, trap ? 2 : 3);
  const labels = cryptoShuffle([correct, ...(trap ? [catOf(he)] : []), ...others]);
  return {
    kind: 'omahand', cards: hole, board,
    prompt: 'Omaha: você tem 4 cartas e a mesa está completa. Qual é a sua melhor mão — lembrando que é <strong>obrigatório usar exatamente 2 cartas da mão e 3 da mesa</strong>?',
    options: labels.map(label => ({ label, correct: label === correct })),
    explanation: `Melhor combinação: <b>${ids(om.hole)}</b> da mão + <b>${ids(om.board)}</b> da mesa = <b>${om.ev.name}</b>.${trap ? ` Armadilha: juntando cartas livremente (como no Hold'em) daria <b>${he.name}</b>, mas isso exigiria usar ${catOf(he) === 'Flush' ? 'só 1 carta do naipe na mão ou 4 da mesa' : 'um número de cartas da mão diferente de 2'}.` : ''}`,
    category: 'omaha'
  };
}

/* -------- 2. Quem tem o nuts? -------- */
function nutScore(board) {
  const used = new Set(board.map(cardId));
  const deck = createDeck().filter(c => !used.has(cardId(c)));
  let best = -1, bestPair = null;
  for (let a = 0; a < deck.length; a++) for (let b = a + 1; b < deck.length; b++) {
    const ev = evaluateOmaha([deck[a], deck[b]], board);
    if (ev.score > best) { best = ev.score; bestPair = [deck[a], deck[b]]; }
  }
  return { score: best, pair: bestPair };
}

function omahaNutsExercise() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const deck = createDeck();
    const board = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    const nuts = nutScore(board);
    const nutEv = evaluateOmaha(nuts.pair, board);
    const rest = deck.filter(c => !nuts.pair.some(p => cardId(p) === cardId(c)));
    const filler = cryptoShuffle(rest.slice()).slice(0, 2);
    const nutHand = cryptoShuffle([...nuts.pair, ...filler]);
    if (evaluateOmaha(nutHand, board).score !== nuts.score) continue;
    // Distratores: mãos fortes de verdade, mas abaixo do nuts (de preferência de categorias parecidas).
    const pool = [];
    for (let i = 0; i < 400; i++) {
      const h = cryptoShuffle(rest.slice()).slice(0, 4);
      const ev = evaluateOmaha(h, board);
      if (ev.score < nuts.score) pool.push({ h, ev });
    }
    pool.sort((x, y) => y.ev.score - x.ev.score);
    const chosen = [];
    for (const p of pool) {
      if (chosen.length === 3) break;
      if (p.ev.name === nutEv.name || chosen.some(c => c.ev.name === p.ev.name)) continue; // nomes diferentes = comparação clara
      chosen.push(p);
    }
    if (chosen.length < 3) continue;
    const opts = cryptoShuffle([{ h: nutHand, ev: nutEv, nut: true }, ...chosen]);
    return {
      kind: 'omahanuts', board,
      prompt: 'River no Omaha. Qual destas mãos de 4 cartas tem o <strong>nuts</strong> (a melhor mão possível com esta mesa)?',
      options: opts.map(o => ({ label: ids(o.h), correct: !!o.nut })),
      explanation: `O nuts é <b>${nutEv.name}</b>, com <b>${ids(nuts.pair)}</b> na mão. As outras: ${chosen.map(c => `${ids(c.h)} → ${c.ev.name}`).join(' · ')}. No Omaha os nuts mudam muito: confira sempre flush possível (3 do mesmo naipe na mesa), mesa pareada (full house/quadra) e sequências.`,
      category: 'omaha'
    };
  }
  return omahaHandExercise();
}

/* -------- 3. Pot-Limit: raise máximo -------- */
function omahaPotExercise() {
  const pot = (4 + cryptoRandomInt(30)) * 10;
  const scenario = pick(['bet', 'raise', 'raiseCall']);
  const bet = Math.max(10, Math.round((pot * pick([0.33, 0.5, 0.66, 0.75, 1])) / 10) * 10);
  let correct, prompt, explanation, wrong;
  if (scenario === 'bet') {
    correct = pot;
    prompt = `O pote tem <strong>${fmtChips(pot)}</strong> e ninguém apostou nesta rua. Qual a <strong>maior aposta</strong> permitida no Pot-Limit?`;
    explanation = `Sem aposta na rua, o máximo é o tamanho do pote: <b>${fmtChips(pot)}</b>.`;
    wrong = [pot * 2, Math.round(pot * 0.75), pot + 10 * (1 + cryptoRandomInt(5))];
  } else if (scenario === 'raise') {
    correct = pot + 3 * bet;
    prompt = `O pote tinha <strong>${fmtChips(pot)}</strong> e o vilão apostou <strong>${fmtChips(bet)}</strong>. Até quanto você pode <strong>aumentar</strong> (raise para…)?`;
    explanation = `Primeiro você "paga" mentalmente ${fmtChips(bet)}: o pote vira ${fmtChips(pot)} + ${fmtChips(bet)} + ${fmtChips(bet)} = ${fmtChips(pot + 2 * bet)}. Esse é o tamanho máximo do aumento, somado à aposta que você igualou: ${fmtChips(bet)} + ${fmtChips(pot + 2 * bet)} = <b>${fmtChips(correct)}</b>. Atalho: pote + 3 × aposta.`;
    wrong = [pot + 2 * bet, pot + bet, 2 * (pot + bet)];
  } else {
    correct = pot + 4 * bet;
    prompt = `Pote de <strong>${fmtChips(pot)}</strong>. O vilão 1 apostou <strong>${fmtChips(bet)}</strong> e o vilão 2 pagou. Até quanto você pode <strong>aumentar</strong>?`;
    explanation = `Pote após você pagar: ${fmtChips(pot)} + ${fmtChips(bet)} + ${fmtChips(bet)} + ${fmtChips(bet)} = ${fmtChips(pot + 3 * bet)}. Raise máximo = ${fmtChips(bet)} (o que você paga) + ${fmtChips(pot + 3 * bet)} = <b>${fmtChips(correct)}</b>. Cada call no meio aumenta o raise máximo.`;
    wrong = [pot + 3 * bet, pot + 2 * bet, 2 * pot + 2 * bet];
  }
  const values = [correct];
  for (const w of wrong) if (w > 0 && !values.includes(w)) values.push(w);
  let k = 1;
  while (values.length < 4) { const w = correct + 10 * k * (k % 2 ? 1 : -1); if (w > 0 && !values.includes(w)) values.push(w); k++; }
  return {
    kind: 'omahapot',
    prompt,
    options: cryptoShuffle(values.slice(0, 4)).map(v => ({ label: fmtChips(v), correct: v === correct })),
    explanation,
    category: 'omaha'
  };
}

/* -------- 4. Mãos iniciais -------- */
// Cada modelo gera cartas concretas com naipes sorteados. tier maior = mão inicial melhor.
const S = () => cryptoShuffle(SUITS.slice());
const START_HANDS = [
  { tier: 5, name: 'AAKK com dois naipes', why: 'par mais alto do baralho, segundo par alto e dois projetos de flush de Ás/Rei', make: ([a, b]) => [['A', a], ['A', b], ['K', a], ['K', b]] },
  { tier: 5, name: 'AAJT com dois naipes', why: 'Ases + cartas conectadas para sequência + dois flushes de Ás', make: ([a, b]) => [['A', a], ['A', b], ['J', a], ['10', b]] },
  { tier: 4, name: 'KQJT com dois naipes', why: 'quatro cartas altas e conectadas: muitas sequências possíveis e dois projetos de flush', make: ([a, b]) => [['K', a], ['Q', b], ['J', a], ['10', b]] },
  { tier: 4, name: 'JT98 com dois naipes (rundown)', why: 'rundown: as 4 cartas trabalham juntas para sequências, com dois naipes', make: ([a, b]) => [['J', a], ['10', b], ['9', a], ['8', b]] },
  { tier: 3, name: 'AKQ2 com o Ás de naipe', why: 'cartas altas e o flush nut, mas o 2 não conversa com o resto', make: ([a, b, c]) => [['A', a], ['K', b], ['Q', c], ['2', a]] },
  { tier: 3, name: 'QQ98 com dois naipes', why: 'par médio-alto com cartas conectadas e dois naipes, mas joga pior que mãos com Ases', make: ([a, b]) => [['Q', a], ['Q', b], ['9', a], ['8', b]] },
  { tier: 2, name: 'AA72 de naipes diferentes', why: 'os Ases são bons, mas 7 e 2 não ajudam em nada: no Omaha Ases "nus" perdem valor rápido', make: ([a, b, c, d]) => [['A', a], ['A', b], ['7', c], ['2', d]] },
  { tier: 2, name: '9876 de naipes diferentes', why: 'conectada, mas sem nenhum flush possível e com risco de fazer a sequência mais baixa', make: ([a, b, c, d]) => [['9', a], ['8', b], ['7', c], ['6', d]] },
  { tier: 1, name: 'Trinca na mão (777K)', why: 'só duas das três cartas iguais podem ser usadas: a terceira é uma carta morta e reduz suas chances de trinca', make: ([a, b, c]) => [['7', a], ['7', b], ['7', c], ['K', a]] },
  { tier: 1, name: 'K954 todas do mesmo naipe', why: 'quatro cartas do mesmo naipe matam o próprio flush (sobram menos cartas daquele naipe) e as cartas não se conectam', make: ([a]) => [['K', a], ['9', a], ['5', a], ['4', a]] },
  { tier: 1, name: 'K842 de naipes diferentes', why: 'desconectada e sem naipes combinados — mão típica de quem paga demais no Omaha', make: ([a, b, c, d]) => [['K', a], ['8', b], ['4', c], ['2', d]] }
];

function omahaStartExercise() {
  const tiers = cryptoShuffle([5, 4, 3, 2, 1]).slice(0, 3);
  const picks = tiers.map(t => pick(START_HANDS.filter(h => h.tier === t)));
  const best = picks.reduce((a, b) => (b.tier > a.tier ? b : a));
  const hands = picks.map(h => ({ h, cards: h.make(S()).map(([r, s]) => makeCard(r, s)) }));
  return {
    kind: 'omahastart',
    prompt: 'Omaha Pot-Limit, mesa de 6, todos desistiram até você no Cutoff. Qual destas mãos iniciais é a <strong>melhor</strong> para jogar?',
    options: hands.map(({ h, cards }) => ({ label: `${ids(cards)} — ${h.name}`, correct: h === best })),
    explanation: `<b>${best.name}</b>: ${best.why}. ${hands.filter(x => x.h !== best).map(x => `<b>${x.h.name}</b>: ${x.h.why}.`).join(' ')} Regra de ouro do Omaha: as 4 cartas devem trabalhar juntas (pares altos, conexão e naipes duplos).`,
    category: 'omaha'
  };
}
