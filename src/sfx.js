// 合成音效：无外部素材。短响限并发；play(名称, 黑洞, 序号)
export class Sfx {
  constructor(audible) { this.audible = audible; this.on = true; this.live = 0; this.play = this.play.bind(this); const un = () => this.wake(); addEventListener('pointerdown', un); addEventListener('keydown', un); try { this.wake(); } catch { /* 无音频设备 */ } }
  wake() { if (!this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.ac = new A(); this.out = this.ac.createDynamicsCompressor(); const g = this.ac.createGain(); g.gain.value = 0.55; this.out.connect(g).connect(this.ac.destination); const n = this.noise = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (this.ac.state === 'suspended') this.ac.resume().catch(() => { }); }
  env(v, at, d) { const g = this.ac.createGain(), t = this.ac.currentTime + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(this.out); return [g, t]; }
  tone(f0, f1, d, type = 'sine', v = 0.3, at = 0) { const [g, t] = this.env(v, at, d), o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); o.connect(g); this.track(o); o.start(t); o.stop(t + d + 0.02); }
  hiss(f0, f1, d, v = 0.25, at = 0) { const [g, t] = this.env(v, at, d), s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(b).connect(g); this.track(s); s.start(t); s.stop(t + d + 0.02); }
  track(n) { this.live++; n.onended = () => { this.live--; }; }
  play(k, h, i = 0) {
    if (!this.on || !this.ac || this.ac.state !== 'running' || this.live > 14 || (h && !this.audible(h))) return; const T = (...a) => this.tone(...a), H = (...a) => this.hiss(...a), p = 1 + Math.min(i, 8) * 0.12;
    ({
      confirm: () => { T(880, 1320, 0.12, 'triangle', 0.2); }, gift: () => { [660, 880, 1175].forEach((f, j) => T(f, f, 0.16, 'triangle', 0.22, j * 0.06)); },
      power: () => { T(110, 880, 0.55, 'sawtooth', 0.2); H(300, 3000, 0.55, 0.25); [523, 659, 784, 1047].forEach((f, j) => T(f, f, 0.3, 'triangle', 0.24, 0.35 + j * 0.07)); },
      bigburp: () => { T(120, 46, 1.1, 'sawtooth', 0.45); T(93, 40, 1.1, 'square', 0.14); H(500, 120, 1, 0.3); }, slam: () => { T(120, 28, 0.6, 'sine', 0.8); H(1600, 80, 0.5, 0.5); T(300, 60, 0.2, 'square', 0.15); }, whistle: () => { T(1500, 420, 0.6, 'sine', 0.2); },
      charge: () => { T(60, 420, 1.75, 'sawtooth', 0.22); T(90, 1300, 1.75, 'sine', 0.2); H(200, 4200, 1.75, 0.3); }, nova: () => { T(160, 24, 1.3, 'sine', 0.9); H(3200, 90, 1.2, 0.55); T(220, 40, 0.7, 'sawtooth', 0.25); [392, 523, 659, 784, 1047].forEach((f, j) => T(f, f, 0.5, 'triangle', 0.22, 0.15 + j * 0.08)); }, whoosh: () => { H(300, 1500, 0.35, 0.3); H(1500, 220, 0.4, 0.26, 0.28); T(52, 44, 0.7, 'sine', 0.35); },
      kiss: () => { T(900, 1900, 0.1, 'sine', 0.3); [784, 988, 1319].forEach((f, j) => T(f, f, 0.3, 'triangle', 0.2, 0.12 + j * 0.1)); }, hop: () => { T(330 * p, 560 * p, 0.08, 'triangle', 0.16); },
      click: () => { T(1500, 900, 0.07, 'square', 0.12); T(700, 1050, 0.14, 'triangle', 0.25, 0.05); }, boing: () => { T(260 * p, 720 * p, 0.12, 'triangle', 0.3); T(720 * p, 300 * p, 0.2, 'triangle', 0.22, 0.12); }, switch: () => { T(1900, 1900, 0.03, 'square', 0.15); T(1200, 1200, 0.03, 'square', 0.12, 0.07); },
      burp: () => { T(150 * (1 + i * 0.22), 85 * (1 + i * 0.22), i === 2 ? 0.14 : 0.32, 'sawtooth', i === 2 ? 0.16 : 0.32); H(420, 200, 0.24, 0.16); }, inhale: () => { H(250, 1600, 0.5, 0.35); T(90, 200, 0.45, 'sine', 0.25); }, gulp: () => { T(170, 420, 0.1, 'sine', 0.5, 0.15); },
      swallow: () => { T(300, 55, 0.4, 'sine', 0.6); H(900, 150, 0.35, 0.25); }, splash: () => { H(2600, 500, 0.7, 0.4); H(1200, 300, 0.5, 0.3, 0.1); }, quack: () => { T(620, 420, 0.12, 'sawtooth', 0.16, 0.28); T(600, 380, 0.15, 'sawtooth', 0.16, 0.44); },
      pop: () => { T(380 * p, 760 * p, 0.09, 'sine', 0.35); }, split: () => { T(300, 900, 0.2, 'triangle', 0.25); T(420, 1260, 0.2, 'triangle', 0.2, 0.1); }, thud: () => { T(140, 50, 0.28, 'sine', 0.6); },
      bell: () => { T(1760, 1740, 0.7, 'sine', 0.3); T(2640, 2600, 0.45, 'sine', 0.14); }, box: () => { H(700, 2400, 0.25, 0.3); T(220, 440, 0.4, 'triangle', 0.25, 0.2); T(330, 660, 0.4, 'triangle', 0.2, 0.35); }, choir: () => { [0, 1, 2, 3, 4].forEach(j => T(120 + j * 45, 80 + j * 30, 0.22, 'sawtooth', 0.14, j * 0.07)); },
    })[k]?.();
  }
}
