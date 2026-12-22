// Tiệm Bánh Bông – nướng bánh kiếm xu, mua thêm lò, thuê thợ để tiệm tự chạy, mở loại bánh mới và đổi danh tiếng lấy hệ số vĩnh viễn. Vẫn nướng khi bạn vắng mặt!
import { idle, big, dur, Hub, T, text, panel, bong } from './idle.js';
const W = 360, H = 600;
const P = [ // [emoji, vi, en, giá gốc, thời gian (s), doanh thu gốc, giá thuê thợ]
  ['🥖', 'Bánh mì', 'Baguette', 4, 1.2, 1, 60], ['🍪', 'Bánh quy', 'Cookies', 60, 3, 60, 900], ['🧁', 'Cupcake', 'Cupcakes', 720, 6, 540, 9e3], ['🍩', 'Donut', 'Donuts', 8640, 12, 4320, 9e4],
  ['🥐', 'Sừng bò', 'Croissants', 103680, 24, 51840, 9e5], ['🍮', 'Pudding', 'Pudding', 1244160, 48, 622080, 9e6], ['🎂', 'Bánh kem', 'Cakes', 14929920, 96, 7464960, 9e7], ['🥮', 'Bánh trung thu', 'Mooncakes', 179159040, 192, 89579520, 9e8]];
