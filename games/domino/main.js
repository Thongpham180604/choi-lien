// Đô-mi-nô – nối quân có số chấm khớp với một trong hai đầu dãy. Hết đường thì bốc thêm. Ai hết quân trước (hoặc ít chấm hơn khi tắc) thắng.
import { boardGame, Hub, T, text } from './board.js';
import { button, inRect } from './grid.js';
const W = 360, H = 580, TW = 34, TH = 17, HW = 30, HH = 58, HY = H - HH - 40;
const TILES = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);
const pips = (h) => h.reduce((s, t) => s + TILES[t][0] + TILES[t][1], 0);
function sides(s, t) { if (!s.chain.length) return [1]; const [a, b] = TILES[t], o = []; if (a === s.L || b === s.L) o.push(0); if (a === s.R || b === s.R) o.push(1); return o; }
function moves(s) { const o = []; s.hands[s.p - 1].forEach((t, i) => sides(s, t).forEach((sd) => o.push(['p', i, sd]))); if (!o.length) o.push(s.bone.length ? ['d'] : ['x']); return o; }
function play(s, m) { const n = { ...s, hands: [s.hands[0].slice(), s.hands[1].slice()], bone: s.bone.slice(), chain: s.chain.slice() }, h = n.hands[s.p - 1];
  if (m[0] === 'd') { h.push(n.bone.pop()); n.passes = 0; return n; }
  if (m[0] === 'x') { n.passes = s.passes + 1; n.p = 3 - s.p; n.n++; return n; }
  const t = h.splice(m[1], 1)[0], [a, b] = TILES[t];
  if (!s.chain.length) { n.chain = [[a, b]]; n.L = a; n.R = b; }
  else if (m[2] === 0) { const f = b === s.L ? [a, b] : [b, a]; n.chain.unshift(f); n.L = f[0]; }
  else { const f = a === s.R ? [a, b] : [b, a]; n.chain.push(f); n.R = f[1]; }
  n.passes = 0; n.p = 3 - s.p; n.n++; n.lastSide = m[2]; return n; }
function winner(s) { if (!s.hands[0].length) return 1; if (!s.hands[1].length) return 2; if (s.passes >= 2) { const a = pips(s.hands[0]), b = pips(s.hands[1]); return a < b ? 1 : b < a ? 2 : 3; } return 0; }
function aiMove(s, lv, cb) { const ms = moves(s); if (ms[0][0] !== 'p') return cb(ms[0]); const h = s.hands[s.p - 1];
  let best = ms[0], bv = -1e9; for (const m of ms) { const [a, b] = TILES[h[m[1]]]; let v = lv === 'hard' ? a + b + (a === b ? 3 : 0) : Math.random() * 10;
    if (lv === 'hard') { const n = play(s, m), mine = n.hands[s.p - 1]; v += mine.filter((t) => TILES[t].includes(n.L) || TILES[t].includes(n.R)).length * 2;
      // [w21] đếm bài: số chấm ở hai đầu mà đối thủ còn ít quân để nối (quân chưa thấy = không ở bàn, không trong tay mình) → càng ít càng dễ chặn
      const seen = new Set(mine.map((t) => TILES[t].join())); for (const [x, y] of n.chain) seen.add(Math.min(x, y) + ',' + Math.max(x, y)); const unseen = (k) => TILES.filter(([x, y]) => (x === k || y === k) && !seen.has(x + ',' + y)).length;
      const tier = Hub.get('lv', 1); if (tier >= 3) v -= (unseen(n.L) + (n.R !== n.L ? unseen(n.R) : 0)) * (0.6 + 0.12 * tier); }
    if (v > bv) { bv = v; best = m; } }
  cb(best); }
