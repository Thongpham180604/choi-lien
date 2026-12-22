// Lật Hình Đối Kháng – hai người thay phiên lật 2 thẻ. Lật trúng cặp thì giữ cặp đó và được lật tiếp. Ai nhiều cặp hơn khi hết bàn thắng!
import { boardGame, Hub, T, text } from './board.js';
const W = 360, COLS = 5, ROWS = 6, CS = 62, OX = (W - COLS * CS) / 2, OY = 50, H = OY + ROWS * CS + 30;
const EM = ['🐱', '🐶', '🦊', '🐼', '🐸', '🐵', '🦁', '🐷', '🐰', '🐨', '🐯', '🐮', '🐙', '🦄', '🐝'];
function moves(s) { if (s.wait) return [['ok']]; const o = []; s.cards.forEach((c, i) => { if (!s.gone[i] && i !== s.open[0]) o.push(['f', i]); }); return o; }
function play(s, m) { const n = { ...s, gone: s.gone.slice(), open: s.open.slice(), seen: s.seen.slice(), pairs: s.pairs.slice() };
  if (m[0] === 'ok') { n.open = []; n.wait = false; n.p = 3 - s.p; return n; }
  n.open.push(m[1]); n.seen[m[1]] = true;
  if (n.open.length === 2) { const [a, b] = n.open; if (s.cards[a] === s.cards[b]) { n.gone[a] = n.gone[b] = s.p; n.pairs[s.p - 1]++; n.open = []; n.streak = (s.streak || 0) + 1; n.match = s.cards[a]; } else { n.wait = true; n.streak = 0; } }
  n.n = s.n + 1; return n; }
const winner = (s) => { if (s.gone.some((g) => !g)) return 0; return s.pairs[0] > s.pairs[1] ? 1 : s.pairs[1] > s.pairs[0] ? 2 : 3; };
// Máy nhớ những thẻ đã thấy (máy khó nhớ tốt hơn)
let mem = new Map();
function aiMove(s, lv, cb) { if (s.wait) return setTimeout(() => cb(['ok']), 700);
  const keep = lv === 'hard' ? 0.92 : 0.5, known = new Map();
  s.cards.forEach((c, i) => { if (s.gone[i] || !s.seen[i]) return; if (!mem.has(i)) mem.set(i, Math.random() < keep); if (mem.get(i)) { if (!known.has(c)) known.set(c, []); known.get(c).push(i); } });
  const unseen = s.cards.map((c, i) => i).filter((i) => !s.gone[i] && !s.seen[i] && i !== s.open[0]), pick = (a) => a[Math.floor(Math.random() * a.length)];
  if (s.open.length === 1) { const a = s.open[0], mate = (known.get(s.cards[a]) || []).find((i) => i !== a); return cb(['f', mate !== undefined ? mate : unseen.length ? pick(unseen) : pick(moves(s).map((m) => m[1]))]); }
  for (const [c, l] of known) if (l.length >= 2) return cb(['f', l[0]]);
  cb(['f', unseen.length ? pick(unseen) : pick(moves(s).map((m) => m[1]))]); }
