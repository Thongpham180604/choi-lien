// Quán Cà Phê Nhỏ – nhập hàng, đặt giá, mở quán, nâng cấp trong 30 ngày.
import { DAYS, INGR, DRINKS, UPGRADES, WEATHER, newGame, buy, upgrade, unlock, planDay, applyDay, weatherFor, capacity, wage, finished, bankrupt } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => T(o.vi, o.en);
const $ = (id) => document.getElementById(id);
const money = (k) => (Math.round(k) * 1000).toLocaleString('vi-VN') + 'đ';
const VW = 400, VH = 250;
const view = Hub.fitCanvas($('cv'), VW, VH);
let s, plan, run = null, speed = 1;

function hud() {
  const stars = '★'.repeat(Math.round(s.rep / 2)) + '☆'.repeat(5 - Math.round(s.rep / 2));
  $('hud').innerHTML = '<span>📅 ' + T('Ngày ', 'Day ') + Math.min(s.day, DAYS) + '/' + DAYS + '</span><span>💰 ' + money(s.money) + '</span><span title="' + T('Uy tín', 'Reputation') + '">' + stars + '</span>';
}
function morning() {
  run = null; hud();
  $('morning').hidden = false; $('dayview').hidden = true; $('report').hidden = true;
  const w = weatherFor(s.seed, s.day);
  let fc = '';
  for (let d = s.day; d < Math.min(DAYS + 1, s.day + 5); d++) { const x = weatherFor(s.seed, d); fc += '<div class="' + (d === s.day ? 'today' : '') + '"><i>' + x.icon + '</i>' + (d === s.day ? T('Hôm nay', 'Today') : T('Ngày ', 'Day ') + d) + '</div>'; }
  const need = {}; for (const d of Object.keys(DRINKS)) if (s.unlocked[d] && s.menu[d]) for (const k of Object.keys(DRINKS[d].need)) need[k] = true;
  let html = '<div class="card"><h3>' + w.icon + ' ' + L(w) + '<small>' + T('Dự báo', 'Forecast') + '</small></h3><div class="forecast">' + fc + '</div></div>';
  html += '<div class="card"><h3>📦 ' + T('Kho nguyên liệu', 'Stock') + '<button class="sm buy" data-auto="1">🛒 ' + T('Nhập đủ cho ', 'Stock up for ') + capacity(s) + T(' ly', ' cups') + '</button></h3>' +
    Object.entries(INGR).map(([k, g]) => '<div class="line"><span class="nm">' + g.icon + ' ' + L(g) + (need[k] ? '' : ' <small>' + T('chưa cần', 'not needed') + '</small>') + '<small>' + T('Gói ', 'Pack ') + g.pack + ' · ' + money(g.cost) + '</small></span><span class="qty">' + s.stock[k] + '</span><button class="sm buy" data-buy="' + k + '"' + (s.money < g.cost ? ' disabled' : '') + '>+' + g.pack + '</button></div>').join('') + '</div>';
  html += '<div class="card"><h3>📋 ' + T('Thực đơn & giá', 'Menu & prices') + '<small>' + T('giá gốc', 'base') + '</small></h3>' +
    Object.entries(DRINKS).map(([d, D]) => {
      if (!s.unlocked[d]) return '<div class="line"><span class="nm">' + D.icon + ' ' + L(D) + '<small>' + T('Mở khóa món mới', 'Unlock new drink') + '</small></span><span></span><button class="sm buy" data-unlock="' + d + '"' + (s.money < D.unlock ? ' disabled' : '') + '>🔓 ' + money(D.unlock) + '</button></div>';
      const ing = Object.entries(D.need).map(([k, n]) => (n > 1 ? n : '') + INGR[k].icon).join(' ');
      return '<div class="line"><span class="nm">' + D.icon + ' ' + L(D) + '<small>' + ing + ' · ' + T('gốc ', 'base ') + D.base + 'k</small></span><span class="price"><button class="sm" data-p="' + d + '" data-dv="-1" aria-label="' + T('Giảm giá', 'Lower') + '">−</button><b>' + s.prices[d] + 'k</b><button class="sm" data-p="' + d + '" data-dv="1" aria-label="' + T('Tăng giá', 'Raise') + '">+</button></span><button class="sw" data-menu="' + d + '" aria-pressed="' + !!s.menu[d] + '" aria-label="' + T('Bán món này', 'Sell this') + '"></button></div>';
    }).join('') + '</div>';
  html += '<div class="card"><h3>🛠️ ' + T('Nâng cấp', 'Upgrades') + '<small>' + T('phục vụ tối đa ', 'max ') + capacity(s) + T(' ly/ngày', ' cups/day') + '</small></h3>' +
    Object.entries(UPGRADES).map(([k, u]) => {
      const lv = s.up[k], maxed = lv >= u.costs.length, c = maxed ? 0 : u.costs[lv];
      const label = maxed ? '✓' : k === 'staff' ? T('Thuê', 'Hire') : money(c);
      return '<div class="line"><span class="nm">' + u.icon + ' ' + L(u) + (u.costs.length > 1 ? ' ' + lv + '/' + u.costs.length : '') + '<small>' + T(u.desc[0], u.desc[1]) + '</small></span><span></span><button class="sm buy" data-up="' + k + '"' + (maxed || s.money < c ? ' disabled' : '') + '>' + label + '</button></div>';
    }).join('') + (wage(s) ? '<p class="tipbar">' + T('Lương nhân viên: ', 'Staff wages: ') + money(wage(s)) + T('/ngày', '/day') + '</p>' : '') + '</div>';
  html += '<button class="open" id="open">☀️ ' + T('Mở cửa ngày ', 'Open for day ') + s.day + '</button>';
  $('morning').innerHTML = html;
  $('open').onclick = openShop;
}
$('morning').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.buy) { if (buy(s, b.dataset.buy)) Hub.sound.play('eat'); }
  else if (b.dataset.auto) {
    // ước lượng nhu cầu theo công suất, chia đều cho các món đang bán
    const menu = Object.keys(DRINKS).filter((d) => s.unlocked[d] && s.menu[d]);
    const need = {};
    for (const d of menu) for (const [k, n] of Object.entries(DRINKS[d].need)) need[k] = (need[k] || 0) + n * capacity(s) / menu.length * (k === 'cups' ? menu.length : 1.3);
    let any = false, short = false;
    for (const [k, n] of Object.entries(need)) { const target = k === 'cups' ? capacity(s) : Math.ceil(n); while (s.stock[k] < target) { if (!buy(s, k)) { short = true; break; } any = true; } }
    Hub.sound.play(any ? 'eat' : 'click');
    if (short) Hub.toast(T('Không đủ tiền để nhập hết', 'Not enough money to stock everything'));
    else if (!any) Hub.toast(T('Kho đã đủ hàng', 'Already well stocked'));
  }
  else if (b.dataset.unlock) { if (unlock(s, b.dataset.unlock)) { Hub.sound.play('unlock'); Hub.unlock('newdrink'); } }
  else if (b.dataset.up) { if (upgrade(s, b.dataset.up)) { Hub.sound.play('bonus'); if (Object.entries(UPGRADES).every(([k, u]) => s.up[k] >= u.costs.length)) Hub.unlock('allup'); } }
  else if (b.dataset.p) { const d = b.dataset.p; s.prices[d] = Math.max(5, Math.min(DRINKS[d].base * 3, s.prices[d] + +b.dataset.dv)); Hub.sound.play('click'); }
  else if (b.dataset.menu) { const d = b.dataset.menu; s.menu[d] = !s.menu[d]; Hub.sound.play('click'); }
  else return;
  const y = $('morning').scrollTop; morning(); $('morning').scrollTop = y; persist();
});

