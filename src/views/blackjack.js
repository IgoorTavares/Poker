import { app } from '../state.js';
import { $, $$, cardHTML, toast, motionOff } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc, fmtChips } from '../utils/format.js';
import { BlackjackGame, bjHandInfo, BJ_RULES } from '../core/casinoRules.js';

const BETS = [25, 50, 100, 250, 500];
const ACTION_PT = { H: 'Hit', S: 'Stand', D: 'Double', P: 'Split' };
const OUTCOME_PT = { blackjack: 'Blackjack! (3:2)', win: 'Vitória', push: 'Empate (push)', lose: 'Derrota', bust: 'Estourou' };

let game = null;
let mode = 'beginner';
let bet = 100;
let session = { rounds: 0, decisions: 0, correct: 0 };
let shown = { dealer: 0, hands: [], hole: false }; // cartas já animadas na tela

export function render(root) {
  game ||= new BlackjackGame();
  mode = { beginner: 'beginner', intermediate: 'intermediate', advanced: 'advanced' }[app.state.profile.experience] || 'beginner';
  session = { rounds: 0, decisions: 0, correct: 0 };

  root.innerHTML = `
    <div class="page-head">
      <a class="back" href="#/jogar">← Mesas</a>
      <h1>Blackjack</h1>
      <div class="variant-switch" id="bj-mode">
        <button data-mode="beginner">Iniciante</button>
        <button data-mode="intermediate">Intermediário</button>
        <button data-mode="advanced">Avançado</button>
      </div>
    </div>
    <div class="casino-layout">
      <div class="casino-table bj-table">
        <div class="bj-rules">BLACKJACK PAGA 3:2 · DEALER PARA EM SOFT 17 · ${BJ_RULES.decks} BARALHOS</div>
        <div class="bj-zone dealer">
          <div class="zone-label">DEALER <b id="bj-dscore"></b></div>
          <div class="cards-row" id="bj-dealer"></div>
        </div>
        <div class="bj-feedback" id="bj-feedback">Escolha o valor da aposta e distribua.</div>
        <div class="bj-hands" id="bj-hands"></div>
        <div class="bj-controls">
          <div class="bet-picker" id="bj-bets">
            ${BETS.map(b => `<button class="chip-btn ${b === bet ? 'active' : ''}" data-bet="${b}"><span>${b}</span></button>`).join('')}
          </div>
          <div class="bj-actions">
            <button class="btn gold lg" id="bj-deal">Distribuir</button>
            <button class="act call" data-a="H">Hit</button>
            <button class="act call" data-a="S">Stand</button>
            <button class="act raise" data-a="D">Double</button>
            <button class="act raise" data-a="P">Split</button>
          </div>
        </div>
      </div>
      <aside class="panel side-info">
        <h3>Treinador de Estratégia Básica</h3>
        <p class="muted small" id="bj-mode-desc"></p>
        <div class="advice" id="bj-advice"></div>
        <div class="kpis small-kpis">
          <div><span>Rodadas</span><b id="bj-s-rounds">0</b></div>
          <div><span>Acerto na estratégia</span><b id="bj-s-acc">—</b></div>
          <div><span>Cartas no sapato</span><b id="bj-shoe"></b></div>
        </div>
        <p class="muted small">Seguindo a estratégia básica, a vantagem da casa com estas regras fica em torno de <b>0,5%</b>. Sem ela, costuma passar de 2%. Nenhuma estratégia elimina a vantagem da casa.</p>
        <a class="link" href="#/academia/blackjack/bj-3">Estudar a estratégia básica →</a>
      </aside>
    </div>`;

  $$('[data-mode]', root).forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; refresh(); }));
  $$('[data-bet]', root).forEach(b => b.addEventListener('click', () => {
    if (game.phase === 'player') return;
    bet = Number(b.dataset.bet);
    $$('[data-bet]', root).forEach(x => x.classList.toggle('active', x === b));
  }));
  $('#bj-deal', root).addEventListener('click', deal);
  $$('[data-a]', root).forEach(b => b.addEventListener('click', () => act(b.dataset.a)));
  if (game.phase === 'player') game.phase = 'idle'; // rodada interrompida ao sair da tela
  refresh();
}

