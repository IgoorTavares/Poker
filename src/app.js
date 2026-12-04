import { app } from './state.js';
import { $, $$, openModal, closeModal, toast, avatarHTML } from './ui/dom.js';
import { sfx } from './ui/audio.js';
import { esc, fmtChips } from './utils/format.js';
import { levelInfo } from './services/gamification.js';

import * as lobby from './views/lobby.js';
import * as poker from './views/poker.js';
import * as blackjack from './views/blackjack.js';
import * as roulette from './views/roulette.js';
import * as baccarat from './views/baccarat.js';
import * as videopoker from './views/videopoker.js';
import * as craps from './views/craps.js';
import * as academy from './views/academy.js';
import * as training from './views/training.js';
import * as stats from './views/stats.js';
import * as profile from './views/profile.js';
import * as admin from './views/admin.js';

/* ---------------- Rotas ---------------- */
const ROUTES = [
  { re: /^\/jogar\/(holdem|omaha)$/, view: poker, nav: 'jogar', params: m => ({ variant: m[1] }) },
  { re: /^\/jogar\/blackjack$/, view: blackjack, nav: 'jogar' },
  { re: /^\/jogar\/roleta$/, view: roulette, nav: 'jogar' },
  { re: /^\/jogar\/baccarat$/, view: baccarat, nav: 'jogar' },
  { re: /^\/jogar\/videopoker$/, view: videopoker, nav: 'jogar' },
  { re: /^\/jogar\/craps$/, view: craps, nav: 'jogar' },
  { re: /^\/(jogar)?$/, view: lobby, nav: 'jogar' },
  { re: /^\/academia(?:\/([\w-]+))?(?:\/([\w-]+))?$/, view: academy, nav: 'academia', params: m => ({ track: m[1], module: m[2] }), learning: true },
  { re: /^\/treinamento(?:\/([\w-]+))?$/, view: training, nav: 'treinamento', params: m => ({ kind: m[1] }), learning: true },
  { re: /^\/estatisticas$/, view: stats, nav: 'estatisticas' },
  { re: /^\/perfil$/, view: profile, nav: 'perfil' },
  { re: /^\/admin$/, view: admin, nav: 'perfil' }
];

let current = null;
let currentRoute = null;
let learningSince = null;

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(query)) };
}

function flushLearningTime() {
  if (learningSince) {
    app.state.learningMs += Date.now() - learningSince;
    learningSince = null;
    app.save();
  }
}

let routing = false;
async function route() {
  if (routing) return;
  routing = true;
  try { await doRoute(); } finally { routing = false; }
}

async function doRoute() {
  const { path, query } = parseHash();
  const r = ROUTES.find(x => x.re.test(path)) || ROUTES.find(x => x.view === lobby);
  const m = path.match(r.re) || [];
  if (current?.destroy) {
    const ok = await current.destroy();
    if (ok === false) { history.replaceState(null, '', `#${currentRoute}`); return; }
  }
  flushLearningTime();
  if (r.learning) learningSince = Date.now();
  current = r.view;
  currentRoute = path + (Object.keys(query).length ? `?${new URLSearchParams(query)}` : '');
  $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === r.nav));
  const root = $('#view');
  root.innerHTML = '';
  root.className = `view view-${r.nav}`;
  window.scrollTo(0, 0);
  try {
    r.view.render(root, { ...(r.params ? r.params(m) : {}), ...query });
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="panel error-panel"><h2>Algo deu errado</h2><p>${esc(e.message)}</p><a class="btn gold" href="#/jogar">Voltar ao início</a></div>`;
  }
}

/** Ações dos botões de “praticar” (ex.: 'play:holdem:beginner:9', 'train:potodds'). */
export function runAction(action) {
  const [kind, a, b, c, f] = action.split(':');
  if (kind === 'play') {
    const map = { holdem: 'holdem', omaha: 'omaha', blackjack: 'blackjack', roulette: 'roleta', baccarat: 'baccarat', videopoker: 'videopoker', craps: 'craps' };
    const q = new URLSearchParams();
    if (b) q.set('d', b);
    if (c) q.set('s', c);
    if (f) q.set('f', f); // formato: 'sng' = Sit & Go
    location.hash = `#/jogar/${map[a]}${q.toString() ? `?${q}` : ''}`;
  } else if (kind === 'train') {
    location.hash = `#/treinamento/${a}`;
  }
}
window.addEventListener('ca:action', e => runAction(e.detail));

/* ---------------- Cabeçalho ---------------- */
function renderHeader() {
  const s = app.state;
  const lv = levelInfo(s.xp);
  $('#hdr-user').innerHTML = `
    ${avatarHTML(s.profile, 'sm')}
    <span class="hu-text"><b>${esc(s.profile.name || 'Jogador')}</b><small>Nv ${lv.level} · ${esc(lv.title)}</small></span>`;
  // Atualiza a barra existente (recriar o HTML impedia a transição da largura).
  const xp = $('#hdr-xp');
  if (!xp.querySelector('.xp-bar i')) xp.innerHTML = '<span class="xp-bar"><i style="width:0%"></i></span><small></small>';
  const bar = xp.querySelector('.xp-bar i');
  if (lv.level !== renderHeader.level) { // subiu de nível: recomeça do zero sem animar para trás
    bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = '';
    renderHeader.level = lv.level;
  }
  bar.style.width = `${lv.pct.toFixed(1)}%`;
  xp.querySelector('small').textContent = `${fmtChips(lv.into)} / ${fmtChips(lv.need)} XP`;
  $('#hdr-chips').innerHTML = `<span class="chip-ico"></span><b>${fmtChips(s.chips + s.tableStack)}</b>`;
}

