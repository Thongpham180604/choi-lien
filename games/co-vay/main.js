// Cờ Vây 9×9 – vây đất và bắt quân. Tính điểm khu vực (quân + đất), quân Trắng được cộng 6,5 điểm (komi).
import { boardGame, Hub, T, text } from './board.js';
const N = 9, NN = 81, PASS = 81, W = 360, H = 430, G = 36, OX = 36, OY = 66, KOMI = 6.5;
const NB = []; for (let i = 0; i < NN; i++) { const x = i % N, y = (i / N) | 0, o = []; if (x) o.push(i - 1); if (x < N - 1) o.push(i + 1); if (y) o.push(i - N); if (y < N - 1) o.push(i + N); NB.push(o); }
function group(b, i) { const c = b[i], g = [i], seen = new Set(g); let libs = 0; const L = new Set(); for (let k = 0; k < g.length; k++) for (const n of NB[g[k]]) { if (!b[n]) { if (!L.has(n)) { L.add(n); libs++; } } else if (b[n] === c && !seen.has(n)) { seen.add(n); g.push(n); } } return { g, libs }; }
// thử đặt quân: trả về bàn mới + số quân bắt, hoặc null nếu phạm luật (tự sát / cướp cờ)
function tryPlay(s, i) {
  if (s.b[i] || i === s.ko) return null; const b = s.b.slice(), p = s.p, e = 3 - p; b[i] = p; let cap = 0, lastCap = -1;
  for (const n of NB[i]) if (b[n] === e) { const gr = group(b, n); if (!gr.libs) { for (const q of gr.g) b[q] = 0; cap += gr.g.length; lastCap = gr.g[0]; } }
  if (!cap && !group(b, i).libs) return null;
  const ko = cap === 1 && group(b, i).g.length === 1 && group(b, i).libs === 1 ? lastCap : -1;
  return { b, cap, ko };
}
const eye = (b, i, p) => NB[i].every((n) => b[n] === p);
function score(b) {
  let a = 0, c = 0; const seen = new Set();
  for (let i = 0; i < NN; i++) { if (b[i] === 1) a++; else if (b[i] === 2) c++; else if (!seen.has(i)) { const reg = [i], st = [i]; seen.add(i); const touch = new Set(); while (st.length) { const q = st.pop(); for (const n of NB[q]) { if (!b[n]) { if (!seen.has(n)) { seen.add(n); reg.push(n); st.push(n); } } else touch.add(b[n]); } } if (touch.size === 1) { if (touch.has(1)) a += reg.length; else c += reg.length; } } }
  return [a, c + KOMI];
}
boardGame({
  W, H, ai: { easy: [400, 300], hard: [2200, 4000] }, maxDepth: 160,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Đen', 'Black') : T('Trắng', 'White')) : p === 1 ? T('Bạn (Đen)', 'You (Black)') : T('Máy (Trắng)', 'CPU (White)')),
  init: () => ({ b: new Array(NN).fill(0), p: 1, ko: -1, passes: 0, n: 0, cap: [0, 0] }),
  turn: (s) => s.p,
  moves(s) { const o = []; for (let i = 0; i < NN; i++) if (!s.b[i] && tryPlay(s, i)) o.push(i); o.push(PASS); return o; },
  rolloutMove(s) {
    const start = Math.floor(Math.random() * NN);
    for (let k = 0; k < NN; k++) { const i = (start + k * 7) % NN; if (s.b[i] || eye(s.b, i, s.p)) continue; if (tryPlay(s, i)) return i; }
    return PASS;
  },
  play(s, m) {
    if (m === PASS) return { ...s, p: 3 - s.p, ko: -1, passes: s.passes + 1, n: s.n + 1 };
    const r = tryPlay(s, m); const cap = s.cap.slice(); cap[s.p - 1] += r.cap; return { b: r.b, p: 3 - s.p, ko: r.ko, passes: 0, n: s.n + 1, cap };
  },
  winner(s) { if (s.passes >= 2 || s.n >= 220) { const [a, c] = score(s.b); return a > c ? 1 : 2; } return 0; },
  judge(s) { const [a, c] = score(s.b); return a > c ? 1 : 2; },
  score: (s) => score(s.b).map((v) => v),
  click(x, y, s) { if (y > OY + N * G + 4 && Math.abs(x - W / 2) < 70) return PASS; const cx = Math.round((x - OX) / G), cy = Math.round((y - OY) / G); if (cx < 0 || cy < 0 || cx >= N || cy >= N) return null; return cy * N + cx; },
  onMove(m, a, b, ui, P, by) { if (m === PASS) { Hub.toast((by === 1 && ui.mode !== 'duo') ? T('Bạn bỏ lượt', 'You passed') : (ui.mode !== 'duo' ? T('Máy bỏ lượt', 'CPU passed') : T('Bỏ lượt', 'Pass'))); return; } const got = b.cap[a.p - 1] - a.cap[a.p - 1]; Hub.sound.tone(got ? 300 : 560, got ? 0.14 : 0.04, got ? 'square' : 'triangle', 0.1); if (got) { P.text(OX + (m % N) * G, OY + ((m / N) | 0) * G - 20, '+' + got, '#e8862a'); if (by === 1) Hub.unlock('capture'); } },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); const [a, c] = score(s.b); if (a - c >= 20) Hub.unlock('big'); } },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e8c68a'; ctx.beginPath(); ctx.roundRect(OX - 24, OY - 24, (N - 1) * G + 48, (N - 1) * G + 48, 10); ctx.fill();
    ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k < N; k++) { ctx.moveTo(OX, OY + k * G); ctx.lineTo(OX + (N - 1) * G, OY + k * G); ctx.moveTo(OX + k * G, OY); ctx.lineTo(OX + k * G, OY + (N - 1) * G); } ctx.stroke();
    ctx.fillStyle = '#7a5a30'; for (const [x, y] of [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]]) { ctx.beginPath(); ctx.arc(OX + x * G, OY + y * G, 3.5, 0, 7); ctx.fill(); }
    for (let i = 0; i < NN; i++) { const v = s.b[i]; if (!v) continue; const x = OX + (i % N) * G, y = OY + ((i / N) | 0) * G;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 2.5, 16, 0, 7); ctx.fill();
      const gr = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, 17); if (v === 1) { gr.addColorStop(0, '#6a6480'); gr.addColorStop(1, '#1f1b2e'); } else { gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#d8d2e6'); }
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill();
      if (ui.last === i) { ctx.strokeStyle = v === 1 ? '#fff' : '#e8536f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.stroke(); } }
    const [a, c] = score(s.b);
    text(ctx, T('Đen ', 'Black ') + a + '  ·  ' + T('Trắng ', 'White ') + c + T(' (gồm 6,5 komi)', ' (incl. 6.5 komi)'), W / 2, 30, 13, '#655e85', 'center', 800);
    text(ctx, T('Ăn: ', 'Captures: ') + s.cap[0] + ' – ' + s.cap[1], W / 2, 48, 12, '#9a92b8', 'center', 700);
    const by = OY + N * G + 2; ctx.fillStyle = '#ece6ff'; ctx.beginPath(); ctx.roundRect(W / 2 - 66, by, 132, 36, 18); ctx.fill(); text(ctx, T('Bỏ lượt', 'Pass'), W / 2, by + 24, 15, '#6c58bf', 'center', 900);
  }
});
