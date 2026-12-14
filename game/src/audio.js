// Tiny WebAudio synth: chimes, buzzes, fanfares and a soft pad. No assets.
let ctx = null, master = null, muted = false, padNodes = null;

export function audioInit() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.22, when = 0, slide = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}

export const sfx = {
  found(streak = 0) {
    const base = 660 * Math.pow(1.059, Math.min(streak, 8));
    tone(base, 0.22, 'sine', 0.24); tone(base * 1.5, 0.3, 'sine', 0.2, 0.07); tone(base * 2, 0.36, 'triangle', 0.14, 0.14);
  },
  wrong() { tone(160, 0.24, 'sawtooth', 0.13, 0, -70); tone(118, 0.26, 'square', 0.07, 0.02, -40); },
  hint() { tone(1180, 0.4, 'sine', 0.16); tone(1560, 0.5, 'sine', 0.12, 0.1); },
  tick() { tone(980, 0.07, 'square', 0.06); },
  click() { tone(520, 0.08, 'triangle', 0.14); },
  levelWin() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.22, i * 0.11)); },
  fanfare() {
    [392, 523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, 'triangle', 0.24, i * 0.14));
    [262, 330, 392].forEach((f) => tone(f, 1.6, 'sine', 0.1, 0.9));
  },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.18, i * 0.16)); },
};

export function startPad() {
  if (!ctx || padNodes) return;
  const g = ctx.createGain(); g.gain.value = 0.028; g.connect(master);
  const oscs = [196, 246.9, 293.7].map((f) => {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(); return o;
  });
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 0.07; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain); lfo.start();
  padNodes = { g, oscs, lfo };
}
