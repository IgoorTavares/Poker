import { app } from '../state.js';
import { $, $$, toast, motionOff } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { fmtChips } from '../utils/format.js';
import {
  WHEEL_ORDER, DOUBLE_ZERO, numberColor, numberLabel, rouletteBetInfo, spinRoulette, settleRouletteBets
} from '../core/casinoRules.js';

const CHIPS = [10, 25, 50, 100, 500];
let wheel = 'european';
let chip = 25;
let bets = [];          // [{ key, amount }]
let history = [];       // números sorteados
let spinning = false;
let rotation = 0;
let lastKey = 'red';

const totalBet = () => bets.reduce((s, b) => s + b.amount, 0);

export function render(root) {
  bets = []; spinning = false;
  root.innerHTML = `
    <div class="page-head">
      <a class="back" href="#/jogar">← Mesas</a>
      <h1>Roleta</h1>
      <div class="variant-switch" id="rl-wheel">
        <button data-wheel="european">Europeia (0)</button>
        <button data-wheel="american">Americana (0 e 00)</button>
      </div>
    </div>
    <div class="casino-layout roulette">
      <div class="casino-table rl-table">
        <div class="rl-top">
          <div class="wheel-wrap">
            <div class="wheel-pointer"></div>
            <svg viewBox="-110 -110 220 220" class="wheel" id="rl-svg"></svg>
            <div class="wheel-center"><span id="rl-num">—</span><small id="rl-timer">FAÇA SUAS APOSTAS</small></div>
          </div>
          <div class="rl-side">
            <div class="rl-history" id="rl-history"></div>
            <div class="bet-amount"><span>Total apostado</span><b id="rl-total">0</b></div>
            <div class="bet-picker" id="rl-chips">${CHIPS.map(c => `<button class="chip-btn ${c === chip ? 'active' : ''}" data-chip="${c}"><span>${c}</span></button>`).join('')}</div>
            <div class="rl-buttons">
              <span class="rl-bar-total">Aposta <b id="rl-bar-total">0</b></span>
              <button class="btn ghost" id="rl-clear">Limpar</button>
              <button class="btn ghost" id="rl-repeat">Repetir</button>
              <button class="btn gold lg" id="rl-spin">Girar</button>
            </div>
          </div>
        </div>
        <div class="rl-board" id="rl-board"></div>
        <div class="rl-result" id="rl-result"></div>
      </div>
      <aside class="panel side-info">
        <h3>Laboratório de Probabilidade</h3>
        <div id="rl-math"></div>
        <p class="muted small"><b>Cada giro é independente.</b> Resultados anteriores não alteram a probabilidade do próximo, e nenhum sistema de apostas (Martingale, Fibonacci…) muda o valor esperado.</p>
        <a class="link" href="#/academia/roulette/rl-3">Estudar valor esperado →</a>
      </aside>
    </div>`;

  $$('[data-wheel]', root).forEach(b => b.addEventListener('click', () => {
    if (spinning) return;
    if (bets.length) { toast('Limpe as apostas antes de trocar de roleta.', 'info'); return; }
    wheel = b.dataset.wheel; history = []; rotation = 0; drawAll();
  }));
  $$('[data-chip]', root).forEach(b => b.addEventListener('click', () => {
    chip = Number(b.dataset.chip);
    $$('[data-chip]', root).forEach(x => x.classList.toggle('active', x === b));
  }));
  $('#rl-clear', root).addEventListener('click', () => { if (!spinning) { bets = []; drawBoard(); } });
  $('#rl-repeat', root).addEventListener('click', repeatBets);
  $('#rl-spin', root).addEventListener('click', spin);
  drawAll();
}

let lastBets = [];
function repeatBets() {
  if (spinning || !lastBets.length) return;
  bets = lastBets.map(b => ({ ...b }));
  drawBoard();
}

function drawAll() {
  $$('[data-wheel]').forEach(b => b.classList.toggle('active', b.dataset.wheel === wheel));
  drawWheel();
  drawBoard();
  drawHistory();
  showMath(lastKey);
}

