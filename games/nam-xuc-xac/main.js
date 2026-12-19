// Năm Xúc Xắc – mỗi lượt tung 5 xúc xắc tối đa 3 lần, giữ lại những con muốn giữ, rồi ghi vào một ô trong bảng 13 ô. Tổng điểm cao nhất thắng.
import { boardGame, Hub, T, text } from './board.js';
import { die, button, inRect } from './grid.js';
const W = 360, H = 590, TY = 64, RH = 25, CX1 = 220, CX2 = 300, DY = 470, ROLL = [110, 520, 140, 46];
const CATS = [['Mặt 1', 'Ones'], ['Mặt 2', 'Twos'], ['Mặt 3', 'Threes'], ['Mặt 4', 'Fours'], ['Mặt 5', 'Fives'], ['Mặt 6', 'Sixes'], ['Bộ ba', '3 of a kind'], ['Bộ bốn', '4 of a kind'], ['Cù lũ (3+2)', 'Full house'], ['Sảnh nhỏ (4)', 'Small straight'], ['Sảnh lớn (5)', 'Large straight'], ['Năm con', 'Five alike'], ['Tùy ý', 'Chance']];
function value(d, k) { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach((v) => c[v]++); const sum = d.reduce((a, b) => a + b, 0), mx = Math.max(...c);
  if (k < 6) return c[k + 1] * (k + 1);
  const has = (a) => a.every((v) => c[v]);
  switch (k) { case 6: return mx >= 3 ? sum : 0; case 7: return mx >= 4 ? sum : 0; case 8: return (c.includes(3) && c.includes(2)) || mx === 5 ? 25 : 0;
    case 9: return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 30 : 0; case 10: return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 40 : 0; case 11: return mx === 5 ? 50 : 0; default: return sum; } }
const upper = (sc) => sc.slice(0, 6).reduce((a, b) => a + (b || 0), 0), total = (sc) => sc.reduce((a, b) => a + (b || 0), 0) + (upper(sc) >= 63 ? 35 : 0);
const roll = () => 1 + Math.floor(Math.random() * 6);
function play(s, m) { const n = { ...s, d: s.d.slice(), held: s.held.slice(), sc: [s.sc[0].slice(), s.sc[1].slice()] };
  if (m[0] === 't') n.held[m[1]] = !n.held[m[1]];
  else if (m[0] === 'r') { for (let i = 0; i < 5; i++) if (!n.held[i] || !s.rolls) n.d[i] = roll(); n.rolls++; if (!s.rolls) n.held = [false, false, false, false, false]; }
  else { n.sc[s.p - 1][m[1]] = value(s.d, m[1]); n.lastCat = [s.p, m[1]]; n.rolls = 0; n.held = [false, false, false, false, false]; n.p = 3 - s.p; n.n = s.n + 1; }
  return n; }
