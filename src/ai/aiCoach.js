import { chenScore, startingHandLabel, cardId } from '../core/pokerRules.js';
import { BOT_ARCHETYPES, describeLikelyRange, positionGroup } from './botProfiles.js';
import { esc, fmtChips } from '../utils/format.js';
import { pushThreshold, callThreshold } from '../core/ranges.js';

/**
 * Professor Virtual. Todas as probabilidades vêm do motor matemático (Monte Carlo + contagem exata de outs);
 * nada é inventado. A recomendação usa regras didáticas claras para que o aluno entenda o porquê.
 */

const n1 = x => Number(x).toFixed(1).replace('.', ',');
const STREET_PT = { preflop: 'Pré-flop', flop: 'Flop', turn: 'Turn', river: 'River' };
const ACTION_PT = { fold: 'Fold', check: 'Check', call: 'Call', raise: 'Raise', bet: 'Aposta', allin: 'All-in' };

export const MISTAKE_INFO = {
  preflop_loose:     { label: 'Entrar com mãos fracas no pré-flop', module: 'pk-6' },
  preflop_tight:     { label: 'Desistir de mãos boas no pré-flop', module: 'pk-6' },
  position:          { label: 'Ignorar a posição na mesa', module: 'pk-5' },
  call_without_odds: { label: 'Pagar sem pot odds', module: 'pk-8' },
  overfold:          { label: 'Desistir com equidade suficiente', module: 'pk-9' },
  missed_value:      { label: 'Não apostar mãos fortes por valor', module: 'pk-7' },
  over_aggressive:   { label: 'Agressividade sem equidade', module: 'pk-11' },
  pushfold_tight:    { label: 'Desistir demais com stack curto (push/fold)', module: 'pk-13' },
  pushfold_loose:    { label: 'All-in ou call com mão fraca no stack curto', module: 'pk-13' },
  pushfold_passive:  { label: 'Limp ou raise pequeno com stack curto (o certo é all-in)', module: 'pk-13' }
};

/**
 * Stack curto (≤ 12 BB) no pré-flop do Hold'em: estratégia push/fold.
 * ctx: { cards, position, stackBB, toCall, pot, currentBet, bigBlind, bubble }
 */
export function recommendShortStack(ctx) {
  const { cards, position, stackBB, toCall, pot, currentBet, bigBlind, bubble } = ctx;
  const potOdds = toCall > 0 ? (toCall / (pot + toCall)) * 100 : 0;
  const chen = chenScore(cards[0], cards[1]);
  const label = startingHandLabel(cards[0], cards[1]);
  const bb = Math.max(1, Math.round(stackBB));
  const icmTxt = bubble ? ' Estamos na bolha: pelo ICM, perder o stack custa mais do que dobrá-lo rende — aperte um pouco.' : '';
  if (currentBet <= bigBlind) {
    const th = pushThreshold(stackBB, position, { bubble });
    if (toCall === 0) {
      return chen >= th
        ? { best: 'raise', acceptable: ['check'], shove: true, why: `${label} (Chen ${chen}) com ${bb} BB: vá all-in — o pote tem limps que você ganha sem showdown muitas vezes.${icmTxt}`, potOdds, wrongPassive: 'pushfold_passive' }
        : { best: 'check', acceptable: [], why: `${label} (Chen ${chen}) com ${bb} BB: veja o flop de graça.`, potOdds, wrongPlay: 'pushfold_loose' };
    }
    if (chen >= th) return { best: 'raise', acceptable: [], shove: true, why: `Push/fold com ${bb} BB: ${label} (Chen ${chen}) está no range de all-in do ${position} (mínimo ${th}). Com stack curto, raise e desistir desperdiça fichas — o all-in ganha os blinds quando todos desistem e ainda tem equidade quando é pago.${icmTxt}`, potOdds, wrongFold: 'pushfold_tight', wrongPassive: 'pushfold_passive' };
    return { best: 'fold', acceptable: [], why: `Push/fold com ${bb} BB: ${label} (Chen ${chen}) está abaixo do range de all-in do ${position} (mínimo ${th}). Espere uma mão melhor ou uma posição mais tardia.${icmTxt}`, potOdds, wrongPlay: 'pushfold_loose' };
  }
  const th = callThreshold(stackBB, { isBB: position === 'BB', bubble });
  if (chen >= th) return { best: 'raise', acceptable: ['call'], shove: true, why: `Diante de um aumento, com ${bb} BB e ${label} (Chen ${chen} ≥ ${th}): all-in. Pagar e desistir depois desperdiça o seu stack.${icmTxt}`, potOdds, wrongFold: 'pushfold_tight' };
  return { best: 'fold', acceptable: [], why: `Para pagar um all-in/aumento com ${bb} BB é preciso Chen ≥ ${th}${position === 'BB' ? '' : ' (fora do Big Blind é mais apertado)'}; ${label} tem ${chen}. Quem paga só ganha no showdown.${icmTxt}`, potOdds, wrongPlay: 'pushfold_loose' };
}

