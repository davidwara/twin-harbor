// TWIN HARBOR — procedural mirrored scenes. Every picture is drawn from a
// list of "slots" (stalls, people, boats, signs...). The right-hand panel is
// the same scene with a seeded set of slot mutations applied: a colour swap,
// a missing or extra object, a moved object, a changed sign, a flip, a resize.
// Backdrop texture is generated once per scene instance, so both panels share
// every speckle — only the chosen differences ever differ.

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALT = ['#e2483d', '#f2a03d', '#f7d154', '#57b25e', '#2ea8a0', '#3d7bd6', '#7a5fd0', '#e56aa7', '#8a5a33', '#f4f1e6'];
export function altColor(col, r) {
  let c = ALT[Math.floor(r() * ALT.length)];
  if (c.toLowerCase() === String(col).toLowerCase()) c = ALT[(ALT.indexOf(c) + 3) % ALT.length];
  return c;
}

// ---------- tiny drawing helpers ----------
function rr(c, x, y, w, h, rad) {
  c.beginPath();
  c.moveTo(x + rad, y); c.arcTo(x + w, y, x + w, y + h, rad); c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad); c.arcTo(x, y, x + w, y, rad); c.closePath();
}
function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fill(); }
function line(c, x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
function shadow(c, x, y, rx) { ell(c, x, y, rx, rx * 0.22, 'rgba(20,16,40,0.18)'); }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// ---------- element painters (x,y = anchor, s = scale) ----------
const PAINT = {
  sun(c, x, y, s, col, c2, label, v, t) {
    const g = c.createRadialGradient(x, y, 4, x, y, 58 * s);
    g.addColorStop(0, 'rgba(255,236,170,0.85)'); g.addColorStop(1, 'rgba(255,236,170,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 58 * s, 0, 7); c.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.05;
      line(c, x + Math.cos(a) * 30 * s, y + Math.sin(a) * 30 * s, x + Math.cos(a) * (40 + (i % 2) * 7) * s, y + Math.sin(a) * (40 + (i % 2) * 7) * s, col, 4 * s);
    }
    circ(c, x, y, 27 * s, col); circ(c, x, y, 21 * s, shade(col, 1.18));
    circ(c, x - 7 * s, y - 3 * s, 2.6 * s, '#8a5a1d'); circ(c, x + 7 * s, y - 3 * s, 2.6 * s, '#8a5a1d');
    c.strokeStyle = '#8a5a1d'; c.lineWidth = 2.4 * s; c.beginPath(); c.arc(x, y + 3 * s, 9 * s, 0.25, Math.PI - 0.25); c.stroke();
  },
  moon(c, x, y, s, col, c2, label, v, t) {
    const g = c.createRadialGradient(x, y, 4, x, y, 62 * s);
    g.addColorStop(0, 'rgba(240,240,210,0.5)'); g.addColorStop(1, 'rgba(240,240,210,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 62 * s, 0, 7); c.fill();
    circ(c, x, y, 28 * s, col);
    circ(c, x - 10 * s, y - 8 * s, 5 * s, shade(col, 0.88)); circ(c, x + 9 * s, y + 10 * s, 4 * s, shade(col, 0.9));
    circ(c, x + 13 * s, y - 12 * s, 3 * s, shade(col, 0.86)); circ(c, x - 4 * s, y + 15 * s, 3.4 * s, shade(col, 0.9));
    circ(c, x - 6 * s, y - 2 * s, 2.2 * s, '#7a7a5e'); circ(c, x + 6 * s, y - 2 * s, 2.2 * s, '#7a7a5e');
    c.strokeStyle = '#7a7a5e'; c.lineWidth = 2 * s; c.beginPath(); c.arc(x, y + 4 * s, 8 * s, 0.3, Math.PI - 0.3); c.stroke();
  },
  cloud(c, x, y, s, col) {
    ell(c, x, y, 42 * s, 17 * s, col); ell(c, x - 26 * s, y + 5 * s, 27 * s, 13 * s, col);
    ell(c, x + 27 * s, y + 5 * s, 29 * s, 14 * s, col); ell(c, x - 4 * s, y - 11 * s, 26 * s, 16 * s, col);
    ell(c, x, y + 10 * s, 38 * s, 10 * s, shade(col, 0.92));
  },
  bird(c, x, y, s, col, c2, label, v, t) {
    const flap = Math.sin(t * 6 + v * 2.1) * 7 * s;
    ell(c, x, y, 15 * s, 8.5 * s, col);
    circ(c, x + 13 * s, y - 5 * s, 6.5 * s, col);
    poly(c, [[x + 18 * s, y - 6 * s], [x + 27 * s, y - 3.5 * s], [x + 18 * s, y - 1 * s]], '#f2a03d');
    circ(c, x + 15 * s, y - 6.5 * s, 1.7 * s, '#1c2430');
    poly(c, [[x - 13 * s, y - 2 * s], [x - 26 * s, y - 9 * s], [x - 24 * s, y + 2 * s], [x - 13 * s, y + 4 * s]], shade(col, 0.82));
    c.fillStyle = shade(col, 0.78); c.beginPath();
    c.moveTo(x - 4 * s, y - 3 * s); c.quadraticCurveTo(x + 2 * s, y - 20 * s - flap, x + 14 * s, y - 12 * s - flap);
    c.quadraticCurveTo(x + 6 * s, y - 2 * s, x - 4 * s, y - 3 * s); c.fill();
    ell(c, x + 2 * s, y + 4 * s, 10 * s, 5 * s, 'rgba(255,255,255,0.75)');
  },
  balloon(c, x, y, s, col, c2, label, v, t) {
    const sway = Math.sin(t * 1.6 + v * 1.7) * 3 * s;
    line(c, x + sway, y + 26 * s, x, y + 58 * s, 'rgba(40,36,60,0.65)', 1.6 * s);
    ell(c, x + sway, y, 21 * s, 26 * s, col);
    ell(c, x + sway - 7 * s, y - 9 * s, 6 * s, 10 * s, 'rgba(255,255,255,0.45)');
    poly(c, [[x + sway - 4 * s, y + 25 * s], [x + sway + 4 * s, y + 25 * s], [x + sway, y + 31 * s]], shade(col, 0.8));
    if (v % 2) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(x + sway, y, 21 * s, 7 * s, 0, 0, 7); c.fill(); }
  },
  house(c, x, y, s, col, c2, label, v) {
    shadow(c, x, y + 3 * s, 52 * s);
    c.fillStyle = col; c.fillRect(x - 42 * s, y - 78 * s, 84 * s, 78 * s);
    c.fillStyle = shade(col, 0.9); c.fillRect(x - 42 * s, y - 14 * s, 84 * s, 14 * s);
    poly(c, [[x - 52 * s, y - 76 * s], [x, y - 118 * s], [x + 52 * s, y - 76 * s]], c2);
    poly(c, [[x - 52 * s, y - 76 * s], [x, y - 118 * s], [x + 8 * s, y - 76 * s]], shade(c2, 1.12));
    c.fillStyle = '#9a8f85'; c.fillRect(x + 24 * s, y - 112 * s, 13 * s, 26 * s);
    c.fillStyle = '#7c7268'; c.fillRect(x + 22 * s, y - 116 * s, 17 * s, 6 * s);
    // door + windows
    c.fillStyle = shade(c2, 0.75); rr(c, x - 11 * s, y - 44 * s, 22 * s, 44 * s, 9 * s); c.fill();
    circ(c, x + 6 * s, y - 22 * s, 2.2 * s, '#f7d154');
    for (const wx of [-30, 19]) {
      c.fillStyle = '#fff8e6'; c.fillRect(x + wx * s, y - 66 * s, 20 * s, 24 * s);
      c.fillStyle = v % 2 ? '#ffd97a' : '#a8d4e8'; c.fillRect(x + (wx + 2.5) * s, y - 63.5 * s, 15 * s, 19 * s);
      line(c, x + (wx + 10) * s, y - 66 * s, x + (wx + 10) * s, y - 42 * s, '#fff8e6', 2.4 * s);
      line(c, x + wx * s, y - 54 * s, x + (wx + 20) * s, y - 54 * s, '#fff8e6', 2.4 * s);
      c.fillStyle = shade(c2, 0.85); c.fillRect(x + (wx - 2) * s, y - 42 * s, 24 * s, 4 * s);
      circ(c, x + (wx + 4) * s, y - 44 * s, 3 * s, '#e56aa7'); circ(c, x + (wx + 11) * s, y - 45 * s, 3 * s, '#e2483d'); circ(c, x + (wx + 17) * s, y - 44 * s, 3 * s, '#f7d154');
    }
    circ(c, x, y - 88 * s, 8 * s, '#fff8e6'); circ(c, x, y - 88 * s, 5.5 * s, '#a8d4e8');
  },
  tower(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 3 * s, 40 * s);
    c.fillStyle = col; c.fillRect(x - 30 * s, y - 168 * s, 60 * s, 168 * s);
    c.fillStyle = shade(col, 0.88);
    for (let i = 0; i < 6; i++) c.fillRect(x - 30 * s, y - (30 + i * 26) * s, 60 * s, 3 * s);
    poly(c, [[x - 40 * s, y - 166 * s], [x, y - 222 * s], [x + 40 * s, y - 166 * s]], c2);
    line(c, x, y - 222 * s, x, y - 240 * s, '#5a4a3a', 3 * s);
    poly(c, [[x, y - 240 * s], [x + 24 * s, y - 233 * s], [x, y - 226 * s]], c2 === '#e2483d' ? '#3d7bd6' : '#e2483d');
    circ(c, x, y - 132 * s, 21 * s, '#fff8e6');
    c.strokeStyle = '#5a4a3a'; c.lineWidth = 3 * s; c.beginPath(); c.arc(x, y - 132 * s, 21 * s, 0, 7); c.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; circ(c, x + Math.cos(a) * 16.5 * s, y - 132 * s + Math.sin(a) * 16.5 * s, 1.6 * s, '#5a4a3a'); }
    const ha = -2.2 + (v || 0), ma = 0.7 + (v || 0) * 2;
    line(c, x, y - 132 * s, x + Math.cos(ha) * 11 * s, y - 132 * s + Math.sin(ha) * 11 * s, '#333', 3.4 * s);
    line(c, x, y - 132 * s, x + Math.cos(ma) * 16 * s, y - 132 * s + Math.sin(ma) * 16 * s, '#333', 2.4 * s);
    circ(c, x, y - 132 * s, 2.6 * s, '#e2483d');
    c.fillStyle = shade(c2, 0.7); rr(c, x - 12 * s, y - 48 * s, 24 * s, 48 * s, 11 * s); c.fill();
    c.fillStyle = '#ffd97a'; rr(c, x - 8 * s, y - 92 * s, 16 * s, 24 * s, 7 * s); c.fill();
  },
  lighthouse(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 3 * s, 34 * s);
    for (let i = 0; i < 5; i++) {
      const w0 = 30 - i * 3.4, w1 = 30 - (i + 1) * 3.4;
      poly(c, [[x - w0 * s, y - i * 30 * s], [x + w0 * s, y - i * 30 * s], [x + w1 * s, y - (i + 1) * 30 * s], [x - w1 * s, y - (i + 1) * 30 * s]], i % 2 ? col : '#f4f1e6');
    }
    c.fillStyle = '#3a4152'; c.fillRect(x - 20 * s, y - 162 * s, 40 * s, 8 * s);
    c.fillStyle = '#ffd97a'; c.fillRect(x - 13 * s, y - 184 * s, 26 * s, 22 * s);
    line(c, x, y - 184 * s, x, y - 162 * s, '#3a4152', 3 * s);
    poly(c, [[x - 19 * s, y - 184 * s], [x, y - 204 * s], [x + 19 * s, y - 184 * s]], c2);
    const beam = 0.35 + 0.1 * Math.sin(t * 0.9);
    c.fillStyle = `rgba(255,230,150,${beam})`;
    poly(c, [[x + 12 * s, y - 178 * s], [x + 130 * s, y - 196 * s], [x + 130 * s, y - 148 * s], [x + 12 * s, y - 166 * s]], `rgba(255,230,150,${beam})`);
    c.fillStyle = '#3a4152'; rr(c, x - 8 * s, y - 34 * s, 16 * s, 34 * s, 7 * s); c.fill();
    circ(c, x, y - 78 * s, 6 * s, '#3a4152'); circ(c, x, y - 122 * s, 5.5 * s, '#3a4152');
  },
  stall(c, x, y, s, col, c2, label, v) {
    shadow(c, x, y + 3 * s, 58 * s);
    line(c, x - 48 * s, y, x - 48 * s, y - 84 * s, '#7a5230', 5 * s);
    line(c, x + 48 * s, y, x + 48 * s, y - 84 * s, '#7a5230', 5 * s);
    c.fillStyle = '#a5713f'; c.fillRect(x - 54 * s, y - 42 * s, 108 * s, 42 * s);
    c.fillStyle = '#8a5a33'; for (let i = 0; i < 4; i++) c.fillRect(x - 54 * s, y - (12 + i * 10) * s, 108 * s, 2.4 * s);
    c.fillStyle = '#c98d52'; c.fillRect(x - 58 * s, y - 48 * s, 116 * s, 9 * s);
    // goods: three piles
    const goods = [col, c2, '#f7d154'];
    for (let p = 0; p < 3; p++) {
      const gx = x + (-36 + p * 36) * s;
      c.fillStyle = '#7a5230'; c.fillRect(gx - 15 * s, y - 56 * s, 30 * s, 8 * s);
      for (let i = 0; i < 6; i++) circ(c, gx + (-11 + (i % 3) * 11) * s, y - (60 + Math.floor(i / 3) * 9) * s, 6 * s, goods[(p + i) % 3]);
      circ(c, gx, y - 76 * s, 6 * s, goods[p]);
    }
    // striped awning with scalloped edge
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#f7f2e4' : col;
      const ax = x + (-60 + i * 15) * s;
      poly(c, [[ax, y - 82 * s], [ax + 15 * s, y - 82 * s], [ax + 19 * s, y - 104 * s], [ax + 4 * s, y - 104 * s]], c.fillStyle);
      c.beginPath(); c.arc(ax + 7.5 * s, y - 82 * s, 7.5 * s, 0, Math.PI); c.fill();
    }
    if (label) {
      c.fillStyle = '#fff8e6'; rr(c, x - 26 * s, y - 36 * s, 52 * s, 20 * s, 4 * s); c.fill();
      c.fillStyle = '#4a3620'; c.font = `bold ${14 * s}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, x, y - 25 * s);
    }
  },
  tree(c, x, y, s, col, c2, label, v) {
    shadow(c, x, y + 3 * s, 40 * s);
    poly(c, [[x - 7 * s, y], [x - 4 * s, y - 52 * s], [x + 4 * s, y - 52 * s], [x + 8 * s, y]], '#7a5230');
    line(c, x, y - 44 * s, x - 24 * s, y - 70 * s, '#7a5230', 6 * s);
    line(c, x, y - 48 * s, x + 25 * s, y - 74 * s, '#7a5230', 6 * s);
    circ(c, x - 30 * s, y - 78 * s, 27 * s, shade(col, 0.9));
    circ(c, x + 30 * s, y - 80 * s, 28 * s, shade(col, 0.95));
    circ(c, x, y - 104 * s, 36 * s, col);
    circ(c, x - 14 * s, y - 118 * s, 20 * s, shade(col, 1.14));
    circ(c, x + 16 * s, y - 96 * s, 18 * s, shade(col, 1.08));
    const fruit = [[-34, -88], [-8, -126], [22, -112], [38, -72], [-20, -66], [6, -84], [30, -92]];
    for (const [fx, fy] of fruit) { circ(c, x + fx * s, y + fy * s, 4.4 * s, c2); circ(c, x + (fx - 1.4) * s, y + (fy - 1.4) * s, 1.5 * s, 'rgba(255,255,255,0.7)'); }
  },
  pine(c, x, y, s, col, c2) {
    shadow(c, x, y + 3 * s, 34 * s);
    c.fillStyle = '#6b4630'; c.fillRect(x - 5 * s, y - 22 * s, 10 * s, 22 * s);
    for (let i = 0; i < 4; i++) {
      const w = (46 - i * 9) * s, by = y - (16 + i * 30) * s;
      poly(c, [[x - w, by], [x + w, by], [x, by - 44 * s]], shade(col, 0.88 + i * 0.09));
      poly(c, [[x - w * 0.55, by - 20 * s], [x + w * 0.55, by - 20 * s], [x, by - 44 * s]], 'rgba(255,255,255,0.55)');
    }
    circ(c, x, y - 142 * s, 5 * s, c2);
    for (const [ox, oy] of [[-24, -40], [18, -66], [-12, -94], [10, -116]]) circ(c, x + ox * s, y + oy * s, 3.6 * s, c2);
  },
  palm(c, x, y, s, col, c2, label, v) {
    shadow(c, x, y + 3 * s, 36 * s);
    c.strokeStyle = '#9a6b42'; c.lineWidth = 9 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8 * s, y - 60 * s, x + 26 * s, y - 104 * s); c.stroke();
    c.strokeStyle = 'rgba(90,58,32,0.55)'; c.lineWidth = 2 * s;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x + i * 3.4 * s - 5 * s, y - i * 17 * s); c.lineTo(x + i * 3.4 * s + 6 * s, y - i * 17 * s - 3 * s); c.stroke(); }
    const tx = x + 26 * s, ty = y - 104 * s;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.95 - i * 0.16);
      c.strokeStyle = shade(col, 0.85 + (i % 3) * 0.12); c.lineWidth = 5.5 * s;
      c.beginPath(); c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + Math.cos(a) * 44 * s, ty - Math.sin(a) * 34 * s - 8 * s, tx + Math.cos(a) * 66 * s, ty - Math.sin(a) * 20 * s + 22 * s);
      c.stroke();
    }
    circ(c, tx - 7 * s, ty + 6 * s, 6.5 * s, c2); circ(c, tx + 6 * s, ty + 8 * s, 6 * s, shade(c2, 0.85)); circ(c, tx, ty + 13 * s, 5.5 * s, c2);
  },
  lamp(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 2 * s, 16 * s);
    line(c, x, y, x, y - 96 * s, '#333a4a', 5 * s);
    ell(c, x, y - 2 * s, 11 * s, 4 * s, '#333a4a');
    c.strokeStyle = '#333a4a'; c.lineWidth = 4 * s;
    c.beginPath(); c.moveTo(x, y - 96 * s); c.quadraticCurveTo(x, y - 112 * s, x + 16 * s, y - 110 * s); c.stroke();
    const flick = 0.85 + 0.15 * Math.sin(t * 7 + v * 3);
    const g = c.createRadialGradient(x + 16 * s, y - 96 * s, 2, x + 16 * s, y - 96 * s, 40 * s);
    g.addColorStop(0, `rgba(255,214,120,${0.75 * flick})`); g.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x + 16 * s, y - 96 * s, 40 * s, 0, 7); c.fill();
    poly(c, [[x + 6 * s, y - 110 * s], [x + 26 * s, y - 110 * s], [x + 22 * s, y - 84 * s], [x + 10 * s, y - 84 * s]], col);
    poly(c, [[x + 3 * s, y - 110 * s], [x + 29 * s, y - 110 * s], [x + 16 * s, y - 120 * s]], '#333a4a');
    circ(c, x + 16 * s, y - 97 * s, 5 * s, '#fff3c4');
  },
  boat(c, x, y, s, col, c2, label, v, t) {
    const bob = Math.sin(t * 1.8 + v * 2.4) * 2.4 * s;
    y += bob;
    ell(c, x, y + 16 * s, 58 * s, 6 * s, 'rgba(255,255,255,0.35)');
    poly(c, [[x - 56 * s, y - 14 * s], [x + 56 * s, y - 14 * s], [x + 38 * s, y + 14 * s], [x - 34 * s, y + 14 * s]], col);
    poly(c, [[x - 56 * s, y - 14 * s], [x + 56 * s, y - 14 * s], [x + 50 * s, y - 4 * s], [x - 50 * s, y - 4 * s]], shade(col, 1.2));
    c.fillStyle = '#f7f2e4'; c.fillRect(x - 56 * s, y - 18 * s, 112 * s, 5 * s);
    line(c, x - 4 * s, y - 14 * s, x - 4 * s, y - 96 * s, '#7a5230', 4.5 * s);
    poly(c, [[x - 1 * s, y - 94 * s], [x - 1 * s, y - 24 * s], [x + 40 * s, y - 24 * s]], c2);
    poly(c, [[x - 8 * s, y - 88 * s], [x - 8 * s, y - 26 * s], [x - 36 * s, y - 26 * s]], shade(c2, 0.88));
    poly(c, [[x - 4 * s, y - 96 * s], [x + 20 * s, y - 90 * s], [x - 4 * s, y - 83 * s]], col === '#e2483d' ? '#3d7bd6' : '#e2483d');
    circ(c, x - 26 * s, y + 2 * s, 5 * s, '#f7f2e4'); circ(c, x, y + 3 * s, 5 * s, '#f7f2e4'); circ(c, x + 26 * s, y + 2 * s, 5 * s, '#f7f2e4');
    if (label) { c.fillStyle = '#fff8e6'; c.font = `bold ${13 * s}px Georgia, serif`; c.textAlign = 'center'; c.fillText(label, x, y - 44 * s); }
  },
  person(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 2 * s, 20 * s);
    const skin = ['#f2c49b', '#c98a5e', '#8a5a3b', '#f7d7b5'][v % 4];
    const walk = Math.sin(t * 3 + v * 1.9) * 2 * s;
    // legs + shoes
    line(c, x - 4 * s, y - 30 * s, x - 8 * s + walk, y - 2 * s, shade(c2, 0.8), 7 * s);
    line(c, x + 4 * s, y - 30 * s, x + 9 * s - walk, y - 2 * s, shade(c2, 0.68), 7 * s);
    ell(c, x - 8 * s + walk, y - 1 * s, 6 * s, 3 * s, '#333'); ell(c, x + 10 * s - walk, y - 1 * s, 6 * s, 3 * s, '#333');
    // body
    poly(c, [[x - 13 * s, y - 66 * s], [x + 13 * s, y - 66 * s], [x + 10 * s, y - 28 * s], [x - 10 * s, y - 28 * s]], col);
    c.fillStyle = shade(col, 0.85); c.fillRect(x - 11 * s, y - 36 * s, 22 * s, 5 * s);
    circ(c, x, y - 56 * s, 2 * s, 'rgba(255,255,255,0.85)'); circ(c, x, y - 47 * s, 2 * s, 'rgba(255,255,255,0.85)');
    // arms (one carries a bag)
    line(c, x - 12 * s, y - 62 * s, x - 20 * s, y - 38 * s + walk, shade(col, 0.9), 6.5 * s);
    line(c, x + 12 * s, y - 62 * s, x + 21 * s, y - 40 * s - walk, shade(col, 0.9), 6.5 * s);
    circ(c, x - 20 * s, y - 37 * s + walk, 3.6 * s, skin); circ(c, x + 21 * s, y - 39 * s - walk, 3.6 * s, skin);
    c.fillStyle = c2; rr(c, x + 15 * s, y - 38 * s - walk, 14 * s, 17 * s, 3 * s); c.fill();
    c.strokeStyle = shade(c2, 0.7); c.lineWidth = 2 * s; c.beginPath(); c.arc(x + 22 * s, y - 38 * s - walk, 5 * s, Math.PI, 0); c.stroke();
    // head + hat styles
    circ(c, x, y - 78 * s, 11.5 * s, skin);
    circ(c, x - 4 * s, y - 79 * s, 1.6 * s, '#26221e'); circ(c, x + 4 * s, y - 79 * s, 1.6 * s, '#26221e');
    c.strokeStyle = '#8a5a3b'; c.lineWidth = 1.8 * s; c.beginPath(); c.arc(x, y - 74 * s, 4.5 * s, 0.3, Math.PI - 0.3); c.stroke();
    ell(c, x - 7.5 * s, y - 74 * s, 2.6 * s, 1.8 * s, 'rgba(240,130,130,0.55)');
    ell(c, x + 7.5 * s, y - 74 * s, 2.6 * s, 1.8 * s, 'rgba(240,130,130,0.55)');
    if (v % 3 === 0) { ell(c, x, y - 87 * s, 17 * s, 4.5 * s, c2); c.fillStyle = c2; rr(c, x - 10 * s, y - 99 * s, 20 * s, 13 * s, 5 * s); c.fill(); c.fillStyle = shade(c2, 0.75); c.fillRect(x - 10 * s, y - 90 * s, 20 * s, 4 * s); }
    else if (v % 3 === 1) { c.fillStyle = c2; c.beginPath(); c.arc(x, y - 82 * s, 12 * s, Math.PI, 0); c.fill(); ell(c, x + 12 * s, y - 82 * s, 8 * s, 3 * s, shade(c2, 0.8)); }
    else { c.fillStyle = shade(c2, 0.55); c.beginPath(); c.arc(x, y - 80 * s, 12.5 * s, Math.PI * 0.95, Math.PI * 2.05); c.fill(); ell(c, x - 11 * s, y - 72 * s, 4 * s, 9 * s, shade(c2, 0.55)); ell(c, x + 11 * s, y - 72 * s, 4 * s, 9 * s, shade(c2, 0.55)); circ(c, x + 11 * s, y - 90 * s, 4 * s, '#e56aa7'); }
  },
  sign(c, x, y, s, col, c2, label) {
    shadow(c, x, y + 2 * s, 18 * s);
    line(c, x, y, x, y - 62 * s, '#7a5230', 6 * s);
    c.fillStyle = col; rr(c, x - 42 * s, y - 96 * s, 84 * s, 40 * s, 7 * s); c.fill();
    c.strokeStyle = shade(col, 0.7); c.lineWidth = 3 * s; rr(c, x - 42 * s, y - 96 * s, 84 * s, 40 * s, 7 * s); c.stroke();
    circ(c, x - 36 * s, y - 90 * s, 2.4 * s, '#5a4a3a'); circ(c, x + 36 * s, y - 90 * s, 2.4 * s, '#5a4a3a');
    c.fillStyle = c2; c.font = `bold ${label && label.length > 6 ? 16 : 20}px Georgia, serif`.replace('px', `${s}px`);
    c.font = `bold ${(label && label.length > 6 ? 16 : 20) * s}px Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label || '?', x, y - 75 * s);
  },
  crate(c, x, y, s, col, c2) {
    shadow(c, x, y + 2 * s, 30 * s);
    c.fillStyle = col; c.fillRect(x - 27 * s, y - 40 * s, 54 * s, 40 * s);
    c.strokeStyle = shade(col, 0.68); c.lineWidth = 3.4 * s; c.strokeRect(x - 27 * s, y - 40 * s, 54 * s, 40 * s);
    line(c, x - 27 * s, y - 40 * s, x + 27 * s, y, shade(col, 0.72), 3 * s);
    line(c, x + 27 * s, y - 40 * s, x - 27 * s, y, shade(col, 0.72), 3 * s);
    for (let i = 0; i < 4; i++) circ(c, x + (-18 + i * 12) * s, y - 44 * s, 6.5 * s, c2);
    circ(c, x - 6 * s, y - 52 * s, 6.5 * s, shade(c2, 1.1)); circ(c, x + 8 * s, y - 52 * s, 6.5 * s, c2);
  },
  barrel(c, x, y, s, col, c2) {
    shadow(c, x, y + 2 * s, 24 * s);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x - 19 * s, y); c.quadraticCurveTo(x - 26 * s, y - 26 * s, x - 19 * s, y - 52 * s);
    c.lineTo(x + 19 * s, y - 52 * s); c.quadraticCurveTo(x + 26 * s, y - 26 * s, x + 19 * s, y); c.closePath(); c.fill();
    ell(c, x, y - 52 * s, 19 * s, 6 * s, shade(col, 1.16));
    ell(c, x, y - 52 * s, 13 * s, 4 * s, shade(col, 0.9));
    for (const by of [-10, -27, -44]) { c.strokeStyle = c2; c.lineWidth = 4.5 * s; c.beginPath(); c.ellipse(x, y + by * s, 23.5 * s, 6 * s, 0, 0.15, Math.PI - 0.15); c.stroke(); }
    line(c, x - 8 * s, y - 50 * s, x - 10 * s, y - 4 * s, shade(col, 0.8), 2.4 * s);
    line(c, x + 8 * s, y - 50 * s, x + 10 * s, y - 4 * s, shade(col, 0.8), 2.4 * s);
  },
  tent(c, x, y, s, col, c2, label) {
    shadow(c, x, y + 3 * s, 62 * s);
    poly(c, [[x - 64 * s, y], [x, y - 96 * s], [x + 64 * s, y]], col);
    for (let i = -2; i <= 2; i++) poly(c, [[x + i * 21 * s, y], [x, y - 96 * s], [x + (i + 1) * 21 * s - 8 * s, y]], i % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.06)');
    poly(c, [[x - 20 * s, y], [x, y - 52 * s], [x + 20 * s, y]], '#3a2c22');
    poly(c, [[x - 20 * s, y], [x, y - 52 * s], [x - 6 * s, y]], shade(col, 0.75));
    poly(c, [[x + 20 * s, y], [x, y - 52 * s], [x + 6 * s, y]], shade(col, 0.85));
    line(c, x, y - 96 * s, x, y - 114 * s, '#7a5230', 3.4 * s);
    poly(c, [[x, y - 114 * s], [x + 26 * s, y - 107 * s], [x, y - 100 * s]], c2);
    circ(c, x, y - 116 * s, 3.4 * s, '#f7d154');
    if (label) { c.fillStyle = '#fff8e6'; c.font = `bold ${15 * s}px Georgia, serif`; c.textAlign = 'center'; c.fillText(label, x, y - 62 * s); }
  },
  lantern(c, x, y, s, col, c2, label, v, t) {
    const sway = Math.sin(t * 1.9 + v * 2.2) * 2.5 * s;
    line(c, x, y - 34 * s, x + sway, y - 16 * s, 'rgba(40,36,60,0.7)', 1.8 * s);
    const g = c.createRadialGradient(x + sway, y, 2, x + sway, y, 36 * s);
    g.addColorStop(0, 'rgba(255,205,110,0.65)'); g.addColorStop(1, 'rgba(255,205,110,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x + sway, y, 36 * s, 0, 7); c.fill();
    ell(c, x + sway, y, 17 * s, 20 * s, col);
    c.strokeStyle = shade(col, 0.72); c.lineWidth = 1.8 * s;
    for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) { c.beginPath(); c.ellipse(x + sway, y, Math.abs(k) * 26 * s + 2, 20 * s, 0, 0, 7); c.stroke(); }
    c.fillStyle = '#8a5a1d'; c.fillRect(x + sway - 8 * s, y - 23 * s, 16 * s, 5 * s); c.fillRect(x + sway - 8 * s, y + 18 * s, 16 * s, 5 * s);
    line(c, x + sway, y + 23 * s, x + sway, y + 34 * s, c2, 2.6 * s);
    circ(c, x + sway, y + 37 * s, 3.4 * s, c2);
    circ(c, x + sway, y, 5.5 * s, 'rgba(255,244,200,0.9)');
  },
  bunting(c, x, y, s, col, c2, label, v, t) {
    const cols = [col, c2, '#f7d154', '#57b25e', '#e56aa7'];
    c.strokeStyle = 'rgba(50,44,70,0.75)'; c.lineWidth = 2.2 * s;
    c.beginPath(); c.moveTo(x - 85 * s, y); c.quadraticCurveTo(x, y + 34 * s, x + 85 * s, y); c.stroke();
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      const px = x + (-85 + u * 170) * s;
      const py = y + (2 * u * (1 - u) * 34) * s + Math.sin(t * 2.4 + i) * 1.2 * s;
      poly(c, [[px - 9 * s, py], [px + 9 * s, py], [px, py + 20 * s]], cols[i % cols.length]);
    }
  },
  cat(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 2 * s, 24 * s);
    const tail = Math.sin(t * 2.6 + v) * 6 * s;
    c.strokeStyle = shade(col, 0.85); c.lineWidth = 6 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 18 * s, y - 12 * s); c.quadraticCurveTo(x - 34 * s, y - 26 * s, x - 28 * s + tail, y - 44 * s); c.stroke();
    ell(c, x, y - 14 * s, 24 * s, 14 * s, col);
    circ(c, x + 20 * s, y - 26 * s, 13 * s, col);
    poly(c, [[x + 11 * s, y - 35 * s], [x + 13 * s, y - 48 * s], [x + 20 * s, y - 38 * s]], col);
    poly(c, [[x + 22 * s, y - 38 * s], [x + 29 * s, y - 48 * s], [x + 30 * s, y - 34 * s]], col);
    poly(c, [[x + 13.5 * s, y - 38 * s], [x + 14.5 * s, y - 44 * s], [x + 18 * s, y - 38 * s]], '#f2a7bb');
    poly(c, [[x + 24 * s, y - 38 * s], [x + 27.5 * s, y - 44 * s], [x + 28 * s, y - 36 * s]], '#f2a7bb');
    circ(c, x + 16 * s, y - 27 * s, 2 * s, '#26221e'); circ(c, x + 25 * s, y - 27 * s, 2 * s, '#26221e');
    poly(c, [[x + 19 * s, y - 22 * s], [x + 23 * s, y - 22 * s], [x + 21 * s, y - 19 * s]], '#e56a8a');
    line(c, x + 28 * s, y - 21 * s, x + 38 * s, y - 23 * s, 'rgba(60,50,50,0.6)', 1.4 * s);
    line(c, x + 28 * s, y - 19 * s, x + 38 * s, y - 17 * s, 'rgba(60,50,50,0.6)', 1.4 * s);
    for (const lx of [-14, 12]) { c.fillStyle = shade(col, 0.9); c.fillRect(x + lx * s, y - 12 * s, 7 * s, 12 * s); ell(c, x + (lx + 4) * s, y - 1 * s, 6 * s, 3 * s, shade(col, 0.9)); }
    c.fillStyle = c2; c.fillRect(x + 10 * s, y - 17 * s, 19 * s, 5 * s); circ(c, x + 20 * s, y - 10 * s, 3.4 * s, '#f7d154');
    for (const sx of [-12, -2, 8]) line(c, x + sx * s, y - 26 * s, x + (sx + 3) * s, y - 14 * s, shade(col, 0.78), 3.4 * s);
  },
  snowman(c, x, y, s, col, c2, label, v) {
    shadow(c, x, y + 3 * s, 34 * s);
    circ(c, x, y - 26 * s, 30 * s, '#f7fafc'); circ(c, x, y - 72 * s, 21 * s, '#ffffff'); circ(c, x, y - 106 * s, 15 * s, '#ffffff');
    ell(c, x - 8 * s, y - 34 * s, 12 * s, 8 * s, 'rgba(170,200,230,0.35)');
    line(c, x - 18 * s, y - 78 * s, x - 44 * s, y - 96 * s, '#7a5230', 4.5 * s);
    line(c, x + 18 * s, y - 78 * s, x + 42 * s, y - 64 * s, '#7a5230', 4.5 * s);
    line(c, x - 38 * s, y - 92 * s, x - 46 * s, y - 104 * s, '#7a5230', 3 * s);
    circ(c, x - 5 * s, y - 110 * s, 2.2 * s, '#26221e'); circ(c, x + 5 * s, y - 110 * s, 2.2 * s, '#26221e');
    poly(c, [[x, y - 106 * s], [x + 24 * s, y - 102 * s], [x, y - 100 * s]], '#f2762e');
    for (let i = 0; i < 4; i++) circ(c, x + (-7 + i * 4.6) * s, y - (96 + Math.abs(i - 1.5) * 2.4) * s, 1.7 * s, '#26221e');
    ell(c, x - 9 * s, y - 101 * s, 3.4 * s, 2.4 * s, 'rgba(240,130,150,0.6)');
    c.fillStyle = col; c.fillRect(x - 15 * s, y - 94 * s, 30 * s, 9 * s);
    c.fillStyle = shade(col, 0.85); rr(c, x + 6 * s, y - 88 * s, 11 * s, 30 * s, 4 * s); c.fill();
    line(c, x + 6 * s, y - 62 * s, x + 17 * s, y - 62 * s, '#f7d154', 3 * s);
    c.fillStyle = '#333a4a'; c.fillRect(x - 17 * s, y - 124 * s, 34 * s, 5 * s); c.fillRect(x - 11 * s, y - 146 * s, 22 * s, 23 * s);
    c.fillStyle = c2; c.fillRect(x - 11 * s, y - 130 * s, 22 * s, 6 * s);
    circ(c, x, y - 74 * s, 3 * s, '#333a4a'); circ(c, x, y - 60 * s, 3 * s, '#333a4a'); circ(c, x, y - 34 * s, 3.4 * s, '#333a4a');
  },
  cactus(c, x, y, s, col, c2) {
    shadow(c, x, y + 2 * s, 26 * s);
    c.fillStyle = col; rr(c, x - 13 * s, y - 104 * s, 26 * s, 104 * s, 13 * s); c.fill();
    c.strokeStyle = col; c.lineWidth = 17 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 12 * s, y - 62 * s); c.quadraticCurveTo(x - 36 * s, y - 62 * s, x - 36 * s, y - 88 * s); c.stroke();
    c.beginPath(); c.moveTo(x + 12 * s, y - 48 * s); c.quadraticCurveTo(x + 34 * s, y - 48 * s, x + 34 * s, y - 70 * s); c.stroke();
    c.strokeStyle = shade(col, 0.78); c.lineWidth = 2.4 * s;
    for (const ox of [-7, 0, 7]) { c.beginPath(); c.moveTo(x + ox * s, y - 98 * s); c.lineTo(x + ox * s, y - 8 * s); c.stroke(); }
    for (let i = 0; i < 9; i++) circ(c, x + ((i * 37) % 19 - 9) * s, y - (18 + i * 10) * s, 1.5 * s, 'rgba(255,255,255,0.75)');
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ell(c, x + Math.cos(a) * 8 * s, y - 108 * s + Math.sin(a) * 5 * s, 6 * s, 4.4 * s, c2); }
    circ(c, x, y - 108 * s, 4.6 * s, '#f7d154');
  },
  camel(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 3 * s, 52 * s);
    for (const [lx, ph] of [[-34, 0], [-22, 3.1], [26, 3.1], [38, 0]]) {
      const sw = Math.sin(t * 2.2 + ph + v) * 3 * s;
      line(c, x + lx * s, y - 52 * s, x + (lx + sw) * s, y - 4 * s, shade(col, 0.88), 8 * s);
      ell(c, x + (lx + sw + 3) * s, y - 2 * s, 7 * s, 3.4 * s, shade(col, 0.75));
    }
    ell(c, x, y - 66 * s, 52 * s, 26 * s, col);
    ell(c, x - 16 * s, y - 92 * s, 20 * s, 17 * s, col); ell(c, x + 16 * s, y - 94 * s, 20 * s, 18 * s, shade(col, 1.05));
    c.fillStyle = c2; rr(c, x - 30 * s, y - 102 * s, 58 * s, 34 * s, 8 * s); c.fill();
    c.fillStyle = shade(c2, 0.8); for (let i = 0; i < 4; i++) c.fillRect(x + (-30 + i * 15) * s, y - 102 * s, 6 * s, 34 * s);
    for (let i = 0; i < 5; i++) poly(c, [[x + (-26 + i * 13) * s, y - 68 * s], [x + (-19 + i * 13) * s, y - 68 * s], [x + (-22.5 + i * 13) * s, y - 56 * s]], '#f7d154');
    c.strokeStyle = col; c.lineWidth = 17 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + 44 * s, y - 78 * s); c.quadraticCurveTo(x + 66 * s, y - 92 * s, x + 64 * s, y - 122 * s); c.stroke();
    ell(c, x + 72 * s, y - 126 * s, 17 * s, 10 * s, col);
    ell(c, x + 86 * s, y - 121 * s, 9 * s, 6.5 * s, shade(col, 0.92));
    circ(c, x + 68 * s, y - 129 * s, 2.4 * s, '#26221e');
    poly(c, [[x + 56 * s, y - 134 * s], [x + 60 * s, y - 146 * s], [x + 66 * s, y - 135 * s]], shade(col, 0.9));
    c.strokeStyle = shade(col, 0.8); c.lineWidth = 5 * s;
    c.beginPath(); c.moveTo(x - 50 * s, y - 74 * s); c.quadraticCurveTo(x - 60 * s, y - 52 * s, x - 56 * s, y - 34 * s); c.stroke();
    circ(c, x - 56 * s, y - 31 * s, 5 * s, shade(col, 0.65));
    circ(c, x + 64 * s, y - 112 * s, 4 * s, '#f7d154');
  },
  fountain(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 4 * s, 66 * s);
    ell(c, x, y - 6 * s, 66 * s, 17 * s, shade(col, 0.82));
    ell(c, x, y - 12 * s, 66 * s, 17 * s, col);
    ell(c, x, y - 13 * s, 56 * s, 13 * s, c2);
    for (let i = 0; i < 5; i++) ell(c, x + (-40 + i * 20) * s, y - 13 * s, 8 * s, 2.6 * s, 'rgba(255,255,255,0.55)');
    c.fillStyle = shade(col, 0.9); c.fillRect(x - 9 * s, y - 62 * s, 18 * s, 50 * s);
    ell(c, x, y - 62 * s, 30 * s, 9 * s, col); ell(c, x, y - 64 * s, 24 * s, 7 * s, c2);
    c.fillStyle = shade(col, 0.9); c.fillRect(x - 5 * s, y - 92 * s, 10 * s, 30 * s);
    circ(c, x, y - 98 * s, 9 * s, col); circ(c, x, y - 110 * s, 5 * s, shade(col, 1.1));
    c.strokeStyle = 'rgba(190,230,250,0.9)'; c.lineWidth = 3 * s; c.lineCap = 'round';
    for (const dir of [-1, 1]) {
      c.beginPath(); c.moveTo(x, y - 104 * s);
      c.quadraticCurveTo(x + dir * 30 * s, y - 96 * s, x + dir * 38 * s, y - 64 * s); c.stroke();
      c.beginPath(); c.moveTo(x + dir * 26 * s, y - 62 * s);
      c.quadraticCurveTo(x + dir * 48 * s, y - 52 * s, x + dir * 52 * s, y - 16 * s); c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const ph = (t * 0.9 + i / 8) % 1;
      circ(c, x + (i % 2 ? 1 : -1) * (14 + ph * 34) * s, y - (100 - ph * ph * 84) * s, 2.4 * s, 'rgba(210,240,255,0.95)');
    }
  },
  mushroom(c, x, y, s, col, c2) {
    shadow(c, x, y + 2 * s, 28 * s);
    poly(c, [[x - 13 * s, y], [x - 9 * s, y - 34 * s], [x + 9 * s, y - 34 * s], [x + 13 * s, y]], '#f4ead8');
    c.beginPath(); c.arc(x, y - 32 * s, 34 * s, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill();
    ell(c, x, y - 32 * s, 34 * s, 7 * s, shade(col, 0.8));
    for (const [ox, oy, r] of [[-18, -48, 6], [4, -60, 7], [20, -44, 5], [-4, -42, 4.4], [14, -56, 4]]) circ(c, x + ox * s, y + oy * s, r * s, c2);
    circ(c, x - 26 * s, y - 6 * s, 9 * s, shade(col, 1.05)); circ(c, x + 27 * s, y - 5 * s, 7 * s, shade(col, 0.92));
  },
  flowerpot(c, x, y, s, col, c2, label, v) {
    shadow(c, x, y + 2 * s, 24 * s);
    poly(c, [[x - 20 * s, y - 34 * s], [x + 20 * s, y - 34 * s], [x + 14 * s, y], [x - 14 * s, y]], col);
    c.fillStyle = shade(col, 1.12); c.fillRect(x - 23 * s, y - 42 * s, 46 * s, 10 * s);
    line(c, x - 16 * s, y - 16 * s, x + 16 * s, y - 16 * s, shade(col, 0.8), 3 * s);
    for (const [ox, oy] of [[-16, -66], [0, -80], [16, -66], [-8, -56], [9, -57]]) {
      line(c, x, y - 40 * s, x + ox * s, y + oy * s, '#3f8a4c', 3.4 * s);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ell(c, x + ox * s + Math.cos(a) * 7 * s, y + oy * s + Math.sin(a) * 7 * s, 6 * s, 4.6 * s, c2); }
      circ(c, x + ox * s, y + oy * s, 4.6 * s, '#f7d154');
    }
    ell(c, x - 12 * s, y - 48 * s, 9 * s, 4.6 * s, '#57b25e'); ell(c, x + 13 * s, y - 46 * s, 9 * s, 4.6 * s, '#4aa355');
  },
  butterfly(c, x, y, s, col, c2, label, v, t) {
    const flap = 0.55 + 0.45 * Math.abs(Math.sin(t * 9 + v * 2));
    const bobY = Math.sin(t * 2.4 + v * 3) * 5 * s;
    y += bobY;
    for (const dir of [-1, 1]) {
      ell(c, x + dir * 15 * s * flap, y - 8 * s, 16 * s * flap, 11 * s, col);
      ell(c, x + dir * 13 * s * flap, y + 8 * s, 13 * s * flap, 9 * s, shade(col, 0.85));
      circ(c, x + dir * 17 * s * flap, y - 9 * s, 4 * s, c2);
      circ(c, x + dir * 12 * s * flap, y + 8 * s, 3 * s, 'rgba(255,255,255,0.8)');
    }
    ell(c, x, y, 4 * s, 15 * s, '#3a3040');
    circ(c, x, y - 16 * s, 5 * s, '#3a3040');
    c.strokeStyle = '#3a3040'; c.lineWidth = 1.8 * s;
    c.beginPath(); c.moveTo(x, y - 19 * s); c.quadraticCurveTo(x - 9 * s, y - 30 * s, x - 13 * s, y - 28 * s); c.stroke();
    c.beginPath(); c.moveTo(x, y - 19 * s); c.quadraticCurveTo(x + 9 * s, y - 30 * s, x + 13 * s, y - 28 * s); c.stroke();
    circ(c, x - 13 * s, y - 28 * s, 2.4 * s, c2); circ(c, x + 13 * s, y - 28 * s, 2.4 * s, c2);
  },
  bench(c, x, y, s, col, c2) {
    shadow(c, x, y + 3 * s, 48 * s);
    for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? shade(col, 0.92) : col; c.fillRect(x - 48 * s, y - (58 - i * 11) * s, 96 * s, 8 * s); }
    c.fillStyle = shade(col, 1.08); c.fillRect(x - 50 * s, y - 30 * s, 100 * s, 9 * s);
    c.fillStyle = shade(col, 0.95); c.fillRect(x - 50 * s, y - 20 * s, 100 * s, 6 * s);
    for (const dir of [-1, 1]) {
      line(c, x + dir * 42 * s, y - 62 * s, x + dir * 42 * s, y, '#3a4152', 6 * s);
      line(c, x + dir * 42 * s, y - 38 * s, x + dir * 52 * s, y - 38 * s, '#3a4152', 5 * s);
      ell(c, x + dir * 42 * s, y - 1 * s, 10 * s, 3.4 * s, '#3a4152');
    }
    circ(c, x, y - 52 * s, 5 * s, c2);
  },
  jar(c, x, y, s, col, c2) {
    shadow(c, x, y + 2 * s, 22 * s);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x - 9 * s, y - 58 * s);
    c.quadraticCurveTo(x - 26 * s, y - 44 * s, x - 23 * s, y - 18 * s);
    c.quadraticCurveTo(x - 20 * s, y, x, y); c.quadraticCurveTo(x + 20 * s, y, x + 23 * s, y - 18 * s);
    c.quadraticCurveTo(x + 26 * s, y - 44 * s, x + 9 * s, y - 58 * s); c.closePath(); c.fill();
    ell(c, x, y - 58 * s, 12 * s, 4.6 * s, shade(col, 1.18));
    ell(c, x, y - 58 * s, 7 * s, 2.8 * s, shade(col, 0.7));
    c.strokeStyle = c2; c.lineWidth = 4 * s;
    c.beginPath(); c.ellipse(x, y - 30 * s, 23 * s, 8 * s, 0, 0.2, Math.PI - 0.2); c.stroke();
    for (let i = 0; i < 5; i++) poly(c, [[x + (-18 + i * 9) * s, y - 40 * s], [x + (-13 + i * 9) * s, y - 40 * s], [x + (-15.5 + i * 9) * s, y - 48 * s]], c2);
    ell(c, x - 12 * s, y - 34 * s, 5 * s, 12 * s, 'rgba(255,255,255,0.35)');
  },
  kite(c, x, y, s, col, c2, label, v, t) {
    const sway = Math.sin(t * 1.7 + v * 2) * 6 * s;
    x += sway;
    c.strokeStyle = 'rgba(50,44,70,0.55)'; c.lineWidth = 1.6 * s;
    c.beginPath(); c.moveTo(x, y + 34 * s); c.quadraticCurveTo(x - 16 * s, y + 80 * s, x + 8 * s, y + 128 * s); c.stroke();
    poly(c, [[x, y - 40 * s], [x + 30 * s, y], [x, y + 40 * s]], col);
    poly(c, [[x, y - 40 * s], [x - 30 * s, y], [x, y + 40 * s]], c2);
    line(c, x, y - 40 * s, x, y + 40 * s, 'rgba(60,50,40,0.5)', 2 * s);
    line(c, x - 30 * s, y, x + 30 * s, y, 'rgba(60,50,40,0.5)', 2 * s);
    for (let i = 0; i < 4; i++) {
      const u = (i + 1) / 5, px = x - Math.sin(u * 3) * 12 * s, py = y + (40 + u * 84) * s;
      poly(c, [[px - 8 * s, py], [px + 8 * s, py], [px, py + 10 * s]], i % 2 ? col : c2);
    }
  },
  star(c, x, y, s, col, c2, label, v, t) {
    const tw = 0.7 + 0.3 * Math.sin(t * 3.4 + v * 2.7);
    c.fillStyle = col; c.globalAlpha = tw;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 6 : 15) * s;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.closePath(); c.fill(); c.globalAlpha = 1;
    circ(c, x, y, 3 * s, '#fff8e6');
  },
  sled(c, x, y, s, col, c2) {
    shadow(c, x, y + 3 * s, 46 * s);
    c.strokeStyle = '#8a5a33'; c.lineWidth = 5 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 44 * s, y - 4 * s); c.lineTo(x + 36 * s, y - 4 * s);
    c.quadraticCurveTo(x + 52 * s, y - 6 * s, x + 50 * s, y - 22 * s); c.stroke();
    for (const lx of [-30, 0, 28]) line(c, x + lx * s, y - 5 * s, x + lx * s, y - 18 * s, '#8a5a33', 5 * s);
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? shade(col, 0.9) : col; c.fillRect(x - 42 * s, y - (30 - i * 0) * s, 84 * s, 7 * s); break; }
    c.fillStyle = col; rr(c, x - 42 * s, y - 32 * s, 84 * s, 10 * s, 4 * s); c.fill();
    c.fillStyle = c2; rr(c, x - 30 * s, y - 58 * s, 34 * s, 28 * s, 5 * s); c.fill();
    line(c, x - 13 * s, y - 58 * s, x - 13 * s, y - 30 * s, '#f7d154', 4 * s);
    line(c, x - 30 * s, y - 44 * s, x + 4 * s, y - 44 * s, '#f7d154', 4 * s);
    circ(c, x + 22 * s, y - 44 * s, 13 * s, '#e2483d');
    c.strokeStyle = '#f7f2e4'; c.lineWidth = 3.4 * s; c.beginPath(); c.arc(x + 22 * s, y - 44 * s, 13 * s, 0.4, 2.2); c.stroke();
  },
  well(c, x, y, s, col, c2) {
    shadow(c, x, y + 3 * s, 44 * s);
    c.fillStyle = col; c.fillRect(x - 36 * s, y - 40 * s, 72 * s, 40 * s);
    c.fillStyle = shade(col, 0.85);
    for (let r2 = 0; r2 < 3; r2++) for (let i2 = 0; i2 < 4; i2++) c.fillRect(x + (-34 + i2 * 18 + (r2 % 2) * 8) * s, y - (36 - r2 * 13) * s, 14 * s, 9 * s);
    ell(c, x, y - 40 * s, 38 * s, 9 * s, shade(col, 1.12));
    ell(c, x, y - 41 * s, 29 * s, 6.5 * s, '#2e4a66');
    line(c, x - 34 * s, y - 38 * s, x - 34 * s, y - 96 * s, '#7a5230', 6 * s);
    line(c, x + 34 * s, y - 38 * s, x + 34 * s, y - 96 * s, '#7a5230', 6 * s);
    poly(c, [[x - 46 * s, y - 94 * s], [x, y - 124 * s], [x + 46 * s, y - 94 * s]], c2);
    line(c, x - 34 * s, y - 88 * s, x + 34 * s, y - 88 * s, '#8a5a33', 6 * s);
    line(c, x, y - 88 * s, x, y - 62 * s, 'rgba(60,50,40,0.8)', 2.4 * s);
    poly(c, [[x - 11 * s, y - 62 * s], [x + 11 * s, y - 62 * s], [x + 8 * s, y - 44 * s], [x - 8 * s, y - 44 * s]], '#a5713f');
    ell(c, x, y - 62 * s, 11 * s, 3.6 * s, '#7cc4e8');
  },
  hive(c, x, y, s, col, c2, label, v, t) {
    shadow(c, x, y + 2 * s, 26 * s);
    line(c, x, y, x, y - 30 * s, '#7a5230', 6 * s);
    for (let i = 0; i < 5; i++) {
      const w = (30 - Math.abs(i - 1.6) * 5) * s;
      ell(c, x, y - (38 + i * 15) * s, w, 11 * s, i % 2 ? shade(col, 0.92) : col);
    }
    ell(c, x, y - 44 * s, 9 * s, 6 * s, '#5a4020');
    for (let i = 0; i < 3; i++) {
      const a = t * (1.6 + i * 0.4) + v + i * 2.1;
      const bx = x + Math.cos(a) * 44 * s, by = y - 66 * s + Math.sin(a * 1.7) * 16 * s;
      ell(c, bx, by, 7 * s, 5.4 * s, '#f7c948');
      line(c, bx - 2 * s, by - 5 * s, bx - 2 * s, by + 5 * s, '#3a3040', 3 * s);
      line(c, bx + 3 * s, by - 5 * s, bx + 3 * s, by + 5 * s, '#3a3040', 3 * s);
      ell(c, bx, by - 8 * s, 6 * s, 3.4 * s, 'rgba(255,255,255,0.75)');
    }
  },
};