function moves(s) { const o = []; if (s.rolls < 3) o.push(['r']); if (s.rolls > 0 && s.rolls < 3) for (let i = 0; i < 5; i++) o.push(['t', i]); if (s.rolls > 0) s.sc[s.p - 1].forEach((v, k) => { if (v == null) o.push(['s', k]); }); return o; }
// AI: chọn ô theo giá trị trừ "giá kỳ vọng" của ô; khi tung chọn cách giữ tốt nhất bằng mô phỏng
const EXP = [1.9, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 18.9, 15.5, 11.5, 22];
function bestCat(sc, d, lv) { let best = -1, bv = -1e9; sc.forEach((v, k) => { if (v != null) return; let val = value(d, k) - (lv === 'hard' ? EXP[k] * 0.9 : 0); if (k < 6 && lv === 'hard') { const need = (k + 1) * 3; if (value(d, k) >= need) val += 6; } if (k === 11 && value(d, k)) val += 50; if (val > bv) { bv = val; best = k; } }); return [best, bv]; }
let plan = null;
function aiMove(s, lv, cb) {
  const sc = s.sc[s.p - 1]; if (!s.rolls) return cb(['r']);
  const key = s.d.join('') + s.rolls + s.n;
  if (s.rolls < 3 && (!plan || plan.key !== key)) {
    let bm = 31, bv = bestCat(sc, s.d, lv)[1] + (lv === 'hard' ? 0 : Math.random() * 4); 
    for (let mask = 0; mask < 31; mask++) { let tot = 0; const N = lv === 'hard' ? 90 : 25; for (let it = 0; it < N; it++) { let d = s.d.slice(); d = d.map((v, i) => (mask >> i & 1 ? v : roll())); tot += bestCat(sc, d, lv)[1]; } const ev = tot / N; if (ev > bv) { bv = ev; bm = mask; } }
    plan = { key, mask: bm };
  }
  if (s.rolls < 3 && plan.mask !== 31) { for (let i = 0; i < 5; i++) if (!!(plan.mask >> i & 1) !== s.held[i]) return cb(['t', i]); return cb(['r']); }
  plan = null; cb(['s', bestCat(sc, s.d, lv)[0]]);
}
boardGame({
  W, H, aiMove, canUndo: false,
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { plan = null; return { d: [1, 2, 3, 4, 5], held: [false, false, false, false, false], rolls: 0, p: 1, n: 0, sc: [new Array(13).fill(null), new Array(13).fill(null)], lastCat: null }; },
  turn: (s) => s.p, moves, play,
  winner(s) { if (s.n < 26) return 0; const a = total(s.sc[0]), b = total(s.sc[1]); return a > b ? 1 : b > a ? 2 : 3; },
  score: (s) => [total(s.sc[0]), total(s.sc[1])],
  extra: (s) => T('Lượt tung ', 'Roll ') + s.rolls + '/3',
  click(x, y, s) { if (inRect(x, y, ROLL)) return ['r']; for (let i = 0; i < 5; i++) if (Math.abs(x - (48 + i * 66)) < 28 && Math.abs(y - DY) < 28) return ['t', i];
    const k = Math.floor((y - TY - RH) / RH); if (k >= 0 && k < 13 && x > 10 && x < W - 10) return ['s', k]; return null; },
  key(c, s, ui, go) { if (c === 'Space' || c === 'KeyR') go(['r']); const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(c); if (i >= 0) go(['t', i]); },
  onMove(m, a, b, ui, P, by) { if (m[0] === 'r') { ui.roll = 0.4; Hub.sound.tone(300, 0.05, 'triangle', 0.08); } else if (m[0] === 't') Hub.sound.tone(600, 0.03, 'sine', 0.06); else { const v = b.sc[by - 1][m[1]]; Hub.sound.play(v ? 'bonus' : 'click'); P.text(by === 1 ? CX1 : CX2, TY + RH * (m[1] + 1) + 17, v ? '+' + v : '0', v ? '#3fb47a' : '#e8536f'); if (m[1] === 11 && v && (ui.mode === 'duo' || by === 1)) Hub.unlock('five'); } },
  onEnd(w, mode, s) { if (upper(s.sc[0]) >= 63 && mode !== 'duo') Hub.unlock('bonus'); if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (total(s.sc[0]) >= 250) Hub.unlock('s250'); } },
  tick(dt, s, ui) { if (ui.roll > 0) ui.roll -= dt; },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#f6f2fc'; ctx.fillRect(0, 0, W, H);
    const nm = (p) => (ui.mode === 'duo' ? 'P' + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU'));
    for (const p of [1, 2]) { const x = p === 1 ? CX1 : CX2; ctx.fillStyle = s.p === p ? (p === 1 ? '#ece6ff' : '#ffe1ea') : 'transparent'; ctx.fillRect(x - 36, TY - 4, 72, RH * 15 + 4); text(ctx, nm(p), x, TY + 16, 13, p === 1 ? '#7b68c8' : '#e8536f', 'center', 900); text(ctx, String(total(s.sc[p - 1])), x, 36, 24, p === 1 ? '#7b68c8' : '#e8536f', 'center', 900); }
    text(ctx, T('Tổng', 'Total'), 30, 36, 14, '#655e85', 'left', 800);
    const human = ui.mode === 'duo' || s.p === 1;
    CATS.forEach(([vi, en], k) => { const y = TY + RH * (k + 1); ctx.fillStyle = k % 2 ? '#fff' : '#fbf9fe'; ctx.fillRect(10, y, CX1 - 46, RH); if (k === 6) { ctx.fillStyle = '#d8cdef'; ctx.fillRect(10, y - 1, W - 20, 2); }
      text(ctx, T(vi, en), 16, y + 17, 12.5, '#352d5c', 'left', 700);
      for (const p of [1, 2]) { const v = s.sc[p - 1][k], x = p === 1 ? CX1 : CX2; if (v != null) text(ctx, String(v), x, y + 17, 13, '#352d5c', 'center', 900); else if (p === s.p && s.rolls > 0 && human) { const pv = value(s.d, k); text(ctx, String(pv), x, y + 17, 13, pv ? '#3fb47a' : '#c9bfe0', 'center', 700); } }
      if (s.lastCat && s.lastCat[1] === k && ui.t < 1.2) { ctx.strokeStyle = 'rgba(242,193,78,' + (1 - ui.t / 1.2) + ')'; ctx.lineWidth = 2; ctx.strokeRect((s.lastCat[0] === 1 ? CX1 : CX2) - 30, y + 2, 60, RH - 4); } });
    const yb = TY + RH * 14; text(ctx, T('Thưởng (mặt 1–6 ≥ 63)', 'Bonus (1–6 ≥ 63)'), 16, yb + 17, 11.5, '#655e85', 'left', 700);
    for (const p of [1, 2]) text(ctx, upper(s.sc[p - 1]) >= 63 ? '+35' : upper(s.sc[p - 1]) + '/63', p === 1 ? CX1 : CX2, yb + 17, 11.5, upper(s.sc[p - 1]) >= 63 ? '#3fb47a' : '#9a92b8', 'center', 800);
    const rolling = ui.roll > 0;
    for (let i = 0; i < 5; i++) { const v = rolling && !s.held[i] ? 1 + Math.floor((t * 18 + i * 2) % 6) : s.d[i]; die(ctx, 48 + i * 66, DY - (s.held[i] ? 6 : 0), 50, s.rolls ? v : v, { ring: s.held[i] ? '#f2c14e' : null, rot: rolling && !s.held[i] ? Math.sin(t * 25 + i) * 0.3 : 0, bg: s.rolls ? '#fff' : '#efeaf8' }); if (s.held[i]) text(ctx, T('giữ', 'held'), 48 + i * 66, DY + 38, 10, '#c9a227', 'center', 900); }
    button(ctx, ...ROLL, s.rolls >= 3 ? T('Chọn một ô', 'Pick a box') : T('Tung ', 'Roll ') + (3 - s.rolls), { disabled: !human || s.rolls >= 3, icon: s.rolls >= 3 ? null : 'die' });
    if (human && s.rolls > 0) text(ctx, T('Chạm xúc xắc để giữ · chạm dòng để ghi điểm', 'Tap dice to hold · tap a row to score'), W / 2, H - 6, 11, '#655e85', 'center', 700);
  }
});
