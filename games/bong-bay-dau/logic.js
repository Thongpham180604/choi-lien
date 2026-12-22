// Đấu Bóng Bay – mô phỏng thuần (không DOM): bay vỗ cánh, đậu bục, chọc bóng đối thủ, vật phẩm, hiểm hoạ từng đấu trường, AI.
export const WW = 1600, WH = 900;
export const BODY = 30, BAL_R = 25, BAL_DY = 74;
export const ROUND_T = 60;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapDx = (dx) => (dx > WW / 2 ? dx - WW : dx < -WW / 2 ? dx + WW : dx);

// Đấu trường: bục (x,y,w,h), đáy (floor|water|spikes), hiểm hoạ
export const ARENAS = [
  { id: 'meadow', vi: 'Đồi Cỏ', en: 'Meadow Hills', need: 0, bottom: 'floor', sky: ['#7ed3ff', '#d9f4ff'], plats: [[220, 560, 260, 40], [1120, 560, 260, 40], [670, 330, 260, 40]], tip: ['Khởi động nhẹ nhàng', 'A gentle warm-up'] },
  { id: 'lake', vi: 'Hồ Sen', en: 'Lotus Lake', need: 2, bottom: 'water', sky: ['#ffb37a', '#ffe6c4'], plats: [[120, 640, 200, 30], [1280, 640, 200, 30], [700, 460, 200, 30], [380, 280, 170, 30], [1050, 280, 170, 30]], tip: ['Nước hồ làm vỡ bóng', 'The water pops balloons'] },
  { id: 'storm', vi: 'Mây Giông', en: 'Thunder Clouds', need: 5, bottom: 'floor', sky: ['#3b4a7a', '#8ea0c8'], plats: [[160, 520, 240, 36], [1200, 520, 240, 36], [690, 640, 220, 36]], bolts: true, tip: ['Né tia sét!', 'Dodge the lightning!'] },
  { id: 'cave', vi: 'Hang Gai', en: 'Spike Cavern', need: 9, bottom: 'spikes', sky: ['#2b1d3f', '#5a3b6e'], plats: [[90, 600, 220, 36], [1290, 600, 220, 36]], mover: true, ceiling: true, tip: ['Gai trên trần và dưới đáy', 'Spikes above and below'] },
  { id: 'peaks', vi: 'Đỉnh Gió', en: 'Windy Peaks', need: 14, bottom: 'floor', sky: ['#a6e3e9', '#f2fbff'], plats: [[150, 600, 220, 36], [1230, 600, 220, 36]], mill: true, wind: true, tip: ['Gió lốc và cối xay', 'Gusts and a windmill'] },
  { id: 'night', vi: 'Đêm Pháo Hoa', en: 'Firework Night', need: 20, bottom: 'water', sky: ['#0d0b2b', '#2b2060'], plats: [[200, 600, 200, 30], [1200, 600, 200, 30], [700, 420, 200, 30]], fireworks: true, tip: ['Pháo hoa nổ tung trời', 'Fireworks fill the sky'] }
];
export const ITEMS = ['bal', 'spike', 'shield', 'turbo'];

function mkPlayer(i, n) {
  return { i, x: i === 0 ? 330 : WW - 330, y: 260, vx: 0, vy: 0, face: i === 0 ? 1 : -1, bal: n, inv: 0, ground: false, flapT: 0, flapAnim: 0, auto: 0, dead: false, deadT: 0, spike: 0, shield: 0, turbo: 0, pops: 0, squash: 0, lastHitBy: -1 };
}
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0];
  const seed = (match.seed || 777) + match.round * 101;
  const n = match.cfg.opt && match.cfg.opt.bal ? match.cfg.opt.bal : 2;
  const S = {
    a, t: 0, time: ROUND_T, rnd: rng(seed), p: [mkPlayer(0, n), mkPlayer(1, n)], items: [], itemT: 5, items_on: !(match.cfg.opt && match.cfg.opt.items === 0),
    bolts: [], boltT: 3.5, wind: 0, windT: 6, windDir: 1, mill: 0, fw: [], fwT: 2.5, mover: { x: 700, y: 400, w: 200, h: 30, t: 0 }, result: -1, startBal: n
  };
  return S;
}
function plats(S) { const l = S.a.plats.map((p) => ({ x: p[0], y: p[1], w: p[2], h: p[3] })); if (S.a.mover) l.push(S.mover); return l; }
export const FLOOR_Y = 836;