export const RADIUS = {
  sun: 46, moon: 44, cloud: 52, bird: 34, balloon: 40, house: 62, tower: 58, lighthouse: 52,
  stall: 66, tree: 58, pine: 54, palm: 58, lamp: 44, boat: 66, person: 46, sign: 52,
  crate: 42, barrel: 38, tent: 66, lantern: 40, bunting: 62, cat: 42, snowman: 52,
  cactus: 48, camel: 66, fountain: 66, mushroom: 44, flowerpot: 44, butterfly: 36,
  bench: 56, jar: 40, kite: 48, star: 30, sled: 54, well: 56, hive: 48,
};
// vertical centre offset from anchor (anchor is baseline for ground objects)
export const CENTER_Y = {
  sun: 0, moon: 0, cloud: 0, bird: 0, balloon: 8, house: -62, tower: -110, lighthouse: -96,
  stall: -56, tree: -74, pine: -74, palm: -62, lamp: -62, boat: -42, person: -52, sign: -62,
  crate: -28, barrel: -28, tent: -52, lantern: 0, bunting: 8, cat: -26, snowman: -74,
  cactus: -56, camel: -72, fountain: -56, mushroom: -34, flowerpot: -44, butterfly: 0,
  bench: -34, jar: -32, kite: 6, star: 0, sled: -30, well: -62, hive: -60,
};

