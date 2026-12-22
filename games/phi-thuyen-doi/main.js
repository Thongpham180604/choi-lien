// Phi Thuyền Đối Đầu – hai phi thuyền đấu súng giữa bãi thiên thạch. Mỗi hiệp 3 máu; nhặt khiên ⛨ và đạn ba ✦ rơi giữa trận.
import { duel, Hub, T } from './duel.js';
import { baked, glow, icon } from './kit.js';
// Tinh vân dựng sẵn (vẽ một lần): hai đám mây khí tím/hồng + bụi sao mịn
let SPACE = null; const paintS = (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#160f30'); g.addColorStop(1, '#0d1630'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of [[70, 140, 200, 'rgba(232,83,111,.20)'], [300, 460, 230, 'rgba(123,104,200,.26)'], [200, 300, 160, 'rgba(90,216,208,.08)']]) { const n = c.createRadialGradient(x, y, 0, x, y, r); n.addColorStop(0, col); n.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = n; c.fillRect(0, 0, W, H); }
  for (let i = 0; i < 260; i++) { const x = (i * 7919) % W, y = (i * 104729) % H, a = 0.15 + ((i * 31) % 10) / 22; c.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; c.fillRect(x, y, i % 9 ? 1 : 1.6, i % 9 ? 1 : 1.6); } };
