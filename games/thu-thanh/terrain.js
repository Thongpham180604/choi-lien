// Nền bản đồ vẽ sẵn 1 lần (theo cỡ màn hình): mặt đất có chất liệu, đường đi nhiều lớp, cây/đá/nước, cổng quái, thành.
import { MAPS, MW, MH } from './data.js';
import { layout, pathPos } from './sim.js';
import { rng32 } from './waves.js';
import { sh, rgba, ball, glowDot, blade, poly, rr, puff } from './art.js';

const TAU = Math.PI * 2;
export const THEMES = {
  meadow: { g: '#79bf62', g2: '#9ad27a', p: '#dcbc8a', pe: '#a7834f', dk: '20,40,20', sky: '#bfe3a0', decor: ['tree', 'tree', 'rock', 'pond'], small: ['flower', 'tuft', 'tuft', 'bush'], amb: null },
  forest: { g: '#4f9655', g2: '#6db06a', p: '#c4a274', pe: '#856540', dk: '10,30,20', sky: '#7ab87a', decor: ['pine', 'pine', 'rock', 'log'], small: ['mush', 'tuft', 'fern', 'tuft'], amb: 'leaf' },
  desert: { g: '#e6c486', g2: '#f2d8a2', p: '#c9a06a', pe: '#9a7444', dk: '80,50,10', sky: '#f6e0b0', decor: ['cactus', 'rock', 'cactus', 'oasis'], small: ['bones', 'pebble', 'ripple', 'ripple'], amb: null, pave: true },
  swamp: { g: '#62804e', g2: '#7c9a5e', p: '#8f6c46', pe: '#5a4228', dk: '10,30,20', sky: '#8aa478', decor: ['dead', 'reeds', 'rock', 'bog'], small: ['reed', 'lily', 'tuft', 'mush'], amb: 'fly', planks: true },
  snow: { g: '#e4eef8', g2: '#f6fbff', p: '#c2d0e0', pe: '#94a8c0', dk: '30,50,90', sky: '#f0f6ff', decor: ['spine', 'spine', 'ice', 'frozen'], small: ['sparkle', 'pebble', 'sparkle', 'drift'], amb: 'snow' },
  canyon: { g: '#cf8a58', g2: '#e0a674', p: '#e8c08e', pe: '#a8704a', dk: '70,30,10', sky: '#f0c090', decor: ['mesa', 'rock', 'mesa', 'rock'], small: ['pebble', 'crack', 'shrub', 'pebble'], amb: null },
  volcano: { g: '#4a3c3c', g2: '#5c4a46', p: '#7a665e', pe: '#2e2424', dk: '30,8,0', sky: '#5a3a30', decor: ['obsid', 'rock', 'obsid', 'lava'], small: ['ember', 'crack', 'pebble', 'ash'], amb: 'ash', glow: true },
  crystal: { g: '#3c3658', g2: '#4c4670', p: '#77709a', pe: '#2a2440', dk: '10,5,30', sky: '#3a3060', decor: ['crys', 'crys', 'rock', 'pool'], small: ['gmush', 'pebble', 'sparkle', 'gmush'], amb: 'fire', glow: true, cobble: true }
};
export const themeOf = (m) => THEMES[MAPS[m].th];

// điểm đường đi kéo dài ra khỏi màn (để đường nối tới mép)
function extended(P) { const p = P.pts, a = p[0], b = p[1], n = p.length, y = p[n - 1], z = p[n - 2]; const ext = (q, r) => { const dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy); return [q[0] + dx / l * 30, q[1] + dy / l * 30]; }; return [ext(a, b), ...p, ext(y, z)]; }

