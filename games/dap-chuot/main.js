// Đập Chuột Chũi – 60 giây đập chuột trồi lên từ hang. Chuột vàng nhiều điểm, chuột đội mũ phải đập 2 lần, tránh bom và bạn Bông!
import { arcade, Hub, T, text, panel, bong, rand, pick } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600; const HOLES = [], TIME = 60;
// [w20] 9 hang xếp theo khung: dọc 3×3 (giãn theo chiều cao), ngang rộng 5+4 hoặc 4+4+1 → hang/chuột to hơn trên iPad, máy tính, điện thoại xoay ngang
function layout(w, h) { W = w; H = h; HOLES.length = 0; BG = null;
  const cols = W >= 600 ? 5 : 3, rows = Math.ceil(9 / cols), y0 = 200, y1 = Math.max(y0 + 120 * (rows - 1), H - 70), gap = rows > 1 ? Math.min(150, (y1 - y0) / (rows - 1)) : 0, cw = Math.min(150, (W - 40) / cols);
  for (let i = 0; i < 9; i++) { const r = Math.floor(i / cols), inRow = Math.min(cols, 9 - r * cols), c = i % cols; HOLES.push({ x: W / 2 + (c - (inRow - 1) / 2) * cw, y: y0 + r * gap + (rows === 3 ? 0 : 10) }); } }
