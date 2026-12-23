// Bảo Tàng Nhỏ – xây phòng trưng bày, cử đoàn thám hiểm tìm cổ vật, khách tham quan mua vé. Treo máy được.
import {
  VERSION, RAR, HALLS, ITEMS, itemById, TRIPS, UPG, upgCost, DECOR_MAX, decorCost, decorMult, levelOf, nextCopies, itemAppeal, hallDone,
  hallIncome, globalMult, income, tripTime, slots, tipValue, tripLoot, addItem, OFFLINE_MAX, offlineGain, newState
} from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const W = 360, H = 220, FLOOR = 150;
const rnd = Math.random;
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
const view = Hub.fitCanvas($('cv'), W, H);

function load() {
  const raw = Hub.get('save', null), b = newState();
  if (!raw || raw.v !== VERSION) return b;
  const st = Object.assign(b, raw); st.up = Object.assign(newState().up, raw.up || {}); return st;
}
let st = load();
function save() { st.seen = Date.now(); Hub.set('save', st); }
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
function fmt(n) { n = Math.round(n); if (n < 1000) return String(n); let i = 0; while (n >= 1000 && i < SUF.length - 1) { n /= 1000; i++; } return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.?0+$/, '') + SUF[i]; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function dur(s) { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m ? m + 'm ' + String(x).padStart(2, '0') + 's' : x + 's'; }
let toastTimes = [];
function note(html, ms) { const now = Date.now(); toastTimes = toastTimes.filter((t) => now - t < 2500); if (toastTimes.length >= 2) return; toastTimes.push(now); Hub.toast(html, ms); }

// Cổ vật nổi bật hôm nay: thu nhập ×3
function pickFeatured() {
  if (st.featDay === Hub.daily.key) return;
  const own = ITEMS.filter((x) => st.own[x.id]); if (!own.length) return;
  const r = Hub.daily.rng(); st.featured = own[Math.floor(r() * own.length)].id; st.featDay = Hub.daily.key;
}

// ---------- Khách tham quan ----------
const VC = ['#ffffff', '#f6a6c5', '#bfe6ff', '#fde3a0', '#c8f0d8', '#d8c8ff', '#ffd3a8'];
let visitors = [], coinsFx = [], tg = 0, incCache = 0;
function wantVisitors() { return Math.min(14, 2 + Math.floor(Math.log10(incCache + 1) * 2.5)); }
function spawnVisitor(x) {
  visitors.push({ x: x != null ? x : (rnd() < 0.5 ? -10 : W + 10), y: 168 + rnd() * 36, vx: 0, tx: 30 + rnd() * 300, stop: 0, c: VC[Math.floor(rnd() * VC.length)], hat: rnd() < 0.3, heart: 0, r: 8 + rnd() * 3, tip: 0 });
}
function updVisitors(dt) {
  while (visitors.length < wantVisitors()) spawnVisitor(visitors.length < 3 ? 30 + rnd() * 300 : null);
  for (const v of visitors) {
    v.heart = Math.max(0, v.heart - dt); v.tip = Math.max(0, v.tip - dt);
    if (v.stop > 0) { v.stop -= dt; if (v.stop <= 0) v.tx = 20 + rnd() * 320; continue; }
    const d = v.tx - v.x;
    if (Math.abs(d) < 2) { v.stop = 1.5 + rnd() * 3; if (rnd() < 0.5) v.heart = 1.2; continue; }
    v.x += Math.sign(d) * Math.min(Math.abs(d), 22 * dt);
  }
  visitors.sort((a, b) => a.y - b.y);
  for (const c of coinsFx) { c.t += dt; c.y -= 20 * dt; }
  coinsFx = coinsFx.filter((c) => c.t < 1.1);
}

// ---------- Vòng lặp ----------
let acc = 0;
function update(dt) {
  tg += dt;
  const g = incCache * dt; st.coins += g; st.total += g;
  updVisitors(dt);
  acc += dt; if (acc > 1) { acc = 0; incCache = income(st); checkTrips(); }
}
function checkTrips() {
  const done = st.exps.filter((e) => Date.now() >= e.end).length;
  if (done && done !== lastDone) { note('🧭 ' + T('Đoàn thám hiểm đã trở về!', 'Explorers are back!')); Hub.sound.play('bonus'); }
  lastDone = done;
  if (tab === 'explore') renderPanel();
}
let lastDone = 0;

