// Đấu Thú – cờ thú dân gian: con lớn ăn con nhỏ, nhưng chuột ăn được voi. Đi vào hang đối thủ là thắng.
import { boardGame, Hub, T, text } from './board.js';
const C = 7, R = 9, W = 360, H = 470, G = 46, OX = 19, OY = 44;
const EM = ['', '🐭', '🐱', '🐶', '🐺', '🐆', '🐯', '🦁', '🐘'];
const NAME = ['', ['Chuột', 'Rat'], ['Mèo', 'Cat'], ['Chó', 'Dog'], ['Sói', 'Wolf'], ['Báo', 'Leopard'], ['Hổ', 'Tiger'], ['Sư tử', 'Lion'], ['Voi', 'Elephant']];
const water = (x, y) => y >= 3 && y <= 5 && (x === 1 || x === 2 || x === 4 || x === 5);
const DEN = [[3, 8], [3, 0]]; // hang của người 1 (dưới), người 2 (trên)
const TRAP = [[[2, 8], [4, 8], [3, 7]], [[2, 0], [4, 0], [3, 1]]];
const isTrapOf = (p, x, y) => TRAP[p - 1].some(([a, b]) => a === x && b === y);
const own = (v) => (v / 10) | 0, rk = (v) => v % 10;
function power(b, i) { const v = b[i], x = i % C, y = (i / C) | 0; return isTrapOf(3 - own(v), x, y) ? 0 : rk(v); }
function canEat(b, f, t) {
  const a = b[f], d = b[t], fx = f % C, fy = (f / C) | 0, tx = t % C, ty = (t / C) | 0; if (!d) return true; if (own(a) === own(d)) return false;
  if (water(fx, fy) !== water(tx, ty)) return false; // chuột dưới nước không ăn được trên bờ và ngược lại
  if (rk(a) === 1 && rk(d) === 8) return true; if (rk(a) === 8 && rk(d) === 1) return false;
  return rk(a) >= power(b, t);
}
function gen(s) {
  const b = s.b, p = s.p, o = [];
  for (let i = 0; i < C * R; i++) { const v = b[i]; if (!v || own(v) !== p) continue; const x = i % C, y = (i / C) | 0, r = rk(v);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let tx = x + dx, ty = y + dy; if (tx < 0 || ty < 0 || tx >= C || ty >= R) continue;
      if (water(tx, ty) && r !== 1) { if (r !== 6 && r !== 7) continue; let blocked = false; while (water(tx, ty)) { if (b[ty * C + tx]) blocked = true; tx += dx; ty += dy; } if (blocked) continue; }
      if (tx === DEN[p - 1][0] && ty === DEN[p - 1][1]) continue;
      const t = ty * C + tx; if (canEat(b, i, t)) o.push([i, t]);
    } }
  return o;
}
boardGame({
  W, H, ai: { easy: [300, 400], hard: [1500, 4000] }, maxDepth: 70,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Đội Tím', 'Purple') : T('Đội Hồng', 'Pink')) : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { const b = new Array(C * R).fill(0), put = (x, y, v) => (b[y * C + x] = v);
    [[0, 0, 7], [6, 0, 6], [1, 1, 3], [5, 1, 2], [0, 2, 1], [2, 2, 5], [4, 2, 4], [6, 2, 8]].forEach(([x, y, r]) => { put(x, y, 20 + r); put(6 - x, 8 - y, 10 + r); });
    return { b, p: 1, n: 0 }; },
  turn: (s) => s.p, moves: gen,
  play(s, [f, t]) { const b = s.b.slice(); b[t] = b[f]; b[f] = 0; return { b, p: 3 - s.p, n: s.n + 1 }; },
  winner(s) { for (const p of [1, 2]) { const [x, y] = DEN[2 - p]; if (own(s.b[y * C + x]) === p) return p; } if (!s.b.some((v) => own(v) === s.p) || !gen(s).length) return 3 - s.p; if (s.n >= 240) return 3; return 0; },
  judge(s) { let a = 0, c = 0; s.b.forEach((v, i) => { if (!v) return; const y = (i / C) | 0, val = rk(v) + 2 + (own(v) === 1 ? (8 - y) : y) * 0.3; if (own(v) === 1) a += val; else c += val; }); return a > c + 4 ? 1 : c > a + 4 ? 2 : 3; },
  rollout(s, ms) { let best = ms[0], bv = -1e9; for (let k = 0; k < 4; k++) { const m = ms[Math.floor(Math.random() * ms.length)], cap = s.b[m[1]] ? rk(s.b[m[1]]) * 3 : 0, ty = (m[1] / C) | 0, adv = s.p === 1 ? -ty : ty, v = cap + adv * 0.5 + Math.random(); if (v > bv) { bv = v; best = m; } } return best; },
  click(x, y, s, ui) { const cx = Math.floor((x - OX) / G), cy = Math.floor((y - OY) / G); if (cx < 0 || cy < 0 || cx >= C || cy >= R) return null; const i = cy * C + cx;
    if (s.b[i] && own(s.b[i]) === s.p) { ui.sel = i; Hub.sound.tone(700, 0.03, 'sine', 0.06); return null; } return ui.sel == null ? null : [ui.sel, i]; },
  onMove(m, a, b, ui, P, by) { const d = a.b[m[1]]; if (d) { P.burst(OX + (m[1] % C) * G + G / 2, OY + ((m[1] / C) | 0) * G + G / 2, '#f2c14e', 12, 100, 0); Hub.sound.tone(300, 0.14, 'square', 0.1); if (by === 1 && rk(a.b[m[0]]) === 1 && rk(d) === 8) Hub.unlock('mouse'); } else Hub.sound.tone(520, 0.05, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); const [x, y] = DEN[1]; if (own(s.b[y * C + x]) === 1) Hub.unlock('den'); } },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    const ms = gen(s), dest = ui.sel != null ? ms.filter((m) => m[0] === ui.sel).map((m) => m[1]) : [];
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const px = OX + x * G, py = OY + y * G, i = y * C + x;
      ctx.fillStyle = water(x, y) ? '#9fd0f5' : (x + y) % 2 ? '#bfe5b9' : '#cdebc5'; ctx.fillRect(px, py, G, G);
      if (TRAP[0].concat(TRAP[1]).some(([a, b]) => a === x && b === y)) { ctx.strokeStyle = '#a07a4e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + G - 8, py + G - 8); ctx.moveTo(px + G - 8, py + 8); ctx.lineTo(px + 8, py + G - 8); ctx.stroke(); }
      if (DEN.some(([a, b]) => a === x && b === y)) { ctx.fillStyle = y ? 'rgba(123,104,200,.45)' : 'rgba(232,83,111,.4)'; ctx.fillRect(px + 3, py + 3, G - 6, G - 6); text(ctx, '🏠', px + G / 2, py + G / 2 + 7, 20, '#000'); }
      if (ui.last && ui.last.includes(i)) { ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.fillRect(px, py, G, G); }
      if (dest.includes(i)) { ctx.fillStyle = 'rgba(108,88,191,.5)'; ctx.beginPath(); ctx.arc(px + G / 2, py + G / 2, 7, 0, 7); ctx.fill(); } }
    ctx.textBaseline = 'middle';
    for (let i = 0; i < C * R; i++) { const v = s.b[i]; if (!v) continue; const px = OX + (i % C) * G + G / 2, py = OY + ((i / C) | 0) * G + G / 2;
      ctx.fillStyle = own(v) === 1 ? '#7b68c8' : '#e8536f'; ctx.beginPath(); ctx.arc(px, py, 20, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 16.5, 0, 7); ctx.fill();
      ctx.font = '21px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(EM[rk(v)], px, py + 1);
      ctx.fillStyle = own(v) === 1 ? '#7b68c8' : '#e8536f'; ctx.beginPath(); ctx.arc(px + 14, py + 14, 7, 0, 7); ctx.fill(); ctx.font = '900 10px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(String(rk(v)), px + 14, py + 14.5);
      if (i === ui.sel) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 22, 0, 7); ctx.stroke(); } }
    ctx.textBaseline = 'alphabetic';
    const hv = ui.sel != null ? s.b[ui.sel] : 0; text(ctx, hv ? T(NAME[rk(hv)][0], NAME[rk(hv)][1]) + ' (' + rk(hv) + ')' : T('Chọn một con thú của bạn', 'Pick one of your animals'), W / 2, 28, 14, '#655e85', 'center', 800);
  }
});
