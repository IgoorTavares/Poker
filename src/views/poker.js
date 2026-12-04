import { app } from '../state.js';
import { $, $$, cardHTML, avatarHTML, openModal, closeModal, toast, confirmDialog } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc, fmtChips } from '../utils/format.js';
import { PokerTable } from '../core/pokerEngine.js';
import { evaluateForVariant, cardId } from '../core/pokerRules.js';
import { monteCarloEquity, computeOuts } from '../core/equityEngine.js';
import { BOT_ARCHETYPES, DIFFICULTY_LEVELS, decideBotAction, profileForSeat } from '../ai/botProfiles.js';
import { recommendDecision, recommendShortStack, gradeDecision, buildHandReport } from '../ai/aiCoach.js';
import { openReloadModal } from '../ui/reload.js';
import { SNG_BUYIN, SNG_STACK, BLIND_LEVELS, levelIndex, handsToNextLevel, prizePool, icmEquity, assignPlaces } from '../core/tournament.js';
import { openReplay, buildReplay } from './replay.js';
import { trackVsProfile } from '../services/profileStats.js';

const SB = 10, BB = 20, BUY_IN = 2000;
const BOT_NAMES = ['Vortex', 'Elena', 'Marcus', 'Kira', 'Bruno', 'Sofia', 'Diego', 'Yuki', 'Ravi', 'Nadia', 'Theo', 'Lara', 'Igor', 'Maya', 'Otto', 'Iris', 'Hugo', 'Vera'];
const SPEED = { slow: 1200, normal: 650, fast: 250 };
const STREET_PT = { preflop: 'PRÉ-FLOP', flop: 'FLOP', turn: 'TURN', river: 'RIVER', showdown: 'SHOWDOWN', idle: '' };

let ctx = null;
let rootEl = null;

const variantName = v => (v === 'omaha' ? 'Omaha Pot-Limit' : 'Texas Hold\'em No-Limit');

/* =============================== SETUP =============================== */
export function render(root, params = {}) {
  rootEl = root;
  const s = app.state;
  const variant = params.variant === 'omaha' ? 'omaha' : 'holdem';
  const defaultDiff = { beginner: 'beginner', intermediate: 'intermediate', advanced: 'advanced' }[s.profile.experience] || 'beginner';
  const difficulty = params.d && (DIFFICULTY_LEVELS[params.d] || BOT_ARCHETYPES[params.d]) ? params.d : defaultDiff;
  const seats = Math.min(9, Math.max(2, Number(params.s) || 6));
  const format = params.f === 'sng' && variant === 'holdem' ? 'sng' : 'cash';
  const bankroll = s.chips;

  root.innerHTML = `
    <div class="page-head">
      <a class="back" href="#/jogar">← Mesas</a>
      <h1>${variantName(variant)}</h1>
      <div class="variant-switch">
        <a href="#/jogar/holdem" class="${variant === 'holdem' ? 'active' : ''}">Hold'em</a>
        <a href="#/jogar/omaha" class="${variant === 'omaha' ? 'active' : ''}">Omaha</a>
      </div>
    </div>
    <div class="setup-grid">
      <form class="panel setup-form" id="pk-setup">
        <h3>Configurar a mesa</h3>
        ${variant === 'holdem' ? `<label>Formato
          <select name="format">
            <option value="cash" ${format === 'cash' ? 'selected' : ''}>Mesa de cash (blinds fixos, recompra livre)</option>
            <option value="sng" ${format === 'sng' ? 'selected' : ''}>Sit & Go (torneio com blinds subindo)</option>
          </select>
        </label>` : ''}
        <label>Jogadores
          <select name="seats">${[2, 3, 4, 5, 6, 7, 8, 9].map(n => `<option value="${n}" ${n === seats ? 'selected' : ''}>${n === 2 ? 'Heads-Up (você + 1 bot)' : `${n} jogadores (você + ${n - 1} bots)`}</option>`).join('')}</select>
        </label>
        <label>Dificuldade
          <select name="difficulty">
            <optgroup label="Níveis">
              ${Object.entries(DIFFICULTY_LEVELS).map(([k, v]) => `<option value="${k}" ${k === difficulty ? 'selected' : ''}>${v.label}</option>`).join('')}
            </optgroup>
            <optgroup label="Todos os bots com o mesmo perfil">
              ${Object.entries(BOT_ARCHETYPES).map(([k, v]) => `<option value="${k}" ${k === difficulty ? 'selected' : ''}>${v.label}</option>`).join('')}
            </optgroup>
          </select>
        </label>
        <label>Velocidade dos bots
          <select name="speed">
            <option value="slow" ${s.settings.botSpeed === 'slow' ? 'selected' : ''}>Lenta (para estudar)</option>
            <option value="normal" ${s.settings.botSpeed === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="fast" ${s.settings.botSpeed === 'fast' ? 'selected' : ''}>Rápida</option>
          </select>
        </label>
        <div class="toggles">
          <label class="check"><input type="checkbox" name="coach" ${s.settings.coach ? 'checked' : ''}/> Professor IA (análise após cada mão)</label>
          <label class="check"><input type="checkbox" name="hud" ${s.profile.experience !== 'advanced' ? 'checked' : ''}/> Telemetria matemática (equidade, pot odds, outs)</label>
          <label class="check"><input type="checkbox" name="hints" ${s.profile.experience === 'beginner' ? 'checked' : ''}/> Dicas durante a mão (modo iniciante)</label>
        </div>
        <p class="muted small" id="pk-format-info"></p>
        <button class="btn gold lg block" type="submit" id="pk-sit">Sentar à mesa</button>
        <p class="small neg hidden" id="pk-nochips">Fichas insuficientes.</p>
        <button class="btn ghost block" type="button" id="pk-reload">Recarregar fichas virtuais</button>
      </form>
      <div class="panel profiles-panel">
        <h3>Perfis de adversários</h3>
        <ul class="profile-list">
          ${Object.entries(BOT_ARCHETYPES).map(([, a]) => `<li><span class="avatar sm" style="--ring:${a.color}">${a.short}</span><div><b>${a.label}</b><small>${a.desc}</small></div></li>`).join('')}
        </ul>
        <p class="muted small">${variant === 'omaha' ? 'Omaha: 4 cartas na mão, use exatamente 2 + 3 da mesa. Aumento máximo = tamanho do pote.' : 'Hold\'em: 2 cartas na mão + 5 comunitárias. No-Limit: aposte até todas as suas fichas.'}
        <a href="#/academia/${variant === 'omaha' ? 'omaha/om-1' : 'poker/pk-3'}" class="link">Ver regras</a></p>
      </div>
    </div>`;

  const form = $('#pk-setup', root);
  const syncFormat = () => {
    const sng = form.format?.value === 'sng';
    const n = Number(form.seats.value);
    const need = sng ? SNG_BUYIN : BB * 2;
    $('#pk-format-info', root).innerHTML = sng
      ? `Buy-in <b>${fmtChips(SNG_BUYIN)}</b> da sua banca (${fmtChips(bankroll)}) · todos começam com ${fmtChips(SNG_STACK)} fichas de torneio · blinds sobem a cada 6 mãos · prêmios: ${prizePool(n).map((p, i) => `${i + 1}º ${fmtChips(p)}`).join(' · ')}.`
      : `Blinds ${SB}/${BB} · Buy-in ${fmtChips(Math.min(BUY_IN, bankroll))} fichas da sua banca (${fmtChips(bankroll)}).`;
    $('#pk-sit', root).textContent = sng ? 'Entrar no Sit & Go' : 'Sentar à mesa';
    $('#pk-sit', root).disabled = bankroll < need;
    $('#pk-nochips', root).classList.toggle('hidden', bankroll >= need);
  };
  form.format?.addEventListener('change', syncFormat);
  form.seats.addEventListener('change', syncFormat);
  syncFormat();

  $('#pk-reload', root).addEventListener('click', () => openReloadModal(() => render(root, params)));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    s.settings.botSpeed = String(f.get('speed'));
    s.settings.coach = !!f.get('coach');
    app.save();
    startSession({
      variant,
      format: f.get('format') === 'sng' ? 'sng' : 'cash',
      seats: Number(f.get('seats')),
      difficulty: String(f.get('difficulty')),
      speed: String(f.get('speed')),
      coach: !!f.get('coach'),
      hud: !!f.get('hud'),
      hints: !!f.get('hints')
    });
  });
}

