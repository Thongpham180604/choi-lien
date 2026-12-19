// Móc Kho Báu – chiếc móc đung đưa dưới thuyền Bông. Chạm để thả móc, kéo vàng, đá quý và túi bí ẩn lên trước khi hết giờ. Đạt đủ chỉ tiêu để qua màn!
import { arcade, Hub, T, text, panel, rand, pick, bong } from './arcade.js';
const W = 360, H = 600, OX = W / 2, OY = 118, TIME = 60;
const KIND = {
  g1: { r: 13, v: 50, w: 1.6, c: '#f2c14e' }, g2: { r: 22, v: 150, w: 3.4, c: '#f2c14e' }, g3: { r: 34, v: 500, w: 7, c: '#f2c14e' },
  r1: { r: 15, v: 11, w: 3.6, c: '#9aa0b5' }, r2: { r: 26, v: 20, w: 7.5, c: '#8b86a3' }, dia: { r: 10, v: 600, w: 1.1, c: '#5ad8d0' },
  bag: { r: 15, v: 0, w: 1.5, c: '#b98a5a' }, tnt: { r: 15, v: 1, w: 1.2, c: '#e8536f' }, mole: { r: 13, v: 25, w: 1.4, c: '#8a6a55' }, moled: { r: 13, v: 650, w: 1.6, c: '#8a6a55' },
};
// cửa hàng giữa các màn: [id, biểu tượng, vi, en, mô tả vi, mô tả en, giá gốc]
const STORE = [['dyn', '🧨', 'Thuốc nổ', 'Dynamite', 'Chạm khi đang kéo để phá vật nặng', 'Tap while reeling to blast junk', 60], ['pot', '🧪', 'Thuốc khỏe', 'Strength tonic', 'Kéo nhanh gấp rưỡi màn sau', 'Reel 1.5× faster next level', 150], ['clover', '🍀', 'Cỏ bốn lá', 'Four-leaf clover', 'Túi bí ẩn hời hơn màn sau', 'Better mystery bags next level', 90], ['polish', '✨', 'Đánh bóng', 'Gem polish', 'Kim cương giá ×1.5 màn sau', 'Diamonds worth ×1.5 next level', 120], ['book', '📖', 'Sách đá', 'Rock guide', 'Đá giá ×4 màn sau', 'Rocks worth ×4 next level', 40]];
const target = (lv) => 650 + lv * 550 + lv * lv * 70;
function makeLevel(lv, gems = 0) { const items = [], tries = 400, place = (k) => { for (let t = 0; t < tries; t++) { const r = KIND[k].r, x = rand(r + 6, W - r - 6), y = rand(205 + r, H - r - 14); if (items.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 8)) { items.push({ k, x, y, r, rot: rand(0, 6) }); return; } } };
  const n = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  for (let i = 0; i < n(1, 2) + (lv > 2 ? 1 : 0); i++) place('g3'); for (let i = 0; i < n(3, 5); i++) place('g2'); for (let i = 0; i < n(4, 7); i++) place('g1');
  for (let i = 0; i < n(3, 5) + Math.min(4, lv); i++) place(Math.random() < 0.5 ? 'r1' : 'r2'); for (let i = 0; i < Math.min(6, Math.floor(lv / 2) + 1 + gems); i++) place('dia'); for (let i = 0; i < n(1, 3); i++) place('bag'); if (lv >= 2) for (let i = 0; i < n(1, 2); i++) place('tnt');
  if (lv >= 2) for (let i = 0; i < Math.min(4, lv - 1); i++) { const y = rand(260, H - 40), k = Math.random() < 0.45 ? 'moled' : 'mole'; items.push({ k, x: rand(30, W - 30), y, r: 13, rot: 0, vx: (Math.random() < 0.5 ? -1 : 1) * rand(28, 40 + lv * 3), mob: true }); }
  return items; }
