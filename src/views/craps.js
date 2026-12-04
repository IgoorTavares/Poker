import { app } from '../state.js';
import { $, $$, toast, motionOff } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc, fmtChips, fmtPct } from '../utils/format.js';
import {
  POINTS, EDGE, LABEL, PAYS, ODDS_MULT, newCrapsState, rollDice, onTable, maxOdds, placeError,
  isRemovable, isWorking, resolveRoll, pointWinChance, ways
} from '../core/craps.js';

const CHIPS = [5, 10, 25, 50, 100];
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const NUM_WORD = { 4: 'QUATRO', 5: 'CINCO', 6: 'SEIS', 8: 'OITO', 9: 'NOVE', 10: 'DEZ' };

let table = null;          // fica em memória ao trocar de tela (as fichas na mesa continuam lá)
let chip = 10;
let dice = [3, 4];
let history = [];
let session = { rolls: 0, net: 0, cost: 0 };
let roundSeq = 0;
let rolling = false;
let lastEvents = null;

const dieHTML = n => `<div class="die" aria-label="${n}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
const spot = (key, title, sub, cls = '') => `<button class="cr-spot ${cls}" data-bet="${key}"><b>${title}</b><small>${sub}</small><span class="placed" data-amt="${key}"></span></button>`;

export function render(root) {
  table ||= newCrapsState();
  roundSeq++;
  rolling = false;
  root.innerHTML = `
    <div class="page-head">
      <a class="back" href="#/jogar">← Mesas</a>
      <h1>Craps</h1>
      <span class="muted">Dados · odds 3-4-5x · regras de cassino americano</span>
    </div>
    <div class="casino-layout">
      <div class="casino-table cr-table">
        <div class="cr-top">
          <div class="cr-dice" id="cr-dice">${dieHTML(dice[0])}${dieHTML(dice[1])}</div>
          <div class="cr-phase" id="cr-phase"></div>
        </div>
        <div class="cr-history" id="cr-history"></div>
        <div class="cr-board">
          <div class="cr-nums">
            ${POINTS.map(n => `<button class="cr-num" data-bet="place${n}">
              <span class="cr-puck">ON</span>
              <b>${n}</b><em>${NUM_WORD[n]}</em>
              <small>Place ${PAYS[`place${n}`]}</small>
              <span class="placed" data-amt="place${n}"></span>
              <span class="cr-travel" data-cp="${n}"></span>
            </button>`).join('')}
          </div>
          <div class="cr-row two">
            ${spot('come', 'COME', 'paga 1:1 · depois do point')}
            ${spot('dc', "DON'T COME", 'paga 1:1 · 12 empata')}
          </div>
          ${spot('field', 'FIELD · 2 · 3 · 4 · 9 · 10 · 11 · 12', '1:1 · o 2 paga 2:1 · o 12 paga 3:1 · uma jogada', 'field')}
          <div class="cr-row four">
            ${spot('pass', 'PASS LINE', '1:1 · casa 1,41%', 'line')}
            ${spot('passOdds', 'ODDS', 'proporção real · casa 0%', 'odds')}
            ${spot('dp', "DON'T PASS", '1:1 · casa 1,36%', 'line dark')}
            ${spot('dpOdds', 'LAY ODDS', 'proporção real · casa 0%', 'odds dark')}
          </div>
          <div class="cr-props">
            ${spot('any7', 'ANY 7', '4:1 · casa 16,7%', 'prop')}
            ${spot('anyCraps', 'ANY CRAPS', '7:1 · casa 11,1%', 'prop')}
            ${[4, 6, 8, 10].map(n => spot(`hard${n}`, `HARD ${n}`, `${n / 2}+${n / 2} · ${PAYS[`hard${n}`]}`, 'prop')).join('')}
          </div>
        </div>
        <div class="bj-feedback" id="cr-feedback">Come-out: aposte na <b>Pass Line</b> ou na <b>Don't Pass</b> e role os dados.</div>
        <div class="bj-controls">
          <div class="cr-mini" id="cr-mini"></div>
          <div class="bet-picker">${CHIPS.map(c => `<button class="chip-btn ${c === chip ? 'active' : ''}" data-chip="${c}"><span>${c}</span></button>`).join('')}</div>
          <div class="bj-actions">
            <button class="btn ghost" id="cr-clear">Retirar apostas</button>
            <button class="btn gold lg" id="cr-roll">Rolar dados</button>
          </div>
        </div>
      </div>
      <aside class="panel side-info">
        <h3>Professor IA</h3>
        <div id="cr-coach"></div>
        <h4>Última rolagem</h4>
        <ul class="cr-events" id="cr-events"><li class="muted">O resultado de cada aposta aparece aqui.</li></ul>
        <h4>Nesta sessão</h4>
        <div class="small-kpis" id="cr-kpis"></div>
        <details class="vp-sheet">
          <summary>Probabilidades dos dois dados</summary>
          <table class="mini-table"><tr><th>Total</th><th>Combinações</th><th>Chance</th></tr>
            ${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(t => `<tr><td>${t}</td><td>${ways(t)}/36</td><td>${fmtPct((ways(t) / 36) * 100)}</td></tr>`).join('')}
          </table>
        </details>
        <a class="link" href="#/academia/craps/cr-1">Estudar as regras do Craps →</a>
      </aside>
    </div>`;

  $$('[data-chip]', root).forEach(b => b.addEventListener('click', () => {
    chip = Number(b.dataset.chip);
    $$('[data-chip]', root).forEach(x => x.classList.toggle('active', x === b));
  }));
  $$('[data-bet]', root).forEach(b => b.addEventListener('click', () => placeBet(b.dataset.bet)));
  $('#cr-clear', root).addEventListener('click', clearBets);
  $('#cr-roll', root).addEventListener('click', roll);
  drawAll();
}

function persist() {
  app.state.crapsOnTable = onTable(table);
  app.save();
}

function placeBet(key) {
  if (rolling) return;
  let amount = chip;
  if (key === 'passOdds' || key === 'dpOdds') {
    const room = maxOdds(table, key);
    if (table.point && table.bets[key === 'passOdds' ? 'pass' : 'dp'] && room > 0) amount = Math.min(chip, room);
  }
  const err = placeError(table, key, amount);
  if (err) { toast(err, 'info', 3200); return; }
  if (app.state.chips < amount) { toast('Fichas insuficientes.', 'error'); return; }
  app.chips(-amount);
  table.bets[key] += amount;
  sfx.chip();
  persist();
  drawAll();
}

function clearBets() {
  if (rolling) return;
  let back = 0;
  for (const k of Object.keys(table.bets)) {
    if (table.bets[k] && isRemovable(table, k)) { back += table.bets[k]; table.bets[k] = 0; }
  }
  if (!back) { toast(table.point ? 'Pass Line, Don\'t Pass e Come já no número ficam até a decisão.' : 'Não há apostas para retirar.', 'info'); return; }
  app.chips(back);
  persist();
  drawAll();
  toast(`${fmtChips(back)} fichas de volta à banca.`, 'info', 1800);
}

function roll() {
  if (rolling) return;
  if (!onTable(table)) { toast('Coloque pelo menos uma aposta antes de rolar.', 'info'); return; }
  const [d1, d2] = rollDice();
  const stakeBefore = onTable(table);
  const r = resolveRoll(table, d1, d2);
  if (r.credit) app.chips(r.credit);
  const st = app.state.stats.craps;
  st.rolls++;
  for (const e of r.events) {
    if (e.outcome === 'win') { st.wagered += e.stake; st.returned += e.stake + e.pay; }
    else if (e.outcome === 'lose') st.wagered += e.stake;
  }
  const net = r.events.reduce((a, e) => a + (e.outcome === 'win' || e.outcome === 'lose' ? e.pay : 0), 0);
  session.rolls++; session.net += net;
  // custo esperado = soma de (aposta decidida × vantagem da casa daquela aposta)
  for (const e of r.events) if (e.outcome === 'win' || e.outcome === 'lose') session.cost += (e.stake * EDGE[e.key]) / 100;
  history.unshift(r.total); history = history.slice(0, 20);
  persist();
  app.reward({ xp: 1, silent: true });

  rolling = true;
  const round = ++roundSeq;
  $('#cr-roll').disabled = true;
  $('#cr-feedback').innerHTML = 'Rolando…';
  sfx.chip();
  const diceEl = $('#cr-dice');
  const finish = () => {
    if (round !== roundSeq || !document.getElementById('cr-dice')) return;
    rolling = false;
    dice = [d1, d2];
    diceEl.classList.remove('rolling');
    diceEl.innerHTML = dieHTML(d1) + dieHTML(d2);
    $('#cr-roll').disabled = false;
    lastEvents = r;
    if (net > 0) sfx.win(); else if (net < 0) sfx.lose();
    $('#cr-feedback').innerHTML = rollMessage(r, net);
    $('#cr-mini').innerHTML = `🎲 <b>${d1} + ${d2} = ${r.total}</b> · ${table.point ? `point ${table.point}` : 'come-out'}${net ? ` · <span class="${net > 0 ? 'pos' : 'neg'}">${net > 0 ? '+' : '−'}${fmtChips(Math.abs(net))}</span>` : ''}`;
    drawAll();
    if (stakeBefore && !onTable(table) && !table.point) $('#cr-feedback').insertAdjacentHTML('beforeend', '<small>Mesa limpa — faça novas apostas.</small>');
  };
  if (motionOff()) { finish(); return; }
  diceEl.classList.add('rolling');
  let ticks = 0;
  const spin = setInterval(() => {
    if (round !== roundSeq || !document.getElementById('cr-dice')) { clearInterval(spin); return; }
    diceEl.innerHTML = dieHTML(1 + Math.floor(Math.random() * 6)) + dieHTML(1 + Math.floor(Math.random() * 6));
    if (++ticks >= 8) { clearInterval(spin); finish(); }
  }, 85);
}

function rollMessage(r, net) {
  const t = r.total;
  let what;
  if (!r.pointBefore) {
    if (t === 7 || t === 11) what = `<b>${t}</b> no come-out — <b>natural</b>!`;
    else if ([2, 3, 12].includes(t)) what = `<b>${t}</b> no come-out — <b>craps</b>.`;
    else what = `<b>${t}</b> — o point agora é <b>${t}</b>. A Pass Line precisa do ${t} antes do 7.`;
  } else if (t === r.pointBefore) what = `<b>${t}</b> — <b>point feito!</b> Volta para o come-out.`;
  else if (t === 7) what = '<b>7</b> — <b>seven-out</b>. A rodada acabou; volta para o come-out.';
  else what = `<b>${t}</b>${r.hard ? ' (hard)' : ''} — o point continua ${r.pointBefore}.`;
  const money = net ? ` <span class="${net > 0 ? 'pos' : 'neg'}">${net > 0 ? '+' : '−'}${fmtChips(Math.abs(net))}</span>` : '';
  return `🎲 ${r.d1} + ${r.d2} = ${what}${money}`;
}

/** Custo esperado (fichas) das apostas que estão valendo, por decisão. */
function expectedCost() {
  let c = 0;
  for (const [k, v] of Object.entries(table.bets)) if (v && isWorking(table, k)) c += (v * EDGE[k]) / 100;
  for (const v of Object.values(table.comePts)) c += (v * EDGE.come) / 100;
  for (const v of Object.values(table.dcPts)) c += (v * EDGE.dc) / 100;
  return c;
}

function drawAll() {
  const s = table;
  // Fichas em cada aposta
  $$('[data-amt]').forEach(el => {
    const v = s.bets[el.dataset.amt];
    el.innerHTML = v ? `<span class="chip-ico"></span>${fmtChips(v)}` : '';
  });
  $$('[data-cp]').forEach(el => {
    const n = el.dataset.cp;
    const parts = [];
    if (s.comePts[n]) parts.push(`<span class="come">C ${fmtChips(s.comePts[n])}</span>`);
    if (s.dcPts[n]) parts.push(`<span class="dc">DC ${fmtChips(s.dcPts[n])}</span>`);
    el.innerHTML = parts.join('');
  });
  $$('.cr-num').forEach(el => el.classList.toggle('point', s.point === Number(el.dataset.bet.slice(5))));
  $$('[data-bet]').forEach(el => {
    const k = el.dataset.bet;
    el.classList.toggle('blocked', !!placeError(s, k, 1) && !s.bets[k]);
    el.classList.toggle('off', !isWorking(s, k) && !!s.bets[k]);
  });
  $('#cr-phase').innerHTML = s.point
    ? `<span class="puck on">ON</span><div><b>Point ${s.point}</b><small>Pass Line ganha ${fmtPct(pointWinChance(s.point))} das vezes a partir daqui</small></div>`
    : '<span class="puck">OFF</span><div><b>Come-out</b><small>7 ou 11 ganha · 2, 3 ou 12 perde</small></div>';
  $('#cr-history').innerHTML = history.map((t, i) => `<span class="h-num ${t === 7 ? 'red' : ''} ${i === 0 ? 'last' : ''}">${t}</span>`).join('');
  drawCoach();
  drawEvents();
  drawKpis();
}

function drawCoach() {
  const s = table;
  const rows = [];
  for (const [k, v] of Object.entries(s.bets)) if (v) rows.push({ label: LABEL[k], v, edge: EDGE[k], off: !isWorking(s, k) });
  for (const [n, v] of Object.entries(s.comePts)) rows.push({ label: `Come no ${n}`, v, edge: EDGE.come });
  for (const [n, v] of Object.entries(s.dcPts)) rows.push({ label: `Don't Come no ${n}`, v, edge: EDGE.dc });
  const tips = [];
  const total = rows.reduce((a, r) => a + r.v, 0);
  if (!rows.length) tips.push(s.point ? 'Point marcado: você pode entrar com <b>Come</b> (funciona como uma Pass Line nova) ou fazer <b>Place 6/8</b> (1,52%).' : 'Comece pela <b>Pass Line</b> (1,41%) ou <b>Don\'t Pass</b> (1,36%) — as apostas mais baratas da mesa.');
  const room = maxOdds(s, 'passOdds');
  if (s.point && s.bets.pass && room > 0) tips.push(`Coloque até <b>${fmtChips(room)}</b> em <b>Odds</b>: ela paga a proporção real (casa 0%) e baixa a vantagem média da sua jogada.`);
  const lay = maxOdds(s, 'dpOdds');
  if (s.point && s.bets.dp && lay > 0) tips.push(`Você pode deitar até <b>${fmtChips(lay)}</b> em <b>Lay Odds</b> contra o ${s.point} — também sem vantagem da casa.`);
  const props = rows.filter(r => r.edge >= 9);
  if (props.length) tips.push(`<span class="neg">Cuidado:</span> ${props.map(r => esc(r.label)).join(', ')} ${props.length > 1 ? 'têm' : 'tem'} vantagem da casa de ${props.map(r => fmtPct(r.edge, 1)).join(' / ')} — de 6 a 12 vezes mais cara que a Pass Line.`);
  if (s.bets.place4 || s.bets.place10 || s.bets.place5 || s.bets.place9) tips.push('Place 4/10 (6,67%) e 5/9 (4%) custam bem mais que Come + Odds no mesmo número.');
  for (const n of [6, 8]) if (s.bets[`place${n}`] % 6) tips.push(`Place ${n} paga 7:6 — use múltiplos de 6 (6, 12, 30…) para não perder no arredondamento.`);
  if (s.bets.field) tips.push('Field parece ganhar muito (7 totais), mas os 4 que perdem (5, 6, 7, 8) saem mais: casa 2,78%.');
  const cost = expectedCost();
  $('#cr-coach').innerHTML = `
    ${rows.length ? `<table class="mini-table"><tr><th>Aposta</th><th>Fichas</th><th>Casa</th></tr>
      ${rows.map(r => `<tr class="${r.off ? 'muted' : ''}"><td>${esc(r.label)}${r.off ? ' <small>(off no come-out)</small>' : ''}</td><td>${fmtChips(r.v)}</td><td class="${r.edge >= 9 ? 'neg' : r.edge === 0 ? 'pos' : ''}">${fmtPct(r.edge, 2)}</td></tr>`).join('')}
    </table>
    <div class="math-grid cr-sum"><span>Na mesa</span><b>${fmtChips(total)}</b><span>Custo esperado por decisão</span><b>${cost.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} fichas</b><span>Vantagem média</span><b>${fmtPct(total ? (cost / total) * 100 : 0, 2)}</b></div>` : ''}
    ${tips.map(t => `<p class="cr-tip">${t}</p>`).join('')}`;
}

