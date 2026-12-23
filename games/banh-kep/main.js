// Bánh Kẹp Nhanh Tay – khách xếp hàng gọi bánh, bạn xếp đúng thứ tự nguyên liệu thật nhanh. Mỗi ca một ngày; đạt chỉ tiêu để mở ngày mới với món phức tạp hơn.
import { arcade, Hub, T, text, panel, rand, irand, pick, clamp, hud } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
const W = 360, H = 600;
// [id, vi, en, màu, độ dày]
const ING = [['bot', 'Bánh dưới', 'Bottom bun', '#e8b06a', 14], ['top', 'Bánh trên', 'Top bun', '#e8b06a', 22], ['meat', 'Thịt', 'Patty', '#8a5a3a', 12], ['cheese', 'Phô mai', 'Cheese', '#f2c14e', 5], ['lettuce', 'Xà lách', 'Lettuce', '#7fc96a', 7], ['tomato', 'Cà chua', 'Tomato', '#e8536f', 7], ['egg', 'Trứng', 'Egg', '#fff8ec', 7], ['onion', 'Hành tím', 'Onion', '#b48ad8', 6]];
const FACES = ['#f6d2b8', '#e8b898', '#c99a7a', '#f2dcc8', '#a87a5a'];
// [w27] khung co giãn: cảnh quầy (toạ độ thiết kế 360×444) phóng theo màn; nút nguyên liệu to xếp dưới (màn dọc) hoặc thành khối bên phải (màn ngang)
let VW = 360, VH = 600, SC = 1, SX = 0, SY = 0, NI = 8; const BR = [];
function relay(w, h) { VW = w; VH = h; const land = w > h * 1.15, gap = 10; let ax, ay, aw, ah;
  if (land) { SC = Math.min(h / 444, w * 0.55 / 360); SX = 0; SY = Math.max(0, (h - 444 * SC) / 2); ax = 360 * SC + 14; ay = 12; aw = w - ax - 14; ah = h - 24; }
  else { SC = Math.min(w / 360, (h - Math.max(200, h * 0.3)) / 444); SX = (w - 360 * SC) / 2; SY = 0; ax = 10; ay = 444 * SC + 6; aw = w - 20; ah = h - ay - 10; }
  let best = null; for (const cols of [2, 3, 4]) { const rows = Math.ceil(NI / cols), cw = Math.min(160, (aw - (cols - 1) * gap) / cols), ch = Math.min(130, (ah - (rows - 1) * gap) / rows, cw * 1.05), sc = Math.min(cw / 80, ch / 62); if (!best || sc > best.sc) best = { cols, rows, cw, ch, sc }; }
  const { cols, rows, cw, ch } = best, gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap, x0 = ax + (aw - gw) / 2, y0 = ay + ah - gh; /* sát đáy: gần ngón cái */
  for (let i = 0; i < 8; i++) BR[i] = [x0 + (i % cols) * (cw + gap), y0 + Math.floor(Math.min(i, NI - 1) / cols) * (ch + gap), cw, ch]; }