/* =============================== SESSÃO =============================== */
function newBot(index, difficulty, usedNames, chips = BUY_IN) {
  const profileKey = profileForSeat(difficulty, index);
  const pool = BOT_NAMES.filter(n => !usedNames.has(n));
  const name = pool[Math.floor(Math.random() * pool.length)] || `Bot${index}`;
  usedNames.add(name);
  return { name, profileKey, chips, avatar: BOT_ARCHETYPES[profileKey].short };
}

function startSession(cfg) {
  const s = app.state;
  const sng = cfg.format === 'sng';
  const buyIn = sng ? SNG_BUYIN : Math.min(BUY_IN, s.chips);
  const stack = sng ? SNG_STACK : buyIn;
  s.chips -= buyIn;
  // No Sit & Go as fichas da mesa são de torneio: só o buy-in sai da banca (não há "tableStack" para devolver).
  s.tableStack = sng ? 0 : buyIn;
  app.save();

  const used = new Set();
  const players = [{ name: s.profile.name || 'Você', isHero: true, chips: stack }];
  for (let i = 0; i < cfg.seats - 1; i++) players.push(newBot(i, cfg.difficulty, used, stack));

  ctx = {
    cfg,
    table: new PokerTable({ variant: cfg.variant, smallBlind: SB, bigBlind: BB, players }),
    heroSeat: 0,
    timer: null,
    decisions: [],
    situation: null,
    lastReport: null,
    usedNames: used,
    sessionStart: buyIn,
    sng: sng ? { buyIn, prizes: prizePool(cfg.seats), placed: new Map(), level: 0, finished: false, entrants: cfg.seats } : null
  };
  renderTableScreen();
  nextHand();
}

/** Sit & Go: elimina quem ficou sem fichas, sobe os blinds e encerra quando o herói cai ou vence. */
function sngBetweenHands() {
  const t = ctx.table, g = ctx.sng;
  for (const { seat, place } of assignPlaces(t.players, g.placed)) {
    const p = t.players[seat];
    if (!p.isHero) toast(`${esc(p.name)} foi eliminado em <b>${place}º lugar</b>${g.prizes[place - 1] ? ` e leva ${fmtChips(g.prizes[place - 1])}` : ''}.`, 'info');
  }
  const hero = t.players[ctx.heroSeat];
  const alive = t.players.filter(p => p.chips > 0).length;
  if (hero.chips === 0) { finishSng(g.placed.get(ctx.heroSeat)); return false; }
  if (alive === 1) { g.placed.set(ctx.heroSeat, 1); finishSng(1); return false; }
  const lv = levelIndex(t.handNumber + 1);
  if (lv !== g.level) {
    g.level = lv;
    toast(`⏫ Blinds subiram: <b>${fmtChips(BLIND_LEVELS[lv][0])}/${fmtChips(BLIND_LEVELS[lv][1])}</b> (nível ${lv + 1}).`, 'gold', 3200);
  }
  [t.smallBlind, t.bigBlind] = BLIND_LEVELS[lv];
  return true;
}

