// Nông Trại Bông – trồng cây theo thời gian thực, thu hoạch vào kho, giao đơn hàng lấy xu + kinh nghiệm, lên cấp mở cây mới, mua ô đất, vòi tưới, phân bón, thuê Bông tự thu hoạch.
import { idle, big, dur, Hub, T, text, panel, bong, pick, irand } from './idle.js';
const W = 360, H = 600;
// [emoji, vi, en, giá hạt, thời gian lớn (s), giá bán, xp, cấp mở]
const C = [['🌾', 'Lúa mì', 'Wheat', 0, 15, 5, 1, 1], ['🥕', 'Cà rốt', 'Carrot', 5, 45, 14, 2, 1], ['🌽', 'Ngô', 'Corn', 12, 120, 34, 4, 3], ['🍅', 'Cà chua', 'Tomato', 25, 300, 75, 7, 5],
  ['🥔', 'Khoai tây', 'Potato', 45, 600, 140, 11, 7], ['🍓', 'Dâu tây', 'Strawberry', 80, 1200, 260, 16, 9], ['🎃', 'Bí ngô', 'Pumpkin', 150, 2400, 520, 24, 12], ['🍉', 'Dưa hấu', 'Watermelon', 260, 3600, 900, 33, 15],
  ['🍇', 'Nho', 'Grapes', 450, 5400, 1600, 45, 18], ['🍍', 'Dứa', 'Pineapple', 800, 7200, 2900, 60, 22], ['🌻', 'Hướng dương', 'Sunflower', 1400, 10800, 5200, 80, 26], ['🍄', 'Nấm linh chi', 'Reishi', 2500, 14400, 9500, 110, 30]];
const MAXP = 12, UP = { spr: [10, 200, 2.6], fer: [10, 300, 2.5], barn: [20, 150, 1.9] }; // [tối đa, giá gốc, hệ số]
const upCost = (k, lv) => Math.round(UP[k][1] * Math.pow(UP[k][2], lv));
const plotCost = (n) => Math.round(60 * Math.pow(2.6, n - 4));
const xpNeed = (lv) => Math.round(20 * Math.pow(lv, 1.7));
const grow = (st, c) => C[c][4] * Math.pow(0.92, st.spr);
const cap = (st) => 40 + st.barn * 20;
const stock = (st) => st.inv.reduce((a, b) => a + b, 0);
function newOrder(st) { const av = C.map((c, i) => i).filter((i) => C[i][7] <= st.lv), n = Math.min(av.length, irand(1, st.lv < 4 ? 2 : 3)), pickd = [];
  while (pickd.length < n) { const i = av.length > 3 && Math.random() < 0.6 ? av[irand(Math.max(0, av.length - 4), av.length - 1)] : pick(av); if (!pickd.includes(i)) pickd.push(i); }
  const items = pickd.map((i) => [i, Math.max(1, Math.round(irand(2, 4 + Math.min(8, st.lv / 3)) * (i > 6 ? 0.5 : 1)))]);
  const val = items.reduce((a, [i, q]) => a + C[i][5] * q, 0), xp = items.reduce((a, [i, q]) => a + C[i][6] * q, 0);
  return { items, coins: Math.round(val * (1.5 + Math.random() * 0.5)), xp: Math.round(xp * 1.6), wait: 0 }; }
const slots = (st) => Math.min(6, 3 + Math.floor(st.lv / 8));
function harvest(st, i, api, auto) { const p = st.plots[i]; if (p.c < 0 || p.g < grow(st, p.c)) return false; if (stock(st) >= cap(st)) { if (!auto) { api.toast(T('Kho đầy! Bán bớt hoặc nâng cấp kho', 'Barn full! Sell some or upgrade it')); Hub.sound.play('error'); } return false; }
  const n = Math.min(cap(st) - stock(st), Math.random() < st.fer * 0.06 ? 2 : 1); st.inv[p.c] += n; st.seen[p.c] = 1; addXp(st, C[p.c][6] * n, api); st.harv += n;
  if (!auto) { const x = 12 + (i % 3) * 114 + 54, y = 122 + Math.floor(i / 3) * 84 + 30; api.P.text(x, y, '+' + n + ' ' + C[p.c][0], '#3fb47a'); Hub.sound.play('coin'); }
  const c = p.c; p.c = -1; p.g = 0; if (auto && st.coins >= C[c][3]) { st.coins -= C[c][3]; p.c = c; } return true; }
