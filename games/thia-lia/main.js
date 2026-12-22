// Ném Thia Lia – ném đá lướt mặt hồ: góc thấp, lực mạnh, và chạm màn hình/Space đúng lúc đá chạm nước để có cú nảy hoàn hảo. Mỗi người 4 lần ném, tổng quãng đường xa hơn thắng.
import { turns, Hub, T, text, COLS } from './turns.js';
import { baked, glow, shadow } from './kit.js';
const mkSky = (sw) => baked(sw, 330, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffc9b0'); g.addColorStop(0.6, '#ffe2cf'); g.addColorStop(1, '#fff3e8'); c.fillStyle = g; c.fillRect(0, 0, W, H); const sg = c.createRadialGradient(270, 120, 20, 270, 120, 140); sg.addColorStop(0, 'rgba(255,235,190,.9)'); sg.addColorStop(1, 'rgba(255,235,190,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, H); const sun = c.createRadialGradient(262, 112, 4, 270, 120, 36); sun.addColorStop(0, '#fff1d6'); sun.addColorStop(1, '#f7a77a'); c.fillStyle = sun; c.beginPath(); c.arc(270, 120, 36, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; for (const [x, y, w] of [[60, 70, 70], [150, 46, 50], [300, 200, 60]]) { c.beginPath(); c.ellipse(x, y, w / 2, 7, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + w * 0.15, y - 5, w / 4, 7, 0, 0, 7); c.fill(); } });
let SKY = mkSky(360);
let W = 360; const H = 560, WY = 330, GR = 620, PER = 4, SX = 40, SY = WY - 50, PX = 10;
function layout(seed) { let s = seed; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280); const o = []; for (let x = 400; x < 6000; x += 260 + r() * 380) o.push({ x, k: r() < 0.78 ? 'leaf' : 'duck', ph: r() * 6 }); return o; }
const waterY = (g, x) => WY + Math.sin(x * 0.018 + g.t * 2) * g.wave;
let G;
turns({
  wide: 1000, resize(w) { W = w; SKY = mkSky(w); }, /* [w20] sân rộng theo màn hình */
  W, H, aimMode: 'pull', pull: 130, angSpeed: 0.5, noHud: false,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => (G = { d: [0, 0], used: [0, 0], best: [0, 0], s: null, t: 0, cam: 0, obs: layout(7), wave: 2, tapT: -9, lastTap: -9, ph: false, last: [[], []], msg: '' }),
  aim0: () => ({ ang: -0.25, pow: 0.75 }),
  clamp(a) { a.ang = Math.max(-0.75, Math.min(0.2, a.ang)); if (Math.abs(a.ang) > Math.PI / 2) a.ang = -0.25; },
  score: (g) => g.d.map((v) => (v / PX).toFixed(0) + 'm'),
  status: (g, A) => (A.state === 'ready' ? T('4 lần ném · chạm đúng lúc đá chạm nước', '4 throws · tap as the stone hits water') : T('Lần ', 'Throw ') + (g.used[A.cur] + 1) + '/' + PER),
  start(g, i) { g.s = null; g.cam = 0; if (g.used[0] === g.used[1]) { g.obs = layout(1 + g.used[0] * 31 + (g.seed = g.seed || ((Math.random() * 1000) | 0))); g.wave = 1 + g.used[0] * 1.6; } },
  fire(g, i, a) { const sp = 280 + a.pow * 640; g.s = { x: SX, y: SY, vx: Math.cos(a.ang) * sp, vy: Math.sin(a.ang) * sp, skips: 0, perf: 0, sink: false, done: false, rot: 0, splash: [] }; g.time0 = g.t; Hub.sound.tone(400, 0.06, 'triangle', 0.06); },
  idle(dt, g) { g.t += dt; }, aimTick(dt, g) { g.t += dt; },
  update(dt, g, A) { g.t += dt; const s = g.s; const human = A.human();
    if (human && A.holding && !g.ph && g.t - g.lastTap > 0.3) { g.tapT = g.t; g.lastTap = g.t; } g.ph = A.holding;
    if (s.done) { s.wait = (s.wait || 0) + dt; return s.wait > 0.9; }
    const n = 4; for (let k = 0; k < n; k++) { const h = dt / n; s.vy += GR * h; s.x += s.vx * h; s.y += s.vy * h; s.rot += h * 18;
      for (const o of g.obs) if (o.k === 'duck' && !o.hit && Math.abs(s.x - o.x) < 14 && s.y > waterY(g, o.x) - 22) { o.hit = true; s.done = true; s.sink = true; g.msg = T('Trúng vịt! Quạc!', 'Hit a duck! Quack!'); Hub.sound.tone(700, 0.08, 'square', 0.08); Hub.sound.tone(520, 0.1, 'square', 0.08); }
      const wy = waterY(g, s.x); if (!s.done && s.y >= wy && s.vy > 0) { const th = Math.atan2(s.vy, s.vx); const leaf = g.obs.find((o) => o.k === 'leaf' && Math.abs(s.x - o.x) < 20);
        const perfect = human ? g.t - g.tapT < 0.2 : Math.random() < Math.min(0.9, 0.12 + A.lv * 0.075);
        if ((th < 0.5 || leaf) && s.vx > 80) { s.skips++; s.y = wy; s.vy = -Math.abs(s.vy) * (leaf ? 0.8 : perfect ? 0.66 : 0.52); s.vx *= leaf ? 0.97 : perfect ? 0.93 : 0.82; if (perfect) { s.perf++; A.P.burst(s.x - g.cam, wy, '#f2c14e', 10, 80, 0); Hub.sound.tone(900 + s.perf * 60, 0.06, 'sine', 0.08); } else { Hub.sound.tone(500 + s.skips * 25, 0.05, 'sine', 0.07); } A.P.burst(s.x - g.cam, wy, '#e6f6ff', 6, 70, 400); s.splash.push({ x: s.x, t: 0 }); if (leaf) { leaf.bob = 1; Hub.sound.tone(1200, 0.05, 'sine', 0.05); } g.tapT = -9; }
        else { s.done = true; s.sink = true; s.splash.push({ x: s.x, t: 0, big: true }); Hub.sound.tone(130, 0.2, 'sine', 0.09); } } }
    if (s.tr) { s.tr.copyWithin(0, 2); s.tr[22] = s.x; s.tr[23] = s.y; }
    for (const sp of s.splash) sp.t += dt;
    g.cam += (Math.max(0, s.x - 120) - g.cam) * Math.min(1, dt * 6); return false; },
  settle(g, i, A) { const s = g.s, d = Math.max(0, s.x - SX); g.d[i] += d; g.used[i]++; g.best[i] = Math.max(g.best[i], d); g.last[i].push(d); const humanT = !A.cpu() || i === 0;
    if (humanT) { if (s.skips >= 10) Hub.unlock('ten'); if (s.perf >= 5) Hub.unlock('perfect'); if (d / PX >= 200) Hub.unlock('far'); }
    const m = (d / PX).toFixed(0) + 'm · ' + s.skips + T(' lần nảy', ' skips'), sub = g.msg || (s.perf ? s.perf + T(' cú nảy hoàn hảo', ' perfect skips') : ''); g.msg = '';
    if (g.used[0] >= PER && g.used[1] >= PER) { const a = g.d[0], b = g.d[1]; return A.end(Math.abs(a - b) < 1 ? -1 : a > b ? 0 : 1, [(a / PX).toFixed(0) + 'm – ' + (b / PX).toFixed(0) + 'm']); }
    A.next(g.used[1 - i] < PER ? 1 - i : i, m, sub); },
  ai(g, i, A) { return { ang: -0.2 - Math.random() * 0.06, pow: 0.97 }; },
  aiErr: () => ({ ang: 0.12, pow: 0.12 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    const cam = g.cam; SKY(ctx);
    ctx.fillStyle = '#d3c4e6'; for (let k = -1; k < W / 220 + 2; k++) { const x = k * 220 - (cam * 0.1) % 220; ctx.beginPath(); ctx.moveTo(x, WY); ctx.lineTo(x + 110, WY - 110 - (k & 1) * 20); ctx.lineTo(x + 220, WY); ctx.fill(); }
    ctx.fillStyle = '#b5a8d8'; for (let k = -1; k < W / 160 + 2; k++) { const x = k * 160 - (cam * 0.25) % 160; ctx.beginPath(); ctx.moveTo(x, WY); ctx.lineTo(x + 80, WY - 70 - (k % 3) * 18); ctx.lineTo(x + 160, WY); ctx.fill(); }
    ctx.fillStyle = '#9ad1a0'; for (let k = -1; k < W / 70 + 2; k++) { const x = k * 70 - (cam * 0.5) % 70; ctx.beginPath(); ctx.arc(x, WY + 2, 26, Math.PI, 0); ctx.fill(); }
    const wg = ctx.createLinearGradient(0, WY, 0, H); wg.addColorStop(0, '#7cc3e8'); wg.addColorStop(1, '#3f86c4'); ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, waterY(g, x + cam)); ctx.lineTo(W, H); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 0; x <= W; x += 8) { const y = waterY(g, x + cam) + 1; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    ctx.fillStyle = 'rgba(255,236,190,.55)'; for (let k = 0; k < 9; k++) { const y = WY + 8 + k * k * 2.6, w = 30 - k * 2 + Math.sin(t * 3 + k * 1.7) * 8; ctx.fillRect(270 - w / 2 + Math.sin(t * 2 + k) * 4, y, w, 2); }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; for (let k = 0; k < 14; k++) { const x = ((k * 53 - cam * 0.9) % (W + 40) + W + 40) % (W + 40) - 20, y = WY + 30 + (k * 37) % 180; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18, y); ctx.stroke(); }
    if (cam < 80) { ctx.fillStyle = '#c9a77a'; ctx.beginPath(); ctx.moveTo(-cam, WY - 10); ctx.lineTo(70 - cam, WY - 10); ctx.lineTo(90 - cam, H); ctx.lineTo(-cam, H); ctx.fill(); }
    for (let m = 50; m < 700; m += 50) { const x = SX + m * PX - cam; if (x < -20 || x > W + 20) continue; ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, WY - 26, 2, 22); text(ctx, m + 'm', x, WY - 30, 10, '#352d5c', 'center', 900); }
    for (const i of [0, 1]) if (g.best[i]) { const x = SX + g.best[i] - cam; if (x > -10 && x < W + 10) { ctx.fillStyle = COLS[i]; ctx.fillRect(x - 1, WY - 50, 3, 30); ctx.beginPath(); ctx.moveTo(x + 2, WY - 50); ctx.lineTo(x + 16, WY - 45); ctx.lineTo(x + 2, WY - 40); ctx.fill(); } }
    for (const o of g.obs) { const x = o.x - cam; if (x < -40 || x > W + 40) continue; const y = waterY(g, o.x); if (o.k === 'leaf') { o.bob = Math.max(0, (o.bob || 0) - 0.02); ctx.fillStyle = '#5fb36a'; ctx.beginPath(); ctx.ellipse(x, y + 2 + (o.bob || 0) * 4, 20, 5, 0, 0.3, Math.PI * 2 - 0.1); ctx.lineTo(x, y + 2); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x + 6, y - 2, 4, 0, 7); ctx.fill(); }
      else { const by = y - 10 + Math.sin(t * 2 + o.ph) * 1.5; ctx.fillStyle = o.hit ? '#e8e0c8' : '#fff7d6'; ctx.beginPath(); ctx.ellipse(x, by, 14, 9, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + 9, by - 10, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = '#f19a4a'; ctx.beginPath(); ctx.moveTo(x + 15, by - 11); ctx.lineTo(x + 22, by - 9); ctx.lineTo(x + 15, by - 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 11, by - 12, 1.3, 0, 7); ctx.fill(); } }
    const s = g.s; if (s) { for (const sp of s.splash) { const x = sp.x - cam, k = sp.t; if (k > 1) continue; ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, waterY(g, sp.x) + 1, 6 + k * (sp.big ? 40 : 22), 2 + k * 5, 0, 0, 7); ctx.stroke(); }
      if (!s.sink) { const tr = s.tr || (s.tr = new Float32Array(24)); for (let k = 0; k < 12; k++) { const hx = tr[k * 2], hy = tr[k * 2 + 1]; if (!hx) continue; ctx.globalAlpha = 0.05 + k * 0.025; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx - cam, hy, 1.5 + k * 0.25, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
        const wy0 = waterY(g, s.x), dh = Math.max(0, wy0 - s.y); shadow(ctx, s.x - cam, wy0 + 2, Math.max(3, 9 - dh * 0.03), 2, Math.max(0.05, 0.3 - dh * 0.002));
        if (A.state === 'fly' && A.human() && !s.done && s.vy > 0 && dh < 70) { const k = dh / 70; ctx.strokeStyle = k < 0.3 ? '#f2c14e' : 'rgba(255,255,255,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(s.x - cam, s.y, 10 + k * 30, 0, 7); ctx.stroke(); }
      ctx.save(); ctx.translate(s.x - cam, s.y); ctx.rotate(s.rot * 0.15); ctx.fillStyle = '#6f6790'; ctx.beginPath(); ctx.ellipse(0, 0.8, 8, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#9c94bb'; ctx.beginPath(); ctx.ellipse(0, -0.4, 7.4, 3.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = COLS[A.cur]; ctx.beginPath(); ctx.ellipse(-1, -1, 4, 1.8, 0, 0, 7); ctx.fill(); ctx.restore(); }
      text(ctx, ((s.x - SX) / PX).toFixed(0) + 'm · ' + s.skips + '×', W / 2, 62, 16, COLS[A.cur], 'center', 900);
      if (A.state === 'fly' && A.human() && !s.done) { const near = s.vy > 0 && waterY(g, s.x) - s.y < 70; text(ctx, near ? T('CHẠM NGAY!', 'TAP NOW!') : T('Chạm khi đá sắp chạm nước', 'Tap as it meets the water'), W / 2, H - 24, near ? 16 : 12, near ? '#e8536f' : '#fff', 'center', 900); } }
    if (A.state === 'aim') { const a = A.aim, sp = 280 + a.pow * 640; let x = SX, y = SY, vx = Math.cos(a.ang) * sp, vy = Math.sin(a.ang) * sp; ctx.fillStyle = COLS[A.cur]; for (let k = 0; k < 40; k++) { const h = 1 / 60; vy += GR * h; x += vx * h; y += vy * h; if (y > WY) break; if (k % 3 === 0) { ctx.globalAlpha = 0.6 - k / 80; ctx.beginPath(); ctx.arc(x - cam, y, 2.5, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1;
      ctx.fillStyle = '#655e85'; ctx.beginPath(); ctx.arc(SX - 18 - cam, SY - 30, 9, 0, 7); ctx.fill(); ctx.fillStyle = COLS[A.cur]; ctx.fillRect(SX - 26 - cam, SY - 22, 16, 30); ctx.strokeStyle = '#655e85'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(SX - 12 - cam, SY - 14); ctx.lineTo(SX - cam, SY); ctx.stroke();
      const th = Math.round(-a.ang * 180 / Math.PI); text(ctx, T('Góc ', 'Angle ') + th + '° · ' + T('lực ', 'power ') + Math.round(a.pow * 100) + '%', W / 2, 62, 13, '#352d5c', 'center', 900); text(ctx, T('Mẹo: góc thấp 10–15°, lực mạnh', 'Tip: low angle 10–15°, strong throw'), W / 2, 80, 10.5, '#655e85', 'center', 700); }
    for (const i of [0, 1]) g.last[i].forEach((d, k) => text(ctx, (d / PX).toFixed(0), i ? W - 14 - k * 28 : 14 + k * 28, H - 46, 10, COLS[i], i ? 'right' : 'left', 900));
  }
});
