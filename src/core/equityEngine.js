import { RANKS, SUITS, makeCard, cardId, evaluateHand, evaluateForVariant } from './pokerRules.js';
import { cryptoRandomInt } from './rng.js';

/**
 * Pot Odds = quanto você paga / (pote final se você pagar).
 * pot = tudo o que já está no centro, incluindo as apostas da rodada atual.
 */
export function calculatePotOdds(toCall, pot) {
  if (!toCall || toCall <= 0) return 0;
  return Number(((toCall / (pot + toCall)) * 100).toFixed(1));
}

/** Probabilidade exata de acertar com N outs. cardsToCome = 2 (flop→river) ou 1 (turn→river). */
export function drawProbability(outs, cardsToCome, unseen = cardsToCome === 2 ? 47 : 46) {
  if (outs <= 0) return 0;
  if (cardsToCome === 1) return (outs / unseen) * 100;
  const missBoth = ((unseen - outs) / unseen) * ((unseen - 1 - outs) / (unseen - 1));
  return (1 - missBoth) * 100;
}

// PRNG rápido (xorshift128+) semeado pelo CSPRNG — usado só nas simulações estatísticas,
// nunca para distribuir cartas de verdade.
function makeFastRng() {
  let s0 = cryptoRandomInt(0x7fffffff) + 1;
  let s1 = cryptoRandomInt(0x7fffffff) + 1;
  return function next(maxExclusive) {
    let x = s0; const y = s1;
    s0 = y;
    x ^= x << 23; x ^= x >>> 17; x ^= y ^ (y >>> 26);
    s1 = x;
    return ((s0 + s1) >>> 0) % maxExclusive;
  };
}

function remainingDeck(known) {
  const ex = new Set(known.map(cardId));
  const deck = [];
  for (const s of SUITS) for (const r of RANKS) { const c = makeCard(r, s); if (!ex.has(c.id)) deck.push(c); }
  return deck;
}

/**
 * Equidade real por simulação Monte Carlo contra N mãos aleatórias.
 * Empates dividem a vitória (1/k para k jogadores empatados).
 */
export function monteCarloEquity({ variant = 'holdem', hero, board = [], opponents = 1, iterations = 800, dead = [] }) {
  if (!hero || hero.length < 2) return { equity: 0, win: 0, tie: 0, iterations: 0 };
  const holeCount = variant === 'omaha' ? 4 : 2;
  const deck = remainingDeck([...hero, ...board, ...dead]);
  const need = (5 - board.length) + opponents * holeCount;
  if (need > deck.length) opponents = Math.floor((deck.length - (5 - board.length)) / holeCount);
  const rnd = makeFastRng();
  let share = 0, wins = 0, ties = 0;

  for (let it = 0; it < iterations; it++) {
    // embaralhamento parcial (apenas as cartas necessárias)
    const total = (5 - board.length) + opponents * holeCount;
    for (let i = 0; i < total; i++) {
      const j = i + rnd(deck.length - i);
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    let p = 0;
    const simBoard = board.slice();
    while (simBoard.length < 5) simBoard.push(deck[p++]);
    const heroScore = evaluateForVariant(variant, hero, simBoard).score;
    let best = heroScore, tied = 1, heroLost = false;
    for (let o = 0; o < opponents; o++) {
      const opp = deck.slice(p, p + holeCount); p += holeCount;
      const s = evaluateForVariant(variant, opp, simBoard).score;
      if (s > best) { heroLost = true; break; }
      if (s === best) tied++;
    }
    if (!heroLost) {
      if (tied === 1) { wins++; share += 1; } else { ties++; share += 1 / tied; }
    }
  }
  return {
    equity: Number(((share / iterations) * 100).toFixed(1)),
    win: Number(((wins / iterations) * 100).toFixed(1)),
    tie: Number(((ties / iterations) * 100).toFixed(1)),
    iterations
  };
}

/**
 * Equidade contra um RANGE (lista de combinações [c1, c2] do vilão), em Hold'em.
 * No river é exata (percorre todas as combinações); antes, Monte Carlo.
 * Combinações que colidem com a mão do herói ou com a mesa são ignoradas.
 */
export function rangeEquity({ hero, board = [], range, iterations = 1500 }) {
  const known = new Set([...hero, ...board].map(cardId));
  const combos = range.filter(([a, b]) => !known.has(a.id) && !known.has(b.id));
  if (!combos.length) return { equity: 0, win: 0, tie: 0, combos: 0 };
  let share = 0, wins = 0, ties = 0, n = 0;
  const play = (villain, full) => {
    const h = evaluateHand([...hero, ...full]).score;
    const v = evaluateHand([...villain, ...full]).score;
    n++;
    if (h > v) { wins++; share += 1; } else if (h === v) { ties++; share += 0.5; }
  };
  if (board.length === 5) {
    for (const c of combos) play(c, board);
  } else {
    const rnd = makeFastRng();
    const need = 5 - board.length;
    for (let it = 0; it < iterations; it++) {
      const villain = combos[rnd(combos.length)];
      const deck = remainingDeck([...hero, ...board, ...villain]);
      for (let i = 0; i < need; i++) { const j = i + rnd(deck.length - i); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
      play(villain, [...board, ...deck.slice(0, need)]);
    }
  }
  return {
    equity: Number(((share / n) * 100).toFixed(1)),
    win: Number(((wins / n) * 100).toFixed(1)),
    tie: Number(((ties / n) * 100).toFixed(1)),
    combos: combos.length
  };
}

/** Todas as combinações de 2 cartas fora das cartas conhecidas. */
export function allCombos(known = []) {
  const deck = remainingDeck(known);
  const out = [];
  for (let i = 0; i < deck.length; i++) for (let j = i + 1; j < deck.length; j++) out.push([deck[i], deck[j]]);
  return out;
}

/**
 * Outs: cartas da próxima rua que melhoram a SUA mão para uma categoria superior,
 * desconsiderando melhorias que vêm só da mesa (ex.: a mesa formar par serve para todos).
 * Válido no flop e no turn.
 */
export function computeOuts(variant, hero, board) {
  if (board.length < 3 || board.length >= 5) return { count: 0, cards: [] };
  const current = evaluateForVariant(variant, hero, board);
  const deck = remainingDeck([...hero, ...board]);
  const outs = [];
  for (const c of deck) {
    const nb = [...board, c];
    const next = evaluateForVariant(variant, hero, nb);
    if (next.tier <= current.tier) continue;
    const boardOnly = evaluateHand(nb);
    if (variant !== 'omaha' && boardOnly.tier >= next.tier) continue;
    outs.push(c);
  }
  return { count: outs.length, cards: outs };
}
