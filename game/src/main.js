// TWIN HARBOR — The Mirrored Market. A spot-the-difference campaign across six
// procedurally painted scenes. Two near-identical pictures side by side; find
// every seeded mutation before the clock runs out. Mouse or keyboard, a
// magnifier lens, hints, streaks, stars — no assets, no network.
import { SCENES, buildScene, drawScene, rng, altColor, RADIUS, CENTER_Y } from './scenes.js';
import { audioInit, sfx, setMuted, isMuted, startPad } from './audio.js';

const W = 1280, H = 720;
const PX = [24, 656], PY = 88, PW = 600, PH = 540;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const panels = [0, 1].map(() => { const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; return cv; });

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '7', 10) || 7;

const DIFFS = {
  casual: { label: 'Casual', diffs: 7, time: 260, hints: 5, penalty: 3, mult: 1 },
  normal: { label: 'Normal', diffs: 9, time: 195, hints: 3, penalty: 5, mult: 1.5 },
  expert: { label: 'Expert', diffs: 11, time: 160, hints: 2, penalty: 8, mult: 2.2 },
};
const LEVELS = 8;
const LABEL_SWAPS = {
  'FISH 5': 'FISH 8', 'CRAB 9': 'CRAB 6', FRUIT: 'BREAD', 'PIER 3': 'PIER 7', BOATS: 'FERRY',
  '12:00': '12:30', TEA: 'PIE', CAKE: 'TART', MOCHI: 'DANGO', FEST: 'FAIR', OPEN: 'SOON',
  'SKI →': 'SKI ←', SILK: 'WOOL', SPICE: 'HERBS', OASIS: 'WELLS', '7 MI': '9 MI', ROSES: 'TULIPS', NOVA: 'VEGA',
};
const KINDS = {
  sign: ['label', 'color', 'hide'], stall: ['label', 'color', 'hide', 'color2'],
  tent: ['label', 'color', 'hide'], tower: ['time', 'color', 'hide'],
  sun: ['color', 'grow', 'hide'], moon: ['grow', 'hide', 'shrink'],
  cloud: ['hide', 'extra', 'move', 'grow'], star: ['hide', 'extra', 'grow', 'color'],
  bunting: ['color', 'color2', 'hide'], fountain: ['color2', 'grow', 'hide'],
  person: ['color', 'color2', 'hide', 'move', 'flip'], boat: ['color', 'color2', 'hide', 'move', 'flip'],
  bird: ['color', 'hide', 'move', 'extra'], butterfly: ['color', 'hide', 'move', 'extra'],
  balloon: ['color', 'hide', 'extra', 'move'], lantern: ['color', 'hide', 'extra', 'grow'],
  house: ['color', 'color2', 'hide'], tree: ['color', 'color2', 'hide', 'grow'],
  pine: ['color2', 'hide', 'grow'], palm: ['color', 'hide', 'flip'],
  lamp: ['color', 'hide', 'extra'], cat: ['color', 'hide', 'move', 'flip'],
  camel: ['color2', 'hide', 'flip'], snowman: ['color', 'color2', 'hide'],
  cactus: ['color2', 'hide', 'grow'], mushroom: ['color', 'hide', 'extra', 'grow'],
  flowerpot: ['color2', 'hide', 'extra'], bench: ['color', 'hide', 'flip'],
  jar: ['color', 'hide', 'extra'], crate: ['color2', 'hide', 'extra'],
  barrel: ['color', 'hide', 'extra'], kite: ['color', 'hide', 'move'],
  sled: ['color', 'color2', 'hide'], well: ['color2', 'hide'], hive: ['color', 'hide', 'grow'],
  lighthouse: ['color', 'hide', 'grow'],
};

const G = {
  state: 'title', difficulty: 'normal', level: 0, score: 0,
  inst: null, diffs: [], diffMap: new Map(), found: new Set(), foundAt: new Map(),
  timeLeft: 0, timeTotal: 0, hintsLeft: 0, hintCd: 0, hintTarget: -1, hintUntil: 0,
  streak: 0, bestStreak: 0, mistakes: 0, hintsUsed: 0, levelMistakes: 0, levelHints: 0,
  totalFound: 0, totalDiffs: 0, message: '', messageUntil: 0, introUntil: 0,
  mouse: { x: -99, y: -99, panel: -1, px: 0, py: 0 },
  cursor: { panel: 0, x: 300, y: 270, active: false },
  particles: [], floaters: [], wrongs: [], shake: 0, flash: 0,
  buttons: [], lens: true, lastTickSec: -1, stars: 0, levelScore: 0, seedBase: SEED * 1000 + 17,
  best: Number(localStorage.getItem('twin-harbor-best') || 0),
};
let simT = SHOT ? 2.4 : 0;

function centerOf(slot) { return { x: slot.x + slot.jx, y: slot.y + slot.jy + (CENTER_Y[slot.t] || 0) * slot.s }; }

