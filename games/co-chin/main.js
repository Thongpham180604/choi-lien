// Cờ Chín Quân – mỗi bên 9 quân. Lần lượt đặt rồi di chuyển quân theo đường kẻ; xếp 3 quân thẳng hàng (một "cối xay") thì được bắt một quân đối thủ. Còn 3 quân thì được bay tự do.
import { boardGame, Hub, T, text, orb, frame, lastMark } from './board.js';
let BG = null;
const W = 360, H = 430, OX = 30, OY = 76, U = 50;
const P = [[0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6]];
const ADJ = [[1, 9], [0, 2, 4], [1, 14], [4, 10], [1, 3, 5, 7], [4, 13], [7, 11], [4, 6, 8], [7, 12], [0, 10, 21], [3, 9, 11, 18], [6, 10, 15], [8, 13, 17], [5, 12, 14, 20], [2, 13, 23], [11, 16], [15, 17, 19], [12, 16], [10, 19], [16, 18, 20, 22], [13, 19], [9, 22], [19, 21, 23], [14, 22]];
const MILLS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23], [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23]];
const inMill = (b, i) => b[i] && MILLS.some((m) => m.includes(i) && m.every((q) => b[q] === b[i]));
const cnt = (b, p) => b.filter((v) => v === p).length;
function gen(s) {
  const b = s.b, p = s.p, e = 3 - p, o = [], place = s.hand[p - 1] > 0, fly = !place && cnt(b, p) === 3;
  const removals = (nb) => { const all = []; for (let i = 0; i < 24; i++) if (nb[i] === e) all.push(i); const free = all.filter((i) => !inMill(nb, i)); return free.length ? free : all; };
  const add = (f, t) => { const nb = b.slice(); if (f >= 0) nb[f] = 0; nb[t] = p; if (inMill(nb, t)) for (const r of removals(nb)) o.push({ f, t, r }); else o.push({ f, t, r: -1 }); };
  if (place) { for (let t = 0; t < 24; t++) if (!b[t]) add(-1, t); }
  else for (let f = 0; f < 24; f++) if (b[f] === p) for (const t of fly ? [...Array(24).keys()] : ADJ[f]) if (!b[t]) add(f, t);
  return o;
}
boardGame({
  W, H, ai: { easy: [300, 300], hard: [1500, 5000] }, maxDepth: 120,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Trắng', 'White') : T('Đen', 'Black')) : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init: () => ({ b: new Array(24).fill(0), p: 1, hand: [9, 9], n: 0 }),
  turn: (s) => s.p, moves: gen,
  play(s, m) { const b = s.b.slice(), hand = s.hand.slice(); if (m.f >= 0) b[m.f] = 0; else hand[s.p - 1]--; b[m.t] = s.p; if (m.r >= 0) b[m.r] = 0; return { b, p: 3 - s.p, hand, n: s.n + 1 }; },
  winner(s) { for (const p of [1, 2]) if (!s.hand[p - 1] && cnt(s.b, p) < 3) return 3 - p; if (s.n >= 200) { const a = cnt(s.b, 1) + s.hand[0], c = cnt(s.b, 2) + s.hand[1]; return a > c ? 1 : c > a ? 2 : 3; } return gen(s).length ? 0 : 3 - s.p; },
  judge(s) { const a = cnt(s.b, 1) + s.hand[0], c = cnt(s.b, 2) + s.hand[1]; return a > c ? 1 : c > a ? 2 : 3; },
  rollout(s, ms) { const c = ms.filter((m) => m.r >= 0), L = c.length && Math.random() < 0.8 ? c : ms; return L[Math.floor(Math.random() * L.length)]; },
  score: (s) => [cnt(s.b, 1) + s.hand[0], cnt(s.b, 2) + s.hand[1]],
  click(x, y, s, ui) {
    let i = -1; for (let k = 0; k < 24; k++) if (Math.hypot(x - OX - P[k][0] * U, y - OY - P[k][1] * U) < 22) i = k; if (i < 0) return null;
    const ms = gen(s);
    if (ui.sel && ui.sel.need) { return ms.find((m) => m.f === ui.sel.f && m.t === ui.sel.t && m.r === i) || null; }
    if (s.b[i] === s.p && s.hand[s.p - 1] === 0) { ui.sel = { f: i }; Hub.sound.tone(700, 0.03, 'sine', 0.06); return null; }
    const f = s.hand[s.p - 1] > 0 ? -1 : ui.sel ? ui.sel.f : null; if (f === null || s.b[i]) return null;
    const c = ms.filter((m) => m.f === f && m.t === i); if (!c.length) return null;
    if (c[0].r < 0) return c[0];
    ui.sel = { f, t: i, need: true }; Hub.toast(T('Cối xay! Chọn một quân đối thủ để bắt', 'Mill! Pick an opponent piece to remove')); Hub.sound.tone(880, 0.1, 'triangle', 0.12); return null;
  },
  onMove(m, a, b, ui, P2, by) { if (m.r >= 0) { P2.burst(OX + P[m.r][0] * U, OY + P[m.r][1] * U, '#f2c14e', 14, 110, 0); Hub.sound.tone(300, 0.14, 'square', 0.1); if (by === 1) Hub.unlock('mill'); } else Hub.sound.tone(520, 0.05, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (cnt(s.b, 1) + s.hand[0] >= 7) Hub.unlock('clean'); } },
  draw(ctx, s, ui, tg0) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fbf4ea'); BG.addColorStop(1, '#efe2cf'); }
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    frame(ctx, OX - 22, OY - 22, 6 * U + 44, 6 * U + 44, 18, '#e9cf9f');
    const path = () => { ctx.beginPath(); for (let i = 0; i < 24; i++) for (const j of ADJ[i]) if (j > i) { ctx.moveTo(OX + P[i][0] * U, OY + P[i][1] * U); ctx.lineTo(OX + P[j][0] * U, OY + P[j][1] * U); } };
    ctx.lineCap = 'round'; path(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.save(); ctx.translate(0, 1.5); ctx.stroke(); ctx.restore(); ctx.strokeStyle = '#8f6a40'; ctx.lineWidth = 3; ctx.stroke();
    // cối xay đang có: vệt sáng nối 3 quân
    for (const m of MILLS) { const v = s.b[m[0]]; if (v && s.b[m[1]] === v && s.b[m[2]] === v) { ctx.strokeStyle = v === 1 ? 'rgba(123,104,200,.45)' : 'rgba(232,83,111,.45)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(OX + P[m[0]][0] * U, OY + P[m[0]][1] * U); ctx.lineTo(OX + P[m[2]][0] * U, OY + P[m[2]][1] * U); ctx.stroke(); } }
    const ms = gen(s), tg = ui.sel && !ui.sel.need ? ms.filter((m) => m.f === ui.sel.f).map((m) => m.t) : s.hand[s.p - 1] > 0 ? ms.map((m) => m.t) : [];
    const rm = ui.sel && ui.sel.need ? ms.filter((m) => m.f === ui.sel.f && m.t === ui.sel.t).map((m) => m.r) : [];
    for (let i = 0; i < 24; i++) { const x = OX + P[i][0] * U, y = OY + P[i][1] * U, v = ui.sel && ui.sel.need && i === ui.sel.t ? s.p : ui.sel && ui.sel.need && i === ui.sel.f ? 0 : s.b[i];
      ctx.fillStyle = '#8f6a40'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = '#f6e7cc'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 2, 0, 7); ctx.fill();
      if (!v && tg.includes(i) && (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1)) { const k = 1 + 0.12 * Math.sin(tg0 * 5); ctx.fillStyle = 'rgba(108,88,191,.18)'; ctx.beginPath(); ctx.arc(x, y, 15 * k, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(108,88,191,.55)'; ctx.beginPath(); ctx.arc(x, y, 7 * k, 0, 7); ctx.fill(); }
      if (v) { const lift = ui.sel && ui.sel.f === i && !ui.sel.need ? 3 : 0, pop = ui.last && ui.last.t === i ? Math.min(1, 0.55 + ui.t * 4) : 1; orb(ctx, x, y - lift, 18 * pop, v === 1 ? '#f3f0fb' : '#4a4363'); ctx.strokeStyle = v === 1 ? 'rgba(123,104,200,.55)' : 'rgba(232,83,111,.7)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y - lift, 10 * pop, 0, 7); ctx.stroke();
        if (ui.last && ui.last.t === i) lastMark(ctx, x, y, 23, tg0); }
      if (rm.includes(i)) { ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 21 + 2 * Math.sin(tg0 * 8), 0, 7); ctx.stroke(); }
      if (ui.sel && ui.sel.f === i && !ui.sel.need) { ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 21, 0, 7); ctx.stroke(); } }
    const hand = (p, y) => { for (let k = 0; k < s.hand[p - 1]; k++) orb(ctx, W / 2 - 80 + k * 20, y, 8.5, p === 1 ? '#f3f0fb' : '#4a4363'); };
    hand(2, 30); hand(1, 410);
    if (s.hand[0] + s.hand[1] === 0) text(ctx, T('Giai đoạn di chuyển', 'Moving phase') + (cnt(s.b, s.p) === 3 ? T(' · được bay!', ' · flying!') : ''), W / 2, 34, 13, '#655e85', 'center', 800);
  }
});