// ---------- scene definitions ----------
const S = (t, x, y, s, col, c2, label, v = 0) => ({ t, x, y, s, col, c2, label, v });

export const SCENES = [
  {
    name: 'Twin Harbor', sub: 'The Mirrored Market at dawn', backdrop: 'harbor',
    sky: ['#7ec8e8', '#fde8c8'], far: '#8fb6c9', ground: '#d9b078', ground2: '#c49a5e', water: '#3d9db8',
    slots: [
      S('sun', 512, 74, 1, '#f7b733', '#f7d154'),
      S('cloud', 110, 62, 1, '#ffffff'), S('cloud', 300, 44, 0.8, '#fdf6ec'), S('cloud', 430, 108, 0.65, '#ffffff'),
      S('bird', 196, 108, 0.9, '#f4f6f8', null, null, 1), S('bird', 262, 140, 0.7, '#dfe9f0', null, null, 2),
      S('bird', 84, 152, 0.75, '#ffffff', null, null, 3), S('bird', 380, 84, 0.65, '#eef4f8', null, null, 4),
      S('lighthouse', 548, 356, 0.92, '#e2483d', '#3a4152'),
      S('house', 86, 360, 0.95, '#f6e3c2', '#c9553e', null, 1), S('house', 196, 352, 0.82, '#cfe4ee', '#3d7bd6', null, 2),
      S('boat', 398, 392, 0.95, '#c9553e', '#f7f2e4', 'NOVA', 1), S('boat', 128, 404, 0.72, '#2e7d9b', '#fde8c8', null, 2),
      S('boat', 520, 420, 0.6, '#57b25e', '#ffffff', null, 3),
      S('stall', 120, 512, 1, '#e2483d', '#f2a03d', 'FISH 5', 1), S('stall', 316, 520, 1.05, '#2ea8a0', '#e2483d', 'CRAB 9', 2),
      S('stall', 500, 508, 0.92, '#f2a03d', '#57b25e', 'FRUIT', 3),
      S('person', 222, 500, 0.95, '#3d7bd6', '#f2a03d', null, 0), S('person', 420, 516, 1, '#e56aa7', '#2ea8a0', null, 1),
      S('person', 56, 528, 0.9, '#57b25e', '#e2483d', null, 2), S('person', 556, 528, 0.88, '#7a5fd0', '#f7d154', null, 4),
      S('sign', 262, 452, 0.9, '#fff3d6', '#a03d2e', 'PIER 3'), S('sign', 452, 448, 0.8, '#d6ecff', '#24507a', 'BOATS'),
      S('crate', 196, 540, 0.9, '#b9834e', '#f2762e'), S('crate', 392, 544, 0.85, '#a5713f', '#57b25e'),
      S('barrel', 36, 470, 0.9, '#9a6b42', '#5a5f6e'), S('barrel', 566, 468, 0.85, '#8a5a33', '#3a4152'),
      S('lamp', 330, 452, 0.9, '#ffd97a', null, null, 1), S('lamp', 160, 446, 0.82, '#ffd97a', null, null, 2),
      S('cat', 286, 536, 0.9, '#f2a03d', '#e2483d', null, 1),
      S('bunting', 300, 196, 1.15, '#e2483d', '#3d7bd6'),
      S('balloon', 356, 150, 0.8, '#e56aa7', null, null, 1), S('balloon', 40, 210, 0.7, '#3d7bd6', null, null, 2),
      S('tree', 262, 368, 0.72, '#57b25e', '#e2483d'), S('flowerpot', 470, 540, 0.85, '#c9553e', '#e56aa7', null, 1),
      S('flowerpot', 84, 452, 0.75, '#2ea8a0', '#f7d154', null, 2),
    ],
  },
  {
    name: 'Clocktower Square', sub: 'Noon in the old town', backdrop: 'square',
    sky: ['#6fc3ee', '#e8f6fd'], far: '#a8c8dc', ground: '#cfc4ae', ground2: '#b8ab90', water: '#7cc4e8',
    slots: [
      S('sun', 84, 72, 0.95, '#f7b733', '#f7d154'),
      S('cloud', 250, 58, 1, '#ffffff'), S('cloud', 470, 84, 0.85, '#ffffff'), S('cloud', 540, 40, 0.6, '#f4fbff'),
      S('bird', 170, 128, 0.8, '#5a6b7d', null, null, 2), S('bird', 420, 140, 0.7, '#7a8b9d', null, null, 5),
      S('tower', 300, 392, 1, '#e8dcc2', '#b84a39'),
      S('house', 104, 388, 1.02, '#f6d9b8', '#8a5a8e', null, 2), S('house', 496, 388, 1.02, '#d9ecf6', '#c9553e', null, 1),
      S('house', 196, 376, 0.8, '#fdeecf', '#2e7d9b', null, 0), S('house', 408, 376, 0.8, '#f6e3c2', '#57b25e', null, 3),
      S('fountain', 300, 508, 1.05, '#b9c4cc', '#7cc4e8'),
      S('tree', 70, 470, 0.95, '#4aa355', '#e2483d'), S('tree', 530, 470, 0.95, '#57b25e', '#f2a03d'),
      S('tree', 168, 440, 0.78, '#3f9a4c', '#f7d154'), S('tree', 436, 440, 0.78, '#4aa355', '#e56aa7'),
      S('person', 150, 528, 0.95, '#e2483d', '#3d7bd6', null, 1), S('person', 452, 530, 0.98, '#2ea8a0', '#f7d154', null, 2),
      S('person', 228, 486, 0.85, '#f2a03d', '#7a5fd0', null, 3), S('person', 378, 488, 0.85, '#7a5fd0', '#e56aa7', null, 5),
      S('bench', 96, 540, 0.9, '#a5713f', '#e2483d'), S('bench', 508, 540, 0.9, '#8a5a33', '#3d7bd6'),
      S('lamp', 206, 522, 0.92, '#ffd97a', null, null, 3), S('lamp', 398, 522, 0.92, '#ffd97a', null, null, 4),
      S('sign', 300, 442, 0.78, '#fff3d6', '#7a4a1d', '12:00'),
      S('balloon', 120, 210, 0.85, '#e2483d', null, null, 3), S('balloon', 150, 250, 0.7, '#f7d154', null, null, 4),
      S('balloon', 482, 216, 0.8, '#3d7bd6', null, null, 5), S('kite', 520, 150, 0.8, '#e56aa7', '#2ea8a0', null, 1),
      S('cat', 330, 540, 0.85, '#8a8f9a', '#3d7bd6', null, 2),
      S('flowerpot', 252, 540, 0.85, '#c9553e', '#e2483d', null, 3), S('flowerpot', 556, 452, 0.8, '#7a5fd0', '#f7d154', null, 4),
      S('bunting', 118, 250, 0.95, '#f2a03d', '#e56aa7'), S('bunting', 486, 262, 0.95, '#2ea8a0', '#e2483d'),
      S('crate', 44, 452, 0.8, '#b9834e', '#e56aa7'),
    ],
  },
  {
    name: 'Lantern Festival', sub: 'Dusk on Festival Row', backdrop: 'festival',
    sky: ['#2b2a5e', '#b8546e'], far: '#3d3668', ground: '#5e4a63', ground2: '#4c3c52', water: '#3d3668',
    slots: [
      S('moon', 520, 76, 1, '#f4eed2', null),
      S('star', 70, 60, 0.9, '#ffe9a8', null, null, 1), S('star', 170, 110, 0.7, '#fff3c4', null, null, 2),
      S('star', 300, 52, 0.8, '#ffe9a8', null, null, 3), S('star', 410, 118, 0.65, '#fff3c4', null, null, 4),
      S('star', 240, 150, 0.55, '#ffe9a8', null, null, 5), S('star', 96, 168, 0.6, '#fff3c4', null, null, 6),
      S('cloud', 150, 74, 0.85, '#4a4478'), S('cloud', 380, 66, 0.7, '#554e86'),
      S('house', 84, 396, 0.95, '#6e5a7d', '#3d3668', null, 1), S('house', 516, 396, 0.95, '#7d5a6e', '#463a5e', null, 2),
      S('tent', 168, 500, 1, '#c94f6d', '#f7d154', 'TEA'), S('tent', 436, 500, 1, '#3d7bd6', '#e56aa7', 'CAKE'),
      S('stall', 302, 516, 1.02, '#f2a03d', '#c94f6d', 'MOCHI', 2),
      S('lantern', 96, 252, 1, '#e2483d', '#f7d154', null, 1), S('lantern', 196, 228, 0.9, '#f2a03d', '#e2483d', null, 2),
      S('lantern', 300, 248, 1.05, '#e56aa7', '#f7d154', null, 3), S('lantern', 404, 228, 0.9, '#2ea8a0', '#f2a03d', null, 4),
      S('lantern', 504, 252, 1, '#7a5fd0', '#e56aa7', null, 5), S('lantern', 248, 300, 0.75, '#f7d154', '#e2483d', null, 6),
      S('lantern', 356, 302, 0.75, '#e2483d', '#2ea8a0', null, 7),
      S('bunting', 300, 178, 1.3, '#e56aa7', '#f7d154'),
      S('person', 84, 528, 0.95, '#e2483d', '#f7d154', null, 0), S('person', 238, 534, 0.98, '#2ea8a0', '#e56aa7', null, 1),
      S('person', 372, 532, 0.95, '#f7d154', '#3d7bd6', null, 2), S('person', 528, 528, 0.92, '#7a5fd0', '#f2a03d', null, 3),
      S('person', 302, 452, 0.8, '#e56aa7', '#2ea8a0', null, 4),
      S('sign', 150, 448, 0.85, '#3d3668', '#ffe9a8', 'FEST'), S('sign', 458, 448, 0.85, '#5e2a3e', '#ffd97a', 'OPEN'),
      S('tree', 44, 470, 0.85, '#3d5a4c', '#e56aa7'), S('tree', 562, 470, 0.85, '#35524a', '#f2a03d'),
      S('cat', 196, 544, 0.85, '#3a3040', '#f7d154', null, 3),
      S('crate', 420, 544, 0.85, '#8a5a33', '#e56aa7'), S('barrel', 96, 470, 0.85, '#7a4a3a', '#f7d154'),
      S('flowerpot', 512, 544, 0.85, '#7a5fd0', '#e56aa7', null, 5),
      S('bird', 330, 140, 0.7, '#8a84b8', null, null, 7),
    ],
  },
  {
    name: 'Alpine Village', sub: 'First snow over Pine Hollow', backdrop: 'alpine',
    sky: ['#a8d0ec', '#f2f8fd'], far: '#cfe2f0', ground: '#eef4fa', ground2: '#d8e6f2', water: '#bcdcf2',
    slots: [
      S('sun', 92, 70, 0.9, '#f7c948', '#f7d154'),
      S('cloud', 280, 60, 0.95, '#ffffff'), S('cloud', 486, 96, 0.8, '#ffffff'), S('cloud', 170, 118, 0.65, '#f6fbff'),
      S('bird', 380, 130, 0.75, '#c9553e', null, null, 1), S('bird', 440, 162, 0.65, '#5a6b7d', null, null, 2),
      S('house', 130, 398, 1, '#a5713f', '#7a4a3a', null, 1), S('house', 470, 398, 1, '#8a5a33', '#5e4a63', null, 2),
      S('house', 300, 384, 0.85, '#b9834e', '#a03d2e', null, 0),
      S('pine', 44, 452, 1, '#2e6b4f', '#e2483d'), S('pine', 560, 452, 1, '#2e6b4f', '#f7d154'),
      S('pine', 214, 430, 0.85, '#35785a', '#f2a03d'), S('pine', 392, 430, 0.85, '#2a6248', '#e56aa7'),
      S('pine', 96, 520, 0.8, '#35785a', '#3d7bd6'), S('pine', 512, 520, 0.8, '#2e6b4f', '#e2483d'),
      S('snowman', 196, 528, 0.95, '#e2483d', '#3d7bd6'), S('snowman', 440, 470, 0.7, '#2ea8a0', '#e56aa7'),
      S('sled', 316, 534, 0.95, '#c9553e', '#2ea8a0'),
      S('person', 96, 532, 0.92, '#e2483d', '#f7d154', null, 0), S('person', 512, 534, 0.92, '#3d7bd6', '#e56aa7', null, 1),
      S('person', 262, 472, 0.82, '#f2a03d', '#2ea8a0', null, 2), S('person', 368, 474, 0.82, '#7a5fd0', '#f7d154', null, 3),
      S('lamp', 160, 474, 0.88, '#ffd97a', null, null, 5), S('lamp', 452, 532, 0.85, '#ffd97a', null, null, 6),
      S('sign', 300, 446, 0.85, '#fff8e6', '#7a4a1d', 'SKI →'),
      S('cat', 140, 544, 0.8, '#f4f1e6', '#e2483d', null, 4),
      S('crate', 356, 544, 0.82, '#a5713f', '#e2483d'), S('barrel', 56, 478, 0.85, '#8a5a33', '#5a5f6e'),
      S('balloon', 520, 210, 0.8, '#e56aa7', null, null, 6), S('kite', 210, 196, 0.75, '#3d7bd6', '#f7d154', null, 2),
      S('bunting', 300, 252, 1.1, '#e2483d', '#2ea8a0'),
      S('mushroom', 250, 540, 0.7, '#c9553e', '#ffffff'),
    ],
  },
  {
    name: 'Desert Caravan', sub: 'The oasis at golden hour', backdrop: 'desert',
    sky: ['#f2a56b', '#fde3b8'], far: '#e0a878', ground: '#eec27f', ground2: '#dda95e', water: '#4fb8c9',
    slots: [
      S('sun', 300, 96, 1.15, '#f2762e', '#f7d154'),
      S('cloud', 104, 70, 0.85, '#fde8d2'), S('cloud', 500, 64, 0.8, '#fde8d2'), S('cloud', 420, 140, 0.6, '#fbd9b8'),
      S('bird', 150, 140, 0.8, '#7a4a3a', null, null, 3), S('bird', 452, 178, 0.7, '#8a5a44', null, null, 4),
      S('palm', 84, 440, 1, '#3f9a4c', '#8a5a33', null, 1), S('palm', 500, 436, 1.05, '#35785a', '#a5713f', null, 2),
      S('palm', 196, 410, 0.8, '#4aa355', '#8a5a33', null, 3), S('palm', 408, 414, 0.78, '#3f9a4c', '#7a5230', null, 4),
      S('tent', 150, 516, 1, '#c94f6d', '#f7d154', 'SILK'), S('tent', 456, 516, 1, '#2e7d9b', '#f2a03d', 'SPICE'),
      S('camel', 304, 500, 0.98, '#d9a05e', '#c94f6d', null, 1), S('camel', 108, 452, 0.68, '#c98d52', '#2ea8a0', null, 2),
      S('person', 216, 534, 0.95, '#f4f1e6', '#c94f6d', null, 0), S('person', 396, 536, 0.95, '#3d7bd6', '#f7d154', null, 1),
      S('person', 52, 536, 0.9, '#e2483d', '#f4f1e6', null, 2), S('person', 552, 536, 0.9, '#2ea8a0', '#f2a03d', null, 3),
      S('cactus', 256, 452, 0.85, '#3f9a4c', '#e56aa7'), S('cactus', 548, 462, 0.95, '#35785a', '#f7d154'),
      S('cactus', 44, 462, 0.75, '#4aa355', '#e2483d'),
      S('jar', 246, 540, 0.95, '#c96f3e', '#7a4a1d'), S('jar', 356, 542, 0.85, '#2e7d9b', '#f7d154'),
      S('jar', 500, 452, 0.75, '#a03d2e', '#fde8c8'),
      S('well', 304, 444, 0.82, '#c9b896', '#c9553e'),
      S('sign', 168, 448, 0.82, '#fff3d6', '#a03d2e', 'OASIS'), S('sign', 438, 448, 0.8, '#fde8c8', '#7a4a1d', '7 MI'),
      S('crate', 84, 544, 0.85, '#b9834e', '#f2a03d'), S('barrel', 524, 544, 0.85, '#9a6b42', '#5a5f6e'),
      S('cat', 306, 546, 0.82, '#e8d9c2', '#2ea8a0', null, 5),
      S('bunting', 304, 262, 1.15, '#c94f6d', '#f7d154'),
      S('lantern', 228, 330, 0.85, '#f2a03d', '#c94f6d', null, 8), S('lantern', 384, 330, 0.85, '#e56aa7', '#f7d154', null, 9),
    ],
  },
  {
    name: 'The Glass Garden', sub: 'Butterflies in the greenhouse', backdrop: 'garden',
    sky: ['#bfe8d8', '#f2fbe8'], far: '#9fd4b8', ground: '#8fce7a', ground2: '#74b862', water: '#7cc4e8',
    slots: [
      S('sun', 530, 70, 0.9, '#f7b733', '#f7d154'),
      S('cloud', 130, 66, 0.9, '#ffffff'), S('cloud', 330, 50, 0.75, '#ffffff'),
      S('butterfly', 170, 150, 0.95, '#e56aa7', '#7a5fd0', null, 1), S('butterfly', 420, 128, 0.85, '#3d7bd6', '#f7d154', null, 2),
      S('butterfly', 300, 196, 0.75, '#f2762e', '#e2483d', null, 3), S('butterfly', 84, 240, 0.7, '#7a5fd0', '#e56aa7', null, 4),
      S('bird', 240, 104, 0.75, '#e2483d', null, null, 6), S('bird', 470, 196, 0.7, '#2ea8a0', null, null, 7),
      S('tree', 88, 452, 1, '#4aa355', '#e56aa7'), S('tree', 516, 452, 1, '#57b25e', '#f2762e'),
      S('tree', 300, 420, 0.85, '#3f9a4c', '#f7d154'),
      S('fountain', 300, 522, 0.95, '#cfd8ce', '#7cc4e8'),
      S('hive', 180, 500, 0.95, '#f2b93d', '#8a5a1d', null, 1), S('hive', 432, 496, 0.85, '#f7c948', '#7a4a1d', null, 2),
      S('mushroom', 120, 536, 0.95, '#e2483d', '#ffffff'), S('mushroom', 486, 538, 0.85, '#7a5fd0', '#ffffff'),
      S('mushroom', 228, 452, 0.7, '#f2762e', '#fff3d6'),
      S('flowerpot', 64, 540, 0.9, '#c9553e', '#e56aa7', null, 1), S('flowerpot', 548, 540, 0.9, '#2ea8a0', '#f7d154', null, 2),
      S('flowerpot', 392, 452, 0.8, '#7a5fd0', '#e2483d', null, 3), S('flowerpot', 208, 544, 0.82, '#f2a03d', '#ffffff', null, 4),
      S('bench', 150, 470, 0.88, '#8a5a33', '#e56aa7'), S('bench', 462, 470, 0.88, '#a5713f', '#2ea8a0'),
      S('person', 252, 536, 0.92, '#57b25e', '#f7d154', null, 1), S('person', 360, 538, 0.92, '#e56aa7', '#3d7bd6', null, 2),
      S('cat', 330, 452, 0.8, '#f2a03d', '#57b25e', null, 6),
      S('sign', 300, 330, 0.85, '#eaf6e2', '#2e6b4f', 'ROSES'),
      S('lamp', 130, 400, 0.82, '#ffd97a', null, null, 7), S('lamp', 476, 400, 0.82, '#ffd97a', null, null, 8),
      S('bunting', 300, 262, 1.1, '#57b25e', '#e56aa7'),
      S('balloon', 520, 250, 0.75, '#f7d154', null, null, 7),
      S('crate', 44, 462, 0.8, '#b9834e', '#e2483d'),
    ],
  },
];