function finishSng(place) {
  const g = ctx.sng, s = app.state;
  g.finished = true;
  clearTimeout(ctx.timer);
  const prize = g.prizes[place - 1] || 0;
  s.chips += prize;
  const st = s.stats.sng;
  st.played++; if (prize) st.cashes++; if (place === 1) st.wins++;
  st.net += prize - g.buyIn;
  st.best = st.best ? Math.min(st.best, place) : place;
  app.reward({ xp: 40 + (prize ? 60 : 0) + (place === 1 ? 100 : 0), metrics: {} });
  if (prize) sfx.win(); else sfx.lose();
  const t = ctx.table;
  const ranking = t.players.map((p, i) => ({ p, place: g.placed.get(i) || 1 })).sort((a, b) => a.place - b.place);
  $('#pk-result')?.classList.remove('show');
  const body = openModal({
    title: place === 1 ? '🏆 Você venceu o Sit & Go!' : `Sit & Go encerrado — ${place}º lugar`,
    closable: false,
    body: `<p>${prize ? `Prêmio de <b class="pos">${fmtChips(prize)}</b> fichas (buy-in ${fmtChips(g.buyIn)}: saldo <b class="${prize - g.buyIn >= 0 ? 'pos' : 'neg'}">${prize - g.buyIn >= 0 ? '+' : ''}${fmtChips(prize - g.buyIn)}</b>).` : `Fora da premiação. Prêmios só até o ${g.prizes.length}º lugar.`}</p>
      <table class="mini-table"><tr><th>Lugar</th><th>Jogador</th><th>Prêmio</th></tr>
        ${ranking.map(r => `<tr class="${r.p.isHero ? 'mine' : ''}"><td>${r.place}º</td><td>${esc(r.p.name)}${r.p.isHero ? '' : ` <small class="muted">${esc(BOT_ARCHETYPES[r.p.profileKey]?.label || '')}</small>`}</td><td>${g.prizes[r.place - 1] ? fmtChips(g.prizes[r.place - 1]) : '—'}</td></tr>`).join('')}
      </table>
      <p class="muted small">Revise as mãos com o replay em Estatísticas → Histórico de mãos.</p>
      <div class="modal-actions">
        <button class="btn ghost" data-leave>Sair</button>
        <button class="btn gold" data-again ${s.chips < SNG_BUYIN ? 'disabled' : ''}>Novo Sit & Go (${fmtChips(SNG_BUYIN)})</button>
      </div>`
  });
  body.querySelector('[data-leave]').addEventListener('click', () => { closeModal(); ctx = null; location.hash = '#/jogar'; });
  body.querySelector('[data-again]').addEventListener('click', () => {
    const cfg = ctx.cfg;
    closeModal();
    ctx = null;
    startSession(cfg);
  });
}

function nextHand() {
  const t = ctx.table;
  if (ctx.sng) {
    if (ctx.sng.finished || !sngBetweenHands()) return;
  } else
  // bots sem fichas saem e dão lugar a novos adversários
  t.players.forEach((p, i) => {
    if (!p.isHero && p.chips === 0) {
      ctx.usedNames.delete(p.name);
      const nb = newBot(i, ctx.cfg.difficulty, ctx.usedNames);
      toast(`${esc(p.name)} ficou sem fichas. <b>${esc(nb.name)}</b> (${BOT_ARCHETYPES[nb.profileKey].label}) sentou à mesa.`, 'info');
      Object.assign(p, { name: nb.name, profileKey: nb.profileKey, chips: nb.chips, avatar: nb.avatar });
    }
  });
  const hero = t.players[ctx.heroSeat];
  if (hero.chips === 0) { heroBusted(); return; }
  ctx.decisions = [];
  ctx.situation = null;
  ctx.lastReport = null;
  ctx.boardLen = 0;
  t.startHand();
  if (ctx.sng) t.players.forEach((p, i) => { if (ctx.sng.placed.has(i)) p.lastAction = `${ctx.sng.placed.get(i)}º lugar`; });
  ctx.replay = { steps: [], logIdx: 0 };
  snap(-1);
  if (!ctx.sng) app.state.tableStack = hero.chips;
  app.save();
  sfx.card();
  $('#pk-result').innerHTML = '';
  $('#pk-result').classList.remove('show');
  updateUI();
  loop();
}

function loop() {
  clearTimeout(ctx.timer);
  const t = ctx.table;
  if (t.handOver) { onHandEnd(); return; }
  if (t.toAct === ctx.heroSeat) { heroTurn(); return; }
  setControls(null);
  ctx.timer = setTimeout(() => {
    if (!ctx || t.handOver) return;
    const seat = t.toAct;
    const d = decideBotAction(t, seat);
    const rec = t.act(seat, d);
    rec.wasBluff = d.wasBluff;
    rec.reasoning = d.reasoning;
    snap(seat);
    playActionSound(rec.type);
    updateUI();
    loop();
  }, SPEED[ctx.cfg.speed] || 650);
}

/** Foto do estado da mesa depois de cada ação, para o replay rua a rua. */
function snap(seat, decision = -1) {
  const t = ctx.table, r = ctx.replay;
  if (!r) return;
  const text = (t.log || []).slice(r.logIdx).map(l => l.text);
  r.logIdx = (t.log || []).length;
  r.steps.push({
    s: t.street, b: t.board.length, p: t.pot(), a: seat, d: decision, t: text,
    c: t.players.map(p => p.chips), bt: t.players.map(p => p.bet), f: t.players.map(p => (p.folded ? 1 : 0)).join('')
  });
}

/** Quem colocou a aposta que o herói está enfrentando (último bet/raise da rua). */
function currentAggressor() {
  const t = ctx.table;
  for (let k = t.actions.length - 1; k >= 0; k--) {
    const a = t.actions[k];
    if (a.street !== t.street) break;
    if ((a.type === 'raise' || a.type === 'bet') && !a.isHero) return { seat: a.seat, pk: t.players[a.seat].profileKey, bluff: !!a.wasBluff };
  }
  return null;
}

/** Estado do torneio para o ICM e o painel. */
function sngInfo() {
  const t = ctx.table, g = ctx.sng;
  const stacks = t.players.map(p => p.chips + (t.handOver ? 0 : p.totalBet));
  const alive = stacks.filter(x => x > 0).length;
  const icm = icmEquity(stacks, g.prizes.slice(0, Math.max(1, Math.min(g.prizes.length, alive))));
  return { alive, bubble: alive === g.prizes.length + 1, icm, stacks };
}

