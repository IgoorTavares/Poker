import { app } from '../state.js';
import { esc, fmtChips } from '../utils/format.js';
import { dailyChallenges, WEEKLY_GOAL_XP } from '../services/gamification.js';
import { TRACKS, CURRICULUM } from '../academy/curriculum.js';
import { BOT_ARCHETYPES } from '../ai/botProfiles.js';

const GAMES = [
  { id: 'holdem', name: 'Texas Hold\'em', sub: 'No-Limit · 2 a 9 jogadores', tag: 'Principal', art: 'holdem', href: '#/jogar/holdem' },
  { id: 'omaha', name: 'Omaha', sub: 'Pot-Limit · 4 cartas', tag: 'Poker', art: 'omaha', href: '#/jogar/omaha' },
  { id: 'blackjack', name: 'Blackjack', sub: 'Estratégia básica ao vivo', tag: '21', art: 'blackjack', href: '#/jogar/blackjack' },
  { id: 'roulette', name: 'Roleta', sub: 'Europeia e Americana', tag: 'EV', art: 'roulette', href: '#/jogar/roleta' },
  { id: 'baccarat', name: 'Baccarat', sub: 'Punto Banco · 8 baralhos', tag: 'Banca', art: 'baccarat', href: '#/jogar/baccarat' },
  { id: 'videopoker', name: 'Video Poker', sub: 'Jacks or Better 9/6 · 99,54%', tag: 'Novo', art: 'videopoker', href: '#/jogar/videopoker' },
  { id: 'craps', name: 'Craps', sub: 'Dados · Pass Line e Odds', tag: 'Novo', art: 'craps', href: '#/jogar/craps' }
];

