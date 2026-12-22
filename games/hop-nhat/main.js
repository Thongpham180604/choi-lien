// Hợp Nhất Trái Cây – thả trái cây vào hộp, hai trái giống nhau chạm nhau thì hợp thành trái lớn hơn.
import { Hub, T, canvas, pointer, keys, particles, text, panel, career, seg } from './kit.js';
const W = 360, H = 600, L = 18, R = 342, B = 584, TOP = 128, C = canvas(W, H), P = particles();
const F = [['Anh đào', 'Cherry', '#e8364f', 12], ['Dâu', 'Strawberry', '#f0506a', 16], ['Nho', 'Grape', '#8a5ad6', 21], ['Quýt', 'Tangerine', '#f6a03c', 26], ['Hồng', 'Persimmon', '#f07a3c', 32], ['Táo', 'Apple', '#e8434f', 38], ['Lê', 'Pear', '#d8d860', 45], ['Đào', 'Peach', '#f8a8b8', 52], ['Dứa', 'Pineapple', '#f2c14e', 60], ['Dưa lưới', 'Melon', '#a8d86a', 69], ['Dưa hấu', 'Watermelon', '#3fa85a', 79]];
const CAR = career({
  missions: [
    { id: 'sc', stat: 'score', n: [500, 1200, 2500, 4000, 6000], vi: 'Đạt {n} điểm', en: 'Score {n}' },
    { id: 'fr', stat: 'tier', n: [6, 7, 8, 9, 10, 11], f: (n) => T(F[Math.min(10, n - 1)][0], F[Math.min(10, n - 1)][1]), vi: 'Tạo được một quả {n}', en: 'Make a {n}' },
    { id: 'mg', stat: 'merges', n: [20, 40, 70, 110], vi: 'Hợp nhất {n} lần', en: 'Merge {n} times' },
    { id: 'ch', stat: 'chain', n: [3, 4, 5, 6], vi: 'Chuỗi hợp nhất {n} liên tiếp', en: 'Chain {n} merges' },
    { id: 'dr', stat: 'drops', n: [40, 80, 130], vi: 'Thả {n} trái trong một ván', en: 'Drop {n} fruits in a game' }
  ],
  unlocks: [{ lv: 2, vi: 'Hiện đường rơi rõ hơn', en: 'Clearer drop guide' }, { lv: 3, vi: 'Búa phá trái (nhận khi tạo Táo trở lên)', en: 'Hammer (earned from Apple+)' }, { lv: 5, vi: 'Bắt đầu với 1 búa', en: 'Start with a hammer' }, { lv: 8, vi: 'Đổi trái đang cầm (phím X)', en: 'Swap held fruit (X key)' }]
});
// [w21] chế độ: Cổ điển · ⏱ 2 phút (điểm cao nhất trước khi hết giờ) · 🔥 Khó (trái thả to hơn tới Lê, vạch đỏ thấp hơn, không búa/đổi)
let mode = Hub.get('mode', 'classic'); if (!['classic', 'rush', 'hard'].includes(mode)) mode = 'classic';
let line = TOP, rushEnd = 0, pausedAt = 0;
Hub.on('pause', () => { pausedAt = performance.now(); });
Hub.on('resume', () => { if (pausedAt && rushEnd) rushEnd += performance.now() - pausedAt; pausedAt = 0; });
let s, state, tg = 0, aimX = W / 2, cool = 0, overT = 0, hammer = false, chainT = 0, chain = 0;
const HB = [14, 54, 44, 44], SB = [64, 54, 44, 44], inB = (x, y, b) => x >= b[0] && y >= b[1] && x <= b[0] + b[2] && y <= b[1] + b[3];
function reset() { line = mode === 'hard' ? TOP + 44 : TOP; rushEnd = 0; s = { b: [], score: 0, next: rnd(), cur: rnd(), best: 0, hm: CAR.has(5) && mode !== 'hard' ? 1 : 0, swaps: CAR.has(8) && mode !== 'hard' ? 2 : 0, drops: 0 }; state = 'ready'; P.clear(); overT = 0; hammer = false; chain = 0; CAR.begin(); }
function swap() { if (!s.swaps || state === 'over') return; s.swaps--; [s.cur, s.next] = [s.next, s.cur]; Hub.sound.play('click'); }
function rnd() { return Math.floor(Math.random() * (mode === 'hard' ? 7 : 5)); }
function dropIt() {
  if (Hub.paused || state === 'over' || cool > 0) return;
  if (state === 'ready') { state = 'run'; Hub.started(); if (mode === 'rush') rushEnd = performance.now() + 120000; }
  const r = F[s.cur][3]; s.b.push({ x: Math.max(L + r, Math.min(R - r, aimX)), y: 96, vx: 0, vy: 0, k: s.cur, r, age: 0, pop: 0 });
  s.cur = s.next; s.next = rnd(); cool = 0.45; s.drops++; CAR.max('drops', s.drops); Hub.sound.tone(500, 0.05, 'triangle', 0.08);
}
function step(dt) {
  for (const o of s.b) { o.vy += 1100 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.age += dt; o.pop = Math.max(0, o.pop - dt); }
  for (let it = 0; it < 5; it++) {
    for (let i = 0; i < s.b.length; i++) {
      const a = s.b[i]; if (a.dead) continue;
      if (a.x - a.r < L) { a.x = L + a.r; a.vx *= -0.3; } if (a.x + a.r > R) { a.x = R - a.r; a.vx *= -0.3; } if (a.y + a.r > B) { a.y = B - a.r; a.vy *= -0.2; a.vx *= 0.98; }
      for (let j = i + 1; j < s.b.length; j++) {
        const b = s.b[j]; if (b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a.r + b.r;
        if (d >= m) continue;
        if (a.k === b.k && a.k < F.length - 1) { merge(a, b); continue; }
        if (a.k === b.k && a.k === F.length - 1) { merge(a, b); continue; }
        const nx = dx / d, ny = dy / d, ov = (m - d), wa = b.r * b.r / (a.r * a.r + b.r * b.r), wb = 1 - wa;
        a.x -= nx * ov * wa; a.y -= ny * ov * wa; b.x += nx * ov * wb; b.y += ny * ov * wb;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const imp = rv * 0.6; a.vx += nx * imp * wa; a.vy += ny * imp * wa; b.vx -= nx * imp * wb; b.vy -= ny * imp * wb; }
      }
    }
  }
  s.b = s.b.filter((o) => !o.dead);
}
function merge(a, b) {
  a.dead = b.dead = true; const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  if (k >= F.length) { s.score += 500; P.burst(x, y, '#f2c14e', 40, 220); Hub.sound.play('record'); Hub.unlock('double'); return; }
  s.b.push({ x, y, vx: 0, vy: -60, k, r: F[k][3], age: 1, pop: 0.2 });
  chain = chainT > 0 ? chain + 1 : 1; chainT = 0.9; const mult = Math.min(4, 1 + (chain - 1) * 0.5);
  s.score += Math.round((k + 1) * (k + 2) / 2 * 2 * mult); s.best = Math.max(s.best, k);
  if (chain >= 2) P.text(x, y - 20, 'x' + mult, '#e8536f'); CAR.add('merges'); CAR.max('chain', chain); CAR.max('tier', k + 1); CAR.max('score', s.score);
  if (k >= 5 && CAR.has(3) && mode !== 'hard') { s.hm++; P.text(x, y - 36, T('+1 búa', '+1 hammer'), '#7b68c8'); }
  P.burst(x, y, F[k][2], 10 + k * 2, 100 + k * 10); Hub.sound.play('merge', k);
  if (k >= 5) Hub.unlock('apple'); if (k >= 8) Hub.unlock('pine'); if (k === F.length - 1) { Hub.unlock('water'); Hub.toast('🍉 ' + T('Dưa hấu!', 'Watermelon!')); }
}
function update(dt) {
  tg += dt; P.update(dt); cool -= dt; chainT -= dt; if (state !== 'run') return;
  step(dt);
  const over = s.b.some((o) => o.age > 1 && o.y - o.r < line && Math.abs(o.vy) < 60);
  overT = over ? overT + dt : Math.max(0, overT - dt * 2);
  const timeUp = mode === 'rush' && rushEnd && performance.now() >= rushEnd;
  if (overT > 2.2 || timeUp) { state = 'over'; CAR.max('score', s.score); if (mode === 'hard' && s.score >= 2500) Hub.unlock('hard2500'); Hub.gameOver({ score: s.score, mode: mode === 'classic' ? 'default' : mode, title: timeUp ? T('Hết giờ!', "Time's up!") : T('Hộp đầy rồi!', 'The box is full!'), lines: [T('Trái lớn nhất: ', 'Biggest fruit: ') + T(F[s.best][0], F[s.best][1])].concat(CAR.end(s.score / 25)), delay: 500 }); }
}
function fruit(ctx, k, x, y, r, pop) {
  const [, , c] = F[k], rr = r * (1 + pop * 0.6);
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
  if (k === 10) { ctx.strokeStyle = '#2f7a42'; ctx.lineWidth = rr * 0.1; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(x + i * rr * 0.32, y, rr * 0.12, rr * 0.95, 0, 0, 7); ctx.stroke(); } }
  if (k === 8) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(140,90,20,.35)'; ctx.lineWidth = Math.max(0.6, rr * 0.03); for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(x - rr, y + i * rr * 0.3 - rr * 0.25); ctx.lineTo(x + rr, y + i * rr * 0.3 + rr * 0.25); ctx.moveTo(x - rr, y + i * rr * 0.3 + rr * 0.25); ctx.lineTo(x + rr, y + i * rr * 0.3 - rr * 0.25); ctx.stroke(); } ctx.restore(); ctx.fillStyle = '#3fa85a'; ctx.beginPath(); ctx.moveTo(x - rr * 0.22, y - rr * 0.9); ctx.lineTo(x - rr * 0.3, y - rr * 1.3); ctx.lineTo(x - rr * 0.08, y - rr * 1.05); ctx.lineTo(x, y - rr * 1.4); ctx.lineTo(x + rr * 0.08, y - rr * 1.05); ctx.lineTo(x + rr * 0.3, y - rr * 1.3); ctx.lineTo(x + rr * 0.22, y - rr * 0.9); ctx.fill(); }
  if (k === 7) { ctx.strokeStyle = 'rgba(200,90,110,.35)'; ctx.lineWidth = Math.max(1, rr * 0.05); ctx.beginPath(); ctx.arc(x + rr * 0.15, y, rr * 0.85, -1.2, 1.2); ctx.stroke(); }
  if (k === 6) { ctx.fillStyle = 'rgba(120,120,30,.25)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * 2.1) * rr * 0.55, y + Math.sin(i * 2.1) * rr * 0.55, Math.max(0.8, rr * 0.04), 0, 7); ctx.fill(); } }
  if (k === 2) { ctx.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * 1.26) * rr * 0.5, y + Math.sin(i * 1.26) * rr * 0.5, rr * 0.3, 0, 7); ctx.fill(); } }
  if (k === 9) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x, y, rr * (0.3 + i * 0.12), i, i + 2); ctx.stroke(); } }
  if (k <= 1 || k === 5 || k === 3 || k === 4) { ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - rr * 0.85); ctx.quadraticCurveTo(x + 3, y - rr * 1.25, x + 6, y - rr * 1.35); ctx.stroke(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(x + 6, y - rr * 1.1, rr * 0.28, rr * 0.13, -0.5, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x - rr * 0.35, y - rr * 0.4, rr * 0.28, rr * 0.16, -0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; const e = Math.max(1.5, rr * 0.09); ctx.beginPath(); ctx.arc(x - rr * 0.28, y + rr * 0.05, e, 0, 7); ctx.arc(x + rr * 0.28, y + rr * 0.05, e, 0, 7); ctx.fill();
  ctx.strokeStyle = '#352d5c'; ctx.lineWidth = Math.max(1, e * 0.6); ctx.beginPath(); ctx.arc(x, y + rr * 0.15, rr * 0.13, 0.2, Math.PI - 0.2); ctx.stroke();
}
let BGL = null, BGK = 0, BGG = null, JAR = null;
function render() {
  const ctx = C.ctx;
  // [w20 g1] nền, bàn gỗ và hũ thủy tinh vẽ sẵn một lần (trước đây shadowBlur + gradient mỗi khung hình)
  const kk = Math.min(3, Math.max(1, Math.ceil(ctx.getTransform().a)));
  if (!BGL || BGK !== kk) { BGK = kk; BGL = document.createElement('canvas'); BGL.width = W * kk; BGL.height = H * kk; const g = BGL.getContext('2d'); g.scale(kk, kk);
    let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ffe9cc'); gr.addColorStop(1, '#f3cfa4'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.28)' : 'rgba(255,190,140,.18)'; g.beginPath(); g.arc((k * 71 + 30) % W, 40 + ((k * 113) % (H - 60)), 10 + (k % 4) * 9, 0, 7); g.fill(); }
    gr = g.createLinearGradient(0, B - 10, 0, H); gr.addColorStop(0, '#c48a55'); gr.addColorStop(1, '#8e5a2e'); g.fillStyle = gr; g.beginPath(); g.roundRect(L - 16, B + 1, R - L + 32, 15, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(L - 12, B + 3, R - L + 24, 2);
    g.save(); g.shadowColor = 'rgba(140,90,40,.32)'; g.shadowBlur = 22; g.shadowOffsetY = 8; g.fillStyle = '#f0d2a8'; g.beginPath(); g.roundRect(L - 6, 108, R - L + 12, B - 108 + 8, 16); g.fill(); g.restore();
    gr = g.createLinearGradient(L, 0, R, 0); gr.addColorStop(0, 'rgba(255,255,255,.92)'); gr.addColorStop(0.5, 'rgba(255,252,246,.98)'); gr.addColorStop(1, 'rgba(246,232,214,.96)'); g.fillStyle = gr; g.beginPath(); g.roundRect(L, 112, R - L, B - 112, 12); g.fill();
    gr = g.createLinearGradient(0, B - 120, 0, B); gr.addColorStop(0, 'rgba(240,200,150,0)'); gr.addColorStop(1, 'rgba(240,200,150,.25)'); g.fillStyle = gr; g.fillRect(L, B - 120, R - L, 120);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.roundRect(L + 6, 122, 6, B - 150, 3); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.roundRect(L + 16, 122, 3, (B - 150) * 0.6, 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(R - 14, 140, 4, B - 220, 2); g.fill(); }
  ctx.drawImage(BGL, 0, 0, W, H);
  ctx.strokeStyle = overT > 0 ? 'rgba(232,83,111,' + (0.4 + Math.sin(tg * 15) * 0.3) + ')' : 'rgba(232,83,111,.25)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, line); ctx.lineTo(R, line); ctx.stroke(); ctx.setLineDash([]);
  if (mode === 'rush') { const left = rushEnd ? Math.max(0, (rushEnd - performance.now()) / 1000) : 120; text(ctx, '⏱ ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), R - 10, line + 22, 15, left < 15 ? '#e8536f' : '#7b68c8', 'right', 900); }
  if (state !== 'over' && cool <= 0 && !hammer) { ctx.strokeStyle = CAR.has(2) ? 'rgba(123,104,200,.55)' : 'rgba(123,104,200,.25)'; ctx.lineWidth = CAR.has(2) ? 2 : 1; ctx.beginPath(); ctx.moveTo(aimX, 110); ctx.lineTo(aimX, B); ctx.stroke(); }
  for (const o of s.b) fruit(ctx, o.k, o.x, o.y, o.r, o.pop);
  const r = F[s.cur][3]; if (cool <= 0 && state !== 'over') fruit(ctx, s.cur, Math.max(L + r, Math.min(R - r, aimX)), 80, r, 0);
  if (hammer) { ctx.fillStyle = 'rgba(123,104,200,.12)'; ctx.fillRect(L, 112, R - L, B - 112); text(ctx, T('Chạm một trái để đập', 'Tap a fruit to smash'), W / 2, 150, 14, '#7b68c8', 'center', 900); }
  P.draw(ctx);
  if (CAR.has(3)) { panel(ctx, HB[0], HB[1], HB[2], HB[3], 12, hammer ? '#7b68c8' : s.hm ? '#f3eefb' : '#eee'); ctx.save(); ctx.translate(HB[0] + 18, HB[1] + 20); ctx.rotate(-0.6); ctx.fillStyle = hammer ? '#fff' : '#8a4a3a'; ctx.fillRect(-2, -4, 4, 18); ctx.fillStyle = hammer ? '#fff' : '#5a5470'; ctx.fillRect(-9, -11, 18, 9); ctx.restore(); text(ctx, String(s.hm), HB[0] + 32, HB[1] + 34, 11, '#e8536f', 'center', 900); }
  if (CAR.has(8)) { panel(ctx, SB[0], SB[1], SB[2], SB[3], 12, s.swaps ? '#f3eefb' : '#eee'); text(ctx, '⇄', SB[0] + 18, SB[1] + 26, 20, s.swaps ? '#7b68c8' : '#bbb', 'center', 900); text(ctx, String(s.swaps), SB[0] + 32, SB[1] + 34, 11, '#e8536f', 'center', 900); }
  text(ctx, String(s.score), 20, 40, 26, '#352d5c', 'left', 900);
  text(ctx, T('Tiếp', 'Next'), W - 54, 26, 11, '#655e85', 'center', 700); fruit(ctx, s.next, W - 54, 50, Math.min(18, F[s.next][3]), 0);
  for (let i = 0; i < F.length; i++) fruit(ctx, i, 120 + i * 13, 26, 5, 0);
  text(ctx, T('Chạm để thả', 'Tap to drop'), 160, 50, 11, '#655e85', 'center', 700);
  if (state === 'ready' && !s.b.length) CAR.draw(ctx, W / 2, 300, 290);
}
let tool = false;
pointer(C.cv, W, H, {
  down(x, y) { tool = false; if (CAR.has(3) && inB(x, y, HB)) { tool = true; if (s.hm) { hammer = !hammer; Hub.sound.play('click'); } return; } if (CAR.has(8) && inB(x, y, SB)) { tool = true; swap(); return; } if (hammer) { tool = true; const o = s.b.find((f) => Math.hypot(f.x - x, f.y - y) < f.r + 4); if (o) { o.dead = true; s.b = s.b.filter((f) => !f.dead); s.hm--; hammer = false; P.burst(o.x, o.y, F[o.k][2], 18, 140); Hub.sound.play('boom'); Hub.vibrate(30); } return; } aimX = x; },
  move(x) { if (!tool) aimX = x; }, up(x) { if (tool) return; aimX = x; dropIt(); }
});
keys((c) => { if (c === 'Space' || c === 'ArrowDown') dropIt(); if (c === 'KeyX' && CAR.has(8)) swap(); });
addEventListener('keydown', (e) => { if (e.code === 'ArrowLeft') aimX = Math.max(L, aimX - 16); if (e.code === 'ArrowRight') aimX = Math.min(R, aimX + 16); });
Hub.on('restart', reset);
seg([['classic', 'Cổ điển', 'Classic'], ['rush', '⏱ 2 phút', '⏱ 2 min'], ['hard', '🔥 Khó', '🔥 Hard']], mode, (m) => { if (state === 'run') { Hub.toast(T('Đổi chế độ khi bắt đầu ván mới', 'Switch modes before a new game'), 1400); return; } mode = m; Hub.set('mode', m); reset(); });
reset(); Hub.loop(update, render, 120).start();
window.__t = { CAR, get s() { return s; }, get state() { return state; }, drop: (x) => { aimX = x; cool = 0; dropIt(); } };
