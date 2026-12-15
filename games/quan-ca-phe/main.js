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
function render() {
  const ctx = view.ctx;
  if (!run) return;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const w = plan.weather;
  // tường
  ctx.fillStyle = dark ? '#3a3150' : '#fbe9c8'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = dark ? '#2e2745' : '#f3d9ad'; for (let x = 0; x < VW; x += 24) ctx.fillRect(x, 0, 12, 150);
  // cửa sổ thời tiết
  const sky = { sun: '#bfe3ff', hot: '#ffd9a6', cloud: '#d6dbe6', rain: '#9fb0c8' }[w.id];
  ctx.fillStyle = '#fff'; ctx.fillRect(250, 20, 130, 80); ctx.fillStyle = sky; ctx.fillRect(255, 25, 120, 70);
  ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(w.icon, 315, 58);
  if (w.id === 'rain') { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; for (let i = 0; i < 14; i++) { const x = 258 + ((i * 37 + run.t * 160) % 116), y = 28 + ((i * 53 + run.t * 220) % 62); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 7); ctx.stroke(); } }
  // bảng menu
  ctx.fillStyle = '#352d5c'; ctx.fillRect(20, 18, 150, 70); ctx.fillStyle = '#fff'; ctx.font = '700 11px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'left';
  Object.keys(DRINKS).filter((d) => s.unlocked[d] && s.menu[d]).slice(0, 5).forEach((d, i) => { ctx.fillText(DRINKS[d].icon + ' ' + L(DRINKS[d]), 28, 30 + i * 13); ctx.textAlign = 'right'; ctx.fillText(s.prices[d] + 'k', 162, 30 + i * 13); ctx.textAlign = 'left'; });
  // sàn & quầy
  ctx.fillStyle = dark ? '#4a3f6b' : '#d9b48a'; ctx.fillRect(0, 190, VW, 60);
  ctx.fillStyle = dark ? '#6c58bf' : '#b98a52'; ctx.fillRect(10, 140, 150, 55); ctx.fillStyle = dark ? '#8a77d9' : '#c99a62'; ctx.fillRect(6, 134, 158, 10);
  ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('☕', 40, 122);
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
    ctx.fillStyle = p.hair; ctx.fillRect(x - 9, y - 6, 7, 18 + legs); ctx.fillRect(x + 2, y - 6, 7, 18 - legs);
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.ellipse(x, y - 24, 16, 20, 0, 0, 7); ctx.fill();
    ctx.fillStyle = p.face; ctx.beginPath(); ctx.arc(x, y - 44, 13, 0, 7); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(x, y - 50, 13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 6, y - 45, 2.5, 3); ctx.fillRect(x + 3, y - 45, 2.5, 3);
    if (age > 1.2 && age < 3.6 && p.drink) {
      const ok = p.result === 'buy', show = age > 2.2 ? (ok ? DRINKS[p.drink].icon + '✓' : { price: '💸', stock: '📦', wait: '⏳', menu: '❓' }[p.result]) : DRINKS[p.drink].icon;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 22, y - 92, 44, 26, 10) : ctx.rect(x - 22, y - 92, 44, 26); ctx.fill();
      ctx.font = '15px sans-serif'; ctx.fillStyle = '#352d5c'; ctx.fillText(show, x, y - 78);
    }
  }
  // tiền boa
  for (const c of run.coins) { ctx.font = '22px sans-serif'; ctx.globalAlpha = Math.min(1, 5 - c.t); ctx.fillText('🪙', c.x, c.y - Math.sin(c.t * 3) * 6 - 20); ctx.globalAlpha = 1; }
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
