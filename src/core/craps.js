// Craps — regras de cassino (mesa americana com odds 3-4-5x).
// Estado puro + resolução de cada lançamento, para a tela e para os testes.
import { cryptoRandomInt } from './rng.js';

export const POINTS = [4, 5, 6, 8, 9, 10];
/** Quantas das 36 combinações dão cada total. */
export const ways = total => (total < 2 || total > 12 ? 0 : 6 - Math.abs(total - 7));

/** Vantagem da casa (%) de cada aposta, por decisão. */
export const EDGE = {
  pass: 1.41, dp: 1.36, come: 1.41, dc: 1.36, passOdds: 0, dpOdds: 0,
  place4: 6.67, place10: 6.67, place5: 4.0, place9: 4.0, place6: 1.52, place8: 1.52,
  field: 2.78, any7: 16.67, anyCraps: 11.11,
  hard4: 11.11, hard10: 11.11, hard6: 9.09, hard8: 9.09
};

export const LABEL = {
  pass: 'Pass Line', dp: "Don't Pass", come: 'Come', dc: "Don't Come", passOdds: 'Odds (Pass)', dpOdds: "Odds (Don't Pass)",
  place4: 'Place 4', place5: 'Place 5', place6: 'Place 6', place8: 'Place 8', place9: 'Place 9', place10: 'Place 10',
  field: 'Field', any7: 'Any 7', anyCraps: 'Any Craps', hard4: 'Hard 4', hard6: 'Hard 6', hard8: 'Hard 8', hard10: 'Hard 10'
};

export const PAYS = {
  pass: '1:1', dp: '1:1', come: '1:1', dc: '1:1', passOdds: '2:1 · 3:2 · 6:5', dpOdds: '1:2 · 2:3 · 5:6',
  place4: '9:5', place10: '9:5', place5: '7:5', place9: '7:5', place6: '7:6', place8: '7:6',
  field: '1:1 · 2 paga 2:1 · 12 paga 3:1', any7: '4:1', anyCraps: '7:1', hard4: '7:1', hard10: '7:1', hard6: '9:1', hard8: '9:1'
};

const PASS_ODDS = { 4: [2, 1], 10: [2, 1], 5: [3, 2], 9: [3, 2], 6: [6, 5], 8: [6, 5] };
const DP_ODDS = { 4: [1, 2], 10: [1, 2], 5: [2, 3], 9: [2, 3], 6: [5, 6], 8: [5, 6] };
const PLACE_PAY = { 4: [9, 5], 10: [9, 5], 5: [7, 5], 9: [7, 5], 6: [7, 6], 8: [7, 6] };
/** Odds 3-4-5x: múltiplo máximo da aposta da linha em cada point. */
export const ODDS_MULT = { 4: 3, 10: 3, 5: 4, 9: 4, 6: 5, 8: 5 };
export const LAY_MULT = 6; // Don't Pass: pode "deitar" até 6x (ganha 3x/4x/5x)

const pay = (stake, [a, b]) => Math.floor((stake * a) / b); // cassino arredonda para baixo

export function newCrapsState() {
  const bets = {};
  for (const k of Object.keys(LABEL)) bets[k] = 0;
  return { point: null, bets, comePts: {}, dcPts: {} };
}

export const rollDice = () => [1 + cryptoRandomInt(6), 1 + cryptoRandomInt(6)];

/** Total em fichas que está na mesa. */
export function onTable(s) {
  return Object.values(s.bets).reduce((a, b) => a + b, 0)
    + Object.values(s.comePts).reduce((a, b) => a + b, 0)
    + Object.values(s.dcPts).reduce((a, b) => a + b, 0);
}

/** Máximo que ainda pode ir em Odds. */
export function maxOdds(s, key) {
  if (!s.point) return 0;
  if (key === 'passOdds') return Math.max(0, s.bets.pass * ODDS_MULT[s.point] - s.bets.passOdds);
  if (key === 'dpOdds') return Math.max(0, s.bets.dp * LAY_MULT - s.bets.dpOdds);
  return Infinity;
}

