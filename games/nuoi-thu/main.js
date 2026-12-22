// Mây Cưng – nuôi một bé mây: cho ăn, tắm, ru ngủ, chơi trò bắt sao kiếm xu; bé lớn dần theo cấp (trứng → bé → thiếu niên → trưởng thành), mua mũ, hình nền, đồ ăn. Chỉ số giảm theo thời gian thực (cả khi bạn vắng mặt) nhưng bé không bao giờ bỏ đi.
import { idle, Hub, T, text, panel, irand, pick, clamp } from './idle.js';
const W = 360, H = 600;
const FOOD = [['🍎', 'Táo', 'Apple', 5, 15, 0, 1], ['🍙', 'Cơm nắm', 'Rice ball', 12, 30, 0, 1], ['🍓', 'Dâu', 'Strawberry', 15, 18, 8, 3], ['🍰', 'Bánh ngọt', 'Cake', 30, 35, 15, 5], ['🍜', 'Mì', 'Noodles', 25, 50, 0, 8], ['🍦', 'Kem', 'Ice cream', 40, 25, 30, 12], ['🍱', 'Cơm hộp', 'Bento', 60, 80, 10, 16]]; // [emoji, vi, en, giá, no, vui, cấp]
const HAT = [['', 'Không', 'None', 0, 1], ['🎀', 'Nơ hồng', 'Pink bow', 60, 2], ['🌸', 'Hoa anh đào', 'Blossom', 90, 3], ['🧢', 'Mũ lưỡi trai', 'Cap', 120, 5], ['🎩', 'Mũ chóp', 'Top hat', 200, 7], ['👑', 'Vương miện', 'Crown', 400, 10], ['🎓', 'Mũ tốt nghiệp', 'Grad cap', 300, 12], ['⛑️', 'Mũ cứu hộ', 'Helmet', 250, 9], ['🌻', 'Hướng dương', 'Sunflower', 150, 4], ['🍄', 'Mũ nấm', 'Mushroom', 180, 6], ['🎃', 'Bí ngô', 'Pumpkin', 350, 14], ['⭐', 'Ngôi sao', 'Star', 600, 18]];
const BG = [['#fdf1e4', '#fde8ef', 'Phòng hồng', 'Pink room', 0, 1], ['#dff2ff', '#e9f7e1', 'Đồng cỏ', 'Meadow', 150, 3], ['#2b2148', '#4a3b70', 'Bầu trời đêm', 'Night sky', 250, 6], ['#ffe9b8', '#ffd0a8', 'Bãi biển', 'Beach', 300, 9], ['#e6f0ff', '#ffffff', 'Xứ tuyết', 'Snowland', 400, 12], ['#ffd6e5', '#c9b8ff', 'Kẹo bông', 'Cotton candy', 700, 16]];
const COL = ['#ffffff', '#ffe3ef', '#e3f1ff', '#fff6cf', '#e6ffe9', '#efe3ff'];
const STAGE = [[1, 'Trứng mây', 'Cloud egg'], [3, 'Bé mây', 'Baby cloud'], [10, 'Mây thiếu niên', 'Teen cloud'], [20, 'Mây trưởng thành', 'Grown cloud'], [35, 'Mây cầu vồng', 'Rainbow cloud']];
const xpNeed = (lv) => Math.round(20 * Math.pow(lv, 1.35));
const DEC = { food: 7, fun: 9, clean: 4, sleep: 5 }; // mỗi giờ
const stageOf = (lv) => { let s = 0; STAGE.forEach((q, i) => { if (lv >= q[0]) s = i; }); return s; };
const mood = (st) => (st.food + st.fun + st.clean + st.sleep) / 4;
function addXp(st, n, api) { st.xp += n; while (st.xp >= xpNeed(st.lv)) { st.xp -= xpNeed(st.lv); const s0 = stageOf(st.lv); st.lv++; api.toast(T('Bé lên cấp ', 'Level ') + st.lv + '! 💖'); Hub.sound.play('record'); if (stageOf(st.lv) > s0) { api.toast(T('Bé đã lớn thành ', 'Grew into a ') + T(STAGE[stageOf(st.lv)][1], STAGE[stageOf(st.lv)][2]) + ' ✨'); } if (st.lv >= 10) Hub.unlock('lv10'); if (st.lv >= 20) Hub.unlock('lv20'); } }
idle({
  W, H, wide: { top: 108, bot: 50 }, version: 1, offlineMax: 48 * 3600,
  init: () => ({ name: 0, food: 80, fun: 80, clean: 80, sleep: 80, asleep: 0, coins: 30, lv: 1, xp: 0, inv: [3, 1, 0, 0, 0, 0, 0], hats: [0], hat: 0, bgs: [0], bg: 0, col: 0, day: '', streak: 0, best: 0, games: 0, care: 0 }),
  tick(st, dt) { const h = dt / 3600; for (const k of ['food', 'fun', 'clean']) st[k] = Math.max(0, st[k] - DEC[k] * h * (st.asleep ? 0.4 : 1)); st.sleep = clamp(st.sleep + (st.asleep ? 25 : -DEC.sleep) * h, 0, 100); if (st.asleep && st.sleep >= 100) st.asleep = 0; },
  score: (st) => st.lv * 1000 + st.best,
  offlineMsg: (st, secs) => T('Bé đã chờ bạn ', 'Your cloud waited ') + Math.round(secs / 3600 * 10) / 10 + T(' giờ', ' hours') + (mood(st) < 40 ? T('\nBé hơi buồn, chăm bé nhé 🥺', '\nIt feels a bit sad – give it some care 🥺') : T('\nBé vẫn vui vẻ 😊', '\nIt is still happy 😊')),
  click(id, st, ui, api) {
    if (id.startsWith('tab')) { ui.tab = +id.slice(3); Hub.sound.play('click'); return; }
    if (st.asleep && !['wake', 'tab0', 'tab1', 'tab2'].includes(id) && !id.startsWith('buy') && !id.startsWith('hat') && !id.startsWith('bg') && !id.startsWith('col')) { api.toast(T('Bé đang ngủ… 💤', 'Shh, sleeping… 💤')); return; }
    if (id === 'wake') { st.asleep = 0; Hub.sound.play('click'); return; }
    if (id === 'sleep') { if (st.sleep > 85) { api.toast(T('Bé chưa buồn ngủ', 'Not sleepy yet')); return; } st.asleep = 1; addXp(st, 2, api); Hub.sound.play('pop'); return; }
    if (id === 'bath') { ui.bath = !ui.bath; ui.feed = false; return; }
    if (id === 'feedm') { ui.feed = !ui.feed; ui.bath = false; return; }
    if (id.startsWith('eat')) { const i = +id.slice(3), f = FOOD[i]; if (!st.inv[i]) return Hub.sound.play('error'); if (st.food >= 98) { api.toast(T('Bé no rồi!', 'Already full!')); return; } st.inv[i]--; st.food = Math.min(100, st.food + f[4]); st.fun = Math.min(100, st.fun + f[5]); ui.chew = 0.8; addXp(st, 3 + Math.round(f[4] / 10), api); st.care++; Hub.sound.play('coin'); api.P.burst(W / 2, 300, '#f6a6c5', 8); return; }
    if (id === 'play') { ui.game = { t: 25, x: W / 2, items: [], sc: 0, sp: 0 }; ui.bath = ui.feed = false; Hub.sound.play('level'); return; }
    if (id.startsWith('buyf')) { const i = +id.slice(4), f = FOOD[i]; if (f[6] > st.lv || st.coins < f[3]) return Hub.sound.play('error'); st.coins -= f[3]; st.inv[i]++; Hub.sound.play('coin'); return; }
    if (id.startsWith('hat')) { const i = +id.slice(3), h = HAT[i]; if (st.hats.includes(i)) { st.hat = i; Hub.sound.play('click'); return; } if (h[4] > st.lv || st.coins < h[3]) return Hub.sound.play('error'); st.coins -= h[3]; st.hats.push(i); st.hat = i; Hub.sound.play('unlock'); if (st.hats.length >= 6) Hub.unlock('hats'); return; }
    if (id.startsWith('bg')) { const i = +id.slice(2), b = BG[i]; if (st.bgs.includes(i)) { st.bg = i; return; } if (b[5] > st.lv || st.coins < b[4]) return Hub.sound.play('error'); st.coins -= b[4]; st.bgs.push(i); st.bg = i; Hub.sound.play('unlock'); return; }
    if (id.startsWith('col')) { st.col = +id.slice(3); Hub.sound.play('click'); return; }
    if (id === 'gift') { const d = new Date().toDateString(); if (st.day === d) return; const y = new Date(Date.now() - 864e5).toDateString(); st.streak = st.day === y ? st.streak + 1 : 1; st.day = d; const g = 20 + Math.min(10, st.streak) * 10; st.coins += g; api.toast(T('Quà mỗi ngày: +', 'Daily gift: +') + g + ' 🪙 · ' + T('chuỗi ', 'streak ') + st.streak); Hub.sound.play('win'); if (st.streak >= 7) Hub.unlock('streak'); return; }
  },
  down(x, y, st, ui) { if (ui.game) { ui.game.x = x; ui.drag = true; } if (ui.bath) ui.scrub = { x, y }; },
  move(x, y, d, st, ui, api) { if (ui.game && (ui.drag || !Hub.isTouch)) ui.game.x = x; if (ui.bath && ui.scrub) { const dd = Math.hypot(x - ui.scrub.x, y - ui.scrub.y); if (Math.hypot(x - W / 2, y - 300) < 110) { st.clean = Math.min(100, st.clean + dd * 0.06); if (Math.random() < 0.3) api.P.burst(x, y, '#cfe9ff', 2, 50, -40); if (st.clean >= 100 && !ui.cleanDone) { ui.cleanDone = 1; addXp(st, 5, api); st.care++; Hub.sound.play('bonus'); } if (st.clean < 95) ui.cleanDone = 0; } ui.scrub = { x, y }; } },
  up(x, y, st, ui) { ui.drag = false; ui.scrub = null; },
  key(c, st, ui, api) { if (ui.game) { if (c === 'ArrowLeft' || c === 'KeyA') ui.game.vx = -1; if (c === 'ArrowRight' || c === 'KeyD') ui.game.vx = 1; } },
  frame(dt, st, ui, api) { if (ui.chew) ui.chew = Math.max(0, ui.chew - dt);
    const g = ui.game; if (!g) return; g.t -= dt; g.sp += dt; if (g.vx) { g.x = clamp(g.x + g.vx * 320 * dt, 30, W - 30); } g.vx = 0;
    if (g.sp > Math.max(0.28, 0.6 - (25 - g.t) * 0.012)) { g.sp = 0; const r = Math.random(); g.items.push({ x: irand(24, W - 24), y: 120, k: r < 0.16 ? 'rain' : r < 0.24 ? 'gem' : 'star', v: 150 + (25 - g.t) * 7 + Math.random() * 60 }); }
    for (const it of g.items) { it.y += it.v * dt; if (it.y > 470 && it.y < 520 && Math.abs(it.x - g.x) < 38 && !it.got) { it.got = 1; if (it.k === 'rain') { g.sc = Math.max(0, g.sc - 5); Hub.sound.play('error'); ui.wet = 0.5; } else { g.sc += it.k === 'gem' ? 5 : 1; Hub.sound.tone(700 + g.sc * 3, 0.04, 'triangle', 0.05); api.P.burst(it.x, 490, it.k === 'gem' ? '#5ad8d0' : '#f2c14e', 5); } } }
    g.items = g.items.filter((it) => !it.got && it.y < 600); if (ui.wet) ui.wet = Math.max(0, ui.wet - dt);
    if (g.t <= 0) { const c = g.sc; st.coins += c; st.fun = Math.min(100, st.fun + 25); st.sleep = Math.max(0, st.sleep - 6); st.food = Math.max(0, st.food - 4); st.games++; if (c > st.best) st.best = c; if (c >= 60) Hub.unlock('catch'); addXp(st, 4 + Math.floor(c / 8), api); api.toast(T('Bắt được ', 'Caught ') + c + T(' điểm → +', ' points → +') + c + ' 🪙'); Hub.sound.play('win'); ui.game = null; } },
  draw(ctx, st, ui, api) { const bg = BG[st.bg], gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); const dark = st.bg === 2;
    if (dark || st.asleep) { ctx.fillStyle = 'rgba(20,14,40,' + (st.asleep ? 0.45 : 0) + ')'; ctx.fillRect(0, 0, W, H); for (let i = 0; i < 14; i++) { ctx.globalAlpha = 0.4 + 0.4 * Math.sin(ui.t * 2 + i); text(ctx, '✦', (i * 71) % W, 120 + (i * 37) % 200, 10, '#fff', 'center', 400); } ctx.globalAlpha = 1; }
    const sg = stageOf(st.lv); panel(ctx, 8, 8, W - 16, 58, 16, 'rgba(255,255,255,.9)'); text(ctx, T(STAGE[sg][1], STAGE[sg][2]) + T(' · cấp ', ' · lv ') + st.lv, 18, 30, 14, '#352d5c', 'left', 900);
    panel(ctx, 18, 40, 150, 8, 4, '#ece6fb'); panel(ctx, 18, 40, Math.max(8, 150 * st.xp / xpNeed(st.lv)), 8, 4, '#f6a6c5'); text(ctx, '🪙 ' + st.coins, W - 20, 32, 16, '#352d5c', 'right', 900);
    const today = new Date().toDateString(); api.btn('gift', W - 110, 38, 92, 24, st.day === today ? T('Đã nhận quà', 'Gift taken') : T('🎁 Quà ngày', '🎁 Daily gift'), { bg: st.day === today ? '#d8d2e8' : '#3fb47a', size: 11, disabled: st.day === today });
    // thanh chỉ số
    const bars = [['🍙', st.food, '#f29c3c'], ['🎈', st.fun, '#f6a6c5'], ['🧼', st.clean, '#5ad8d0'], ['💤', st.sleep, '#7b68c8']]; bars.forEach(([ic, v, c], i) => { const x = 12 + i * 86; text(ctx, ic, x + 10, 94, 14, '#000', 'center', 400); panel(ctx, x + 22, 84, 58, 10, 5, 'rgba(255,255,255,.7)'); panel(ctx, x + 22, 84, Math.max(10, 58 * v / 100), 10, 5, v < 25 ? '#e8536f' : c); });
    if (ui.game) return drawGame(ctx, st, ui, api);
    // bé mây
    const m = mood(st), cy = 300 + Math.sin(ui.t * 2) * 6 * (st.asleep ? 0.3 : 1), sz = [26, 44, 56, 66, 72][sg];
    ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(W / 2, 400, sz * 1.1, 10, 0, 0, 7); ctx.fill();
    if (sg === 0) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d6cff0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(W / 2, cy + 40, 46, 58, Math.sin(ui.t * 3) * 0.05, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f6c6d8'; ctx.beginPath(); ctx.arc(W / 2 - 14, cy + 30, 8, 0, 7); ctx.arc(W / 2 + 18, cy + 56, 6, 0, 7); ctx.fill(); text(ctx, T('Chăm sóc để trứng nở!', 'Care for it to hatch!'), W / 2, cy + 128, 12, '#655e85', 'center', 800); }
    else cloud(ctx, W / 2, cy, sz, COL[st.col], m, st.asleep, ui.chew, sg === 4 ? ui.t : null);
    if (st.hat && sg) text(ctx, HAT[st.hat][0], W / 2 + sz * 0.15, cy - sz * 0.95, sz * 0.75, '#000', 'center', 400);
    if (st.clean < 30 && sg) { for (let i = 0; i < 3; i++) text(ctx, '〰', W / 2 - 30 + i * 30, cy - sz - 14 + Math.sin(ui.t * 3 + i) * 4, 14, '#9b7350', 'center', 900); }
    if (st.asleep) text(ctx, 'z Z z', W / 2 + sz, cy - sz - 4 - (ui.t * 10 % 10), 16, '#fff', 'center', 900);
    const msg = st.asleep ? T('Đang ngủ ngon…', 'Sleeping soundly…') : st.food < 25 ? T('Bé đói bụng quá 🥺', "I'm hungry 🥺") : st.clean < 25 ? T('Bé muốn được tắm 🧼', 'Bath time please 🧼') : st.fun < 25 ? T('Chơi với bé đi! 🎈', 'Play with me! 🎈') : st.sleep < 25 ? T('Bé buồn ngủ… 💤', 'So sleepy… 💤') : m > 75 ? T('Bé rất hạnh phúc! 💖', 'So happy! 💖') : '';
    if (msg && !ui.bath && !ui.feed) { panel(ctx, W / 2 - 100, 140, 200, 32, 16, 'rgba(255,255,255,.92)'); text(ctx, msg, W / 2, 161, 12.5, '#352d5c', 'center', 800); }
    if (ui.bath) { text(ctx, T('Chà lên người bé để tắm 🧽', 'Scrub the cloud to wash it 🧽'), W / 2, 160, 13, dark ? '#fff' : '#352d5c', 'center', 900); }
    if (ui.feed) { panel(ctx, 12, 140, W - 24, 70, 14, 'rgba(255,255,255,.95)'); let k = 0; FOOD.forEach((f, i) => { if (!st.inv[i]) return; api.btn('eat' + i, 18 + k * 48, 148, 44, 54, f[0] + '\n×' + st.inv[i], { bg: '#fff3e6', fg: '#352d5c', size: 18, r: 10 }); k++; }); if (!k) text(ctx, T('Hết đồ ăn – mua ở thẻ Cửa hàng', 'No food – buy some in the Shop'), W / 2, 180, 12, '#8a83a8', 'center', 800); }
    // nút hành động
    const tabs = [T('🏠 Nhà', '🏠 Home'), T('🛒 Cửa hàng', '🛒 Shop'), T('🎀 Tủ đồ', '🎀 Closet')]; tabs.forEach((l, i) => api.btn('tab' + i, 8 + i * 116, H - 44, 112, 36, l, { bg: ui.tab === i ? '#6c58bf' : 'rgba(255,255,255,.9)', fg: ui.tab === i ? '#fff' : '#6c58bf', size: 12.5 }));
    if (!ui.tab) { const y = 430; if (st.asleep) api.btn('wake', W / 2 - 80, y + 20, 160, 46, T('☀️ Đánh thức', '☀️ Wake up'), { bg: '#f2c14e', fg: '#352d5c' });
      else [['feedm', T('🍙\nCho ăn', '🍙\nFeed')], ['play', T('⭐\nChơi', '⭐\nPlay')], ['bath', T('🧼\nTắm', '🧼\nBath')], ['sleep', T('💤\nNgủ', '💤\nSleep')]].forEach(([id, l], i) => api.btn(id, 12 + i * 85, y, 80, 64, l, { bg: (id === 'bath' && ui.bath) || (id === 'feedm' && ui.feed) ? '#7b68c8' : '#fff', fg: (id === 'bath' && ui.bath) || (id === 'feedm' && ui.feed) ? '#fff' : '#352d5c', size: 16 }));
      text(ctx, T('Kỷ lục bắt sao: ', 'Star catch best: ') + st.best + '  ·  ' + T('Chuỗi ngày: ', 'Streak: ') + st.streak, W / 2, 520, 11, dark ? '#d6cff0' : '#8a83a8', 'center', 700); }
    if (ui.tab === 1) { panel(ctx, 8, 330, W - 16, 216, 16, 'rgba(255,255,255,.95)'); FOOD.forEach((f, i) => { const x = 16 + (i % 4) * 84, y = 338 + Math.floor(i / 4) * 104, lock = f[6] > st.lv;
        api.btn('buyf' + i, x, y, 78, 96, '', { bg: lock ? '#ece8f3' : '#fff3e6', r: 12 }); text(ctx, lock ? '🔒' : f[0], x + 39, y + 36, 26, '#000', 'center', 400); text(ctx, T(f[1], f[2]), x + 39, y + 58, 10, '#352d5c', 'center', 800); text(ctx, lock ? T('Cấp ', 'Lv ') + f[6] : '🪙' + f[3] + ' · +' + f[4], x + 39, y + 76, 9.5, '#8a83a8', 'center', 800); text(ctx, T('Có: ', 'Own: ') + st.inv[i], x + 39, y + 90, 9, '#6c58bf', 'center', 800); }); }
    if (ui.tab === 2) { panel(ctx, 8, 300, W - 16, 248, 16, 'rgba(255,255,255,.95)'); text(ctx, T('Mũ', 'Hats'), 18, 318, 12, '#352d5c', 'left', 900);
      HAT.forEach((h, i) => { const x = 16 + (i % 6) * 56, y = 324 + Math.floor(i / 6) * 58, own = st.hats.includes(i), lock = !own && h[4] > st.lv; api.btn('hat' + i, x, y, 52, 54, '', { bg: st.hat === i ? '#7b68c8' : own ? '#efe9ff' : '#f6f4fa', r: 10 }); text(ctx, lock ? '🔒' : h[0] || '∅', x + 26, y + 28, 20, st.hat === i ? '#fff' : '#000', 'center', 400); text(ctx, own ? '' : lock ? T('Cấp ', 'Lv ') + h[4] : '🪙' + h[3], x + 26, y + 48, 9, st.hat === i ? '#fff' : '#655e85', 'center', 800); });
      text(ctx, T('Hình nền', 'Backgrounds'), 18, 452, 12, '#352d5c', 'left', 900); BG.forEach((b, i) => { const x = 16 + i * 56, y = 458, own = st.bgs.includes(i), lock = !own && b[5] > st.lv; api.btn('bg' + i, x, y, 52, 40, lock ? '🔒' : own ? '' : '🪙' + b[4], { bg: b[0], fg: '#352d5c', size: 10, r: 10, ring: st.bg === i ? '#7b68c8' : null }); });
      text(ctx, T('Màu', 'Color'), 18, 516, 12, '#352d5c', 'left', 900); COL.forEach((c, i) => api.btn('col' + i, 60 + i * 44, 504, 36, 30, '', { bg: c, r: 15, ring: st.col === i ? '#7b68c8' : '#d6cff0' })); }
  }
});
function cloud(ctx, x, y, r, c, m, sleep, chew, rb) { ctx.save(); ctx.translate(x, y); const sq = chew ? Math.sin(chew * 20) * 0.05 : 0; ctx.scale(1 + sq, 1 - sq);
  ctx.fillStyle = rb != null ? 'hsl(' + (rb * 60 % 360) + ',80%,92%)' : c; ctx.strokeStyle = 'rgba(53,45,92,.16)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-r * 0.55, r * 0.1, r * 0.6, 0, 7); ctx.arc(r * 0.55, r * 0.1, r * 0.6, 0, 7); ctx.arc(0, -r * 0.25, r * 0.75, 0, 7); ctx.arc(0, r * 0.25, r * 0.7, 0, 7); ctx.fill();
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(r * 0.25, -r * 1.05, r * 0.22, r * 0.4, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.strokeStyle = '#352d5c'; ctx.lineWidth = Math.max(2, r * 0.06);
  if (sleep) { ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.05, r * 0.12, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.05, r * 0.12, 0.2, Math.PI - 0.2); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.08, r * 0.1, 0, 7); ctx.arc(r * 0.3, -r * 0.08, r * 0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-r * 0.27, -r * 0.12, r * 0.035, 0, 7); ctx.arc(r * 0.33, -r * 0.12, r * 0.035, 0, 7); ctx.fill(); }
  ctx.beginPath(); if (chew) ctx.ellipse(0, r * 0.18, r * 0.1, r * 0.07 + Math.abs(Math.sin(chew * 20)) * r * 0.05, 0, 0, 7); else if (m > 55) ctx.arc(0, r * 0.1, r * 0.13, 0.15, Math.PI - 0.15); else if (m > 30) { ctx.moveTo(-r * 0.1, r * 0.2); ctx.lineTo(r * 0.1, r * 0.2); } else ctx.arc(0, r * 0.3, r * 0.12, Math.PI + 0.3, -0.3); chew ? ctx.fill() : ctx.stroke();
  ctx.fillStyle = '#f6a6c5'; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(-r * 0.55, r * 0.12, r * 0.12, 0, 7); ctx.arc(r * 0.55, r * 0.12, r * 0.12, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.restore(); }
function drawGame(ctx, st, ui, api) { const g = ui.game; text(ctx, '⭐ ' + g.sc, 20, 134, 20, '#352d5c', 'left', 900); text(ctx, Math.ceil(g.t) + 's', W - 20, 134, 20, '#352d5c', 'right', 900);
  for (const it of g.items) text(ctx, it.k === 'rain' ? '🌧️' : it.k === 'gem' ? '💎' : '⭐', it.x, it.y + 8, 24, '#000', 'center', 400);
  cloud(ctx, g.x, 494, 26, ui.wet ? '#cfe9ff' : COL[st.col], 80, false, 0, null); if (st.hat) text(ctx, HAT[st.hat][0], g.x + 4, 470, 20, '#000', 'center', 400);
  panel(ctx, 0, 530, W, 70, 0, 'rgba(255,255,255,.6)'); text(ctx, Hub.isTouch ? T('Kéo để di chuyển · né mây mưa 🌧️', 'Drag to move · avoid rain clouds 🌧️') : T('Chuột hoặc ← → để di chuyển · né mây mưa 🌧️', 'Mouse or ← → to move · avoid rain clouds 🌧️'), W / 2, 566, 12, '#655e85', 'center', 800); }