function deal() {
  const s = app.state;
  if (s.chips < bet) { toast('Fichas insuficientes para esta aposta. Recarregue no Perfil.', 'error'); return; }
  app.chips(-bet);
  shown = { dealer: 0, hands: [], hole: false };
  const result = game.start(bet);
  if (game.reshuffled) toast('Sapato novo embaralhado.', 'info', 2000);
  sfx.card();
  $('#bj-feedback').innerHTML = '';
  if (result) finish(result); else refresh();
}

function act(a) {
  if (game.phase !== 'player') return;
  const opts = game.options();
  if (a === 'D' && !opts.canDouble) return;
  if (a === 'P' && !opts.canSplit) return;
  if ((a === 'D' || a === 'P') && app.state.chips < game.hand.bet) { toast('Fichas insuficientes para dobrar/dividir.', 'error'); return; }
  const adv = game.advice();
  let out;
  if (a === 'H') out = game.hit();
  else if (a === 'S') out = game.stand();
  else if (a === 'D') { app.chips(-game.hand.bet); out = game.double(); }
  else { app.chips(-game.hand.bet); out = game.split(); }
  sfx.card();

  session.decisions++;
  const st = app.state.stats.blackjack;
  st.decisions++;
  if (out.ok) { session.correct++; st.correct++; app.reward({ xp: 3, metrics: { bjCorrect: 1 }, silent: true }); }
  else app.save();

  const fb = out.ok
    ? `<span class="pos">✔ ${ACTION_PT[a]} — de acordo com a estratégia básica.</span>`
    : `<span class="neg">✘ Você escolheu ${ACTION_PT[a]}; a estratégia básica indica <b>${ACTION_PT[adv.action]}</b>.</span> <small>${esc(adv.reason)}</small>`;
  if (mode !== 'advanced' || !out.ok) $('#bj-feedback').innerHTML = fb;
  if (!out.ok && mode !== 'advanced') sfx.wrong();
  if (out.result) finish(out.result); else refresh();
}

function finish(r) {
  const s = app.state;
  app.chips(r.totalReturn);
  const net = r.totalReturn - r.totalBet;
  const st = s.stats.blackjack;
  st.rounds++; st.net += net;
  if (net > 0) st.won++; else if (net < 0) st.lost++; else st.push++;
  session.rounds++;
  app.reward({ xp: 2, silent: true });
  const parts = r.hands.map((h, i) => `${r.hands.length > 1 ? `Mão ${i + 1}: ` : ''}<b>${OUTCOME_PT[h.outcome]}</b> (${h.total})`).join(' · ');
  const missed = r.hands.flatMap(h => h.decisions).filter(d => !d.ok).length;
  $('#bj-feedback').innerHTML = `${parts} — Dealer ${r.dealerBlackjack ? 'Blackjack' : r.dealerBusted ? `estourou (${r.dealerTotal})` : r.dealerTotal}.
    <b class="${net > 0 ? 'pos' : net < 0 ? 'neg' : ''}">${net > 0 ? '+' : ''}${fmtChips(net)}</b>
    ${mode === 'advanced' && missed ? `<br/><small class="neg">${missed} decisão(ões) fora da estratégia básica nesta rodada.</small>` : ''}`;
  // O resultado só aparece depois que as cartas do dealer terminam de chegar (sem "spoiler").
  const wait = (document.getElementById('bj-hands') ? refresh() : 0) + 0.4;
  const fb = $('#bj-feedback');
  if (fb) { fb.style.animation = 'none'; void fb.offsetWidth; fb.style.animation = `fade .3s ease ${wait.toFixed(2)}s both`; }
  setTimeout(() => { if (net > 0) sfx.win(); else if (net < 0) sfx.lose(); }, motionOff() ? 0 : wait * 1000);
}

