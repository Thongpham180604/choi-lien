// Phi Dao – chạm để phóng dao vào khúc gỗ đang quay. Cắm hết dao để qua màn, chạm dao cũ là thua. Mỗi 5 màn có trùm gỗ quay khó đoán.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, career, baked, glow, vignette, seg } from './kit.js';
const W = 360, H = 600, CX = 180, CY = 200, LR = 70, KL = 60, C = canvas(W, H), P = particles();
let st, state, tg = 0, flash = 0, clearT = 0;
// Nền dựng sẵn: tường gỗ tối có ánh đèn rọi vào khúc gỗ, bụi lơ lửng vẽ động
const bgPaint = (boss) => (c) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, boss ? '#2a1d48' : '#1f2a46'); g.addColorStop(0.55, boss ? '#4a2d5e' : '#33486a'); g.addColorStop(1, boss ? '#6d3f6e' : '#4f6f8f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.07; c.fillStyle = '#fff'; for (let y = 0; y < H; y += 46) { c.fillRect(0, y, W, 1.5); for (let x = (y / 46 % 2) * 60; x < W; x += 120) c.fillRect(x, y, 1.5, 46); } c.globalAlpha = 1;
  const sp = c.createRadialGradient(CX, CY, 20, CX, CY, 240); sp.addColorStop(0, boss ? 'rgba(255,170,210,.32)' : 'rgba(255,236,190,.30)'); sp.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = sp; c.fillRect(0, 0, W, H);
  const fl = c.createLinearGradient(0, H - 150, 0, H); fl.addColorStop(0, 'rgba(10,8,30,0)'); fl.addColorStop(1, 'rgba(10,8,30,.45)'); c.fillStyle = fl; c.fillRect(0, H - 150, W, 150);
  vignette(c, W, H, 0.45); };
const BG = [baked(W, H, bgPaint(false)), baked(W, H, bgPaint(true))];
const LOG = baked(LR * 2 + 8, LR * 2 + 8, (c) => { c.translate(LR + 4, LR + 4); const g = c.createRadialGradient(-LR * 0.3, -LR * 0.35, 6, 0, 0, LR); g.addColorStop(0, '#e2b987'); g.addColorStop(0.7, '#b98a5a'); g.addColorStop(1, '#8e6238'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, LR, 0, 7); c.fill();
  c.strokeStyle = 'rgba(110,70,36,.55)'; for (let r = 14; r < LR - 4; r += 9 + (r % 5)) { c.lineWidth = 1.2 + (r % 3) * 0.6; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, rr = r + Math.sin(a * 3 + r) * 1.6; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke(); }
  c.strokeStyle = 'rgba(90,55,25,.5)'; c.lineWidth = 2; for (const a of [0.6, 2.4, 4.3]) { c.beginPath(); c.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); c.lineTo(Math.cos(a + 0.12) * 34, Math.sin(a + 0.12) * 34); c.stroke(); }
  c.lineWidth = 7; c.strokeStyle = '#6e4a2a'; c.beginPath(); c.arc(0, 0, LR - 3, 0, 7); c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,220,170,.35)'; c.beginPath(); c.arc(0, 0, LR - 7, 3.6, 5.4); c.stroke();
  c.fillStyle = '#d9b27c'; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); c.fillStyle = '#9a6a3e'; c.beginPath(); c.arc(0, 0, 3.5, 0, 7); c.fill(); });
