/**
 * Persistência local do progresso (localStorage).
 * Esta versão roda 100% no navegador: o progresso fica salvo neste dispositivo.
 * Cadastro/login com senha, sincronização entre dispositivos e validação no servidor
 * exigem o backend (fase seguinte do projeto). Enquanto isso, use Exportar/Importar no Perfil.
 */
const KEY = 'casino_academy_profile_v2';
const LEGACY_KEY = 'casino_academy_profile_v1';

const blankGameStats = () => ({
  holdem: { hands: 0, won: 0, net: 0, showdowns: 0 },
  omaha: { hands: 0, won: 0, net: 0, showdowns: 0 },
  blackjack: { rounds: 0, won: 0, lost: 0, push: 0, decisions: 0, correct: 0, net: 0 },
  roulette: { spins: 0, wagered: 0, returned: 0 },
  baccarat: { rounds: 0, wagered: 0, returned: 0 },
  videopoker: { hands: 0, wagered: 0, returned: 0, decisions: 0, correct: 0 },
  craps: { rolls: 0, wagered: 0, returned: 0 },
  sng: { played: 0, cashes: 0, wins: 0, net: 0, best: 0 }
});

export function defaultState() {
  return {
    version: 2,
    profile: { name: '', avatar: '♠', photo: null, ageConfirmed: false, experience: 'beginner', createdAt: Date.now() },
    // A preferência de movimento do sistema só define o valor inicial; depois vale a opção do Perfil.
    settings: { sound: true, reduceMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, largeText: false, highContrast: false, sessionReminderMin: 60, coach: true, botSpeed: 'normal' },
    chips: 5000,
    tableStack: 0,
    crapsOnTable: 0,
    xp: 0,
    xpLog: {},
    stats: blankGameStats(),
    quiz: { total: 0, correct: 0 },
    training: { total: 0, correct: 0, byKind: {}, history: [] },
    coach: { decisions: 0, great: 0, ok: 0, mistakes: 0 },
    mistakes: {},
    completedModules: [],
    startedModules: [],
    moduleScores: {},
    customModules: [],
    handHistory: [],
    opponents: {},
    vsProfile: {},
    achievements: {},
    daily: { date: '', progress: {}, done: [] },
    weekly: { week: '', xp: 0 },
    learningMs: 0,
    certificates: {}
  };
}

function migrateLegacy(old) {
  const s = defaultState();
  s.chips = Number(old.chips) || s.chips;
  s.xp = Number(old.xp) || 0;
  s.completedModules = Array.isArray(old.completedModules) ? old.completedModules.filter(id => typeof id === 'string' && !id.startsWith('custom-')) : [];
  s.stats.holdem.hands = Number(old.handsPlayed) || 0;
  s.stats.holdem.won = Number(old.handsWon) || 0;
  s.quiz.total = Number(old.quizTotal) || 0;
  s.quiz.correct = Number(old.quizCorrect) || 0;
  s.profile.ageConfirmed = false; // a nova versão exige a confirmação de idade
  return s;
}

function deepMerge(base, saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return saved ?? base;
  const out = { ...base };
  for (const k of Object.keys(saved)) {
    const b = base[k];
    out[k] = b && typeof b === 'object' && !Array.isArray(b) ? deepMerge(b, saved[k]) : saved[k];
  }
  return out;
}

export function loadUserState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = deepMerge(defaultState(), JSON.parse(raw));
      // fichas que ficaram na mesa (aba fechada no meio da sessão) voltam para a banca
      if (s.tableStack > 0) { s.chips += s.tableStack; s.tableStack = 0; }
      if (s.crapsOnTable > 0) { s.chips += s.crapsOnTable; s.crapsOnTable = 0; } // apostas que ficaram na mesa de dados
      return s;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) return migrateLegacy(JSON.parse(legacy));
  } catch {
    /* dados corrompidos: começa do zero */
  }
  return defaultState();
}

export function saveUserState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportState(state) {
  return JSON.stringify({ app: 'casino-academy', exportedAt: new Date().toISOString(), state }, null, 2);
}

export function importState(text) {
  const data = JSON.parse(text);
  if (!data || data.app !== 'casino-academy' || !data.state) throw new Error('Arquivo de progresso inválido.');
  const s = deepMerge(defaultState(), data.state);
  // relatórios em HTML não são importados (o arquivo pode ter vindo de outra pessoa)
  if (Array.isArray(s.handHistory)) s.handHistory = s.handHistory.map(h => ({ ...h, report: '' }));
  if (s.profile?.photo && !/^data:image\/(png|jpeg|webp);base64,/.test(s.profile.photo)) s.profile.photo = null;
  return s;
}

export function resetState() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(LEGACY_KEY);
  return defaultState();
}