// ---------- scene instance + backdrop ----------
export function buildScene(def, seed) {
  const r = rng(seed);
  const slots = def.slots.map((s, i) => ({ ...s, i, jx: (r() - 0.5) * 6, jy: (r() - 0.5) * 4, phase: r() * 10 }));
  const decor = [];
  for (let i = 0; i < 260; i++) decor.push({ x: r() * 600, y: r(), k: r(), s: 0.5 + r() });
  const far = [];
  for (let i = 0; i < 14; i++) far.push({ x: i * 46 + r() * 22, w: 34 + r() * 40, h: 40 + r() * 90, k: r() });
  return { def, slots, decor, far, seed };
}

function backdrop(c, inst, t) {
  const { def } = inst;
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, def.sky[0]); g.addColorStop(0.62, def.sky[1]); g.addColorStop(1, def.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, 600, 540);
  const kind = def.backdrop;
  const horizon = kind === 'harbor' ? 372 : kind === 'desert' ? 400 : 404;

  if (kind === 'alpine' || kind === 'desert' || kind === 'garden') {
    // distant ridge / dunes / hedge hills
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = layer ? shade(def.far, 0.94) : def.far;
      c.beginPath(); c.moveTo(0, horizon);
      for (const f of inst.far) {
        const peak = horizon - f.h * (layer ? 0.55 : 1) - (kind === 'desert' ? 30 : 60);
        c.lineTo(f.x + f.w / 2, peak); c.lineTo(f.x + f.w, horizon - 14 - f.k * 30);
      }
      c.lineTo(600, horizon); c.closePath(); c.fill();
      if (kind === 'alpine' && layer === 0) {
        c.fillStyle = 'rgba(255,255,255,0.9)';
        for (const f of inst.far) {
          const peak = horizon - f.h - 60;
          poly(c, [[f.x + f.w / 2 - 13, peak + 24], [f.x + f.w / 2, peak], [f.x + f.w / 2 + 13, peak + 24], [f.x + f.w / 2 + 4, peak + 17], [f.x + f.w / 2 - 4, peak + 21]], 'rgba(255,255,255,0.92)');
        }
      }
    }
  } else {
    // distant rooftops / skyline
    for (const f of inst.far) {
      c.fillStyle = def.far;
      const top = horizon - f.h;
      c.fillRect(f.x, top, f.w, horizon - top);
      poly(c, [[f.x - 3, top], [f.x + f.w / 2, top - 16 - f.k * 14], [f.x + f.w + 3, top]], shade(def.far, 0.88));
      c.fillStyle = kind === 'festival' ? 'rgba(255,214,120,0.85)' : 'rgba(255,255,255,0.5)';
      for (let wy = top + 12; wy < horizon - 14; wy += 18)
        for (let wx = f.x + 7; wx < f.x + f.w - 8; wx += 15)
          if ((wx * 7 + wy * 13) % 5 < 2) c.fillRect(wx, wy, 6, 8);
    }
  }

  // ground
  const gg = c.createLinearGradient(0, horizon, 0, 540);
  gg.addColorStop(0, def.ground); gg.addColorStop(1, def.ground2);
  c.fillStyle = gg; c.fillRect(0, horizon, 600, 540 - horizon);

  if (kind === 'harbor') {
    // water band in front of the far shore, quay in front
    const wg = c.createLinearGradient(0, horizon, 0, 448);
    wg.addColorStop(0, shade(def.water, 1.15)); wg.addColorStop(1, def.water);
    c.fillStyle = wg; c.fillRect(0, horizon, 600, 448 - horizon);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.lineCap = 'round';
    for (const d of inst.decor.slice(0, 46)) {
      const wy = horizon + 8 + d.y * 62, wx = d.x + Math.sin(t * 1.4 + d.k * 9) * 5;
      c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 14 + d.k * 22, wy); c.stroke();
    }
    c.fillStyle = def.ground; c.fillRect(0, 448, 600, 92);
    c.fillStyle = shade(def.ground, 0.88); c.fillRect(0, 448, 600, 8);
    c.strokeStyle = 'rgba(120,86,50,0.35)'; c.lineWidth = 2;
    for (let x = 20; x < 600; x += 44) { c.beginPath(); c.moveTo(x, 456); c.lineTo(x - 8, 540); c.stroke(); }
  }
  if (kind === 'square') {
    c.strokeStyle = 'rgba(120,108,84,0.4)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(0, horizon + 14 + i * i * 3.4); c.lineTo(600, horizon + 14 + i * i * 3.4); c.stroke(); }
    for (let x = -200; x < 800; x += 72) { c.beginPath(); c.moveTo(300 + (x - 300) * 0.42, horizon); c.lineTo(x, 540); c.stroke(); }
    ell(c, 300, 512, 150, 26, 'rgba(120,108,84,0.22)');
  }
  if (kind === 'festival') {
    for (const d of inst.decor.slice(0, 90)) circ(c, d.x, d.y * 210, 1.1 + d.k * 1.4, `rgba(255,240,200,${0.35 + d.k * 0.5})`);
    ell(c, 300, 516, 260, 34, 'rgba(255,190,110,0.13)');
  }
  if (kind === 'alpine') {
    for (const d of inst.decor.slice(0, 130)) {
      const sx = (d.x + t * (8 + d.k * 14)) % 620 - 10;
      const sy = (d.y * 560 + t * (16 + d.k * 22)) % 560 - 10;
      circ(c, sx, sy, 1.4 + d.k * 2, 'rgba(255,255,255,0.85)');
    }
    ell(c, 120, 500, 130, 20, 'rgba(190,214,238,0.5)'); ell(c, 470, 528, 150, 22, 'rgba(190,214,238,0.45)');
  }
  if (kind === 'desert') {
    ell(c, 300, 470, 150, 26, shade(def.water, 1.05));
    ell(c, 300, 466, 132, 20, def.water);
    for (let i = 0; i < 5; i++) ell(c, 220 + i * 40 + Math.sin(t * 1.6 + i * 2) * 4, 464 + (i % 2) * 7, 16, 3, 'rgba(255,255,255,0.55)');
    c.strokeStyle = 'rgba(180,128,66,0.45)'; c.lineWidth = 2.4;
    for (const d of inst.decor.slice(0, 36)) {
      const dy = 420 + d.y * 112;
      c.beginPath(); c.moveTo(d.x, dy); c.quadraticCurveTo(d.x + 22, dy - 6, d.x + 48, dy); c.stroke();
    }
  }
  if (kind === 'garden') {
    // greenhouse glass arcs
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(300, 470, 190 + i * 62, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); }
    for (const a of [0.18, 0.36, 0.5, 0.64, 0.82]) {
      line(c, 300 + Math.cos(Math.PI * (1 + a)) * 190, 470 + Math.sin(Math.PI * (1 + a)) * 190,
        300 + Math.cos(Math.PI * (1 + a)) * 440, 470 + Math.sin(Math.PI * (1 + a)) * 440, 'rgba(255,255,255,0.4)', 2.4);
    }
    ell(c, 300, 524, 190, 28, 'rgba(90,150,80,0.35)');
  }
  // ground texture speckles / tufts (identical on both panels)
  for (const d of inst.decor.slice(90, 240)) {
    const gy = horizon + 16 + d.y * (540 - horizon - 22);
    if (kind === 'garden' || kind === 'alpine') {
      const col = kind === 'garden' ? (d.k > 0.82 ? ['#e56aa7', '#f7d154', '#ffffff'][Math.floor(d.k * 30) % 3] : '#5da653') : 'rgba(255,255,255,0.9)';
      if (d.k > 0.82 && kind === 'garden') circ(c, d.x, gy, 2.6 * d.s, col);
      else { line(c, d.x, gy, d.x - 3, gy - 7 * d.s, col, 1.8); line(c, d.x, gy, d.x + 3, gy - 8 * d.s, col, 1.8); }
    } else {
      ell(c, d.x, gy, 4.5 * d.s, 1.8 * d.s, 'rgba(60,44,30,0.16)');
    }
  }
  // vignette
  const vg = c.createRadialGradient(300, 260, 240, 300, 270, 460);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(24,16,44,0.20)');
  c.fillStyle = vg; c.fillRect(0, 0, 600, 540);
}

