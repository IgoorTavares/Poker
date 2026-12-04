import { app } from '../state.js';
import { $, $$, cardHTML, toast, motionOff } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc, fmtChips, fmtPct } from '../utils/format.js';
import { PAYTABLE, VP_RTP, MAX_COINS, payFor, evaluateVP, analyzeHolds, describeHold, vpDeck } from '../core/videoPoker.js';

const COIN_VALUES = [5, 10, 25, 50, 100];
// Estratégia simplificada para Jacks or Better 9/6 (da jogada mais forte para a mais fraca).
const CHEAT_SHEET = [
  'Royal, Straight Flush, Quadra — segure',
  '4 para Royal Flush',
  'Trinca, Full House, Flush, Sequência — segure',
  '4 para Straight Flush',
  'Dois pares',
  'Par alto (Valetes ou maior)',
  '3 para Royal Flush',
  '4 para Flush',
  'Par baixo (2 a 10)',
  '4 para sequência aberta',
  '2 cartas altas do mesmo naipe',
  '3 para Straight Flush',
  'Duas cartas altas de naipes diferentes',
  'Uma carta alta',
  'Nada disso: troque as 5'
];

let roundSeq = 0;
let coins = MAX_COINS;
let coinValue = 10;
let phase = 'bet';     // 'bet' (antes de distribuir) | 'hold' (escolhendo cartas) | 'busy'
let deck = [];
let hand = [];
let holds = [false, false, false, false, false];
let analysis = null;
let analysisCoins = 0;
let hintUsed = false;
let session = { hands: 0, wagered: 0, returned: 0, decisions: 0, correct: 0, evLost: 0 };
let keyHandler = null;

export function render(root) {
  roundSeq++;
  phase = 'bet';
  hand = []; holds = [false, false, false, false, false]; analysis = null;
  root.innerHTML = `
    <div class="page-head">
      <a class="back" href="#/jogar">← Mesas</a>
      <h1>Video Poker</h1>
      <span class="muted">Jacks or Better 9/6 · retorno teórico ${fmtPct(VP_RTP, 2)} com estratégia perfeita</span>
    </div>
    <div class="casino-layout">
      <div class="casino-table vp-table">
        <div class="vp-pay-wrap"><table class="vp-pay" id="vp-pay"></table></div>
        <div class="vp-hand" id="vp-hand"></div>
        <div class="bj-feedback" id="vp-feedback">Escolha o valor da moeda e quantas moedas apostar, depois distribua.</div>
        <div class="bj-controls">
          <div class="vp-bet-row">
            <div class="vp-coins" role="group" aria-label="Moedas apostadas">
              <span>Moedas</span>
              ${[1, 2, 3, 4, 5].map(n => `<button class="pill ${n === coins ? 'active' : ''}" data-coins="${n}">${n}</button>`).join('')}
            </div>
            <div class="vp-total"><span>Aposta</span><b id="vp-stake"></b></div>
          </div>
          <div class="bet-picker">${COIN_VALUES.map(c => `<button class="chip-btn ${c === coinValue ? 'active' : ''}" data-coin="${c}" title="Valor da moeda"><span>${c}</span></button>`).join('')}</div>
          <div class="bj-actions">
            <button class="btn ghost" id="vp-hint" disabled>💡 Dica</button>
            <button class="btn ghost" id="vp-max">Aposta máx.</button>
            <button class="btn gold lg" id="vp-main">Distribuir</button>
          </div>
        </div>
      </div>
      <aside class="panel side-info">
        <h3>Professor IA</h3>
        <div id="vp-coach"><p class="muted small">Depois de cada troca, o professor compara a sua escolha com a jogada matematicamente perfeita — calculada testando todas as 32 formas de segurar e todas as cartas que podem vir.</p></div>
        <h4>Nesta sessão</h4>
        <div class="small-kpis" id="vp-kpis"></div>
        <details class="vp-sheet">
          <summary>Tabela de estratégia (resumo)</summary>
          <ol>${CHEAT_SHEET.map(l => `<li>${esc(l)}</li>`).join('')}</ol>
          <p class="muted small">Siga a primeira linha que a sua mão tiver. Carta alta = J, Q, K ou A.</p>
        </details>
        <p class="muted small">Sempre aposte 5 moedas: o Royal Flush paga 800 por moeda só na aposta máxima — é isso que leva o retorno a ${fmtPct(VP_RTP, 2)}.</p>
        <a class="link" href="#/academia/videopoker/vp-1">Estudar Jacks or Better →</a>
      </aside>
    </div>`;

  $$('[data-coins]', root).forEach(b => b.addEventListener('click', () => setCoins(Number(b.dataset.coins))));
  $$('[data-coin]', root).forEach(b => b.addEventListener('click', () => {
    if (phase !== 'bet') return;
    coinValue = Number(b.dataset.coin);
    $$('[data-coin]', root).forEach(x => x.classList.toggle('active', x === b));
    drawStake();
  }));
  $('#vp-max', root).addEventListener('click', () => { setCoins(MAX_COINS); if (phase === 'bet') deal(); });
  $('#vp-main', root).addEventListener('click', () => (phase === 'bet' ? deal() : phase === 'hold' ? draw() : null));
  $('#vp-hint', root).addEventListener('click', showHint);
  $('#vp-hand', root).addEventListener('click', e => {
    const slot = e.target.closest('[data-i]');
    if (slot) toggleHold(Number(slot.dataset.i));
  });

  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = e => {
    if (!document.getElementById('vp-hand') || e.target.closest('input, textarea, select')) return;
    if (/^[1-5]$/.test(e.key)) toggleHold(Number(e.key) - 1);
    else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); $('#vp-main').click(); }
  };
  document.addEventListener('keydown', keyHandler);

  drawPaytable(); drawStake(); drawHand(); drawKpis();
}