function pop(S, v, by, fx, why) {
  if (v.dead || v.inv > 0) return false;
  if (v.shield > 0) { v.shield = 0; v.inv = 0.8; fx.sound('zap'); fx.ring(v.x, v.y - BAL_DY, '#9be7ff', 90, 0.4, 8); return false; }
  v.bal--; v.inv = 1.1; v.lastHitBy = by;
  const bx = v.x, by2 = v.y - BAL_DY;
  fx.burst(bx, by2, v.i === 0 ? ['#ff5a5f', '#ffd0d0', '#ff9a8a'] : ['#a259ff', '#e3d0ff', '#c79bff'], 18, 420, { shape: 's', size: 7, g: 600, life: 0.8 });
  fx.ring(bx, by2, '#fff', 70, 0.35, 6);
  fx.text(bx, by2 - 30, 'POP!', '#fff', 40);
  fx.sound('pop'); fx.shake(10); fx.vib(30);
  if (by >= 0) { S.p[by].pops++; fx.stat('pops' + by); }
  if (why) fx.stat(why);
  if (v.bal <= 0) { v.dead = true; v.deadT = 0; v.vy = -200; fx.sound('bad'); fx.slow(0.3, 0.8); fx.flash('#ffffff', 0.25); }
  return true;
}

export function step(S, inp, dt, fx) {
  S.t += dt;
  const live = S.result === -1;
  if (live) S.time = Math.max(0, S.time - dt);
  const A = S.a, P = plats(S);
  // đấu trường động
  if (A.mover) { S.mover.t += dt; S.mover.x = 700 + Math.sin(S.mover.t * 0.8) * 420; S.mover.y = 420 + Math.sin(S.mover.t * 1.3) * 120; S.mover.vx = Math.cos(S.mover.t * 0.8) * 0.8 * 420; }
  if (A.mill) S.mill += dt * 1.6;
  if (A.wind) { S.windT -= dt; if (S.windT <= 0) { S.windDir = S.rnd() < 0.5 ? -1 : 1; S.windT = 7 + S.rnd() * 3; S.gust = 2.6; } if (S.gust > 0) { S.gust -= dt; S.wind = S.windDir * 360 * Math.min(1, S.gust, (2.6 - S.gust) * 3); } else S.wind = 0; }
  if (A.bolts && live) {
    S.boltT -= dt;
    if (S.boltT <= 0) { S.boltT = 4.2 + S.rnd() * 1.5; const tgt = S.p[Math.floor(S.rnd() * 2)]; S.bolts.push({ x: clamp(tgt.x + (S.rnd() - 0.5) * 260, 120, WW - 120), warn: 1.1, fire: 0 }); }
    for (let i = S.bolts.length - 1; i >= 0; i--) { const b = S.bolts[i]; if (b.warn > 0) { b.warn -= dt; if (b.warn <= 0) { b.fire = 0.45; fx.sound('zap'); fx.flash('#e9f2ff', 0.35); fx.shake(14); } } else { b.fire -= dt; if (b.fire <= 0) S.bolts.splice(i, 1); } }
  }
  if (A.fireworks && live) {
    S.fwT -= dt;
    if (S.fwT <= 0) { S.fwT = 2.2 + S.rnd() * 1.6; S.fw.push({ x: 160 + S.rnd() * (WW - 320), y: WH, ty: 180 + S.rnd() * 380, vy: -900, boom: 0, col: ['#ffd166', '#ff6b9a', '#7cf2c8', '#8ab4ff'][Math.floor(S.rnd() * 4)] }); }
    for (let i = S.fw.length - 1; i >= 0; i--) { const f = S.fw[i]; if (!f.boom) { f.y += f.vy * dt; if (f.y <= f.ty) { f.boom = 0.01; fx.burst(f.x, f.y, [f.col, '#fff'], 40, 520, { size: 5, g: 220, life: 1.1, drag: 1.4 }); fx.sound('big'); fx.shake(6); } } else { f.boom += dt; if (f.boom > 0.5) S.fw.splice(i, 1); } }
  }
  // vật phẩm
  if (S.items_on && live) {
    S.itemT -= dt;
    if (S.itemT <= 0 && S.items.length < 2) { S.itemT = 7 + S.rnd() * 4; S.items.push({ k: ITEMS[Math.floor(S.rnd() * ITEMS.length)], x: 300 + S.rnd() * (WW - 600), y: WH + 40, t: 0 }); }
    for (let i = S.items.length - 1; i >= 0; i--) { const it = S.items[i]; it.t += dt; it.y -= 70 * dt; it.x += Math.sin(it.t * 2) * 40 * dt; if (it.y < -60) S.items.splice(i, 1); }
  }
  // người chơi
  for (const p of S.p) {
    const I = inp[p.i] || {};
    p.inv = Math.max(0, p.inv - dt); p.spike = Math.max(0, p.spike - dt); p.shield = Math.max(0, p.shield - dt); p.turbo = Math.max(0, p.turbo - dt);
    p.flapAnim = Math.max(0, p.flapAnim - dt * 4); p.squash = Math.max(0, p.squash - dt * 5);
    if (p.dead) { p.deadT += dt; p.vy += 1800 * dt; p.y += p.vy * dt; p.x += p.vx * dt; continue; }
    const tb = p.turbo > 0 ? 1.35 : 1;
    const ax = (I.x || 0) * (p.ground ? 2400 : 1300) * tb;
    p.vx += ax * dt;
    if (Math.abs(I.x || 0) > 0.2) p.face = I.x > 0 ? 1 : -1;
    const drag = p.ground && Math.abs(I.x || 0) < 0.2 ? 8 : 0.9;
    p.vx *= Math.exp(-drag * dt);
    const vmax = 400 * tb; p.vx = clamp(p.vx, -vmax, vmax);
    p.vx += S.wind * dt * (p.ground ? 0.2 : 1);
    const g = p.bal >= 2 ? 760 : p.bal === 1 ? 980 : 1600;
    p.vy += g * dt;
    p.flapT = Math.max(0, p.flapT - dt);
    let flap = I.ap;
    if (I.ap) p.auto = 0;
    else if (I.a) { p.auto += dt; if (p.auto >= 0.26 / tb) { p.auto = 0; flap = true; } } else p.auto = 0;
    if (flap && p.flapT <= 0) {
      p.vy = Math.min(p.vy, 120) - 430 * (p.bal === 1 ? 0.92 : 1) * (tb > 1 ? 1.1 : 1); p.vy = Math.max(p.vy, -560);
      p.flapT = 0.11; p.flapAnim = 1; p.ground = false; fx.sound('jump');
      fx.burst(p.x - p.face * 20, p.y + 10, 'rgba(255,255,255,.8)', 3, 90, { size: 5, life: 0.35 });
    }
    p.vy = Math.min(p.vy, 900);
    const ox = p.x, oy = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;
    // trần
    const top = A.ceiling ? 70 : 20;
    if (p.y - BAL_DY - BAL_R < top) {
      if (A.ceiling && live) { pop(S, p, -1, fx, 'spikeHit'); p.vy = 260; p.y = top + BAL_DY + BAL_R + 2; }
      else { p.y = top + BAL_DY + BAL_R; p.vy = Math.max(240, Math.abs(p.vy) * 0.6); p.flapT = 0.35; fx.sound('bounce'); }
    }
    // bục
    p.ground = false;
    for (const q of P) {
      const l = q.x - 18, r = q.x + q.w + 18;
      if (p.x < l || p.x > r) continue;
      if (oy + BODY <= q.y + 2 && p.y + BODY >= q.y && p.vy >= 0) { p.y = q.y - BODY; if (p.vy > 300) { p.squash = 1; fx.sound('bounce'); } p.vy = 0; p.ground = true; if (q === S.mover) p.x += (S.mover.vx || 0) * dt; }
      else if (oy - BODY >= q.y + q.h - 2 && p.y - BODY <= q.y + q.h && p.vy < 0) { p.y = q.y + q.h + BODY; p.vy = Math.abs(p.vy) * 0.5; fx.sound('bounce'); }
      else if (p.y + BODY > q.y && p.y - BODY < q.y + q.h) { if (ox <= l) { p.x = l; p.vx = -Math.abs(p.vx) * 0.6; } else if (ox >= r) { p.x = r; p.vx = Math.abs(p.vx) * 0.6; } }
    }
    // đáy
    if (A.bottom === 'floor' && p.y + BODY >= FLOOR_Y) { p.y = FLOOR_Y - BODY; if (p.vy > 300) p.squash = 1; p.vy = 0; p.ground = true; }
    else if (A.bottom === 'water' && p.y + BODY * 0.4 >= FLOOR_Y + 14) { fx.burst(p.x, FLOOR_Y + 10, ['#bfefff', '#ffffff', '#6fd3ff'], 16, 380, { g: 900, size: 6, dir: -Math.PI / 2, spread: 1.6 }); if (live) pop(S, p, -1, fx, 'water'); p.vy = -640; p.y = FLOOR_Y; fx.sound('whoosh'); }
    else if (A.bottom === 'spikes' && p.y + BODY >= FLOOR_Y) { if (live) pop(S, p, -1, fx, 'spikeHit'); p.vy = -680; p.y = FLOOR_Y - BODY; }
    // vòng màn hình ngang
    if (p.x < 0) p.x += WW; else if (p.x >= WW) p.x -= WW;
    // sét
    for (const b of S.bolts) if (b.fire > 0 && Math.abs(wrapDx(p.x - b.x)) < 55) pop(S, p, -1, fx, 'bolt');
    // pháo hoa
    for (const f of S.fw) if (f.boom > 0 && f.boom < 0.18 && Math.hypot(wrapDx(p.x - f.x), p.y - BAL_DY - f.y) < 150) pop(S, p, -1, fx, 'firework');
    // cối xay: 3 cánh quay quanh tâm (800, 460)
    if (A.mill) for (let k = 0; k < 3; k++) {
      const an = S.mill + k * Math.PI * 2 / 3;
      for (let s = 40; s <= 210; s += 34) { const bx = 800 + Math.cos(an) * s, by = 460 + Math.sin(an) * s; if (Math.hypot(p.x - bx, p.y - BAL_DY - by) < BAL_R + 16) { pop(S, p, -1, fx, 'mill'); } if (Math.hypot(p.x - bx, p.y - by) < BODY + 14) { const d = Math.hypot(p.x - 800, p.y - 460) || 1; p.vx += (p.x - 800) / d * 300; p.vy += (p.y - 460) / d * 300; } }
    }
    // vật phẩm
    for (let i = S.items.length - 1; i >= 0; i--) {
      const it = S.items[i];
      if (Math.hypot(wrapDx(p.x - it.x), p.y - 30 - it.y) < 70) {
        S.items.splice(i, 1); fx.sound('power'); fx.ring(it.x, it.y, '#fff', 80, 0.4, 6); fx.stat('items' + p.i);
        if (it.k === 'bal') { p.bal = Math.min(3, p.bal + 1); fx.text(it.x, it.y - 20, '+🎈', '#fff', 34); }
        else if (it.k === 'spike') { p.spike = 7; fx.text(it.x, it.y - 20, T2('Mũ gai!', 'Spike hat!'), '#ffd166', 30); }
        else if (it.k === 'shield') { p.shield = 10; fx.text(it.x, it.y - 20, T2('Khiên!', 'Shield!'), '#9be7ff', 30); }
        else { p.turbo = 6; fx.text(it.x, it.y - 20, T2('Tăng tốc!', 'Turbo!'), '#7cf2c8', 30); }
      }
    }
  }
  // va chạm hai người
  const [a, b] = S.p;
  if (!a.dead && !b.dead) {
    const dx = wrapDx(b.x - a.x), dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < BODY * 2 && d > 0) { // thân va thân: bật ra
      const nx = dx / d, ny = dy / d, ov = BODY * 2 - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) { const j = -1.6 * rv / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; if (Math.abs(rv) > 160) { fx.sound('hit'); fx.burst(a.x + dx / 2, a.y + dy / 2, '#fff', 6, 200, { size: 4 }); } }
      if (a.spike > 0 && live) pop(S, b, 0, fx, 'spikePop'); if (b.spike > 0 && live) pop(S, a, 1, fx, 'spikePop');
    }
    for (const [att, vic] of [[a, b], [b, a]]) {
      if (!live) break;
      const ddx = wrapDx(vic.x - att.x), ddy = (vic.y - BAL_DY) - (att.y + 6);
      if (Math.hypot(ddx, ddy) < BAL_R + BODY + 2 && (att.y < vic.y - BAL_DY + 14 || att.spike > 0)) {
        if (pop(S, vic, att.i, fx, null)) { att.vy = -420; vic.vy = Math.max(vic.vy, 260); vic.vx += Math.sign(ddx || 1) * 160; att.flapAnim = 1; }
      }
    }
  }
  // kết quả
  if (S.result === -1) {
    if (a.dead || b.dead) S.result = a.dead && b.dead ? 2 : a.dead ? 1 : 0;
    else if (S.time <= 0) S.result = a.bal > b.bal ? 0 : b.bal > a.bal ? 1 : 2;
  }
}
let LANG = 'vi'; export function setLang(l) { LANG = l; }
const T2 = (vi, en) => (LANG === 'en' ? en : vi);
export function result(S) { return S.result; }