function drawEvents() {
  const el = $('#cr-events');
  if (!lastEvents) return;
  const evs = lastEvents.events;
  el.innerHTML = evs.length ? evs.map(e => {
    const txt = e.outcome === 'win' ? `<span class="pos">ganhou +${fmtChips(e.pay)}</span>`
      : e.outcome === 'lose' ? `<span class="neg">perdeu ${fmtChips(e.stake)}</span>`
        : e.outcome === 'push' ? 'empate (fica na mesa)' : 'muda de lugar';
    return `<li><b>${esc(e.label)}</b> — ${txt}${e.note ? ` <small>· ${esc(e.note)}</small>` : ''}</li>`;
  }).join('') : '<li class="muted">Nenhuma aposta foi decidida neste lançamento.</li>';
}

function drawKpis() {
  $('#cr-kpis').innerHTML = `
    <div><span>Rolagens</span><b>${session.rolls}</b></div>
    <div><span>Saldo</span><b class="${session.net > 0 ? 'pos' : session.net < 0 ? 'neg' : ''}">${session.net > 0 ? '+' : ''}${fmtChips(session.net)}</b></div>
    <div><span>Custo esperado</span><b>${fmtChips(Math.round(session.cost))}</b></div>`;
}

export function destroy() { roundSeq++; rolling = false; return true; }
