// Testes das regras do jogo. Rodar com:  node tests/run-tests.mjs
import assert from 'node:assert/strict';
import { parseCards, evaluateHand, evaluateOmaha, chenScore, createDeck } from '../src/core/pokerRules.js';
import { monteCarloEquity, computeOuts, calculatePotOdds, drawProbability } from '../src/core/equityEngine.js';
import { PokerTable } from '../src/core/pokerEngine.js';
import {
  bjHandInfo, basicStrategy, BlackjackGame, spinRoulette, rouletteBetInfo, settleRouletteBets,
  bankerDraws, settleBaccarat, BaccaratShoe, baccaratTotal, DOUBLE_ZERO
} from '../src/core/casinoRules.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✔ ${name}`); }
  catch (e) { failed++; console.log(`  ✘ ${name}\n    ${e.message}`); }
}
const ev = s => evaluateHand(parseCards(s));
const C = parseCards;

console.log('\nAvaliador de mãos');
test('hierarquia completa', () => {
  const order = [
    'Ah Kd 9c 7s 4h', '2h 2d 9c 7s 4h', '2h 2d 9c 9s 4h', '2h 2d 2c 9s 4h', '5h 6d 7c 8s 9h',
    '2h 6h 9h Jh Kh', '2h 2d 2c 9s 9h', '2h 2d 2c 2s 9h', '5h 6h 7h 8h 9h', 'Th Jh Qh Kh Ah'
  ].map(ev);
  for (let i = 1; i < order.length; i++) assert.ok(order[i].score > order[i - 1].score, `${order[i].name} > ${order[i - 1].name}`);
  assert.equal(order[9].name, 'Royal Flush');
});
test('sequência com Ás baixo (wheel) perde para 6 alto', () => {
  assert.ok(ev('Ah 2d 3c 4s 5h').score < ev('2d 3c 4s 5h 6d').score);
  assert.equal(ev('Ah 2d 3c 4s 5h').category, 'Sequência');
});
test('três pares: kicker é a maior carta restante (bug da v1)', () => {
  const a = ev('Kh Kd Qc Qs 5h 5d Ah');
  const b = ev('Kc Ks Qh Qd 5c 5s 6h');
  assert.ok(a.score > b.score);
  assert.deepEqual(a.kickers, [13, 12, 14]);
});
test('duas trincas formam Full House', () => {
  assert.equal(ev('9h 9d 9c 4s 4h 4d 2c').category, 'Full House');
  assert.deepEqual(ev('9h 9d 9c 4s 4h 4d 2c').kickers, [9, 4]);
});
test('flush compara 5 cartas', () => {
  assert.ok(ev('Ah 9h 7h 4h 3h').score > ev('Ah 9h 7h 4h 2h').score);
});
test('empate exato (mesa joga)', () => {
  const board = 'Ah Kh Qh Jh Th';
  assert.equal(ev(`${board} 2c 3d`).score, ev(`${board} 4c 5d`).score);
});
test('Omaha usa exatamente 2 cartas da mão', () => {
  // 4 copas na mão + 1 copas na mesa NÃO é flush no Omaha (precisa de 3 da mesa)
  const r = evaluateOmaha(C('Ah Kh Qh Jh'), C('2h 7c 8d 9s 3c'));
  assert.notEqual(r.category, 'Flush');
  // mesa com 4 do mesmo naipe + 1 na mão também não é flush
  const r2 = evaluateOmaha(C('Ah 2c 3d 4s'), C('Kh Qh Jh 9h 5c'));
  assert.notEqual(r2.category, 'Flush');
  const r3 = evaluateOmaha(C('Ah 2h 3d 4s'), C('Kh Qh Jc 9h 5c'));
  assert.equal(r3.category, 'Flush');
});
test('fórmula de Chen', () => {
  assert.equal(chenScore(...C('Ah As')), 20);
  assert.equal(chenScore(...C('Ah Kh')), 12);
  assert.equal(chenScore(...C('2h 2s')), 5);
  assert.equal(chenScore(...C('7h 2c')), -1);
});
test('baralho: 52 cartas únicas', () => {
  const d = createDeck();
  assert.equal(new Set(d.map(c => c.id)).size, 52);
});

