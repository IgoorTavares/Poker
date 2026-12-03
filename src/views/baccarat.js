import { app } from '../state.js';
import { $, $$, cardHTML, toast, motionOff } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc, fmtChips, fmtPct } from '../utils/format.js';
import { BaccaratShoe, settleBaccarat, BACCARAT_EDGES } from '../core/casinoRules.js';

const CHIPS = [25, 50, 100, 250, 500];
const SIDE_PT = { player: 'Player', banker: 'Banker', tie: 'Empate' };
const THEORY = { banker: 45.86, player: 44.62, tie: 9.52 };
let roundSeq = 0; // descarta resultados atrasados de rodadas antigas
let shoe = null;
let chip = 100;
let bets = { player: 0, banker: 0, tie: 0 };
let road = [];

export function render(root) {
  shoe ||= new BaccaratShoe(8);
  roundSeq++;
  bets = { player: 0, banker: 0, tie: 0 };
  root.innerHTML = `
    <div class="page-head">
      <a class="back" href="#/jogar">← Mesas</a>
      <h1>Baccarat</h1>
      <span class="muted">Punto Banco · 8 baralhos · regras oficiais de terceira carta</span>
    </div>
    <div class="casino-layout">
      <div class="casino-table bc-table">
        <div class="bc-hands">
          <div class="bc-hand player"><div class="zone-label">PLAYER <b id="bc-ps">—</b></div><div class="cards-row" id="bc-p"></div></div>
          <div class="bc-vs">VS</div>
          <div class="bc-hand banker"><div class="zone-label">BANKER <b id="bc-bs">—</b></div><div class="cards-row" id="bc-b"></div></div>
        </div>
        <div class="bj-feedback" id="bc-feedback">Coloque fichas em Player, Banker ou Empate e distribua.</div>
        <div class="bc-spots">
          <button class="bc-spot player" data-side="player"><b>PLAYER</b><small>paga 1:1 · casa ${fmtPct(BACCARAT_EDGES.player, 2)}</small><span class="placed" id="bc-bet-player"></span></button>
          <button class="bc-spot tie" data-side="tie"><b>EMPATE</b><small>paga 8:1 · casa ${fmtPct(BACCARAT_EDGES.tie, 2)}</small><span class="placed" id="bc-bet-tie"></span></button>
          <button class="bc-spot banker" data-side="banker"><b>BANKER</b><small>paga 0,95:1 · casa ${fmtPct(BACCARAT_EDGES.banker, 2)}</small><span class="placed" id="bc-bet-banker"></span></button>
        </div>
        <div class="bj-controls">
          <div class="bet-picker">${CHIPS.map(c => `<button class="chip-btn ${c === chip ? 'active' : ''}" data-chip="${c}"><span>${c}</span></button>`).join('')}</div>
          <div class="bj-actions">
            <button class="btn ghost" id="bc-clear">Limpar</button>
            <button class="btn gold lg" id="bc-deal">Distribuir</button>
          </div>
        </div>
      </div>
      <aside class="panel side-info">
        <h3>Como a mão foi decidida</h3>
        <ol class="steps" id="bc-steps"><li class="muted">As regras de compra aparecem aqui a cada rodada.</li></ol>
        <h4>Registro (bead road)</h4>
        <div class="bead-road" id="bc-road"></div>
        <div id="bc-freq"></div>
        <p class="muted small">Os registros são só história: sequências passadas não indicam o próximo resultado.</p>
        <a class="link" href="#/academia/baccarat/bc-2">Estudar Player x Banker →</a>
      </aside>
    </div>`;

  $$('[data-chip]', root).forEach(b => b.addEventListener('click', () => {
    chip = Number(b.dataset.chip);
    $$('[data-chip]', root).forEach(x => x.classList.toggle('active', x === b));
  }));
  $$('[data-side]', root).forEach(b => b.addEventListener('click', () => {
    const total = bets.player + bets.banker + bets.tie;
    if (app.state.chips < total + chip) { toast('Fichas insuficientes.', 'error'); return; }
    bets[b.dataset.side] += chip;
    sfx.chip();
    drawBets();
  }));
  $('#bc-clear', root).addEventListener('click', () => { bets = { player: 0, banker: 0, tie: 0 }; drawBets(); });
  $('#bc-deal', root).addEventListener('click', deal);
  drawBets(); drawRoad();
  $('#bc-p').innerHTML = $('#bc-b').innerHTML = '<div class="card slot"></div><div class="card slot"></div>';
}

