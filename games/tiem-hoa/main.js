// Tiệm Hoa Bông – bó hoa đúng ý khách: chọn hoa, giấy gói, ruy băng rồi trao tận tay. 30 ngày, nâng cấp tiệm, chế độ vô tận.
import { Hub, T, app, snd, store, particles, rr, txt, wrap, pill, IC, star, clamp, lerp, shade, easeOut, easeBack, coin, fmt, pick, irand, difficulty } from './kit.js';
const DF = difficulty(); // w21: độ khó – khách kiên nhẫn ít hơn, đến dày hơn, chỉ tiêu ngày cao hơn
import { flower, bouquet, leaf } from './flowers.js';
import { FLOWERS, WRAPS, RIBBONS, avail, goalFor, starsFor, makeOrder as mkOrder, priceOf as pOf, matches } from './shop.js';

const DAYS = 30;
const UPG = [
  { id: 'pat', vi: 'Nhạc dịu êm', en: 'Calm music', dvi: 'Khách kiên nhẫn hơn 15%/cấp', den: 'Customers wait 15% longer per level', cost: [80, 180, 320] },
  { id: 'tip', vi: 'Hũ tiền boa', en: 'Tip jar', dvi: 'Tiền boa +25%/cấp', den: 'Tips +25% per level', cost: [100, 220, 400] },
  { id: 'slot', vi: 'Quầy thứ tư', en: 'Fourth counter', dvi: 'Phục vụ 4 khách cùng lúc', den: 'Serve 4 customers at once', cost: [350] },
  { id: 'auto', vi: 'Máy thắt nơ', en: 'Bow machine', dvi: 'Tự thắt ruy băng đúng ý khách', den: 'Ties the right ribbon automatically', cost: [500] },
  { id: 'deco', vi: 'Trang trí tiệm', en: 'Shop decor', dvi: 'Tiệm đẹp hơn, khách trả thêm 10%/cấp', den: 'Prettier shop, +10% pay per level', cost: [150, 300, 600] }
];
const P = store('v1', { day: 1, stars: [], coins: 0, earned: 0, served: 0, upg: { pat: 0, tip: 0, slot: 0, auto: 0, deco: 0 }, bestEndless: 0, perfectDays: 0 });
const fx = particles();
let S, scene = 'title', mode = 'day', day = 1, time = 0, dur = 120, cust = [], spawnT = 0, cur = null, got = 0, goal = 0, served = 0, lost = 0, combo = 0, comboT = 0, sum = null, over = false, shake = [];
const SK = ['#f2c9a0', '#d9a77a', '#a8714a', '#f6d7bd', '#7a4a2e'], HR = ['#2a1c14', '#5a3a22', '#c98a3a', '#8a8a8a', '#1c1c2a', '#b0452a', '#e0c070'], SH = ['#5b8def', '#ef6f8f', '#45b37f', '#f0a33c', '#8e6bd6', '#3fb7c9'];

