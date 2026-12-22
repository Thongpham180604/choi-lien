// Nhảy Bi – bi nhảy qua bi bên cạnh vào lỗ trống, bi bị nhảy qua bị loại. Chỉ để lại đúng 1 viên!
import { puzzle, Hub, T, text, TOP, BOT } from './puzzle.js';
const W = 360, H = 600, N = 7, NL = 30;
const HOLE = (x, y) => (x >= 2 && x <= 4) || (y >= 2 && y <= 4);
const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ok = (x, y) => x >= 0 && y >= 0 && x < N && y < N && HOLE(x, y);
// Màn được tạo sẵn bằng các bước "nhảy ngược" từ 1 viên → luôn có lời giải
const LV = ["0000000000100000001100000000000000000000000000000","0000000000010000000000000110000010000000000000000","0000000000000000000000111000000100000010000000000","0000000000000000000000010000011000000010000001100","0010000001000001010000000010000010000001000000000","0000000000100000001100000100001100000110000000000","0000000000100000111000011010011000000000000000000","0000000000000000010000101011000001000110000001100","0000000000110011001000001010001110000001000000000","0000100001010000110000011011000001100010000000000","0000000000000000000001111110111001000011000000100","0000100000110010010101001111001110000000000000000","0000000000110010011001100110000110000110000001100","0011000001110000001100111000101011000110000000000","0000000001000001011000111011110001100011000010100","0001000001110000011110101011001001100111000000000","0010000001100001011100110110110011000110000011000","0001000001110001100110111111011110000010000000100","0011000001110011110000111111011001100110000000000","0011000000110001101011111011010110000111000011000","0001100001010000011100111111011111000111000011000","0011000001000011011111111111001111000110000011000","0011000000110010110110111111111101000111000011000","0001000001110001011111111111101101100110000011100","0011100001110001010101111111100111100111000011100","0011100001100011010111111111111101000111000011100","0011100001110011011111111111111101000111000011000","0011100001110011110111111111111101100111000001100","0011100001010011101111111111111111100111000011100","0011100001110011111111110111111111100111000011100"];
const geo = () => { const cs = Math.min((W - 24) / N, 64); return { cs, ox: (W - cs * N) / 2, oy: TOP + (H - TOP - BOT - cs * N) / 2 - 4 }; };
const jumps = (s, c) => { const x = c % N, y = (c / N) | 0, out = []; if (!s.b[c]) return out; for (const [dx, dy] of D) { const mx = x + dx, my = y + dy, tx = x + 2 * dx, ty = y + 2 * dy; if (ok(tx, ty) && s.b[my * N + mx] && !s.b[ty * N + tx]) out.push(ty * N + tx); } return out; };
const anyMove = (s) => s.b.some((v, c) => v && jumps(s, c).length);
let BOARD = null, MARBLE = null;
puzzle({
  box() { const { cs, ox, oy } = geo(); return [ox - 12, oy - 12, cs * N + 24, cs * N + 46]; },
  W, H, count: () => NL,
  label: (m, i) => T('Màn ', 'Level ') + (i + 1) + ' / ' + NL,
  level: (m, i) => ({ b: [...LV[i]].map(Number) }),
  down(x, y, s, ui) { const { cs, ox, oy } = geo(), cx = Math.floor((x - ox) / cs), cy = Math.floor((y - oy) / cs); if (!ok(cx, cy)) { ui.sel = null; return null; } const c = cy * N + cx;
    if (s.b[c]) { ui.sel = ui.sel === c ? null : c; Hub.sound.play('click'); if (ui.sel != null && jumps(s, c).length === 1 && Hub.get('auto', true)) { const t = jumps(s, c)[0]; ui.sel = null; return [c, t]; } return null; }
    if (ui.sel != null && jumps(s, ui.sel).includes(c)) { const m = [ui.sel, c]; ui.sel = null; return m; } ui.sel = null; return null; },
  apply(s, [a, t]) { if (!s.b[a] || s.b[t] || !jumps(s, a).includes(t)) return null; const m = ((a % N + t % N) / 2) + ((((a / N) | 0) + ((t / N) | 0)) / 2) * N; s.b[a] = 0; s.b[m] = 0; s.b[t] = 1; Hub.sound.play('move'); return s; },
  solved: (s) => s.b.filter(Boolean).length === 1,
  onSolve(mode, i, moves, s) { if (s.b[24]) Hub.unlock('center'); if (i >= 29) Hub.unlock('full'); },
  hint: (s) => (!anyMove(s) ? T('Hết nước đi! Bấm Đi lại hoặc Chơi lại', 'No moves left! Undo or reset') : T('Còn ', '') + s.b.filter(Boolean).length + T(' viên · chạm bi rồi chạm lỗ trống', ' marbles left · tap a marble, then a hole')),
  draw(ctx, s, ui) {
    const { cs, ox, oy } = geo(), r = cs * 0.34, tg = ui.sel != null ? jumps(s, ui.sel) : [];
    const bx = ox + cs * 3.5, by = oy + cs * 3.5;
    ctx.fillStyle = 'rgba(80,55,30,.22)'; ctx.beginPath(); ctx.ellipse(bx, by + cs * 0.28, cs * 3.95, cs * 3.9, 0, 0, 7); ctx.fill();
    if (!BOARD || BOARD.cs !== cs) { const g1 = ctx.createRadialGradient(bx - cs, by - cs * 1.4, cs * 0.5, bx, by, cs * 3.9); g1.addColorStop(0, '#f4e7cf'); g1.addColorStop(1, '#d8c19b'); const g2 = ctx.createRadialGradient(bx + cs, by + cs, cs * 0.5, bx, by, cs * 3.6); g2.addColorStop(0, '#e2cfac'); g2.addColorStop(1, '#cdb48c'); BOARD = { cs, g1, g2 }; }
    ctx.fillStyle = BOARD.g1; ctx.beginPath(); ctx.arc(bx, by, cs * 3.9, 0, 7); ctx.fill();
    ctx.fillStyle = BOARD.g2; ctx.beginPath(); ctx.arc(bx, by, cs * 3.6, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(140,105,60,.18)'; ctx.lineWidth = 1.2; for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.arc(bx + cs * 0.4, by - cs * 0.2, cs * (0.55 * k), 0.3 * k, 0.3 * k + 2.2); ctx.stroke(); }
    for (let c = 0; c < N * N; c++) { const x = c % N, y = (c / N) | 0; if (!HOLE(x, y)) continue; const px = ox + x * cs + cs / 2, py = oy + y * cs + cs / 2;
      ctx.fillStyle = '#a3865f'; ctx.beginPath(); ctx.arc(px, py, r * 0.62, 0, 7); ctx.fill(); ctx.fillStyle = '#c4a77f'; ctx.beginPath(); ctx.arc(px, py + r * 0.14, r * 0.5, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(px, py, r * 0.64, 0.4, Math.PI - 0.4); ctx.arc(px, py, r * 0.56, Math.PI - 0.4, 0.4, true); ctx.fill();
      if (tg.includes(c)) { const k = (ui.t * 1.5) % 1; ctx.strokeStyle = 'rgba(63,180,122,' + (1 - k) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, r * (0.7 + k * 0.5), 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(63,180,122,.35)'; ctx.beginPath(); ctx.arc(px, py, r * 0.62, 0, 7); ctx.fill(); }
      if (s.b[c]) { const lift = ui.sel === c ? 5 + Math.sin(ui.t * 8) * 2 : 0;
        ctx.fillStyle = 'rgba(53,45,92,.22)'; ctx.beginPath(); ctx.ellipse(px, py + r * 0.3, r, r * 0.8, 0, 0, 7); ctx.fill();
        if (!MARBLE || MARBLE.r !== r) { const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r); g.addColorStop(0, '#e4ddff'); g.addColorStop(0.45, '#8f7be0'); g.addColorStop(1, '#4f3ea6'); MARBLE = { r, g }; }
        ctx.save(); ctx.translate(px, py - lift); ctx.fillStyle = MARBLE.g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.2, r * 0.12, -0.7, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = Math.max(1, r * 0.08); ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0.3, 1.6); ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.arc(px, py - lift, r, 0, 7);
        if (ui.sel === c) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke(); } } }
  }
});
