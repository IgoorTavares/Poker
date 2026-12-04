import { chenScore, startingHandLabel } from '../core/pokerRules.js';
import { monteCarloEquity } from '../core/equityEngine.js';
import { randomUnit } from '../core/rng.js';

/**
 * Perfis de adversários. Cada um usa parâmetros e lógica diferentes, então
 * não jogam de forma idêntica:
 *  - openChen / callChen / threeBetChen: limiares pré-flop (fórmula de Chen)
 *  - aggression: frequência de apostar/aumentar com mão forte
 *  - bluff: frequência de blefe com mão fraca
 *  - station: chance de pagar mesmo sem odds (jogador recreativo)
 *  - callMargin: margem exigida sobre as pot odds para pagar
 *  - sizing: fração do pote nas apostas
 *  - noise: imprecisão na leitura da própria força
 *  - positional: ajusta a seleção de mãos pela posição
 */
export const BOT_ARCHETYPES = {
  recreational: {
    label: 'Recreativo', short: 'REC', color: '#9ca3af',
    desc: 'Joga muitas mãos, paga demais e é imprevisível.',
    openChen: 4, callChen: 3, threeBetChen: 14, aggression: 0.25, bluff: 0.10, station: 0.35,
    callMargin: -0.10, sizing: [0.4, 1.3], noise: 0.15, positional: false
  },
  conservative: {
    label: 'Conservador', short: 'NIT', color: '#60a5fa',
    desc: 'Seleciona poucas mãos e só aposta forte com mãos fortes.',
    openChen: 9, callChen: 10, threeBetChen: 13, aggression: 0.45, bluff: 0.03, station: 0,
    callMargin: 0.08, sizing: [0.6, 0.7], noise: 0.03, positional: false
  },
  aggressive: {
    label: 'Agressivo', short: 'LAG', color: '#f87171',
    desc: 'Aposta e aumenta com frequência, blefa bastante.',
    openChen: 5, callChen: 6, threeBetChen: 9, aggression: 0.78, bluff: 0.32, station: 0.05,
    callMargin: -0.03, sizing: [0.7, 1.1], noise: 0.08, positional: true
  },
  strategic: {
    label: 'Estratégico', short: 'TAG', color: '#34d399',
    desc: 'Usa ranges por posição e decide pelas pot odds.',
    openChen: 7, callChen: 8, threeBetChen: 11, aggression: 0.6, bluff: 0.14, station: 0,
    callMargin: 0.0, sizing: [0.6, 0.75], noise: 0.04, positional: true
  },
  gto: {
    label: 'Pro GTO', short: 'GTO', color: '#d4af37',
    desc: 'Estratégia equilibrada: mistura valor e blefe na proporção do tamanho da aposta e defende pela MDF.',
    openChen: 7, callChen: 8, threeBetChen: 10, aggression: 0.65, bluff: 0.0, station: 0,
    callMargin: -0.02, sizing: [0.33, 0.75], noise: 0.02, positional: true, balanced: true
  },
  // Nível máximo: lê a própria força com mais precisão (mais simulações, sem ruído),
  // semi-blefa projetos, aposta valor fino e só blefa no mano a mano.
  shark: {
    label: 'Tubarão', short: 'TUB', color: '#a78bfa',
    desc: 'Profissional explorador: semi-blefa projetos, aposta valor fino, pressiona quem desiste demais e quase não erra.',
    openChen: 6, callChen: 7, threeBetChen: 10, aggression: 0.75, bluff: 0.24, station: 0,
    callMargin: 0.0, sizing: [0.5, 0.9], noise: 0, positional: true, exploit: true, iterations: 420
  }
};

export const DIFFICULTY_LEVELS = {
  beginner:     { label: 'Iniciante', profiles: ['recreational', 'conservative', 'recreational', 'conservative'] },
  intermediate: { label: 'Intermediário', profiles: ['strategic', 'aggressive', 'conservative', 'recreational'] },
  advanced:     { label: 'Avançado', profiles: ['gto', 'strategic', 'aggressive', 'gto'] },
  expert:       { label: 'Expert', profiles: ['shark', 'gto', 'strategic', 'shark'] },
  master:       { label: 'Mestre (dificuldade máxima)', profiles: ['shark', 'shark', 'gto', 'shark'] },
  mixed:        { label: 'Misto', profiles: ['recreational', 'conservative', 'aggressive', 'strategic', 'gto', 'shark'] }
};

export function profileForSeat(difficulty, index) {
  if (BOT_ARCHETYPES[difficulty]) return difficulty;
  const lvl = DIFFICULTY_LEVELS[difficulty] || DIFFICULTY_LEVELS.mixed;
  return lvl.profiles[index % lvl.profiles.length];
}

const POSITION_ADJ = { UTG: 2, 'UTG+1': 2, MP: 1, LJ: 1, HJ: 0, CO: -1, BTN: -2, 'BTN/SB': -2, SB: 0, BB: 0 };
export const positionGroup = pos =>
  ['UTG', 'UTG+1', 'MP'].includes(pos) ? 'early' : ['LJ', 'HJ'].includes(pos) ? 'middle'
    : ['CO', 'BTN', 'BTN/SB'].includes(pos) ? 'late' : 'blinds';

