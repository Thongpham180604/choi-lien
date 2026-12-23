// Bóng Lớn Dần – điều khiển quả bóng ăn hạt và bóng nhỏ hơn để lớn lên, né bóng lớn hơn. Bot có tính cách: kẻ săn, kẻ nhút nhát, kẻ lang thang.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, seg, PAL, career } from './kit.js';
const W = 360, H = 600, WORLD = 1800, C = canvas(W, H), P = particles();
const MODES = [['classic', 'Sinh tồn', 'Survival'], ['rush', '3 phút', '3 minutes']];
const NAMES = ['Mây', 'Nắng', 'Gió', 'Sương', 'Bão', 'Mít', 'Na', 'Ổi', 'Kem', 'Bơ', 'Lạc', 'Mochi', 'Pudding', 'Tofu', 'Sushi', 'Kiwi', 'Mango', 'Bánh', 'Cốm', 'Chè'];
const CAR = career({
  missions: [
    { id: 'm', stat: 'mass', n: [80, 150, 250, 400, 600, 900], vi: 'Đạt khối lượng {n}', en: 'Reach mass {n}' },
    { id: 'e', stat: 'eaten', n: [3, 6, 10, 16], vi: 'Ăn {n} bóng khác', en: 'Eat {n} blobs' },
    { id: 't', stat: 'top', n: [10, 30, 60], f: (n) => n + ' s', vi: 'Đứng đầu bảng {n}', en: 'Lead the board for {n}' },
    { id: 'd', stat: 'dashes', n: [5, 12, 20], vi: 'Lướt {n} lần', en: 'Dash {n} times' },
    { id: 's', stat: 'alive', n: [60, 120, 200], f: (n) => n + ' s', vi: 'Sống sót {n}', en: 'Survive {n}' }
  ],
  unlocks: [{ lv: 2, vi: 'Màu bóng Hồng dâu', en: 'Berry colour' }, { lv: 3, vi: 'Lướt hồi nhanh hơn', en: 'Faster dash cooldown' }, { lv: 5, vi: 'Màu bóng Ngọc', en: 'Jade colour' }, { lv: 6, vi: 'Khởi đầu lớn hơn', en: 'Bigger start' }, { lv: 8, vi: 'Màu bóng Hoàng kim', en: 'Gold colour' }]
});
const MYC = () => (CAR.has(8) ? '#e8b52a' : CAR.has(5) ? '#2fb8a8' : CAR.has(2) ? '#e8608f' : '#7b68c8');
let spikes = [], dashT = 0, dashCd = 0, topT = 0, aliveT = 0;
let mode = Hub.get('mode', 'classic'), me, bots, dots, state, target, held, cam, timeLeft, eaten, tg = 0, best;
const rOf = (m) => Math.sqrt(m) * 4;
const spd = (m) => 230 / Math.pow(m, 0.22);
function blob(x, y, m, c, name, kind) { return { x, y, m, c, name, kind, vx: 0, vy: 0, tx: x, ty: y, think: 0 }; }
function reset() {
  CAR.begin(); dashT = 0; dashCd = 0; topT = 0; aliveT = 0; spikes = []; for (let i = 0; i < 9; i++) spikes.push({ x: 150 + Math.random() * (WORLD - 300), y: 150 + Math.random() * (WORLD - 300), r: 24 });
  me = blob(WORLD / 2, WORLD / 2, CAR.has(6) ? 18 : 10, MYC(), T('Bạn', 'You'), 'me'); bots = []; dots = []; eaten = 0; state = 'ready'; timeLeft = 180; best = 10; P.clear();
  for (let i = 0; i < 18; i++) addBot(); for (let i = 0; i < 420; i++) addDot(); target = null; cam = { x: me.x, y: me.y, z: 1 };
}
function addDot() { dots.push({ x: Math.random() * WORLD, y: Math.random() * WORLD, c: PAL[Math.floor(Math.random() * 8)] }); }
function addBot() { let x, y; do { x = Math.random() * WORLD; y = Math.random() * WORLD; } while (me && Math.hypot(x - me.x, y - me.y) < 400);
  const m = 6 + Math.random() * Math.random() * 60 + (me ? me.m * 0.3 * Math.random() : 0), kind = ['hunt', 'shy', 'wander'][Math.floor(Math.random() * 3)];
  bots.push(blob(x, y, m, PAL[Math.floor(Math.random() * PAL.length)], NAMES[Math.floor(Math.random() * NAMES.length)], kind)); }
