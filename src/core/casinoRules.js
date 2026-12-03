import { createShoe } from './pokerRules.js';
import { cryptoRandomInt } from './rng.js';

/* =====================================================================
   BLACKJACK — 6 baralhos, dealer para em soft 17 (S17), Blackjack paga 3:2,
   Double em quaisquer 2 cartas, Double após Split, Split até 4 mãos,
   Ases divididos recebem só 1 carta. Dealer confere Blackjack (peek).
   ===================================================================== */
export const BJ_RULES = {
  decks: 6,
  penetration: 0.75,
  dealerHitsSoft17: false,
  blackjackPays: 1.5,
  doubleAfterSplit: true,
  maxHands: 4
};

export function bjCardValue(c) {
  if (c.rank === 'A') return 11;
  if (['K', 'Q', 'J', '10'].includes(c.rank)) return 10;
  return Number(c.rank);
}

export function bjHandInfo(cards, fromSplit = false) {
  let total = 0, aces = 0;
  for (const c of cards) { total += bjCardValue(c); if (c.rank === 'A') aces++; }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return {
    total,
    soft: aces > 0,
    busted: total > 21,
    blackjack: !fromSplit && cards.length === 2 && total === 21
  };
}

/** Compatibilidade: só o total. */
export const bjHandValue = cards => bjHandInfo(cards).total;

const ACTION_LABEL = { H: 'HIT (pedir)', S: 'STAND (parar)', D: 'DOUBLE (dobrar)', P: 'SPLIT (dividir)' };

/**
 * Estratégia Básica completa (6 baralhos, S17, DAS, sem surrender).
 * opts: { canDouble, canSplit }
 */
export function basicStrategy(cards, dealerUp, opts = {}) {
  const { canDouble = cards.length === 2, canSplit = false } = opts;
  const d = dealerUp.rank === 'A' ? 11 : bjCardValue(dealerUp);
  const info = bjHandInfo(cards);
  const dLabel = dealerUp.rank;
  let action, reason;

  const isPair = cards.length === 2 && bjCardValue(cards[0]) === bjCardValue(cards[1]);
  if (isPair && canSplit) {
    const v = bjCardValue(cards[0]);
    const split = (() => {
      if (v === 11 || v === 8) return true;
      if (v === 10 || v === 5) return false;
      if (v === 9) return (d >= 2 && d <= 6) || d === 8 || d === 9;
      if (v === 7) return d >= 2 && d <= 7;
      if (v === 6) return d >= 2 && d <= 6;
      if (v === 4) return d === 5 || d === 6;
      if (v === 2 || v === 3) return d >= 2 && d <= 7;
      return false;
    })();
    if (split) {
      reason = v === 11 ? 'Sempre divida Ases: cada Ás começa uma mão forte.'
        : v === 8 ? 'Sempre divida 8s: 16 é a pior mão do jogo; dois 8 começam mãos melhores.'
        : `Dividir o par contra ${dLabel} do dealer rende mais no longo prazo do que jogar o total.`;
      return { action: 'P', label: ACTION_LABEL.P, reason };
    }
  }

  if (info.soft && info.total <= 21 && cards.length >= 2 && info.total !== 21) {
    const t = info.total;
    if (t >= 19) { action = 'S'; reason = `Soft ${t} já é uma mão forte. Pare.`; }
    else if (t === 18) {
      if (d >= 3 && d <= 6) { action = canDouble ? 'D' : 'S'; reason = `Soft 18 contra ${dLabel}: dealer fraco, ${canDouble ? 'dobre' : 'pare'}.`; }
      else if (d === 2 || d === 7 || d === 8) { action = 'S'; reason = `Soft 18 contra ${dLabel}: pare.`; }
      else { action = 'H'; reason = `Soft 18 contra ${dLabel}: o dealer é forte; peça — o Ás impede que você estoure com uma carta.`; }
    } else if (t === 17) { action = d >= 3 && d <= 6 && canDouble ? 'D' : 'H'; reason = `Soft 17 nunca para: ${action === 'D' ? 'dobre contra dealer fraco' : 'peça carta'}.`; }
    else if (t === 15 || t === 16) { action = d >= 4 && d <= 6 && canDouble ? 'D' : 'H'; reason = `Soft ${t}: ${action === 'D' ? 'dobre contra 4–6' : 'peça carta sem risco de estourar'}.`; }
    else { action = d >= 5 && d <= 6 && canDouble ? 'D' : 'H'; reason = `Soft ${t}: ${action === 'D' ? 'dobre contra 5–6' : 'peça carta sem risco de estourar'}.`; }
    return { action, label: ACTION_LABEL[action], reason };
  }

  const t = info.total;
  if (t >= 17) { action = 'S'; reason = `Hard ${t}: o risco de estourar ao pedir é alto. Pare.`; }
  else if (t >= 13) {
    if (d <= 6) { action = 'S'; reason = `Hard ${t} contra ${dLabel}: o dealer tem grande chance de estourar. Pare.`; }
    else { action = 'H'; reason = `Hard ${t} contra ${dLabel}: o dealer deve chegar a 17+. Parar perde mais do que pedir.`; }
  } else if (t === 12) {
    if (d >= 4 && d <= 6) { action = 'S'; reason = `12 contra ${dLabel}: deixe o dealer arriscar estourar.`; }
    else { action = 'H'; reason = `12 contra ${dLabel}: só 4 cartas (10, J, Q, K) estouram você; peça.`; }
  } else if (t === 11) { action = d <= 10 && canDouble ? 'D' : 'H'; reason = `11 contra ${dLabel}: ${action === 'D' ? 'dobre — qualquer 10 lhe dá 21' : 'peça carta'}.`; }
  else if (t === 10) { action = d <= 9 && canDouble ? 'D' : 'H'; reason = `10 contra ${dLabel}: ${action === 'D' ? 'dobre' : 'peça (o dealer é forte)'}.`; }
  else if (t === 9) { action = d >= 3 && d <= 6 && canDouble ? 'D' : 'H'; reason = `9 contra ${dLabel}: ${action === 'D' ? 'dobre contra dealer fraco' : 'peça carta'}.`; }
  else { action = 'H'; reason = `${t} não estoura com nenhuma carta: peça.`; }
  return { action, label: ACTION_LABEL[action], reason };
}