function roundChips(x, step = 10) { return Math.max(step, Math.round(x / step) * step); }

function preflopStrength(table, p) {
  if (table.variant === 'omaha') {
    const eq = monteCarloEquity({ variant: 'omaha', hero: p.cards, opponents: 1, iterations: 70 }).equity;
    // equidade heads-up de Omaha fica tipicamente entre 40% e 70%; mapeia para a escala de Chen (≈0–20)
    return Math.max(0, (eq - 40) / 30) * 16;
  }
  return chenScore(p.cards[0], p.cards[1]);
}

/**
 * Decide a ação de um bot. Retorna { type, amount?, wasBluff, reasoning }.
 */
export function decideBotAction(table, seat) {
  const p = table.players[seat];
  const arch = BOT_ARCHETYPES[p.profileKey] || BOT_ARCHETYPES.strategic;
  const legal = table.legalActions(seat);
  const pot = legal.pot;
  const toCall = legal.toCall;
  const opponents = table.activeInHand().length - 1;
  const r = randomUnit();

  const raiseTo = target => {
    const amt = Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, roundChips(target)));
    return { type: 'raise', amount: amt };
  };
  const size = () => {
    const [a, b] = arch.sizing;
    return a + (b - a) * randomUnit();
  };

  // ---------------- PRÉ-FLOP ----------------
  if (table.street === 'preflop') {
    let s = preflopStrength(table, p) + (randomUnit() * 2 - 1) * arch.noise * 10;
    const adj = arch.positional ? (POSITION_ADJ[p.position] ?? 0) : 0;
    const raised = table.currentBet > table.bigBlind;
    const label = table.variant === 'omaha' ? 'mão de Omaha' : startingHandLabel(p.cards[0], p.cards[1]);

    if (!raised) {
      if (s >= arch.openChen + adj) {
        if (legal.canRaise && r < 0.35 + arch.aggression * 0.65) {
          return { ...raiseTo(table.bigBlind * (2.5 + randomUnit())), wasBluff: false, reasoning: `${label} está no range de abertura de ${p.position}` };
        }
        return { type: legal.canCheck ? 'check' : 'call', wasBluff: false, reasoning: `${label}: entra no pote` };
      }
      if (legal.canCheck) return { type: 'check', wasBluff: false, reasoning: 'opção do Big Blind' };
      if (p.position === 'SB' && s >= arch.openChen + adj - 2) return { type: 'call', wasBluff: false, reasoning: 'completa o small blind' };
      if (r < arch.station * 0.6) return { type: 'call', wasBluff: false, reasoning: 'paga por curiosidade (perfil recreativo)' };
      return { type: 'fold', wasBluff: false, reasoning: `${label} fora do range` };
    }

    // enfrentando aumento
    const raiseBB = table.currentBet / table.bigBlind;
    const priceAdj = raiseBB > 8 ? 2 : raiseBB > 4 ? 1 : 0;
    if (s >= arch.threeBetChen + priceAdj && legal.canRaise && r < 0.4 + arch.aggression * 0.6) {
      return { ...raiseTo(table.currentBet * 3), wasBluff: false, reasoning: `${label}: 3-bet por valor` };
    }
    if ((arch.balanced || arch.exploit) && legal.canRaise && s >= arch.callChen - 1 && s < arch.callChen + 1 && r < 0.12) {
      return { ...raiseTo(table.currentBet * 3), wasBluff: true, reasoning: '3-bet de blefe para equilibrar o range' };
    }
    if (s >= arch.callChen + priceAdj + (p.position === 'BB' ? -2 : 0)) {
      return { type: 'call', wasBluff: false, reasoning: `${label}: paga o aumento` };
    }
    if (r < arch.station) return { type: 'call', wasBluff: false, reasoning: 'paga sem odds (perfil recreativo)' };
    return { type: 'fold', wasBluff: false, reasoning: `${label} não aguenta o aumento` };
  }

  // ---------------- PÓS-FLOP ----------------
  const iterations = arch.iterations || (table.variant === 'omaha' ? 90 : 160);
  const eqRaw = monteCarloEquity({
    variant: table.variant, hero: p.cards, board: table.board,
    opponents: Math.max(1, Math.min(opponents, 4)), iterations
  }).equity / 100;
  const eq = Math.max(0, Math.min(1, eqRaw + (randomUnit() * 2 - 1) * arch.noise));
  const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;
  // O Tubarão aposta valor mais fino (linha de força menor).
  const strongLine = arch.exploit ? (opponents > 1 ? 0.5 : 0.6) : (opponents > 1 ? 0.55 : 0.68);

  if (toCall === 0 && arch.exploit) {
    if (eq >= strongLine && legal.canRaise && r < arch.aggression + 0.15) {
      return { ...raiseTo(pot * size()), wasBluff: false, reasoning: `valor fino (equidade ~${Math.round(eqRaw * 100)}%)` };
    }
    // semi-blefe: projeto com boa equidade, contra no máximo 2 adversários, antes do river
    if (table.street !== 'river' && eq >= 0.32 && eq < strongLine && opponents <= 2 && legal.canRaise && r < 0.55) {
      return { ...raiseTo(pot * 0.66), wasBluff: true, reasoning: 'semi-blefe: ganha se o vilão desistir ou se o projeto completar' };
    }
    // blefe puro só no mano a mano, onde a chance de todos desistirem é maior
    if (opponents === 1 && eq < 0.3 && legal.canRaise && r < arch.bluff) {
      return { ...raiseTo(pot * arch.sizing[1]), wasBluff: true, reasoning: 'blefe no mano a mano' };
    }
    return { type: 'check', wasBluff: false, reasoning: 'check (controle do pote)' };
  }

  if (toCall === 0) {
    if (eq >= strongLine && legal.canRaise && r < arch.aggression + 0.15) {
      return { ...raiseTo(pot * size()), wasBluff: false, reasoning: `aposta por valor (equidade ~${Math.round(eqRaw * 100)}%)` };
    }
    if (arch.balanced && legal.canRaise) {
      // GTO: para uma aposta de s×pote, blefes ≈ s/(1+2s) do range de aposta
      const s = eq < 0.3 ? arch.sizing[1] : arch.sizing[0];
      const bluffRatio = s / (1 + 2 * s);
      if (eq < 0.3 && r < bluffRatio * 0.9) {
        return { ...raiseTo(pot * s), wasBluff: true, reasoning: 'blefe equilibrado (frequência ligada ao tamanho da aposta)' };
      }
    } else if (eq < 0.35 && legal.canRaise && r < arch.bluff) {
      return { ...raiseTo(pot * size()), wasBluff: true, reasoning: 'blefe' };
    }
    return { type: 'check', wasBluff: false, reasoning: 'check' };
  }

  // enfrentando aposta
  if (eq >= Math.max(0.72, strongLine + 0.12) && legal.canRaise && r < arch.aggression) {
    return { ...raiseTo(table.currentBet * 2.5 + pot * 0.3), wasBluff: false, reasoning: `aumenta por valor (equidade ~${Math.round(eqRaw * 100)}%)` };
  }
  if (arch.balanced) {
    const mdf = pot / (pot + toCall); // frequência mínima de defesa
    const defend = eq >= potOdds - 0.02 || (eq >= potOdds * 0.75 && r < mdf - 0.5);
    if (defend) return { type: 'call', wasBluff: false, reasoning: `defende pela MDF (${Math.round(mdf * 100)}%)` };
    return { type: 'fold', wasBluff: false, reasoning: 'fora do range de defesa' };
  }
  if (eq < 0.3 && legal.canRaise && r < arch.bluff * 0.35) {
    return { ...raiseTo(table.currentBet * 2.5 + pot * 0.3), wasBluff: true, reasoning: 'raise de blefe' };
  }
  if (eq >= potOdds + arch.callMargin) {
    return { type: 'call', wasBluff: false, reasoning: `equidade ~${Math.round(eqRaw * 100)}% ≥ pot odds ${Math.round(potOdds * 100)}%` };
  }
  if (r < arch.station) return { type: 'call', wasBluff: false, reasoning: 'paga sem odds (perfil recreativo)' };
  return { type: 'fold', wasBluff: false, reasoning: `equidade ~${Math.round(eqRaw * 100)}% < pot odds ${Math.round(potOdds * 100)}%` };
}

