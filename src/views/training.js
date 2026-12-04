import { app } from '../state.js';
import { $, $$, cardHTML, toast } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc, fmtPct } from '../utils/format.js';
import { TRAINERS, generateExercise, EQUITY_EXAMPLES } from '../training/trainers.js';
import { parseCards, evaluateHand, evaluateOmaha } from '../core/pokerRules.js';
import { monteCarloEquity, computeOuts } from '../core/equityEngine.js';
import { renderRanges } from './ranges.js';

let session = { total: 0, correct: 0 };

export function render(root, params = {}) {
  const kind = TRAINERS.some(t => t.id === params.kind) ? params.kind : null;
  const s = app.state;
  root.innerHTML = `
    <div class="page-head"><h1>Treinamento</h1><span class="muted">Exercícios aleatórios e infinitos, com o cálculo exato de cada resposta.</span></div>
    <div class="trainer-grid">
      ${TRAINERS.map(t => {
        const st = s.training.byKind[t.id];
        return `<a class="trainer-card ${t.id === kind ? 'active' : ''}" href="#/treinamento/${t.id}">
          <span class="tc-ico">${t.icon}</span>
          <div><b>${esc(t.title)}</b><small>${esc(t.desc)}</small>
          <small class="tc-stat">${st?.total ? `${st.correct}/${st.total} acertos (${Math.round((st.correct / st.total) * 100)}%)` : 'Ainda não praticado'}</small></div>
        </a>`;
      }).join('')}
      <a class="trainer-card ${params.kind === 'calc' ? 'active' : ''}" href="#/treinamento/calc">
        <span class="tc-ico">Σ</span><div><b>Calculadora de Equidade</b><small>Simule qualquer mão contra N oponentes.</small><small class="tc-stat">Ferramenta livre</small></div>
      </a>
      <a class="trainer-card ${params.kind === 'ranges' ? 'active' : ''}" href="#/treinamento/ranges">
        <span class="tc-ico">▦</span><div><b>Tabela de Ranges</b><small>Grade 13×13: abrir, push/fold e pagar all-in.</small><small class="tc-stat">Ferramenta livre</small></div>
      </a>
    </div>
    <div id="trainer-stage"></div>`;

  // Na faixa horizontal (celular), traz o exercício atual para a vista.
  const grid = $('.trainer-grid', root), act = $('.trainer-card.active', root);
  if (act && grid.scrollWidth > grid.clientWidth) grid.scrollLeft = act.offsetLeft - grid.offsetLeft - 8;

  if (params.kind === 'calc') renderCalculator($('#trainer-stage'));
  else if (params.kind === 'ranges') renderRanges($('#trainer-stage'));
  else if (kind) { session = { total: 0, correct: 0 }; renderExercise($('#trainer-stage'), kind); }
  else $('#trainer-stage').innerHTML = '<div class="panel empty-state"><p>Escolha um simulador acima para começar.</p></div>';
}