/** Chen mínimo para abrir com raise quando todos desistiram antes (régua didática simplificada). */
export const OPEN_THRESHOLD = { early: 9, middle: 8, late: 6, blinds: 7 };

/**
 * ctx: { variant, street, position, cards, board, toCall, pot, bigBlind, currentBet, equity, outs, numOpp, canRaise }
 * Retorna { best, acceptable: [...], why, category (se errar) }
 */
export function recommendDecision(ctx) {
  const { variant, street, position, cards, toCall, pot, bigBlind, currentBet, equity, outs, numOpp } = ctx;
  const potOdds = toCall > 0 ? (toCall / (pot + toCall)) * 100 : 0;
  const group = positionGroup(position);
  const fair = 100 / (numOpp + 1);

  if (street === 'preflop' && variant !== 'omaha') {
    const chen = chenScore(cards[0], cards[1]);
    const label = startingHandLabel(cards[0], cards[1]);
    const raised = currentBet > bigBlind;
    if (!raised) {
      if (toCall === 0) {
        return chen >= 9
          ? { best: 'raise', acceptable: ['check'], why: `${label} (Chen ${chen}) é forte: aumente no Big Blind para construir o pote.`, potOdds }
          : { best: 'check', acceptable: ['raise'], why: `${label} (Chen ${chen}): veja o flop de graça com a opção do Big Blind.`, potOdds };
      }
      const th = OPEN_THRESHOLD[group];
      if (chen >= th) return { best: 'raise', acceptable: ['call'], why: `${label} (Chen ${chen}) está no range de abertura para ${position} (mínimo ${th}). Abra com raise em vez de limp para tomar a iniciativa.`, potOdds, wrongFold: 'preflop_tight' };
      if (position === 'SB' && chen >= th - 2) return { best: 'call', acceptable: ['fold', 'raise'], why: `${label} no Small Blind: completar custa pouco, mas você jogará fora de posição.`, potOdds };
      return { best: 'fold', acceptable: [], why: `${label} (Chen ${chen}) está abaixo do range de ${position} (mínimo ${th}). ${group === 'early' ? 'Em posição inicial, muitos jogadores ainda agem depois de você.' : ''}`, potOdds, wrongPlay: group === 'early' ? 'position' : 'preflop_loose' };
    }
    const raiseBB = currentBet / bigBlind;
    const extra = raiseBB > 8 ? 2 : raiseBB > 4 ? 1 : 0;
    if (chen >= 12 + extra) return { best: 'raise', acceptable: ['call'], why: `${label} (Chen ${chen}) é premium: dê 3-bet por valor.`, potOdds, wrongFold: 'preflop_tight' };
    const callTh = (position === 'BB' ? 7 : group === 'late' ? 8 : 9) + extra;
    if (chen >= callTh) return { best: 'call', acceptable: ['raise', 'fold'], why: `${label} (Chen ${chen}) aguenta pagar um aumento de ${raiseBB.toFixed(1)} BB${position === 'BB' ? ' — o Big Blind já investiu e recebe preço melhor' : ''}.`, potOdds };
    return { best: 'fold', acceptable: [], why: `${label} (Chen ${chen}) é fraca demais para pagar ${raiseBB.toFixed(1)} BB (seria preciso Chen ≥ ${callTh}). Mãos fracas contra aumento ficam dominadas.`, potOdds, wrongPlay: 'preflop_loose' };
  }

  if (street === 'preflop') {
    // Omaha pré-flop: compara com a parte justa do pote
    if (toCall === 0) return { best: equity >= fair * 1.2 ? 'raise' : 'check', acceptable: ['check', 'raise'], why: `Sua equidade (${n1(equity)}%) contra ${numOpp} oponente(s) vs. parte justa de ${fair.toFixed(0)}%.`, potOdds };
    if (equity >= fair * 1.3) return { best: 'raise', acceptable: ['call'], why: `Equidade ${n1(equity)}% bem acima da parte justa (${fair.toFixed(0)}%): mão forte de Omaha.`, potOdds, wrongFold: 'preflop_tight' };
    if (equity >= potOdds) return { best: 'call', acceptable: ['raise', 'fold'], why: `Equidade ${n1(equity)}% ≥ pot odds ${n1(potOdds)}%.`, potOdds };
    return { best: 'fold', acceptable: [], why: `Equidade ${n1(equity)}% < pot odds ${n1(potOdds)}%. No Omaha as mãos correm juntas; desconectadas perdem valor.`, potOdds, wrongPlay: 'preflop_loose' };
  }

  // ---------- pós-flop ----------
  const valueLine = numOpp > 1 ? 50 : 62;
  if (toCall === 0) {
    if (equity >= valueLine) return { best: 'raise', acceptable: ['check'], why: `Equidade de ${n1(equity)}% contra ${numOpp} oponente(s): aposte por valor — mãos piores ainda pagam.`, potOdds, wrongPassive: 'missed_value' };
    if (equity < 25 && numOpp === 1) return { best: 'check', acceptable: ['raise'], why: `Equidade baixa (${n1(equity)}%). Check é o padrão; um blefe ocasional é aceitável se o board favorecer seu range.`, potOdds };
    return { best: 'check', acceptable: [], why: `Equidade média (${n1(equity)}%): controle o pote com check.`, potOdds, wrongPlay: 'over_aggressive' };
  }
  if (equity >= Math.max(potOdds + 25, 70)) return { best: 'raise', acceptable: ['call'], why: `Equidade ${n1(equity)}% muito acima das pot odds (${n1(potOdds)}%): aumente por valor.`, potOdds, wrongFold: 'overfold' };
  if (equity >= potOdds) return { best: 'call', acceptable: ['raise'], why: `Equidade ${n1(equity)}% ≥ pot odds ${n1(potOdds)}%: o call é lucrativo (+EV) no longo prazo.`, potOdds, wrongFold: 'overfold' };
  if (outs >= 8 && street !== 'river' && equity >= potOdds - 8) {
    return { best: 'call', acceptable: ['fold'], why: `Equidade ${n1(equity)}% um pouco abaixo das pot odds (${n1(potOdds)}%), mas com ${outs} outs as implied odds (o que você ganha depois se acertar) podem compensar.`, potOdds };
  }
  return { best: 'fold', acceptable: [], why: `Equidade ${n1(equity)}% < pot odds ${n1(potOdds)}%: pagar perde fichas no longo prazo.${outs ? ` Seus ${outs} outs não bastam.` : ''}`, potOdds, wrongPlay: 'call_without_odds' };
}

