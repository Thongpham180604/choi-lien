// Nữ Hoàng Băng – bàn 6×6, mỗi bên 4 nữ hoàng. Mỗi lượt: đi một nữ hoàng như quân hậu (ngang/dọc/chéo, không vượt chướng ngại), rồi từ ô mới bắn một khối băng theo đường hậu. Băng chặn đường vĩnh viễn. Ai hết nước đi là thua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, ring, board } from './grid.js';
import { layer } from './kit.js';
const N = 6, CS = 52, W = 360, OX = (W - N * CS) / 2, OY = 46, H = OY + N * CS + 22;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ICE = 3;
function slide(b, i, skip, out) { const x0 = i % N, y0 = (i / N) | 0; for (const [dx, dy] of D8) { let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < N && y < N) { const j = y * N + x; if (b[j] && j !== skip) break; out.push(j); x += dx; y += dy; } } return out; }
function moves(s) { const o = []; for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) for (const j of slide(s.b, i, -1, [])) for (const k of slide(s.b, j, i, [])) o.push([i, j, k]); return o; }
function canMove(s, p) { for (let i = 0; i < N * N; i++) if (s.b[i] === p) { const x0 = i % N, y0 = (i / N) | 0; for (const [dx, dy] of D8) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < N && y < N && !s.b[y * N + x]) return true; } } return false; }
function play(s, [a, b, c]) { const bd = s.b.slice(); bd[b] = bd[a]; bd[a] = 0; bd[c] = ICE; return { b: bd, p: 3 - s.p, n: s.n + 1 }; }
const winner = (s) => (canMove(s, s.p) ? 0 : 3 - s.p);
// Lãnh thổ: ô trống mà bên nào tới được (theo nước hậu) sớm hơn
function terr(s) { const dist = [new Array(N * N).fill(99), new Array(N * N).fill(99)];
  for (const p of [1, 2]) { const d = dist[p - 1]; let fr = []; for (let i = 0; i < N * N; i++) if (s.b[i] === p) { fr.push(i); d[i] = 0; }
    for (let k = 1; fr.length && k < 6; k++) { const nx = []; for (const i of fr) for (const j of slide(s.b, i, -1, [])) if (d[j] > k) { d[j] = k; nx.push(j); } fr = nx; } }
  let a = 0, b = 0; for (let i = 0; i < N * N; i++) if (!s.b[i]) { if (dist[0][i] < dist[1][i]) a++; else if (dist[1][i] < dist[0][i]) b++; } return [a, b]; }
function judge(s) { const [a, b] = terr(s); const t = s.p === 1 ? 0.5 : -0.5; return a + t > b ? 1 : b - t > a ? 2 : 3; }
function rolloutMove(s) { const qs = []; for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) qs.push(i);
  for (let k = qs.length - 1; k > 0; k--) { const r = (Math.random() * (k + 1)) | 0; [qs[k], qs[r]] = [qs[r], qs[k]]; }
  for (const i of qs) { const to = slide(s.b, i, -1, []); if (!to.length) continue; const j = to[(Math.random() * to.length) | 0]; const ar = slide(s.b, j, i, []); return [i, j, ar[(Math.random() * ar.length) | 0]]; } return null; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
