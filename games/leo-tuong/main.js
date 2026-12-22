// Bông Leo Tường – bám tường mà leo, chạm để bật sang tường đối diện, chạm giữa không trung để quay đầu. Né gai, né chim, nhặt xu.
import { arcade, Hub, T, text, bong, rand, irand, pick, clamp, icon, hud } from './arcade.js';
let W = 360, WL = 34, WR = W - 34; const H = 600, PY = 430, R = 15; // [w20] sân rộng: khe leo giữ 360, hai bức tường dày ra hai bên
const WT = {};
// [w20] mảng tường lặp chu kỳ 120: gạch so le có sắc độ, mép ngoài tối dần, tường dày có cửa sổ (đêm sáng đèn)
function wallTile(w, side, night) { const key = Math.round(w) + ':' + side + ':' + night; let c = WT[key]; if (c) return c; const S = 2, th = H + 120; c = document.createElement('canvas'); c.width = Math.ceil(w * S); c.height = th * S; const x = c.getContext('2d'); x.scale(S, S);
  const bg = x.createLinearGradient(side ? w : 0, 0, side ? 0 : w, 0); bg.addColorStop(0, night ? '#3a3262' : '#b29fdc'); bg.addColorStop(1, night ? '#4c4374' : '#cbbbea'); x.fillStyle = bg; x.fillRect(0, 0, w, th);
  let sd = 3 + side; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < th; y += 30) { const sh = ((y / 30) & 1) ? 17 : 0; for (let bx = (side ? 0 : w - 34 * Math.ceil(w / 34)) - 34 + sh; bx < w; bx += 34) { const t = r(); if (t < 0.3) { x.fillStyle = t < 0.15 ? 'rgba(255,255,255,.08)' : 'rgba(20,10,50,.06)'; x.fillRect(bx + 2, y + 2, 32, 28); } }
    x.fillStyle = night ? '#322a58' : '#a693d6'; x.fillRect(0, y, w, 2.5); for (let bx = (side ? 0 : w - 34 * Math.ceil(w / 34)) - 34 + sh; bx < w; bx += 34) if (bx > 0) x.fillRect(bx, y, 2.5, 30);
    x.fillStyle = night ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.32)'; x.fillRect(2, y + 3, w - 4, 2); }
  if (w > 100) for (let wy = 30; wy < th; wy += 120) for (let wx = side ? 58 : w - 58 - 22; side ? wx < w - 34 : wx > 12; wx += side ? 86 : -86) { const lit = night && r() < 0.7;
    x.fillStyle = night ? '#2a2348' : '#8f7cc4'; x.beginPath(); x.roundRect(wx - 4, wy - 4, 30, 46, [15, 15, 3, 3]); x.fill();
    const gl = x.createLinearGradient(0, wy, 0, wy + 38); gl.addColorStop(0, lit ? '#ffe9a8' : night ? '#3d3566' : '#d6efff'); gl.addColorStop(1, lit ? '#f2b44e' : night ? '#2c2650' : '#9fd0f0'); x.fillStyle = gl; x.beginPath(); x.roundRect(wx, wy, 22, 38, [11, 11, 2, 2]); x.fill();
    x.fillStyle = night ? '#2a2348' : '#8f7cc4'; x.fillRect(wx + 10, wy, 2, 38); x.fillRect(wx, wy + 18, 22, 2); x.fillStyle = night ? '#5a5088' : '#e8e0fa'; x.fillRect(wx - 6, wy + 38, 34, 4);
    if (lit) { const hl = x.createRadialGradient(wx + 11, wy + 18, 2, wx + 11, wy + 18, 40); hl.addColorStop(0, 'rgba(255,220,140,.28)'); hl.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = hl; x.fillRect(wx - 30, wy - 22, 82, 82); } }
  WT[key] = c; return c; }