layout(W, H);
const KIND = { mole: { p: 10 }, gold: { p: 30 }, helm: { p: 25, hp: 2 }, bomb: { p: -20 }, friend: { p: -10 } };
function spawn(g) {
  const free = g.h.map((h, i) => i).filter((i) => !g.h[i].k); if (!free.length) return;
  const i = pick(free), el = TIME - g.time, r = Math.random();
  const k = r < (0.08 + el * 0.002) * g.safe * Math.min(1.5, g.k) ? 'bomb' : r < 0.16 + el * 0.002 ? 'friend' : r < 0.26 + (g.goldP || 0) ? 'gold' : r < 0.4 ? 'helm' : 'mole';
  const life = Math.max(0.55 / Math.sqrt(g.k), (1.5 - el * 0.014) / g.k) * (k === 'gold' ? 0.6 : 1);
  g.h[i] = { k, t: 0, life, hp: KIND[k].hp || 1, hit: 0 };
}
function whack(g, api, i) {
  const h = g.h[i], o = HOLES[i]; g.hammer = { x: o.x, y: o.y - 20, t: 0.15 };
  if (!h.k || h.hit || h.t > h.life + 0.25) { g.combo = 0; Hub.sound.tone(160, 0.05, 'square', 0.05); return; }
  if (h.k === 'helm' && h.hp > 1) { h.hp--; Hub.sound.tone(900, 0.04, 'square', 0.08); api.P.burst(o.x, o.y - 30, '#9aa0b5', 6, 90, 200); return; }
  h.hit = 0.35; const base = KIND[h.k].p;
  if (base < 0) { g.score = Math.max(0, g.score + base); g.combo = 0; api.shake(8); Hub.vibrate(60); Hub.sound.play('lose'); api.P.text(o.x, o.y - 50, base + '', '#e8536f'); if (h.k === 'bomb') { g.time = Math.max(0, g.time - 3); api.P.burst(o.x, o.y - 30, '#f29c3c', 24, 200, 100); } return; }
  g.combo++; if (g.combo % 15 === 0) { g.fever = 6; Hub.unlock('fever'); Hub.sound.play('bonus'); api.P.text(W / 2, 150, T('SỐT ĐẬP! ×2', 'FEVER! ×2'), '#e8862a'); } const mult = (1 + Math.min(4, Math.floor(g.combo / 5))) * (g.fever > 0 ? 2 : 1), pts = base * mult; g.score += pts; g.hits++;
  if (h.k === 'gold') { g.gold++; if (g.gold >= 10) Hub.unlock('gold10'); }
  if (g.combo >= 20) Hub.unlock('combo20');
  api.P.burst(o.x, o.y - 30, h.k === 'gold' ? '#f2c14e' : '#b98a5a', 10, 120, 300); api.P.text(o.x, o.y - 60, '+' + pts, mult > 1 ? '#e8862a' : '#352d5c');
  Hub.sound.tone(500 + Math.min(10, g.combo) * 40, 0.06, 'triangle', 0.12); Hub.vibrate(10);
}
var BG = null;
// cảnh nền vẽ sẵn: trời, mây, đồi, cỏ, hoa (không tạo gradient mỗi khung)
function scene(sc) {
  const c = document.createElement('canvas'); c.width = W * sc; c.height = H * sc; c.sc = sc; const x = c.getContext('2d'); x.scale(sc, sc);
  const sky = x.createLinearGradient(0, 0, 0, 170); sky.addColorStop(0, '#9fd8ff'); sky.addColorStop(1, '#e6f6ff'); x.fillStyle = sky; x.fillRect(0, 0, W, 170);
  x.fillStyle = 'rgba(255,255,255,.9)'; for (const [cx, cy, r] of [[60, 120, 16], [84, 112, 20], [108, 122, 14], [270, 100, 14], [292, 92, 18], [314, 102, 13]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  x.fillStyle = '#a6dcae'; x.beginPath(); x.moveTo(0, 170); x.quadraticCurveTo(W * 0.25, 120, W * 0.5, 160); x.quadraticCurveTo(W * 0.75, 125, W, 158); x.lineTo(W, 200); x.lineTo(0, 200); x.fill();
  const gr = x.createLinearGradient(0, 150, 0, H); gr.addColorStop(0, '#8fd29b'); gr.addColorStop(1, '#5fae70'); x.fillStyle = gr; x.fillRect(0, 158, W, H - 158);
  x.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < 6; k++) x.fillRect(0, 175 + k * 75, W, 36);
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  x.strokeStyle = 'rgba(40,110,60,.45)'; x.lineWidth = 1.5; x.lineCap = 'round'; x.beginPath(); for (let k = 0; k < 70; k++) { const gx = rnd() * W, gy = 180 + rnd() * (H - 190); x.moveTo(gx, gy); x.lineTo(gx - 2, gy - 6); x.moveTo(gx + 3, gy); x.lineTo(gx + 4, gy - 7); } x.stroke();
  for (let k = 0; k < 16; k++) { const fx = rnd() * W, fy = 190 + rnd() * (H - 200); x.fillStyle = ['#fff', '#f6a6c5', '#f2c14e'][k % 3]; for (let a = 0; a < 5; a++) { x.beginPath(); x.arc(fx + Math.cos(a * 1.256) * 3, fy + Math.sin(a * 1.256) * 3, 2.2, 0, 7); x.fill(); } x.fillStyle = '#f29c3c'; x.beginPath(); x.arc(fx, fy, 1.6, 0, 7); x.fill(); }
  return c;
}
function mole(ctx, x, y, k, hp, hit) {
  const c = k === 'gold' ? '#f2c14e' : '#a8774f';
  if (k === 'bomb') { ctx.fillStyle = '#3d3560'; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 14, y - 20); ctx.quadraticCurveTo(x + 24, y - 36, x + 34, y - 30); ctx.stroke(); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.arc(x + 34, y - 30, 5 + Math.random() * 2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(x - 9, y - 9, 7, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return; }
  if (k === 'friend') { bong(ctx, x, y, 26); return; }
  const dk = k === 'gold' ? '#c9951f' : '#7d5536';
  ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(x - 20, y - 22, 8, 0, 7); ctx.arc(x + 20, y - 22, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#e9a8a0'; ctx.beginPath(); ctx.arc(x - 20, y - 22, 4, 0, 7); ctx.arc(x + 20, y - 22, 4, 0, 7); ctx.fill();
  ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(x, y + 8, 29, 35, 0, 0, 7); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x - 2, y + 5, 26, 32, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(x - 11, y - 12, 8, 12, -0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3dcc0'; ctx.beginPath(); ctx.ellipse(x, y + 12, 16, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(232,83,111,.35)'; ctx.beginPath(); ctx.arc(x - 17, y + 6, 5, 0, 7); ctx.arc(x + 17, y + 6, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(53,45,92,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const sx of [-1, 1]) { ctx.moveTo(x + sx * 8, y + 8); ctx.lineTo(x + sx * 22, y + 4); ctx.moveTo(x + sx * 8, y + 11); ctx.lineTo(x + sx * 22, y + 12); } ctx.stroke();
  ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.ellipse(x, y + 4, 6, 4.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - 2, y + 2.5, 1.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; if (hit) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 10 - 4, y - 12); ctx.lineTo(x + s * 10 + 4, y - 4); ctx.moveTo(x + s * 10 + 4, y - 12); ctx.lineTo(x + s * 10 - 4, y - 4); ctx.stroke(); } } else { ctx.beginPath(); ctx.arc(x - 10, y - 8, 4, 0, 7); ctx.arc(x + 10, y - 8, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 8.8, y - 9.5, 1.4, 0, 7); ctx.arc(x + 11.2, y - 9.5, 1.4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, y + 16, 3.5, 5); ctx.fillRect(x + 0.5, y + 16, 3.5, 5);
  if (k === 'helm' && hp > 1) { ctx.fillStyle = '#7d8398'; ctx.beginPath(); ctx.ellipse(x, y - 16, 29, 19, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#a9afc2'; ctx.beginPath(); ctx.ellipse(x, y - 18, 27, 17, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x - 10, y - 26, 8, 4, -0.4, 0, 7); ctx.fill(); ctx.fillStyle = '#c3c8d8'; ctx.beginPath(); ctx.roundRect(x - 32, y - 21, 64, 6, 3); ctx.fill(); }
  if (k === 'gold') { const tw = (performance.now() / 300) % 6.283; ctx.save(); ctx.translate(x + 22, y - 28); ctx.rotate(tw); ctx.fillStyle = '#fffbe0'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 2.5 : 8; ctx.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } ctx.fill(); ctx.restore(); }
}
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 460, maxW: 900, maxH: 800 }, layout,
  perks: [['time', '⏱', 'Thêm giờ', 'Extra time', '+5 giây mỗi ván', '+5 s per game', 3, 60], ['gold', '✨', 'Hang vàng', 'Gold rush', 'Chuột vàng xuất hiện nhiều hơn', 'More golden moles', 3, 70], ['safe', '🛡️', 'Mũ bảo hộ', 'Hard hat', 'Bom bớt xuất hiện', 'Fewer bombs', 3, 60]],
  coins: (score) => score / 15,
  sub: () => T('Đập chuột, tránh bom 💣 và bạn Bông ☁️', 'Whack moles, avoid bombs 💣 and Bông ☁️'),
  init(mode, api) { return { k: DK[mode] || 1, dk: mode, goldP: api.perk('gold') * 0.04, safe: 1 - api.perk('safe') * 0.2, h: HOLES.map(() => ({ k: null })), time: TIME + api.perk('time') * 5, score: 0, combo: 0, hits: 0, gold: 0, next: 0.6, hammer: null }; },
  update(dt, g, api) {
    g.time -= dt; g.next -= dt; g.fever = Math.max(0, (g.fever || 0) - dt);
    if (g.next <= 0) { spawn(g); if (TIME - g.time > 20 && Math.random() < 0.35) spawn(g); g.next = Math.max(0.3 / g.k, (0.85 - (TIME - g.time) * 0.009) / g.k); if (g.dk === 'expert' && TIME - g.time > 30 && Math.random() < 0.3) spawn(g); }
    for (const h of g.h) if (h.k) { h.t += dt; if (h.hit) { h.hit -= dt; if (h.hit <= 0) h.k = null; } else if (h.t > h.life + 0.5) { if (h.k === 'mole' || h.k === 'gold' || h.k === 'helm') { g.combo = 0; if (g.k > 1.2) { const pen = g.dk === 'expert' ? 2 : 1; g.time -= pen; api.P.text(HOLES[g.h.indexOf(h)].x, HOLES[g.h.indexOf(h)].y - 60, '-' + pen + 's', '#e8536f', 16); } } h.k = null; } }
    if (g.hammer) { g.hammer.t -= dt; if (g.hammer.t <= 0) g.hammer = null; }
    if (g.time <= 0) { g.time = 0; if (g.score >= 500) Hub.unlock('s500'); if (g.score >= 1000) Hub.unlock('s1000'); if (g.score >= 2000) Hub.unlock('s2000'); api.end(g.score, { title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Đập trúng ', 'Hits: ') + g.hits] }); }
  },
  down(x, y, g, api) { let bi = -1, bd = 1e9; HOLES.forEach((o, i) => { const d = Math.hypot(x - o.x, y - (o.y - 20)); if (d < bd) { bd = d; bi = i; } }); if (bd < 62) whack(g, api, bi); },
  key(c, g, api) { const m = { Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8, KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8 }; if (c in m) whack(g, api, m[c]); },
  draw(ctx, g, api) {
    const sc = Math.min(3, Math.max(1, ctx.getTransform().a)); if (!BG || BG.sc !== sc) BG = scene(sc); ctx.drawImage(BG, 0, 0, W, H);
    ctx.save(); ctx.font = '900 40px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#fff'; ctx.strokeText(String(g.score), W / 2, 62); ctx.fillStyle = '#352d5c'; ctx.fillText(String(g.score), W / 2, 62); ctx.restore();
    { const bw = Math.min(W - 40, 440), bx = W / 2 - bw / 2; panel(ctx, bx, 88, bw, 12, 6, 'rgba(255,255,255,.6)'); panel(ctx, bx, 88, bw * Math.min(1, g.time / TIME), 12, 6, g.time < 10 ? '#e8536f' : '#7b68c8'); }
    if (g.fever > 0) { ctx.fillStyle = 'rgba(255,200,60,' + (0.16 + Math.sin(api.t * 10) * 0.06) + ')'; ctx.fillRect(0, 0, W, H); text(ctx, T('SỐT ĐẬP ×2 · ', 'FEVER ×2 · ') + g.fever.toFixed(1) + 's', W / 2, 146, 14, '#c0581a', 'center', 900); }
    if (g.combo >= 5) text(ctx, '×' + (1 + Math.min(4, Math.floor(g.combo / 5))) * (g.fever > 0 ? 2 : 1) + T(' combo ', ' combo ') + g.combo, W / 2, 124, 15, '#e8862a', 'center', 900);
    HOLES.forEach((o, i) => { const h = g.h[i];
      ctx.fillStyle = '#9a6b45'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 2, 52, 21, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b8845a'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 50, 19, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a2618'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 42, 14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#24170e'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 3, 34, 9, 0, 0, 7); ctx.fill();
      if (h.k) { const up = h.hit ? Math.max(0, h.hit / 0.35) : Math.min(1, h.t / 0.12) * (h.t > h.life ? Math.max(0, 1 - (h.t - h.life) / 0.25) : 1);
        ctx.save(); ctx.beginPath(); ctx.rect(o.x - 50, o.y - 90, 100, 90); ctx.clip(); mole(ctx, o.x, o.y + 40 - up * 62, h.k, h.hp, h.hit > 0); ctx.restore(); }
      ctx.fillStyle = '#b8845a'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 4, 50, 15, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 12, 40, 5, 0, 0, Math.PI); ctx.fill();
      if (h.hit > 0.2 && KIND[h.k] && KIND[h.k].p > 0) { const q = (0.35 - h.hit) / 0.15; ctx.save(); ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); for (let a = 0; a < 8; a++) { const an = a * 0.785, r0 = 24 + q * 16, r1 = r0 + 12; ctx.moveTo(o.x + Math.cos(an) * r0, o.y - 30 + Math.sin(an) * r0 * 0.8); ctx.lineTo(o.x + Math.cos(an) * r1, o.y - 30 + Math.sin(an) * r1 * 0.8); } ctx.stroke(); ctx.restore(); } });
    if (g.hammer) { const hm = g.hammer, a = hm.t / 0.15; ctx.save(); ctx.translate(hm.x + 30, hm.y - 30); ctx.rotate(-0.9 * a); ctx.fillStyle = '#b98a5a'; ctx.fillRect(-4, -4, 8, 50); ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.roundRect(-22, -20, 44, 24, 8); ctx.fill(); ctx.restore(); }
  }
});