relay(360, 600);
const BTN = (i) => BR[i];
const sv = (x, y) => [SX + x * SC, SY + y * SC];
function order(g) { const n = g.nIng, len = irand(1, g.maxLen), fill = []; for (let i = 0; i < len; i++) fill.push(irand(2, n - 1)); return [0, ...fill, 1]; }
function cust(g) { const p = g.pat * rand(0.9, 1.15) * (1 + (g.maxLen - 1) * 0.12); return { o: order(g), p, pm: p, shirt: pick(['#7fb7e8', '#f4a3b8', '#9fd6b2', '#f2c97a', '#b9a6ec', '#f0a77d']), face: pick(FACES), hat: Math.random() < 0.4 ? pick(['#7b68c8', '#4a8fe0', '#e8536f', '#3fb47a']) : null, mood: 0 }; }
arcade({
  modes: DIFF, defMode: 'default',
  goal: 60,
  perks: [['calm', '⏳', 'Khách kiên nhẫn', 'Patient guests', 'Khách chờ lâu hơn 8%', 'Guests wait 8% longer', 3, 50], ['tip', '💵', 'Tiền boa', 'Big tips', 'Tiền boa nhiều hơn 10%', '10% bigger tips', 3, 60], ['heart', '❤️', 'Thêm tim', 'Extra heart', 'Thêm 1 tim mỗi ca', '1 more heart per shift', 2, 120]],
  coins: (s) => s / 2,
  W, H, fluid: { minH: 440, maxW: 1000, maxH: 780 }, layout(w, h) { relay(w, h); }, startKeys: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'],
  title: () => T('Ngày ', 'Day ') + Hub.get('day', 1), sub: () => T('Chỉ tiêu: ', 'Target: ') + target(Hub.get('day', 1)) + T(' xu · chạm nguyên liệu theo đúng thứ tự', ' coins · tap ingredients in order'),
  init: (mode, api) => { const day = Hub.get('day', 1), g = { k: DK[mode] || 1, dk: mode, day, nIng: Math.min(8, 4 + day), maxLen: Math.min(6, 1 + Math.ceil(day / 2)), pat: Math.max(7, 16 - day * 0.6) * (1 + api.perk('calm') * 0.08) / (DK[mode] || 1), tipK: 1 + api.perk('tip') * 0.1, q: [], stack: [], time: mode === 'easy' ? 90 : mode === 'expert' ? 65 : 75, lives: 3 + api.perk('heart') + (mode === 'easy' ? 1 : mode === 'expert' ? -1 : 0), score: 0, served: 0, combo: 0, best: 0, miss: 0, fall: null, flash: 0, next: 0 }; g.q.push(cust(g), cust(g)); NI = g.nIng; relay(VW, VH); return g; },
  down(x, y, g, api) { for (let i = 0; i < g.nIng; i++) { const b = BTN(i); if (x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]) return add(g, api, i); } },
  key(c, g, api) { if (c.startsWith('Digit')) { const i = +c.slice(5) - 1; if (i >= 0 && i < g.nIng) add(g, api, i); } },
  update(dt, g, api) { g.time -= dt; g.flash = Math.max(0, g.flash - dt); if (g.fall) { g.fall.t += dt; if (g.fall.t > 0.6) g.fall = null; }
    g.next -= dt; if (g.q.length < 3 && g.next <= 0) { g.q.push(cust(g)); g.next = rand(2, 4); }
    for (const c of g.q) { c.p -= dt; c.mood = c.p / c.pm; }
    const gone = g.q.filter((c) => c.p <= 0); if (gone.length) { g.q = g.q.filter((c) => c.p > 0); g.lives -= gone.length; g.combo = 0; g.stack = []; api.shake(5); Hub.sound.tone(150, 0.2, 'sawtooth', 0.07); Hub.toast(T('😤 Khách bỏ đi!', '😤 A guest walked out!')); if (!g.q.length) { g.q.push(cust(g)); } }
    if (g.lives <= 0 || g.time <= 0) { g.time = Math.max(0, g.time); const t = target(g.day), ok = g.score >= t; if (ok) { Hub.set('day', g.day + 1); if (g.day + 1 >= 5) Hub.unlock('day5'); if (g.day + 1 >= 10) Hub.unlock('day10'); if (g.miss === 0 && g.served >= 10) Hub.unlock('clean'); }
      return api.end(g.score, { won: ok, next: ok, nextLabel: ok ? T('Vào ngày ', 'Start day ') + (g.day + 1) : undefined, title: ok ? T('Đạt chỉ tiêu! Mở ngày ', 'Target reached! Day ') + (g.day + 1) + T('', ' unlocked') : g.lives <= 0 ? T('Hết tim rồi', 'Out of hearts') : T('Hết ca – chưa đạt chỉ tiêu', 'Shift over – target missed'), lines: [T('Ngày ', 'Day ') + g.day + ' · ' + T('chỉ tiêu ', 'target ') + t + T(' xu', ' coins'), T('Phục vụ: ', 'Served: ') + g.served + ' · ' + T('chuỗi dài nhất ', 'best streak ') + g.best] }); } },
  draw(ctx, g, api) { ctx.fillStyle = '#fff4e6'; ctx.fillRect(0, 0, VW, VH); ctx.save(); ctx.translate(SX, SY); ctx.scale(SC, SC); ctx.fillStyle = '#f6e0c8'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, 0, 20, 170);
    // khách: thân áo dưới khuôn mặt (vẽ trước quầy)
    g.q.forEach((c, i) => { const x = 60 + i * 120; ctx.fillStyle = c.shirt || '#9aa0b5'; ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(x, 172, 34, 30, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; });
    ctx.fillStyle = '#b8864f'; ctx.fillRect(0, 164, W, 20); ctx.fillStyle = '#d8a96e'; ctx.fillRect(0, 164, W, 5); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(0, 184, W, 4);
    ctx.fillStyle = '#e8d2b0'; ctx.fillRect(0, 188, W, 252); ctx.fillStyle = 'rgba(160,120,70,.08)'; for (let y = 200; y < 440; y += 22) ctx.fillRect(0, y, W, 2);
    g.q.forEach((c, i) => { const x = 60 + i * 120, y = 112; ctx.fillStyle = c.face; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); if (c.hat) { ctx.fillStyle = c.hat; ctx.beginPath(); ctx.arc(x, y - 14, 22, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 28, y - 16, 56, 6); }
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 9, y - 2, 3, 0, 7); ctx.arc(x + 9, y - 2, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2.5; ctx.beginPath(); const md = c.mood > 0.5 ? 1 : c.mood > 0.25 ? 0 : -1; ctx.moveTo(x - 8, y + 10); ctx.quadraticCurveTo(x, y + 10 + md * 6, x + 8, y + 10); ctx.stroke();
      ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.fillRect(x - 40, y + 34, 80, 7); ctx.fillStyle = c.mood > 0.5 ? '#3fb47a' : c.mood > 0.25 ? '#f2c14e' : '#e8536f'; ctx.fillRect(x - 40, y + 34, 80 * clamp(c.mood, 0, 1), 7);
      panel(ctx, x - 50, 14, 100, 58, 12, i === 0 ? '#fff' : 'rgba(255,255,255,.7)'); drawStack(ctx, x, 66, c.o, Math.min(0.6, 50 / c.o.reduce((a, j) => a + ING[j][4] + 1, 0)), c.o.length); if (i === 0) { ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x - 50, 14, 100, 58, 12); ctx.stroke(); } });
    const cur = g.q[0]; ctx.fillStyle = 'rgba(80,50,20,.15)'; ctx.beginPath(); ctx.ellipse(W / 2, 418, 96, 15, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(W / 2, 410, 92, 16, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#d8cdef'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(W / 2, 408, 70, 9, 0, 3.6, 5.4); ctx.stroke();
    if (g.fall) { ctx.save(); ctx.globalAlpha = 1 - g.fall.t / 0.6; ctx.translate(W / 2 + g.fall.t * 140, 404 + g.fall.t * g.fall.t * 300); ctx.rotate(g.fall.t * 2); drawStack(ctx, 0, 0, g.fall.s, 1, g.fall.s.length); ctx.restore(); }
    drawStack(ctx, W / 2, 404, g.stack, 1, g.stack.length);
    if (cur && g.stack.length < cur.o.length) { const nx = cur.o[g.stack.length]; text(ctx, T('Tiếp theo: ', 'Next: ') + T(ING[nx][1], ING[nx][2]), W / 2, 240, 14, '#8a6440', 'center', 900); }
    ctx.restore(); /* nút nguyên liệu vẽ theo toạ độ màn */
    for (let i = 0; i < g.nIng; i++) { const b = BTN(i), hint = cur && cur.o[g.stack.length] === i && g.day <= 2; panel(ctx, b[0], b[1], b[2], b[3], 14, hint ? '#efe9ff' : '#fff'); if (hint) { ctx.strokeStyle = '#a99be0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(b[0], b[1], b[2], b[3], 14); ctx.stroke(); }
      const z = Math.min(b[2] / 80, b[3] / 62); drawIng(ctx, b[0] + b[2] / 2, b[1] + b[3] * 0.4, i, 0.7 * z); text(ctx, T(ING[i][1], ING[i][2]), b[0] + b[2] / 2, b[1] + b[3] - 9 * z, Math.min(10.5 * z, 15), '#655e85', 'center', 800); text(ctx, String(i + 1), b[0] + 9 * z, b[1] + 15 * z, 10 * z, '#b8b0d0', 'center', 900); }
    ctx.save(); ctx.translate(SX, SY); ctx.scale(SC, SC);
    if (g.flash > 0) { ctx.fillStyle = 'rgba(232,83,111,' + g.flash * 0.6 + ')'; ctx.fillRect(0, 184, W, 256); }
    panel(ctx, 8, 190, 110, 26, 13, 'rgba(255,255,255,.85)'); hud(ctx, [['coin', g.score + ' / ' + target(g.day)]], 63, 208, 12.5, g.score >= target(g.day) ? '#3fb47a' : '#352d5c', 'center', 900);
    panel(ctx, W - 118, 190, 110, 26, 13, 'rgba(255,255,255,.85)'); hud(ctx, [['clock', String(Math.ceil(g.time))], ['heart', String(Math.max(0, g.lives))]], W - 63, 208, 12, g.time < 10 ? '#e8536f' : '#352d5c');
    if (g.combo >= 3) hud(ctx, [['flame', 'x' + g.combo]], W / 2, 240, 15, '#e8536f', 'center', 900);
    if (api.state === 'ready') text(ctx, T('Ngày ', 'Day ') + g.day, W / 2, 300, 40, 'rgba(53,45,92,.18)', 'center', 900);
    ctx.restore();
  }
});
function target(d) { return 50 + d * 30; }
function add(g, api, i) { const c = g.q[0]; if (!c) return; const need = c.o[g.stack.length];
  if (i !== need) { g.fall = { s: g.stack.slice(), t: 0 }; g.stack = []; g.combo = 0; g.miss++; g.flash = 0.4; c.p -= 1; Hub.sound.tone(170, 0.12, 'square', 0.07); Hub.vibrate(40); api.shake(3); return; }
  g.stack.push(i); Hub.sound.tone(420 + g.stack.length * 50, 0.04, 'triangle', 0.07);
  if (g.stack.length === c.o.length) { g.combo++; g.best = Math.max(g.best, g.combo); if (g.combo >= 10) Hub.unlock('combo10'); const base = 4 + (c.o.length - 2) * 3, tip = Math.round(base * clamp(c.p / c.pm, 0, 1) * g.tipK), mult = 1 + Math.min(1, g.combo * 0.1), earn = Math.round((base + tip) * mult);
    g.score += earn; g.served++; g.time += 1; api.P.text(...sv(W / 2, 360), '+' + earn, '#3fb47a'); api.P.burst(...sv(W / 2, 390), '#f2c14e', 14, 140, 200); api.P.ring(...sv(W / 2, 400), '#3fb47a', 70 * SC); Hub.vibrate(15); Hub.sound.play('bonus'); g.stack = []; g.q.shift(); if (!g.q.length) { g.q.push(cust(g)); } g.next = Math.min(g.next, 1.2); } }