function rockPath(ctx, r, seed) { ctx.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, q = r * (0.84 + 0.16 * Math.sin(seed * 7 + k * 2.3)); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); }
let W = 360, H = 600; const SR = 14;
function relay() { SPACE = baked(W, H, paintS); } // [w20] sân co giãn
relay();
const wrap = (o) => { if (o.x < 0) o.x += W; if (o.x > W) o.x -= W; if (o.y < 0) o.y += H; if (o.y > H) o.y -= H; };
duel({
  fluid: { minH: 460, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; relay(); },
  W, H, aiSlow: true, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Kéo để bay (thuyền tự quay theo), chạm nhanh để bắn · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to fly (ship turns to match), tap to fire · P1 WASD + Space · P2 arrows + Enter') : T('Kéo hoặc phím để bay, chạm/Space để bắn', 'Drag or keys to fly, tap/Space to fire')),
  init: () => ({ s: [], shots: [], rocks: [], items: [], t: 0, stars: Array.from({ length: 60 }, () => [Math.random() * W, Math.random() * H, Math.random()]) }),
  round(g) { g.s = [{ x: W / 2, y: H - 90, a: -Math.PI / 2, vx: 0, vy: 0, hp: 3, cd: 0, inv: 1, sh: 0, tri: 0 }, { x: W / 2, y: 90, a: Math.PI / 2, vx: 0, vy: 0, hp: 3, cd: 0, inv: 1, sh: 0, tri: 0 }]; g.shots = []; g.items = []; g.t = 0;
    g.rocks = Array.from({ length: 4 }, (_, k) => ({ x: 60 + k * 80, y: H / 2 + (k % 2 ? 50 : -50), vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r: 18 + Math.random() * 10, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 1.2, seed: Math.random() * 9 })); },
  update(dt, g, ctl, api) {
    g.t += dt;
    if (Math.random() < dt * 0.12 && g.items.length < 2) g.items.push({ x: 40 + Math.random() * (W - 80), y: H / 2 + (Math.random() - 0.5) * 200, k: Math.random() < 0.5 ? 'sh' : 'tri', t: 8 });
    g.s.forEach((s, i) => { const c = ctl[i], m = Math.hypot(c.x, c.y); s.cd -= dt; s.inv -= dt; s.sh -= dt; s.tri -= dt;
      s.thr = m > 0.2 ? m : 0; if (m > 0.2) { const ta = Math.atan2(c.y, c.x); let d = ta - s.a; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; s.a += Math.max(-7 * dt, Math.min(7 * dt, d)); s.vx += Math.cos(s.a) * 340 * m * dt; s.vy += Math.sin(s.a) * 340 * m * dt; }
      const k = Math.exp(-1.2 * dt); s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt; wrap(s);
      if ((c.a || (c.hold && !c.pos && i === 1 && !api.cpu())) && s.cd <= 0) { s.cd = 0.32; const spread = s.tri > 0 ? [-0.22, 0, 0.22] : [0]; for (const o of spread) g.shots.push({ x: s.x + Math.cos(s.a) * 16, y: s.y + Math.sin(s.a) * 16, vx: Math.cos(s.a + o) * 420 + s.vx * 0.5, vy: Math.sin(s.a + o) * 420 + s.vy * 0.5, o: i, t: 1.4 }); api.sound.tone(i ? 700 : 820, 0.04, 'square', 0.05); }
      for (const it of g.items) if (!it.got && Math.hypot(it.x - s.x, it.y - s.y) < 22) { it.got = 1; if (it.k === 'sh') s.sh = 5; else s.tri = 6; api.sound.tone(990, 0.1, 'sine', 0.1); } });
    g.items = g.items.filter((it) => !it.got && (it.t -= dt) > 0);
    for (const r of g.rocks) { r.rot = (r.rot || 0) + (r.vr || 0) * dt; r.x += r.vx * dt; r.y += r.vy * dt; wrap(r); for (const s of g.s) { const dx = s.x - r.x, dy = s.y - r.y, d = Math.hypot(dx, dy); if (d < r.r + SR && d > 0) { s.x = r.x + dx / d * (r.r + SR); s.y = r.y + dy / d * (r.r + SR); s.vx = dx / d * 150; s.vy = dy / d * 150; } } }
    for (const b of g.shots) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; wrap(b); if (g.rocks.some((r) => Math.hypot(b.x - r.x, b.y - r.y) < r.r)) { b.t = 0; api.P.spark(b.x, b.y, '#c9c0e8', 4, 140); }
      const tg = g.s[1 - b.o]; if (b.t > 0 && Math.hypot(b.x - tg.x, b.y - tg.y) < SR + 2) { b.t = 0; if (tg.sh > 0 || tg.inv > 0) { api.P.burst(b.x, b.y, '#5ad8d0', 6, 80, 0); continue; } tg.hp--; tg.inv = 0.6; api.P.burst(tg.x, tg.y, '#f29c3c', 16, 150, 0); api.P.spark(tg.x, tg.y, '#ffe2a8', 10, 260); api.P.ring(tg.x, tg.y, '#ffb36b', 36, 0.35); Hub.vibrate && Hub.vibrate(30); api.sound.tone(160, 0.14, 'sawtooth', 0.1);
        if (tg.hp <= 0) { api.P.burst(tg.x, tg.y, b.o ? '#7b68c8' : '#e8536f', 30, 220, 0); api.P.ring(tg.x, tg.y, '#fff', 80, 0.6); api.sound.tone(70, 0.5, 'sawtooth', 0.14); if (b.o === 0 && g.s[0].hp === 3 && api.cpu()) Hub.unlock('flawless'); return api.point(b.o, T('Hạ gục!', 'Shot down!')); } } }
    g.shots = g.shots.filter((b) => b.t > 0);
  },
  ai(g, dt, L = 5) { const me = g.s[1], op = g.s[0]; let dx = op.x - me.x, dy = op.y - me.y; const d = Math.hypot(dx, dy) || 1; const lead = L >= 4 ? d / 420 : 0; const tx = op.x + op.vx * lead - me.x, ty = op.y + op.vy * lead - me.y; const ta = Math.atan2(ty, tx);
    let mx = tx / d, my = ty / d; if (d < 140) { mx = -mx * 0.6 + my * 0.5; my = -my * 0.6 - mx * 0.5; }
    const it = g.items[0]; if (it && Math.hypot(it.x - me.x, it.y - me.y) < 160) { const ix = it.x - me.x, iy = it.y - me.y, id = Math.hypot(ix, iy) || 1; mx = ix / id; my = iy / id; }
    let da = ta - me.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; return { x: mx * 0.8, y: my * 0.8, a: Math.abs(da) < 0.36 - 0.015 * L && Math.random() < 0.14 + 0.04 * L }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    SPACE(ctx); for (const [x, y, z] of g.stars) { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + z * 0.6 * (0.6 + 0.4 * Math.sin(t * (1 + z * 3) + x))).toFixed(2) + ')'; ctx.fillRect(x, y, 1 + z, 1 + z); }
    for (const r of g.rocks) { ctx.save(); ctx.translate(r.x, r.y); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(4, 5, r.r, 0, 7); ctx.fill(); ctx.rotate(r.rot || 0); const rg = ctx.createRadialGradient(-r.r * 0.4, -r.r * 0.4, 2, 0, 0, r.r * 1.1); rg.addColorStop(0, '#8d82b0'); rg.addColorStop(1, '#3e365c'); ctx.fillStyle = rg; rockPath(ctx, r.r, r.seed || 1); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(30,24,52,.45)'; for (const [cx, cy, cr] of [[0.3, -0.2, 0.26], [-0.35, 0.3, 0.18], [0.1, 0.45, 0.12]]) { ctx.beginPath(); ctx.arc(cx * r.r, cy * r.r, cr * r.r, 0, 7); ctx.fill(); } ctx.restore(); }
    for (const it of g.items) { ctx.globalAlpha = it.t < 2 && t % 0.3 < 0.15 ? 0.4 : 1; const c = it.k === 'sh' ? '#5ad8d0' : '#f2c14e'; glow(ctx, it.x, it.y, 26, c, 0.5); ctx.fillStyle = 'rgba(20,16,40,.85)'; ctx.beginPath(); ctx.arc(it.x, it.y, 13, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke(); icon(ctx, it.k === 'sh' ? 'shield' : 'spread', it.x, it.y + (it.k === 'sh' ? 0 : 1), 8, { c }); ctx.globalAlpha = 1; }
    ctx.lineCap = 'round'; for (const b of g.shots) { const c = b.o ? '#ff9db3' : '#c9b8ff', sp = Math.hypot(b.vx, b.vy) || 1; ctx.strokeStyle = c; ctx.globalAlpha = 0.35; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / sp * 14, b.y - b.vy / sp * 14); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / sp * 8, b.y - b.vy / sp * 8); ctx.stroke(); }
    g.s.forEach((s, i) => { if (s.inv > 0 && t % 0.16 < 0.08) return; const col = i ? '#e8536f' : '#7b68c8', lt = i ? '#ffb3c2' : '#c9bdf5'; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      if (s.thr) { const fl = SR * (0.7 + s.thr * 0.8 + Math.sin(t * 40) * 0.15); const fg = ctx.createLinearGradient(-SR * 0.5, 0, -SR * 0.5 - fl, 0); fg.addColorStop(0, '#fff6c8'); fg.addColorStop(0.4, '#f29c3c'); fg.addColorStop(1, 'rgba(232,83,111,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-SR * 0.55, -5); ctx.lineTo(-SR * 0.55 - fl, 0); ctx.lineTo(-SR * 0.55, 5); ctx.closePath(); ctx.fill(); }
      const hg = ctx.createLinearGradient(0, -SR, 0, SR); hg.addColorStop(0, lt); hg.addColorStop(0.5, col); hg.addColorStop(1, '#2b2350'); ctx.fillStyle = hg; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(SR + 3, 0); ctx.lineTo(-SR * 0.2, -SR * 0.45); ctx.lineTo(-SR, -SR * 0.9); ctx.lineTo(-SR * 0.55, 0); ctx.lineTo(-SR, SR * 0.9); ctx.lineTo(-SR * 0.2, SR * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#bff3ff'; ctx.beginPath(); ctx.ellipse(SR * 0.25, 0, 4.5, 2.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(SR * 0.2, -1.4, 2.5, 1.2); ctx.restore();
      if (s.sh > 0) { glow(ctx, s.x, s.y, SR + 14, '#5ad8d0', 0.35); ctx.strokeStyle = 'rgba(90,216,208,' + (0.6 + 0.3 * Math.sin(t * 10)).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, SR + 8, 0, 7); ctx.stroke(); }
      if (s.tri > 0) { ctx.strokeStyle = 'rgba(242,193,78,.6)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.x, s.y, SR + 12, t * 3, t * 3 + 6.283); ctx.stroke(); ctx.setLineDash([]); }
      for (let k = 0; k < 3; k++) { ctx.fillStyle = k < s.hp ? (i ? '#e8536f' : '#7b68c8') : 'rgba(255,255,255,.2)'; ctx.fillRect(s.x - 15 + k * 11, s.y + (i ? -26 : 22), 9, 4); } });
  }
});
