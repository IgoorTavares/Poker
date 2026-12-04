// Video Poker — Jacks or Better 9/6 ("full pay").
// Motor de avaliação rápido + estratégia ótima calculada por enumeração exata:
// para cada uma das 32 formas de segurar as cartas, soma todas as trocas possíveis
// das 47 cartas restantes (≈2,6 milhões de mãos) e escolhe a de maior valor esperado.
import { SUITS, RANKS, makeCard, createDeck } from './pokerRules.js';

/** Linhas da tabela de pagamento, da maior para a menor. Pagamento por moeda apostada. */
export const PAYTABLE = [
  { key: 'royal', name: 'Royal Flush', pay: 250, max: 800 },
  { key: 'sf', name: 'Straight Flush', pay: 50 },
  { key: 'quads', name: 'Quadra', pay: 25 },
  { key: 'full', name: 'Full House', pay: 9 },
  { key: 'flush', name: 'Flush', pay: 6 },
  { key: 'straight', name: 'Sequência', pay: 4 },
  { key: 'trips', name: 'Trinca', pay: 3 },
  { key: 'twopair', name: 'Dois Pares', pay: 2 },
  { key: 'jacks', name: 'Par de Valetes ou maior', pay: 1 }
];
export const VP_RTP = 99.54; // retorno teórico com estratégia perfeita e 5 moedas
export const MAX_COINS = 5;

const NOTHING = PAYTABLE.length; // índice "sem prêmio"
const ROYAL_MASK = 0x1F00;       // 10 J Q K A
const WHEEL_MASK = 0x100F;       // A 2 3 4 5
const cnt = new Int8Array(13);

/** Pagamento em moedas para a linha `idx` apostando `coins` moedas. */
export function payFor(idx, coins) {
  if (idx >= NOTHING) return 0;
  const row = PAYTABLE[idx];
  return (coins === MAX_COINS && row.max ? row.max : row.pay) * coins;
}

/** Converte uma carta do app (objeto) para inteiro 0–51: rank*4 + naipe. */
export const toInt = c => (c.value - 2) * 4 + SUITS.indexOf(c.suit);
export const fromInt = n => makeCard(RANKS[n >> 2], SUITS[n & 3]);

/** Classifica 5 cartas (inteiros) e devolve o índice da linha da tabela (ou NOTHING). */
function classify(a, b, c, d, e) {
  const ra = a >> 2, rb = b >> 2, rc = c >> 2, rd = d >> 2, re = e >> 2;
  const mask = (1 << ra) | (1 << rb) | (1 << rc) | (1 << rd) | (1 << re);
  const flush = ((a & 3) === (b & 3)) && ((a & 3) === (c & 3)) && ((a & 3) === (d & 3)) && ((a & 3) === (e & 3));
  // conta quantos ranks distintos há
  let m = mask, distinct = 0;
  while (m) { m &= m - 1; distinct++; }
  if (distinct === 5) {
    const low = mask & -mask;
    const straight = mask / low === 31 || mask === WHEEL_MASK;
    if (straight && flush) return mask === ROYAL_MASK ? 0 : 1;
    if (flush) return 4;
    if (straight) return 5;
    return NOTHING;
  }
  cnt[ra]++; cnt[rb]++; cnt[rc]++; cnt[rd]++; cnt[re]++;
  let res = NOTHING;
  if (distinct === 4) {
    // um par: paga se for de Valetes (rank 9) para cima
    for (const r of [ra, rb, rc, rd, re]) if (cnt[r] === 2) { res = r >= 9 ? 8 : NOTHING; break; }
  } else if (distinct === 3) {
    res = (cnt[ra] === 3 || cnt[rb] === 3 || cnt[rc] === 3) ? 6 : 7;
  } else {
    res = (cnt[ra] === 4 || cnt[rb] === 4) ? 2 : 3;
  }
  cnt[ra] = 0; cnt[rb] = 0; cnt[rc] = 0; cnt[rd] = 0; cnt[re] = 0;
  return res;
}

/** Avalia uma mão de 5 cartas do app: { idx, key, name, pay(coins) }. */
export function evaluateVP(cards) {
  const [a, b, c, d, e] = cards.map(toInt);
  const idx = classify(a, b, c, d, e);
  return idx >= NOTHING
    ? { idx, key: 'none', name: 'Sem prêmio' }
    : { idx, key: PAYTABLE[idx].key, name: PAYTABLE[idx].name };
}

/**
 * Valor esperado (em moedas, para a aposta informada) de cada uma das 32 formas de segurar.
 * Devolve a lista ordenada da melhor para a pior: [{ hold: [bool×5], mask, ev }].
 */
