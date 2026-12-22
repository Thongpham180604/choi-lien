// Nhớ Màu – xem các ô sáng lên kèm nốt nhạc rồi lặp lại đúng thứ tự. Mỗi vòng dài thêm một nốt. Chế độ Đảo ngược: lặp lại từ cuối về đầu!
import { arcade, Hub, T, text, panel } from './arcade.js';
let W = 360, H = 560; const PADS = [{ c: '#3fb47a', f: 392, k: ['KeyQ', 'ArrowUp', 'Digit1'] }, { c: '#e8536f', f: 330, k: ['KeyW', 'ArrowRight', 'Digit2'] }, { c: '#f2c14e', f: 262, k: ['KeyA', 'ArrowLeft', 'Digit3'] }, { c: '#4a8fe0', f: 196, k: ['KeyS', 'ArrowDown', 'Digit4'] }];
let CX = W / 2, CY = 300; const RO = 150, RI = 58;
function relay() { CX = W / 2; CY = Math.round(H * 300 / 560); BG = null; } // [w20] sân co giãn
function padAt(x, y) { const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy); if (d < RI || d > RO + 10) return -1; return (dy < 0 ? 0 : 2) + (dx < 0 ? 0 : 1); }
// [w21] Tốc độ: mỗi lần bấm chỉ có ít thời gian, chuỗi phát nhanh hơn · Xáo trộn: mỗi vòng là một chuỗi MỚI hoàn toàn (dài thêm 1)
function next(g) { if (g.mode === 'mix') { const n = g.seq.length + 1; g.seq = []; for (let i = 0; i < n; i++) g.seq.push(Math.floor(Math.random() * 4)); } else g.seq.push(Math.floor(Math.random() * 4)); g.it = 0; g.show = 0.7; g.idx = 0; g.phase = 'show'; g.inp = 0; }
function flash(g, i, dur) { g.lit = i; g.litT = dur; Hub.sound.tone(PADS[i].f, dur * 0.9, 'sine', 0.18); }
function press(g, api, i) {
  if (g.phase !== 'input') return; flash(g, i, 0.22); g.it = 0;
  const want = g.mode === 'rev' ? g.seq[g.seq.length - 1 - g.inp] : g.seq[g.inp];
  if (i !== want && g.retry > 0) { g.retry--; api.shake(4); Hub.sound.play('error'); Hub.toast(T('🔁 Xem lại chuỗi màu! Còn ', '🔁 Watch again! Left: ') + g.retry); g.show = 0.9; g.idx = 0; g.phase = 'show'; g.inp = 0; return; }
  if (i !== want) { g.phase = 'over'; api.shake(8); Hub.vibrate(150); g.wrong = want; const r = g.seq.length - 1; if (g.mode === 'rev' && r >= 10) Hub.unlock('rev10'); return api.end(r, { title: T('Sai rồi!', 'Wrong!'), lines: [T('Nhớ được ', 'Remembered ') + r + T(' nốt', ' notes')] }); }
  g.inp++; if (g.inp >= g.seq.length) { g.phase = 'wait'; g.wait = 0.8; const r = g.seq.length; api.P.text(CX, CY + 6, '✓ ' + r, '#3fb47a'); if (r >= 10) Hub.unlock('r10'); if (r >= 20) Hub.unlock('r20'); }
}
var BG = null;
arcade({
  fluid: { minH: 470, maxW: 900, maxH: 760 }, layout(w, h) { W = w; H = h; relay(); },
  perks: [['slow', '🐢', 'Chậm rãi', 'Slow show', 'Chuỗi màu phát chậm hơn 10%', 'Sequence plays 10% slower', 3, 40], ['retry', '🔁', 'Cơ hội 2', 'Second chance', 'Sai 1 lần vẫn được xem lại', 'One mistake replays the sequence', 2, 150]],
  coins: (score) => score * 2,
  live: (g) => g.seq.length - 1, W, H, modes: [['classic', 'Cổ điển', 'Classic'], ['rev', 'Đảo ngược', 'Reverse'], ['fast', 'Tốc độ', 'Speed'], ['mix', 'Xáo trộn', 'Scramble']],
  sub: (m) => (m === 'fast' ? T('Chuỗi phát nhanh, mỗi lần bấm chỉ có 1,5 giây!', 'Fast playback – only 1.5 s per press!') : m === 'mix' ? T('Mỗi vòng là một chuỗi MỚI, dài thêm 1 nốt', 'Every round is a brand-NEW sequence, one note longer') : m === 'rev' ? T('Xem rồi bấm lại theo thứ tự NGƯỢC', 'Watch, then repeat it BACKWARDS') : T('Xem rồi bấm lại đúng thứ tự', 'Watch, then repeat the order')),
  init(mode, api) { return { slowK: 1 + api.perk('slow') * 0.1, retry: api.perk('retry'), mode, seq: [], phase: 'idle', lit: -1, litT: 0, show: 0, idx: 0, inp: 0, wait: 0, wrong: -1 }; },
  onStart(g) { next(g); },
  update(dt, g, api) {
    if (g.litT > 0) { g.litT -= dt; if (g.litT <= 0) g.lit = -1; }
    const sp = Math.max(g.mode === 'fast' ? 0.14 : 0.22, (g.mode === 'fast' ? 0.36 : 0.55) - g.seq.length * 0.018) * (g.slowK || 1);
    if (g.phase === 'input' && g.mode === 'fast') { g.it = (g.it || 0) + dt; if (g.it > 1.5) { g.it = 0; g.phase = 'over'; api.shake(8); g.wrong = g.mode === 'rev' ? g.seq[g.seq.length - 1 - g.inp] : g.seq[g.inp]; const r = g.seq.length - 1; return api.end(r, { title: T('Hết giờ!', 'Too slow!'), lines: [T('Nhớ được ', 'Remembered ') + r + T(' nốt', ' notes')] }); } }
    if (g.phase === 'show') { g.show -= dt; if (g.show <= 0) { if (g.idx < g.seq.length) { flash(g, g.seq[g.idx], sp); g.idx++; g.show = sp + 0.12; } else { g.phase = 'input'; g.inp = 0; } } }
    if (g.phase === 'wait') { g.wait -= dt; if (g.wait <= 0) next(g); }
  },
  down(x, y, g, api) { const i = padAt(x, y); if (i >= 0) press(g, api, i); },
  key(c, g, api) { PADS.forEach((p, i) => { if (p.k.includes(c)) press(g, api, i); }); },
  draw(ctx, g, api) {
    if (!BG) { BG = ctx.createRadialGradient(CX, CY, 40, CX, CY, H * 0.75); BG.addColorStop(0, '#3a3166'); BG.addColorStop(1, '#1d1838'); }
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(CX, CY + 6, RO + 14, 0, 7); ctx.fill(); ctx.fillStyle = '#2f2852'; ctx.beginPath(); ctx.arc(CX, CY, RO + 12, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, g.phase === 'input' ? T('Lượt bạn', 'Your turn') + (g.mode === 'rev' ? ' ↺' : '') : g.phase === 'show' ? T('Xem kỹ…', 'Watch…') : '', CX, 70, 20, '#fff', 'center', 900);
    text(ctx, T('Vòng ', 'Round ') + Math.max(1, g.seq.length), CX, 100, 14, '#c9b8ff', 'center', 800);
    if (g.mode === 'fast' && g.phase === 'input') { const f = Math.max(0, 1 - (g.it || 0) / 1.5); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(CX - 80, 112, 160, 6); ctx.fillStyle = f < 0.35 ? '#e8536f' : '#5ad8d0'; ctx.fillRect(CX - 80, 112, 160 * f, 6); }
    PADS.forEach((p, i) => { const a0 = [Math.PI, -Math.PI / 2, Math.PI / 2, 0][i], on = g.lit === i, bad = g.phase === 'over' && g.wrong === i && Math.sin(api.t * 12) > 0;
      ctx.save(); ctx.translate(CX, CY); ctx.fillStyle = p.c; ctx.globalAlpha = on || bad ? 1 : 0.45; if (on) { ctx.shadowColor = p.c; ctx.shadowBlur = 30; }
      ctx.beginPath(); ctx.arc(0, 0, on ? RO + 6 : RO, a0 + 0.05, a0 + Math.PI / 2 - 0.05); ctx.arc(0, 0, RI + 6, a0 + Math.PI / 2 - 0.1, a0 + 0.1, true); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.globalAlpha = on ? 0.55 : 0.22; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, (on ? RO + 6 : RO) - 7, a0 + 0.16, a0 + Math.PI / 2 - 0.16); ctx.stroke(); ctx.lineCap = 'butt';
      if (on) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, RO + 6, a0 + 0.05, a0 + Math.PI / 2 - 0.05); ctx.arc(0, 0, (RO + RI) / 2 + 12, a0 + Math.PI / 2 - 0.08, a0 + 0.08, true); ctx.closePath(); ctx.fill(); }
      ctx.restore(); });
    ctx.fillStyle = '#3d3560'; ctx.beginPath(); ctx.arc(CX, CY, RI, 0, 7); ctx.fill(); ctx.strokeStyle = g.phase === 'input' ? 'rgba(63,180,122,.7)' : 'rgba(255,255,255,.12)'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.arc(CX, CY - RI * 0.25, RI * 0.75, Math.PI, 0); ctx.fill();
    text(ctx, String(Math.max(0, g.phase === 'input' || g.phase === 'over' ? g.inp : g.seq.length)), CX, CY + 10, 28, '#fff', 'center', 900);
    if (g.phase === 'input') { const n = g.seq.length; for (let k = 0; k < Math.min(n, 30); k++) { ctx.fillStyle = k < g.inp ? '#3fb47a' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(CX - (Math.min(n, 30) - 1) * 5 + k * 10, CY + RO + 40, 3.5, 0, 7); ctx.fill(); } }
    text(ctx, T('Phím: Q W A S hoặc ↑ → ← ↓', 'Keys: Q W A S or ↑ → ← ↓'), CX, H - 20, 11, 'rgba(255,255,255,.5)', 'center', 700);
  }
});
