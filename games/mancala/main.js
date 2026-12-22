// Mancala – bốc hết hạt trong một hố rồi rải ngược chiều kim đồng hồ, mỗi hố một hạt. Hạt cuối rơi vào kho mình thì đi tiếp; rơi vào hố trống bên mình thì ăn cả hạt hố đối diện.
import { boardGame, Hub, T, text } from './board.js';
const W = 360, H = 420, CX = 180;
// 0..5 hố người 1 (dưới, trái→phải), 6 kho người 1, 7..12 hố người 2 (trên, phải→trái), 13 kho người 2
const pitXY = (i) => (i < 6 ? [62 + i * 47, 300] : i === 6 ? [330, 220] : i < 13 ? [62 + (12 - i) * 47, 140] : [30, 220]);
function sow(s, i) {
  const a = s.a.slice(), p = s.p, skip = p === 1 ? 13 : 6; let n = a[i], k = i; a[i] = 0;
  while (n) { k = (k + 1) % 14; if (k === skip) continue; a[k]++; n--; }
  let again = (p === 1 && k === 6) || (p === 2 && k === 13), cap = 0;
  const mine = p === 1 ? k < 6 : k > 6 && k < 13;
  if (!again && mine && a[k] === 1 && a[12 - k] > 0) { cap = a[12 - k] + 1; a[p === 1 ? 6 : 13] += cap; a[k] = 0; a[12 - k] = 0; }
  // hết hạt một bên: gom phần còn lại
  const s1 = a.slice(0, 6).reduce((x, y) => x + y, 0), s2 = a.slice(7, 13).reduce((x, y) => x + y, 0), end = !s1 || !s2;
  if (end) { a[6] += s1; a[13] += s2; for (let q = 0; q < 13; q++) if (q !== 6) a[q] = 0; }
  return { a, p: again && !end ? p : 3 - p, end, cap, last: k };
}
boardGame({
  W, H, ai: { easy: [250, 400], hard: [1300, 8000] }, maxDepth: 200,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Người dưới', 'Bottom') : T('Người trên', 'Top')) : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init: () => ({ a: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], p: 1, end: false }),
  turn: (s) => s.p,
  moves(s) { if (s.end) return []; const o = []; for (let i = 0; i < 6; i++) { const k = s.p === 1 ? i : 7 + i; if (s.a[k]) o.push(k); } return o; },
  play: sow,
  winner(s) { if (!s.end) return 0; return s.a[6] > s.a[13] ? 1 : s.a[13] > s.a[6] ? 2 : 3; },
  judge(s) { return s.a[6] > s.a[13] ? 1 : s.a[13] > s.a[6] ? 2 : 3; },
  score: (s) => [s.a[6], s.a[13]],
  click(x, y, s) { for (let i = 0; i < 13; i++) { if (i === 6) continue; const [px, py] = pitXY(i); if (Math.hypot(x - px, y - py) < 24) return i; } return null; },
  onMove(m, a, b, ui, P, by) { const [x, y] = pitXY(b.last); if (b.cap) { P.burst(x, y, '#f2c14e', 14, 120, 0); P.text(x, y - 30, '+' + b.cap, '#e8862a'); Hub.sound.tone(300, 0.16, 'square', 0.1); if (by === 1 && b.cap >= 6) Hub.unlock('steal'); } else if (b.p === a.p) { P.text(x, y - 40, T('Đi tiếp!', 'Again!'), '#6c58bf'); Hub.sound.tone(880, 0.1, 'triangle', 0.12); } else Hub.sound.tone(520, 0.05, 'triangle', 0.08); for (let k = 0; k < Math.min(6, a.a[m]); k++) setTimeout(() => Hub.sound.tone(700 + k * 40, 0.03, 'sine', 0.05), k * 50); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.a[6] >= 30) Hub.unlock('big'); } },
  draw(ctx, s, ui) {
    ctx.drawImage(boardBg(), 0, 0, W, H);
    const can = new Set((s.end ? [] : [0, 1, 2, 3, 4, 5].map((i) => (s.p === 1 ? i : 7 + i))).filter((k) => s.a[k])), tt = performance.now() / 1000;
    for (let i = 0; i < 14; i++) { const [x, y] = pitXY(i), store = i === 6 || i === 13;
      if (can.has(i) && (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1)) { ctx.strokeStyle = s.p === 1 ? '#7b68c8' : '#e8536f'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(tt * 5 + i); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 25, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      const n = s.a[i]; for (let k = 0; k < Math.min(n, store ? 24 : 12); k++) { const a = k * 2.4 + i, r = store ? 6 + (k % 4) * 3 : 4 + (k % 3) * 4.5; const gx = x + Math.cos(a) * r * (store ? 1.2 : 1), gy = y + Math.sin(a) * r * (store ? 3.5 : 1); ctx.drawImage(gem(k % 5), gx - 6, gy - 6, 12, 12); }
      text(ctx, String(n), x, store ? y + (i === 6 ? 92 : -80) : y + (i < 6 ? 42 : -30), store ? 18 : 14, '#352d5c', 'center', 900); }
    text(ctx, (ui.net ? (ui.net === 2 ? T('Bạn', 'You') : T('Đối thủ', 'Rival')) : ui.mode === 'duo' ? T('Trên', 'Top') : T('Máy', 'CPU')) + ': ' + s.a[13], W / 2, 40, 16, '#e8536f', 'center', 900);
    text(ctx, (ui.net ? (ui.net === 1 ? T('Bạn', 'You') : T('Đối thủ', 'Rival')) : ui.mode === 'duo' ? T('Dưới', 'Bottom') : T('Bạn', 'You')) + ': ' + s.a[6], W / 2, 392, 16, '#6c58bf', 'center', 900);
    text(ctx, '→', W / 2, 360, 16, '#9a92b8', 'center', 900); text(ctx, '←', W / 2, 84, 16, '#9a92b8', 'center', 900);
  }
});