/** Pode colocar `amount` nesta aposta agora? Devolve null ou o motivo. */
export function placeError(s, key, amount) {
  if (!(key in s.bets)) return 'Aposta desconhecida.';
  if ((key === 'pass' || key === 'dp') && s.point) return `${LABEL[key]} só no come-out (antes do point). Use Come / Don't Come agora.`;
  if ((key === 'come' || key === 'dc') && !s.point) return `${LABEL[key]} só depois que o point está marcado. No come-out use ${key === 'come' ? 'Pass Line' : "Don't Pass"}.`;
  if (key === 'passOdds' || key === 'dpOdds') {
    const line = key === 'passOdds' ? 'pass' : 'dp';
    if (!s.point) return 'Odds só depois que o point está marcado.';
    if (!s.bets[line]) return `Primeiro é preciso ter aposta na ${LABEL[line]}.`;
    if (amount > maxOdds(s, key)) return `Limite de Odds atingido (${key === 'passOdds' ? `${ODDS_MULT[s.point]}x` : '6x'} a aposta da linha).`;
  }
  return null;
}

/** Aposta que pode ser retirada da mesa? (Pass/Come já com point são "contratos".) */
export function isRemovable(s, key) {
  if (key === 'pass' && s.point) return false;
  if (key === 'dp' && s.point) return false; // poderia, mas é jogar fora a vantagem — mantemos travada
  return true;
}

/** Bets that act on this roll (place/hardways are "off" on the come-out). */
export const isWorking = (s, key) => !(/^(place|hard)/.test(key) && !s.point);

/**
 * Resolve um lançamento. Muda o estado e devolve:
 * { total, hard, pointBefore, pointAfter, credit, events: [{ key, label, outcome, stake, pay, credit, note }] }
 * outcome: 'win' | 'lose' | 'push' | 'move'. credit = fichas devolvidas à banca agora.
 */