function makeDiffs(inst, count, seed) {
  const r = rng(seed);
  const cand = inst.slots.filter((s) => KINDS[s.t]);
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[cand[i], cand[j]] = [cand[j], cand[i]]; }
  const chosen = [];
  for (const s of cand) {
    if (chosen.length >= count) break;
    const c = centerOf(s);
    if (c.x < 36 || c.x > 564 || c.y < 30 || c.y > 514) continue;
    if (chosen.some((o) => Math.hypot(centerOf(o).x - c.x, centerOf(o).y - c.y) < 82)) continue;
    chosen.push(s);
  }
  // relax spacing if the scene could not fit the requested count
  if (chosen.length < count) {
    for (const s of cand) {
      if (chosen.length >= count) break;
      if (chosen.includes(s)) continue;
      const c = centerOf(s);
      if (chosen.some((o) => Math.hypot(centerOf(o).x - c.x, centerOf(o).y - c.y) < 58)) continue;
      chosen.push(s);
    }
  }
  return chosen.map((s) => {
    let kinds = KINDS[s.t].filter((k) => k !== 'label' || (s.label && LABEL_SWAPS[s.label]));
    if (s.t === 'boat' && s.label && LABEL_SWAPS[s.label]) kinds = ['label', ...kinds];
    const kind = kinds[Math.floor(r() * kinds.length)];
    const c = centerOf(s);
    return {
      slot: s.i, kind, x: c.x, y: c.y,
      r: Math.max(30, Math.min(60, (RADIUS[s.t] || 40) * s.s)),
      altCol: altColor(kind === 'color2' ? (s.c2 || s.col) : s.col, r),
      altLabel: LABEL_SWAPS[s.label] || s.label,
      dx: (c.x > 420 ? -1 : 1) * (26 + r() * 14), dy: -10 - r() * 14,
      type: s.t,
    };
  });
}

function startLevel(level, keepScore = true) {
  const d = DIFFS[G.difficulty];
  G.level = level;
  if (!keepScore) { G.score = 0; G.totalFound = 0; G.totalDiffs = 0; G.mistakes = 0; G.hintsUsed = 0; G.bestStreak = 0; }
  const def = SCENES[level % SCENES.length];
  const seed = G.seedBase + level * 7919;
  G.inst = buildScene(def, seed);
  const count = Math.min(12, d.diffs + Math.floor(level / 2));
  G.diffs = makeDiffs(G.inst, count, seed ^ 0x9e37);
  G.diffMap = new Map(G.diffs.map((df) => [df.slot, df]));
  G.found = new Set(); G.foundAt = new Map();
  G.timeTotal = Math.max(95, d.time - level * 9);
  G.timeLeft = G.timeTotal;
  G.hintsLeft = d.hints; G.hintCd = 0; G.hintTarget = -1;
  G.streak = 0; G.levelMistakes = 0; G.levelHints = 0; G.levelScore = 0;
  G.particles = []; G.floaters = []; G.wrongs = [];
  G.state = 'play';
  G.introUntil = simT + 2.6;
  G.message = `Find ${G.diffs.length} differences`;
  G.messageUntil = simT + 3.2;
  announce(`${def.name}. Find ${G.diffs.length} differences.`);
}

function announce(msg) { if (statusEl) statusEl.textContent = msg; }
function remain() { return G.diffs.length - G.found.size; }

function markAt(panel, px, py) {
  if (G.state !== 'play') return;
  for (let i = 0; i < G.diffs.length; i++) {
    if (G.found.has(i)) continue;
    const df = G.diffs[i];
    const pts = [{ x: df.x, y: df.y }];
    if (df.kind === 'move') pts.push({ x: df.x + df.dx, y: df.y + df.dy });
    if (pts.some((p) => Math.hypot(p.x - px, p.y - py) <= df.r)) { findDiff(i, panel); return; }
  }
  // already-found ring? ignore quietly
  for (const i of G.found) {
    const df = G.diffs[i];
    if (Math.hypot(df.x - px, df.y - py) <= df.r) return;
  }
  wrongAt(panel, px, py);
}

function findDiff(i, panel) {
  const df = G.diffs[i];
  G.found.add(i); G.foundAt.set(i, simT);
  G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
  const pts = Math.round((100 + Math.min(G.streak - 1, 10) * 25) * DIFFS[G.difficulty].mult);
  G.score += pts; G.levelScore += pts; G.totalFound++;
  if (G.hintTarget === i) G.hintTarget = -1;
  sfx.found(G.streak);
  for (const side of [0, 1]) burst(PX[side] + df.x, PY + df.y, side === panel ? 26 : 14);
  G.floaters.push({ x: PX[panel] + df.x, y: PY + df.y - df.r - 6, text: `+${pts}`, t: simT, col: '#ffe27a' });
  G.message = remain() === 0 ? 'That was the last one!' : `${remain()} to go — ${describe(df)}`;
  G.messageUntil = simT + 2.6;
  announce(`Found. ${G.found.size} of ${G.diffs.length} found, ${remain()} remain.`);
  if (remain() === 0) completeLevel();
}