let BGC = null; const GEM = [];
function mk(w, h) { const c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const x = c.getContext('2d'); x.scale(d, d); return [c, x]; }
function gem(k) { if (GEM[k]) return GEM[k]; const col = ['#7b68c8', '#3fb47a', '#f2c14e', '#e8536f', '#4a8fe0'][k], [c, x] = mk(12, 12);
  x.fillStyle = 'rgba(40,20,0,.35)'; x.beginPath(); x.arc(6.6, 7, 4.6, 0, 7); x.fill(); const g = x.createRadialGradient(4.6, 4.4, 0.5, 6, 6, 5.2); g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, col); x.fillStyle = g; x.beginPath(); x.arc(6, 6, 4.6, 0, 7); x.fill();
  x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.arc(6, 6, 4.6, 0.2, 2.9); x.arc(6, 5, 4, 2.9, 0.2, true); x.fill(); GEM[k] = c; return c; }
function boardBg() { if (BGC) return BGC; const [c, x] = mk(W, H); x.fillStyle = '#fcf8f5'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(90,50,20,.2)'; x.beginPath(); x.roundRect(8, 104, W - 16, 248, 40); x.fill();
  const g = x.createLinearGradient(0, 96, 0, 344); g.addColorStop(0, '#d7a56a'); g.addColorStop(1, '#a8743f'); x.fillStyle = g; x.beginPath(); x.roundRect(6, 96, W - 12, 248, 40); x.fill();
  const g2 = x.createLinearGradient(0, 102, 0, 338); g2.addColorStop(0, '#e6bb80'); g2.addColorStop(1, '#cf9c60'); x.fillStyle = g2; x.beginPath(); x.roundRect(12, 102, W - 24, 236, 36); x.fill();
  x.save(); x.clip(); x.strokeStyle = 'rgba(120,70,30,.16)'; x.lineWidth = 1.2; for (let j = 0; j < 16; j++) { const yy = 106 + j * 15; x.beginPath(); x.moveTo(12, yy); for (let xx = 12; xx <= W - 12; xx += 24) x.quadraticCurveTo(xx + 12, yy + Math.sin(j * 1.7 + xx * 0.05) * 4, xx + 24, yy); x.stroke(); } x.restore();
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(12.75, 102.75, W - 25.5, 234.5, 35); x.stroke();
  for (let i = 0; i < 14; i++) { const [px, py] = pitXY(i), store = i === 6 || i === 13; const path = () => { x.beginPath(); if (store) x.roundRect(px - 22, py - 70, 44, 140, 22); else x.arc(px, py, 21, 0, 7); };
    x.fillStyle = 'rgba(255,240,210,.45)'; x.save(); x.translate(0, 1.5); path(); x.fill(); x.restore();
    const rg = x.createRadialGradient(px, py - (store ? 30 : 6), 2, px, py, store ? 80 : 24); rg.addColorStop(0, '#7a4f2a'); rg.addColorStop(1, '#9c6a3c'); x.fillStyle = rg; path(); x.fill();
    x.save(); path(); x.clip(); x.strokeStyle = 'rgba(40,20,5,.45)'; x.lineWidth = 6; x.translate(0, 3); path(); x.stroke(); x.restore(); }
  BGC = c; return c; }
