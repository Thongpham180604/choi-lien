// Thị Trấn Bông – xây thị trấn trên lưới 8×8: nhà ở sinh dân, cửa hàng ăn theo dân quanh nó, công viên làm dân vui, nhà máy ra tiền nhưng ồn ào. Mở đất, nâng cấp, lên hạng từ Làng tới Đô Thị. Thu thuế cả khi vắng mặt.
import { idle, big, dur, Hub, T, text, panel, bong, baked, vignette, glow, shadow } from './idle.js';
let LAND = null;
const SKY = baked(360, 600, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9fd3ff'); g.addColorStop(0.35, '#cfe9ff'); g.addColorStop(1, '#e4f5d8'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const sun = c.createRadialGradient(300, 90, 4, 300, 90, 90); sun.addColorStop(0, 'rgba(255,246,200,.9)'); sun.addColorStop(1, 'rgba(255,246,200,0)'); c.fillStyle = sun; c.fillRect(0, 0, W, 220);
  c.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[70, 92, 16], [92, 86, 20], [116, 94, 14], [230, 100, 12], [248, 96, 16], [266, 102, 11]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  c.fillStyle = '#b5dca4'; c.beginPath(); c.moveTo(0, 130); for (let x = 0; x <= W; x += 20) c.lineTo(x, 112 + Math.sin(x * 0.03) * 10 + Math.sin(x * 0.011) * 8); c.lineTo(W, H); c.lineTo(0, H); c.fill(); vignette(c, W, H, 0.18, '40,60,40'); });

const W = 360, H = 600, N = 8, TS = 42, GX = (W - N * TS) / 2, GY = 112;
// [emoji, vi, en, giá, cấp thị trấn cần, mô tả vi, en]
const B = { house: ['🏠', 'Nhà ở', 'House', 30, 1, 'Dân +5/cấp, vui thì thêm dân', '+5 people per level, more if happy'], shop: ['🏪', 'Cửa hàng', 'Shop', 80, 1, 'Thu tiền theo dân ở 8 ô quanh', 'Earns from people in the 8 tiles around'],
  park: ['🌳', 'Công viên', 'Park', 60, 1, '+1 niềm vui cho 8 ô quanh', '+1 happiness to the 8 tiles around'], factory: ['🏭', 'Nhà máy', 'Factory', 250, 2, 'Ra nhiều tiền, −1 vui quanh nó', 'Big income, −1 happiness nearby'],
  school: ['🏫', 'Trường học', 'School', 900, 3, '+10% thu nhập toàn thị trấn mỗi cấp', '+10% town income per level'], fountain: ['⛲', 'Đài phun nước', 'Fountain', 2500, 4, '+2 vui trong bán kính 2', '+2 happiness within 2 tiles'],
  market: ['🏬', 'Trung tâm thương mại', 'Mall', 8000, 5, 'Như cửa hàng nhưng bán kính 2', 'Like a shop but reaches 2 tiles'], hospital: ['🏥', 'Bệnh viện', 'Hospital', 20000, 6, '+1 vui bán kính 2, nhà quanh +1 cấp tối đa', '+1 happiness within 2, nearby houses max level +1'],
  stadium: ['🏟️', 'Sân vận động', 'Stadium', 60000, 7, 'Thu tiền theo tổng dân số', 'Earns from total population'], tower: ['🗼', 'Tháp Bông', 'Bông Tower', 250000, 8, 'Biểu tượng: +50% mọi thu nhập', 'Landmark: +50% all income'] };