export function gradeDecision(rec, actionType) {
  const a = actionType === 'bet' ? 'raise' : actionType;
  if (a === rec.best) return { grade: 'great', label: 'Ótima', category: null };
  if (rec.acceptable.includes(a)) return { grade: 'ok', label: 'Aceitável', category: null };
  let category = null;
  if (a === 'fold') category = rec.wrongFold || 'overfold';
  else if (rec.best === 'raise' && (a === 'check' || a === 'call')) category = rec.wrongPassive || 'missed_value';
  else if (a === 'raise') category = rec.wrongPlay === 'call_without_odds' ? 'over_aggressive' : (rec.wrongPlay || 'over_aggressive');
  else category = rec.wrongPlay || 'call_without_odds';
  return { grade: 'mistake', label: 'Erro', category };
}

const cardsTxt = cards => cards.map(c => `<span class="ct ${c.isRed ? 'red' : ''}">${esc(cardId(c))}</span>`).join(' ');

/**
 * Relatório pós-mão.
 * decisions: [{ street, position, toCall, pot, equity, potOdds, outs, action, amount, rec, grade }]
 */
export function buildHandReport({ table, heroSeat, decisions }) {
  const hero = table.players[heroSeat];
  const net = hero.net ?? 0;
  const great = decisions.filter(d => d.grade.grade === 'great').length;
  const ok = decisions.filter(d => d.grade.grade === 'ok').length;
  const mistakes = decisions.filter(d => d.grade.grade === 'mistake');
  const score = decisions.length ? Math.round(((great + ok * 0.6) / decisions.length) * 100) : 100;

  const rows = decisions.map(d => `
    <tr class="g-${d.grade.grade}">
      <td data-label="Rua">${STREET_PT[d.street] || d.street}<small>${esc(d.position)}</small></td>
      <td data-label="Situação">${d.toCall > 0 ? `Pagar ${fmtChips(d.toCall)} num pote de ${fmtChips(d.pot)}` : `Sem aposta · pote ${fmtChips(d.pot)}`}</td>
      <td data-label="Sua ação"><strong>${ACTION_PT[d.action] || d.action}${d.amount ? ` ${fmtChips(d.amount)}` : ''}</strong></td>
      <td data-label="Equidade">${n1(d.equity)}%${d.outs ? `<small>${d.outs} outs</small>` : ''}</td>
      <td data-label="Pot odds">${d.toCall > 0 ? `${n1(d.rec.potOdds)}%` : '—'}</td>
      <td data-label="Avaliação"><span class="grade ${d.grade.grade}">${d.grade.label}</span><small>Melhor: ${ACTION_PT[d.rec.best]}</small></td>
    </tr>
    <tr class="why"><td colspan="6">${esc(d.rec.why)}</td></tr>`).join('');

  const opponents = table.players.filter(p => !p.isHero && p.cards.length).map(p => {
    const arch = BOT_ARCHETYPES[p.profileKey] || {};
    const acts = table.actions.filter(a => a.seat === p.seat);
    const pre = acts.filter(a => a.street === 'preflop' && (a.type === 'raise' || a.type === 'call'));
    const preAct = pre.some(a => a.type === 'raise') ? 'raise' : 'call';
    const bluffs = acts.filter(a => a.wasBluff);
    const foldAt = acts.find(a => a.type === 'fold');
    const status = foldAt
      ? `Desistiu no ${STREET_PT[foldAt.street] || foldAt.street}`
      : p.handEval ? `Mostrou <strong>${esc(p.handEval.name)}</strong>` : 'Ganhou sem showdown';
    const bluffTxt = bluffs.length
      ? `<span class="bluff-tag">Blefou: ${bluffs.map(b => `${STREET_PT[b.street]} (${esc(b.reasoning || 'blefe')})`).join(', ')}</span>`
      : (acts.some(a => a.type === 'raise' || a.type === 'bet') ? '<span class="value-tag">Agressão por valor</span>' : '');
    return `<li>
      <div class="op-head"><strong>${esc(p.name)}</strong> <span class="prof" style="color:${arch.color || '#aaa'}">${esc(arch.label || '')}</span> · ${esc(p.position || '')}</div>
      <div>Cartas: ${cardsTxt(p.cards)} · ${status} ${bluffTxt}</div>
      ${pre.length ? `<div class="muted">Range provável pelo pré-flop: ${esc(describeLikelyRange(p.profileKey, preAct, table.variant))}</div>` : ''}
    </li>`;
  }).join('');

  const cats = [...new Set(mistakes.map(m => m.grade.category).filter(Boolean))];
  const lessons = cats.length
    ? cats.map(c => `<li><strong>${esc(MISTAKE_INFO[c].label)}</strong> → revise o módulo <a href="#" data-goto-module="${MISTAKE_INFO[c].module}">${MISTAKE_INFO[c].module.replace('pk-', 'Módulo ')}</a></li>`).join('')
    : `<li>Nenhum erro técnico nesta mão. ${net < 0 ? 'Perder com boas decisões faz parte: a variância é de curto prazo, a qualidade da decisão é o que importa.' : 'Continue assim!'}</li>`;

  const resultsTxt = (table.results || []).map(r =>
    `${esc(r.label)} de ${fmtChips(r.amount)}: ${r.winners.map(s => esc(table.players[s].name)).join(' e ')}${r.split ? ' (dividido)' : ''}${r.handName ? ` com ${esc(r.handName)}` : ''}`
  ).join('<br/>');

  const html = `
    <div class="cd-block">
      <h4>1 · Resumo da mão</h4>
      <p>Suas cartas: ${cardsTxt(hero.cards)} · Posição: <strong>${esc(hero.position)}</strong> · Mesa: ${table.board.length ? cardsTxt(table.board) : 'sem cartas comunitárias'}</p>
      <p>${resultsTxt}</p>
      <p>Resultado: <strong class="${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : ''}${fmtChips(net)} fichas</strong> · Nota das decisões: <strong>${score}/100</strong></p>
    </div>
    <div class="cd-block">
      <h4>2 · Suas decisões (equidade calculada por Monte Carlo no momento da decisão)</h4>
      ${decisions.length ? `<div class="table-scroll"><table class="dec-table">
        <thead><tr><th>Rua</th><th>Situação</th><th>Ação</th><th>Equidade</th><th>Pot odds</th><th>Avaliação</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
        <p class="muted small">A equidade é calculada contra mãos aleatórias de cada oponente ainda na mão. Contra quem aposta e aumenta muito, o range real costuma ser mais forte — desconte isso, principalmente diante de perfis Conservadores.</p>` : '<p>Você não precisou decidir nesta mão.</p>'}
    </div>
    <div class="cd-block">
      <h4>3 · Adversários: cartas, blefes e ranges</h4>
      <ul class="op-list">${opponents}</ul>
    </div>
    <div class="cd-block accent">
      <h4>4 · Como melhorar</h4>
      <ul>${lessons}</ul>
    </div>`;

  return { html, score, mistakes: mistakes.map(m => m.grade.category).filter(Boolean), great, ok, total: decisions.length };
}