export class BlackjackGame {
  constructor(rules = BJ_RULES) {
    this.rules = rules;
    this.newShoe();
    this.phase = 'idle';
  }
  newShoe() {
    this.shoe = createShoe(this.rules.decks);
    this.shoeSize = this.shoe.length;
    this.reshuffled = true;
  }
  draw() { return this.shoe.pop(); }

  /** Inicia a rodada. O chamador já descontou a aposta. */
  start(bet) {
    this.reshuffled = false;
    if (this.shoe.length < this.shoeSize * (1 - this.rules.penetration)) this.newShoe();
    this.hands = [{ cards: [], bet, doubled: false, done: false, fromSplit: false, splitAces: false, decisions: [] }];
    this.dealer = [];
    this.hands[0].cards.push(this.draw()); this.dealer.push(this.draw());
    this.hands[0].cards.push(this.draw()); this.dealer.push(this.draw());
    this.active = 0;
    this.phase = 'player';
    this.extraStake = 0;

    const up = this.dealer[0];
    const dealerBJ = bjHandInfo(this.dealer).blackjack;
    const playerBJ = bjHandInfo(this.hands[0].cards).blackjack;
    if ((up.rank === 'A' || bjCardValue(up) === 10) && dealerBJ) return this.settle();
    if (playerBJ) return this.settle();
    return null;
  }

  get hand() { return this.hands[this.active]; }

  options() {
    if (this.phase !== 'player') return null;
    const h = this.hand;
    const twoCards = h.cards.length === 2;
    const canDouble = twoCards && (!h.fromSplit || this.rules.doubleAfterSplit);
    const canSplit = twoCards && this.hands.length < this.rules.maxHands &&
      bjCardValue(h.cards[0]) === bjCardValue(h.cards[1]);
    return { canDouble, canSplit };
  }

  advice() {
    if (this.phase !== 'player') return null;
    return basicStrategy(this.hand.cards, this.dealer[0], this.options());
  }

  recordDecision(action) {
    const adv = this.advice();
    this.hand.decisions.push({ action, correct: adv.action, ok: adv.action === action, total: bjHandInfo(this.hand.cards).total, dealerUp: this.dealer[0].rank });
    return adv.action === action;
  }

  hit() {
    const ok = this.recordDecision('H');
    this.hand.cards.push(this.draw());
    const info = bjHandInfo(this.hand.cards, this.hand.fromSplit);
    if (info.total >= 21) this.hand.done = true;
    return { ok, result: this.next() };
  }
  stand() {
    const ok = this.recordDecision('S');
    this.hand.done = true;
    return { ok, result: this.next() };
  }
  /** O chamador desconta mais uma aposta igual. */
  double() {
    const ok = this.recordDecision('D');
    this.hand.bet *= 2;
    this.hand.doubled = true;
    this.hand.cards.push(this.draw());
    this.hand.done = true;
    return { ok, result: this.next() };
  }
  /** O chamador desconta mais uma aposta igual. */
  split() {
    const ok = this.recordDecision('P');
    const h = this.hand;
    const aces = h.cards[0].rank === 'A';
    const second = { cards: [h.cards.pop()], bet: h.bet, doubled: false, done: false, fromSplit: true, splitAces: aces, decisions: [] };
    h.fromSplit = true; h.splitAces = aces;
    h.cards.push(this.draw());
    second.cards.push(this.draw());
    this.hands.splice(this.active + 1, 0, second);
    if (aces) { h.done = true; second.done = true; }
    else if (bjHandInfo(h.cards, true).total === 21) h.done = true;
    return { ok, result: this.next() };
  }