const RANK = [[0, 'Xóm nhỏ', 'Hamlet'], [25, 'Làng', 'Village'], [80, 'Thị trấn', 'Town'], [200, 'Thị xã', 'Township'], [500, 'Thành phố nhỏ', 'Small city'], [1200, 'Thành phố', 'City'], [3000, 'Thành phố lớn', 'Big city'], [7000, 'Đô thị', 'Metropolis'], [16000, 'Siêu đô thị', 'Megacity'], [40000, 'Kỳ quan', 'Wonder city']];
const MAXL = 10, upCost = (k, l) => Math.round(B[k][3] * Math.pow(5, l));
const landCost = (i) => { const x = i % N, y = (i / N) | 0, d = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)) - 1.5; return Math.round(50 * Math.pow(5, d)); };
const near = (i, r) => { const x = i % N, y = (i / N) | 0, o = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) o.push(ny * N + nx); } return o; };
function calc(st) { const g = st.g, hap = Array(N * N).fill(0), pop = Array(N * N).fill(0), cap = Array(N * N).fill(MAXL);
  g.forEach((b, i) => { if (!b) return; if (b.k === 'park') near(i, 1).forEach((j) => (hap[j] += b.l)); if (b.k === 'factory') near(i, 1).forEach((j) => (hap[j] -= 1)); if (b.k === 'fountain') near(i, 2).forEach((j) => (hap[j] += 2 * b.l)); if (b.k === 'hospital') near(i, 2).forEach((j) => { hap[j] += b.l; cap[j] = MAXL + 2; }); if (b.k === 'school') near(i, 1).forEach((j) => (hap[j] += 1)); });
  let P = 0; g.forEach((b, i) => { if (b && b.k === 'house') { pop[i] = Math.round(5 * b.l * Math.pow(1.12, b.l - 1) * (1 + 0.25 * Math.max(-2, Math.min(5, hap[i])))); P += pop[i]; } });
  let inc = P * 0.02, school = 0, tower = 1; g.forEach((b, i) => { if (!b) return; const pn = (r) => near(i, r).reduce((a, j) => a + pop[j], 0);
    if (b.k === 'shop') inc += 0.03 * pn(1) * b.l; if (b.k === 'market') inc += 0.05 * pn(2) * b.l; if (b.k === 'factory') inc += 2 * b.l * Math.pow(1.5, b.l - 1); if (b.k === 'stadium') inc += 0.01 * P * b.l; if (b.k === 'school') school += 0.1 * b.l; if (b.k === 'tower') tower = 1.5 + 0.1 * (b.l - 1); });
  return { hap, pop, cap, P, inc: inc * (1 + school) * tower * (1 + st.stars * 0.1) }; }
