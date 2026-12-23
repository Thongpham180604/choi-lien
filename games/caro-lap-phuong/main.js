// Caro Lập Phương – khối 4×4×4 chia thành 4 tầng. Lần lượt đặt quân; 4 quân thẳng hàng theo bất kỳ hướng nào (trong một tầng hoặc xuyên các tầng, kể cả chéo khối) là thắng. Có 76 đường thắng!
import { boardGame, Hub, T, text } from './board.js';
import { piece } from './grid.js';
const N = 4, CS = 34, GAP = 22, W = 360, BW = N * CS, OX = (W - 2 * BW - GAP) / 2, OY = 62, H = OY + 2 * BW + GAP + 66;
const idx = (x, y, z) => z * 16 + y * 4 + x;
const LINES = [];
{ const dirs = []; for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy || dz) dirs.push([dx, dy, dz]);
  const seen = new Set(); for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy, dz] of dirs) { const ex = x + 3 * dx, ey = y + 3 * dy, ez = z + 3 * dz; if (ex < 0 || ey < 0 || ez < 0 || ex > 3 || ey > 3 || ez > 3) continue; const l = [0, 1, 2, 3].map((k) => idx(x + k * dx, y + k * dy, z + k * dz)); const key = l.slice().sort((a, b) => a - b).join(); if (!seen.has(key)) { seen.add(key); LINES.push(l); } } }
const BY = Array.from({ length: 64 }, () => []); LINES.forEach((l, k) => l.forEach((c) => BY[c].push(k)));
function moves(s) { if (s.w) return []; const o = []; for (let i = 0; i < 64; i++) if (!s.b[i]) o.push(i); return o; }
function play(s, j) { const b = s.b.slice(); b[j] = s.p; let wl = null; for (const k of BY[j]) if (LINES[k].every((c) => b[c] === s.p)) { wl = LINES[k]; break; } return { b, p: 3 - s.p, n: s.n + 1, w: wl ? s.p : 0, wl }; }
const winner = (s) => s.w || (s.n >= 64 ? 3 : 0);
function lineCount(b, k, p) { let m = 0, o = 0; for (const c of LINES[k]) { if (b[c] === p) m++; else if (b[c]) o++; } return [m, o]; }
function threes(b, j, p) { let n = 0; for (const k of BY[j]) { const [m, o] = lineCount(b, k, p); if (!o && m === 2) n++; } return n; } // đặt vào j sẽ tạo bao nhiêu hàng 3
function aiMove(s, lvl, cb) { const me = s.p, en = 3 - me, ms = moves(s), lv = Hub.get('lv', 1), hard = lvl === 'hard', noise = hard ? Math.max(0, 0.5 - 0.05 * lv) : 1;
  const done = (j) => (globalThis.FAST ? cb(j) : setTimeout(() => cb(j), 300));
  for (const j of ms) for (const k of BY[j]) { const [m, o] = lineCount(s.b, k, me); if (m === 3 && !o) return done(j); }
  for (const j of ms) for (const k of BY[j]) { const [m, o] = lineCount(s.b, k, en); if (m === 3 && !o) return done(j); }
  if (hard || Math.random() < 0.3) { const deep = hard && Math.random() > noise; for (const j of ms) if (threes(s.b, j, me) >= 2) return done(j); if (deep) for (const j of ms) if (threes(s.b, j, en) >= 2) return done(j); }
  let best = ms[0], bv = -1; for (const j of ms) { let v = 0; for (const k of BY[j]) { const [m, o] = lineCount(s.b, k, me); if (!o) v += [1, 9, 70][m] || 0; if (!m) v += [1, 7, 50][o] || 0; } v *= 1 + Math.random() * noise; if (v > bv) { bv = v; best = j; } }
  done(best); }
