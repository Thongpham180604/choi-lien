// Bê Bánh Kem – mô phỏng thuần: hai đầu bếp khiêng chung một khay bánh kem nhiều tầng qua chướng ngại.
export const GRAV = 2200, WALK = 320, JV = 760, STEP = 26, CW = 22, SPAN = 220, SMIN = 170, SMAX = 270;
export const HAND = 118, ARM = 50, TIER = 34, CAKEW = 96, GC = 1500;
let LANG = 'vi'; export function setLang(l) { LANG = l === 'en' ? 'en' : 'vi'; }
const L = (vi, en) => (LANG === 'en' ? en : vi);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }

// màn chơi: f phẳng · u bậc lên · d bậc xuống · g hố · b kệ treo thấp · s sàn xà phòng · c băng chuyền · p cán bột lăn · w quạt gió
export const LEVELS = [
  { vi: 'Bếp Nhỏ', en: 'Little Kitchen', th: 'kitchen', k: [['f', 500], ['u', 420, 50], ['f', 300], ['d', 420, 50], ['f', 500]] },
  { vi: 'Cầu Thang', en: 'Staircase', th: 'kitchen', k: [['f', 400], ['u', 300, 60], ['u', 300, 60], ['u', 360, 60], ['f', 200], ['d', 300, 60], ['d', 300, 60], ['d', 300, 60], ['f', 300], ['u', 300, 70], ['f', 400]] },
  { vi: 'Kệ Treo', en: 'Low Shelves', th: 'kitchen', k: [['f', 400], ['b', 500, 215], ['f', 300], ['u', 300, 50], ['b', 460, 220], ['d', 300, 50], ['b', 600, 212], ['f', 400]] },
  { vi: 'Vườn Ao', en: 'Pond Garden', th: 'garden', k: [['f', 500], ['g', 120], ['f', 420], ['g', 140], ['f', 300], ['u', 300, 50], ['g', 130], ['f', 360], ['d', 300, 50], ['g', 150], ['f', 500]] },
  { vi: 'Sàn Xà Phòng', en: 'Soapy Floor', th: 'kitchen', k: [['f', 400], ['s', 500], ['u', 300, 55], ['s', 400], ['d', 300, 55], ['s', 500], ['b', 400, 215], ['f', 400]] },
  { vi: 'Xưởng Bánh', en: 'Cake Factory', th: 'factory', k: [['f', 400], ['c', 500, 1], ['g', 120], ['c', 500, -1], ['b', 450, 218], ['u', 300, 60], ['c', 500, -1], ['d', 300, 60], ['g', 130], ['f', 500]] },
  { vi: 'Cán Bột Lăn', en: 'Rolling Pins', th: 'kitchen', k: [['f', 400], ['p', 800], ['g', 130], ['p', 700], ['u', 300, 55], ['b', 400, 220], ['d', 300, 55], ['p', 900], ['f', 400]] },
  { vi: 'Sân Thượng Gió', en: 'Windy Rooftop', th: 'roof', k: [['f', 400], ['w', 600, -1], ['g', 140], ['f', 300], ['w', 600, 1], ['p', 700], ['g', 140], ['b', 450, 216], ['w', 500, -1], ['u', 300, 60], ['g', 130], ['f', 500]] }
];
export function build(lv) {
  const P = [], B = [], CH = [], Z = [], PINS = []; let x = -400, y = 700;
  P.push({ x0: x, x1: 300, y }); x = 300;
  for (const [k, len, v] of lv.k) {
    if (k === 'g') { CH.push({ x: x + len / 2, y: y - 330 }); x += len; continue; }
    if (k === 'u') y -= v; else if (k === 'd') y += v;
    const p = { x0: x, x1: x + len, y }; P.push(p);
    if (k === 'b') { B.push({ x0: x + 60, x1: x + len - 60, y: y - v, hit: false }); CH.push({ x: x + len / 2, y: y - 180 }); }
    else if (k === 's') Z.push({ k: 's', x0: x, x1: x + len });
    else if (k === 'c') Z.push({ k: 'c', x0: x, x1: x + len, d: v });
    else if (k === 'w') Z.push({ k: 'w', x0: x, x1: x + len, d: v });
    else if (k === 'p') { for (let q = 0; q < Math.floor(len / 380); q++) PINS.push({ x0: x + 40, x1: x + len - 40, x: x + len - 60 - q * 300, y, v: -170 - q * 30, r: 20, rot: 0 }); }
    if (k !== 'b') CH.push({ x: x + len * 0.55, y: y - (k === 'w' ? 300 : 270) });
    x += len;
  }
  P.push({ x0: x, x1: x + 900, y }); const flag = x + 260;
  return { P, B, CH: CH.map((c) => ({ ...c, got: false })), Z, PINS, flag, len: flag, par: Math.round(flag / 210 + 6) };
}
export function newRound(match) {
  const lv = LEVELS[match.cfg.level] || LEVELS[0], W = build(lv);
  const c = (i, x) => ({ i, x, y: 700, vx: 0, vy: 0, on: true, arm: 0, face: 1, walk: 0, stun: 0, jb: 0, coy: 0, land: 0 });
  return { lv, W, t: 0, ch: [c(0, 40), c(1, 40 + SPAN)], cake: { u: 0, uv: 0, ph: 0, pv: 0, tiers: 3, fall: null }, mx: 0, mvx: 0, max: 0, ax: 0, res: -1, got: 0, why: '', rnd: rng(match.seed || 7), wind: 0 };
}
export function groundAt(W, x, feet, t) {
  let best = null;
  for (const p of W.P) if (x + CW > p.x0 && x - CW < p.x1 && p.y >= feet - STEP && (best == null || p.y < best)) best = p.y;
  return best;
}
function zoneAt(W, x, k) { for (const z of W.Z) if (z.k === k && x > z.x0 && x < z.x1) return z; return null; }
export function hands(S) { const [a, b] = S.ch; return [{ x: a.x + 24, y: a.y - HAND + a.arm * ARM }, { x: b.x - 24, y: b.y - HAND + b.arm * ARM }]; }
export function trayInfo(S) {
  const [h0, h1] = hands(S), dx = h1.x - h0.x, dy = h1.y - h0.y, len = Math.hypot(dx, dy) || 1, th = Math.atan2(dy, dx);
  const half = len / 2 + 40, cx = (h0.x + h1.x) / 2, cy = (h0.y + h1.y) / 2;
  return { th, half, cx, cy, ux: dx / len, uy: dy / len };
}
export function cakePos(S) { const T = trayInfo(S), k = S.cake; const x = T.cx + T.ux * k.u, y = T.cy + T.uy * k.u - 8; return { x, y, th: T.th, top: y - k.tiers * TIER - 18 }; }