function addXp(st, x, api) { st.xp += x; st.txp += x; while (st.xp >= xpNeed(st.lv)) { st.xp -= xpNeed(st.lv); st.lv++; if (api.ui && api.ui.t > 0.5) { api.toast(T('Lên cấp ', 'Level ') + st.lv + '! 🎉'); Hub.sound.play('record'); } const nc = C.find((c) => c[7] === st.lv); if (nc && api.ui && api.ui.t > 0.5) api.toast(T('Mở khóa hạt giống: ', 'New seed: ') + nc[0] + ' ' + T(nc[1], nc[2]));
  if (st.lv >= 10) Hub.unlock('lv10'); if (st.lv >= 25) Hub.unlock('lv25'); while (st.orders.length < slots(st)) st.orders.push(newOrder(st)); } }
idle({
  W, H, wide: { top: 110, bot: 44 }, version: 1,
  init() { const st = { coins: 20, lv: 1, xp: 0, txp: 0, plots: Array.from({ length: MAXP }, () => ({ c: -1, g: 0 })), open: 4, inv: C.map(() => 0), seen: C.map(() => 0), sel: 0, spr: 0, fer: 0, barn: 0, helper: 0, orders: [], done: 0, harv: 0 }; st.orders = [newOrder(st), newOrder(st), newOrder(st)]; return st; },
  tick(st, dt, api) { for (let i = 0; i < st.open; i++) { const p = st.plots[i]; if (p.c < 0) continue; p.g += dt; if (st.helper && p.g >= grow(st, p.c)) harvest(st, i, api, true); }
    for (const o of st.orders) if (o.wait > 0) o.wait = Math.max(0, o.wait - dt); },
  score: (st) => st.txp,
  offlineMsg: (st, secs, b) => { const h = st.harv - b.harv; return h > 0 ? T('Trong ', 'In ') + dur(secs) + T(' Bông đã thu hoạch ', ' Bông harvested ') + h + T(' nông sản', ' crops') : T('Cây đã lớn thêm ', 'Your crops grew for ') + dur(secs) + ' 🌱'; },
  click(id, st, ui, api) {
    if (id.startsWith('tab')) { ui.tab = +id.slice(3); Hub.sound.play('click'); return; }
    if (id.startsWith('seed')) { const c = +id.slice(4); if (C[c][7] > st.lv) { api.toast(T('Mở ở cấp ', 'Unlocks at level ') + C[c][7]); return; } st.sel = c; Hub.sound.play('click'); return; }
    if (id.startsWith('cell')) { const i = +id.slice(4), p = st.plots[i];
      if (p.c < 0) { const c = st.sel; if (st.coins < C[c][3]) { api.toast(T('Không đủ xu mua hạt', 'Not enough coins for seeds')); return Hub.sound.play('error'); } st.coins -= C[c][3]; p.c = c; p.g = 0; Hub.sound.tone(520, 0.05, 'triangle', 0.05); return; }
      if (!harvest(st, i, api, false) && p.g < grow(st, p.c)) {
        if (p.c !== st.sel) { if (ui.dig === i && ui.t - ui.digT < 2.5) { if (st.coins < C[st.sel][3]) return Hub.sound.play('error'); st.coins -= C[st.sel][3]; p.c = st.sel; p.g = 0; ui.dig = -1; Hub.sound.play('click'); return; }
          ui.dig = i; ui.digT = ui.t; api.toast(T('Chạm lần nữa để nhổ ', 'Tap again to replace ') + C[p.c][0] + T(' và gieo ', ' with ') + C[st.sel][0]); return; }
        api.toast(C[p.c][0] + ' ' + T('còn ', 'ready in ') + dur(grow(st, p.c) - p.g)); } return; }
    if (id === 'all') { let n = 0; for (let i = 0; i < st.open; i++) if (harvest(st, i, api, false)) n++; if (!n) Hub.sound.play('error'); return; }
    if (id === 'plant') { let n = 0; for (let i = 0; i < st.open; i++) { const p = st.plots[i]; if (p.c < 0 && st.coins >= C[st.sel][3]) { st.coins -= C[st.sel][3]; p.c = st.sel; p.g = 0; n++; } } if (n) Hub.sound.play('bonus'); else Hub.sound.play('error'); return; }
    if (id === 'plot') { const c = plotCost(st.open); if (st.coins < c || st.open >= MAXP) return; st.coins -= c; st.open++; Hub.sound.play('unlock'); if (st.open >= MAXP) Hub.unlock('land'); return; }
    if (id.startsWith('give')) { const k = +id.slice(4), o = st.orders[k]; if (!o || o.wait || !o.items.every(([i, q]) => st.inv[i] >= q)) return Hub.sound.play('error');
      o.items.forEach(([i, q]) => (st.inv[i] -= q)); st.coins += o.coins; addXp(st, o.xp, api); st.done++; api.P.burst(W / 2, 150 + k * 66, '#f2c14e', 16); Hub.sound.play('win');
      st.orders[k] = newOrder(st); if (st.done >= 100) Hub.unlock('orders'); return; }
    if (id.startsWith('skip')) { const k = +id.slice(4); st.orders[k] = newOrder(st); st.orders[k].wait = 30; Hub.sound.play('click'); return; }
    if (id.startsWith('sell')) { const i = +id.slice(4); if (!st.inv[i]) return; const g = st.inv[i] * C[i][5]; st.coins += g; api.P.text(W / 2, 400, '+🪙' + big(g), '#f29c3c'); st.inv[i] = 0; Hub.sound.play('coin'); return; }
    if (UP[id]) { const lv = st[id]; if (lv >= UP[id][0] || st.coins < upCost(id, lv)) return; st.coins -= upCost(id, lv); st[id]++; Hub.sound.play('unlock'); if (st.spr >= 10 && st.fer >= 10) Hub.unlock('tools'); return; }
    if (id === 'helper') { if (st.helper || st.lv < 6 || st.coins < 2000) return; st.coins -= 2000; st.helper = 1; Hub.sound.play('record'); Hub.unlock('helper'); return; }
  },
  key(c, st, ui, api) { if (c === 'KeyH') this.click('all', st, ui, api); if (c === 'KeyP') this.click('plant', st, ui, api); const t = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (t >= 0) this.click('tab' + t, st, ui, api); },
  draw(ctx, st, ui, api) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#dff2ff'); g.addColorStop(0.3, '#e9f7e1'); g.addColorStop(1, '#cde9c0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    panel(ctx, 8, 8, W - 16, 58, 16, '#fff'); bong(ctx, 36, 37, 16);
    text(ctx, '🪙 ' + big(st.coins), 62, 34, 19, '#352d5c', 'left', 900);
    const need = xpNeed(st.lv); text(ctx, T('Cấp ', 'Lv ') + st.lv, W - 22, 30, 14, '#6c58bf', 'right', 900); panel(ctx, 210, 40, 130, 9, 4.5, '#ece6fb'); panel(ctx, 210, 40, Math.max(9, 130 * st.xp / need), 9, 4.5, '#7b68c8');
    text(ctx, '📦 ' + stock(st) + '/' + cap(st), 62, 55, 11.5, stock(st) >= cap(st) ? '#e8536f' : '#8a83a8', 'left', 800);
    [T('🌱 Ruộng', '🌱 Field'), T('📋 Đơn hàng', '📋 Orders'), T('🛠️ Cửa hàng', '🛠️ Shop')].forEach((l, i) => api.btn('tab' + i, 8 + i * 116, 72, 112, 34, l, { bg: ui.tab === i ? '#6c58bf' : '#fff', fg: ui.tab === i ? '#fff' : '#6c58bf', size: 12.5 }));
    if (ui.tab === 0) {
      for (let i = 0; i < MAXP; i++) { const x = 12 + (i % 3) * 114, y = 114 + Math.floor(i / 3) * 84, p = st.plots[i];
        if (i >= st.open) { if (i === st.open) api.btn('plot', x, y, 108, 78, T('Mở ô đất\n', 'New plot\n') + '🪙' + big(plotCost(st.open)), { bg: st.coins >= plotCost(st.open) ? '#3fb47a' : '#b8c9ad', size: 12.5, r: 14 }); else { panel(ctx, x, y, 108, 78, 14, 'rgba(120,90,60,.18)'); text(ctx, '🔒', x + 54, y + 46, 18, '#000', 'center', 400); } continue; }
        const ripe = p.c >= 0 && p.g >= grow(st, p.c);
        api.btn('cell' + i, x, y, 108, 78, '', { bg: '#9b7350', r: 14, ring: ripe ? '#f2c14e' : null });
        ctx.strokeStyle = 'rgba(70,45,25,.35)'; ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 8, y + k * 19.5); ctx.lineTo(x + 100, y + k * 19.5); ctx.stroke(); }
        if (p.c < 0) { text(ctx, '+ ' + C[st.sel][0], x + 54, y + 46, 15, 'rgba(255,255,255,.75)', 'center', 800); continue; }
        const f = Math.min(1, p.g / grow(st, p.c)), sz = 14 + f * 20 + (ripe ? Math.sin(ui.t * 5 + i) * 2 : 0);
        text(ctx, f < 0.35 ? '🌱' : C[p.c][0], x + 54, y + 40 + sz * 0.35, f < 0.35 ? 20 : sz, '#000', 'center', 400);
        if (!ripe) { panel(ctx, x + 10, y + 64, 88, 7, 3.5, 'rgba(0,0,0,.25)'); panel(ctx, x + 10, y + 64, Math.max(7, 88 * f), 7, 3.5, '#8fe07a'); text(ctx, dur(grow(st, p.c) - p.g), x + 54, y + 16, 10.5, '#fff', 'center', 800); }
        else text(ctx, T('Thu hoạch!', 'Harvest!'), x + 54, y + 16, 11, '#fff3c4', 'center', 900); }
      // hạt giống
      panel(ctx, 8, 452, W - 16, 104, 14, 'rgba(255,255,255,.85)');
      C.forEach((c, k) => { const x = 14 + (k % 6) * 56, y = 458 + Math.floor(k / 6) * 48, lock = c[7] > st.lv;
        api.btn('seed' + k, x, y, 52, 44, '', { bg: k === st.sel ? '#7b68c8' : lock ? '#e5e1ee' : '#f3efe6', r: 10 });
        text(ctx, lock ? '🔒' : c[0], x + 26, y + 24, lock ? 14 : 20, '#000', 'center', 400); text(ctx, lock ? T('Cấp ', 'Lv ') + c[7] : (c[3] ? '🪙' + big(c[3]) : T('Miễn phí', 'Free')), x + 26, y + 40, 9.5, k === st.sel ? '#fff' : '#655e85', 'center', 800); });
      api.btn('plant', 8, 562, 166, 32, T('🌱 Gieo hết (P)', '🌱 Plant all (P)'), { bg: '#3fb47a', size: 12.5 });
      api.btn('all', W - 174, 562, 166, 32, T('🧺 Thu hết (H)', '🧺 Harvest all (H)'), { bg: '#f29c3c', size: 12.5 });
    }
    if (ui.tab === 1) {
      st.orders.forEach((o, k) => { const y = 114 + k * 62; panel(ctx, 8, y, W - 16, 56, 12, '#fff');
        if (o.wait) { text(ctx, T('🚚 Khách mới tới sau ', '🚚 Next customer in ') + dur(o.wait), W / 2, y + 33, 12.5, '#8a83a8', 'center', 800); return; }
        o.items.forEach(([i, q], j) => { const have = st.inv[i] >= q; text(ctx, C[i][0], 30 + j * 56, y + 30, 20, '#000', 'center', 400); text(ctx, Math.min(st.inv[i], q) + '/' + q, 30 + j * 56, y + 49, 10.5, have ? '#3fb47a' : '#e8536f', 'center', 900); });
        text(ctx, '🪙' + big(o.coins), 196, y + 24, 12, '#352d5c', 'left', 900); text(ctx, '⭐' + o.xp + ' XP', 196, y + 42, 10.5, '#8a83a8', 'left', 800);
        const ok = o.items.every(([i, q]) => st.inv[i] >= q); api.btn('give' + k, W - 98, y + 9, 56, 38, T('Giao', 'Ship'), { bg: ok ? '#3fb47a' : '#c9c3dd', size: 12.5, r: 10 }); api.btn('skip' + k, W - 38, y + 13, 26, 30, '✕', { bg: '#f3eefc', fg: '#8a83a8', size: 12, r: 8 }); });
      const y0 = 118 + st.orders.length * 62; text(ctx, T('Kho nông sản – chạm để bán hết', 'Barn – tap to sell all'), 12, y0 + 10, 11.5, '#655e85', 'left', 800);
      let k = 0; C.forEach((c, i) => { if (!st.inv[i]) return; const x = 8 + (k % 4) * 87, y = y0 + 18 + Math.floor(k / 4) * 46; k++; api.btn('sell' + i, x, y, 83, 42, c[0] + ' ' + st.inv[i] + '\n🪙' + big(st.inv[i] * c[5]), { bg: '#fff', fg: '#352d5c', size: 12, r: 10 }); });
      if (!k) text(ctx, T('Kho trống – hãy thu hoạch thêm!', 'Empty – go harvest!'), W / 2, y0 + 44, 12, '#8a83a8', 'center', 700);
    }
    if (ui.tab === 2) {
      const rows = [['spr', '💧', T('Vòi tưới', 'Sprinklers'), T('Cây lớn nhanh hơn 8% mỗi cấp', '8% faster growth per level')], ['fer', '🧪', T('Phân bón', 'Fertilizer'), T('+6% cơ hội thu hoạch gấp đôi', '+6% double-harvest chance')], ['barn', '🏚️', T('Mở rộng kho', 'Bigger barn'), T('+20 chỗ chứa mỗi cấp', '+20 storage per level')]];
      rows.forEach(([k, ic, n, d], j) => { const y = 116 + j * 72, lv = st[k], max = lv >= UP[k][0]; panel(ctx, 8, y, W - 16, 64, 14, '#fff'); text(ctx, ic, 34, y + 40, 24, '#000', 'center', 400);
        text(ctx, n + '  ' + lv + '/' + UP[k][0], 60, y + 27, 13.5, '#352d5c', 'left', 900); text(ctx, d, 60, y + 47, 10.5, '#8a83a8', 'left', 700);
        api.btn(k, W - 104, y + 13, 90, 38, max ? T('Tối đa', 'Max') : '🪙' + big(upCost(k, lv)), { bg: max ? '#c9c3dd' : st.coins >= upCost(k, lv) ? '#6c58bf' : '#c9c3dd', size: 12.5, disabled: max }); });
      const y = 116 + 3 * 72; panel(ctx, 8, y, W - 16, 78, 14, '#fff'); bong(ctx, 34, y + 42, 15);
      text(ctx, T('Bông phụ việc', 'Bông the helper'), 60, y + 26, 13.5, '#352d5c', 'left', 900); text(ctx, T('Tự thu hoạch và gieo lại khi chín,', 'Harvests and replants on its own,'), 60, y + 45, 10.5, '#8a83a8', 'left', 700); text(ctx, T('cả khi bạn vắng mặt (mở ở cấp 6)', 'even while you are away (level 6)'), 60, y + 60, 10.5, '#8a83a8', 'left', 700);
      api.btn('helper', W - 104, y + 20, 90, 38, st.helper ? T('Đã thuê', 'Hired') : '🪙2000', { bg: st.helper ? '#3fb47a' : st.lv >= 6 && st.coins >= 2000 ? '#6c58bf' : '#c9c3dd', size: 12.5, disabled: !!st.helper || st.lv < 6 });
      const s2 = 116 + 4 * 72 + 20; panel(ctx, 8, s2, W - 16, 120, 14, 'rgba(255,255,255,.7)');
      text(ctx, T('Sổ nông trại', 'Farm log'), 20, s2 + 24, 13, '#352d5c', 'left', 900);
      text(ctx, T('Đơn đã giao: ', 'Orders shipped: ') + st.done + '   ·   ' + T('Đã thu: ', 'Harvested: ') + big(st.harv), 20, s2 + 48, 11.5, '#655e85', 'left', 700);
      text(ctx, T('Tổng kinh nghiệm: ', 'Total XP: ') + big(st.txp), 20, s2 + 70, 11.5, '#655e85', 'left', 700);
      text(ctx, T('Bộ sưu tập: ', 'Collection: ') + C.filter((c, i) => st.seen[i]).map((c) => c[0]).join('') + '  ' + st.seen.filter(Boolean).length + '/' + C.length, 20, s2 + 96, 11.5, '#655e85', 'left', 700);
      if (st.seen.every(Boolean)) Hub.unlock('all');
    }
  }
});