function describe(df) {
  const names = {
    color: 'a colour changed', color2: 'a colour changed', hide: 'something vanished',
    extra: 'something extra appeared', move: 'something moved', flip: 'something flipped',
    grow: 'something grew', shrink: 'something shrank', label: 'a sign was rewritten', time: 'the clock lied',
  };
  return names[df.kind] || 'well spotted';
}

function wrongAt(panel, px, py) {
  const d = DIFFS[G.difficulty];
  G.streak = 0; G.mistakes++; G.levelMistakes++;
  G.timeLeft = Math.max(0, G.timeLeft - d.penalty);
  G.shake = 1; G.flash = 1;
  G.wrongs.push({ panel, x: px, y: py, t: simT });
  G.floaters.push({ x: PX[panel] + px, y: PY + py - 26, text: `−${d.penalty}s`, t: simT, col: '#ff8a7a' });
  G.message = `Not a difference — minus ${d.penalty} seconds`;
  G.messageUntil = simT + 2.2;
  sfx.wrong();
  announce(`Wrong. Minus ${d.penalty} seconds. ${remain()} remain.`);
  if (G.timeLeft <= 0) gameOver();
}

function useHint() {
  if (G.state !== 'play' || G.hintsLeft <= 0 || G.hintCd > 0 || remain() === 0) return;
  const open = G.diffs.map((_, i) => i).filter((i) => !G.found.has(i));
  G.hintTarget = open[Math.floor(Math.random() * open.length)];
  G.hintUntil = simT + 2.4;
  G.hintsLeft--; G.hintsUsed++; G.levelHints++;
  G.hintCd = 8; G.streak = 0;
  const cost = 50;
  G.score = Math.max(0, G.score - cost);
  G.message = 'The lantern ring shows one — look in both pictures';
  G.messageUntil = simT + 2.6;
  sfx.hint();
}

function completeLevel() {
  const timeBonus = Math.round(G.timeLeft * 4 * DIFFS[G.difficulty].mult);
  G.score += timeBonus; G.levelScore += timeBonus;
  G.totalDiffs += G.diffs.length;
  G.stars = 1 + (G.levelMistakes <= 2 ? 1 : 0) + (G.levelMistakes === 0 && G.levelHints === 0 ? 1 : 0);
  G.state = G.level >= LEVELS - 1 ? 'win' : 'complete';
  G.message = 'All differences found!'; G.messageUntil = simT + 99;
  if (G.score > G.best) { G.best = G.score; localStorage.setItem('twin-harbor-best', String(G.best)); }
  sfx.levelWin(); if (G.state === 'win') setTimeout(() => sfx.fanfare(), 450);
  for (let i = 0; i < 90; i++) burst(140 + Math.random() * 1000, 120 + Math.random() * 300, 1, true);
  announce(G.state === 'win' ? 'Campaign complete!' : 'Level complete!');
}

function gameOver() {
  G.state = 'over'; G.totalDiffs += G.diffs.length;
  sfx.lose();
  announce('Time up.');
}

function burst(x, y, n, confetti = false) {
  const cols = ['#ffe27a', '#7ae2c3', '#ff9ecb', '#8ec9ff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = confetti ? 40 + Math.random() * 130 : 60 + Math.random() * 190;
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (confetti ? 60 : 40),
      life: 0.7 + Math.random() * 0.7, t: 0, r: 2 + Math.random() * 3.4,
      col: cols[Math.floor(Math.random() * cols.length)],
    });
  }
}

// ---------- input ----------
let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  view.scale = Math.min(innerWidth / W, innerHeight / H) * dpr;
  view.ox = (innerWidth * dpr - W * view.scale) / 2;
  view.oy = (innerHeight * dpr - H * view.scale) / 2;
}
addEventListener('resize', resize); resize();