function crown(ctx, x, y, r, p, t, faded) { piece(ctx, x, y, r, p, faded); if (faded) ctx.globalAlpha = 0.4; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y + r * 0.25); ctx.lineTo(x - r * 0.55, y - r * 0.3); ctx.lineTo(x - r * 0.22, y - r * 0.02); ctx.lineTo(x, y - r * 0.45); ctx.lineTo(x + r * 0.22, y - r * 0.02); ctx.lineTo(x + r * 0.55, y - r * 0.3); ctx.lineTo(x + r * 0.5, y + r * 0.25); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
function ice(ctx, x, y, r) { ctx.fillStyle = '#bfe3f5'; ctx.beginPath(); ctx.roundRect(x - r, y - r, 2 * r, 2 * r, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r * 0.3); ctx.lineTo(x - r * 0.1, y - r * 0.6); ctx.lineTo(x + r * 0.1, y - r * 0.6); ctx.lineTo(x - r * 0.4, y + r * 0.3); ctx.fill(); ctx.strokeStyle = '#8cc8e6'; ctx.lineWidth = 2; ctx.strokeRect(x - r + 1, y - r + 1, 2 * r - 2, 2 * r - 2); }
function icy(c, W, H) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f4f9ff'); g.addColorStop(1, '#ece8fb'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(120,160,220,.16)'; c.lineWidth = 1.4; c.lineCap = 'round'; for (let k = 0; k < 14; k++) { const x = (k * 97.3) % W, y = (k * 151.7) % H, r = 5 + (k % 3) * 3; c.beginPath(); for (let a = 0; a < 6; a++) { const q = a * Math.PI / 3; c.moveTo(x, y); c.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } c.stroke(); } }
boardGame({
  W, H, ai: { easy: [300, 400], hard: [1500, 5000] }, maxDepth: 10, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = new Array(N * N).fill(0); for (const [x, y] of [[1, 5], [4, 5], [0, 3], [5, 3]]) b[y * N + x] = 1; for (const [x, y] of [[1, 0], [4, 0], [0, 2], [5, 2]]) b[y * N + x] = 2; return { b, p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra(s) { const [a, b] = terr(s); return T('Vùng ', 'Area ') + a + ' – ' + b; },
  click(x, y, s, ui) { const c = cellAt(x, y, OX, OY, CS, N); if (c == null) { ui.sel = null; ui.to = null; return null; }
    if (s.b[c] === s.p && ui.to == null) { ui.sel = ui.sel === c ? null : c; return null; }
    if (ui.sel == null || s.b[ui.sel] !== s.p) { ui.sel = null; ui.to = null; return null; }
    if (ui.to == null) { if (slide(s.b, ui.sel, -1, []).includes(c)) { ui.to = c; Hub.sound.tone(660, 0.04, 'sine', 0.06); } else { ui.sel = null; } return null; }
    if (c === ui.to) { ui.to = null; return null; }
    if (slide(s.b, ui.to, ui.sel, []).includes(c)) { const m = [ui.sel, ui.to, c]; ui.to = null; return m; }
    if (s.b[c] === s.p) { ui.sel = c; ui.to = null; } return null; },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { ui.to = null; const [x, y] = pos(m[2]); P.burst(x, y, '#8cc8e6', 14, 120, 160); Hub.sound.tone(by === 1 ? 880 : 740, 0.08, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); let free = 0; for (let i = 0; i < N * N; i++) if (s.b[i] === 1 && slide(s.b, i, -1, []).length) free++; if (free >= 4) Hub.unlock('free'); } },
  draw(ctx, s, ui, t) {
    layer(ctx, W, H, icy, 'icy');
    const stage = ui.to != null ? T('Bước 3: chọn ô bắn băng ❄️', 'Step 3: pick where to fire ice ❄️') : ui.sel != null ? T('Bước 2: chọn ô để đi', 'Step 2: pick a destination') : T('Chọn nữ hoàng → ô đi → ô bắn băng', 'Queen → move → fire ice');
    text(ctx, stage, W / 2, 28, 13, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    if (Array.isArray(ui.last)) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    const sel = ui.sel != null && s.b[ui.sel] === s.p ? ui.sel : null, to = sel != null && ui.to != null && !s.b[ui.to] ? ui.to : null;
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); if (s.b[i] === ICE) ice(ctx, x, y, CS * 0.38); else if (s.b[i] && i !== sel) crown(ctx, x, y + (human && s.b[i] === s.p && sel == null ? Math.sin(t * 3 + i) * 1.2 : 0), CS * 0.36, s.b[i], t); }
    if (sel != null && to == null) { const [x, y] = pos(sel); crown(ctx, x, y, CS * 0.36, s.b[sel], t); ring(ctx, x, y, CS * 0.45); for (const j of slide(s.b, sel, -1, [])) { const [a, b] = pos(j); ctx.fillStyle = 'rgba(123,104,200,.35)'; ctx.beginPath(); ctx.arc(a, b, 7, 0, 7); ctx.fill(); } }
    if (to != null) { const [x0, y0] = pos(sel); crown(ctx, x0, y0, CS * 0.36, s.b[sel], t, true); const [x, y] = pos(to); crown(ctx, x, y, CS * 0.36, s.b[sel], t); ring(ctx, x, y, CS * 0.45);
      for (const j of slide(s.b, to, sel, [])) { const [a, b] = pos(j); ctx.strokeStyle = '#5fb3dc'; ctx.lineWidth = 2.5; ctx.strokeRect(a - 9, b - 9, 18, 18); } }
    else if (ui.hover != null && s.b[ui.hover] === s.p && sel == null && human) { const [x, y] = pos(ui.hover); ring(ctx, x, y, CS * 0.45, '#c9bfe0', 2); }
  }
});
