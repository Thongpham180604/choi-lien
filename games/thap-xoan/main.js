// Tháp Xoắn Ốc – kéo ngang để xoay tháp, cho quả bóng nảy rơi qua các khe hở. Tránh ô đỏ! Rơi liền 3 tầng sẽ có sức mạnh phá xuyên.
import { arcade, Hub, T, text, rand } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600; const RX = 128, RY = 34, GAP = 150, SEGN = 12, BY = 190, BR = 11, TAU = Math.PI * 2;
function level(i, k = 1) { if (i === 0) return { segs: new Array(SEGN).fill(1).map((v, k) => (k === 6 || k === 7 ? 0 : 1)) };
  const segs = new Array(SEGN).fill(1), g0 = Math.floor(Math.random() * SEGN), gl = Math.max(1, 3 - Math.floor(i * k / 15)); for (let k = 0; k < gl; k++) segs[(g0 + k) % SEGN] = 0;
  const reds = Math.min(k > 1.2 ? 7 : 5, Math.floor(i * k / 4)); for (let k = 0; k < reds; k++) { const j = Math.floor(Math.random() * SEGN); if (segs[j] === 1 && Math.abs(j - g0) > 1) segs[j] = 2; }
  // [w21] tầng tự xoay (Thường từ ~tầng 25, Khó/Siêu khó sớm hơn và nhanh hơn) – phải canh nhịp chứ không chỉ xoay tháp
  const sp = k >= 1 && i > 25 / k && Math.random() < Math.min(0.55, (i * k - 18) / 70) ? (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5) * (0.6 + 0.5 * k) : 0;
  return { segs, w: sp, r: 0 }; }
