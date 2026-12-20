// Cờ Gánh – cờ dân gian Việt Nam trên bàn 5×5 có đường chéo. Đi một bước theo đường kẻ; đứng giữa hai quân địch thì "gánh" cả hai về phe mình; quân địch bị vây hết đường thì bị "chẹt" đổi màu.
import { boardGame, Hub, T, text, orb, frame, lastMark } from './board.js';
const W = 360, H = 400, G = 70, OX = 40, OY = 70;
const xy = (i) => [i % 5, (i / 5) | 0];
const NB = []; for (let i = 0; i < 25; i++) { const [x, y] = xy(i), o = []; const dg = (x + y) % 2 === 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], ...(dg ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [])]) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < 5 && b < 5) o.push(b * 5 + a); } NB.push(o); }
// cặp đối xứng qua một điểm (để gánh)
const PAIRS = NB.map((n, i) => { const [x, y] = xy(i), o = []; for (const a of n) { const [ax, ay] = xy(a), bx = 2 * x - ax, by = 2 * y - ay; const b = by * 5 + bx; if (bx >= 0 && by >= 0 && bx < 5 && by < 5 && n.includes(b) && a < b) o.push([a, b]); } return o; });
function capture(b, to, p) {
  const e = 3 - p; let got = 0;
  for (const [a, c] of PAIRS[to]) if (b[a] === e && b[c] === e) { b[a] = p; b[c] = p; got += 2; }
  // chẹt: nhóm quân địch không còn ô trống kề
  const seen = new Set();
  for (let i = 0; i < 25; i++) { if (b[i] !== e || seen.has(i)) continue; const grp = [i], st = [i]; seen.add(i); let free = false;
    while (st.length) { const c = st.pop(); for (const n of NB[c]) { if (!b[n]) free = true; else if (b[n] === e && !seen.has(n)) { seen.add(n); grp.push(n); st.push(n); } } }
    if (!free) { for (const g of grp) b[g] = p; got += grp.length; } }
  return got;
}
const cnt = (b, p) => b.filter((v) => v === p).length;
boardGame({
  W, H, ai: { easy: [250, 400], hard: [1300, 7000] }, maxDepth: 80,
  init() { const b = new Array(25).fill(0); [0, 1, 2, 3, 4, 5, 9, 10].forEach((i) => (b[i] = 2)); [14, 15, 19, 20, 21, 22, 23, 24].forEach((i) => (b[i] = 1)); return { b, p: 1, n: 0 }; },
  turn: (s) => s.p,
  moves(s) { const o = []; for (let i = 0; i < 25; i++) if (s.b[i] === s.p) for (const n of NB[i]) if (!s.b[n]) o.push([i, n]); return o; },
  play(s, [f, t]) { const b = s.b.slice(); b[t] = b[f]; b[f] = 0; capture(b, t, s.p); return { b, p: 3 - s.p, n: s.n + 1 }; },
  winner(s) { if (!cnt(s.b, 1)) return 2; if (!cnt(s.b, 2)) return 1; if (s.n >= 160) { const a = cnt(s.b, 1), c = cnt(s.b, 2); return a > c ? 1 : c > a ? 2 : 3; } return 0; },
  pass: (s) => ({ ...s, p: 3 - s.p }),
  judge(s) { const a = cnt(s.b, 1), c = cnt(s.b, 2); return a > c + 1 ? 1 : c > a + 1 ? 2 : 3; },
  score: (s) => [cnt(s.b, 1), cnt(s.b, 2)],
  click(x, y, s, ui) { const cx = Math.round((x - OX) / G), cy = Math.round((y - OY) / G); if (cx < 0 || cy < 0 || cx > 4 || cy > 4 || Math.hypot(x - OX - cx * G, y - OY - cy * G) > 30) return null; const i = cy * 5 + cx;
    if (s.b[i] === s.p) { ui.sel = i; Hub.sound.tone(700, 0.03, 'sine', 0.06); return null; } if (ui.sel == null) return null; return [ui.sel, i]; },
  onMove(m, a, b, ui, P, by) { const got = cnt(b.b, a.p) - cnt(a.b, a.p); if (got > 0) { const [x, y] = xy(m[1]); P.burst(OX + x * G, OY + y * G, a.p === 1 ? '#7b68c8' : '#e8536f', 14, 120, 0); P.text(OX + x * G, OY + y * G - 26, '+' + got, '#e8862a'); Hub.sound.tone(760, 0.12, 'triangle', 0.14); if (by === 1 && got >= 4) Hub.unlock('big'); if (by === 1) Hub.unlock('ganh'); } else Hub.sound.tone(480, 0.05, 'triangle', 0.08); },
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) Hub.unlock(mode === 'hard' ? 'hard' : 'win'); },
  draw(ctx, s, ui, tg) {
    ctx.fillStyle = '#f7efe1'; ctx.fillRect(0, 0, W, H);
    frame(ctx, OX - 30, OY - 30, 4 * G + 60, 4 * G + 60, 20, '#ecd2a2');
    ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 25; i++) for (const n of NB[i]) if (n > i) { const [x, y] = xy(i), [a, b] = xy(n); ctx.moveTo(OX + x * G, OY + y * G); ctx.lineTo(OX + a * G, OY + b * G); }
    ctx.save(); ctx.translate(0, 1.5); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); ctx.strokeStyle = '#8f6a40'; ctx.lineWidth = 3; ctx.stroke();
    const legal = ui.sel != null ? NB[ui.sel].filter((n) => !s.b[n]) : [], k = 1 + 0.15 * Math.sin(tg * 6);
    for (const n of legal) { const [x, y] = xy(n); ctx.fillStyle = 'rgba(108,88,191,.22)'; ctx.beginPath(); ctx.arc(OX + x * G, OY + y * G, 17 * k, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(108,88,191,.7)'; ctx.beginPath(); ctx.arc(OX + x * G, OY + y * G, 8 * k, 0, 7); ctx.fill(); }
    for (let i = 0; i < 25; i++) { const v = s.b[i]; if (!v) continue; const [x, y] = xy(i), px = OX + x * G, lift = i === ui.sel ? 5 : 0, py = OY + y * G - lift, fresh = ui.last && ui.last.includes(i) ? Math.min(1, 0.6 + ui.t * 3) : 1;
      orb(ctx, px, py, 21 * fresh, v === 1 ? '#7b68c8' : '#e8536f');
      if (i === ui.sel) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 26, 0, 7); ctx.stroke(); } }
    if (ui.last) for (const c of ui.last) { const [x, y] = xy(c); lastMark(ctx, OX + x * G, OY + y * G, 27, tg); }
    orb(ctx, W / 2 - 66, 24, 8, '#7b68c8'); orb(ctx, W / 2 + 22, 24, 8, '#e8536f');
    text(ctx, T('Tím ', 'Purple ') + cnt(s.b, 1), W / 2 - 54, 30, 15, '#4f4870', 'left', 900); text(ctx, T('Hồng ', 'Pink ') + cnt(s.b, 2), W / 2 + 34, 30, 15, '#4f4870', 'left', 900);
  }
});
