/** Efeitos sonoros sintetizados (Web Audio) — sem arquivos externos. Opcionais (Perfil → Configurações). */
class CasinoAudio {
  constructor() { this.ctx = null; this.enabled = true; }
  init() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { this.enabled = false; return; }
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone({ type = 'sine', from, to, dur, gain = 0.08, delay = 0 }) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur);
    } catch { /* áudio indisponível */ }
  }
  card() { this.tone({ type: 'triangle', from: 300, to: 90, dur: 0.07, gain: 0.1 }); }
  chip() { this.tone({ from: 2300, to: 1500, dur: 0.06, gain: 0.07 }); }
  fold() { this.tone({ type: 'triangle', from: 220, to: 120, dur: 0.1, gain: 0.06 }); }
  win() { [523.25, 659.25, 783.99].forEach((f, i) => this.tone({ from: f, dur: 0.25, gain: 0.07, delay: i * 0.08 })); }
  lose() { this.tone({ type: 'sine', from: 330, to: 196, dur: 0.35, gain: 0.06 }); }
  correct() { this.tone({ from: 880, dur: 0.12, gain: 0.06 }); this.tone({ from: 1320, dur: 0.18, gain: 0.05, delay: 0.08 }); }
  wrong() { this.tone({ type: 'square', from: 180, dur: 0.18, gain: 0.04 }); }
  tick() { this.tone({ from: 1800, dur: 0.02, gain: 0.03 }); }
}
export const sfx = new CasinoAudio();