let CC = null;
const bCost = (st, k) => Math.round(B[k][3] * Math.pow(1.4, st.g.filter((b) => b && b.k === k).length));
const rankOf = (P) => { let r = 0; RANK.forEach((q, i) => { if (P >= q[0]) r = i; }); return r; };
idle({
  W, H, wide: { top: 110, bot: 0 }, version: 1,
  init() { const st = { g: Array(N * N).fill(null), land: Array(N * N).fill(0), coins: 60, life: 0, best: 0, rank: 0, stars: 0 }; for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) st.land[y * N + x] = 1; st.g[3 * N + 3] = { k: 'house', l: 1 }; return st; },
  tick(st, dt) { const c = CC || (CC = calc(st)); st.coins += c.inc * dt; st.life += c.inc * dt; },
  score: (st) => st.best,
  offlineMsg: (st, secs, b) => (st.coins > b.coins ? T('Trong ', 'In ') + dur(secs) + T(' vắng mặt, thị trấn thu được\n', ' away your town collected\n') + '🪙 ' + big(st.coins - b.coins) : ''),
  click(id, st, ui, api, px, py) { const re = () => { CC = calc(st); const P = CC.P; if (P > st.best) st.best = P; const r = rankOf(P); if (r > st.rank) { st.rank = r; api.toast(T('Thăng hạng: ', 'New rank: ') + T(RANK[r][1], RANK[r][2]) + ' 🎉'); Hub.sound.play('record'); } if (P >= 1000) Hub.unlock('pop1000'); if (st.rank >= 5) Hub.unlock('city'); if (st.land.every(Boolean)) Hub.unlock('land'); };
    if (id === 'grid') { const x = Math.floor((px - GX) / TS), y = Math.floor((py - GY) / TS); if (x < 0 || y < 0 || x >= N || y >= N) return; const i = y * N + x; ui.sel = i; ui.menu = st.land[i] ? (st.g[i] ? 'bld' : 'build') : 'land'; Hub.sound.play('click'); return; }
    if (id === 'close') { ui.menu = null; ui.sel = -1; return; }
    if (id === 'buyland') { const i = ui.sel, c = landCost(i); if (st.coins < c) return Hub.sound.play('error'); st.coins -= c; st.land[i] = 1; ui.menu = 'build'; Hub.sound.play('unlock'); re(); return; }
    if (id.startsWith('b_')) { const k = id.slice(2), c = bCost(st, k); if (st.coins < c || st.g[ui.sel] || B[k][4] > st.rank + 1) return Hub.sound.play('error'); if (k === 'tower' && st.g.some((b) => b && b.k === 'tower')) { api.toast(T('Chỉ xây được một Tháp Bông', 'Only one Bông Tower')); return; }
      st.coins -= c; st.g[ui.sel] = { k, l: 1 }; ui.menu = null; ui.pop = { i: ui.sel, t: 0.4 }; Hub.sound.play('bonus'); api.P.burst(GX + (ui.sel % N) * TS + TS / 2, GY + Math.floor(ui.sel / N) * TS + TS / 2, '#f2c14e', 12); if (k === 'tower') Hub.unlock('tower'); re(); return; }
    if (id === 'up') { const b = st.g[ui.sel]; if (!b) return; const cap = CC.cap[ui.sel], mx = b.k === 'house' ? cap : MAXL, c = upCost(b.k, b.l); if (b.l >= mx || st.coins < c) return Hub.sound.play('error'); st.coins -= c; b.l++; ui.pop = { i: ui.sel, t: 0.4 }; Hub.sound.play('unlock'); if (b.l >= 5) Hub.unlock('lv5'); re(); return; }
    if (id === 'del') { const b = st.g[ui.sel]; if (!b) return; if (ui.delAsk !== ui.sel) { ui.delAsk = ui.sel; api.toast(T('Bấm lần nữa để phá dỡ (hoàn 50%)', 'Tap again to demolish (50% refund)')); return; } let spent = B[b.k][3]; for (let l = 1; l < b.l; l++) spent += upCost(b.k, l); st.coins += Math.round(spent / 2); st.g[ui.sel] = null; ui.delAsk = -1; ui.menu = null; Hub.sound.play('pop'); re(); return; }
    if (id === 'renew') { const s = Math.floor(Math.pow(st.best / 250, 0.75)); if (s <= st.stars) return; ui.confirm = true; return; } if (id === 'no') { ui.confirm = false; return; }
    if (id === 'yes') { const s = Math.floor(Math.pow(st.best / 250, 0.75)); const keep = { stars: s, best: st.best, life: st.life }; Object.assign(st, this.init(), keep); CC = null; ui.confirm = false; ui.menu = null; Hub.unlock('renew'); Hub.sound.play('win'); api.save(); return; }
    if (id === 'info') { ui.menu = ui.menu === 'info' ? null : 'info'; return; }
  },
  key(c, st, ui) { if (c === 'Escape') { ui.menu = null; ui.sel = -1; ui.confirm = false; } },
  draw(ctx, st, ui, api) { if (!CC) CC = calc(st); const c = CC;
    SKY(ctx);
    ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.roundRect(8, 11, W - 16, 62, 16); ctx.fill(); panel(ctx, 8, 8, W - 16, 62, 16, '#fff'); bong(ctx, 34, 40, 15);
    text(ctx, '🪙 ' + big(st.coins), 58, 32, 18, '#352d5c', 'left', 900); text(ctx, '+' + big(c.inc) + T('/giây', '/s') + '   👥 ' + big(c.P), 58, 54, 11.5, '#8a83a8', 'left', 800);
    const r = st.rank, nx = RANK[r + 1]; text(ctx, T(RANK[r][1], RANK[r][2]), W - 20, 30, 13, '#6c58bf', 'right', 900); if (nx) { panel(ctx, W - 120, 42, 100, 8, 4, '#ece6fb'); panel(ctx, W - 120, 42, Math.max(8, 100 * Math.min(1, c.P / nx[0])), 8, 4, '#7b68c8'); text(ctx, '→ ' + big(nx[0]) + ' 👥', W - 20, 62, 9.5, '#8a83a8', 'right', 800); }
    api.btn('info', 8, 76, 110, 30, T('⭐ Xây lại', '⭐ Rebuild') + (st.stars ? ' ' + st.stars : ''), { bg: '#f2c14e', fg: '#352d5c', size: 11.5 });
    text(ctx, Hub.isTouch ? T('Chạm ô để xây · chạm nhà để nâng cấp', 'Tap a tile to build · tap a building to upgrade') : T('Bấm ô để xây · bấm công trình để nâng cấp', 'Click a tile to build · click a building to upgrade'), 128, 96, 10, '#655e85', 'left', 700);
    // lưới
    if (!LAND) LAND = baked(W, H, (q) => drawLand(q, LAND.land)); LAND.land = st.land; LAND(ctx, st.land.join(''));
    for (let i = 0; i < N * N; i++) { const x = GX + (i % N) * TS, y = GY + Math.floor(i / N) * TS, b = st.g[i];
      if (!st.land[i]) continue;
      const h = c.hap[i]; if (ui.showHap && h) { ctx.fillStyle = h > 0 ? 'rgba(63,180,122,' + Math.min(0.5, h * 0.1) + ')' : 'rgba(232,83,111,' + Math.min(0.5, -h * 0.2) + ')'; ctx.fillRect(x, y, TS, TS); }
      if (b) { const s = ui.pop && ui.pop.i === i ? 1 + ui.pop.t : 1; shadow(ctx, x + TS / 2, y + TS - 9, 14, 4, 0.22); if (b.k === 'tower' || b.k === 'fountain') glow(ctx, x + TS / 2, y + TS / 2, 30, '#fff3b0', 0.4 + Math.sin(ui.t * 3) * 0.15); ctx.save(); ctx.translate(x + TS / 2, y + TS / 2); ctx.scale(s, s); text(ctx, B[b.k][0], 0, 9, 25, '#000', 'center', 400); ctx.restore();
        if (b.l > 1) { ctx.fillStyle = 'rgba(53,45,92,.55)'; ctx.beginPath(); ctx.roundRect(x + 2, y + TS - 9, Math.min(TS - 4, b.l * 6 + 3), 8, 4); ctx.fill(); for (let k = 0; k < b.l; k++) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x + 6 + k * 6, y + TS - 5, 2.3, 0, 7); ctx.fill(); } }
        if (b.k === 'house' && c.hap[i] > 0) text(ctx, '♥', x + TS - 7, y + 11, 9, '#e8536f', 'center', 900); if (b.k === 'house' && c.hap[i] < 0) text(ctx, '☹', x + TS - 7, y + 11, 10, '#655e85', 'center', 900); } }
    if (ui.sel >= 0 && ui.menu) { const x = GX + (ui.sel % N) * TS, y = GY + Math.floor(ui.sel / N) * TS; const pu = 1 + Math.sin(ui.t * 6) * 0.5; ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x + 1.5 - pu, y + 1.5 - pu, TS - 3 + pu * 2, TS - 3 + pu * 2, 6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; ctx.stroke(); }
    api.btn('grid', GX, GY, N * TS, N * TS, '', { hidden: true });
    if (!ui.ct || ui.t > ui.ct) { ui.ct = ui.t + 2.6; const earn = []; st.g.forEach((b, i) => { if (b && b.k !== 'house' && b.k !== 'park' && b.k !== 'fountain') earn.push(i); }); if (earn.length && c.inc > 0 && !ui.menu) { const i = earn[(Math.random() * earn.length) | 0]; api.P.text(GX + (i % N) * TS + TS / 2, GY + Math.floor(i / N) * TS + 4, '+' + big(c.inc * 2.6 / earn.length), '#e0a21e'); } }
    if (ui.pop) { ui.pop.t -= 1 / 60; if (ui.pop.t <= 0) ui.pop = null; }
    // bảng dưới
    const yb = GY + N * TS + 10; ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.roundRect(8, yb + 3, W - 16, H - yb - 8, 16); ctx.fill(); panel(ctx, 8, yb, W - 16, H - yb - 8, 16, '#fff'); ui.showHap = ui.menu === 'build' || ui.menu === 'bld';
    if (!ui.menu) { text(ctx, T('Thị trấn của Bông', "Bông's town"), 20, yb + 26, 14, '#352d5c', 'left', 900); text(ctx, T('Dân vui (♥) thì nhà đông người hơn. Cửa hàng cạnh nhiều nhà', 'Happy homes (♥) hold more people. Shops next to many'), 20, yb + 50, 10.5, '#655e85', 'left', 700); text(ctx, T('thì thu nhiều tiền. Nhà máy kiếm đậm nhưng ồn ào.', 'houses earn more. Factories pay well but are noisy.'), 20, yb + 66, 10.5, '#655e85', 'left', 700);
      text(ctx, T('Hạng tiếp theo mở công trình mới.', 'Each new rank unlocks new buildings.'), 20, yb + 86, 10.5, '#8a83a8', 'left', 700); }
    if (ui.menu === 'land') { const cst = landCost(ui.sel); text(ctx, T('🌲 Đất rừng', '🌲 Wild land'), 20, yb + 28, 14, '#352d5c', 'left', 900); text(ctx, T('Khai hoang để mở rộng thị trấn', 'Clear it to grow your town'), 20, yb + 50, 11, '#655e85', 'left', 700);
      api.btn('buyland', W - 150, yb + 14, 130, 44, T('Khai hoang\n🪙', 'Clear land\n🪙') + big(cst), { bg: st.coins >= cst ? '#3fb47a' : '#c9c3dd', size: 12.5 }); api.btn('close', W - 150, yb + 64, 130, 32, T('Đóng', 'Close'), { bg: '#ece6fb', fg: '#6c58bf', size: 12 }); }
    if (ui.menu === 'build') { const ks = Object.keys(B); ks.forEach((k, j) => { const x = 14 + (j % 5) * 67, y = yb + 8 + Math.floor(j / 5) * 58, b = B[k], lock = b[4] > st.rank + 1;
        const bc = bCost(st, k); api.btn('b_' + k, x, y, 63, 54, '', { bg: lock ? '#ece8f3' : st.coins >= bc ? '#efe9ff' : '#f6f4fa', r: 10, ring: !lock && st.coins >= bc ? '#7b68c8' : null }); text(ctx, lock ? '🔒' : b[0], x + 31, y + 27, lock ? 15 : 21, '#000', 'center', 400); text(ctx, lock ? T(RANK[b[4] - 1][1], RANK[b[4] - 1][2]) : '🪙' + big(bc), x + 31, y + 47, 9, '#655e85', 'center', 800); });
      const hk = ui.hover; text(ctx, T('Chọn công trình để xây', 'Pick a building'), W / 2, H - 14, 10, '#8a83a8', 'center', 700); }
    if (ui.menu === 'bld') { const b = st.g[ui.sel], d = B[b.k], mx = b.k === 'house' ? c.cap[ui.sel] : MAXL, uc = upCost(b.k, b.l);
      text(ctx, d[0] + ' ' + T(d[1], d[2]) + T(' · cấp ', ' · lv ') + b.l + '/' + mx, 20, yb + 26, 14, '#352d5c', 'left', 900); text(ctx, T(d[5], d[6]), 20, yb + 46, 10.5, '#655e85', 'left', 700);
      const info = b.k === 'house' ? '👥 ' + c.pop[ui.sel] + '  ·  ' + T('niềm vui ', 'happiness ') + c.hap[ui.sel] : b.k === 'shop' || b.k === 'market' ? T('Dân xung quanh: ', 'People nearby: ') + near(ui.sel, b.k === 'shop' ? 1 : 2).reduce((a, j) => a + c.pop[j], 0) : T('Niềm vui ô này: ', 'Tile happiness: ') + c.hap[ui.sel];
      text(ctx, info, 20, yb + 66, 11, '#6c58bf', 'left', 800);
      api.btn('up', 20, yb + 78, 150, 34, b.l >= mx ? T('Cấp tối đa', 'Max level') : T('Nâng cấp 🪙', 'Upgrade 🪙') + big(uc), { bg: b.l < mx && st.coins >= uc ? '#3fb47a' : '#c9c3dd', size: 12, disabled: b.l >= mx });
      api.btn('del', 178, yb + 78, 80, 34, T('Phá dỡ', 'Demolish'), { bg: ui.delAsk === ui.sel ? '#e8536f' : '#f3d6dc', fg: ui.delAsk === ui.sel ? '#fff' : '#a33b5b', size: 11.5 }); api.btn('close', 264, yb + 78, 76, 34, T('Đóng', 'Close'), { bg: '#ece6fb', fg: '#6c58bf', size: 12 }); }
    if (ui.menu === 'info') { const s = Math.floor(Math.pow(st.best / 250, 0.75)), gain = s - st.stars; text(ctx, T('⭐ Xây lại từ đầu', '⭐ Start a new town'), 20, yb + 26, 14, '#352d5c', 'left', 900);
      text(ctx, T('Sao hiện có: ', 'Stars: ') + st.stars + T(' (+10% thu nhập mỗi sao)', ' (+10% income each)'), 20, yb + 48, 11, '#655e85', 'left', 700); text(ctx, T('Dân số kỷ lục ', 'Record population ') + big(st.best) + ' → ' + s + ' ⭐', 20, yb + 66, 11, '#655e85', 'left', 700);
      api.btn('renew', 20, yb + 78, 200, 34, gain > 0 ? T('Xây lại, nhận +', 'Rebuild for +') + gain + ' ⭐' : T('Cần thêm dân số', 'Need more people'), { bg: gain > 0 ? '#f2c14e' : '#c9c3dd', fg: '#352d5c', size: 12, disabled: gain < 1 }); api.btn('close', 228, yb + 78, 112, 34, T('Đóng', 'Close'), { bg: '#ece6fb', fg: '#6c58bf', size: 12 }); }
    if (ui.confirm) { ctx.fillStyle = 'rgba(53,45,92,.5)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 220, W - 60, 160, 18, '#fff'); text(ctx, T('Xây thị trấn mới?', 'Start a new town?'), W / 2, 262, 18, '#352d5c', 'center', 900); text(ctx, T('Công trình và xu trở về ban đầu, giữ sao.', 'Buildings and coins reset; stars stay.'), W / 2, 290, 12, '#655e85', 'center', 700);
      api.btn('no', 50, 318, 120, 42, T('Thôi', 'Cancel'), { bg: '#ece6fb', fg: '#6c58bf' }); api.btn('yes', W - 170, 318, 120, 42, T('Đồng ý', 'Confirm'), { bg: '#3fb47a' }); }
  }
});

