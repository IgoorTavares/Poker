import { createDeck, evaluateForVariant, cardId } from './pokerRules.js';

/**
 * Motor de mesa de poker (Texas Hold'em No-Limit e Omaha Pot-Limit), sem nenhuma dependência de interface.
 * Implementa: botão rotativo, blinds (incluindo regra heads-up), rodadas de aposta completas,
 * raise mínimo, all-in, potes paralelos (side pots), divisão de pote em empates e histórico de ações.
 */
export class PokerTable {
  constructor({ variant = 'holdem', smallBlind = 10, bigBlind = 20, players }) {
    if (!players || players.length < 2 || players.length > 9) throw new Error('A mesa precisa de 2 a 9 jogadores.');
    this.variant = variant;
    this.smallBlind = smallBlind;
    this.bigBlind = bigBlind;
    this.players = players.map((p, i) => ({
      seat: i, id: p.id ?? `p${i}`, name: p.name, isHero: !!p.isHero, profileKey: p.profileKey || null,
      avatar: p.avatar || null, chips: p.chips,
      cards: [], folded: true, allIn: false, inHand: false, bet: 0, totalBet: 0, hasActed: false, lastAction: ''
    }));
    this.buttonIndex = -1;
    this.handNumber = 0;
    this.handOver = true;
    this.board = [];
    this.street = 'idle';
  }

  get holeCount() { return this.variant === 'omaha' ? 4 : 2; }

  // ---------- utilitários ----------
  nextIndex(from, predicate) {
    const n = this.players.length;
    for (let k = 1; k <= n; k++) {
      const i = (from + k) % n;
      if (predicate(this.players[i], i)) return i;
    }
    return -1;
  }
  canAct(p) { return p.inHand && !p.folded && !p.allIn; }
  activeInHand() { return this.players.filter(p => p.inHand && !p.folded); }
  pot() { return this.players.reduce((s, p) => s + p.totalBet, 0); }

  logAction(text) { this.log.push({ street: this.street, text }); }

  // ---------- início da mão ----------
  startHand() {
    const seated = this.players.filter(p => p.chips > 0);
    if (seated.length < 2) throw new Error('São necessários pelo menos 2 jogadores com fichas.');

    this.handNumber++;
    this.handOver = false;
    this.results = null;
    this.log = [];
    this.actions = [];
    this.board = [];
    this.street = 'preflop';
    this.deck = createDeck();

    for (const p of this.players) {
      p.inHand = p.chips > 0;
      p.folded = !p.inHand;
      p.allIn = false; p.bet = 0; p.totalBet = 0; p.hasActed = false;
      p.cards = []; p.lastAction = p.inHand ? '' : 'Fora da mão';
      p.startChips = p.chips;
      p.winnings = 0; p.showCards = false; p.handEval = null;
    }

    this.buttonIndex = this.nextIndex(this.buttonIndex < 0 ? this.players.length - 1 : this.buttonIndex, p => p.inHand);
    const headsUp = seated.length === 2;
    this.sbIndex = headsUp ? this.buttonIndex : this.nextIndex(this.buttonIndex, p => p.inHand);
    this.bbIndex = this.nextIndex(this.sbIndex, p => p.inHand);
    this.assignPositions(headsUp);

    // distribuição a partir da esquerda do botão
    for (let r = 0; r < this.holeCount; r++) {
      let i = this.buttonIndex;
      for (let k = 0; k < seated.length; k++) {
        i = this.nextIndex(i, p => p.inHand);
        this.players[i].cards.push(this.deck.pop());
      }
    }

    this.logAction(`Mão #${this.handNumber} — Botão: ${this.players[this.buttonIndex].name}`);
    this.postBlind(this.sbIndex, this.smallBlind, 'Small Blind');
    this.postBlind(this.bbIndex, this.bigBlind, 'Big Blind');
    this.currentBet = this.bigBlind;
    this.lastRaiseSize = this.bigBlind;
    this.runout = false;
    this.afterStateChange(this.bbIndex);
    return this;
  }

  assignPositions(headsUp) {
    for (const p of this.players) p.position = '';
    const order = [];
    let i = this.buttonIndex;
    do { if (this.players[i].inHand) order.push(i); i = (i + 1) % this.players.length; } while (i !== this.buttonIndex);
    if (headsUp) {
      this.players[order[0]].position = 'BTN/SB';
      this.players[order[1]].position = 'BB';
      return;
    }
    const rest = order.length - 3;
    const tail = ['UTG+1', 'MP', 'LJ', 'HJ', 'CO'];
    const restNames = rest > 0 ? ['UTG', ...tail.slice(tail.length - (rest - 1))] : [];
    const names = ['BTN', 'SB', 'BB', ...restNames];
    order.forEach((idx, k) => { this.players[idx].position = names[k]; });
  }

