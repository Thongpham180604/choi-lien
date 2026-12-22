// Lăn Sơn – mô phỏng thuần: hai con lăn sơn tranh nhau phủ màu sàn, hết giờ ai nhiều % hơn thắng.
export const WW = 1600, WH = 900, CELL = 25, GW = 64, GH = 36, PR = 30, SPEED = 360, TIME = 45, RW = 44;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
let LANG = 'vi'; export function setLang(l) { LANG = l === 'en' ? 'en' : 'vi'; }
const L = (vi, en) => (LANG === 'en' ? en : vi);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// r: chữ nhật [x,y,w,h] · c: tròn [x,y,r] · water: chữ nhật nước (không đi, không sơn) · bump: đệm nảy
export const ARENAS = [
  { id: 'yard', vi: 'Sân Vườn', en: 'Backyard', need: 0, r: [], c: [[800, 450, 70], [420, 250, 46], [1180, 650, 46]], tip: ['Sân rộng, vài bồn hoa', 'Open lawn with flower beds'] },
  { id: 'pillars', vi: 'Cột Đá', en: 'Stone Pillars', need: 2, r: [[300, 200, 70, 70], [300, 630, 70, 70], [1230, 200, 70, 70], [1230, 630, 70, 70], [560, 410, 80, 80], [960, 410, 80, 80], [765, 150, 70, 70], [765, 680, 70, 70]], c: [], tip: ['Nhiều cột để lách', 'Weave around pillars'] },
  { id: 'ice', vi: 'Sân Băng', en: 'Ice Rink', need: 5, ice: true, r: [], c: [[800, 450, 90]], tip: ['Trơn trượt khó dừng', 'Slippery – hard to stop'] },
  { id: 'river', vi: 'Dòng Sông', en: 'River Crossing', need: 9, r: [], water: [[0, 360, 340, 180], [480, 360, 640, 180], [1260, 360, 340, 180]], c: [], tip: ['Chỉ qua sông bằng cầu', 'Cross only on the bridges'] },
  { id: 'spin', vi: 'Cánh Quạt Rửa', en: 'Scrubber', need: 14, spin: true, r: [], c: [[800, 450, 40]], tip: ['Cánh quạt xoá sơn và hất văng', 'A spinning scrubber wipes paint'] },
  { id: 'bumpers', vi: 'Đệm Nảy', en: 'Bumper Park', need: 20, r: [], c: [], bump: [[480, 260, 50], [1120, 260, 50], [480, 640, 50], [1120, 640, 50], [800, 450, 60]], tip: ['Đệm nảy bắn bạn đi xa', 'Bumpers fling you away'] }
];
export const ITEMS = ['bomb', 'wide', 'fast', 'dry'];
function blockedGrid(a) {
  const g = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
    for (const [rx, ry, rw, rh] of [...(a.r || []), ...(a.water || [])]) if (cx > rx && cx < rx + rw && cy > ry && cy < ry + rh) g[y * GW + x] = 255;
    for (const [qx, qy, qr] of [...(a.c || []), ...(a.bump || [])]) if (Math.hypot(cx - qx, cy - qy) < qr) g[y * GW + x] = 255;
  }
  return g;
}
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0], g = blockedGrid(a);
  let total = 0; for (let k = 0; k < g.length; k++) if (g[k] !== 255) total++;
  const mk = (i) => ({ i, x: i ? WW - 150 : 150, y: 450, vx: 0, vy: 0, face: i ? Math.PI : 0, dash: 0, cd: 0, wide: 0, fast: 0, dry: 0, stun: 0, roll: 0 });
  return { a, g, total, cnt: [0, 0], p: [mk(0), mk(1)], items: [], itemT: 4, t: 0, time: TIME, res: -1, ops: [], rnd: rng((match.seed || 9) + match.round * 31), ang: 0, itemsOn: match.cfg.opt.items !== 0 };
}
export function paint(S, x, y, r, own) {
  const g = S.g, x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r) / CELL)), y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL));
  let n = 0;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const k = cy * GW + cx, v = g[k]; if (v === 255 || v === own) continue;
    const dx = cx * CELL + CELL / 2 - x, dy = cy * CELL + CELL / 2 - y; if (dx * dx + dy * dy > r * r) continue;
    if (v) S.cnt[v - 1]--; if (own) S.cnt[own - 1]++; g[k] = own; n++;
  }
  S.ops.push([x, y, r, own]);
  return n;
}
export const pct = (S, i) => (S.total ? S.cnt[i] / S.total : 0);
function collide(S, p) {
  const a = S.a;
  p.x = clamp(p.x, PR + 20, WW - PR - 20); p.y = clamp(p.y, PR + 20, WH - PR - 20);
  if (p.x <= PR + 20 || p.x >= WW - PR - 20) p.vx *= -0.4; if (p.y <= PR + 20 || p.y >= WH - PR - 20) p.vy *= -0.4;
  for (const [rx, ry, rw, rh] of [...(a.r || []), ...(a.water || [])]) {
    const nx = clamp(p.x, rx, rx + rw), ny = clamp(p.y, ry, ry + rh), dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
    if (d < PR) { if (d > 0.01) { p.x = nx + dx / d * PR; p.y = ny + dy / d * PR; const vn = (p.vx * dx + p.vy * dy) / d; if (vn < 0) { p.vx -= vn * dx / d; p.vy -= vn * dy / d; } } else { p.y = p.y < ry + rh / 2 ? ry - PR : ry + rh + PR; } }
  }
  for (const [qx, qy, qr] of a.c || []) { const dx = p.x - qx, dy = p.y - qy, d = Math.hypot(dx, dy) || 1; if (d < qr + PR) { p.x = qx + dx / d * (qr + PR); p.y = qy + dy / d * (qr + PR); const vn = (p.vx * dx + p.vy * dy) / d; if (vn < 0) { p.vx -= vn * dx / d; p.vy -= vn * dy / d; } } }
}
export function step(S, inp, dt, fx) {
  S.ops.length = 0; S.t += dt; const a = S.a, live = S.res === -1;
  if (live) S.time = Math.max(0, S.time - dt);
  if (a.spin) S.ang += dt * 0.9;
  for (const p of S.p) {
    const I = inp[p.i] || {};
    p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt);
    for (const k of ['wide', 'fast', 'dry']) p[k] = Math.max(0, p[k] - dt);
    let ix = I.x || 0, iy = I.y || 0; const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
    if (!live || p.stun > 0) { ix = iy = 0; }
    const sp = SPEED * (p.fast > 0 ? 1.4 : 1);
    if (I.ap && p.cd <= 0 && live && p.stun <= 0) { const d = m > 0.2 ? Math.atan2(iy, ix) : p.face; p.vx = Math.cos(d) * 980; p.vy = Math.sin(d) * 980; p.dash = 0.2; p.cd = 1.6; fx.sound('whoosh'); fx.stat('dash' + p.i); }
    const k = a.ice ? 1.6 : 11;
    if (p.dash <= 0) { p.vx += (ix * sp - p.vx) * Math.min(1, k * dt); p.vy += (iy * sp - p.vy) * Math.min(1, k * dt); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    collide(S, p);
    const v = Math.hypot(p.vx, p.vy); if (v > 40) { const tf = Math.atan2(p.vy, p.vx); let d = tf - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, 12 * dt); p.roll += v * dt / 20; }
    // sơn dưới con lăn
    if (live && p.dry <= 0 && (v > 20 || S.t < 0.1)) { const r = p.wide > 0 ? RW * 1.8 : RW; const n = paint(S, p.x + Math.cos(p.face) * 18, p.y + Math.sin(p.face) * 18, r, p.i + 1); if (n) fx.stat('cells' + p.i, n); }
    // đệm nảy
    if (a.bump) for (const b of a.bump) { const dx = p.x - b[0], dy = p.y - b[1], d = Math.hypot(dx, dy) || 1; if (d < b[2] + PR) { p.x = b[0] + dx / d * (b[2] + PR); p.y = b[1] + dy / d * (b[2] + PR); p.vx = dx / d * 900; p.vy = dy / d * 900; p.dash = 0.22; b.hit = 0.25; fx.sound('bounce'); fx.ring(b[0], b[1], '#fff', b[2] + 30, 0.35, 6); } }
  }
  if (a.bump) for (const b of a.bump) b.hit = Math.max(0, (b.hit || 0) - dt);
  // va chạm hai người
  const [A, B] = S.p, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
  if (d < PR * 2 && d > 0.01) {
    const nx = dx / d, ny = dy / d, o = (PR * 2 - d) / 2; A.x -= nx * o; A.y -= ny * o; B.x += nx * o; B.y += ny * o;
    const rv = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
    if (rv < 0) {
      const hard = -rv > 600; let kA = 1, kB = 1;
      if (A.dash > 0 && B.dash <= 0) { kA = 0.3; kB = 1.9; B.stun = 0.5; fx.stat('bump0'); } else if (B.dash > 0 && A.dash <= 0) { kA = 1.9; kB = 0.3; A.stun = 0.5; fx.stat('bump1'); }
      A.vx += rv * nx * kA; A.vy += rv * ny * kA; B.vx -= rv * nx * kB; B.vy -= rv * ny * kB;
      if (hard) { fx.sound('hit'); fx.shake(7); fx.burst((A.x + B.x) / 2, (A.y + B.y) / 2, ['#fff', '#ffd166'], 10, 260, { shape: 'star', size: 6 }); }
    }
  }
  // cánh quạt rửa sàn
  if (a.spin) {
    const ca = Math.cos(S.ang), sa = Math.sin(S.ang);
    for (let r = 60; r <= 420; r += 34) for (const s of [1, -1]) paint(S, 800 + ca * r * s, 450 + sa * r * s, 30, 0);
    for (const p of S.p) { const rx = p.x - 800, ry = p.y - 450, along = rx * ca + ry * sa, perp = -rx * sa + ry * ca; if (Math.abs(along) < 440 && Math.abs(perp) < 30 + PR) { const s = Math.sign(perp) || 1, tv = along * 0.9; p.x += -sa * s * (30 + PR - Math.abs(perp)); p.y += ca * s * (30 + PR - Math.abs(perp)); p.vx = -sa * s * Math.max(500, Math.abs(tv) + 300); p.vy = ca * s * Math.max(500, Math.abs(tv) + 300); p.dash = 0.15; if (p.stun <= 0) { p.stun = 0.35; fx.sound('bounce'); } } }
  }
  // vật phẩm
  if (live && S.itemsOn) {
    S.itemT -= dt;
    if (S.itemT <= 0 && S.items.length < 2) {
      S.itemT = 5 + S.rnd() * 3;
      for (let tries = 0; tries < 20; tries++) { const x = 120 + S.rnd() * (WW - 240), y = 120 + S.rnd() * (WH - 240), k = Math.floor(y / CELL) * GW + Math.floor(x / CELL); if (S.g[k] !== 255 && !S.p.some((p) => Math.hypot(p.x - x, p.y - y) < 200)) { S.items.push({ k: ITEMS[Math.floor(S.rnd() * ITEMS.length)], x, y, t: 0 }); break; } }
    }
    for (let k = S.items.length - 1; k >= 0; k--) {
      const it = S.items[k]; it.t += dt;
      for (const p of S.p) if (Math.hypot(p.x - it.x, p.y - it.y) < PR + 26) {
        S.items.splice(k, 1); fx.sound('power'); fx.stat('items' + p.i);
        if (it.k === 'bomb') { const n = paint(S, it.x, it.y, 170, p.i + 1); fx.shake(10); fx.ring(it.x, it.y, '#fff', 190, 0.5, 10); fx.text(it.x, it.y - 40, L('BÙM!', 'SPLAT!'), '#fff', 40); fx.stat('cells' + p.i, n); fx.stat('bomb' + p.i); }
        else if (it.k === 'wide') { p.wide = 6; fx.text(p.x, p.y - 50, L('Lăn to!', 'Wide roller!'), '#fff', 28); }
        else if (it.k === 'fast') { p.fast = 5; fx.text(p.x, p.y - 50, L('Tăng tốc!', 'Speed!'), '#fff', 28); }
        else { const o = S.p[1 - p.i]; o.dry = 4; fx.text(o.x, o.y - 50, L('Khô sơn!', 'Dried up!'), '#ffd166', 28); }
        break;
      }
    }
  }
  if (live && S.time <= 0) { const a0 = S.cnt[0], a1 = S.cnt[1]; S.res = Math.abs(a0 - a1) <= S.total * 0.003 ? 2 : a0 > a1 ? 0 : 1; fx.sound('score'); }
}
export function result(S) { return S.res; }

