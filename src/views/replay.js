// Replay da mão: rever ação por ação, rua por rua, com a análise do Professor em cada decisão sua.
import { $, $$, cardHTML, openModal, closeModal } from '../ui/dom.js';
import { esc, fmtChips } from '../utils/format.js';
import { parseCards, cardId } from '../core/pokerRules.js';
import { BOT_ARCHETYPES } from '../ai/botProfiles.js';
import { MISTAKE_INFO } from '../ai/aiCoach.js';

const STREETS = [['preflop', 'Pré-flop'], ['flop', 'Flop'], ['turn', 'Turn'], ['river', 'River'], ['showdown', 'Fim']];
const STREET_PT = Object.fromEntries(STREETS);
const ACT_PT = { fold: 'Fold', check: 'Check', call: 'Call', raise: 'Raise', bet: 'Aposta' };
const GRADE_PT = { great: 'Ótima', ok: 'Aceitável', mistake: 'Erro' };
const n1 = x => Number(x || 0).toFixed(1).replace('.', ',');

/** Dados compactos da mão para guardar no histórico (sem HTML). */
export function buildReplay(t, heroSeat, steps, decisions) {
  return {
    v: t.variant, h: heroSeat, bb: t.bigBlind, btn: t.buttonIndex,
    pl: t.players.map(p => ({
      n: p.name, pk: p.profileKey, pos: p.position || '', c: p.cards.map(cardId), start: p.startChips ?? p.chips,
      shown: !!(p.isHero || p.showCards || (t.wentToShowdown && p.inHand && !p.folded)), in: !!p.inHand
    })),
    board: t.board.map(cardId),
    steps: steps.map(s => ({ ...s })),
    dec: decisions.map(d => ({
      st: d.street, eq: d.equity, po: d.rec.potOdds, outs: d.outs, act: d.action, amt: d.amount || 0,
      best: d.rec.best, shove: !!d.rec.shove, g: d.grade.grade, cat: d.grade.category || null, why: d.rec.why,
      call: d.toCall, pot: d.pot, vs: d.vs?.pk || null, bluff: !!d.vs?.bluff, sbb: d.stackBB
    }))
  };
}

const toCards = ids => (ids?.length ? parseCards(ids.join(' ')) : []);

