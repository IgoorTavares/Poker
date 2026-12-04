import { app } from '../state.js';
import { $$, openModal } from '../ui/dom.js';
import { esc, fmtChips, fmtDuration, todayKey, fmtPct } from '../utils/format.js';
import { MISTAKE_INFO } from '../ai/aiCoach.js';
import { TRAINERS } from '../training/trainers.js';
import { TRACKS, findModule } from '../academy/curriculum.js';
import { trackProgress, levelInfo } from '../services/gamification.js';
import { wireModuleLinks } from './poker.js';
import { openReplay } from './replay.js';
import { profileInsights, vsPct } from '../services/profileStats.js';
import { BOT_ARCHETYPES } from '../ai/botProfiles.js';

function mistakeLabel(key, s) {
  if (MISTAKE_INFO[key]) return { label: `Mesa: ${MISTAKE_INFO[key].label}`, href: `#/academia/poker/${MISTAKE_INFO[key].module}`, action: 'Revisar módulo' };
  if (key.startsWith('quiz:')) {
    const f = findModule(key.slice(5), s.customModules);
    return { label: `Questionário: ${f ? f.module.title : key.slice(5)}`, href: f ? `#/academia/${f.track}/${f.module.id}` : '#/academia', action: 'Refazer' };
  }
  if (key.startsWith('train:')) {
    const t = TRAINERS.find(x => x.id === key.slice(6));
    return { label: `Treino: ${t ? t.title : key}`, href: `#/treinamento/${key.slice(6)}`, action: 'Praticar' };
  }
  if (key === 'vp:hold') return { label: 'Video Poker: cartas seguradas fora da estratégia', href: '#/academia/videopoker/vp-3', action: 'Revisar estratégia' };
  return { label: key, href: '#/academia', action: 'Estudar' };
}