function setCoins(n) {
  if (phase !== 'bet') return;
  coins = n;
  $$('[data-coins]').forEach(x => x.classList.toggle('active', Number(x.dataset.coins) === n));
  drawPaytable(); drawStake();
}

function drawStake() {
  $('#vp-stake').textContent = fmtChips(coins * coinValue);
  $$('[data-coins], [data-coin]').forEach(b => { b.disabled = phase !== 'bet'; });
  $('#vp-max').disabled = phase !== 'bet';
}

function drawPaytable(winIdx = -1) {
  $('#vp-pay').innerHTML = `<tbody>${PAYTABLE.map((row, i) => `
    <tr class="${i === winIdx ? 'win' : ''}">
      <th>${esc(row.name)}</th>
      ${[1, 2, 3, 4, 5].map(n => `<td class="${n === coins ? 'on' : ''}">${payFor(i, n)}</td>`).join('')}
    </tr>`).join('')}</tbody>`;
}

function drawHand(anim = null) {
  const el = $('#vp-hand');
  if (!hand.length) {
    el.innerHTML = [0, 1, 2, 3, 4].map(() => '<div class="vp-slot"><div class="card back"><span class="card-back-mark">♠</span></div><span class="vp-held"></span></div>').join('');
    return;
  }
  el.innerHTML = hand.map((c, i) => {
    const extra = anim && anim.has(i) ? 'deal' : '';
    const delay = extra ? [...anim].indexOf(i) * 0.12 : 0;
    return `<button class="vp-slot ${holds[i] ? 'held' : ''}" data-i="${i}" ${phase !== 'hold' ? 'tabindex="-1"' : ''} aria-pressed="${holds[i]}" aria-label="Carta ${i + 1}: ${esc(c.rank + c.suit)}${holds[i] ? ', segurada' : ''}">
      ${cardHTML(c, { extra, delay })}
      <span class="vp-held">${holds[i] ? 'SEGURAR' : ''}</span>
    </button>`;
  }).join('');
}

