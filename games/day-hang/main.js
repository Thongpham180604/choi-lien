// Đẩy Hàng – bàn 5×5 khối gỗ. Mỗi lượt rút một khối ở viền (khối trống hoặc của mình), khắc ký hiệu của mình rồi đẩy nó vào lại từ một đầu khác của hàng/cột đó – cả hàng trượt theo. 5 khối của mình thẳng hàng là thắng; tạo hàng 5 cho đối thủ thì thua!
import { boardGame, Hub, T, text } from './board.js';
const N = 5, CS = 56, W = 360, OX = (W - N * CS) / 2, OY = 56, H = OY + N * CS + 30, LIMIT = 120;
const BORDER = []; for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0; if (x === 0 || y === 0 || x === N - 1 || y === N - 1) BORDER.push(i); }
const LN = []; for (let k = 0; k < N; k++) { LN.push([0, 1, 2, 3, 4].map((j) => k * N + j)); LN.push([0, 1, 2, 3, 4].map((j) => j * N + k)); } LN.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
function targets(f) { const x = f % N, y = (f / N) | 0, o = new Set([y * N, y * N + N - 1, x, (N - 1) * N + x]); o.delete(f); return [...o]; }
function moves(s) { if (s.n >= LIMIT) return []; const o = []; for (const f of BORDER) if (s.b[f] === 0 || s.b[f] === s.p) for (const t of targets(f)) o.push([f, t]); return o; }
function shift(b, f, t, p) { const bd = b.slice(), fx = f % N, fy = (f / N) | 0, tx = t % N, ty = (t / N) | 0;
  if (fy === ty) { const d = Math.sign(tx - fx); for (let x = fx; x !== tx; x += d) bd[fy * N + x] = bd[fy * N + x + d]; } else { const d = Math.sign(ty - fy); for (let y = fy; y !== ty; y += d) bd[y * N + fx] = bd[(y + d) * N + fx]; }
  bd[t] = p; return bd; }
const full = (b, p) => LN.find((l) => l.every((c) => b[c] === p));
function play(s, [f, t]) { const b = shift(s.b, f, t, s.p); const mine = full(b, s.p), his = full(b, 3 - s.p); return { b, p: 3 - s.p, n: s.n + 1, w: his ? 3 - s.p : mine ? s.p : 0, wl: his || mine || null }; }
function winner(s) { if (s.w) return s.w; if (s.n >= LIMIT) return judge(s); return 0; }
function judge(s) { let a = 0, b = 0; for (const l of LN) { let m = 0, o = 0; for (const c of l) { if (s.b[c] === 1) m++; else if (s.b[c] === 2) o++; } if (!o) a += m * m; if (!m) b += o * o; } return a > b + 3 ? 1 : b > a + 3 ? 2 : 3; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; if (Math.random() < 0.3) for (const m of ms) { const b = shift(s.b, m[0], m[1], s.p); if (full(b, s.p) && !full(b, 3 - s.p)) return m; } return ms[(Math.random() * ms.length) | 0]; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
const cellAt = (x, y) => { const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS); return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : null; };
function cube(ctx, x, y, v, o = {}) { const r = CS * 0.43; ctx.globalAlpha = o.fade ? 0.45 : 1; ctx.fillStyle = 'rgba(53,45,92,.22)'; ctx.beginPath(); ctx.roundRect(x - r + 1, y - r + 7, 2 * r, 2 * r, 9); ctx.fill(); const L = o.lift ? 6 : 0; ctx.fillStyle = '#c99d66'; ctx.beginPath(); ctx.roundRect(x - r, y - r - L + 5, 2 * r, 2 * r, 9); ctx.fill();
  ctx.fillStyle = o.lift ? '#fff6dc' : '#f5e6cb'; ctx.beginPath(); ctx.roundRect(x - r, y - r - L, 2 * r, 2 * r, 9); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - r + 2, y - r - L + 2, 2 * r - 4, 2 * r - 4, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(150,105,55,.18)'; ctx.lineWidth = 1; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x - r + 6, y - L + k * r * 0.5 + 3); ctx.quadraticCurveTo(x, y - L + k * r * 0.5 - 2, x + r - 6, y - L + k * r * 0.5 + 3); ctx.stroke(); } const yy = y - L;
  ctx.lineWidth = 6; ctx.lineCap = 'round'; if (v === 1) { ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.arc(x, yy, r * 0.48, 0, 7); ctx.stroke(); } else if (v === 2) { ctx.strokeStyle = '#e8536f'; const k = r * 0.42; ctx.beginPath(); ctx.moveTo(x - k, yy - k); ctx.lineTo(x + k, yy + k); ctx.moveTo(x + k, yy - k); ctx.lineTo(x - k, yy + k); ctx.stroke(); } ctx.globalAlpha = 1; }
