// Ghép Kẹo – ghép 3 viên cùng loại, 40 màn có mục tiêu điểm và giới hạn lượt.
import { Hub, T, $, canvas, pointer, particles, text, panel, FONT } from './kit.js';
import { N, K, fill, groups, hasMove, swap, expand, collapse, level, rng, iceLeft } from './logic.js';
let ice = null, got = null; // [w21] băng còn lại (theo ô) và số kẹo đã thu thập
const CS = 44, OX = 4, OY = 74, W = 360, H = OY + N * CS + 8;
const C = canvas(W, H), P = particles();
const COL = ['#e8536f', '#f29c3c', '#f2c14e', '#3fb47a', '#4a8fe0', '#9b59d6'];
let lv = Math.min(Hub.get('pick', 0), Hub.get('reach', 0)), g, score, moves, goal, state, sel, combo, timer, tg = 0, shake = 0, hint = 0, started = false;
const r = Math.random;
function load(n) {
  lv = n; Hub.set('pick', n); goal = level(n); score = 0;
  ice = goal.ice ? goal.ice.map((r) => r.slice()) : null; got = goal.collect ? goal.collect.map(() => 0) : null; moves = goal.moves; combo = 0; sel = null; state = 'idle'; hint = 0;
  g = fill(rng((Math.random() * 1e9) | 0)); while (!hasMove(g)) g = fill(r);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g[y][x].oy = -(N - y + 2) * CS * 0.6; g[y][x].ox = 0; }
  P.clear(); bar(); started = false; showScore = 0; callT = 0; hintMv = findMove();
}
function bar() {
  const reach = Hub.get('reach', 0);
  $('lvl').textContent = T('Màn ', 'Level ') + (lv + 1);
  $('prev').disabled = lv <= 0; $('next').disabled = lv >= Math.min(39, reach);
}
$('prev').onclick = () => { if (lv > 0) { load(lv - 1); Hub.sound.play('click'); } };
$('next').onclick = () => { if (lv < Math.min(39, Hub.get('reach', 0))) { load(lv + 1); Hub.sound.play('click'); } };
const at = (x, y) => { const cx = Math.floor((x - OX) / CS), cy = Math.floor((y - OY) / CS); return cx >= 0 && cy >= 0 && cx < N && cy < N ? [cx, cy] : null; };
function trySwap(a, b) {
  if (state !== 'idle' || !a || !b || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
  if (!started) { started = true; Hub.started(); }
  const A = g[a[1]][a[0]], B = g[b[1]][b[0]]; hint = 0;
  A.ox = (b[0] - a[0]) * -CS; A.oy = (b[1] - a[1]) * -CS; B.ox = -A.ox; B.oy = -A.oy;
  swap(g, a[0], a[1], b[0], b[1]);
  if (A.sp === 3 || B.sp === 3) {
    moves--; combo = 0;
    const bomb = A.sp === 3 ? A : B, other = A.sp === 3 ? B : A, set = new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] === bomb || (other.sp !== 3 && g[y][x].t === other.t) || (other.sp === 3)) { if (other.sp && other.sp < 3 && g[y][x].t === other.t && g[y][x] !== other) g[y][x].sp = 1 + ((x + y) & 1); set.add(x + ',' + y); }
    Hub.sound.play('boom'); shake = 0.3; state = 'anim'; timer = 0.18; pending = set; return;
  }
  if (!groups(g).length) { swap(g, a[0], a[1], b[0], b[1]); A.ox = -A.ox; A.oy = -A.oy; B.ox = -B.ox; B.oy = -B.oy; Hub.sound.play('error'); return; }
  moves--; combo = 0; swapAt = b; state = 'anim'; timer = 0.16; pending = null;
}
let pending = null, swapAt = null, showScore = 0, callT = 0, callS = '', callC = '#e8536f', hintMv = null, kb = false, cur = null;
const CALLS = [['Ngon!', 'Sweet!', '#f29c3c'], ['Tuyệt vời!', 'Delicious!', '#e8536f'], ['Đỉnh quá!', 'Divine!', '#7b68c8'], ['Siêu phẩm!', 'Sugar rush!', '#4a8fe0']];
function callout(n) { const c = CALLS[Math.min(CALLS.length - 1, n)]; callS = T(c[0], c[1]); callC = c[2]; callT = 1.1; }
function findMove() { // tìm một nước đi hợp lệ để gợi ý
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let d = 0; d < 2; d++) { const X = x + (d ? 0 : 1), Y = y + (d ? 1 : 0); if (X >= N || Y >= N) continue; if (g[y][x].sp === 3 || g[Y][X].sp === 3) return [[x, y], [X, Y]]; swap(g, x, y, X, Y); const ok = groups(g).length > 0; swap(g, x, y, X, Y); if (ok) return [[x, y], [X, Y]]; }
  return null;
}
function resolve() {
  let set;
  if (pending) { set = expand(g, pending, mostColor()); pending = null; }
  else {
    const gs = groups(g); if (!gs.length) { settle(); return; }
    set = new Set(); const makes = [];
    for (const gr of gs) {
      for (const [x, y] of gr.cells) set.add(x + ',' + y);
      if (gr.len >= 4) { let [x, y] = gr.cells[Math.floor(gr.len / 2)]; if (swapAt && gr.cells.some(([cx, cy]) => cx === swapAt[0] && cy === swapAt[1])) [x, y] = swapAt; makes.push({ x, y, t: g[y][x].t, sp: gr.len >= 5 ? 3 : gr.dir === 'h' ? 2 : 1 }); }
    }
    set = expand(g, set, mostColor());
    for (const m of makes) set.delete(m.x + ',' + m.y);
    swapAt = null; combo++;
    for (const m of makes) { g[m.y][m.x] = { t: m.sp === 3 ? -1 : m.t, sp: m.sp, ox: 0, oy: 0 }; if (m.sp === 3) Hub.unlock('bomb'); }
  }
  const pts = set.size * 10 * combo; score += pts;
  if (combo >= 2 || set.size >= 6) { callout(Math.max(0, combo - 2 + (set.size >= 10 ? 1 : 0))); Hub.vibrate && Hub.vibrate(combo >= 3 ? 30 : 15); } if (set.size >= 8) shake = Math.max(shake, 0.25);
  for (const k of set) { const [x, y] = k.split(',').map(Number); const c = g[y][x];
    if (c && got) goal.collect.forEach((o, i) => { if (c.t === o.t && got[i] < o.n) got[i]++; });
    if (ice && ice[y][x] > 0) { ice[y][x]--; P.burst(OX + x * CS + CS / 2, OY + y * CS + CS / 2, '#bfe8ff', 8, 130); }
    if (c) P.burst(OX + x * CS + CS / 2, OY + y * CS + CS / 2, COL[c.t] || '#352d5c', c.sp ? 12 : 6, c.sp ? 160 : 100); g[y][x] = null; }
  if (set.size) { const [x, y] = [...set][0].split(',').map(Number); P.text(OX + x * CS + CS / 2, OY + y * CS + 10, '+' + pts, '#352d5c'); }
  Hub.sound.play('merge', Math.min(8, combo + 1));
  if (combo >= 4) Hub.unlock('combo');
  const mv = collapse(g, r);
  for (const m of mv) { const c = g[m.to][m.x]; c.oy = (m.from - m.to) * CS; c.ox = c.ox || 0; }
  state = 'anim'; timer = 0.26;
}
function mostColor() { const n = new Array(K).fill(0); for (const row of g) for (const c of row) if (c && c.t >= 0) n[c.t]++; return n.indexOf(Math.max(...n)); }
function settle() {
  state = 'idle'; hint = 0; hintMv = findMove();
  if (goalsMet()) { win(); return; }
  if (moves <= 0) { lose(); return; }
  if (!hasMove(g)) { g = fill(r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g[y][x].oy = -(N - y + 2) * CS * 0.6; g[y][x].ox = 0; } hintMv = findMove(); Hub.toast(T('Hết nước đi, xáo lại bàn!', 'No moves – shuffling!')); }
}
function goalsMet() { return score >= goal.target && (!got || goal.collect.every((o, i) => got[i] >= o.n)) && (!ice || iceLeft(ice) === 0); }
function stars() { return score >= goal.target * 1.6 ? 3 : score >= goal.target * 1.25 ? 2 : 1; }
function win() {
  state = 'over'; const st = stars(), all = Hub.get('stars', {});
  all[lv] = Math.max(all[lv] || 0, st); Hub.set('stars', all);
  Hub.set('reach', Math.max(Hub.get('reach', 0), Math.min(39, lv + 1))); Hub.set('pick', Math.min(39, lv + 1)); const cur = lv;
  if (lv + 1 >= 10) Hub.unlock('lv10'); if (lv + 1 >= 40) Hub.unlock('lv40'); if (st === 3) Hub.unlock('star3');
  Hub.gameOver({ next: lv < 39 ? () => load(cur + 1) : undefined, score: lv + 1, won: true, title: T('Qua màn ', 'Level ') + (lv + 1) + T('!', ' cleared!'), lines: ['★'.repeat(st) + '☆'.repeat(3 - st) + ' · ' + score + T(' điểm', ' pts'), lv < 39 ? T('Màn tiếp theo: ', 'Next: level ') + (lv + 2) : T('Bạn đã phá đảo 40 màn!', 'All 40 levels cleared!')], format: (v) => T('Màn ', 'Lv ') + v, record: true });
}
function lose() { state = 'over'; Hub.gameOver({ title: T('Hết lượt rồi!', 'Out of moves!'), lines: [score + ' / ' + goal.target + T(' điểm', ' pts') + (ice && iceLeft(ice) ? ' · 🧊 ' + T('còn ', '') + iceLeft(ice) + T(' lớp băng', ' ice left') : '') + (got ? ' · ' + goal.collect.map((o, i) => Math.max(0, o.n - got[i])).join('/') + T(' kẹo còn thiếu', ' sweets short') : '')] }); }
function update(dt) {
  tg += dt; P.update(dt); shake = Math.max(0, shake - dt); hint += dt;
  let moving = false;
  const sp = 900 * dt;
  for (const row of g) for (const c of row) if (c) { if (c.ox) { c.ox -= Math.sign(c.ox) * Math.min(Math.abs(c.ox), sp); if (c.ox) moving = true; else c.land = 0.18; } if (c.oy) { c.oy -= Math.sign(c.oy) * Math.min(Math.abs(c.oy), sp); if (c.oy) moving = true; else c.land = 0.18; } if (c.land > 0) c.land = Math.max(0, c.land - dt); }
  if (callT > 0) callT -= dt;
  if (state === 'anim') { timer -= dt; if (timer <= 0 && !moving) resolve(); }
}
const GR = [];
function grad(ctx, t) { // dải màu khối cho từng loại kẹo (tạo một lần, dùng lại mọi khung)
  if (GR[t]) return GR[t]; const R = CS * 0.36, col = COL[t], gr = ctx.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R * 1.15);
  gr.addColorStop(0, mix(col, '#ffffff', 0.45)); gr.addColorStop(0.55, col); gr.addColorStop(1, mix(col, '#2a1530', 0.3)); return (GR[t] = gr);
}
function star(ctx, x, y, r, fill, line) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1.2; ctx.stroke(); } }
function mix(a, b, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
const EDGE = COL.map((c) => mix(c, '#2a1530', 0.45));
function shape(ctx, t, R) {
  ctx.beginPath();
  switch (t) {
    case 0: ctx.arc(0, 0, R, 0, 7); break;
    case 1: ctx.roundRect(-R, -R, R * 2, R * 2, 8); break;
    case 2: for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.58 : R * 1.1; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } break;
    case 3: ctx.moveTo(0, -R * 1.12); ctx.lineTo(R * 1.02, 0); ctx.lineTo(0, R * 1.12); ctx.lineTo(-R * 1.02, 0); break;
    case 4: ctx.ellipse(0, 0, R * 1.12, R * 0.76, 0, 0, 7); break;
    default: for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; ctx.lineTo(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05); }
  }
  ctx.closePath();
}
function drawCandy(ctx, c, x, y, sc = 1) {
  const R = CS * 0.36;
  ctx.save(); ctx.translate(x, y); if (c.land) { const k = c.land / 0.18; ctx.translate(0, R * 0.12 * k); ctx.scale(1 + 0.12 * k, 1 - 0.12 * k); } if (sc !== 1) ctx.scale(sc, sc);
  if (c.sp === 3) { const gr = ctx.createRadialGradient(-4, -4, 2, 0, 0, R); gr.addColorStop(0, '#7d70c4'); gr.addColorStop(1, '#231d3a'); ctx.fillStyle = 'rgba(40,20,60,.22)'; ctx.beginPath(); ctx.ellipse(0, R * 0.9, R * 0.85, R * 0.25, 0, 0, 7); ctx.fill(); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = COL[Math.floor(tg * 6) % 6]; ctx.stroke(); for (let i = 0; i < 8; i++) { ctx.fillStyle = COL[i % 6]; const a = i * 0.785 + tg * 1.5; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, 2.6, 0, 7); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-R * 0.3, -R * 0.4, R * 0.3, R * 0.14, -0.5, 0, 7); ctx.fill(); ctx.restore(); return; }
  // bóng đổ mềm dưới viên kẹo
  ctx.fillStyle = 'rgba(80,30,70,.16)'; ctx.beginPath(); ctx.ellipse(0, R * 0.95, R * 0.8, R * 0.22, 0, 0, 7); ctx.fill();
  shape(ctx, c.t, R); ctx.fillStyle = grad(ctx, c.t); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = EDGE[c.t]; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-R * 0.32, -R * 0.4, R * 0.32, R * 0.15, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(R * 0.35, -R * 0.1, R * 0.07, 0, 7); ctx.fill();
  if (c.sp === 1 || c.sp === 2) { ctx.save(); shape(ctx, c.t, R); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 3.2; ctx.beginPath(); for (let i = -2; i <= 2; i++) { if (c.sp === 1) { ctx.moveTo(-R * 1.2, i * 6.5); ctx.lineTo(R * 1.2, i * 6.5); } else { ctx.moveTo(i * 6.5, -R * 1.2); ctx.lineTo(i * 6.5, R * 1.2); } } ctx.stroke(); ctx.restore(); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(tg * 6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; shape(ctx, c.t, R + 2); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
}
function render() {
  const ctx = C.ctx;
  ctx.fillStyle = '#fdf0f6'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 8, 8, W - 16, 56, 14, '#ffffff');
  text(ctx, T('Màn ', 'Level ') + (lv + 1), 22, 30, 14, '#7b68c8', 'left', 900);
  if (got) goal.collect.forEach((o, i) => { const x0 = 30 + i * 52, left = Math.max(0, o.n - got[i]); drawCandy(ctx, { t: o.t, sp: 0 }, x0, 51, 0.42); text(ctx, left ? String(left) : '✓', x0 + 11, 56, 12.5, left ? '#352d5c' : '#3fb47a', 'left', 900); });
  else if (ice) { const left = iceLeft(ice); ctx.fillStyle = '#bfe8ff'; ctx.strokeStyle = '#6fb6e0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(22, 44, 15, 15, 4); ctx.fill(); ctx.stroke(); text(ctx, left ? '×' + left : '✓', 42, 56, 12.5, left ? '#352d5c' : '#3fb47a', 'left', 900); }
  else text(ctx, T('Mục tiêu', 'Target'), 22, 52, 11.5, '#655e85', 'left', 700);
  text(ctx, String(Math.max(0, moves)), W - 24, 52, 26, moves <= 3 ? '#e8536f' : '#352d5c', 'right', 900); text(ctx, T('lượt', 'moves'), W - 24, 25, 10, '#655e85', 'right', 700);
  showScore += (score - showScore) * 0.15; if (Math.abs(score - showScore) < 1) showScore = score;
  const k = Math.min(1, showScore / (goal.target * 1.6)); panel(ctx, 140, 24, 150, 14, 7, '#f3eefb'); if (k > 0) { const gb = ctx.createLinearGradient(140, 0, 290, 0); gb.addColorStop(0, '#f6a6c5'); gb.addColorStop(1, '#e8536f'); panel(ctx, 140, 24, Math.max(14, 150 * k), 14, 7, gb); }
  for (const f of [1, 1.25, 1.6]) { const sx = 140 + 150 * f / 1.6, on = showScore >= goal.target * f; star(ctx, Math.min(282, sx), 31, on ? 9 : 7.5, on ? '#f2c14e' : '#e3dcef', on ? '#c9922a' : null); }
  text(ctx, Math.round(showScore) + ' / ' + goal.target, 215, 56, 11, '#655e85', 'center', 800);
  const sx = shake ? (Math.random() - 0.5) * 6 : 0;
  ctx.save(); ctx.translate(sx, 0);
  panel(ctx, OX - 2, OY - 2, N * CS + 4, N * CS + 4, 12, '#f3e0ee');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) & 1) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(OX + x * CS, OY + y * CS, CS, CS); }
  if (ice) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (ice[y][x]) { const X = OX + x * CS + 2, Y = OY + y * CS + 2; ctx.fillStyle = ice[y][x] > 1 ? 'rgba(110,180,230,.75)' : 'rgba(170,220,250,.7)'; ctx.beginPath(); ctx.roundRect(X, Y, CS - 4, CS - 4, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.beginPath(); ctx.moveTo(X + 6, Y + CS - 14); ctx.lineTo(X + 14, Y + 6); ctx.moveTo(X + 12, Y + CS - 10); ctx.lineTo(X + 22, Y + 8); ctx.stroke(); if (ice[y][x] > 1) { ctx.strokeStyle = 'rgba(40,110,170,.55)'; ctx.strokeRect(X + 3, Y + 3, CS - 10, CS - 10); } }
  ctx.save(); ctx.beginPath(); ctx.rect(OX, OY, N * CS, N * CS); ctx.clip();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = g[y][x]; if (!c) continue; let cx = OX + x * CS + CS / 2 + (c.ox || 0), cy = OY + y * CS + CS / 2 + (c.oy || 0); if (sel && sel[0] === x && sel[1] === y) { ctx.fillStyle = 'rgba(123,104,200,.25)'; ctx.fillRect(OX + x * CS, OY + y * CS, CS, CS); cy += Math.sin(tg * 10) * 2; } drawCandy(ctx, c, cx, cy); }
  if (state === 'idle' && hint > 6 && hintMv) { const a = 0.45 + 0.35 * Math.sin(tg * 6); ctx.strokeStyle = 'rgba(255,255,255,' + a + ')'; ctx.lineWidth = 3; for (const [hx, hy] of hintMv) { ctx.beginPath(); ctx.roundRect(OX + hx * CS + 3, OY + hy * CS + 3, CS - 6, CS - 6, 10); ctx.stroke(); } }
  if (kb && cur) { ctx.strokeStyle = sel ? '#e8536f' : '#7b68c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(OX + cur[0] * CS + 2, OY + cur[1] * CS + 2, CS - 4, CS - 4, 10); ctx.stroke(); }
  ctx.restore(); ctx.restore();
  P.draw(ctx);
  if (callT > 0) { const k2 = 1 - callT / 1.1, sc = k2 < 0.15 ? 0.4 + k2 / 0.15 * 0.8 : k2 < 0.3 ? 1.2 - (k2 - 0.15) / 0.15 * 0.2 : 1; ctx.save(); ctx.globalAlpha = Math.min(1, callT / 0.3); ctx.translate(W / 2, OY + N * CS / 2 - 10 - k2 * 20); ctx.scale(sc, sc); ctx.rotate(-0.06); ctx.font = '900 34px ' + FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.strokeText(callS, 0, 0); ctx.fillStyle = callC; ctx.fillText(callS, 0, 0); ctx.restore(); }
}
let down = null, dpos = null;
pointer(C.cv, W, H, {
  down(x, y) { kb = false; if (state !== 'idle') return; const c = at(x, y); if (!c) return; if (sel && Math.abs(sel[0] - c[0]) + Math.abs(sel[1] - c[1]) === 1) { trySwap(sel, c); sel = null; return; } sel = c; down = c; dpos = [x, y]; Hub.sound.play('open'); },
  move(x, y, pressed) { if (!pressed || !down || state !== 'idle') return; const dx = x - dpos[0], dy = y - dpos[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) { const b = Math.abs(dx) > Math.abs(dy) ? [down[0] + Math.sign(dx), down[1]] : [down[0], down[1] + Math.sign(dy)]; if (b[0] >= 0 && b[1] >= 0 && b[0] < N && b[1] < N) trySwap(down, b); down = null; sel = null; } },
  up() { down = null; }
});
// Bàn phím: mũi tên di chuyển ô chọn, Space/Enter cầm viên kẹo rồi mũi tên để đổi chỗ
addEventListener('keydown', (e) => {
  const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[e.code];
  if (Hub.paused || state === 'over') return;
  if (D || e.code === 'Space' || e.code === 'Enter') e.preventDefault(); else return;
  if (!kb) { kb = true; cur = cur || [3, 3]; if (!D) return; }
  if (D) { if (sel && state === 'idle') { const b = [sel[0] + D[0], sel[1] + D[1]]; if (b[0] >= 0 && b[1] >= 0 && b[0] < N && b[1] < N) { trySwap(sel, b); cur = b; } sel = null; return; } cur = [Math.max(0, Math.min(N - 1, cur[0] + D[0])), Math.max(0, Math.min(N - 1, cur[1] + D[1]))]; Hub.sound.play('move'); return; }
  if (state === 'idle') { sel = sel ? null : cur.slice(); Hub.sound.play('open'); }
});
Hub.on('restart', () => load(state === 'over' ? lv : Math.min(Hub.get('pick', 0), Hub.get('reach', 0))));
if (Hub.race) Hub.race.adapt({ levels: { count: () => 40, cur: () => lv, label: (i) => T('Màn ', 'Level ') + (i + 1) }, load: (c) => load(Math.max(0, Math.min(39, c.lv | 0))), score: () => score, fmt: (v) => v + T(' điểm', ' pts'), rankBy: 'time', dur: 300 }); // [w25] Đua online: cùng màn, cùng bàn kẹo
Hub.on('settings', bar);
load(lv); Hub.loop(update, render, 60).start();
window.__t = { get hint() { return findMove(); }, get g() { return g; }, get state() { return state; }, get score() { return score; }, trySwap, setScore: (v) => { score = v; } };
