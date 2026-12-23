// Vòng Cung – cờ ăn quân qua các vòng cung ở 4 góc (lối chơi kiểu cờ Surakarta). Đi thường: 1 bước sang điểm trống kề bên (cả chéo). Ăn quân: chạy dọc một đường vòng, đi qua ít nhất một vòng cung rồi đáp lên quân đối thủ.
import { boardGame, Hub, T, text } from './board.js';
import { piece, ring } from './grid.js';
let BG = null; // nền chuyển sắc dựng một lần
const N = 6, SP = 40, W = 360, OX = 80, OY = 112, H = OY + (N - 1) * SP + 112, LIMIT = 160;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function circuit(k) { const o = []; for (let x = 0; x < N; x++) o.push(k * N + x); for (let y = 0; y < N; y++) o.push(y * N + (N - 1 - k)); for (let x = N - 1; x >= 0; x--) o.push((N - 1 - k) * N + x); for (let y = N - 1; y >= 0; y--) o.push(y * N + k); return o; }
const CIR = [circuit(1), circuit(2)];
function captures(b, i, out) { const me = b[i], en = 3 - me; const seen = new Set();
  for (const path of CIR) for (let q = 0; q < path.length; q++) if (path[q] === i) for (const dir of [1, -1]) { let p = q, loops = 0;
    for (let st = 0; st < path.length; st++) { const nx = (p + dir + path.length) % path.length; if (dir === 1 ? nx % N === 0 : p % N === 0) loops++; const c = path[nx]; p = nx;
      if (c === i || !b[c]) continue; if (b[c] === en && loops > 0 && !seen.has(c)) { seen.add(c); out.push([i, c, loops]); } break; } }
  return out; }
function steps(b, i, out) { const x0 = i % N, y0 = (i / N) | 0; for (const [dx, dy] of D8) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < N && y < N && !b[y * N + x]) out.push([i, y * N + x, 0]); } return out; }
function moves(s) { if (s.n >= LIMIT) return []; const o = []; for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { captures(s.b, i, o); steps(s.b, i, o); } return o; }
function play(s, [a, c, l]) { const bd = s.b.slice(); const cap = bd[c] ? 1 : 0; bd[c] = bd[a]; bd[a] = 0; const k = s.k.slice(); if (cap) k[s.p - 1]++; return { b: bd, p: 3 - s.p, n: s.n + 1, k, loops: cap ? l : 0 }; }
const count = (s, p) => { let n = 0; for (const v of s.b) if (v === p) n++; return n; };
function winner(s) { const a = count(s, 1), b = count(s, 2); if (!a) return 2; if (!b) return 1; if (s.n >= LIMIT) return a > b ? 1 : b > a ? 2 : 3; let any = false; for (let i = 0; i < N * N && !any; i++) if (s.b[i] === s.p) any = steps(s.b, i, []).length > 0 || captures(s.b, i, []).length > 0; return any ? 0 : 3 - s.p; }
function judge(s) { const a = count(s, 1), b = count(s, 2); return a > b ? 1 : b > a ? 2 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.8) { const caps = ms.filter((m) => s.b[m[1]]); if (caps.length) return caps[(Math.random() * caps.length) | 0]; } return ms[(Math.random() * ms.length) | 0]; }
const pos = (i) => [OX + (i % N) * SP, OY + ((i / N) | 0) * SP];
function near(x, y) { let best = null, bd = 19 * 19; for (let i = 0; i < N * N; i++) { const [a, b] = pos(i), d = (a - x) ** 2 + (b - y) ** 2; if (d < bd) { bd = d; best = i; } } return best; }
const CORN = [[0, 0, Math.PI / 2, 0], [N - 1, 0, Math.PI, Math.PI / 2], [N - 1, N - 1, Math.PI * 1.5, Math.PI], [0, N - 1, 0, Math.PI * 1.5]];
// đường chạy hoạt ảnh của nước ăn quân (toạ độ, gồm cả cung), tính trên bàn trước khi đi
function arcPts(from, to, k, pts) { const fx = from % N, fy = (from / N) | 0, tx = to % N, ty = (to / N) | 0; const cx = fx === 0 || fx === N - 1 ? fx : tx, cy = fy === 0 || fy === N - 1 ? fy : ty; const [px, py] = pos(cy * N + cx);
  const a0 = Math.atan2(fy - cy, fx - cx); let d = Math.atan2(ty - cy, tx - cx) - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI; d = d > 0 ? d - 2 * Math.PI : d + 2 * Math.PI;
  for (let u = 1; u < 18; u++) { const an = a0 + (d * u) / 18; pts.push([px + Math.cos(an) * k * SP, py + Math.sin(an) * k * SP]); } }
function trail(b, a, c) { for (let ci = 0; ci < 2; ci++) { const path = CIR[ci]; for (let q = 0; q < path.length; q++) if (path[q] === a) for (const dir of [1, -1]) { let p = q, loops = 0; const pts = [pos(a)];
  for (let st = 0; st < path.length; st++) { const nx = (p + dir + path.length) % path.length; if (dir === 1 ? nx % N === 0 : p % N === 0) { loops++; arcPts(path[p], path[nx], ci + 1, pts); } const cc = path[nx]; p = nx; pts.push(pos(cc));
    if (cc === a || !b[cc]) continue; if (cc === c && loops > 0) return pts; break; } } } return null; }