function toGame(e) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return { x: (e.clientX * dpr - view.ox) / view.scale, y: (e.clientY * dpr - view.oy) / view.scale };
}
function panelAt(x, y) {
  for (let side = 0; side < 2; side++)
    if (x >= PX[side] && x < PX[side] + PW && y >= PY && y < PY + PH)
      return { panel: side, px: x - PX[side], py: y - PY };
  return null;
}
canvas.addEventListener('pointermove', (e) => {
  const p = toGame(e); G.mouse.x = p.x; G.mouse.y = p.y;
  const hit = panelAt(p.x, p.y);
  G.mouse.panel = hit ? hit.panel : -1;
  if (hit) { G.mouse.px = hit.px; G.mouse.py = hit.py; }
});
canvas.addEventListener('pointerdown', (e) => {
  audioInit(); startPad();
  const p = toGame(e);
  for (const b of G.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
  }
  const hit = panelAt(p.x, p.y);
  if (hit && G.state === 'play') {
    G.cursor.panel = hit.panel; G.cursor.x = hit.px; G.cursor.y = hit.py; G.cursor.active = false;
    markAt(hit.panel, hit.px, hit.py);
  }
});
addEventListener('keydown', (e) => {
  audioInit(); startPad();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (G.state === 'title') {
    if (k === '1') G.difficulty = 'casual';
    else if (k === '2') G.difficulty = 'normal';
    else if (k === '3') G.difficulty = 'expert';
    else if (k === 'enter' || k === ' ') startLevel(0, false);
    return;
  }
  if (k === 'p' || k === 'escape') {
    if (G.state === 'play') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'play';
    return;
  }
  if (G.state === 'complete' && (k === 'enter' || k === ' ')) { startLevel(G.level + 1); return; }
  if ((G.state === 'win' || G.state === 'over') && (k === 'enter' || k === ' ')) { G.state = 'title'; return; }
  if (G.state !== 'play') return;
  const step = e.shiftKey ? 4 : 15;
  G.cursor.active = true;
  if (k === 'arrowleft') G.cursor.x = Math.max(8, G.cursor.x - step);
  else if (k === 'arrowright') G.cursor.x = Math.min(PW - 8, G.cursor.x + step);
  else if (k === 'arrowup') G.cursor.y = Math.max(8, G.cursor.y - step);
  else if (k === 'arrowdown') G.cursor.y = Math.min(PH - 8, G.cursor.y + step);
  else if (k === 'tab') { e.preventDefault(); G.cursor.panel = 1 - G.cursor.panel; }
  else if (k === 'enter' || k === ' ') markAt(G.cursor.panel, G.cursor.x, G.cursor.y);
  else if (k === 'h') useHint();
  else if (k === 'r') startLevel(G.level, G.level > 0);
  else if (k === 'l') G.lens = !G.lens;
});

// ---------- drawing ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, col, align = 'center', font = 'Georgia, serif', weight = 'bold') {
  ctx.fillStyle = col; ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}
function button(x, y, w, h, label, fn, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const dis = opts.disabled;
  ctx.save();
  if (opts.primary) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hover && !dis ? '#ffd97a' : '#f2b93d'); g.addColorStop(1, '#d98a2b');
    ctx.fillStyle = dis ? '#6b6257' : g;
  } else ctx.fillStyle = hover && !dis ? 'rgba(255,226,160,0.28)' : 'rgba(255,248,230,0.12)';
  rr(x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = opts.primary ? 'rgba(120,70,10,0.6)' : 'rgba(255,226,160,0.55)';
  ctx.lineWidth = 1.6; rr(x, y, w, h, h / 2); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 17, dis ? '#a89c8c' : opts.primary ? '#4a2c08' : '#ffe9b8', 'center', 'Verdana, sans-serif');
  ctx.restore();
  if (!dis) G.buttons.push({ x, y, w, h, fn });
}
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

function drawPanels() {
  const shakeX = G.shake > 0 ? Math.sin(simT * 70) * 5 * G.shake : 0;
  for (let side = 0; side < 2; side++) {
    const pc = panels[side].getContext('2d');
    pc.clearRect(0, 0, PW, PH);
    drawScene(pc, G.inst, side, G.diffMap, simT);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#10182b'; rr(PX[side] - 5 + shakeX, PY - 5, PW + 10, PH + 10, 16); ctx.fill();
    ctx.restore();
    ctx.save();
    rr(PX[side] + shakeX, PY, PW, PH, 12); ctx.clip();
    ctx.drawImage(panels[side], PX[side] + shakeX, PY);
    // panel label ribbon
    ctx.fillStyle = 'rgba(16,24,43,0.72)';
    rr(PX[side] + 12 + shakeX, PY + 10, side === 0 ? 118 : 132, 28, 14); ctx.fill();
    text(side === 0 ? '◈ ORIGINAL' : '◈ THE TWIN', PX[side] + (side === 0 ? 71 : 78) + shakeX, PY + 25, 14, '#ffe9b8', 'center', 'Verdana, sans-serif');
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,217,122,0.5)'; ctx.lineWidth = 2;
    rr(PX[side] - 5 + shakeX, PY - 5, PW + 10, PH + 10, 16); ctx.stroke();
  }
  // found markers on BOTH panels
  for (const i of G.found) {
    const df = G.diffs[i];
    const age = simT - (G.foundAt.get(i) || 0);
    const pop = age < 0.35 ? 1 + Math.sin(age / 0.35 * Math.PI) * 0.35 : 1;
    for (let side = 0; side < 2; side++) {
      const mx = PX[side] + df.x + (side === 1 && df.kind === 'move' ? df.dx : 0) + shakeX;
      const my = PY + df.y + (side === 1 && df.kind === 'move' ? df.dy : 0);
      const r = df.r * 0.92 * pop;
      ctx.save();
      ctx.strokeStyle = 'rgba(20,60,40,0.55)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#37e08b'; ctx.lineWidth = 3.6;
      ctx.setLineDash([11, 7]); ctx.lineDashOffset = -simT * 26;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      // check badge
      ctx.fillStyle = '#1d9e63'; ctx.beginPath(); ctx.arc(mx + r * 0.72, my - r * 0.72, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = '#eafff3'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx + r * 0.72 - 5, my - r * 0.72);
      ctx.lineTo(mx + r * 0.72 - 1.4, my - r * 0.72 + 4);
      ctx.lineTo(mx + r * 0.72 + 5.4, my - r * 0.72 - 4.4);
      ctx.stroke();
      ctx.restore();
    }
  }
  // hint rings
  if (G.hintTarget >= 0 && simT < G.hintUntil && !G.found.has(G.hintTarget)) {
    const df = G.diffs[G.hintTarget];
    const ph = (simT * 1.6) % 1;
    for (let side = 0; side < 2; side++) {
      const mx = PX[side] + df.x + shakeX, my = PY + df.y;
      ctx.strokeStyle = `rgba(255,217,122,${1 - ph})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(mx, my, 16 + ph * 52, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,217,122,0.9)'; ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(mx, my, df.r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // wrong marks
  for (const w of G.wrongs) {
    const age = simT - w.t; if (age > 0.9) continue;
    const mx = PX[w.panel] + w.x + shakeX, my = PY + w.y;
    ctx.strokeStyle = `rgba(255,90,74,${1 - age / 0.9})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx - 13, my - 13); ctx.lineTo(mx + 13, my + 13);
    ctx.moveTo(mx + 13, my - 13); ctx.lineTo(mx - 13, my + 13);
    ctx.stroke();
  }
  // keyboard cursor + ghost on the twin
  if (G.state === 'play' && G.cursor.active) {
    for (let side = 0; side < 2; side++) {
      const mx = PX[side] + G.cursor.x, my = PY + G.cursor.y;
      const main = side === G.cursor.panel;
      ctx.strokeStyle = main ? '#ffe27a' : 'rgba(255,226,122,0.45)';
      ctx.lineWidth = main ? 3 : 2;
      ctx.beginPath(); ctx.arc(mx, my, 17, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mx - 25, my); ctx.lineTo(mx - 10, my); ctx.moveTo(mx + 10, my); ctx.lineTo(mx + 25, my);
      ctx.moveTo(mx, my - 25); ctx.lineTo(mx, my - 10); ctx.moveTo(mx, my + 10); ctx.lineTo(mx, my + 25);
      ctx.stroke();
      if (main) { ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, 7); ctx.fill(); }
    }
  }
  // magnifier lens
  if (G.state === 'play' && G.lens && G.mouse.panel >= 0) drawLens(G.mouse.panel, G.mouse.px, G.mouse.py);
}