  postBlind(i, amount, label) {
    const p = this.players[i];
    const pay = Math.min(amount, p.chips);
    p.chips -= pay; p.bet += pay; p.totalBet += pay;
    if (p.chips === 0) p.allIn = true;
    p.lastAction = `${label} ${pay}`;
    this.logAction(`${p.name} posta ${label} de ${pay}${p.allIn ? ' (all-in)' : ''}`);
  }

  // ---------- ações ----------
  legalActions(i = this.toAct) {
    const p = this.players[i];
    if (!p || this.handOver || i !== this.toAct) return null;
    const toCallFull = Math.max(0, this.currentBet - p.bet);
    const toCall = Math.min(toCallFull, p.chips);
    const maxAllIn = p.bet + p.chips;
    let maxRaiseTo = maxAllIn;
    if (this.variant === 'omaha') {
      const potAfterCall = this.pot() + toCallFull;
      maxRaiseTo = Math.min(maxAllIn, this.currentBet + potAfterCall);
    }
    const othersCanRespond = this.players.some((o, j) => j !== i && this.canAct(o));
    let minRaiseTo = this.currentBet + this.lastRaiseSize;
    const canRaise = othersCanRespond && maxAllIn > this.currentBet;
    if (canRaise && maxRaiseTo < minRaiseTo) minRaiseTo = maxRaiseTo; // só é possível um all-in curto
    return {
      toCall, canCheck: toCallFull === 0, canCall: toCallFull > 0,
      canRaise, minRaiseTo, maxRaiseTo, pot: this.pot(), currentBet: this.currentBet,
      isAllInCall: toCallFull > 0 && toCall === p.chips
    };
  }

