// Hổ và Dê – cờ dân gian vùng núi Himalaya trên lưới 5×5 điểm. 4 con hổ ở 4 góc, 20 con dê lần lượt được thả vào bàn. Hổ ăn dê bằng cách nhảy qua; dê thắng khi nhốt hết hổ. Hổ bắt được 5 dê là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { ring } from './grid.js';
const N = 5, SP = 66, W = 360, OX = (W - (N - 1) * SP) / 2, OY = 70, H = OY + (N - 1) * SP + 46, GOATS = 20, NEED = 5, LIMIT = 160;
const DIRS = [];
for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, ds = [[1, 0], [-1, 0], [0, 1], [0, -1]]; if ((x + y) % 2 === 0) ds.push([1, 1], [1, -1], [-1, 1], [-1, -1]); DIRS.push(ds.filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < N && y + dy < N)); }
const at = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1);
function tigerMoves(s, out) { for (let i = 0; i < N * N; i++) if (s.b[i] === 2) { const x = i % N, y = (i / N) | 0; for (const [dx, dy] of DIRS[i]) { const j = at(x + dx, y + dy); if (!s.b[j]) out.push([i, j]); else if (s.b[j] === 1) { const k = at(x + 2 * dx, y + 2 * dy); if (k >= 0 && !s.b[k]) out.push([i, k]); } } } return out; }
function goatMoves(s, out) { if (s.hand > 0) { for (let j = 0; j < N * N; j++) if (!s.b[j]) out.push([j, j]); return out; }
  for (let i = 0; i < N * N; i++) if (s.b[i] === 1) { const x = i % N, y = (i / N) | 0; for (const [dx, dy] of DIRS[i]) { const j = at(x + dx, y + dy); if (!s.b[j]) out.push([i, j]); } } return out; }
const moves = (s) => (s.n >= LIMIT ? [] : s.p === 1 ? goatMoves(s, []) : tigerMoves(s, []));
function play(s, [a, b]) { const bd = s.b.slice(); let hand = s.hand, cap = s.cap, ate = -1;
  if (a === b) { bd[b] = 1; hand--; } else { bd[b] = bd[a]; bd[a] = 0; if (s.p === 2) { const ax = a % N, ay = (a / N) | 0, bx = b % N, by = (b / N) | 0; if (Math.abs(ax - bx) === 2 || Math.abs(ay - by) === 2) { ate = at((ax + bx) / 2, (ay + by) / 2); bd[ate] = 0; cap++; } } }
  return { b: bd, p: 3 - s.p, n: s.n + 1, hand, cap, ate }; }
function winner(s) { if (s.cap >= NEED) return 2; if (s.n >= LIMIT) return 3; if (!moves(s).length) return 3 - s.p; return 0; }
function judge(s) { const tm = tigerMoves(s, []), threats = tm.filter(([a, b]) => { const ax = a % N, bx = b % N, ay = (a / N) | 0, by = (b / N) | 0; return Math.abs(ax - bx) === 2 || Math.abs(ay - by) === 2; }).length;
  const v = s.cap * 2 + threats - (tm.length <= 3 ? 3 : 0) - (s.hand === 0 ? 1 : 0); return v >= 4 ? 2 : v <= 1 ? 1 : 3; }
function safe(s, m) { const t = play(s, m); return !tigerMoves(t, []).some(([a, b]) => Math.abs((a % N) - (b % N)) === 2 || Math.abs(((a / N) | 0) - ((b / N) | 0)) === 2); }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null;
  if (s.p === 2) { if (Math.random() < 0.85) { const caps = ms.filter(([a, b]) => Math.abs((a % N) - (b % N)) === 2 || Math.abs(((a / N) | 0) - ((b / N) | 0)) === 2); if (caps.length) return caps[(Math.random() * caps.length) | 0]; } return ms[(Math.random() * ms.length) | 0]; }
  if (Math.random() < 0.7) for (let k = 0; k < 4; k++) { const m = ms[(Math.random() * ms.length) | 0]; if (safe(s, m)) return m; }
  return ms[(Math.random() * ms.length) | 0]; }
