// Bẻ Ghi Tàu – chạm vào các ghi (chỗ rẽ) để đổi hướng, đưa mỗi đoàn tàu về đúng ga cùng màu. Tàu càng lúc càng nhanh và đông.
import { arcade, Hub, T, text, panel, rand, irand } from './arcade.js';
let W = 360; const H = 600, DEPTH = 3, TOP = 92, LEAFY = 520;
const COL = ['#e8536f', '#f29c3c', '#f2c14e', '#3fb47a', '#4a8fe0', '#7b68c8', '#f6a6c5', '#5ad8d0'];
const NAME = [['Đỏ', 'Red'], ['Cam', 'Orange'], ['Vàng', 'Yellow'], ['Lục', 'Green'], ['Lam', 'Blue'], ['Tím', 'Purple'], ['Hồng', 'Pink'], ['Ngọc', 'Teal']];
// nodes: junctions level 0..DEPTH-1, leaves level DEPTH
const NODES = []; for (let d = 0; d <= DEPTH; d++) { const n = 2 ** d; for (let i = 0; i < n; i++) NODES.push({ d, i, x: (i + 0.5) * W / n, y: d === DEPTH ? LEAFY : TOP + 40 + d * 125 }); }
function mkNodes() { for (const n of NODES) n.x = (n.i + 0.5) * W / 2 ** n.d; }
const node = (d, i) => NODES[(2 ** d - 1) + i];
const JUNC = NODES.filter((n) => n.d < DEPTH), LEAVES = NODES.filter((n) => n.d === DEPTH);
function posAt(tr, s) { const p = tr.path; let acc = 0; for (let k = 1; k < p.length; k++) { const L = Math.hypot(p[k].x - p[k - 1].x, p[k].y - p[k - 1].y); if (s <= acc + L) { const f = (s - acc) / L; return [p[k - 1].x + (p[k].x - p[k - 1].x) * f, p[k - 1].y + (p[k].y - p[k - 1].y) * f, Math.atan2(p[k].y - p[k - 1].y, p[k].x - p[k - 1].x)]; } acc += L; } const a = p[p.length - 1]; return [a.x, a.y, Math.PI / 2]; }
function plen(p) { let L = 0; for (let k = 1; k < p.length; k++) L += Math.hypot(p[k].x - p[k - 1].x, p[k].y - p[k - 1].y); return L; }
function newTrain(g) { const c = g.next; g.next = g.active[irand(0, g.active.length - 1)]; const at = node(0, 0); return { c, path: [{ x: at.x, y: -30 }, at], at, s: 0, L: plen([{ x: at.x, y: -30 }, at]) }; }
function grow(g) { const want = Math.min(8, 3 + Math.floor(g.done / 8)); while (g.active.length < want) { const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((c) => !g.active.includes(c)); g.active.push(free[irand(0, free.length - 1)]); } }
arcade({
  wide: 760, resize(w) { W = w; mkNodes(); }, /* [w20] sân rộng theo màn hình */
  perks: [['slow', '🐢', 'Tàu chậm', 'Slow trains', 'Tàu chạy chậm hơn 6%', 'Trains run 6% slower', 4, 40], ['heart', '❤️', 'Dự phòng', 'Backup', '+1 mạng mỗi ván', '+1 life per run', 3, 60], ['preview', '🔭', 'Đài quan sát', 'Lookout', 'Xem trước tàu kế tiếp', 'See the next train', 1, 90], ['bonus', '💰', 'Phí vận chuyển', 'Freight fee', '+15% điểm mỗi chuyến', '+15% points per delivery', 4, 50]],
  coins: (s) => s / 22,
  goal: 150, live: (g) => Math.floor(g.score), W, H, modes: [['normal', 'Bình thường', 'Normal'], ['rush', 'Giờ cao điểm', 'Rush hour']],
  sub: (m) => (m === 'rush' ? T('Tàu nhanh và dày · điểm ×1.5', 'Faster, denser trains · score ×1.5') : T('Chạm ghi để đổi hướng tàu', 'Tap switches to route trains')),
  startOnTap: false,
  init: (mode, api) => { const sw = {}; for (const j of JUNC) sw[j.d + '_' + j.i] = Math.random() < 0.5 ? 0 : 1; const g = { mode, sw, trains: [], fx: [], lives: 3 + api.perk('heart'), score: 0, done: 0, streak: 0, best: 0, active: [], next: 0, gapLeft: 0, spd: 62 * (mode === 'rush' ? 1.3 : 1) * (1 - api.perk('slow') * 0.06), mul: (1 + api.perk('bonus') * 0.15) * (mode === 'rush' ? 1.5 : 1), preview: api.perk('preview'), sel: 0, t: 0, flash: {} }; const s = [0, 1, 2, 3, 4, 5, 6, 7]; while (g.active.length < 3) { const c = s.splice(irand(0, s.length - 1), 1)[0]; g.active.push(c); } g.stations = [0, 1, 2, 3, 4, 5, 6, 7]; for (let i = 7; i > 0; i--) { const k = irand(0, i); [g.stations[i], g.stations[k]] = [g.stations[k], g.stations[i]]; } g.next = g.active[0]; return g; },
  down(x, y, g) { let best = null, bd = 56; for (const j of JUNC) { const d = Math.hypot(j.x - x, j.y - y); if (d < bd) { bd = d; best = j; } } if (best) { g.kb = false; flip(g, best); } },
  key(c, g) { g.kb = true; if (c === 'ArrowLeft' || c === 'KeyA') g.sel = (g.sel + JUNC.length - 1) % JUNC.length; if (c === 'ArrowRight' || c === 'KeyD') g.sel = (g.sel + 1) % JUNC.length; if (c === 'ArrowUp' || c === 'KeyW') g.sel = Math.max(0, Math.floor((g.sel - 1) / 2)); if (c === 'ArrowDown' || c === 'KeyS') g.sel = Math.min(JUNC.length - 1, g.sel * 2 + 1); if (c === 'Space' || c === 'Enter') flip(g, JUNC[g.sel]); const n = +c.replace(/\D/g, ''); if (/^(Digit|Numpad)[1-7]$/.test(c)) flip(g, JUNC[n - 1]); },
  update(dt, g, api) { g.t += dt; for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 1); for (const k in g.flash) g.flash[k] = Math.max(0, g.flash[k] - dt);
    const sp = Math.min(150 + Math.max(0, g.done - 120) * 0.25, g.spd * (1 + g.done * 0.008));
    g.gapLeft -= sp * dt; if (g.gapLeft <= 0) { g.trains.push(newTrain(g)); g.gapLeft = Math.max(Math.max(85, 135 - Math.max(0, g.done - 120) * 0.35), 300 - g.done * 2.2) * (g.mode === 'rush' ? 0.8 : 1) * rand(0.85, 1.25); }
    for (const tr of g.trains) { tr.s += sp * dt;
      while (tr.s >= tr.L && !tr.end) { const a = tr.at; if (a.d === DEPTH) { tr.end = true; arrive(g, tr, api); break; } const ch = node(a.d + 1, a.i * 2 + g.sw[a.d + '_' + a.i]); tr.path.push(ch); tr.at = ch; tr.L = plen(tr.path); } }
    g.trains = g.trains.filter((t) => !t.end);
    if (g.lives <= 0) api.end(Math.floor(g.score), { title: T('Nhà ga hỗn loạn!', 'Station chaos!'), lines: [T('Đã giao: ', 'Delivered: ') + g.done + T(' chuyến', ' trains'), T('Chuỗi đúng dài nhất: ', 'Best streak: ') + g.best] }); },
  idle(dt, g) { g.t += dt; },
  draw(ctx, g, api) { A = api; ctx.fillStyle = '#e9f3df'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#dcebd0'; for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc((k * 97) % W, (k * 173) % H, 30 + (k % 3) * 10, 0, 7); ctx.fill(); }
    // rails
    for (const j of JUNC) for (const b of [0, 1]) { const c = node(j.d + 1, j.i * 2 + b), on = g.sw[j.d + '_' + j.i] === b; rail(ctx, j, c, on); }
    rail(ctx, { x: W / 2, y: 0 }, node(0, 0), true);
    // stations
    for (const l of LEAVES) { const c = g.stations[l.i], act = g.active.includes(c), fl = g.flash[l.i] || 0; panel(ctx, l.x - 20, l.y + 4, 40, 50, 8, act ? COL[c] : '#c8c5d6'); panel(ctx, l.x - 22, l.y, 44, 10, 4, act ? '#352d5c' : '#9aa0b5'); if (fl) { ctx.fillStyle = 'rgba(255,255,255,' + fl + ')'; ctx.fillRect(l.x - 20, l.y + 4, 40, 50); } depot(ctx, l.x, l.y + 30, act); }
    // switches
    JUNC.forEach((j, idx) => { const b = g.sw[j.d + '_' + j.i], c = node(j.d + 1, j.i * 2 + b), a = Math.atan2(c.y - j.y, c.x - j.x); ctx.fillStyle = idx === g.sel && g.kb ? '#fff7d6' : '#fff'; ctx.beginPath(); ctx.arc(j.x, j.y, 17, 0, 7); ctx.fill(); ctx.strokeStyle = idx === g.sel && g.kb ? '#f2c14e' : '#352d5c'; ctx.lineWidth = 3; ctx.stroke(); ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(a); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-4, -7); ctx.lineTo(-4, 7); ctx.fill(); ctx.restore(); });
    // trains
    for (const tr of g.trains) { for (let k = 2; k >= 0; k--) { const s = tr.s - k * 17; if (s < 0) continue; const [x, y, a] = posAt(tr, s); ctx.save(); ctx.translate(x, y); ctx.rotate(a); panel(ctx, -8, -7, 16, 14, 3, k === 0 ? COL[tr.c] : shade(COL[tr.c])); if (k === 0) { ctx.fillStyle = '#352d5c'; ctx.fillRect(2, -5, 4, 10); ctx.fillStyle = '#fff8c8'; ctx.beginPath(); ctx.arc(8, 0, 2.5, 0, 7); ctx.fill(); } ctx.restore(); } }
    for (const f of g.fx) text(ctx, f.s, f.x, f.y - f.t * 40, 16, f.c, 'center', 900);
    panel(ctx, 0, 0, W, 62, 0, 'rgba(255,255,255,.8)'); text(ctx, String(Math.floor(g.score)), 16, 40, 22, '#352d5c', 'left', 900); for (let i = 0; i < Math.max(0, g.lives); i++) heartIc(ctx, W - 24 - i * 20, 34, 7.5, '#e8536f'); text(ctx, '', W - 16, 40, 16, '#e8536f', 'right', 900);
    if (g.streak > 2) text(ctx, '×' + g.streak, W / 2 - 50, 40, 14, '#3fb47a', 'center', 900);
    if (g.preview) { text(ctx, T('Kế:', 'Next:'), W / 2 + 10, 40, 13, '#6b6490', 'right', 800); panel(ctx, W / 2 + 16, 28, 26, 16, 4, COL[g.next]); } }
});
function rail(ctx, a, b, on) { const ang = Math.atan2(b.y - a.y, b.x - a.x), L = Math.hypot(b.x - a.x, b.y - a.y); ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(ang); ctx.fillStyle = on ? '#a07b55' : '#cdbfa8'; for (let s = 6; s < L; s += 12) ctx.fillRect(s, -8, 4, 16); ctx.strokeStyle = on ? '#6b6490' : '#b9b3cc'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(L, -5); ctx.moveTo(0, 5); ctx.lineTo(L, 5); ctx.stroke(); ctx.restore(); }
function shade(c) { const n = parseInt(c.slice(1), 16), r = (n >> 16) * 0.8, g = ((n >> 8) & 255) * 0.8, b = (n & 255) * 0.8; return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; }
let A = null;
function flip(g, j) { const k = j.d + '_' + j.i; g.sw[k] ^= 1; g.sel = JUNC.indexOf(j); Hub.sound.tone(520, 0.04, 'square', 0.04); Hub.vibrate && Hub.vibrate(8); if (A) A.P.ring(j.x, j.y, '#6c58bf', 34, 0.3); }
function arrive(g, tr, api) { const l = tr.at, ok = g.stations[l.i] === tr.c; g.flash[l.i] = 0.6;
  if (ok) { g.done++; g.streak++; g.best = Math.max(g.best, g.streak); const pts = (10 + Math.min(g.streak, 20)) * g.mul; g.score += pts; g.fx.push({ x: l.x, y: l.y - 10, s: '+' + Math.round(pts), t: 0, c: '#3fb47a' }); api.P.burst(l.x, l.y, COL[tr.c], 12, 120, 200); Hub.sound.tone(660 + Math.min(g.streak, 12) * 30, 0.08, 'triangle', 0.07); grow(g);
    if (g.done >= 50) Hub.unlock('t50'); if (g.done >= 200) Hub.unlock('t200'); if (g.streak >= 20) Hub.unlock('perfect20'); }
  else { g.lives--; g.streak = 0; api.shake(7); Hub.vibrate(60); Hub.sound.tone(140, 0.25, 'sawtooth', 0.08); g.fx.push({ x: l.x, y: l.y - 10, s: T('Sai ga!', 'Wrong!'), t: 0, c: '#e8536f' }); } }