function refresh() {
  if (!document.getElementById('bj-hands')) return;
  const inRound = game.phase === 'player';
  const showDealer = game.phase === 'done';
  $$('#bj-mode [data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  $('#bj-mode-desc').textContent = {
    beginner: 'Iniciante: a jogada recomendada aparece antes de você decidir, com a explicação.',
    intermediate: 'Intermediário: a recomendação fica escondida; você recebe a correção após cada decisão.',
    advanced: 'Avançado: sem dicas. Só os erros são apontados.'
  }[mode];

  // Só as cartas novas animam. Na distribuição inicial a ordem é jogador, dealer, jogador, dealer.
  const initial = shown.dealer === 0 && game.dealer?.length === 2;
  let extraDelay = 0;
  if (game.dealer?.length) {
    $('#bj-dealer').innerHTML = game.dealer.map((c, i) => {
      const hidden = !showDealer && i === 1;
      let anim = {};
      if (i >= shown.dealer) anim = { extra: 'deal', delay: initial ? 0.15 + i * 0.3 : (i - shown.dealer + 1) * 0.35 };
      else if (i === 1 && showDealer && !shown.hole) anim = { extra: 'flip' };
      if (anim.delay) extraDelay = Math.max(extraDelay, anim.delay);
      return cardHTML(c, { hidden, ...anim });
    }).join('');
    shown.dealer = game.dealer.length;
    shown.hole = showDealer;
    $('#bj-dscore').textContent = showDealer ? bjHandInfo(game.dealer).total : bjHandInfo([game.dealer[0]]).total;
  } else { $('#bj-dealer').innerHTML = '<div class="card slot"></div><div class="card slot"></div>'; $('#bj-dscore').textContent = ''; }

  $('#bj-hands').innerHTML = game.hands?.length ? game.hands.map((h, i) => {
    const info = bjHandInfo(h.cards, h.fromSplit);
    const res = game.result?.hands[i];
    return `<div class="bj-hand ${inRound && i === game.active ? 'active' : ''} ${res ? res.outcome : ''}">
      <div class="cards-row">${h.cards.map((c, k) => {
        const seen = shown.hands[i] ?? 0;
        return cardHTML(c, k >= seen ? { extra: 'deal', delay: initial ? k * 0.3 : 0 } : {});
      }).join('')}</div>
      <div class="zone-label">${info.soft && info.total < 21 ? 'Soft ' : ''}${info.total}${info.blackjack ? ' · BLACKJACK' : ''} · aposta ${fmtChips(h.bet)}${res ? ` · ${OUTCOME_PT[res.outcome]}` : ''}</div>
    </div>`;
  }).join('') : '<div class="bj-hand"><div class="cards-row"><div class="card slot"></div><div class="card slot"></div></div></div>';
  shown.hands = (game.hands || []).map(h => h.cards.length);

  const opts = game.options();
  $('#bj-deal').classList.toggle('hidden', inRound);
  $$('[data-a]').forEach(b => {
    b.classList.toggle('hidden', !inRound);
    if (b.dataset.a === 'D') b.disabled = !opts?.canDouble;
    if (b.dataset.a === 'P') b.disabled = !opts?.canSplit;
  });
  $$('[data-bet]').forEach(b => { b.disabled = inRound; });

  const adv = inRound ? game.advice() : null;
  $('#bj-advice').innerHTML = adv && mode === 'beginner'
    ? `<div class="advice-box"><span>Recomendação</span><b>${esc(adv.label)}</b><small>${esc(adv.reason)}</small></div>`
    : adv && mode === 'intermediate' ? '<div class="advice-box muted">Decida e veja a correção.</div>' : '';
  $('#bj-s-rounds').textContent = session.rounds;
  $('#bj-s-acc').textContent = session.decisions ? `${Math.round((session.correct / session.decisions) * 100)}%` : '—';
  $('#bj-shoe').textContent = game.shoe.length;
  return extraDelay;
}

export function destroy() {
  // uma rodada em andamento ao sair conta como Stand em todas as mãos restantes
  if (game?.phase === 'player') {
    while (game.phase === 'player') { const r = game.stand().result; if (r) { finish(r); break; } }
  }
  return true;
}
