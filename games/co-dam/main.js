// Cờ Đam – cờ đam 8×8: đi chéo, bắt buộc ăn quân, ăn liên tiếp, quân tới cuối bàn thành Vua đi được cả hai chiều.
import { boardGame, Hub, T, text, orb, frame, lastMark } from './board.js';
let GS = null, GM = null, WOOD = null; const genC = (s) => (GS === s ? GM : (GS = s, GM = gen(s))); // nước đi tính một lần cho mỗi thế cờ (không tính lại mỗi khung hình)
const W = 360, H = 400, CS = 42, OX = 12, OY = 48;
const own = (v, p) => v && (v === p || v === p + 2), king = (v) => v > 2;
function gen(s) {
  const b = s.b, p = s.p, caps = [], steps = [];
  for (let i = 0; i < 64; i++) {
    if (!own(b[i], p)) continue; const k = king(b[i]), dirs = k ? [-1, 1] : [p === 1 ? -1 : 1];
    const x = i % 8, y = (i / 8) | 0;
    for (const dy of dirs) for (const dx of [-1, 1]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < 8 && ny < 8 && !b[ny * 8 + nx]) steps.push({ f: i, path: [ny * 8 + nx], cap: [] }); }
    const dfs = (pos, bb, path, cap) => {
      const px = pos % 8, py = (pos / 8) | 0; let more = false;
      for (const dy of dirs) for (const dx of [-1, 1]) {
        const mx = px + dx, my = py + dy, tx = px + 2 * dx, ty = py + 2 * dy; if (tx < 0 || ty < 0 || tx > 7 || ty > 7) continue;
        const mi = my * 8 + mx, ti = ty * 8 + tx; if (!bb[mi] || own(bb[mi], p) || bb[ti] || cap.includes(mi)) continue;
        more = true; const nb = bb.slice(); nb[ti] = nb[pos]; nb[pos] = 0;
        const crown = !k && (ty === 0 || ty === 7); if (crown) caps.push({ f: i, path: [...path, ti], cap: [...cap, mi] }); else dfs(ti, nb, [...path, ti], [...cap, mi]);
      }
      if (!more && cap.length) caps.push({ f: i, path, cap });
    };
    dfs(i, b, [], []);
  }
  return caps.length ? caps : steps;
}
const cnt = (b, p) => b.filter((v) => own(v, p)).length;
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, ai: { easy: [250, 300], hard: [1300, 5000] }, maxDepth: 120,
  init() { const b = new Array(64).fill(0); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) { if (y < 3) b[y * 8 + x] = 2; if (y > 4) b[y * 8 + x] = 1; } return { b, p: 1, quiet: 0 }; },
  turn: (s) => s.p, moves: gen,
  play(s, m) { const b = s.b.slice(), v = b[m.f]; b[m.f] = 0; for (const c of m.cap) b[c] = 0; const to = m.path[m.path.length - 1], ty = (to / 8) | 0; b[to] = !king(v) && ((v === 1 && ty === 0) || (v === 2 && ty === 7)) ? v + 2 : v; return { b, p: 3 - s.p, quiet: m.cap.length ? 0 : s.quiet + 1 }; },
  winner(s) { if (!cnt(s.b, 1)) return 2; if (!cnt(s.b, 2)) return 1; if (s.quiet >= 60) { const a = cnt(s.b, 1), c = cnt(s.b, 2); return a > c ? 1 : c > a ? 2 : 3; } return gen(s).length ? 0 : 3 - s.p; },
  judge(s) { const sc = (p) => s.b.reduce((t, v) => t + (own(v, p) ? (king(v) ? 3 : 1) : 0), 0), a = sc(1), c = sc(2); return a > c + 1 ? 1 : c > a + 1 ? 2 : 3; },
  rollout(s, ms) { const c = ms.filter((m) => m.cap.length); return (c.length ? c : ms)[Math.floor(Math.random() * (c.length || ms.length))]; },
  score: (s) => [12 - cnt(s.b, 2), 12 - cnt(s.b, 1)],
  click(x, y, s, ui) {
    const cx = Math.floor((x - OX) / CS), cy = Math.floor((y - OY) / CS); if (cx < 0 || cy < 0 || cx > 7 || cy > 7) return null; const i = cy * 8 + cx, ms = gen(s);
    if (ms.some((m) => m.f === i)) { ui.sel = i; Hub.sound.tone(700, 0.03, 'sine', 0.06); return null; }
    if (ui.sel == null) return null; return ms.find((m) => m.f === ui.sel && m.path[m.path.length - 1] === i) || null;
  },
  onMove(m, a, b, ui, P, by) { const to = m.path[m.path.length - 1]; if (m.cap.length) { for (const c of m.cap) P.burst(OX + (c % 8) * CS + CS / 2, OY + ((c / 8) | 0) * CS + CS / 2, '#f2c14e', 10, 100, 0); Hub.sound.tone(300, 0.12, 'square', 0.1); if (m.cap.length >= 3 && by === 1) Hub.unlock('triple'); } else Hub.sound.tone(500, 0.05, 'triangle', 0.1); if (king(b.b[to]) && !king(a.b[m.f]) && by === 1) Hub.unlock('king'); },
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) Hub.unlock(mode === 'hard' ? 'hard' : 'win'); },
  draw(ctx, s, ui, tg) {
    ctx.fillStyle = '#f6efe6'; ctx.fillRect(0, 0, W, H);
    frame(ctx, OX - 7, OY - 7, CS * 8 + 14, CS * 8 + 14, 10, '#8a5a34');
    if (!WOOD) { WOOD = [ctx.createLinearGradient(0, OY, 0, OY + CS * 8), ctx.createLinearGradient(0, OY, 0, OY + CS * 8)]; WOOD[0].addColorStop(0, '#f8ead2'); WOOD[0].addColorStop(1, '#eed7b0'); WOOD[1].addColorStop(0, '#bd8c5c'); WOOD[1].addColorStop(1, '#a3734a'); }
    const ms = genC(s), from = new Set(ms.map((m) => m.f)), dests = ui.sel != null ? ms.filter((m) => m.f === ui.sel) : [];
    for (let i = 0; i < 64; i++) { const x = OX + (i % 8) * CS, y = OY + ((i / 8) | 0) * CS, d = ((i % 8) + ((i / 8) | 0)) % 2; ctx.fillStyle = WOOD[d]; ctx.fillRect(x, y, CS, CS); }
    if (ui.last) for (const c of [ui.last.f, ...ui.last.path]) { ctx.fillStyle = 'rgba(242,193,78,.38)'; ctx.fillRect(OX + (c % 8) * CS, OY + ((c / 8) | 0) * CS, CS, CS); }
    if (ui.sel != null) for (const m of dests) { ctx.strokeStyle = 'rgba(108,88,191,.5)'; ctx.lineWidth = 3; ctx.setLineDash([5, 5]); ctx.lineDashOffset = -tg * 20; ctx.beginPath(); let c = m.f; ctx.moveTo(OX + (c % 8) * CS + CS / 2, OY + ((c / 8) | 0) * CS + CS / 2); for (c of m.path) ctx.lineTo(OX + (c % 8) * CS + CS / 2, OY + ((c / 8) | 0) * CS + CS / 2); ctx.stroke(); ctx.setLineDash([]); }
    const mine = ui.mode && (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1);
    for (let i = 0; i < 64; i++) { const v = s.b[i]; if (!v) continue; const x = OX + (i % 8) * CS + CS / 2, y0 = OY + ((i / 8) | 0) * CS + CS / 2, p1 = v === 1 || v === 3, lift = i === ui.sel ? 4 : 0, y = y0 - lift;
      if (from.has(i) && ui.sel == null && mine) { ctx.fillStyle = 'rgba(123,104,200,' + (0.25 + 0.15 * Math.sin(tg * 5)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y0, 20, 0, 7); ctx.fill(); }
      orb(ctx, x, y, 16.5, p1 ? '#f4f1fb' : '#4a4363'); ctx.strokeStyle = p1 ? 'rgba(123,104,200,.35)' : 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, 7); ctx.stroke();
      if (king(v)) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 3; text(ctx, '♛', x, y + 6, 17, '#f2c14e', 'center', 900); ctx.restore(); }
      if (i === ui.sel) { ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.stroke(); }
      if (ui.last && i === ui.last.path[ui.last.path.length - 1]) lastMark(ctx, x, y0, 21, tg); }
    for (const m of dests) { const c = m.path[m.path.length - 1], k = 1 + 0.15 * Math.sin(tg * 6); ctx.fillStyle = 'rgba(108,88,191,.25)'; ctx.beginPath(); ctx.arc(OX + (c % 8) * CS + CS / 2, OY + ((c / 8) | 0) * CS + CS / 2, 13 * k, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(108,88,191,.7)'; ctx.beginPath(); ctx.arc(OX + (c % 8) * CS + CS / 2, OY + ((c / 8) | 0) * CS + CS / 2, 6.5 * k, 0, 7); ctx.fill(); }
    const must = ms[0] && ms[0].cap.length; orb(ctx, 22, 26, 7, '#f4f1fb'); orb(ctx, 112, 26, 7, '#4a4363');
    text(ctx, T('Trắng ', 'White ') + cnt(s.b, 1), 34, 31, 13, '#4f4870', 'left', 900); text(ctx, T('Đen ', 'Black ') + cnt(s.b, 2), 124, 31, 13, '#4f4870', 'left', 900);
    if (must) text(ctx, T('Bắt buộc ăn!', 'Must capture!'), W - 14, 31, 12, '#e8536f', 'right', 900);
  }
});