boardGame({
  W, H, ai: { easy: [300, 500], hard: [1500, 7000] }, maxDepth: 30, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím ◯', 'Purple ◯') : T('Hồng ✕', 'Pink ✕')) : p === 1 ? T('Bạn (◯)', 'You (◯)') : T('Máy (✕)', 'CPU (✕)')),
  init() { return { b: new Array(N * N).fill(0), p: 1, n: 0, w: 0, wl: null }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Lượt ', 'Move ') + s.n + '/' + LIMIT,
  click(x, y, s, ui) { const c = cellAt(x, y); if (c == null) { ui.sel = null; return null; }
    if (ui.sel != null && targets(ui.sel).includes(c)) return [ui.sel, c];
    if (BORDER.includes(c) && (s.b[c] === 0 || s.b[c] === s.p)) { ui.sel = ui.sel === c ? null : c; return null; }
    ui.sel = null; return null; },
  hoverAt: (x, y) => cellAt(x, y),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, a.p === 1 ? '#7b68c8' : '#e8536f', 10, 110, 200); Hub.sound.tone(a.p === 1 ? 300 : 240, 0.09, 'triangle', 0.1); ui.push = { f: m[0], t: m[1], k: 0 }; },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 29) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, ui.sel != null ? T('Chọn đầu hàng để đẩy khối vào (mũi tên)', 'Pick an end to push the cube back in') : T('Rút khối ở viền (trống hoặc của bạn)', 'Take an edge cube (blank or yours)'), W / 2, 30, 13, '#655e85', 'center', 800);
    ctx.fillStyle = '#a77a4c'; ctx.beginPath(); ctx.roundRect(OX - 8, OY - 6, N * CS + 16, N * CS + 16, 14); ctx.fill(); ctx.fillStyle = '#c9a57a'; ctx.beginPath(); ctx.roundRect(OX - 8, OY - 10, N * CS + 16, N * CS + 16, 14); ctx.fill();
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1, sel = ui.sel != null && (s.b[ui.sel] === 0 || s.b[ui.sel] === s.p) ? ui.sel : null;
    if (ui.push) { ui.push.k = Math.min(1, ui.push.k + 1 / 12); }
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); const can = human && !s.w && BORDER.includes(i) && (s.b[i] === 0 || s.b[i] === s.p); cube(ctx, x, y, s.b[i], { lift: i === sel, fade: human && !s.w && BORDER.includes(i) && !can && sel == null }); }
    if (ui.push && ui.push.k < 1 && Array.isArray(ui.last)) { const [x, y] = pos(ui.push.t); ctx.strokeStyle = 'rgba(242,193,78,' + (1 - ui.push.k) + ')'; ctx.lineWidth = 4; ctx.strokeRect(x - CS / 2 + 2, y - CS / 2 + 2, CS - 4, CS - 4); }
    else if (Array.isArray(ui.last)) { const [x, y] = pos(ui.last[1]); ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - CS * 0.46, y - CS * 0.46, CS * 0.92, CS * 0.92, 10); ctx.stroke(); }
    if (sel != null) for (const tg of targets(sel)) { const [x, y] = pos(tg), fx = sel % N, fy = (sel / N) | 0, tx = tg % N, ty = (tg / N) | 0; let ax = 0, ay = 0; if (fy === ty) ax = tx === 0 ? -1 : 1; else ay = ty === 0 ? -1 : 1;
      const px = x + ax * (CS * 0.5 + 2), py = y + ay * (CS * 0.5 + 2), b = 1 + Math.sin(t * 6) * 0.12; ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(px + ax * 14 * b - ay * 9 * b, py + ay * 14 * b - ax * 9 * b); ctx.lineTo(px + ax * 14 * b + ay * 9 * b, py + ay * 14 * b + ax * 9 * b); ctx.lineTo(px - ax * 2, py - ay * 2); ctx.closePath(); ctx.fill(); }
    if (s.wl) { const a = pos(s.wl[0]), b = pos(s.wl[4]); ctx.strokeStyle = 'rgba(242,193,78,.85)'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (human && sel == null && ui.hover != null && BORDER.includes(ui.hover) && (s.b[ui.hover] === 0 || s.b[ui.hover] === s.p)) { const [x, y] = pos(ui.hover); ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x - CS * 0.47, y - CS * 0.47, CS * 0.94, CS * 0.94, 10); ctx.stroke(); }
  }
});
