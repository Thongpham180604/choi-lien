// Chiến Hồn – hình vẽ cho cơ chế đợt 24 (skx.js): bẫy, linh hồ, pháo đá, kiếm trận, bình độc, cầu tuyết, tên lửa, trận sét,
// lĩnh vực băng, khí độc, móc xích, ấn nguyền/phong ấn, bóng hoán vị, lưỡi gió quạt, khiên bay, lưới + dấu trạng thái trên người.
// Gắn vào Scene bằng cách bọc vài phương thức (không sửa scene.js). Rẻ: chỉ drawImage ảnh vẽ sẵn + vài nét, hạt dùng chung pool (this.sp), không shadowBlur.
import { Scene } from './scene.js';
import { bloomS, ringS, ghostBladeS, rockS, boltDraw } from './vfx.js';
import { drawIcon } from './icons.js';

const TAU = Math.PI * 2, OUT = '#14101f';
const HX = new Map();
function hex(c) { let v = HX.get(c); if (v) return v; let s = String(c || '#ffffff').replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; if (!/^[0-9a-f]{6}$/i.test(s)) s = 'ffffff'; v = '#' + s.toLowerCase(); HX.set(c, v); return v; }
const RA = new Map();
function ra(c, a) { a = Math.round(Math.max(0, Math.min(1, a)) * 20) / 20; const k = c + a; let v = RA.get(k); if (v) return v; const h = hex(c); v = 'rgba(' + parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16) + ',' + a + ')'; if (RA.size > 400) RA.clear(); RA.set(k, v); return v; }
const glow = (ctx, c, x, y, R, a) => { if (a <= 0.01 || R <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(bloomS(hex(c)), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1; };
const ring = (ctx, c, x, y, rx, ry, a) => { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(ringS(hex(c)), x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = 1; };
// lưỡi kiếm hồn hướng theo góc a (mũi chỉ về a), dài L
function gblade(ctx, c, x, y, a, L, al) { ctx.save(); ctx.translate(x, y); ctx.rotate(a - Math.PI / 2); ctx.globalAlpha = al; ctx.drawImage(ghostBladeS(hex(c)), -L * 0.1, -L * 0.18, L * 0.2, L); ctx.restore(); ctx.globalAlpha = 1; }
const R = Math.random;

// ---------- vẽ đạn/thực thể ----------
const DRAW = {
  seize(ctx, p, x, y, z, T) { const d = p.face || 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x + d * 10 * z, y, 44 * z, 0.75);
    ctx.strokeStyle = ra('#fff4dc', 0.9); ctx.lineWidth = 3 * z; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) { const oy = i * 11 * z; ctx.beginPath(); ctx.moveTo(x - d * 4 * z, y + oy); ctx.quadraticCurveTo(x + d * 22 * z, y + oy - 10 * z, x + d * 30 * z, y + oy + 6 * z); ctx.stroke(); }
    if (R() < this._dt * 30) this.sp('spark', p.x + d * 30, p.y + (R() - 0.5) * 30, d * 200, (R() - 0.5) * 80, 0.25, p.c, 2, 0); },
  snare(ctx, p, x, y, z, T) { const yb = y, on = p.arm <= 0, bl = on ? 0.55 + 0.45 * Math.sin(T * 14 + p.x) : 0.3, w = 34 * z;
    ctx.fillStyle = 'rgba(20,16,30,0.55)'; ctx.beginPath(); ctx.ellipse(x, yb, w, w * 0.22, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a5470'; ctx.lineWidth = 2.4 * z; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, sx = x + Math.cos(a) * w * 0.8, sy = yb + Math.sin(a) * w * 0.18; ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * 4 * z, sy - 9 * z); } ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, yb - 4 * z, 26 * z, bl * 0.8);
    if (on && R() < this._dt * 8) boltDraw(ctx, R, x - w * 0.7, yb - 2 * z, x + w * 0.7, yb - 6 * z, 1.2 * z, p.c, 0.8, 2); },
  mine(ctx, p, x, y, z, T) { const on = p.armed && p.arm <= 0; ctx.save(); ctx.translate(x, y); ctx.rotate(p.armed ? 0 : (p.ang || 0) + T * 8);
    ctx.fillStyle = '#3a3036'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, 13 * z, 8 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#6a5a50'; ctx.fillRect(-13 * z, -2 * z, 26 * z, 4 * z); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, on ? '#ff5a3a' : '#ffb04a', x, y - 5 * z, (on ? 16 : 9) * z, on ? 0.5 + 0.5 * Math.sin(T * 10) : 0.6);
    if (on) ring(ctx, '#ff7a3a', x, y, 30 * z, 8 * z, 0.25 + 0.2 * Math.sin(T * 10)); },
  fox(ctx, p, x, y, z, T) { const d = p.face || 1, k = 1.45 * z, bob = Math.sin(T * 5 + p.x * 0.01) * 4 * z, fade = Math.min(1, p.life * 2, (p.life0 - p.life) * 4); y += bob;
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x - d * 10 * k, y, 46 * k, 0.4 * fade);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade; ctx.save(); ctx.translate(x, y); ctx.scale(d * k, k); ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6 / k * z;
    // ba đuôi lửa hồn uốn sóng
    for (let i = 0; i < 3; i++) { const w = Math.sin(T * 6 + i * 1.3) * 5, a = (i - 1) * 7; ctx.fillStyle = i === 1 ? '#ffd9b0' : p.c; ctx.beginPath(); ctx.moveTo(-12, 2); ctx.quadraticCurveTo(-26, -8 + a + w, -40, -2 + a * 1.4 + w); ctx.quadraticCurveTo(-30, 8 + a * 0.6, -12, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // thân + ngực + chân thu
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(-2, 4, 14, 8, -0.12, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff0dc'; ctx.beginPath(); ctx.ellipse(8, 6, 6, 5, 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6a3018'; ctx.fillRect(-10, 10, 3, 4); ctx.fillRect(4, 10, 3, 4);
    // đầu: tai nhọn chóp đen, mõm dài
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(8, -17); ctx.lineTo(13, -8); ctx.lineTo(16, -18); ctx.lineTo(19, -6); ctx.lineTo(27, -2); ctx.lineTo(19, 3); ctx.lineTo(9, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1a20'; ctx.beginPath(); ctx.moveTo(8, -17); ctx.lineTo(9.5, -12); ctx.lineTo(11, -13); ctx.closePath(); ctx.moveTo(16, -18); ctx.lineTo(16.5, -13); ctx.lineTo(18, -13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff0dc'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(27, -2); ctx.lineTo(19, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a1a20'; ctx.beginPath(); ctx.arc(26.5, -2, 1.3, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff6a8'; ctx.beginPath(); ctx.ellipse(16, -5, 2, 1.1, -0.3, 0, TAU); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
    if (R() < this._dt * 14) this.sp('mote', p.x - d * 40, p.y + (R() - 0.5) * 20, -d * 40, -20, 0.6, p.c, 2, -10); },
  turret(ctx, p, x, y, z, T) { const d = p.face || 1, rise = Math.min(1, (p.life0 - p.life) * 5), fade = Math.min(1, p.life * 2), h = 58 * z * rise;
    ctx.globalAlpha = fade; ctx.drawImage(rockS(1, '#8a7050'), x - 30 * z, y - h - 8 * z, 60 * z, h + 14 * z);
    ctx.fillStyle = '#5a4a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.save(); ctx.translate(x, y - h - 4 * z); ctx.scale(d, 1); ctx.beginPath(); ctx.rect(4 * z, -7 * z, 30 * z, 14 * z); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a1418'; ctx.beginPath(); ctx.arc(34 * z, 0, 5 * z, 0, TAU); ctx.fill(); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y - h + 4 * z, 20 * z, 0.35 + 0.2 * Math.sin(T * 6)); ctx.globalAlpha = 1; },
  array(ctx, p, x, y, z, T) { const n = p.n | 0, fade = Math.min(1, p.life * 2); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y, 70 * z, 0.18 * fade);
    for (let i = 0; i < n; i++) { const a = T * 2.2 + i / Math.max(1, p.n0 || 8) * TAU, cx = x + Math.cos(a) * 72 * z, cy = y + Math.sin(a) * 30 * z; gblade(ctx, p.c, cx, cy, -Math.PI / 2 + Math.cos(a) * 0.25, 64 * z, 0.85 * fade); }
    ring(ctx, p.c, x, y + 4 * z, 80 * z, 34 * z, 0.25 * fade); },
  foxorb(ctx, p, x, y, z) { ctx.globalCompositeOperation = 'lighter'; const sp = Math.hypot(p.vx, p.vy) || 1; for (let i = 3; i >= 1; i--) glow(ctx, p.c, x - p.vx / sp * i * 9 * z, y - p.vy / sp * i * 9 * z, (12 - i * 2) * z, 0.35); glow(ctx, '#fff4e0', x, y, 12 * z, 0.9); glow(ctx, p.c, x, y, 22 * z, 0.6); },
  asword(ctx, p, x, y, z) { ctx.globalCompositeOperation = 'lighter'; const a = Math.atan2(p.vy, p.vx); gblade(ctx, p.c, x - Math.cos(a) * 30 * z, y - Math.sin(a) * 30 * z, a, 70 * z, 0.95); glow(ctx, p.c, x, y, 18 * z, 0.5); },
  pebble(ctx, p, x, y, z, T) { ctx.drawImage(rockS(2, '#7a6650'), x - 12 * z, y - 12 * z, 24 * z, 24 * z); if (R() < this._dt * 20) this.sp('dust', p.x - Math.sign(p.vx) * 14, p.y, -p.vx * 0.05, -10, 0.3, '#a89070', 5, 0); },
  flask(ctx, p, x, y, z) { ctx.save(); ctx.translate(x, y); ctx.rotate(p.ang || 0); ctx.fillStyle = ra('#cfe8d0', 0.8); ctx.strokeStyle = OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 3 * z, 8 * z, 9 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 6 * z, 6 * z, 5 * z, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a6a44'; ctx.fillRect(-2.5 * z, -10 * z, 5 * z, 6 * z); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y, 16 * z, 0.4); },
  snowball(ctx, p, x, y, z, T) { const r = p.r * z; ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#bfe8ff', x, y, r * 1.9, 0.35); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#f2f8ff'; ctx.strokeStyle = 'rgba(90,120,150,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(150,190,220,0.45)'; ctx.beginPath(); ctx.arc(x + r * 0.25, y + r * 0.3, r * 0.65, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU); ctx.fill();
    if (R() < this._dt * 25) this.sp('mote', p.x + (R() - 0.5) * p.r, p.y + (R() - 0.5) * p.r, -p.vx * 0.1, 10, 0.5, '#e8f6ff', 1.6, 200); },
  farrow(ctx, p, x, y, z) { const a = Math.atan2(p.vy, p.vx); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = '#6b4f3a'; ctx.lineWidth = 2.2 * z; ctx.beginPath(); ctx.moveTo(-26 * z, 0); ctx.lineTo(6 * z, 0); ctx.stroke(); ctx.fillStyle = '#dfe6f2'; ctx.beginPath(); ctx.moveTo(12 * z, 0); ctx.lineTo(3 * z, -3.5 * z); ctx.lineTo(3 * z, 3.5 * z); ctx.fill(); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffb04a', x, y, 14 * z, 0.75); glow(ctx, '#ff6a2a', x - Math.cos(a) * 16 * z, y - Math.sin(a) * 16 * z, 12 * z, 0.5);
    if (R() < this._dt * 30) this.sp('ember', p.x, p.y, -p.vx * 0.1, -40, 0.4, R() < 0.5 ? '#ffb04a' : '#ff6a2a', 1.6, -60); },
  storm(ctx, p, x, y, z, T) { const r = p.r * z, fade = Math.min(1, p.life * 2.5, (p.life0 - p.life) * 6); ctx.globalCompositeOperation = 'lighter';
    ring(ctx, p.c, x, y, r, r * 0.2, 0.55 * fade); glow(ctx, p.c, x, y - 10 * z, r * 0.9, 0.16 * fade);
    ctx.globalAlpha = 0.18 * fade; ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    if (R() < this._dt * 10) { const ax = x + (R() - 0.5) * r * 1.8; boltDraw(ctx, R, ax, y - 160 * z, ax + (R() - 0.5) * 30 * z, y, 1.4 * z, p.c, 0.6 * fade, 3); }
    if (R() < this._dt * 18) this.sp('spark', p.x + (R() - 0.5) * p.r * 2, -4, (R() - 0.5) * 120, -160 - R() * 120, 0.35, p.c, 1.6, 300); },
  frostz(ctx, p, x, y, z, T) { const r = p.r * z, fade = Math.min(1, p.life * 2.5, (p.life0 - p.life) * 6); ctx.globalCompositeOperation = 'lighter';
    ring(ctx, '#cfefff', x, y, r, r * 0.22, 0.6 * fade); ring(ctx, p.c, x, y, r * 0.75, r * 0.16, 0.35 * fade); ctx.globalAlpha = 0.14 * fade; ctx.drawImage(bloomS(hex('#bfe8ff')), x - r * 0.8, y - 6 * z - r * 0.22, r * 1.6, r * 0.44); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.55 * fade; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 1.4 * z; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + T * 0.4, sx = x + Math.cos(a) * r * 0.92, sy = y + Math.sin(a) * r * 0.2; ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 14 * z); ctx.moveTo(sx - 4 * z, sy - 4 * z); ctx.lineTo(sx, sy - 10 * z); ctx.lineTo(sx + 4 * z, sy - 4 * z); } ctx.stroke(); ctx.globalAlpha = 1;
    if (R() < this._dt * 24) this.sp('mote', p.x + (R() - 0.5) * p.r * 2, -10 - R() * 200, (R() - 0.5) * 30, 40, 0.9, '#eef8ff', 1.6, 30); },
  miasma(ctx, p, x, y, z, T) { const r = p.r * z, fade = Math.min(1, p.life * 1.5, (p.life0 - p.life) * 5); ctx.globalAlpha = 0.5 * fade;
    ctx.globalAlpha = 1; for (let i = 0; i < 6; i++) { const ox = Math.sin(T * 0.8 + i * 1.7) * r * 0.6, s = r * (0.42 + 0.1 * Math.sin(T * 1.3 + i)); glow(ctx, i % 2 ? '#2e5a3a' : '#4a8a5a', x + ox, y - s * 0.55, s, 0.45 * fade); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y - 20 * z, r * 0.7, 0.18 * fade);
    if (R() < this._dt * 10) this.sp('mote', p.x + (R() - 0.5) * p.r * 1.6, -10, 0, -50, 0.9, '#9af2b0', 2, -20); },
  hook(ctx, p, x, y, z, T, WX, WY) { const o = p.owner, d = p.face || 1; let sx = WX(p.sx), sy = WY(p.sy);
    if (o && !o.dead) { sx = WX(o.x + o.face * 40 * o.sc); sy = WY(o.y - 92 * o.sc); }
    const L = Math.hypot(x - sx, y - sy), n = Math.max(2, Math.floor(L / (9 * z))); ctx.strokeStyle = '#2a2430'; ctx.lineWidth = 3.2 * z; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = p.c; ctx.lineWidth = 1.6 * z; ctx.beginPath(); for (let i = 0; i < n; i++) { const u = i / n, px = sx + (x - sx) * u, py = sy + (y - sy) * u; ctx.moveTo(px - 3 * z, py); ctx.lineTo(px + 3 * z, py); } ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 3 * z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4 * z, 0); ctx.lineTo(8 * z, 0); ctx.quadraticCurveTo(16 * z, 0, 14 * z, -10 * z); ctx.moveTo(8 * z, 0); ctx.quadraticCurveTo(16 * z, 0, 14 * z, 10 * z); ctx.stroke(); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y, 20 * z, 0.6); },
  rune(ctx, p, x, y, z, T, seal) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y, 34 * z, 0.6); ring(ctx, p.c, x, y, 20 * z, 20 * z, 0.8);
    ctx.globalCompositeOperation = 'source-over'; ctx.save(); ctx.translate(x, y); ctx.rotate(T * 4); drawIcon(ctx, seal ? 'lock' : 'hex', -12 * z, -12 * z, 24 * z, '#fff0f4', 1.6); ctx.restore();
    if (R() < this._dt * 20) this.sp('mote', p.x, p.y + (R() - 0.5) * 16, -p.vx * 0.1, (R() - 0.5) * 40, 0.4, p.c, 1.8, 0); },
  swapb(ctx, p, x, y, z, T) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y, 34 * z, 0.7); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#120c1e'; ctx.beginPath(); ctx.arc(x, y, 11 * z, 0, TAU); ctx.fill();
    ctx.strokeStyle = ra('#d8c8ff', 0.85); ctx.lineWidth = 2 * z; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(x, y, 16 * z, T * 9 + i * Math.PI, T * 9 + i * Math.PI + 1.8); ctx.stroke(); } },
  gust(ctx, p, x, y, z, T) { const d = Math.sign(p.vx) || 1, h = (p.h || 110) * z, fade = Math.min(1, p.life * 4); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.c, x, y, h * 0.5, 0.25 * fade);
    ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.strokeStyle = ra(i ? p.c : '#ffffff', (i ? 0.45 : 0.8) * fade); ctx.lineWidth = (5 - i * 1.4) * z; ctx.beginPath(); ctx.ellipse(x - d * i * 10 * z, y, h * 0.22, h * 0.5, 0, d > 0 ? -1.2 : Math.PI - 1.2 + 0.0, d > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke(); } },
  disc2(ctx, p, x, y, z, T) { const r = 18 * z; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(T * 14))); ctx.fillStyle = '#7a5a32'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8c070'; ctx.lineWidth = 3 * z; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke(); ctx.fillStyle = '#c8ccd2'; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill(); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffe0a0', x, y, 26 * z, 0.3); },
  net(ctx, p, x, y, z, T) { const s = 14 * z * (1 + Math.min(1.4, (1.2 - p.life) * 3)); ctx.save(); ctx.translate(x, y); ctx.rotate((p.ang || 0) * 0.2); ctx.strokeStyle = '#c8b88a'; ctx.lineWidth = 1.3 * z; ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(-s, i * s / 2); ctx.lineTo(s, i * s / 2); ctx.moveTo(i * s / 2, -s); ctx.lineTo(i * s / 2, s); } ctx.stroke(); ctx.fillStyle = '#5a4a3a'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.arc(a * s, b * s, 2.6 * z, 0, TAU); ctx.fill(); } ctx.restore(); }
};

