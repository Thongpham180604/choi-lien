// Ghép Kẹo – ghép 3 viên cùng loại, 40 màn có mục tiêu điểm và giới hạn lượt.
import { Hub, T, $, canvas, pointer, particles, text, panel } from './kit.js';
import { N, K, fill, groups, hasMove, swap, expand, collapse, level, rng } from './logic.js';
const CS = 44, OX = 4, OY = 74, W = 360, H = OY + N * CS + 8;
const C = canvas(W, H), P = particles();
const COL = ['#e8536f', '#f29c3c', '#f2c14e', '#3fb47a', '#4a8fe0', '#9b59d6'];
let lv = Math.min(Hub.get('pick', 0), Hub.get('reach', 0)), g, score, moves, goal, state, sel, combo, timer, tg = 0, shake = 0, hint = 0, started = false;
const r = Math.random;
function load(n) {
  lv = n; Hub.set('pick', n); goal = level(n); score = 0; moves = goal.moves; combo = 0; sel = null; state = 'idle'; hint = 0;
  g = fill(rng((Math.random() * 1e9) | 0)); while (!hasMove(g)) g = fill(r);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g[y][x].oy = -(N - y + 2) * CS * 0.6; g[y][x].ox = 0; }
  P.clear(); bar(); started = false;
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
let pending = null, swapAt = null;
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
  for (const k of set) { const [x, y] = k.split(',').map(Number); const c = g[y][x]; if (c) P.burst(OX + x * CS + CS / 2, OY + y * CS + CS / 2, COL[c.t] || '#352d5c', 5, 90); g[y][x] = null; }
  if (set.size) { const [x, y] = [...set][0].split(',').map(Number); P.text(OX + x * CS + CS / 2, OY + y * CS + 10, '+' + pts, '#352d5c'); }
  Hub.sound.play('merge', Math.min(8, combo + 1));
  if (combo >= 4) Hub.unlock('combo');
  const mv = collapse(g, r);
  for (const m of mv) { const c = g[m.to][m.x]; c.oy = (m.from - m.to) * CS; c.ox = c.ox || 0; }
  state = 'anim'; timer = 0.26;
}
function mostColor() { const n = new Array(K).fill(0); for (const row of g) for (const c of row) if (c && c.t >= 0) n[c.t]++; return n.indexOf(Math.max(...n)); }
function settle() {
  state = 'idle';
  if (score >= goal.target) { win(); return; }
  if (moves <= 0) { lose(); return; }
  if (!hasMove(g)) { g = fill(r); Hub.toast(T('Hết nước đi, xáo lại bàn!', 'No moves – shuffling!')); }
}
function stars() { return score >= goal.target * 1.6 ? 3 : score >= goal.target * 1.25 ? 2 : 1; }
function win() {
  state = 'over'; const st = stars(), all = Hub.get('stars', {});
  all[lv] = Math.max(all[lv] || 0, st); Hub.set('stars', all);
  Hub.set('reach', Math.max(Hub.get('reach', 0), Math.min(39, lv + 1))); Hub.set('pick', Math.min(39, lv + 1));
  if (lv + 1 >= 10) Hub.unlock('lv10'); if (lv + 1 >= 40) Hub.unlock('lv40'); if (st === 3) Hub.unlock('star3');
  Hub.gameOver({ score: lv + 1, won: true, title: T('Qua màn ', 'Level ') + (lv + 1) + T('!', ' cleared!'), lines: ['★'.repeat(st) + '☆'.repeat(3 - st) + ' · ' + score + T(' điểm', ' pts'), lv < 39 ? T('Bấm "Chơi lại" để vào màn ', 'Press "Play again" for level ') + (lv + 2) : T('Bạn đã phá đảo 40 màn!', 'All 40 levels cleared!')], format: (v) => T('Màn ', 'Lv ') + v, record: true });
}
function lose() { state = 'over'; Hub.gameOver({ title: T('Hết lượt rồi!', 'Out of moves!'), lines: [score + ' / ' + goal.target + T(' điểm', ' pts')] }); }
function update(dt) {
  tg += dt; P.update(dt); shake = Math.max(0, shake - dt); hint += dt;
  let moving = false;
  for (const row of g) for (const c of row) if (c) { for (const k of ['ox', 'oy']) { if (c[k]) { const s = Math.sign(c[k]); c[k] -= s * Math.min(Math.abs(c[k]), 900 * dt); if (c[k]) moving = true; } } }
  if (state === 'anim') { timer -= dt; if (timer <= 0 && !moving) resolve(); }
}
function drawCandy(ctx, c, x, y) {
  const R = CS * 0.36, col = COL[c.t] || '#352d5c';
  ctx.save(); ctx.translate(x, y);
  if (c.sp === 3) { const gr = ctx.createRadialGradient(-4, -4, 2, 0, 0, R); gr.addColorStop(0, '#6b5fa8'); gr.addColorStop(1, '#2b2640'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { ctx.fillStyle = COL[i % 6]; ctx.fillRect(Math.cos(i + tg) * R * 0.6 - 2, Math.sin(i * 2.3) * R * 0.6 - 1, 4, 2.5); } ctx.restore(); return; }
  ctx.fillStyle = col; ctx.beginPath();
  switch (c.t) {
    case 0: ctx.arc(0, 0, R, 0, 7); break;
    case 1: ctx.roundRect(-R, -R, R * 2, R * 2, 7); break;
    case 2: for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.55 : R * 1.08; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } break;
    case 3: ctx.moveTo(0, -R * 1.1); ctx.lineTo(R, 0); ctx.lineTo(0, R * 1.1); ctx.lineTo(-R, 0); break;
    case 4: ctx.ellipse(0, 0, R * 1.1, R * 0.72, 0, 0, 7); break;
    default: for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-R * 0.3, -R * 0.35, R * 0.35, R * 0.18, -0.5, 0, 7); ctx.fill();
  if (c.sp === 1 || c.sp === 2) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = -1; i <= 1; i++) { if (c.sp === 1) { ctx.moveTo(-R * 0.8, i * 7); ctx.lineTo(R * 0.8, i * 7); } else { ctx.moveTo(i * 7, -R * 0.8); ctx.lineTo(i * 7, R * 0.8); } } ctx.stroke(); }
  ctx.restore();
}
function render() {
  const ctx = C.ctx;
  ctx.fillStyle = '#fdf0f6'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 8, 8, W - 16, 56, 14, '#ffffff');
  text(ctx, T('Màn ', 'Level ') + (lv + 1), 22, 30, 14, '#7b68c8', 'left', 900);
  text(ctx, score + ' / ' + goal.target, 22, 52, 13, '#352d5c', 'left', 800);
  text(ctx, String(Math.max(0, moves)), W - 26, 44, 26, moves <= 3 ? '#e8536f' : '#352d5c', 'right', 900); text(ctx, T('lượt', 'moves'), W - 26, 22, 10, '#655e85', 'right', 700);
  const k = Math.min(1, score / goal.target); panel(ctx, 140, 26, 150, 12, 6, '#f3eefb'); panel(ctx, 140, 26, 150 * k, 12, 6, '#f29cb8');
  for (const f of [1, 1.25, 1.6]) { const x = 140 + Math.min(1, f / 1.6) * 150 * (1 / 1) * (1 / 1.6) * 1.6 / 1; text(ctx, score >= goal.target * f ? '★' : '☆', 140 + 150 * Math.min(1, (goal.target * f) / (goal.target * 1.6)), 56, 12, '#f2c14e'); }
  const sx = shake ? (Math.random() - 0.5) * 6 : 0;
  ctx.save(); ctx.translate(sx, 0);
  panel(ctx, OX - 2, OY - 2, N * CS + 4, N * CS + 4, 12, '#f3e0ee');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) & 1) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(OX + x * CS, OY + y * CS, CS, CS); }
  ctx.save(); ctx.beginPath(); ctx.rect(OX, OY, N * CS, N * CS); ctx.clip();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = g[y][x]; if (!c) continue; let cx = OX + x * CS + CS / 2 + (c.ox || 0), cy = OY + y * CS + CS / 2 + (c.oy || 0); if (sel && sel[0] === x && sel[1] === y) { ctx.fillStyle = 'rgba(123,104,200,.25)'; ctx.fillRect(OX + x * CS, OY + y * CS, CS, CS); cy += Math.sin(tg * 10) * 2; } drawCandy(ctx, c, cx, cy); }
  ctx.restore(); ctx.restore();
  P.draw(ctx);
}
let down = null, dpos = null;
pointer(C.cv, W, H, {
  down(x, y) { if (state !== 'idle') return; const c = at(x, y); if (!c) return; if (sel && Math.abs(sel[0] - c[0]) + Math.abs(sel[1] - c[1]) === 1) { trySwap(sel, c); sel = null; return; } sel = c; down = c; dpos = [x, y]; Hub.sound.play('open'); },
  move(x, y, pressed) { if (!pressed || !down || state !== 'idle') return; const dx = x - dpos[0], dy = y - dpos[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) { const b = Math.abs(dx) > Math.abs(dy) ? [down[0] + Math.sign(dx), down[1]] : [down[0], down[1] + Math.sign(dy)]; if (b[0] >= 0 && b[1] >= 0 && b[0] < N && b[1] < N) trySwap(down, b); down = null; sel = null; } },
  up() { down = null; }
});
Hub.on('restart', () => load(Math.min(Hub.get('pick', 0), Hub.get('reach', 0))));
Hub.on('settings', bar);
load(lv); Hub.loop(update, render, 60).start();
window.__t = { get g() { return g; }, get state() { return state; }, get score() { return score; }, trySwap, setScore: (v) => { score = v; } };