function playActionSound(type) {
  if (type === 'fold') sfx.fold(); else if (type !== 'check') sfx.chip();
  if (ctx.table.board.length !== ctx.boardLen) { ctx.boardLen = ctx.table.board.length; setTimeout(() => sfx.card(), 120); }
}

/* =========================== VEZ DO JOGADOR =========================== */
function computeSituation() {
  const t = ctx.table;
  const hero = t.players[ctx.heroSeat];
  const legal = t.legalActions(ctx.heroSeat);
  const opps = t.activeInHand().length - 1;
  const iterations = t.variant === 'omaha' ? 350 : 900;
  const eq = monteCarloEquity({ variant: t.variant, hero: hero.cards, board: t.board, opponents: Math.max(1, Math.min(opps, 8)), iterations });
  const outs = computeOuts(t.variant, hero.cards, t.board).count;
  const bb = t.bigBlind;
  // Stack efetivo: o menor entre o seu e o maior adversário ainda na mão.
  const biggestOpp = Math.max(0, ...t.players.filter((p, i) => i !== ctx.heroSeat && p.inHand && !p.folded).map(p => p.chips + p.bet));
  const stackBB = Math.min(hero.chips + hero.bet, biggestOpp) / bb;
  const shortStack = t.variant === 'holdem' && t.street === 'preflop' && stackBB <= 12;
  const rec = shortStack
    ? recommendShortStack({
      cards: hero.cards, position: hero.position, stackBB, toCall: legal.toCall, pot: legal.pot,
      currentBet: t.currentBet, bigBlind: bb, bubble: !!ctx.sng && sngInfo().bubble
    })
    : recommendDecision({
      variant: t.variant, street: t.street, position: hero.position, cards: hero.cards, board: t.board,
      toCall: legal.toCall, pot: legal.pot, bigBlind: bb, currentBet: t.currentBet,
      equity: eq.equity, outs, numOpp: opps, canRaise: legal.canRaise
    });
  return { legal, equity: eq.equity, outs, opps, rec, street: t.street, pot: legal.pot, toCall: legal.toCall, position: hero.position, vs: legal.toCall > 0 ? currentAggressor() : null, stackBB };
}

function heroTurn() {
  const t = ctx.table;
  const legal = t.legalActions(ctx.heroSeat);
  setControls(legal);
  updateUI();
  ctx.situation = null;
  // cálculo após a tela atualizar
  setTimeout(() => {
    if (!ctx || t.toAct !== ctx.heroSeat || t.handOver) return;
    ctx.situation = computeSituation();
    updateHud();
    if (ctx.cfg.hints) showHint(false);
  }, 30);
}

function showHint(force = true) {
  if (!ctx?.situation) return;
  const r = ctx.situation.rec;
  const labels = { fold: 'Fold', check: 'Check', call: 'Call', raise: ctx.table.currentBet ? 'Raise' : 'Apostar' };
  const el = $('#pk-hint');
  el.innerHTML = `<b>🎓 Dica:</b> ${r.shove && r.best === 'raise' ? 'All-in' : labels[r.best]} — ${esc(r.why)}`;
  el.classList.add('show');
  if (force) sfx.tick();
}

function heroAct(type, amount) {
  const t = ctx.table;
  if (t.toAct !== ctx.heroSeat || t.handOver) return;
  const sit = ctx.situation || computeSituation();
  const rec = t.act(ctx.heroSeat, { type, amount });
  const grade = gradeDecision(sit.rec, rec.type);
  ctx.decisions.push({
    street: sit.street, position: sit.position, toCall: sit.toCall, pot: sit.pot, equity: sit.equity,
    outs: sit.outs, action: rec.type, amount: rec.amount, rec: sit.rec, grade, vs: sit.vs, stackBB: sit.stackBB
  });
  snap(ctx.heroSeat, ctx.decisions.length - 1);
  if (!ctx.sng) app.state.tableStack = t.players[ctx.heroSeat].chips;
  app.save();
  $('#pk-hint').classList.remove('show');
  playActionSound(rec.type);
  setControls(null);
  updateUI();
  loop();
}

/* ============================== FIM DA MÃO ============================== */
function onHandEnd() {
  const t = ctx.table;
  const s = app.state;
  const hero = t.players[ctx.heroSeat];
  const v = t.variant;
  setControls(null);
  updateUI(true);

  // estatísticas
  const st = s.stats[v];
  st.hands++;
  if (hero.net > 0) st.won++;
  if (t.wentToShowdown && !hero.folded) st.showdowns++;
  if (!ctx.sng) {
    // fichas de torneio não entram no saldo da banca
    st.net += hero.net;
    for (const p of t.players) {
      if (p.isHero || !p.cards.length) continue;
      const o = (s.opponents[p.profileKey] ||= { hands: 0, net: 0 });
      o.hands++; o.net += p.net;
    }
    s.tableStack = hero.chips;
  }
  trackVsProfile(s, t, ctx.heroSeat, ctx.decisions);
  snap(-1);

  // Professor IA
  const report = buildHandReport({ table: t, heroSeat: ctx.heroSeat, decisions: ctx.decisions });
  ctx.lastReport = report;
  s.coach.decisions += report.total;
  s.coach.great += report.great;
  s.coach.ok += report.ok;
  s.coach.mistakes += report.mistakes.length;
  report.mistakes.forEach(m => app.recordMistake(m));

  const heroEval = hero.folded ? null : evaluateForVariant(v, hero.cards, t.board);
  s.handHistory.unshift({
    at: Date.now(), variant: v, cards: hero.cards.map(cardId), board: t.board.map(cardId),
    position: hero.position, net: hero.net, handName: hero.folded ? 'Desistiu' : heroEval?.name || '-',
    score: report.score, log: t.log.map(l => l.text), report: report.html,
    sng: !!ctx.sng, replay: buildReplay(t, ctx.heroSeat, ctx.replay.steps, ctx.decisions)
  });
  s.handHistory = s.handHistory.slice(0, 30);
  ctx.lastReplay = s.handHistory[0];

  app.reward({
    xp: 5 + report.great * 8 + report.ok * 3,
    metrics: { pokerHands: 1, greatDecisions: report.great }
  });

  // banner de resultado
  const won = hero.net > 0;
  if (won) sfx.win(); else if (hero.net < 0 && !hero.folded) sfx.lose();
  const res = $('#pk-result');
  const lines = (t.results || []).map(r => `${esc(r.label)} ${fmtChips(r.amount)} → <b>${r.winners.map(i => esc(t.players[i].name)).join(' e ')}</b>${r.handName ? ` · ${esc(r.handName)}` : ''}${r.split ? ' (dividido)' : ''}`).join('<br/>');
  const sngOver = ctx.sng && (hero.chips === 0 || t.players.filter(p => p.chips > 0).length === 1);
  res.innerHTML = `
    <div class="res-title ${won ? 'pos' : hero.net < 0 ? 'neg' : ''}">${won ? `Você ganhou +${fmtChips(hero.net)}` : hero.net < 0 ? `${fmtChips(hero.net)}` : 'Sem alteração'}</div>
    <div class="res-lines">${lines}</div>
    ${ctx.cfg.coach && report.total ? `<div class="res-score">Nota das suas decisões: <b>${report.score}/100</b></div>` : ''}
    <div class="res-actions">
      ${ctx.cfg.coach ? '<button class="btn ghost" id="pk-report">🎓 Análise do Professor</button>' : ''}
      <button class="btn ghost" id="pk-replay">▶ Replay</button>
      <button class="btn gold" id="pk-next">${sngOver ? 'Ver resultado do torneio ➔' : 'Próxima mão ➔'}</button>
    </div>`;
  res.classList.add('show');
  $('#pk-next').addEventListener('click', nextHand);
  $('#pk-report')?.addEventListener('click', openReport);
  $('#pk-replay').addEventListener('click', () => ctx?.lastReplay && openReplay(ctx.lastReplay));
  if (ctx.cfg.coach && report.mistakes.length && s.profile.experience === 'beginner') setTimeout(() => ctx && openReport(), 900);
}