function at(x, y) { for (let z = 0; z < 4; z++) { const bx = OX + (z % 2) * (BW + GAP), by = OY + ((z / 2) | 0) * (BW + GAP + 16); const c = Math.floor((x - bx) / CS), r = Math.floor((y - by) / CS); if (c >= 0 && r >= 0 && c < N && r < N) return idx(c, r, z); } return null; }
const pos = (i) => { const z = (i / 16) | 0, y = ((i % 16) / 4) | 0, x = i % 4; return [OX + (z % 2) * (BW + GAP) + x * CS + CS / 2, OY + ((z / 2) | 0) * (BW + GAP + 16) + y * CS + CS / 2]; };
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { return { b: new Array(64).fill(0), p: 1, n: 0, w: 0, wl: null }; },
  turn: (s) => s.p, moves, play, winner,
  extra(s) { let a = 0, b = 0; for (let k = 0; k < LINES.length; k++) { const [m, o] = lineCount(s.b, k, 1); if (m === 3 && !o) a++; if (o === 3 && !m) b++; } return a || b ? T('Hàng 3 chờ: ', 'Open threes: ') + a + ' – ' + b : T('76 đường thắng', '76 winning lines'); },
  click(x, y, s) { const c = at(x, y); return c != null && !s.b[c] ? c : null; },
  hoverAt: (x, y) => at(x, y),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m); P.burst(x, y, a.p === 1 ? '#7b68c8' : '#e8536f', 8, 90, 200); Hub.sound.tone(a.p === 1 ? 600 : 470, 0.06, 'sine', 0.08); if (b.wl) for (const c of b.wl) { const [cx, cy] = pos(c); P.burst(cx, cy, '#f2c14e', 12, 130, 200); } },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.wl && new Set(s.wl.map((c) => (c / 16) | 0)).size === 4) Hub.unlock('deep'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('4 quân thẳng hàng – trong tầng hoặc xuyên tầng', '4 in a line – within a layer or through them'), W / 2, 28, 13, '#655e85', 'center', 800);
    const hl = new Set(); const hov = ui.hover != null && !s.b[ui.hover] && !s.w ? ui.hover : null;
    if (hov != null) for (const k of BY[hov]) { const [m, o] = lineCount(s.b, k, s.p); if (m >= 2 && !o) LINES[k].forEach((c) => hl.add(c)); }
    for (let z = 0; z < 4; z++) { const bx = OX + (z % 2) * (BW + GAP), by = OY + ((z / 2) | 0) * (BW + GAP + 16);
      text(ctx, T('Tầng ', 'Layer ') + (z + 1), bx + BW / 2, by - 8, 12, '#8a83a8', 'center', 900);
      ctx.fillStyle = '#d8cdef'; ctx.beginPath(); ctx.roundRect(bx - 5, by - 5 + 4, BW + 10, BW + 10, 12); ctx.fill();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = idx(x, y, z); ctx.fillStyle = hl.has(i) ? '#fff2c9' : (x + y) % 2 ? '#e9e1f7' : '#f5f1fc'; ctx.fillRect(bx + x * CS, by + y * CS + 4, CS, CS); } }
    if (typeof ui.last === 'number') { const [x, y] = pos(ui.last); ctx.fillStyle = 'rgba(242,193,78,.4)'; ctx.fillRect(x - CS / 2, y - CS / 2 + 4, CS, CS); }
    for (let i = 0; i < 64; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y + 4, CS * 0.36, s.b[i]); }
    if (s.wl) for (const c of s.wl) { const [x, y] = pos(c); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y + 4, CS * 0.44 + Math.sin(t * 6) * 1.5, 0, 7); ctx.stroke(); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1; if (human && hov != null) { const [x, y] = pos(hov); piece(ctx, x, y + 4, CS * 0.36, s.p, true); }
    text(ctx, T('Mẹo: ô sáng vàng là các đường bạn đang có 2+ quân', 'Tip: yellow cells are lines where you already have 2+'), W / 2, H - 16, 11, '#8a83a8', 'center', 700);
  }
});
