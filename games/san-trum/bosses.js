// Săn Trùm Mưa Đạn – 12 trùm, mỗi trùm nhiều giai đoạn với kiểu đạn riêng.
// Mỗi giai đoạn: { hp: tỉ lệ máu, move(B, A, dt), fire(B, A, dt) }. A là API bắn đạn do main.js cung cấp.
const TAU = Math.PI * 2, PI = Math.PI;
const sin = Math.sin, cos = Math.cos;

// ---------- vẽ chung ----------
function poly(g, x, y, r, n, rot = 0) { g.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; g[i ? 'lineTo' : 'moveTo'](x + cos(a) * r, y + sin(a) * r); } g.closePath(); }
function core(g, x, y, r, c, t, hurt) {
  const gl = g.createRadialGradient(x, y, 0, x, y, r * 2.4); gl.addColorStop(0, c); gl.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.35 + 0.15 * sin(t * 6); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.4, 0, TAU); g.fill(); g.globalAlpha = 1;
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, hurt ? '#fff' : c); gr.addColorStop(1, shadeC(c, -0.5));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function metal(g, x0, y0, x1, y1, c) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, shadeC(c, 0.35)); gr.addColorStop(0.5, c); gr.addColorStop(1, shadeC(c, -0.45)); return gr; }
function shadeC(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  if (k > 0) { r += (255 - r) * k; gg += (255 - gg) * k; b += (255 - b) * k; } else { r *= 1 + k; gg *= 1 + k; b *= 1 + k; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(b)).toString(16).slice(1);
}
function stroke(g, c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }

// ---------- di chuyển ----------
const sway = (ax, fx, cy = 0.2, ay = 10) => (B, A, dt) => { B.tx = A.FW / 2 + sin(B.t * fx) * ax; B.ty = A.FH * cy + sin(B.t * fx * 2) * ay; };
const hold = (cy = 0.22) => (B, A) => { B.tx = A.FW / 2; B.ty = A.FH * cy; };
const fig8 = (ax, ay, f, cy = 0.24) => (B, A) => { B.tx = A.FW / 2 + sin(B.t * f) * ax; B.ty = A.FH * cy + sin(B.t * f * 2) * ay; };

