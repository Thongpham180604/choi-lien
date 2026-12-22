// Vòng Màu – chạm để nảy quả bóng lên. Chỉ được đi xuyên qua phần vòng cùng màu với bóng; chạm ngôi sao đổi màu để đổi màu bóng.
import { arcade, Hub, T, text, rand, pick } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
var BG = null; const TR = []; // nền dựng một lần · vệt đuôi bóng
function relay() { BG = null; } // [w20] sân co giãn
let W = 360, H = 600; const COL = ['#e8536f', '#f2c14e', '#5ad8d0', '#a17be8'], BR = 9;
function addObs(g) { const y = g.topY - 260, n = g.obs.length, k = Math.random();
  const type = n < 2 ? 'ring' : k < 0.45 ? 'ring' : k < 0.7 ? 'double' : k < 0.85 ? 'bar' : 'cross';
  const dk = g.k || 1, sp = (0.9 + Math.min(1.4 * dk, n * 0.05 * dk)) * (dk < 1 ? 0.8 : 1) * (Math.random() < 0.5 ? -1 : 1), rev = dk > 1.2 && n > 6 && Math.random() < 0.3 * dk; // [w21] Khó: vòng đổi chiều quay bất chợt
  g.obs.push({ y, type, a: rand(0, 6.28), sp, rev, rt: rand(1, 2.5), r: type === 'double' ? 95 : type === 'cross' ? 70 : 85, scored: false });
  g.sw.push({ y: y - 130, c: null }); g.topY = y; }