function drawLens(side, px, py) {
  const R = 78, zoom = 1.9;
  const cx = PX[side] + px, cy = PY + py;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
  ctx.fillStyle = '#000'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const src = R / zoom;
  ctx.drawImage(panels[side], px - src, py - src, src * 2, src * 2, cx - R, cy - R, R * 2, R * 2);
  // markers inside lens (scaled)
  for (const i of G.found) {
    const df = G.diffs[i];
    const mx = cx + (df.x - px) * zoom, my = cy + (df.y - py) * zoom;
    if (Math.hypot(mx - cx, my - cy) < R + 40) {
      ctx.strokeStyle = '#37e08b'; ctx.lineWidth = 3.4; ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.arc(mx, my, df.r * 0.92 * zoom, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  const sheen = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  // brass rim + handle
  const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  rim.addColorStop(0, '#ffe9a8'); rim.addColorStop(0.5, '#c9962e'); rim.addColorStop(1, '#8a5f14');
  ctx.strokeStyle = rim; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,8,0.7)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + (R + 4) * 0.72, cy + (R + 4) * 0.72);
  ctx.lineTo(cx + (R + 44) * 0.72, cy + (R + 44) * 0.72);
  ctx.stroke();
  ctx.strokeStyle = '#a5713f'; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + (R + 8) * 0.72, cy + (R + 8) * 0.72);
  ctx.lineTo(cx + (R + 40) * 0.72, cy + (R + 40) * 0.72);
  ctx.stroke();
  // crosshair in lens
  ctx.strokeStyle = 'rgba(255,226,122,0.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy); ctx.lineTo(cx - 4, cy); ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 12, cy);
  ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 12);
  ctx.stroke();
}