// ---------- 12 trùm ----------
export const BOSSES = [
  { id: 'hex', n: 'Vệ Binh Lục Giác', e: 'Hex Sentinel', c: '#5af0ff', c2: '#2a6a9a', bg: ['#071a2e', '#0d3350'], hp: 700, r: 30,
    draw(g, B, t) {
      for (let i = 0; i < 6; i++) { const a = t * 0.8 + i / 6 * TAU, x = B.x + cos(a) * 38, y = B.y + sin(a) * 38; poly(g, x, y, 11, 6, a); g.fillStyle = metal(g, x - 10, y - 10, x + 10, y + 10, '#3a7aa8'); g.fill(); stroke(g, '#9af6ff', 1.5); }
      poly(g, B.x, B.y, 30, 6, -t * 0.4); g.fillStyle = metal(g, B.x - 30, B.y - 30, B.x + 30, B.y + 30, '#2a5a80'); g.fill(); stroke(g, '#5af0ff', 2.5);
      core(g, B.x, B.y, 13, '#5af0ff', t, B.flash > 0);
    },
    ph: [
      { hp: 0.35, move: sway(90, 0.7), fire(B, A) { A.every(B, 'a', 1.0, () => A.fan(B.x, B.y + 20, A.aim(B.x, B.y), 5, 0.55, 150, { k: 'orb', c: '#5af0ff' })); A.every(B, 'b', 2.2, (n) => A.ring(B.x, B.y, 14, 100, n * 0.2, { k: 'rice', c: '#9af6ff' })); } },
      { hp: 0.35, move: hold(0.24), fire(B, A) { A.every(B, 'a', 0.085, () => { for (let k = 0; k < 2; k++) A.shot(B.x, B.y, B.t * 2.1 + k * PI, 115, { k: 'rice', c: '#5af0ff' }); }); A.every(B, 'b', 1.8, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.3, 170, { k: 'big', c: '#ffffff' })); } },
      { hp: 0.3, move: sway(110, 1.0), fire(B, A) { A.every(B, 'a', 1.2, (n) => { A.ring(B.x, B.y, 20, 115, n * 0.15, { k: 'orb', c: '#5af0ff' }); A.ring(B.x, B.y, 20, 80, n * 0.15 + 0.16, { k: 'orb', c: '#2ab0ff' }); }); A.every(B, 'b', 0.6, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.22, 200, { k: 'rice', c: '#fff' })); } }
    ] },
  { id: 'moth', n: 'Bướm Đêm Thép', e: 'Steel Moth', c: '#ff9ad8', c2: '#8a3a7a', bg: ['#1a0a24', '#3a1440'], hp: 900, r: 26,
    draw(g, B, t) {
      const fl = sin(t * 7) * 0.25;
      for (const s of [-1, 1]) {
        g.save(); g.translate(B.x, B.y); g.scale(s, 1); g.rotate(fl);
        g.beginPath(); g.moveTo(4, -6); g.bezierCurveTo(40, -46, 86, -30, 74, 4); g.bezierCurveTo(60, 20, 26, 10, 4, 6); g.fillStyle = metal(g, 0, -40, 70, 20, '#c05aa0'); g.fill(); stroke(g, '#ffc8ec', 2);
        g.beginPath(); g.moveTo(4, 8); g.bezierCurveTo(30, 18, 52, 40, 36, 56); g.bezierCurveTo(20, 60, 8, 34, 4, 12); g.fillStyle = metal(g, 0, 8, 40, 56, '#8a3a7a'); g.fill(); stroke(g, '#ffc8ec', 1.5);
        g.fillStyle = '#ffe4f6'; g.beginPath(); g.arc(46, -14, 7, 0, TAU); g.fill(); g.fillStyle = '#ff5ab8'; g.beginPath(); g.arc(46, -14, 4, 0, TAU); g.fill();
        g.restore();
      }
      g.fillStyle = metal(g, B.x - 8, B.y - 26, B.x + 8, B.y + 30, '#6a2a5a'); g.beginPath(); g.ellipse(B.x, B.y + 4, 9, 30, 0, 0, TAU); g.fill();
      core(g, B.x, B.y - 6, 9, '#ff9ad8', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: sway(70, 0.6, 0.2), fire(B, A) { A.every(B, 'a', 0.11, () => { for (const s of [-1, 1]) A.shot(B.x + s * 60, B.y - 10, PI / 2 + s * (0.25 + sin(B.t * 2.6) * 0.55), 135, { k: 'rice', c: '#ff9ad8' }); }); } },
      { hp: 0.34, move: hold(0.2), fire(B, A) { A.every(B, 'a', 1.3, (n) => { for (let k = 0; k < 12; k++) A.shot(B.x, B.y, k / 12 * TAU + n * 0.13, 120, { k: 'orb', c: k % 2 ? '#ff9ad8' : '#ffd0f0', turn: k % 2 ? 0.7 : -0.7, life: 7 }); }); A.every(B, 'b', 2.4, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 5, 0.5, 160, { k: 'big', c: '#fff' })); } },
      { hp: 0.33, move: sway(100, 0.9, 0.18), fire(B, A) { A.every(B, 'a', 0.05, () => A.shot(A.rnd() * A.FW, B.y - 20, PI / 2 + (A.rnd() - 0.5) * 0.4, 50 + A.rnd() * 60, { k: 'star', c: '#ffd0f0', acc: 45, max: 170 })); A.every(B, 'b', 1.3, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 5, 0.6, 175, { k: 'rice', c: '#ff5ab8' })); } }
    ] },
  { id: 'fort', n: 'Pháo Đài Bay', e: 'Sky Fortress', c: '#ffb347', c2: '#6a4a2a', bg: ['#2a1a0a', '#4a2a10'], hp: 1150, r: 28,
    tur: [[-70, 6], [-36, 18], [36, 18], [70, 6]],
    draw(g, B, t) {
      g.fillStyle = metal(g, B.x - 90, B.y - 30, B.x + 90, B.y + 30, '#7a6a5a');
      g.beginPath(); g.moveTo(B.x - 96, B.y); g.lineTo(B.x - 70, B.y - 26); g.lineTo(B.x + 70, B.y - 26); g.lineTo(B.x + 96, B.y); g.lineTo(B.x + 60, B.y + 28); g.lineTo(B.x - 60, B.y + 28); g.closePath(); g.fill(); stroke(g, '#ffd8a0', 2);
      g.fillStyle = '#3a2a1a'; for (let i = -4; i <= 4; i++) g.fillRect(B.x + i * 18 - 5, B.y - 20, 10, 5);
      for (const [dx, dy] of this.tur) { const x = B.x + dx, y = B.y + dy, a = B.ta || PI / 2; g.fillStyle = '#4a3a2a'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); stroke(g, '#ffb347', 1.5); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#ffd8a0'; g.fillRect(0, -2.5, 14, 5); g.restore(); }
      for (const s of [-1, 1]) { const fy = B.y + 30 + sin(t * 30 + s) * 3; g.fillStyle = 'rgba(255,170,60,.7)'; g.beginPath(); g.moveTo(B.x + s * 40 - 7, B.y + 26); g.lineTo(B.x + s * 40, fy + 12); g.lineTo(B.x + s * 40 + 7, B.y + 26); g.fill(); }
      core(g, B.x, B.y - 2, 13, '#ffb347', t, B.flash > 0);
    },
    ph: [
      { hp: 0.35, move: sway(60, 0.5, 0.17, 6), fire(B, A) { B.ta = A.aim(B.x, B.y); A.every(B, 'a', 0.22, (n) => { const [dx, dy] = this.tur[n % 4]; A.shot(B.x + dx, B.y + dy, A.aim(B.x + dx, B.y + dy), 165, { k: 'orb', c: '#ffb347' }); }); A.every(B, 'b', 2.0, () => A.ring(B.x, B.y, 22, 105, B.t, { k: 'rice', c: '#ffd8a0' })); } },
      { hp: 0.35, move: hold(0.17), fire(B, A) { B.ta = PI / 2; A.every(B, 'a', 2.6, () => { for (let k = 0; k < 3; k++) A.laser(30 + A.rnd() * (A.FW - 60), 0, PI / 2, { w: 22, warn: 0.9, dur: 0.8, c: '#ffb347' }); }); A.every(B, 'b', 0.9, () => { for (const [dx, dy] of this.tur) A.fan(B.x + dx, B.y + dy, PI / 2, 3, 0.5, 120, { k: 'rice', c: '#ffd8a0' }); }); } },
      { hp: 0.3, move: sway(80, 0.7, 0.16, 6), fire(B, A) { B.ta = A.aim(B.x, B.y); A.every(B, 'a', 1.5, () => { const gap = 40 + A.rnd() * (A.FW - 120), n = 24; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * A.FW; if (Math.abs(x - gap - 20) < 34) continue; A.shot(x, -6, PI / 2, 85, { k: 'orb', c: '#ff8a3d' }); } }); A.every(B, 'b', 0.45, (n) => { const [dx, dy] = this.tur[n % 4]; A.shot(B.x + dx, B.y + dy, A.aim(B.x + dx, B.y + dy), 185, { k: 'rice', c: '#fff' }); }); } }
    ] },
  { id: 'jelly', n: 'Sứa Plasma', e: 'Plasma Jelly', c: '#7dffb0', c2: '#1a6a4a', bg: ['#04201a', '#083a2c'], hp: 1350, r: 30,
    draw(g, B, t) {
      for (let i = 0; i < 6; i++) { const x0 = B.x - 30 + i * 12; g.beginPath(); g.moveTo(x0, B.y + 14); for (let k = 1; k <= 8; k++) g.lineTo(x0 + sin(t * 3 + i + k * 0.7) * (k * 1.6), B.y + 14 + k * 8); stroke(g, i % 2 ? '#7dffb0' : '#3ad890', 3); }
      const gr = g.createRadialGradient(B.x, B.y - 10, 4, B.x, B.y, 44); gr.addColorStop(0, 'rgba(220,255,235,.95)'); gr.addColorStop(0.5, 'rgba(125,255,176,.6)'); gr.addColorStop(1, 'rgba(30,140,90,.25)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(B.x, B.y, 44 + sin(t * 3) * 3, 30 - sin(t * 3) * 2, 0, PI, TAU); g.quadraticCurveTo(B.x, B.y + 26, B.x - 44, B.y); g.fill(); stroke(g, '#c8ffe0', 2);
      core(g, B.x, B.y - 6, 10, '#7dffb0', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: sway(80, 0.5, 0.2, 14), fire(B, A) { A.every(B, 'a', 0.09, (n) => { const i = n % 4, x = B.x - 27 + i * 18; A.shot(x, B.y + 40, PI / 2 + sin(B.t * 2.2 + i * 1.3) * 0.6, 125, { k: 'orb', c: i % 2 ? '#7dffb0' : '#c8ffe0' }); }); } },
      { hp: 0.33, move: sway(100, 0.7, 0.2, 10), fire(B, A) { A.every(B, 'a', 0.85, () => { for (const s of [-0.35, 0.35]) A.shot(B.x, B.y + 10, A.aim(B.x, B.y) + s, 95, { k: 'bub', c: '#7dffb0', r: 12, split: { at: 1.1, n: 9, spd: 115, k: 'orb', c: '#c8ffe0' } }); }); } },
      { hp: 0.34, move: hold(0.22), fire(B, A) { A.every(B, 'a', 0.55, (n) => { const tu = n % 2 ? 0.9 : -0.9; for (let k = 0; k < 10; k++) A.shot(B.x, B.y, k / 10 * TAU + n * 0.3, 105, { k: 'rice', c: n % 2 ? '#7dffb0' : '#5af0ff', turn: tu, life: 6 }); }); A.every(B, 'b', 2.0, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.2, 190, { k: 'big', c: '#fff' })); } }
    ] },
  { id: 'scorp', n: 'Bọ Cạp Lửa', e: 'Ember Scorpion', c: '#ff6a3d', c2: '#6a1a0a', bg: ['#200604', '#3e0e06'], hp: 1550, r: 26,
    draw(g, B, t) {
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const a = 0.4 + i * 0.25 + sin(t * 8 + i) * 0.08; g.beginPath(); g.moveTo(B.x + s * 14, B.y + i * 6 - 4); g.lineTo(B.x + s * (30 + i * 3), B.y + i * 8 - 10 + sin(a) * 6); g.lineTo(B.x + s * (40 + i * 2), B.y + i * 10 + 4); stroke(g, '#8a2a14', 3.5); }
      for (const s of [-1, 1]) { const cx = B.x + s * 46, cy = B.y + 28; g.fillStyle = metal(g, cx - 12, cy - 12, cx + 12, cy + 12, '#c8482a'); g.beginPath(); g.moveTo(B.x + s * 20, B.y + 8); g.lineTo(cx, cy - 8); g.lineTo(cx + s * 6, cy + 14); g.lineTo(cx - s * 4, cy + 4); g.lineTo(cx - s * 10, cy + 16); g.lineTo(cx - s * 14, cy); g.closePath(); g.fill(); stroke(g, '#ffb08a', 1.5); }
      let px = B.x, py = B.y - 10; for (let i = 0; i < 6; i++) { const a = -PI / 2 + sin(t * 2 + i * 0.5) * 0.25 + (i - 2.5) * 0.25 * (B.tail || 1); const nx = px + cos(a) * 11, ny = py + sin(a) * 11; g.fillStyle = metal(g, nx - 7, ny - 7, nx + 7, ny + 7, '#b03a1e'); g.beginPath(); g.arc(nx, ny, 7.5 - i * 0.6, 0, TAU); g.fill(); px = nx; py = ny; }
      B.tipX = px; B.tipY = py; g.fillStyle = '#ffd34a'; poly(g, px, py, 7, 3, -PI / 2); g.fill();
      g.fillStyle = metal(g, B.x - 22, B.y - 18, B.x + 22, B.y + 22, '#c8482a'); g.beginPath(); g.ellipse(B.x, B.y + 4, 22, 18, 0, 0, TAU); g.fill(); stroke(g, '#ffb08a', 2);
      core(g, B.x, B.y + 4, 9, '#ff6a3d', t, B.flash > 0);
    },
    ph: [
      { hp: 0.25, move: sway(90, 0.6), fire(B, A) { A.every(B, 'a', 0.75, (n) => { const s = n % 2 ? 1 : -1, x = B.x + s * 46, y = B.y + 30; A.fan(x, y, A.aim(x, y), 5, 0.5, 155, { k: 'rice', c: '#ff6a3d' }); }); A.every(B, 'b', 0.16, () => A.shot(B.x + (A.rnd() - 0.5) * 60, B.y + 20, PI / 2 + (A.rnd() - 0.5) * 1.2, 70 + A.rnd() * 40, { k: 'orb', c: '#ffd34a', r: 3.5 })); } },
      { hp: 0.25, move: hold(0.2), fire(B, A) { A.every(B, 'a', 2.4, () => A.laser(B.tipX || B.x, B.tipY || B.y, A.aim(B.tipX || B.x, B.tipY || B.y), { w: 16, warn: 1.0, dur: 0.7, c: '#ff6a3d', track: 0.6 })); A.every(B, 'b', 1.2, (n) => A.ring(B.x, B.y, 18, 110, n * 0.17, { k: 'orb', c: '#ff8a3d' })); } },
      { hp: 0.25, move: sway(70, 0.8), fire(B, A) { A.every(B, 'a', 1.0, () => A.shot(B.x, B.y + 20, A.aim(B.x, B.y), 135, { k: 'big', c: '#ffd34a', r: 11, split: { at: 0.9, n: 12, spd: 120, k: 'rice', c: '#ff6a3d' } })); A.every(B, 'b', 0.5, () => A.fan(B.x, B.y, PI / 2, 2, 1.4, 130, { k: 'orb', c: '#ff8a3d' })); } },
      { hp: 0.25, move(B, A) { B.tx = A.FW / 2 + Math.sign(sin(B.t * 0.9)) * (A.FW / 2 - 60); B.ty = A.FH * 0.18; B.spd = 3.5; }, fire(B, A) { A.every(B, 'a', 0.07, () => A.shot(B.x + (A.rnd() - 0.5) * 50, B.y + 10, PI / 2, 60 + A.rnd() * 30, { k: 'orb', c: '#ffd34a', acc: 70, max: 200 })); A.every(B, 'b', 1.4, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 7, 0.9, 150, { k: 'rice', c: '#ff6a3d' })); } }
    ] },
  { id: 'storm', n: 'Mắt Bão', e: 'Storm Eye', c: '#a78bff', c2: '#3a2a7a', bg: ['#0a0820', '#1c1848'], hp: 1750, r: 28,
    draw(g, B, t) {
      for (let i = 0; i < 3; i++) { g.save(); g.translate(B.x, B.y); g.rotate(t * (1.2 - i * 0.35) * (i % 2 ? -1 : 1)); g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(0, 0); g.arc(0, 0, 44 + i * 10, k * PI / 2, k * PI / 2 + 0.9); } stroke(g, `rgba(167,139,255,${0.55 - i * 0.14})`, 3 - i * 0.6); g.restore(); }
      const gr = g.createRadialGradient(B.x, B.y, 2, B.x, B.y, 30); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, '#e0d6ff'); gr.addColorStop(1, '#5a4ab8');
      g.fillStyle = gr; g.beginPath(); g.ellipse(B.x, B.y, 30, 20, 0, 0, TAU); g.fill(); stroke(g, '#d8ccff', 2);
      const lk = B.look || 0; g.fillStyle = '#1a0a40'; g.beginPath(); g.arc(B.x + cos(lk) * 8, B.y + sin(lk) * 5, 10, 0, TAU); g.fill();
      core(g, B.x + cos(lk) * 8, B.y + sin(lk) * 5, 5, '#a78bff', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: hold(0.25), fire(B, A) { B.look = A.aim(B.x, B.y); A.every(B, 'a', 0.06, () => { A.shot(B.x, B.y, B.t * 2.6, 120, { k: 'rice', c: '#a78bff' }); A.shot(B.x, B.y, -B.t * 2.6 + PI, 120, { k: 'rice', c: '#d8ccff' }); }); } },
      { hp: 0.34, move: sway(80, 0.6, 0.24), fire(B, A) { B.look = A.aim(B.x, B.y); A.every(B, 'a', 0.75, (n) => A.ring(B.x, B.y, 22, 25, n * 0.14, { k: 'orb', c: n % 2 ? '#a78bff' : '#5af0ff', acc: 110, max: 230 })); A.every(B, 'b', 1.6, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.25, 200, { k: 'big', c: '#fff' })); } },
      { hp: 0.33, move: hold(0.3), fire(B, A) { B.look = B.t * 2; A.every(B, 'a', 4.2, (n) => { for (let k = 0; k < 4; k++) A.laser(B.x, B.y, k * PI / 2 + n * 0.4, { w: 12, warn: 1.0, dur: 2.6, c: '#d8ccff', rot: n % 2 ? 0.45 : -0.45 }); }); A.every(B, 'b', 0.7, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 5, 0.4, 150, { k: 'orb', c: '#a78bff' })); } }
    ] },
  { id: 'serp', n: 'Rắn Pha Lê', e: 'Crystal Serpent', c: '#5ad8ff', c2: '#1a4a6a', bg: ['#041824', '#06283a'], hp: 1950, r: 22, segs: 9,
    draw(g, B, t) {
      const S = B.seg || []; for (let i = S.length - 1; i >= 0; i--) { const s = S[i], r = 15 - i * 0.7; poly(g, s.x, s.y, r, 4, t + i * 0.4); g.fillStyle = metal(g, s.x - r, s.y - r, s.x + r, s.y + r, i % 2 ? '#3a9ac8' : '#5ad8ff'); g.fill(); stroke(g, '#d8f6ff', 1.5); }
      g.save(); g.translate(B.x, B.y); g.rotate(B.hd || PI / 2); g.beginPath(); g.moveTo(26, 0); g.lineTo(4, -18); g.lineTo(-18, -12); g.lineTo(-18, 12); g.lineTo(4, 18); g.closePath(); g.fillStyle = metal(g, -18, -18, 26, 18, '#4ab8e8'); g.fill(); stroke(g, '#e8fbff', 2);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(8, -8, 3.5, 0, TAU); g.arc(8, 8, 3.5, 0, TAU); g.fill(); g.restore();
      core(g, B.x, B.y, 7, '#5ad8ff', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move(B, A) { B.tx = A.FW / 2 + sin(B.t * 1.1) * (A.FW / 2 - 50); B.ty = A.FH * 0.25 + sin(B.t * 2.2) * 50; B.spd = 4; }, fire(B, A) { A.every(B, 'a', 0.2, (n) => { const s = (B.seg || [])[n % 9]; if (s) A.shot(s.x, s.y, A.aim(s.x, s.y), 150, { k: 'rice', c: '#5ad8ff' }); }); } },
      { hp: 0.34, move(B, A) { B.tx = A.FW / 2 + sin(B.t * 0.8) * 110; B.ty = A.FH * 0.2 + cos(B.t * 1.6) * 30; B.spd = 3; }, fire(B, A) { A.every(B, 'a', 0.5, (n) => A.fan(B.x, B.y, PI / 2 + sin(n) * 0.4, 6, 1.6, 140, { k: 'star', c: n % 2 ? '#5ad8ff' : '#d8f6ff', bounce: 2 })); } },
      { hp: 0.33, move(B, A) { B.tx = A.FW / 2 + sin(B.t * 1.3) * (A.FW / 2 - 50); B.ty = A.FH * 0.24 + sin(B.t * 2.6) * 60; B.spd = 4; }, fire(B, A) { A.every(B, 'a', 0.3, (n) => { const s = (B.seg || [])[n % 9]; if (s) A.ring(s.x, s.y, 6, 90, n * 0.5, { k: 'orb', c: '#d8f6ff' }); }); A.every(B, 'b', 1.1, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 5, 0.45, 180, { k: 'rice', c: '#5ad8ff' })); } }
    ] },
  { id: 'clock', n: 'Cai Ngục Đồng Hồ', e: 'Clockwork Warden', c: '#ffd34a', c2: '#6a5a1a', bg: ['#1a1404', '#30260a'], hp: 2150, r: 30,
    draw(g, B, t) {
      g.save(); g.translate(B.x, B.y); g.rotate(t * 0.5); g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.lineTo(cos(a) * 52, sin(a) * 52); g.lineTo(cos(a + 0.13) * 52, sin(a + 0.13) * 52); g.lineTo(cos(a + 0.26) * 44, sin(a + 0.26) * 44); g.lineTo(cos(a + 0.39) * 44, sin(a + 0.39) * 44); } g.closePath(); g.fillStyle = metal(g, -50, -50, 50, 50, '#a88a30'); g.fill(); stroke(g, '#fff0b0', 1.5); g.restore();
      g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(B.x, B.y, 38, 0, TAU); g.fill(); stroke(g, '#6a5a1a', 3);
      g.fillStyle = '#6a5a1a'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.fillRect(B.x + cos(a) * 31 - 2, B.y + sin(a) * 31 - 2, 4, 4); }
      for (const [a, l, w] of [[B.h1 ?? t, 30, 3], [B.h2 ?? t / 12, 22, 5]]) { g.beginPath(); g.moveTo(B.x, B.y); g.lineTo(B.x + cos(a) * l, B.y + sin(a) * l); stroke(g, '#3a2a0a', w); }
      core(g, B.x, B.y, 7, '#ffd34a', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: hold(0.26), fire(B, A) { if (!B.init) { B.init = 1; A.laser(B.x, B.y, 0, { w: 9, warn: 1.2, dur: 999, c: '#ffd34a', rot: 0.55, bind: 'h1' }); A.laser(B.x, B.y, PI, { w: 9, warn: 1.2, dur: 999, c: '#fff0b0', rot: -0.3, bind: 'h2' }); } A.every(B, 'a', 1.0, (n) => A.ring(B.x, B.y, 12, 95, n * 0.26, { k: 'orb', c: '#ffd34a' })); } },
      { hp: 0.34, move: sway(70, 0.5, 0.22), fire(B, A) { A.every(B, 'a', 2.8, (n) => { for (let k = 0; k < 28; k++) A.shot(B.x, B.y, k / 28 * TAU + n * 0.1, 140, { k: 'rice', c: '#ffd34a', stop: 0.55, wait: 0.9, reaim: 150 }); }); A.every(B, 'b', 0.9, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.3, 160, { k: 'orb', c: '#fff' })); } },
      { hp: 0.33, move: hold(0.24), fire(B, A) { const dir = Math.floor(B.t / 2.5) % 2 ? -1 : 1; B.h1 = B.t * 3 * dir; A.every(B, 'a', 0.09, () => { for (let k = 0; k < 6; k++) A.shot(B.x, B.y, B.h1 + k * TAU / 6, 110, { k: 'rice', c: k % 2 ? '#ffd34a' : '#fff0b0' }); }); } }
    ] },
  { id: 'bloom', n: 'Hoa Độc Tím', e: 'Venom Bloom', c: '#ff5ab8', c2: '#5a1a4a', bg: ['#1a0414', '#2e0a26'], hp: 2350, r: 26,
    draw(g, B, t) {
      for (let i = 0; i < 8; i++) { const a = t * 0.4 + i / 8 * TAU; g.save(); g.translate(B.x, B.y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(18, -20, 50, -14, 58, 0); g.bezierCurveTo(50, 14, 18, 20, 0, 0); g.fillStyle = metal(g, 0, -16, 58, 16, i % 2 ? '#d83a98' : '#ff7ac8'); g.fill(); stroke(g, '#ffd0ec', 1.2); g.restore(); }
      for (let i = 0; i < 10; i++) { const a = -t + i / 10 * TAU; g.fillStyle = '#ffe85a'; g.beginPath(); g.arc(B.x + cos(a) * 18, B.y + sin(a) * 18, 3, 0, TAU); g.fill(); }
      core(g, B.x, B.y, 13, '#ff5ab8', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: hold(0.24), fire(B, A) { A.every(B, 'a', 0.08, (n) => { for (let k = 0; k < 5; k++) A.shot(B.x, B.y, B.t * 0.7 + k / 5 * TAU, 100, { k: 'rice', c: '#ff5ab8', turn: 0.45, life: 6 }); }); A.every(B, 'b', 1.8, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.3, 180, { k: 'big', c: '#ffe85a' })); } },
      { hp: 0.34, move: sway(90, 0.5, 0.22), fire(B, A) { A.every(B, 'a', 0.6, () => { for (let k = 0; k < 3; k++) A.shot(B.x, B.y, PI / 2 + (k - 1) * 0.9, 80, { k: 'seed', c: '#7dff8a', r: 6, home: 1.6, homeT: 1.6, max: 150 }); }); A.every(B, 'b', 0.06, () => A.shot(A.rnd() * A.FW, -6, PI / 2 + (A.rnd() - 0.5) * 0.3, 55 + A.rnd() * 40, { k: 'orb', c: '#ffd0ec', r: 3 })); } },
      { hp: 0.33, move: sway(60, 0.8, 0.2), fire(B, A) { A.every(B, 'a', 0.22, () => { const col = Math.floor(B.t * 1.2) % 2, gx = A.FW / 2 + sin(B.t * 0.9) * (A.FW / 2 - 70); for (let i = 0; i < 9; i++) { const x = i * A.FW / 8; if (Math.abs(x - gx) < 50) continue; A.shot(x, -6, PI / 2, 150, { k: 'rice', c: col ? '#ff5ab8' : '#d83a98' }); } }); A.every(B, 'b', 1.0, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 5, 0.5, 170, { k: 'orb', c: '#ffe85a' })); } }
    ] },
  { id: 'twins', n: 'Song Sinh Nhật Nguyệt', e: 'Sun & Moon Twins', c: '#ffb347', c2: '#8ab4ff', bg: ['#0e0a1e', '#26183a'], hp: 2600, r: 24, twins: true,
    draw(g, B, t) {
      const [s, m] = B.tw || [{ x: B.x - 60, y: B.y }, { x: B.x + 60, y: B.y }];
      g.globalAlpha = 0.35; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(m.x, m.y); stroke(g, '#fff', 1); g.globalAlpha = 1;
      for (let i = 0; i < 10; i++) { const a = t * 0.8 + i / 10 * TAU; g.beginPath(); g.moveTo(s.x + cos(a) * 24, s.y + sin(a) * 24); g.lineTo(s.x + cos(a + 0.15) * 36, s.y + sin(a + 0.15) * 36); g.lineTo(s.x + cos(a + 0.3) * 24, s.y + sin(a + 0.3) * 24); g.fillStyle = '#ffd34a'; g.fill(); }
      core(g, s.x, s.y, 22, '#ffb347', t, B.flash > 0);
      g.fillStyle = metal(g, m.x - 22, m.y - 22, m.x + 22, m.y + 22, '#9ab8ff'); g.beginPath(); g.arc(m.x, m.y, 22, 0, TAU); g.fill(); g.fillStyle = '#26183a'; g.beginPath(); g.arc(m.x + 9, m.y - 5, 18, 0, TAU); g.fill();
      core(g, m.x - 8, m.y + 4, 6, '#8ab4ff', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: sway(40, 0.5, 0.24), fire(B, A) { const [s, m] = B.tw; A.every(B, 'a', 1.1, (n) => A.ring(s.x, s.y, 18, 105, n * 0.2, { k: 'orb', c: '#ffb347' })); A.every(B, 'b', 0.7, () => A.fan(m.x, m.y, A.aim(m.x, m.y), 5, 0.45, 165, { k: 'rice', c: '#8ab4ff' })); } },
      { hp: 0.34, move: hold(0.24), fire(B, A) { const [s, m] = B.tw; A.every(B, 'a', 0.08, () => { A.shot(s.x, s.y, B.t * 2.2, 115, { k: 'rice', c: '#ffb347' }); A.shot(s.x, s.y, B.t * 2.2 + PI, 115, { k: 'rice', c: '#ffd34a' }); A.shot(m.x, m.y, -B.t * 2.2, 115, { k: 'rice', c: '#8ab4ff' }); A.shot(m.x, m.y, -B.t * 2.2 + PI, 115, { k: 'rice', c: '#c8d8ff' }); }); } },
      { hp: 0.33, move: hold(0.27), fire(B, A) { if (!B.beam) { B.beam = 1; A.laser(0, 0, 0, { w: 10, warn: 1.2, dur: 999, c: '#ffffff', twin: true }); } A.every(B, 'a', 0.9, (n) => { const [s, m] = B.tw, o = n % 2 ? s : m; A.ring(o.x, o.y, 16, 95, n * 0.3, { k: 'orb', c: n % 2 ? '#ffb347' : '#8ab4ff' }); }); A.every(B, 'b', 1.6, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 3, 0.3, 190, { k: 'big', c: '#fff' })); } }
    ] },
  { id: 'carrier', n: 'Hàng Không Mẫu Hạm', e: 'Dread Carrier', c: '#9aa4b8', c2: '#3a4050', bg: ['#0a0c12', '#1a1e2a'], hp: 2900, r: 30,
    draw(g, B, t) {
      g.fillStyle = metal(g, B.x - 110, B.y - 40, B.x + 110, B.y + 40, '#6a7488');
      g.beginPath(); g.moveTo(B.x, B.y + 44); g.lineTo(B.x - 50, B.y + 22); g.lineTo(B.x - 112, B.y + 10); g.lineTo(B.x - 120, B.y - 14); g.lineTo(B.x - 40, B.y - 36); g.lineTo(B.x + 40, B.y - 36); g.lineTo(B.x + 120, B.y - 14); g.lineTo(B.x + 112, B.y + 10); g.lineTo(B.x + 50, B.y + 22); g.closePath(); g.fill(); stroke(g, '#d8e0f0', 2);
      g.fillStyle = '#2a3040'; for (const s of [-1, 1]) { g.fillRect(B.x + s * 84 - 12, B.y - 10, 24, 16); g.fillStyle = `rgba(255,90,90,${0.5 + 0.5 * sin(t * 6 + s)})`; g.fillRect(B.x + s * 84 - 8, B.y - 6, 16, 3); g.fillStyle = '#2a3040'; }
      g.fillStyle = '#ffde59'; for (let i = -5; i <= 5; i++) g.fillRect(B.x + i * 9 - 1.5, B.y - 30, 3, 3);
      core(g, B.x, B.y + 6, 14, '#ff5a5a', t, B.flash > 0);
    },
    ph: [
      { hp: 0.33, move: sway(40, 0.4, 0.15, 6), fire(B, A) { A.every(B, 'a', 2.2, (n) => { for (const s of [-1, 1]) A.minion(B.x + s * 84, B.y, s); }); A.every(B, 'b', 1.6, () => { const gx = 40 + A.rnd() * (A.FW - 80); for (let i = 0; i < 16; i++) { const x = (i + 0.5) / 16 * A.FW; if (Math.abs(x - gx) < 34) continue; A.shot(x, B.y + 30, PI / 2, 95, { k: 'orb', c: '#d8e0f0' }); } }); } },
      { hp: 0.34, move: sway(60, 0.5, 0.15, 6), fire(B, A) { A.every(B, 'a', 0.35, (n) => { const s = n % 2 ? 1 : -1; A.shot(B.x + s * 110, B.y, PI / 2 - s * 0.6, 120, { k: 'missile', c: '#ff8a5a', r: 5, home: 1.3, homeT: 1.2, acc: 60, max: 210 }); }); A.every(B, 'b', 1.4, (n) => A.ring(B.x, B.y + 10, 20, 105, n * 0.15, { k: 'rice', c: '#9aa4b8' })); } },
      { hp: 0.33, move: hold(0.15), fire(B, A) { A.every(B, 'a', 4.0, (n) => A.laser(B.x, B.y + 30, PI / 2 + (n % 2 ? 0.9 : -0.9), { w: 30, warn: 1.1, dur: 2.2, c: '#ff5a5a', rot: n % 2 ? -0.75 : 0.75 })); A.every(B, 'b', 0.8, (n) => A.ring(B.x, B.y + 10, 16, 100, n * 0.25, { k: 'orb', c: '#ffd34a' })); A.every(B, 'c', 3.2, () => A.minion(B.x, B.y + 20, 0)); } }
    ] },
  { id: 'void', n: 'Trái Tim Hư Không', e: 'Void Heart', c: '#ff3a6a', c2: '#2a0a1a', bg: ['#050008', '#1a0418'], hp: 3800, r: 30,
    draw(g, B, t) {
      for (let i = 0; i < 3; i++) { g.save(); g.translate(B.x, B.y); g.rotate(t * (0.6 + i * 0.3) * (i % 2 ? -1 : 1)); poly(g, 0, 0, 50 + i * 12, 3 + i, 0); stroke(g, `rgba(255,58,106,${0.7 - i * 0.18})`, 2); g.restore(); }
      const pul = 1 + sin(t * 5) * 0.06; g.save(); g.translate(B.x, B.y); g.scale(pul, pul);
      g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-40, 0, -34, -34, 0, -16); g.bezierCurveTo(34, -34, 40, 0, 0, 26); const gr = g.createRadialGradient(-6, -12, 2, 0, 0, 36); gr.addColorStop(0, '#ffb0c8'); gr.addColorStop(0.4, '#ff3a6a'); gr.addColorStop(1, '#4a0a20'); g.fillStyle = gr; g.fill(); stroke(g, '#ffd0dc', 2); g.restore();
      for (let i = 0; i < 6; i++) { const a = t * 1.5 + i / 6 * TAU; g.fillStyle = '#000'; g.beginPath(); g.arc(B.x + cos(a) * 64, B.y + sin(a) * 64, 6, 0, TAU); g.fill(); stroke(g, '#ff3a6a', 1.5); }
      core(g, B.x, B.y - 2, 8, '#ff3a6a', t, B.flash > 0);
    },
    ph: [
      { hp: 0.2, move: sway(80, 0.5, 0.24), fire(B, A) { A.every(B, 'a', 0.07, () => { for (let k = 0; k < 3; k++) A.shot(B.x, B.y, B.t * 1.9 + k * TAU / 3, 125, { k: 'rice', c: '#ff3a6a' }); }); A.every(B, 'b', 1.3, (n) => A.ring(B.x, B.y, 20, 90, n * 0.2, { k: 'orb', c: '#ffd0dc' })); } },
      { hp: 0.2, move: hold(0.24), fire(B, A) { A.every(B, 'a', 0.6, (n) => { for (let k = 0; k < 12; k++) A.shot(B.x, B.y, k / 12 * TAU + n * 0.2, 110, { k: 'orb', c: n % 2 ? '#ff3a6a' : '#a78bff', turn: n % 2 ? 0.8 : -0.8, life: 6 }); }); A.every(B, 'b', 3.6, () => A.laser(B.x, B.y, A.aim(B.x, B.y), { w: 18, warn: 0.9, dur: 0.8, c: '#ff3a6a', track: 0.5 })); } },
      { hp: 0.2, move: sway(60, 0.6, 0.22), fire(B, A) { A.every(B, 'a', 2.4, (n) => { for (let k = 0; k < 32; k++) A.shot(B.x, B.y, k / 32 * TAU + n * 0.1, 150, { k: 'rice', c: '#ffd0dc', stop: 0.5, wait: 0.8, reaim: 155 }); }); A.every(B, 'b', 1.0, () => A.shot(B.x, B.y, A.aim(B.x, B.y), 130, { k: 'big', c: '#ff3a6a', r: 11, split: { at: 0.8, n: 10, spd: 110, k: 'orb', c: '#ff8aa8' } })); } },
      { hp: 0.2, move: sway(100, 0.9, 0.2), fire(B, A) { A.every(B, 'a', 1.3, () => { const gx = 40 + A.rnd() * (A.FW - 80); for (let i = 0; i < 20; i++) { const x = (i + 0.5) / 20 * A.FW; if (Math.abs(x - gx) < 36) continue; A.shot(x, -6, PI / 2, 100, { k: 'orb', c: '#a78bff' }); } }); A.every(B, 'b', 0.12, () => A.shot(B.x, B.y, B.t * 3, 120, { k: 'star', c: '#ff3a6a', bounce: 1 })); } },
      { hp: 0.2, move: fig8(110, 40, 0.7, 0.26), fire(B, A) { A.every(B, 'a', 0.06, () => { for (let k = 0; k < 4; k++) A.shot(B.x, B.y, B.t * 2.4 + k * TAU / 4, 115, { k: 'rice', c: k % 2 ? '#ff3a6a' : '#ffd0dc', turn: k % 2 ? 0.3 : -0.3, life: 7 }); }); A.every(B, 'b', 0.9, () => A.fan(B.x, B.y, A.aim(B.x, B.y), 5, 0.4, 190, { k: 'big', c: '#fff' })); } }
    ] }
];