function toggleHold(i) {
  if (phase !== 'hold' || !hand[i]) return;
  holds[i] = !holds[i];
  sfx.chip();
  const slot = $(`#vp-hand [data-i="${i}"]`);
  slot.classList.toggle('held', holds[i]);
  slot.setAttribute('aria-pressed', holds[i]);
  slot.querySelector('.vp-held').textContent = holds[i] ? 'SEGURAR' : '';
}

function deal() {
  const stake = coins * coinValue;
  if (app.state.chips < stake) { toast('Fichas insuficientes. Recarregue no Perfil ou diminua a aposta.', 'error'); return; }
  app.chips(-stake);
  roundSeq++;
  deck = vpDeck();
  hand = deck.slice(0, 5);
  deck = deck.slice(5);
  holds = [false, false, false, false, false];
  analysis = null; hintUsed = false;
  phase = 'hold';
  session.hands++; session.wagered += stake;
  const st = app.state.stats.videopoker;
  st.hands++; st.wagered += stake;
  app.save();

  drawHand(new Set([0, 1, 2, 3, 4]));
  drawPaytable(); drawStake();
  sfx.card();
  const now = evaluateVP(hand);
  $('#vp-feedback').innerHTML = `${now.idx < PAYTABLE.length ? `Você já tem <b>${esc(now.name)}</b>. ` : ''}Toque nas cartas que quer <b>segurar</b><span class="kb-only"> (ou teclas 1–5)</span> e depois em <b>Trocar</b>.`;
  $('#vp-main').textContent = 'Trocar';
  $('#vp-hint').disabled = false;

  // Calcula a jogada perfeita em segundo plano, enquanto o jogador pensa.
  const round = roundSeq;
  setTimeout(() => { if (round === roundSeq && !analysis) ensureAnalysis(); }, motionOff() ? 0 : 700);
}

function ensureAnalysis() {
  if (!analysis || analysisCoins !== coins) { analysis = analyzeHolds(hand, coins); analysisCoins = coins; }
  return analysis;
}

function showHint() {
  if (phase !== 'hold') return;
  const best = ensureAnalysis()[0];
  hintUsed = true;
  holds = best.hold.slice();
  drawHand();
  $('#vp-feedback').innerHTML = `💡 Jogada perfeita: <b>${esc(describeHold(hand, best.hold))}</b> — valor esperado ${fmtEV(best.ev)} moedas. <small>Com dica, esta mão não conta para a sua precisão.</small>`;
}

function draw() {
  const a = ensureAnalysis();
  const mask = holds.reduce((m, h, i) => m | (h ? 1 << i : 0), 0);
  const mine = a.find(x => x.mask === mask);
  const best = a[0];
  const correct = best.ev - mine.ev < 1e-9;
  const kept = hand.slice();

  const replaced = new Set();
  hand = hand.map((c, i) => { if (holds[i]) return c; replaced.add(i); return deck.shift(); });
  const res = evaluateVP(hand);
  const winCoins = payFor(res.idx, coins);
  const win = winCoins * coinValue;
  const stake = coins * coinValue;
  if (win) app.chips(win);

  const st = app.state.stats.videopoker;
  st.returned += win;
  session.returned += win;
  if (!hintUsed) {
    st.decisions++; session.decisions++;
    if (correct) { st.correct++; session.correct++; }
    else { session.evLost += (best.ev - mine.ev) * coinValue; app.recordMistake('vp:hold'); }
  }
  app.reward({ xp: !hintUsed && correct ? 2 : 1, silent: true });

  phase = 'busy';
  const round = roundSeq;
  drawHand(replaced);
  if (replaced.size) sfx.card();
  drawStake();
  $('#vp-hint').disabled = true;
  $('#vp-main').disabled = true;
  $('#vp-feedback').innerHTML = 'Trocando…';
  const wait = motionOff() || !replaced.size ? 0 : (replaced.size * 0.12 + 0.45) * 1000;

  setTimeout(() => {
    if (round !== roundSeq || !document.getElementById('vp-hand')) return;
    phase = 'bet';
    drawStake();
    $('#vp-main').disabled = false;
    $('#vp-main').textContent = 'Distribuir';
    drawPaytable(res.idx < PAYTABLE.length ? res.idx : -1);
    $$('#vp-hand .vp-slot').forEach(s => s.classList.remove('held'));
    $$('#vp-hand .vp-held').forEach(s => { s.textContent = ''; });
    if (win) { sfx.win(); $('#vp-feedback').innerHTML = `<b>${esc(res.name)}</b> — paga ${winCoins} moeda${winCoins > 1 ? 's' : ''}: <span class="pos">+${fmtChips(win)}</span>${win > stake ? '' : ` <small>(recupera ${win === stake ? 'a aposta' : 'parte da aposta'})</small>`}`; }
    else { sfx.lose(); $('#vp-feedback').innerHTML = `Sem prêmio. <span class="neg">−${fmtChips(stake)}</span>`; }
    drawCoach(kept, mine, best, correct, a);
    drawKpis();
  }, wait);
}