function renderExercise(stage, kind) {
  const t = TRAINERS.find(x => x.id === kind);
  let ex;
  try { ex = generateExercise(kind); } catch (e) { stage.innerHTML = `<div class="panel">${esc(e.message)}</div>`; return; }
  if (ex.steps) { renderSituation(stage, kind, t, ex, 0); return; }
  stage.innerHTML = `
    <div class="panel exercise">
      <div class="ex-head"><h3>${esc(t.title)}</h3><span class="muted">Sessão: <b>${session.correct}/${session.total}</b></span></div>
      ${ex.cards || ex.board ? `<div class="ex-cards">
          ${ex.cards ? `<div><span class="zone-label">${kind === 'blackjack' ? 'SUA MÃO' : 'SUAS CARTAS'}</span><div class="cards-row">${ex.cards.map(c => cardHTML(c)).join('')}</div></div>` : ''}
          ${ex.board ? `<div><span class="zone-label">MESA</span><div class="cards-row">${ex.board.map(c => cardHTML(c)).join('')}</div></div>` : ''}
          ${ex.dealerCard ? `<div><span class="zone-label">DEALER</span><div class="cards-row">${cardHTML(ex.dealerCard)}${cardHTML(null, { hidden: true })}</div></div>` : ''}
        </div>` : ''}
      <p class="ex-prompt">${ex.prompt}</p>
      <div class="ex-options">${ex.options.map((o, i) => `<button class="opt-btn" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>
      <div class="ex-feedback" id="ex-fb"></div>
      <div class="ex-next hidden" id="ex-next"><button class="btn gold">Próximo exercício →</button></div>
    </div>`;

  $$('.opt-btn', stage).forEach(b => b.addEventListener('click', () => {
    if (stage.querySelector('.opt-btn.chosen')) return;
    const o = ex.options[Number(b.dataset.i)];
    b.classList.add('chosen');
    $$('.opt-btn', stage).forEach((x, i) => { x.disabled = true; if (ex.options[i].correct) x.classList.add('right'); });
    if (!o.correct) b.classList.add('wrong');
    record(kind, o.correct);
    $('#ex-fb', stage).innerHTML = `<b class="${o.correct ? 'pos' : 'neg'}">${o.correct ? '✔ Correto!' : '✘ Não foi dessa vez.'}</b> ${ex.explanation}`;
    $('#ex-next', stage).classList.remove('hidden');
    $('#ex-next button', stage).focus();
  }));
  $('#ex-next button', stage).addEventListener('click', () => renderExercise(stage, kind));
}

/** Situação passo a passo: a mesma mão, uma decisão por rua, com as cartas da mesa sendo reveladas. */
function renderSituation(stage, kind, t, ex, i) {
  const st = ex.steps[i];
  const last = i === ex.steps.length - 1;
  stage.innerHTML = `
    <div class="panel exercise situation">
      <div class="ex-head"><h3>${esc(t.title)}: ${esc(ex.title)}</h3><span class="muted">Passo <b>${i + 1}/${ex.steps.length}</b> · Sessão: <b>${session.correct}/${session.total}</b></span></div>
      <div class="sit-progress">${ex.steps.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>
      <p class="muted small">${ex.intro}</p>
      <div class="ex-cards">
        <div><span class="zone-label">SUAS CARTAS</span><div class="cards-row">${ex.cards.map(c => cardHTML(c)).join('')}</div></div>
        <div><span class="zone-label">MESA</span><div class="cards-row">${st.board.length ? st.board.map((c, k) => cardHTML(c, { extra: k >= (ex.steps[i - 1]?.board.length || 0) ? 'deal' : '', delay: k * 0.08 })).join('') : '<span class="muted small">Pré-flop: nenhuma carta na mesa</span>'}</div></div>
      </div>
      <p class="ex-prompt">${st.prompt}</p>
      <div class="ex-options">${st.options.map((o, k) => `<button class="opt-btn" data-i="${k}">${esc(o.label)}</button>`).join('')}</div>
      <div class="ex-feedback" id="ex-fb"></div>
      <div class="ex-next hidden" id="ex-next"><button class="btn gold">${last ? 'Nova situação →' : 'Continuar a mão →'}</button></div>
    </div>`;
  $$('.opt-btn', stage).forEach(b => b.addEventListener('click', () => {
    if (stage.querySelector('.opt-btn.chosen')) return;
    const o = st.options[Number(b.dataset.i)];
    b.classList.add('chosen');
    $$('.opt-btn', stage).forEach((x, k) => { x.disabled = true; if (st.options[k].correct) x.classList.add('right'); });
    if (!o.correct) b.classList.add('wrong');
    record(kind, o.correct);
    $('#ex-fb', stage).innerHTML = `<b class="${o.correct ? 'pos' : 'neg'}">${o.correct ? '✔ Boa decisão!' : '✘ Não é a melhor jogada.'}</b> ${st.explanation}`;
    $('#ex-next', stage).classList.remove('hidden');
    $('#ex-next button', stage).focus();
  }));
  $('#ex-next button', stage).addEventListener('click', () => (last ? renderExercise(stage, kind) : renderSituation(stage, kind, t, ex, i + 1)));
}

function record(kind, ok) {
  const s = app.state;
  session.total++; if (ok) session.correct++;
  s.training.total++; if (ok) s.training.correct++;
  const k = (s.training.byKind[kind] ||= { total: 0, correct: 0 });
  k.total++; if (ok) k.correct++;
  s.training.history.unshift({ at: Date.now(), kind, ok });
  s.training.history = s.training.history.slice(0, 100);
  if (!ok) app.recordMistake(`train:${kind}`);
  if (ok) sfx.correct(); else sfx.wrong();
  app.reward({ xp: ok ? 15 : 2, metrics: { trainCorrect: ok ? 1 : 0 } });
}

function renderCalculator(stage) {
  stage.innerHTML = `
    <div class="panel calc">
      <h3>Calculadora de Equidade (Monte Carlo)</h3>
      <p class="muted small">Digite as cartas como <code>Ah Kd</code>, <code>Ts 9s</code> ou <code>Q♥ J♥</code> (A, K, Q, J, T/10, 9–2 + s/h/d/c).</p>
      <form class="form calc-form" id="calc-form">
        <label>Variante<select name="variant"><option value="holdem">Texas Hold'em</option><option value="omaha">Omaha</option></select></label>
        <label>Suas cartas<input name="hero" placeholder="Ah Kh" required/></label>
        <label>Mesa (0, 3, 4 ou 5 cartas)<input name="board" placeholder="Qh Jh 2c"/></label>
        <label>Oponentes<select name="opp">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option>${n}</option>`).join('')}</select></label>
        <button class="btn gold" type="submit">Calcular</button>
      </form>
      <div class="calc-examples">${EQUITY_EXAMPLES.map((e, i) => `<button class="pill" data-ex="${i}">${esc(e.label)}</button>`).join('')}</div>
      <div id="calc-out"></div>
    </div>`;
  const form = $('#calc-form', stage);
  $$('[data-ex]', stage).forEach(b => b.addEventListener('click', () => {
    const e = EQUITY_EXAMPLES[Number(b.dataset.ex)];
    form.hero.value = e.hero; form.board.value = e.board; form.variant.value = 'holdem';
    form.requestSubmit();
  }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form);
    try {
      const variant = String(f.get('variant'));
      const hero = parseCards(f.get('hero'));
      const board = parseCards(f.get('board'));
      const need = variant === 'omaha' ? 4 : 2;
      if (hero.length !== need) throw new Error(`Informe exatamente ${need} cartas na sua mão.`);
      if (![0, 3, 4, 5].includes(board.length)) throw new Error('A mesa precisa ter 0, 3, 4 ou 5 cartas.');
      const ids = new Set([...hero, ...board].map(c => c.id));
      if (ids.size !== hero.length + board.length) throw new Error('Há cartas repetidas entre a mão e a mesa.');
      const opp = Number(f.get('opp'));
      $('#calc-out').innerHTML = '<p class="muted">Calculando…</p>';
      setTimeout(() => {
        const iterations = variant === 'omaha' ? 2500 : 6000;
        const r = monteCarloEquity({ variant, hero, board, opponents: opp, iterations });
        const cur = board.length >= 3 ? (variant === 'omaha' ? evaluateOmaha(hero, board) : evaluateHand([...hero, ...board])) : null;
        const outs = computeOuts(variant, hero, board);
        $('#calc-out').innerHTML = `
          <div class="calc-result">
            <div class="big-eq"><b>${fmtPct(r.equity)}</b><span>equidade contra ${opp} mão(s) aleatória(s)</span></div>
            <div class="eq-bar"><i class="w" style="width:${r.win}%"></i><i class="t" style="width:${r.tie}%"></i></div>
            <div class="math-grid">
              <span>Vitória</span><b>${fmtPct(r.win)}</b>
              <span>Empate</span><b>${fmtPct(r.tie)}</b>
              <span>Simulações</span><b>${r.iterations.toLocaleString('pt-BR')}</b>
              ${cur ? `<span>Mão atual</span><b>${esc(cur.name)}</b>` : ''}
              ${board.length === 3 || board.length === 4 ? `<span>Outs (melhoram sua mão)</span><b>${outs.count}</b>` : ''}
            </div>
            <small class="muted">Monte Carlo: resultado aproximado (±1 ponto percentual). Mãos dos oponentes são aleatórias — contra ranges fortes, a equidade real é menor.</small>
          </div>`;
        app.reward({ xp: 2, silent: true });
      }, 20);
    } catch (err) {
      toast(esc(err.message), 'error');
    }
  });
}

export function destroy() { return true; }