const UPG = [[0, 3, 2.5e3], [1, 3, 5e4], [2, 3, 6e5], [3, 3, 7e6], [4, 3, 9e7], [5, 3, 1e9], [6, 3, 1.3e10], [7, 3, 1.6e11], [-1, 3, 5e11], [-1, 3, 5e13], [-1, 5, 5e15]]; // [dòng (-1 = tất cả), hệ số, giá]
const MS = [25, 50, 100, 200, 300, 400];
const FX = []; // mẻ bánh vừa ra lò (chỉ để vẽ hiệu ứng xu bay lên khi đang xem)
const cost = (i, lv, n) => { const b = P[i][3], r = 1.07 + i * 0.01; return b * Math.pow(r, lv) * (Math.pow(r, n) - 1) / (r - 1); };
const maxBuy = (i, lv, coins) => { let n = 0; while (n < 1000 && cost(i, lv, n + 1) <= coins) n++; return n; };
const speedMul = (lv) => Math.pow(2, MS.filter((m) => lv >= m).length);
function mult(st, i) { let m = (1 + st.stars * 0.05) * (st.fz > 0 ? 7 : 1); /* [w21] Giờ cao điểm ×7 */ for (const k of st.ups) { const u = UPG[k]; if (u[0] === i || u[0] === -1) m *= u[1]; } return m; }
const timeOf = (st, i) => P[i][4] / speedMul(st.lv[i]);
const rev = (st, i) => P[i][5] * st.lv[i] * mult(st, i);
const income = (st) => P.reduce((a, p, i) => a + (st.mgr[i] && st.lv[i] ? rev(st, i) / timeOf(st, i) : 0), 0);
const starsFor = (st) => Math.floor(150 * Math.sqrt(st.life / 1e13));
idle({
  W, H, wide: { top: 110, bot: 0 }, version: 1,
  init: () => ({ coins: 4, life: 0, lv: [1, 0, 0, 0, 0, 0, 0, 0], mgr: [0, 0, 0, 0, 0, 0, 0, 0], prog: [0, 0, 0, 0, 0, 0, 0, 0], run: [0, 0, 0, 0, 0, 0, 0, 0], ups: [], stars: 0, buy: 0, resets: 0 }),
  tick(st, dt) { if (st.fz > 0) st.fz = Math.max(0, st.fz - dt); for (let i = 0; i < P.length; i++) { if (!st.lv[i] || (!st.run[i] && !st.mgr[i])) continue; const t = timeOf(st, i); st.prog[i] += dt;
    if (st.prog[i] >= t) { const n = st.mgr[i] ? Math.floor(st.prog[i] / t) : 1; const g = rev(st, i) * n; st.coins += g; st.life += g; if (FX.length < 16) FX.push([i, g]); st.prog[i] = st.mgr[i] ? st.prog[i] - n * t : 0; if (!st.mgr[i]) st.run[i] = 0; } } },
  frame(dt, st, ui, api) { // [w21] Khách VIP mang bánh vàng ghé tiệm mỗi 1–2 phút (chỉ khi đang xem): chạm trong 12 giây để nhận Giờ cao điểm ×7 hoặc túi xu lớn
    ui.gn = (ui.gn ?? 40 + Math.random() * 30) - dt; if (ui.gn <= 0 && !ui.gp && ui.tab === 0) { ui.gp = { x: 60 + Math.random() * (W - 120), y: 150 + Math.random() * 330, t: 0 }; ui.gn = 70 + Math.random() * 60; Hub.sound.tone(1320, 0.08, 'triangle', 0.06); }
    if (ui.gp) { ui.gp.t += dt; if (ui.gp.t > 12) ui.gp = null; } if (FX.length > 6) FX.splice(0, FX.length - 6); while (FX.length) { const [i, g] = FX.shift(); if (ui.tab !== 0) continue; const y = 112 + i * 55; api.P.text(34 + Math.random() * 12, y + 8, '+' + big(g), '#e0a526'); if (!st.mgr[i] || Math.random() < 0.25) api.P.burst(34, y + 26, '#f5c542', 5, 70, 160); } ui.coinPop = Math.max(0, (ui.coinPop || 0) - dt * 3); if (st.coins > (ui.lastCoins || 0) + 0.5) ui.coinPop = 1; ui.lastCoins = st.coins; },
  score: (st) => Math.min(1e15, st.life),
  offlineMsg: (st, secs, b) => (st.coins - b.coins > 0 ? T('Trong ', 'In ') + dur(secs) + T(' vắng mặt, thợ đã nướng được\n', ' away your bakers earned\n') + '🪙 ' + big(st.coins - b.coins) : ''),
  click(id, st, ui, api) {
    if (id.startsWith('tab')) { ui.tab = +id.slice(3); Hub.sound.play('click'); return; }
    if (id === 'buymode') { st.buy = (st.buy + 1) % 3; Hub.sound.play('click'); return; }
    if (id.startsWith('bake')) { const i = +id.slice(4); if (!st.lv[i] || st.run[i] || st.mgr[i]) return; st.run[i] = 1; st.prog[i] = 0; Hub.sound.tone(500 + i * 40, 0.05, 'triangle', 0.06); return; }
    if (id.startsWith('buy')) { const i = +id.slice(3), n = st.buy === 0 ? 1 : st.buy === 1 ? 10 : Math.max(1, maxBuy(i, st.lv[i], st.coins)), c = cost(i, st.lv[i], n); if (st.coins < c) return Hub.sound.play('error');
      const before = speedMul(st.lv[i]); st.coins -= c; st.lv[i] += n; Hub.sound.play('bonus'); if (speedMul(st.lv[i]) > before && !(ui.tt > ui.t - 2)) { ui.tt = ui.t; Hub.toast(P[i][0] + T(' Nhanh gấp đôi!', ' Twice as fast!')); Hub.sound.play('record'); }
      if (i === 7) Hub.unlock('moon'); if (st.lv.reduce((a, b) => a + b, 0) >= 1000) Hub.unlock('ovens'); return; }
    if (id.startsWith('mgr')) { const i = +id.slice(3); if (st.coins < P[i][6] || st.mgr[i]) return; st.coins -= P[i][6]; st.mgr[i] = 1; Hub.sound.play('unlock'); if (st.mgr.every(Boolean)) Hub.unlock('staff'); return; }
    if (id.startsWith('up')) { const k = +id.slice(2); if (st.ups.includes(k) || st.coins < UPG[k][2]) return; st.coins -= UPG[k][2]; st.ups.push(k); Hub.sound.play('unlock'); return; }
    if (id === 'prestige') { const s = starsFor(st) - st.stars; if (s < 1) return; ui.confirm = true; return; }
    if (id === 'yes') { const s = starsFor(st); const keep = { stars: s, resets: st.resets + 1, life: st.life, buy: st.buy }; Object.assign(st, { coins: 4, lv: [1, 0, 0, 0, 0, 0, 0, 0], mgr: [0, 0, 0, 0, 0, 0, 0, 0], prog: [0, 0, 0, 0, 0, 0, 0, 0], run: [0, 0, 0, 0, 0, 0, 0, 0], ups: [] }, keep); ui.confirm = false; ui.tab = 0; Hub.sound.play('win'); Hub.unlock('fame'); api.save(); return; }
    if (id === 'no') { ui.confirm = false; return; }
    if (id === 'gold' && ui.gp) { const g = ui.gp; ui.gp = null; st.golds = (st.golds || 0) + 1; if (st.golds >= 10) Hub.unlock('vip'); api.P.burst(g.x, g.y, '#f2c14e', 24, 180, 120);
      if (Math.random() < 0.55 || !income(st)) { st.fz = (st.fz || 0) + 30; Hub.sound.play('record'); Hub.toast(T('🔥 Giờ cao điểm! Doanh thu ×7 trong 30 giây – nướng liên tục!', '🔥 Rush hour! Income ×7 for 30 s – keep baking!')); }
      else { const v = Math.max(50, Math.min(income(st) * 900, st.coins * 0.25 + income(st) * 60)); st.coins += v; st.life += v; Hub.sound.play('coin'); Hub.toast(T('💰 Khách VIP boa ', '💰 VIP tip: ') + '🪙' + big(v)); } return; }
  },
  key(c, st, ui, api) { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(c); if (i >= 0 && ui.tab === 0) this.click('bake' + i, st, ui, api); if (c === 'KeyB') this.click('buymode', st, ui, api); },
  draw(ctx, st, ui, api) {
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fff3e6'); bg.addColorStop(1, '#fde8ef'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // đầu trang
    panel(ctx, 8, 8, W - 16, 58, 16, '#fff'); bong(ctx, 38, 37, 17, { c: '#fff' }); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(38, 19, 13, 7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#e6def5'; ctx.stroke();
    text(ctx, '🪙 ' + big(st.coins), 66, 34, 20 + (ui.coinPop || 0) * 2, '#352d5c', 'left', 900); text(ctx, '+' + big(income(st)) + T('/giây', '/s') + (st.stars ? '  ·  ⭐ ' + st.stars + ' (+' + st.stars * 5 + '%)' : ''), 66, 54, 11.5, '#8a83a8', 'left', 800);
    const tabs = [T('🧁 Tiệm', '🧁 Shop'), T('✨ Nâng cấp', '✨ Upgrades'), T('⭐ Danh tiếng', '⭐ Fame')];
    tabs.forEach((l, i) => api.btn('tab' + i, 8 + i * 116, 72, 112, 34, l, { bg: ui.tab === i ? '#6c58bf' : '#ece6fb', fg: ui.tab === i ? '#fff' : '#6c58bf', size: 12.5 }));
    if (ui.tab === 0) {
      api.btn('buymode', W - 110, H - 44, 102, 34, T('Mua ×', 'Buy ×') + ['1', '10', 'Max'][st.buy], { bg: '#f2c14e', fg: '#352d5c', size: 12.5 });
      text(ctx, st.fz > 0 ? T('🔥 Giờ cao điểm ×7 · còn ', '🔥 Rush hour ×7 · ') + Math.ceil(st.fz) + 's' : T('Chạm bánh để nướng · thuê thợ để tự động', 'Tap a pastry to bake · hire a baker to automate'), 10, H - 22, st.fz > 0 ? 12.5 : 10.5, st.fz > 0 ? '#e8536f' : '#8a83a8', 'left', st.fz > 0 ? 900 : 700);
      for (let i = 0; i < P.length; i++) { const y = 112 + i * 55, p = P[i], lv = st.lv[i], unlocked = i === 0 || st.lv[i - 1] > 0;
        panel(ctx, 8, y, W - 16, 51, 12, unlocked ? '#fff' : 'rgba(255,255,255,.5)');
        if (!unlocked) { text(ctx, '🔒 ' + T(p[1], p[2]), 20, y + 31, 13, '#b5aed0', 'left', 800); continue; }
        api.btn('bake' + i, 12, y + 4, 44, 43, '', { bg: st.run[i] || st.mgr[i] ? '#ffe9c7' : '#f6efe3', r: 10, disabled: !lv });
        text(ctx, p[0], 34, y + 35, 24, '#000', 'center', 400);
        text(ctx, T(p[1], p[2]) + (lv ? ' · ' + lv : ''), 62, y + 18, 12.5, '#352d5c', 'left', 900);
        const t = timeOf(st, i), pr = lv ? Math.min(1, st.prog[i] / t) : 0; panel(ctx, 62, y + 25, 130, 9, 4.5, '#ece6fb'); if (pr > 0) panel(ctx, 62, y + 25, Math.max(9, 130 * pr), 9, 4.5, '#f29c3c');
        text(ctx, lv ? '🪙' + big(rev(st, i)) + ' · ' + (t < 1 ? t.toFixed(2) + 's' : t < 10 ? t.toFixed(1) + 's' : dur(t)) : T('Chưa có lò', 'No oven yet'), 62, y + 46, 10, '#8a83a8', 'left', 700);
        const n = st.buy === 0 ? 1 : st.buy === 1 ? 10 : Math.max(1, maxBuy(i, lv, st.coins)), c = cost(i, lv, n);
        if (!st.mgr[i] && lv) api.btn('mgr' + i, 196, y + 8, 46, 35, T('Thợ\n', 'Hire\n') + big(P[i][6]), { bg: st.coins >= P[i][6] ? '#3fb47a' : '#c9c3dd', size: 10.5, r: 9 });
        else if (st.mgr[i]) text(ctx, '👩‍🍳', 219, y + 34, 20, '#000', 'center', 400);
        api.btn('buy' + i, 246, y + 6, 98, 39, (lv ? T('+', '+') + n + T(' lò', ' ovens') : T('Mở', 'Unlock')) + '\n🪙' + big(c), { bg: st.coins >= c ? '#6c58bf' : '#c9c3dd', size: 11.5, r: 10 });
        const nm = MS.find((m) => lv < m); if (nm && lv) { ctx.fillStyle = '#f2c14e'; ctx.fillRect(62, y + 36, 130 * Math.min(1, lv / nm), 2); } } }
    if (ui.tab === 1) { text(ctx, T('Mỗi nâng cấp nhân doanh thu vĩnh viễn (tới khi đổi danh tiếng)', 'Each upgrade multiplies income (until you trade for fame)'), W / 2, 126, 10.5, '#8a83a8', 'center', 700);
      let row = 0; UPG.forEach((u, k) => { if (st.ups.includes(k)) return; if (row >= 8) return; const y = 136 + row++ * 54; panel(ctx, 8, y, W - 16, 48, 12, '#fff'); text(ctx, (u[0] < 0 ? '🌟' : P[u[0]][0]) + ' ' + (u[0] < 0 ? T('Mọi loại bánh', 'All pastries') : T(P[u[0]][1], P[u[0]][2])) + ' ×' + u[1], 20, y + 30, 13.5, '#352d5c', 'left', 900);
        api.btn('up' + k, W - 118, y + 7, 104, 34, '🪙 ' + big(u[2]), { bg: st.coins >= u[2] ? '#3fb47a' : '#c9c3dd', size: 12.5 }); });
      if (row === 0) text(ctx, T('Đã mua hết nâng cấp! 🎉', 'All upgrades bought! 🎉'), W / 2, 240, 15, '#6c58bf', 'center', 900); }
    if (ui.tab === 2) { const s = starsFor(st), gain = s - st.stars; panel(ctx, 20, 130, W - 40, 300, 18, '#fff');
      text(ctx, '⭐', W / 2, 190, 44, '#000', 'center', 400); text(ctx, T('Danh tiếng hiện có: ', 'Current fame: ') + st.stars, W / 2, 230, 16, '#352d5c', 'center', 900);
      text(ctx, T('Mỗi sao: +5% doanh thu mãi mãi', 'Each star: +5% income forever'), W / 2, 254, 12, '#655e85', 'center', 700);
      text(ctx, T('Tổng xu đã kiếm: ', 'Lifetime coins: ') + big(st.life), W / 2, 284, 12, '#655e85', 'center', 700);
      text(ctx, gain > 0 ? T('Mở tiệm mới ngay để nhận +', 'Reopen now to gain +') + gain + ' ⭐' : T('Cần kiếm thêm xu để có sao mới', 'Earn more to gain a star'), W / 2, 320, 13.5, gain > 0 ? '#3fb47a' : '#8a83a8', 'center', 900);
      text(ctx, T('(Xu, lò, thợ và nâng cấp sẽ trở về ban đầu)', '(Coins, ovens, bakers and upgrades reset)'), W / 2, 342, 10.5, '#8a83a8', 'center', 700);
      api.btn('prestige', W / 2 - 100, 364, 200, 44, T('Mở tiệm mới ⭐', 'Reopen the shop ⭐'), { bg: gain > 0 ? '#f2c14e' : '#c9c3dd', fg: '#352d5c', disabled: gain < 1 });
      if (ui.confirm) { ctx.fillStyle = 'rgba(53,45,92,.5)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 220, W - 60, 160, 18, '#fff'); text(ctx, T('Đổi lấy +', 'Trade for +') + gain + ' ⭐?', W / 2, 266, 18, '#352d5c', 'center', 900); text(ctx, T('Tiệm sẽ bắt đầu lại từ đầu.', 'The shop starts over.'), W / 2, 292, 12, '#655e85', 'center', 700);
        api.btn('no', 50, 318, 120, 42, T('Thôi', 'Cancel'), { bg: '#ece6fb', fg: '#6c58bf' }); api.btn('yes', W - 170, 318, 120, 42, T('Đồng ý', 'Confirm'), { bg: '#3fb47a' }); } }
    if (ui.gp && ui.tab === 0) { const g = ui.gp, a = Math.min(1, g.t * 3, (12 - g.t) / 1.5), bob = Math.sin(ui.t * 4) * 5, pulse = 1 + Math.sin(ui.t * 8) * 0.08; ctx.globalAlpha = Math.max(0, a);
      const rg = ctx.createRadialGradient(g.x, g.y + bob, 4, g.x, g.y + bob, 40); rg.addColorStop(0, 'rgba(255,214,90,.85)'); rg.addColorStop(1, 'rgba(255,214,90,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(g.x, g.y + bob, 40, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(g.x, g.y + bob); ctx.scale(pulse, pulse); text(ctx, '🥐', 0, 12, 34, '#000', 'center', 400); ctx.restore(); text(ctx, T('Khách VIP!', 'VIP!'), g.x, g.y + bob + 36, 11, '#b8741a', 'center', 900); ctx.globalAlpha = 1;
      api.btn('gold', g.x - 34, g.y + bob - 34, 68, 68, '', { hidden: true }); }
  }
});