// view: { tr, s, ox, oy, W, H } (px CSS); vẽ vào ctx đang ở hệ px CSS
export function paintTerrain(c, v, mapIdx, opt = {}) {
  const T = themeOf(mapIdx), L = layout(mapIdx), r = rng32(mapIdx * 977 + 3), s = v.s;
  const X = (x, y) => v.ox + (v.tr ? y : x) * s, Y = (x, y) => v.oy + (v.tr ? x : y) * s;
  const inv = (px, py) => { const a = (px - v.ox) / s, b = (py - v.oy) / s; return v.tr ? [b, a] : [a, b]; };
  const [wx0, wy0] = inv(0, 0), [wx1, wy1] = inv(v.W, v.H), bx0 = Math.min(wx0, wx1) - 1, bx1 = Math.max(wx0, wx1) + 1, by0 = Math.min(wy0, wy1) - 1, by1 = Math.max(wy0, wy1) + 1;
  // 1. nền
  let g = c.createLinearGradient(0, 0, v.W, v.H); g.addColorStop(0, sh(T.g, 0.08)); g.addColorStop(1, sh(T.g, -0.12)); c.fillStyle = g; c.fillRect(0, 0, v.W, v.H);
  // 2. mảng sáng tối
  const area = (bx1 - bx0) * (by1 - by0), np = Math.min(900, area * 3);
  for (let i = 0; i < np; i++) { const x = bx0 + r() * (bx1 - bx0), y = by0 + r() * (by1 - by0), rad = (0.5 + r() * 1.6) * s; c.fillStyle = r() < 0.5 ? rgba(T.g2, 0.18) : 'rgba(' + T.dk + ',.07)'; c.beginPath(); c.ellipse(X(x, y), Y(x, y), rad, rad * (0.5 + r() * 0.4), r() * 3, 0, TAU); c.fill(); }
  // 3. chi tiết mặt đất (cỏ/cát/tuyết…)
  const nd = Math.min(5000, area * (opt.lite ? 4 : 16));
  c.lineCap = 'round';
  for (let i = 0; i < nd; i++) {
    const x = bx0 + r() * (bx1 - bx0), y = by0 + r() * (by1 - by0), px = X(x, y), py = Y(x, y), k = r();
    if (T === THEMES.meadow || T === THEMES.forest || T === THEMES.swamp) { c.strokeStyle = k < 0.5 ? 'rgba(' + T.dk + ',.32)' : rgba(T.g2, 0.7); c.lineWidth = Math.max(0.8, s * 0.025); c.beginPath(); c.moveTo(px, py); c.lineTo(px - s * 0.04, py - s * 0.12); c.moveTo(px + s * 0.03, py); c.lineTo(px + s * 0.05, py - s * 0.1); c.stroke(); }
    else if (T === THEMES.desert || T === THEMES.canyon) { if (k < 0.3) { c.strokeStyle = 'rgba(' + T.dk + ',.12)'; c.lineWidth = Math.max(0.8, s * 0.02); c.beginPath(); c.arc(px, py + s * 0.25, s * 0.3, -2.3, -0.8); c.stroke(); } else { c.fillStyle = k < 0.65 ? 'rgba(255,255,255,.18)' : 'rgba(' + T.dk + ',.14)'; c.fillRect(px, py, Math.max(1, s * 0.03), Math.max(1, s * 0.03)); } }
    else if (T === THEMES.snow) { c.fillStyle = k < 0.5 ? 'rgba(255,255,255,.9)' : 'rgba(140,170,210,.3)'; c.beginPath(); c.arc(px, py, Math.max(0.6, s * 0.022), 0, TAU); c.fill(); }
    else if (T === THEMES.volcano) { if (k < 0.08) { c.strokeStyle = 'rgba(255,110,40,.45)'; c.lineWidth = Math.max(0.8, s * 0.025); c.beginPath(); c.moveTo(px, py); c.lineTo(px + s * 0.15, py + s * 0.07); c.lineTo(px + s * 0.12, py + s * 0.2); c.stroke(); } else { c.fillStyle = k < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(150,120,110,.18)'; c.fillRect(px, py, Math.max(1, s * 0.035), Math.max(1, s * 0.035)); } }
    else { c.fillStyle = k < 0.1 ? 'rgba(160,140,255,.35)' : k < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(120,110,170,.18)'; c.beginPath(); c.arc(px, py, Math.max(0.6, s * 0.03), 0, TAU); c.fill(); }
  }
  // 4. hồ nước/dung nham trang trí lớn (ô bị chặn loại 3)
  const big = L.decor.map((d, i) => ({ ...d, kind: T.decor[d.k] }));
  for (const d of big) if (/pond|bog|frozen|lava|pool|oasis/.test(d.kind)) water(c, X(d.x, d.y), Y(d.x, d.y), s * 0.55 * d.s, d.kind, r);
  // 5. đường đi
  const paths = L.paths.map((P) => extended(P));
  const stroke = (w, col, dx = 0, dy = 0) => { c.strokeStyle = col; c.lineWidth = w * s; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); for (const pts of paths) pts.forEach(([x, y], i) => (i ? c.lineTo(X(x, y) + dx, Y(x, y) + dy) : c.moveTo(X(x, y) + dx, Y(x, y) + dy))); c.stroke(); };
  stroke(1.06, 'rgba(' + T.dk + ',.22)', s * 0.05, s * 0.07);
  stroke(0.98, T.pe); stroke(0.84, sh(T.p, -0.08)); stroke(0.7, T.p); stroke(0.3, rgba('#ffffff', 0.08), -s * 0.06, -s * 0.06);
  // chất liệu đường
  for (const P of L.paths) for (let d = -2; d < P.len + 2; d += T.planks ? 0.2 : T.cobble || T.pave ? 0.26 : 0.22) {
    const o = pathPos(P, d, { x: 0, y: 0 }); const nx = -o.dy, ny = o.dx;
    if (T.planks) { const x0 = o.x + nx * 0.38, y0 = o.y + ny * 0.38, x1 = o.x - nx * 0.38, y1 = o.y - ny * 0.38; c.strokeStyle = 'rgba(40,25,10,.35)'; c.lineWidth = Math.max(1, s * 0.03); c.beginPath(); c.moveTo(X(x0, y0), Y(x0, y0)); c.lineTo(X(x1, y1), Y(x1, y1)); c.stroke(); continue; }
    for (let j = 0; j < (T.cobble || T.pave ? 3 : 2); j++) {
      const off = (r() - 0.5) * 0.62, px = o.x + nx * off, py = o.y + ny * off, rad = s * (T.cobble || T.pave ? 0.08 + r() * 0.04 : 0.025 + r() * 0.04);
      if (T.cobble || T.pave) { c.fillStyle = rgba(T.pe, 0.28); c.beginPath(); c.roundRect(X(px, py) - rad, Y(px, py) - rad * 0.7, rad * 2, rad * 1.4, rad * 0.4); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(X(px, py) - rad * 0.8, Y(px, py) - rad * 0.6, rad * 1.2, rad * 0.3); }
      else { c.fillStyle = r() < 0.5 ? 'rgba(' + T.dk + ',.22)' : 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(X(px, py), Y(px, py), rad, 0, TAU); c.fill(); }
    }
    // vệt bánh xe
    if (!T.cobble && !T.pave && r() < 0.6) for (const sd of [-0.18, 0.18]) { const px = o.x + nx * sd, py = o.y + ny * sd; c.fillStyle = 'rgba(' + T.dk + ',.06)'; c.beginPath(); c.arc(X(px, py), Y(px, py), s * 0.06, 0, TAU); c.fill(); }
  }
  // cỏ lấn mép đường
  if (T.g !== THEMES.volcano.g && T !== THEMES.crystal) for (const P of L.paths) for (let d = 0; d < P.len; d += 0.12) { const o = pathPos(P, d, { x: 0, y: 0 }), sd = r() < 0.5 ? -1 : 1, nx = -o.dy * sd, ny = o.dx * sd, px = o.x + nx * (0.42 + r() * 0.08), py = o.y + ny * (0.42 + r() * 0.08); c.fillStyle = T === THEMES.snow ? 'rgba(255,255,255,.85)' : rgba(T.g2, 0.85); c.beginPath(); c.ellipse(X(px, py), Y(px, py), s * (0.05 + r() * 0.05), s * 0.04, r() * 3, 0, TAU); c.fill(); }
  // 6. trang trí nhỏ (không chặn) + 7. trang trí lớn (chặn), sắp theo y màn hình
  const items = [];
  for (const d of big) if (!/pond|bog|frozen|lava|pool|oasis/.test(d.kind)) items.push({ x: d.x, y: d.y, k: d.kind, s: d.s });
  for (let y = Math.floor(by0); y < by1; y++) for (let x = Math.floor(bx0); x < bx1; x++) {
    const inside = x >= 0 && y >= 0 && x < MW && y < MH;
    if (inside) { const i = y * MW + x; if (L.road[i] || L.blocked[i]) continue; if (r() < 0.55) items.push({ x: x + 0.15 + r() * 0.7, y: y + 0.2 + r() * 0.7, k: T.small[Math.floor(r() * 4)], s: 0.7 + r() * 0.5, small: true }); }
    else { // ngoài vùng chơi: rừng/đá dày làm khung
      let near = 9; for (const P of L.paths) for (const sg of P.seg) { const px = x + 0.5 - sg.x, py = y + 0.5 - sg.y, k = Math.max(-30, Math.min(sg.l + 30, px * sg.dx + py * sg.dy)); near = Math.min(near, Math.hypot(sg.x + sg.dx * k - x - 0.5, sg.y + sg.dy * k - y - 0.5)); }
      if (near < 1.1) continue; if (r() < 0.75) items.push({ x: x + 0.2 + r() * 0.6, y: y + 0.3 + r() * 0.6, k: T.decor[Math.floor(r() * 2) === 0 ? 0 : Math.floor(r() * 3)], s: 0.8 + r() * 0.4, out: true });
    }
  }
  // cổng quái + thành
  L.paths.forEach((P, i) => { if (L.paths.findIndex((Q) => Q.pts[0][0] === P.pts[0][0] && Q.pts[0][1] === P.pts[0][1]) !== i) return; const o = pathPos(P, 0.9, { x: 0, y: 0 }); items.push({ x: o.x, y: o.y, k: 'gate', dx: o.dx, dy: o.dy, s: 1 }); });
  items.push({ x: L.castle.x, y: L.castle.y + 0.3, k: 'castle', s: 1 });
  items.sort((a, b) => Y(a.x, a.y) - Y(b.x, b.y));
  for (const it of items) { if (/pond|bog|frozen|lava|pool|oasis/.test(it.k)) continue; const px = X(it.x, it.y), py = Y(it.x, it.y); if (px < -s * 2 || py < -s * 2 || px > v.W + s * 2 || py > v.H + s * 3) continue; c.save(); c.translate(px, py); c.scale(s * it.s, s * it.s); DECOR[it.k] && DECOR[it.k](c, r, T, it, v); c.restore(); }
  // 8. ánh sáng: vùng ngoài sân tối hơn, vệt sáng góc trên-trái, viền tối
  c.save(); c.fillStyle = 'rgba(' + T.dk + ',.3)'; c.beginPath(); c.rect(0, 0, v.W, v.H); const mx0 = v.ox, my0 = v.oy, mw = (v.tr ? MH : MW) * s, mh = (v.tr ? MW : MH) * s; c.roundRect(mx0, my0, mw, mh, s * 0.3); c.fill('evenodd'); c.restore();
  g = c.createRadialGradient(v.W * 0.25, v.H * 0.15, 0, v.W * 0.25, v.H * 0.15, Math.hypot(v.W, v.H) * 0.7); g.addColorStop(0, 'rgba(255,250,220,.12)'); g.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = g; c.fillRect(0, 0, v.W, v.H);
  g = c.createRadialGradient(v.W / 2, v.H / 2, Math.min(v.W, v.H) * 0.35, v.W / 2, v.H / 2, Math.hypot(v.W, v.H) * 0.62); g.addColorStop(0, 'rgba(' + T.dk + ',0)'); g.addColorStop(1, 'rgba(' + T.dk + ',.38)'); c.fillStyle = g; c.fillRect(0, 0, v.W, v.H);
}

function water(c, x, y, R, kind, r) {
  const lava = kind === 'lava', ice = kind === 'frozen', bog = kind === 'bog', cr = kind === 'pool', sand = kind === 'oasis';
  const col = lava ? '#ff6a1a' : ice ? '#a8d8f0' : bog ? '#4a6a4a' : cr ? '#5a4ac8' : '#4aa0d8';
  c.save(); c.translate(x, y);
  c.fillStyle = lava ? '#2a1a14' : sand ? '#c8b070' : ice ? '#d8ecf8' : 'rgba(60,50,30,.35)'; c.beginPath(); c.ellipse(0, 0, R * 1.18, R * 0.78, 0, 0, TAU); c.fill();
  const g = c.createRadialGradient(-R * 0.3, -R * 0.2, 0, 0, 0, R); g.addColorStop(0, sh(col, lava ? 0.4 : 0.25)); g.addColorStop(1, sh(col, -0.25)); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, R, R * 0.62, 0, 0, TAU); c.fill();
  if (lava || cr) { c.globalCompositeOperation = 'lighter'; const g2 = c.createRadialGradient(0, 0, 0, 0, 0, R * 1.6); g2.addColorStop(0, rgba(col, 0.45)); g2.addColorStop(1, rgba(col, 0)); c.fillStyle = g2; c.beginPath(); c.arc(0, 0, R * 1.6, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = Math.max(1, R * 0.05); c.beginPath(); c.ellipse(-R * 0.2, -R * 0.15, R * 0.45, R * 0.18, 0, 3.6, 5.4); c.stroke();
  if (!lava && !ice && !cr) for (let i = 0; i < 3; i++) { const a = r() * TAU, d = r() * R * 0.6; c.fillStyle = '#5aa04a'; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d * 0.6, R * 0.13, 0.4, TAU - 0.2); c.fill(); }
  if (sand) for (let i = 0; i < 2; i++) { c.save(); c.translate((i ? 0.8 : -0.9) * R, -R * 0.3); c.scale(R * 1.4, R * 1.4); DECOR.palm(c, r); c.restore(); }
  c.restore();
}
// trang trí: vẽ trong hệ 1 = 1 ô, gốc = chân vật
const DECOR = {
  tree(c, r) { shadow(c, 0.5); blade(c, 0, 0, 0, -0.45, 0.12, '#7a5a3a'); const g = ['#4a9a4a', '#5aaa52', '#6abf5e'][Math.floor(r() * 3)]; ball(c, -0.2, -0.6, 0.3, sh(g, -0.1)); ball(c, 0.2, -0.62, 0.3, sh(g, -0.15)); ball(c, 0, -0.85, 0.34, g, { hi: 0.4 }); if (r() < 0.4) for (let i = 0; i < 4; i++) ball(c, -0.25 + r() * 0.5, -0.95 + r() * 0.5, 0.04, '#e8536f', { line: false }); },
  pine(c, r, T) { shadow(c, 0.4); blade(c, 0, 0, 0, -0.3, 0.1, '#6a4a2a'); const g = T === THEMES.snow ? '#3a7a6a' : '#2f7a4a'; for (let i = 0; i < 3; i++) { const y = -0.25 - i * 0.3, w = 0.42 - i * 0.1; poly(c, [-w, y, 0, y - 0.5, w, y], sh(g, i * 0.08), { grad: true }); } },
  spine(c, r, T) { DECOR.pine(c, r, T); for (let i = 0; i < 3; i++) { const y = -0.25 - i * 0.3, w = 0.42 - i * 0.1; poly(c, [-w * 0.7, y - 0.1, 0, y - 0.48, w * 0.5, y - 0.16, 0, y - 0.3], '#ffffff', { line: false }); } },
  rock(c, r, T) { shadow(c, 0.42); const col = T === THEMES.volcano ? '#3a3034' : T === THEMES.crystal ? '#4a4468' : T === THEMES.snow ? '#9aaac0' : T === THEMES.desert || T === THEMES.canyon ? '#b0805a' : '#8a8a8e'; poly(c, [-0.4, 0, -0.32, -0.3, -0.05, -0.45, 0.3, -0.36, 0.42, -0.05, 0.1, 0.06], col, { grad: true }); poly(c, [-0.32, -0.3, -0.05, -0.45, 0.3, -0.36, 0.02, -0.26], sh(col, 0.25), { line: false }); if (T === THEMES.snow) poly(c, [-0.3, -0.3, -0.05, -0.45, 0.3, -0.36, 0.05, -0.32], '#ffffff', { line: false }); if (T === THEMES.forest || T === THEMES.swamp) { c.fillStyle = 'rgba(90,150,70,.7)'; c.beginPath(); c.ellipse(-0.1, -0.38, 0.15, 0.05, -0.3, 0, TAU); c.fill(); } },
  log(c) { shadow(c, 0.45); rr(c, -0.45, -0.22, 0.9, 0.22, 0.1, '#8a6040'); ball(c, 0.45, -0.11, 0.11, '#c8a070', { sx: 0.6 }); },
  bush(c, r) { shadow(c, 0.3); ball(c, -0.14, -0.15, 0.16, '#4f9a4a'); ball(c, 0.14, -0.15, 0.16, '#4a9045'); ball(c, 0, -0.25, 0.18, '#5aaa52'); },
  flower(c, r) { const col = ['#ff7aa0', '#ffd04a', '#ffffff', '#a88aff'][Math.floor(r() * 4)]; for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 0.3, y = (r() - 0.5) * 0.2; blade(c, x, y, x, y - 0.1, 0.02, '#3a8a3a'); c.fillStyle = col; c.beginPath(); c.arc(x, y - 0.12, 0.04, 0, TAU); c.fill(); c.fillStyle = '#ffd04a'; c.beginPath(); c.arc(x, y - 0.12, 0.015, 0, TAU); c.fill(); } },
  tuft(c, r, T) { c.strokeStyle = sh(T.g, -0.3); c.lineWidth = 0.03; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 0.18, Math.sin(a) * 0.2); c.stroke(); } },
  fern(c, r) { c.strokeStyle = '#3a8a4a'; c.lineWidth = 0.035; for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.5; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * 0.15, Math.sin(a) * 0.25, Math.cos(a) * 0.3, Math.sin(a) * 0.2); c.stroke(); } },
  mush(c, r) { for (let i = 0; i < 2; i++) { const x = i * 0.14 - 0.07; blade(c, x, 0, x, -0.1, 0.05, '#f0e8d8'); ball(c, x, -0.12, 0.08, i ? '#e8536f' : '#c84a3a', { sy: 0.6 }); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 0.02, -0.14, 0.015, 0, TAU); c.fill(); } },
  gmush(c, r) { for (let i = 0; i < 2; i++) { const x = i * 0.14 - 0.07; blade(c, x, 0, x, -0.1, 0.04, '#c8c0e8'); ball(c, x, -0.12, 0.07, i ? '#5ae8d8' : '#9a7aff', { sy: 0.6, line: false }); glowDot(c, x, -0.12, 0.2, i ? '#5ae8d8' : '#9a7aff'); } },
  cactus(c, r) { shadow(c, 0.3); const g = '#4a9a5a'; rr(c, -0.08, -0.8, 0.16, 0.8, 0.08, g); rr(c, -0.3, -0.55, 0.1, 0.3, 0.05, g); rr(c, -0.3, -0.3, 0.26, 0.08, 0.04, g); rr(c, 0.2, -0.65, 0.1, 0.35, 0.05, g); rr(c, 0.04, -0.38, 0.26, 0.08, 0.04, g); c.fillStyle = '#ff7aa0'; c.beginPath(); c.arc(0, -0.82, 0.05, 0, TAU); c.fill(); },
  palm(c, r) { blade(c, 0, 0, 0.08, -0.7, 0.06, '#8a6a3a'); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.6; c.strokeStyle = '#3a9a4a'; c.lineWidth = 0.07; c.beginPath(); c.moveTo(0.08, -0.7); c.quadraticCurveTo(0.08 + Math.cos(a) * 0.25, -0.7 + Math.sin(a) * 0.2 - 0.05, 0.08 + Math.cos(a) * 0.4, -0.7 + Math.sin(a) * 0.1 + 0.15); c.stroke(); } },
  bones(c) { c.fillStyle = '#f0e8d8'; c.save(); c.rotate(0.4); c.fillRect(-0.15, -0.02, 0.3, 0.04); for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 0.15, -0.03, 0.035, 0, TAU); c.arc(s * 0.15, 0.03, 0.035, 0, TAU); c.fill(); } c.restore(); },
  pebble(c, r, T) { c.fillStyle = 'rgba(' + T.dk + ',.25)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse((r() - 0.5) * 0.3, (r() - 0.5) * 0.2, 0.05, 0.035, 0, 0, TAU); c.fill(); } },
  ripple() {},
  dead(c, r) { shadow(c, 0.3); c.strokeStyle = '#4a3a2a'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.02, -0.8); c.moveTo(0.01, -0.45); c.lineTo(-0.25, -0.7); c.moveTo(0.02, -0.6); c.lineTo(0.28, -0.9); c.moveTo(-0.15, -0.6); c.lineTo(-0.2, -0.85); c.stroke(); },
  reeds(c) { c.strokeStyle = '#6a8a3a'; c.lineWidth = 0.035; for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.08; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (i - 2.5) * 0.03, -0.55 - (i % 2) * 0.15); c.stroke(); } c.fillStyle = '#6a4a2a'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-0.12 + i * 0.12, -0.6 - (i % 2) * 0.12, 0.03, 0.08, 0, 0, TAU); c.fill(); } },
  reed(c) { DECOR.reeds(c); },
  lily(c) { c.fillStyle = '#4a8a4a'; c.beginPath(); c.arc(0, 0, 0.1, 0.3, TAU - 0.2); c.fill(); c.fillStyle = '#ffb0d0'; c.beginPath(); c.arc(0.02, -0.02, 0.035, 0, TAU); c.fill(); },
  sparkle(c) { c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.moveTo(0, -0.08); c.lineTo(0.02, -0.02); c.lineTo(0.08, 0); c.lineTo(0.02, 0.02); c.lineTo(0, 0.08); c.lineTo(-0.02, 0.02); c.lineTo(-0.08, 0); c.lineTo(-0.02, -0.02); c.closePath(); c.fill(); },
  drift(c) { ball(c, 0, -0.04, 0.16, '#ffffff', { sy: 0.4, line: false }); },
  ice(c) { shadow(c, 0.35); poly(c, [-0.3, 0, -0.2, -0.5, 0, -0.7, 0.15, -0.4, 0.3, 0], '#bfe6ff', { grad: true }); poly(c, [-0.05, 0, 0.1, -0.35, 0.25, -0.2, 0.3, 0], '#8cc8ec', { grad: true }); },
  mesa(c, r) { shadow(c, 0.5); const col = '#b8683e'; poly(c, [-0.45, 0, -0.38, -0.7, 0.38, -0.72, 0.45, 0], col, { grad: true }); c.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 1; i < 4; i++) c.fillRect(-0.42, -i * 0.18, 0.84, 0.035); ball(c, 0, -0.72, 0.38, sh(col, 0.2), { sy: 0.18 }); },
  crack(c) { c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 0.025; c.beginPath(); c.moveTo(-0.15, -0.05); c.lineTo(0, 0); c.lineTo(0.05, 0.1); c.moveTo(0, 0); c.lineTo(0.15, -0.05); c.stroke(); },
  shrub(c) { ball(c, 0, -0.1, 0.12, '#8a9a4a', { sy: 0.7 }); },
  obsid(c) { shadow(c, 0.35); poly(c, [-0.25, 0, -0.15, -0.65, 0.02, -0.2, 0.1, -0.85, 0.28, 0], '#2a2030', { grad: true }); c.strokeStyle = 'rgba(255,120,60,.6)'; c.lineWidth = 0.02; c.beginPath(); c.moveTo(-0.15, -0.6); c.lineTo(-0.1, -0.1); c.stroke(); },
  ember(c) { glowDot(c, 0, 0, 0.12, '#ff7a2a'); },
  ash(c) { c.fillStyle = 'rgba(30,25,25,.35)'; c.beginPath(); c.ellipse(0, 0, 0.15, 0.06, 0, 0, TAU); c.fill(); },
  crys(c, r) { shadow(c, 0.35); const col = ['#9a7aff', '#5ae8d8', '#ff7ad8'][Math.floor(r() * 3)]; glowDot(c, 0, -0.35, 0.6, col); for (const [x, h, w, a] of [[-0.18, 0.45, 0.1, -0.3], [0.16, 0.55, 0.1, 0.25], [0, 0.8, 0.14, 0]]) { c.save(); c.translate(x, 0); c.rotate(a); poly(c, [-w, 0, -w, -h * 0.8, 0, -h, w, -h * 0.8, w, 0], col, { grad: true, stroke: sh(col, -0.4) }); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-w * 0.6, -h * 0.75, w * 0.35, h * 0.6); c.restore(); } },
  gate(c, r, T, it, v) {
    // 2 trụ đá hai bên đường + đuốc
    const dx = v.tr ? it.dy : it.dx, dy = v.tr ? it.dx : it.dy, nx = -dy, ny = dx;
    for (const s of [-1, 1]) { c.save(); c.translate(nx * s * 0.62, ny * s * 0.62); shadow(c, 0.3); rr(c, -0.14, -0.9, 0.28, 0.9, 0.04, T === THEMES.crystal ? '#5a5280' : '#8a8090'); rr(c, -0.18, -1.0, 0.36, 0.12, 0.03, '#6a6070'); glowDot(c, 0, -1.08, 0.3, '#ff9a3a'); ball(c, 0, -1.06, 0.06, '#ffd04a', { line: false }); c.restore(); }
    c.save(); c.globalAlpha = 0.5; c.fillStyle = '#1a1028'; c.beginPath(); c.ellipse(0, -0.05, 0.5, 0.18, 0, 0, TAU); c.fill(); c.restore();
  },
  castle(c, r, T) {
    c.fillStyle = 'rgba(10,8,25,.35)'; c.beginPath(); c.ellipse(0.12, 0.1, 1.1, 0.4, 0, 0, TAU); c.fill();
    const st = T === THEMES.volcano || T === THEMES.crystal ? '#8a84a0' : '#c8c0d4';
    rr(c, -0.85, -0.75, 1.7, 0.8, 0.04, st); c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 0.02; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(-0.85, -0.75 + i * 0.2); c.lineTo(0.85, -0.75 + i * 0.2); c.stroke(); }
    for (let i = 0; i < 7; i++) rr(c, -0.85 + i * 0.25, -0.88, 0.14, 0.15, 0.02, sh(st, 0.1), { lw: 0.02 });
    for (const s of [-1, 1]) { c.save(); c.translate(s * 0.78, 0); rr(c, -0.24, -1.25, 0.48, 1.3, 0.05, sh(st, -0.05)); poly(c, [-0.3, -1.22, 0, -1.75, 0.3, -1.22], '#c84a5a', { grad: true }); blade(c, 0, -1.75, 0, -2.0, 0.025, '#6a4a2a'); poly(c, [0, -2.0, 0.24, -1.94, 0, -1.86], '#f2c14e'); rr(c, -0.05, -0.95, 0.1, 0.2, 0.05, '#3a2a4a'); glowDot(c, 0, -0.85, 0.15, '#ffd07a'); c.restore(); }
    rr(c, -0.22, -0.5, 0.44, 0.55, [0.22, 0.22, 0, 0], '#4a3424'); c.strokeStyle = '#2a1a14'; c.lineWidth = 0.025; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(-0.22 + i * 0.11, -0.45); c.lineTo(-0.22 + i * 0.11, 0.05); c.stroke(); }
    c.save(); c.translate(0, -0.55); puff(c, '#fff0f4', 0.16, 0); c.restore();
  },
  // ô bị chặn: hồ/nước đã vẽ ở water()
  pond() {}, bog() {}, frozen() {}, lava() {}, pool() {}, oasis() {}
};
function shadow(c, w) { c.fillStyle = 'rgba(10,8,25,.28)'; c.beginPath(); c.ellipse(w * 0.25, 0.02, w, w * 0.36, 0, 0, TAU); c.fill(); }
// vị trí các nguồn sáng động (dung nham, pha lê) để vẽ nhấp nháy mỗi khung hình
export function lights(mapIdx) { const T = themeOf(mapIdx), L = layout(mapIdx), out = []; if (!T.glow) return out; for (const d of L.decor) { const k = T.decor[d.k]; if (k === 'lava' || k === 'pool' || k === 'crys') out.push({ x: d.x, y: d.y - (k === 'crys' ? 0.35 : 0), c: k === 'lava' ? '#ff6a1a' : k === 'pool' ? '#7a6aff' : '#9a7aff', r: k === 'crys' ? 0.9 : 1.3 }); } return out; }
