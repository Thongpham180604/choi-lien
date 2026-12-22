// Tháp Hà Nội – chuyển cả chồng đĩa sang cọc đích, mỗi lần một đĩa, đĩa lớn không được đè lên đĩa nhỏ.
import { puzzle, rng, Hub, T, text, panel, TOP, BOT } from './puzzle.js';
const W = 360, H = 600, LV = [3, 4, 5, 6, 7, 8, 9], COLS = ['#e8536f', '#f29c3c', '#f2c14e', '#3fb47a', '#5ad8d0', '#4a8fe0', '#7b68c8', '#c26ad8', '#f6a6c5'];
const PX = [W / 6, W / 2, W * 5 / 6], BASE = 440;
const NMIX = 30;
// Số nước tối thiểu từ một thế bất kỳ (hợp lệ) về cọc đích t: xét đĩa lớn nhất trở xuống
function optimal(pos, n, t) { let m = 0; for (let d = n; d >= 1; d--) { if (pos[d] === t) continue; m += 2 ** (d - 1); t = 3 - pos[d] - t; } return m; }
// Chế độ Xáo trộn: đĩa nằm rải rác trên ba cọc (luôn hợp lệ), gom hết về cọc đích với ít nước nhất
function mix(i) { const n = Math.min(8, 3 + Math.floor(i / 5)), r = rng(4242 + i * 977); let pos, opt, tries = 0;
  do { pos = [0]; for (let d = 1; d <= n; d++) pos.push(Math.floor(r() * 3)); opt = optimal(pos, n, 2); } while ((opt < Math.min(2 ** n - 1, 3 + i) || opt === 2 ** n - 1) && ++tries < 200);
  const pegs = [[], [], []]; for (let d = n; d >= 1; d--) pegs[pos[d]].push(d); return { n, pegs, sel: null, par: opt }; }
