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
