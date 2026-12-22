import { run, T, rr, shade, rgba, txt, ball, shadowEllipse } from './duo.js';
import { WW, WH, BODY, BAL_R, BAL_DY, FLOOR_Y, ARENAS, newRound, step, result, ai, setLang } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#ff5a5f', '#a259ff'], BODYC = ['#ff8a3d', '#3fb8e0'];
const TAU = Math.PI * 2;
const wrapDx = (dx) => (dx > WW / 2 ? dx - WW : dx < -WW / 2 ? dx + WW : dx);

// mây nền cố định (x, y, cỡ, tốc độ)
const CLOUDS = [[120, 140, 1.1, 8], [520, 90, 0.8, 12], [980, 170, 1.3, 6], [1380, 110, 0.9, 10], [760, 250, 0.7, 14]];
function cloud(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, 34 * s, 0, TAU); c.arc(x + 40 * s, y - 14 * s, 42 * s, 0, TAU); c.arc(x + 86 * s, y, 32 * s, 0, TAU); c.arc(x + 44 * s, y + 12 * s, 36 * s, 0, TAU); c.fill(); }
function hills(c, base, amp, freq, ph, col) { c.fillStyle = col; c.beginPath(); c.moveTo(0, WH); for (let x = 0; x <= WW; x += 40) c.lineTo(x, base - Math.sin(x * freq + ph) * amp - Math.sin(x * freq * 2.3 + ph * 1.7) * amp * 0.35); c.lineTo(WW, WH); c.fill(); }
function peaks(c, base, h, n, col, snow) {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, WH); const w = WW / n;
  for (let i = 0; i <= n; i++) { const x = i * w; c.lineTo(x, base); c.lineTo(x + w / 2, base - h * (0.6 + ((i * 37) % 10) / 25)); }
  c.lineTo(WW, WH); c.fill();
  if (snow) { c.fillStyle = snow; for (let i = 0; i < n; i++) { const x = i * w, ph = base - h * (0.6 + ((i * 37) % 10) / 25); c.beginPath(); c.moveTo(x + w / 2, ph); c.lineTo(x + w / 2 - w * 0.14, ph + (base - ph) * 0.3); c.lineTo(x + w / 2, ph + (base - ph) * 0.22); c.lineTo(x + w / 2 + w * 0.14, ph + (base - ph) * 0.3); c.fill(); } }
}

