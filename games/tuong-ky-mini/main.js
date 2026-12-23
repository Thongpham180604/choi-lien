// Tướng Kỳ Mini – cờ tướng kiểu Nhật thu nhỏ 5×5: quân bị ăn đổi phe và được thả lại xuống bàn, vào hàng cuối thì phong cấp. Chiếu bí vua đối thủ để thắng.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, ring, board } from './grid.js';
let BG = null; // nền chuyển sắc dựng một lần
const N = 5, CS = 58, W = 360, OX = (W - N * CS) / 2, OY = 92, H = OY + N * CS + 112; // chừa một dòng dưới khay quân để chữ gợi ý không đè lên nhau
// loại quân: 1 Vua, 2 Kim, 3 Ngân, 4 Tượng, 5 Xe, 6 Tốt, 7 Ngân+, 8 Tượng+ (Long Mã), 9 Xe+ (Long Vương), 10 Tốt+
const NM = [0, ['Vua', 'King'], ['Kim', 'Gold'], ['Ngân', 'Silver'], ['Tượng', 'Bishop'], ['Xe', 'Rook'], ['Tốt', 'Pawn'], ['Ngân', 'Silver'], ['Tượng', 'Bishop'], ['Xe', 'Rook'], ['Tốt', 'Pawn']];
const VAL = [0, 0, 6, 5, 8, 10, 1, 6, 11, 13, 6], HANDV = [0, 0, 7, 6, 9, 11, 1.4];
const PROM = { 3: 7, 4: 8, 5: 9, 6: 10 }, BASE = { 7: 3, 8: 4, 9: 5, 10: 6 };
const GOLD = [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1]], KING = [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]];
const STEP = { 1: KING, 2: GOLD, 3: [[0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]], 6: [[0, 1]], 7: GOLD, 10: GOLD, 8: [[0, 1], [1, 0], [-1, 0], [0, -1]], 9: [[1, 1], [-1, 1], [1, -1], [-1, -1]] };
const SLIDE = { 4: [[1, 1], [-1, 1], [1, -1], [-1, -1]], 5: [[0, 1], [1, 0], [-1, 0], [0, -1]], 8: [[1, 1], [-1, 1], [1, -1], [-1, -1]], 9: [[0, 1], [1, 0], [-1, 0], [0, -1]] };
const own = (v) => v >> 4, typ = (v) => v & 15;
const zone = (p, y) => (p === 1 ? y === 0 : y === N - 1);
function pseudo(b, h, p) {
  const o = [], fw = p === 1 ? -1 : 1;
  for (let i = 0; i < 25; i++) { const v = b[i]; if (own(v) !== p) continue; const t = typ(v), x = i % N, y = (i / N) | 0;
    const add = (j) => o.push([i, j]);
    for (const [dx, f] of STEP[t] || []) { const a = x + dx, c = y + f * fw; if (a < 0 || c < 0 || a >= N || c >= N) continue; const j = c * N + a; if (own(b[j]) !== p) add(j); }
    for (const [dx, f] of SLIDE[t] || []) { let a = x + dx, c = y + f * fw; while (a >= 0 && c >= 0 && a < N && c < N) { const j = c * N + a; if (own(b[j]) === p) break; add(j); if (b[j]) break; a += dx; c += f * fw; } } }
  const hd = h[p - 1];
  for (let t = 2; t <= 6; t++) if (hd[t]) for (let j = 0; j < 25; j++) { if (b[j]) continue; const x = j % N, y = (j / N) | 0;
    if (t === 6) { if (zone(p, y)) continue; let two = false; for (let yy = 0; yy < N; yy++) if (b[yy * N + x] === p * 16 + 6) two = true; if (two) continue; }
    o.push([100 + t, j]); }
  return o;
}
function apply(s, [a, c]) {
  const b = s.b.slice(), h = [s.h[0].slice(), s.h[1].slice()], p = s.p; let cap = 0, prom = false;
  if (a >= 100) { b[c] = p * 16 + (a - 100); h[p - 1][a - 100]--; }
  else { if (b[c]) { cap = typ(b[c]); h[p - 1][BASE[cap] || cap]++; } let t = typ(b[a]); if (PROM[t] && (zone(p, (a / N) | 0) || zone(p, (c / N) | 0))) { t = PROM[t]; prom = true; } b[c] = p * 16 + t; b[a] = 0; }
  return { b, h, p: 3 - p, n: s.n + 1, w: 0, cap, prom };
}
function attacked(b, sq, by) { const h = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]]; return pseudo(b, h, by).some((m) => m[0] < 100 && m[1] === sq); }
const kingSq = (b, p) => b.indexOf(p * 16 + 1);
const inCheck = (s, p) => attacked(s.b, kingSq(s.b, p), 3 - p);
function legal(s) { const o = []; for (const m of pseudo(s.b, s.h, s.p)) { const n = apply(s, m); if (attacked(n.b, kingSq(n.b, s.p), n.p)) continue; if (m[0] === 106) { if (inCheck(n, n.p) && !legalAny(n)) continue; } o.push(m); } return o; }
function legalAny(s) { for (const m of pseudo(s.b, s.h, s.p)) { const n = apply(s, m); if (!attacked(n.b, kingSq(n.b, s.p), n.p)) return true; } return false; }
let cacheS = null, cacheM = null;
function moves(s) { if (s.w) return []; if (cacheS === s) return cacheM; cacheS = s; cacheM = legal(s); return cacheM; }
function play(s, m) { const n = apply(s, m); if (!legalAny(n)) n.w = s.p; else if (n.n >= 240) n.w = 3; n.chk = !n.w && inCheck(n, n.p); return n; }
const winner = (s) => s.w || 0;
function evalS(b, h, p) { let v = 0; for (let i = 0; i < 25; i++) if (b[i]) { const t = typ(b[i]), y = (i / N) | 0; let k = VAL[t]; if (t === 6) k += (own(b[i]) === 1 ? 4 - y : y) * 0.15; v += own(b[i]) === p ? k : -k; } for (let t = 2; t <= 6; t++) v += (h[p - 1][t] - h[2 - p][t]) * HANDV[t]; return v; }
function search(st, d, al, be, end) {
  const ps = pseudo(st.b, st.h, st.p), ok = kingSq(st.b, 3 - st.p);
  for (const m of ps) if (m[1] === ok && m[0] < 100) return 1000 + d;
  if (d === 0) return evalS(st.b, st.h, st.p);
  if (performance.now() > end) throw 0;
  ps.sort((x, y) => (st.b[y[1]] ? VAL[typ(st.b[y[1]])] : 0) - (st.b[x[1]] ? VAL[typ(st.b[x[1]])] : 0));
  let best = -1e9; for (const m of ps) { const v = -search(apply(st, m), d - 1, -be, -al, end); if (v > best) best = v; if (v > al) al = v; if (al >= be) break; } return best;
}
function aiMove(s, lv, cb) {
  const ms = legal(s); if (!ms.length) return cb(null); const hard = lv === 'hard', end = performance.now() + (hard ? 900 : 200), maxD = hard ? 6 : 2; let best = ms[0];
  for (let d = 1; d <= maxD; d++) { try { let bv = -1e9, bm = ms[0]; const ord = [best, ...ms.filter((m) => m !== best)]; for (const m of ord) { const v = -search(apply(s, m), d - 1, -1e9, -bv, end) + (hard ? 0 : Math.random() * 2.2); if (v > bv) { bv = v; bm = m; } } best = bm; if (bv > 900) break; } catch (e) { break; } }
  cb(best);
}
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
const TRAY = (p) => ({ y: p === 1 ? OY + N * CS + 18 : OY - 64, x0: (W - 5 * 52) / 2 });
function drawPiece(ctx, x, y, v, r, ghost) {
  const p = own(v), t = typ(v), dir = p === 1 ? -1 : 1, pro = t >= 7;
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = ghost ? 0.45 : 1;
  ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.ellipse(0, r * 0.5, r * 0.8, r * 0.3, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, dir * r); ctx.lineTo(r * 0.68, dir * r * 0.55); ctx.lineTo(r * 0.82, -dir * r * 0.85); ctx.lineTo(-r * 0.82, -dir * r * 0.85); ctx.lineTo(-r * 0.68, dir * r * 0.55); ctx.closePath();
  ctx.fillStyle = t === 1 ? '#fbe7b0' : '#f6e6c8'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = p === 1 ? '#7b68c8' : '#e8536f'; ctx.stroke();
  ctx.fillStyle = pro ? '#d23c5a' : '#352d5c'; ctx.font = '900 ' + Math.round(r * (NM[t][0].length > 3 ? 0.42 : 0.5)) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(T(NM[t][0], NM[t][1]), 0, r * 0.12 + (p === 1 ? r * 0.08 : -r * 0.08));
  if (pro) { ctx.font = '900 ' + Math.round(r * 0.34) + 'px system-ui'; ctx.fillText('★', 0, (p === 1 ? r * 0.62 : -r * 0.45)); }
  ctx.restore();
}
boardGame({ loupe: 40, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím (dưới)', 'Purple (bottom)') : T('Hồng (trên)', 'Pink (top)')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init: () => { const b = new Array(25).fill(0); [1, 2, 3, 4, 5].forEach((t, x) => { b[20 + x] = 16 + t; b[4 - x] = 32 + t; }); b[15] = 16 + 6; b[9] = 32 + 6; return { b, h: [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], p: 1, n: 0, w: 0 }; },
  turn: (s) => s.p, moves, play, winner, same: (a, b) => a[0] === b[0] && a[1] === b[1],
  extra: (s) => (s.chk ? T('⚠️ Đang bị chiếu!', '⚠️ Check!') : ''),
  click(x, y, s, ui) {
    const ms = moves(s), p = s.p, tr = TRAY(p);
    if (y >= tr.y && y <= tr.y + 46) { const k = Math.floor((x - tr.x0) / 52); const t = 2 + k; if (k >= 0 && k < 5 && s.h[p - 1][t]) { ui.sel = ui.sel === 100 + t ? null : 100 + t; return null; } ui.sel = null; return null; }
    const c = cellAt(x, y, OX, OY, CS, N); if (c == null) { ui.sel = null; return null; }
    if (own(s.b[c]) === p) { ui.sel = ui.sel === c ? null : c; return null; }
    if (ui.sel == null) return null; const m = ms.find((q) => q[0] === ui.sel && q[1] === c); if (!m) { ui.sel = null; return null; } return m;
  },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, b.cap ? '#f2c14e' : by === 1 ? '#7b68c8' : '#e8536f', b.cap ? 16 : 6, b.cap ? 140 : 80, 0); if (b.prom) { P.burst(x, y, '#d23c5a', 14, 120, 0); Hub.sound.tone(880, 0.12, 'sine', 0.09); } Hub.sound.tone(b.cap ? 300 : m[0] >= 100 ? 620 : by === 1 ? 520 : 400, 0.07, b.cap ? 'square' : 'triangle', 0.08); if (b.chk) Hub.sound.tone(990, 0.1, 'square', 0.05); if (by === 1 && m[0] >= 100 && b.w === 1) ui.dropMate = true; },
  onEnd(w, mode, s, ui) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.h[0].reduce((a, v) => a + v, 0) >= 4) Hub.unlock('hoard'); } },
  draw(ctx, s, ui, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f1ebfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    for (const p of [1, 2]) { const tr = TRAY(p); text(ctx, p === 1 ? T('Quân trong tay bạn (Tím) – chạm để thả', 'Purple hand – tap to drop') : T('Quân trong tay Hồng', 'Pink hand'), W / 2, p === 1 ? tr.y + 62 : tr.y - 6, 10.5, p === 1 ? '#7b68c8' : '#e8536f', 'center', 800);
      ctx.fillStyle = p === 1 ? 'rgba(123,104,200,.08)' : 'rgba(232,83,111,.08)'; ctx.beginPath(); ctx.roundRect(tr.x0 - 6, tr.y - 2, 5 * 52 + 12, 50, 12); ctx.fill();
      for (let k = 0; k < 5; k++) { const ty = 2 + k, cnt = s.h[p - 1][ty], cx = tr.x0 + k * 52 + 26, cy = tr.y + 23; if (cnt) { drawPiece(ctx, cx, cy, p * 16 + ty, 19); if (cnt > 1) text(ctx, '×' + cnt, cx + 20, cy + 18, 11, '#352d5c', 'center', 900); if (ui.sel === 100 + ty && s.p === p) ring(ctx, cx, cy, 24); } else { ctx.fillStyle = 'rgba(53,45,92,.06)'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill(); } } }
    board(ctx, OX, OY, CS, N, N, '#f7ecd6', '#efdfc0');
    ctx.fillStyle = 'rgba(232,83,111,.07)'; ctx.fillRect(OX, OY, N * CS, CS); ctx.fillStyle = 'rgba(123,104,200,.08)'; ctx.fillRect(OX, OY + (N - 1) * CS, N * CS, CS);
    if (ui.last) for (const c of [ui.last[0], ui.last[1]]) if (c < 100) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.32)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    if (s.chk) { const k = kingSq(s.b, s.p); if (k >= 0) { const [x, y] = pos(k); ctx.fillStyle = 'rgba(232,83,111,' + (0.25 + Math.sin(t * 8) * 0.12) + ')'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); } }
    for (let i = 0; i < 25; i++) if (s.b[i]) { let [x, y] = pos(i); if (ui.last && ui.last[1] === i && typeof ui.last[0] === 'number' && ui.last[0] >= 0 && ui.last[0] < 25 && ui.t < 0.22) { const [fx, fy] = pos(ui.last[0]), k = 1 - Math.pow(1 - ui.t / 0.22, 3); x = fx + (x - fx) * k; y = fy + (y - fy) * k; } drawPiece(ctx, x, y, s.b[i], CS * 0.42); }
    const me = (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1) && !s.w;
    if (me && ui.sel != null) { if (ui.sel < 100) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.48); } for (const m of moves(s)) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ctx.fillStyle = s.b[m[1]] ? 'rgba(232,83,111,.55)' : 'rgba(123,104,200,.45)'; ctx.beginPath(); ctx.arc(a, b, s.b[m[1]] ? 9 : 7, 0, 7); ctx.fill(); } }
    if (s.n === 0 && me) text(ctx, T('Vào hàng cuối là phong cấp (chữ đỏ ★)', 'Reach the far row to promote (red ★)'), W / 2, H - 6, 10.5, '#655e85', 'center', 700);
  }
});
