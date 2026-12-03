import { app } from '../state.js';
import { $, $$ } from '../ui/dom.js';
import { sfx } from '../ui/audio.js';
import { esc } from '../utils/format.js';
import { TRACKS, allModules } from '../academy/curriculum.js';
import { trackProgress } from '../services/gamification.js';

const PASS_RATIO = 2 / 3;

/** Texto com cartas (ex.: "A♠ K♦") ganha cor; o resto é escapado. */
function richText(text) {
  return esc(text).replace(/(10|[2-9AKQJ])([♠♥♦♣])/g, (m, r, s) => `<span class="ct ${s === '♥' || s === '♦' ? 'red' : ''}">${r}${s}</span>`);
}

export function render(root, params = {}) {
  const s = app.state;
  const mods = allModules(s.customModules);
  const trackId = TRACKS.some(t => t.id === params.track) ? params.track : 'poker';
  const list = mods[trackId];
  const isUnlocked = i => i === 0 || s.completedModules.includes(list[i - 1].id);
  let idx = list.findIndex(m => m.id === params.module);
  if (idx < 0) {
    idx = list.findIndex(m => !s.completedModules.includes(m.id));
    if (idx < 0) idx = 0;
  }
  if (!isUnlocked(idx)) idx = list.findIndex((m, i) => isUnlocked(i) && !s.completedModules.includes(m.id));
  if (idx < 0) idx = 0;
  const mod = list[idx];

  if (mod && !s.startedModules.includes(mod.id)) { s.startedModules.push(mod.id); app.save(); }

  root.innerHTML = `
    <div class="page-head"><h1>Academia</h1><span class="muted">Conclua o questionário de cada módulo para desbloquear o próximo.</span></div>
    <div class="academy-layout">
      <aside class="acad-side">
        <div class="track-list">
          ${TRACKS.map(t => {
            const p = trackProgress(s, t.id);
            const extra = mods[t.id].length - p.total;
            return `<a class="track ${t.id === trackId ? 'active' : ''}" href="#/academia/${t.id}">
              <span class="t-ico">${t.icon}</span>
              <span class="t-text"><b>${esc(t.title)}</b><small>${p.done}/${p.total} módulos${extra > 0 ? ` + ${extra} extra` : ''}</small>
              <span class="bar"><i style="width:${p.total ? (p.done / p.total) * 100 : 0}%"></i></span></span>
              ${s.certificates[t.id] ? '<span class="cert-mark" title="Certificado emitido">🎓</span>' : ''}
            </a>`;
          }).join('')}
        </div>
        <ol class="module-list">
          ${list.map((m, i) => {
            const done = s.completedModules.includes(m.id);
            const unlocked = isUnlocked(i);
            return `<li><a class="${i === idx ? 'active' : ''} ${unlocked ? '' : 'locked'} ${done ? 'done' : ''}" ${unlocked ? `href="#/academia/${trackId}/${m.id}"` : 'aria-disabled="true"'}>
              <span class="m-state">${done ? '✔' : unlocked ? i + 1 : '🔒'}</span>
              <span><b>${esc(m.title)}</b><small>${esc(m.level || '')}${s.moduleScores[m.id] != null ? ` · melhor nota ${s.moduleScores[m.id]}/${m.quiz.length}` : ''}</small></span>
            </a></li>`;
          }).join('')}
        </ol>
      </aside>
      <article class="lesson panel" id="lesson">${mod ? lessonHTML(trackId, mod, idx, list) : '<p>Nenhum módulo nesta trilha.</p>'}</article>
    </div>`;

  // Nas faixas horizontais (celular), centraliza a trilha e o módulo atuais sem rolar a página.
  for (const [box, sel] of [['.track-list', '.track.active'], ['.module-list', 'a.active']]) {
    const c = $(box, root), a = $(sel, root);
    if (c && a && c.scrollWidth > c.clientWidth) c.scrollLeft = a.offsetLeft - c.clientWidth / 2 + a.offsetWidth / 2;
  }

  if (!mod) return;
  $$('[data-practice]', root).forEach(b => b.addEventListener('click', () => window.dispatchEvent(new CustomEvent('ca:action', { detail: b.dataset.practice }))));
  $$('.locked', root).forEach(a => a.addEventListener('click', e => { e.preventDefault(); }));
  const form = $('#quiz-form', root);
  form.addEventListener('submit', e => { e.preventDefault(); gradeQuiz(form, trackId, mod, idx, list); });
}