function tile(ctx, x, y, a, b, vert, o = {}) { const w = vert ? TH * (o.k || 1) : TW * (o.k || 1), h = vert ? TW * (o.k || 1) : TH * (o.k || 1);
  ctx.fillStyle = 'rgba(10,30,22,.35)'; ctx.beginPath(); ctx.roundRect(x + 1, y + 3, w, h, 5); ctx.fill(); ctx.fillStyle = o.back ? '#4d3f99' : o.dim ? '#bdb6cc' : '#d9cfb8'; ctx.beginPath(); ctx.roundRect(x, y + 1.5, w, h, 5); ctx.fill(); ctx.fillStyle = o.back ? '#7b68c8' : o.dim ? '#ece8f3' : '#fffdf8'; ctx.beginPath(); ctx.roundRect(x, y, w, h - 1, 5); ctx.fill(); if (!o.dim) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 1.5, w - 4, Math.min(5, h * 0.18), 3); ctx.fill(); } if (o.back) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 7, 3); ctx.stroke(); } if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 3; ctx.stroke(); } if (o.back) return;
  ctx.strokeStyle = '#c9bfe0'; ctx.lineWidth = 1; ctx.beginPath(); if (vert) { ctx.moveTo(x + 3, y + h / 2); ctx.lineTo(x + w - 3, y + h / 2); } else { ctx.moveTo(x + w / 2, y + 3); ctx.lineTo(x + w / 2, y + h - 3); } ctx.stroke();
  const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }, hs = (vert ? w : h) / 2;
  [a, b].forEach((v, k) => { const cx = vert ? x + w / 2 : x + w / 4 + k * w / 2, cy = vert ? y + h / 4 + k * h / 2 : y + h / 2; ctx.fillStyle = '#352d5c'; for (const [i, j] of P[v] || []) { ctx.beginPath(); ctx.arc(cx + i * hs * 0.5, cy + j * hs * 0.5, Math.max(1.3, hs * 0.13), 0, 7); ctx.fill(); } }); }