// ---------- Vẽ phòng ----------
const SPOTS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i < 4 ? { x: 57 + i * 82, y: 62, wall: true } : { x: 57 + (i - 4) * 82, y: 124, wall: false }));
const gcache = {};
function render() {
  const ctx = view.ctx, h = st.hall, Hh = HALLS[h], lv = st.decor[h] || 0;
  if (!gcache['w' + h]) { const g = ctx.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, Hh.wall); g.addColorStop(1, '#ffffff'); gcache['w' + h] = g; }
  ctx.fillStyle = gcache['w' + h]; ctx.fillRect(0, 0, W, FLOOR);
  if (lv >= 9) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(120, 0, 120, 10); ctx.fillStyle = 'rgba(253,243,200,.25)'; ctx.beginPath(); ctx.moveTo(120, 10); ctx.lineTo(240, 10); ctx.lineTo(280, FLOOR); ctx.lineTo(80, FLOOR); ctx.fill(); }
  ctx.fillStyle = Hh.accent; ctx.globalAlpha = 0.25; ctx.fillRect(0, FLOOR - 14, W, 14); ctx.globalAlpha = 1;
  ctx.fillStyle = Hh.floor; ctx.fillRect(0, FLOOR, W, H - FLOOR);
  if (lv >= 8) { ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -40; x < W + 40; x += 40) { ctx.moveTo(x, FLOOR); ctx.lineTo(x + (x - W / 2) * 0.5, H); } for (let y = FLOOR + 14; y < H; y += 18) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); }
  else { ctx.fillStyle = 'rgba(0,0,0,.06)'; for (let y = FLOOR + 10; y < H; y += 16) ctx.fillRect(0, y, W, 1); }
  if (lv >= 1) { ctx.fillStyle = '#c84a5a'; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.moveTo(150, FLOOR); ctx.lineTo(210, FLOOR); ctx.lineTo(240, H); ctx.lineTo(120, H); ctx.fill(); ctx.globalAlpha = 1; }
  if (lv >= 6) { ctx.fillStyle = Hh.accent; ctx.beginPath(); ctx.roundRect(110, 6, 140, 16, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 10px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.fillText(T(Hh.vi, Hh.en), W / 2, 17); }
  if (lv >= 7) { ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W / 2, 22); ctx.lineTo(W / 2, 30); ctx.stroke(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(W / 2, 32, 16, 4, 0, 0, 7); ctx.fill(); for (let i = -2; i <= 2; i++) { ctx.fillStyle = 'rgba(253,243,200,' + (0.6 + 0.3 * Math.sin(tg * 3 + i)) + ')'; ctx.beginPath(); ctx.arc(W / 2 + i * 7, 35, 2.2, 0, 7); ctx.fill(); } }
  if (lv >= 3) for (const px of [12, W - 12]) { ctx.fillStyle = '#b98a5a'; ctx.fillRect(px - 7, FLOOR + 4, 14, 14); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(px - 5, FLOOR - 4, 5, 12, -0.4, 0, 7); ctx.ellipse(px + 5, FLOOR - 4, 5, 12, 0.4, 0, 7); ctx.ellipse(px, FLOOR - 10, 5, 14, 0, 0, 7); ctx.fill(); }
  // hiện vật
  HALLS[h].items.forEach((_, i) => drawSpot(ctx, i, lv));
  if (lv >= 5) { ctx.strokeStyle = '#c84a4a'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const x = SPOTS[4 + i].x; ctx.beginPath(); ctx.moveTo(x - 30, 156); ctx.quadraticCurveTo(x, 164, x + 30, 156); ctx.stroke(); } ctx.fillStyle = '#f2c14e'; for (let i = 0; i <= 4; i++) { const x = SPOTS[4].x - 30 + i * 82; if (i === 4) break; ctx.fillRect(x - 1.5, 146, 3, 14); ctx.fillRect(x + 58.5, 146, 3, 14); } }
  for (const v of visitors) drawVisitor(ctx, v);
  ctx.textAlign = 'center'; ctx.font = '900 11px "Be Vietnam Pro",system-ui';
  ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; for (const c of coinsFx) { ctx.globalAlpha = 1 - c.t / 1.1; ctx.strokeText(c.txt, c.x, c.y); ctx.fillStyle = '#7a5200'; ctx.fillText(c.txt, c.x, c.y); }
  ctx.globalAlpha = 1;
  if (lv >= 10) { ctx.fillStyle = 'rgba(253,227,160,.9)'; for (let i = 0; i < 8; i++) { const k = (tg * 0.3 + i / 8) % 1; ctx.globalAlpha = Math.sin(k * Math.PI); ctx.fillRect((i * 47 + 20) % W, 20 + (i * 31) % 100, 2, 2); } ctx.globalAlpha = 1; }
}
function drawSpot(ctx, i, lv) {
  const s = SPOTS[i], id = HALLS[st.hall].id + i, it = itemById[id], own = st.own[id] || 0, R = RAR[it.r];
  if (s.wall) {
    if (lv >= 2) { ctx.fillStyle = 'rgba(253,243,200,.35)'; ctx.beginPath(); ctx.moveTo(s.x - 6, 22); ctx.lineTo(s.x + 6, 22); ctx.lineTo(s.x + 30, 92); ctx.lineTo(s.x - 30, 92); ctx.fill(); ctx.fillStyle = '#5a5470'; ctx.fillRect(s.x - 6, 20, 12, 4); }
    ctx.fillStyle = lv >= 4 ? '#e0b040' : '#9a6e44'; ctx.fillRect(s.x - 27, s.y - 25, 54, 48);
    ctx.fillStyle = own ? '#fffdf8' : '#e9e4f0'; ctx.fillRect(s.x - 23, s.y - 21, 46, 40);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 34, 22, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = lv >= 4 ? '#f3effc' : '#ece4d8'; ctx.fillRect(s.x - 17, s.y + 6, 34, 28); ctx.fillStyle = lv >= 4 ? '#e0b040' : '#d0c4b0'; ctx.fillRect(s.x - 20, s.y + 2, 40, 6);
    if (own) { ctx.fillStyle = 'rgba(191,230,255,.25)'; ctx.fillRect(s.x - 18, s.y - 30, 36, 32); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; ctx.strokeRect(s.x - 18, s.y - 30, 36, 32); }
  }
  const cy = s.wall ? s.y : s.y - 12;
  if (own) {
    if (it.r >= 2) { ctx.save(); ctx.globalAlpha = 0.28 + Math.sin(tg * 2 + i) * 0.1; ctx.fillStyle = R.c; ctx.shadowColor = R.c; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(s.x, cy, 13, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.font = '26px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.e, s.x, cy + 1 + (it.r >= 3 ? Math.sin(tg * 2) * 1.5 : 0)); ctx.textBaseline = 'alphabetic';
    if (st.featured === id) { ctx.fillStyle = '#f2c14e'; ctx.font = '900 9px "Be Vietnam Pro",system-ui'; ctx.fillText('★×3', s.x + 16, cy - 14); }
    ctx.fillStyle = R.c; ctx.font = '900 8px "Be Vietnam Pro",system-ui'; ctx.fillText('Lv' + levelOf(own), s.x, s.wall ? s.y + 32 : s.y + 24);
  } else { ctx.fillStyle = '#b8b0c8'; ctx.font = '900 18px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.fillText('?', s.x, cy + 6); }
}
function drawVisitor(ctx, v) {
  const bob = v.stop > 0 ? 0 : Math.abs(Math.sin(tg * 8 + v.x)) * 2, x = v.x, y = v.y - bob;
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x, v.y + v.r * 0.9, v.r * 0.9, 2.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = v.c; ctx.strokeStyle = 'rgba(53,45,92,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, v.r, 0, 7); ctx.fill(); ctx.stroke();
  if (v.hat) { ctx.fillStyle = '#5a5470'; ctx.fillRect(x - v.r * 0.7, y - v.r - 2, v.r * 1.4, 3); ctx.fillRect(x - v.r * 0.45, y - v.r - 8, v.r * 0.9, 7); }
  const look = v.stop > 0 ? 0 : Math.sign(v.tx - v.x);
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 3 + look * 1.5, y - (v.stop > 0 ? 2 : 0), 1.3, 0, 7); ctx.arc(x + 3 + look * 1.5, y - (v.stop > 0 ? 2 : 0), 1.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x - 5, y + 3, 1.5, 0, 7); ctx.arc(x + 5, y + 3, 1.5, 0, 7); ctx.fill();
  if (v.heart > 0) { ctx.globalAlpha = Math.min(1, v.heart); ctx.fillStyle = '#e8536f'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♥', x, y - v.r - 4 - (1.2 - v.heart) * 8); ctx.globalAlpha = 1; }
}

// ---------- Chạm vào phòng ----------
$('cv').addEventListener('pointerdown', (e) => {
  const r = $('cv').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  for (let i = visitors.length - 1; i >= 0; i--) {
    const v = visitors[i];
    if (Math.hypot(v.x - x, v.y - y) < v.r + 8) {
      if (v.tip > 0) return;
      const g = tipValue(st); st.coins += g; st.total += g; st.tips++; v.tip = 6; v.heart = 1.2;
      coinsFx.push({ x: v.x, y: v.y - 14, txt: '+' + fmt(g), t: 0 }); Hub.sound.play('eat');
      if (st.tips >= 100) Hub.unlock('tips'); return;
    }
  }
  SPOTS.forEach((s, i) => { const cy = s.wall ? s.y : s.y - 12; if (Math.abs(x - s.x) < 26 && Math.abs(y - cy) < 26) openItem(HALLS[st.hall].id + i); });
});
function openItem(id) {
  const it = itemById[id], own = st.own[id] || 0, R = RAR[it.r];
  if (!own) { sheet('<div class="box"><h2>❔ ' + T('Chưa tìm thấy', 'Not found yet') + '</h2><p class="muted">' + T('Món đồ ', 'A ') + '<b style="color:' + R.c + '">' + T(R.vi, R.en) + '</b>' + T(' này đang chờ bạn ở ', ' piece is waiting at ') + '<b>' + T(HALLS[it.hall].trip[0], HALLS[it.hall].trip[1]) + '</b>. ' + T('Cử đoàn thám hiểm đi càng lâu càng dễ gặp đồ hiếm.', 'Longer expeditions find rarer pieces.') + '</p><div class="row"><button class="btn pri" data-a="close">OK</button></div></div>'); return; }
  const lv = levelOf(own), nxt = lv < 10 ? nextCopies(lv) : 0;
  sheet('<div class="box" style="--c:' + R.c + '"><div class="big">' + it.e + '</div><h2>' + esc(T(it.vi, it.en)) + '</h2><div class="meta">' + T(R.vi, R.en) + ' · ' + T(HALLS[it.hall].vi, HALLS[it.hall].en) + '</div><p class="story">' + esc(T(it.story, it.story_en)) + '</p><ul class="lines"><li><span>⭐ ' + T('Cấp', 'Level') + '</span><b>' + lv + '/10</b></li><li><span>📦 ' + T('Bản sao', 'Copies') + '</span><b>' + own + (nxt ? ' / ' + nxt + T(' để lên cấp', ' for next level') : '') + '</b></li><li><span>🪙 ' + T('Thu hút', 'Appeal') + '</span><b>' + fmt(itemAppeal(it, own) * (st.featured === id ? 3 : 1)) + '/s</b></li></ul>' + (st.featured === id ? '<p class="ok">★ ' + T('Hiện vật nổi bật hôm nay: thu nhập ×3', 'Today\'s featured piece: ×3 income') + '</p>' : '') + '<div class="row"><button class="btn pri" data-a="close">' + T('Đóng', 'Close') + '</button></div></div>');
}

// ---------- Thanh trên ----------
$('prevh').addEventListener('click', () => switchHall(-1));
$('nexth').addEventListener('click', () => switchHall(1));
function switchHall(d) { const list = [...st.halls].sort((a, b) => a - b), i = list.indexOf(st.hall); st.hall = list[(i + d + list.length) % list.length]; Hub.sound.play('open'); barKey = ''; refreshBar(); }
let barKey = '';
function refreshBar() {
  const key = [fmt(st.coins), fmt(incCache), st.hall, st.halls.length, Hub.lang()].join('|'); if (key === barKey) return; barKey = key;
  $('r-coins').textContent = '🪙 ' + fmt(st.coins); $('r-inc').textContent = '+' + fmt(incCache) + '/s';
  const n = HALLS[st.hall].items.filter((_, i) => st.own[HALLS[st.hall].id + i]).length;
  $('hname').textContent = T(HALLS[st.hall].vi, HALLS[st.hall].en) + ' · ' + n + '/8';
  $('prevh').disabled = $('nexth').disabled = st.halls.length < 2;
}

// ---------- Bảng ----------
const TABS = [['explore', '🧭', 'Thám hiểm', 'Explore'], ['halls', '🏛️', 'Phòng trưng bày', 'Halls'], ['upg', '⬆️', 'Nâng cấp', 'Upgrades'], ['stats', '🏅', 'Thành tích', 'Records']];
let tab = 'explore', pickHall = 0, pickTrip = 0;
function refreshTabs() { $('tabs').innerHTML = TABS.map(([id, ic, vi, en]) => '<button role="tab" data-tab="' + id + '" aria-selected="' + (tab === id) + '"><span class="ti">' + ic + '</span> <span>' + T(vi, en) + '</span></button>').join(''); }
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; Hub.sound.play('open'); refreshTabs(); renderPanel(); $('panel').scrollTop = 0; });
function renderExplore() {
  const now = Date.now(), free = slots(st) - st.exps.length, ready = st.exps.filter((e) => now >= e.end).length;
  if (!st.halls.includes(pickHall)) pickHall = st.hall;
  let h = '<div class="card"><h3>🧭 ' + T('Đoàn thám hiểm', 'Expeditions') + '<small>' + st.exps.length + '/' + slots(st) + T(' đoàn', ' teams') + '</small></h3><p class="muted">' + T('Cử đoàn đi tìm cổ vật (miễn phí). Đi càng lâu mang về càng nhiều và càng hiếm. Đồ trùng nhau sẽ làm hiện vật lên cấp. Đoàn vẫn đi khi bạn tắt game.', 'Send teams to find artifacts (free). Longer trips bring more and rarer pieces. Duplicates level up your exhibits. Teams keep travelling while the game is closed.') + '</p>';
  for (const e of st.exps) {
    const left = (e.end - now) / 1000, k = Math.min(1, 1 - left / ((e.end - e.start) / 1000));
    h += '<div class="exp"><span>' + T(HALLS[e.h].trip[0], HALLS[e.h].trip[1]) + ' · ' + T(TRIPS[e.t].vi, TRIPS[e.t].en) + '</span>' + (left <= 0 ? '<b class="ok">✔ ' + T('Đã về', 'Back') + '</b>' : '<b>⏳ ' + dur(left) + '</b>') + '<div class="chance"><i style="width:' + Math.round(k * 100) + '%"></i></div></div>';
  }
  if (ready) h += '<button class="btn warm" data-a="claim">🎁 ' + T('Nhận cổ vật', 'Collect finds') + ' (' + ready + ')</button>';
  h += '</div>';
  h += '<div class="card"><h3>🗺️ ' + T('Cử đoàn mới', 'New expedition') + '</h3><p class="lbl">' + T('Điểm đến', 'Destination') + '</p><div class="chips">' + st.halls.map((i) => '<button data-ph="' + i + '" aria-pressed="' + (pickHall === i) + '">' + HALLS[i].items[0].e + ' ' + T(HALLS[i].trip[0], HALLS[i].trip[1]) + '</button>').join('') + '</div>' +
    '<p class="lbl">' + T('Thời gian', 'Duration') + '</p><div class="chips">' + TRIPS.map((t, i) => '<button data-pt="' + i + '" aria-pressed="' + (pickTrip === i) + '">' + dur(tripTime(st, i)) + ' · ' + t.n + '📦</button>').join('') + '</div>' +
    '<p class="muted">' + T('Cơ hội đồ Quý/Huyền thoại ×', 'Rare/Legendary odds ×') + TRIPS[pickTrip].rare.toFixed(1) + '</p><button class="btn pri" data-a="send"' + (free > 0 ? '' : ' disabled') + '>🚶 ' + (free > 0 ? T('Khởi hành', 'Depart') : T('Hết đoàn rảnh', 'No free team')) + '</button></div>';
  return h;
}
function renderHalls() {
  return HALLS.map((Hh, i) => {
    const open = st.halls.includes(i), n = Hh.items.filter((_, j) => st.own[Hh.id + j]).length, lv = st.decor[i] || 0;
    let h = '<div class="card reg" style="--rc:' + Hh.accent + '"><h3>' + T(Hh.vi, Hh.en) + '<small>' + n + '/8' + (hallDone(st, i) ? ' · ✨×2' : '') + '</small></h3>';
    h += '<div class="emo">' + Hh.items.map((it, j) => '<span class="' + (st.own[Hh.id + j] ? '' : 'no') + '" style="--c:' + RAR[[0, 0, 0, 1, 1, 2, 2, 3][j]].c + '">' + (st.own[Hh.id + j] ? it.e : '❔') + '</span>').join('') + '</div>';
    if (!open) { h += '<button class="btn warm" data-buy="' + i + '"' + (st.coins >= Hh.cost ? '' : ' disabled') + '>🔓 ' + T('Xây phòng', 'Build hall') + ' · 🪙 ' + fmt(Hh.cost) + '</button>'; }
    else {
      const c = decorCost(i, lv);
      h += '<p class="muted">🪙 ' + fmt(hallIncome(st, i) * globalMult(st)) + '/s · ' + T('Trang trí cấp ', 'Decor lv ') + lv + '/' + DECOR_MAX + ' (×' + decorMult(lv).toFixed(2) + ')' + (lv < DECOR_MAX ? ' · ' + T('kế tiếp: ', 'next: ') + DECOR_NAMES[lv][Hub.lang() === 'en' ? 1 : 0] : '') + '</p><div class="row">' +
        (lv < DECOR_MAX ? '<button class="btn pri" data-dec="' + i + '"' + (st.coins >= c ? '' : ' disabled') + '>🛠️ ' + T('Trang trí', 'Decorate') + ' · 🪙 ' + fmt(c) + '</button>' : '<span class="ok">✨ ' + T('Phòng hoàn hảo', 'Perfect hall') + '</span>') +
        (st.hall !== i ? '<button class="btn" data-view="' + i + '">👀 ' + T('Xem phòng', 'View') + '</button>' : '') + '</div>';
    }
    return h + '</div>';
  }).join('');
}
const DECOR_NAMES = [['thảm đỏ', 'red carpet'], ['đèn rọi tranh', 'spotlights'], ['chậu cây xanh', 'plants'], ['khung vàng', 'gold frames'], ['dây ngăn lối', 'rope barriers'], ['băng rôn', 'banner'], ['đèn chùm', 'chandelier'], ['sàn đá hoa', 'marble floor'], ['giếng trời', 'skylight'], ['ánh lấp lánh', 'sparkles']];
function upgInfo(k, lv) {
  if (k === 'ticket') return T('thu nhập ', 'income ') + '+' + lv * 15 + '%';
  if (k === 'ads') return T('khách đông hơn: thu nhập ', 'more visitors: income ') + '+' + lv * 10 + '%';
  if (k === 'explorers') return (1 + lv) + T(' đoàn thám hiểm', ' expedition teams');
  if (k === 'speed') return T('chuyến đi nhanh hơn ', 'trips faster by ') + Math.round((1 - Math.pow(0.96, lv)) * 100) + '%';
  return T('khách boa khi chạm: ', 'tap tips: ') + '+' + lv * 20 + '%';
}
function renderUpg() {
  let h = '<div class="card"><p class="muted">' + T('Chạm vào khách trong phòng để nhận tiền boa (mỗi khách 6 giây một lần). Chạm hiện vật để xem câu chuyện của nó.', 'Tap visitors for tips (once every 6 s each). Tap an exhibit to read its story.') + '</p></div>';
  for (const k of Object.keys(UPG)) {
    const U = UPG[k], lv = st.up[k], max = lv >= U.max, c = upgCost(k, lv);
    h += '<div class="card skc"><div class="ic">' + U.icon + '</div><div><b>' + T(U.vi, U.en) + '</b> <span class="pill">' + lv + '/' + U.max + '</span><p class="muted">' + upgInfo(k, lv) + (max ? '' : '<br>→ ' + upgInfo(k, lv + 1)) + '</p></div><button class="btn pri" data-up="' + k + '"' + (max || st.coins < c ? ' disabled' : '') + '>' + (max ? T('Tối đa', 'Max') : '🪙 ' + fmt(c)) + '</button></div>';
  }
  return h;
}
function renderStats() {
  const un = Hub.unlocked() || {}, ach = Hub.meta.achievements || [], found = ITEMS.filter((x) => st.own[x.id]).length;
  let h = '<div class="card"><h3>📊 ' + T('Thống kê', 'Statistics') + '</h3><div class="stats">' +
    [['🏛️', T('Hiện vật', 'Exhibits'), found + '/' + ITEMS.length], ['🧭', T('Chuyến thám hiểm', 'Expeditions'), st.trips], ['🪙', T('Tổng thu nhập', 'Total earned'), fmt(st.total)], ['💝', T('Tiền boa', 'Tips'), st.tips], ['🎟️', T('Hệ số vé', 'Ticket multiplier'), '×' + globalMult(st).toFixed(2)]]
      .map(([i, a, b]) => '<span><i>' + i + ' ' + a + '</i>' + b + '</span>').join('') + '</div></div>';
  h += '<div class="card"><h3>🏅 ' + T('Thành tích', 'Achievements') + '</h3><div class="ach">' + ach.map((a) => '<div class="' + (un[a.id] ? 'on' : '') + '">' + a.icon + ' <b>' + esc(T(a.name, a.name_en)) + '</b><br>' + esc(T(a.desc, a.desc_en)) + '</div>').join('') + '</div><div class="row" style="margin-top:10px"><button class="btn" data-a="reset">🗑️ ' + T('Chơi lại từ đầu', 'Reset save') + '</button></div></div>';
  return h;
}
// [w24] đang nhấn (ngón tay / chuột) trong bảng: hoãn vẽ lại tới khi nhả. Vẽ lại giữa lúc nhấn thay nút dưới ngón tay
// → trình duyệt không phát click (nhấn và nhả trên hai nút khác nhau) → "bấm không ăn". Nhả ra là vẽ bù ngay.
let panelPress = false, panelLate = false, pressAt = 0;
$('panel').addEventListener('pointerdown', () => { panelPress = true; pressAt = performance.now(); }, true);
['pointerup', 'pointercancel'].forEach((ev) => addEventListener(ev, () => {
  if (!panelPress) return; panelPress = false;
  if (panelLate) { panelLate = false; setTimeout(renderPanel, 0); } // sau click của lần nhả này
}, true));
function renderPanel() {
  if (document.hidden) return; // vẽ lại khi quay về tab
  if (panelPress && performance.now() - pressAt < 1500) { panelLate = true; return; } // nhả ngoài khung không về: tối đa 1.5 s
  const p = $('panel'), top = p.scrollTop;
  p.innerHTML = tab === 'explore' ? renderExplore() : tab === 'halls' ? renderHalls() : tab === 'upg' ? renderUpg() : renderStats();
  p.scrollTop = top;
}
let affKey = '';
function refreshAfford() {
  if (tab !== 'halls' && tab !== 'upg') return;
  const k = Object.keys(UPG).map((x) => st.coins >= upgCost(x, st.up[x])).join() + HALLS.map((Hh, i) => st.coins >= Hh.cost && st.coins >= decorCost(i, st.decor[i] || 0)).join() + HALLS.map((Hh) => st.coins >= Hh.cost).join() + Hub.lang();
  if (k !== affKey) { affKey = k; renderPanel(); }
}
function claim() {
  const now = Date.now(), done = st.exps.filter((e) => now >= e.end); if (!done.length) return;
  st.exps = st.exps.filter((e) => now < e.end);
  const res = [];
  for (const e of done) for (const id of tripLoot(rnd, st, e.h, e.t)) { const r = addItem(st, id); res.push({ id, ...r }); }
  st.trips += done.length; lastDone = 0;
  incCache = income(st); checkAch(res);
  Hub.sound.play(res.some((r) => r.isNew) ? 'record' : 'bonus');
  sheet('<div class="box"><h2>🎁 ' + T('Đoàn thám hiểm mang về', 'Your explorers found') + '</h2><div class="finds">' + group(res).map((r) => { const it = itemById[r.id]; return '<div style="--c:' + RAR[it.r].c + '"><span>' + it.e + '</span><small>' + esc(T(it.vi, it.en)) + (r.n > 1 ? ' ×' + r.n : '') + '</small>' + (r.isNew ? '<b class="nw">' + T('MỚI', 'NEW') + '</b>' : r.up ? '<b class="lu">' + T('LÊN CẤP', 'LEVEL UP') + '</b>' : '') + '</div>'; }).join('') + '</div><div class="row"><button class="btn pri" data-a="close">' + T('Trưng bày!', 'Display them!') + '</button></div></div>');
  barKey = ''; refreshBar();
}
function group(res) {
  const m = new Map();
  for (const r of res) { const g = m.get(r.id) || { id: r.id, n: 0, isNew: false, up: false }; g.n++; g.isNew = g.isNew || r.isNew; g.up = g.up || r.up; m.set(r.id, g); }
  return [...m.values()].sort((a, b) => itemById[b.id].r - itemById[a.id].r);
}
function checkAch(res) {
  Hub.unlock('trip1');
  if (res && res.some((r) => itemById[r.id].r === 3)) Hub.unlock('legend');
  const found = ITEMS.filter((x) => st.own[x.id]).length;
  if (found >= 10) Hub.unlock('found10');
  if (found >= ITEMS.length) Hub.unlock('all');
  if (HALLS.some((_, i) => hallDone(st, i))) Hub.unlock('done1');
  if (ITEMS.some((x) => levelOf(st.own[x.id] || 0) >= 10)) Hub.unlock('lv10');
  if (st.total >= 1e6) Hub.unlock('rich');
}
$('panel').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.ph) pickHall = +d.ph;
  else if (d.pt) pickTrip = +d.pt;
  else if (d.a === 'send') { if (st.exps.length >= slots(st)) return; const now = Date.now(); st.exps.push({ h: pickHall, t: pickTrip, start: now, end: now + tripTime(st, pickTrip) * 1000 }); Hub.sound.play('flag'); save(); }
  else if (d.a === 'claim') { claim(); }
  else if (d.buy) { const i = +d.buy; if (st.coins < HALLS[i].cost || st.halls.includes(i)) return; st.coins -= HALLS[i].cost; st.halls.push(i); st.hall = i; pickHall = i; Hub.sound.play('record'); note('🏛️ ' + T('Khánh thành ', 'Opened ') + esc(T(HALLS[i].vi, HALLS[i].en))); Hub.unlock('hall2'); if (st.halls.length === HALLS.length) Hub.unlock('hall6'); incCache = income(st); }
  else if (d.dec) { const i = +d.dec, lv = st.decor[i] || 0, c = decorCost(i, lv); if (lv >= DECOR_MAX || st.coins < c) return; st.coins -= c; st.decor[i] = lv + 1; st.hall = i; Hub.sound.play('bonus'); if (lv + 1 >= DECOR_MAX) Hub.unlock('decor10'); incCache = income(st); }
  else if (d.view) { st.hall = +d.view; Hub.sound.play('open'); }
  else if (d.up) { const c = upgCost(d.up, st.up[d.up]); if (st.coins < c || st.up[d.up] >= UPG[d.up].max) return; st.coins -= c; st.up[d.up]++; Hub.sound.play('bonus'); incCache = income(st); }
  else if (d.a === 'reset') { sheet('<div class="box" style="--c:#c73a5c"><h2>🗑️ ' + T('Xóa toàn bộ tiến trình?', 'Erase all progress?') + '</h2><p class="muted">' + T('Không thể hoàn tác.', 'This cannot be undone.') + '</p><div class="row"><button class="btn" data-a="reset-ok" style="background:#c73a5c;color:#fff">' + T('Xóa', 'Erase') + '</button><button class="btn" data-a="close">' + T('Hủy', 'Cancel') + '</button></div></div>'); return; }
  else return;
  affKey = ''; barKey = ''; renderPanel(); refreshBar();
});
function sheet(html) { const s = $('sheet'); s.innerHTML = html; s.hidden = false; const f = s.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; }
$('sheet').addEventListener('click', (e) => {
  if (e.target === $('sheet')) return closeSheet();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'close') { closeSheet(); renderPanel(); }
  if (b.dataset.a === 'reset-ok') { closeSheet(); Hub.set('save', null); st = load(); pickFeatured(); incCache = income(st); barKey = ''; renderPanel(); refreshBar(); save(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('sheet').hidden) closeSheet();
  else if ($('sheet').hidden && e.key === 'ArrowLeft') switchHall(-1);
  else if ($('sheet').hidden && e.key === 'ArrowRight') switchHall(1);
});