// Mặt sau thẻ vẽ sẵn một lần (độ phân giải ×3): nền tím chuyển màu, hoa văn kim cương, huy hiệu ngôi sao, viền nổi
let BK = null;
function back(w) {
  if (BK) return BK; const S = 3, c = document.createElement('canvas'); c.width = c.height = 0; c.width = (w + 8) * S; c.height = (w + 10) * S; const x = c.getContext('2d'); x.scale(S, S); x.translate(4, 4);
  x.fillStyle = 'rgba(53,45,92,.22)'; x.beginPath(); x.roundRect(1, 3, w, w, 10); x.fill();
  const g = x.createLinearGradient(0, 0, w, w); g.addColorStop(0, '#9d8cf0'); g.addColorStop(1, '#6c58bf'); x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, w, w, 10); x.fill();
  x.save(); x.beginPath(); x.roundRect(4, 4, w - 8, w - 8, 7); x.clip(); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 1.5; for (let k = -w; k < w * 2; k += 9) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + w, w); x.moveTo(k + w, 0); x.lineTo(k, w); x.stroke(); } x.restore();
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(4, 4, w - 8, w - 8, 7); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, w / 2, 11, 0, 7); x.fill(); x.fillStyle = '#f2c14e'; x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 3.4 : 8; x.lineTo(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q); } x.fill();
  x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.roundRect(3, 2, w - 6, 5, 3); x.fill();
  return (BK = c);
}
boardGame({
  hoverAt(x, y) { const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS); return c < 0 || r < 0 || c >= COLS || r >= ROWS ? null : r * COLS + c; },
  W, H, aiMove, canUndo: false, ai: { easy: [0, 0], hard: [0, 0] },
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init() { mem = new Map(); const pairs = EM.slice().sort(() => Math.random() - 0.5).slice(0, (COLS * ROWS) / 2), cards = pairs.concat(pairs).sort(() => Math.random() - 0.5); return { cards, gone: new Array(cards.length).fill(0), seen: new Array(cards.length).fill(false), open: [], pairs: [0, 0], p: 1, n: 0, wait: false, streak: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  score: (s) => s.pairs,
  extra: (s) => s.pairs[0] + ' – ' + s.pairs[1],
  click(x, y, s) { if (s.wait) return ['ok']; const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS); if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null; return ['f', r * COLS + c]; },
  onMove(m, a, b, ui, P, by) { if (m[0] === 'f') { if (b.match && b.pairs[by - 1] > a.pairs[by - 1]) { Hub.sound.play('bonus'); const i = m[1], x = OX + (i % COLS) * CS + CS / 2, y = OY + Math.floor(i / COLS) * CS + CS / 2; P.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', 16, 120, 100); if (b.streak >= 3 && (ui.mode === 'duo' || by === 1)) Hub.unlock('streak'); } else Hub.sound.tone(520, 0.04, 'sine', 0.06); } else Hub.sound.tone(300, 0.04, 'sine', 0.05); ui.flip = { i: m[1], t: 0 }; },
  tick(dt, s, ui) { if (ui.flip) ui.flip.t += dt; },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.pairs[0] >= 11) Hub.unlock('sweep'); } },
  draw(ctx, s, ui) {
    const bgG = ctx.createLinearGradient(0, 0, 0, H); bgG.addColorStop(0, '#fdf6ee'); bgG.addColorStop(1, '#f5e9dc'); ctx.fillStyle = bgG; ctx.fillRect(0, 0, W, H);
    for (const p of [1, 2]) { const x = p === 1 ? 70 : W - 70; text(ctx, (ui.net ? (p === ui.net ? T('Bạn', 'You') : T('Đối thủ', 'Rival')) : ui.mode === 'duo' ? 'P' + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')) + ': ' + s.pairs[p - 1], x, 32, 16, p === 1 ? '#7b68c8' : '#e8536f', 'center', 900); if (s.p === p) { ctx.fillStyle = p === 1 ? '#7b68c8' : '#e8536f'; ctx.fillRect(x - 40, 38, 80, 3); } }
    s.cards.forEach((c, i) => { const x = OX + (i % COLS) * CS + 4, y = OY + Math.floor(i / COLS) * CS + 4, w = CS - 8, up = s.open.includes(i);
      let sc = 1; if (ui.flip && ui.flip.i === i && ui.flip.t < 0.18) sc = Math.abs(1 - ui.flip.t / 0.09);
      ctx.save(); ctx.translate(x + w / 2, y + w / 2); ctx.scale(sc, 1);
      if (s.gone[i]) { ctx.fillStyle = s.gone[i] === 1 ? '#ece6ff' : '#ffe1ea'; ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, w, 10); ctx.fill(); ctx.globalAlpha = 0.55; }
      else if (up) { ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.roundRect(-w / 2 + 1, -w / 2 + 3, w, w, 10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, w, 10); ctx.fill(); ctx.strokeStyle = s.p === 1 ? '#7b68c8' : '#e8536f'; ctx.lineWidth = 3; ctx.stroke(); }
      else { const hv = ui.hover === i; ctx.drawImage(back(w), -w / 2 - 4, -w / 2 - 4 - (hv ? 2 : 0), w + 8, w + 10); }
      if (s.gone[i] || up) { ctx.font = '32px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c, 0, 2); ctx.textBaseline = 'alphabetic'; }
      ctx.globalAlpha = 1; ctx.restore(); });
    if (s.wait && (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1)) text(ctx, T('Không trùng – chạm để đổi lượt', 'No match – tap to pass the turn'), W / 2, H - 8, 13, '#e8536f', 'center', 900);
  }
});
