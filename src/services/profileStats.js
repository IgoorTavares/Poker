// Estatísticas das suas decisões contra cada perfil de bot ("você paga demais contra o NIT").
import { BOT_ARCHETYPES } from '../ai/botProfiles.js';
import { MISTAKE_INFO } from '../ai/aiCoach.js';

const blank = () => ({ hands: 0, faced: 0, folds: 0, foldsToBluff: 0, calls: 0, raises: 0, callsShown: 0, callsWon: 0, bluffsCaught: 0, decisions: 0, mistakes: 0, cats: {} });

/**
 * Atualiza s.vsProfile no fim de cada mão.
 * decisions: decisões do herói; cada uma pode ter `vs` = { seat, pk, bluff } (quem fez a aposta enfrentada).
 */
export function trackVsProfile(s, table, heroSeat, decisions) {
  const vp = (s.vsProfile ||= {});
  const hero = table.players[heroSeat];
  for (const p of table.players) {
    if (p.isHero || !p.cards.length || !p.profileKey) continue;
    (vp[p.profileKey] ||= blank()).hands++;
  }
  const shownOnce = new Set();
  for (const d of decisions) {
    if (!d.vs?.pk) continue;
    const v = (vp[d.vs.pk] ||= blank());
    v.faced++; v.decisions++;
    if (d.action === 'fold') { v.folds++; if (d.vs.bluff) v.foldsToBluff++; }
    else if (d.action === 'call') {
      v.calls++;
      if (d.vs.bluff) v.bluffsCaught++;
      const villain = table.players[d.vs.seat];
      const key = `${d.vs.pk}:${d.vs.seat}`;
      if (table.wentToShowdown && !hero.folded && villain && !villain.folded && !shownOnce.has(key)) {
        shownOnce.add(key);
        v.callsShown++;
        if (hero.net > 0) v.callsWon++;
      }
    } else if (d.action === 'raise' || d.action === 'bet') v.raises++;
    if (d.grade?.grade === 'mistake') {
      v.mistakes++;
      if (d.grade.category) v.cats[d.grade.category] = (v.cats[d.grade.category] || 0) + 1;
    }
  }
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/** Frases de diagnóstico, da mais importante para a menos. Só fala com amostra mínima. */
export function profileInsights(vp = {}) {
  const out = [];
  for (const [pk, v] of Object.entries(vp)) {
    const a = BOT_ARCHETYPES[pk];
    if (!a) continue;
    const name = `${a.label} (${a.short})`;
    if (v.callsShown >= 4 && v.callsWon / v.callsShown < 0.45) {
      out.push({ pk, tone: 'neg', weight: v.callsShown - v.callsWon, text: `Você <b>paga demais contra ${name}</b>: pagou a aposta dele e foi ao showdown ${v.callsShown} vezes, e ganhou só ${v.callsWon} (${pct(v.callsWon, v.callsShown)}%). Quando esse perfil aposta, o range dele é mais forte do que parece.`, href: '#/treinamento/callworth', action: 'Treinar: vale a pena pagar?' });
    }
    if (v.folds >= 4 && v.foldsToBluff / v.folds >= 0.3) {
      out.push({ pk, tone: 'neg', weight: v.foldsToBluff, text: `Você <b>desiste demais contra ${name}</b>: em ${v.foldsToBluff} dos seus ${v.folds} folds ele estava blefando (${pct(v.foldsToBluff, v.folds)}%). Contra esse perfil, pague mais com mãos de valor médio.`, href: '#/treinamento/bluff', action: 'Treinar: identificar blefes' });
    }
    if (v.faced >= 8 && v.folds / v.faced < 0.15 && pk === 'conservative') {
      out.push({ pk, tone: 'neg', weight: 2, text: `Contra ${name} você quase nunca desiste (${pct(v.folds, v.faced)}% de folds diante de aposta). Esse perfil raramente blefa.`, href: '#/treinamento/callworth', action: 'Treinar' });
    }
    if (v.mistakes >= 3) {
      const top = Object.entries(v.cats).sort((x, y) => y[1] - x[1])[0];
      const info = top && MISTAKE_INFO[top[0]];
      out.push({ pk, tone: 'neg', weight: v.mistakes / 2, text: `Contra ${name}, o Professor marcou <b>${v.mistakes} erros</b> em ${v.decisions} decisões${info ? `, principalmente: ${info.label.toLowerCase()}` : ''}.`, href: info ? `#/academia/poker/${info.module}` : '#/academia', action: 'Revisar módulo' });
    }
    if (v.bluffsCaught >= 2) {
      out.push({ pk, tone: 'pos', weight: 0, text: `Bom trabalho: você já pegou <b>${v.bluffsCaught} blefes</b> de ${name}.`, href: null });
    }
  }
  return out.sort((x, y) => (x.tone === y.tone ? y.weight - x.weight : x.tone === 'neg' ? -1 : 1));
}

export { pct as vsPct };