/* ---------------- Configurações visuais ---------------- */
export function applySettings() {
  const st = app.state.settings;
  document.documentElement.classList.toggle('reduce-motion', !!st.reduceMotion);
  document.documentElement.classList.toggle('large-text', !!st.largeText);
  document.documentElement.classList.toggle('high-contrast', !!st.highContrast);
  sfx.enabled = !!st.sound;
  scheduleReminder();
}

/* ---------------- Uso responsável ---------------- */
let reminderTimer = null;
const sessionStart = Date.now();
function scheduleReminder() {
  clearInterval(reminderTimer);
  const min = Number(app.state.settings.sessionReminderMin) || 0;
  if (!min) return;
  reminderTimer = setInterval(() => {
    const elapsed = Math.round((Date.now() - sessionStart) / 60000);
    openModal({
      title: 'Hora de uma pausa?',
      body: `<p>Você está usando o Casino Academy há <b>${elapsed} minutos</b>.</p>
             <p class="muted">Pausas ajudam a fixar o aprendizado. Lembre-se: aqui as fichas são virtuais e não têm valor em dinheiro.</p>
             <div class="modal-actions"><button class="btn gold" data-close-ok>Continuar</button></div>`
    }).querySelector('[data-close-ok]').addEventListener('click', closeModal);
  }, min * 60000);
}

/* ---------------- Boas-vindas / verificação de idade ---------------- */
const AVATARS = ['♠', '♥', '♦', '♣', '♛', '♜', '★', '✦', '◆', '⚜'];
function onboarding() {
  const s = app.state;
  const body = openModal({
    title: 'Bem-vindo ao Casino Academy',
    closable: false,
    className: 'onboarding',
    body: `
      <form class="form" id="ob-form">
        <p class="muted">Plataforma <b>educacional e recreativa</b>. Fichas virtuais, sem valor monetário, sem depósitos, saques ou prêmios.</p>
        <label>Como quer ser chamado?<input name="name" maxlength="24" required value="${esc(s.profile.name)}" placeholder="Seu nome ou apelido"/></label>
        <div class="field"><span>Escolha um avatar</span><div class="avatar-pick">${AVATARS.map((a, i) => `<label><input type="radio" name="avatar" value="${a}" ${(s.profile.avatar || '♠') === a || (!s.profile.avatar && i === 0) ? 'checked' : ''}/><span>${a}</span></label>`).join('')}</div></div>
        <div class="field"><span>Qual a sua experiência?</span>
          <div class="seg">
            <label><input type="radio" name="exp" value="beginner" checked/><span>Iniciante<small>Quero aprender as regras</small></span></label>
            <label><input type="radio" name="exp" value="intermediate"/><span>Intermediário<small>Conheço as regras</small></span></label>
            <label><input type="radio" name="exp" value="advanced"/><span>Avançado<small>Quero ir direto à mesa</small></span></label>
          </div>
        </div>
        <label class="check"><input type="checkbox" name="age" required/> Confirmo que tenho <b>18 anos ou mais</b>.</label>
        <div class="modal-actions"><button class="btn gold lg" type="submit">Começar</button></div>
      </form>`
  });
  body.querySelector('#ob-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!f.get('age')) { toast('É necessário ter 18 anos ou mais.', 'error'); return; }
    s.profile.name = String(f.get('name')).trim().slice(0, 24) || 'Jogador';
    s.profile.avatar = String(f.get('avatar') || '♠');
    s.profile.experience = String(f.get('exp'));
    s.profile.ageConfirmed = true;
    app.save();
    closeModal();
    const exp = s.profile.experience;
    toast(`Bem-vindo, <b>${esc(s.profile.name)}</b>! Você recebeu <b>5.000</b> fichas virtuais.`, 'gold', 5000);
    location.hash = exp === 'beginner' ? '#/academia/poker/pk-1' : exp === 'advanced' ? '#/jogar/holdem?d=advanced' : '#/jogar';
  });
}

/* ---------------- Bloqueio de cópia e de zoom ---------------- */
// Campos de formulário (nome, cartas da calculadora, admin) continuam aceitando copiar e colar.
const isField = el => !!el?.closest?.('input, textarea, select, [contenteditable="true"]');
['copy', 'cut', 'paste'].forEach(ev => document.addEventListener(ev, e => { if (!isField(e.target)) e.preventDefault(); }));
document.addEventListener('selectstart', e => { if (!isField(e.target)) e.preventDefault(); });
document.addEventListener('dragstart', e => { if (!isField(e.target)) e.preventDefault(); });
// iOS Safari ignora user-scalable=no: bloqueia o gesto de pinça.
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
// O zoom por toque duplo é bloqueado no CSS (touch-action: manipulation), sem cancelar toques rápidos em botões.
// Desktop: Ctrl/⌘ + roda do mouse e Ctrl/⌘ + (+ − 0).
document.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) e.preventDefault();
});

/* ---------------- Inicialização ---------------- */
app.onChange(renderHeader);
renderHeader();
applySettings();
window.addEventListener('hashchange', route);
window.addEventListener('beforeunload', flushLearningTime);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushLearningTime();
  else if (current === academy || current === training) learningSince = Date.now();
});
route();
if (!app.state.profile.ageConfirmed) onboarding();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