function drawStack(ctx, x, y, s, k, n) { let yy = y; for (let j = 0; j < n; j++) { const th = ING[s[j]][4] * k; drawIng(ctx, x, yy - th / 2, s[j], k); yy -= th + 1; } }
function drawIng(ctx, x, y, i, k) { const w = 70 * k, c = ING[i][3]; ctx.fillStyle = c; ctx.strokeStyle = 'rgba(53,45,92,.2)'; ctx.lineWidth = 1.2; ctx.beginPath();
  if (i === 0) ctx.roundRect(x - w / 2, y - 7 * k, w, 14 * k, [3 * k, 3 * k, 8 * k, 8 * k]);
  else if (i === 1) { ctx.moveTo(x - w / 2, y + 11 * k); ctx.quadraticCurveTo(x - w / 2, y - 13 * k, x, y - 13 * k); ctx.quadraticCurveTo(x + w / 2, y - 13 * k, x + w / 2, y + 11 * k); ctx.closePath(); }
  else if (i === 2) ctx.roundRect(x - w / 2 - 2 * k, y - 6 * k, w + 4 * k, 12 * k, 6 * k);
  else if (i === 3) { ctx.moveTo(x - w / 2, y - 2.5 * k); ctx.lineTo(x + w / 2, y - 2.5 * k); ctx.lineTo(x + w / 2, y + 2.5 * k); ctx.lineTo(x + w / 4, y + 2.5 * k); ctx.lineTo(x + w / 6, y + 9 * k); ctx.lineTo(x, y + 2.5 * k); ctx.lineTo(x - w / 2, y + 2.5 * k); ctx.closePath(); }
  else if (i === 4) { ctx.moveTo(x - w / 2 - 4 * k, y); for (let t = 0; t <= 8; t++) ctx.lineTo(x - w / 2 - 4 * k + t * (w + 8 * k) / 8, y + (t % 2 ? -4 : 4) * k); ctx.lineTo(x + w / 2, y + 3 * k); ctx.lineTo(x - w / 2, y + 3 * k); ctx.closePath(); }
  else if (i === 5) { ctx.roundRect(x - w / 2 + 2 * k, y - 3.5 * k, w / 2 - 3 * k, 7 * k, 3 * k); ctx.roundRect(x + 1 * k, y - 3.5 * k, w / 2 - 3 * k, 7 * k, 3 * k); }
  else if (i === 6) { ctx.ellipse(x, y, w / 2 - 4 * k, 4 * k, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(x, y - 1 * k, 9 * k, 3.5 * k, 0, 0, 7); }
  else { for (const dx of [-0.28, 0, 0.28]) { ctx.moveTo(x + dx * w + 9 * k, y); ctx.ellipse(x + dx * w, y, 9 * k, 3 * k, 0, 0, 7); } }
  ctx.fill(); ctx.stroke(); if (i === 1) { ctx.fillStyle = '#fff4d6'; for (const [dx, dy] of [[-14, -4], [0, -8], [14, -4], [6, 0], [-8, 1]]) { ctx.beginPath(); ctx.ellipse(x + dx * k, y + dy * k, 2 * k, 1.2 * k, 0.3, 0, 7); ctx.fill(); } } }
