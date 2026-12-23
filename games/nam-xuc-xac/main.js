// Năm Xúc Xắc – mỗi lượt tung 5 xúc xắc tối đa 3 lần, giữ lại những con muốn giữ, rồi ghi vào một ô trong bảng 13 ô. Tổng điểm cao nhất thắng.
import { boardGame, Hub, T, text } from './board.js';
import { die, button, inRect } from './grid.js';
// [w20 g1] hai bố cục: dọc (bảng điểm trên, khay xúc xắc dưới) và ngang (bảng điểm trái, khay phải) – chữ bảng điểm to hơn hẳn khi xoay ngang
const LAY = {
  tall: { W: 360, H: 616, TY: 62, RH: 25, SX: 10, SW: 340, LX: 20, CX1: 224, CX2: 300, DX: (i) => 52 + i * 64, DY: 496, DS: 50, ROLL: [104, 550, 140, 42], TOT: 34, TOTX: [224, 300], HY: 606, tray: [10, 450, 340, 162] },
  wide: { W: 720, H: 400, TY: 10, RH: 25, SX: 10, SW: 392, LX: 22, CX1: 286, CX2: 360, DX: (i) => 562 + (i - 2) * 54, DY: 196, DS: 44, ROLL: [492, 262, 140, 50], TOT: 64, TOTX: [508, 616], HY: 352, tray: [414, 10, 296, 380] } };
let L = LAY.tall, W = L.W, H = L.H;
const pickLay = () => { L = innerWidth > innerHeight * 1.12 ? LAY.wide : LAY.tall; W = L.W; H = L.H; return [W, H]; };
pickLay();
const CATS = [['Mặt 1', 'Ones'], ['Mặt 2', 'Twos'], ['Mặt 3', 'Threes'], ['Mặt 4', 'Fours'], ['Mặt 5', 'Fives'], ['Mặt 6', 'Sixes'], ['Bộ ba', '3 of a kind'], ['Bộ bốn', '4 of a kind'], ['Cù lũ (3+2)', 'Full house'], ['Sảnh nhỏ (4)', 'Small straight'], ['Sảnh lớn (5)', 'Large straight'], ['Năm con', 'Five alike'], ['Tùy ý', 'Chance']];
function value(d, k) { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach((v) => c[v]++); const sum = d.reduce((a, b) => a + b, 0), mx = Math.max(...c);
  if (k < 6) return c[k + 1] * (k + 1);
  const has = (a) => a.every((v) => c[v]);
  switch (k) { case 6: return mx >= 3 ? sum : 0; case 7: return mx >= 4 ? sum : 0; case 8: return (c.includes(3) && c.includes(2)) || mx === 5 ? 25 : 0;
    case 9: return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 30 : 0; case 10: return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 40 : 0; case 11: return mx === 5 ? 50 : 0; default: return sum; } }