const P0 = Scene.prototype, drawProj0 = P0.drawProj, event0 = P0.event, drawFighter0 = P0.drawFighter, drawFx0 = P0.drawFx;
P0.drawProj = function (ctx, p, WX, WY, z, T) {
  const k = p.k, rn = k === 'hex' || k === 'seal', fn = rn ? DRAW.rune : DRAW[k]; if (!fn || k === 'rune') return drawProj0.call(this, ctx, p, WX, WY, z, T);
  ctx.save(); try { if (rn) fn.call(this, ctx, p, WX(p.x), WY(p.y), z, T, k === 'seal'); else fn.call(this, ctx, p, WX(p.x), WY(p.y), z, T, WX, WY); } finally { ctx.restore(); }
};
// sự kiện riêng
P0.event = function (e, b) {
  switch (e.k) {
    case 'xgrab': this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.16, l0: 0.16, s: e.ult ? 2 : 1.4, a: 0, c: '#ffe6c8' }); this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.35, l0: 0.35, r: e.ult ? 150 : 90, c: e.c }); if (e.ult) { this.flash = 0.12; this.flashC = e.c; } return;
    case 'xflash': this.flash = 0.22; this.flashC = e.c || '#fff'; return;
    case 'xstance': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.3, l0: 0.3, r: 70, c: e.c }); return;
    case 'xcurse': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.45, l0: 0.45, r: 60, c: e.c }); for (let i = 0; i < (this.quality ? 10 : 4); i++) this.sp('mote', e.x + (R() - 0.5) * 50, e.y + 30 + R() * 60, (R() - 0.5) * 60, -80 - R() * 60, 0.7, e.c, 2.2, 0); return;
    case 'xhook': (this._xf || (this._xf = [])).push({ k: 'chain', x0: e.x0, x1: e.x1, y: e.y, c: e.c, life: 0.22, l0: 0.22 }); return;
  }
  return event0.call(this, e, b);
};
P0.drawFx = function (ctx, b, WX, WY, z, dt, layer) {
  drawFx0.call(this, ctx, b, WX, WY, z, dt, layer);
  const L = this._xf; if (layer !== 1 || !L || !L.length) return; let w = 0;
  ctx.save(); for (const e of L) { e.life -= dt; if (e.life <= 0) continue; L[w++] = e; const a = e.life / e.l0, y = WY(e.y);
    ctx.strokeStyle = ra(e.c, 0.85 * a); ctx.lineWidth = 3 * z; ctx.setLineDash([6 * z, 4 * z]); ctx.beginPath(); ctx.moveTo(WX(e.x0), y); ctx.lineTo(WX(e.x1), y); ctx.stroke(); ctx.setLineDash([]); }
  L.length = w; ctx.restore();
};
// dấu trạng thái trên người
P0.drawFighter = function (ctx, f, WX, WY, z, dt, opt) {
  drawFighter0.call(this, ctx, f, WX, WY, z, dt, opt);
  const x9 = f.fx; if (f.dead || !(x9.parry || x9.curse || x9.seal || x9.drain || x9.haste || x9.iron || x9.bleed || x9.sunder || f.xleap)) return;
  const x = WX(f.rx != null ? f.rx : f.x), y = WY(f.ry != null ? f.ry : f.y), s = f.sc * z, top = y - (f.hh + 30) * s, T = this.time, Rr = Math.random;
  ctx.save();
  if (x9.parry > 0) { ctx.globalCompositeOperation = 'lighter'; const m = x9.pmode === 2, c = m ? '#c8b8ff' : '#e8f4ff';
    if (m) { ring(ctx, c, x + f.face * 26 * s, y - f.hh * 0.55 * s, 22 * s, f.hh * 0.55 * s, 0.55 + 0.2 * Math.sin(T * 20)); glow(ctx, c, x + f.face * 26 * s, y - f.hh * 0.55 * s, 40 * s, 0.25); }
    else { glow(ctx, c, x + f.face * 18 * s, y - 100 * s, 26 * s, 0.4 + 0.3 * Math.sin(T * 30)); ctx.strokeStyle = ra('#ffffff', 0.7); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(x, y - f.hh * 0.55 * s, 52 * s, -0.9, 0.9); ctx.stroke(); } }
  ctx.globalCompositeOperation = 'source-over';
  let ix = 0; const icon = (k, c) => { const sz = 15 * z; drawIcon(ctx, k, x - sz / 2 + ix * 17 * z - 8 * z, top - 6 * z, sz, c, 1.7); ix++; };
  if (x9.curse > 0) icon('hex', '#ff6a7a'); if (x9.seal > 0) icon('lock', '#c8a8ff'); if (x9.sunder > 0) { icon('diamond', '#ff8a5a'); if (x9.sst > 1) { ctx.fillStyle = '#ff8a5a'; ctx.font = 'bold ' + Math.round(10 * z) + 'px sans-serif'; ctx.fillText('×' + x9.sst, x + (ix - 1) * 17 * z, top - 8 * z); } }
  if (x9.iron > 0) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffd98a', x, y - f.hh * 0.5 * s, f.hh * 0.75 * s, 0.22 + 0.08 * Math.sin(T * 8)); ring(ctx, '#ffd98a', x, y - f.hh * 0.5 * s, 34 * s, f.hh * 0.62 * s, 0.25); ctx.globalCompositeOperation = 'source-over'; }
  if (x9.drain > 0 && Rr() < dt * 16) this.sp('wisp', f.x + (Rr() - 0.5) * 34 * f.sc, f.y - Rr() * f.hh * f.sc, 0, -60, 0.6, '#8a1a2a', 6, 0);
  if (x9.haste > 0 && Math.abs(f.vx) > 60 && Rr() < dt * 30) this.sp('spark', f.x - Math.sign(f.vx) * 16, f.y - 6 - Rr() * 40, -f.vx * 0.4, -10, 0.25, '#bdf2dc', 1.4, 0);
  if (x9.bleed > 0 && Rr() < dt * 4 * (x9.bst || 1)) this.sp('mote', f.x + (Rr() - 0.5) * 20 * f.sc, f.y - (0.4 + Rr() * 0.4) * f.hh * f.sc, (Rr() - 0.5) * 40, 60, 0.6, '#b01a2a', 1.8, 900);
  if (f.xleap && Rr() < dt * 40) this.sp('dust', f.x, f.y - 40, -f.vx * 0.1, 20, 0.35, '#c9a46a', 8, 0);
  ctx.restore();
};
