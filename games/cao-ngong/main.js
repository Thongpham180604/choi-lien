// Cáo và Ngỗng – 13 con ngỗng phải vây kín con cáo; cáo nhảy qua để bắt ngỗng. Ngỗng không được đi lùi.
import { boardGame, Hub, T, text } from './board.js';
import { dot, ring, pick2 } from './grid.js';
const N = 7, CS = 44, W = 360, OX = (W - (N - 1) * CS) / 2, OY = 60, H = OY + (N - 1) * CS + 40, GOAL = 6;
const ok = (x, y) => x >= 0 && y >= 0 && x < N && y < N && ((x >= 2 && x <= 4) || (y >= 2 && y <= 4));
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const idx = (x, y) => y * N + x, pos = (i) => [OX + (i % N) * CS, OY + ((i / N) | 0) * CS];
function moves(s) {
  const o = [];
  if (s.p === 1) { for (let i = 0; i < N * N; i++) if (s.b[i] === 1) { const x = i % N, y = (i / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) { const a = x + dx, b = y + dy; if (ok(a, b) && !s.b[idx(a, b)]) o.push([i, idx(a, b)]); } } }
  else { const x = s.f % N, y = (s.f / N) | 0; for (const [dx, dy] of D4) { const a = x + dx, b = y + dy; if (!ok(a, b)) continue; const j = idx(a, b); if (!s.b[j]) o.push([s.f, j]); else if (s.b[j] === 1 && ok(a + dx, b + dy) && !s.b[idx(a + dx, b + dy)]) o.push([s.f, idx(a + dx, b + dy)]); } }
  return o;
}
function play(s, [a, c]) { const b = s.b.slice(); let f = s.f, cap = s.cap;
  if (s.p === 1) { b[c] = 1; b[a] = 0; } else { b[a] = 0; b[c] = 2; f = c; const ax = a % N, ay = (a / N) | 0, cx = c % N, cy = (c / N) | 0; if (Math.abs(ax - cx) + Math.abs(ay - cy) === 2) { b[idx((ax + cx) / 2, (ay + cy) / 2)] = 0; cap++; } }
  return { b, f, p: 3 - s.p, cap, n: s.n + 1 }; }
function winner(s) { if (s.cap >= 13 - GOAL + 1) return 2; if (!moves(s).length) return s.p === 2 ? 1 : 2; if (s.n >= 240) return 3; return 0; }
function judge(s) { const fm = moves({ ...s, p: 2 }).length; return s.cap >= 4 ? 2 : fm <= 1 ? 1 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null;
  if (s.p === 2) { const j = ms.filter((m) => Math.abs(m[0] % N - m[1] % N) + Math.abs(((m[0] / N) | 0) - ((m[1] / N) | 0)) === 2); if (j.length && Math.random() < 0.9) return j[0]; }
  return ms[Math.floor(Math.random() * ms.length)]; }
boardGame({
  W, H, ai: { easy: [300, 600], hard: [1600, 9000] }, maxDepth: 70, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Ngỗng', 'Geese') : T('Cáo', 'Fox')) : p === 1 ? T('Bạn (Ngỗng)', 'You (Geese)') : T('Máy (Cáo)', 'CPU (Fox)')),
  init() { const b = new Array(N * N).fill(0); for (let x = 0; x < N; x++) b[idx(x, 4)] = 1; for (const y of [5, 6]) for (let x = 2; x <= 4; x++) b[idx(x, y)] = 1; const f = idx(3, 1); b[f] = 2; return { b, f, p: 1, cap: 0, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Bị bắt ', 'Caught ') + s.cap + '/' + (13 - GOAL + 1),
  click(x, y, s, ui) { const c = Math.round((x - OX) / CS), r = Math.round((y - OY) / CS); const i = ok(c, r) && Math.hypot(x - OX - c * CS, y - OY - r * CS) < CS * 0.5 ? idx(c, r) : null;
    if (s.p === 2) { ui.sel = s.f; return i == null ? null : moves(s).find((m) => m[1] === i) || null; }
    return pick2(i, s, ui, (k) => s.b[k] === 1, moves(s)); },
  hoverAt(x, y) { const c = Math.round((x - OX) / CS), r = Math.round((y - OY) / CS); return ok(c, r) ? idx(c, r) : null; },
  onMove(m, a, b, ui, P) { if (b.cap > a.cap) { const [x, y] = pos(idx(((m[0] % N) + (m[1] % N)) / 2, (((m[0] / N) | 0) + ((m[1] / N) | 0)) / 2)); P.burst(x, y, '#fff', 20, 140, 0); Hub.sound.tone(250, 0.12, 'square', 0.08); Hub.vibrate(30); } else Hub.sound.tone(b.p === 2 ? 560 : 420, 0.05, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.cap === 0) Hub.unlock('perfect'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#e6f4ea'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Ngỗng: vây kín cáo · Cáo: nhảy qua để bắt ngỗng', 'Geese: trap the fox · Fox: jump to catch geese'), W / 2, 28, 12, '#3d6b50', 'center', 800);
    ctx.strokeStyle = '#9cc9a8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (ok(x, y)) { const [px, py] = pos(idx(x, y)); if (ok(x + 1, y)) { ctx.moveTo(px, py); ctx.lineTo(px + CS, py); } if (ok(x, y + 1)) { ctx.moveTo(px, py); ctx.lineTo(px, py + CS); } }
    ctx.stroke();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (ok(x, y)) { const [px, py] = pos(idx(x, y)); ctx.fillStyle = '#9cc9a8'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill(); }
    const ms = moves(s), human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (human && (s.p === 2 || ui.sel != null)) for (const m of ms) if (s.p === 2 || m[0] === ui.sel) { const [x, y] = pos(m[1]); dot(ctx, x, y, 8, s.p === 1 ? '#7b68c8' : '#e8536f'); }
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i);
      if (s.b[i] === 1) { ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 5, 15, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, 15, 13, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#c9bfe0'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.moveTo(x - 4, y - 6); ctx.lineTo(x + 4, y - 6); ctx.lineTo(x, y - 13); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 5, y - 2, 1.8, 0, 7); ctx.arc(x + 5, y - 2, 1.8, 0, 7); ctx.fill(); }
      else if (s.b[i] === 2) { const bob = Math.sin(t * 4) * 1.5; ctx.fillStyle = '#e8753c'; ctx.beginPath(); ctx.moveTo(x - 16, y - 16 + bob); ctx.lineTo(x - 6, y - 6 + bob); ctx.lineTo(x + 6, y - 6 + bob); ctx.lineTo(x + 16, y - 16 + bob); ctx.lineTo(x + 15, y + 2 + bob); ctx.lineTo(x, y + 15 + bob); ctx.lineTo(x - 15, y + 2 + bob); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 9, y + 4 + bob); ctx.lineTo(x, y + 15 + bob); ctx.lineTo(x + 9, y + 4 + bob); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 6, y - 1 + bob, 2.2, 0, 7); ctx.arc(x + 6, y - 1 + bob, 2.2, 0, 7); ctx.arc(x, y + 13 + bob, 2.4, 0, 7); ctx.fill(); } }
    if (ui.sel != null && s.p === 1) { const [x, y] = pos(ui.sel); ring(ctx, x, y, 19); }
    if (ui.last) { const [x, y] = pos(ui.last[1]); ring(ctx, x, y, 21, 'rgba(242,193,78,.7)', 2); }
    for (let k = 0; k < 13; k++) { const x = W / 2 - 6 * 16 + k * 16; ctx.fillStyle = k < 13 - s.cap ? '#fff' : 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x, H - 18, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#9cc9a8'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
});
