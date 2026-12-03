import { cryptoShuffle } from './rng.js';

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export const HAND_CATEGORIES = [
  'Carta Alta', 'Um Par', 'Dois Pares', 'Trinca', 'Sequência',
  'Flush', 'Full House', 'Quadra', 'Straight Flush'
];

const RANK_NAME_PLURAL = {
  2: 'Dois', 3: 'Três', 4: 'Quatros', 5: 'Cincos', 6: 'Seis', 7: 'Setes', 8: 'Oitos',
  9: 'Noves', 10: 'Dez', 11: 'Valetes', 12: 'Damas', 13: 'Reis', 14: 'Ases'
};
const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = v => RANK_LABEL[v] || String(v);

export function makeCard(rank, suit) {
  const value = RANKS.indexOf(rank) + 2;
  if (value < 2) throw new Error(`Valor de carta inválido: ${rank}`);
  if (!SUITS.includes(suit)) throw new Error(`Naipe inválido: ${suit}`);
  return { rank, value, suit, isRed: suit === '♥' || suit === '♦', id: `${rank}${suit}` };
}

export const cardId = c => `${c.rank}${c.suit}`;

/** Baralho de 52 cartas embaralhado, opcionalmente sem as cartas informadas. */
export function createDeck(excludeCards = []) {
  const excluded = new Set(excludeCards.map(cardId));
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const c = makeCard(rank, suit);
      if (!excluded.has(c.id)) deck.push(c);
    }
  }
  return cryptoShuffle(deck);
}

/** Sapato com vários baralhos (Blackjack / Baccarat). */
export function createShoe(numDecks) {
  const cards = [];
  for (let d = 0; d < numDecks; d++) {
    for (const suit of SUITS) for (const rank of RANKS) cards.push(makeCard(rank, suit));
  }
  return cryptoShuffle(cards);
}

/**
 * Converte texto em cartas. Aceita "Ah Kd", "A♥ K♦", "10s Tc", "qh,7c".
 */
export function parseCards(text) {
  const suitMap = { s: '♠', h: '♥', d: '♦', c: '♣', '♠': '♠', '♥': '♥', '♦': '♦', '♣': '♣' };
  const tokens = String(text || '').trim().split(/[\s,;]+/).filter(Boolean);
  const cards = tokens.map(tok => {
    const t = tok.trim();
    const suitChar = t.slice(-1).toLowerCase();
    let rank = t.slice(0, -1).toUpperCase();
    if (rank === 'T') rank = '10';
    const suit = suitMap[suitChar] || suitMap[t.slice(-1)];
    if (!suit || !RANKS.includes(rank)) throw new Error(`Carta inválida: "${tok}"`);
    return makeCard(rank, suit);
  });
  const ids = new Set(cards.map(cardId));
  if (ids.size !== cards.length) throw new Error('Há cartas repetidas.');
  return cards;
}

function straightHigh(valueSet) {
  for (let high = 14; high >= 5; high--) {
    let ok = true;
    for (let v = high; v > high - 5; v--) {
      const real = v === 1 ? 14 : v;
      if (!valueSet.has(real)) { ok = false; break; }
    }
    if (ok) return high;
  }
  return 0;
}

function pack(tier, kickers) {
  let s = tier;
  for (let i = 0; i < 5; i++) s = s * 15 + (kickers[i] || 0);
  return s;
}

/**
 * Avalia a melhor mão possível com 1 a 7 cartas (Texas Hold'em, Stud, etc.).
 * Retorna { tier, score, name, category, kickers } — score maior vence; scores iguais empatam.
 */