const MOTES = Array.from({ length: 26 }, (_, i) => ({ x: (i * 97) % W, y: (i * 151) % H, s: 0.4 + (i % 5) * 0.25, r: 0.8 + (i % 3) * 0.6 }));
const BOSS = [['Dưa hấu', 'Watermelon'], ['Bánh phô mai', 'Cheese wheel'], ['Bánh vòng', 'Donut'], ['Cam', 'Orange'], ['Mặt trăng', 'Moon'], ['Bánh pizza', 'Pizza']];
// Dao: [tên, lưỡi, cán, chắn, cấp mở]
const SKINS = [['Dao bếp', 'Kitchen knife', '#e4e8f0', '#6c58bf', '#f2c14e', 1], ['Dao gỗ', 'Wooden knife', '#e8d2a8', '#8a5a3a', '#5a3a2a', 2], ['Dao ngọc', 'Jade knife', '#bff0da', '#2f9a6a', '#f2c14e', 4], ['Dao lửa', 'Ember knife', '#ffd0a8', '#c84a2a', '#352d5c', 6], ['Dao băng', 'Frost knife', '#e0f4ff', '#4a8fe0', '#ffffff', 8], ['Dao vàng', 'Golden knife', '#fde3a0', '#352d5c', '#e8536f', 11]];
const CAR = career({
  missions: [
    { id: 's', stat: 'stage', n: [4, 6, 9, 12, 16, 21, 26], vi: 'Tới màn {n}', en: 'Reach stage {n}' },
    { id: 'a', stat: 'apples', n: [3, 6, 10, 15], vi: 'Chém {n} quả táo trong một lượt', en: 'Slice {n} apples in a run' },
    { id: 'b', stat: 'boss', n: [1, 2, 3, 4], vi: 'Hạ {n} trùm', en: 'Beat {n} bosses' },
    { id: 'k', stat: 'knives', n: [40, 80, 130, 200], vi: 'Cắm {n} dao', en: 'Land {n} knives' },
    { id: 'c', stat: 'close', n: [3, 6, 10], vi: 'Cắm sát dao cũ {n} lần (suýt chạm)', en: 'Land {n} close shaves' }
  ],
  unlocks: SKINS.slice(1).map((k) => ({ lv: k[5], vi: k[0], en: k[1] })).concat([{ lv: 3, vi: 'Bắt đầu từ trùm gần nhất đã hạ', en: 'Start from your last beaten boss' }]).sort((a, b) => a.lv - b.lv)
});
let skin = Hub.get('skin', 0); if (!SKINS[skin] || !CAR.has(SKINS[skin][5])) skin = 0;
const owned = () => SKINS.map((k, i) => i).filter((i) => CAR.has(SKINS[i][5]));
let ckpt = Hub.get('ckpt', 0), useCk = false;
// [w21] 🔥 Khó: khúc gỗ quay nhanh hơn 30% và đổi kiểu quay ngay từ màn 1, có sẵn dao cắm từ màn đầu (thêm 2), cần ném nhiều hơn
let mode = Hub.get('mode', 'normal'); if (mode !== 'hard') mode = 'normal';
const HARD = () => mode === 'hard';
function reset() { CAR.begin(); st = { stage: useCk && CAR.has(3) && ckpt ? ckpt : 1, apples: 0, score: 0 }; state = 'ready'; build(); }
function build() {
  const s = st.stage, boss = s % 5 === 0;
  st.need = (boss ? 10 + Math.min(4, s / 10 | 0) : Math.min(11, 5 + Math.floor(s / 2))) + (HARD() ? 2 : 0);
  st.left = st.need; st.stuck = []; st.flying = null; st.angle = 0; st.t = 0; st.boss = boss; st.shake = 0; st.broken = null;
  const pre = Math.min(HARD() ? 6 : 4, Math.floor((s - 1) / 3) + (HARD() ? 2 : 0)); for (let i = 0; i < pre; i++) st.stuck.push({ a: (i / pre) * 6.283 + 0.4, old: 1 });
  st.fruit = []; const nf = Math.random() < 0.7 ? 1 + (Math.random() < 0.3 ? 1 : 0) : 0;
  for (let i = 0; i < nf; i++) st.fruit.push({ a: Math.random() * 6.283 });
  st.kind = boss ? (s / 5 - 1) % 6 : (s % 3);
}
// Kiểu quay: đều, đảo chiều, giật cục
function spin(t) {
  const s = st.stage + (HARD() ? 7 : 0), base = (1.6 + Math.min(1.6, s * 0.05)) * (HARD() ? 1.3 : 1);
  if (st.boss) { const k = st.kind % 3; if (k === 0) return base * 1.2 * Math.sin(t * 1.3) + 0.6; if (k === 1) return (Math.floor(t / 1.6) % 2 ? -1 : 1) * base * 1.3; return base * (1 + Math.sin(t * 3)) ; }
  if (st.kind === 1 && s > 3) return base * Math.cos(t * 0.9);
  if (st.kind === 2 && s > 6) return base * (Math.floor(t / 1.2) % 2 ? 0.4 : 1.5);
  return base;
}
function throwKnife() {
  if (Hub.paused || state === 'over' || st.flying || st.left <= 0 || st.broken) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  st.flying = { y: H - 110 }; st.left--; Hub.sound.tone(700, 0.04, 'square', 0.08);
}
const norm = (a) => ((a % 6.283) + 6.283) % 6.283;
function hit() {
  // góc của điểm cắm (dưới khúc gỗ = π/2) trong hệ tọa độ khúc gỗ
  const a = norm(Math.PI / 2 - st.angle);
  let near = 9; for (const k of st.stuck) { let d = Math.abs(norm(k.a) - a); d = Math.min(d, 6.283 - d); if (d < 0.17) { P.spark(CX, CY + LR + 4, '#fff6c8', 16, 320); P.ring(CX, CY + LR, '#ffffff', 40); flash = 1; return fail(); } near = Math.min(near, d); }
  if (near < 0.26) { CAR.add('close'); P.text(CX - 40, CY + LR + 10, T('Suýt!', 'Close!'), '#fde3a0'); }
  CAR.add('knives');
  st.stuck.push({ a }); st.shake = 0.12; st.score++; P.burst(CX, CY + LR, '#c08a5c', 8, 110); P.spark(CX, CY + LR + 2, '#ffe2a8', 5, 200); P.ring(CX, CY + LR, 'rgba(255,240,200,.8)', 22, 0.3);
  Hub.sound.tone(240, 0.06, 'triangle', 0.18); Hub.vibrate && Hub.vibrate(10);
  st.fruit = st.fruit.filter((f) => { let d = Math.abs(norm(f.a) - a); d = Math.min(d, 6.283 - d); if (d < 0.22) { st.apples++; CAR.add('apples'); Hub.set('wallet', Hub.get('wallet', 0) + 1); st.score += 2; P.burst(CX, CY + LR + 6, '#e8536f', 12, 120); P.text(CX + 30, CY + LR, '+1', '#e8536f'); if (st.apples >= 20) Hub.unlock('apple20'); return false; } return true; });
  if (st.left === 0) clear();
}
function clear() {
  st.broken = { t: 0 }; clearT = 1.1; Hub.sound.play('win'); P.burst(CX, CY, '#c08a5c', 30, 220); P.ring(CX, CY, '#fff1c8', 120, 0.6); P.spark(CX, CY, '#ffe2a8', 18, 380);
  if (st.boss) { Hub.unlock('boss'); st.score += 10; CAR.add('boss'); if (st.stage + 1 > ckpt) { ckpt = st.stage + 1; Hub.set('ckpt', ckpt); } }
  if (st.stage >= 10) Hub.unlock('s10'); if (st.stage >= 25) Hub.unlock('s25');
  setTimeout(() => { st.stage++; CAR.max('stage', st.stage); build(); }, 900);
}
function fail() {
  state = 'over'; st.flying = null; st.bounce = { x: CX, y: CY + LR + KL / 2, vy: 300, r: 0 }; Hub.sound.play('lose'); Hub.vibrate && Hub.vibrate(60);
  if (HARD() && st.stage >= 10) Hub.unlock('hard10');
  Hub.gameOver({ score: st.score, mode: HARD() ? 'hard' : undefined, title: T('Dao va nhau! Màn ', 'Knives clashed! Stage ') + st.stage, lines: [T('Táo: ', 'Apples: ') + st.apples].concat(CAR.end(st.score / 2 + st.stage * 3)), delay: 900 });
}
function update(dt) {
  tg += dt; P.update(dt); st.shake = Math.max(0, st.shake - dt); flash = Math.max(0, flash - dt * 3); clearT = Math.max(0, clearT - dt);
  if (state !== 'over' && !st.broken) { st.t += dt; st.angle += spin(st.t) * dt; }
  if (st.broken) st.broken.t += dt;
  if (st.flying) { st.flying.y -= 2200 * dt; if (st.flying.y <= CY + LR) { st.flying = null; hit(); } }
  if (st.bounce) { st.bounce.y += st.bounce.vy * dt; st.bounce.vy += 900 * dt; st.bounce.r += 8 * dt; if (st.bounce.y > H + 80) st.bounce = null; }
}
function knife(ctx, x, y, rot, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
  const K = SKINS[skin]; ctx.fillStyle = K[2]; ctx.beginPath(); ctx.moveTo(0, -KL / 2); ctx.quadraticCurveTo(6.5, -KL / 2 + 8, 6.5, -KL / 2 + 16); ctx.lineTo(6.5, 4); ctx.lineTo(-6.5, 4); ctx.lineTo(-6.5, -KL / 2 + 16); ctx.quadraticCurveTo(-6.5, -KL / 2 + 8, 0, -KL / 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(0, -KL / 2 + 2); ctx.lineTo(-5, -KL / 2 + 16); ctx.lineTo(-5, 3); ctx.lineTo(-1.5, 3); ctx.lineTo(-1.5, -KL / 2 + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(40,40,70,.22)'; ctx.fillRect(2.5, -KL / 2 + 14, 4, KL / 2 - 10);
  ctx.fillStyle = K[3]; ctx.beginPath(); ctx.roundRect(-5, 4, 10, KL / 2 - 4, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-3.5, 7, 2, KL / 2 - 10); ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 10; k < KL / 2 - 2; k += 5) ctx.fillRect(-5, k, 10, 1.2);
  ctx.fillStyle = K[4]; ctx.beginPath(); ctx.roundRect(-8.5, 2, 17, 5, 2.5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(-7, 2.5, 14, 1.3);
  ctx.restore();
}
function render() {
  const ctx = C.ctx; BG[st.boss ? 1 : 0](ctx);
  ctx.fillStyle = 'rgba(255,240,210,.5)'; for (const m of MOTES) { const y = (m.y - tg * 9 * m.s + H * 4) % H, x = m.x + Math.sin(tg * 0.6 + m.y) * 8; ctx.globalAlpha = 0.25 + 0.25 * Math.sin(tg + m.x); ctx.beginPath(); ctx.arc(x, y, m.r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
  if (!st.broken) { ctx.fillStyle = 'rgba(10,6,30,.28)'; ctx.beginPath(); ctx.ellipse(CX + 8, CY + 14, LR + 6, LR + 4, 0, 0, 7); ctx.fill(); }
  const sy = st.shake > 0 ? -6 * st.shake / 0.12 : 0;
  ctx.save(); ctx.translate(CX, CY + sy);
  if (st.broken) { const t = st.broken.t; ctx.globalAlpha = Math.max(0, 1 - t * 1.2); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.7; ctx.save(); ctx.translate(Math.cos(a) * t * 220, Math.sin(a) * t * 220 + t * t * 300); ctx.rotate(t * 4 * (i % 2 ? 1 : -1)); ctx.fillStyle = '#b98a5a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, LR, i * 1.57, i * 1.57 + 1.57); ctx.fill(); ctx.restore(); } ctx.restore(); }
  else {
    ctx.rotate(st.angle);
    for (const k of st.stuck) { const x = Math.cos(k.a) * (LR + KL / 2 - 12), y = Math.sin(k.a) * (LR + KL / 2 - 12); knife(ctx, x, y, k.a - Math.PI / 2 + Math.PI); }
    for (const f of st.fruit) { ctx.save(); ctx.rotate(f.a); ctx.translate(LR + 12, 0); ctx.rotate(Math.PI / 2); apple(ctx, 0, 0, 11); ctx.restore(); }
    if (st.boss) boss(ctx, st.kind % BOSS.length);
    else { ctx.save(); ctx.translate(-LR - 4, -LR - 4); LOG(ctx); ctx.restore(); }
    if (st.boss) { const sh = ctx.createRadialGradient(-LR * 0.35, -LR * 0.4, 4, 0, 0, LR); sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(0.6, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(20,10,40,.28)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, LR, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
  if (st.flying) { const tr = ctx.createLinearGradient(0, st.flying.y, 0, st.flying.y + 90); tr.addColorStop(0, 'rgba(255,255,255,.55)'); tr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = tr; ctx.fillRect(CX - 5, st.flying.y, 10, 90); knife(ctx, CX, st.flying.y, 0); }
  else if (state !== 'over' && st.left > 0 && !st.broken) { glow(ctx, CX, H - 110, 46, 'rgba(255,240,200,.9)', 0.18 + 0.08 * Math.sin(tg * 4)); knife(ctx, CX, H - 110, 0); }

  if (st.bounce) knife(ctx, st.bounce.x + st.bounce.r * 10, st.bounce.y, st.bounce.r, 0.9);
  for (let i = 0; i < st.need; i++) { ctx.save(); ctx.translate(22, H - 26 - i * 24); ctx.scale(0.42, 0.42); knife(ctx, 0, 0, 0.5, i < st.left ? 1 : 0.22); ctx.restore(); }
  P.draw(ctx);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.45).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  if (clearT > 0 && state !== 'over') { const k = Math.min(1, (1.1 - clearT) * 5), a = Math.min(1, clearT * 3); ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, CY + 4); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); ctx.font = '900 30px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(40,24,60,.8)'; const s0 = st.boss ? T('HẠ TRÙM!', 'BOSS DOWN!') : T('QUA MÀN!', 'CLEAR!'); ctx.strokeText(s0, 0, 0); ctx.fillStyle = '#ffe08a'; ctx.fillText(s0, 0, 0); ctx.restore(); }
  text(ctx, (st.boss ? T('TRÙM · ', 'BOSS · ') : T('Màn ', 'Stage ')) + st.stage, W / 2, 46, 20, st.boss ? '#f6a6c5' : '#fff', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 5; i++) { const s0 = Math.floor((st.stage - 1) / 5) * 5 + 1 + i; ctx.fillStyle = s0 < st.stage ? '#f2c14e' : s0 === st.stage ? '#fff' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(W / 2 - 40 + i * 20, 66, i === 4 ? 7 : 5, 0, 7); ctx.fill(); }
  text(ctx, String(st.score), W - 16, 46, 22, '#fff', 'right', 900); apple(ctx, W - 50, 67, 7); text(ctx, String(st.apples), W - 16, 72, 14, '#ffd5dd', 'right', 800);
  if (st.boss && st.t < 1.6 && state !== 'over') text(ctx, T(BOSS[st.kind % BOSS.length][0], BOSS[st.kind % BOSS.length][1]), W / 2, CY - LR - 16, 14, '#f6a6c5', 'center', 900);
  if (state === 'ready') {
    ctx.fillStyle = 'rgba(29,22,56,.46)'; ctx.fillRect(0, 0, W, H);
    { const y0 = H / 2 - 48; ctx.save(); ctx.shadowColor = 'rgba(20,12,50,.38)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8; panel2(ctx, W / 2 - 140, y0, 280, 92); ctx.restore(); const pr = 20 + (Hub.reducedMotion ? 0 : Math.sin(tg * 4) * 1.5); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.arc(W / 2 - 104, y0 + 46, pr, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(W / 2 - 110, y0 + 37); ctx.lineTo(W / 2 - 94, y0 + 46); ctx.lineTo(W / 2 - 110, y0 + 55); ctx.closePath(); ctx.fill();
      text(ctx, T('Chạm để phóng dao', 'Tap to throw'), W / 2 - 76, y0 + 42, 19, '#2b2148', 'left', 900); text(ctx, T('Đừng chạm dao đã cắm', "Don't hit other knives"), W / 2 - 76, y0 + 64, 12.5, '#655e85', 'left', 700); }
    CAR.draw(ctx, W / 2, H / 2 + 56, 280);
    panel2(ctx, W / 2 - 140, H / 2 - 124, 280, 66); knife(ctx, W / 2 - 112, H / 2 - 92, 0.6);
    text(ctx, T(SKINS[skin][0], SKINS[skin][1]) + ' · ' + owned().length + '/' + SKINS.length, W / 2 - 86, H / 2 - 98, 13, '#352d5c', 'left', 900);
    text(ctx, owned().length > 1 ? T('Chạm đây hoặc phím C để đổi dao', 'Tap here or C to change knife') : T('Lên cấp để mở dao mới', 'Level up for new knives'), W / 2 - 86, H / 2 - 80, 10, '#655e85', 'left', 700);
  }
  if (state === 'ready' && CAR.has(3) && ckpt > 1) { const y = H - 64; ctx.fillStyle = useCk ? '#f2c14e' : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.roundRect(W / 2 - 120, y, 240, 40, 20); ctx.fill(); text(ctx, useCk ? T('Bắt đầu từ màn ', 'Starting at stage ') + ckpt + ' ✓' : T('Bắt đầu từ màn ', 'Start at stage ') + ckpt + '?', W / 2, y + 26, 13, '#352d5c', 'center', 900); }
}
function panel2(ctx, x, y, w, h) { if (!h) return; ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); }
function cycle() { const o = owned(); skin = o[(o.indexOf(skin) + 1) % o.length]; Hub.set('skin', skin); Hub.sound.play('click'); }
pointer(C.cv, W, H, { down(x, y) {
  if (state === 'ready' && y > H / 2 - 124 && y < H / 2 - 58 && Math.abs(x - W / 2) < 140) { if (owned().length > 1) cycle(); return; }
  if (state === 'ready' && CAR.has(3) && ckpt > 1 && y > H - 64 && y < H - 24 && Math.abs(x - W / 2) < 120) { useCk = !useCk; Hub.sound.play('click'); reset(); return; }
  throwKnife();
} });
keys((c) => { if (c === 'KeyC' && state === 'ready') return cycle(); if (c === 'Space' || c === 'Enter' || c === 'ArrowUp') throwKnife(); });
function apple(ctx, x, y, r) { ctx.fillStyle = '#e8364f'; ctx.beginPath(); ctx.arc(x - r * 0.35, y + r * 0.1, r * 0.75, 0, 7); ctx.arc(x + r * 0.35, y + r * 0.1, r * 0.75, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x - r * 0.45, y - r * 0.2, r * 0.2, r * 0.3, -0.4, 0, 7); ctx.fill(); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = Math.max(1, r * 0.15); ctx.beginPath(); ctx.moveTo(x, y - r * 0.5); ctx.lineTo(x + r * 0.15, y - r * 1.05); ctx.stroke(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(x + r * 0.4, y - r * 0.85, r * 0.35, r * 0.16, -0.5, 0, 7); ctx.fill(); }
// Trùm vẽ bằng hình (không dùng emoji)
function boss(ctx, k) {
  const R = LR;
  if (k === 0) { ctx.fillStyle = '#3fa85a'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.fillStyle = '#d8f0c0'; ctx.beginPath(); ctx.arc(0, 0, R - 7, 0, 7); ctx.fill(); ctx.fillStyle = '#f0506a'; ctx.beginPath(); ctx.arc(0, 0, R - 11, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; for (let i = 0; i < 14; i++) { const a = i * 0.45, rr = 18 + (i % 3) * 14; ctx.beginPath(); ctx.ellipse(Math.cos(a) * rr, Math.sin(a) * rr, 2.2, 3.6, a, 0, 7); ctx.fill(); } }
  else if (k === 1) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.strokeStyle = '#d89a1c'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#e0a830'; for (const [x, y, r] of [[-25, -20, 10], [20, -28, 7], [28, 12, 12], [-10, 25, 8], [-35, 10, 6], [5, 0, 5]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } }
  else if (k === 2) { ctx.fillStyle = '#d8a060'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, rr = R - 6 + Math.sin(i * 2.7) * 4; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill(); const cols = ['#fff', '#7b68c8', '#5ad8d0', '#f2c14e']; for (let i = 0; i < 22; i++) { const a = i * 1.3, rr = 26 + (i * 7) % 30; ctx.save(); ctx.rotate(a); ctx.fillStyle = cols[i % 4]; ctx.fillRect(rr, -1.5, 7, 3); ctx.restore(); } ctx.fillStyle = '#2f3a5c'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); }
  else if (k === 3) { ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.fillStyle = '#fbc77a'; ctx.beginPath(); ctx.arc(0, 0, R - 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#f29c3c'; ctx.lineWidth = 3; for (let i = 0; i < 10; i++) { const a = i * 0.628; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (R - 6), Math.sin(a) * (R - 6)); ctx.stroke(); } ctx.fillStyle = '#fff3e0'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); }
  else if (k === 4) { ctx.fillStyle = '#d8d4e8'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.fillStyle = '#b8b2d0'; for (const [x, y, r] of [[-22, -18, 14], [24, -8, 10], [4, 30, 16], [-30, 22, 7], [30, 30, 6]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } ctx.fillStyle = '#a8a0c4'; ctx.beginPath(); ctx.arc(-20, -16, 8, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#d89a50'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.fillStyle = '#f6d06a'; ctx.beginPath(); ctx.arc(0, 0, R - 9, 0, 7); ctx.fill(); ctx.fillStyle = '#e8536f'; for (let i = 0; i < 9; i++) { const a = i * 0.7, rr = i % 2 ? 36 : 18; ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 7, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(160,100,40,.5)'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * 1.047) * (R - 9), Math.sin(i * 1.047) * (R - 9)); ctx.stroke(); } }
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(-16, -6, 5, 0, 7); ctx.arc(16, -6, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-24, -18); ctx.lineTo(-10, -13); ctx.moveTo(24, -18); ctx.lineTo(10, -13); ctx.stroke();
}
Hub.on('restart', () => { P.clear(); reset(); });
seg([['normal', 'Thường', 'Normal'], ['hard', '🔥 Khó', '🔥 Hard']], mode, (m) => { if (state === 'run') return; mode = m; Hub.set('mode', m); P.clear(); reset(); });
reset(); Hub.loop(update, render, 120).start();
window.__t = { CAR, get st() { return st; }, get state() { return state; }, throwKnife, safeAngle() { const a = norm(Math.PI / 2 - st.angle); return st.stuck.every((k) => { let d = Math.abs(norm(k.a) - a); d = Math.min(d, 6.283 - d); return d > 0.3; }); } };
