// Vườn Ghép Bông – chạm máy tạo đồ (tốn năng lượng) để ra vật phẩm, kéo hai vật giống nhau chồng lên để ghép thành bậc cao hơn, giao đơn cho khách lấy xu + kinh nghiệm, lên cấp mở thêm chuỗi đồ mới, nâng cấp máy tạo.
import { idle, big, dur, Hub, T, text, panel, bong, irand, pick } from './idle.js';
const W = 360, H = 600, CO = 6, RO = 7, CS = 56, BX = (W - CO * CS) / 2, BY = 176;
const CH = [ // chuỗi: [tên vi, en, máy tạo, màu, 8 bậc, cấp mở]
  ['Hoa', 'Flowers', '🏵️', '#f6c6d8', ['🌱', '🌿', '☘️', '🌷', '🌹', '🌺', '🌻', '💐'], 1],
  ['Trái cây', 'Fruit', '🧺', '#ffe1b8', ['🍒', '🍓', '🍋', '🍊', '🍎', '🍑', '🍍', '🍉'], 3],
  ['Bánh', 'Bakes', '🔥', '#f3e0c8', ['🌾', '🍞', '🥐', '🥨', '🍩', '🧁', '🍰', '🎂'], 6],
  ['Đá quý', 'Gems', '⛏️', '#dfe4fb', ['⚪', '🥉', '🥈', '🥇', '💍', '💎', '👑', '🏆'], 10]];
const TOP = 7; // bậc cao nhất (0-index)
const xpNeed = (lv) => Math.round(25 * Math.pow(lv, 1.5));
const enMax = (st) => 60 + st.cap * 20, regen = (st) => 20 * Math.pow(0.9, st.rate);
const upCost = { cap: (l) => Math.round(80 * Math.pow(1.8, l)), rate: (l) => Math.round(120 * Math.pow(1.9, l)), gen: (l) => Math.round(150 * Math.pow(2.2, l)) };
const empty = (st) => { const e = []; st.b.forEach((v, i) => { if (!v) e.push(i); }); return e; };
function newOrder(st) { const av = CH.map((c, i) => i).filter((i) => CH[i][5] <= st.lv), n = st.lv >= 4 && Math.random() < 0.4 ? 2 : 1, its = [];
  const mt = Math.min(TOP - 1, 1 + Math.floor(st.lv / 2));
  for (let k = 0; k < n; k++) its.push([pick(av), irand(Math.max(0, mt - 3), mt)]);
  const v = its.reduce((a, [, t]) => a + Math.pow(2, t), 0); return { its, coins: Math.round(v * 6 + 4), xp: Math.round(v * 3 + 2) }; }
function addXp(st, x, api) { st.xp += x; st.txp += x; while (st.xp >= xpNeed(st.lv)) { st.xp -= xpNeed(st.lv); st.lv++; st.en = Math.max(st.en, enMax(st)); api.toast(T('Lên cấp ', 'Level ') + st.lv + T('! Năng lượng đầy ⚡', '! Energy refilled ⚡')); Hub.sound.play('record');
  const ch = CH.findIndex((c) => c[5] === st.lv); if (ch >= 0) { const e = empty(st); if (e.length) { st.b[e[0]] = { g: ch }; api.toast(T('Máy tạo mới: ', 'New generator: ') + CH[ch][2] + ' ' + T(CH[ch][0], CH[ch][1])); } else st.pendGen.push(ch); }
  const e = empty(st); if (e.length) st.b[pick(e)] = { c: pick(CH.map((c, i) => i).filter((i) => CH[i][5] <= st.lv)), t: Math.min(4, 1 + Math.floor(st.lv / 5)) };
  if (st.lv >= 10) Hub.unlock('lv10'); if (st.lv >= 25) Hub.unlock('lv25'); } }