// AI: nhắm vị trí phía trên chùm bóng đối thủ, né hiểm hoạ, nhặt vật phẩm
const REACT = [0.42, 0.26, 0.14, 0.06], NOISE = [150, 85, 40, 12], SLOPPY = [0.35, 0.18, 0.08, 0.02];
export function ai(S, i, diff, dt) {
  const me = S.p[i], op = S.p[1 - i];
  const m = me.mem || (me.mem = { t: 0, tx: me.x, ty: me.y, nx: 0, ny: 0, flapT: 0 });
  m.t -= dt;
  if (m.t <= 0) {
    m.t = REACT[diff] * (0.7 + S.rnd() * 0.6);
    m.nx = (S.rnd() - 0.5) * 2 * NOISE[diff]; m.ny = (S.rnd() - 0.5) * NOISE[diff];
    const lead = diff >= 2 ? 0.25 : 0;
    let tx = op.x + op.vx * lead, ty = op.y + op.vy * lead - BAL_DY - 70;
    // phòng thủ: đối thủ đang ở cao hơn và gần → né lên/ra xa
    const above = op.y < me.y - 30 && Math.abs(wrapDx(op.x - me.x)) < 220;
    if (above && (me.inv <= 0) && op.spike <= 0) { tx = me.x - Math.sign(wrapDx(op.x - me.x) || 1) * 300; ty = op.y - 160; }
    if (op.spike > 0) { tx = me.x - Math.sign(wrapDx(op.x - me.x) || 1) * 400; ty = 300; }
    // vật phẩm gần
    let best = null, bd = diff >= 1 ? 420 : 250; for (const it of S.items) { const d = Math.hypot(wrapDx(it.x - me.x), it.y - me.y); if (d < bd && it.y < WH - 30) { bd = d; best = it; } }
    if (best && !above) { tx = best.x; ty = best.y + 30; }
    // sét: tránh cột
    for (const b of S.bolts) if (Math.abs(wrapDx(me.x - b.x)) < 130) tx = b.x + (wrapDx(me.x - b.x) >= 0 ? 260 : -260);
    m.tx = tx; m.ty = clamp(ty, S.a.ceiling ? 240 : 200, 700);
  }
  const dx = wrapDx(m.tx + m.nx - me.x);
  const x = clamp(dx / 120, -1, 1);
  let wantUp = me.y > m.ty + m.ny || me.vy > 260;
  if ((S.a.bottom !== 'floor') && me.y > FLOOR_Y - 190) wantUp = true;
  if (S.a.ceiling && me.y - BAL_DY < 220 && me.vy < 0) wantUp = false;
  m.flapT -= dt;
  let a = false;
  if (wantUp && m.flapT <= 0 && S.rnd() > SLOPPY[diff]) { a = true; m.flapT = 0.2 + (3 - diff) * 0.04; }
  return { x, y: 0, a };
}