function openReport() {
  if (!ctx?.lastReport) return;
  const body = openModal({ title: '🎓 Professor Virtual — Análise da Mão', body: ctx.lastReport.html, wide: true, className: 'coach-modal' });
  wireModuleLinks(body);
}

export function wireModuleLinks(container) {
  $$('[data-goto-module]', container).forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const id = a.dataset.gotoModule;
    const track = id.startsWith('om-') ? 'omaha' : 'poker';
    closeModal();
    location.hash = `#/academia/${track}/${id}`;
  }));
}

function heroBusted() {
  const s = app.state;
  const canRebuy = s.chips >= BB * 2;
  $('#pk-result')?.classList.remove('show');
  const body = openModal({
    title: 'Você ficou sem fichas na mesa',
    closable: false,
    body: `<p>Faz parte do aprendizado. Analise as últimas mãos no histórico (Estatísticas) para entender o que aconteceu.</p>
      <div class="modal-actions">
        <button class="btn ghost" data-leave>Sair da mesa</button>
        ${canRebuy ? `<button class="btn gold" data-rebuy>Comprar ${fmtChips(Math.min(BUY_IN, s.chips))} fichas</button>` : '<button class="btn gold" data-reload>Recarregar fichas virtuais</button>'}
      </div>`
  });
  body.querySelector('[data-leave]').addEventListener('click', () => { closeModal(); leaveTable(true); });
  body.querySelector('[data-rebuy]')?.addEventListener('click', () => {
    const amt = Math.min(BUY_IN, s.chips);
    s.chips -= amt;
    ctx.table.players[ctx.heroSeat].chips = amt;
    s.tableStack = amt;
    app.save();
    closeModal();
    nextHand();
  });
  body.querySelector('[data-reload]')?.addEventListener('click', () => {
    closeModal();
    // Escolhe o valor; cancelar ou fechar volta para esta mesma janela.
    openReloadModal(() => heroBusted(), () => setTimeout(heroBusted, 0));
  });
}

function leaveTable(navigate = false) {
  if (!ctx) return;
  clearTimeout(ctx.timer);
  const s = app.state;
  const hero = ctx.table.players[ctx.heroSeat];
  if (ctx.sng) {
    // Abandonar o torneio: as fichas de torneio não voltam para a banca (o buy-in já foi pago).
    if (!ctx.sng.finished) { const st = s.stats.sng; st.played++; st.net -= ctx.sng.buyIn; }
    s.tableStack = 0;
    app.save();
    ctx = null;
    if (navigate) location.hash = '#/jogar';
    return;
  }
  s.chips += hero.chips;
  s.tableStack = 0;
  app.save();
  const diff = hero.chips - ctx.sessionStart;
  ctx = null;
  if (navigate) {
    toast(`Você saiu da mesa com ${fmtChips(hero.chips)} fichas (${diff >= 0 ? '+' : ''}${fmtChips(diff)} na sessão).`, 'info');
    location.hash = '#/jogar';
  }
}

export async function destroy() {
  if (!ctx) return true;
  const t = ctx.table;
  const hero = t.players[ctx.heroSeat];
  if (ctx.sng && !ctx.sng.finished) {
    const ok = await confirmDialog('Abandonar o Sit & Go?', `O torneio ainda está em andamento. Se sair agora, você perde o buy-in de ${fmtChips(ctx.sng.buyIn)} fichas.`, 'Abandonar');
    if (!ok) return false;
  } else if (!t.handOver && hero.inHand && !hero.folded) {
    const ok = await confirmDialog('Sair no meio da mão?', 'Você vai desistir da mão atual e perder as fichas que já apostou nela.', 'Sair da mesa');
    if (!ok) return false;
  }
  leaveTable(false);
  return true;
}