export function openReplay(entry) {
  const R = entry?.replay;
  if (!R?.steps?.length) {
    openModal({ title: 'Replay indisponível', body: '<p>Esta mão foi jogada antes do replay existir. As próximas mãos já ficam gravadas.</p>' });
    return;
  }
  const board = toCards(R.board);
  const cards = R.pl.map(p => toCards(p.c));
  let i = 0, showAll = false, auto = null;
  const firstOf = st => R.steps.findIndex(s => s.s === st);

  const body = openModal({ title: `▶ Replay — ${entry.variant === 'omaha' ? 'Omaha' : 'Hold\'em'}${entry.sng ? ' · Sit & Go' : ''}`, body: '<div class="rp" id="rp"></div>', wide: true, className: 'coach-modal replay-modal', onClose: () => clearInterval(auto) });
  const root = $('#rp', body);

  const draw = () => {
    const st = R.steps[i];
    const last = i === R.steps.length - 1;
    const dec = st.d >= 0 ? R.dec[st.d] : null;
    const curStreet = st.s === 'idle' ? 'showdown' : st.s;
    root.innerHTML = `
      <div class="rp-streets">${STREETS.map(([k, l]) => {
        const at = k === 'showdown' ? R.steps.length - 1 : firstOf(k);
        return `<button class="pill ${curStreet === k || (k === 'showdown' && last) ? 'active' : ''}" data-jump="${at}" ${at < 0 ? 'disabled' : ''}>${l}</button>`;
      }).join('')}
        <label class="check rp-all"><input type="checkbox" ${showAll ? 'checked' : ''} data-all/> Mostrar cartas de todos</label>
      </div>
      <div class="rp-table">
        <div class="rp-center">
          <div class="rp-pot"><span>POTE</span><b>${fmtChips(st.p)}</b></div>
          <div class="cards-row rp-board">${Array.from({ length: 5 }, (_, k) => (k < st.b && board[k] ? cardHTML(board[k], { size: 'sm' }) : '<div class="card sm slot"></div>')).join('')}</div>
        </div>
        <ul class="rp-players">${R.pl.map((p, k) => {
          if (!p.in) return '';
          const arch = BOT_ARCHETYPES[p.pk];
          const folded = st.f?.[k] === '1';
          const reveal = k === R.h || showAll || (last && p.shown);
          return `<li class="${k === st.a ? 'acting' : ''} ${folded ? 'folded' : ''} ${k === R.h ? 'me' : ''}">
            <span class="rp-name"><b>${esc(p.n)}</b><small>${esc(p.pos)}${arch ? ` · <span style="color:${arch.color}">${esc(arch.short)}</span>` : ''}${k === R.btn ? ' · D' : ''}</small></span>
            <span class="cards-row">${cards[k].map(c => cardHTML(c, { size: 'sm', hidden: !reveal })).join('')}</span>
            <span class="rp-stack">${fmtChips(st.c[k])}${st.bt[k] ? `<small>aposta ${fmtChips(st.bt[k])}</small>` : ''}</span>
          </li>`;
        }).join('')}</ul>
      </div>
      <div class="rp-log">${(st.t || []).map(l => `<div>${esc(l)}</div>`).join('') || '<div class="muted">Início da mão: blinds postados, cartas distribuídas.</div>'}</div>
      ${dec ? `<div class="rp-coach g-${dec.g}">
        <div class="rp-coach-head">🎓 Sua decisão no ${esc(STREET_PT[dec.st] || dec.st)}: <b>${dec.act === 'raise' && dec.shove ? 'All-in' : ACT_PT[dec.act] || esc(dec.act)}${dec.amt ? ` ${fmtChips(dec.amt)}` : ''}</b> <span class="grade ${dec.g}">${GRADE_PT[dec.g] || ''}</span></div>
        <div class="math-grid">
          <span>Situação</span><b>${dec.call > 0 ? `pagar ${fmtChips(dec.call)} num pote de ${fmtChips(dec.pot)}` : `sem aposta · pote ${fmtChips(dec.pot)}`}</b>
          <span>Equidade</span><b>${n1(dec.eq)}%${dec.outs ? ` · ${dec.outs} outs` : ''}</b>
          ${dec.call > 0 ? `<span>Pot odds</span><b>${n1(dec.po)}%</b>` : ''}
          ${dec.sbb && dec.sbb <= 12 && dec.st === 'preflop' ? `<span>Stack efetivo</span><b>${n1(dec.sbb)} BB (push/fold)</b>` : ''}
          ${dec.vs ? `<span>Aposta de</span><b>${esc(BOT_ARCHETYPES[dec.vs]?.label || dec.vs)}${dec.bluff ? ' — <span class="neg">era blefe</span>' : ''}</b>` : ''}
          <span>Melhor jogada</span><b>${dec.best === 'raise' && dec.shove ? 'All-in' : ACT_PT[dec.best] || esc(dec.best)}</b>
        </div>
        <p>${esc(dec.why)}</p>
        ${dec.cat && MISTAKE_INFO[dec.cat] ? `<p class="small">Tema para revisar: <a class="link" href="#/academia/poker/${MISTAKE_INFO[dec.cat].module}" data-close-replay>${esc(MISTAKE_INFO[dec.cat].label)}</a></p>` : ''}
      </div>` : ''}
      <div class="rp-controls">
        <button class="btn ghost sm" data-go="first" aria-label="Início">⏮</button>
        <button class="btn ghost sm" data-go="prev" aria-label="Voltar">◀</button>
        <span class="rp-count">${i + 1} / ${R.steps.length}</span>
        <button class="btn ghost sm" data-go="next" aria-label="Avançar">▶</button>
        <button class="btn ghost sm" data-go="last" aria-label="Fim">⏭</button>
        <button class="btn ghost sm ${auto ? 'on' : ''}" data-go="auto">${auto ? '⏸ Pausar' : '▶▶ Automático'}</button>
        <button class="btn gold sm" data-go="dec" ${R.dec.length ? '' : 'disabled'}>Próxima decisão sua</button>
      </div>`;
    $$('[data-jump]', root).forEach(b => b.addEventListener('click', () => { i = Number(b.dataset.jump); draw(); }));
    $('[data-all]', root).addEventListener('change', e => { showAll = e.target.checked; draw(); });
    $$('[data-close-replay]', root).forEach(a => a.addEventListener('click', () => closeModal()));
    $$('[data-go]', root).forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  };

  const go = what => {
    if (what === 'first') i = 0;
    else if (what === 'prev') i = Math.max(0, i - 1);
    else if (what === 'next') i = Math.min(R.steps.length - 1, i + 1);
    else if (what === 'last') i = R.steps.length - 1;
    else if (what === 'dec') {
      const n = R.steps.findIndex((s, k) => k > i && s.d >= 0);
      i = n >= 0 ? n : R.steps.findIndex(s => s.d >= 0);
    } else if (what === 'auto') {
      if (auto) { clearInterval(auto); auto = null; } else {
        auto = setInterval(() => {
          if (!root.isConnected || i >= R.steps.length - 1) { clearInterval(auto); auto = null; if (root.isConnected) draw(); return; }
          i++; draw();
        }, 1100);
      }
    }
    draw();
  };

  root.tabIndex = -1;
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go('next'); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go('prev'); }
  });
  draw();
  root.focus();
}