idle({
  W, H, wide: { top: 64, bot: 30 }, version: 1,
  init() { const st = { b: Array(CO * RO).fill(null), en: 60, enT: 0, cap: 0, rate: 0, gen: [0, 0, 0, 0], coins: 0, lv: 1, xp: 0, txp: 0, orders: [], book: {}, done: 0, merges: 0, pendGen: [] }; st.b[3 * CO + 2] = { g: 0 }; st.b[3 * CO + 3] = { c: 0, t: 0 }; st.b[2 * CO + 2] = { c: 0, t: 0 }; st.orders = [0, 1, 2].map(() => newOrder(st)); return st; },
  tick(st, dt) { if (st.en < enMax(st)) { st.enT += dt; const r = regen(st); while (st.enT >= r && st.en < enMax(st)) { st.enT -= r; st.en++; } } else st.enT = 0; },
  score: (st) => st.txp,
  offlineMsg: (st, secs, b) => (st.en > b.en ? T('Trong ', 'In ') + dur(secs) + T(' vắng mặt, bạn hồi được ', ' away you regained ') + (st.en - b.en) + ' ⚡' : ''),
  down(x, y, st, ui) { if (ui.shop) return; const c = Math.floor((x - BX) / CS), r = Math.floor((y - BY) / CS); if (c < 0 || c >= CO || r < 0 || r >= RO) return; const i = r * CO + c; if (!st.b[i]) return; ui.drag = { i, x, y, sx: x, sy: y, moved: false }; },
  move(x, y, d, st, ui) { if (!ui.drag) return; ui.drag.x = x; ui.drag.y = y; if (Math.hypot(x - ui.drag.sx, y - ui.drag.sy) > 8) ui.drag.moved = true; },
  up(x, y, st, ui, api) { const dg = ui.drag; ui.drag = null; if (!dg) return; const it = st.b[dg.i]; if (!it) return;
    if (!dg.moved) { if (it.g != null) return spawn(st, it.g, dg.i, api); ui.sel = dg.i; Hub.sound.play('click'); return; }
    if (y > BY + RO * CS + 4 && x < W / 2) { if (it.g != null) { api.toast(T('Không bán được máy tạo', 'Generators cannot be sold')); return; } const v = Math.pow(2, it.t); st.b[dg.i] = null; st.coins += v; api.P.text(x, y - 10, '+🪙' + v, '#f29c3c'); Hub.sound.play('coin'); return; }
    const c = Math.floor((x - BX) / CS), r = Math.floor((y - BY) / CS); if (c < 0 || c >= CO || r < 0 || r >= RO) return; const j = r * CO + c; if (j === dg.i) return; const o = st.b[j];
    if (!o) { st.b[j] = it; st.b[dg.i] = null; Hub.sound.tone(420, 0.03, 'sine', 0.04); return; }
    if (it.g == null && o.g == null && o.c === it.c && o.t === it.t && it.t < TOP) { st.b[dg.i] = null; st.b[j] = { c: it.c, t: it.t + 1 }; st.merges++; ui.anim[j] = { t: ui.t, pop: 1 }; const k = it.c + ':' + (it.t + 1); if (!st.book[k]) { st.book[k] = 1; if (it.t + 1 >= 3) api.toast(T('Khám phá mới: ', 'New discovery: ') + CH[it.c][4][it.t + 1]); }
      if (it.t + 1 === TOP) Hub.unlock('top'); if (Object.keys(st.book).length >= CH.length * (TOP + 1)) Hub.unlock('book');
      const px = BX + c * CS + CS / 2, py = BY + r * CS + CS / 2; api.P.burst(px, py, CH[it.c][3], 12, 110); Hub.sound.tone(500 + it.t * 70, 0.08, 'triangle', 0.07); Hub.sound.play('pop'); addXp(st, 1 + it.t, api); return; }
    st.b[j] = it; st.b[dg.i] = o; Hub.sound.tone(380, 0.03, 'sine', 0.04); },
  click(id, st, ui, api) {
    if (id.startsWith('give')) { const k = +id.slice(4), o = st.orders[k], used = [];
      for (const [c, t] of o.its) { const i = st.b.findIndex((v, ii) => v && v.c === c && v.t === t && !used.includes(ii)); if (i < 0) return Hub.sound.play('error'); used.push(i); }
      used.forEach((i) => (st.b[i] = null)); st.coins += o.coins; st.done++; addXp(st, o.xp, api); api.P.burst(60 + k * 118, 130, '#f2c14e', 16); Hub.sound.play('win'); st.orders[k] = newOrder(st); if (st.done >= 100) Hub.unlock('orders'); return; }
    if (id === 'shop') { ui.shop = !ui.shop; Hub.sound.play('click'); return; }
    if (id === 'close') { ui.shop = false; return; }
    if (id === 'cap' || id === 'rate') { const c = upCost[id](st[id]); if (st[id] >= 15 || st.coins < c) return; st.coins -= c; st[id]++; Hub.sound.play('unlock'); return; }
    if (id.startsWith('gen')) { const g = +id.slice(3), c = upCost.gen(st.gen[g]); if (st.gen[g] >= 6 || st.coins < c) return; st.coins -= c; st.gen[g]++; Hub.sound.play('unlock'); if (st.gen.every((v, i) => CH[i][5] > st.lv || v >= 6)) Hub.unlock('gens'); return; }
    if (id === 'refill') { const c = 30 + st.lv * 10; if (st.coins < c) return; st.coins -= c; st.en += 30; Hub.sound.play('bonus'); return; }
  },
  key(c, st, ui, api) { if (c === 'KeyS') this.click('shop', st, ui, api); if (c === 'Escape') ui.shop = false; if (c === 'Space') { const g = st.b.findIndex((v) => v && v.g != null); if (g >= 0) spawn(st, st.b[g].g, g, api); } const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (k >= 0) this.click('give' + k, st, ui, api); },
  draw(ctx, st, ui, api) {
    ui.anim = ui.anim || {};
    if (st.pendGen.length) { const e = empty(st); if (e.length) st.b[e[0]] = { g: st.pendGen.shift() }; }
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#eaf6e4'); bg.addColorStop(1, '#fdf1e4'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    panel(ctx, 8, 8, W - 16, 56, 16, '#fff'); bong(ctx, 34, 37, 15);
    text(ctx, '🪙 ' + big(st.coins), 58, 32, 17, '#352d5c', 'left', 900); text(ctx, '⚡ ' + st.en + '/' + enMax(st) + (st.en < enMax(st) ? '  +1 ' + T('sau ', 'in ') + dur(regen(st) - st.enT) : ''), 58, 52, 11, '#8a83a8', 'left', 800);
    text(ctx, T('Cấp ', 'Lv ') + st.lv, 268, 30, 13, '#6c58bf', 'right', 900); panel(ctx, 196, 40, 74, 8, 4, '#ece6fb'); panel(ctx, 196, 40, Math.max(8, 74 * st.xp / xpNeed(st.lv)), 8, 4, '#7b68c8');
    api.btn('shop', W - 84, 16, 68, 40, '🛒', { bg: '#f2c14e', size: 18 });
    // đơn hàng
    st.orders.forEach((o, k) => { const x = 8 + k * 118, y = 70; panel(ctx, x, y, 110, 100, 14, '#fff');
      o.its.forEach(([c, t], j) => { const have = st.b.some((v) => v && v.c === c && v.t === t), cx = x + (o.its.length === 1 ? 55 : 32 + j * 46); ctx.fillStyle = CH[c][3]; ctx.beginPath(); ctx.arc(cx, y + 28, 19, 0, 7); ctx.fill(); text(ctx, CH[c][4][t], cx, y + 36, 21, '#000', 'center', 400); if (have) text(ctx, '✓', cx + 15, y + 16, 13, '#3fb47a', 'center', 900); });
      text(ctx, '🪙' + o.coins + ' ⭐' + o.xp, x + 55, y + 63, 10.5, '#655e85', 'center', 800);
      const ok = o.its.every(([c, t]) => st.b.filter((v) => v && v.c === c && v.t === t).length >= o.its.filter((q) => q[0] === c && q[1] === t).length);
      api.btn('give' + k, x + 10, y + 70, 90, 24, T('Giao', 'Deliver'), { bg: ok ? '#3fb47a' : '#d8d2e8', size: 12, r: 8 }); });
    // bàn
    panel(ctx, BX - 4, BY - 4, CO * CS + 8, RO * CS + 8, 16, 'rgba(155,115,80,.25)');
    for (let r = 0; r < RO; r++) for (let c = 0; c < CO; c++) { const i = r * CO + c, x = BX + c * CS, y = BY + r * CS, v = st.b[i];
      panel(ctx, x + 2, y + 2, CS - 4, CS - 4, 10, (r + c) % 2 ? '#f4ecdc' : '#efe4d0');
      if (!v || (ui.drag && ui.drag.moved && ui.drag.i === i)) continue;
      // hoạt ảnh: đồ mới bay ra từ máy tạo theo đường vòng; đồ vừa ghép nảy to lên
      let dx = x + CS / 2, dy = y + CS / 2, sc = 1; const an = ui.anim[i]; if (an) { const k = Math.min(1, (ui.t - an.t) / (an.pop ? 0.32 : 0.3)); if (k >= 1) delete ui.anim[i]; else if (an.pop) sc = 1 + 0.38 * Math.sin(k * Math.PI) * (1 - k * 0.3); else { const e = 1 - Math.pow(1 - k, 3); dx = an.fx + (dx - an.fx) * e; dy = an.fy + (dy - an.fy) * e - Math.sin(k * Math.PI) * 34; sc = 0.45 + 0.55 * e; } }
      drawItem(ctx, v, dx, dy, ui, st, i, sc);
      if (ui.sel === i && !ui.drag) { ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, CS - 6, CS - 6, 10); ctx.stroke(); } }
    // hint ghép
    if (ui.drag && ui.drag.moved) { const it = st.b[ui.drag.i]; if (it && it.g == null) st.b.forEach((v, i) => { if (i !== ui.drag.i && v && v.c === it.c && v.t === it.t && it.t < TOP) { const x = BX + (i % CO) * CS, y = BY + Math.floor(i / CO) * CS; ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.roundRect(x + 3, y + 3, CS - 6, CS - 6, 10); ctx.stroke(); ctx.setLineDash([]); } });
      if (it) drawItem(ctx, it, ui.drag.x, ui.drag.y - 6, ui, st, -1, 1.15); }
    // thanh dưới: vùng bán + thông tin chọn
    const yb = BY + RO * CS + 8; panel(ctx, 8, yb, W / 2 - 12, H - yb - 6, 12, ui.drag && ui.drag.moved && ui.drag.y > yb ? '#f8c1cc' : 'rgba(255,255,255,.75)');
    text(ctx, T('🗑️ Kéo vào đây để bán', '🗑️ Drag here to sell'), W / 4, yb + 19, 11, '#8a83a8', 'center', 800);
    const sv = st.b[ui.sel]; text(ctx, sv ? (sv.g != null ? CH[sv.g][2] + ' ' + T('Máy tạo · ', 'Generator · ') + T(CH[sv.g][0], CH[sv.g][1]) : CH[sv.c][4][sv.t] + ' ' + T('bậc ', 'tier ') + (sv.t + 1) + (sv.t < TOP ? ' → ' + CH[sv.c][4][sv.t + 1] : ' ★')) : T('Chạm máy tạo để ra đồ ⚡1', 'Tap a generator to make items ⚡1'), W * 0.75, yb + 19, 11, '#655e85', 'center', 800);
    if (ui.shop) { ctx.fillStyle = 'rgba(53,45,92,.5)'; ctx.fillRect(0, 0, W, H); panel(ctx, 16, 60, W - 32, H - 110, 20, '#fff'); text(ctx, T('🛒 Cửa hàng', '🛒 Shop'), W / 2, 96, 18, '#352d5c', 'center', 900);
      const rows = [['cap', '🔋', T('Bình năng lượng', 'Energy tank'), T('Tối đa ', 'Max ') + enMax(st) + ' ⚡', st.cap, 15, upCost.cap(st.cap)], ['rate', '⏱️', T('Hồi năng lượng', 'Energy regen'), T('1 ⚡ mỗi ', '1 ⚡ every ') + regen(st).toFixed(1) + 's', st.rate, 15, upCost.rate(st.rate)]];
      CH.forEach((c, g) => { if (c[5] <= st.lv) rows.push(['gen' + g, c[2], T('Nâng máy ', 'Upgrade ') + T(c[0], c[1]), T('Cơ hội ra đồ bậc cao: ', 'High-tier chance: ') + st.gen[g] * 12 + '%', st.gen[g], 6, upCost.gen(st.gen[g])]); });
      rows.forEach(([id, ic, n, d, lv, mx, c], j) => { const y = 112 + j * 60; text(ctx, ic, 42, y + 32, 22, '#000', 'center', 400); text(ctx, n + '  ' + lv + '/' + mx, 64, y + 24, 12.5, '#352d5c', 'left', 900); text(ctx, d, 64, y + 42, 10.5, '#8a83a8', 'left', 700);
        api.btn(id, W - 118, y + 10, 88, 36, lv >= mx ? T('Tối đa', 'Max') : '🪙' + big(c), { bg: lv < mx && st.coins >= c ? '#6c58bf' : '#c9c3dd', size: 12, disabled: lv >= mx }); });
      const yr = 112 + rows.length * 60; api.btn('refill', 40, yr + 6, W - 80, 40, T('+30 ⚡ ngay · 🪙', '+30 ⚡ now · 🪙') + (30 + st.lv * 10), { bg: st.coins >= 30 + st.lv * 10 ? '#3fb47a' : '#c9c3dd', size: 13 });
      text(ctx, T('Bộ sưu tập: ', 'Collection: ') + Object.keys(st.book).length + '/' + CH.length * (TOP + 1) + '  ·  ' + T('Đơn: ', 'Orders: ') + st.done, W / 2, yr + 72, 11.5, '#655e85', 'center', 800);
      api.btn('close', W / 2 - 60, H - 104, 120, 40, T('Xong', 'Done'), { bg: '#7b68c8' }); }
  }
});
function drawItem(ctx, v, x, y, ui, st, i, s = 1) {
  if (v.g != null) { if (ui.gpress && ui.gpress.i === i && ui.t - ui.gpress.t < 0.2) s *= 1 - 0.12 * Math.sin((ui.t - ui.gpress.t) / 0.2 * Math.PI); ctx.fillStyle = 'rgba(90,60,30,.14)'; ctx.beginPath(); ctx.roundRect(x - 23 * s, y - 20 * s, 48 * s, 48 * s, 12); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 24 * s, y - 24 * s, 48 * s, 48 * s, 12); ctx.fill(); ctx.strokeStyle = CH[v.g][3]; ctx.lineWidth = 4; ctx.stroke(); text(ctx, CH[v.g][2], x, y + 9 * s, 26 * s, '#000', 'center', 400);
    if (st.en > 0 && i >= 0) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(ui.t * 4); text(ctx, '⚡', x + 17, y - 12, 11, '#f2c14e', 'center', 900); ctx.globalAlpha = 1; } return; }
  ctx.fillStyle = 'rgba(90,60,30,.13)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 19 * s, 17 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = CH[v.c][3]; ctx.beginPath(); ctx.arc(x, y, 22 * s, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x - 8 * s, y - 11 * s, 8 * s, 4.5 * s, -0.5, 0, 7); ctx.fill(); text(ctx, CH[v.c][4][v.t], x, y + 9 * s, (20 + v.t * 1.3) * s, '#000', 'center', 400);
  if (v.t >= 1) { ctx.fillStyle = 'rgba(53,45,92,.55)'; ctx.beginPath(); ctx.arc(x + 17 * s, y + 17 * s, 7.5, 0, 7); ctx.fill(); text(ctx, String(v.t + 1), x + 17 * s, y + 21 * s, 9.5, '#fff', 'center', 900); }
}
function spawn(st, g, at, api) { if (st.en < 1) { api.toast(T('Hết năng lượng ⚡ – chờ hồi hoặc mua trong 🛒', 'Out of energy ⚡ – wait or buy some in 🛒')); return Hub.sound.play('error'); }
  const e = empty(st); if (!e.length) { api.toast(T('Bàn đầy! Ghép hoặc bán bớt', 'Board full! Merge or sell')); return Hub.sound.play('error'); }
  e.sort((a, b) => Math.hypot(a % CO - at % CO, Math.floor(a / CO) - Math.floor(at / CO)) - Math.hypot(b % CO - at % CO, Math.floor(b / CO) - Math.floor(at / CO)));
  const lv = st.gen[g], r = Math.random(), t = r < lv * 0.02 ? 2 : r < lv * 0.12 ? 1 : 0; st.en--; st.b[e[0]] = { c: g, t }; const k = g + ':' + t; st.book[k] = 1;
  const x = BX + (e[0] % CO) * CS + CS / 2, y = BY + Math.floor(e[0] / CO) * CS + CS / 2; const ui = api.ui; ui.anim = ui.anim || {}; ui.anim[e[0]] = { t: ui.t, fx: BX + (at % CO) * CS + CS / 2, fy: BY + Math.floor(at / CO) * CS + CS / 2 }; ui.gpress = { i: at, t: ui.t }; api.P.burst(x, y, CH[g][3], 6, 70); Hub.sound.tone(660, 0.04, 'sine', 0.05); }