function segColor(a, off) { const t = ((a - off) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return Math.floor(t / (Math.PI / 2)); }
function hit(g) { const b = g.b;
  for (const o of g.obs) { const dy = b.y - o.y;
    if (o.type === 'ring' || o.type === 'double') { const rings = o.type === 'double' ? [[o.r, o.a], [o.r - 26, -o.a * 1.3]] : [[o.r, o.a]];
      for (const [r, a] of rings) { const d = Math.abs(dy); if (d > r + 8 + BR || d < r - 8 - BR) continue; const ang = dy < 0 ? -Math.PI / 2 : Math.PI / 2; if (segColor(ang, a) !== b.c) return true; } }
    else if (o.type === 'bar') { if (Math.abs(dy) < 8 + BR) { const w = W / 4, x = ((W / 2 - o.a * 60) % W + W) % W; const idx = Math.floor((((W / 2 - x) % W + W) % W) / w) % 4; if (idx !== b.c) return true; } }
    else { // chữ thập quay, tâm lệch trái
      const cx = W / 2 - 50, dx = W / 2 - cx; for (let k = 0; k < 4; k++) { const a = o.a + k * Math.PI / 2, ex = Math.cos(a), ey = Math.sin(a), t = Math.max(0, Math.min(o.r, dx * ex + dy * ey)), px = ex * t, py = ey * t; if (Math.hypot(dx - px, dy - py) < 7 + BR && k !== b.c) return true; } }
  }
  return false; }
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 560, maxW: 760, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); }, startOnTap: false,
  perks: [['shield', '🛡️', 'Khiên màu', 'Colour shield', 'Va sai màu 1 lần không thua', 'Survive one wrong colour', 2, 150], ['slow', '🐢', 'Vòng chậm', 'Slow rings', 'Vòng quay chậm hơn 7%', 'Rings spin 7% slower', 3, 60]],
  coins: (score) => score * 2,
  sub: () => T('Chạm để nảy lên · chỉ đi qua phần cùng màu', 'Tap to hop · pass only through your colour'),
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, shield: api.perk('shield'), slowK: 1 - api.perk('slow') * 0.07, inv: 0, b: { y: H - 120, vy: 0, c: 0 }, cam: 0, obs: [], sw: [], topY: H - 160, score: 0 }; for (let k = 0; k < 4; k++) addObs(g); g.b.c = segColor(-Math.PI / 2 + Math.PI, g.obs[0].a); return g; },
  update(dt, g, api) {
    const b = g.b; b.vy += 1250 * dt; b.y += b.vy * dt;
    for (const o of g.obs) { o.a += o.sp * dt * (g.slowK || 1); if (o.rev && (o.rt -= dt) <= 0) { o.sp = -o.sp; o.rt = rand(1.2, 2.6) / g.k; } }
    const want = b.y - H * 0.55; if (want < g.cam) g.cam = want;
    while (g.topY > g.cam - 400) addObs(g);
    g.obs = g.obs.filter((o) => o.y - g.cam < H + 200); g.sw = g.sw.filter((s) => s.y - g.cam < H + 100 && !s.got);
    for (const o of g.obs) if (!o.scored && b.y < o.y - o.r) { o.scored = true; g.score++; api.P.text(W / 2 + 40, b.y - g.cam, '+1', '#fff'); Hub.sound.tone(600 + (g.score % 8) * 50, 0.05, 'triangle', 0.1); if (g.score >= 10) Hub.unlock('s10'); if (g.score >= 30) Hub.unlock('s30'); if (g.score >= 60) Hub.unlock('s60'); }
    for (const s of g.sw) if (!s.got && Math.abs(b.y - s.y) < 18) { s.got = true; let c; do c = Math.floor(Math.random() * 4); while (c === b.c); b.c = c; api.P.burst(W / 2, b.y - g.cam, COL[c], 12, 140, 0); Hub.sound.tone(990, 0.06, 'sine', 0.1); }
    g.inv = Math.max(0, g.inv - dt); if (hit(g) && g.inv <= 0 && g.shield > 0 && !(b.y - g.cam > H + 20)) { g.shield--; g.inv = 1.2; Hub.sound.play('boom'); Hub.toast(T('🛡️ Khiên đỡ được!', '🛡️ Shield saved you!')); }
    else if ((hit(g) && g.inv <= 0) || b.y - g.cam > H + 20) { api.P.burst(W / 2, b.y - g.cam, COL[b.c], 40, 260, 300); api.shake(8); Hub.vibrate(80); api.end(g.score, { title: T('Va phải màu khác!', 'Wrong colour!') }); }
  },
  down(x, y, g) { g.b.vy = -420; Hub.sound.tone(420, 0.03, 'sine', 0.06); },
  key(c, g) { if (c === 'Space' || c === 'ArrowUp' || c === 'Enter') g.b.vy = -420; },
  idle(dt, g) { for (const o of g.obs) o.a += o.sp * dt; },
  draw(ctx, g, api) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#1a1530'); BG.addColorStop(1, '#2b2248'); }
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    // bụi sao thị sai: trôi chậm hơn camera tạo chiều sâu
    for (let k = 0; k < 30; k++) { const x = (k * 71) % W, y = ((k * 113 - g.cam * 0.35) % H + H) % H; ctx.fillStyle = 'rgba(255,255,255,' + (0.12 + (k % 4) * 0.06).toFixed(2) + ')'; ctx.fillRect(x, y, 2, 2); }
    ctx.save(); ctx.translate(0, -g.cam);
    // vệt đuôi bóng
    if (TR.length && Math.abs(TR[TR.length - 1] - g.b.y) > 120) TR.length = 0; TR.push(g.b.y); if (TR.length > 10) TR.shift();
    for (let i = 0; i < TR.length - 1; i++) { ctx.globalAlpha = (i + 1) / TR.length * 0.3; ctx.fillStyle = COL[g.b.c]; ctx.beginPath(); ctx.arc(W / 2, TR[i], BR * (0.5 + 0.5 * (i + 1) / TR.length), 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    for (const o of g.obs) { if (o.type === 'ring' || o.type === 'double') { const rings = o.type === 'double' ? [[o.r, o.a], [o.r - 26, -o.a * 1.3]] : [[o.r, o.a]]; for (const [r, a] of rings) for (let k = 0; k < 4; k++) { ctx.strokeStyle = COL[k]; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(W / 2, o.y, r, a + k * Math.PI / 2 + 0.02, a + (k + 1) * Math.PI / 2 - 0.02); ctx.stroke(); } }
      else if (o.type === 'bar') { const w = W / 4, x0 = ((W / 2 - o.a * 60) % W + W) % W; for (let k = -1; k < 5; k++) { ctx.fillStyle = COL[((k % 4) + 4) % 4]; ctx.fillRect(x0 + k * w - W, o.y - 7, w - 2, 14); ctx.fillRect(x0 + k * w, o.y - 7, w - 2, 14); } }
      else { const cx = W / 2 - 50; ctx.lineCap = 'round'; for (let k = 0; k < 4; k++) { const a = o.a + k * Math.PI / 2; ctx.strokeStyle = COL[k]; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(cx, o.y); ctx.lineTo(cx + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r); ctx.stroke(); } ctx.lineCap = 'butt'; } }
    for (const s of g.sw) { for (let k = 0; k < 4; k++) { ctx.fillStyle = COL[k]; ctx.beginPath(); ctx.moveTo(W / 2, s.y); ctx.arc(W / 2, s.y, 11, k * Math.PI / 2 + api.t * 2, (k + 1) * Math.PI / 2 + api.t * 2); ctx.fill(); } }
    ctx.globalAlpha = 0.25; ctx.fillStyle = COL[g.b.c]; ctx.beginPath(); ctx.arc(W / 2, g.b.y, BR * 1.9, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = COL[g.b.c]; ctx.beginPath(); ctx.arc(W / 2, g.b.y, BR, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(W / 2 - 3, g.b.y - 3, 3, 0, 7); ctx.fill();
    ctx.restore(); text(ctx, String(g.score), 20, 44, 30, '#fff', 'left', 900);
  }
});