// AI: chọn vùng nhiều ô chưa phải màu mình, đi theo đường BFS trên lưới thô
const CG = 2, CW2 = GW / CG, CH2 = GH / CG;
const RE = [0.7, 0.45, 0.28, 0.16], ERR = [0.45, 0.25, 0.1, 0.03], DASH = [0.004, 0.012, 0.025, 0.04], SEEK = [0.2, 0.5, 0.8, 1];
function coarse(S) {
  const free = new Uint8Array(CW2 * CH2), val = new Float32Array(CW2 * CH2);
  for (let y = 0; y < CH2; y++) for (let x = 0; x < CW2; x++) { let f = 0, v = 0; for (let dy = 0; dy < CG; dy++) for (let dx = 0; dx < CG; dx++) { const g = S.g[(y * CG + dy) * GW + x * CG + dx]; if (g !== 255) { f++; } } free[y * CW2 + x] = f >= 3 ? 1 : 0; val[y * CW2 + x] = v; }
  return { free, val };
}
function bfs(free, sx, sy) {
  const D = new Int16Array(CW2 * CH2).fill(-1), P = new Int16Array(CW2 * CH2).fill(-1), q = [sy * CW2 + sx]; D[q[0]] = 0;
  for (let h = 0; h < q.length; h++) { const k = q[h], x = k % CW2, y = (k / CW2) | 0; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay; if (nx < 0 || ny < 0 || nx >= CW2 || ny >= CH2) continue; const n = ny * CW2 + nx; if (!free[n] || D[n] >= 0) continue; D[n] = D[k] + 1; P[n] = k; q.push(n); } }
  return { D, P };
}
export function ai(S, i, diff, dt = 1 / 60) {
  const p = S.p[i], o = S.p[1 - i], own = i + 1, M = p.mem || (p.mem = { t: 0, path: [], tgt: null, cg: null });
  if (!M.cg) M.cg = coarse(S);
  M.t -= dt;
  if (M.t <= 0 || !M.path.length) {
    M.t = RE[diff] * (0.8 + S.rnd() * 0.4);
    const sx = clamp(Math.floor(p.x / (CELL * CG)), 0, CW2 - 1), sy = clamp(Math.floor(p.y / (CELL * CG)), 0, CH2 - 1);
    const { D, P } = bfs(M.cg.free, sx, sy);
    let best = -1, bv = -1e9;
    for (let k = 0; k < CW2 * CH2; k++) {
      if (D[k] < 1) continue;
      const x = k % CW2, y = (k / CW2) | 0; let v = 0;
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) { const gx = x * CG + dx, gy = y * CG + dy; if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue; const g = S.g[gy * GW + gx]; if (g === 255) continue; v += g === own ? 0 : g ? 1.25 : 1; }
      let sc = v * 3 - D[k] * 1.6 + (S.rnd() - 0.5) * 30 * ERR[diff];
      if (M.prev === k) sc += 6;
      if (sc > bv) { bv = sc; best = k; }
    }
    if (S.items.length && S.rnd() < SEEK[diff]) { for (const it of S.items) { const k = clamp(Math.floor(it.y / (CELL * CG)), 0, CH2 - 1) * CW2 + clamp(Math.floor(it.x / (CELL * CG)), 0, CW2 - 1); if (D[k] >= 0 && D[k] < 12) { best = k; break; } } }
    M.prev = best;
    const path = []; let k = best; while (k >= 0 && D[k] > 0) { path.unshift(k); k = P[k]; }
    M.path = path;
  }
  while (M.path.length) { const k = M.path[0], x = ((k % CW2) + 0.5) * CELL * CG, y = (((k / CW2) | 0) + 0.5) * CELL * CG; if (Math.hypot(x - p.x, y - p.y) < 30) M.path.shift(); else break; }
  let x = 0, y = 0;
  if (M.path.length) { const k = M.path[0], tx = ((k % CW2) + 0.5) * CELL * CG, ty = (((k / CW2) | 0) + 0.5) * CELL * CG; const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1; x = dx / d; y = dy / d; }
  let a = false;
  if (p.cd <= 0 && S.rnd() < DASH[diff]) a = true;
  if (diff >= 2 && p.cd <= 0 && Math.hypot(o.x - p.x, o.y - p.y) < 170 && o.dash <= 0) { const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1; x = dx / d; y = dy / d; a = true; }
  return { x, y, a };
}