const wx = (s) => (s ? WR - R : WL + R);
arcade({
  wide: 1100, resize(w) { W = w; WL = (w - 360) / 2 + 34; WR = w - WL; },
  perks: [['shield', '🛡️', 'Khiên', 'Shield', 'Bắt đầu với 1 khiên đỡ đòn', 'Start with a shield that absorbs a hit', 2, 100], ['magnet', '🧲', 'Nam châm', 'Magnet', 'Hút xu từ xa hơn', 'Pull coins from farther away', 3, 50], ['calm', '🐢', 'Bình tĩnh', 'Steady', 'Tốc độ ban đầu chậm hơn 6%', 'Start 6% slower', 3, 60]],
  coins: (s, g) => s / 8 + g.coins,
  W, H, modes: [['day', 'Ban ngày', 'Day'], ['night', 'Ban đêm', 'Night']],
  sub: (m) => (m === 'night' ? T('Nhanh hơn, nhiều chim hơn · điểm x1.5', 'Faster, more birds · score ×1.5') : T('Chạm để bật sang tường kia · chạm giữa không trung để quay đầu', 'Tap to jump across · tap mid-air to turn back')),
  init: (mode, api) => ({ mode, s: 0, j: 0, dir: 0, jt: 0, v: (mode === 'night' ? 230 : 190) * (1 - api.perk('calm') * 0.06), h: 0, obs: [], items: [], gen: 200, shield: api.perk('shield'), mag: 30 + api.perk('magnet') * 22, coins: 0, flips: 0, score: 0, hit: 0, sq: 0 }),
  down(x, y, g) { tap(g); },
  key(c, g) { if (c === 'Space' || c === 'ArrowUp' || c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyW') tap(g); },
  update(dt, g, api) { g.v += dt * (g.mode === 'night' ? 2.2 : 1.6); g.h += g.v * dt; g.hit -= dt; g.sq = Math.max(0, g.sq - dt * 3);
    g.score = Math.floor(g.h / 10 * (g.mode === 'night' ? 1.5 : 1)); if (g.h / 10 >= 200) Hub.unlock('m200'); if (g.h / 10 >= 800) Hub.unlock('m800');
    if (g.dir) { g.j += g.dir * dt / 0.32; if (g.j <= 0 || g.j >= 1) { g.j = clamp(g.j, 0, 1); g.s = g.j > 0.5 ? 1 : 0; g.dir = 0; g.sq = 0.4; Hub.sound.tone(300, 0.03, 'sine', 0.05); } }
    const px = WL + R + (WR - WL - 2 * R) * g.j, air = g.dir !== 0, arc = air ? Math.sin(g.j * Math.PI) * 26 : 0, py = PY - arc; g.px = px; g.py = py;
    g.gen -= g.v * dt; if (g.gen <= 0) { const diff = Math.min(1, g.h / 18000); g.gen = rand(150, 240) * (1.1 - diff * 0.35);
      const r = Math.random(); if (r < 0.62) { const o = { t: 'spike', s: irand(0, 1), y: -80, h: rand(50, 90 + diff * 50) }; g.obs.push(o); g.gen = Math.max(g.gen, o.h + 60); } else if (r < 0.62 + 0.2 + diff * 0.1 * (g.mode === 'night' ? 2 : 1)) g.obs.push({ t: 'bird', x: rand(WL + 56, WR - 56), y: -40, vx: pick([-1, 1]) * rand(50, 90 + diff * 60) });
      if (Math.random() < 0.55) { const n = irand(3, 5), x0 = rand(WL + 56, WR - 56); for (let k = 0; k < n; k++) g.items.push({ t: Math.random() < 0.05 ? 'star' : 'coin', x: x0, y: -120 - k * 26 }); } }
    for (const o of g.obs) { o.y += g.v * dt; if (o.t === 'bird') { o.x += o.vx * dt; if (o.x < WL + 30 || o.x > WR - 30) o.vx = -o.vx; } }
    for (const it of g.items) { it.y += g.v * dt; const d = Math.hypot(it.x - px, it.y - py); if (d < g.mag + 20) { it.x += (px - it.x) * Math.min(1, dt * 8); it.y += (py - it.y) * Math.min(1, dt * 8); } if (d < R + 10) { it.got = true; if (it.t === 'star') { g.shield++; Hub.sound.play('bonus'); api.P.text(px, py - 30, '🛡️ +1', '#4a8fe0'); } else { g.coins++; Hub.sound.tone(990, 0.04, 'triangle', 0.06); if (g.coins >= 50) Hub.unlock('c50'); } } }
    g.items = g.items.filter((i) => !i.got && i.y < H + 40); g.obs = g.obs.filter((o) => o.y < H + 120 && !o.gone);
    if (g.hit > 0) return;
    for (const o of g.obs) { let hit = false; if (o.t === 'spike') hit = !air && g.s === o.s && py > o.y - R + 4 && py < o.y + o.h + R - 4; else hit = Math.hypot(o.x - px, o.y - py) < R + 13;
      if (hit) { if (g.shield > 0) { g.shield--; g.hit = 1; o.gone = o.t === 'bird'; api.shake(5); Hub.sound.tone(220, 0.1, 'square', 0.07); api.P.burst(px, py, '#4a8fe0', 16, 160, 100); return; }
        api.shake(8); Hub.vibrate(80); api.P.burst(px, py, '#fff', 24, 200, 300); return api.end(g.score, { title: o.t === 'spike' ? T('Dính gai!', 'Spiked!') : T('Va phải chim!', 'Bird strike!'), lines: [T('Độ cao: ', 'Height: ') + Math.floor(g.h / 10) + ' m', T('Xu nhặt: ', 'Coins picked: ') + g.coins] }); } } },
  draw(ctx, g, api) { const night = g.mode === 'night', off = g.h % 60;
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, night ? '#2c2650' : '#bfe6ff'); sky.addColorStop(1, night ? '#5a4f8a' : '#fdf4ff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (night) { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 24; k++) ctx.fillRect((k * 97) % W, ((k * 53 + g.h * 0.1) % H), 2, 2); } else { ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 4; k++) { const y = ((k * 170 + g.h * 0.25) % (H + 100)) - 50; ctx.beginPath(); ctx.arc(WL + 76 + k * 50 % 140, y, 22, 0, 7); ctx.arc(WL + 106 + k * 50 % 140, y - 8, 26, 0, 7); ctx.arc(WL + 136 + k * 50 % 140, y, 20, 0, 7); ctx.fill(); } }
    const boff = g.h % 30;
    for (const [x0, x1, side] of [[0, WL, 0], [WR, W, 1]]) { const w = x1 - x0; ctx.drawImage(wallTile(w, side, night), x0, (g.h % 120) - 120, w, H + 120); // [w20] tường vẽ sẵn (gạch, cửa sổ, đèn) – 1 lệnh mỗi bên
      const eg = ctx.createLinearGradient(side ? x0 : x1, 0, side ? x0 + 8 : x1 - 8, 0); eg.addColorStop(0, night ? 'rgba(0,0,0,.35)' : 'rgba(80,60,140,.28)'); eg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = eg; ctx.fillRect(side ? x0 : x1 - 8, 0, 8, H); }
    for (const o of g.obs) { if (o.t === 'spike') { const x = o.s ? WR : WL, d = o.s ? -1 : 1; ctx.fillStyle = '#e8536f'; ctx.beginPath(); for (let y = o.y; y < o.y + o.h; y += 14) { ctx.moveTo(x, y); ctx.lineTo(x + d * 14, y + 7); ctx.lineTo(x, y + 14); } ctx.fill(); ctx.fillStyle = '#ff9aae'; ctx.beginPath(); for (let y = o.y; y < o.y + o.h; y += 14) { ctx.moveTo(x, y + 1); ctx.lineTo(x + d * 13, y + 7); ctx.lineTo(x, y + 6); } ctx.fill(); ctx.fillStyle = '#9e2f48'; ctx.fillRect(side0(x, d), o.y, 3, o.h); }
      else { const fl = Math.sin(api.t * 18) * 6; ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 14, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f6c08a'; ctx.beginPath(); ctx.moveTo(o.x - 4, o.y); ctx.lineTo(o.x - 16, o.y - 10 + fl); ctx.lineTo(o.x + 4, o.y - 2); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(o.x + (o.vx > 0 ? 7 : -7), o.y - 3, 2, 0, 7); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); const bx = o.x + (o.vx > 0 ? 14 : -14); ctx.moveTo(bx, o.y - 2); ctx.lineTo(bx + (o.vx > 0 ? 7 : -7), o.y + 1); ctx.lineTo(bx, o.y + 4); ctx.fill(); } }
    for (const it of g.items) { if (it.t === 'star') icon(ctx, 'star', it.x, it.y, 10 + Math.sin(api.t * 6) * 1); else { const s = Math.abs(Math.cos(api.t * 4 + it.y * 0.05)); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 8 * s + 1, 8, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#c99a2e'; ctx.lineWidth = 1.5; ctx.stroke(); } }
    const px = g.px || wx(g.s), py = g.py || PY; ctx.globalAlpha = g.hit > 0 && (api.t * 12 | 0) % 2 ? 0.5 : 1; bong(ctx, px, py, R, { rot: g.dir ? g.j * 6.28 * g.dir : (g.s ? -0.2 : 0.2), sq: -g.sq * 0.2 }); ctx.globalAlpha = 1;
    if (g.shield > 0) { ctx.strokeStyle = 'rgba(74,143,224,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, R + 6, 0, 7); ctx.stroke(); }
    text(ctx, Math.floor(g.h / 10) + ' m', W / 2, 44, 26, night ? '#fff' : '#352d5c', 'center', 900); hud(ctx, [['coin', String(g.coins)]].concat(g.shield ? [['shield', String(g.shield)]] : []), W / 2, 68, 13, night ? '#e6defa' : '#655e85');
  }
});
function side0(x, d) { return d > 0 ? x - 3 : x; }
function tap(g) { if (!g.dir) { g.dir = g.s ? -1 : 1; Hub.sound.tone(520, 0.05, 'triangle', 0.07); } else { g.dir = -g.dir; g.flips++; Hub.sound.tone(700, 0.04, 'triangle', 0.06); if (g.flips >= 10) Hub.unlock('flip'); } }