function gameArt(kind) {
  switch (kind) {
    case 'holdem': return `<div class="art-cards"><span class="mini-card">A<i>♠</i></span><span class="mini-card red">K<i>♥</i></span></div>`;
    case 'omaha': return `<div class="art-cards four"><span class="mini-card">A<i>♣</i></span><span class="mini-card red">A<i>♦</i></span><span class="mini-card">K<i>♣</i></span><span class="mini-card red">Q<i>♦</i></span></div>`;
    case 'blackjack': return `<div class="art-cards"><span class="mini-card">A<i>♠</i></span><span class="mini-card red">J<i>♥</i></span><b class="art-badge">21</b></div>`;
    case 'roulette': return `<div class="art-wheel"><span></span></div>`;
    case 'baccarat': return `<div class="art-cards"><span class="mini-card red">9<i>♦</i></span><span class="mini-card">K<i>♠</i></span><b class="art-badge">9</b></div>`;
    case 'videopoker': return `<div class="art-cards four"><span class="mini-card">10<i>♠</i></span><span class="mini-card">J<i>♠</i></span><span class="mini-card">Q<i>♠</i></span><span class="mini-card">K<i>♠</i></span><b class="art-badge">A♠</b></div>`;
    case 'craps': {
      const die = on => `<span class="die">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i class="${on.includes(i) ? 'on' : ''}"></i>`).join('')}</span>`;
      return `<div class="art-dice">${die([1, 3, 5, 7, 9])}${die([1, 9])}</div>`;
    }
    default: return '';
  }
}

function nextLesson(s) {
  for (const t of TRACKS) {
    const mods = CURRICULUM[t.id];
    const m = mods.find(x => !s.completedModules.includes(x.id));
    if (m && (t.id === 'poker' || s.completedModules.some(id => mods.some(x => x.id === id)))) return { track: t, module: m };
  }
  return null;
}

export function render(root) {
  const s = app.state;
  const name = s.profile.name || 'Jogador';
  const next = nextLesson(s);
  const challenges = dailyChallenges();
  const doneToday = s.daily.date ? s.daily.done : [];

  const opponents = Object.entries(BOT_ARCHETYPES).map(([key, a]) => {
    const rec = s.opponents[key] || { hands: 0, net: 0 };
    return `<div class="rival">
      <span class="avatar sm" style="--ring:${a.color}">${a.short}</span>
      <span><b>${esc(a.label)}</b><small>${rec.hands ? `${rec.hands} mãos · saldo do bot <span class="${rec.net > 0 ? 'neg' : 'pos'}">${rec.net >= 0 ? '+' : ''}${fmtChips(rec.net)}</span>` : 'ainda não enfrentado'}</small></span>
    </div>`;
  }).join('');

  root.innerHTML = `
    <section class="hero">
      <a class="hero-side left" href="#/academia"><span>ACADEMIA</span><i></i></a>
      <div class="hero-center">
        <div class="hero-kicker">APRENDA · JOGUE · EVOLUA</div>
        <h1 class="hero-title"><span class="ht-white">APRENDA</span> <span class="ht-amp">&amp;</span> <span class="ht-gold">JOGUE</span></h1>
        <p class="hero-sub">Olá, <b>${esc(name)}</b>. Pratique contra adversários de IA com perfis reais, receba a análise do Professor IA a cada mão e evolua do iniciante ao GTO.</p>
        <div class="hero-cta">
          <a class="btn gold lg" href="#/jogar/holdem">Sentar na mesa</a>
          <a class="btn ghost lg" href="${next ? `#/academia/${next.track.id}/${next.module.id}` : '#/academia'}">${next ? `Continuar: ${esc(next.module.title)}` : 'Abrir a Academia'}</a>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="h-card back-c"><span>♠</span></div>
          <div class="h-card front-c"><span class="hc-corner">A<br/>♠</span><span class="hc-pip">♠</span></div>
          <div class="h-chip"><span>♠</span></div>
        </div>
      </div>
      <a class="hero-side right" href="#/jogar/holdem"><i></i><span>JOGAR</span></a>
    </section>

    <section class="section">
      <div class="section-head"><h2>Mesas</h2><span class="muted">Fichas virtuais sem valor monetário</span></div>
      <div class="games-grid">
        ${GAMES.map(g => `
          <a class="game-tile ${g.id === 'holdem' ? 'featured' : ''}" href="${g.href}">
            <span class="gt-tag">${g.tag}</span>
            <div class="gt-art">${gameArt(g.art)}</div>
            <div class="gt-info"><h3>${g.name}</h3><small>${g.sub}</small></div>
          </a>`).join('')}
      </div>
    </section>

    <section class="section two-col">
      <div class="panel">
        <div class="section-head"><h3>Desafios de hoje</h3><a href="#/perfil" class="link">Ver perfil</a></div>
        <ul class="challenge-list">
          ${challenges.map(c => {
            const p = Math.min(c.target, s.daily.date ? (s.daily.progress[c.id] || 0) : 0);
            const done = doneToday.includes(c.id);
            return `<li class="${done ? 'done' : ''}"><span>${done ? '✔' : '◇'} ${esc(c.label)}</span><span class="ch-meta">${p}/${c.target} · +${c.xp} XP</span><span class="bar"><i style="width:${(p / c.target) * 100}%"></i></span></li>`;
          }).join('')}
        </ul>
        <div class="weekly"><span>Meta semanal</span><span class="bar"><i style="width:${Math.min(100, (s.weekly.xp / WEEKLY_GOAL_XP) * 100)}%"></i></span><small>${fmtChips(s.weekly.xp)} / ${fmtChips(WEEKLY_GOAL_XP)} XP</small></div>
      </div>
      <div class="panel features">
        <div class="feature"><span class="f-ico">⚖</span><div><b>Distribuição justa</b><small>Embaralhamento Fisher–Yates com gerador criptográfico. Regras testadas automaticamente.</small></div></div>
        <div class="feature"><span class="f-ico">🎓</span><div><b>Professor IA</b><small>Equidade por Monte Carlo e pot odds em cada decisão, sem números inventados.</small></div></div>
        <div class="feature"><span class="f-ico">♛</span><div><b>Do básico ao GTO</b><small>${TRACKS.length} trilhas, questionários e certificados de conclusão.</small></div></div>
      </div>
    </section>

    <section class="rivals-strip">
      <span class="rs-title">Seus adversários de IA</span>
      <div class="rivals">${opponents}</div>
    </section>`;
}