console.log('\nMatemática');
test('pot odds', () => {
  assert.equal(calculatePotOdds(50, 100), 33.3);
  assert.equal(calculatePotOdds(0, 100), 0);
});
test('probabilidade exata de draw', () => {
  assert.ok(Math.abs(drawProbability(9, 2) - 34.97) < 0.05);
  assert.ok(Math.abs(drawProbability(9, 1) - 19.57) < 0.05);
});
test('outs: flush draw = 9', () => {
  assert.equal(computeOuts('holdem', C('Ah Kh'), C('2h 7h 9c')).count >= 9, true);
});
test('outs não contam melhora só da mesa', () => {
  const o = computeOuts('holdem', C('Ac Kd'), C('2h 7s 9c Js'));
  // 2, 7, 9, J só pareiam a mesa (melhoram todos) — não são outs. A e K (par) e T/Q... (sequência) são.
  assert.ok(!o.cards.some(c => ['2', '7', '9', 'J'].includes(c.rank)), 'carta que só pareia a mesa não é out');
  assert.ok(o.cards.some(c => c.rank === 'A'));
});
test('Monte Carlo: AA vs 1 aleatória ≈ 85%', () => {
  const r = monteCarloEquity({ hero: C('Ah As'), opponents: 1, iterations: 6000 });
  assert.ok(r.equity > 82 && r.equity < 88, `obtido ${r.equity}`);
});
test('Monte Carlo: nuts no river = 100%', () => {
  const r = monteCarloEquity({ hero: C('Ah Kh'), board: C('Qh Jh Th 2c 3d'), opponents: 3, iterations: 300 });
  assert.equal(r.equity, 100);
});