// Draw one panel. side 0 = original, side 1 = mutated. diffs: Map slotIndex -> diff.
export function drawScene(c, inst, side, diffs, t) {
  backdrop(c, inst, t);
  const order = [...inst.slots].sort((a, b) => a.y - b.y);
  for (const s of order) {
    const d = diffs.get(s.i);
    if (d && side === 0 && d.kind === 'extra') continue;
    if (d && side === 1 && d.kind === 'hide') continue;
    let x = s.x + s.jx, y = s.y + s.jy, sc = s.s, col = s.col, c2 = s.c2, label = s.label, v = s.v, flip = 1;
    if (d && side === 1) {
      if (d.kind === 'color') col = d.altCol;
      else if (d.kind === 'color2') c2 = d.altCol;
      else if (d.kind === 'move') { x += d.dx; y += d.dy; }
      else if (d.kind === 'label') label = d.altLabel;
      else if (d.kind === 'flip') flip = -1;
      else if (d.kind === 'grow') sc *= 1.38;
      else if (d.kind === 'shrink') sc *= 0.66;
      else if (d.kind === 'time') v = s.v + 2.4;
    }
    c.save();
    if (flip < 0) { c.translate(x * 2, 0); c.scale(-1, 1); }
    PAINT[s.t](c, x, y, sc, col, c2, label, v + s.phase * 0.13, t);
    c.restore();
  }
}