export function resolveRoll(s, d1, d2) {
  const total = d1 + d2;
  const hard = d1 === d2;
  const pointBefore = s.point;
  const events = [];
  const B = s.bets;
  const win = (key, stake, profit, { stays = false, label = LABEL[key], note = '' } = {}) => {
    events.push({ key, label, outcome: 'win', stake, pay: profit, credit: stays ? profit : stake + profit, note });
  };
  const lose = (key, stake, label = LABEL[key], note = '') => events.push({ key, label, outcome: 'lose', stake, pay: -stake, credit: 0, note });

  // 1) Apostas de uma jogada só
  if (B.field) {
    if ([3, 4, 9, 10, 11].includes(total)) win('field', B.field, B.field);
    else if (total === 2) win('field', B.field, B.field * 2, { note: '2 paga em dobro' });
    else if (total === 12) win('field', B.field, B.field * 3, { note: '12 paga 3:1' });
    else lose('field', B.field);
    B.field = 0;
  }
  if (B.any7) { if (total === 7) win('any7', B.any7, B.any7 * 4); else lose('any7', B.any7); B.any7 = 0; }
  if (B.anyCraps) { if ([2, 3, 12].includes(total)) win('anyCraps', B.anyCraps, B.anyCraps * 7); else lose('anyCraps', B.anyCraps); B.anyCraps = 0; }

  // 2) Hardways e Place (desligadas no come-out)
  if (pointBefore) {
    for (const n of [4, 6, 8, 10]) {
      const k = `hard${n}`;
      if (!B[k]) continue;
      if (total === n && hard) { win(k, B[k], B[k] * (n === 6 || n === 8 ? 9 : 7)); B[k] = 0; }
      else if (total === 7) { lose(k, B[k], LABEL[k], 'saiu 7'); B[k] = 0; }
      else if (total === n) { lose(k, B[k], LABEL[k], `${n} “fácil” (${d1}+${d2})`); B[k] = 0; }
    }
    for (const n of POINTS) {
      const k = `place${n}`;
      if (!B[k]) continue;
      if (total === n) win(k, B[k], pay(B[k], PLACE_PAY[n]), { stays: true, note: 'a aposta continua na mesa' });
      else if (total === 7) { lose(k, B[k]); B[k] = 0; }
    }
  }

  // 3) Come / Don't Come que já estão num número
  for (const n of Object.keys(s.comePts).map(Number)) {
    const st = s.comePts[n];
    if (total === n) { win('come', st, st, { label: `Come no ${n}` }); delete s.comePts[n]; }
    else if (total === 7) { lose('come', st, `Come no ${n}`); delete s.comePts[n]; }
  }
  for (const n of Object.keys(s.dcPts).map(Number)) {
    const st = s.dcPts[n];
    if (total === 7) { win('dc', st, st, { label: `Don't Come no ${n}` }); delete s.dcPts[n]; }
    else if (total === n) { lose('dc', st, `Don't Come no ${n}`); delete s.dcPts[n]; }
  }

  // 4) Come / Don't Come novos (funcionam como um come-out particular)
  if (B.come) {
    if (total === 7 || total === 11) win('come', B.come, B.come);
    else if ([2, 3, 12].includes(total)) lose('come', B.come);
    else { s.comePts[total] = (s.comePts[total] || 0) + B.come; events.push({ key: 'come', label: 'Come', outcome: 'move', stake: B.come, pay: 0, credit: 0, note: `vai para o ${total}` }); }
    B.come = 0;
  }
  if (B.dc) {
    if (total === 2 || total === 3) { win('dc', B.dc, B.dc); B.dc = 0; }
    else if (total === 12) events.push({ key: 'dc', label: "Don't Come", outcome: 'push', stake: B.dc, pay: 0, credit: 0, note: '12 empata (barrado)' });
    else if (total === 7 || total === 11) { lose('dc', B.dc); B.dc = 0; }
    else { s.dcPts[total] = (s.dcPts[total] || 0) + B.dc; events.push({ key: 'dc', label: "Don't Come", outcome: 'move', stake: B.dc, pay: 0, credit: 0, note: `vai para o ${total}` }); B.dc = 0; }
  }

  // 5) Pass Line / Don't Pass + Odds
  if (!pointBefore) {
    if (total === 7 || total === 11) {
      if (B.pass) { win('pass', B.pass, B.pass, { note: 'natural' }); B.pass = 0; }
      if (B.dp) { lose('dp', B.dp); B.dp = 0; }
    } else if ([2, 3, 12].includes(total)) {
      if (B.pass) { lose('pass', B.pass, LABEL.pass, 'craps'); B.pass = 0; }
      if (B.dp) {
        if (total === 12) events.push({ key: 'dp', label: LABEL.dp, outcome: 'push', stake: B.dp, pay: 0, credit: 0, note: '12 empata (barrado)' });
        else { win('dp', B.dp, B.dp); B.dp = 0; }
      }
    } else {
      s.point = total;
    }
  } else if (total === pointBefore || total === 7) {
    const made = total === pointBefore;
    if (B.pass) { if (made) win('pass', B.pass, B.pass, { note: 'point feito' }); else lose('pass', B.pass, LABEL.pass, 'seven-out'); }
    if (B.passOdds) { if (made) win('passOdds', B.passOdds, pay(B.passOdds, PASS_ODDS[pointBefore]), { note: 'paga a proporção real' }); else lose('passOdds', B.passOdds); }
    if (B.dp) { if (!made) win('dp', B.dp, B.dp); else lose('dp', B.dp); }
    if (B.dpOdds) { if (!made) win('dpOdds', B.dpOdds, pay(B.dpOdds, DP_ODDS[pointBefore]), { note: 'paga a proporção real' }); else lose('dpOdds', B.dpOdds); }
    B.pass = B.passOdds = B.dp = B.dpOdds = 0;
    s.point = null;
  }

  const credit = events.reduce((a, e) => a + e.credit, 0);
  return { total, hard, d1, d2, pointBefore, pointAfter: s.point, credit, events };
}

/** Chance (%) de cada aposta de linha ganhar a partir do point atual. */
export function pointWinChance(point) {
  return (ways(point) / (ways(point) + 6)) * 100;
}