function fail(S, why, fx) {
  if (S.res !== -1) return;
  S.res = 0; S.why = why; const p = cakePos(S), k = S.cake;
  if (why !== 'chef') k.fall = { x: p.x, y: p.y, vx: S.mvx + k.uv * 0.6 + (k.ph > 0 ? 160 : k.ph < 0 ? -160 : 0), vy: -200, rot: 0, vr: (k.ph >= 0 ? 1 : -1) * 4 };
  fx.sound('bad'); fx.shake(12); fx.flash('#ff6b6b', 0.25); fx.vib(120); fx.slow(0.4, 0.8);
}
export function step(S, inp, dt, fx) {
  const W = S.W, live = S.res === -1; S.t += dt;
  // đầu bếp
  for (const c of S.ch) {
    const I = inp[c.i] || {};
    c.stun = Math.max(0, c.stun - dt); c.land = Math.max(0, c.land - dt * 4);
    const soap = zoneAt(W, c.x, 's'), belt = c.on ? zoneAt(W, c.x, 'c') : null;
    let want = live && c.stun <= 0 ? clamp(I.x || 0, -1, 1) * WALK : 0;
    const acc = soap && c.on ? 1.6 : c.on ? 9 : 5;
    c.vx += (want - c.vx) * Math.min(1, acc * dt);
    const tgt = live ? clamp(I.y || 0, -1, 1) : 0; c.arm += (tgt - c.arm) * Math.min(1, 9 * dt);
    c.jb = Math.max(0, c.jb - dt); if (I.ap) c.jb = 0.12;
    c.coy = c.on ? 0.1 : Math.max(0, c.coy - dt);
    if (live && c.jb > 0 && c.coy > 0 && c.stun <= 0) { c.vy = -JV; if (Math.abs(want) > 90 && Math.sign(want) * c.vx < Math.abs(want) * 0.9) c.vx = want * 0.9; c.on = false; c.coy = 0; c.jb = 0; fx.sound('jump'); fx.burst(c.x, c.y, '#fff', 5, 140, { size: 4 }); fx.stat('jump'); }
    c.vy += GRAV * dt;
    let nx = c.x + (c.vx + (belt ? belt.d * 150 : 0)) * dt;
    // tường bậc thang
    for (const p of W.P) if (p.y < c.y - STEP && nx + CW > p.x0 && nx - CW < p.x1 && !(c.x + CW > p.x0 && c.x - CW < p.x1)) { nx = nx > c.x ? p.x0 - CW : p.x1 + CW; c.vx = 0; }
    c.x = nx;
    const g0 = groundAt(W, c.x, c.y, S.t);
    c.y += c.vy * dt;
    const g = groundAt(W, c.x, c.y - c.vy * dt, S.t);
    if (g != null && c.vy >= 0 && c.y >= g) { if (!c.on && c.vy > 500) { c.land = 1; S.cake.pv += (S.rnd() - 0.5) * c.vy * 0.004; fx.burst(c.x, g, '#fff', 4, 120, { size: 4 }); } c.y = g; c.vy = 0; c.on = true; }
    else if (g == null || c.y < g) c.on = false;
    void g0;
    if (Math.abs(c.vx) > 20 && c.on) c.walk += dt * Math.abs(c.vx) / 30;
    if (live && c.y > 1100) { fail(S, 'chef', fx); }
  }
  // giữ khoảng cách hai người (khay cứng)
  const [a, b] = S.ch; let d = b.x - a.x;
  if (d < SMIN || d > SMAX) { const tgt = clamp(d, SMIN, SMAX), e = d - tgt, wa = a.on && !b.on ? 1 : !a.on && b.on ? 0 : 0.5; a.x += e * wa; b.x -= e * (1 - wa); const m = (a.vx + b.vx) / 2; if (a.on === b.on) a.vx = b.vx = m; else if (a.on) a.vx = b.vx; else b.vx = a.vx; d = tgt; }
  // cán bột lăn
  for (const p of W.PINS) {
    p.x += p.v * dt; p.rot += p.v * dt / p.r; if (p.x < p.x0) { p.x = p.x0; p.v = Math.abs(p.v); } if (p.x > p.x1) { p.x = p.x1; p.v = -Math.abs(p.v); }
    for (const c of S.ch) if (live && c.stun <= 0 && Math.abs(c.x - p.x) < CW + p.r - 4 && c.y > p.y - p.r * 2 + 4) { c.stun = 0.6; c.vx = (c.x < p.x ? -1 : 1) * 260; S.cake.pv += (c.x < p.x ? 1 : -1) * 1.6; fx.sound('hit'); fx.shake(6); fx.burst(c.x, c.y - 40, ['#fff', '#ffd166'], 8, 220, { shape: 'star', size: 6 }); fx.stat('bonk'); }
  }
  // khay & bánh
  const T = trayInfo(S), k = S.cake;
  const mvx = (a.vx + b.vx) / 2, ax = (mvx - S.mvx) / Math.max(dt, 1e-4); S.mvx = mvx; S.ax += (ax - S.ax) * Math.min(1, 12 * dt);
  const wz = zoneAt(W, T.cx, 'w'); S.wind += ((wz ? wz.d : 0) - S.wind) * Math.min(1, 3 * dt);
  if (live && !k.fall) {
    const along = GC * Math.sin(T.th) - S.ax * 0.3 * Math.cos(T.th) + S.wind * 420, N = GC * Math.cos(T.th);
    if (Math.abs(along) > 0.45 * N || Math.abs(k.uv) > 5) { k.uv += (along - Math.sign(k.uv || along) * 0.42 * N) * dt; }
    k.uv *= Math.exp(-2.5 * dt); if (Math.abs(k.uv) < 4 && Math.abs(along) <= 0.45 * N) k.uv = 0;
    k.u += k.uv * dt;
    // lắc lư
    k.pv += (-38 * k.ph - 3.2 * k.pv - S.ax * 0.0016 + S.wind * 1.6 - Math.sin(T.th) * 6 * (k.tiers / 3)) * dt; k.ph += k.pv * dt;
    if (Math.abs(k.u) > T.half - 18) fail(S, 'slide', fx);
    else if (Math.abs(k.ph) > 0.62) fail(S, 'tip', fx);
    // kệ treo
    const cp = cakePos(S);
    for (const bm of W.B) if (!bm.hit && cp.x + CAKEW / 2 > bm.x0 && cp.x - CAKEW / 2 < bm.x1 && cp.top < bm.y && cp.top > bm.y - 140) {
      bm.hit = true; k.tiers--; k.pv += 2.2 * Math.sign(S.mvx || 1) * -1; fx.sound('hit'); fx.shake(8); fx.burst(cp.x, bm.y, ['#ffe0ef', '#ff9fc4', '#fff'], 16, 260, { g: 600, size: 7 }); fx.text(cp.x, bm.y - 20, L('Đụng kệ!', 'Bonk!'), '#ff9fc4', 30); fx.stat('tierLost');
      if (k.tiers <= 0) fail(S, 'tiers', fx);
    }
    // anh đào
    for (const q of W.CH) if (!q.got && Math.abs(q.x - cp.x) < CAKEW / 2 + 16 && q.y > cp.top - 40 && q.y < cp.y + 10) { q.got = true; S.got++; fx.sound('coin'); fx.burst(q.x, q.y, ['#ff3d5a', '#fff', '#7cd67c'], 10, 220, { size: 5 }); fx.text(q.x, q.y - 20, '🍒', '#fff', 28); }
    if (a.x > W.flag && b.x > W.flag) {
      S.res = 1; fx.sound('score'); fx.burst(W.flag, 380, ['#ffd166', '#ff6b9a', '#7cf2c8', '#8ab4ff'], 40, 520, { g: 500, size: 8, shape: 's', life: 1.2 }); fx.flash('#fff3c4', 0.3); fx.vib(60);
    }
  }
  if (k.fall) { const f = k.fall; f.vy += GRAV * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; const g = groundAt(W, f.x, f.y - 30, S.t); if (g != null && f.y > g && !f.splat) { f.splat = S.t; f.y = g; f.vx = f.vy = f.vr = 0; fx.burst(f.x, g - 20, ['#ffe0ef', '#ff9fc4', '#fff', '#c46a3a'], 26, 380, { g: 900, size: 8 }); fx.sound('big'); } }
  S.max = Math.max(S.max, (a.x + b.x) / 2);
}
export function result(S) {
  if (S.res === -1) return -1;
  const W = S.W, tot = W.CH.length;
  if (S.res === 0) return { ok: false, msg: { slide: L('Bánh trượt khỏi khay!', 'The cake slid off!'), tip: L('Bánh đổ nghiêng!', 'The cake toppled!'), tiers: L('Bánh vỡ hết tầng!', 'All tiers knocked off!'), chef: L('Đầu bếp rơi xuống hố!', 'A chef fell in!') }[S.why], lines: [L('Đã đi được ', 'Progress: ') + Math.round(clamp(S.max / W.flag, 0, 1) * 100) + '%'] };
  const stars = 1 + (S.cake.tiers === 3 ? 1 : 0) + (S.t <= W.par ? 1 : 0);
  return { ok: true, stars, msg: '★'.repeat(stars) + '☆'.repeat(3 - stars), cherries: S.got, all: S.got === tot, lines: [L('Thời gian: ', 'Time: ') + S.t.toFixed(1) + 's (' + L('mốc ', 'par ') + W.par + 's)', L('Tầng bánh còn: ', 'Tiers left: ') + S.cake.tiers + '/3', '🍒 ' + S.got + '/' + tot] };
}