function drawBets() {
  for (const s of ['player', 'banker', 'tie']) $(`#bc-bet-${s}`).innerHTML = bets[s] ? `<span class="chip-ico"></span>${fmtChips(bets[s])}` : '';
}

function deal() {
  const stake = bets.player + bets.banker + bets.tie;
  if (!stake) { toast('Aposte em Player, Banker ou Empate primeiro.', 'info'); return; }
  if (app.state.chips < stake) { toast('Fichas insuficientes.', 'error'); return; }
  app.chips(-stake);
  const r = shoe.playRound();
  if (shoe.reshuffled) toast('Sapato novo embaralhado.', 'info', 2000);
  let ret = 0;
  const lines = [];
  for (const side of ['player', 'banker', 'tie']) {
    if (!bets[side]) continue;
    const back = settleBaccarat(side, r.winner, bets[side]);
    ret += back;
    const net = back - bets[side];
    lines.push(`${SIDE_PT[side]}: <span class="${net > 0 ? 'pos' : net < 0 ? 'neg' : ''}">${net > 0 ? '+' : ''}${fmtChips(net)}${net === 0 ? ' (devolvida)' : ''}</span>`);
  }
  app.chips(ret);
  const st = app.state.stats.baccarat;
  st.rounds++; st.wagered += stake; st.returned += ret;
  app.reward({ xp: 1, silent: true });
  road.push(r.winner);
  road = road.slice(-72);

  // Ordem real: Player, Banker, Player, Banker e depois as terceiras cartas (com uma pausa antes).
  const STEP = 0.32;
  const delayP = k => (k < 2 ? k * 2 : 4.6) * STEP;
  const delayB = k => (k < 2 ? k * 2 + 1 : (r.pCards.length > 2 ? 6 : 4.6)) * STEP;
  $('#bc-p').innerHTML = r.pCards.map((c, k) => cardHTML(c, { extra: 'deal', delay: delayP(k) })).join('');
  $('#bc-b').innerHTML = r.bCards.map((c, k) => cardHTML(c, { extra: 'deal', delay: delayB(k) })).join('');
  const last = Math.max(delayP(r.pCards.length - 1), delayB(r.bCards.length - 1));
  const wait = motionOff() ? 0 : (last + 0.45) * 1000;

  // Limpa o resultado anterior e só mostra o novo quando as cartas terminam de chegar.
  $('#bc-ps').textContent = '…';
  $('#bc-bs').textContent = '…';
  $$('.bc-hand').forEach(h => h.classList.remove('win'));
  $('#bc-feedback').innerHTML = 'Distribuindo…';
  $('#bc-deal').disabled = true;
  sfx.card();
  const net = ret - stake;
  const round = ++roundSeq;
  setTimeout(() => {
    if (round !== roundSeq || !document.getElementById('bc-p')) return;
    $('#bc-deal').disabled = false;
    $('#bc-ps').textContent = r.pScore;
    $('#bc-bs').textContent = r.bScore;
    $$('.bc-hand').forEach(h => h.classList.toggle('win', h.classList.contains(r.winner)));
    if (net > 0) sfx.win(); else if (net < 0) sfx.lose();
    $('#bc-feedback').innerHTML = `Vencedor: <b>${SIDE_PT[r.winner].toUpperCase()}</b> (${r.pScore} × ${r.bScore}) — ${lines.join(' · ')}`;
    $('#bc-steps').innerHTML = r.steps.map(s => `<li>${esc(s)}</li>`).join('');
    drawRoad();
  }, wait);
}

function drawRoad() {
  $('#bc-road').innerHTML = road.map(w => `<span class="bead ${w}">${w === 'player' ? 'P' : w === 'banker' ? 'B' : 'E'}</span>`).join('');
  const n = road.length;
  const count = s => road.filter(x => x === s).length;
  $('#bc-freq').innerHTML = n ? `<table class="mini-table"><tr><th></th><th>Nesta sessão</th><th>Teórico</th></tr>
    ${['banker', 'player', 'tie'].map(s => `<tr><td>${SIDE_PT[s]}</td><td>${fmtPct((count(s) / n) * 100)}</td><td>${fmtPct(THEORY[s], 2)}</td></tr>`).join('')}
    </table><small class="muted">${n} rodadas — amostras pequenas variam muito em relação ao teórico.</small>` : '';
}

export function destroy() { return true; }
