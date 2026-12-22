// Xếp Bài Solitaire – kéo thả bài, rút 1 hoặc 3 lá, hoàn tác, tự lên bài.
import { Hub, T, canvas, pointer, keys, particles, text, panel, seg } from './kit.js';
import { deal, canTab, canFound, validRun, won, canAuto, red } from './logic.js';
const W = 360, H = 600, CW = 46, CH = 64, GAP = 4, TY = 92;
const C = canvas(W, H, [1500, 1100]), P = particles();
const SU = ['♠', '♥', '♦', '♣'], RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
let mode = Hub.get('mode', 'd1'), g, hist, moves, t0, time, state, drag = null, auto = false, autoT = 0, tg = 0;
const px = (i) => GAP + i * (CW + GAP);
// [w19] màn ngang/iPad: phóng to cả bàn bài (Z) cho lá bài to, dễ kéo – chiều cao còn lại (He) dùng để xòe cột bài
let Z = 1, He = H, ZX = W / 2;
const TOPB = document.querySelector('.top');
function zoom() {
  // thanh chế độ nằm đè lên mép trái canvas → chừa phần đó, bàn bài canh giữa phần còn lại
  let res = 0; const css = C.view.css || 1;
  if (TOPB && TOPB.offsetWidth) { const r = TOPB.getBoundingClientRect(), c = C.cv.getBoundingClientRect(); if (r.bottom > c.top + 4 && r.left < c.left + c.width / 3) res = Math.max(0, (r.right - c.left) / css + 6); }
  const z = Math.max(1, Math.min((C.VW - res) / 380, C.VH / 372, 1.7)); Z = z > 1.04 ? z : 1; He = Z > 1 ? C.VH / Z : H; ZX = Z > 1 ? -C.ox + res + (C.VW - res) / 2 : W / 2;
}
// [w21] 🎯 Thử thách: rút 3 lá, chỉ được lật cọc 3 vòng, không hoàn tác · 📅 Hằng ngày: chia bài giống nhau cho mọi người (rút 1)
let passes = 1;
const draw3 = () => mode === 'd3' || mode === 'v3';
function reset() { passes = 1; g = deal(mode === 'daily' ? Hub.daily.rng() : Math.random); hist = []; moves = 0; time = 0; t0 = 0; state = 'ready'; drag = null; auto = false; P.clear(); }
const snap = () => { hist.push(JSON.stringify(g)); if (hist.length > 300) hist.shift(); };
function undo() { if (!hist.length || state === 'over') return; if (mode === 'v3') { Hub.toast(T('Chế độ Thử thách không cho hoàn tác', 'No undo in Challenge mode'), 1400); Hub.sound.play('error'); return; } g = JSON.parse(hist.pop()); moves++; Hub.sound.play('move'); }
function begin() { if (state === 'ready') { state = 'play'; t0 = performance.now(); Hub.started(); } }
function flipTops() { for (const p of g.tab) if (p.length && !p[p.length - 1].up) { p[p.length - 1].up = true; } }
function drawStock() {
  begin(); snap(); moves++;
  if (!g.stock.length && mode === 'v3' && passes >= 3) { hist.pop(); moves--; Hub.sound.play('error'); Hub.toast(T('Hết 3 vòng lật cọc!', 'No passes left!'), 1500); return; }
  if (!g.stock.length) { passes++; g.stock = g.waste.reverse().map((c) => ({ ...c, up: false })); g.waste = []; Hub.sound.play('move'); return; }
  const n = draw3() ? 3 : 1; for (let i = 0; i < n && g.stock.length; i++) { const c = g.stock.pop(); c.up = true; g.waste.push(c); }
  Hub.sound.play('open');
}
function tabY(p, i) { let y = TY; const pile = g.tab[p]; const down = pile.filter((c) => !c.up).length, upN = pile.length - down; const room = He - TY - CH - 8; let du = 22, dd = 10; if (down * dd + (upN - 1) * du > room) du = Math.max(12, (room - down * dd) / Math.max(1, upN - 1)); for (let k = 0; k < i; k++) y += pile[k].up ? du : dd; return y; }
function pileAt(x, y) {
  const i = Math.floor((x - GAP / 2) / (CW + GAP)); if (i < 0 || i > 6) return null;
  if (y < TY - 6) return i === 0 ? { k: 'stock' } : i === 1 ? { k: 'waste' } : i >= 3 ? { k: 'found', i: i - 3 } : null;
  return { k: 'tab', i };
}
function take(x, y) {
  const p = pileAt(x, y); if (!p) return null;
  if (p.k === 'waste' && g.waste.length) return { from: p, cards: [g.waste[g.waste.length - 1]], n: 1 };
  if (p.k === 'found' && g.found[p.i].length) return { from: p, cards: [g.found[p.i][g.found[p.i].length - 1]], n: 1 };
  if (p.k === 'tab') { const pile = g.tab[p.i]; for (let k = pile.length - 1; k >= 0; k--) { const cy = tabY(p.i, k); if (y >= cy && pile[k].up) { const cards = pile.slice(k); if (validRun(cards)) return { from: p, cards, n: cards.length, k }; return null; } } }
  return null;
}
function remove(d) { if (d.from.k === 'waste') g.waste.pop(); else if (d.from.k === 'found') g.found[d.from.i].pop(); else g.tab[d.from.i].splice(g.tab[d.from.i].length - d.n, d.n); }
function place(d, to) {
  const c = d.cards[0];
  if (to.k === 'found' && d.n === 1 && canFound(c, g.found[to.i])) { snap(); remove(d); g.found[to.i].push(c); after(true, px(to.i + 3) + CW / 2, 40, c); return true; }
  if (to.k === 'tab' && !(d.from.k === 'tab' && d.from.i === to.i) && canTab(c, g.tab[to.i])) { snap(); remove(d); g.tab[to.i].push(...d.cards); after(false); return true; }
  return false;
}
function after(f, x, y, c) { moves++; flipTops(); Hub.sound.play(f ? 'flag' : 'move'); if (f) P.burst(x, y, red(c) ? '#e8536f' : '#7b68c8', 8, 80); if (won(g)) finish(); else if (canAuto(g) && !auto) { auto = true; Hub.toast(T('Tự động lên bài...', 'Auto-finishing...')); } }
function autoMove(d) {
  for (let i = 0; i < 4; i++) if (d.n === 1 && place(d, { k: 'found', i })) return true;
  for (let i = 0; i < 7; i++) if (place(d, { k: 'tab', i })) return true;
  return false;
}
function autoStep() {
  for (const [k, pile, i] of [['waste', g.waste], ...g.tab.map((p, i) => ['tab', p, i])]) { if (!pile.length) continue; const d = { from: { k, i }, cards: [pile[pile.length - 1]], n: 1 }; for (let f = 0; f < 4; f++) if (place(d, { k: 'found', i: f })) return; }
}
function finish() {
  state = 'over'; auto = false; const secs = Math.round(time);
  Hub.unlock('win1'); if (draw3()) Hub.unlock('win3'); if (mode === 'v3') Hub.unlock('vegas');
  const dRep = mode === 'daily' && !!Hub.daily.done(); if (mode === 'daily' && !dRep) Hub.daily.complete({ secs }); if (secs < 180) Hub.unlock('fast'); Hub.set('wins', Hub.get('wins', 0) + 1); if (Hub.get('wins', 0) >= 10) Hub.unlock('win10');
  P.burst(W / 2, H / 2, '#f2c14e', 40, 200);
  Hub.gameOver({ score: secs, mode, lower: true, won: true, record: !dRep, title: T('Thắng rồi!', 'You win!'), lines: [moves + T(' nước đi', ' moves')], format: (v) => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'), delay: 600 });
}
function card(ctx, c, x, y) {
  ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.roundRect(x, y + 1.5, CW, CH, 6); ctx.fill();
  if (!c.up) { panel(ctx, x, y, CW, CH, 6, '#7b68c8'); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 4, y + 4, CW - 8, CH - 8, 4); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x + CW / 2, y + CH / 2, 8, 0, 7); ctx.fill(); return; }
  panel(ctx, x, y, CW, CH, 6, '#ffffff'); ctx.strokeStyle = '#e6e0f5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, CW - 1, CH - 1, 6); ctx.stroke();
  const col = red(c) ? '#d8384f' : '#352d5c';
  text(ctx, RK[c.r], x + 4, y + 15, 14, col, 'left', 900); text(ctx, SU[c.s], x + CW - 4, y + 15, 13, col, 'right', 700);
  text(ctx, SU[c.s], x + CW / 2, y + CH - 12, 26, col, 'center', 700);
}
function slot(ctx, x, y, s) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, CW - 2, CH - 2, 6); ctx.stroke(); if (s) text(ctx, s, x + CW / 2, y + CH / 2 + 8, 22, 'rgba(255,255,255,.55)'); }
function update(dt) { tg += dt; P.update(dt); if (state === 'play') time = (performance.now() - t0) / 1000; if (auto && state === 'play') { autoT -= dt; if (autoT <= 0) { autoT = 0.09; autoStep(); } } }
function render() {
  zoom();
  const ctx = C.ctx; ctx.fillStyle = '#3f8f6a'; ctx.fillRect(-C.ox, -C.oy, C.VW, C.VH);
  const gr = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 420 * Z); gr.addColorStop(0, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(0,0,0,.15)'); ctx.fillStyle = gr; ctx.fillRect(-C.ox, -C.oy, C.VW, C.VH);
  ctx.save(); if (Z > 1) { ctx.translate(ZX, -C.oy); ctx.scale(Z, Z); ctx.translate(-W / 2, 0); }
  const hide = (c) => drag && drag.cards.includes(c);
  g.stock.length ? card(ctx, g.stock[0], px(0), 14) : slot(ctx, px(0), 14, '↻');
  slot(ctx, px(1), 14); const ws = g.waste.slice(draw3() ? -3 : -1);
  ws.forEach((c, i) => { if (!hide(c)) card(ctx, c, px(1) + i * 10, 14); });
  for (let i = 0; i < 4; i++) { const f = g.found[i]; f.length && !hide(f[f.length - 1]) ? card(ctx, f[f.length - 1], px(i + 3), 14) : f.length > 1 ? card(ctx, f[f.length - 2], px(i + 3), 14) : slot(ctx, px(i + 3), 14, SU[i]); }
  for (let p = 0; p < 7; p++) { if (!g.tab[p].length) slot(ctx, px(p), TY, 'K'); g.tab[p].forEach((c, k) => { if (!hide(c)) card(ctx, c, px(p), tabY(p, k)); }); }
  if (drag && drag.moved) { /* lá đang kéo được nhấc lên: bóng đổ lớn + hơi nghiêng */ const bx = drag.x - drag.dx, by = drag.y - drag.dy; ctx.fillStyle = 'rgba(20,40,30,.25)'; ctx.beginPath(); ctx.roundRect(bx + 5, by + 8, CW, CH + (drag.cards.length - 1) * 20, 7); ctx.fill(); ctx.save(); ctx.translate(bx + CW / 2, by); ctx.rotate(Math.max(-0.08, Math.min(0.08, (drag.x - downAt[0]) * 0.0015))); drag.cards.forEach((c, i) => card(ctx, c, -CW / 2, i * 20 - 3)); ctx.restore(); }
  else if (drag) drag.cards.forEach((c, i) => card(ctx, c, drag.x - drag.dx, drag.y - drag.dy + i * 20));
  P.draw(ctx);
  text(ctx, '⏱ ' + Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0') + '   ↔ ' + moves + (mode === 'v3' ? '   ⟳ ' + passes + '/3' : ''), px(2) + CW / 2, 50, 11, 'rgba(255,255,255,.9)', 'center', 800);
  text(ctx, '↶', px(2) + CW / 2, 78, 18, hist.length ? '#fff' : 'rgba(255,255,255,.35)', 'center', 900);
  ctx.restore();
}
let downAt = null;
const unz = (h) => (x, y) => h(Z > 1 ? W / 2 + (x - ZX) / Z : x, Z > 1 ? (y + C.oy) / Z : y);
pointer(C.cv, W, H, {
  down: unz((x, y) => {
    if (state === 'over' || auto) return;
    if (x > px(2) - 2 && x < px(2) + CW + 2 && y > 52 && y < 92) { undo(); return; } // vùng chạm nút hoàn tác rộng hơn
    const p = pileAt(x, y); if (p && p.k === 'stock') { drawStock(); return; }
    const d = take(x, y); if (!d) return; begin();
    const ox = d.from.k === 'tab' ? px(d.from.i) : d.from.k === 'waste' ? px(1) + (Math.min(g.waste.length, draw3() ? 3 : 1) - 1) * 10 : px(d.from.i + 3);
    const oy = d.from.k === 'tab' ? tabY(d.from.i, d.k) : 14;
    drag = { ...d, x, y, dx: x - ox, dy: y - oy, moved: false }; downAt = [x, y];
  }),
  move: unz((x, y) => { if (!drag) return; drag.x = x; drag.y = y; if (Math.hypot(x - downAt[0], y - downAt[1]) > 6 / Z) drag.moved = true; }),
  up: unz((x, y) => {
    if (!drag) return; const d = drag; drag = null;
    if (!d.moved) { if (!autoMove(d)) Hub.sound.play('error'); return; }
    const cx = x - d.dx + CW / 2, cy = y - d.dy + 10, to = pileAt(cx, cy);
    if (!to || !place(d, to)) { if (!(to && to.k === 'tab') || !place(d, { k: 'tab', i: to.i })) Hub.sound.play('error'); }
  })
});
keys((c) => { if (c === 'KeyZ' || c === 'Backspace') undo(); if (c === 'Space') drawStock(); });
seg([['d1', 'Rút 1 lá', 'Draw 1'], ['d3', 'Rút 3 lá', 'Draw 3'], ['v3', '🎯 Thử thách', '🎯 Challenge'], ['daily', '📅 Hôm nay', '📅 Daily']], mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 60).start();
window.__t = { get g() { return g; }, get state() { return state; }, finish, autoStep, setG: (x) => { g = x; }, get zoom() { return { Z, ZX, He }; }, scr(x, y) { const f = C.cv._fit, r = C.cv.getBoundingClientRect(), X = Z > 1 ? ZX + (x - W / 2) * Z : x, Y = Z > 1 ? y * Z - C.oy : y; return [r.left + (X + f.ox) / f.VW * r.width, r.top + (Y + f.oy) / f.VH * r.height]; } };