const pos = (i) => [OX + (i % N) * SP, OY + ((i / N) | 0) * SP];
function near(x, y) { let best = null, bd = 30 * 30; for (let i = 0; i < N * N; i++) { const [a, b] = pos(i), d = (a - x) ** 2 + (b - y) ** 2; if (d < bd) { bd = d; best = i; } } return best; }
function goat(ctx, x, y, r, faded) { ctx.globalAlpha = faded ? 0.45 : 1; ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r * 0.9, r * 0.3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#c9bfe0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9c7a8'; ctx.beginPath(); ctx.ellipse(x - r * 0.75, y - r * 0.55, r * 0.22, r * 0.4, -0.6, 0, 7); ctx.ellipse(x + r * 0.75, y - r * 0.55, r * 0.22, r * 0.4, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.05, r * 0.11, 0, 7); ctx.arc(x + r * 0.3, y - r * 0.05, r * 0.11, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r * 0.22, r * 0.14, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
function tiger(ctx, x, y, r, faded) { ctx.globalAlpha = faded ? 0.45 : 1; ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r * 0.9, r * 0.3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.arc(x - r * 0.7, y - r * 0.7, r * 0.3, 0, 7); ctx.arc(x + r * 0.7, y - r * 0.7, r * 0.3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6b3b1a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); for (const sx of [-1, 1]) { ctx.moveTo(x + sx * r * 0.95, y - r * 0.1); ctx.lineTo(x + sx * r * 0.6, y); ctx.moveTo(x + sx * r * 0.9, y + r * 0.3); ctx.lineTo(x + sx * r * 0.6, y + r * 0.25); } ctx.moveTo(x, y - r); ctx.lineTo(x, y - r * 0.65); ctx.stroke();
  ctx.fillStyle = '#fff3e0'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r * 0.45, r * 0.32, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.15, r * 0.12, 0, 7); ctx.arc(x + r * 0.32, y - r * 0.15, r * 0.12, 0, 7); ctx.arc(x, y + r * 0.22, r * 0.1, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
boardGame({
  W, H, ai: { easy: [300, 500], hard: [1400, 7000] }, maxDepth: 30, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Dê 🐐', 'Goats 🐐') : T('Hổ 🐯', 'Tigers 🐯')) : p === 1 ? T('Bạn (Dê)', 'You (Goats)') : T('Máy (Hổ)', 'CPU (Tigers)')),
  init() { const b = new Array(N * N).fill(0); for (const i of [0, 4, 20, 24]) b[i] = 2; return { b, p: 1, n: 0, hand: GOATS, cap: 0, ate: -1 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Dê chờ thả ', 'Goats to place ') + s.hand + T(' · Bị ăn ', ' · Eaten ') + s.cap + '/' + NEED,
  click(x, y, s, ui) { const c = near(x, y); if (c == null) { ui.sel = null; return null; }
    if (s.p === 1 && s.hand > 0) return s.b[c] ? null : [c, c];
    if (s.b[c] === s.p) { ui.sel = ui.sel === c ? null : c; return null; }
    if (ui.sel == null) return null; const m = moves(s).find((q) => q[0] === ui.sel && q[1] === c); if (!m) { ui.sel = null; return null; } return m; },
  hoverAt: (x, y) => near(x, y),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); if (b.ate >= 0) { const [ex, ey] = pos(b.ate); P.burst(ex, ey, '#f29c3c', 18, 150, 220); Hub.sound.tone(180, 0.16, 'sawtooth', 0.08); } else { P.burst(x, y, a.p === 1 ? '#c9bfe0' : '#f2c14e', 8, 90, 200); Hub.sound.tone(a.p === 1 ? 600 : 300, 0.06, 'triangle', 0.08); } },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.cap === 0) Hub.unlock('flock'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#eef7e9'; ctx.fillRect(0, 0, W, H);
    text(ctx, s.p === 1 && s.hand > 0 ? T('Chạm điểm trống để thả dê', 'Tap an empty point to place a goat') : s.p === 1 ? T('Đi dê sang điểm kề · vây kín hổ', 'Move a goat · trap every tiger') : T('Hổ: đi 1 bước hoặc nhảy qua dê để ăn', 'Tigers: step, or jump a goat to eat it'), W / 2, 28, 13, '#4f6b4a', 'center', 800);
    // dê đã thả / bị ăn
    for (let k = 0; k < NEED; k++) { ctx.fillStyle = k < s.cap ? '#f29c3c' : '#d6e8cf'; ctx.beginPath(); ctx.arc(W / 2 - 40 + k * 20, 48, 6, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#a8d4b0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); for (const [dx, dy] of DIRS[i]) if (dx > 0 || (dx === 0 && dy > 0)) { ctx.moveTo(x, y); ctx.lineTo(x + dx * SP, y + dy * SP); } } ctx.stroke();
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); ctx.fillStyle = '#d6e8cf'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
    if (Array.isArray(ui.last)) { const [x, y] = pos(ui.last[1]); ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1, ms = human ? moves(s) : [];
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); if (s.b[i] === 1) goat(ctx, x, y, 19, false); else if (s.b[i] === 2) { const stuck = !tigerMoves({ b: s.b }, []).some((m) => m[0] === i); tiger(ctx, x, y + (s.p === 2 && human && !stuck ? Math.sin(t * 4 + i) * 1.3 : 0), 21, stuck); } }
    if (ui.sel != null && s.b[ui.sel] === s.p) { const [x, y] = pos(ui.sel); ring(ctx, x, y, 27); for (const m of ms) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ring(ctx, a, b, 14, '#e8536f', 3); } }
    else if (human && s.p === 1 && s.hand > 0 && ui.hover != null && !s.b[ui.hover]) { const [x, y] = pos(ui.hover); goat(ctx, x, y, 19, true); }
    else if (human && ui.hover != null && s.b[ui.hover] === s.p) { const [x, y] = pos(ui.hover); ring(ctx, x, y, 27, '#c9bfe0', 2); }
    if (s.hand > 0) { text(ctx, '🐐 × ' + s.hand, W / 2, H - 14, 14, '#4f6b4a', 'center', 900); }
  }
});
