import { $, $$ } from '../ui/dom.js';
import { esc, fmtPct } from '../utils/format.js';
import {
  ALL_CELLS, OPEN_POSITIONS, PUSH_STACKS, opensFrom, earliestOpen, pushThreshold, callThreshold, rangePercent
} from '../core/ranges.js';
import { OPEN_THRESHOLD } from '../ai/aiCoach.js';
import { positionGroup } from '../ai/botProfiles.js';

const MODES = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'open', label: 'Abrir o pote' },
  { id: 'push', label: 'Push/Fold (torneio)' },
  { id: 'call', label: 'Pagar all-in' }
];
const GROUP_CLS = { early: 'g-early', middle: 'g-middle', late: 'g-late', blinds: 'g-sb' };
const GROUP_PT = { early: 'posição inicial', middle: 'posição média', late: 'posição final', blinds: 'Small Blind' };
const PUSH_POS = ['UTG', 'HJ', 'CO', 'BTN', 'SB'];

let state = { mode: 'overview', pos: 'CO', stack: 8, pushPos: 'BTN', isBB: true, sel: 'AKs' };

/** Tabela 13×13 de ranges pré-flop (aba do Treinamento). */
export function renderRanges(stage) {
  stage.innerHTML = `
    <div class="panel ranges">
      <div class="ex-head"><h3>Tabela de Ranges por Posição</h3><a class="link" href="#/treinamento/preflop">Testar no treino de pré-flop →</a></div>
      <div class="rg-modes">${MODES.map(m => `<button class="${m.id === state.mode ? 'active' : ''}" data-mode="${m.id}">${m.label}</button>`).join('')}</div>
      <div class="rg-opts" id="rg-opts"></div>
      <div class="rg-body">
        <div>
          <div class="rg-grid" id="rg-grid" role="grid" aria-label="Grade de mãos iniciais"></div>
          <p class="muted small rg-axis">Diagonal: pares · acima: mesmo naipe (s) · abaixo: naipes diferentes (o)</p>
        </div>
        <div class="rg-side">
          <div class="advice-box" id="rg-sum"></div>
          <div id="rg-legend"></div>
          <div class="math-card" id="rg-detail"></div>
          <p class="muted small" id="rg-note"></p>
        </div>
      </div>
    </div>`;
  $$('[data-mode]', stage).forEach(b => b.addEventListener('click', () => { state.mode = b.dataset.mode; renderRanges(stage); }));
  drawOptions(stage);
  draw(stage);
}

function drawOptions(stage) {
  const o = $('#rg-opts', stage);
  if (state.mode === 'overview') { o.innerHTML = ''; return; }
  if (state.mode === 'open') {
    o.innerHTML = `<span>Posição</span>${OPEN_POSITIONS.map(p => `<button class="pill ${p === state.pos ? 'active' : ''}" data-pos="${p}">${p}</button>`).join('')}`;
  } else {
    o.innerHTML = `<span>Stack</span>${PUSH_STACKS.map(s => `<button class="pill ${s === state.stack ? 'active' : ''}" data-stack="${s}">${s === 12 ? '9–12' : s === 8 ? '6–8' : '≤ 5'} BB</button>`).join('')}
      ${state.mode === 'push'
        ? `<span>Posição</span>${PUSH_POS.map(p => `<button class="pill ${p === state.pushPos ? 'active' : ''}" data-ppos="${p}">${p}</button>`).join('')}`
        : `<span>Quem paga</span><button class="pill ${state.isBB ? 'active' : ''}" data-bb="1">Big Blind</button><button class="pill ${!state.isBB ? 'active' : ''}" data-bb="0">Outra posição</button>`}`;
  }
  $$('[data-pos]', o).forEach(b => b.addEventListener('click', () => { state.pos = b.dataset.pos; drawOptions(stage); draw(stage); }));
  $$('[data-stack]', o).forEach(b => b.addEventListener('click', () => { state.stack = Number(b.dataset.stack); drawOptions(stage); draw(stage); }));
  $$('[data-ppos]', o).forEach(b => b.addEventListener('click', () => { state.pushPos = b.dataset.ppos; drawOptions(stage); draw(stage); }));
  $$('[data-bb]', o).forEach(b => b.addEventListener('click', () => { state.isBB = b.dataset.bb === '1'; drawOptions(stage); draw(stage); }));
}

/** Decide a cor de cada célula no modo atual. */
function cellClass(c) {
  switch (state.mode) {
    case 'open': return opensFrom(c.chen, state.pos) ? 'in' : '';
    case 'push': return c.chen >= pushThreshold(state.stack, state.pushPos) ? 'in push' : '';
    case 'call': return c.chen >= callThreshold(state.stack, { isBB: state.isBB }) ? 'in call' : '';
    default: {
      const p = earliestOpen(c.chen);
      return p ? `in ${GROUP_CLS[positionGroup(p)]}` : '';
    }
  }
}