/** Range provável de um perfil, em linguagem didática, dado o que ele fez no pré-flop. */
export function describeLikelyRange(profileKey, preflopAction, variant = 'holdem') {
  if (variant === 'omaha') {
    return preflopAction === 'raise'
      ? 'mãos de Omaha bem conectadas e com naipes (ex.: A-A-x-x, K-Q-J-T de duplo naipe)'
      : 'mãos de Omaha especulativas e conectadas';
  }
  const ranges = {
    recreational: { raise: 'muito amplo: qualquer par, Ás com qualquer kicker, figuras e conectores (~45% das mãos)', call: 'praticamente qualquer mão com uma figura ou conector (~60%)' },
    conservative: { raise: 'apertado: TT+, AQ+, AK (~5% das mãos)', call: 'pares médios e Ás-figura (~10%)' },
    aggressive:   { raise: 'amplo e agressivo: pares, Ás-x suited, conectores suited, figuras (~35%)', call: 'mãos jogáveis que preferem ver o flop (~20%)' },
    strategic:    { raise: 'depende da posição: ~15% em UTG, ~40% no Button', call: 'pares e suited connectors para jogar pós-flop' },
    gto:          { raise: 'range equilibrado por posição, com alguns 3-bets de blefe (ex.: A5s, KTs)', call: 'defesas amplas no Big Blind para não ser explorado' },
    shark:        { raise: 'amplo e por posição (~20% em UTG, ~45% no Button), com 3-bets de blefe', call: 'pares, suited connectors e Ás-x suited que jogam bem pós-flop' }
  };
  const r = ranges[profileKey] || ranges.strategic;
  return preflopAction === 'raise' ? r.raise : r.call;
}
