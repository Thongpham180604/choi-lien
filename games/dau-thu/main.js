// Đấu Thú – cờ thú dân gian: con lớn ăn con nhỏ, nhưng chuột ăn được voi. Đi vào hang đối thủ là thắng.
import { boardGame, Hub, T, text, orb, frame, lastMark } from './board.js';
let GS = null, GM = null, TRS = null; const genC = (s) => (GS === s ? GM : (GS = s, GM = gen(s)));
const C = 7, R = 9, W = 360, H = 470, G = 46, OX = 19, OY = 44;
// Đầu thú vẽ bằng hình (thay emoji): 1 chuột · 2 mèo · 3 chó · 4 sói · 5 báo · 6 hổ · 7 sư tử · 8 voi
function animal(ctx, k, x, y, r) {
  const C2 = { 1: ['#b8b8c8', '#f6a6c5'], 2: ['#f6b26b', '#f6a6c5'], 3: ['#c08a5c', '#6a4a2a'], 4: ['#8a96b0', '#dfe4ee'], 5: ['#f2c14e', '#7a5a1a'], 6: ['#f29c3c', '#3a2a1a'], 7: ['#e8b45c', '#b8742a'], 8: ['#9aa4b8', '#c8d0de'] }[k];
  const E = (a, b, rx, ry, c, rot = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + a * r, y + b * r, rx * r, ry * r, rot, 0, 7); ctx.fill(); };
  const tri = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r)); ctx.fill(); };
  if (k === 7) { ctx.fillStyle = C2[1]; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, rr = r * (i % 2 ? 0.95 : 1.12); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.fill(); }
  if (k === 1) { E(-0.55, -0.55, 0.38, 0.38, C2[0]); E(0.55, -0.55, 0.38, 0.38, C2[0]); E(-0.55, -0.55, 0.22, 0.22, C2[1]); E(0.55, -0.55, 0.22, 0.22, C2[1]); }
  if (k === 2 || k === 4 || k === 5 || k === 6) { const h = k === 4 ? -1.05 : -0.95; tri([[-0.75, -0.2], [-0.6, h], [-0.15, -0.6]], C2[0]); tri([[0.75, -0.2], [0.6, h], [0.15, -0.6]], C2[0]); }
  if (k === 3) { E(-0.72, 0, 0.25, 0.5, C2[1], 0.3); E(0.72, 0, 0.25, 0.5, C2[1], -0.3); }
  if (k === 8) { E(-0.75, 0, 0.42, 0.6, C2[0]); E(0.75, 0, 0.42, 0.6, C2[0]); E(-0.75, 0, 0.28, 0.44, C2[1]); E(0.75, 0, 0.28, 0.44, C2[1]); }
  E(0, 0, k === 8 ? 0.62 : 0.7, k === 8 ? 0.66 : 0.66, C2[0]);
  if (k === 5) for (const [a, b] of [[-0.35, -0.35], [0.3, -0.4], [-0.45, 0.15], [0.45, 0.1], [0, -0.55]]) E(a, b, 0.08, 0.08, C2[1]);
  if (k === 6) { ctx.strokeStyle = C2[1]; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.moveTo(x, y - 0.66 * r); ctx.lineTo(x, y - 0.4 * r); ctx.moveTo(x - 0.55 * r, y - 0.35 * r); ctx.lineTo(x - 0.3 * r, y - 0.25 * r); ctx.moveTo(x + 0.55 * r, y - 0.35 * r); ctx.lineTo(x + 0.3 * r, y - 0.25 * r); ctx.stroke(); }
  if (k === 3 || k === 4) E(0, 0.3, 0.32, 0.24, k === 4 ? C2[1] : '#e8c8a0');
  if (k === 2 || k === 5 || k === 6 || k === 7) E(0, 0.28, 0.26, 0.18, '#fff4e0');
  E(-0.26, -0.12, 0.09, 0.11, '#352d5c'); E(0.26, -0.12, 0.09, 0.11, '#352d5c');
  if (k === 8) { ctx.strokeStyle = C2[0]; ctx.lineWidth = r * 0.24; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 0.2 * r); ctx.quadraticCurveTo(x, y + 0.85 * r, x + 0.3 * r, y + 0.8 * r); ctx.stroke(); ctx.lineCap = 'butt'; }
  else E(0, 0.16, 0.11, 0.08, k === 1 || k === 2 ? '#e8608f' : '#352d5c');
  if (k === 2 || k === 1) { ctx.strokeStyle = 'rgba(53,45,92,.5)'; ctx.lineWidth = 1; ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(x + d * 0.2 * r, y + 0.25 * r); ctx.lineTo(x + d * 0.75 * r, y + 0.15 * r); ctx.moveTo(x + d * 0.2 * r, y + 0.3 * r); ctx.lineTo(x + d * 0.75 * r, y + 0.38 * r); } ctx.stroke(); }
}
function house(ctx, x, y, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x, y - 9); ctx.lineTo(x + 10, y); ctx.fill(); ctx.fillRect(x - 7, y, 14, 9); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2.5, y + 3, 5, 6); }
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
boardGame({ loupe: G, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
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
  draw(ctx, s, ui, tg) {
    ctx.fillStyle = '#f4f8ee'; ctx.fillRect(0, 0, W, H);
    if (!TRS) { TRS = new Set(); for (const [a, b] of TRAP[0].concat(TRAP[1])) TRS.add(b * C + a); }
    frame(ctx, OX - 6, OY - 6, C * G + 12, R * G + 12, 12, '#8cc47f');
    const ms = genC(s), dest = ui.sel != null ? ms.filter((m) => m[0] === ui.sel).map((m) => m[1]) : [];
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const px = OX + x * G, py = OY + y * G, i = y * C + x;
      ctx.fillStyle = water(x, y) ? '#8cc6f0' : (x + y) % 2 ? '#bfe5b9' : '#cdebc5'; ctx.fillRect(px, py, G, G); if (water(x, y)) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = 0; k < 2; k++) { const wy = py + 14 + k * 18 + Math.sin(tg * 2 + x + k) * 2; ctx.moveTo(px + 8, wy); ctx.quadraticCurveTo(px + G / 2, wy - 5, px + G - 8, wy); } ctx.stroke(); }
      if (TRS.has(i)) { ctx.strokeStyle = '#a07a4e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + G - 8, py + G - 8); ctx.moveTo(px + G - 8, py + 8); ctx.lineTo(px + 8, py + G - 8); ctx.stroke(); }
      if (DEN.some(([a, b]) => a === x && b === y)) { ctx.fillStyle = y ? 'rgba(123,104,200,.45)' : 'rgba(232,83,111,.4)'; ctx.fillRect(px + 3, py + 3, G - 6, G - 6); house(ctx, px + G / 2, py + G / 2 - 1, y ? '#5a49a8' : '#c84a5a'); }
      if (ui.last && ui.last.includes(i)) { ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.fillRect(px, py, G, G); }
      if (dest.includes(i)) { const k = 1 + 0.15 * Math.sin(tg * 6); ctx.fillStyle = s.b[i] ? 'rgba(232,83,111,.3)' : 'rgba(108,88,191,.22)'; ctx.beginPath(); ctx.arc(px + G / 2, py + G / 2, 16 * k, 0, 7); ctx.fill(); ctx.fillStyle = s.b[i] ? 'rgba(232,83,111,.8)' : 'rgba(108,88,191,.7)'; ctx.beginPath(); ctx.arc(px + G / 2, py + G / 2, 7 * k, 0, 7); ctx.fill(); } }
    ctx.textBaseline = 'middle';
    for (let i = 0; i < C * R; i++) { const v = s.b[i]; if (!v) continue; let px = OX + (i % C) * G + G / 2, py = OY + ((i / C) | 0) * G + G / 2;
      const lift = i === ui.sel ? 4 : 0; py -= lift; orb(ctx, px, py, 20.5, own(v) === 1 ? '#7b68c8' : '#e8536f'); ctx.fillStyle = '#fffdf8'; ctx.beginPath(); ctx.arc(px, py, 16, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 1.5; ctx.stroke();
      animal(ctx, rk(v), px, py, 14);
      ctx.fillStyle = own(v) === 1 ? '#7b68c8' : '#e8536f'; ctx.beginPath(); ctx.arc(px + 14, py + 14, 7, 0, 7); ctx.fill(); ctx.font = '900 10px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(String(rk(v)), px + 14, py + 14.5);
      if (i === ui.sel) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 23, 0, 7); ctx.stroke(); } if (ui.last && ui.last[1] === i) lastMark(ctx, px, py, 24, tg); }
    ctx.textBaseline = 'alphabetic';
    const hv = ui.sel != null ? s.b[ui.sel] : 0; text(ctx, hv ? T(NAME[rk(hv)][0], NAME[rk(hv)][1]) + ' (' + rk(hv) + ')' : T('Chọn một con thú của bạn', 'Pick one of your animals'), W / 2, 28, 14, '#655e85', 'center', 800);
  }
});