// AI đồng đội: giữ khay thăng bằng, nhảy qua chướng ngại, giữ khoảng cách
const RE = [0.3, 0.17, 0.09, 0.04], SPD = [0.7, 0.8, 0.88, 0.92];
export function ai(S, i, diff, dt, match) {
  const c = S.ch[i], o = S.ch[1 - i], W = S.W, k = S.cake, T = trayInfo(S);
  const M = c.mem || (c.mem = { t: 0, x: 0, y: 0, jump: false, lead: 0 });
  M.t -= dt;
  if (M.t <= 0) {
    M.t = RE[diff];
    // tiến độ
    const stable = Math.abs(k.u) < 50 && Math.abs(k.ph) < 0.25 && Math.abs(k.uv) < 60;
    let vx;
    if (i === 0) vx = stable ? SPD[diff] : 0.25;
    else vx = o.vx / WALK + (SPAN - (c.x - o.x)) * 0.012;
    if (c.x > W.flag + 120) vx = Math.min(vx, 0);
    M.x = clamp(vx, -1, 1);
    // tránh cán bột: chờ hoặc nhảy
    M.jump = false;
    if (c.on) {
      const bz = zoneAt(W, c.x, 'c'), ahead = c.x + CW + 14 + Math.max(0, c.vx + (bz ? bz.d * 150 : 0)) * 0.07;
      const g = groundAt(W, ahead, c.y, S.t), up = W.P.some((p) => p.y < c.y - STEP && ahead + 6 > p.x0 && c.x < p.x0);
      if (g == null || up) M.jump = true;
      for (const p of W.PINS) { const dx = p.x - c.x, cl = p.v < 0 ? -p.v : 0; if (dx > 0 && dx < 60 + cl * 0.35 && Math.abs(p.y - c.y) < 10) M.jump = true; }
    }
    // tay: hạ thấp dưới kệ, nghiêng ngược hướng trượt
    const beam = W.B.some((bm) => !bm.hit && T.cx + 260 > bm.x0 && T.cx - 80 < bm.x1);
    const base = beam ? 1 : 0;
    const want = clamp(-k.u * 0.006 - k.uv * 0.0016 - S.wind * 0.3 + k.ph * 0.5, -0.45, 0.45);
    const dyNeed = (b(S).x - a(S).x) * Math.tan(want);
    if (i === 1) { const yy = (dyNeed - (S.ch[1].y - S.ch[0].y) + S.ch[0].arm * ARM) / ARM; M.y = clamp(beam ? Math.max(yy, 0.6) : yy, -1, 1); }
    else M.y = base;
    if (beam && i === 1) M.y = clamp(Math.max(M.y, base - 0.2), -1, 1);
  }
  let x = M.x;
  if (!c.on && c.vy > -JV * 0.9) x = Math.max(x, 0.95); // đang bay qua hố: giữ đà tiến
  if (!o.on && i === 0) x = Math.max(x, 0.6);
  return { x, y: M.y, a: M.jump && c.on };
}
const a = (S) => hands(S)[0], b = (S) => hands(S)[1];