export function evaluateHand(cards) {
  if (!cards || cards.length === 0) return { tier: -1, score: -1, name: '-', category: '-', kickers: [] };

  const counts = new Array(15).fill(0);
  const bySuit = {};
  for (const c of cards) {
    counts[c.value]++;
    (bySuit[c.suit] ||= []).push(c.value);
  }

  let flushVals = null;
  for (const s of Object.keys(bySuit)) {
    if (bySuit[s].length >= 5) flushVals = [...bySuit[s]].sort((a, b) => b - a);
  }

  if (flushVals) {
    const sf = straightHigh(new Set(flushVals));
    if (sf) {
      const name = sf === 14 ? 'Royal Flush' : `Straight Flush (${rankLabel(sf)} alto)`;
      return { tier: 8, score: pack(8, [sf]), name, category: sf === 14 ? 'Royal Flush' : 'Straight Flush', kickers: [sf] };
    }
  }

  const quads = [], trips = [], pairs = [], singles = [];
  for (let v = 14; v >= 2; v--) {
    if (counts[v] === 4) quads.push(v);
    else if (counts[v] === 3) trips.push(v);
    else if (counts[v] === 2) pairs.push(v);
    else if (counts[v] === 1) singles.push(v);
  }
  const highestExcluding = (exclude, n) => {
    const out = [];
    for (let v = 14; v >= 2 && out.length < n; v--) {
      if (counts[v] > 0 && !exclude.includes(v)) out.push(v);
    }
    return out;
  };

  if (quads.length) {
    const k = highestExcluding([quads[0]], 1);
    return { tier: 7, score: pack(7, [quads[0], ...k]), name: `Quadra de ${RANK_NAME_PLURAL[quads[0]]}`, category: 'Quadra', kickers: [quads[0], ...k] };
  }

  if (trips.length && (trips.length >= 2 || pairs.length)) {
    const t = trips[0];
    const p = Math.max(trips[1] || 0, pairs[0] || 0);
    return { tier: 6, score: pack(6, [t, p]), name: `Full House (${RANK_NAME_PLURAL[t]} com ${RANK_NAME_PLURAL[p]})`, category: 'Full House', kickers: [t, p] };
  }

  if (flushVals) {
    const top = flushVals.slice(0, 5);
    return { tier: 5, score: pack(5, top), name: `Flush (${rankLabel(top[0])} alto)`, category: 'Flush', kickers: top };
  }

  const st = straightHigh(new Set(cards.map(c => c.value)));
  if (st) {
    return { tier: 4, score: pack(4, [st]), name: `Sequência (${rankLabel(st)} alta)`, category: 'Sequência', kickers: [st] };
  }

  if (trips.length) {
    const k = highestExcluding([trips[0]], 2);
    return { tier: 3, score: pack(3, [trips[0], ...k]), name: `Trinca de ${RANK_NAME_PLURAL[trips[0]]}`, category: 'Trinca', kickers: [trips[0], ...k] };
  }

  if (pairs.length >= 2) {
    const [p1, p2] = pairs;
    const k = highestExcluding([p1, p2], 1);
    return { tier: 2, score: pack(2, [p1, p2, ...k]), name: `Dois Pares (${RANK_NAME_PLURAL[p1]} e ${RANK_NAME_PLURAL[p2]})`, category: 'Dois Pares', kickers: [p1, p2, ...k] };
  }

  if (pairs.length === 1) {
    const k = highestExcluding([pairs[0]], 3);
    return { tier: 1, score: pack(1, [pairs[0], ...k]), name: `Par de ${RANK_NAME_PLURAL[pairs[0]]}`, category: 'Um Par', kickers: [pairs[0], ...k] };
  }

  const top = highestExcluding([], 5);
  return { tier: 0, score: pack(0, top), name: `Carta Alta (${rankLabel(top[0])})`, category: 'Carta Alta', kickers: top };
}

function combinations(arr, k) {
  const out = [];
  const rec = (start, combo) => {
    if (combo.length === k) { out.push(combo.slice()); return; }
    for (let i = start; i < arr.length; i++) { combo.push(arr[i]); rec(i + 1, combo); combo.pop(); }
  };
  rec(0, []);
  return out;
}

/** Omaha: obrigatoriamente 2 cartas da mão + 3 da mesa. */
export function evaluateOmaha(hole, board) {
  if (!board || board.length < 3) return evaluateHand(hole);
  let best = null;
  for (const h of combinations(hole, 2)) {
    for (const b of combinations(board, 3)) {
      const ev = evaluateHand([...h, ...b]);
      if (!best || ev.score > best.score) best = ev;
    }
  }
  return best;
}

export function evaluateForVariant(variant, hole, board) {
  return variant === 'omaha' ? evaluateOmaha(hole, board) : evaluateHand([...hole, ...board]);
}

/** Fórmula de Chen (Bill Chen) — pontuação de mãos iniciais de Hold'em. */
export function chenScore(c1, c2) {
  const hi = Math.max(c1.value, c2.value);
  const lo = Math.min(c1.value, c2.value);
  const base = v => (v === 14 ? 10 : v === 13 ? 8 : v === 12 ? 7 : v === 11 ? 6 : v / 2);
  let score;
  if (hi === lo) {
    score = Math.max(5, base(hi) * 2);
  } else {
    score = base(hi);
    if (c1.suit === c2.suit) score += 2;
    const gap = hi - lo - 1;
    score -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
    if (gap <= 1 && hi < 12) score += 1;
  }
  return Math.ceil(score);
}

/** Notação curta da mão inicial: "AKs", "T9o", "77". */
export function startingHandLabel(c1, c2) {
  const hi = c1.value >= c2.value ? c1 : c2;
  const lo = hi === c1 ? c2 : c1;
  const l = v => (v === 10 ? 'T' : rankLabel(v));
  if (hi.value === lo.value) return `${l(hi.value)}${l(lo.value)}`;
  return `${l(hi.value)}${l(lo.value)}${hi.suit === lo.suit ? 's' : 'o'}`;
}