const fmtEV = ev => ev.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function holdCards(cards, hold) {
  return `<div class="vp-mini">${cards.map((c, i) => `<span class="${hold[i] ? 'on' : ''}">${cardHTML(c, { size: 'sm' })}</span>`).join('')}</div>`;
}

function drawCoach(cards, mine, best, correct, all) {
  const top = all.slice(0, 3);
  const verdict = hintUsed
    ? '<div class="vp-verdict hint">Você seguiu a dica do professor.</div>'
    : correct
      ? '<div class="vp-verdict ok">✓ Jogada perfeita!</div>'
      : `<div class="vp-verdict bad">✗ Havia uma jogada melhor — você deixou ${fmtEV((best.ev - mine.ev) * coinValue)} fichas de valor esperado na mesa.</div>`;
  $('#vp-coach').innerHTML = `
    ${verdict}
    <div class="vp-cmp">
      <div><span>Sua escolha</span>${holdCards(cards, mine.hold)}<b>${esc(describeHold(cards, mine.hold))}</b><small>VE ${fmtEV(mine.ev)} moedas</small></div>
      ${correct ? '' : `<div><span>Jogada perfeita</span>${holdCards(cards, best.hold)}<b>${esc(describeHold(cards, best.hold))}</b><small>VE ${fmtEV(best.ev)} moedas</small></div>`}
    </div>
    <table class="mini-table"><tr><th>Melhores opções</th><th>VE (moedas)</th></tr>
      ${top.map(o => `<tr class="${o.mask === mine.mask ? 'mine' : ''}"><td>${esc(describeHold(cards, o.hold))}</td><td>${fmtEV(o.ev)}</td></tr>`).join('')}
    </table>
    <p class="muted small">VE = quanto essa escolha devolve, em média, apostando ${coins} moeda${coins > 1 ? 's' : ''}. A carta que chegou não muda se a decisão foi boa.</p>`;
}

function drawKpis() {
  const acc = session.decisions ? Math.round((session.correct / session.decisions) * 100) : null;
  const ret = session.wagered ? (session.returned / session.wagered) * 100 : null;
  $('#vp-kpis').innerHTML = `
    <div><span>Mãos</span><b>${session.hands}</b></div>
    <div><span>Precisão</span><b class="${acc == null ? '' : acc >= 90 ? 'pos' : acc < 70 ? 'neg' : ''}">${acc == null ? '—' : acc + '%'}</b></div>
    <div><span>Retorno</span><b>${ret == null ? '—' : fmtPct(ret)}</b></div>
    <div class="wide"><span>Valor esperado perdido em erros</span><b class="${session.evLost > 0 ? 'neg' : ''}">${fmtEV(session.evLost)} fichas</b></div>`;
}

export function destroy() {
  if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
  roundSeq++;
  return true;
}