const upper = (sc) => sc.slice(0, 6).reduce((a, b) => a + (b || 0), 0), total = (sc) => sc.reduce((a, b) => a + (b || 0), 0) + (upper(sc) >= 63 ? 35 : 0);
let bg = null, bgKey = '';
// lớp tĩnh (nền, khay nỉ, thẻ bảng điểm, tên ô) vẽ một lần cho mỗi bố cục/ngôn ngữ – mỗi khung hình chỉ dán lại
function staticLayer() {
  const k = W + 'x' + H + T('v', 'e') + (document.fonts ? document.fonts.status : ''); if (bg && bgKey === k) return bg; bgKey = k;
  const c = bg || document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); bg = c;
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#f4efff'); gr.addColorStop(1, '#e7defa'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // khay nỉ xanh có viền gỗ
  const [tx, ty, tw, th] = L.tray; g.fillStyle = 'rgba(40,20,10,.25)'; g.beginPath(); g.roundRect(tx + 1, ty + 4, tw, th, 22); g.fill();
  gr = g.createLinearGradient(0, ty, 0, ty + th); gr.addColorStop(0, '#b77b45'); gr.addColorStop(1, '#7a4a22'); g.fillStyle = gr; g.beginPath(); g.roundRect(tx, ty, tw, th, 22); g.fill();
  gr = g.createRadialGradient(tx + tw / 2, ty + th * 0.45, 10, tx + tw / 2, ty + th / 2, Math.max(tw, th) * 0.7); gr.addColorStop(0, '#2f9a6c'); gr.addColorStop(1, '#14583d'); g.fillStyle = gr; g.beginPath(); g.roundRect(tx + 8, ty + 8, tw - 16, th - 16, 16); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.setLineDash([4, 5]); g.lineWidth = 1.5; g.beginPath(); g.roundRect(tx + 15, ty + 15, tw - 30, th - 30, 12); g.stroke(); g.setLineDash([]);
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(tx + 10 + Math.random() * (tw - 20), ty + 10 + Math.random() * (th - 20), 1.5, 1.5); }
  // thẻ bảng điểm
  const { TY, RH, SX, SW, LX, CX1, CX2 } = L, sh = RH * 15 + 8;
  g.fillStyle = 'rgba(60,40,120,.12)'; g.beginPath(); g.roundRect(SX + 1, TY + 3, SW, sh, 16); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(SX, TY - 2, SW, sh, 16); g.fill();
  g.fillStyle = '#f3effb'; g.beginPath(); g.roundRect(SX, TY - 2, SW, RH + 2, [16, 16, 0, 0]); g.fill();
  CATS.forEach(([vi, en], k) => { const y = TY + RH * (k + 1); if (k % 2) { g.fillStyle = '#faf8fe'; g.fillRect(SX + 4, y, SW - 8, RH); }
    if (k === 6) { g.fillStyle = '#d8cdef'; g.fillRect(SX + 8, y - 1, SW - 16, 2); }
    g.font = '700 13px "Be Vietnam Pro",system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = '#352d5c'; g.fillText(T(vi, en), LX + 22, y + 17.5);
    // biểu tượng nhỏ: mặt xúc xắc cho 6 ô trên, huy hiệu cho ô dưới
    if (k < 6) die(g, LX + 8, y + RH / 2, 15, k + 1, {}); else { g.fillStyle = ['#8b74e6', '#6f5ad0', '#e2476a', '#3fb47a', '#2e9e66', '#f2a93b', '#9a92b8'][k - 6]; g.beginPath(); g.roundRect(LX + 1, y + 5, 14, RH - 10, 4); g.fill(); } });
  const yb = TY + RH * 14; g.fillStyle = '#fbf6e8'; g.fillRect(SX + 4, yb, SW - 8, RH + 4);
  g.font = '800 12px "Be Vietnam Pro",system-ui,sans-serif'; g.fillStyle = '#8a6a1e'; g.textAlign = 'left'; g.fillText(T('★ Thưởng +35 (mặt 1–6 ≥ 63)', '★ Bonus +35 (1–6 ≥ 63)'), LX, yb + 17);
  g.font = '900 12px "Be Vietnam Pro",system-ui,sans-serif'; g.fillStyle = '#9a92b8'; g.fillText(T('Ô', 'Box'), LX, TY + 17);
  if (L === LAY.tall) { g.font = '900 15px "Be Vietnam Pro",system-ui,sans-serif'; g.fillStyle = '#655e85'; g.fillText(T('Tổng điểm', 'Total'), 18, L.TOT + 4); }
  return c;
}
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
boardGame({ loupe: 25, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove, canUndo: false,
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { plan = null; return { d: [1, 2, 3, 4, 5], held: [false, false, false, false, false], rolls: 0, p: 1, n: 0, sc: [new Array(13).fill(null), new Array(13).fill(null)], lastCat: null }; },
  turn: (s) => s.p, moves, play,
  winner(s) { if (s.n < 26) return 0; const a = total(s.sc[0]), b = total(s.sc[1]); return a > b ? 1 : b > a ? 2 : 3; },
  score: (s) => [total(s.sc[0]), total(s.sc[1])],
  extra: (s) => T('Lượt tung ', 'Roll ') + s.rolls + '/3',
  dims: pickLay,
  hoverAt(x, y) { const k = Math.floor((y - L.TY - L.RH) / L.RH); return k >= 0 && k < 13 && x > L.SX && x < L.SX + L.SW ? k : null; },
  click(x, y, s) { if (inRect(x, y, L.ROLL)) return ['r']; for (let i = 0; i < 5; i++) if (Math.abs(x - L.DX(i)) < L.DS * 0.6 && Math.abs(y - L.DY) < L.DS * 0.62) return ['t', i];
    const k = Math.floor((y - L.TY - L.RH) / L.RH); if (k >= 0 && k < 13 && x > L.SX && x < L.SX + L.SW) return ['s', k]; return null; },
  key(c, s, ui, go) { if (c === 'Space' || c === 'KeyR') go(['r']); const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(c); if (i >= 0) go(['t', i]); },
  onMove(m, a, b, ui, P, by) { if (m[0] === 'r') { ui.roll = 0.4; Hub.sound.tone(300, 0.05, 'triangle', 0.08); } else if (m[0] === 't') Hub.sound.tone(600, 0.03, 'sine', 0.06); else { const v = b.sc[by - 1][m[1]]; Hub.sound.play(v ? 'bonus' : 'click'); P.text(by === 1 ? L.CX1 : L.CX2, L.TY + L.RH * (m[1] + 1) + 17, v ? '+' + v : '0', v ? '#3fb47a' : '#e8536f'); if (m[1] === 11 && v && (ui.mode === 'duo' || by === 1)) Hub.unlock('five'); } },
  onEnd(w, mode, s) { if (upper(s.sc[0]) >= 63 && mode !== 'duo') Hub.unlock('bonus'); if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (total(s.sc[0]) >= 250) Hub.unlock('s250'); } },
  tick(dt, s, ui) { if (ui.roll > 0) ui.roll -= dt; },
  draw(ctx, s, ui, t) {
    const { TY, RH, CX1, CX2, SX, SW, LX } = L, cx = (p) => (p === 1 ? CX1 : CX2), PC = ['#6f5ad0', '#e2476a'];
    ctx.drawImage(staticLayer(), 0, 0, W, H);
    const nm = (p) => (ui.net ? (p === ui.net ? T('Bạn', 'You') : T('Đối thủ', 'Rival')) : ui.mode === 'duo' ? 'P' + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU'));
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    // cột người đang đi sáng lên
    { const x = cx(s.p) - 34; const g = ctx.createLinearGradient(0, TY, 0, TY + RH * 15); g.addColorStop(0, s.p === 1 ? 'rgba(123,104,200,.22)' : 'rgba(232,83,111,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, TY + 2, 68, RH * 15 - 4, 10); ctx.fill(); }
    for (const p of [1, 2]) text(ctx, nm(p), cx(p), TY + 17, 13.5, PC[p - 1], 'center', 900);
    // tổng điểm: hai thẻ điểm
    for (const p of [1, 2]) { const x = L === LAY.wide ? L.TOTX[p - 1] : cx(p), y = L.TOT, on = s.p === p; const w = L === LAY.wide ? 96 : 64, h = L === LAY.wide ? 58 : 40;
      ctx.fillStyle = on ? PC[p - 1] : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2 - 4, w, h, 14); ctx.fill();
      if (L === LAY.wide) text(ctx, nm(p), x, y - 12, 12, on ? 'rgba(255,255,255,.85)' : '#8a83a8', 'center', 800);
      text(ctx, String(total(s.sc[p - 1])), x, y + (L === LAY.wide ? 16 : 6), L === LAY.wide ? 26 : 22, on ? '#fff' : PC[p - 1], 'center', 900); }
    CATS.forEach((c, k) => { const y = TY + RH * (k + 1);
      for (const p of [1, 2]) { const v = s.sc[p - 1][k], x = cx(p);
        if (v != null) { if (v) { ctx.fillStyle = p === 1 ? 'rgba(123,104,200,.13)' : 'rgba(232,83,111,.12)'; ctx.beginPath(); ctx.roundRect(x - 24, y + 3, 48, RH - 6, 8); ctx.fill(); } text(ctx, String(v), x, y + 17.5, 14, v ? '#2b2350' : '#b9b0d3', 'center', 900); }
        else if (p === s.p && s.rolls > 0 && human) { const pv = value(s.d, k); ctx.strokeStyle = pv ? 'rgba(63,180,122,.55)' : 'rgba(201,191,224,.8)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - 24, y + 3, 48, RH - 6, 8); ctx.stroke(); ctx.setLineDash([]); text(ctx, String(pv), x, y + 17.5, 14, pv ? '#2e9e66' : '#c9bfe0', 'center', 800); } }
      if (ui.hover === k && human && s.rolls > 0 && s.sc[s.p - 1][k] == null) { ctx.fillStyle = 'rgba(242,193,78,.18)'; ctx.fillRect(SX + 4, y, SW - 8, RH); }
      if (s.lastCat && s.lastCat[1] === k && ui.t < 1.2) { ctx.strokeStyle = 'rgba(242,193,78,' + (1 - ui.t / 1.2) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(cx(s.lastCat[0]) - 28, y + 1, 56, RH - 2, 9); ctx.stroke(); } });
    const yb = TY + RH * 14;
    for (const p of [1, 2]) { const u = upper(s.sc[p - 1]), ok = u >= 63, x = cx(p); text(ctx, ok ? '+35' : u + '/63', x, yb + 12, 12, ok ? '#2e9e66' : '#8a83a8', 'center', 800);
      ctx.fillStyle = '#e6e0f3'; ctx.beginPath(); ctx.roundRect(x - 24, yb + 17, 48, 4, 2); ctx.fill(); ctx.fillStyle = ok ? '#3fb47a' : PC[p - 1]; ctx.beginPath(); ctx.roundRect(x - 24, yb + 17, 48 * Math.min(1, u / 63), 4, 2); ctx.fill(); }
    const rolling = ui.roll > 0;
    for (let i = 0; i < 5; i++) { const v = rolling && !s.held[i] ? 1 + Math.floor((t * 18 + i * 2) % 6) : s.d[i], x = L.DX(i), hop = rolling && !s.held[i] ? -Math.abs(Math.sin(t * 22 + i * 1.3)) * 10 : 0, y = L.DY - (s.held[i] ? 7 : 0) + hop;
      ctx.fillStyle = 'rgba(10,40,30,.28)'; ctx.beginPath(); ctx.ellipse(x + 2, L.DY + L.DS * 0.48, L.DS * 0.42 * (1 + hop / 40), 5, 0, 0, 6.3); ctx.fill();
      if (s.held[i]) { ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.beginPath(); ctx.roundRect(x - L.DS / 2 - 5, y - L.DS / 2 - 5, L.DS + 10, L.DS + 10, L.DS * 0.28); ctx.fill(); }
      die(ctx, x, y, L.DS, v, { ring: s.held[i] ? '#f2c14e' : null, rot: rolling && !s.held[i] ? Math.sin(t * 25 + i) * 0.3 : 0, bg: s.rolls ? '#fff' : '#efeaf8' });
      if (s.held[i]) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.roundRect(x - 19, L.DY + L.DS / 2 + 6, 38, 16, 8); ctx.fill(); text(ctx, T('GIỮ', 'HELD'), x, L.DY + L.DS / 2 + 18, 10, '#5a4410', 'center', 900); } }
    // lượt tung còn lại: ba chấm
    for (let k = 0; k < 3; k++) { ctx.fillStyle = k < s.rolls ? 'rgba(255,255,255,.35)' : '#f2c14e'; ctx.beginPath(); ctx.arc(L.ROLL[0] + L.ROLL[2] + 18 + k * 15, L.ROLL[1] + L.ROLL[3] / 2, 5, 0, 7); ctx.fill(); }
    button(ctx, ...L.ROLL, s.rolls >= 3 ? T('Chọn một ô', 'Pick a box') : T('Tung ', 'Roll ') + (3 - s.rolls), { disabled: !human || s.rolls >= 3, icon: s.rolls >= 3 ? null : 'die', bg: '#f2a93b', fg: '#3b2508', size: 16 });
    if (human && s.rolls > 0) text(ctx, T('Chạm xúc xắc để giữ · chạm dòng để ghi điểm', 'Tap dice to hold · tap a row to score'), L.tray[0] + L.tray[2] / 2, L.HY, 11.5, 'rgba(255,255,255,.88)', 'center', 700);
    else if (human) text(ctx, T('Bấm Tung để bắt đầu lượt', 'Press Roll to start your turn'), L.tray[0] + L.tray[2] / 2, L.HY, 11.5, 'rgba(255,255,255,.88)', 'center', 700);
  }
});