// ---------- Ngày bán hàng ----------
const FACES = ['#f6c7a6', '#e8b48f', '#c68b62', '#f2d1b5', '#a9774f'];
const HAIR = ['#352d5c', '#6b4226', '#e0a96d', '#7b68c8', '#2f78ad', '#3fb47a'];
function openShop() {
  if (!Object.keys(DRINKS).some((d) => s.unlocked[d] && s.menu[d])) { Hub.toast(T('Hãy bật ít nhất một món!', 'Turn on at least one drink!')); return; }
  plan = planDay(s);
  $('morning').hidden = true; $('dayview').hidden = false; view.resize();
  const N = plan.customers.length, dur = 38;
  run = { t: 0, dur, tips: 0, sold: 0, rev: 0, people: plan.customers.map((c, i) => ({ ...c, t0: (i / N) * (dur - 5) + Math.random() * 0.6, face: FACES[i % 5], hair: HAIR[(i * 7) % 6], done: false })), coins: [], ended: false };
  speed = 1; $('speed').textContent = '⏩ ×1';
  Hub.music.start(96);
  live();
}
function live() { $('live').textContent = '🧾 ' + run.sold + ' · ' + money(run.rev + run.tips); }
$('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('speed').textContent = '⏩ ×' + speed; };
$('skip').onclick = () => { if (run && !run.ended) { run.t = run.dur; } };
function update(dt) {
  if (!run || run.ended) return;
  run.t += dt * speed;
  for (const p of run.people) {
    const age = run.t - p.t0;
    if (age >= 2.3 && !p.done) {
      p.done = true;
      if (p.result === 'buy') { run.sold++; run.rev += p.pay; Hub.sound.play('eat'); if (p.tip) run.coins.push({ x: 150 + Math.random() * 100, y: 150, t: 0, v: 5 + Math.floor(Math.random() * 6) }); }
      else if (Math.random() < 0.4) Hub.sound.play('error');
      live();
    }
  }
  for (const c of run.coins) c.t += dt;
  run.coins = run.coins.filter((c) => c.t < 5 && !c.got);
  if (run.t >= run.dur) endDay();
}
function endDay() {
  run.ended = true; Hub.music.stop();
  const rep = applyDay(s, plan, run.tips);
  if (rep.revenue + rep.tips - rep.wage > 0) Hub.unlock('profit');
  if (rep.sold >= 60) Hub.unlock('busy');
  if (s.rep >= 9.99) Hub.unlock('famous');
  if (s.money >= 1000) Hub.unlock('million');
  if (s.money >= 5000) Hub.unlock('five');
  report(rep);
}
function report(r) {
  hud(); persist();
  $('dayview').hidden = true; $('report').hidden = false;
  const W = WEATHER.find((x) => x.id === r.weather);
  const profit = r.revenue + r.tips - r.wage;
  const lostTxt = [['price', '💸', T('chê đắt', 'too pricey')], ['stock', '📦', T('hết nguyên liệu', 'out of stock')], ['wait', '⏳', T('chờ lâu bỏ về', 'waited too long')]].filter(([k]) => r.lost[k]).map(([k, i, t]) => i + ' ' + r.lost[k] + ' ' + t).join(' · ');
  const tip = r.lost.stock > 3 ? T('Mẹo: nhập thêm nguyên liệu, khách hết hàng sẽ giảm uy tín.', 'Tip: buy more stock – sold-out customers hurt reputation.') : r.lost.wait > 3 ? T('Mẹo: nâng cấp máy pha hoặc thuê nhân viên để phục vụ nhiều hơn.', 'Tip: a better machine or staff lets you serve more.') : r.lost.price > 5 ? T('Mẹo: giá hơi cao so với uy tín hiện tại.', 'Tip: prices are a bit high for your reputation.') : T('Quán chạy tốt! Thử mở món mới hoặc nâng cấp.', 'Going well! Try a new drink or an upgrade.');
  $('report').innerHTML = '<div class="card rep"><h3>🌙 ' + T('Tổng kết ngày ', 'Day ') + r.day + ' <small>' + W.icon + ' ' + L(W) + '</small></h3><table>' +
    '<tr><td>👥 ' + T('Khách ghé', 'Visitors') + '</td><td>' + r.customers + '</td></tr>' +
    '<tr><td>☕ ' + T('Ly bán được', 'Cups sold') + '</td><td>' + r.sold + '</td></tr>' +
    '<tr><td>💵 ' + T('Doanh thu', 'Revenue') + '</td><td>' + money(r.revenue) + '</td></tr>' +
    (r.tips ? '<tr><td>🪙 ' + T('Tiền boa', 'Tips') + '</td><td>' + money(r.tips) + '</td></tr>' : '') +
    (r.wage ? '<tr><td>🧑‍🍳 ' + T('Lương', 'Wages') + '</td><td class="neg">−' + money(r.wage) + '</td></tr>' : '') +
    (r.spoiled ? '<tr><td>🥑 ' + T('Bơ bị hỏng', 'Spoiled avocado') + '</td><td>' + r.spoiled + '</td></tr>' : '') +
    '<tr><td>📈 ' + T('Lãi trong ngày', 'Profit today') + '</td><td class="' + (profit >= 0 ? 'pos' : 'neg') + '">' + (profit >= 0 ? '+' : '') + money(profit) + '</td></tr>' +
    '<tr><td>⭐ ' + T('Uy tín', 'Reputation') + '</td><td class="' + (r.dRep >= 0 ? 'pos' : 'neg') + '">' + (r.dRep >= 0 ? '+' : '') + r.dRep.toFixed(2) + '</td></tr>' +
    '</table>' + (lostTxt ? '<p class="tipbar">' + T('Khách bỏ về: ', 'Lost customers: ') + lostTxt + '</p>' : '') + '<p class="tipbar">' + tip + '</p></div>' +
    '<button class="open" id="next">' + (finished(s) ? '🏁 ' + T('Xem kết quả', 'See results') : '🌅 ' + T('Sang ngày ', 'Go to day ') + s.day) + '</button>';
  $('next').onclick = () => {
    if (finished(s) || bankrupt(s)) return gameEnd();
    morning();
  };
}
function gameEnd() {
  Hub.clearSave();
  if (finished(s)) Hub.unlock('month');
  const best = s.history.reduce((a, h) => Math.max(a, h.sold), 0);
  Hub.gameOver({ won: !bankrupt(s), score: Math.max(0, Math.round(s.money)), format: (v) => money(v), title: bankrupt(s) ? T('Quán phải đóng cửa…', 'The café closed…') : T('Hết 30 ngày kinh doanh!', '30 days of business done!'), lines: [T('Tổng số ly', 'Total cups') + ': ' + s.totalCups, T('Ngày bán đắt nhất', 'Best day') + ': ' + best + T(' ly', ' cups')] });
}

// ---------- Vẽ quán ----------
// Khung cảnh quán vẽ sẵn: giấy dán tường sọc + ốp gỗ chân tường, cửa sổ có khung và bầu trời theo thời tiết, bảng phấn menu, đèn thả trần, quầy gỗ vân, máy pha, chậu cây, sàn ô gỗ
let scC = null, scK = '';
function scene(ctx, dark, wid) { const sc = Math.min(3, Math.max(1, ctx.getTransform().a)), key = dark + wid + sc; if (scC && key === scK) return ctx.drawImage(scC, 0, 0, VW, VH);
  scK = key; scC = document.createElement('canvas'); scC.width = Math.ceil(VW * sc); scC.height = Math.ceil(VH * sc); const c = scC.getContext('2d'); c.scale(sc, sc);
  const wall = c.createLinearGradient(0, 0, 0, 150); wall.addColorStop(0, dark ? '#3e3456' : '#fdeed2'); wall.addColorStop(1, dark ? '#332a4a' : '#f6dfb6'); c.fillStyle = wall; c.fillRect(0, 0, VW, 150);
  c.fillStyle = dark ? 'rgba(255,255,255,.04)' : 'rgba(200,140,80,.12)'; for (let x = 0; x < VW; x += 24) c.fillRect(x, 0, 12, 150); c.fillStyle = dark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.5)'; for (let x = 6; x < VW; x += 24) for (let y = 10; y < 130; y += 24) { c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fill(); }
  c.fillStyle = dark ? '#2a2240' : '#c99a62'; c.fillRect(0, 150, VW, 40); c.fillStyle = dark ? '#3a3058' : '#d9ab72'; c.fillRect(0, 150, VW, 5); c.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < VW; x += 40) c.fillRect(x, 156, 2, 34);
  const sky = { sun: ['#8fd0ff', '#d8f0ff'], hot: ['#ffb36b', '#ffe2b0'], cloud: ['#b8c2d6', '#e2e7f0'], rain: ['#7a8cab', '#a9b7cc'] }[wid] || ['#8fd0ff', '#d8f0ff'];
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(254, 24, 130, 80); c.fillStyle = dark ? '#5a4f80' : '#fff'; c.fillRect(250, 20, 130, 80); const sg = c.createLinearGradient(0, 25, 0, 95); sg.addColorStop(0, sky[0]); sg.addColorStop(1, sky[1]); c.fillStyle = sg; c.fillRect(255, 25, 120, 70);
  c.fillStyle = 'rgba(60,140,70,.5)'; c.beginPath(); c.ellipse(285, 98, 40, 12, 0, 0, 7); c.ellipse(350, 100, 36, 10, 0, 0, 7); c.fill(); c.fillStyle = dark ? '#5a4f80' : '#fff'; c.fillRect(313, 25, 4, 70); c.fillRect(255, 58, 120, 4); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(262, 30); c.lineTo(282, 30); c.lineTo(262, 52); c.fill(); c.fillStyle = dark ? '#6c58bf' : '#e8a0b0'; c.fillRect(244, 16, 142, 6); c.beginPath(); c.moveTo(244, 22); c.quadraticCurveTo(256, 60, 250, 100); c.lineTo(244, 100); c.fill(); c.beginPath(); c.moveTo(386, 22); c.quadraticCurveTo(374, 60, 380, 100); c.lineTo(386, 100); c.fill();
  c.fillStyle = '#8a6440'; c.fillRect(16, 14, 158, 78); c.fillStyle = '#2f3a36'; c.fillRect(20, 18, 150, 70); c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 6; i++) c.fillRect(24 + i * 23, 20 + (i % 3) * 18, 18, 2);
  for (const lx of [110, 210]) { c.strokeStyle = dark ? '#8a83a8' : '#6a5a4a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 108); c.stroke(); const lg = c.createRadialGradient(lx, 118, 2, lx, 130, 70); lg.addColorStop(0, 'rgba(255,214,140,.45)'); lg.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = lg; c.fillRect(lx - 70, 100, 140, 100); c.fillStyle = dark ? '#7b68c8' : '#3fb47a'; c.beginPath(); c.moveTo(lx - 12, 118); c.quadraticCurveTo(lx, 100, lx + 12, 118); c.closePath(); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(lx, 119, 3.5, 0, 7); c.fill(); }
  c.fillStyle = '#6a8a5a'; c.beginPath(); c.roundRect(214, 160, 22, 26, 4); c.fill(); c.fillStyle = '#3fb47a'; for (const [a, r] of [[-2.2, 16], [-1.6, 20], [-1, 16], [-2.7, 12], [-0.5, 12]]) { c.beginPath(); c.ellipse(225 + Math.cos(a) * r * 0.6, 160 + Math.sin(a) * r * 0.8, 4.5, 10, a + 1.57, 0, 7); c.fill(); }
  const fl = c.createLinearGradient(0, 190, 0, VH); fl.addColorStop(0, dark ? '#4a3f6b' : '#c9a072'); fl.addColorStop(1, dark ? '#3a3058' : '#b88d5e'); c.fillStyle = fl; c.fillRect(0, 190, VW, 60); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1; for (let y = 198; y < VH; y += 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke(); for (let x = (y % 24) * 2; x < VW; x += 48) { c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x, y); c.stroke(); } }
  c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(12, 192, 152, 6); const cg = c.createLinearGradient(0, 140, 0, 195); cg.addColorStop(0, dark ? '#7b68c8' : '#b98a52'); cg.addColorStop(1, dark ? '#5a49a8' : '#9a6e3e'); c.fillStyle = cg; c.fillRect(10, 140, 150, 55); c.fillStyle = 'rgba(0,0,0,.1)'; for (let x = 20; x < 160; x += 30) c.fillRect(x, 146, 1.5, 49);
  c.fillStyle = dark ? '#8a77d9' : '#d8ad74'; c.fillRect(6, 134, 158, 10); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(6, 134, 158, 2);
  c.fillStyle = '#9aa0b5'; c.beginPath(); c.roundRect(22, 104, 36, 30, 5); c.fill(); c.fillStyle = '#c9ccd8'; c.fillRect(25, 107, 30, 8); c.fillStyle = '#352d5c'; c.fillRect(36, 117, 8, 6); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(34, 126, 12, 8, 2); c.fill(); c.fillStyle = '#e8536f'; c.beginPath(); c.arc(50, 110, 2, 0, 7); c.fill(); }