function drawHUD() {
  const def = G.inst.def;
  text('TWIN HARBOR', 24, 30, 27, '#ffe9b8', 'left');
  text(`${def.name} · Level ${G.level + 1}/${LEVELS}`, 24, 58, 15, '#b9c8e2', 'left', 'Verdana, sans-serif', 'normal');
  // centre counter — the heart of the game
  const label = `${G.found.size} of ${G.diffs.length} found · ${remain()} remain`;
  ctx.fillStyle = 'rgba(255,217,122,0.14)'; rr(440, 12, 400, 52, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.6)'; ctx.lineWidth = 1.8; rr(440, 12, 400, 52, 26); ctx.stroke();
  text(label, 640, 39, 26, '#ffe27a');
  // timer
  const low = G.timeLeft <= 20 && G.state === 'play';
  const pulse = low ? 1 + Math.sin(simT * 8) * 0.06 : 1;
  ctx.save(); ctx.translate(952, 38); ctx.scale(pulse, pulse);
  text('◷ ' + fmtTime(G.timeLeft), 0, 0, 30, low ? '#ff8a7a' : '#eaf2ff', 'center', 'Verdana, sans-serif');
  ctx.restore();
  // timer bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(872, 62, 160, 7, 3.5); ctx.fill();
  const frac = Math.max(0, G.timeLeft / G.timeTotal);
  ctx.fillStyle = frac < 0.15 ? '#ff6a55' : frac < 0.35 ? '#f2b93d' : '#37e08b';
  if (frac > 0) { rr(872, 62, 160 * frac, 7, 3.5); ctx.fill(); }
  text(`Score ${G.score.toLocaleString()}`, 1256, 30, 24, '#ffe9b8', 'right', 'Verdana, sans-serif');
  text(G.streak >= 2 ? `Streak ×${G.streak} 🔥` : `Best ${G.best.toLocaleString()}`, 1256, 58, 15,
    G.streak >= 2 ? '#ffb37a' : '#b9c8e2', 'right', 'Verdana, sans-serif', 'normal');
}

function drawBottom() {
  // progress pips
  const n = G.diffs.length, gap = 30, x0 = 640 - (n - 1) * gap / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * gap;
    if (G.found.has(i)) {
      ctx.fillStyle = '#37e08b'; ctx.beginPath(); ctx.arc(x, 660, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0c2e1e'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 4.4, 660); ctx.lineTo(x - 1.2, 663.6); ctx.lineTo(x + 4.8, 656.4); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,233,184,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, 660, 10, 0, 7); ctx.stroke();
      text('?', x, 661, 13, 'rgba(255,233,184,0.8)', 'center', 'Verdana, sans-serif');
    }
  }
  const msg = simT < G.messageUntil ? G.message : 'Click a difference in either picture — colours, missing things, moved things, lying signs…';
  text(msg, 640, 694, 16.5, '#d7e2f4', 'center', 'Verdana, sans-serif', 'normal');
  if (G.state === 'play' || G.state === 'paused') {
    const hintLabel = G.hintCd > 0 ? `💡 Hint (${Math.ceil(G.hintCd)}s)` : `💡 Hint ×${G.hintsLeft} [H]`;
    button(24, 646, 168, 42, hintLabel, useHint, { disabled: G.hintsLeft <= 0 || G.hintCd > 0, size: 16 });
    button(204, 646, 118, 42, G.state === 'paused' ? '▶ Resume' : '⏸ Pause', () => { G.state = G.state === 'paused' ? 'play' : 'paused'; }, { size: 16 });
    button(958, 646, 140, 42, G.lens ? '🔍 Lens on' : '🔍 Lens off', () => { G.lens = !G.lens; }, { size: 16 });
    button(1110, 646, 146, 42, isMuted() ? '🔇 Muted' : '🔊 Sound', () => setMuted(!isMuted()), { size: 16 });
  }
}

function overlayCard(w, h) {
  ctx.fillStyle = 'rgba(10,14,28,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#1d2a4a'); g.addColorStop(1, '#131e38');
  ctx.fillStyle = g; rr(x, y, w, h, 24); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,122,0.65)'; ctx.lineWidth = 2; rr(x, y, w, h, 24); ctx.stroke();
  return { x, y };
}
function stars(cx, y, n, size = 30) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size * 2.1);
    ctx.fillStyle = i < n ? '#ffd94d' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? size * 0.45 : size;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
}

function drawTitle() {
  drawPanels();
  ctx.fillStyle = 'rgba(10,14,28,0.45)'; ctx.fillRect(0, 0, W, H);
  const { x, y } = overlayCard(760, 560);
  text('TWIN HARBOR', 640, y + 74, 64, '#ffe27a');
  text('— The Mirrored Market —', 640, y + 122, 24, '#b9c8e2', 'center', 'Georgia, serif', 'italic');
  text('Two pictures, almost the same. Somewhere between them,', 640, y + 168, 18, '#eaf2ff', 'center', 'Verdana, sans-serif', 'normal');
  text('things changed colour, vanished, moved — or started lying.', 640, y + 194, 18, '#eaf2ff', 'center', 'Verdana, sans-serif', 'normal');
  text('Find every difference across 8 scenes before the clock runs out.', 640, y + 220, 18, '#eaf2ff', 'center', 'Verdana, sans-serif', 'normal');
  // difficulty picker
  const keys = ['casual', 'normal', 'expert'];
  keys.forEach((k, i) => {
    const bx = 640 - 300 + i * 208, bw = 192;
    const sel = G.difficulty === k;
    ctx.fillStyle = sel ? 'rgba(255,217,122,0.26)' : 'rgba(255,248,230,0.08)';
    rr(bx, y + 252, bw, 84, 16); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd94d' : 'rgba(255,233,184,0.4)'; ctx.lineWidth = sel ? 2.6 : 1.6;
    rr(bx, y + 252, bw, 84, 16); ctx.stroke();
    const d = DIFFS[k];
    text(d.label, bx + bw / 2, y + 278, 21, sel ? '#ffe27a' : '#eaf2ff', 'center', 'Verdana, sans-serif');
    text(`${d.diffs}+ diffs · ${fmtTime(d.time)}`, bx + bw / 2, y + 304, 14, '#b9c8e2', 'center', 'Verdana, sans-serif', 'normal');
    text(`${d.hints} hints · −${d.penalty}s wrong`, bx + bw / 2, y + 324, 14, '#b9c8e2', 'center', 'Verdana, sans-serif', 'normal');
    G.buttons.push({ x: bx, y: y + 252, w: bw, h: 84, fn: () => { G.difficulty = k; sfx.click(); } });
  });
  button(640 - 150, y + 362, 300, 58, '▶  Start hunting', () => startLevel(0, false), { primary: true, size: 22 });
  text('Mouse: click a difference · hover for the magnifier lens', 640, y + 458, 15.5, '#b9c8e2', 'center', 'Verdana, sans-serif', 'normal');
  text('Keyboard: arrows move the ring · Tab switches picture · Enter marks · H hint · P pause · R restart', 640, y + 484, 15.5, '#b9c8e2', 'center', 'Verdana, sans-serif', 'normal');
  if (G.best > 0) text(`Best score ${G.best.toLocaleString()}`, 640, y + 518, 16, '#ffe9b8', 'center', 'Verdana, sans-serif');
}