/* =============================== INTERFACE =============================== */
function renderTableScreen() {
  const c = ctx.cfg;
  rootEl.innerHTML = `
    <div class="table-bar">
      <button class="btn ghost sm" id="pk-leave" aria-label="Sair da mesa">← <span class="lbl">Sair da mesa</span></button>
      <div class="tb-info"><b>${ctx.sng ? 'Sit & Go' : variantName(c.variant)}</b><span id="pk-blinds">Blinds ${SB}/${BB}</span><span>${DIFFICULTY_LEVELS[c.difficulty]?.label || BOT_ARCHETYPES[c.difficulty]?.label}</span><span id="pk-handno"></span></div>
      <div class="tb-tools">
        <button class="btn ghost sm ${c.hud ? 'on' : ''}" id="pk-hud-toggle" title="Telemetria" aria-label="Telemetria">Σ <span class="lbl">Telemetria</span></button>
        <button class="btn ghost sm ${c.coach ? 'on' : ''}" id="pk-coach-toggle" title="Professor IA" aria-label="Professor IA">🎓 <span class="lbl">Professor</span></button>
        <button class="btn ghost sm" id="pk-log-toggle" title="Histórico da mão" aria-label="Histórico da mão">☰ <span class="lbl">Histórico</span></button>
      </div>
    </div>
    <div class="poker-layout">
      <div class="poker-main">
      <div class="poker-stage">
        <div class="poker-table ${c.variant}">
          <div class="felt">
            <div class="felt-logo">♠ CASINO ACADEMY</div>
            <div class="center">
              <div class="pot" id="pk-pot"></div>
              <div class="board" id="pk-board"></div>
              <div class="street" id="pk-street"></div>
            </div>
          </div>
          <div id="pk-seats"></div>
        </div>
        <div class="result-banner" id="pk-result"></div>
      </div>
    <div class="hud ${c.hud ? '' : 'hidden'}" id="pk-hud">
      <div><span>Sua mão</span><b id="hud-hand">—</b></div>
      <div><span>Equidade</span><b id="hud-eq" class="gold-txt">—</b></div>
      <div><span>Pot odds</span><b id="hud-po">—</b></div>
      <div><span>Outs</span><b id="hud-outs">—</b></div>
      <button class="btn ghost sm" id="pk-hint-btn">🎓 Dica</button>
    </div>
    <div class="hint-bar" id="pk-hint"></div>
      </div>
      <div class="poker-side">
    ${ctx.sng ? '<div class="sng-panel" id="pk-sng"></div>' : ''}
    <aside class="hand-log" id="pk-log"><h4>Histórico da mão</h4><ol id="pk-log-list"></ol></aside>
    <div class="action-dock" id="pk-actions">
      <button class="act fold" data-act="fold">Fold <kbd>F</kbd></button>
      <button class="act call" data-act="call">Check <kbd>C</kbd></button>
      <div class="raise-box">
        <div class="presets">
          <button data-preset="0.5">½ pote</button><button data-preset="0.75">¾ pote</button><button data-preset="1">Pote</button><button data-preset="max">Máx</button>
        </div>
        <div class="raise-row">
          <button class="step" data-step="-1" aria-label="Diminuir">−</button>
          <input type="range" id="pk-slider" step="10"/>
          <button class="step" data-step="1" aria-label="Aumentar">+</button>
        </div>
      </div>
      <button class="act raise" data-act="raise">Raise <span id="pk-raise-amt"></span> <kbd>R</kbd></button>
    </div>
      </div>
    </div>`;

  $('#pk-leave').addEventListener('click', async () => {
    if (await destroy()) location.hash = '#/jogar';
  });
  $('#pk-hud-toggle').addEventListener('click', e => { c.hud = !c.hud; e.currentTarget.classList.toggle('on', c.hud); $('#pk-hud').classList.toggle('hidden', !c.hud); });
  $('#pk-coach-toggle').addEventListener('click', e => { c.coach = !c.coach; e.currentTarget.classList.toggle('on', c.coach); app.state.settings.coach = c.coach; app.save(); });
  $('#pk-log-toggle').addEventListener('click', () => $('#pk-log').classList.toggle('open'));
  $('#pk-hint-btn').addEventListener('click', () => { if (ctx.situation) showHint(true); else toast('A dica aparece quando for a sua vez.', 'info'); });

  $$('[data-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'raise') heroAct('raise', Number($('#pk-slider').value));
    else if (a === 'call') heroAct(ctx.table.legalActions(ctx.heroSeat)?.canCheck ? 'check' : 'call');
    else heroAct('fold');
  }));
  $('#pk-slider').addEventListener('input', updateRaiseLabel);
  $$('[data-preset]').forEach(b => b.addEventListener('click', () => {
    const legal = ctx.table.legalActions(ctx.heroSeat);
    if (!legal) return;
    let target;
    if (b.dataset.preset === 'max') target = legal.maxRaiseTo;
    else target = ctx.table.currentBet + Number(b.dataset.preset) * (legal.pot + legal.toCall);
    $('#pk-slider').value = clampRaise(legal, target);
    updateRaiseLabel();
  }));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => {
    const legal = ctx.table.legalActions(ctx.heroSeat);
    if (!legal) return;
    $('#pk-slider').value = clampRaise(legal, Number($('#pk-slider').value) + Number(b.dataset.step) * ctx.table.bigBlind);
    updateRaiseLabel();
  }));
  document.addEventListener('keydown', keyHandler);
}

function keyHandler(e) {
  if (!ctx || !rootEl.isConnected) { document.removeEventListener('keydown', keyHandler); return; }
  if (e.target.matches('input[type=text], textarea, select') || document.querySelector('#modal-root .modal')) return;
  const k = e.key.toLowerCase();
  if (k === 'f') $('[data-act="fold"]')?.click();
  if (k === 'c') $('[data-act="call"]')?.click();
  if (k === 'r') $('[data-act="raise"]')?.click();
}

function clampRaise(legal, v) {
  return Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, Math.round(v / 10) * 10));
}

function updateRaiseLabel() {
  const legal = ctx?.table.legalActions(ctx.heroSeat);
  if (!legal) return;
  const v = Number($('#pk-slider').value);
  const verb = ctx.table.currentBet === 0 ? 'Apostar' : 'Raise p/';
  $('[data-act="raise"]').innerHTML = v >= legal.maxRaiseTo && legal.maxRaiseTo === ctx.table.players[ctx.heroSeat].bet + ctx.table.players[ctx.heroSeat].chips
    ? `All-in ${fmtChips(v)} <kbd>R</kbd>` : `${verb} ${fmtChips(v)} <kbd>R</kbd>`;
}

