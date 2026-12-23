// Nối Ô Vuông – lần lượt kẻ một cạnh giữa hai chấm. Ai khép kín ô vuông thì chiếm ô đó và được kẻ tiếp. Nhiều ô hơn thì thắng.
import { boardGame, Hub, T, text } from './board.js';
import { icon } from './kit.js';
const B = 5, D = B + 1, NH = D * B, NL = NH * 2, W = 360, H = 400, G = 60, OX = 30, OY = 70;
// cạnh ngang h: id = y*B + x (y 0..B, x 0..B-1); cạnh dọc v: id = NH + y*D + x (y 0..B-1, x 0..B)
const sides = (bx, by) => [by * B + bx, (by + 1) * B + bx, NH + by * D + bx, NH + by * D + bx + 1];
const BOX_OF = []; for (let l = 0; l < NL; l++) BOX_OF.push([]);
for (let by = 0; by < B; by++) for (let bx = 0; bx < B; bx++) for (const l of sides(bx, by)) BOX_OF[l].push(by * B + bx);
const filled = (s, box) => sides(box % B, (box / B) | 0).filter((l) => s.l[l]).length;
function play(s, m) {
  const l = s.l.slice(), own = s.own.slice(); l[m] = s.p; let got = 0;
  for (const bx of BOX_OF[m]) if (!own[bx] && sides(bx % B, (bx / B) | 0).every((q) => l[q])) { own[bx] = s.p; got++; }
  return { l, own, p: got ? s.p : 3 - s.p, n: s.n + 1 };
}
const moves = (s) => { const o = []; for (let i = 0; i < NL; i++) if (!s.l[i]) o.push(i); return o; };
const completes = (s, m) => BOX_OF[m].some((bx) => !s.own[bx] && filled(s, bx) === 3);
const safe = (s, m) => BOX_OF[m].every((bx) => filled(s, bx) < 2);
function giveaway(s, m) { // số ô đối thủ ăn được ngay sau nước m
  let t = play(s, m), n = 0; const me = s.p; if (t.p === me) return 0;
  for (let k = 0; k < 40; k++) { const c = moves(t).find((q) => completes(t, q)); if (c == null) break; const before = t.own.filter((v) => v === 3 - me).length; t = play(t, c); n += t.own.filter((v) => v === 3 - me).length - before; }
  return n;
}
boardGame({ loupe: 30, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init: () => ({ l: new Array(NL).fill(0), own: new Array(B * B).fill(0), p: 1, n: 0 }),
  turn: (s) => s.p, moves, play,
  winner(s) { if (s.own.some((v) => !v)) return 0; const a = s.own.filter((v) => v === 1).length, b = B * B - a; return a > b ? 1 : 2; },
  score: (s) => [s.own.filter((v) => v === 1).length, s.own.filter((v) => v === 2).length],
  aiMove(s, lv, cb) {
    const ms = moves(s), take = ms.filter((m) => completes(s, m)), sf = ms.filter((m) => safe(s, m) && !completes(s, m)), r = (a) => a[Math.floor(Math.random() * a.length)];
    if (take.length && (lv === 'hard' || Math.random() < 0.85)) return cb(r(take));
    if (sf.length && (lv === 'hard' || Math.random() < 0.7)) return cb(r(sf));
    if (lv === 'easy') return cb(r(ms));
    let best = ms[0], bv = 1e9; for (const m of ms) { const v = giveaway(s, m) + Math.random() * 0.1; if (v < bv) { bv = v; best = m; } } cb(best);
  },
  click(x, y) {
    let best = null, bd = 16;
    for (let yy = 0; yy <= B; yy++) for (let xx = 0; xx < B; xx++) { const d = Math.abs(y - (OY + yy * G)) + (x < OX + xx * G ? OX + xx * G - x : x > OX + (xx + 1) * G ? x - OX - (xx + 1) * G : 0); if (d < bd) { bd = d; best = yy * B + xx; } }
    for (let yy = 0; yy < B; yy++) for (let xx = 0; xx <= B; xx++) { const d = Math.abs(x - (OX + xx * G)) + (y < OY + yy * G ? OY + yy * G - y : y > OY + (yy + 1) * G ? y - OY - (yy + 1) * G : 0); if (d < bd) { bd = d; best = NH + yy * D + xx; } }
    return best;
  },
  hoverAt(x, y) { return this.click(x, y); },
  onMove(m, a, b, ui, P, by) { const got = b.own.filter(Boolean).length - a.own.filter(Boolean).length; if (got) { Hub.sound.tone(760, 0.1, 'triangle', 0.14); for (let i = 0; i < B * B; i++) if (b.own[i] && !a.own[i]) P.burst(OX + (i % B) * G + G / 2, OY + ((i / B) | 0) * G + G / 2, b.own[i] === 1 ? '#7b68c8' : '#e8536f', 10, 90, 0); if (by === 1 && got >= 2) Hub.unlock('double'); } else Hub.sound.tone(520, 0.04, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.own.filter((v) => v === 1).length >= 18) Hub.unlock('big'); } },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(123,104,200,.05)'; ctx.beginPath(); ctx.roundRect(OX - 14, OY - 14, B * G + 28, B * G + 28, 18); ctx.fill();
    for (let i = 0; i < B * B; i++) { const bx = OX + (i % B) * G, by = OY + ((i / B) | 0) * G;
      if (s.own[i]) { const p1 = s.own[i] === 1; ctx.fillStyle = p1 ? 'rgba(123,104,200,.30)' : 'rgba(232,83,111,.26)'; ctx.beginPath(); ctx.roundRect(bx + 5, by + 5, G - 10, G - 10, 8); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.roundRect(bx + 8, by + 8, G - 16, (G - 16) * 0.35, 5); ctx.fill(); icon(ctx, p1 ? 'star' : 'heart', bx + G / 2, by + G / 2, Math.min(14, G * 0.24), { c: p1 ? '#7b68c8' : '#e8536f', line: 'rgba(53,45,92,.25)' }); }
      else if (filled(s, i) === 3) { ctx.fillStyle = 'rgba(242,193,78,' + (0.12 + 0.08 * Math.sin(ui.t * 4 || 0)) + ')'; ctx.beginPath(); ctx.roundRect(bx + 5, by + 5, G - 10, G - 10, 8); ctx.fill(); } }
    const seg = (l) => (l < NH ? [OX + (l % B) * G, OY + ((l / B) | 0) * G, OX + (l % B + 1) * G, OY + ((l / B) | 0) * G] : [OX + ((l - NH) % D) * G, OY + (((l - NH) / D) | 0) * G, OX + ((l - NH) % D) * G, OY + ((((l - NH) / D) | 0) + 1) * G]);
    ctx.lineCap = 'round';
    for (let l = 0; l < NL; l++) { const [a, b, c, d] = seg(l); const v = s.l[l];
      ctx.strokeStyle = v === 1 ? '#7b68c8' : v === 2 ? '#e8536f' : ui.hover === l ? 'rgba(108,88,191,.35)' : '#ece6f5'; ctx.lineWidth = v ? 7 : 5; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
      if (ui.last === l) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); } }
    ctx.fillStyle = '#352d5c'; ctx.beginPath(); for (let y = 0; y <= B; y++) for (let x = 0; x <= B; x++) { ctx.moveTo(OX + x * G + 5.5, OY + y * G); ctx.arc(OX + x * G, OY + y * G, 5.5, 0, 7); } ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); for (let y = 0; y <= B; y++) for (let x = 0; x <= B; x++) { ctx.moveTo(OX + x * G - 0.5, OY + y * G - 2); ctx.arc(OX + x * G - 1.5, OY + y * G - 2, 1.6, 0, 7); } ctx.fill();
    const a = s.own.filter((v) => v === 1).length, b = s.own.filter((v) => v === 2).length;
    icon(ctx, 'star', W / 2 - 64, 29, 11, { c: '#7b68c8', line: 'rgba(53,45,92,.25)' }); text(ctx, a + '   –   ' + b, W / 2, 36, 22, '#352d5c', 'center', 900); icon(ctx, 'heart', W / 2 + 64, 29, 11);
  }
});
