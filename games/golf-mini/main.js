// Golf Mini – kéo ngược để chọn lực và hướng, thả để đánh. 18 lỗ có tường, cát, nước, cầu trượt và chướng ngại quay.
import { Hub, T, canvas, pointer, particles, text, panel, prompt, seg, career } from './kit.js';
const W = 360, H = 600, R = 7, HOLE = 11, C = canvas(W, H), P = particles();
// Mỗi lỗ: bóng s, lỗ h, par, tường w [x,y,w,h], cát s2, nước wa, quay sp [cx,cy,len,tốc]
const L = [
  { s: [180, 520], h: [180, 110], par: 2, w: [] },
  { s: [90, 520], h: [270, 110], par: 2, w: [[60, 300, 200, 18]] },
  { s: [180, 530], h: [180, 90], par: 3, w: [[0, 380, 230, 18], [130, 230, 230, 18]] },
  { s: [70, 520], h: [290, 520], par: 3, w: [[160, 150, 40, 450]] },
  { s: [180, 530], h: [180, 100], par: 2, w: [], sand: [[110, 260, 140, 90]] },
  { s: [180, 540], h: [180, 80], par: 3, w: [[0, 300, 140, 18], [220, 300, 140, 18]], water: [[60, 160, 240, 60]] },
  { s: [60, 540], h: [300, 70], par: 3, w: [[100, 420, 260, 16], [0, 280, 260, 16], [100, 150, 260, 16]] },
  { s: [180, 540], h: [180, 90], par: 3, w: [], spin: [[180, 320, 120, 1.6]] },
  { s: [300, 540], h: [60, 80], par: 3, w: [[150, 200, 60, 260]], sand: [[30, 200, 100, 120]], water: [[230, 120, 130, 70]] },
  { s: [180, 540], h: [180, 300], par: 2, w: [[110, 230, 140, 14], [110, 230, 14, 150], [236, 230, 14, 150], [110, 366, 50, 14], [200, 366, 50, 14]] },
  { s: [60, 540], h: [300, 540], par: 4, w: [[110, 140, 30, 460], [220, 0, 30, 460]] },
  { s: [180, 550], h: [180, 70], par: 3, w: [[40, 440, 120, 14], [200, 440, 120, 14]], spin: [[110, 260, 90, -2], [250, 260, 90, 2]] },
  { s: [180, 540], h: [180, 80], par: 3, w: [], water: [[0, 250, 150, 110], [210, 250, 150, 110]], sand: [[150, 140, 60, 60]] },
  { s: [50, 550], h: [310, 60], par: 4, w: [[0, 460, 290, 14], [70, 350, 290, 14], [0, 240, 290, 14], [70, 130, 290, 14]] },
  { s: [180, 550], h: [180, 200], par: 3, w: [[90, 120, 180, 14], [90, 120, 14, 180], [256, 120, 14, 180], [90, 286, 70, 14]], spin: [[180, 420, 110, 2.4]] },
  { s: [60, 540], h: [300, 90], par: 3, w: [], sand: [[0, 330, 360, 60]], water: [[120, 150, 120, 120]] },
  { s: [180, 560], h: [180, 330], par: 4, w: [[60, 220, 240, 14], [60, 220, 14, 220], [286, 220, 14, 220], [60, 426, 90, 14], [210, 426, 90, 14], [140, 280, 80, 14]], spin: [[180, 120, 120, -1.8]] },
  { s: [180, 560], h: [180, 60], par: 4, w: [[0, 470, 140, 14], [220, 470, 140, 14]], spin: [[110, 360, 80, 2.6], [250, 250, 80, -2.6]], water: [[0, 140, 120, 60], [240, 140, 120, 60]], sand: [[140, 150, 80, 40]] }
];
// 3 sân: Sân Xanh (gốc), Sân Gương (lật ngang, chướng ngại quay ngược), Sân Gió (gió đẩy bóng, chướng ngại quay nhanh hơn). Hoàn thành sân trước để mở sân sau.
const COURSES = [['0', 'Sân Xanh', 'Green'], ['1', 'Sân Gương', 'Mirror'], ['2', 'Sân Gió', 'Windy']];
const mir = (r) => [W - r[0] - r[2], r[1], r[2], r[3]];
function course(k) {
  if (k === 0) return L;
  if (k === 1) return L.map((l) => ({ s: [W - l.s[0], l.s[1]], h: [W - l.h[0], l.h[1]], par: l.par, w: l.w.map(mir), sand: (l.sand || []).map(mir), water: (l.water || []).map(mir), spin: (l.spin || []).map(([a, b, c, d]) => [W - a, b, c, -d]) }));
  return L.map((l, i) => ({ ...l, spin: (l.spin || []).map(([a, b, c, d]) => [a, b, c, d * 1.35]), wind: [Math.round(Math.sin(i * 2.3) * (40 + i * 4)), Math.round(Math.cos(i * 1.7) * 25)] }));
}
const CAR = career({
  missions: [
    { id: 'h', stat: 'holes', n: [3, 6, 9, 18], vi: 'Đánh xong {n} lỗ', en: 'Finish {n} holes' },
    { id: 'p', stat: 'par', n: [2, 4, 7, 10, 14], vi: 'Đạt par hoặc tốt hơn ở {n} lỗ', en: 'Par or better on {n} holes' },
    { id: 'b', stat: 'birdie', n: [1, 2, 4, 6], vi: 'Ghi {n} birdie', en: 'Score {n} birdies' },
    { id: 'a', stat: 'ace', n: [1, 2, 3], vi: 'Ghi {n} hole-in-one', en: 'Score {n} holes-in-one' },
    { id: 'd', stat: 'dry', n: [3, 6, 9], vi: '{n} lỗ liền không rơi nước', en: '{n} holes in a row with no splash' },
    { id: 'bk', stat: 'bank', n: [1, 3, 6], vi: 'Vào lỗ sau khi đập tường {n} lần', en: 'Bank into the hole {n} times' }
  ],
  unlocks: [{ lv: 2, vi: 'Bóng vàng', en: 'Golden ball' }, { lv: 4, vi: 'Đường ngắm dài hơn', en: 'Longer aim guide' }, { lv: 6, vi: 'Bóng hồng', en: 'Pink ball' }, { lv: 9, vi: 'Đuôi sao cho bóng', en: 'Star trail' }]
});
let cix = Math.min(+Hub.get('course', 0) || 0, 2), Ls = course(cix);
let li, ball, strokes, total, drag, state, tg = 0, scoreCard, sunk, dry = 0, bumps = 0, trail = [];
const done = () => Hub.get('done', [false, false, false]);
const ballC = () => (CAR.has(6) ? '#f6a6c5' : CAR.has(2) ? '#f2c14e' : '#fff');
const inR = (x, y, r) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
function reset(fresh = true) {
  const sv = Hub.get('run', null);
  if (!fresh && sv && sv.c === cix && sv.li > 0 && sv.li < 18) { li = sv.li; total = sv.total; scoreCard = sv.card; } else { li = 0; total = 0; scoreCard = []; Hub.set('run', null); }
  state = 'ready'; dry = 0; CAR.begin(); load();
}
function load() { bumps = 0; trail = []; const l = Ls[li]; ball = { x: l.s[0], y: l.s[1], vx: 0, vy: 0, last: [...l.s] }; strokes = 0; drag = null; sunk = 0; P.clear(); }
const moving = () => Math.hypot(ball.vx, ball.vy) > 4;
function shoot(dx, dy) {
  const m = Math.min(160, Math.hypot(dx, dy)); if (m < 8) return;
  if (state === 'ready') { state = 'run'; Hub.started(); }
  const a = Math.atan2(dy, dx); ball.vx = Math.cos(a) * m * 5.2; ball.vy = Math.sin(a) * m * 5.2; ball.last = [ball.x, ball.y];
  strokes++; Hub.sound.tone(180 + m, 0.06, 'triangle', 0.15);
}
function spinSegs(t) { return (Ls[li].spin || []).map(([cx, cy, len, sp]) => { const a = t * sp; return [cx - Math.cos(a) * len / 2, cy - Math.sin(a) * len / 2, cx + Math.cos(a) * len / 2, cy + Math.sin(a) * len / 2]; }); }
function collideRect(r) {
  const nx = Math.max(r[0], Math.min(ball.x, r[0] + r[2])), ny = Math.max(r[1], Math.min(ball.y, r[1] + r[3]));
  const dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy);
  if (d < R && d > 0) { const ux = dx / d, uy = dy / d; ball.x = nx + ux * R; ball.y = ny + uy * R; const dot = ball.vx * ux + ball.vy * uy; if (dot < 0) { ball.vx -= 1.8 * dot * ux; ball.vy -= 1.8 * dot * uy; bumps++; Hub.sound.tone(320, 0.03, 'square', 0.05); } }
  else if (d === 0) { ball.vy = -ball.vy; ball.y += ball.vy > 0 ? R : -R; }
}
function collideSeg([x1, y1, x2, y2]) {
  const vx = x2 - x1, vy = y2 - y1, t = Math.max(0, Math.min(1, ((ball.x - x1) * vx + (ball.y - y1) * vy) / (vx * vx + vy * vy)));
  const px = x1 + vx * t, py = y1 + vy * t, dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
  if (d < R + 4 && d > 0) { const ux = dx / d, uy = dy / d; ball.x = px + ux * (R + 4); ball.y = py + uy * (R + 4); const dot = ball.vx * ux + ball.vy * uy; if (dot < 60) { ball.vx -= (dot - 140) * ux; ball.vy -= (dot - 140) * uy; } }
}
function step(dt) {
  const l = Ls[li]; let fr = 1.15;
  if (l.wind && Math.hypot(ball.vx, ball.vy) > 4) { ball.vx += l.wind[0] * dt; ball.vy += l.wind[1] * dt; }
  if ((l.sand || []).some((r) => inR(ball.x, ball.y, r))) fr = 4.2;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  const k = Math.exp(-fr * dt); ball.vx *= k; ball.vy *= k;
  const sp = Math.hypot(ball.vx, ball.vy); if (sp < 14) { ball.vx = 0; ball.vy = 0; }
  if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx) * 0.8; } if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx) * 0.8; }
  if (ball.y < R + 50) { ball.y = R + 50; ball.vy = Math.abs(ball.vy) * 0.8; } if (ball.y > H - R) { ball.y = H - R; ball.vy = -Math.abs(ball.vy) * 0.8; }
  for (const r of l.w) collideRect(r);
  for (const s of spinSegs(tg)) collideSeg(s);
  if ((l.water || []).some((r) => inR(ball.x, ball.y, r)) && sp < 400) { P.burst(ball.x, ball.y, '#4a8fe0', 12, 90); Hub.sound.tone(140, 0.2, 'sine', 0.15); strokes++; dry = 0; ball.x = ball.last[0]; ball.y = ball.last[1]; ball.vx = ball.vy = 0; Hub.toast(T('Rơi xuống nước! +1 gậy', 'Splash! +1 stroke')); }
  const dh = Math.hypot(ball.x - l.h[0], ball.y - l.h[1]);
  if (dh < HOLE && sp < 520) sink(); else if (dh < HOLE + 6 && sp < 520) { ball.vx += (l.h[0] - ball.x) * 6 * dt; ball.vy += (l.h[1] - ball.y) * 6 * dt; }
}
function sink() {
  const l = Ls[li]; sunk = 1; ball.vx = ball.vy = 0; ball.x = l.h[0]; ball.y = l.h[1];
  total += strokes; scoreCard.push(strokes); P.burst(l.h[0], l.h[1], '#f2c14e', 18, 140); Hub.sound.play('win');
  const d = strokes - l.par, name = strokes === 1 ? T('Hole-in-one!', 'Hole-in-one!') : d <= -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : '+' + d;
  P.text(l.h[0], l.h[1] - 24, name, '#e8862a'); if (strokes === 1) Hub.unlock('ace'); if (d < 0) Hub.unlock('birdie');
  CAR.add('holes'); if (d <= 0) CAR.add('par'); if (d < 0) CAR.add('birdie'); if (strokes === 1) CAR.add('ace'); dry++; CAR.max('dry', dry); if (bumps > 0) CAR.add('bank');
  const bestH = Hub.get('hb' + cix, []); if (!bestH[li] || strokes < bestH[li]) { bestH[li] = strokes; Hub.set('hb' + cix, bestH); }
  if (li < Ls.length - 1) Hub.set('run', { c: cix, li: li + 1, total, card: scoreCard });
  setTimeout(() => {
    if (li === 8) Hub.unlock('half');
    if (li >= Ls.length - 1) { finish(); return; } li++; load();
  }, 1100);
}
function finish() {
  state = 'over'; Hub.set('run', null); const par = Ls.reduce((s, l) => s + l.par, 0), d = total - par;
  const dn = done(); const newly = !dn[cix]; dn[cix] = true; Hub.set('done', dn);
  Hub.unlock('all18'); if (d <= 0) Hub.unlock('underpar');
  const lines = [T('Tổng gậy: ', 'Strokes: ') + total + ' (par ' + par + ', ' + (d > 0 ? '+' : '') + d + ')'];
  if (newly && cix < 2) lines.push('🔓 ' + T('Mở sân mới: ', 'New course: ') + T(COURSES[cix + 1][1], COURSES[cix + 1][2]));
  Hub.gameOver({ next: cix < 2 ? () => { cix++; Hub.set('course', cix); Ls = course(cix); drawSeg(String(cix)); reset(true); } : undefined, nextLabel: T('Sân tiếp', 'Next course'), score: total, mode: cix ? 'c' + cix : undefined, lower: true, won: true, title: T('Xong 18 lỗ!', '18 holes done!'), lines: lines.concat(CAR.end(Math.max(10, 120 - d * 6))), format: (v) => v + T(' gậy', ' strokes') });
}
function update(dt) {
  tg += dt; P.update(dt);
  if (!sunk) for (let i = 0; i < 4; i++) step(dt / 4);
  if (CAR.has(9) && moving()) { trail.push([ball.x, ball.y]); if (trail.length > 14) trail.shift(); } else if (trail.length) trail.shift();
  // quá nhiều gậy: tự nhặt bóng (par + 5) để ván không bị kẹt
  if (state === 'run' && !sunk && !moving() && strokes >= Ls[li].par + 5) { Hub.toast(T('Quá số gậy – sang lỗ tiếp', 'Stroke limit – next hole')); strokes = Ls[li].par + 5; dry = 0; const l = Ls[li]; ball.x = l.h[0]; ball.y = l.h[1]; sink(); }
}
const DIMP = [[-0.3, 0.2], [0.25, 0.35], [0.4, -0.1], [-0.05, -0.3], [0, 0.55], [-0.5, -0.15]];
// Nền sân vẽ sẵn một lần mỗi lỗ (cỏ sọc, mép cỏ rậm, cát lấm tấm, tường gỗ nổi khối, lỗ golf có viền) theo đúng độ phân giải màn hình
let BG = null, BGK = '';
function course_bg(l) {
  const sc = Math.min(3, C.view.scale || 1), key = li + ':' + cix + ':' + sc.toFixed(2); if (BG && BGK === key) return BG;
  BG = BG || document.createElement('canvas'); BG.width = Math.round(W * sc); BG.height = Math.round(H * sc); BGK = key; const c = BG.getContext('2d'); c.setTransform(sc, 0, 0, sc, 0, 0);
  c.fillStyle = '#5fb56f'; c.fillRect(0, 0, W, H);
  const fw = c.createLinearGradient(0, 0, 0, H); fw.addColorStop(0, '#86d495'); fw.addColorStop(1, '#78c988'); c.fillStyle = fw; c.fillRect(0, 46, W, H - 46);
  c.save(); c.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 50; y < H; y += 40) c.fillRect(0, y, W, 20);
  let sd = 7; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); c.fillStyle = 'rgba(30,90,40,.10)'; for (let k = 0; k < 420; k++) c.fillRect(rr() * W, rr() * H, 1, 2.5); c.restore();
  c.strokeStyle = '#a87650'; c.lineWidth = 4; c.strokeRect(2, 48, W - 4, H - 50); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.strokeRect(4.5, 50.5, W - 9, H - 55);
  for (const r of l.sand || []) { c.fillStyle = '#e6c97c'; c.beginPath(); c.roundRect(r[0] - 1, r[1] + 1, r[2] + 2, r[3] + 1, 10); c.fill(); c.fillStyle = '#f3dc9a'; c.beginPath(); c.roundRect(r[0], r[1], r[2], r[3], 9); c.fill(); c.fillStyle = 'rgba(160,120,50,.25)'; for (let k = 0; k < r[2] * r[3] / 60; k++) c.fillRect(r[0] + 3 + rr() * (r[2] - 6), r[1] + 3 + rr() * (r[3] - 6), 1.4, 1.4); }
  for (const r of l.water || []) { const wg = c.createLinearGradient(0, r[1], 0, r[1] + r[3]); wg.addColorStop(0, '#5aa6ea'); wg.addColorStop(1, '#3f86d4'); c.fillStyle = 'rgba(30,70,30,.25)'; c.beginPath(); c.roundRect(r[0] - 3, r[1] - 3, r[2] + 6, r[3] + 6, 11); c.fill(); c.fillStyle = wg; c.beginPath(); c.roundRect(r[0], r[1], r[2], r[3], 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(r[0] + 4, r[1] + 3, r[2] - 8, 3); }
  // vùng gạt (green) quanh lỗ
  const gg = c.createRadialGradient(l.h[0], l.h[1], 4, l.h[0], l.h[1], 46); gg.addColorStop(0, '#a5e6ae'); gg.addColorStop(1, 'rgba(165,230,174,0)'); c.fillStyle = gg; c.beginPath(); c.arc(l.h[0], l.h[1], 46, 0, 7); c.fill();
  c.fillStyle = '#e9f4e5'; c.beginPath(); c.arc(l.h[0], l.h[1], HOLE + 2, 0, 7); c.fill(); const hg = c.createRadialGradient(l.h[0], l.h[1] - 3, 1, l.h[0], l.h[1], HOLE); hg.addColorStop(0, '#0f1a10'); hg.addColorStop(1, '#2e3d2f'); c.fillStyle = hg; c.beginPath(); c.arc(l.h[0], l.h[1], HOLE, 0, 7); c.fill();
  for (const r of l.w) { c.fillStyle = 'rgba(30,50,20,.3)'; c.fillRect(r[0] + 2, r[1] + 4, r[2], r[3]); c.fillStyle = '#8a5d3b'; c.fillRect(r[0], r[1], r[2], r[3]); c.fillStyle = '#c99566'; c.fillRect(r[0], r[1], r[2], Math.min(5, r[3])); c.fillStyle = 'rgba(0,0,0,.12)'; if (r[2] > r[3]) for (let x = r[0] + 18; x < r[0] + r[2]; x += 22) c.fillRect(x, r[1] + 5, 1.5, r[3] - 5); else for (let y = r[1] + 18; y < r[1] + r[3]; y += 22) c.fillRect(r[0], y, r[2], 1.5); }
  return BG;
}
function drawRects(ctx, list, c, b) { for (const r of list || []) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2], r[3], 8); ctx.fill(); if (b) { ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.stroke(); } } }
function render() {
  const ctx = C.ctx, l = Ls[li];
  ctx.drawImage(course_bg(l), 0, 0, W, H);
  // mặt nước gợn sóng (động)
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; for (const r of l.water || []) { ctx.save(); ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2], r[3], 8); ctx.clip(); for (let k = 0; k < 4; k++) { const yy = r[1] + 8 + ((k * 13 + tg * 6) % Math.max(10, r[3] - 8)), xx = r[0] + ((k * 37 + tg * 10) % Math.max(10, r[2] - 20)); ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 7, yy - 3, xx + 14, yy); ctx.stroke(); } ctx.restore(); }
  ctx.lineCap = 'round'; for (const [a, b, c, d] of spinSegs(tg)) { ctx.strokeStyle = 'rgba(40,30,90,.25)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(a + 2, b + 3); ctx.lineTo(c + 2, d + 3); ctx.stroke(); ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b - 2); ctx.lineTo(c, d - 2); ctx.stroke(); }
  const wav = Math.sin(tg * 4) * 3;
  ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.h[0], l.h[1]); ctx.lineTo(l.h[0], l.h[1] - 38); ctx.stroke();
  ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(l.h[0], l.h[1] - 38); ctx.quadraticCurveTo(l.h[0] + 10, l.h[1] - 34 + wav, l.h[0] + 20, l.h[1] - 31 + wav); ctx.lineTo(l.h[0], l.h[1] - 24); ctx.fill();
  if (drag && !moving()) {
    const dx = drag.sx - drag.x, dy = drag.sy - drag.y, m = Math.min(160, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + Math.cos(a) * m * (CAR.has(4) ? 1.9 : 1.2), ball.y + Math.sin(a) * m * (CAR.has(4) ? 1.9 : 1.2)); ctx.stroke(); ctx.setLineDash([]);
    panel(ctx, ball.x - 24, ball.y + 13, 48, 8, 4, 'rgba(20,40,20,.35)'); panel(ctx, ball.x - 23, ball.y + 14, Math.max(6, 46 * m / 160), 6, 3, 'hsl(' + (120 - m * 0.75) + ',80%,55%)');
  }
  trail.forEach(([x, y], i) => { ctx.globalAlpha = i / trail.length * 0.6; ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y, R * i / trail.length, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
  if (!sunk) { ctx.fillStyle = 'rgba(20,50,20,.25)'; ctx.beginPath(); ctx.ellipse(ball.x + 2.5, ball.y + 3.5, R, R * 0.8, 0, 0, 7); ctx.fill(); const bg = ctx.createRadialGradient(ball.x - R * 0.35, ball.y - R * 0.4, 1, ball.x, ball.y, R); bg.addColorStop(0, '#fff'); bg.addColorStop(0.6, ballC()); bg.addColorStop(1, 'rgba(120,120,140,.9)'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(ball.x, ball.y, R, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.08)'; for (const [dx, dy] of DIMP) { ctx.beginPath(); ctx.arc(ball.x + dx * R, ball.y + dy * R, 0.9, 0, 7); ctx.fill(); }
    if (state === 'run' && !moving() && !drag) { const pk = 0.5 + 0.5 * Math.sin(tg * 4); ctx.strokeStyle = 'rgba(255,255,255,' + (0.3 + pk * 0.5) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ball.x, ball.y, R + 5 + pk * 3, 0, 7); ctx.stroke(); } }
  P.draw(ctx);
  panel(ctx, 0, 0, W, 46, 0, 'rgba(255,255,255,.88)');
  text(ctx, T('Lỗ ', 'Hole ') + (li + 1) + '/18', 14, 30, 16, '#352d5c', 'left', 900);
  text(ctx, 'Par ' + l.par + ' · ' + T('Gậy ', 'Strokes ') + strokes, W / 2, 30, 15, '#655e85', 'center', 800);
  text(ctx, T('Tổng ', 'Total ') + (total + strokes), W - 14, 30, 15, '#352d5c', 'right', 800);
  if (l.wind) { const wm = Math.hypot(l.wind[0], l.wind[1]), wa = Math.atan2(l.wind[1], l.wind[0]); panel(ctx, W - 74, 54, 64, 30, 10, 'rgba(255,255,255,.85)'); ctx.save(); ctx.translate(W - 58, 69); ctx.rotate(wa); ctx.strokeStyle = '#4a8fe0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.lineTo(4, -5); ctx.moveTo(9, 0); ctx.lineTo(4, 5); ctx.stroke(); ctx.restore(); text(ctx, String(Math.round(wm / 10)), W - 28, 74, 13, '#4a8fe0', 'center', 900); }
  // phiếu điểm: một chấm mỗi lỗ
  for (let i = 0; i < 18; i++) { const sc = scoreCard[i], x = W / 2 - 18 * 7 + i * 14 + 7, y = H - 10, dd = sc == null ? null : sc - Ls[i].par; ctx.fillStyle = i === li && sc == null ? '#fff' : dd == null ? 'rgba(255,255,255,.35)' : dd < 0 ? '#f2c14e' : dd === 0 ? '#3fb47a' : '#e8536f'; ctx.beginPath(); ctx.arc(x, y, i === li ? 4.5 : 3.5, 0, 7); ctx.fill(); }
  if (state === 'ready') {
    prompt(ctx, W, H, li ? T('Tiếp tục từ lỗ ', 'Resume at hole ') + (li + 1) : T('Kéo ngược từ bóng rồi thả', 'Drag back from the ball, release'), li ? T('Nút Chơi lại để đánh từ lỗ 1', 'Restart to begin at hole 1') : T('Kéo càng xa đánh càng mạnh', 'Longer drag = stronger shot'));
    CAR.draw(ctx, W / 2, H / 2 + 62, 290);
  }
}
pointer(C.cv, W, H, {
  down(x, y) { if (Hub.paused || state === 'over' || moving() || sunk) return; drag = { sx: x, sy: y, x, y }; },
  move(x, y, d) { if (drag && d) { drag.x = x; drag.y = y; } },
  up() { if (!drag) return; const d = drag; drag = null; if (!moving() && !sunk) shoot(d.sx - d.x, d.sy - d.y); }
});
Hub.on('restart', () => reset(true));
const drawSeg = seg(COURSES.map((c, i) => [c[0], (i && !done()[i - 1] ? '🔒 ' : '') + c[1], (i && !done()[i - 1] ? '🔒 ' : '') + c[2]]), String(cix), (m) => { const k = +m; if (k > 0 && !done()[k - 1]) { Hub.toast(T('Hoàn thành ', 'Finish ') + T(COURSES[k - 1][1], COURSES[k - 1][2]) + T(' để mở', ' to unlock')); drawSeg(String(cix)); return; } cix = k; Hub.set('course', k); Ls = course(k); reset(false); });
reset(false); Hub.loop(update, render, 120).start();
// [w25] Đua online: cùng sân, mọi người đánh từ lỗ 1 (sân khóa vẫn đua được), ít gậy hơn thắng
if (Hub.race) Hub.race.adapt({ modes: COURSES, mode: () => String(cix), lower: true, dur: 900,
  load: (c) => { const k = c.mode != null ? +c.mode : cix; if (k >= 0 && k < COURSES.length) { cix = k; Ls = course(k); drawSeg(String(cix)); } reset(true); },
  score: () => total, fmt: (v) => v + T(' gậy', ' strokes') });
window.__t = { CAR, get cix() { return cix; }, get ball() { return ball; }, get li() { return li; }, get strokes() { return strokes; }, get total() { return total; }, get state() { return state; }, shoot, L, jump(i) { li = i; load(); }, sinkNow() { sink(); } };
