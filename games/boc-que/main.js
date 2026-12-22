// Bốc Que – mỗi lượt bốc bao nhiêu que tùy ý nhưng chỉ trong một hàng. Ai phải bốc que cuối cùng thì thua.
import { boardGame, Hub, T, text } from './board.js';
const W = 360, H = 420, OY = 96, RH = 66, SW = 38;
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
  aiMove(s, lv, cb) { const all = this.moves(s), b = best(s.a), tier = Hub.get('lv', 1); if (b && Math.random() < (lv === 'hard' ? 0.45 + 0.06 * tier : 0.3)) return cb(b); // [w21] Leo hạng: bậc càng cao càng ít sơ hở (bậc 10 gần như hoàn hảo)
    cb(all[Math.floor(Math.random() * all.length)]); },
  click(x, y, s) { const r = Math.floor((y - OY + RH / 2) / RH); if (r < 0 || r >= s.a.length || !s.a[r]) return null; const n = s.a[r]; for (let k = 0; k < n; k++) if (Math.abs(x - sx(n, k)) < SW / 2) return [r, n - k]; if (x < sx(n, 0) - SW / 2 && x > 16) return [r, n]; return null; },
  hoverAt(x, y, s) { return this.click(x, y, s); },
  onMove(m, a, b, ui, P, by) { for (let k = 0; k < m[1]; k++) P.burst(sx(a.a[m[0]], a.a[m[0]] - 1 - k), OY + m[0] * RH, '#f2c14e', 3, 70, 200); Hub.sound.tone(520 - m[1] * 20, 0.06, 'triangle', 0.1); },
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) Hub.unlock(mode === 'hard' ? 'hard' : 'win'); },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(185,138,90,.06)'; for (let yy = 0; yy < H; yy += 14) ctx.fillRect(0, yy, W, 6);
    text(ctx, T('Chạm vào que: bốc que đó và các que bên phải nó', 'Tap a stick: take it and all sticks to its right'), W / 2, 30, 12, '#655e85', 'center', 700);
    text(ctx, T('Ai bốc que cuối cùng thì THUA', 'Whoever takes the last stick LOSES'), W / 2, 50, 13, '#e8536f', 'center', 900);
    const hv = ui.hover;
    s.a.forEach((n, r) => { const y = OY + r * RH; ctx.fillStyle = 'rgba(108,88,191,.08)'; ctx.beginPath(); ctx.roundRect(16, y - 26, W - 32, 56, 16); ctx.fill(); ctx.fillStyle = '#f3eefb'; ctx.beginPath(); ctx.roundRect(16, y - 29, W - 32, 56, 16); ctx.fill();
      text(ctx, String(n), 34, y + 5, 13, '#a99be0', 'center', 900);
      for (let k = 0; k < n; k++) { const x = sx(n, k), take = hv && hv[0] === r && k >= n - hv[1], bob = take ? -6 : 0;
        ctx.save(); ctx.translate(x, y + bob); ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(2, 22 - bob, 6, 2.5, 0, 0, 7); ctx.fill();
        const gr = ctx.createLinearGradient(-4, 0, 4, 0); gr.addColorStop(0, take ? '#f8d4de' : '#f7e1b5'); gr.addColorStop(1, take ? '#e9a0b4' : '#d9ac68'); ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(-4, -18, 8, 40, 3); ctx.fill();
        const hg = ctx.createRadialGradient(-2, -23, 1, 0, -20, 8); hg.addColorStop(0, '#ff8fa3'); hg.addColorStop(1, take ? '#c23a55' : '#d8435f'); ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(0, -20, 6.5, 7.5, 0, 0, 7); ctx.fill(); ctx.restore(); } });
    text(ctx, T('Còn ', 'Left: ') + s.a.reduce((x, y) => x + y, 0) + T(' que', ' sticks'), W / 2, OY + s.a.length * RH + 10, 14, '#352d5c', 'center', 800);
  }
});