let FELT = null;
const handX = (n, i) => { const sp = Math.min(HW + 6, (W - 30 - HW) / Math.max(1, n - 1)); return W / 2 - (sp * (n - 1) + HW) / 2 + i * sp; };
const PER = 6, CY0 = 100;
boardGame({ loupe: 30, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove, canUndo: false, ai: { easy: [0, 0], hard: [0, 0] },
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { const d = [...Array(28).keys()].sort(() => Math.random() - 0.5); const hands = [d.splice(0, 7), d.splice(0, 7)]; return { hands, bone: d, chain: [], L: -1, R: -1, p: 1, n: 0, passes: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  score: (s) => [pips(s.hands[0]), pips(s.hands[1])],
  extra: (s) => (s.chain.length ? T('Hai đầu: ', 'Ends: ') + s.L + ' · ' + s.R : T('Đặt quân đầu tiên', 'Lead any tile')),
  click(x, y, s, ui) {
    if (ui.mode === 'duo' && !ui.net && ui.cover !== s.p) { ui.cover = s.p; ui.sel = null; return null; }
    if (ui.sel != null) { if (inRect(x, y, [20, HY - 66, 140, 40])) { const m = ['p', ui.sel, 0]; ui.sel = null; return m; } if (inRect(x, y, [W - 160, HY - 66, 140, 40])) { const m = ['p', ui.sel, 1]; ui.sel = null; return m; } }
    if (inRect(x, y, [W / 2 - 60, HY - 66, 120, 40])) { const ms = moves(s); if (ms[0][0] !== 'p') return ms[0]; }
    const h = s.hands[s.p - 1]; for (let i = h.length - 1; i >= 0; i--) if (inRect(x, y, [handX(h.length, i), HY, HW, HH])) { const sd = sides(s, h[i]); if (!sd.length) { ui.sel = null; return ['bad']; } if (sd.length === 1 || TILES[h[i]][0] === TILES[h[i]][1] && s.L === s.R) { ui.sel = null; return ['p', i, sd[0]]; } ui.sel = i; return null; }
    ui.sel = null; return null; },
  onMove(m, a, b, ui, P) { Hub.sound.tone(m[0] === 'p' ? 420 : 300, 0.06, 'triangle', 0.1); if (m[0] === 'p' && TILES[a.hands[a.p - 1][m[1]]][0] === TILES[a.hands[a.p - 1][m[1]]][1]) Hub.sound.tone(620, 0.05, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.hands[0].length) Hub.unlock('block'); } },
  draw(ctx, s, ui) {
    if (!FELT) { FELT = ctx.createRadialGradient(W / 2, H * 0.45, 30, W / 2, H * 0.45, H * 0.75); FELT.addColorStop(0, '#3a917a'); FELT.addColorStop(1, '#1f5e4b'); } ctx.fillStyle = FELT; ctx.fillRect(0, 0, W, H);
    const duo = ui.mode === 'duo', viewer = ui.net || (duo ? s.p : 1), other = 3 - viewer, hidden = duo && !ui.net && ui.cover !== s.p; // [w22] online: luôn chỉ thấy bài/quân của mình
    const oh = s.hands[other - 1]; oh.forEach((t, i) => tile(ctx, handX(oh.length, i) + 4, 26, 0, 0, true, { back: true, k: 0.75 }));
    text(ctx, (ui.net ? T('Đối thủ', 'Opponent') : duo ? T('Người ', 'Player ') + other : T('Máy', 'CPU')) + ' · ' + oh.length + T(' quân', ' tiles') + ' · ' + T('kho ', 'stock ') + s.bone.length, W / 2, 18, 11, '#fff', 'center', 800);
    // dãy quân: xếp kiểu rắn (hàng chẵn trái→phải, hàng lẻ phải→trái) để hai đầu khớp nhau liền mạch; quân đôi đặt ngang
    const n = s.chain.length, rows = Math.max(1, Math.ceil(n / PER)), CW = 44, CH = 22, GX = 3, k = CW / TW, x0 = (W - PER * (CW + GX) + GX) / 2, ry = Math.min(52, (HY - 96 - CY0) / Math.max(rows, 4)), y0 = CY0 + Math.max(0, (HY - 96 - CY0 - rows * ry) / 2);
    const slot = (i) => { const r = Math.floor(i / PER), c = i % PER, cc = r % 2 ? PER - 1 - c : c; return [x0 + cc * (CW + GX), y0 + r * ry, r % 2]; };
    for (let i = 0; i < n; i++) { const [x, y, rev] = slot(i), [a, b] = s.chain[i], dbl = a === b, lastL = i === 0 && ui.last && ui.last[2] === 0 && ui.last[0] === 'p', lastR = i === n - 1 && ui.last && ui.last[2] === 1 && ui.last[0] === 'p', ring = lastL || lastR ? '#f2c14e' : null;
      if (i % PER === PER - 1 && i < n - 1) { ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 3; ctx.beginPath(); const ex = rev ? x - 2 : x + CW + 2; ctx.moveTo(ex, y + CH / 2); ctx.quadraticCurveTo(ex + (rev ? -8 : 8), y + ry / 2 + CH / 2, ex, y + ry + CH / 2); ctx.stroke(); }
      if (dbl) tile(ctx, x + CW / 2 - CH / 2, y - (CW - CH) / 2, a, b, true, { k, ring }); else tile(ctx, x, y, rev ? b : a, rev ? a : b, false, { k, ring }); }
    if (n) { const end = (i, left) => { const [x, y, rev] = slot(i), goLeft = left ? !rev : rev, bx = goLeft ? x - 13 : x + CW + 13, by = y + CH / 2, v = left ? s.L : s.R; ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(bx, by, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#2f7a62'; ctx.font = '900 13px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(v), bx, by + 4.5); };
      end(0, true); end(n - 1, false);
      text(ctx, T('Đầu trái ', 'Left end ') + s.L + '   ·   ' + T('Đầu phải ', 'Right end ') + s.R, W / 2, CY0 - 18, 12.5, '#fff6b0', 'center', 900); }
    else text(ctx, T('Bàn trống – đặt quân bất kỳ để mở dãy', 'Empty table – lead any tile'), W / 2, (CY0 + HY - 96) / 2, 14, '#c9f2de', 'center', 800);
    const h = s.hands[viewer - 1], human = duo || s.p === 1, canPlay = moves(s)[0][0] === 'p';
    if (hidden) { ctx.fillStyle = 'rgba(30,60,50,.9)'; ctx.fillRect(0, HY - 80, W, H - HY + 80); text(ctx, T('Đưa máy cho Người ', 'Pass to Player ') + s.p, W / 2, HY - 10, 20, '#fff', 'center', 900); text(ctx, T('Chạm để xem quân của bạn', 'Tap to see your tiles'), W / 2, HY + 20, 13, '#c9f2de', 'center', 700); return; }
    h.forEach((t, i) => { const okT = sides(s, t).length > 0; tile(ctx, handX(h.length, i), HY - (okT && s.p === viewer && human ? 6 : 0), TILES[t][0], TILES[t][1], true, { k: 1.7, dim: s.p === viewer && !okT, ring: ui.sel === i ? '#f2c14e' : null }); });
    text(ctx, (duo && !ui.net ? T('Người ', 'Player ') + viewer : T('Quân của bạn', 'Your tiles')) + ' · ' + T('tổng chấm ', 'pips ') + pips(h), W / 2, H - 12, 11, '#fff', 'center', 800);
    if (ui.sel != null) { button(ctx, 20, HY - 66, 140, 40, T('◀ Đầu trái', '◀ Left end'), { bg: '#f2c14e', fg: '#352d5c' }); button(ctx, W - 160, HY - 66, 140, 40, T('Đầu phải ▶', 'Right end ▶'), { bg: '#f2c14e', fg: '#352d5c' }); }
    else if (human && s.p === viewer && !canPlay) button(ctx, W / 2 - 60, HY - 66, 120, 40, s.bone.length ? T('Bốc quân', 'Draw') : T('Bỏ lượt', 'Pass'), { bg: '#7b68c8' });
  }
});