function start() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function steer(b, tx, ty, dt) { const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1, s = spd(b.m) * Math.min(1, d / 40) * (b === me && dashT > 0 ? 2.6 : 1); b.vx += (dx / d * s - b.vx) * Math.min(1, dt * 6); b.vy += (dy / d * s - b.vy) * Math.min(1, dt * 6); }
function think(b) {
  let threat = null, prey = null, td = 1e9, pd = 1e9; const all = [me, ...bots];
  for (const o of all) { if (o === b || o.dead) continue; const d = Math.hypot(o.x - b.x, o.y - b.y); if (d > 420) continue;
    if (o.m > b.m * 1.15 && d < td) { td = d; threat = o; } else if (o.m * 1.15 < b.m && d < pd) { pd = d; prey = o; } }
  if (threat && (b.kind !== 'hunt' || td < 160)) { b.tx = b.x - (threat.x - b.x) * 2; b.ty = b.y - (threat.y - b.y) * 2; return; }
  if (prey && b.kind !== 'shy') { b.tx = prey.x; b.ty = prey.y; return; }
  let nd = null, nv = 1e9; for (let i = 0; i < dots.length; i += 3) { const d = Math.abs(dots[i].x - b.x) + Math.abs(dots[i].y - b.y); if (d < nv) { nv = d; nd = dots[i]; } }
  if (nd && b.kind !== 'wander') { b.tx = nd.x; b.ty = nd.y; } else if (Math.random() < 0.3) { b.tx = Math.random() * WORLD; b.ty = Math.random() * WORLD; }
}
function eat(a, b) { a.m += b.m * 0.85; b.dead = true; P.burst(b.x, b.y, b.c, 10, 120, 0); }
function update(dt) {
  tg += dt; P.update(dt);
  if (state !== 'run') { cam.x = me.x; cam.y = me.y; return; }
  if (mode === 'rush') { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; return over(true); } }
  aliveT += dt; CAR.max('alive', Math.floor(aliveT)); dashT -= dt; dashCd -= dt; if (dashT > 0 && Math.random() < 0.6) P.burst(me.x, me.y, me.c, 1, 40, 0);
  // gai: bóng lớn chạm gai bị vỡ mất nửa khối lượng (bóng nhỏ thì nấp được sau gai)
  for (const b of [me, ...bots]) { const r = rOf(b.m); if (r < 34) continue; for (const sp of spikes) if (Math.hypot(b.x - sp.x, b.y - sp.y) < r - 6) { const lost = b.m * 0.5; b.m -= lost; for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; dots.push({ x: Math.max(0, Math.min(WORLD, b.x + Math.cos(a) * (r + 30))), y: Math.max(0, Math.min(WORLD, b.y + Math.sin(a) * (r + 30))), c: b.c }); } P.burst(b.x, b.y, b.c, 20, 200, 0); if (b === me) { Hub.sound.play('boom'); Hub.vibrate(60); } sp.x = 150 + Math.random() * (WORLD - 300); sp.y = 150 + Math.random() * (WORLD - 300); break; } }
  // người chơi
  let kx = 0, ky = 0; if (held.has('ArrowLeft') || held.has('KeyA')) kx--; if (held.has('ArrowRight') || held.has('KeyD')) kx++; if (held.has('ArrowUp') || held.has('KeyW')) ky--; if (held.has('ArrowDown') || held.has('KeyS')) ky++;
  if (kx || ky) steer(me, me.x + kx * 200, me.y + ky * 200, dt); else if (target) steer(me, cam.x + (target.x - W / 2) / cam.z, cam.y + (target.y - H / 2) / cam.z, dt); else { me.vx *= 0.9; me.vy *= 0.9; }
  for (const b of bots) { b.think -= dt; if (b.think <= 0) { b.think = 0.3 + Math.random() * 0.4; think(b); } steer(b, b.tx, b.ty, dt); }
  for (const b of [me, ...bots]) { b.x = Math.max(0, Math.min(WORLD, b.x + b.vx * dt)); b.y = Math.max(0, Math.min(WORLD, b.y + b.vy * dt)); if (b.m > 30) b.m -= b.m * 0.004 * dt; }
  // hạt
  for (const b of [me, ...bots]) { const r = rOf(b.m); for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i]; if (Math.abs(d.x - b.x) < r && Math.abs(d.y - b.y) < r && Math.hypot(d.x - b.x, d.y - b.y) < r) { dots.splice(i, 1); b.m += 1; if (b === me) Hub.sound.tone(700 + Math.random() * 300, 0.02, 'sine', 0.03); } } }
  while (dots.length < 420) addDot();
  // ăn nhau
  const all = [me, ...bots];
  for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) { const a = all[i], b = all[j]; if (a === b || a.dead || b.dead) continue;
    if (a.m > b.m * 1.15 && Math.hypot(a.x - b.x, a.y - b.y) < rOf(a.m) - rOf(b.m) * 0.4) { eat(a, b);
      if (a === me) { eaten++; CAR.max('eaten', eaten); Hub.sound.tone(300, 0.12, 'triangle', 0.15); P.text(me.x, me.y, '+' + Math.round(b.m), '#fff'); if (eaten >= 10) Hub.unlock('eat10'); }
      if (b === me) return over(false); } }
  bots = bots.filter((b) => !b.dead); while (bots.length < 18) addBot();
  best = Math.max(best, me.m); if (me.m >= 200) Hub.unlock('m200'); if (me.m >= 600) Hub.unlock('m600');
  const rank = [me, ...bots].sort((a, b) => b.m - a.m).indexOf(me); if (rank === 0 && me.m > 80) Hub.unlock('top'); if (rank === 0) { topT += dt; CAR.max('top', Math.floor(topT)); } CAR.max('mass', Math.round(me.m));
  const z = Math.max(0.35, Math.min(1, 1.6 / Math.pow(rOf(me.m) / 12, 0.55))); cam.z += (z - cam.z) * Math.min(1, dt * 2); cam.x += (me.x - cam.x) * Math.min(1, dt * 8); cam.y += (me.y - cam.y) * Math.min(1, dt * 8);
}
function over(timeUp) { if (state === 'over') return; state = 'over'; Hub.sound.play(timeUp ? 'win' : 'lose'); Hub.gameOver({ score: Math.round(best), mode, title: timeUp ? T('Hết giờ!', "Time's up!") : T('Bạn bị ăn mất rồi!', 'Eaten by a bigger blob!'), lines: [T('Khối lượng lớn nhất: ', 'Peak mass: ') + Math.round(best) + ' · ' + T('đã ăn ', 'ate ') + eaten].concat(CAR.end(best / 6 + eaten * 3)), delay: 900 }); }
// [w27] nút lướt to hơn (bàn chơi bị thu nhỏ trên điện thoại ngang), vùng chạm rộng hơn hình nút
const DR = 48, DX = () => W - DR - 14, DY = () => H - DR - 14;
function dash() { if (state !== 'run' || dashCd > 0 || me.m < 16) return; me.m *= 0.92; dashT = 0.35; dashCd = CAR.has(3) ? 0.9 : 1.4; CAR.add('dashes'); Hub.sound.tone(500, 0.08, 'sawtooth', 0.06); }
let FLOOR = null; const DSP = {};
function floorPat(ctx) { const c = document.createElement('canvas'); c.width = 48; c.height = 84; const g = c.getContext('2d'); g.strokeStyle = 'rgba(160,140,210,.22)'; g.lineWidth = 1.2;
  const hex = (cx, cy) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); } g.closePath(); g.stroke(); };
  hex(0, 0); hex(48, 0); hex(24, 42); hex(0, 84); hex(48, 84); return ctx.createPattern(c, 'repeat'); }