// w20: phần tĩnh của bầu trời (dải màu, mặt trời/trăng, đồi núi, thành phố) vẽ sẵn 1 lần cho mỗi đấu trường → mỗi khung chỉ còn mây, mưa, sao lấp lánh
let skyC = null, skyId = '';
function skyLayer(a) {
  if (skyId === a.id && skyC) return skyC;
  const k = 0.75; skyC = skyC || document.createElement('canvas'); skyC.width = WW * k; skyC.height = WH * k; skyId = a.id;
  const c = skyC.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, WH); g.addColorStop(0, a.sky[0]); g.addColorStop(1, a.sky[1]); c.fillStyle = g; c.fillRect(0, 0, WW, WH);
  const id = a.id;
  if (id === 'meadow') { c.fillStyle = 'rgba(255,244,190,.25)'; c.beginPath(); c.arc(1340, 150, 120, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,244,190,.9)'; c.beginPath(); c.arc(1340, 150, 70, 0, TAU); c.fill(); hills(c, 700, 60, 0.004, 1, '#9be08a'); hills(c, 770, 40, 0.006, 3, '#6cc56b'); }
  else if (id === 'lake') { const sg = c.createRadialGradient(800, 640, 20, 800, 640, 420); sg.addColorStop(0, 'rgba(255,230,140,.95)'); sg.addColorStop(0.25, 'rgba(255,170,90,.5)'); sg.addColorStop(1, 'rgba(255,140,90,0)'); c.fillStyle = sg; c.fillRect(0, 0, WW, WH); c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(800, 650, 90, 0, TAU); c.fill(); peaks(c, 760, 230, 6, '#c9758a', null); peaks(c, 790, 150, 9, '#9c5a7a', null); }
  else if (id === 'storm') hills(c, 780, 50, 0.005, 2, '#38446b');
  else if (id === 'cave') { c.fillStyle = '#1e142c'; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= WW; x += 80) c.lineTo(x, 90 + Math.sin(x * 0.03) * 30); c.lineTo(WW, 0); c.fill(); }
  else if (id === 'peaks') { c.fillStyle = 'rgba(255,255,240,.9)'; c.beginPath(); c.arc(260, 150, 60, 0, TAU); c.fill(); peaks(c, 780, 360, 5, '#8fb5c9', '#ffffff'); peaks(c, 820, 200, 8, '#6d93a8', '#eef6fb'); }
  else if (id === 'night') { c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(1320, 150, 54, 0, TAU); c.fill(); c.fillStyle = '#0d0b2b'; c.beginPath(); c.arc(1342, 138, 48, 0, TAU); c.fill(); c.fillStyle = '#1b1640'; for (let i = 0; i < 22; i++) { const w = 50 + (i * 31) % 50, h = 90 + (i * 53) % 160, x = i * 76; c.fillRect(x, 830 - h, w, h); } c.fillStyle = 'rgba(255,214,120,.7)'; for (let i = 0; i < 60; i++) { const x = (i * 76 + (i * 13) % 40) % WW, y = 830 - 30 - (i * 29) % 130; if ((i * 7) % 3) c.fillRect(x, y, 6, 8); } }
  return skyC;
}
function drawSky(c, a, t, S) {
  c.drawImage(skyLayer(a), 0, 0, WW, WH);
  const id = a.id;
  if (id === 'meadow') { for (const [x, y, s, v] of CLOUDS) cloud(c, ((x + t * v) % (WW + 300)) - 150, y, s, 'rgba(255,255,255,.85)'); }
  else if (id === 'lake') { for (const [x, y, s, v] of CLOUDS) cloud(c, ((x + t * v * 0.6) % (WW + 300)) - 150, y, s * 0.9, 'rgba(255,214,186,.7)'); }
  else if (id === 'storm') {
    for (const [x, y, s, v] of CLOUDS) cloud(c, ((x + t * v * 1.6) % (WW + 300)) - 150, y - 40, s * 1.4, 'rgba(40,48,80,.8)');
    c.strokeStyle = 'rgba(200,215,255,.22)'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 70; i++) { const x = ((i * 137 + t * 200) % (WW + 200)) - 100, y = ((i * 71 + t * 900) % WH); c.moveTo(x, y); c.lineTo(x - 14, y + 36); } c.stroke();
  } else if (id === 'cave') {
    for (let i = 0; i < 9; i++) { const x = 90 + i * 180, gl = 0.5 + 0.5 * Math.sin(t * 2 + i); c.fillStyle = rgba(i % 2 ? '#7cf2c8' : '#c79bff', 0.25 + gl * 0.35); c.beginPath(); c.moveTo(x, 760); c.lineTo(x + 16, 700 - (i % 3) * 30); c.lineTo(x + 32, 760); c.fill(); }
    hills(c, 790, 40, 0.01, 0, '#24182f');
  } else if (id === 'peaks') { for (const [x, y, s, v] of CLOUDS) cloud(c, ((x + t * v * (1 + Math.abs(S ? S.wind : 0) / 60)) % (WW + 300)) - 150, y, s, 'rgba(255,255,255,.9)'); }
  else if (id === 'night') { c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const x = (i * 211) % WW, y = (i * 97) % 600, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i)); if (y > 560 && x % 76 < 60) continue; c.globalAlpha = tw * 0.8; c.fillRect(x, y, 2.4, 2.4); } c.globalAlpha = 1; }
}
function drawBottom(c, a, t) {
  if (a.bottom === 'floor') {
    const top = FLOOR_Y; const g = c.createLinearGradient(0, top, 0, WH);
    if (a.id === 'storm') { g.addColorStop(0, '#5b6b8f'); g.addColorStop(1, '#2c3552'); } else if (a.id === 'peaks') { g.addColorStop(0, '#f4fbff'); g.addColorStop(1, '#a9c6d6'); } else { g.addColorStop(0, '#5fbf4f'); g.addColorStop(0.2, '#8a5a35'); g.addColorStop(1, '#5c3a22'); }
    c.fillStyle = g; c.fillRect(0, top, WW, WH - top);
    c.fillStyle = a.id === 'peaks' ? '#ffffff' : a.id === 'storm' ? '#7586ab' : '#7fd66a'; c.beginPath(); c.moveTo(0, top + 14); for (let x = 0; x <= WW; x += 24) c.lineTo(x, top - 4 + ((x / 24) % 2) * 8); c.lineTo(WW, top + 14); c.fill();
  } else if (a.bottom === 'water') {
    const g = c.createLinearGradient(0, FLOOR_Y, 0, WH); g.addColorStop(0, a.id === 'night' ? '#2d3d8f' : '#4fc3f7'); g.addColorStop(1, a.id === 'night' ? '#0f1640' : '#1769aa'); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, WH); for (let x = 0; x <= WW; x += 20) c.lineTo(x, FLOOR_Y + 14 + Math.sin(x * 0.02 + t * 3) * 6); c.lineTo(WW, WH); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= WW; x += 20) c.lineTo(x, FLOOR_Y + 14 + Math.sin(x * 0.02 + t * 3) * 6); c.stroke();
    if (a.id === 'lake') for (let i = 0; i < 6; i++) { const x = 140 + i * 270, y = FLOOR_Y + 32 + (i % 2) * 14; c.fillStyle = '#3aa35a'; c.beginPath(); c.ellipse(x, y, 40, 12, 0, 0.3, TAU - 0.3); c.lineTo(x, y); c.fill(); c.fillStyle = '#ff9fc4'; c.beginPath(); c.arc(x + 8, y - 8, 9, 0, TAU); c.fill(); }
  } else if (a.bottom === 'spikes') {
    c.fillStyle = '#1a1024'; c.fillRect(0, FLOOR_Y + 10, WW, WH);
    for (let x = 0; x < WW; x += 40) { const g = c.createLinearGradient(0, FLOOR_Y - 30, 0, FLOOR_Y + 20); g.addColorStop(0, '#e6e1f0'); g.addColorStop(1, '#6a5a80'); c.fillStyle = g; c.beginPath(); c.moveTo(x, FLOOR_Y + 20); c.lineTo(x + 20, FLOOR_Y - 32); c.lineTo(x + 40, FLOOR_Y + 20); c.fill(); }
  }
  if (a.ceiling) { for (let x = 0; x < WW; x += 44) { const g = c.createLinearGradient(0, 40, 0, 90); g.addColorStop(0, '#6a5a80'); g.addColorStop(1, '#e6e1f0'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 22, 96); c.lineTo(x + 44, 40); c.fill(); } c.fillStyle = '#1a1024'; c.fillRect(0, 0, WW, 44); }
}
function drawPlat(c, q, a) {
  const { x, y, w, h } = q;
  c.save();
  shadowEllipse(c, x + w / 2, y + h + 26, w * 0.42, 8, 0.12);
  if (a.id === 'storm') { cloud(c, x + 10, y + h / 2, w / 140, '#d5dcf0'); cloud(c, x + 10, y + h / 2 - 6, w / 150, '#ffffff'); c.restore(); return; }
  if (a.id === 'lake' || a.id === 'night') { // cầu gỗ
    c.fillStyle = '#8a5a35'; rr(c, x, y, w, h, 8); c.fill(); c.fillStyle = '#b07a4c'; for (let i = 0; i < w; i += 28) { rr(c, x + i + 2, y + 2, 24, h - 8, 4); c.fill(); }
    c.fillStyle = '#5c3a22'; c.fillRect(x + 14, y + h, 8, 26); c.fillRect(x + w - 22, y + h, 8, 26);
    if (a.id === 'night') { c.fillStyle = 'rgba(255,214,120,.9)'; c.beginPath(); c.arc(x + 18, y - 22, 9, 0, TAU); c.arc(x + w - 18, y - 22, 9, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,214,120,.18)'; c.beginPath(); c.arc(x + 18, y - 22, 26, 0, TAU); c.arc(x + w - 18, y - 22, 26, 0, TAU); c.fill(); c.fillStyle = '#5c3a22'; c.fillRect(x + 16, y - 14, 4, 14); c.fillRect(x + w - 20, y - 14, 4, 14); }
    c.restore(); return;
  }
  const top = a.id === 'cave' ? '#8b7aa6' : a.id === 'peaks' ? '#ffffff' : '#7fd66a', mid = a.id === 'cave' ? '#4a3a60' : a.id === 'peaks' ? '#8fa9b8' : '#8a5a35';
  c.fillStyle = mid; c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x + w, y + 6); c.lineTo(x + w - 18, y + h + 10); c.lineTo(x + w * 0.6, y + h + 34); c.lineTo(x + w * 0.35, y + h + 22); c.lineTo(x + 16, y + h + 8); c.fill();
  c.fillStyle = top; rr(c, x - 4, y - 4, w + 8, 18, 9); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 6, y - 2, w * 0.5, 5, 3); c.fill();
  c.restore();
}
function balloon(c, x, y, col, r, wob) {
  c.save(); c.translate(x, y); c.rotate(wob);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.15); g.addColorStop(0, shade(col, 0.55)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.35));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r * 0.92, r * 1.08, 0, 0, TAU); c.fill();
  c.fillStyle = shade(col, -0.25); c.beginPath(); c.moveTo(-5, r * 1.04); c.lineTo(5, r * 1.04); c.lineTo(0, r * 1.04 - 6); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-r * 0.36, -r * 0.42, r * 0.16, r * 0.28, -0.5, 0, TAU); c.fill();
  c.restore();
}
function critter(c, p, t, col, k) {
  const flap = p.flapAnim, sq = p.squash, f = p.face;
  const blink = p.inv > 0 && !p.dead && Math.floor(t * 16) % 2;
  c.save(); c.translate(p.x, p.y);
  if (blink) c.globalAlpha = 0.45;
  // bóng bay
  const n = p.bal, sway = Math.sin(t * 2.2 + p.i) * 0.12 - p.vx / 2200;
  const offs = n === 1 ? [[0, 0]] : n === 2 ? [[-17, 4], [17, -2]] : [[-24, 6], [24, 4], [0, -14]];
  for (const [ox, oy] of offs) { const bx = ox + sway * 60, by = -BAL_DY + oy; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(f * 8, -16); c.quadraticCurveTo(bx * 0.4, (by - 16) / 2 - 10, bx, by + BAL_R); c.stroke(); }
  for (const [ox, oy] of offs) balloon(c, ox + sway * 60, -BAL_DY + oy, p.i === 0 ? COL[0] : COL[1], BAL_R, sway * 0.6 + ox * 0.004);
  if (p.shield > 0) { c.strokeStyle = 'rgba(155,231,255,' + (0.5 + 0.3 * Math.sin(t * 8)) + ')'; c.lineWidth = 4; c.beginPath(); c.arc(0, -BAL_DY + 2, BAL_R + 26, 0, TAU); c.stroke(); c.fillStyle = 'rgba(155,231,255,.12)'; c.fill(); }
  if (p.dead) c.rotate(p.deadT * 8 * f);
  c.scale(1 + sq * 0.18, 1 - sq * 0.16);
  // tay vỗ
  const wa = -0.4 - flap * 1.3 + Math.sin(t * 9) * 0.06;
  for (const s of [-1, 1]) { c.save(); c.translate(s * 24, -4); c.rotate(s * wa); c.fillStyle = shade(col, -0.2); rr(c, s > 0 ? 0 : -26, -8, 26, 16, 8); c.fill(); c.restore(); }
  // chân
  c.fillStyle = '#3b2a4a'; rr(c, -18, 20, 14, 14, 6); c.fill(); rr(c, 4, 20, 14, 14, 6); c.fill();
  // thân
  ball(c, 0, 0, BODY, col, 0.4);
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(f * 4, 10, 17, 14, 0, 0, TAU); c.fill();
  // tai
  c.fillStyle = col;
  if (k === 0) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 10, -24); c.lineTo(s * 26, -42); c.lineTo(s * 28, -16); c.fill(); } }
  else { for (const s of [-1, 1]) { c.save(); c.translate(s * 12, -26); c.rotate(s * 0.25); c.beginPath(); c.ellipse(0, -10, 7, 16, 0, 0, TAU); c.fill(); c.fillStyle = '#ffd0ea'; c.beginPath(); c.ellipse(0, -10, 3.5, 10, 0, 0, TAU); c.fill(); c.restore(); c.fillStyle = col; } }
  // kính phi công
  c.fillStyle = '#2b2140'; rr(c, -22 + f * 4, -16, 44, 8, 4); c.fill();
  const ex = f * 7;
  if (p.dead) { c.strokeStyle = '#2b2140'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(ex + s * 10 - 5, -9); c.lineTo(ex + s * 10 + 5, 1); c.moveTo(ex + s * 10 + 5, -9); c.lineTo(ex + s * 10 - 5, 1); c.stroke(); } }
  else for (const s of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + s * 10, -6, 8, 0, TAU); c.fill(); c.fillStyle = '#1b1430'; c.beginPath(); c.arc(ex + s * 10 + f * 2.5, -5 + Math.max(-2, Math.min(2, p.vy / 300)), 4.4, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + s * 10 + f * 2.5 + 1.5, -7, 1.5, 0, TAU); c.fill(); }
  c.fillStyle = '#ff9b54'; c.beginPath(); c.moveTo(ex - 5 + f * 4, 4); c.lineTo(ex + 5 + f * 4, 4); c.lineTo(ex + f * 10, 10); c.fill();
  if (p.spike > 0) { c.fillStyle = '#d8dbe8'; for (let i = -2; i <= 2; i++) { c.save(); c.rotate(i * 0.42); c.beginPath(); c.moveTo(-6, -BODY + 2); c.lineTo(0, -BODY - 22); c.lineTo(6, -BODY + 2); c.fill(); c.restore(); } }
  c.restore();
}
function icon(c, k, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (k === 'bal') { balloon(c, 0, -4, '#ff8fb1', 14, 0); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 11); c.lineTo(0, 20); c.stroke(); }
  else if (k === 'spike') { c.fillStyle = '#d8dbe8'; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 10 - 6, 10); c.lineTo(i * 10, -14); c.lineTo(i * 10 + 6, 10); c.fill(); } c.fillStyle = '#8a6cff'; rr(c, -18, 6, 36, 10, 5); c.fill(); }
  else if (k === 'shield') { c.fillStyle = '#6fd3ff'; c.beginPath(); c.moveTo(0, -16); c.lineTo(15, -9); c.lineTo(12, 8); c.lineTo(0, 17); c.lineTo(-12, 8); c.lineTo(-15, -9); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(0, -12); c.lineTo(9, -7); c.lineTo(0, 10); c.fill(); }
  else { c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(4, -17); c.lineTo(-10, 3); c.lineTo(-1, 3); c.lineTo(-5, 17); c.lineTo(10, -3); c.lineTo(1, -3); c.fill(); }
  c.restore();
}
function drawWorld(c, S, t) {
  const a = S.a;
  drawSky(c, a, t, S);
  if (a.wind && S.wind) { c.strokeStyle = 'rgba(255,255,255,' + Math.min(0.6, Math.abs(S.wind) / 500) + ')'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 26; i++) { const y = 80 + (i * 67) % 720, x = ((i * 233 + t * S.wind * 3) % (WW + 300) + WW + 300) % (WW + 300) - 150; c.moveTo(x, y); c.lineTo(x - Math.sign(S.wind) * 90, y); } c.stroke(); c.lineCap = 'butt'; }
  if (a.mill) { // cối xay gió
    c.fillStyle = '#c9b18a'; c.beginPath(); c.moveTo(770, 470); c.lineTo(830, 470); c.lineTo(860, FLOOR_Y); c.lineTo(740, FLOOR_Y); c.fill(); c.fillStyle = '#a3876a'; rr(c, 784, 720, 32, 50, 14); c.fill();
    for (let k = 0; k < 3; k++) { c.save(); c.translate(800, 460); c.rotate(S.mill + k * TAU / 3); c.fillStyle = '#f4efe6'; rr(c, 30, -16, 190, 32, 10); c.fill(); c.strokeStyle = '#b8a88a'; c.lineWidth = 2; for (let s = 50; s < 220; s += 26) { c.beginPath(); c.moveTo(s, -16); c.lineTo(s, 16); c.stroke(); } c.fillStyle = '#d75a4a'; rr(c, 200, -16, 20, 32, 8); c.fill(); c.restore(); }
    ball(c, 800, 460, 24, '#8a6a4a');
  }
  for (const f of S.fw) if (!f.boom) { c.strokeStyle = rgba(f.col, 0.8); c.lineWidth = 4; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x, f.y + 60); c.stroke(); ball(c, f.x, f.y, 7, f.col); }
  for (const q of a.plats) drawPlat(c, { x: q[0], y: q[1], w: q[2], h: q[3] }, a);
  if (a.mover) drawPlat(c, S.mover, a);
  // sét
  for (const b of S.bolts) {
    if (b.warn > 0) { const k = Math.floor(t * 10) % 2; c.fillStyle = 'rgba(255,240,150,' + (k ? 0.22 : 0.1) + ')'; c.fillRect(b.x - 55, 0, 110, WH); c.setLineDash([12, 12]); c.strokeStyle = 'rgba(255,240,150,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x, 0); c.lineTo(b.x, WH); c.stroke(); c.setLineDash([]); cloud(c, b.x - 70, 40, 1.2, '#4a5580'); }
    else { c.strokeStyle = '#fffbe0'; c.lineWidth = 12; c.shadowColor = '#fff59a'; c.shadowBlur = 30; c.beginPath(); let x = b.x; c.moveTo(x, 0); for (let y = 0; y <= WH; y += 60) { x = b.x + Math.sin(y * 0.7 + t * 40) * 26; c.lineTo(x, y); } c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ffffff'; c.stroke(); c.shadowBlur = 0; cloud(c, b.x - 70, 40, 1.2, '#e6ebff'); }
  }
  // vật phẩm (bong bóng xà phòng)
  for (const it of S.items) { const r = 34 + Math.sin(it.t * 4) * 2; c.fillStyle = 'rgba(255,255,255,.18)'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.beginPath(); c.arc(it.x, it.y, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(it.x - 12, it.y - 14, 7, 4, -0.6, 0, TAU); c.fill(); icon(c, it.k, it.x, it.y, 1.15); }
  // người chơi (vẽ thêm bản sao khi ở mép để vòng màn hình mượt)
  for (const p of S.p) {
    if (p.turbo > 0 && !p.dead) { c.fillStyle = 'rgba(124,242,200,.25)'; for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(p.x - p.vx * 0.03 * i, p.y - p.vy * 0.03 * i, BODY * (1 - i * 0.15), 0, TAU); c.fill(); } }
    critter(c, p, t, BODYC[p.i], p.i);
    if (p.x < 120) critter(c, Object.assign({}, p, { x: p.x + WW }), t, BODYC[p.i], p.i); else if (p.x > WW - 120) critter(c, Object.assign({}, p, { x: p.x - WW }), t, BODYC[p.i], p.i);
  }
  drawBottom(c, a, t);
}

run({
  drawBack: (c, W, Hh, S, m, t, cfg) => { const a = S ? S.a : ARENAS[cfg.arena] || ARENAS[0]; const g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, shade(a.sky[0], -0.45)); g.addColorStop(1, shade(a.sky[1], -0.6)); c.fillStyle = g; c.fillRect(0, 0, W, Hh); },
  world: { w: WW, h: WH }, orient: 'fit', fitWorld: () => ({ w: WW, h: WH }), portraitCrop: 0.5, camWrap: true, camFocus: (S, i = 0) => (S.p[i] ? S.p[i].x : null), colors: COL, bg: '#120f26',
  tag: ['Vỗ cánh bay lên, đáp xuống chọc vỡ bóng của đối thủ!', 'Flap up high and stomp your rival\'s balloons!'],
  hintKeys: ['P1: A D di chuyển · Space/W vỗ cánh  |  P2: ← → · Enter/↑ vỗ cánh', 'P1: A D move · Space/W flap  |  P2: ← → · Enter/↑ flap'],
  hintTouch: ['Kéo bên trái để lượn · chạm nút 🪽 để vỗ cánh (giữ để vỗ liên tục)', 'Drag on the left to steer · tap 🪽 to flap (hold to keep flapping)'],
  hintDuo: ['Mỗi người một nửa: kéo để lượn, nút 🪽 để vỗ cánh. Nên xoay ngang máy.', 'Each player gets one half: drag to steer, 🪽 to flap. Landscape works best.'],
  controls: { stick: 'x', buttons: [{ id: 'a', icon: '🪽', vi: 'Vỗ', en: 'Flap' }] },
  arenas: ARENAS,
  options: [
    { id: 'bal', vi: 'Số bóng mỗi người', en: 'Balloons each', def: 2, choices: [{ v: 2, vi: '🎈🎈 2', en: '🎈🎈 2' }, { v: 3, vi: '🎈🎈🎈 3', en: '🎈🎈🎈 3' }] },
    { id: 'items', vi: 'Vật phẩm', en: 'Power-ups', def: 1, choices: [{ v: 1, vi: 'Bật', en: 'On' }, { v: 0, vi: 'Tắt', en: 'Off' }] }
  ],
  newRound: (m) => { m.seed = m.seed || Math.floor(Math.random() * 1e9); return newRound(m); },
  step: (S, inp, dt, fx) => {
    // W / ↑ cũng là vỗ cánh
    for (const I of inp) if (I.y < -0.5) { if (!I._up) I.ap = true; I._up = true; I.a = true; } else I._up = false;
    step(S, inp, dt, fx);
  },
  result, ai, timer: (S) => S.time,
  roundMsg: (S, w) => (w < 0 ? T('Hết giờ – số bóng bằng nhau', 'Time up – same balloons') : S.time <= 0 ? T('Hết giờ – còn nhiều bóng hơn', 'Time up – more balloons left') : ''),
  onMatchEnd: (m, r) => {
    const s = m.stats;
    if ((s.pops0 || 0) >= 10) r.ach('popper');
    if (r.youWon && m.cfg.arena === 5) r.ach('night');
    if ((s.items0 || 0) >= 5) r.ach('collector');
  },
  draw: (c, S, t, m, v) => {
    drawWorld(c, S, t);
    if (S.t < 0.1) { /* */ }
    if (S.p[0].pops === 0 && S.p[1].pops === 0 && S.t < 4) { // gợi ý
      c.globalAlpha = Math.max(0, 1 - S.t / 4); const cx = v && v.crop ? WW / 2 + v.camX : WW / 2, sz = v && v.crop ? Math.min(40, (WW - v.crop * 2) * 0.05) : 40; txt(c, T('Đáp từ trên xuống để chọc bóng!', 'Land on balloons from above!'), cx, 150, sz, '#fff', 'center', 900, 'rgba(0,0,0,.5)', 8); c.globalAlpha = 1;
    }
  },
  drawIdle: (c, t, cfg) => { const a = ARENAS[cfg.arena] || ARENAS[0]; drawSky(c, a, t, null); for (const q of a.plats) drawPlat(c, { x: q[0], y: q[1], w: q[2], h: q[3] }, a); drawBottom(c, a, t); critter(c, { i: 0, x: 500 + Math.sin(t) * 40, y: 420 + Math.sin(t * 2) * 30, vx: 0, vy: 0, face: 1, bal: 2, flapAnim: (Math.sin(t * 6) + 1) / 2, squash: 0, inv: 0 }, t, BODYC[0], 0); critter(c, { i: 1, x: 1100 + Math.cos(t) * 40, y: 380 + Math.cos(t * 2) * 30, vx: 0, vy: 0, face: -1, bal: 2, flapAnim: (Math.cos(t * 6) + 1) / 2, squash: 0, inv: 0 }, t, BODYC[1], 1); },
  drawHud: (c, S, W, Hh, y, m) => {
    // số bóng còn lại ở hai góc
    for (const p of S.p) {
      const right = p.i === 1, x0 = right ? W - 30 - (H.safe ? H.safe.r : 0) : 70 + (H.safe ? H.safe.l : 0), yy = y + 40;
      for (let k = 0; k < p.bal; k++) balloon(c, x0 + (right ? -k * 24 : k * 24), yy, COL[p.i], 10, 0);
      let tx = x0 + (right ? -p.bal * 24 - 8 : p.bal * 24 - 2);
      const tags = []; if (p.spike > 0) tags.push('spike'); if (p.shield > 0) tags.push('shield'); if (p.turbo > 0) tags.push('turbo');
      for (const k of tags) { icon(c, k, tx, yy, 0.6); tx += right ? -22 : 22; }
    }
  },
  thumb: (c, w, h, i) => { c.save(); c.scale(w / WW, h / WH); const a = ARENAS[i]; drawSky(c, a, 0, null); for (const q of a.plats) drawPlat(c, { x: q[0], y: q[1], w: q[2], h: q[3] }, a); drawBottom(c, a, 0); c.restore(); }
});