function lessonHTML(trackId, m, idx, list) {
  const s = app.state;
  const done = s.completedModules.includes(m.id);
  return `
    <header class="lesson-head">
      <span class="pill gold">${esc(m.level || 'Módulo')}</span>
      <span class="muted small">Módulo ${idx + 1} de ${list.length}</span>
      <h2>${esc(m.title)}</h2>
      ${done ? '<span class="pill ok">Concluído</span>' : ''}
    </header>
    ${(m.sections || []).map(([h, p]) => `<section class="lesson-sec"><h3>${esc(h)}</h3><p>${richText(p)}</p></section>`).join('')}
    ${m.example ? `<div class="example"><span>Exemplo</span><p>${richText(m.example)}</p></div>` : ''}
    ${m.practice ? `<button class="btn ghost" data-practice="${esc(m.practice.action)}">▶ Praticar: ${esc(m.practice.label)}</button>` : ''}
    <form class="quiz" id="quiz-form">
      <h3>Questionário <small class="muted">(acerte ${Math.ceil(m.quiz.length * PASS_RATIO)} de ${m.quiz.length} para concluir · +100 XP na primeira aprovação)</small></h3>
      ${m.quiz.map((qq, qi) => `
        <fieldset class="q" data-q="${qi}">
          <legend>${qi + 1}. ${richText(qq.q)}</legend>
          ${qq.opts.map((o, oi) => `<label class="opt"><input type="radio" name="q${qi}" value="${oi}" required/><span>${richText(o)}</span></label>`).join('')}
          <div class="q-fb"></div>
        </fieldset>`).join('')}
      <div class="quiz-actions"><button class="btn gold" type="submit">Corrigir</button><span id="quiz-result"></span></div>
    </form>`;
}

function gradeQuiz(form, trackId, m, idx, list) {
  const s = app.state;
  let correct = 0;
  m.quiz.forEach((qq, qi) => {
    const fs = form.querySelector(`[data-q="${qi}"]`);
    const chosen = Number(new FormData(form).get(`q${qi}`));
    const ok = chosen === qq.ans;
    if (ok) correct++;
    fs.classList.toggle('right', ok);
    fs.classList.toggle('wrong', !ok);
    fs.querySelectorAll('.opt').forEach((l, oi) => l.classList.toggle('answer', oi === qq.ans));
    fs.querySelector('.q-fb').innerHTML = `${ok ? '✔ Correto.' : `✘ Resposta certa: <b>${richText(qq.opts[qq.ans])}</b>.`} ${qq.explain ? richText(qq.explain) : ''}`;
  });
  s.quiz.total += m.quiz.length;
  s.quiz.correct += correct;
  s.moduleScores[m.id] = Math.max(s.moduleScores[m.id] ?? 0, correct);
  const passed = correct >= Math.ceil(m.quiz.length * PASS_RATIO);
  const firstPass = passed && !s.completedModules.includes(m.id);
  if (firstPass) s.completedModules.push(m.id);
  if (correct < m.quiz.length) app.recordMistake(`quiz:${m.id}`);
  app.reward({
    xp: correct * 10 + (firstPass ? 100 : 0),
    metrics: { quizCorrect: correct, modulesDone: firstPass ? 1 : 0 }
  });
  const next = list[idx + 1];
  const res = $('#quiz-result');
  if (passed) {
    sfx.correct();
    res.innerHTML = `<b class="pos">${correct}/${m.quiz.length} — aprovado!</b> ${next ? `<a class="btn gold sm" href="#/academia/${trackId}/${next.id}">Próximo módulo →</a>` : '<span class="pos">Trilha concluída! 🎓</span>'}`;
  } else {
    sfx.wrong();
    res.innerHTML = `<b class="neg">${correct}/${m.quiz.length}</b> — releia a teoria e tente de novo. <button class="btn ghost sm" type="button" id="quiz-retry">Tentar novamente</button>`;
    $('#quiz-retry').addEventListener('click', () => { form.reset(); form.querySelectorAll('.q').forEach(f => { f.classList.remove('right', 'wrong'); f.querySelector('.q-fb').innerHTML = ''; f.querySelectorAll('.opt').forEach(l => l.classList.remove('answer')); }); res.innerHTML = ''; window.scrollTo({ top: form.offsetTop - 80, behavior: 'smooth' }); });
  }
  // atualiza a barra lateral sem perder o feedback do questionário
  const side = document.querySelector('.acad-side');
  if (side && firstPass) {
    const tmp = document.createElement('div');
    render(tmp, { track: trackId, module: m.id });
    side.replaceWith(tmp.querySelector('.acad-side'));
  }
}

export function destroy() { return true; }