boardGame({ loupe: 36, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, ai: { easy: [300, 600], hard: [1500, 8000] }, maxDepth: 40, rolloutMove, judge, same: (q, m) => q[0] === m[0] && q[1] === m[1],
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = new Array(N * N).fill(0); for (let i = 0; i < 12; i++) { b[i] = 2; b[N * N - 1 - i] = 1; } return { b, p: 1, n: 0, k: [0, 0], loops: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => count(s, 1) + ' – ' + count(s, 2) + ' · ' + s.n + '/' + LIMIT,
  click(x, y, s, ui) { const c = near(x, y); if (c == null) { ui.sel = null; return null; } if (s.b[c] === s.p) { ui.sel = ui.sel === c ? null : c; return null; } if (ui.sel == null) return null; const m = moves(s).find((q) => q[0] === ui.sel && q[1] === c); if (!m) { ui.sel = null; return null; } return m; },
  hoverAt: (x, y) => near(x, y),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); if (a.b[m[1]]) { ui.anim = { pts: trail(a.b, m[0], m[1]), t: 0, p: a.p }; P.burst(x, y, '#f2c14e', 20, 160, 220); Hub.sound.tone(300, 0.15, 'sawtooth', 0.08); if (by === 1 && ui.mode !== 'duo' && m[2] >= 2) Hub.unlock('loop2'); } else Hub.sound.tone(by === 1 ? 560 : 440, 0.05, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (count(s, 1) >= 8) Hub.unlock('strong'); } },
  draw(ctx, s, ui, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f1ebfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Ăn quân: chạy theo đường màu, qua ít nhất 1 vòng cung', 'Capture: ride a coloured line through at least 1 loop'), W / 2, 26, 12, '#655e85', 'center', 800);
    const lineCol = ['#b6a8ea', '#8fd3b0'];
    for (let k = 1; k <= 2; k++) { ctx.strokeStyle = lineCol[k - 1]; ctx.lineWidth = 4; ctx.beginPath();
      for (const [cx, cy, a0, a1] of CORN) { const [px, py] = pos(cy * N + cx); ctx.moveTo(px + Math.cos(a0) * k * SP, py + Math.sin(a0) * k * SP); ctx.arc(px, py, k * SP, a0, a1); }
      for (const kk of [k, N - 1 - k]) { const [x0, y0] = pos(kk * N), [x1] = pos(kk * N + N - 1); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); const [cx, cy0] = pos(kk), [, cy1] = pos((N - 1) * N + kk); ctx.moveTo(cx, cy0); ctx.lineTo(cx, cy1); } ctx.stroke(); }
    ctx.strokeStyle = '#e2d8f2'; ctx.lineWidth = 2; ctx.beginPath(); for (const kk of [0, N - 1]) { const [x0, y0] = pos(kk * N), [x1] = pos(kk * N + N - 1); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); const [cx, cy0] = pos(kk), [, cy1] = pos((N - 1) * N + kk); ctx.moveTo(cx, cy0); ctx.lineTo(cx, cy1); } ctx.stroke();
    if (Array.isArray(ui.last)) for (const c of ui.last.slice(0, 2)) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1, ms = human ? moves(s) : [];
    for (let i = 0; i < N * N; i++) if (s.b[i]) { const [x, y] = pos(i); const can = human && s.b[i] === s.p && ms.some((m) => m[0] === i); piece(ctx, x, y + (can && ui.sel == null ? Math.sin(t * 4 + i) * 1 : 0), 14, s.b[i], s.b[i] === s.p && human && !can); }
    if (ui.anim && ui.anim.pts) { const A = ui.anim; A.t += 1 / 60; const L = A.pts.length, u = Math.min(1, A.t / 0.6), n = Math.max(1, Math.floor(u * (L - 1)));
      ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A.pts[0][0], A.pts[0][1]); for (let i = 1; i <= n; i++) ctx.lineTo(A.pts[i][0], A.pts[i][1]); ctx.stroke(); if (A.t > 1.1) ui.anim = null; }
    if (ui.sel != null && s.b[ui.sel] === s.p) { const [x, y] = pos(ui.sel); ring(ctx, x, y, 19); for (const m of ms) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); if (s.b[m[1]]) ring(ctx, a, b, 18, '#f2c14e', 3.5); else { ctx.fillStyle = 'rgba(123,104,200,.4)'; ctx.beginPath(); ctx.arc(a, b, 6, 0, 7); ctx.fill(); } } }
    else if (human && ui.hover != null && s.b[ui.hover] === s.p) { const [x, y] = pos(ui.hover); ring(ctx, x, y, 19, '#c9bfe0', 2); }
    const k1 = 12 - count(s, 2), k2 = 12 - count(s, 1); text(ctx, T('Tím ăn ', 'Purple took ') + k1 + T('  ·  Hồng ăn ', '  ·  Pink took ') + k2, W / 2, H - 10, 13, '#655e85', 'center', 800);
  }
});
