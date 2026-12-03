import { loadUserState, saveUserState } from './services/storageService.js';
import { awardXP, trackMetric, checkAchievements, checkCertificates } from './services/gamification.js';
import { toast } from './ui/dom.js';
import { sfx } from './ui/audio.js';
import { esc } from './utils/format.js';

/** Estado global do app + regras de recompensa. */
export const app = {
  state: loadUserState(),
  listeners: new Set(),

  save() {
    saveUserState(this.state);
    for (const fn of this.listeners) { try { fn(); } catch (e) { console.error(e); } }
  },
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },

  /** Recompensa: XP + métricas dos desafios + conquistas/certificados, com avisos na tela. */
  reward({ xp = 0, metrics = {}, silent = false } = {}) {
    const s = this.state;
    const { levelUp } = awardXP(s, xp);
    const challenges = [];
    for (const [m, n] of Object.entries(metrics)) if (n) challenges.push(...trackMetric(s, m, n));
    const ach = checkAchievements(s);
    const certs = checkCertificates(s);
    this.save();
    if (!silent && xp > 0) toast(`+${xp} XP`, 'xp', 1800);
    for (const c of challenges) toast(`Desafio diário concluído: <b>${esc(c.label)}</b> (+${c.xp} XP)`, 'gold', 4200);
    for (const a of ach) { toast(`🏅 Conquista desbloqueada: <b>${esc(a.title)}</b> (+100 XP)`, 'gold', 5000); sfx.win(); }
    for (const t of certs) toast(`🎓 Certificado emitido: <b>${esc(t.title)}</b> — veja no seu Perfil`, 'gold', 6000);
    if (levelUp) toast('⬆ Você subiu de nível!', 'gold', 4000);
  },

  /** Movimenta a banca de fichas virtuais. */
  chips(delta) {
    this.state.chips = Math.max(0, Math.round(this.state.chips + delta));
    this.save();
  },

  recordMistake(category) {
    if (!category) return;
    this.state.mistakes[category] = (this.state.mistakes[category] || 0) + 1;
  }
};

sfx.enabled = app.state.settings.sound;
