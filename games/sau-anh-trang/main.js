// Sâu Ánh Trăng – điều khiển chú sâu phát sáng ăn hạt sáng để dài ra. Đầu chạm thân sâu khác là thua, khiến sâu khác đâm vào mình để hốt hạt!
import { arcade, Hub, T, text, panel, rand, pick } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600; const R = 1100, SEG = 7, NB = 8;
// bộ áo cho sâu của bạn: mở theo độ dài kỷ lục (mục tiêu lâu dài)
const SKINS = [[0, 'Tím trăng', 'Moon violet', [265]], [40, 'Kẹo dẻo', 'Jelly', [265, 330]], [80, 'Cầu vồng', 'Rainbow', [0, 40, 60, 130, 200, 270]], [130, 'Lửa trại', 'Campfire', [10, 30, 50]], [200, 'Ngân hà', 'Galaxy', [230, 260, 290, 200]], [300, 'Hoàng kim', 'Golden', [45, 50]]];
const skinIdx = () => { const b = Hub.get('bestLen', 0); let k = 0; SKINS.forEach((s, i) => { if (b >= s[0]) k = i; }); return k; };
const HUES = [265, 340, 150, 30, 200, 50, 300, 110, 180];
function worm(id, x, y, len) { const pts = []; const a = rand(0, 6.28); for (let i = 0; i < len; i++) pts.push([x - Math.cos(a) * i * SEG, y - Math.sin(a) * i * SEG]); return { id, pts, ang: a, want: a, len, grow: 0, alive: true, boost: false, hue: HUES[id % HUES.length], r: 7, think: 0 }; }
function food(g, x, y, v = 1, c) { if (g.food.length < 700) g.food.push({ x, y, v, c: c ?? Math.floor(rand(0, 360)), ph: rand(0, 6) }); }
function randIn() { const a = rand(0, 6.28), d = Math.sqrt(Math.random()) * (R - 60); return [Math.cos(a) * d, Math.sin(a) * d]; }
function die(g, w, api) { w.alive = false; for (let i = 0; i < w.pts.length; i += 2) food(g, w.pts[i][0] + rand(-6, 6), w.pts[i][1] + rand(-6, 6), 2, w.hue); if (w.id !== 0) { w.respawn = 2.5; } }
arcade({
  modes: DIFF, defMode: 'default',
  fluid: { minH: 460, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H,
  perks: [['len', '🐛', 'Khởi đầu dài', 'Head start', '+5 độ dài khi bắt đầu', '+5 starting length', 4, 50], ['mag', '🧲', 'Miệng rộng', 'Wide mouth', 'Ăn hạt xa hơn 15%', 'Eat seeds 15% further', 3, 60], ['boost', '⚡', 'Bền sức', 'Stamina', 'Tăng tốc tốn ít độ dài hơn', 'Boosting costs less length', 3, 50]],
  coins: (score) => score / 2,
  sub: () => { const k = skinIdx(), nx = SKINS[k + 1]; return T('Kéo/chỉ để lái · giữ 2 ngón hoặc Space để tăng tốc · áo: ', 'Point or drag to steer · two fingers or Space to boost · skin: ') + T(SKINS[k][1], SKINS[k][2]) + (nx ? T(' (dài ' + nx[0] + ' để mở áo mới)', ' (reach ' + nx[0] + ' for a new one)') : ''); },
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, skin: skinIdx(), mag: 1 + api.perk('mag') * 0.15, bcost: 0.25 * (1 + api.perk('boost') * 0.35), ws: [worm(0, 0, 0, 12 + api.perk('len') * 5)], food: [], t: 0, kills: 0, best: 12, aim: null, fingers: 0, cam: [0, 0] }; for (let i = 1; i <= Math.round(NB * (mode === 'easy' ? 0.75 : mode === 'hard' ? 1.35 : mode === 'expert' ? 1.7 : 1)); i++) { const [x, y] = randIn(); g.ws.push(worm(i, x, y, 10 + Math.floor(rand(0, 30)))); } for (let i = 0; i < 380; i++) food(g, ...randIn()); return g; },
  down(x, y, g, api, e) { g.aim = [x, y]; g.fingers++; },
  move(x, y, d, g) { if (d || !('ontouchstart' in window)) g.aim = [x, y]; },
  up(x, y, g) { g.fingers = 0; },
  update(dt, g, api) {
    g.t += dt; const me = g.ws[0], h = api.held;
    const k = (h.has('ArrowRight') || h.has('KeyD') ? 1 : 0) - (h.has('ArrowLeft') || h.has('KeyA') ? 1 : 0); if (k) { me.want = me.ang + k * 0.6; g.aim = null; }
    else if (g.aim) me.want = Math.atan2(g.aim[1] - H / 2, g.aim[0] - W / 2);
    me.boost = (h.has('Space') || g.fingers >= 2 || !!g.bb) && me.len > 12;
    for (const w of g.ws) { if (!w.alive) { if (w.id && (w.respawn -= dt) <= 0) { const [x, y] = randIn(); Object.assign(w, worm(w.id, x, y, Math.round((10 + Math.floor(rand(0, 20))) * (g.k > 1 ? g.k : 1)))); } continue; }
      if (w.id) ai(g, w, dt);
      let da = ((w.want - w.ang + Math.PI) % 6.283 + 6.283) % 6.283 - Math.PI; w.ang += Math.max(-4.5 * dt, Math.min(4.5 * dt, da));
      const sp = (w.boost ? 250 : 135) * dt, [hx, hy] = w.pts[0], nx = hx + Math.cos(w.ang) * sp, ny = hy + Math.sin(w.ang) * sp;
      // thân bám theo đầu (mỗi đốt cách đốt trước đúng SEG) – không bao giờ đứt rời
      const pts = w.pts; pts[0] = [nx, ny]; for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy); if (d > SEG) { q[0] = p[0] + dx / d * SEG; q[1] = p[1] + dy / d * SEG; } }
      while (pts.length < w.len) pts.push(pts[pts.length - 1].slice()); if (pts.length > w.len) pts.length = w.len;
      if (w.boost) { w.bt = (w.bt || 0) + dt; if (w.bt > (w.id ? 0.25 : g.bcost)) { w.bt = 0; w.len--; const t = w.pts[w.pts.length - 1]; food(g, t[0], t[1], 1, w.hue); } }
      w.r = Math.min(16, 7 + w.len / 22);
      if (Math.hypot(nx, ny) > R - w.r) { if (w.id === 0) return over(g, api, T('Bạn trượt khỏi mép trăng!', 'You slid off the moon!')); die(g, w, api); continue; }
      // ăn
      for (const f of g.food) if (!f.eaten && (f.x - nx) ** 2 + (f.y - ny) ** 2 < (w.r * (w.id ? 1 : g.mag) + 8) ** 2) { f.eaten = true; w.grow += f.v; if (w.id === 0) Hub.sound.tone(700 + Math.random() * 300, 0.02, 'sine', 0.03); }
      while (w.grow >= 2) { w.grow -= 2; w.len++; } }
    g.food = g.food.filter((f) => !f.eaten); if (g.food.length < 380) for (let i = 0; i < 4; i++) food(g, ...randIn());
    // va chạm đầu – thân
    for (const w of g.ws) { if (!w.alive) continue; const [hx, hy] = w.pts[0];
      for (const o of g.ws) { if (o === w || !o.alive) continue; if (Math.abs(o.pts[0][0] - hx) > o.len * SEG + 60 || Math.abs(o.pts[0][1] - hy) > o.len * SEG + 60) continue;
        for (let i = 2; i < o.pts.length; i++) { const p = o.pts[i]; if ((p[0] - hx) ** 2 + (p[1] - hy) ** 2 < (o.r + w.r * 0.6) ** 2) { if (w.id === 0) return over(g, api, T('Bạn đâm vào sâu khác!', 'You ran into another worm!')); die(g, w, api); if (o.id === 0) { g.kills++; Hub.sound.play('boom'); api.P.text(W / 2, H / 2 - 40, T('Hạ gục!', 'Knockout!'), '#f2c14e'); if (g.kills >= 3) Hub.unlock('k3'); } break; } } if (!w.alive) break; } }
    g.best = Math.max(g.best, me.len); if (me.len > Hub.get('bestLen', 0)) { const k0 = skinIdx(); Hub.set('bestLen', me.len); const k1 = skinIdx(); if (k1 > k0) { g.skin = k1; Hub.toast(T('Mở áo mới: ', 'New skin: ') + T(SKINS[k1][1], SKINS[k1][2])); Hub.sound.play('unlock'); } } if (me.len >= 100) Hub.unlock('l100'); if (me.len >= 250) Hub.unlock('l250');
    g.cam[0] += (me.pts[0][0] - g.cam[0]) * Math.min(1, dt * 8); g.cam[1] += (me.pts[0][1] - g.cam[1]) * Math.min(1, dt * 8);
  },
  draw(ctx, g, api) {
    const cx = g.cam[0] - W / 2, cy = g.cam[1] - H / 2;
    ctx.fillStyle = '#0c0a1c'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 50; k++) { const x = ((k * 97 - cx * 0.3) % W + W) % W, y = ((k * 151 - cy * 0.3) % H + H) % H; ctx.fillRect(x, y, k % 7 ? 1 : 1.8, k % 7 ? 1 : 1.8); }
    { const ag = ctx.createRadialGradient(-cx, -cy, R * 0.2, -cx, -cy, R); ag.addColorStop(0, '#2a2350'); ag.addColorStop(1, '#1a1535'); ctx.fillStyle = ag; } ctx.beginPath(); ctx.arc(-cx, -cy, R, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(232,83,111,.25)'; ctx.lineWidth = 14; ctx.stroke(); ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1; const gs = 50; ctx.beginPath(); for (let x = -((cx % gs) + gs) % gs; x < W; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = -((cy % gs) + gs) % gs; y < H; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    const k = ctx.getTransform().a; if (k !== SPK || SPR.size > 260) { SPK = k; SPR.clear(); }
    for (const f of g.food) { const x = f.x - cx, y = f.y - cy; if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue; const r = (f.v > 1 ? 5 : 3.5) + Math.sin(api.t * 4 + f.ph), sp = foodSpr(f.c, k), d = r * 4.4 + 2; ctx.drawImage(sp, x - d / 2, y - d / 2, d, d); }
    for (let wi = g.ws.length - 1; wi >= 0; wi--) { const w = g.ws[wi]; if (!w.alive) continue; const [hx, hy] = w.pts[0]; if (Math.abs(hx - g.cam[0]) > W + w.len * SEG || Math.abs(hy - g.cam[1]) > H + w.len * SEG) continue;
      const rq = Math.round(w.r), half = rq + 3;
      for (let i = w.pts.length - 1; i >= 0; i--) { const p = w.pts[i], x = p[0] - cx, y = p[1] - cy; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; const hu = w.id ? w.hue : SKINS[g.skin][3][Math.floor(i / 3) % SKINS[g.skin][3].length], sat = w.id ? 70 : g.skin === 5 ? 85 : 75;
        ctx.drawImage(segSpr(hu, sat, rq, (i % 6 < 3 ? 0 : 1) + (i % 3 === 0 ? 2 : 0), k), x - half, y - half, half * 2, half * 2 + 2); }
      if (w.boost) { ctx.strokeStyle = 'hsla(' + w.hue + ',90%,80%,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx - cx, hy - cy, w.r + 4, 0, 7); ctx.stroke(); }
      for (const s of [-1, 1]) { const ex = hx - cx + Math.cos(w.ang + s * 0.6) * w.r * 0.6, ey = hy - cy + Math.sin(w.ang + s * 0.6) * w.r * 0.6; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, w.r * 0.32, 0, 7); ctx.fill(); ctx.fillStyle = '#120f24'; ctx.beginPath(); ctx.arc(ex + Math.cos(w.ang) * 1.5, ey + Math.sin(w.ang) * 1.5, w.r * 0.16, 0, 7); ctx.fill(); } }
    // bảng & bản đồ nhỏ
    panel(ctx, 8, 8, 128, 22 + 5 * 15, 10, 'rgba(255,255,255,.12)'); g.ws.filter((w) => w.alive).sort((a, b) => b.len - a.len).slice(0, 5).forEach((w, i) => text(ctx, (i + 1) + '. ' + (w.id ? T('Sâu ', 'Worm ') + w.id : T('Bạn', 'You')) + '  ' + w.len, 16, 25 + i * 15, 11, w.id ? 'hsl(' + w.hue + ',70%,72%)' : '#fff', 'left', w.id ? 700 : 900));
    const mx = W - 52, my = 52; ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.arc(mx, my, 40, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx + g.cam[0] / R * 40, my + g.cam[1] / R * 40, 3, 0, 7); ctx.fill();
    text(ctx, T('Độ dài ', 'Length ') + g.ws[0].len, W / 2, H - 20, 14, '#fff', 'center', 900);
    // [w27] nút TĂNG TỐC riêng (điện thoại/iPad) ở góc phải dưới, ≈96px thật – giữ để lao nhanh, ngón kia vẫn lái
    if (Hub.isTouch && api.state === 'run') { const q = Math.max(0.2, (ctx.canvas.clientWidth || W) / W), r = BR0() / q, m = BM / q, bx = W - r - m, by = H - r - m, on = !!g.bb, ok = g.ws[0].len > 12;
      ctx.globalAlpha = on ? 0.85 : ok ? 0.42 : 0.22; ctx.fillStyle = on ? '#f2c14e' : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(bx, by, r * (on ? 0.94 : 1), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.7)'; ctx.lineWidth = 3 / q; ctx.stroke(); text(ctx, '⚡', bx, by + r * 0.12, r * 0.6, on ? '#352d5c' : '#fff', 'center', 900); text(ctx, T('TĂNG TỐC', 'BOOST'), bx, by + r * 0.62, Math.min(r * 0.24, 13 / q), on ? '#352d5c' : '#fff', 'center', 900); }
  }
});
let SPK = 0; const SPR = new Map();
function mk(w, h, k) { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); return [c, g]; }
// sprite đốt thân/hạt sáng dựng sẵn theo màu & cỡ – mỗi khung chỉ drawImage (rẻ hơn 3 lần vẽ cung tròn)
function segSpr(hu, sat, r, v, k) { const key = hu * 1e5 + sat * 1e3 + r * 10 + v; let c = SPR.get(key); if (c) return c; const half = r + 3, [cv, g] = mk(half * 2, half * 2 + 2, k);
  g.fillStyle = 'hsl(' + hu + ',' + sat + '%,38%)'; g.beginPath(); g.arc(half, half + 1.5, r, 0, 7); g.fill();
  const gr = g.createRadialGradient(half - r * 0.3, half - r * 0.35, r * 0.1, half, half, r); gr.addColorStop(0, 'hsl(' + hu + ',' + sat + '%,' + ((v & 1) ? 66 : 74) + '%)'); gr.addColorStop(1, 'hsl(' + hu + ',' + sat + '%,' + ((v & 1) ? 50 : 58) + '%)'); g.fillStyle = gr; g.beginPath(); g.arc(half, half, r * 0.94, 0, 7); g.fill();
  if (v & 2) { g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(half - r * 0.3, half - r * 0.35, r * 0.3, 0, 7); g.fill(); }
  SPR.set(key, cv); return cv; }