const pegAt = (x) => (x < W / 3 ? 0 : x < W * 2 / 3 ? 1 : 2);
puzzle({
  box() { return [0, TOP + 22, W, BASE + 58 - TOP - 22]; },
  W, H, modes: [['normal', 'Cổ điển', 'Classic'], ['mix', 'Xáo trộn', 'Scrambled']], count: (m) => (m === 'mix' ? NMIX : LV.length),
  label: (m, i) => T('Màn ', 'Level ') + (i + 1) + ' / ' + (m === 'mix' ? NMIX : LV.length) + ' · ' + (m === 'mix' ? mix(i).n : LV[i]) + T(' đĩa', ' discs'),
  level(m, i) { if (m === 'mix') return mix(i); const n = LV[i], pegs = [[], [], []]; for (let k = n; k >= 1; k--) pegs[0].push(k); return { n, pegs, sel: null, par: 2 ** n - 1 }; },
  par: (s) => s.par ?? 2 ** s.n - 1,
  down(x, y, s, ui) { if (y < TOP || y > H - BOT) return null; const p = pegAt(x); return ['tap', p]; },
  key(c, s, ui, go) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (i >= 0) go(['tap', i]); const j = ['KeyA', 'KeyS', 'KeyD'].indexOf(c); if (j >= 0) go(['tap', j]); },
  apply(s, m, ui) {
    if (m[0] === 'mv') { const [, a, b] = m; const d = s.pegs[a].at(-1); if (!d || (s.pegs[b].length && s.pegs[b].at(-1) < d)) return null; s.pegs[b].push(s.pegs[a].pop()); s.sel = null; Hub.sound.tone(260 + d * 40, 0.07, 'triangle', 0.1); return s; }
    const p = m[1];
    if (ui.sel == null) { if (!s.pegs[p].length) return null; ui.sel = p; Hub.sound.play('click'); return null; }
    const a = ui.sel; ui.sel = null; if (a === p) return null;
    const d = s.pegs[a].at(-1); if (s.pegs[p].length && s.pegs[p].at(-1) < d) { Hub.sound.play('error'); ui.flash = 0.4; ui.bad = p; return null; }
    s.pegs[p].push(s.pegs[a].pop()); Hub.sound.tone(260 + d * 40, 0.07, 'triangle', 0.1); return s;
  },
  solved: (s) => s.pegs[2].length === s.n,
  onSolve(mode, i, moves, s) { if (s.n >= 6) Hub.unlock('six'); if (s.n >= 9 && moves === 511) Hub.unlock('master'); },
  hint: (s) => T('Chạm cọc để nhấc đĩa, chạm cọc khác để đặt · đích: cọc phải', 'Tap a peg to lift, another to drop · goal: right peg'),
  draw(ctx, s, ui) {
    const n = s.n, maxW = W / 3 - 14, minW = 34, dh = Math.min(30, 300 / n);
    ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(W / 2, BASE + 22, W / 2 - 4, 8, 0, 0, 7); ctx.fill(); panel(ctx, 10, BASE + 12, W - 20, 8, 4, '#7a5434'); { const wg = ctx.createLinearGradient(0, BASE, 0, BASE + 16); wg.addColorStop(0, '#d8a874'); wg.addColorStop(1, '#a87a4a'); panel(ctx, 10, BASE, W - 20, 16, 8, wg); } ctx.strokeStyle = 'rgba(120,80,40,.3)'; ctx.lineWidth = 1; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(24 + k * 30, BASE + 5 + (k % 2) * 4); ctx.bezierCurveTo(100, BASE + 3 + k * 2, 220, BASE + 11 - k, W - 24, BASE + 6 + (k % 3) * 2); ctx.stroke(); }
    text(ctx, T('ĐÍCH', 'GOAL'), PX[2], BASE + 46, 12, '#3fb47a', 'center', 900);
    for (let p = 0; p < 3; p++) {
      if (ui.sel === p) { ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.beginPath(); ctx.roundRect(PX[p] - W / 6 + 6, TOP + 30, W / 3 - 12, BASE - TOP - 26, 16); ctx.fill(); }
      if (ui.flash > 0 && ui.bad === p) { ctx.fillStyle = 'rgba(232,83,111,' + ui.flash + ')'; ctx.beginPath(); ctx.roundRect(PX[p] - W / 6 + 6, TOP + 30, W / 3 - 12, BASE - TOP - 26, 16); ctx.fill(); }
      { const pg = ctx.createLinearGradient(PX[p] - 5, 0, PX[p] + 5, 0); pg.addColorStop(0, p === 2 ? '#7cc48a' : '#bfb2e0'); pg.addColorStop(0.4, p === 2 ? '#c4f0cc' : '#f0ebfb'); pg.addColorStop(1, p === 2 ? '#6ab078' : '#a99bd0'); panel(ctx, PX[p] - 5, BASE - n * dh - 50, 10, n * dh + 52, 5, pg); }
      s.pegs[p].forEach((d, k) => { const w = minW + (maxW - minW) * (d - 1) / Math.max(1, n - 1); let y = BASE - (k + 1) * dh; const top = k === s.pegs[p].length - 1 && ui.sel === p; if (top) y = BASE - n * dh - 90 + Math.sin(ui.t * 6) * 4;
        ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.roundRect(PX[p] - w / 2, y + 3, w, dh - 3, (dh - 3) / 2); ctx.fill();
        ctx.fillStyle = COLS[(d - 1) % COLS.length]; ctx.beginPath(); ctx.roundRect(PX[p] - w / 2, y, w, dh - 3, (dh - 3) / 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.roundRect(PX[p] - w / 2 + 3, y + (dh - 3) * 0.62, w - 6, (dh - 3) * 0.3, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.roundRect(PX[p] - w / 2 + 6, y + 3, w - 12, (dh - 3) * 0.3, 4); ctx.fill(); if (top) { ctx.strokeStyle = 'rgba(242,193,78,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(PX[p] - w / 2 - 2, y - 2, w + 4, dh + 1, (dh + 1) / 2); ctx.stroke(); } });
      text(ctx, String(p + 1), PX[p], BASE + 30, 13, '#8a83a8', 'center', 800);
    }
  }
});