function drawEnd(kind) {
  drawPanels();
  const win = kind === 'win', over = kind === 'over';
  const { y } = overlayCard(640, win || over ? 500 : 460);
  if (win) { text('🏆', 640, y + 76, 62, '#ffd94d'); text('Harbor Master!', 640, y + 140, 46, '#ffe27a'); }
  else if (over) { text('⏰', 640, y + 76, 56, '#ff8a7a'); text('Time up!', 640, y + 140, 46, '#ffb3a3'); }
  else { text('Scene clear!', 640, y + 72, 46, '#ffe27a'); stars(640, y + 132, G.stars); }
  const rows = win || over
    ? [
      ['Final score', G.score.toLocaleString()],
      ['Differences found', `${G.totalFound}`],
      ['Best streak', `×${G.bestStreak}`],
      ['Mistakes', `${G.mistakes}`],
      ['Hints used', `${G.hintsUsed}`],
      ['Best score ever', G.best.toLocaleString()],
    ]
    : [
      ['Level score', `+${G.levelScore.toLocaleString()}`],
      ['Time left', fmtTime(G.timeLeft)],
      ['Mistakes', `${G.levelMistakes}`],
      ['Hints used', `${G.levelHints}`],
      ['Total score', G.score.toLocaleString()],
    ];
  rows.forEach(([k, v], i) => {
    const ry = y + (win || over ? 196 : 192) + i * 38;
    text(k, 470, ry, 18, '#b9c8e2', 'left', 'Verdana, sans-serif', 'normal');
    text(v, 810, ry, 19, '#ffe9b8', 'right', 'Verdana, sans-serif');
  });
  if (win) text(G.mistakes === 0 ? 'Flawless eyes. The twin never stood a chance.' : 'Every mirrored scene, unmasked.', 640, y + 412, 17, '#d7e2f4', 'center', 'Georgia, serif', 'italic');
  if (over) text(`${remain()} difference${remain() === 1 ? '' : 's'} stayed hidden in ${G.inst.def.name}.`, 640, y + 412, 17, '#d7e2f4', 'center', 'Georgia, serif', 'italic');
  if (kind === 'complete') {
    button(640 - 260, y + 392, 250, 54, '▶ Next scene', () => startLevel(G.level + 1), { primary: true, size: 20 });
    button(640 + 10, y + 392, 250, 54, 'Title', () => { G.state = 'title'; }, { size: 20 });
  } else if (over) {
    button(640 - 260, y + 432, 250, 54, '↻ Retry scene', () => startLevel(G.level, G.level > 0), { primary: true, size: 20 });
    button(640 + 10, y + 432, 250, 54, 'Title', () => { G.state = 'title'; }, { size: 20 });
  } else {
    button(640 - 260, y + 432, 250, 54, '▶ Play again', () => startLevel(0, false), { primary: true, size: 20 });
    button(640 + 10, y + 432, 250, 54, 'Title', () => { G.state = 'title'; }, { size: 20 });
  }
}