  next() {
    if (!this.hand.done) return null;
    while (this.active < this.hands.length && this.hands[this.active].done) this.active++;
    if (this.active < this.hands.length) {
      const h = this.hands[this.active];
      if (bjHandInfo(h.cards, true).total === 21) { h.done = true; return this.next(); }
      return null;
    }
    this.active = this.hands.length - 1;
    return this.settle();
  }

  dealerPlay() {
    const anyAlive = this.hands.some(h => !bjHandInfo(h.cards, h.fromSplit).busted);
    if (!anyAlive) return;
    for (;;) {
      const info = bjHandInfo(this.dealer);
      if (info.total < 17) { this.dealer.push(this.draw()); continue; }
      if (info.total === 17 && info.soft && this.rules.dealerHitsSoft17) { this.dealer.push(this.draw()); continue; }
      break;
    }
  }

  /** Retorna { hands: [{outcome, payout, ...}], totalReturn, totalBet } — payout = valor devolvido (aposta + ganho). */
  settle() {
    this.phase = 'done';
    const dealerInfoInitial = bjHandInfo(this.dealer);
    const playerNatural = this.hands.length === 1 && bjHandInfo(this.hands[0].cards).blackjack;
    if (!dealerInfoInitial.blackjack && !playerNatural) this.dealerPlay();
    const dInfo = bjHandInfo(this.dealer);
    let totalReturn = 0, totalBet = 0;
    const out = this.hands.map(h => {
      const p = bjHandInfo(h.cards, h.fromSplit);
      let outcome, payout;
      if (p.blackjack && !dInfo.blackjack) { outcome = 'blackjack'; payout = h.bet + h.bet * this.rules.blackjackPays; }
      else if (p.blackjack && dInfo.blackjack) { outcome = 'push'; payout = h.bet; }
      else if (dInfo.blackjack) { outcome = 'lose'; payout = 0; }
      else if (p.busted) { outcome = 'bust'; payout = 0; }
      else if (dInfo.busted) { outcome = 'win'; payout = h.bet * 2; }
      else if (p.total > dInfo.total) { outcome = 'win'; payout = h.bet * 2; }
      else if (p.total === dInfo.total) { outcome = 'push'; payout = h.bet; }
      else { outcome = 'lose'; payout = 0; }
      totalReturn += payout; totalBet += h.bet;
      return { outcome, payout, total: p.total, bet: h.bet, decisions: h.decisions };
    });
    this.result = { hands: out, totalReturn, totalBet, dealerTotal: dInfo.total, dealerBusted: dInfo.busted, dealerBlackjack: dInfo.blackjack };
    return this.result;
  }
}

/* =====================================================================
   ROLETA — Europeia (0) e Americana (0 e 00). 37 representa o "00".
   ===================================================================== */
export const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const DOUBLE_ZERO = 37;
export const WHEEL_ORDER = {
  european: [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],
  american: [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, 37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2]
};

