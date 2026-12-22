// Vòng Đom Đóm – vẽ một vòng khép kín quanh đàn đom đóm để bắt chúng. Càng bắt nhiều trong một vòng càng nhiều điểm. Tránh để dơi chạm vào nét vẽ!
import { arcade, Hub, T, text, rand, irand, clamp } from './arcade.js';
let SKY = null, HALO = null; // chuyển sắc dựng một lần
let W = 360; const H = 600, TOP = 80;
function inPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function segX(a, b, c, d) { const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!r) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r; return t > 0 && t < 1 && u > 0 && u < 1 ? t : null; }
function spawnFly(g) { const gold = Math.random() < 0.06; g.flies.push({ x: rand(20, W - 20), y: rand(TOP + 20, H - 30), vx: rand(-40, 40), vy: rand(-40, 40), ph: rand(0, 6), gold, a: 0 }); }
arcade({
  wide: 1000, resize(w) { W = w; SKY = null; }, /* [w20] sân rộng theo màn hình */
  perks: [['time', '⏳', 'Đêm dài', 'Long night', '+5 giây mỗi ván', '+5 seconds per run', 3, 40], ['ink', '✨', 'Nét dài', 'Long trail', 'Nét vẽ dài hơn 15%', 'Trail 15% longer', 3, 50], ['lure', '🍯', 'Mật dụ', 'Honey lure', 'Thêm đom đóm trên đồng', 'More fireflies in the meadow', 3, 60], ['shield', '🛡️', 'Lưới bảo vệ', 'Net guard', 'Bỏ qua 1 lần dơi cắt nét', 'Ignore one bat cut per run', 2, 120]],
  coins: (s) => s / 15,
  goal: 150, W, H, modes: [['night', 'Đêm hè', 'Summer night'], ['storm', 'Đêm giông', 'Stormy night']],
  sub: (m) => (m === 'storm' ? T('Nhiều dơi hơn · điểm ×1.5', 'More bats · score ×1.5') : T('Rê ngón tay vẽ vòng quanh đom đóm', 'Drag to draw a loop around fireflies')),
  init: (mode, api) => { const g = { mode, flies: [], bats: [], path: [], drawing: false, time: 60 + api.perk('time') * 5, score: 0, combo: 0, maxN: 0, fx: [], ink: 640 * (1 + api.perk('ink') * 0.15), want: 14 + api.perk('lure') * 3, shield: api.perk('shield'), batT: 3, cx: W / 2, cy: H / 2, kd: false, total: 0 }; for (let i = 0; i < g.want; i++) spawnFly(g); return g; },
  startOnTap: false,
  down(x, y, g) { if (y < TOP) return; g.drawing = true; g.path = [[x, y]]; },
  move(x, y, d, g, api) { if (!g.drawing || !d) return; add(g, x, y, api); },
  up(x, y, g) { g.drawing = false; g.path = []; },
  key(c, g) { if (c === 'Space') { g.drawing = true; g.kd = true; g.path = [[g.cx, g.cy]]; } },
  update(dt, g, api) { const k = api.held; if (g.kd) { const vx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), vy = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0); g.cx = clamp(g.cx + vx * 260 * dt, 10, W - 10); g.cy = clamp(g.cy + vy * 260 * dt, TOP, H - 10); if (vx || vy) add(g, g.cx, g.cy, api); if (!k.has('Space')) { g.kd = false; g.drawing = false; g.path = []; } }
    g.time -= dt; const mul = g.mode === 'storm' ? 1.5 : 1;
    for (const f of g.flies) { f.ph += dt * 3; f.vx += rand(-80, 80) * dt; f.vy += rand(-80, 80) * dt; const sp = Math.hypot(f.vx, f.vy), mx = f.gold ? 110 : 55; if (sp > mx) { f.vx *= mx / sp; f.vy *= mx / sp; } f.x += f.vx * dt; f.y += f.vy * dt; if (f.x < 10 || f.x > W - 10) f.vx *= -1; if (f.y < TOP + 10 || f.y > H - 10) f.vy *= -1; f.x = clamp(f.x, 10, W - 10); f.y = clamp(f.y, TOP + 10, H - 10); f.a = Math.min(1, f.a + dt * 2); }
    while (g.flies.length < g.want * W / 360 + Math.min(10, (60 - g.time) / 6)) spawnFly(g);
    g.batT -= dt; const maxB = (g.mode === 'storm' ? 3 : 1) + Math.floor((60 - g.time) / 20); if (g.batT < 0 && g.bats.length < maxB) { g.batT = rand(3, 6); const l = Math.random() < 0.5; g.bats.push({ x: l ? -20 : W + 20, y: rand(TOP + 40, H - 60), vx: (l ? 1 : -1) * rand(70, 120), ph: 0 }); }
    for (const b of g.bats) { b.x += b.vx * dt; b.ph += dt * 12; b.y += Math.sin(b.ph * 0.25) * 40 * dt;
      if (g.path.length > 1) for (let i = 1; i < g.path.length; i++) { const [ax, ay] = g.path[i - 1], [bx, by] = g.path[i]; const t = clamp(((b.x - ax) * (bx - ax) + (b.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1), 0, 1); if (Math.hypot(ax + (bx - ax) * t - b.x, ay + (by - ay) * t - b.y) < 14) { if (g.shield > 0) { g.shield--; b.vx *= -1; b.x += b.vx * 0.3; Hub.toast(T('Lưới chặn dơi!', 'Net blocked the bat!')); } else { g.path = []; g.drawing = false; g.kd = false; g.combo = 0; g.time -= 3; api.shake(6); Hub.sound.tone(150, 0.2, 'sawtooth', 0.08); g.fx.push({ x: b.x, y: b.y, s: T('Dơi cắt nét! -3s', 'Bat cut! -3s'), t: 0, c: '#e8536f' }); } break; } } }
    g.bats = g.bats.filter((b) => b.x > -40 && b.x < W + 40);
    for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 1.1);
    g.total = Math.floor(g.score * mul);
    if (g.time <= 0) api.end(g.total, { title: T('Trời sáng rồi!', 'Dawn has come!'), lines: [T('Bắt nhiều nhất một vòng: ', 'Best loop: ') + g.maxN] }); },
  idle(dt, g) { for (const f of g.flies) { f.ph += dt * 3; f.a = 1; } },
  draw(ctx, g, api) { if (!SKY) { SKY = ctx.createLinearGradient(0, 0, 0, H); SKY.addColorStop(0, '#15123a'); SKY.addColorStop(0.6, '#2c2862'); SKY.addColorStop(1, '#3d3a78'); HALO = ctx.createRadialGradient(300, 50, 10, 300, 50, 70); HALO.addColorStop(0, 'rgba(255,248,216,.35)'); HALO.addColorStop(1, 'rgba(255,248,216,0)'); }
    ctx.fillStyle = SKY; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 40; k++) { const x = (k * 89) % W, y = 80 + (k * 137) % (H - 200), tw = 0.35 + 0.35 * Math.sin(api.t * (1 + k % 3) + k); ctx.fillStyle = 'rgba(255,255,255,' + tw.toFixed(3) + ')'; ctx.fillRect(x, y, 1.6, 1.6); }
    ctx.save(); ctx.translate(W - 360, 0); ctx.fillStyle = HALO; ctx.fillRect(230, 0, 140, 120); ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.arc(300, 50, 18, 0, 7); ctx.fill(); ctx.fillStyle = '#17143d'; ctx.beginPath(); ctx.arc(292, 45, 16, 0, 7); ctx.fill(); ctx.restore();
    // rặng cây xa (bóng tối mờ) phía sau đồi
    ctx.fillStyle = '#232a4e'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 18) { const h = 70 + ((x * 37) % 50); ctx.lineTo(x, H - h); ctx.lineTo(x + 9, H - h - 22); } ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = '#2c4a3a'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, H - 40 - Math.sin(x * 0.05) * 10 - (x % 24 ? 0 : 14)); ctx.lineTo(W, H); ctx.fill();
    for (const f of g.flies) { const gl = 0.55 + Math.sin(f.ph) * 0.45; ctx.fillStyle = f.gold ? '#ffd166' : '#d8ff7a'; ctx.globalAlpha = f.a * gl * 0.13; ctx.beginPath(); ctx.arc(f.x, f.y, f.gold ? 24 : 18, 0, 7); ctx.fill(); ctx.globalAlpha = f.a * gl * 0.4; ctx.beginPath(); ctx.arc(f.x, f.y, f.gold ? 12 : 8, 0, 7); ctx.fill(); ctx.globalAlpha = f.a; ctx.fillStyle = f.gold ? '#ffe9a8' : '#f3ffc4'; ctx.beginPath(); ctx.arc(f.x, f.y, f.gold ? 4.5 : 3, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    for (const b of g.bats) { const w = Math.sin(b.ph) * 8; ctx.fillStyle = '#0f0d24'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x - 10, b.y - 8 - w, b.x - 20, b.y - w); ctx.quadraticCurveTo(b.x - 10, b.y + 2, b.x, b.y + 4); ctx.quadraticCurveTo(b.x + 10, b.y + 2, b.x + 20, b.y - w); ctx.quadraticCurveTo(b.x + 10, b.y - 8 - w, b.x, b.y); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.fillRect(b.x - 3, b.y - 2, 2, 2); ctx.fillRect(b.x + 1, b.y - 2, 2, 2); }
    if (g.path.length > 1) { const used = pathLen(g.path) / g.ink; ctx.strokeStyle = used > 0.8 ? '#f6a6c5' : '#c4b7f0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = '#c4b7f0'; ctx.shadowBlur = 10; ctx.beginPath(); g.path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.shadowBlur = 0; }
    if (g.kd) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.cx, g.cy, 8, 0, 7); ctx.stroke(); }
    for (const f of g.fx) text(ctx, f.s, f.x, f.y - f.t * 40, 16, f.c || '#ffe9a8', 'center', 900);
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(0, 0, W, TOP - 6); text(ctx, String(g.total), 20, 44, 24, '#fff', 'left', 900); text(ctx, Math.max(0, Math.ceil(g.time)) + 's', W - 20, 44, 20, g.time < 10 ? '#f6a6c5' : '#fff', 'right', 900); text(ctx, (g.shield ? T('Lưới ×', 'Net ×') + g.shield + '  ' : '') + (g.combo > 1 ? T('Chuỗi ×', 'Chain ×') + g.combo : ''), W / 2, 66, 12, '#ffe9a8', 'center', 800); }
});
function pathLen(p) { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; }
function add(g, x, y, api) { const p = g.path, last = p[p.length - 1]; if (!last) { p.push([x, y]); return; } if (Math.hypot(x - last[0], y - last[1]) < 6) return; const np = [x, clamp(y, 76, H)];
  for (let i = 0; i < p.length - 3; i++) { const t = segX(p[i], p[i + 1], last, np); if (t != null) { const ix = p[i][0] + (p[i + 1][0] - p[i][0]) * t, iy = p[i][1] + (p[i + 1][1] - p[i][1]) * t; const poly = [[ix, iy], ...p.slice(i + 1), last]; catchIn(g, poly, api); g.path = [np]; return; } }
  p.push(np); while (pathLen(p) > g.ink && p.length > 2) p.shift(); }
function catchIn(g, poly, api) { const got = g.flies.filter((f) => inPoly(f.x, f.y, poly)); if (!got.length) { g.combo = 0; return; } g.flies = g.flies.filter((f) => !got.includes(f)); const n = got.length, gold = got.filter((f) => f.gold).length; g.combo++;
  const pts = n * n * 5 + gold * 50 + (g.combo - 1) * 10; g.score += pts; g.maxN = Math.max(g.maxN, n); if (gold) g.time += gold * 3; let cx = 0, cy = 0; for (const f of got) { cx += f.x; cy += f.y; api.P.burst(f.x, f.y, f.gold ? '#ffd166' : '#d8ff7a', 6, 80, 0); } cx /= n; cy /= n;
  g.fx.push({ x: cx, y: cy, s: '+' + pts + (n >= 5 ? T(' tuyệt!', ' great!') : ''), t: 0 }); Hub.sound.tone(600 + n * 60, 0.12, 'sine', 0.09); if (n >= 10) Hub.unlock('n10'); if (g.score >= 2000) Hub.unlock('s2000'); if (g.score >= 500) Hub.unlock('s500'); }