function foodSpr(c, k) { const hu = Math.round(c / 15) * 15 % 360, key = -1 - hu; let s = SPR.get(key); if (s) return s; const [cv, g] = mk(24, 24, k);
  const gr = g.createRadialGradient(12, 12, 0, 12, 12, 12); gr.addColorStop(0, 'hsla(' + hu + ',95%,85%,1)'); gr.addColorStop(0.36, 'hsla(' + hu + ',85%,68%,1)'); gr.addColorStop(0.46, 'hsla(' + hu + ',90%,70%,.3)'); gr.addColorStop(1, 'hsla(' + hu + ',90%,70%,0)'); g.fillStyle = gr; g.fillRect(0, 0, 24, 24);
  SPR.set(key, cv); return cv; }
function ai(g, w, dt) { w.think -= dt; const [hx, hy] = w.pts[0];
  // tránh mép và thân khác ở phía trước
  const ahead = [hx + Math.cos(w.ang) * 40, hy + Math.sin(w.ang) * 40]; let danger = Math.hypot(...ahead) > R - 60;
  if (!danger) for (const o of g.ws) { if (o === w || !o.alive) continue; for (let i = 0; i < o.pts.length; i += 2) { const p = o.pts[i]; if ((p[0] - ahead[0]) ** 2 + (p[1] - ahead[1]) ** 2 < (o.r + 14) ** 2) { danger = true; break; } } if (danger) break; }
  if (danger) { w.want = w.ang + (Math.random() < 0.5 ? 1.6 : -1.6); w.think = 0.4; w.boost = false; return; }
  if (w.think > 0) return; w.think = rand(0.3, 0.8);
  let best = null, bd = 1e9; for (const f of g.food) { const d = (f.x - hx) ** 2 + (f.y - hy) ** 2 - f.v * 3000; if (d < bd) { bd = d; best = f; } }
  if (best) w.want = Math.atan2(best.y - hy, best.x - hx); if (Math.hypot(hx, hy) > R - 160) w.want = Math.atan2(-hy, -hx);
  // đôi khi cố cắt đầu người chơi
  const me = g.ws[0]; if (me.alive && w.len > 25 / (g.k || 1) && Math.random() < 0.15 * (g.k || 1) * (g.k || 1)) { const [px, py] = me.pts[0], d = Math.hypot(px - hx, py - hy); if (d < 220 * Math.sqrt(g.k || 1)) { w.want = Math.atan2(py + Math.sin(me.ang) * 90 - hy, px + Math.cos(me.ang) * 90 - hx); w.boost = Math.random() < 0.5; w.think = 0.8; return; } }
  w.boost = false; }