function offline() {
  const secs = Math.min(OFFLINE_MAX, (Date.now() - (st.seen || Date.now())) / 1000);
  st.seen = Date.now();
  if (secs < 60) return;
  const g = offlineGain(st, secs), back = st.exps.filter((e) => Date.now() >= e.end).length;
  if (g <= 0 && !back) return;
  st.coins += g; st.total += g;
  const hh = Math.floor(secs / 3600), mm = Math.floor(secs % 3600 / 60);
  sheet('<div class="box"><h2>🏛️ ' + T('Bảo tàng vẫn mở cửa khi bạn vắng mặt', 'The museum stayed open') + '</h2><p class="meta">' + (hh ? hh + T(' giờ ', ' h ') : '') + mm + T(' phút', ' min') + '</p><ul class="lines"><li><span>🎟️ ' + T('Tiền vé', 'Ticket sales') + '</span><b>+' + fmt(g) + '</b></li>' + (back ? '<li><span>🧭 ' + T('Đoàn đã về', 'Teams back') + '</span><b>' + back + '</b></li>' : '') + '</ul><p class="muted">' + T('Bảo tàng bán vé tối đa 8 giờ khi bạn không chơi.', 'Ticket sales count for up to 8 hours away.') + '</p><div class="row"><button class="btn pri" data-a="close">' + T('Nhận', 'Collect') + '</button></div></div>');
}

