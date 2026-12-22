// Heo Tham Lam – tung xúc xắc bao nhiêu lần tùy thích để cộng điểm lượt, nhưng ra mặt 1 là mất trắng! Ai đạt 100 điểm trước thắng.
import { boardGame, Hub, T, text } from './board.js';
import { die, button, inRect } from './grid.js';
const W = 360, H = 460, GOAL = 100, BR = [40, 340, 130, 50], BH = [190, 340, 130, 50];
function play(s, m) {
  const n = { ...s, sc: s.sc.slice(), log: null };
  if (m === 'hold') { n.sc[s.p - 1] += s.turn; n.log = { p: s.p, hold: s.turn }; n.turn = 0; n.rolls = 0; n.p = 3 - s.p; n.last = 0; return n; }
  const v = 1 + Math.floor(Math.random() * 6); n.last = v; n.rolls = s.rolls + 1;
  if (v === 1) { n.log = { p: s.p, bust: s.turn }; n.turn = 0; n.rolls = 0; n.p = 3 - s.p; } else n.turn = s.turn + v;
  return n;
}
function aiMove(s, lv, cb) {
  const me = s.sc[s.p - 1], op = s.sc[2 - s.p];
  if (me + s.turn >= GOAL) return cb('hold');
  let lim = lv === 'hard' ? 21 + Math.round((op - me) / 8) : 15 + Math.floor(Math.random() * 12);
  if (lv === 'hard' && op >= 80) lim = Math.max(lim, 30);
  cb(s.turn >= Math.max(10, lim) ? 'hold' : 'roll');
}
let TB = null, TK = '';
// mặt bàn nỉ có viền gỗ vẽ sẵn
function table() { const k = 'v' + (document.fonts ? document.fonts.status : ''); if (TB && TK === k) return TB; TK = k; const c = TB || document.createElement('canvas'); TB = c; c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fff1f4'); gr.addColorStop(1, '#fbdbe4'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(80,30,20,.25)'; g.beginPath(); g.roundRect(13, 112, W - 26, 214, 26); g.fill();
  gr = g.createLinearGradient(0, 108, 0, 322); gr.addColorStop(0, '#b77b45'); gr.addColorStop(1, '#7a4a22'); g.fillStyle = gr; g.beginPath(); g.roundRect(12, 108, W - 24, 212, 26); g.fill();
  gr = g.createRadialGradient(W / 2, 190, 10, W / 2, 210, 200); gr.addColorStop(0, '#36a877'); gr.addColorStop(1, '#155c40'); g.fillStyle = gr; g.beginPath(); g.roundRect(22, 118, W - 44, 192, 18); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.13)'; g.setLineDash([4, 5]); g.lineWidth = 1.5; g.beginPath(); g.roundRect(30, 126, W - 60, 176, 14); g.stroke(); g.setLineDash([]);
  for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(24 + Math.random() * (W - 48), 120 + Math.random() * 188, 1.5, 1.5); }
  return c; }
