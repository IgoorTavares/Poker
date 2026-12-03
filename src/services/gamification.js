import { todayKey, weekKey } from '../utils/format.js';
import { CURRICULUM, TRACKS } from '../academy/curriculum.js';

/* -------- Níveis --------
   Nível 2 exige 300 XP; cada nível seguinte exige +150 XP a mais que o anterior. */
export function levelInfo(xp) {
  let level = 1, need = 300, rest = xp;
  while (rest >= need) { rest -= need; level++; need += 150; }
  return { level, into: rest, need, pct: (rest / need) * 100, title: levelTitle(level) };
}

export function levelTitle(level) {
  if (level <= 2) return 'Iniciante';
  if (level <= 4) return 'Aprendiz';
  if (level <= 7) return 'Intermediário';
  if (level <= 10) return 'Avançado';
  if (level <= 14) return 'Especialista';
  return 'Mestre';
}

/* -------- Desafios diários e meta semanal -------- */
export const DAILY_POOL = [
  { id: 'hands', label: 'Jogue 10 mãos de poker', metric: 'pokerHands', target: 10, xp: 60 },
  { id: 'train', label: 'Acerte 5 exercícios no Treinamento', metric: 'trainCorrect', target: 5, xp: 60 },
  { id: 'lesson', label: 'Conclua 1 módulo da Academia', metric: 'modulesDone', target: 1, xp: 80 },
  { id: 'great', label: 'Faça 5 decisões “Ótimas” segundo o Professor IA', metric: 'greatDecisions', target: 5, xp: 70 },
  { id: 'bj', label: 'Siga a estratégia básica em 8 decisões de Blackjack', metric: 'bjCorrect', target: 8, xp: 60 },
  { id: 'quiz', label: 'Acerte 6 perguntas de questionário', metric: 'quizCorrect', target: 6, xp: 50 }
];
export const WEEKLY_GOAL_XP = 1500;

function hashStr(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function dailyChallenges(dateKey = todayKey()) {
  const idx = [...DAILY_POOL.keys()].sort((a, b) => hashStr(`${dateKey}:${a}`) - hashStr(`${dateKey}:${b}`));
  return idx.slice(0, 3).map(i => DAILY_POOL[i]);
}

function ensurePeriods(state) {
  const d = todayKey();
  if (state.daily.date !== d) state.daily = { date: d, progress: {}, done: [] };
  const w = weekKey();
  if (state.weekly.week !== w) state.weekly = { week: w, xp: 0 };
}

/** Soma XP e registra no histórico diário/semanal. Retorna { gained, levelUp }. */
export function awardXP(state, amount) {
  if (!amount) return { gained: 0, levelUp: false };
  ensurePeriods(state);
  const before = levelInfo(state.xp).level;
  state.xp += amount;
  const d = todayKey();
  state.xpLog[d] = (state.xpLog[d] || 0) + amount;
  state.weekly.xp += amount;
  return { gained: amount, levelUp: levelInfo(state.xp).level > before };
}

/** Registra progresso numa métrica dos desafios. Retorna desafios concluídos agora. */
export function trackMetric(state, metric, n = 1) {
  ensurePeriods(state);
  const completed = [];
  for (const c of dailyChallenges(state.daily.date)) {
    if (c.metric !== metric || state.daily.done.includes(c.id)) continue;
    state.daily.progress[c.id] = (state.daily.progress[c.id] || 0) + n;
    if (state.daily.progress[c.id] >= c.target) {
      state.daily.done.push(c.id);
      awardXP(state, c.xp);
      completed.push(c);
    }
  }
  return completed;
}

/* -------- Conquistas (recompensam aprendizado, não sorte) -------- */
const trainCorrect = (s, k) => s.training.byKind[k]?.correct || 0;
const modulesOf = (s, prefix) => s.completedModules.filter(id => id.startsWith(prefix)).length;

export const ACHIEVEMENTS = [
  { id: 'first_hand', icon: '♠', title: 'Primeiro Jogo Concluído', desc: 'Complete sua primeira mão de poker.', cond: s => s.stats.holdem.hands + s.stats.omaha.hands >= 1 },
  { id: 'first_lesson', icon: '📖', title: 'Primeira Aula Finalizada', desc: 'Conclua seu primeiro módulo na Academia.', cond: s => s.completedModules.length >= 1 },
  { id: 'hand_master', icon: '🂡', title: 'Mestre das Combinações', desc: 'Acerte 20 exercícios de identificação de mãos.', cond: s => trainCorrect(s, 'handid') >= 20 },
  { id: 'prob_expert', icon: '%', title: 'Especialista em Probabilidades', desc: 'Acerte 20 exercícios de pot odds ou equidade.', cond: s => trainCorrect(s, 'potodds') + trainCorrect(s, 'equity') >= 20 },
  { id: 'poker_strategist', icon: '♛', title: 'Estrategista de Poker', desc: 'Conclua 5 módulos da trilha de Poker.', cond: s => modulesOf(s, 'pk-') >= 5 },
  { id: 'poker_graduate', icon: '🎓', title: 'Formado em Poker', desc: 'Conclua os 15 módulos de Poker.', cond: s => modulesOf(s, 'pk-') >= 15 },
  { id: 'bj_master', icon: '21', title: 'Mestre do Blackjack', desc: 'Siga a estratégia básica em 50 decisões (mesa ou treino).', cond: s => s.stats.blackjack.correct + trainCorrect(s, 'blackjack') >= 50 },
  { id: 'great_50', icon: '★', title: 'Decisões de Profissional', desc: 'Receba 50 avaliações “Ótima” do Professor IA.', cond: s => s.coach.great >= 50 },
  { id: 'omaha_first', icon: '♣', title: 'Quatro Cartas', desc: 'Jogue 10 mãos de Omaha.', cond: s => s.stats.omaha.hands >= 10 },
  { id: 'house_edge', icon: '◎', title: 'Conhecedor da Vantagem da Casa', desc: 'Conclua as trilhas de Roleta e Baccarat.', cond: s => modulesOf(s, 'rl-') >= 4 && modulesOf(s, 'bc-') >= 3 },
  { id: 'scholar', icon: '✦', title: 'Aluno Exemplar', desc: 'Alcance 85% de acerto com pelo menos 40 exercícios.', cond: s => s.training.total >= 40 && s.training.correct / s.training.total >= 0.85 },
  { id: 'weekly', icon: '⏱', title: 'Meta Semanal', desc: `Ganhe ${WEEKLY_GOAL_XP} XP em uma semana.`, cond: s => s.weekly.xp >= WEEKLY_GOAL_XP }
];

export function checkAchievements(state) {
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id] && a.cond(state)) {
      state.achievements[a.id] = Date.now();
      awardXP(state, 100);
      unlocked.push(a);
    }
  }
  return unlocked;
}

/* -------- Certificados -------- */
export function trackProgress(state, trackId) {
  const mods = CURRICULUM[trackId] || [];
  const done = mods.filter(m => state.completedModules.includes(m.id)).length;
  return { done, total: mods.length, complete: mods.length > 0 && done === mods.length };
}

export function checkCertificates(state) {
  const issued = [];
  for (const t of TRACKS) {
    if (!state.certificates[t.id] && trackProgress(state, t.id).complete) {
      state.certificates[t.id] = Date.now();
      issued.push(t);
    }
  }
  return issued;
}