function drawLand(c, land) { c.fillStyle = 'rgba(53,45,92,.18)'; c.beginPath(); c.roundRect(GX - 6, GY - 2, N * TS + 12, N * TS + 12, 14); c.fill(); c.fillStyle = '#8dbb7f'; c.beginPath(); c.roundRect(GX - 6, GY - 6, N * TS + 12, N * TS + 12, 14); c.fill();
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N * N; i++) { const x = GX + (i % N) * TS, y = GY + Math.floor(i / N) * TS, ch = (i + Math.floor(i / N)) % 2;
    if (!land[i]) { c.fillStyle = ch ? '#8fbf84' : '#86b77b'; c.fillRect(x, y, TS, TS); for (let k = 0; k < 2; k++) { const tx = x + 11 + k * 18 + rnd() * 4, ty = y + 26 + (k ? -8 : 2); c.fillStyle = 'rgba(30,50,30,.18)'; c.beginPath(); c.ellipse(tx, ty + 9, 7, 2.5, 0, 0, 7); c.fill(); c.fillStyle = '#6b4a2e'; c.fillRect(tx - 1.2, ty + 2, 2.4, 6); for (let j = 0; j < 3; j++) { c.fillStyle = j ? (j === 1 ? '#3d8a4c' : '#4fa35d') : '#2f7340'; c.beginPath(); c.moveTo(tx, ty - 12 + j * 5); c.lineTo(tx - 8 + j, ty + 3 - j * 2); c.lineTo(tx + 8 - j, ty + 3 - j * 2); c.closePath(); c.fill(); } } continue; }
    const gg = c.createLinearGradient(x, y, x, y + TS); gg.addColorStop(0, ch ? '#d2edc2' : '#c9e8b6'); gg.addColorStop(1, ch ? '#c2e3ae' : '#b9dda4'); c.fillStyle = gg; c.fillRect(x, y, TS, TS);
    c.strokeStyle = 'rgba(80,140,70,.35)'; c.lineWidth = 1; for (let k = 0; k < 5; k++) { const bx = x + 4 + rnd() * (TS - 8), by = y + 6 + rnd() * (TS - 10); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 1, by - 3); c.moveTo(bx + 2, by); c.lineTo(bx + 3.5, by - 2.5); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.strokeRect(x + 0.5, y + 0.5, TS - 1, TS - 1); }
  // mép đất đã mở: viền sáng
  c.strokeStyle = 'rgba(255,250,220,.9)'; c.lineWidth = 2; for (let i = 0; i < N * N; i++) { if (!land[i]) continue; const xx = i % N, yy = (i / N) | 0, x = GX + xx * TS, y = GY + yy * TS; c.beginPath(); if (yy === 0 || !land[i - N]) { c.moveTo(x, y); c.lineTo(x + TS, y); } if (yy === N - 1 || !land[i + N]) { c.moveTo(x, y + TS); c.lineTo(x + TS, y + TS); } if (xx === 0 || !land[i - 1]) { c.moveTo(x, y); c.lineTo(x, y + TS); } if (xx === N - 1 || !land[i + 1]) { c.moveTo(x + TS, y); c.lineTo(x + TS, y + TS); } c.stroke(); } }