const slots = () => 3 + P.upg.slot;
function startDay(m, d) {
  mode = m; day = m === 'day' ? (d || P.day) : 1; update.closing = false; time = 0; dur = m === 'day' ? 120 : 1e9; cust = []; spawnT = 1; cur = { stems: [], wrap: null, ribbon: null }; got = 0; served = 0; lost = 0; combo = 0; over = false; sum = null;
  goal = Math.round(goalFor(day) * (DF.i === 0 ? 0.8 : DF.i === 1 ? 1 : DF.i === 2 ? 1.2 : 1.35)); scene = 'play'; Hub.started(); snd.good();
}
function effDay() { return mode === 'day' ? day : Math.min(DAYS, 1 + Math.floor(time / 40)); }
function spawn() {
  const free = []; for (let i = 0; i < slots(); i++) if (!cust.some((c) => c.slot === i)) free.push(i); if (!free.length) return;
  const d = effDay(), o = mkOrder(d); const base = clamp(48 - d * 0.7, 26, 48) * DF.d.time * (1 + 0.15 * P.upg.pat) * (o.vip ? 0.75 : 1) + Object.values(o.stems).reduce((a, b) => a + b, 0) * 2.5;
  cust.push({ slot: pick(free), o, pat: base, patMax: base, sk: pick(SK), hr: pick(HR), sh: pick(SH), st: 'in', t: 0, shake: 0 });
  snd.tone(1320, 0.12, { type: 'sine', vol: 0.12 }); snd.tone(1760, 0.2, { type: 'sine', vol: 0.1, at: 0.1 });
}
function addStem(id) { if (!cur || cur.stems.length >= 8) { snd.bad(); return; } if (cur.wrap) { snd.bad(); Hub.toast(T('Đã gói rồi – bỏ đi làm lại nếu cần', 'Already wrapped – bin it to redo'), 1400); return; } cur.stems.push(id); snd.pop(0.9 + cur.stems.length * 0.06); }
function setWrap(id) { if (!cur.stems.length) { snd.bad(); return; } cur.wrap = id; snd.noise(0.25, { vol: 0.12, freq: 2600, ftype: 'bandpass', q: 0.8 }); if (P.upg.auto) { const c = cust.find((q) => q.st === 'wait' && q.o.wrap === id); if (c) cur.ribbon = c.o.ribbon; } }
function setRibbon(id) { if (!cur.wrap) { snd.bad(); Hub.toast(T('Gói giấy trước đã', 'Wrap it first'), 1200); return; } cur.ribbon = id; snd.tone(700, 0.1, { type: 'triangle', vol: 0.15, slide: 1100 }); }
function trash() { if (!cur.stems.length) return; cur = { stems: [], wrap: null, ribbon: null }; snd.noise(0.2, { vol: 0.1, freq: 900 }); }
function deliver(c) {
  if (!c || c.st !== 'wait') return; if (!cur.stems.length) return;
  if (!matches(cur, c.o)) { c.shake = 0.5; c.pat -= c.patMax * 0.12; combo = 0; snd.bad(); Hub.vibrate && Hub.vibrate(15); return; }
  const pay = pOf(c.o, P.upg.deco), frac = c.pat / c.patMax, tip = Math.round(pay * 0.45 * frac * (1 + 0.25 * P.upg.tip) * (1 + Math.min(combo, 5) * 0.1));
  combo++; comboT = 8; got += pay + tip; served++; P.served++; c.st = 'happy'; c.t = 0; c.paid = pay + tip;
  const L = layoutC(c.slot); fx.text(L.x, L.y - 40, '+' + (pay + tip), '#ffd166', 22); fx.burst(L.x, L.y - 20, ['#ff8fb0', '#ffd166', '#fff', '#9be3b0'], 18, 200, { shape: 'petal', r: 4, g: 120, life: 1.1 });
  snd.coin(); if (combo >= 3) snd.tone(880 + combo * 60, 0.15, { type: 'triangle', vol: 0.12, at: 0.15 });
  cur = { stems: [], wrap: null, ribbon: null };
  Hub.unlock('first'); if (c.o.vip) Hub.unlock('vip'); if (combo >= 5) Hub.unlock('combo5'); if (P.served >= 100) Hub.unlock('served100');
}
function endDay() {
  if (over) return; over = true;
  if (Hub.race && Hub.race.on) setTimeout(() => Hub.gameOver({ won: got >= goal, record: false, score: got, format: (v) => v + T(' xu', ' coins'), delay: 600 }), 300); // [w25] Đua online
  if (mode === 'day') {
    const st = starsFor(got, goal);
    const prev = P.stars[day - 1] || 0; if (st > prev) P.stars[day - 1] = st;
    P.coins += got; P.earned += got; if (st > 0 && P.day === day && day < DAYS) P.day++;
    if (st > 0) { Hub.unlock('day1'); if (day >= 10) Hub.unlock('day10'); if (day >= DAYS) Hub.unlock('day30'); if (lost === 0) { P.perfectDays++; Hub.unlock('nolost'); } }
    sum = { st, got, goal, served, lost, newDay: st > 0 && day < DAYS };
    Hub.saveScore(P.stars.reduce((a, b) => a + (b || 0), 0), { mode: 'stars' });
  } else { P.coins += got; P.earned += got; P.bestEndless = Math.max(P.bestEndless, served); sum = { endless: true, got, served, time }; Hub.saveScore(served, { mode: 'endless' }); }
  P.$save(); scene = 'sum'; sum.t0 = S.t; if (sum.st || sum.endless) snd.fanfare(); else snd.bad();
}
function update(dt) {
  if (scene !== 'play' || over) return;
  time += dt; comboT -= dt; if (comboT <= 0) combo = 0;
  if (mode === 'day' && time >= dur) { if (!cust.some((c) => c.st === 'wait')) endDay(); else if (time >= dur + 0.01 && !update.closing) { update.closing = true; } }
  const d = effDay(), interval = clamp(13 - d * 0.3, 5.5, 13) / DF.d.n * (mode === 'endless' ? Math.max(0.55, 1 - time / 900) : 1);
  spawnT -= dt; if (spawnT <= 0 && (mode === 'endless' || time < dur - 8)) { spawn(); spawnT = interval * (0.7 + Math.random() * 0.6); }
  if (mode === 'day' && time >= dur) { for (const c of cust) if (c.st === 'wait') { c.st = 'leave'; c.t = 0; } }
  for (const c of cust) {
    c.t += dt; c.shake = Math.max(0, c.shake - dt);
    if (c.st === 'in' && c.t > 0.5) { c.st = 'wait'; c.t = 0; }
    if (c.st === 'wait') { c.pat -= dt; if (c.pat <= 0) { c.st = 'angry'; c.t = 0; lost++; combo = 0; snd.tone(300, 0.3, { type: 'sawtooth', vol: 0.08, slide: 160, filter: 900 }); if (mode === 'endless' && lost >= 3) setTimeout(endDay, 900); } }
  }
  cust = cust.filter((c) => !((c.st === 'happy' || c.st === 'angry' || c.st === 'leave') && c.t > 0.9));
  if (mode === 'day' && time >= dur && cust.length === 0) endDay();
}
// ---------- bố cục ----------
function L() {
  const W = S.W, H = S.H, sa = Hub.safe, land = W > H * 1.15, top = 54 + sa.t;
  if (!land) { const ch = clamp((H - top) * 0.33, 190, 300); const binH = Math.min(260, (H - top) * 0.36); return { land, top, lw: W, custY: top, custH: ch, benchY: top + ch, benchH: H - top - ch - binH - sa.b, binY: H - binH - sa.b, binH, binX: sa.l, binW: W - sa.l - sa.r }; }
  const bw = Math.min(W * 0.44, 460), lw = W - bw - sa.r, ch = (H - top) * 0.56; return { land, top, lw, custY: top, custH: ch, benchY: top + ch, benchH: H - top - ch - sa.b, binY: top + 4, binH: H - top - sa.b - 6, binX: lw, binW: bw };
}
function layoutC(slot) { const l = L(), n = slots(), x0 = l.land ? Hub.safe.l + 40 : 0, w = (l.lw - x0) / n; return { x: x0 + w * (slot + 0.5), y: l.custY + l.custH - 6, w }; }
function bubbleH(c) { return 30 + Math.ceil(Object.keys(c.o.stems).length / 2) * 30; }
function pScale(l) { return clamp((l.custH - 90 - 26) / 104, 0.5, 1.05); }
// ---------- vẽ ----------
function shopBg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fde9ee'); g.addColorStop(1, '#f3d9e2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.4)'; for (let x = 0; x < W; x += 36) ctx.fillRect(x, 0, 14, H);
  if (P.upg.deco > 0) { for (let k = 0; k < 8 * P.upg.deco; k++) { const x = (k * 97) % W, y = 70 + (k * 53) % (H * 0.25); flower(ctx, FLOWERS[k % FLOWERS.length].id, x, y, 7, k); } }
}
function person(ctx, c, x, y, s) {
  let dy = 0, dx = 0; if (c.st === 'in') dy = (1 - easeOut(c.t / 0.5)) * 60; if (c.st === 'happy' || c.st === 'angry' || c.st === 'leave') dx = easeOut(c.t / 0.9) * (c.st === 'angry' ? -1 : 1) * 160; if (c.shake) dx += Math.sin(c.shake * 60) * 6;
  ctx.save(); ctx.translate(x + dx, y + dy); ctx.scale(s, s); ctx.globalAlpha = c.st === 'in' ? clamp(c.t * 3, 0, 1) : (c.st === 'wait' ? 1 : 1 - c.t / 0.9);
  ctx.fillStyle = c.sh; rr(ctx, -36, -36, 72, 46, 22); ctx.fill(); ctx.fillStyle = c.sk; ctx.fillRect(-8, -48, 16, 14);
  ctx.beginPath(); ctx.arc(0, -70, 27, 0, 7); ctx.fill(); ctx.fillStyle = c.hr; ctx.beginPath(); ctx.arc(0, -76, 28, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(14, -90, -26, -70); ctx.fill();
  if (c.o.vip) { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(-16, -100); ctx.lineTo(-10, -112); ctx.lineTo(-3, -102); ctx.lineTo(4, -114); ctx.lineTo(10, -102); ctx.lineTo(17, -112); ctx.lineTo(18, -98); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#2a1c24'; ctx.beginPath(); ctx.arc(-9, -68, 3, 0, 7); ctx.arc(9, -68, 3, 0, 7); ctx.fill();
  const mood = c.st === 'happy' ? 1 : c.st === 'angry' ? -1 : c.pat / c.patMax > 0.35 ? 0.5 : -0.5;
  ctx.strokeStyle = '#6a2a2a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); if (mood > 0) ctx.arc(0, -60, mood > 0.7 ? 8 : 5, 0.2, Math.PI - 0.2); else ctx.arc(0, -52, 6, Math.PI + 0.3, -0.3); ctx.stroke();
  ctx.fillStyle = 'rgba(240,120,120,.4)'; ctx.beginPath(); ctx.arc(-16, -62, 4.5, 0, 7); ctx.arc(16, -62, 4.5, 0, 7); ctx.fill();
  if (c.st === 'happy') { bouquet(ctx, c.paidB || { stems: Object.keys(c.o.stems), wrap: c.o.wrap, ribbon: c.o.ribbon }, 30, -10, 0.35); }
  ctx.restore();
}
function bubble(ctx, c, x, y, w) {
  if (c.st !== 'wait' && c.st !== 'in') return;
  const items = Object.entries(c.o.stems); const bw = Math.min(w - 8, 150), bh = bubbleH(c), bx = x - bw / 2, by = Math.max(L().custY + 4, y - bh - 8);
  ctx.save(); ctx.globalAlpha = c.st === 'in' ? clamp(c.t * 2, 0, 1) : 1;
  ctx.fillStyle = c.o.vip ? '#fff6d6' : '#ffffff'; rr(ctx, bx, by, bw, bh, 14); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 8, by + bh); ctx.lineTo(x, by + bh + 10); ctx.lineTo(x + 8, by + bh); ctx.fill();
  if (c.o.vip) { ctx.strokeStyle = '#e6b030'; ctx.lineWidth = 2; rr(ctx, bx, by, bw, bh, 14); ctx.stroke(); }
  items.forEach(([id, n], i) => { const ix = bx + 8 + (i % 2) * (bw / 2), iy = by + 18 + Math.floor(i / 2) * 30; flower(ctx, id, ix + 12, iy, 11); txt(ctx, '×' + n, ix + 28, iy + 1, 14, '#5a3a4a', 'left', 900); });
  const wy = by + bh - 14; const wr = WRAPS.find((q) => q.id === c.o.wrap), rb = RIBBONS.find((q) => q.id === c.o.ribbon);
  ctx.fillStyle = wr.c; ctx.beginPath(); ctx.moveTo(bx + 12, wy - 8); ctx.lineTo(bx + 32, wy - 8); ctx.lineTo(bx + 22, wy + 8); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = rb.c; ctx.beginPath(); ctx.ellipse(bx + 46, wy, 7, 4.5, -0.4, 0, 7); ctx.ellipse(bx + 58, wy, 7, 4.5, 0.4, 0, 7); ctx.fill(); ctx.stroke();
  // kiên nhẫn
  const f = clamp(c.pat / c.patMax, 0, 1); rr(ctx, bx + 70, wy - 4, bw - 80, 8, 4); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fill(); rr(ctx, bx + 70, wy - 4, (bw - 80) * f, 8, 4); ctx.fillStyle = f > 0.5 ? '#45b37f' : f > 0.25 ? '#f0a33c' : '#e23b54'; ctx.fill();
  ctx.restore();
}
function playScreen(ctx, W, H) {
  shopBg(ctx, W, H); const l = L(), sa = Hub.safe;
  // quầy
  ctx.fillStyle = '#c98a5e'; ctx.fillRect(0, l.custY + l.custH - 14, l.lw, 20); ctx.fillStyle = '#e8b48a'; ctx.fillRect(0, l.custY + l.custH - 18, l.lw, 6);
  const ps = pScale(l);
  for (const c of cust) { const p = layoutC(c.slot), py = p.y - 16;
    if (c.st !== 'happy') { ctx.save(); ctx.beginPath(); ctx.rect(0, l.custY, W, l.custH - 14); ctx.clip(); person(ctx, c, p.x, py, ps); ctx.restore(); } else person(ctx, c, p.x, py, ps);
    bubble(ctx, c, p.x, py - 104 * ps, p.w);
    if (c.st === 'wait') S.button('c' + c.slot, p.x - p.w / 2 + 4, l.custY + 4, p.w - 8, l.custH - 18, () => {}, { pad: 0 }) && deliver(c); }
  // bàn làm việc
  const bs = clamp(Math.min((l.benchH - 30) / 236, l.lw / 330), 0.4, 1.1), bx = l.lw / 2, by = l.benchY + 12 + 182 * bs;
  ctx.fillStyle = '#b07a52'; rr(ctx, 10, by + 30 * bs, l.lw - 20, 14, 7); ctx.fill();
  if (cur.stems.length) bouquet(ctx, cur, bx, by, bs, S.t); else txt(ctx, T('Chạm xô hoa để bắt đầu bó', 'Tap a flower bucket to start'), bx, by - 60 * bs, 14, '#a05a7a', 'center', 800, W * 0.6);
  // ghi chú số cành
  if (cur.stems.length) { const cnt = {}; cur.stems.forEach((s) => (cnt[s] = (cnt[s] || 0) + 1)); let k = 0; for (const id in cnt) { flower(ctx, id, 24 + sa.l + (l.land ? 40 : 0) + k * 46, l.benchY + 24, 10); txt(ctx, '×' + cnt[id], 38 + sa.l + (l.land ? 40 : 0) + k * 46, l.benchY + 25, 13, '#5a3a4a', 'left', 900); k++; } }
  if (S.button('trash', l.lw - 62 - (l.land ? 0 : sa.r), l.benchY + 10, 50, 50, pill('', { color: '#a05a7a', icon: IC.trash, r: 25 }))) trash();
  // xô hoa + giấy + nơ
  bins(ctx, l);
  // HUD
  ctx.fillStyle = 'rgba(120,50,80,.88)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#fff', ink: '#7a3a5a', icon: IC.back, r: 22, flat: true }))) { scene = 'title'; }
  const lab = mode === 'day' ? T('Ngày ', 'Day ') + day : T('Vô tận', 'Endless') + ' · ' + T('mất khách ', 'lost ') + lost + '/3';
  txt(ctx, lab, 60 + sa.l + mbX(), 18 + sa.t, 15, '#fff', 'left', 900);
  if (mode === 'day') { const k = clamp(1 - time / dur, 0, 1), tw = Math.min(200, W * 0.32); rr(ctx, 60 + sa.l, 32 + sa.t, tw, 9, 5); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill(); rr(ctx, 60 + sa.l, 32 + sa.t, tw * k, 9, 5); ctx.fillStyle = k > 0.2 ? '#ffd166' : '#ff6b7d'; ctx.fill(); }
  else txt(ctx, T('Đã phục vụ ', 'Served ') + served, 60 + sa.l, 37 + sa.t, 12, '#ffe0ec', 'left', 700);
  coin(ctx, W - 130 - sa.r, 26 + sa.t, 10); txt(ctx, got + (mode === 'day' ? ' / ' + goal : ''), W - 114 - sa.r, 27 + sa.t, 16, got >= goal || mode !== 'day' ? '#ffd166' : '#fff', 'left', 900);
  if (combo >= 2) txt(ctx, 'Combo ×' + combo, W - 16 - sa.r, 66 + sa.t, 14, '#c0306a', 'right', 900);
  if (mode === 'day' && time >= dur && !over) txt(ctx, T('Đóng cửa – phục vụ nốt khách!', 'Closing – serve the last guests!'), l.lw / 2, l.benchY + 12, 14, '#c0306a', 'center', 900);
}
function bins(ctx, l) {
  const A = avail(effDay()), W = S.W; const x0 = l.binX + 8, w = l.binW - 16; ctx.fillStyle = 'rgba(255,255,255,.55)'; rr(ctx, l.binX + 4, l.binY + 2, l.binW - 8, l.binH - 6, 18); ctx.fill();
  const cols = 5, rowsF = Math.ceil(A.fl.length / cols), fh = Math.min(l.land ? 120 : 70, (l.binH - 70) / Math.max(2, rowsF)), cw = w / cols;
  A.fl.forEach((f, i) => { const x = x0 + (i % cols) * cw, y = l.binY + 8 + Math.floor(i / cols) * fh;
    if (S.button('f' + f.id, x + 2, y, cw - 4, fh - 4, (c, X, Y, ww, hh, st) => { c.fillStyle = st.hot ? '#fff' : 'rgba(255,255,255,.75)'; rr(c, X, Y, ww, hh, 12); c.fill(); c.fillStyle = '#7fa8c9'; rr(c, X + ww * 0.2, Y + hh * 0.55, ww * 0.6, hh * 0.4, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(X + ww * 0.25, Y + hh * 0.6, ww * 0.08, hh * 0.3);
      const fr = Math.min(ww, hh) * 0.2; flower(c, f.id, X + ww * 0.32, Y + hh * 0.38, fr, -0.2); flower(c, f.id, X + ww * 0.68, Y + hh * 0.36, fr, 0.3); flower(c, f.id, X + ww * 0.5, Y + hh * 0.26, fr * 1.1, 0);
      if (!Hub.isTouch) txt(c, String((i + 1) % 10), X + 9, Y + 10, 10, '#a05a7a', 'center', 900); })) addStem(f.id);
  });
  const y2 = l.binY + 8 + rowsF * fh + 4, sh = Math.min(l.land ? 76 : 50, l.binY + l.binH - y2 - 10), items = A.wr.length + A.rb.length, sw = w / items;
  A.wr.forEach((wr, i) => { if (S.button('w' + wr.id, x0 + i * sw + 2, y2, sw - 4, sh, (c, X, Y, ww, hh, st) => { c.fillStyle = cur.wrap === wr.id ? '#fff' : 'rgba(255,255,255,.7)'; rr(c, X, Y, ww, hh, 12); c.fill(); if (cur.wrap === wr.id) { c.strokeStyle = '#c0306a'; c.lineWidth = 2; c.stroke(); } c.fillStyle = wr.c; c.beginPath(); c.moveTo(X + ww / 2 - hh * 0.32, Y + hh * 0.2); c.lineTo(X + ww / 2 + hh * 0.32, Y + hh * 0.2); c.lineTo(X + ww / 2, Y + hh * 0.85); c.fill(); c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 1; c.stroke(); })) setWrap(wr.id); });
  A.rb.forEach((rb, i) => { const k = A.wr.length + i; if (S.button('r' + rb.id, x0 + k * sw + 2, y2, sw - 4, sh, (c, X, Y, ww, hh) => { c.fillStyle = cur.ribbon === rb.id ? '#fff' : 'rgba(255,255,255,.7)'; rr(c, X, Y, ww, hh, 12); c.fill(); if (cur.ribbon === rb.id) { c.strokeStyle = '#c0306a'; c.lineWidth = 2; c.stroke(); } c.fillStyle = rb.c; c.strokeStyle = shade(rb.c, -0.3); c.lineWidth = 1; const cx = X + ww / 2, cy = Y + hh / 2; c.beginPath(); c.ellipse(cx - 8, cy, 9, 6, -0.4, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.ellipse(cx + 8, cy, 9, 6, 0.4, 0, 7); c.fill(); c.stroke(); })) setRibbon(rb.id); });
}
function sumScreen(ctx, W, H) {
  shopBg(ctx, W, H);
  S.fit(360, 520, (c, w, h) => {
    rr(c, 0, 0, w, h, 24); c.fillStyle = '#fffafc'; c.fill(); c.strokeStyle = '#e08aa8'; c.lineWidth = 3; c.stroke();
    if (sum.endless) { txt(c, T('Hết ca vô tận', 'Endless shift over'), w / 2, 36, 22, '#7a3a5a', 'center', 900); txt(c, T('Đã phục vụ ', 'Served ') + sum.served + T(' khách', ' customers'), w / 2, 76, 16, '#5a3a4a', 'center', 800); txt(c, T('Kỷ lục ', 'Best ') + P.bestEndless, w / 2, 100, 13, '#a05a7a', 'center', 700); }
    else { txt(c, T('Hết ngày ', 'End of day ') + day, w / 2, 34, 22, '#7a3a5a', 'center', 900); const at = S.t - sum.t0; for (let k = 0; k < 3; k++) star(c, w / 2 - 48 + k * 48, 80, 18 * (k < sum.st ? Math.max(0.05, easeBack(clamp(at * 3 - k * 0.4, 0, 1))) : 1), k < sum.st ? '#ffcf3a' : 'rgba(120,60,90,.15)');
      txt(c, sum.st ? T('Đạt mục tiêu!', 'Goal reached!') : T('Chưa đạt mục tiêu ' + sum.goal, 'Missed the goal of ' + sum.goal), w / 2, 116, 14, sum.st ? '#2f9a6a' : '#c0306a', 'center', 800);
      txt(c, T('Khách vui: ', 'Happy: ') + sum.served + ' · ' + T('Bỏ đi: ', 'Left: ') + sum.lost, w / 2, 138, 13, '#5a3a4a', 'center', 700); }
    coin(c, w / 2 - 40, 168, 11); txt(c, '+' + sum.got + '  (' + fmt(P.coins) + ')', w / 2 - 24, 169, 16, '#c98a00', 'left', 900);
    // nâng cấp
    txt(c, T('Nâng cấp tiệm', 'Shop upgrades'), 18, 200, 15, '#7a3a5a', 'left', 900);
    UPG.forEach((u, i) => { const lv = P.upg[u.id], max = u.cost.length, y = 214 + i * 46; rr(c, 12, y, w - 24, 40, 12); c.fillStyle = 'rgba(224,138,168,.12)'; c.fill();
      txt(c, T(u.vi, u.en) + (max > 1 ? ' ' + lv + '/' + max : ''), 24, y + 13, 13, '#5a3a4a', 'left', 800, w - 150); txt(c, T(u.dvi, u.den), 24, y + 29, 10.5, '#8a6a7a', 'left', 600, w - 150);
      const done = lv >= max, cost = done ? 0 : u.cost[lv];
      if (S.button('u' + u.id, w - 112, y + 5, 94, 30, pill(done ? '✓' : String(cost), { color: done ? '#9be3b0' : P.coins >= cost ? '#c0306a' : '#c9b0bc', ink: done ? '#2f6a4a' : '#fff', size: 13, icon: done ? null : IC.coin, r: 15 }), { disabled: done })) { if (P.coins >= cost) { P.coins -= cost; P.upg[u.id]++; P.$save(); snd.coin(); Hub.unlock('upgrade'); } else { snd.bad(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); } } });
    const bw = (w - 44) / 2;
    if (S.button('again', 16, h - 62, bw, 46, pill(sum.endless ? T('Chơi lại', 'Again') : T('Làm lại ngày', 'Replay day'), { color: '#a05a7a', icon: IC.redo, size: 14 }))) startDay(mode, day);
    if (S.button('nextd', 28 + bw, h - 62, bw, 46, pill(sum.endless ? T('Về tiệm', 'Shop') : sum.newDay ? T('Ngày mới', 'Next day') : T('Về tiệm', 'Shop'), { color: '#2f9a6a', icon: IC.play, size: 14 }))) { if (!sum.endless && sum.newDay) startDay('day', day + 1); else scene = 'title'; }
  });
}
function titleScreen(ctx, W, H) {
  shopBg(ctx, W, H); const sa = Hub.safe, land = W > H * 1.2, cx = land ? W * 0.3 : W / 2;
  // bó hoa minh họa
  const demo = { stems: ['rose', 'lily', 'daisy', 'tulip', 'rose', 'lav', 'sun'], wrap: 'pink', ribbon: 'red' }; const ds = land ? Math.min(W * 0.4, H) / 380 : Math.min(W / 300, H / 640); bouquet(ctx, demo, cx, land ? H * 0.55 + 60 * ds : H * 0.2 + 182 * ds, ds, S.t);
  ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 12; txt(ctx, T('Tiệm Hoa Bông', 'Blossom Shop'), cx, (land ? H * 0.14 : 54) + sa.t, Math.min(46, (land ? W * 0.5 : W) * 0.11), '#b0306a', 'center', 900); ctx.restore();
  txt(ctx, T('Bó hoa đúng ý – khách vui, tiệm đông', 'Perfect bouquets, happy customers'), cx, (land ? H * 0.14 + 34 : 88) + sa.t, 14, '#7a3a5a', 'center', 700, W - 30);
  const bw = Math.min(290, (land ? W * 0.4 : W) - 48), bx = (land ? W * 0.72 : W / 2) - bw / 2; let y = land ? H * 0.25 : H * 0.6;
  DF.row(S, bx, y - 50, bw, 38);
  if (S.button('play', bx, y, bw, 58, pill(T('Ngày ', 'Day ') + P.day + ' / ' + DAYS, { color: '#c0306a', size: 20, icon: IC.play }))) startDay('day');
  y += 68; if (S.button('endless', bx, y, bw, 50, pill(T('Ca vô tận', 'Endless shift') + (P.bestEndless ? ' · ' + P.bestEndless : ''), { color: '#8e5bd6' }))) startDay('endless');
  y += 60; if (S.button('days', bx, y, bw, 46, pill(T('Chọn ngày', 'Pick a day'), { color: '#a05a7a', size: 15 }))) scene = 'days';
  y += 56; coin(ctx, bx + bw / 2 - 60, y, 10); txt(ctx, fmt(P.coins) + T(' xu · ★ ', ' coins · ★ ') + P.stars.reduce((a, b) => a + (b || 0), 0), bx + bw / 2 - 44, y + 1, 14, '#7a3a5a', 'left', 800);
}
function daysScreen(ctx, W, H) {
  shopBg(ctx, W, H); const sa = Hub.safe;
  if (S.button('back', 8 + sa.l + mbX(), 6 + sa.t, 44, 44, pill('', { color: '#c0306a', icon: IC.back, r: 22 }))) scene = 'title';
  txt(ctx, T('Chọn ngày', 'Pick a day'), W / 2, 28 + sa.t, 20, '#7a3a5a', 'center', 900);
  const cols = W > 600 ? 6 : 5, cw = Math.min(80, (W - 30) / cols - 8);
  for (let i = 0; i < DAYS; i++) { const x = W / 2 - (cols * (cw + 8) - 8) / 2 + (i % cols) * (cw + 8), y = 66 + sa.t + Math.floor(i / cols) * (cw + 8); const open = i + 1 <= P.day;
    if (S.button('d' + i, x, y, cw, cw, (c, X, Y, w, h, st) => { c.globalAlpha = open ? 1 : 0.4; rr(c, X, Y, w, h, 14); c.fillStyle = st.hot ? '#fff' : 'rgba(255,255,255,.8)'; c.fill(); txt(c, String(i + 1), X + w / 2, Y + h * 0.4, w * 0.3, '#b0306a', 'center', 900); for (let k = 0; k < 3; k++) star(c, X + w / 2 - 14 + k * 14, Y + h * 0.76, 5.5, k < (P.stars[i] || 0) ? '#ffcf3a' : 'rgba(120,60,90,.15)'); c.globalAlpha = 1; })) { if (open) startDay('day', i + 1); else snd.bad(); } }
}

S = app({
  update(dt) { fx.update(dt); update(dt); },
  render(ctx, W, H) { if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'play') playScreen(ctx, W, H); else if (scene === 'sum') sumScreen(ctx, W, H); else if (scene === 'days') daysScreen(ctx, W, H); fx.draw(ctx); },
  key(code) {
    if (scene !== 'play') { if (code === 'Escape') scene = 'title'; if (scene === 'title' && code === 'Enter') S.press('play'); if (scene === 'sum' && code === 'Enter') S.press('nextd'); return; }
    const A = avail(effDay()); const m = /^Digit(\d)$/.exec(code); if (m) { const i = (+m[1] + 9) % 10; if (A.fl[i]) addStem(A.fl[i].id); }
    const wk = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT'].indexOf(code); if (wk >= 0 && A.wr[wk]) setWrap(A.wr[wk].id);
    const rk = ['KeyA', 'KeyS', 'KeyD', 'KeyF'].indexOf(code); if (rk >= 0 && A.rb[rk]) setRibbon(A.rb[rk].id);
    const ck = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].indexOf(code); if (ck >= 0) deliver(cust.find((c) => c.slot === ck));
    if (code === 'Backspace' || code === 'Delete') trash(); if (code === 'Escape') scene = 'title';
  }
});
Hub.onBack(() => { if (scene !== 'title') { scene = 'title'; return true; } });
Hub.on('restart', () => { if (scene === 'play') startDay(mode, day); });
if (Hub.race) Hub.race.adapt({ levels: { count: () => DAYS, cur: () => Math.max(0, (mode === 'day' ? day : P.day) - 1), label: (i) => T('Ngày ', 'Day ') + (i + 1) }, load: (c) => startDay('day', Math.max(1, Math.min(DAYS, (c.lv | 0) + 1))), score: () => got, fmt: (v) => v + T(' xu', ' coins'), dur: 180 });
window.__t = { get scene() { return scene; }, get cust() { return cust; }, get cur() { return cur; }, get sum() { return sum; }, P, startDay, spawn, addStem, setWrap, setRibbon, deliver, endDay, setTime: (v) => (time = v), setScene: (s) => (scene = s) };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