pickFeatured(); incCache = income(st);
offline();
refreshTabs(); renderPanel(); refreshBar();
Hub.started();
Hub.loop(update, render, 30).start();
let ticks = 0;
setInterval(() => { refreshBar(); refreshAfford(); if (++ticks % 40 === 0) save(); }, 250);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); bgLast = Date.now(); } else { bgRun(true); offline(); pickFeatured(); incCache = income(st); refreshBar(); renderPanel(); } });
window.addEventListener('pagehide', save);
// ---------- Chạy nền khi chuyển sang tab/cửa sổ khác ----------
// Trình duyệt ngừng vẽ khi tab bị ẩn, nên mỗi giây (hoặc mỗi phút nếu trình duyệt hãm đồng hồ) ta tự chạy bù phần thời gian đã trôi.
Hub.idle = true;
let bgLast = Date.now();
function bgRun(final) {
  const now = Date.now();
  if ((!document.hidden && !final) || Hub.paused) { bgLast = now; return; }
  const real = (now - bgLast) / 1000, sim = Math.min(900, real); bgLast = now;
  for (let i = 0, n = Math.floor(sim * 30); i < n; i++) update(1 / 30);
  st.seen = now - (real - sim) * 1000;
}
setInterval(bgRun, 1000);

Hub.on('settings', () => { barKey = ''; affKey = ''; refreshTabs(); renderPanel(); refreshBar(); });
window.__bt = { get st() { return st; }, get visitors() { return visitors; }, claim, save, offline, finish: () => { for (const e of st.exps) e.end = Date.now() - 1; }, setTab: (t) => { tab = t; refreshTabs(); renderPanel(); }, give: (c) => { st.coins += c; } };

// [w28] nút menu ☰ của game: mở thẻ menu của Hub (tạm dừng: Tiếp tục, Chơi lại, Cài đặt nhanh – âm thanh, rung, Cỡ nút –, Hướng dẫn, Thoát game);
// game đã có ☰ riêng → tắt nút ☰ chung do Hub chèn
try { Hub.menuBtn = false; } catch (e) { /* */ }
{ const mb = document.getElementById('gmenu'); if (mb) mb.addEventListener('click', (e) => { e.preventDefault(); if (Hub.paused) return; if (Hub.menu) Hub.menu(); else Hub.pause(); }); }