function draw(stage) {
  const grid = $('#rg-grid', stage);
  grid.innerHTML = ALL_CELLS.map(c => `<button class="rg-cell ${c.kind} ${cellClass(c)} ${c.label === state.sel ? 'sel' : ''}" data-l="${c.label}" title="${c.label}">${c.label}</button>`).join('');
  $$('.rg-cell', grid).forEach(b => b.addEventListener('click', () => {
    state.sel = b.dataset.l;
    $$('.rg-cell', grid).forEach(x => x.classList.toggle('sel', x === b));
    drawDetail(stage);
  }));

  let pct, title, note;
  if (state.mode === 'open') {
    const th = OPEN_THRESHOLD[positionGroup(state.pos)];
    pct = rangePercent(c => opensFrom(c.chen, state.pos));
    title = `Abrir com raise do ${state.pos}`;
    note = `Todos desistiram até você. Mínimo de Chen ${th} na ${GROUP_PT[positionGroup(state.pos)]}. É a mesma régua que o Professor IA usa na mesa — quanto mais jogadores falam depois de você, mais apertado.`;
  } else if (state.mode === 'push') {
    pct = rangePercent(c => c.chen >= pushThreshold(state.stack, state.pushPos));
    title = `All-in do ${state.pushPos} com ${state.stack === 12 ? '9 a 12' : state.stack === 8 ? '6 a 8' : 'até 5'} BB`;
    note = 'Com stack curto não sobra espaço para raise e fold: o all-in ganha os blinds quando todos desistem e ainda tem equidade quando é pago. Tabela simplificada pela fórmula de Chen que se aproxima das tabelas de equilíbrio (Nash). Na bolha do torneio (ICM), aperte um pouco.';
  } else if (state.mode === 'call') {
    pct = rangePercent(c => c.chen >= callThreshold(state.stack, { isBB: state.isBB }));
    title = `Pagar um all-in de ${state.stack === 12 ? '9 a 12' : state.stack === 8 ? '6 a 8' : 'até 5'} BB ${state.isBB ? 'no Big Blind' : 'fora do Big Blind'}`;
    note = 'Pagar exige mão melhor do que empurrar: quem vai all-in ganha também quando os outros desistem, quem paga só ganha no showdown. No Big Blind você já tem fichas no pote e recebe preço melhor. Na bolha, aperte ainda mais — perder custa mais caro que ganhar.';
  } else {
    pct = rangePercent(c => !!earliestOpen(c.chen));
    title = 'De onde cada mão já pode abrir';
    note = 'Cores mais escuras abrem de qualquer posição; as mais claras só no final da mesa. Mãos cinza: fold em quase todas as situações sem ninguém no pote.';
  }
  $('#rg-sum', stage).innerHTML = `<span>${esc(title)}</span><b>${fmtPct(pct)} das mãos</b><small class="muted">${Math.round((pct / 100) * 1326)} de 1.326 combinações</small>`;
  $('#rg-note', stage).textContent = note;
  $('#rg-legend', stage).innerHTML = state.mode === 'overview'
    ? `<div class="rg-legend"><span><i class="g-early"></i>Qualquer posição</span><span><i class="g-middle"></i>A partir do LJ/HJ</span><span><i class="g-late"></i>Só CO/BTN</span><span><i></i>Fold</span></div>`
    : `<div class="rg-legend"><span><i class="${state.mode === 'push' ? 'push' : state.mode === 'call' ? 'call' : 'in'}"></i>${state.mode === 'push' ? 'All-in' : state.mode === 'call' ? 'Pagar' : 'Abrir'}</span><span><i></i>Fold</span></div>`;
  drawDetail(stage);
}

function drawDetail(stage) {
  const c = ALL_CELLS.find(x => x.label === state.sel);
  if (!c) return;
  const first = earliestOpen(c.chen);
  const kindPt = c.kind === 'pair' ? 'par' : c.kind === 'suited' ? 'mesmo naipe' : 'naipes diferentes';
  const pushFrom = PUSH_STACKS.map(s => {
    const p = PUSH_POS.find(pp => c.chen >= pushThreshold(s, pp));
    return `<li>${s === 12 ? '9–12' : s === 8 ? '6–8' : '≤ 5'} BB: ${p ? `all-in a partir do <b>${p}</b>` : 'fold'}</li>`;
  }).join('');
  $('#rg-detail', stage).innerHTML = `
    <h4>${esc(c.label)} <small class="muted">(${kindPt})</small></h4>
    <div class="math-grid">
      <span>Combinações</span><b>${c.combos}</b>
      <span>Pontos de Chen</span><b>${c.chen}</b>
      <span>Abre a partir de</span><b>${first || 'não abre'}</b>
    </div>
    <ul class="rg-push">${pushFrom}</ul>`;
}