function setControls(legal) {
  const dock = $('#pk-actions');
  if (!dock) return;
  dock.classList.toggle('disabled', !legal);
  $$('button, input', dock).forEach(el => { el.disabled = !legal; });
  if (!legal) return;
  const callBtn = $('[data-act="call"]');
  callBtn.innerHTML = legal.canCheck ? 'Check <kbd>C</kbd>' : `${legal.isAllInCall ? 'All-in' : 'Call'} ${fmtChips(legal.toCall)} <kbd>C</kbd>`;
  const foldBtn = $('[data-act="fold"]');
  foldBtn.disabled = legal.canCheck; // desistir sem aposta não faz sentido; use Check
  const raiseEls = $$('[data-act="raise"], #pk-slider, [data-preset], [data-step]');
  raiseEls.forEach(el => { el.disabled = !legal.canRaise; });
  const slider = $('#pk-slider');
  slider.min = legal.minRaiseTo; slider.max = legal.maxRaiseTo;
  const def = ctx.table.currentBet === 0 ? ctx.table.currentBet + 0.6 * legal.pot : legal.minRaiseTo;
  const bb = ctx.table.bigBlind;
  slider.step = bb >= 100 ? 50 : 10;
  slider.value = clampRaise(legal, ctx.table.street === 'preflop' && ctx.table.currentBet === bb ? bb * 3 : def);
  if (legal.canRaise) updateRaiseLabel(); else $('[data-act="raise"]').innerHTML = 'Raise <kbd>R</kbd>';
}

function seatGeometry(index, n) {
  const rel = (index - ctx.heroSeat + n) % n;
  const a = (90 + (rel * 360) / n) * (Math.PI / 180);
  // Em telas estreitas os assentos laterais ficam mais para dentro, para não sair da tela.
  // As fichas de aposta e o botão do dealer também vêm para dentro, para não cobrir os assentos.
  const narrow = window.matchMedia('(max-width: 640px)').matches;
  // No celular a mesa é oval em pé (mesma geometria do simulador mobile).
  // Até 6 jogadores as posições são fixas, para nenhum assento cair na linha das cartas da mesa.
  const FIXED = {
    2: [[50, 91], [50, 9]],
    3: [[50, 91], [13, 30], [87, 30]],
    4: [[50, 91], [13, 30], [50, 9], [87, 30]],
    5: [[50, 91], [13, 66], [16, 24], [84, 24], [87, 66]],
    6: [[50, 91], [13, 66], [13, 30], [50, 9], [87, 30], [87, 66]]
  };
  if (narrow && FIXED[n]) {
    const [x, y] = FIXED[n][rel];
    if (y > 80) return { x, y, bx: 50, by: 76, dx: 69, dy: 80 };
    if (x === 50) return { x, y, bx: 50, by: y + 13, dx: 70, dy: y + 3 };
    const dir = x < 50 ? 1 : -1, v = y < 50 ? -1 : 1;
    return { x, y, bx: x + 10 * dir, by: y + 11, dx: x + 13 * dir, dy: y + 14 * v };
  }
  return {
    x: 50 + (narrow ? 37 : 47) * Math.cos(a), y: 50 + (narrow ? 41 : 44) * Math.sin(a),
    bx: 50 + (narrow ? 21 : 30) * Math.cos(a), by: 50 + (narrow ? 25 : 27) * Math.sin(a),
    dx: 50 + (narrow ? 27 : 37) * Math.cos(a + 0.28), dy: 50 + (narrow ? 31 : 33) * Math.sin(a + 0.28)
  };
}

function updateUI(final = false) {
  if (!ctx) return;
  const t = ctx.table;
  const n = t.players.length;
  $('#pk-handno').textContent = `Mão #${t.handNumber}`;
  $('#pk-blinds').textContent = `Blinds ${fmtChips(t.smallBlind)}/${fmtChips(t.bigBlind)}`;
  if (ctx.sng) drawSngPanel();
  $('#pk-pot').innerHTML = t.handOver
    ? `<span>POTE FINAL</span><b>${fmtChips((t.results || []).reduce((a, r) => a + r.amount, 0))}</b>`
    : `<span>POTE</span><b>${fmtChips(t.pot())}</b>`;
  // Controle de animação: cada carta anima uma única vez (antes, todo o board re-animava a cada ação).
  if (!ctx.anim || ctx.anim.hand !== t.handNumber) ctx.anim = { hand: t.handNumber, board: 0, holeDealt: false, revealed: new Set() };
  const anim = ctx.anim;
  const boardFrom = anim.board;
  $('#pk-board').innerHTML = Array.from({ length: 5 }, (_, i) => {
    if (!t.board[i]) return '<div class="card slot"></div>';
    const fresh = i >= boardFrom;
    return cardHTML(t.board[i], fresh ? { extra: 'deal', delay: (i - boardFrom) * 0.12 } : {});
  }).join('');
  anim.board = t.board.length;
  const dealHole = !anim.holeDealt;
  $('#pk-street').textContent = STREET_PT[t.street] || '';

  const winners = new Set((t.results || []).flatMap(r => r.winners));
  $('#pk-seats').innerHTML = t.players.map((p, i) => {
    const g = seatGeometry(i, n);
    const arch = BOT_ARCHETYPES[p.profileKey];
    const reveal = p.isHero || (final && p.showCards) || (final && !p.folded && t.wentToShowdown);
    const acting = !t.handOver && t.toAct === i;
    const rel = (i - t.buttonIndex - 1 + n) % n; // ordem de distribuição: a partir do Small Blind
    const flipNow = reveal && !p.isHero && !anim.revealed.has(i);
    if (flipNow) anim.revealed.add(i);
    const cards = p.cards.length
      ? p.cards.map((c, k) => cardHTML(c, {
          hidden: !reveal, size: p.isHero ? '' : 'sm',
          ...(dealHole ? { extra: 'deal', delay: (k * n + rel) * 0.04 } : flipNow ? { extra: 'flip', delay: k * 0.08 } : {})
        })).join('')
      : '';
    return `
      <div class="seat ${p.isHero ? 'me' : ''} ${p.folded && p.inHand ? 'folded' : ''} ${acting ? 'acting' : ''} ${final && winners.has(i) ? 'winner' : ''} ${!p.inHand ? 'out' : ''} ${t.variant}"
           style="left:${g.x}%;top:${g.y}%">
        <div class="seat-cards">${cards}</div>
        <div class="seat-plate">
          ${p.isHero ? avatarHTML(app.state.profile, 'sm') : `<span class="avatar sm" style="--ring:${arch?.color || '#888'}">${esc(arch?.short || '')}</span>`}
          <div class="sp-text">
            <b>${esc(p.name)}</b>
            <small>${fmtChips(p.chips)}${p.position ? ` · ${esc(p.position)}` : ''}</small>
          </div>
        </div>
        <div class="seat-act">${esc(p.lastAction || '')}${final && p.handEval && !p.folded ? ` · ${esc(p.handEval.name)}` : ''}</div>
        ${!p.isHero && arch ? `<span class="seat-prof" style="color:${arch.color}">${esc(arch.label)}</span>` : ''}
      </div>
      ${p.bet > 0 ? `<div class="bet-chip" style="left:${g.bx}%;top:${g.by}%"><span class="chip-ico"></span>${fmtChips(p.bet)}</div>` : ''}
      ${i === t.buttonIndex ? `<div class="dealer-btn" style="left:${g.dx}%;top:${g.dy}%">D</div>` : ''}`;
  }).join('');
  if (t.players.some(p => p.cards.length)) anim.holeDealt = true;

  $('#pk-log-list').innerHTML = (t.log || []).map(l => `<li><span>${STREET_PT[l.street] || ''}</span>${esc(l.text)}</li>`).join('');
  const ll = $('#pk-log-list'); ll.scrollTop = ll.scrollHeight;
  updateHud();
}