function drawItem(ctx, o, t) { const K = KIND[o.k], x = o.x, y = o.y, r = o.r;
  if (o.k[0] === 'g') { ctx.fillStyle = '#c99a2e'; ctx.beginPath(); ctx.ellipse(x, y + 2, r, r * 0.82, o.rot * 0.2, 0, 7); ctx.fill(); ctx.fillStyle = K.c; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, o.rot * 0.2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.3, r * 0.25, r * 0.15, -0.5, 0, 7); ctx.fill(); }
  else if (o.k[0] === 'r') { ctx.fillStyle = K.c; ctx.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + o.rot, rr = r * (0.82 + ((k * 37) % 5) / 25); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85); } ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 0, 7); ctx.fill(); }
  else if (o.k === 'dia') { ctx.fillStyle = K.c; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y - r * 0.2); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y - r * 0.2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + o.rot); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, 2.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  else if (o.k === 'bag') { ctx.fillStyle = K.c; ctx.beginPath(); ctx.ellipse(x, y + 3, r, r * 0.85, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a6440'; ctx.fillRect(x - 5, y - r * 0.9, 10, 6); text(ctx, '?', x, y + 8, 15, '#fff', 'center', 900); }
  else if (o.k === 'tnt') { ctx.fillStyle = K.c; ctx.beginPath(); ctx.roundRect(x - r * 0.8, y - r, r * 1.6, r * 2, 5); ctx.fill(); text(ctx, 'TNT', x, y + 4, 9, '#fff', 'center', 900); }
  else { const f = (o.vx || 1) < 0 ? -1 : 1, st = Math.sin(t * 12 + o.x) * 2; ctx.save(); ctx.translate(x, y); ctx.scale(f, 1); ctx.fillStyle = '#6e5242'; ctx.fillRect(-8, 7 + st * 0.5, 4, 5); ctx.fillRect(4, 7 - st * 0.5, 4, 5); ctx.fillStyle = K.c; ctx.beginPath(); ctx.ellipse(0, 0, 14, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(14, 1, 3.5, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(8, -3, 1.8, 0, 7); ctx.fill(); ctx.fillStyle = '#c8a890'; ctx.beginPath(); ctx.ellipse(-2, 2, 7, 5, 0, 0, 7); ctx.fill();
    if (o.k === 'moled') { ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(5, -10); ctx.lineTo(-2, -4); ctx.lineTo(-9, -10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -12, 1.5, 0, 7); ctx.fill(); } ctx.restore(); } }
arcade({
  W, H,
  perks: [['str', '💪', 'Tay khỏe', 'Strong arms', '+10% tốc độ kéo', '+10% reel speed', 5, 60], ['time', '⏱', 'Thêm giờ', 'Extra time', '+5 giây mỗi màn', '+5 s per level', 4, 80], ['luck', '🍀', 'May mắn', 'Lucky', 'Túi bí ẩn giá trị hơn', 'Better mystery bags', 3, 70], ['gem', '💎', 'Mạch kim cương', 'Diamond vein', 'Thêm kim cương mỗi màn', 'More diamonds per level', 3, 90]],
  coins: (score) => score / 120,
  sub: () => T('Chạm (hoặc Space / ↓) để thả móc', 'Tap (or Space / ↓) to drop the hook'),
  init: (mode, api) => ({ dyn: 0, boost: {}, store: null, lv: 0, money: 0, items: makeLevel(0, api.perk('gem')), time: TIME + api.perk('time') * 5, extraT: api.perk('time') * 5, luck: api.perk('luck'), ang: 0, sw: 1, state: 'swing', len: 30, got: null, msg: null, bonus: 0, strength: 1 + api.perk('str') * 0.1, pause: 0, dia: 0, nextT: 0 }),
  down(x, y, g, api) { if (g.store) return storeTap(g, x, y, api); if (g.state === 'back' && g.got && !g.got.frag && g.dyn > 0 && y < H - 60) return blast(g, api); if (g.dyn > 0 && g.state === 'back' && g.got && x > W - 70 && y > H - 60) return blast(g, api); drop(g); },
  key(c, g, api) { if (g.store) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (i >= 0) buyItem(g, i, api); if (c === 'Enter' || c === 'Space') closeStore(g, api); return; } if ((c === 'ArrowUp' || c === 'KeyW' || c === 'KeyX') && g.state === 'back' && g.got && g.dyn > 0) return blast(g, api); if (c === 'Space' || c === 'ArrowDown' || c === 'KeyS') { if (g.state === 'back' && g.got && g.dyn > 0 && !g.got.frag) return blast(g, api); drop(g); } },
  update(dt, g, api) {
    if (g.store) return; if (g.pause > 0) { g.pause -= dt; if (g.pause <= 0) openStore(g, api); return; }
    for (const o of g.items) if (o.mob) { o.x += o.vx * dt; if (o.x < 20 || o.x > W - 20) { o.vx *= -1; o.x = Math.max(20, Math.min(W - 20, o.x)); } }
    g.time -= dt; if (g.time <= 0) { g.time = 0; if (g.money >= target(g.lv)) { g.pause = 2.2; g.msg = [T('Đạt chỉ tiêu! Màn ', 'Target reached! Level ') + (g.lv + 2), '#3fb47a']; Hub.sound.play('win'); if (g.lv + 1 >= 5) Hub.unlock('lv5'); return; } return over(g, api); }
    const pullSp = (o) => 260 * g.strength * (g.boost.pot ? 1.5 : 1) / (o ? KIND[o.k].w : 0.6);
    if (g.state === 'swing') { g.ang += g.sw * dt * (1.35 + Math.min(0.6, g.lv * 0.06)); if (Math.abs(g.ang) > 1.25) { g.ang = Math.sign(g.ang) * 1.25; g.sw *= -1; } }
    else if (g.state === 'out') { g.len += 420 * dt; const hx = OX + Math.sin(g.ang) * g.len, hy = OY + Math.cos(g.ang) * g.len;
      if (hx < 0 || hx > W || hy > H) g.state = 'back';
      for (const o of g.items) if (Math.hypot(o.x - hx, o.y - hy) < o.r + 6) { g.items.splice(g.items.indexOf(o), 1);
        if (o.k === 'tnt') { Hub.sound.play('boom'); api.shake(8); api.P.burst(o.x, o.y, '#f29c3c', 30, 200, 100); g.items = g.items.filter((q) => { const hit = Math.hypot(q.x - o.x, q.y - o.y) < 80; if (hit) api.P.burst(q.x, q.y, '#9aa0b5', 6, 120, 200); return !hit; }); g.got = { k: 'r1', r: 8, x: hx, y: hy, frag: true }; }
        else { g.got = o; Hub.sound.tone(200, 0.06, 'square', 0.06); } g.state = 'back'; break; } }
    else if (g.state === 'back') { g.len -= pullSp(g.got) * dt; if (g.got) { g.got.x = OX + Math.sin(g.ang) * (g.len + g.got.r); g.got.y = OY + Math.cos(g.ang) * (g.len + g.got.r); }
      if (g.len <= 30) { g.len = 30; g.state = 'swing'; if (g.got) cash(g, g.got, api); g.got = null; } }
    if (!g.items.some((o) => o.k !== 'tnt' && o.k[0] !== 'r') && g.state === 'swing' && g.time > 0) g.time = Math.min(g.time, 0.01);
  },
  draw(ctx, g, api) {
    const sky = ctx.createLinearGradient(0, 0, 0, 170); sky.addColorStop(0, '#bfe6ff'); sky.addColorStop(1, '#e6f5ff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 170);
    const soil = ctx.createLinearGradient(0, 170, 0, H); soil.addColorStop(0, '#a8774f'); soil.addColorStop(1, '#5d3f2a'); ctx.fillStyle = soil; ctx.fillRect(0, 170, W, H - 170);
    ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc((i * 97) % W, 190 + (i * 53) % (H - 200), 3 + (i % 4), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#8bd096'; ctx.fillRect(0, 160, W, 12);
    // trạm tời
    panel(ctx, OX - 46, 92, 92, 26, 8, '#7b68c8'); ctx.fillStyle = '#5a48a6'; ctx.beginPath(); ctx.arc(OX, 112, 12, 0, 7); ctx.fill();
    bong(ctx, OX + 64, 100, 16, { look: -1, sq: g.state === 'back' ? Math.sin(api.t * 20) * 0.08 : 0 });
    for (const o of g.items) drawItem(ctx, o, api.t);
    const hx = OX + Math.sin(g.ang) * g.len, hy = OY + Math.cos(g.ang) * g.len;
    ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(OX, OY - 6); ctx.lineTo(hx, hy); ctx.stroke();
    if (g.got && !g.got.frag) drawItem(ctx, g.got, api.t); else if (g.got) { ctx.fillStyle = '#8b86a3'; ctx.beginPath(); ctx.arc(g.got.x, g.got.y, 7, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-g.ang); ctx.strokeStyle = '#655e85'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 8); ctx.quadraticCurveTo(-10, -2, 0, -2); ctx.quadraticCurveTo(10, -2, 10, 8); ctx.stroke(); ctx.restore();
    // HUD
    panel(ctx, 8, 8, 160, 60, 12, 'rgba(255,255,255,.9)'); text(ctx, '💰 ' + g.money, 18, 32, 17, '#352d5c', 'left', 900); text(ctx, T('Chỉ tiêu: ', 'Target: ') + target(g.lv), 18, 54, 12, g.money >= target(g.lv) ? '#3fb47a' : '#655e85', 'left', 800);
    panel(ctx, W - 108, 8, 100, 60, 12, 'rgba(255,255,255,.9)'); text(ctx, '⏱ ' + Math.ceil(g.time), W - 58, 32, 17, g.time < 10 ? '#e8536f' : '#352d5c', 'center', 900); text(ctx, T('Màn ', 'Level ') + (g.lv + 1), W - 58, 54, 12, '#655e85', 'center', 800);
    if (g.dyn > 0) { panel(ctx, W - 66, H - 50, 58, 40, 12, 'rgba(255,255,255,.88)'); text(ctx, '🧨', W - 50, H - 22, 18, '#000', 'center', 400); text(ctx, '×' + g.dyn, W - 26, H - 23, 14, '#c23655', 'center', 900); if (g.state === 'back' && g.got && !g.got.frag && KIND[g.got.k].v < 30) text(ctx, T('Chạm để nổ!', 'Tap to blast!'), W - 37, H - 56, 11, '#fff', 'center', 900); }
    if (g.store) drawStore(ctx, g);
    if (g.msg && g.pause > 0) { panel(ctx, 30, 250, W - 60, 70, 16, 'rgba(255,255,255,.95)'); text(ctx, g.msg[0], W / 2, 292, 18, g.msg[1], 'center', 900); }
  }
});
function drop(g) { if (g.state === 'swing' && g.pause <= 0) { g.state = 'out'; Hub.sound.play('click'); } }
function cash(g, o, api) { let v = KIND[o.k].v, label = '';
  if (o.k === 'bag') { const r = Math.random(); if (r < 0.15) { g.strength = Math.min(2.2, g.strength + 0.4); label = T('💪 Khỏe hơn!', '💪 Stronger!'); v = 0; } else if (r < 0.3) { g.time += 10; label = T('⏱ +10 giây', '⏱ +10 s'); v = 0; } else v = Math.floor(rand(30 + g.luck * 60, 700 + g.luck * 250) * (g.boost.clover ? 1.6 : 1)); }
  if (o.k === 'mole' || o.k === 'moled') v = KIND[o.k].v; if (o.k[0] === 'r' && g.boost.book) v *= 4; if ((o.k === 'dia' || o.k === 'moled') && g.boost.polish) v = Math.round(v * 1.5); if (o.frag) v = 2; if (o.k === 'dia') { g.dia++; if (g.dia >= 5) Hub.unlock('dia'); }
  g.money += v; if (v) api.P.text(OX - 40, 70, '+' + v, '#3fb47a'); if (label) Hub.toast(label);
  Hub.sound.play(v >= 300 ? 'record' : v >= 50 ? 'bonus' : 'click'); if (o.k === 'g3') Hub.unlock('big'); }
function nextLevel(g, api) { g.lv++; g.items = makeLevel(g.lv, api.perk('gem')); g.time = TIME + g.extraT; g.state = 'swing'; g.len = 30; g.got = null; g.msg = null; }
function over(g, api) { if (g.money >= 10000) Hub.unlock('rich'); api.end(g.money, { title: T('Chưa đạt chỉ tiêu!', 'Target missed!'), lines: [T('Tới màn ', 'Reached level ') + (g.lv + 1), T('Chỉ tiêu: ', 'Target: ') + target(g.lv)], format: (v) => '💰 ' + v }); }

function openStore(g, api) { const pool = STORE.slice(); const pickN = []; while (pickN.length < 3) pickN.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const k = 1 + g.lv * 0.55; g.store = pickN.map((it) => ({ it, price: Math.round(it[6] * k * rand(0.8, 1.25) / 5) * 5, sold: false })); g.boost = {}; Hub.sound.play('open'); }
function buyItem(g, i, api) { const o = g.store && g.store[i]; if (!o || o.sold) return; if (g.money < o.price) { Hub.sound.play('error'); Hub.toast(T('Không đủ tiền', 'Not enough money')); return; }
  g.money -= o.price; o.sold = true; const id = o.it[0]; if (id === 'dyn') g.dyn++; else g.boost[id] = 1; Hub.sound.play('bonus'); api.P.burst(W / 2, 220 + i * 86, '#f2c14e', 12, 140, 120); }
function closeStore(g, api) { g.store = null; Hub.sound.play('click'); nextLevel(g, api); }
function storeTap(g, x, y, api) { if (y > H - 104 && y < H - 56 && Math.abs(x - W / 2) < 90) return closeStore(g, api); const i = Math.floor((y - 186) / 86); if (i >= 0 && i < 3 && y - 186 - i * 86 < 76 && x > 24 && x < W - 24) buyItem(g, i, api); }
function drawStore(ctx, g) { ctx.fillStyle = 'rgba(36,28,72,.72)'; ctx.fillRect(0, 0, W, H); panel(ctx, 14, 110, W - 28, H - 140, 20, '#fcf8f5');
  const hg = ctx.createLinearGradient(14, 0, W - 14, 0); hg.addColorStop(0, '#f2c14e'); hg.addColorStop(1, '#f29c3c'); ctx.save(); ctx.beginPath(); ctx.roundRect(14, 110, W - 28, 60, [20, 20, 0, 0]); ctx.fillStyle = hg; ctx.fill(); ctx.restore();
  text(ctx, T('Tiệm tạp hóa', 'Trading post'), 32, 138, 18, '#352d5c', 'left', 900); text(ctx, T('Chuẩn bị cho màn ', 'Get ready for level ') + (g.lv + 2), 32, 158, 11.5, '#5a4520', 'left', 800); text(ctx, '💰 ' + g.money, W - 32, 146, 16, '#352d5c', 'right', 900);
  g.store.forEach((o, i) => { const y = 186 + i * 86, ok = !o.sold && g.money >= o.price; panel(ctx, 26, y, W - 52, 76, 14, '#fff'); ctx.globalAlpha = o.sold ? 0.45 : 1;
    ctx.fillStyle = '#f6efe2'; ctx.beginPath(); ctx.arc(58, y + 38, 22, 0, 7); ctx.fill(); text(ctx, o.it[1], 58, y + 47, 24, '#000', 'center', 400); text(ctx, T(o.it[2], o.it[3]), 90, y + 32, 15, '#352d5c', 'left', 900); text(ctx, T(o.it[4], o.it[5]), 90, y + 52, 10.5, '#655e85', 'left', 700);
    panel(ctx, W - 108, y + 12, 72, 22, 11, o.sold ? '#e3dcef' : ok ? '#3fb47a' : '#c9c3dd'); text(ctx, o.sold ? T('Đã mua', 'Bought') : '💰 ' + o.price, W - 72, y + 27, 11.5, o.sold ? '#8a83a8' : '#fff', 'center', 900); ctx.globalAlpha = 1; });
  text(ctx, T('Mua bằng tiền của ván – tiền còn lại mới tính điểm', 'Paid from your run money – what is left is your score'), W / 2, H - 116, 10, '#8a83a8', 'center', 700);
  panel(ctx, W / 2 - 90, H - 104, 180, 46, 23, '#6c58bf'); text(ctx, T('Màn tiếp ▶', 'Next level ▶'), W / 2, H - 75, 16, '#fff', 'center', 900); }
function blast(g, api) { if (!g.got || g.got.frag || g.dyn <= 0) return; g.dyn--; api.P.burst(g.got.x, g.got.y, '#f29c3c', 26, 200, 80); api.shake(6); Hub.sound.play('boom'); g.got = null; }
