// Nhà Máy Bông – dây chuyền sản xuất: mỏ đào quặng, lò luyện thép, xưởng bánh răng, mỏ cát, xưởng chip, dây chuyền rô-bốt, xưởng tàu vũ trụ. Mỗi máy cần nguyên liệu từ máy trước – cân bằng dây chuyền để không nghẽn, bán sản phẩm, nhận hợp đồng lớn, nghiên cứu tăng tốc. Chạy cả khi vắng mặt.
import { idle, big, dur, Hub, T, text, panel, bong, irand, pick } from './idle.js';
const W = 360, H = 600;
// [emoji sản phẩm, vi, en, máy vi, máy en, giá máy, chu kỳ (s), đầu vào [[id, số]], giá bán]
const P = [['🪨', 'Quặng', 'Ore', 'Mỏ quặng', 'Ore mine', 10, 2, [], 1], ['🧱', 'Thép', 'Steel', 'Lò luyện', 'Furnace', 120, 4, [[0, 3]], 6],
  ['⚙️', 'Bánh răng', 'Gear', 'Xưởng cơ khí', 'Machine shop', 900, 6, [[1, 2]], 20], ['⏳', 'Cát', 'Sand', 'Mỏ cát', 'Sand pit', 3000, 3, [], 5],
  ['💾', 'Chip', 'Chip', 'Xưởng chip', 'Chip fab', 15000, 8, [[3, 4], [1, 1]], 70], ['🤖', 'Rô-bốt', 'Robot', 'Dây chuyền rô-bốt', 'Robot line', 90000, 12, [[2, 3], [4, 2]], 400],
  ['🚀', 'Tàu vũ trụ', 'Rocket', 'Xưởng tàu', 'Rocket yard', 800000, 30, [[5, 4], [1, 20]], 3500]];