function drawSngPanel() {
  const el = $('#pk-sng');
  if (!el) return;
  const t = ctx.table, g = ctx.sng;
  const info = sngInfo();
  const hero = t.players[ctx.heroSeat];
  const heroStack = info.stacks[ctx.heroSeat];
  const lv = levelIndex(t.handNumber);
  const next = BLIND_LEVELS[Math.min(lv + 1, BLIND_LEVELS.length - 1)];
  const toNext = handsToNextLevel(t.handNumber);
  const bbs = heroStack / t.bigBlind;
  const total = g.prizes.reduce((a, b) => a + b, 0);
  const icm = info.icm[ctx.heroSeat] || 0;
  const chipShare = heroStack / info.stacks.reduce((a, b) => a + b, 0);
  el.innerHTML = `
    <div class="sng-row"><span>Nível ${lv + 1}</span><b>${fmtChips(t.smallBlind)}/${fmtChips(t.bigBlind)}</b><small>${lv + 1 < BLIND_LEVELS.length ? `sobe para ${fmtChips(next[0])}/${fmtChips(next[1])} em ${toNext} mão${toNext > 1 ? 's' : ''}` : 'nível máximo'}</small></div>
    <div class="sng-row"><span>Jogadores</span><b>${info.alive}/${g.entrants}</b><small>Prêmios: ${g.prizes.map((p, i) => `${i + 1}º ${fmtChips(p)}`).join(' · ')}</small></div>
    <div class="sng-row"><span>Seu stack</span><b class="${bbs <= 12 ? 'neg' : ''}">${fmtChips(heroStack)} · ${bbs.toFixed(1).replace('.', ',')} BB</b><small>${bbs <= 12 ? 'Zona de push/fold: all-in ou fold no pré-flop.' : bbs <= 20 ? 'Stack médio: abra menor e evite pagar aumentos marginais.' : 'Stack confortável.'}</small></div>
    <div class="sng-row"><span>Valor ICM</span><b class="gold-txt">${fmtChips(Math.round(icm))} <small>(${((icm / total) * 100).toFixed(1).replace('.', ',')}% do prêmio)</small></b><small>Você tem ${(chipShare * 100).toFixed(1).replace('.', ',')}% das fichas. ${Math.abs(icm / total - chipShare) < 0.005 ? 'Com stacks parecidos, fichas e prêmio andam juntos. A diferença aparece quando os stacks se separam.' : icm / total < chipShare ? 'Pelo ICM, suas fichas valem menos que a proporção delas: dobrar rende menos do que perder custa.' : 'Stack curto: em prêmio, suas fichas valem mais do que a proporção delas — cada sobrevivência conta.'}</small></div>
    ${info.bubble ? '<div class="sng-bubble">🫧 BOLHA: o próximo eliminado sai sem prêmio. Stacks médios: evite confrontos marginais; o líder pode pressionar.</div>' : ''}`;
}

function updateHud() {
  if (!ctx) return;
  const t = ctx.table;
  const hero = t.players[ctx.heroSeat];
  if (!hero.cards.length) return;
  const ev = evaluateForVariant(t.variant, hero.cards, t.board);
  $('#hud-hand').textContent = hero.folded ? 'Desistiu' : ev.name;
  const sit = ctx.situation;
  if (sit && t.toAct === ctx.heroSeat) {
    $('#hud-eq').textContent = `${String(sit.equity).replace('.', ',')}%`;
    $('#hud-eq').title = `Contra ${sit.opps} oponente(s), Monte Carlo`;
    $('#hud-po').textContent = sit.toCall > 0 ? `${sit.rec.potOdds.toFixed(1).replace('.', ',')}%` : '—';
    $('#hud-outs').textContent = t.board.length >= 3 && t.board.length < 5 ? sit.outs : '—';
  } else if (t.toAct === ctx.heroSeat) {
    $('#hud-eq').textContent = '…';
  }
}