export const numberLabel = n => (n === DOUBLE_ZERO ? '00' : String(n));
export function numberColor(n) {
  if (n === 0 || n === DOUBLE_ZERO) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

export const ROULETTE_BETS = {
  red:     { label: 'Vermelho', payout: 1, covers: n => numberColor(n) === 'red' },
  black:   { label: 'Preto', payout: 1, covers: n => numberColor(n) === 'black' },
  even:    { label: 'Par', payout: 1, covers: n => n >= 1 && n <= 36 && n % 2 === 0 },
  odd:     { label: 'Ímpar', payout: 1, covers: n => n >= 1 && n <= 36 && n % 2 === 1 },
  low:     { label: '1–18', payout: 1, covers: n => n >= 1 && n <= 18 },
  high:    { label: '19–36', payout: 1, covers: n => n >= 19 && n <= 36 },
  dozen1:  { label: '1ª Dúzia', payout: 2, covers: n => n >= 1 && n <= 12 },
  dozen2:  { label: '2ª Dúzia', payout: 2, covers: n => n >= 13 && n <= 24 },
  dozen3:  { label: '3ª Dúzia', payout: 2, covers: n => n >= 25 && n <= 36 },
  col1:    { label: '1ª Coluna', payout: 2, covers: n => n >= 1 && n <= 36 && n % 3 === 1 },
  col2:    { label: '2ª Coluna', payout: 2, covers: n => n >= 1 && n <= 36 && n % 3 === 2 },
  col3:    { label: '3ª Coluna', payout: 2, covers: n => n >= 1 && n <= 36 && n % 3 === 0 }
};

/** Chave da aposta: 'red', 'dozen1', ... ou 'n:17' (número pleno), 'n:37' = 00. */
export function rouletteBetInfo(key, wheel = 'european') {
  const pockets = WHEEL_ORDER[wheel].length;
  if (key.startsWith('n:')) {
    const n = Number(key.slice(2));
    return { label: `Pleno ${numberLabel(n)}`, payout: 35, covered: 1, pockets, covers: x => x === n,
      ...stats(1, 35, pockets) };
  }
  const b = ROULETTE_BETS[key];
  const covered = WHEEL_ORDER[wheel].filter(b.covers).length;
  return { ...b, covered, pockets, ...stats(covered, b.payout, pockets) };
}

function stats(covered, payout, pockets) {
  const p = covered / pockets;
  const ev = p * payout - (1 - p); // por unidade apostada
  return { probability: p * 100, evPerUnit: ev, houseEdge: -ev * 100 };
}

/** Giro uniforme: cada casa da roda tem exatamente 1/37 (ou 1/38) de chance. */
export function spinRoulette(wheel = 'european') {
  const order = WHEEL_ORDER[wheel];
  const pocketIndex = cryptoRandomInt(order.length);
  return { number: order[pocketIndex], pocketIndex };
}

/** Resolve várias apostas { key, amount } para um número sorteado. Retorna valor devolvido (aposta + ganho). */
export function settleRouletteBets(bets, number, wheel = 'european') {
  return bets.map(b => {
    const info = rouletteBetInfo(b.key, wheel);
    const won = info.covers(number);
    return { ...b, label: info.label, won, payout: won ? b.amount * (info.payout + 1) : 0 };
  });
}

/* =====================================================================
   BACCARAT (Punto Banco) — 8 baralhos, regras oficiais de terceira carta.
   ===================================================================== */
export const BACCARAT_EDGES = { banker: 1.06, player: 1.24, tie: 14.36 };
export const baccaratValue = c => (['10', 'J', 'Q', 'K'].includes(c.rank) ? 0 : c.rank === 'A' ? 1 : Number(c.rank));
export const baccaratTotal = cards => cards.reduce((s, c) => s + baccaratValue(c), 0) % 10;

/** Regra oficial da banca quando o Player comprou a terceira carta. */
export function bankerDraws(bankerTotal, playerThird) {
  if (playerThird === null) return bankerTotal <= 5;
  const t = baccaratValue(playerThird);
  if (bankerTotal <= 2) return true;
  if (bankerTotal === 3) return t !== 8;
  if (bankerTotal === 4) return t >= 2 && t <= 7;
  if (bankerTotal === 5) return t >= 4 && t <= 7;
  if (bankerTotal === 6) return t === 6 || t === 7;
  return false;
}

export class BaccaratShoe {
  constructor(decks = 8) { this.decks = decks; this.reset(); }
  reset() { this.cards = createShoe(this.decks); this.reshuffled = true; }
  draw() { return this.cards.pop(); }
  /** Joga uma rodada completa com as regras oficiais (sapato de 8 baralhos). */
  playRound() {
    this.reshuffled = false;
    if (this.cards.length < 16) this.reset();
    const p = [this.draw()], b = [this.draw()];
    p.push(this.draw()); b.push(this.draw());
    let pt = baccaratTotal(p), bt = baccaratTotal(b);
    const steps = [];
    if (pt >= 8 || bt >= 8) {
      steps.push(`Natural ${Math.max(pt, bt)} — ninguém compra carta.`);
    } else {
      let playerThird = null;
      if (pt <= 5) { playerThird = this.draw(); p.push(playerThird); steps.push(`Player tinha ${pt} (0–5): compra a terceira carta.`); }
      else steps.push(`Player tem ${pt} (6–7): para.`);
      const draws = bankerDraws(bt, playerThird);
      if (playerThird === null) steps.push(`Banker com ${bt}: ${draws ? 'compra (0–5)' : 'para (6–7)'}.`);
      else steps.push(`Banker com ${bt} e terceira carta do Player = ${baccaratValue(playerThird)}: ${draws ? 'compra' : 'para'} pela tabela oficial.`);
      if (draws) b.push(this.draw());
      pt = baccaratTotal(p); bt = baccaratTotal(b);
    }
    const winner = pt > bt ? 'player' : bt > pt ? 'banker' : 'tie';
    return { pCards: p, bCards: b, pScore: pt, bScore: bt, winner, steps };
  }
}

/** Valor devolvido (aposta + ganho). Em empate, apostas em Player/Banker são devolvidas (push). */
export function settleBaccarat(side, winner, amount) {
  if (winner === 'tie') return side === 'tie' ? amount * 9 : amount;
  if (side !== winner) return 0;
  return side === 'banker' ? amount + amount * 0.95 : amount * 2;
}