function draw() {
  G.buttons = [];
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#16223f'); bg.addColorStop(0.55, '#10182b'); bg.addColorStop(1, '#0b1120');
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  ctx.fillStyle = '#0b1120'; ctx.fillRect(-view.ox / view.scale, -view.oy / view.scale, innerWidth * 2, innerHeight * 2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // faint stars in the frame
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % H;
    ctx.fillStyle = `rgba(255,240,200,${0.12 + 0.1 * Math.sin(simT * 2 + i)})`;
    ctx.beginPath(); ctx.arc(sx, sy, 1.3, 0, 7); ctx.fill();
  }
  if (G.state === 'title') { drawTitle(); drawFx(); return; }
  drawHUD();
  drawPanels();
  drawBottom();
  // level intro banner
  if (G.state === 'play' && simT < G.introUntil) {
    const a = Math.min(1, (G.introUntil - simT) / 0.7);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(13,20,38,0.82)'; rr(390, 300, 500, 108, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.7)'; ctx.lineWidth = 2; rr(390, 300, 500, 108, 20); ctx.stroke();
    text(G.inst.def.name, 640, 338, 38, '#ffe27a');
    text(G.inst.def.sub, 640, 376, 18, '#b9c8e2', 'center', 'Georgia, serif', 'italic');
    ctx.restore();
  }
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,60,40,${G.flash * 0.13})`; ctx.fillRect(0, 0, W, H);
  }
  drawFx();
  if (G.state === 'paused') {
    const { y } = overlayCard(520, 380);
    text('Paused', 640, y + 74, 44, '#ffe27a');
    text('The twin waits. It is very patient.', 640, y + 122, 17, '#b9c8e2', 'center', 'Georgia, serif', 'italic');
    button(640 - 140, y + 162, 280, 54, '▶ Resume', () => { G.state = 'play'; }, { primary: true, size: 20 });
    button(640 - 140, y + 232, 280, 50, '↻ Restart scene', () => startLevel(G.level, G.level > 0), { size: 18 });
    button(640 - 140, y + 296, 280, 50, 'Title', () => { G.state = 'title'; }, { size: 18 });
  }
  if (G.state === 'complete') drawEnd('complete');
  if (G.state === 'win') drawEnd('win');
  if (G.state === 'over') drawEnd('over');
}

function drawFx() {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    const age = simT - f.t; if (age > 1.3) continue;
    ctx.globalAlpha = 1 - age / 1.3;
    text(f.text, f.x, f.y - age * 44, 24, f.col, 'center', 'Verdana, sans-serif');
  }
  ctx.globalAlpha = 1;
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) {
    simT += dt;
    if (G.state === 'play') {
      G.timeLeft -= dt;
      G.hintCd = Math.max(0, G.hintCd - dt);
      const sec = Math.ceil(G.timeLeft);
      if (sec <= 10 && sec !== G.lastTickSec && sec > 0) { G.lastTickSec = sec; sfx.tick(); }
      if (G.timeLeft <= 0) { G.timeLeft = 0; gameOver(); }
    }
    G.shake = Math.max(0, G.shake - dt * 3.2);
    G.flash = Math.max(0, G.flash - dt * 2.6);
    for (const p of G.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 0.985; }
    G.particles = G.particles.filter((p) => p.t < p.life);
    G.floaters = G.floaters.filter((f) => simT - f.t < 1.3);
    G.wrongs = G.wrongs.filter((w) => simT - w.t < 0.9);
  }
  draw();
  requestAnimationFrame(frame);
}

// ---------- boot / screenshot states ----------
function boot() {
  // title backdrop scene
  G.inst = buildScene(SCENES[0], G.seedBase);
  G.diffs = makeDiffs(G.inst, 9, G.seedBase ^ 0x9e37);
  G.diffMap = new Map(G.diffs.map((d) => [d.slot, d]));
  if (SHOT === 'cover') {
    startLevel(0, false);
    G.score = 825; G.streak = 4; G.timeLeft = 138; G.hintsLeft = 2;
    for (let i = 0; i < 4; i++) { G.found.add(i); G.foundAt.set(i, simT - 1); }
    G.introUntil = 0; G.message = '4 found — 5 still hiding. The lens never lies.';
    G.messageUntil = simT + 99;
    const target = G.diffs[5];
    G.mouse.panel = 1; G.mouse.px = target.x; G.mouse.py = target.y;
    G.mouse.x = PX[1] + target.x; G.mouse.y = PY + target.y;
  } else if (SHOT === 'scene') {
    startLevel(2, false);
    G.score = 2140; G.streak = 3; G.timeLeft = 121; G.hintsLeft = 2;
    for (let i = 0; i < 3; i++) { G.found.add(i); G.foundAt.set(i, simT - 1); }
    G.introUntil = 0; G.message = 'Lantern Festival — 3 found, the rest are glowing somewhere.';
    G.messageUntil = simT + 99;
    G.mouse.panel = -1;
  } else if (SHOT === 'win') {
    startLevel(7, false);
    G.score = 9840; G.best = Math.max(G.best, 9840);
    G.totalFound = 76; G.bestStreak = 11; G.mistakes = 4; G.hintsUsed = 3;
    for (let i = 0; i < G.diffs.length; i++) { G.found.add(i); G.foundAt.set(i, simT - 1); }
    G.stars = 3; G.state = 'win'; G.mouse.panel = -1;
  } else if (SHOT === 'title') {
    G.state = 'title';
  }
  requestAnimationFrame(frame);
}
boot();

// smoke-test / debug handle
window.TWIN = { G, startLevel, markAt, useHint, SCENES };