function over(g, api, title) { api.shake(8); Hub.vibrate(80); api.end(g.best, { title, lines: [T('Hạ gục: ', 'Knockouts: ') + g.kills], format: (v) => T('dài ', 'length ') + v }); }
// [w27] nút tăng tốc cảm ứng: bắt ngón chạm trong vòng nút ở pha capture (không lọt xuống canvas → không làm lệch hướng lái), thả ngón đó thì thôi tăng tốc
const BM = 20; let CK = 0; const BR0 = () => { if (!CK) CK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1; return 48 * CK * Math.min(1.4, Math.max(1, (Math.min(innerWidth, innerHeight) * 0.07 + 20) / 46)); };
let BBID = null;
addEventListener('pointerdown', (e) => { const t = window.__t; if (!Hub.isTouch || !t || t.state !== 'run' || Hub.paused || !t.g) return; const cv = document.getElementById('cv'), r = cv.getBoundingClientRect(), rr = BR0(), cx = r.right - rr - BM, cy = r.bottom - rr - BM;
  if (Math.hypot(e.clientX - cx, e.clientY - cy) > rr * 1.25) return; e.stopPropagation(); e.preventDefault(); BBID = e.pointerId; t.g.bb = true; }, true);
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerId !== BBID) return; BBID = null; const t = window.__t; if (t && t.g) t.g.bb = false; e.stopPropagation(); }, true);