boardGame({
  W, H, aiMove, canUndo: false,
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { return { sc: [0, 0], turn: 0, rolls: 0, p: 1, last: 0, log: null }; },
  turn: (s) => s.p,
  moves: (s) => (s.turn > 0 ? ['roll', 'hold'] : ['roll']),
  play, winner: (s) => (s.sc[0] >= GOAL ? 1 : s.sc[1] >= GOAL ? 2 : 0),
  score: (s) => s.sc,
  click(x, y) { if (inRect(x, y, BR)) return 'roll'; if (inRect(x, y, BH)) return 'hold'; return null; },
  key(c, s, ui, go) { if (c === 'Space' || c === 'KeyR') go('roll'); if (c === 'Enter' || c === 'KeyH') go('hold'); },
  onMove(m, a, b, ui, P, by) { ui.roll = m === 'roll' ? 0.35 : 0; if (m === 'roll') { Hub.sound.tone(b.last === 1 ? 160 : 300 + b.last * 60, 0.08, b.last === 1 ? 'sawtooth' : 'triangle', 0.1); if (b.last === 1) { P.burst(W / 2, 150, '#e8536f', 20, 160, 200); Hub.vibrate(60); } } else { Hub.sound.play('bonus'); P.burst(by === 1 ? 90 : 270, 60, '#f2c14e', 14, 120, 200); }
    if (ui.mode !== 'duo' && by === 1 && m === 'roll' && b.turn >= 40) Hub.unlock('greedy'); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.sc[1] < 50) Hub.unlock('crush'); } },
  tick(dt, s, ui) { if (ui.roll > 0) ui.roll -= dt; },
  draw(ctx, s, ui, t) {
    ctx.drawImage(table(), 0, 0, W, H);
    for (const p of [1, 2]) { const x = p === 1 ? 20 : 190, on = s.p === p; ctx.fillStyle = on ? (p === 1 ? '#ece6ff' : '#ffe1ea') : '#fff'; ctx.beginPath(); ctx.roundRect(x, 16, 150, 80, 16); ctx.fill(); if (on) { ctx.strokeStyle = p === 1 ? '#7b68c8' : '#e8536f'; ctx.lineWidth = 3; ctx.stroke(); }
      text(ctx, ui.net ? (p === ui.net ? T('Bạn', 'You') : T('Đối thủ', 'Rival')) : ui.mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU'), x + 75, 40, 13, '#655e85', 'center', 800); text(ctx, String(s.sc[p - 1]), x + 75, 78, 32, p === 1 ? '#7b68c8' : '#e8536f', 'center', 900);
      ctx.fillStyle = '#f3eefb'; ctx.fillRect(x + 15, 88, 120, 4); ctx.fillStyle = p === 1 ? '#7b68c8' : '#e8536f'; ctx.fillRect(x + 15, 88, 120 * Math.min(1, s.sc[p - 1] / GOAL), 4); }
    const rolling = ui.roll > 0, v = rolling ? 1 + Math.floor((t * 20) % 6) : s.last || 6;
    { const hop = rolling ? -Math.abs(Math.sin(t * 24)) * 16 : 0; ctx.fillStyle = 'rgba(5,30,20,.35)'; ctx.beginPath(); ctx.ellipse(W / 2 + 4, 222, 40 * (1 + hop / 60), 9, 0, 0, 7); ctx.fill();
      if (!rolling && s.last === 1) { ctx.fillStyle = 'rgba(232,83,111,.3)'; ctx.beginPath(); ctx.arc(W / 2, 175, 66 + Math.sin(t * 8) * 3, 0, 7); ctx.fill(); }
      die(ctx, W / 2, 175 + hop, 86, v, { rot: rolling ? Math.sin(t * 30) * 0.4 : 0, ring: !rolling && s.last === 1 ? '#e8536f' : null }); }
    // xu điểm lượt chất thành chồng hai bên xúc xắc (mỗi xu = 2 điểm, tối đa 2 chồng × 12)
    { const n = Math.min(24, Math.ceil(s.turn / 2)); for (let i = 0; i < n; i++) { const side = i < 12 ? -1 : 1, k = i % 12, x = W / 2 + side * 88, y = 222 - k * 5; ctx.fillStyle = '#b07a12'; ctx.beginPath(); ctx.ellipse(x, y + 2, 15, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = k === (i < 12 ? Math.min(n, 12) : n - 12) - 1 ? '#ffe08a' : '#f2c14e'; ctx.beginPath(); ctx.ellipse(x, y, 15, 5, 0, 0, 7); ctx.fill(); } }
    if (!rolling && s.log && s.log.bust !== undefined && s.turn === 0) text(ctx, T('Ra mặt 1! Mất ', 'Rolled a 1! Lost ') + s.log.bust + T(' điểm', ' points'), W / 2, 254, 16, '#ffb3c3', 'center', 900);
    else if (!rolling && s.log && s.log.hold !== undefined && s.turn === 0) text(ctx, T('Đã cất ', 'Banked ') + s.log.hold + T(' điểm', ' points'), W / 2, 254, 16, '#b8f5d6', 'center', 900);
    text(ctx, T('Điểm lượt này: ', 'This turn: ') + s.turn, W / 2, 290, 20, '#fff', 'center', 900);
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    button(ctx, ...BR, T('Tung', 'Roll'), { disabled: !human, bg: '#7b68c8', icon: 'die' }); button(ctx, ...BH, T('Cất điểm', 'Bank'), { disabled: !human || s.turn === 0, bg: '#3fb47a' });
    text(ctx, T('Ra mặt 1 là mất điểm lượt · ai tới 100 trước thắng', 'A 1 loses the turn total · first to 100 wins'), W / 2, H - (Hub.isTouch ? 22 : 30), 11, '#655e85', 'center', 700); if (!Hub.isTouch) text(ctx, T('Phím: Space tung · Enter cất điểm', 'Keys: Space roll · Enter bank'), W / 2, H - 14, 10, '#8a83a8', 'center', 600);
  }
});