console.log('\nMotor da mesa (blinds, apostas, potes)');
function table(chips, opts = {}) {
  return new PokerTable({ smallBlind: 10, bigBlind: 20, ...opts, players: chips.map((c, i) => ({ name: `P${i}`, chips: c })) });
}
test('blinds e primeiro a agir (3 jogadores)', () => {
  const t = table([1000, 1000, 1000]).startHand();
  assert.equal(t.buttonIndex, 0);
  assert.equal(t.players[1].bet, 10);
  assert.equal(t.players[2].bet, 20);
  assert.equal(t.toAct, 0);
  assert.equal(t.players[0].position, 'BTN');
});
test('heads-up: botão é o small blind e age primeiro no pré-flop', () => {
  const t = table([1000, 1000]).startHand();
  assert.equal(t.sbIndex, t.buttonIndex);
  assert.equal(t.toAct, t.buttonIndex);
  t.act(t.toAct, { type: 'call' });
  assert.equal(t.street, 'preflop', 'BB ainda tem a opção');
  t.act(t.toAct, { type: 'check' });
  assert.equal(t.street, 'flop');
  assert.equal(t.toAct, t.bbIndex, 'pós-flop o BB age primeiro no heads-up');
});
test('raise obriga os outros a responder (bug principal da v1)', () => {
  const t = table([1000, 1000, 1000]).startHand();
  t.act(0, { type: 'call' });            // BTN paga 20
  t.act(1, { type: 'raise', amount: 100 }); // SB aumenta para 100
  assert.equal(t.street, 'preflop');
  assert.equal(t.toAct, 2);
  t.act(2, { type: 'call' });
  assert.equal(t.street, 'preflop');
  assert.equal(t.toAct, 0, 'BTN precisa responder ao raise');
  t.act(0, { type: 'call' });
  assert.equal(t.street, 'flop');
  assert.equal(t.pot(), 300);
});
test('raise mínimo = último aumento', () => {
  const t = table([1000, 1000, 1000]).startHand();
  t.act(0, { type: 'raise', amount: 60 }); // aumento de 40
  const l = t.legalActions(1);
  assert.equal(l.minRaiseTo, 100);
});
test('fold de todos: vencedor leva o pote e fichas são conservadas', () => {
  const t = table([1000, 1000, 1000]).startHand();
  t.act(0, { type: 'raise', amount: 60 });
  t.act(1, { type: 'fold' });
  t.act(2, { type: 'fold' });
  assert.ok(t.handOver);
  assert.equal(t.players[0].chips, 1030);
  assert.equal(t.players.reduce((s, p) => s + p.chips, 0), 3000);
});
test('potes paralelos e conservação de fichas', () => {
  for (let k = 0; k < 300; k++) {
    const t = table([100, 300, 1000, 1000]).startHand();
    while (!t.handOver) t.act(t.toAct, { type: 'allin' });
    assert.equal(t.players.reduce((s, p) => s + p.chips, 0), 2400);
    assert.equal(t.board.length, 5);
  }
});
test('side pot: jogador curto só ganha o que pode cobrir', () => {
  const t = table([100, 1000, 1000]).startHand();
  const pots = () => t.buildPots();
  // força all-in de todos
  while (!t.handOver) t.act(t.toAct, { type: 'allin' });
  const short = t.players[0];
  assert.ok(short.chips <= 300, 'no máximo 3 × 100');
  assert.ok(pots);
});
test('empate divide o pote', () => {
  const t = table([1000, 1000]);
  t.startHand();
  // força a mesa a ser um Royal Flush (ordem de saída: queima, flop×3, queima, turn, queima, river)
  t.deck = C('2c Th Jh Qh 3c Kh 4c Ah').reverse();
  t.act(t.toAct, { type: 'call' });
  t.act(t.toAct, { type: 'check' });
  while (!t.handOver) t.act(t.toAct, { type: 'check' });
  assert.equal(t.results[0].split, true);
  assert.equal(t.players[0].chips, 1000);
  assert.equal(t.players[1].chips, 1000);
});
test('botão gira a cada mão', () => {
  const t = table([1000, 1000, 1000]);
  t.startHand(); const b1 = t.buttonIndex;
  while (!t.handOver) t.act(t.toAct, { type: 'fold' });
  t.startHand();
  assert.equal(t.buttonIndex, (b1 + 1) % 3);
});
test('Omaha pot-limit: raise máximo = pote', () => {
  const t = table([5000, 5000, 5000], { variant: 'omaha' }).startHand();
  assert.equal(t.players[0].cards.length, 4);
  const l = t.legalActions(0);
  // pote 30 + call 20 = 50 → raise máximo para 20 + 50 = 70
  assert.equal(l.maxRaiseTo, 70);
});
test('9 jogadores: posições corretas', () => {
  const t = table(Array(9).fill(1000)).startHand();
  const pos = t.players.map(p => p.position);
  assert.deepEqual(pos, ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO']);
});

console.log('\nBlackjack');
test('valores e soft', () => {
  assert.deepEqual(bjHandInfo(C('Ah 6d')), { total: 17, soft: true, busted: false, blackjack: false });
  assert.equal(bjHandInfo(C('Ah Kd')).blackjack, true);
  assert.equal(bjHandInfo(C('Ah Kd'), true).blackjack, false);
  assert.equal(bjHandInfo(C('Ah Ad 9c')).total, 21);
});
test('estratégia básica: casos clássicos', () => {
  const bs = (h, d, o) => basicStrategy(C(h), C(d)[0], o).action;
  assert.equal(bs('10h 6d', '5c'), 'S');
  assert.equal(bs('10h 6d', '10c'), 'H');
  assert.equal(bs('10h 2d', '3c'), 'H');
  assert.equal(bs('10h 2d', '4c'), 'S');
  assert.equal(bs('6h 5d', '10c'), 'D');
  assert.equal(bs('6h 5d', 'Ac'), 'H');
  assert.equal(bs('Ah 7d', '9c'), 'H');
  assert.equal(bs('Ah 7d', '7c'), 'S');
  assert.equal(bs('Ah 7d', '4c'), 'D');
  assert.equal(bs('8h 8d', '10c', { canSplit: true }), 'P');
  assert.equal(bs('9h 9d', '7c', { canSplit: true }), 'S');
  assert.equal(bs('10h 10d', '6c', { canSplit: true }), 'S');
  assert.equal(bs('6h 5d 2c', '6c', { canDouble: false }), 'S');
});
test('conservação: blackjack paga 3:2 e rodadas fecham', () => {
  const g = new BlackjackGame();
  for (let i = 0; i < 2000; i++) {
    let r = g.start(100);
    while (!r) {
      const adv = g.advice();
      const o = g.options();
      if (adv.action === 'P' && o.canSplit) r = g.split().result;
      else if (adv.action === 'D' && o.canDouble) r = g.double().result;
      else if (adv.action === 'H') r = g.hit().result;
      else r = g.stand().result;
    }
    for (const h of r.hands) {
      if (h.outcome === 'blackjack') assert.equal(h.payout, 250);
      assert.ok([0, h.bet, h.bet * 2, 250].includes(h.payout));
    }
  }
});

console.log('\nRoleta');
test('distribuição uniforme (europeia)', () => {
  const counts = new Array(37).fill(0);
  const N = 74000;
  for (let i = 0; i < N; i++) counts[spinRoulette('european').number]++;
  const exp = N / 37;
  const chi = counts.reduce((s, c) => s + (c - exp) ** 2 / exp, 0);
  assert.ok(chi < 80, `qui-quadrado ${chi.toFixed(1)} (36 g.l.)`);
});
test('americana tem 00 e vantagem 5,26%', () => {
  const seen = new Set();
  for (let i = 0; i < 4000; i++) seen.add(spinRoulette('american').number);
  assert.ok(seen.has(DOUBLE_ZERO));
  assert.equal(rouletteBetInfo('red', 'american').houseEdge.toFixed(2), '5.26');
  assert.equal(rouletteBetInfo('red', 'european').houseEdge.toFixed(2), '2.70');
  assert.equal(rouletteBetInfo('n:17', 'european').houseEdge.toFixed(2), '2.70');
});
test('pagamentos', () => {
  const r = settleRouletteBets([{ key: 'n:17', amount: 10 }, { key: 'red', amount: 10 }, { key: 'dozen2', amount: 10 }], 17);
  assert.deepEqual(r.map(x => x.payout), [360, 0, 30]);
  const z = settleRouletteBets([{ key: 'red', amount: 10 }, { key: 'even', amount: 10 }], 0);
  assert.deepEqual(z.map(x => x.payout), [0, 0]);
});

console.log('\nBaccarat');
test('regra da terceira carta da banca', () => {
  const card = v => ({ rank: String(v), value: v, suit: '♠' });
  assert.equal(bankerDraws(3, card(8)), false);
  assert.equal(bankerDraws(3, card(9)), true);
  assert.equal(bankerDraws(4, card(1 + 0)), false);
  assert.equal(bankerDraws(4, card(2)), true);
  assert.equal(bankerDraws(5, card(4)), true);
  assert.equal(bankerDraws(6, card(6)), true);
  assert.equal(bankerDraws(6, card(5)), false);
  assert.equal(bankerDraws(7, null), false);
  assert.equal(bankerDraws(5, null), true);
});
test('empate devolve apostas em Player/Banker', () => {
  assert.equal(settleBaccarat('player', 'tie', 100), 100);
  assert.equal(settleBaccarat('banker', 'tie', 100), 100);
  assert.equal(settleBaccarat('tie', 'tie', 100), 900);
  assert.equal(settleBaccarat('banker', 'banker', 100), 195);
});
test('frequências se aproximam das teóricas (B 45,9% / P 44,6% / T 9,5%)', () => {
  const s = new BaccaratShoe();
  const n = { player: 0, banker: 0, tie: 0 };
  const N = 60000;
  for (let i = 0; i < N; i++) {
    const r = s.playRound();
    assert.equal(r.pScore, baccaratTotal(r.pCards));
    n[r.winner]++;
  }
  assert.ok(Math.abs(n.banker / N - 0.4586) < 0.012, `banker ${(n.banker / N).toFixed(4)}`);
  assert.ok(Math.abs(n.player / N - 0.4462) < 0.012, `player ${(n.player / N).toFixed(4)}`);
  assert.ok(Math.abs(n.tie / N - 0.0952) < 0.008, `tie ${(n.tie / N).toFixed(4)}`);
});

console.log('\nConteúdo de aprendizado');
const { rangeEquity } = await import('../src/core/equityEngine.js');
const { TRAINERS, generateExercise } = await import('../src/training/trainers.js');
const { SITUATIONS } = await import('../src/training/advancedTrainers.js');
const { TRACKS, CURRICULUM } = await import('../src/academy/curriculum.js');
const { BOT_ARCHETYPES, DIFFICULTY_LEVELS, decideBotAction } = await import('../src/ai/botProfiles.js');

test('equidade contra range no river é exata', () => {
  // Herói com par de Ases; vilão só com as duas sequências possíveis → 0%. Só com pares menores → 100%.
  const board = C('Kd 9c 4h 2s 3d');
  assert.equal(rangeEquity({ hero: C('As Ac'), board, range: [C('5h 6h'), C('5c Ah')] }).equity, 0);
  assert.equal(rangeEquity({ hero: C('As Ac'), board, range: [C('Qh Qd'), C('Jh Jd')] }).equity, 100);
  assert.equal(rangeEquity({ hero: C('As Ac'), board, range: [C('Qh Qd'), C('5h 6h')] }).equity, 50);
});
test('todos os treinos geram exercícios válidos (uma única resposta certa)', () => {
  for (const t of TRAINERS) {
    for (let i = 0; i < 12; i++) {
      const ex = generateExercise(t.id);
      const steps = ex.steps || [ex];
      for (const st of steps) {
        assert.ok(st.prompt && st.explanation, `${t.id}: texto vazio`);
        assert.equal(st.options.filter(o => o.correct).length, 1, `${t.id}: ${st.prompt.slice(0, 60)}`);
        assert.equal(new Set(st.options.map(o => o.label)).size, st.options.length, `${t.id}: opções repetidas`);
      }
    }
  }
});
test('situações: cartas válidas e a mesa só cresce', () => {
  for (const s of SITUATIONS) {
    assert.equal(C(s.cards).length, 2, s.title);
    let prev = 0;
    for (const st of s.steps) {
      const b = C(st.board);
      assert.ok([0, 3, 4, 5].includes(b.length), s.title);
      assert.ok(b.length >= prev || b.length === 0, s.title);
      const ids = [...C(s.cards), ...b].map(c => c.id);
      assert.equal(new Set(ids).size, ids.length, `${s.title}: carta repetida`);
      prev = b.length;
    }
  }
});
test('Academia: ids únicos e questionários coerentes', () => {
  const ids = new Set();
  for (const t of TRACKS) {
    assert.ok(CURRICULUM[t.id]?.length, t.id);
    for (const m of CURRICULUM[t.id]) {
      assert.ok(!ids.has(m.id), `id repetido ${m.id}`); ids.add(m.id);
      for (const qq of m.quiz) assert.ok(qq.ans >= 0 && qq.ans < qq.opts.length, `${m.id}: ${qq.q}`);
    }
  }
  assert.ok(CURRICULUM['holdem-pro'].length >= 12);
});
test('níveis Expert e Mestre: bots fazem só jogadas legais', () => {
  assert.ok(DIFFICULTY_LEVELS.expert && DIFFICULTY_LEVELS.master && BOT_ARCHETYPES.shark);
  for (let h = 0; h < 30; h++) {
    const t = new PokerTable({ smallBlind: 10, bigBlind: 20, players: Array.from({ length: 4 }, (_, i) => ({ name: `S${i}`, chips: 2000, profileKey: 'shark' })) }).startHand();
    let guard = 0;
    while (!t.handOver && guard++ < 200) {
      const seat = t.toAct;
      const a = decideBotAction(t, seat);
      const legal = t.legalActions(seat);
      if (a.type === 'raise') assert.ok(a.amount >= legal.minRaiseTo && a.amount <= legal.maxRaiseTo, `raise ${a.amount}`);
      t.act(seat, a);
    }
    assert.ok(t.handOver, 'a mão terminou');
  }
});

console.log('\nVideo Poker');
const { evaluateVP, analyzeHolds, payFor, PAYTABLE, toInt, fromInt } = await import('../src/core/videoPoker.js');
test('classificação da tabela Jacks or Better', () => {
  const cases = {
    'Ah Kh Qh Jh 10h': 'royal', '9s 10s Js Qs Ks': 'sf', 'As 2s 3s 4s 5s': 'sf', '7c 7d 7h 7s 2c': 'quads',
    '3c 3d 3h 9s 9c': 'full', '2h 7h 9h Jh Kh': 'flush', 'Ac 2d 3h 4s 5c': 'straight', '10c Jd Qh Ks Ac': 'straight',
    '5c 5d 5h Ks 2c': 'trips', '4c 4d 9h 9s Kc': 'twopair', 'Jc Jd 3h 6s 9c': 'jacks', 'Ac Ad 3h 6s 9c': 'jacks',
    '10c 10d 3h 6s Ac': 'none', 'Kc Qd 3h 6s 9c': 'none', 'Qc Kd Ah 2s 3c': 'none'
  };
  for (const [hand, key] of Object.entries(cases)) assert.equal(evaluateVP(parseCards(hand)).key, key, hand);
  for (let n = 0; n < 52; n++) assert.equal(toInt(fromInt(n)), n);
});
test('pagamentos: Royal paga 800/moeda só com 5 moedas', () => {
  assert.equal(payFor(0, 5), 4000);
  assert.equal(payFor(0, 4), 1000);
  assert.equal(payFor(3, 1), 9);
  assert.equal(payFor(4, 3), 18);
  assert.equal(payFor(PAYTABLE.length, 5), 0);
});
test('estratégia ótima: casos clássicos', () => {
  const best = h => { const c = parseCards(h); const r = analyzeHolds(c, 5)[0]; return c.filter((_, i) => r.hold[i]).map(x => x.id).join(' '); };
  assert.equal(best('Jh Jc 10h Qh Kh'), 'J♥ 10♥ Q♥ K♥');       // 4 para Royal > par alto
  assert.equal(best('8h 8c 2h 5h Kh'), '8♥ 2♥ 5♥ K♥');         // 4 para Flush > par baixo
  assert.equal(best('3c 3d 8h 9s Jd'), '3♣ 3♦');               // par baixo, sem kicker
  assert.equal(best('Kd Qd Jc 6s 2h'), 'K♦ Q♦');               // 2 altas do mesmo naipe > 3 altas
  assert.equal(best('2c 7d 9h 4s 3s'), '');                     // nada: troca tudo
  const r = analyzeHolds(parseCards('Ah Kh Qh Jh 10h'), 5)[0];
  assert.equal(r.ev, 4000);
});
test('VE de trocar tudo bate com a enumeração esperada', () => {
  const c = parseCards('2c 7d 9h 4s 3s');
  const all = analyzeHolds(c, 1);
  assert.equal(all.length, 32);
  const none = all.find(o => o.mask === 0);
  assert.ok(none.ev > 0.3 && none.ev < 0.4, `troca tudo VE ${none.ev}`); // ≈ 0,36 por moeda
});

console.log('\nCraps');
const CR = await import('../src/core/craps.js');
const crapsWith = (bets, point = null) => { const s = CR.newCrapsState(); Object.assign(s.bets, bets); s.point = point; return s; };
test('come-out: natural, craps e point', () => {
  let s = crapsWith({ pass: 10, dp: 10 });
  let r = CR.resolveRoll(s, 5, 6);
  assert.equal(r.credit, 20); assert.equal(s.bets.pass, 0); assert.equal(s.bets.dp, 0); // pass +10 (credita 20), dp perde
  s = crapsWith({ pass: 10, dp: 10 });
  r = CR.resolveRoll(s, 6, 6);
  assert.equal(r.credit, 0); assert.equal(s.bets.dp, 10, '12 barrado: Don\'t Pass empata e fica');
  s = crapsWith({ pass: 10 });
  CR.resolveRoll(s, 2, 4);
  assert.equal(s.point, 6); assert.equal(s.bets.pass, 10);
});
test('point feito e seven-out pagam Odds na proporção real', () => {
  let s = crapsWith({ pass: 10, passOdds: 50 }, 6);
  let r = CR.resolveRoll(s, 4, 2);
  assert.equal(r.credit, 10 + 10 + 50 + 60); assert.equal(s.point, null);
  s = crapsWith({ pass: 10, passOdds: 20 }, 4);
  r = CR.resolveRoll(s, 3, 1);
  assert.equal(r.credit, 10 + 10 + 20 + 40);
  s = crapsWith({ dp: 10, dpOdds: 60 }, 4);
  r = CR.resolveRoll(s, 3, 4);
  assert.equal(r.credit, 20 + 60 + 30); // lay 60 contra o 4 ganha 30
  s = crapsWith({ dp: 10, dpOdds: 60 }, 9);
  r = CR.resolveRoll(s, 4, 5);
  assert.equal(r.credit, 0);
});
test('Place, Hardways, Field e Come', () => {
  let s = crapsWith({ place6: 12, place4: 10, hard8: 5, field: 10 }, 9);
  let r = CR.resolveRoll(s, 4, 2); // 6 fácil
  assert.equal(s.bets.place6, 12, 'place continua');
  assert.equal(r.credit, 14, 'place 6 paga 7:6 (12 → 14); field perde no 6');
  r = CR.resolveRoll(s, 5, 3); // 8 fácil: hard 8 perde
  assert.equal(s.bets.hard8, 0);
  s = crapsWith({ hard8: 5 }, 9); r = CR.resolveRoll(s, 4, 4); assert.equal(r.credit, 50);
  s = crapsWith({ field: 10 }); r = CR.resolveRoll(s, 6, 6); assert.equal(r.credit, 40);
  s = crapsWith({ place6: 12 }); r = CR.resolveRoll(s, 3, 4); assert.equal(s.bets.place6, 12, 'place off no come-out');
  s = crapsWith({ come: 10 }, 5); CR.resolveRoll(s, 6, 4);
  assert.equal(s.comePts[10], 10); assert.equal(s.bets.come, 0);
  r = CR.resolveRoll(s, 5, 5); assert.equal(r.credit, 20); assert.ok(!s.comePts[10]);
});
test('regras de colocação: Odds limitadas a 3-4-5x', () => {
  const s = crapsWith({ pass: 10 }, 6);
  assert.equal(CR.maxOdds(s, 'passOdds'), 50);
  assert.ok(CR.placeError(s, 'passOdds', 60));
  assert.equal(CR.placeError(s, 'passOdds', 50), null);
  assert.ok(CR.placeError(s, 'pass', 10), 'Pass Line não entra depois do point');
  assert.ok(CR.placeError(crapsWith({}), 'come', 10), 'Come só com point');
  assert.ok(!CR.isRemovable(s, 'pass'));
});
test('simulação: vantagem da Pass Line ≈ 1,41% e conservação de fichas', () => {
  let bank = 0, wagered = 0;
  const s = CR.newCrapsState();
  for (let i = 0; i < 400000; i++) {
    if (!s.point && !s.bets.pass) { s.bets.pass = 10; bank -= 10; }
    const [a, b] = CR.rollDice();
    const r = CR.resolveRoll(s, a, b);
    bank += r.credit;
    for (const e of r.events) if (e.outcome !== 'move' && e.outcome !== 'push') wagered += e.stake;
  }
  bank += CR.onTable(s); // aposta ainda em jogo volta para a conta
  const edge = (-bank / wagered) * 100;
  assert.ok(edge > 0.2 && edge < 2.6, `vantagem medida ${edge.toFixed(2)}%`);
});

console.log('\nTorneio, ranges, replay e perfis');
const TN = await import('../src/core/tournament.js');
const RG = await import('../src/core/ranges.js');
const { recommendShortStack } = await import('../src/ai/aiCoach.js');
const { trackVsProfile, profileInsights } = await import('../src/services/profileStats.js');
test('prêmios do Sit & Go somam o total de buy-ins', () => {
  for (const n of [2, 3, 5, 6, 9]) assert.equal(TN.prizePool(n, 500).reduce((a, b) => a + b, 0), n * 500);
  assert.deepEqual(TN.prizePool(6, 500), [1500, 900, 600]);
  assert.equal(TN.levelIndex(1), 0); assert.equal(TN.levelIndex(7), 1); assert.equal(TN.handsToNextLevel(1), 6);
});
test('ICM: soma = prêmios, stacks iguais dividem igual, líder vale menos que sua fatia de fichas', () => {
  const pay = [500, 300, 200];
  const eq = TN.icmEquity([1000, 1000, 1000, 1000], pay);
  assert.ok(Math.abs(eq.reduce((a, b) => a + b, 0) - 1000) < 1e-6);
  eq.forEach(x => assert.ok(Math.abs(x - 250) < 1e-6));
  const e2 = TN.icmEquity([5000, 2000, 2000, 1000, 0], pay);
  assert.ok(Math.abs(e2.reduce((a, b) => a + b, 0) - 1000) < 1e-6);
  assert.equal(e2[4], 0);
  assert.ok(e2[0] < 1000 * 0.5, 'líder: ICM < 50% do prêmio com 50% das fichas');
  assert.ok(e2[3] > 1000 * 0.1, 'stack curto: ICM > 10% com 10% das fichas');
});
test('colocações: quem começou a mão com mais fichas fica à frente', () => {
  const placed = new Map();
  const ps = [{ chips: 3000, startChips: 1000 }, { chips: 0, startChips: 400 }, { chips: 0, startChips: 900 }, { chips: 1500, startChips: 1500 }];
  const r = TN.assignPlaces(ps, placed);
  assert.deepEqual(r, [{ seat: 2, place: 3 }, { seat: 1, place: 4 }]);
  assert.equal(TN.assignPlaces(ps, placed).length, 0, 'não coloca duas vezes');
});
test('grade 13×13: 169 mãos e 1.326 combinações', () => {
  assert.equal(RG.ALL_CELLS.length, 169);
  assert.equal(RG.ALL_CELLS.reduce((a, c) => a + c.combos, 0), 1326);
  assert.equal(RG.ALL_CELLS.find(c => c.i === 0 && c.j === 1).label, 'AKs');
  assert.equal(RG.ALL_CELLS.find(c => c.i === 1 && c.j === 0).label, 'AKo');
  assert.ok(RG.rangePercent(c => RG.opensFrom(c.chen, 'UTG')) < RG.rangePercent(c => RG.opensFrom(c.chen, 'BTN')));
  for (const s of RG.PUSH_STACKS) assert.ok(RG.pushThreshold(s, 'UTG') >= RG.pushThreshold(s, 'BTN'));
  assert.ok(RG.pushThreshold(5, 'BTN') <= RG.pushThreshold(12, 'BTN'), 'stack menor = range de all-in maior');
  assert.equal(RG.classOf(...parseCards('Kh Ah')), 'AKs');
});
test('push/fold: AA vai all-in, 72o desiste, e o push é marcado como all-in', () => {
  const base = { position: 'BTN', stackBB: 8, toCall: 40, pot: 60, currentBet: 40, bigBlind: 40, bubble: false };
  const aa = recommendShortStack({ ...base, cards: parseCards('As Ad') });
  assert.equal(aa.best, 'raise'); assert.ok(aa.shove);
  assert.equal(recommendShortStack({ ...base, cards: parseCards('7c 2d') }).best, 'fold');
  const vsRaise = recommendShortStack({ ...base, currentBet: 200, toCall: 200, pot: 260, cards: parseCards('Jc 8d') });
  assert.equal(vsRaise.best, 'fold', 'pagar all-in exige mão melhor');
});
test('Sit & Go simulado: blinds sobem, fichas se conservam e sobra um vencedor', () => {
  const players = Array.from({ length: 6 }, (_, i) => ({ name: `B${i}`, chips: 1500, profileKey: ['aggressive', 'recreational', 'shark'][i % 3] }));
  const t = new PokerTable({ smallBlind: 10, bigBlind: 20, players });
  const placed = new Map();
  let hands = 0;
  while (t.players.filter(p => p.chips > 0).length > 1 && hands < 600) {
    [t.smallBlind, t.bigBlind] = TN.BLIND_LEVELS[TN.levelIndex(t.handNumber + 1)];
    t.startHand(); hands++;
    let guard = 0;
    while (!t.handOver && guard++ < 300) t.act(t.toAct, decideBotAction(t, t.toAct));
    assert.equal(t.players.reduce((a, p) => a + p.chips, 0), 9000, 'fichas conservadas');
    TN.assignPlaces(t.players, placed);
  }
  assert.equal(t.players.filter(p => p.chips > 0).length, 1, `terminou em ${hands} mãos`);
  assert.deepEqual([...placed.values()].sort((a, b) => a - b), [2, 3, 4, 5, 6]);
});
test('estatística por perfil: fold contra blefe e call que perde no showdown', () => {
  const s = { vsProfile: {} };
  const table = { players: [{ isHero: true, cards: [1], folded: false, net: -100 }, { profileKey: 'aggressive', cards: [1], folded: false }], wentToShowdown: false };
  for (let k = 0; k < 5; k++) trackVsProfile(s, table, 0, [{ action: 'fold', vs: { pk: 'aggressive', seat: 1, bluff: k < 3 }, grade: { grade: 'ok' } }]);
  const tbl2 = { ...table, wentToShowdown: true, players: [{ ...table.players[0] }, { profileKey: 'conservative', cards: [1], folded: false }] };
  for (let k = 0; k < 5; k++) trackVsProfile(s, tbl2, 0, [{ action: 'call', vs: { pk: 'conservative', seat: 1, bluff: false }, grade: { grade: 'great' } }]);
  assert.equal(s.vsProfile.aggressive.foldsToBluff, 3);
  assert.equal(s.vsProfile.conservative.callsShown, 5);
  const txt = profileInsights(s.vsProfile).map(x => x.text).join(' ');
  assert.ok(/desiste demais contra Agressivo \(LAG\)/.test(txt), txt);
  assert.ok(/paga demais contra Conservador \(NIT\)/.test(txt), txt);
});
test('treinos de Omaha: a mão correta do nuts realmente é o nuts', () => {
  for (let k = 0; k < 4; k++) {
    const ex = generateExercise('omahanuts');
    const best = ex.options.map(o => evaluateOmaha(parseCards(o.label), ex.board).score);
    const right = ex.options.findIndex(o => o.correct);
    assert.equal(Math.max(...best), best[right]);
    assert.equal(best.filter(x => x === best[right]).length, 1);
  }
});

console.log(`\n${passed} passaram, ${failed} falharam\n`);
process.exit(failed ? 1 : 0);