// viên thức ăn bóng: vẽ sẵn mỗi màu một ảnh nhỏ
function dotSpr(c) { let s = DSP[c]; if (s) return s; s = DSP[c] = document.createElement('canvas'); s.width = s.height = 36; const g = s.getContext('2d'); g.scale(3, 3);
  g.fillStyle = 'rgba(40,30,80,.18)'; g.beginPath(); g.arc(6.5, 7, 4.2, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(6, 6, 4.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(4.7, 4.6, 1.5, 0, 7); g.fill(); return s; }
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#d9d1ea'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  const vw = W / 2 / cam.z, vh = H / 2 / cam.z, x0 = cam.x - vw, x1 = cam.x + vw, y0 = cam.y - vh, y1 = cam.y + vh;
  // [w20 g1] sàn đấu: nền sáng trong vùng chơi, ngoài vùng tối hơn; lưới lục giác vẽ sẵn thành ảnh lặp; viền vùng chơi phát sáng
  ctx.fillStyle = '#fbf8ff'; ctx.fillRect(0, 0, WORLD, WORLD);
  if (!FLOOR) FLOOR = floorPat(ctx); ctx.fillStyle = FLOOR; ctx.fillRect(Math.max(0, x0), Math.max(0, y0), Math.min(WORLD, x1) - Math.max(0, x0), Math.min(WORLD, y1) - Math.max(0, y0));
  ctx.strokeStyle = 'rgba(232,83,111,.25)'; ctx.lineWidth = 16; ctx.strokeRect(-4, -4, WORLD + 8, WORLD + 8); ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 5; ctx.strokeRect(0, 0, WORLD, WORLD);
  for (const d of dots) { if (d.x < x0 - 5 || d.x > x1 + 5 || d.y < y0 - 5 || d.y > y1 + 5) continue; ctx.drawImage(dotSpr(d.c), d.x - 6, d.y - 6, 12, 12); }
  const all = [...bots, me].sort((a, b) => a.m - b.m);
  for (const b of all) { const r = rOf(b.m); if (b.x + r < x0 || b.x - r > x1 || b.y + r < y0 || b.y - r > y1) continue;
    ctx.fillStyle = 'rgba(40,30,80,.16)'; ctx.beginPath(); ctx.ellipse(b.x + r * 0.08, b.y + r * 0.14, r, r * 0.96, 0, 0, 7); ctx.fill(); ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(30,20,60,.2)'; ctx.lineWidth = Math.max(2, r * 0.08); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.92, 0.2, 2.9); ctx.arc(b.x, b.y - r * 0.12, r * 0.84, 2.9, 0.2, true); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(b.x - r * 0.38, b.y - r * 0.45, r * 0.26, r * 0.15, -0.6, 0, 7); ctx.fill();
    if (b === me) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x - r * 0.3, b.y - r * 0.15, r * 0.18, 0, 7); ctx.arc(b.x + r * 0.3, b.y - r * 0.15, r * 0.18, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; const lx = b.vx / 300 * r * 0.08, ly = b.vy / 300 * r * 0.08; ctx.beginPath(); ctx.arc(b.x - r * 0.3 + lx, b.y - r * 0.15 + ly, r * 0.09, 0, 7); ctx.arc(b.x + r * 0.3 + lx, b.y - r * 0.15 + ly, r * 0.09, 0, 7); ctx.fill(); }
    if (r > 14) { ctx.font = '800 ' + Math.max(10, r * 0.35) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.5)'; ctx.lineWidth = 3; const ty = b.y + (b === me ? r * 0.5 : r * 0.12); ctx.strokeText(b.name, b.x, ty); ctx.fillText(b.name, b.x, ty); } }
  for (const sp of spikes) { if (sp.x < x0 - 40 || sp.x > x1 + 40 || sp.y < y0 - 40 || sp.y > y1 + 40) continue; ctx.fillStyle = '#3fb47a'; ctx.strokeStyle = '#2a8a5a'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 + tg * 0.3, rr = i % 2 ? sp.r : sp.r + 7; ctx.lineTo(sp.x + Math.cos(a) * rr, sp.y + Math.sin(a) * rr); } ctx.closePath(); ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke(); }
  P.draw(ctx);
  ctx.restore();
  // nút lướt (cảm ứng) + hồi chiêu
  if (state === 'run') { const cx = DX(), cy = DY(), R = DR, k = Math.max(0, dashCd) / (CAR.has(3) ? 0.9 : 1.4); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); if (k > 0) { ctx.fillStyle = 'rgba(123,104,200,.25)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); ctx.fill(); } ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(cx - 14, cy - 14); ctx.lineTo(cx + 3, cy); ctx.lineTo(cx - 14, cy + 14); ctx.moveTo(cx, cy - 14); ctx.lineTo(cx + 17, cy); ctx.lineTo(cx, cy + 14); ctx.fill(); }
  // bảng xếp hạng
  const top = [me, ...bots].sort((a, b) => b.m - a.m).slice(0, 5); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(W - 130, 10, 120, 18 + top.length * 17, 10); ctx.fill();
  top.forEach((b, i) => text(ctx, (i + 1) + '. ' + b.name + ' ' + Math.round(b.m), W - 122, 30 + i * 17, 12, b === me ? '#6c58bf' : '#352d5c', 'left', b === me ? 900 : 700));
  text(ctx, Math.round(me.m), 16, 36, 24, '#352d5c', 'left', 900); if (mode === 'rush') text(ctx, Math.floor(timeLeft / 60) + ':' + String(Math.floor(timeLeft % 60)).padStart(2, '0'), 16, 60, 16, '#655e85', 'left', 800);
  // bản đồ nhỏ
  ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.beginPath(); ctx.roundRect(10, H - 80, 70, 70, 10); ctx.fill(); ctx.strokeStyle = 'rgba(232,83,111,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); for (const b of bots) { ctx.fillStyle = b.m > me.m ? 'rgba(232,83,111,.75)' : 'rgba(63,180,122,.7)'; ctx.beginPath(); ctx.arc(10 + b.x / WORLD * 70, H - 80 + b.y / WORLD * 70, 1.4 + Math.min(3, rOf(b.m) / 30), 0, 7); ctx.fill(); } ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.arc(10 + me.x / WORLD * 70, H - 80 + me.y / WORLD * 70, 3.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  if (state === 'ready') { prompt(ctx, W, H, T('Chạm/di chuột để dẫn đường', 'Touch or move the mouse to steer'), Hub.isTouch ? T('Ăn bóng nhỏ, né bóng to · nút ▸▸ để lướt', 'Eat smaller, avoid bigger · ▸▸ to dash') : T('Ăn bóng nhỏ, né bóng to · Space để lướt', 'Eat smaller, avoid bigger · Space to dash')); CAR.draw(ctx, W / 2, H / 2 + 60, 290); }
}
let dashPid = null;
C.cv.addEventListener('pointerdown', (e) => { const r = C.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; if (state === 'run' && Math.hypot(x - DX(), y - DY()) < DR + 14) { dashPid = e.pointerId; e.stopImmediatePropagation(); dash(); } }, true);
pointer(C.cv, W, H, { down(x, y, e) { if (Hub.paused || state === 'over' || (e && e.pointerId === dashPid)) return; start(); target = { x, y }; }, move(x, y, d, e) { if (e && e.pointerId === dashPid) return; if (d || !Hub.isTouch) target = { x, y }; }, up(x, y, e) { if (e && e.pointerId === dashPid) { dashPid = null; return; } if (Hub.isTouch) target = null; } });
held = keys((c) => { if (/Arrow|Key[WASD]/.test(c)) start(); if (c === 'Space') { if (state === 'ready') start(); else dash(); } });
seg(MODES, mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
if (Hub.race) Hub.race.adapt({ start: () => start(), score: () => (me ? Math.round(best) : null) }); // [w25] Đua online
reset(); Hub.loop(update, render, 60).start();
window.__t = { CAR, dash, get me() { return me; }, get bots() { return bots; }, get state() { return state; }, start };