const frontSeg = (th, L) => { th += (L && L.r) || 0; { const a = ((Math.PI / 2 - th) % TAU + TAU) % TAU; return Math.floor(a / (TAU / SEGN)); } };
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 460, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  perks: [['shield', '🛡️', 'Khiên bóng', 'Ball shield', 'Chạm ô đỏ 1 lần không thua', 'Survive one red touch', 2, 150], ['smash', '🔥', 'Phá nhanh', 'Quick smash', 'Có sức phá xuyên sau 2 tầng', 'Smash power after 2 floors', 1, 200]],
  coins: (score) => score / 2,
  sub: () => T('Kéo ngang để xoay tháp · ← → cũng được', 'Drag sideways to spin the tower · ← → work too'),
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, shield: api.perk('shield'), smashN: 3 - api.perk('smash'), th: 0, by: 0, vy: 0, lv: [], cam: 0, score: 0, combo: 0, best: 0, drag: null, smash: false, broken: [] }; for (let i = 0; i < 60; i++) g.lv.push(level(i, g.k)); return g; },
  update(dt, g, api) {
    if (api.held.has('ArrowLeft')) g.th -= dt * 3.2; if (api.held.has('ArrowRight')) g.th += dt * 3.2;
    g.vy += 1500 * dt; const prev = g.by; g.by += g.vy * dt;
    const li = Math.floor((g.by + BR) / GAP), py = li * GAP;
    if (li >= 0 && prev + BR <= py && g.by + BR > py && g.lv[li] && !g.lv[li].gone) {
      const s = g.lv[li].segs[frontSeg(g.th, g.lv[li])];
      if (s === 0) { g.lv[li].gone = true; g.combo++; g.score += g.combo; api.P.text(W / 2, BY - 30, '+' + g.combo, '#fff'); Hub.sound.tone(500 + g.combo * 60, 0.05, 'triangle', 0.1); if (g.combo >= g.smashN) g.smash = true; }
      else if (g.smash) { g.lv[li].gone = true; g.broken.push({ y: py, t: 0, segs: g.lv[li].segs }); g.smash = false; g.combo = 0; g.score += 3; g.by = py - BR; g.vy = -560; api.shake(6); Hub.sound.play('boom'); api.P.burst(W / 2, BY + 10, '#f2c14e', 26, 200, 300); Hub.unlock('smash'); }
      else if (s === 2 && g.shield > 0) { g.shield--; g.lv[li].gone = true; g.broken.push({ y: py, t: 0, segs: g.lv[li].segs }); g.by = py - BR; g.vy = -560; Hub.sound.play('boom'); Hub.toast(T('🛡️ Khiên đỡ được!', '🛡️ Shield saved you!')); }
      else if (s === 2) { g.by = py - BR; api.P.burst(W / 2, BY, '#e8536f', 30, 220, 300); api.shake(8); Hub.vibrate(100); if (g.score >= 100) Hub.unlock('s100'); return api.end(g.score, { title: T('Chạm ô đỏ!', 'Hit a red tile!'), lines: [T('Tầng ', 'Floor ') + li] }); }
      else { g.by = py - BR; g.vy = -560; g.combo = 0; Hub.sound.tone(300, 0.04, 'sine', 0.06); api.P.burst(W / 2, BY + BR, '#c9bfe0', 4, 60, 200); }
      if (li >= 50) Hub.unlock('f50'); }
    while (g.lv.length < li + 30) g.lv.push(level(g.lv.length, g.k));
    for (let i = Math.max(0, li - 2); i < li + 8; i++) { const L = g.lv[i]; if (L && L.w) L.r += L.w * dt; }
    const target = g.by; g.cam += (target - g.cam) * Math.min(1, dt * 10); if (g.cam < target - 220) g.cam = target - 220;
    for (const b of g.broken) b.t += dt; g.broken = g.broken.filter((b) => b.t < 0.8);
  },
  down(x, y, g) { g.drag = x; }, move(x, y, d, g, api) { if (d && g.drag != null && api.state === 'run') { g.th += (x - g.drag) * 0.018; g.drag = x; } }, up(x, y, g) { g.drag = null; },
  idle(dt, g) { g.th += dt * 0.3; },
  draw(ctx, g, api) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#c9b8ff'); gr.addColorStop(1, '#f6c3d2'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const off = BY - g.cam; { const pg = ctx.createLinearGradient(W / 2 - 22, 0, W / 2 + 22, 0); pg.addColorStop(0, 'rgba(255,255,255,.35)'); pg.addColorStop(0.35, 'rgba(255,255,255,.85)'); pg.addColorStop(1, 'rgba(180,160,230,.55)'); ctx.fillStyle = pg; ctx.fillRect(W / 2 - 22, 0, 44, H); }
    const i0 = Math.max(0, Math.floor((g.cam - BY) / GAP) - 1), i1 = i0 + Math.ceil(H / GAP) + 2;
    for (let half = 0; half < 2; half++) for (let i = i1; i >= i0; i--) { const L = g.lv[i]; if (!L || L.gone) continue; const y = i * GAP + off + 6, hue = (i * 23) % 360;
      for (let k = 0; k < SEGN; k++) { const s = L.segs[k]; if (!s) continue; const a0 = k * TAU / SEGN + g.th + (L.r || 0), a1 = a0 + TAU / SEGN, mid = (a0 + a1) / 2, front = Math.sin(mid) > 0; if ((half === 0) === front) continue;
        ctx.fillStyle = s === 2 ? '#e8536f' : 'hsl(' + hue + ',55%,' + (front ? 70 : 58) + '%)'; ctx.beginPath(); ctx.ellipse(W / 2, y, RX, RY, 0, a0, a1); ctx.ellipse(W / 2, y + 14, RX, RY, 0, a1, a0, true); ctx.closePath(); ctx.fill();
        ctx.fillStyle = s === 2 ? '#f6a6c5' : 'hsl(' + hue + ',60%,' + (front ? 82 : 66) + '%)'; ctx.beginPath(); ctx.ellipse(W / 2, y, RX, RY, 0, a0, a1); ctx.ellipse(W / 2, y, RX - 44, RY - 12, 0, a1, a0, true); ctx.closePath(); ctx.fill(); }
      if (half === 1 && i === Math.floor((g.by + BR) / GAP) + 0) {} }
    for (const b of g.broken) { ctx.globalAlpha = 1 - b.t / 0.8; ctx.fillStyle = '#f2c14e'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(W / 2 + Math.cos(k) * (RX * 0.6 + b.t * 200), b.y + off + Math.sin(k) * 20 + b.t * 300, 8, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    const sy = BY + (g.by - g.cam); ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.ellipse(W / 2 + 3, sy + BR * 0.9, BR * 0.9, BR * 0.3, 0, 0, 7); ctx.fill(); { const bg = ctx.createRadialGradient(W / 2 - BR * 0.35, sy - BR * 0.4, 1, W / 2, sy, BR); bg.addColorStop(0, '#fff'); bg.addColorStop(1, g.smash ? '#e07a20' : '#ddd6f0'); ctx.fillStyle = bg; } ctx.beginPath(); ctx.arc(W / 2, sy, BR, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(W / 2 - 3.5, sy - 1, 1.8, 0, 7); ctx.arc(W / 2 + 3.5, sy - 1, 1.8, 0, 7); ctx.fill();
    if (g.smash) { ctx.strokeStyle = 'rgba(242,156,60,.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2, sy, BR + 5, 0, 7); ctx.stroke(); }
    ctx.save(); ctx.font = '900 40px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(80,50,140,.35)'; ctx.strokeText(String(g.score), W / 2, 56); ctx.restore(); text(ctx, String(g.score), W / 2, 56, 40, '#fff', 'center', 900); if (g.combo >= 2) text(ctx, '×' + g.combo, W / 2, 82, 16, '#fff6b0', 'center', 900);
  }
});
