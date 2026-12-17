// Bốc Que – mỗi lượt bốc bao nhiêu que tùy ý nhưng chỉ trong một hàng. Ai phải bốc que cuối cùng thì thua.
import { boardGame, Hub, T, text } from './board.js';
const W = 360, H = 420, OY = 90, RH = 64, SW = 22;
const LAYOUTS = { easy: [1, 3, 5], hard: [1, 3, 5, 7], duo: [1, 3, 5, 7] };
const sx = (n, k) => W / 2 - (n - 1) * SW / 2 + k * SW;
function best(a) { // chiến lược tối ưu cho luật "bốc que cuối thua"
  const big = a.filter((v) => v > 1).length, x = a.reduce((p, v) => p ^ v, 0);
  if (big === 0) { const ones = a.filter((v) => v === 1).length; const r = a.findIndex((v) => v === 1); return ones % 2 === 0 ? [r, 1] : null; }
  if (big === 1) { const r = a.findIndex((v) => v > 1), ones = a.filter((v) => v === 1).length; return [r, ones % 2 ? a[r] : a[r] - 1]; }
  for (let r = 0; r < a.length; r++) { const t = a[r] ^ x; if (t < a[r]) return [r, a[r] - t]; }
  return null;
}
boardGame({
  W, H,
  init(mode) { let a = (LAYOUTS[mode] || LAYOUTS.hard).slice();
    if (mode !== 'duo') { // đấu máy: xếp ngẫu nhiên nhưng luôn có đường thắng cho người đi trước
      for (let t = 0; t < 50; t++) { a = a.map((v, i) => 1 + Math.floor(Math.random() * (mode === 'hard' ? 7 : 5))).sort((x, y) => x - y); if (best(a)) break; } }
    return { a, p: 1, last: 0 }; },
  turn: (s) => s.p,
  moves(s) { const o = []; s.a.forEach((v, r) => { for (let k = 1; k <= v; k++) o.push([r, k]); }); return o; },
  play(s, [r, k]) { const a = s.a.slice(); a[r] -= k; return { a, p: 3 - s.p, last: s.p }; },
  winner(s) { return s.a.every((v) => !v) ? 3 - s.last : 0; },
  aiMove(s, lv, cb) { const all = this.moves(s), b = best(s.a); if (b && (lv === 'hard' || Math.random() < 0.45)) return cb(b); cb(all[Math.floor(Math.random() * all.length)]); },
  click(x, y, s) { const r = Math.floor((y - OY + RH / 2) / RH); if (r < 0 || r >= s.a.length || !s.a[r]) return null; const n = s.a[r]; for (let k = 0; k < n; k++) if (Math.abs(x - sx(n, k)) < SW / 2) return [r, n - k]; return null; },
  hoverAt(x, y, s) { return this.click(x, y, s); },
  onMove(m, a, b, ui, P, by) { for (let k = 0; k < m[1]; k++) P.burst(sx(a.a[m[0]], a.a[m[0]] - 1 - k), OY + m[0] * RH, '#f2c14e', 3, 70, 200); Hub.sound.tone(520 - m[1] * 20, 0.06, 'triangle', 0.1); },
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) Hub.unlock(mode === 'hard' ? 'hard' : 'win'); },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Chạm vào que: bốc que đó và các que bên phải nó', 'Tap a stick: take it and all sticks to its right'), W / 2, 30, 12, '#655e85', 'center', 700);
    text(ctx, T('Ai bốc que cuối cùng thì THUA', 'Whoever takes the last stick LOSES'), W / 2, 50, 13, '#e8536f', 'center', 900);
    const hv = ui.hover;
    s.a.forEach((n, r) => { const y = OY + r * RH; ctx.fillStyle = '#f3eefb'; ctx.beginPath(); ctx.roundRect(24, y - 26, W - 48, 52, 14); ctx.fill();
      for (let k = 0; k < n; k++) { const x = sx(n, k), take = hv && hv[0] === r && k >= n - hv[1];
        ctx.save(); ctx.translate(x, y + (take ? -4 : 0)); ctx.fillStyle = take ? '#f6c3d2' : '#f2d29b'; ctx.beginPath(); ctx.roundRect(-4, -20, 8, 40, 4); ctx.fill(); ctx.fillStyle = take ? '#e8536f' : '#e8536f'; ctx.beginPath(); ctx.arc(0, -20, 6, 0, 7); ctx.fill(); ctx.restore(); } });
    text(ctx, T('Còn ', 'Left: ') + s.a.reduce((x, y) => x + y, 0) + T(' que', ' sticks'), W / 2, OY + s.a.length * RH + 10, 14, '#352d5c', 'center', 800);
  }
});