export function render(root) {
  const s = app.state;
  const st = s.stats;
  const pokerHands = st.holdem.hands + st.omaha.hands;
  const games = pokerHands + st.blackjack.rounds + st.roulette.spins + st.baccarat.rounds + st.videopoker.hands + st.craps.rolls;
  const trainAcc = s.training.total ? Math.round((s.training.correct / s.training.total) * 100) : null;
  const quizAcc = s.quiz.total ? Math.round((s.quiz.correct / s.quiz.total) * 100) : null;
  const decAcc = s.coach.decisions ? Math.round(((s.coach.great + s.coach.ok * 0.6) / s.coach.decisions) * 100) : null;
  const started = new Set([...s.startedModules, ...s.completedModules]).size;
  const tracksDone = TRACKS.filter(t => trackProgress(s, t.id).complete).length;
  const lv = levelInfo(s.xp);

  // XP dos últimos 14 dias
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return todayKey(d); });
  const maxXp = Math.max(10, ...days.map(d => s.xpLog[d] || 0));

  const vsRows = Object.entries(s.vsProfile || {}).filter(([pk, v]) => BOT_ARCHETYPES[pk] && v.hands).sort((a, b) => b[1].hands - a[1].hands);
  const insights = profileInsights(s.vsProfile);
  const mistakes = Object.entries(s.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const weakest = TRAINERS.map(t => ({ t, k: s.training.byKind[t.id] })).filter(x => x.k?.total >= 3)
    .sort((a, b) => a.k.correct / a.k.total - b.k.correct / b.k.total)[0];

  const recs = [];
  if (mistakes.length) { const m = mistakeLabel(mistakes[0][0], s); recs.push(`Seu erro mais frequente: <b>${esc(m.label)}</b>. <a class="link" href="${m.href}">${m.action} →</a>`); }
  if (weakest && weakest.k.correct / weakest.k.total < 0.7) recs.push(`Ponto a melhorar no treino: <b>${esc(weakest.t.title)}</b> (${Math.round((weakest.k.correct / weakest.k.total) * 100)}% de acerto). <a class="link" href="#/treinamento/${weakest.t.id}">Praticar →</a>`);
  if (!s.completedModules.length) recs.push('Comece pela Academia: <a class="link" href="#/academia/poker/pk-1">Módulo 1 — Introdução ao Poker →</a>');
  if (decAcc != null && decAcc >= 80 && s.coach.decisions >= 30) recs.push('Suas decisões na mesa estão consistentes. Experimente a dificuldade <a class="link" href="#/jogar/holdem?d=advanced">Avançado</a>.');
  if (!recs.length) recs.push('Jogue algumas mãos e faça exercícios para gerar seu diagnóstico personalizado.');

  const winRate = x => (x.hands ? `${Math.round((x.won / x.hands) * 100)}%` : '—');
  const rtp = x => (x.wagered ? fmtPct((x.returned / x.wagered) * 100) : '—');

  root.innerHTML = `
    <div class="page-head"><h1>Estatísticas</h1><span class="muted">Nível ${lv.level} · ${esc(lv.title)} · ${fmtChips(s.xp)} XP no total</span></div>
    <div class="kpi-grid">
      <div class="kpi"><span>Jogos realizados</span><b>${fmtChips(games)}</b><small>${fmtChips(pokerHands)} mãos de poker</small></div>
      <div class="kpi"><span>Qualidade das decisões</span><b class="gold-txt">${decAcc != null ? `${decAcc}%` : '—'}</b><small>${s.coach.great} ótimas · ${s.coach.mistakes} erros (Professor IA)</small></div>
      <div class="kpi"><span>Acerto nos exercícios</span><b>${trainAcc != null ? `${trainAcc}%` : '—'}</b><small>${s.training.correct}/${s.training.total} no treino · quiz ${quizAcc != null ? `${quizAcc}%` : '—'}</small></div>
      <div class="kpi"><span>Cursos</span><b>${s.completedModules.length}</b><small>módulos concluídos · ${started} iniciados · ${tracksDone} trilha(s) completa(s)</small></div>
      <div class="kpi"><span>Tempo de aprendizado</span><b>${fmtDuration(s.learningMs)}</b><small>Academia + Treinamento</small></div>
    </div>

    <div class="two-col">
      <div class="panel">
        <h3>Diagnóstico e recomendações</h3>
        <ul class="recs">${recs.map(r => `<li>${r}</li>`).join('')}</ul>
        <h4>Erros mais frequentes</h4>
        ${mistakes.length ? `<ul class="mistakes">${mistakes.map(([k, n]) => { const m = mistakeLabel(k, s); return `<li><span>${esc(m.label)}</span><b>${n}×</b><a class="link" href="${m.href}">${m.action}</a></li>`; }).join('')}</ul>` : '<p class="muted">Nenhum erro registrado ainda.</p>'}
      </div>
      <div class="panel">
        <h3>XP nos últimos 14 dias</h3>
        <div class="bars">${days.map(d => `<div class="b" title="${d}: ${s.xpLog[d] || 0} XP"><i style="height:${((s.xpLog[d] || 0) / maxXp) * 100}%"></i><small>${d.slice(8)}</small></div>`).join('')}</div>
        <h4>Acerto por tipo de treino</h4>
        <ul class="hbars">${TRAINERS.map(t => { const k = s.training.byKind[t.id]; const p = k?.total ? (k.correct / k.total) * 100 : 0; return `<li><span>${esc(t.title)}</span><span class="bar"><i style="width:${p}%"></i></span><b>${k?.total ? `${Math.round(p)}%` : '—'}</b></li>`; }).join('')}</ul>
      </div>
    </div>

    <div class="panel">
      <h3>Desempenho por modalidade</h3>
      <div class="table-scroll"><table class="data-table">
        <thead><tr><th>Modalidade</th><th>Jogos</th><th>Vitórias</th><th>Saldo de fichas</th><th>Indicador educacional</th></tr></thead>
        <tbody>
          <tr><td>Texas Hold'em</td><td>${st.holdem.hands}</td><td>${winRate(st.holdem)}</td><td class="${st.holdem.net >= 0 ? 'pos' : 'neg'}">${fmtChips(st.holdem.net)}</td><td>${st.holdem.showdowns} showdowns</td></tr>
          <tr><td>Omaha</td><td>${st.omaha.hands}</td><td>${winRate(st.omaha)}</td><td class="${st.omaha.net >= 0 ? 'pos' : 'neg'}">${fmtChips(st.omaha.net)}</td><td>${st.omaha.showdowns} showdowns</td></tr>
          <tr><td>Blackjack</td><td>${st.blackjack.rounds}</td><td>${st.blackjack.rounds ? `${Math.round((st.blackjack.won / st.blackjack.rounds) * 100)}%` : '—'}</td><td class="${st.blackjack.net >= 0 ? 'pos' : 'neg'}">${fmtChips(st.blackjack.net)}</td><td>Estratégia básica: ${st.blackjack.decisions ? `${Math.round((st.blackjack.correct / st.blackjack.decisions) * 100)}%` : '—'}</td></tr>
          <tr><td>Roleta</td><td>${st.roulette.spins}</td><td>—</td><td class="${st.roulette.returned - st.roulette.wagered >= 0 ? 'pos' : 'neg'}">${fmtChips(st.roulette.returned - st.roulette.wagered)}</td><td>Retorno obtido ${rtp(st.roulette)} (teórico 97,3% europeia)</td></tr>
          <tr><td>Baccarat</td><td>${st.baccarat.rounds}</td><td>—</td><td class="${st.baccarat.returned - st.baccarat.wagered >= 0 ? 'pos' : 'neg'}">${fmtChips(st.baccarat.returned - st.baccarat.wagered)}</td><td>Retorno obtido ${rtp(st.baccarat)} (teórico 98,9% Banker)</td></tr>
          <tr><td>Video Poker</td><td>${st.videopoker.hands}</td><td>—</td><td class="${st.videopoker.returned - st.videopoker.wagered >= 0 ? 'pos' : 'neg'}">${fmtChips(st.videopoker.returned - st.videopoker.wagered)}</td><td>Jogada perfeita: ${st.videopoker.decisions ? `${Math.round((st.videopoker.correct / st.videopoker.decisions) * 100)}%` : '—'} · retorno ${rtp(st.videopoker)} (teórico 99,54%)</td></tr>
          <tr><td>Sit & Go</td><td>${st.sng.played}</td><td>${st.sng.played ? `${st.sng.wins} vitórias · ${Math.round((st.sng.cashes / st.sng.played) * 100)}% no prêmio` : '—'}</td><td class="${st.sng.net >= 0 ? 'pos' : 'neg'}">${fmtChips(st.sng.net)}</td><td>${st.sng.best ? `Melhor colocação: ${st.sng.best}º lugar` : 'Treine push/fold e ICM na prática'}</td></tr>
          <tr><td>Craps</td><td>${st.craps.rolls}</td><td>—</td><td class="${st.craps.returned - st.craps.wagered >= 0 ? 'pos' : 'neg'}">${fmtChips(st.craps.returned - st.craps.wagered)}</td><td>Retorno obtido ${rtp(st.craps)} (teórico 98,6% Pass Line; 100% nas Odds)</td></tr>
        </tbody></table></div>
      <p class="muted small">Saldo de fichas mede sorte e habilidade juntas; para avaliar sua evolução, priorize a qualidade das decisões e o acerto nos exercícios.</p>
    </div>

    <div class="panel">
      <h3>Você contra cada perfil de bot</h3>
      ${vsRows.length ? `
        ${insights.length ? `<ul class="vs-insights">${insights.slice(0, 5).map(x => `<li class="${x.tone}"><span>${x.text}</span>${x.href ? `<a class="link" href="${x.href}">${esc(x.action)} →</a>` : ''}</li>`).join('')}</ul>` : '<p class="muted small">Ainda sem padrão claro de erro — os diagnósticos aparecem depois de algumas decisões contra cada perfil (mínimo de 4 casos).</p>'}
        <div class="table-scroll"><table class="data-table">
          <thead><tr><th>Perfil</th><th>Mãos juntos</th><th>Apostas enfrentadas</th><th>Fold</th><th>Fold contra blefe</th><th>Call → venceu no showdown</th><th>Erros (Professor)</th></tr></thead>
          <tbody>${vsRows.map(([pk, v]) => { const a = BOT_ARCHETYPES[pk]; return `<tr>
            <td><span style="color:${a.color}">●</span> ${esc(a.label)} (${esc(a.short)})</td><td>${v.hands}</td><td>${v.faced}</td>
            <td>${v.faced ? `${vsPct(v.folds, v.faced)}%` : '—'}</td>
            <td class="${v.folds >= 4 && v.foldsToBluff / v.folds >= 0.3 ? 'neg' : ''}">${v.folds ? `${v.foldsToBluff}/${v.folds}` : '—'}</td>
            <td class="${v.callsShown >= 4 && v.callsWon / v.callsShown < 0.45 ? 'neg' : ''}">${v.callsShown ? `${v.callsWon}/${v.callsShown}` : '—'}</td>
            <td>${v.decisions ? `${v.mistakes}/${v.decisions}` : '—'}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="muted small">“Fold contra blefe” usa a informação real do bot (ele sabe quando blefou). “Call → venceu” conta as vezes em que você pagou a aposta dele e a mão foi ao showdown.</p>`
        : '<p class="muted">Jogue algumas mãos na mesa de Hold\'em ou Omaha para ver como você se sai contra cada perfil.</p>'}
    </div>

    <div class="panel">
      <h3>Histórico de mãos de poker</h3>
      ${s.handHistory.length ? `<div class="table-scroll"><table class="data-table hist">
        <thead><tr><th>Data</th><th>Jogo</th><th>Cartas</th><th>Mesa</th><th>Posição</th><th>Resultado</th><th>Nota</th><th></th></tr></thead>
        <tbody>${s.handHistory.map((h, i) => `<tr>
          <td>${new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
          <td>${h.variant === 'omaha' ? 'Omaha' : 'Hold\'em'}</td>
          <td>${esc(h.cards.join(' '))}</td><td>${esc(h.board.join(' ') || '—')}</td><td>${esc(h.position)}</td>
          <td class="${h.net > 0 ? 'pos' : h.net < 0 ? 'neg' : ''}">${h.net > 0 ? '+' : ''}${fmtChips(h.net)}<small>${esc(h.handName)}</small></td>
          <td>${h.score}</td>
          <td><span class="hist-btns"><button class="btn gold sm" data-replay="${i}" ${h.replay ? '' : 'disabled title="Mão anterior ao replay"'}>▶ Replay</button><button class="btn ghost sm" data-hand="${i}">Análise</button></span></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nenhuma mão jogada ainda. <a class="link" href="#/jogar/holdem">Ir para a mesa →</a></p>'}
    </div>`;
  $$('[data-replay]', root).forEach(b => b.addEventListener('click', () => openReplay(s.handHistory[Number(b.dataset.replay)])));

  // Rótulo de cada célula = título da coluna (no celular a tabela vira cartões; ver .data-table no CSS).
  $$('.data-table', root).forEach(tb => {
    const heads = $$('thead th', tb).map(th => th.textContent.trim());
    $$('tbody tr', tb).forEach(tr => [...tr.children].forEach((td, i) => { if (heads[i]) td.dataset.label = heads[i]; }));
  });

  $$('[data-hand]', root).forEach(b => b.addEventListener('click', () => {
    const h = s.handHistory[Number(b.dataset.hand)];
    const body = openModal({
      title: `Mão de ${new Date(h.at).toLocaleString('pt-BR')}`, wide: true, className: 'coach-modal',
      body: `${h.report || ''}<div class="cd-block"><h4>Histórico de ações</h4><ol class="log-list">${h.log.map(l => `<li>${esc(l)}</li>`).join('')}</ol></div>`
    });
    wireModuleLinks(body);
  }));
}

export function destroy() { return true; }