function drawWheel() {
  const order = WHEEL_ORDER[wheel];
  const n = order.length;
  const seg = 360 / n;
  const r1 = 100, r2 = 72, rt = 86;
  const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
  let svg = `<g id="rl-rotor" style="transform: rotate(${rotation}deg)">`;
  order.forEach((num, i) => {
    const a0 = i * seg - seg / 2, a1 = i * seg + seg / 2;
    const [x1, y1] = pt(r1, a0), [x2, y2] = pt(r1, a1), [x3, y3] = pt(r2, a1), [x4, y4] = pt(r2, a0);
    const col = numberColor(num);
    const fill = col === 'red' ? '#9b1c1c' : col === 'green' ? '#0f6b4a' : '#15161b';
    svg += `<path d="M${x1},${y1} A${r1},${r1} 0 0 1 ${x2},${y2} L${x3},${y3} A${r2},${r2} 0 0 0 ${x4},${y4} Z" fill="${fill}" stroke="#c9a54a" stroke-width="0.6"/>`;
    const [tx, ty] = pt(rt, i * seg);
    svg += `<text x="${tx}" y="${ty}" transform="rotate(${i * seg} ${tx} ${ty})" text-anchor="middle" dominant-baseline="central">${numberLabel(num)}</text>`;
  });
  svg += `<circle r="${r2}" fill="url(#rl-inner)" stroke="#c9a54a" stroke-width="1.2"/>`;
  for (let k = 0; k < 8; k++) { const [x, y] = pt(r2 - 4, k * 45); svg += `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="#c9a54a33" stroke-width="1"/>`; }
  svg += '</g>';
  svg = `<defs><radialGradient id="rl-inner"><stop offset="0" stop-color="#2a2b31"/><stop offset="1" stop-color="#0c0d10"/></radialGradient></defs>
    <circle r="108" fill="#0b0c0f" stroke="#c9a54a" stroke-width="2"/>${svg}`;
  $('#rl-svg').innerHTML = svg;
}

function drawBoard() {
  const amountFor = key => bets.filter(b => b.key === key).reduce((s, b) => s + b.amount, 0);
  const chipTag = key => { const a = amountFor(key); return a ? `<span class="placed">${fmtChips(a)}</span>` : ''; };
  const cell = (key, label, cls = '') => `<button class="rl-cell ${cls}" data-key="${key}">${label}${chipTag(key)}</button>`;
  let nums = '';
  for (let row = 3; row >= 1; row--) {
    for (let col = 0; col < 12; col++) {
      const n = col * 3 + row;
      nums += cell(`n:${n}`, n, numberColor(n));
    }
    nums += cell(`col${row}`, '2:1', 'outside');
  }
  const zeros = wheel === 'american'
    ? `${cell('n:0', '0', 'green half')}${cell(`n:${DOUBLE_ZERO}`, '00', 'green half')}`
    : cell('n:0', '0', 'green');
  $('#rl-board').innerHTML = `
    <div class="rl-zeros">${zeros}</div>
    <div class="rl-numbers">${nums}</div>
    <div class="rl-dozens">${cell('dozen1', '1ª 12', 'outside')}${cell('dozen2', '2ª 12', 'outside')}${cell('dozen3', '3ª 12', 'outside')}</div>
    <div class="rl-even">${cell('low', '1–18', 'outside')}${cell('even', 'PAR', 'outside')}${cell('red', '<i class="dia red"></i>', 'outside')}${cell('black', '<i class="dia"></i>', 'outside')}${cell('odd', 'ÍMPAR', 'outside')}${cell('high', '19–36', 'outside')}</div>`;
  $$('#rl-board [data-key]').forEach(b => {
    b.addEventListener('click', () => placeBet(b.dataset.key));
    b.addEventListener('contextmenu', e => { e.preventDefault(); removeBet(b.dataset.key); });
    b.addEventListener('mouseenter', () => showMath(b.dataset.key));
  });
  $('#rl-total').textContent = fmtChips(totalBet());
  $('#rl-bar-total').textContent = fmtChips(totalBet());
}

function placeBet(key) {
  if (spinning) return;
  if (app.state.chips < totalBet() + chip) { toast('Fichas insuficientes.', 'error'); return; }
  bets.push({ key, amount: chip });
  sfx.chip();
  lastKey = key;
  showMath(key);
  drawBoard();
}

function removeBet(key) {
  if (spinning) return;
  const i = bets.map(b => b.key).lastIndexOf(key);
  if (i >= 0) bets.splice(i, 1);
  drawBoard();
}