export function analyzeHolds(cards, coins = MAX_COINS) {
  const hand = cards.map(toInt);
  const pays = PAYTABLE.map((_, i) => payFor(i, coins)).concat([0]);
  const inHand = new Set(hand);
  const deck = [];
  for (let n = 0; n < 52; n++) if (!inHand.has(n)) deck.push(n);
  const D = deck.length; // 47
  const out = [];
  for (let mask = 0; mask < 32; mask++) {
    const held = [];
    for (let i = 0; i < 5; i++) if (mask & (1 << i)) held.push(hand[i]);
    const need = 5 - held.length;
    let total = 0, combos = 0;
    const h = held;
    if (need === 0) {
      total = pays[classify(h[0], h[1], h[2], h[3], h[4])]; combos = 1;
    } else if (need === 1) {
      for (let i = 0; i < D; i++) { total += pays[classify(h[0], h[1], h[2], h[3], deck[i])]; combos++; }
    } else if (need === 2) {
      for (let i = 0; i < D; i++) for (let j = i + 1; j < D; j++) { total += pays[classify(h[0], h[1], h[2], deck[i], deck[j])]; combos++; }
    } else if (need === 3) {
      for (let i = 0; i < D; i++) for (let j = i + 1; j < D; j++) for (let k = j + 1; k < D; k++) { total += pays[classify(h[0], h[1], deck[i], deck[j], deck[k])]; combos++; }
    } else if (need === 4) {
      const x = h[0];
      for (let i = 0; i < D; i++) for (let j = i + 1; j < D; j++) for (let k = j + 1; k < D; k++) {
        const di = deck[i], dj = deck[j], dk = deck[k];
        for (let l = k + 1; l < D; l++) { total += pays[classify(x, di, dj, dk, deck[l])]; combos++; }
      }
    } else {
      for (let i = 0; i < D; i++) for (let j = i + 1; j < D; j++) for (let k = j + 1; k < D; k++) {
        const di = deck[i], dj = deck[j], dk = deck[k];
        for (let l = k + 1; l < D; l++) {
          const dl = deck[l];
          for (let m = l + 1; m < D; m++) { total += pays[classify(di, dj, dk, dl, deck[m])]; combos++; }
        }
      }
    }
    out.push({ mask, hold: [0, 1, 2, 3, 4].map(i => !!(mask & (1 << i))), ev: total / combos });
  }
  out.sort((p, q) => q.ev - p.ev || popcount(p.mask) - popcount(q.mask));
  return out;
}

const popcount = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

/** Nome didático para um conjunto de cartas seguradas ("4 para Royal", "Par alto"…). */
export function describeHold(cards, hold) {
  const held = cards.filter((_, i) => hold[i]);
  const n = held.length;
  if (n === 0) return 'Descartar tudo (trocar as 5)';
  if (n === 5) {
    const r = evaluateVP(cards);
    return r.idx < NOTHING ? `Manter as 5 cartas (${r.name})` : 'Manter as 5 cartas';
  }
  const vals = held.map(c => c.value);
  const counts = {};
  vals.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
  const groups = Object.values(counts).sort((a, b) => b - a);
  const sameSuit = held.every(c => c.suit === held[0].suit);
  const highs = vals.filter(v => v >= 11).length;
  const uniq = [...new Set(vals)];
  const royalish = n >= 2 && sameSuit && vals.every(v => v >= 10) && uniq.length === n;
  // Cobertura de sequência: quantos valores cabem numa janela de 5.
  const lowVals = uniq.map(v => (v === 14 ? 1 : v));
  const span = Math.min(Math.max(...uniq) - Math.min(...uniq), Math.max(...lowVals) - Math.min(...lowVals));
  const straightish = uniq.length === n && span <= 4;

  if (groups[0] === 4) return 'Quadra';
  if (groups[0] === 3) return 'Trinca';
  if (groups[0] === 2 && groups[1] === 2) return 'Dois pares';
  if (groups[0] === 2) {
    const pv = Number(Object.keys(counts).find(k => counts[k] === 2));
    return n === 2 ? (pv >= 11 ? 'Par alto (Valetes ou maior)' : 'Par baixo') : (pv >= 11 ? 'Par alto' : 'Par baixo') + ' com acompanhante';
  }
  if (royalish && n === 2 && highs === 2) return '2 cartas altas do mesmo naipe';
  if (royalish) return `${n} para Royal Flush`;
  if (sameSuit && straightish && n >= 3) return `${n} para Straight Flush`;
  if (sameSuit && n === 4) return '4 para Flush';
  if (straightish && n === 4) {
    const min = Math.min(...uniq);
    const open = span === 3 && min >= 2 && Math.max(...uniq) <= 13 && !uniq.includes(14);
    return open ? '4 para sequência aberta' : '4 para sequência interna (gutshot)';
  }
  if (sameSuit && n === 3) return '3 para Flush';
  if (sameSuit && n === 2 && highs === 2) return '2 cartas altas do mesmo naipe';
  if (highs === n) return n === 1 ? 'Uma carta alta' : `${n} cartas altas`;
  return `Segurar ${n} carta${n > 1 ? 's' : ''}`;
}

/** Baralho novo para uma rodada: as 5 primeiras são a mão, as seguintes servem de reposição. */
export function vpDeck() { return createDeck(); }