function render() {
  const ctx = view.ctx;
  if (!run) return;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const w = plan.weather;
  // tường, cửa sổ, quầy… dựng sẵn một lần theo chủ đề + thời tiết (sắc nét theo DPR)
  scene(ctx, dark, w.id);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (w.id === 'sun' || w.id === 'hot') { const r = 13 + Math.sin(run.t * 2) * 1; ctx.fillStyle = w.id === 'hot' ? 'rgba(255,150,60,.35)' : 'rgba(255,220,100,.35)'; ctx.beginPath(); ctx.arc(340, 48, r + 8, 0, 7); ctx.fill(); ctx.fillStyle = w.id === 'hot' ? '#ffb347' : '#ffd84a'; ctx.beginPath(); ctx.arc(340, 48, r, 0, 7); ctx.fill(); }
  if (w.id === 'cloud' || w.id === 'rain') { const cx = 300 + Math.sin(run.t * 0.4) * 14; ctx.fillStyle = w.id === 'rain' ? '#eef2f8' : '#ffffff'; ctx.beginPath(); ctx.ellipse(cx, 52, 26, 11, 0, 0, 7); ctx.ellipse(cx + 16, 44, 16, 11, 0, 0, 7); ctx.ellipse(cx - 12, 46, 12, 9, 0, 0, 7); ctx.fill(); }
  if (w.id === 'rain') { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; for (let i = 0; i < 14; i++) { const x = 258 + ((i * 37 + run.t * 160) % 116), y = 28 + ((i * 53 + run.t * 220) % 62); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 7); ctx.stroke(); } }
  // bảng menu (bảng phấn)
  ctx.fillStyle = '#fff'; ctx.font = '700 11px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'left';
  Object.keys(DRINKS).filter((d) => s.unlocked[d] && s.menu[d]).slice(0, 5).forEach((d, i) => { ctx.fillText(DRINKS[d].icon + ' ' + L(DRINKS[d]), 28, 30 + i * 13); ctx.textAlign = 'right'; ctx.fillText(s.prices[d] + 'k', 162, 30 + i * 13); ctx.textAlign = 'left'; });
  // hơi nước bốc lên từ máy pha
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; for (let k = 0; k < 3; k++) { const ph = (run.t * 0.8 + k / 3) % 1, x = 40 + Math.sin(ph * 6 + k) * 3; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.moveTo(x, 104 - ph * 30); ctx.quadraticCurveTo(x + 5, 98 - ph * 30, x, 92 - ph * 30); ctx.stroke(); } ctx.globalAlpha = 1;
  // pha chế (Bông)
  const bob = Math.sin(run.t * 6) * 2;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(100, 112 + bob, 20, 18, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(104, 90 + bob, 4, 8, 0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.fillRect(93, 106 + bob, 3, 5); ctx.fillRect(104, 106 + bob, 3, 5);
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(89, 115 + bob, 3, 0, 7); ctx.arc(111, 115 + bob, 3, 0, 7); ctx.fill();
  // khách
  for (const p of run.people) {
    const age = run.t - p.t0; if (age < 0 || age > 4.6) continue;
    let x;
    if (age < 1.5) x = VW + 20 - (VW + 20 - 200) * (age / 1.5);
    else if (age < 2.6) x = 200;
    else x = 200 + (age - 2.6) * 130;
    const y = 200, legs = Math.sin(age * 14) * (age < 1.5 || age > 2.6 ? 3 : 0);
    ctx.fillStyle = 'rgba(40,20,10,.22)'; ctx.beginPath(); ctx.ellipse(x, y + 13, 17, 4.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.roundRect(x - 9, y - 6, 7, 18 + legs, 3); ctx.roundRect(x + 2, y - 6, 7, 18 - legs, 3); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.ellipse(x, y - 24, 16, 20, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(x - 6, y - 30, 5, 10, -0.3, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x + 7, y - 20, 6, 14, 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = p.face; ctx.beginPath(); ctx.arc(x, y - 44, 13, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(246,166,197,.6)'; ctx.beginPath(); ctx.arc(x - 8, y - 39, 2.6, 0, 7); ctx.arc(x + 8, y - 39, 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(x, y - 50, 13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 6, y - 45, 2.5, 3); ctx.fillRect(x + 3, y - 45, 2.5, 3);
    if (age > 1.2 && age < 3.6 && p.drink) {
      const ok = p.result === 'buy', show = age > 2.2 ? (ok ? DRINKS[p.drink].icon + '✓' : { price: '💸', stock: '📦', wait: '⏳', menu: '❓' }[p.result]) : DRINKS[p.drink].icon;
      ctx.fillStyle = 'rgba(40,20,10,.15)'; ctx.beginPath(); ctx.roundRect(x - 21, y - 90, 44, 26, 10); ctx.fill(); ctx.fillStyle = age > 2.2 ? (ok ? '#e6f7ee' : '#fdeaea') : '#fff'; ctx.beginPath(); ctx.roundRect(x - 22, y - 92, 44, 26, 10); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 4, y - 67); ctx.lineTo(x, y - 61); ctx.lineTo(x + 4, y - 67); ctx.fill();
      ctx.font = '15px sans-serif'; ctx.fillStyle = '#352d5c'; ctx.fillText(show, x, y - 78);
    }
  }
  // tiền boa
  for (const c of run.coins) { const cy = c.y - Math.sin(c.t * 3) * 6 - 20, sq = Math.abs(Math.cos(c.t * 4)); ctx.globalAlpha = Math.min(1, 5 - c.t); ctx.fillStyle = 'rgba(255,214,90,.3)'; ctx.beginPath(); ctx.arc(c.x, cy, 17, 0, 7); ctx.fill(); ctx.fillStyle = '#c9901c'; ctx.beginPath(); ctx.ellipse(c.x, cy + 1.5, 11 * sq + 1.5, 11, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f6c443'; ctx.beginPath(); ctx.ellipse(c.x, cy, 11 * sq + 1, 11, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(c.x - 3 * sq, cy - 4, 2.5 * sq + 0.5, 3.5, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  // thanh thời gian
  ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(10, VH - 10, VW - 20, 5); ctx.fillStyle = '#7b68c8'; ctx.fillRect(10, VH - 10, (VW - 20) * Math.min(1, run.t / run.dur), 5);
  if (run.coins.length) { ctx.font = '700 11px "Be Vietnam Pro",sans-serif'; ctx.fillStyle = dark ? '#fff' : '#352d5c'; ctx.fillText(T('Chạm 🪙 để nhặt tiền boa!', 'Tap 🪙 to collect tips!'), 280, 125); }
}
$('cv').addEventListener('pointerdown', (e) => {
  if (!run || run.ended || Hub.paused) return;
  const b = $('cv').getBoundingClientRect(), x = (e.clientX - b.left) / b.width * VW, y = (e.clientY - b.top) / b.height * VH;
  for (const c of run.coins) {
    const cy = c.y - Math.sin(c.t * 3) * 6 - 20;
    if (Math.hypot(x - c.x, y - cy) < 26) { c.got = true; run.tips += c.v; Hub.sound.play('bonus'); Hub.set('tips', (Hub.get('tips', 0) || 0) + 1); if (Hub.get('tips', 0) >= 20) Hub.unlock('tips'); live(); break; }
  }
});

function persist() { if (!finished(s) && !(run && !run.ended)) Hub.save({ s }); }
function reset() { s = newGame(); Hub.started(); morning(); persist(); }
Hub.on('restart', () => { Hub.music.stop(); reset(); });
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (run && !run.ended) Hub.music.start(96); });
Hub.on('settings', () => { if (!$('morning').hidden) morning(); else hud(); });

const saved = Hub.load();
if (saved && saved.s && saved.s.day <= DAYS) { s = saved.s; Hub.started(); morning(); } else reset();
Hub.loop(update, render, 60).start();

// [w28] nút menu ☰ của game: mở thẻ menu của Hub (tạm dừng: Tiếp tục, Chơi lại, Cài đặt nhanh – âm thanh, rung, Cỡ nút –, Hướng dẫn, Thoát game);
// game đã có ☰ riêng → tắt nút ☰ chung do Hub chèn
try { Hub.menuBtn = false; } catch (e) { /* */ }
{ const mb = document.getElementById('gmenu'); if (mb) mb.addEventListener('click', (e) => { e.preventDefault(); if (Hub.paused) return; if (Hub.menu) Hub.menu(); else Hub.pause(); }); }