const mCost = (i, n) => Math.round(P[i][5] * Math.pow(1.17, n));
const rCost = (i, l) => Math.round(P[i][5] * 8 * Math.pow(4, l));
const speed = (st, i) => Math.pow(1.6, st.res[i]) * (1 + st.stars * 0.1);
const price = (st, i) => P[i][8] * (1 + st.stars * 0.1);
const unlocked = (st, i) => i === 0 || st.m[i - 1] > 0 || st.m[i] > 0;
function newContract(st) { const av = P.map((p, i) => i).filter((i) => st.m[i] > 0); const i = pick(av.length ? av : [0]), n = Math.max(5, Math.round((irand(20, 60) * (1 + st.done * 0.15)) / (i + 1))); return { i, n, got: 0, reward: Math.round(price(st, i) * n * 3), t: 1800 }; }
idle({
  W, H, wide: { top: 110, bot: 0 }, version: 1,
  init: () => ({ coins: 25, life: 0, m: [1, 0, 0, 0, 0, 0, 0], st: [0, 0, 0, 0, 0, 0, 0], acc: [0, 0, 0, 0, 0, 0, 0], sell: [1, 1, 1, 1, 1, 1, 1], res: [0, 0, 0, 0, 0, 0, 0], made: [0, 0, 0, 0, 0, 0, 0], con: null, done: 0, stars: 0, best: 0, flow: [0, 0, 0, 0, 0, 0, 0], stall: [0, 0, 0, 0, 0, 0, 0] }),
  tick(st, dt) { const cap = 50 + st.done * 10;
    for (let i = P.length - 1; i >= 0; i--) { if (!st.m[i]) { st.stall[i] = 0; continue; } const cyc = P[i][6] / speed(st, i); st.acc[i] += dt * st.m[i] / cyc; let n = Math.floor(st.acc[i]); if (n < 1) continue;
      for (const [j, q] of P[i][7]) n = Math.min(n, Math.floor(st.st[j] / q)); const want = Math.floor(st.acc[i]); st.stall[i] = n < want ? 1 : 0; if (n < 1) { st.acc[i] = Math.min(st.acc[i], 1.5); continue; }
      for (const [j, q] of P[i][7]) st.st[j] -= q * n; st.acc[i] -= n; st.st[i] += n; st.made[i] += n; if (st.con && st.con.i === i) { const g = Math.min(n, st.con.n - st.con.got); st.con.got += g; st.st[i] -= g; } }
    for (let i = 0; i < P.length; i++) { const used = P.some((p, k) => st.m[k] && p[7].some(([j]) => j === i)); const keep = st.sell[i] ? (used ? cap : 0) : 1e12; if (st.st[i] > keep) { const s = st.st[i] - keep, g = s * price(st, i); st.coins += g; st.life += g; st.st[i] = keep; } }
    if (st.con) { st.con.t -= dt; if (st.con.got >= st.con.n) { st.coins += st.con.reward; st.life += st.con.reward; st.done++; st.con = null; st._toast = 1; if (st.done >= 25) Hub.unlock('contracts'); } else if (st.con.t <= 0) st.con = null; } },
  score: (st) => Math.min(1e15, st.life),
  offlineMsg: (st, secs, b) => (st.coins > b.coins ? T('Trong ', 'In ') + dur(secs) + T(' vắng mặt, nhà máy bán được\n', ' away your factory sold\n') + '🪙 ' + big(st.coins - b.coins) : ''),
  click(id, st, ui, api) {
    if (id.startsWith('tab')) { ui.tab = +id.slice(3); Hub.sound.play('click'); return; }
    if (id.startsWith('bm')) { const i = +id.slice(2), c = mCost(i, st.m[i]); if (!unlocked(st, i) || st.coins < c) return Hub.sound.play('error'); st.coins -= c; st.m[i]++; Hub.sound.play('bonus'); if (i === 6) Hub.unlock('rocket'); if (st.m.reduce((a, b) => a + b, 0) >= 100) Hub.unlock('m100'); return; }
    if (id.startsWith('sl')) { const i = +id.slice(2); st.sell[i] = st.sell[i] ? 0 : 1; Hub.sound.play('click'); return; }
    if (id.startsWith('rs')) { const i = +id.slice(2), c = rCost(i, st.res[i]); if (st.res[i] >= 8 || st.coins < c) return Hub.sound.play('error'); st.coins -= c; st.res[i]++; Hub.sound.play('unlock'); return; }
    if (id === 'con') { if (st.con) return; st.con = newContract(st); Hub.sound.play('click'); return; }
    if (id === 'drop') { st.con = null; return; }
    if (id === 'man') { st.st[0] += 1 + Math.floor(st.m[0] / 5); st.made[0]++; api.P.burst(60, 150, '#9aa0b5', 4); Hub.sound.tone(220 + Math.random() * 40, 0.03, 'square', 0.03); return; }
    if (id === 'renew') { const s = Math.floor(Math.pow(st.life / 1e6, 0.4)); if (s <= st.stars) return; ui.confirm = true; return; } if (id === 'no') { ui.confirm = false; return; }
    if (id === 'yes') { const s = Math.floor(Math.pow(st.life / 1e6, 0.4)); const keep = { stars: s, life: st.life, done: st.done }; Object.assign(st, this.init(), keep); ui.confirm = false; ui.tab = 0; Hub.unlock('renew'); Hub.sound.play('win'); api.save(); }
  },
  key(c, st, ui, api) { if (c === 'Space') this.click('man', st, ui, api); const t = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (t >= 0) this.click('tab' + t, st, ui, api); },
  frame(dt, st, ui, api) { if (st._toast) { st._toast = 0; api.toast(T('Hoàn thành hợp đồng! 📦', 'Contract complete! 📦')); Hub.sound.play('win'); } },
  draw(ctx, st, ui, api) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e9eef7'); g.addColorStop(1, '#f6efe3'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    panel(ctx, 8, 8, W - 16, 58, 16, '#fff'); bong(ctx, 34, 40, 15); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(34, 31, 11, Math.PI, 0); ctx.fill();
    const inc = P.reduce((a, p, i) => a + (st.sell[i] && st.m[i] && !st.stall[i] ? st.m[i] / (p[6] / speed(st, i)) * price(st, i) * (P.some((q, k) => st.m[k] && q[7].some(([j]) => j === i)) ? 0.3 : 1) : 0), 0);
    text(ctx, '🪙 ' + big(st.coins), 58, 34, 19, '#352d5c', 'left', 900); text(ctx, '≈ +' + big(inc) + T('/giây', '/s') + (st.stars ? '  ·  ⭐' + st.stars : ''), 58, 54, 11, '#8a83a8', 'left', 800);
    api.btn('man', W - 96, 16, 80, 42, T('⛏️ Đào tay', '⛏️ Dig'), { bg: '#9aa0b5', size: 12.5 });
    [T('🏭 Dây chuyền', '🏭 Lines'), T('🔬 Nghiên cứu', '🔬 Research'), T('📦 Hợp đồng', '📦 Contracts')].forEach((l, i) => api.btn('tab' + i, 8 + i * 116, 72, 112, 34, l, { bg: ui.tab === i ? '#6c58bf' : '#fff', fg: ui.tab === i ? '#fff' : '#6c58bf', size: 12 }));
    if (!ui.tab) { P.forEach((p, i) => { const y = 112 + i * 62, un = unlocked(st, i); panel(ctx, 8, y, W - 16, 58, 12, un ? '#fff' : 'rgba(255,255,255,.5)');
        if (!un) { text(ctx, '🔒 ' + T(p[3], p[4]), 20, y + 34, 13, '#b5aed0', 'left', 800); return; }
        text(ctx, p[0], 30, y + 38, 24, '#000', 'center', 400); if (st.m[i]) { const pr = Math.min(1, st.acc[i] % 1); ctx.strokeStyle = st.stall[i] ? '#e8536f' : '#3fb47a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(30, y + 29, 22, -Math.PI / 2, -Math.PI / 2 + pr * 6.283); ctx.stroke(); }
        text(ctx, T(p[3], p[4]) + ' ×' + st.m[i], 58, y + 20, 12.5, '#352d5c', 'left', 900);
        const ins = p[7].map(([j, q]) => q + P[j][0]).join(' + '); text(ctx, (ins ? ins + ' → ' : '') + '1' + p[0] + ' / ' + (p[6] / speed(st, i)).toFixed(1) + 's', 58, y + 37, 10.5, st.stall[i] ? '#e8536f' : '#8a83a8', 'left', 800);
        text(ctx, T('Kho: ', 'Stock: ') + big(st.st[i]) + (st.stall[i] ? T(' · thiếu nguyên liệu!', ' · missing input!') : ''), 58, y + 52, 10, st.stall[i] ? '#e8536f' : '#655e85', 'left', 700);
        api.btn('sl' + i, 196, y + 12, 44, 34, st.sell[i] ? T('Bán\n✓', 'Sell\n✓') : T('Giữ\n✕', 'Keep\n✕'), { bg: st.sell[i] ? '#f2c14e' : '#d8d2e8', fg: '#352d5c', size: 10.5, r: 9 });
        const c = mCost(i, st.m[i]); api.btn('bm' + i, 246, y + 9, 98, 40, (st.m[i] ? T('+1 máy', '+1 unit') : T('Xây', 'Build')) + '\n🪙' + big(c), { bg: st.coins >= c ? '#6c58bf' : '#c9c3dd', size: 11.5, r: 10 }); });
      text(ctx, T('Máy đỏ = thiếu nguyên liệu: xây thêm máy ở bước trước.', 'Red = starved: build more of the step before.'), W / 2, H - 14, 10, '#8a83a8', 'center', 700); }
    if (ui.tab === 1) { text(ctx, T('Mỗi cấp nghiên cứu: máy chạy nhanh hơn 60%', 'Each research level: machines run 60% faster'), W / 2, 124, 10.5, '#8a83a8', 'center', 700);
      P.forEach((p, i) => { if (!unlocked(st, i)) return; const y = 134 + i * 56, l = st.res[i], c = rCost(i, l); panel(ctx, 8, y, W - 16, 50, 12, '#fff'); text(ctx, p[0], 30, y + 33, 20, '#000', 'center', 400); text(ctx, T(p[3], p[4]) + '  ' + l + '/8', 54, y + 22, 12.5, '#352d5c', 'left', 900); text(ctx, '×' + speed(st, i).toFixed(1) + T(' tốc độ', ' speed'), 54, y + 39, 10.5, '#8a83a8', 'left', 700);
        api.btn('rs' + i, W - 112, y + 8, 98, 34, l >= 8 ? T('Tối đa', 'Max') : '🪙' + big(c), { bg: l < 8 && st.coins >= c ? '#3fb47a' : '#c9c3dd', size: 12, disabled: l >= 8 }); });
      const y = 134 + 7 * 56 + 4, s = Math.floor(Math.pow(st.life / 1e6, 0.4)), gain = s - st.stars; panel(ctx, 8, y, W - 16, 56, 12, '#fff3d6');
      text(ctx, T('⭐ Mở nhà máy mới: +', '⭐ New factory: +') + Math.max(0, gain) + T(' sao (+10% tốc độ & giá)', ' stars (+10% speed & price)'), 20, y + 22, 11.5, '#352d5c', 'left', 900); text(ctx, T('Tổng thu: ', 'Lifetime: ') + big(st.life), 20, y + 42, 10.5, '#8a83a8', 'left', 700);
      api.btn('renew', W - 100, y + 10, 86, 36, T('Mở mới', 'Restart'), { bg: gain > 0 ? '#f2c14e' : '#c9c3dd', fg: '#352d5c', size: 12, disabled: gain < 1 }); }
    if (ui.tab === 2) { const c = st.con; panel(ctx, 8, 116, W - 16, 220, 16, '#fff'); text(ctx, T('Hợp đồng đã xong: ', 'Contracts done: ') + st.done, W / 2, 144, 13, '#352d5c', 'center', 900); text(ctx, T('Mỗi hợp đồng: kho chứa +10, hợp đồng sau lớn hơn', 'Each one: storage +10, later contracts get bigger'), W / 2, 164, 10.5, '#8a83a8', 'center', 700);
      if (!c) { api.btn('con', W / 2 - 100, 190, 200, 50, T('📦 Nhận hợp đồng mới', '📦 Take a contract'), { bg: '#6c58bf', size: 14 }); }
      else { text(ctx, P[c.i][0], W / 2, 218, 36, '#000', 'center', 400); text(ctx, T('Giao ', 'Deliver ') + c.n + ' ' + T(P[c.i][1], P[c.i][2]) + T(' trong ', ' within ') + dur(c.t), W / 2, 250, 13, '#352d5c', 'center', 900);
        panel(ctx, 40, 262, W - 80, 14, 7, '#ece6fb'); panel(ctx, 40, 262, Math.max(14, (W - 80) * c.got / c.n), 14, 7, '#3fb47a'); text(ctx, c.got + '/' + c.n, W / 2, 274, 10, '#352d5c', 'center', 900);
        text(ctx, T('Thưởng: 🪙 ', 'Reward: 🪙 ') + big(c.reward), W / 2, 300, 13, '#f29c3c', 'center', 900); api.btn('drop', W / 2 - 50, 308, 100, 24, T('Hủy', 'Cancel'), { bg: '#f3d6dc', fg: '#a33b5b', size: 11 }); }
      panel(ctx, 8, 346, W - 16, 196, 16, 'rgba(255,255,255,.7)'); text(ctx, T('Đã sản xuất', 'Produced'), 20, 370, 12.5, '#352d5c', 'left', 900); P.forEach((p, i) => text(ctx, p[0] + ' ' + big(st.made[i]), 20 + (i % 2) * 165, 396 + Math.floor(i / 2) * 26, 12, '#655e85', 'left', 800)); }
    if (ui.confirm) { ctx.fillStyle = 'rgba(53,45,92,.5)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 220, W - 60, 160, 18, '#fff'); text(ctx, T('Mở nhà máy mới?', 'Open a new factory?'), W / 2, 262, 18, '#352d5c', 'center', 900); text(ctx, T('Máy, nghiên cứu và xu trở về ban đầu.', 'Machines, research and coins reset.'), W / 2, 290, 12, '#655e85', 'center', 700);
      api.btn('no', 50, 318, 120, 42, T('Thôi', 'Cancel'), { bg: '#ece6fb', fg: '#6c58bf' }); api.btn('yes', W - 170, 318, 120, 42, T('Đồng ý', 'Confirm'), { bg: '#3fb47a' }); }
  }
});
