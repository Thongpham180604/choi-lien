// Cờ Tổ Ong – bàn lục giác 9×9. Tím nối cạnh trên với cạnh dưới, Hồng nối cạnh trái với cạnh phải. Không bao giờ hòa!
import { boardGame, Hub, T, text, shade, lastMark } from './board.js';
const HC = { 1: ['#7b68c8', shade('#7b68c8', -0.35), shade('#7b68c8', 0.3)], 2: ['#e8536f', shade('#e8536f', -0.35), shade('#e8536f', 0.3)] };
// [w19] màn dọc (điện thoại): bàn dựng đứng – ô lục giác đầu bằng, to hơn ~60% so với bàn nằm ngang; màn ngang giữ bàn nằm ngang
const TALL = innerHeight > innerWidth * 1.05;
const N = 9, W = 360, H = TALL ? 600 : 310, R = TALL ? 23 : 14.6, DX = R * Math.sqrt(3), DY = R * 1.5, OX = TALL ? 42 : 26, OY = TALL ? 82 : 60;
let ui_win = [];
const pos = TALL ? (i) => { const x = i % N, y = (i / N) | 0; return [OX + x * DY, OY + y * DX + x * DX / 2]; } : (i) => { const x = i % N, y = (i / N) | 0; return [OX + x * DX + y * DX / 2, OY + y * DY]; };
const NB = []; for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, o = []; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < N && b < N) o.push(b * N + a); } NB.push(o); }
function connected(b, p) {
  const st = [], seen = new Uint8Array(N * N);
  for (let k = 0; k < N; k++) { const i = p === 1 ? k : k * N; if (b[i] === p) { st.push(i); seen[i] = 1; } }
  while (st.length) { const c = st.pop(), x = c % N, y = (c / N) | 0; if ((p === 1 && y === N - 1) || (p === 2 && x === N - 1)) return true; for (const n of NB[c]) if (!seen[n] && b[n] === p) { seen[n] = 1; st.push(n); } }
  return false;
}
function path(b, p) { // các ô trên đường thắng để tô sáng
  const prev = new Map(), st = []; for (let k = 0; k < N; k++) { const i = p === 1 ? k : k * N; if (b[i] === p) { st.push(i); prev.set(i, -1); } }
  while (st.length) { const c = st.shift(), x = c % N, y = (c / N) | 0; if ((p === 1 && y === N - 1) || (p === 2 && x === N - 1)) { const o = []; for (let q = c; q >= 0; q = prev.get(q)) o.push(q); return o; } for (const n of NB[c]) if (!prev.has(n) && b[n] === p) { prev.set(n, c); st.push(n); } }
  return [];
}
function hexPath(ctx, x, y, r) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = (TALL ? 0 : Math.PI / 6) + k * Math.PI / 3; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
boardGame({ loupe: R * 1.7, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, ai: { easy: [300, 500], hard: [1800, 12000] }, maxDepth: 90,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { ui_win = []; return { b: new Array(N * N).fill(0), p: 1, n: 0 }; },
  turn: (s) => s.p,
  moves(s) { const o = []; for (let i = 0; i < N * N; i++) if (!s.b[i]) o.push(i); return o; },
  play(s, m) { const b = s.b.slice(); b[m] = s.p; return { b, p: 3 - s.p, n: s.n + 1 }; },
  winner(s) { if (s.n < 2 * N - 1) return 0; const q = 3 - s.p; return connected(s.b, q) ? q : 0; },
  click(x, y) { let best = -1, bd = 1e9; for (let i = 0; i < N * N; i++) { const [px, py] = pos(i), d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = i; } } return bd < R ? best : null; },
  onMove(m, a, b, ui, P, by) { Hub.sound.tone(by === 1 ? 600 : 450, 0.05, 'triangle', 0.1); const [x, y] = pos(m); P.burst(x, y, a.p === 1 ? '#a99be0' : '#f6a6c5', 6, 70, 0); },
  onEnd(w, mode, s) { ui_win = path(s.b, w); if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 25) Hub.unlock('fast'); } },
  draw(ctx, s, ui, tg) {
    ctx.fillStyle = '#fbf8fd'; ctx.fillRect(0, 0, W, H);
    // viền màu hai phe
    const [ax, ay] = pos(0), [bx, by] = pos(N - 1), [cx, cy] = pos(N * (N - 1)), [dx, dy] = pos(N * N - 1);
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    if (TALL) { const e = DX / 2 + 6; ctx.lineWidth = 9;
      ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(ax - R * 0.5, ay - e + 2); ctx.lineTo(bx + R * 0.5, by - e - 2); ctx.moveTo(cx - R * 0.5, cy + e + 2); ctx.lineTo(dx + R * 0.5, dy + e - 2); ctx.stroke();
      ctx.strokeStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(ax - R - 5, ay - 6); ctx.lineTo(cx - R - 5, cy + 6); ctx.moveTo(bx + R + 5, by - 6); ctx.lineTo(dx + R + 5, dy + 6); ctx.stroke(); }
    else {
    ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(ax - 6, ay - R - 4); ctx.lineTo(bx + 6, by - R - 4); ctx.moveTo(cx - 6, cy + R + 4); ctx.lineTo(dx + 6, dy + R + 4); ctx.stroke();
    ctx.strokeStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(ax - R - 4, ay - 4); ctx.lineTo(cx - R - 4, cy + 4); ctx.moveTo(bx + R + 4, by - 4); ctx.lineTo(dx + R + 4, dy + 4); ctx.stroke(); }
    const win = new Set(ui_win);
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i), v = s.b[i];
      if (v) { const c = HC[v], pop = ui.last === i ? Math.min(1, 0.5 + ui.t * 4) : 1; hexPath(ctx, x, y + 1.6, R - 0.8); ctx.fillStyle = c[1]; ctx.fill(); hexPath(ctx, x, y, (R - 0.8) * pop); ctx.fillStyle = c[0]; ctx.fill(); hexPath(ctx, x - 0.6, y - 1.2, (R - 0.8) * 0.55 * pop); ctx.fillStyle = c[2]; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1; }
      else { hexPath(ctx, x, y, R - 0.8); ctx.fillStyle = ui.hover === i ? '#e2d9ff' : '#efe8fa'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); if (ui.hover === i) { hexPath(ctx, x, y, R * 0.45); ctx.fillStyle = 'rgba(123,104,200,.35)'; ctx.fill(); } }
      if (win.has(i)) { ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(tg * 6 + i)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, TALL ? 6 : 4.5, 0, 7); ctx.fill(); }
      if (ui.last === i) lastMark(ctx, x, y, R + 2, tg, '#fff'); }
    text(ctx, T('Tím: nối trên ↕ dưới   ·   Hồng: nối trái ↔ phải', 'Purple: top ↕ bottom   ·   Pink: left ↔ right'), W / 2, TALL ? 34 : 28, TALL ? 14 : 13, '#655e85', 'center', 800);
  },
  hoverAt(x, y) { for (let i = 0; i < N * N; i++) { const [px, py] = pos(i); if (Math.hypot(x - px, y - py) < R) return i; } return null; }
});