  /** action = { type: 'fold'|'check'|'call'|'raise'|'allin', amount?: raiseTo } */
  act(i, action) {
    if (this.handOver) throw new Error('A mão já terminou.');
    if (i !== this.toAct) throw new Error('Não é a vez deste jogador.');
    const p = this.players[i];
    const legal = this.legalActions(i);
    const potBefore = this.pot();
    let type = action.type;
    const record = { street: this.street, seat: i, name: p.name, isHero: p.isHero, potBefore, toCall: legal.toCall, currentBetBefore: this.currentBet, position: p.position };

    if (type === 'allin') {
      if (legal.canRaise && p.bet + p.chips > this.currentBet) { type = 'raise'; action = { type, amount: legal.maxRaiseTo }; }
      else type = legal.canCall ? 'call' : 'check';
    }
    if (type === 'check' && !legal.canCheck) type = 'call';
    if (type === 'raise' && !legal.canRaise) type = legal.canCheck ? 'check' : 'call';

    if (type === 'fold') {
      if (legal.canCheck) { type = 'check'; } else {
        p.folded = true; p.lastAction = 'Fold';
        this.logAction(`${p.name} desiste (fold)`);
      }
    }
    if (type === 'check') {
      p.lastAction = 'Check';
      this.logAction(`${p.name} dá check`);
    } else if (type === 'call') {
      const pay = legal.toCall;
      this.pay(p, pay);
      p.lastAction = p.allIn ? `All-in ${p.bet}` : `Call ${pay}`;
      this.logAction(`${p.name} paga ${pay}${p.allIn ? ' (all-in)' : ''}`);
      record.amount = pay;
    } else if (type === 'raise') {
      let raiseTo = Math.round(Number(action.amount) || legal.minRaiseTo);
      raiseTo = Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, raiseTo));
      const add = raiseTo - p.bet;
      this.pay(p, add);
      const raiseSize = p.bet - this.currentBet;
      const wasBet = this.currentBet === 0;
      if (raiseSize >= this.lastRaiseSize) this.lastRaiseSize = raiseSize;
      this.currentBet = p.bet;
      for (const o of this.players) if (o !== p && this.canAct(o)) o.hasActed = false;
      p.lastAction = p.allIn ? `All-in ${p.bet}` : `${wasBet ? 'Aposta' : 'Raise'} ${p.bet}`;
      this.logAction(`${p.name} ${wasBet ? 'aposta' : 'aumenta para'} ${p.bet}${p.allIn ? ' (all-in)' : ''}`);
      record.amount = p.bet;
    }
    record.type = type === 'raise' && record.currentBetBefore === 0 ? 'bet' : type;
    record.allIn = p.allIn;
    this.actions.push(record);
    p.hasActed = true;
    this.afterStateChange(i);
    return record;
  }

  pay(p, amount) {
    const a = Math.min(amount, p.chips);
    p.chips -= a; p.bet += a; p.totalBet += a;
    if (p.chips === 0) p.allIn = true;
  }

  roundComplete() {
    const actors = this.players.filter(p => this.canAct(p));
    if (actors.length === 0) return true;
    if (actors.length === 1) {
      const a = actors[0];
      const maxBet = Math.max(...this.players.filter(p => p.inHand && !p.folded).map(p => p.bet));
      return a.bet >= maxBet && (a.hasActed || maxBet === 0 || a.bet >= this.currentBet);
    }
    return actors.every(p => p.hasActed && p.bet === this.currentBet);
  }

  afterStateChange(lastIndex = this.toAct) {
    if (this.activeInHand().length === 1) { this.awardUncontested(); return; }
    if (this.roundComplete()) { this.nextStreet(); return; }
    this.toAct = this.nextIndex(lastIndex, p => this.canAct(p));
  }

  nextStreet() {
    for (const p of this.players) { p.bet = 0; p.hasActed = false; }
    this.currentBet = 0;
    this.lastRaiseSize = this.bigBlind;

    const order = ['preflop', 'flop', 'turn', 'river'];
    const idx = order.indexOf(this.street);
    if (idx === 3) { this.showdown(); return; }

    this.deck.pop(); // carta queimada
    if (this.street === 'preflop') this.board.push(this.deck.pop(), this.deck.pop(), this.deck.pop());
    else this.board.push(this.deck.pop());
    this.street = order[idx + 1];
    this.logAction(`${this.street.toUpperCase()}: ${this.board.map(cardId).join(' ')}`);

    const actors = this.players.filter(p => this.canAct(p));
    if (actors.length <= 1) { this.runout = true; this.nextStreet(); return; }
    this.toAct = this.nextIndex(this.buttonIndex, p => this.canAct(p));
  }

  /** Divide o total apostado em pote principal e potes paralelos. */
  buildPots() {
    const contributors = this.players.filter(p => p.totalBet > 0);
    const levels = [...new Set(this.players.filter(p => p.inHand && !p.folded).map(p => p.totalBet))].sort((a, b) => a - b);
    const pots = [];
    let prev = 0;
    for (const level of levels) {
      let amount = 0;
      for (const p of contributors) amount += Math.max(0, Math.min(p.totalBet, level) - prev);
      const eligible = this.players.filter(p => p.inHand && !p.folded && p.totalBet >= level).map(p => p.seat);
      if (amount > 0) pots.push({ amount, eligible });
      prev = level;
    }
    // fichas de quem desistiu acima do maior nível ativo (não deveria ocorrer) vão para o último pote
    const leftover = contributors.reduce((s, p) => s + Math.max(0, p.totalBet - prev), 0);
    if (leftover > 0 && pots.length) pots[pots.length - 1].amount += leftover;
    return pots;
  }

  showdown() {
    this.street = 'showdown';
    const contenders = this.activeInHand();
    for (const p of contenders) {
      p.handEval = evaluateForVariant(this.variant, p.cards, this.board);
      p.showCards = true;
    }
    const pots = this.buildPots();
    const results = [];
    pots.forEach((pot, k) => {
      const elig = pot.eligible.map(s => this.players[s]);
      const best = Math.max(...elig.map(p => p.handEval.score));
      const winners = elig.filter(p => p.handEval.score === best);
      const share = Math.floor(pot.amount / winners.length);
      let remainder = pot.amount - share * winners.length;
      // fichas ímpares vão para o primeiro vencedor à esquerda do botão
      const ordered = [...winners].sort((a, b) => this.distFromButton(a.seat) - this.distFromButton(b.seat));
      for (const w of ordered) {
        const won = share + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
        w.chips += won; w.winnings += won;
      }
      const label = pots.length > 1 ? (k === 0 ? 'Pote principal' : `Pote paralelo ${k}`) : 'Pote';
      results.push({ label, amount: pot.amount, winners: winners.map(w => w.seat), handName: winners[0].handEval.name, split: winners.length > 1 });
      this.logAction(`${label} (${pot.amount}): ${winners.map(w => w.name).join(' e ')} ${winners.length > 1 ? 'dividem' : 'vence'} com ${winners[0].handEval.name}`);
    });
    this.finish(results, true);
  }

  distFromButton(seat) {
    const n = this.players.length;
    return (seat - this.buttonIndex + n - 1) % n;
  }

  awardUncontested() {
    const winner = this.activeInHand()[0];
    const amount = this.pot();
    winner.chips += amount; winner.winnings += amount;
    this.logAction(`${winner.name} vence ${amount} sem showdown`);
    this.finish([{ label: 'Pote', amount, winners: [winner.seat], handName: null, split: false }], false);
  }

  finish(results, wentToShowdown) {
    this.handOver = true;
    this.toAct = -1;
    this.wentToShowdown = wentToShowdown;
    this.results = results;
    for (const p of this.players) { p.bet = 0; p.net = p.chips - (p.startChips ?? p.chips); }
  }
}