export const SHIPS = [
  { id: 'falcon', n: 'Chim Ưng', e: 'Falcon', c: '#5af0ff', c2: '#2a6aff', cost: 0, spd: 230, hit: 3.2, d: 'Đạn toả rộng, bom sóng xung kích quét sạch màn hình', de: 'Wide spread shot; bomb is a shockwave that clears the screen' },
  { id: 'lancer', n: 'Mũi Giáo', e: 'Lancer', c: '#ffb347', c2: '#ff5a3d', cost: 500, spd: 210, hit: 3.2, d: 'Tia laser tập trung cực mạnh, bom là cột sáng khổng lồ', de: 'Focused high-damage laser; bomb is a giant beam' },
  { id: 'wisp', n: 'Đom Đóm', e: 'Wisp', c: '#7dffb0', c2: '#2ab070', cost: 900, spd: 250, hit: 2.4, d: 'Kim đuổi mục tiêu, tâm trúng đạn nhỏ, bom là khiên hút đạn', de: 'Homing needles, tiny hitbox; bomb is a bullet-eating shield' }
];

export const UPGRADES = [
  { id: 'dmg', i: '⚔️', n: 'Sát thương +20%', e: 'Damage +20%', max: 6 },
  { id: 'rate', i: '⚡', n: 'Tốc bắn +15%', e: 'Fire rate +15%', max: 5 },
  { id: 'opt', i: '🛰️', n: 'Vệ tinh phụ bắn theo', e: 'Option drone', max: 4 },
  { id: 'life', i: '❤️', n: '+1 mạng', e: '+1 life', max: 9 },
  { id: 'bomb', i: '💣', n: '+1 bom, bom mạnh hơn', e: '+1 bomb, stronger bombs', max: 9 },
  { id: 'graze', i: '🌀', n: 'Sượt đạn rộng hơn, nạp bom nhanh', e: 'Wider graze, faster bomb charge', max: 3 },
  { id: 'shield', i: '🛡️', n: 'Khiên tự hồi (đỡ 1 phát)', e: 'Regenerating shield (blocks 1 hit)', max: 1 },
  { id: 'crit', i: '🎯', n: 'Chí mạng 15% (x2.5)', e: '15% crit (x2.5)', max: 3 },
  { id: 'slow', i: '⏳', n: 'Bom làm chậm đạn 3 giây', e: 'Bombs slow bullets for 3s', max: 1 }
];
