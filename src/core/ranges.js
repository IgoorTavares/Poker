// Ranges pré-flop em grade 13×13 (pares na diagonal, suited acima, offsuit abaixo).
// Usa a mesma régua do Professor IA (fórmula de Chen + limite por posição), então a grade,
// as dicas da mesa e o treino de pré-flop sempre concordam entre si.
import { makeCard, chenScore } from './pokerRules.js';
import { OPEN_THRESHOLD } from '../ai/aiCoach.js';
import { positionGroup } from '../ai/botProfiles.js';

export const GRID_RANKS = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2'];
export const short = r => (r === '10' ? 'T' : r);
export const OPEN_POSITIONS = ['UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB'];

/** Célula da grade: { label: 'AKs', r1, r2, kind: 'pair'|'suited'|'offsuit', combos, chen } */
export function gridCell(i, j) {
  const r1 = GRID_RANKS[Math.min(i, j)], r2 = GRID_RANKS[Math.max(i, j)];
  const kind = i === j ? 'pair' : i < j ? 'suited' : 'offsuit';
  const label = `${short(r1)}${short(r2)}${kind === 'pair' ? '' : kind === 'suited' ? 's' : 'o'}`;
  const c1 = makeCard(r1, '♠');
  const c2 = makeCard(r2, kind === 'suited' ? '♠' : '♥');
  return { label, r1, r2, kind, combos: kind === 'pair' ? 6 : kind === 'suited' ? 4 : 12, chen: chenScore(c1, c2) };
}

export const ALL_CELLS = GRID_RANKS.flatMap((_, i) => GRID_RANKS.map((__, j) => ({ i, j, ...gridCell(i, j) })));

/** Classe de mão (ex.: 'AKs') de duas cartas reais. */
export function classOf(a, b) {
  const [hi, lo] = a.value >= b.value ? [a, b] : [b, a];
  if (hi.value === lo.value) return `${short(hi.rank)}${short(lo.rank)}`;
  return `${short(hi.rank)}${short(lo.rank)}${hi.suit === lo.suit ? 's' : 'o'}`;
}

/** Abrir com raise quando todos desistiram antes (mesma régua do Professor). */
export const opensFrom = (chen, position) => chen >= OPEN_THRESHOLD[positionGroup(position)];

/** Primeira posição (da mais apertada para a mais solta) em que a mão já é abertura. */
export function earliestOpen(chen) {
  return OPEN_POSITIONS.find(p => opensFrom(chen, p)) || null;
}

/* ---------------- Push/fold (torneio, stack curto) ----------------
 * Régua simplificada pela fórmula de Chen que aproxima as tabelas de equilíbrio (Nash):
 * quanto menor o stack e mais tarde a posição, mais mãos vão all-in. */
export const PUSH_STACKS = [5, 8, 12];
const PUSH_TH = {
  5: { early: 5, middle: 4, late: 2, blinds: 1 },
  8: { early: 6, middle: 5, late: 4, blinds: 3 },
  12: { early: 8, middle: 7, late: 5, blinds: 4 }
};
const CALL_TH = { 5: 4, 8: 6, 12: 7 };
export const stackBucket = bb => (bb <= 5 ? 5 : bb <= 8 ? 8 : 12);

/** Mínimo de Chen para ir all-in primeiro (ninguém entrou antes). */
export function pushThreshold(stackBB, position, { bubble = false } = {}) {
  const th = PUSH_TH[stackBucket(stackBB)][positionGroup(position === 'BTN/SB' ? 'BTN' : position)];
  return th + (bubble ? 1 : 0);
}
/** Mínimo de Chen para pagar um all-in. Fora do Big Blind e na bolha (ICM) é mais apertado. */
export function callThreshold(stackBB, { isBB = true, bubble = false } = {}) {
  return CALL_TH[stackBucket(stackBB)] + (isBB ? 0 : 1) + (bubble ? 2 : 0);
}

/** Percentual das 1.326 combinações que satisfazem `pred(cell)`. */
export function rangePercent(pred) {
  const combos = ALL_CELLS.filter(pred).reduce((a, c) => a + c.combos, 0);
  return (combos / 1326) * 100;
}