function heartIc(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.7, y - s * 0.95, x, y - s * 0.3); ctx.bezierCurveTo(x + s * 0.7, y - s * 0.95, x + s * 1.3, y, x, y + s * 0.9); ctx.fill(); }
function depot(ctx, x, y, on) { if (on) { ctx.fillStyle = '#e8d6c2'; ctx.fillRect(x - 11, y - 4, 22, 14); ctx.fillStyle = '#c95c4a'; ctx.beginPath(); ctx.moveTo(x - 14, y - 3); ctx.lineTo(x, y - 14); ctx.lineTo(x + 14, y - 3); ctx.fill(); ctx.fillStyle = '#6b4a36'; ctx.fillRect(x - 3, y + 2, 6, 8); ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x + 5, y, 4, 4); ctx.fillRect(x - 9, y, 4, 4); }
  else { ctx.fillStyle = '#5b5f7a'; ctx.fillRect(x - 11, y - 2, 2.5, 12); ctx.fillRect(x + 8.5, y - 2, 2.5, 12); ctx.fillStyle = '#f2b53c'; ctx.fillRect(x - 13, y - 6, 26, 8); ctx.fillStyle = '#e8536f'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 10 + i * 9, y - 6); ctx.lineTo(x - 6 + i * 9, y - 6); ctx.lineTo(x - 9 + i * 9, y + 2); ctx.lineTo(x - 13 + i * 9, y + 2); ctx.fill(); } } }
