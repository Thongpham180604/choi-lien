// Bông Nhảy Mây – Bông tự bật nảy lên các đám mây; nghiêng trái phải để leo cao nhất có thể.
// Chiều sâu: 5 tầng trời đổi cảnh, mây vỡ/trượt/tan, vật phẩm (lò xo, bóng bay, khiên, sao), hồ sơ cấp độ + nhiệm vụ + trang phục mở khoá.
import { Hub, T, canvas, pointer, keys, particles, text, panel, prompt, bong, career, seg } from './kit.js';
const W = 360, H = 600, C = canvas(W, H), P = particles();
const SKINS = [['Bông trắng', 'White Puff', '#fff', 1], ['Bông đào', 'Peach Puff', '#ffd6e2', 2], ['Bông nắng', 'Sunny Puff', '#fff1b8', 4], ['Bông bạc hà', 'Mint Puff', '#d4f5e4', 6], ['Bông hoàng hôn', 'Dusk Puff', '#ffc9a8', 9], ['Bông sao đêm', 'Starlit Puff', '#d9d0ff', 12]];
const ZONES = [[0, 'Trời xanh', 'Blue sky', '#bfe6ff', '#fdf3e2'], [500, 'Ráng chiều', 'Sunset', '#ffb38a', '#ffe6c9'], [1200, 'Hoàng hôn tím', 'Violet dusk', '#7b5fae', '#f39ab0'], [2200, 'Trời đêm', 'Night sky', '#2b2640', '#5b4f98'], [3500, 'Ngoài không gian', 'Outer space', '#0d0b1e', '#2b2450']];
const CAR = career({
  missions: [
    { id: 'h', stat: 'h', n: [150, 300, 600, 1000, 1600, 2500, 3500], vi: 'Lên cao {n} m', en: 'Reach {n} m' },
    { id: 'sp', stat: 'spring', n: [2, 4, 7, 10], vi: 'Bật {n} lò xo trong một lượt', en: 'Use {n} springs in a run' },
    { id: 'st', stat: 'stomp', n: [1, 3, 5, 8], vi: 'Dẫm bẹp {n} mây bão', en: 'Stomp {n} storm clouds' },
    { id: 'ba', stat: 'balloon', n: [1, 2, 4], vi: 'Bay {n} lần bằng bóng bay', en: 'Fly {n} balloons' },
    { id: 'sr', stat: 'star', n: [10, 25, 50, 90, 140], vi: 'Nhặt {n} ngôi sao', en: 'Collect {n} stars' },
    { id: 'cb', stat: 'combo', n: [8, 15, 25, 40], vi: 'Nhảy liền {n} mây không trượt', en: 'Chain {n} cloud hops' },
    { id: 'br', stat: 'brk', n: [3, 8, 15], vi: 'Làm vỡ {n} mây mờ', en: 'Break {n} faded clouds' }
  ],
  unlocks: SKINS.slice(1).map((s) => ({ lv: s[3], vi: 'Trang phục ' + s[0], en: 'Outfit ' + s[1] })).concat([{ lv: 3, vi: 'Bắt đầu với khiên', en: 'Start with a shield' }, { lv: 7, vi: 'Bóng bay xuất hiện nhiều hơn', en: 'More balloons appear' }]).sort((a, b) => a.lv - b.lv)
});
let bestH = 0, s, state, tg = 0, dirTouch = 0, skin = Hub.get('skin', 0), zoneBanner = 0, zoneIx = 0;
const held = keys((c) => { if (state === 'ready') { if (c === 'KeyC') cycleSkin(); else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(c)) begin(); } });
const owned = () => SKINS.map((k, i) => i).filter((i) => CAR.has(SKINS[i][3]));
function cycleSkin() { const o = owned(); skin = o[(o.indexOf(skin) + 1) % o.length]; Hub.set('skin', skin); Hub.sound.play('click'); }
if (!CAR.has(SKINS[skin][3])) skin = 0;
// [w21] 🔥 Khó: mây như ở độ cao 600 ngay từ đầu (khoảng cách xa hơn, mây trượt/vỡ/tan sớm, mây bão sớm), ít lò xo/bóng bay, không khiên khởi đầu
let mode = Hub.get('mode', 'normal'); if (mode !== 'hard') mode = 'normal';
const dH = () => hNow() + (mode === 'hard' ? 600 : 0);
function reset() {
  s = { x: W / 2, y: H - 120, vx: 0, vy: -700, cam: 0, max: 0, clouds: [], items: [], foes: [], fly: 0, shield: CAR.has(3) && mode !== 'hard' ? 1 : 0, combo: 0, stars: 0, last: null, look: 0 };
  s.clouds.push({ x: W / 2 - 35, y: H - 60, w: 70, t: 0 });
  let y = H - 60; while (y > -H) { y -= 70; addCloud(y); }
  bestH = Hub.best(mode === 'hard' ? 'hard' : undefined) || 0; state = 'ready'; zoneIx = 0; zoneBanner = 0; P.clear(); CAR.begin();
}
const hNow = () => Math.floor(s.max / 10);
function addCloud(y) {
  const h = dH(), gap = Math.min(158, 66 + h * 0.05), r = Math.random();
  // 0 thường · 1 trượt ngang · 2 mây mờ (vỡ khi đáp) · 3 mây tan (biến mất sau 1 lần đáp)
  const t = h > 120 && r < 0.2 ? 1 : h > 280 && r < 0.34 ? 2 : h > 800 && r < 0.46 ? 3 : 0;
  const w = h > 1500 ? 56 : 66, sp = 50 + Math.min(70, h * 0.03);
  const c = { x: Math.random() * (W - w), y, w, t, v: t === 1 ? (Math.random() < 0.5 ? -sp : sp) : 0 };
  s.clouds.push(c);
  // mây mờ không thể là bậc duy nhất: thêm một mây thường gần đó
  if (t === 2) s.clouds.push({ x: (c.x + W / 2 + Math.random() * 60) % (W - 66), y: y - gap * 0.5, w: 66, t: 0, v: 0 });
  const rr = Math.random();
  if (t !== 2) {
    if (rr < (mode === 'hard' ? 0.035 : 0.07)) s.items.push({ x: c.x + c.w / 2, y: y - 14, k: 'spring', c });
    else if (rr < (mode === 'hard' ? 0.05 : CAR.has(7) ? 0.1 : 0.085) && h > 60) s.items.push({ x: c.x + c.w / 2, y: y - 40, k: 'balloon' });
    else if (rr < 0.1 && h > 200) s.items.push({ x: c.x + c.w / 2, y: y - 36, k: 'shield' });
    else if (rr < 0.45) s.items.push({ x: c.x + c.w / 2 + (Math.random() - 0.5) * 30, y: y - 34 - Math.random() * 30, k: 'star' });
  }
  if (h > 180 && Math.random() < Math.min(0.12, 0.04 + h * 0.00002)) s.foes.push({ x: Math.random() * (W - 40) + 20, y: y - 40, t: Math.random() * 6, amp: 30 + Math.min(70, h * 0.02) });
  return gap;
}
function begin() { if (state === 'ready') { state = 'run'; Hub.started(); } }
function bounce(v) { s.vy = v; }
function update(dt) {
  tg += dt; P.update(dt); zoneBanner = Math.max(0, zoneBanner - dt); if (state !== 'run') return;
  const dir = (held.has('ArrowLeft') || held.has('KeyA') ? -1 : 0) + (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) || dirTouch;
  // gia tốc ngang mượt (có quán tính nhẹ) thay vì dịch chuyển tức thì
  s.vx += (dir * 330 - s.vx) * Math.min(1, dt * 12); s.x += s.vx * dt; if (dir) s.look = dir;
  if (s.x < -15) s.x = W + 15; if (s.x > W + 15) s.x = -15;
  if (s.fly > 0) { s.fly -= dt; s.vy = -820; if (Math.random() < 0.5) P.burst(s.x, s.y + 18, '#ffffff', 1, 40, 0); }
  else s.vy += 1300 * dt;
  const oy = s.y; s.y += s.vy * dt;
  if (s.vy > 0) for (const c of s.clouds) {
    if (c.gone) continue;
    if (oy + 15 <= c.y + 2 && s.y + 15 >= c.y && s.x > c.x - 9 && s.x < c.x + c.w + 9) {
      if (c.t === 2) { c.gone = true; P.burst(c.x + c.w / 2, c.y, '#ffffff', 10, 80); Hub.sound.tone(200, 0.1, 'triangle', 0.08); CAR.add('brk'); continue; }
      s.y = c.y - 15; bounce(-720); c.sq = 1; Hub.sound.tone(380 + Math.min(12, s.combo) * 25, 0.06, 'sine', 0.1); P.burst(s.x, c.y, '#ffffff', 4, 50, 0);
      if (c !== s.last) { s.combo++; CAR.max('combo', s.combo); } s.last = c;
      if (c.t === 3) { c.fade = 1; }
      break;
    }
  }
  for (const it of s.items) {
    if (it.got) continue; if (it.c) { it.x = it.c.x + it.c.w / 2; }
    const dx = Math.abs(it.x - s.x), dy = Math.abs(it.y - s.y);
    if (it.k === 'spring' && dx < 20 && dy < 22 && s.vy > 0) { it.got = true; bounce(-1320); Hub.sound.play('bonus'); Hub.unlock('spring'); CAR.add('spring'); P.burst(it.x, it.y, '#e8536f', 8, 120, 0); }
    else if (it.k !== 'spring' && dx < 22 && dy < 24) {
      it.got = true;
      if (it.k === 'star') { s.stars++; CAR.add('star'); Hub.sound.tone(990 + (s.stars % 5) * 90, 0.05, 'sine', 0.07); P.burst(it.x, it.y, '#f2c14e', 5, 70, 0); }
      else if (it.k === 'balloon') { s.fly = 2.4; CAR.add('balloon'); Hub.sound.play('bonus'); Hub.toast(T('🎈 Bay lên!', '🎈 Up we go!'), 1200); }
      else if (it.k === 'shield') { s.shield = 1; Hub.sound.play('unlock'); }
    }
  }
  for (const f of s.foes) {
    f.t += dt; f.x = Math.max(20, Math.min(W - 20, f.x + Math.cos(f.t) * f.amp * dt));
    if (!f.dead && Math.hypot(f.x - s.x, f.y - s.y) < 26) {
      if ((s.vy > 0 && s.y < f.y) || s.fly > 0) { f.dead = true; bounce(-820); P.burst(f.x, f.y, '#5a5470', 14, 120); Hub.sound.play('boom'); Hub.unlock('stomp'); CAR.add('stomp'); }
      else if (s.shield) { s.shield = 0; f.dead = true; bounce(-600); P.burst(s.x, s.y, '#8cc4ef', 20, 140); Hub.sound.play('boom'); Hub.vibrate(40); }
      else die();
    }
  }
  for (const c of s.clouds) { if (c.t === 1) { c.x += c.v * dt; if (c.x < 0 || c.x > W - c.w) c.v *= -1; } if (c.fade) { c.fade -= dt * 1.6; if (c.fade <= 0) c.gone = true; } if (c.sq) c.sq = Math.max(0, c.sq - dt * 5); }
  const lim = s.cam + H * 0.4; if (s.y < lim) s.cam = s.y - H * 0.4;
  s.max = Math.max(s.max, Math.round(H - 120 - s.y)); const h = hNow(); CAR.max('h', h);
  if (h >= 500) Hub.unlock('h500'); if (h >= 2000) Hub.unlock('h2000');
  const zi = ZONES.reduce((a, z, i) => (h >= z[0] ? i : a), 0); if (zi > zoneIx) { zoneIx = zi; zoneBanner = 2.2; Hub.sound.play('record'); }
  let topY = Math.min(...s.clouds.map((c) => c.y)); while (topY > s.cam - 200) { topY -= addCloud(topY - 70) || 70; }
  const lo = s.cam + H + 40; s.clouds = s.clouds.filter((c) => c.y < lo && !(c.gone && c.t === 3)); s.items = s.items.filter((i) => i.y < lo && !i.got); s.foes = s.foes.filter((f) => f.y < lo && !f.dead);
  if (s.y > s.cam + H + 40) die();
}
function die() {
  if (state === 'over') return; state = 'over'; Hub.vibrate(60); const sc = hNow();
  const lines = [sc + T(' m độ cao', ' m high') + ' · ⭐ ' + s.stars].concat(CAR.end(sc / 6 + s.stars));
  if (mode === 'hard' && hNow() >= 1000) Hub.unlock('hard1000');
  Hub.gameOver({ score: sc, mode: mode === 'hard' ? 'hard' : undefined, title: T('Bông rơi khỏi mây!', 'Bông fell off the clouds!'), lines, delay: 400 });
}
function sky(ctx) {
  // pha màu giữa hai tầng trời liên tiếp theo độ cao
  const h = s.max / 10; let i = 0; while (i < ZONES.length - 1 && h >= ZONES[i + 1][0]) i++;
  const a = ZONES[i], b = ZONES[Math.min(i + 1, ZONES.length - 1)], k = b === a ? 0 : Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]) * 2 - 1));
  const mix = (p, q) => { const P1 = parseInt(p.slice(1), 16), Q = parseInt(q.slice(1), 16), m = (sh) => Math.round(((P1 >> sh) & 255) * (1 - k) + ((Q >> sh) & 255) * k); return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')'; };
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix(a[3], b[3])); g.addColorStop(1, mix(a[4], b[4])); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const night = i >= 2;
  if (night) { for (let j = 0; j < 46; j++) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(tg * 1.5 + j)); ctx.fillStyle = '#fff'; ctx.fillRect((j * 97) % W, ((j * 131 - s.cam * 0.05) % H + H) % H, 2, 2); } ctx.globalAlpha = 1; }
  // núi/xa: lớp thị sai
  if (i === 0) { ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let j = 0; j < 5; j++) { const yy = ((j * 170 - s.cam * 0.25) % (H + 120) + H + 120) % (H + 120) - 60, xx = (j * 83) % W; ctx.beginPath(); ctx.arc(xx, yy, 26, 0, 7); ctx.arc(xx + 30, yy - 8, 32, 0, 7); ctx.arc(xx + 62, yy, 24, 0, 7); ctx.fill(); } }
  if (i === 4) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(290, 110 + ((-s.cam * 0.02) % 40), 26, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.arc(282, 104 + ((-s.cam * 0.02) % 40), 6, 0, 7); ctx.arc(300, 120 + ((-s.cam * 0.02) % 40), 4, 0, 7); ctx.fill(); }
  return night;
}
function cloud(ctx, c) {
  const a = c.fade != null ? Math.max(0, c.fade) : 1, sq = (c.sq || 0) * 3;
  ctx.globalAlpha = a * (c.t === 2 ? 0.55 : 1);
  ctx.fillStyle = c.t === 1 ? '#e2eeff' : c.t === 3 ? '#fff3c4' : '#ffffff';
  const x = c.x, y = c.y + sq, s2 = c.w / 66;
  ctx.fillStyle = 'rgba(53,45,92,.10)'; ctx.beginPath(); ctx.ellipse(x + c.w / 2, y + 17, c.w / 2 - 4, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = c.t === 1 ? '#e2eeff' : c.t === 3 ? '#fff3c4' : '#ffffff';
  ctx.beginPath(); ctx.arc(x + 14 * s2, y + 5, 11, 0, 7); ctx.arc(x + 33 * s2, y - 1, 16, 0, 7); ctx.arc(x + 52 * s2, y + 5, 11, 0, 7); ctx.roundRect(x + 4, y + 2, c.w - 8, 14, 7); ctx.fill();
  ctx.fillStyle = c.t === 1 ? 'rgba(74,143,224,.14)' : c.t === 3 ? 'rgba(242,156,60,.16)' : 'rgba(120,140,200,.16)'; ctx.beginPath(); ctx.roundRect(x + 6, y + 9, c.w - 12, 7, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(x + 30 * s2, y - 8, 7, 3, -0.3, 0, 7); ctx.fill();
  if (c.t === 1) { ctx.fillStyle = 'rgba(74,143,224,.5)'; ctx.beginPath(); ctx.moveTo(x + 6, y + 9); ctx.lineTo(x + 12, y + 5); ctx.lineTo(x + 12, y + 13); ctx.moveTo(x + c.w - 6, y + 9); ctx.lineTo(x + c.w - 12, y + 5); ctx.lineTo(x + c.w - 12, y + 13); ctx.fill(); }
  if (c.t === 2) { ctx.strokeStyle = 'rgba(53,45,92,.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 30, y - 10); ctx.lineTo(x + 36, y + 3); ctx.lineTo(x + 29, y + 15); ctx.stroke(); }
  if (c.t === 3) { ctx.fillStyle = 'rgba(242,156,60,.55)'; for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(x + 20 + j * 13, y + 9, 2, 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
function item(ctx, it) {
  if (it.k === 'spring') { ctx.strokeStyle = '#9aa0b5'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(it.x - 6, it.y + 5 + i * 3); ctx.lineTo(it.x + 6, it.y + 7 + i * 3); } ctx.stroke(); panel(ctx, it.x - 9, it.y - 1, 18, 6, 3, '#e8536f'); return; }
  const bob = Math.sin(tg * 3 + it.x) * 3;
  if (it.k === 'star') { ctx.save(); ctx.translate(it.x, it.y + bob); ctx.rotate(Math.sin(tg * 2 + it.y) * 0.3); ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = '#d89a1c'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.8 : 8.5, a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  else if (it.k === 'balloon') { ctx.strokeStyle = 'rgba(53,45,92,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(it.x, it.y + bob + 12); ctx.quadraticCurveTo(it.x + 4, it.y + bob + 20, it.x, it.y + bob + 28); ctx.stroke(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.ellipse(it.x, it.y + bob, 10, 13, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(it.x - 4, it.y + bob - 5, 3, 4, -0.5, 0, 7); ctx.fill(); }
  else if (it.k === 'shield') { ctx.strokeStyle = '#4a8fe0'; ctx.fillStyle = 'rgba(140,196,239,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(it.x, it.y + bob, 11, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#4a8fe0'; ctx.beginPath(); ctx.moveTo(it.x, it.y + bob - 6); ctx.lineTo(it.x + 5, it.y + bob - 3); ctx.lineTo(it.x + 4, it.y + bob + 3); ctx.lineTo(it.x, it.y + bob + 6); ctx.lineTo(it.x - 4, it.y + bob + 3); ctx.lineTo(it.x - 5, it.y + bob - 3); ctx.fill(); }
}
function render() {
  const ctx = C.ctx, night = sky(ctx);
  ctx.save(); ctx.translate(0, -s.cam);
  for (const c of s.clouds) if (!c.gone) cloud(ctx, c);
  for (const it of s.items) if (!it.got) item(ctx, it);
  for (const f of s.foes) { const fl = Math.sin(tg * 9 + f.x) > 0.6; ctx.fillStyle = '#5a5470'; ctx.beginPath(); ctx.arc(f.x - 8, f.y, 11, 0, 7); ctx.arc(f.x + 6, f.y - 4, 13, 0, 7); ctx.arc(f.x + 16, f.y + 2, 9, 0, 7); ctx.fill(); ctx.fillStyle = fl ? '#fff6c0' : '#fde3a0'; ctx.beginPath(); ctx.moveTo(f.x, f.y + 8); ctx.lineTo(f.x - 5, f.y + 20); ctx.lineTo(f.x + 3, f.y + 16); ctx.lineTo(f.x - 1, f.y + 26); ctx.lineTo(f.x + 8, f.y + 12); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(f.x - 6, f.y - 4, 4, 4); ctx.fillRect(f.x + 4, f.y - 4, 4, 4); ctx.fillStyle = '#352d5c'; ctx.fillRect(f.x - 5, f.y - 3, 2, 2); ctx.fillRect(f.x + 5, f.y - 3, 2, 2); }
  if (s.fly > 0) { ctx.strokeStyle = 'rgba(53,45,92,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s.x, s.y - 14); ctx.lineTo(s.x + 2, s.y - 34); ctx.stroke(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.ellipse(s.x + 2, s.y - 46, 11, 14, 0, 0, 7); ctx.fill(); }
  bong(ctx, s.x, s.y, 15, { sq: s.vy < -500 ? -0.12 : s.vy > 300 ? 0.08 : 0, c: SKINS[skin][2], look: s.look });
  if (s.shield) { ctx.strokeStyle = 'rgba(74,143,224,' + (0.5 + Math.sin(tg * 6) * 0.2) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(s.x, s.y - 2, 22, 0, 7); ctx.stroke(); }
  ctx.restore(); P.draw(ctx);
  const ink = night ? '#fff' : '#352d5c';
  text(ctx, hNow() + ' m', 14, 30, 22, ink, 'left', 900);
  text(ctx, '⭐ ' + s.stars, 14, 50, 13, ink, 'left', 800);
  if (s.combo >= 5 && state === 'run') text(ctx, '×' + s.combo, W - 14, 30, 16, '#f29c3c', 'right', 900);
  const best = bestH; if (best && state === 'run' && best > hNow()) { const by = H - 120 - best * 10 - s.cam; if (by > 0 && by < H) { ctx.strokeStyle = 'rgba(232,83,111,.6)'; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(0, by); ctx.lineTo(W, by); ctx.stroke(); ctx.setLineDash([]); text(ctx, T('Kỷ lục ', 'Best ') + best + ' m', W / 2, by - 5, 10, '#e8536f', 'center', 800); } }
  if (zoneBanner > 0) { const z = ZONES[zoneIx]; ctx.globalAlpha = Math.min(1, zoneBanner * 2); panel(ctx, W / 2 - 110, 70, 220, 44, 22, 'rgba(53,45,92,.75)'); text(ctx, T(z[1], z[2]), W / 2, 92, 16, '#fff', 'center', 900); text(ctx, z[0] + ' m', W / 2, 107, 10, '#fde3a0', 'center', 800); ctx.globalAlpha = 1; }
  if (state === 'ready') {
    prompt(ctx, W, H, T('Nghiêng trái / phải', 'Steer left / right'), Hub.isTouch ? T('Giữ nửa trái hoặc phải màn hình', 'Hold the left or right half') : T('Phím ← → hoặc A D', 'Arrow keys or A D'));
    CAR.draw(ctx, W / 2, H / 2 + 60, 290);
    const o = owned(); panel(ctx, W / 2 - 110, H / 2 - 130, 220, 70, 16, 'rgba(255,255,255,.94)'); bong(ctx, W / 2 - 70, H / 2 - 95, 17, { c: SKINS[skin][2] });
    text(ctx, T(SKINS[skin][0], SKINS[skin][1]), W / 2 - 40, H / 2 - 98, 13, '#352d5c', 'left', 900);
    text(ctx, o.length > 1 ? (Hub.isTouch ? T('Chạm Bông để đổi', 'Tap Puff to change') : T('Phím C hoặc chạm để đổi', 'Press C or tap to change')) : o.length + '/' + SKINS.length + T(' trang phục', ' outfits'), W / 2 - 40, H / 2 - 80, 10, '#655e85', 'left', 700);
  }
}
pointer(C.cv, W, H, {
  down(x, y) { if (state === 'ready' && y > H / 2 - 130 && y < H / 2 - 60 && Math.abs(x - W / 2) < 110) { if (owned().length > 1) cycleSkin(); return; } begin(); dirTouch = x < W / 2 ? -1 : 1; },
  move(x, y, d) { if (d) dirTouch = x < W / 2 ? -1 : 1; }, up() { dirTouch = 0; }
});
Hub.on('restart', reset);
seg([['normal', 'Thường', 'Normal'], ['hard', '🔥 Khó', '🔥 Hard']], mode, (m) => { if (state === 'run') return; mode = m; Hub.set('mode', m); reset(); });
reset(); Hub.loop(update, render, 120).start();
window.__t = { get s() { return s; }, get state() { return state; }, begin, CAR };