function showMath(key) {
  const info = rouletteBetInfo(key, wheel);
  const amt = chip;
  const ev = info.evPerUnit * amt;
  $('#rl-math').innerHTML = `
    <div class="math-card">
      <h4>${info.label}</h4>
      <div class="math-grid">
        <span>Casas cobertas</span><b>${info.covered} de ${info.pockets}</b>
        <span>Probabilidade</span><b>${info.probability.toFixed(2).replace('.', ',')}%</b>
        <span>Pagamento</span><b>${info.payout}:1</b>
        <span>Vantagem da casa</span><b class="neg">${info.houseEdge.toFixed(2).replace('.', ',')}%</b>
        <span>EV com ficha de ${amt}</span><b class="neg">${ev.toFixed(2).replace('.', ',')}</b>
      </div>
      <small class="muted">EV = ${info.covered}/${info.pockets} × ${info.payout} − ${info.pockets - info.covered}/${info.pockets} × 1 = ${(info.evPerUnit * 100).toFixed(2).replace('.', ',')}% da aposta.</small>
    </div>`;
}

function drawHistory() {
  $('#rl-history').innerHTML = history.slice(0, 14).map(n => `<span class="h-num ${numberColor(n)}">${numberLabel(n)}</span>`).join('') || '<span class="muted small">Sem giros ainda</span>';
}

function spin() {
  if (spinning) return;
  if (!bets.length) { toast('Clique no tabuleiro para apostar (botão direito remove).', 'info'); return; }
  const stake = totalBet();
  if (app.state.chips < stake) { toast('Fichas insuficientes.', 'error'); return; }
  app.chips(-stake);
  spinning = true;
  lastBets = bets.map(b => ({ ...b }));
  const { number, pocketIndex } = spinRoulette(wheel);
  const seg = 360 / WHEEL_ORDER[wheel].length;
  const target = -pocketIndex * seg;
  const base = rotation - (rotation % 360);
  rotation = base - 360 * 5 + target;
  // No celular o tabuleiro fica abaixo da roda: rola até a roda para o jogador ver o giro.
  if (window.matchMedia('(max-width: 640px)').matches) $('.wheel-wrap')?.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'center' });
  const rotor = $('#rl-rotor');
  const reduce = motionOff();
  rotor.style.transition = reduce ? 'none' : 'transform 4.2s cubic-bezier(.17,.67,.2,1)';
  rotor.style.transform = `rotate(${rotation}deg)`;
  $('#rl-timer').textContent = 'GIRANDO…';
  $('#rl-num').textContent = '…';
  let ticks = 0;
  const tickTimer = reduce ? null : setInterval(() => { if (++ticks < 30) sfx.tick(); }, 120);
  setTimeout(() => {
    clearInterval(tickTimer);
    if (!document.getElementById('rl-num')) { settle(number); return; }
    settle(number);
  }, reduce ? 50 : 4300);
}

function settle(number) {
  const results = settleRouletteBets(bets, number, wheel);
  const ret = results.reduce((s, r) => s + r.payout, 0);
  const stake = totalBet();
  app.chips(ret);
  const st = app.state.stats.roulette;
  st.spins++; st.wagered += stake; st.returned += ret;
  app.reward({ xp: 1, silent: true });
  history.unshift(number);
  spinning = false;
  bets = [];
  if (!document.getElementById('rl-num')) return;
  const col = numberColor(number);
  $('#rl-num').textContent = numberLabel(number);
  $('#rl-num').className = col;
  $('#rl-timer').textContent = col === 'green' ? 'ZERO' : col === 'red' ? 'VERMELHO' : 'PRETO';
  const net = ret - stake;
  if (net > 0) sfx.win(); else sfx.lose();
  $('#rl-result').innerHTML = `
    <b>Saiu ${numberLabel(number)}</b> — ${results.map(r => `${r.label}: <span class="${r.won ? 'pos' : 'neg'}">${r.won ? `+${fmtChips(r.payout - r.amount)}` : `−${fmtChips(r.amount)}`}</span>`).join(' · ')}
    <span class="net ${net >= 0 ? 'pos' : 'neg'}">Saldo do giro: ${net >= 0 ? '+' : ''}${fmtChips(net)}</span>`;
  drawHistory();
  drawBoard();
}

export function destroy() {
  if (spinning) return false;
  return true;
}
