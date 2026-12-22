// Phá Gạch Đối Kháng – mô phỏng thuần: hai thanh đỡ hai đầu, bức tường gạch ở giữa, bóng lọt qua thanh đỡ là đối thủ ghi bàn.
export const WW = 1600, WH = 900, BR = 13, PX = [70, WW - 70], PT = 24, PL = 160;
export const BW = 44, BH = 72, GX = 602, GY = 54, COLS = 9, ROWS = 11;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// mẫu tường: mỗi chuỗi một hàng (9 cột): . trống, 1 gạch, 2 gạch cứng, S thép, P gạch quà, B gạch bom
export const ARENAS = [
  { id: 'wall', vi: 'Bức Tường', en: 'The Wall', need: 0, tip: ['Tường gạch cổ điển', 'A classic brick wall'], rows: ['..11111..', '..1P1P1..', '..11111..', '..12121..', '..1P1P1..', '..12121..', '..11111..', '..1P1P1..', '..11111..', '..12121..', '..11111..'] },
  { id: 'check', vi: 'Bàn Cờ', en: 'Checkerboard', need: 2, tip: ['Gạch xen kẽ, nhiều khe', 'Alternating bricks, lots of gaps'], rows: ['.1.1.1.1.', '1.P.2.P.1', '.1.1.1.1.', '2.1.B.1.2', '.1.P.P.1.', '1.2.1.2.1', '.1.P.P.1.', '2.1.B.1.2', '.1.1.1.1.', '1.P.2.P.1', '.1.1.1.1.'] },
  { id: 'fort', vi: 'Pháo Đài', en: 'Fortress', need: 5, tip: ['Khung thép bảo vệ lõi', 'Steel frame guards the core'], rows: ['.SS...SS.', '.S22222S.', '..2P1P2..', '.S11B11S.', '.S.P2P.S.', '...222...', '.S.P2P.S.', '.S11B11S.', '..2P1P2..', '.S22222S.', '.SS...SS.'] },
  { id: 'shift', vi: 'Tường Trượt', en: 'Sliding Wall', need: 9, tip: ['Các cột gạch trượt lên xuống', 'Brick columns slide up and down'], shift: true, rows: ['..1.1.1..', '..1P1P1..', '..2.2.2..', '..1.1.1..', '..P1B1P..', '..1.1.1..', '..2.2.2..', '..1P1P1..', '..1.1.1..', '.........', '.........'] },
  { id: 'diamond', vi: 'Kim Cương', en: 'Diamond', need: 14, tip: ['Gạch bom nổ dây chuyền', 'Bomb bricks chain-explode'], rows: ['....1....', '...121...', '..1BPB1..', '.12P2P21.', '1B21S12B1', '.2PBSBP2.', '1B21S12B1', '.12P2P21.', '..1BPB1..', '...121...', '....1....'] },
  { id: 'maze', vi: 'Mê Cung Cầu Vồng', en: 'Rainbow Maze', need: 20, tip: ['Thép chắn, đầy quà', 'Steel baffles, full of gifts'], rows: ['SSS...SSS', '..PP.PP..', '...SSS...', 'P1.....1P', 'SS..P..SS', '..22222..', 'SS..P..SS', 'P1.....1P', '...SSS...', '..PP.PP..', 'SSS...SSS'] }
];
export const POWERS = ['wide', 'multi', 'laser', 'slow', 'shrink', 'fire', 'guard'];

function bricks(a, rnd) {
  const L = [];
  a.rows.forEach((row, r) => { for (let c = 0; c < COLS; c++) { const ch = row[c]; if (ch === '.') continue; L.push({ c, r, x: GX + c * BW, y: GY + r * BH, hp: ch === '2' ? 2 : ch === 'S' ? 99 : 1, k: ch === 'S' ? 'steel' : ch === 'P' ? 'gift' : ch === 'B' ? 'bomb' : ch === '2' ? 'hard' : 'n', hue: (r * 33 + c * 7) % 360, off: 0, flash: 0, gift: ch === 'P' ? POWERS[Math.floor(rnd() * POWERS.length)] : null }); } });
  return L;
}
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0], rnd = rng((match.seed || 3) + match.round * 77);
  return {
    a, t: 0, rnd, need: match.cfg.opt && match.cfg.opt.goals || 3, goals: [0, 0], result: -1,
    pad: [0, 1].map((i) => ({ i, y: 450, vy: 0, len: PL, wide: 0, shrink: 0, laser: 0, guard: 0, stun: 0, cool: 0, hits: 0 })),
    br: bricks(a, rnd), balls: [], caps: [], shots: [], slow: 0, server: match.round % 2 ? 0 : 1, hold: 0, items_on: !(match.cfg.opt && match.cfg.opt.items === 0), broken: [0, 0]
  };
}
function attach(S) { S.balls = [{ x: 0, y: 0, vx: 0, vy: 0, owner: S.server, held: S.server, sp: 640, fire: 0, trail: [] }]; S.hold = 0; }
function launch(S, b) {
  const i = b.held, dir = i === 0 ? 1 : -1, ang = (S.rnd() - 0.5) * 0.7 + (S.pad[i].vy || 0) / 4000;
  b.held = -1; b.vx = Math.cos(ang) * b.sp * dir; b.vy = Math.sin(ang) * b.sp;
}
function padLen(p) { return p.len * (p.wide > 0 ? 1.5 : 1) * (p.shrink > 0 ? 0.62 : 1); }
export { padLen };

export function step(S, inp, dt, fx) {
  S.t += dt; const live = S.result === -1;
  if (live && !S.balls.length) attach(S);
  S.slow = Math.max(0, S.slow - dt);
  // thanh đỡ
  for (const p of S.pad) {
    const I = inp[p.i] || {};
    for (const k of ['wide', 'shrink', 'laser', 'stun', 'cool']) p[k] = Math.max(0, p[k] - dt);
    const L = padLen(p) / 2, y0 = p.y;
    if (p.stun > 0) { /* bị choáng */ }
    else if (I.ty != null) { const ty = clamp(I.ty, 40 + L, WH - 40 - L); p.y += clamp(ty - p.y, -2200 * dt, 2200 * dt); }
    else p.y += (I.y || 0) * 1150 * dt;
    p.y = clamp(p.y, 40 + L, WH - 40 - L); p.vy = (p.y - y0) / Math.max(dt, 1e-4);
    if (I.ap && live) {
      const held = S.balls.find((b) => b.held === p.i);
      if (held) { launch(S, held); fx.sound('whoosh'); }
      else if (p.laser > 0 && p.cool <= 0) { p.cool = 0.32; const d = p.i === 0 ? 1 : -1; for (const s of [-1, 1]) S.shots.push({ x: PX[p.i] + d * 20, y: p.y + s * (L - 14), vx: d * 1400, o: p.i }); fx.sound('zap'); }
    }
  }
  // tự phát bóng sau 3 giây
  for (const b of S.balls) if (b.held >= 0) { S.hold += dt; const p = S.pad[b.held]; b.x = PX[b.held] + (b.held === 0 ? 1 : -1) * (PT / 2 + BR + 2); b.y = p.y; if (S.hold > 3) { launch(S, b); fx.sound('whoosh'); } }
  // tường trượt
  if (S.a.shift) for (const q of S.br) q.off = Math.sin(S.t * 0.9 + q.c * 0.9) * 110;
  // đạn laze
  for (let k = S.shots.length - 1; k >= 0; k--) {
    const s = S.shots[k]; s.x += s.vx * dt; let dead = s.x < 0 || s.x > WW;
    for (const q of S.br) if (q.hp > 0 && s.x > q.x && s.x < q.x + BW && s.y > q.y + q.off && s.y < q.y + q.off + BH) { hitBrick(S, q, s.o, fx); dead = true; break; }
    const op = S.pad[1 - s.o]; if (!dead && Math.abs(s.x - PX[op.i]) < PT && Math.abs(s.y - op.y) < padLen(op) / 2) { op.stun = 0.7; dead = true; fx.sound('hit'); fx.burst(s.x, s.y, '#fff', 8, 260, { size: 4 }); fx.stat('stun' + s.o); }
    if (dead) S.shots.splice(k, 1);
  }
  // viên quà bay về phía người phá
  for (let k = S.caps.length - 1; k >= 0; k--) {
    const c = S.caps[k]; c.x += c.vx * dt; c.t += dt; const p = S.pad[c.to];
    if (Math.abs(c.x - PX[c.to]) < PT + 16 && Math.abs(c.y - p.y) < padLen(p) / 2 + 18) { power(S, c.to, c.k, fx); S.caps.splice(k, 1); continue; }
    if (c.x < -40 || c.x > WW + 40) S.caps.splice(k, 1);
  }
  // bóng
  const SUB = 6, h = dt / SUB, sf = S.slow > 0 ? 0.62 : 1;
  for (let s = 0; s < SUB; s++) for (const b of S.balls) {
    if (b.held >= 0) continue;
    b.x += b.vx * h * sf; b.y += b.vy * h * sf;
    if (b.y < 40 + BR) { b.y = 40 + BR; b.vy = Math.abs(b.vy); if (s === 0) fx.sound('bounce'); }
    if (b.y > WH - 40 - BR) { b.y = WH - 40 - BR; b.vy = -Math.abs(b.vy); if (s === 0) fx.sound('bounce'); }
    // thanh đỡ
    for (const p of S.pad) {
      const px = PX[p.i], L = padLen(p) / 2, dir = p.i === 0 ? 1 : -1;
      if ((dir > 0 ? b.vx < 0 : b.vx > 0) && Math.abs(b.x - px) < PT / 2 + BR && Math.abs(b.y - p.y) < L + BR) {
        const off = clamp((b.y - p.y) / L, -1, 1), ang = off * 1.05 + clamp(p.vy / 5000, -0.25, 0.25);
        b.sp = Math.min(1180, b.sp + 22); b.vx = Math.cos(ang) * b.sp * dir; b.vy = Math.sin(ang) * b.sp; b.x = px + dir * (PT / 2 + BR);
        b.owner = p.i; p.hits++; fx.sound('hit'); fx.burst(b.x, b.y, ['#fff', p.i ? '#ff6b6b' : '#4dd2ff'], 6, 220, { size: 4, life: 0.3 }); fx.shake(3);
      }
      if (p.guard > 0) { const gx = p.i === 0 ? 30 : WW - 30; if (Math.abs(b.x - gx) < BR + 6 && (dir > 0 ? b.vx < 0 : b.vx > 0)) { b.vx = -b.vx; p.guard = 0; fx.sound('zap'); fx.ring(gx, b.y, '#7cf2c8', 80, 0.4, 6); } }
    }
    // gạch
    for (const q of S.br) {
      if (q.hp <= 0) continue;
      const qy = q.y + q.off, cx = clamp(b.x, q.x, q.x + BW), cy = clamp(b.y, qy, qy + BH), dx = b.x - cx, dy = b.y - cy;
      if (dx * dx + dy * dy < BR * BR) {
        const pierce = b.fire > 0 && q.k !== 'steel';
        if (!pierce) { if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx); b.x = cx + Math.sign(dx || 1) * BR; } else { b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy); b.y = cy + Math.sign(dy || 1) * BR; } }
        hitBrick(S, q, b.owner, fx, pierce);
        if (!pierce) break;
      }
    }
  }
  for (let k = S.balls.length - 1; k >= 0; k--) {
    const b = S.balls[k]; if (!b) continue;
    b.fire = Math.max(0, b.fire - dt);
    if (b.held < 0) { b.trail.push(b.x, b.y); if (b.trail.length > 20) b.trail.splice(0, 2); if (Math.abs(b.vx) < b.sp * 0.35) b.vx = Math.sign(b.vx || 1) * b.sp * 0.35; }
    if (b.x < -BR || b.x > WW + BR) {
      const scorer = b.x < 0 ? 1 : 0; S.balls.splice(k, 1);
      if (live && !S.balls.length) {
        S.goals[scorer]++; S.server = 1 - scorer; S.caps.length = 0; S.shots.length = 0;
        fx.sound('big'); fx.shake(16); fx.flash(scorer ? '#ff6b6b' : '#4dd2ff', 0.3); fx.vib(50);
        fx.text(scorer ? WW * 0.25 : WW * 0.75, 450, 'GOAL!', '#fff', 72); fx.stat('goals' + scorer);
        if (S.goals[scorer] >= S.need) S.result = scorer;
      }
    }
  }
}
function hitBrick(S, q, by, fx, pierce) {
  if (q.k === 'steel') { q.flash = 0.15; fx.sound('bounce'); return; }
  q.hp -= pierce ? 9 : 1; q.flash = 0.15;
  if (q.hp > 0) { fx.sound('tick'); return; }
  const cx = q.x + BW / 2, cy = q.y + q.off + BH / 2;
  fx.burst(cx, cy, ['hsl(' + q.hue + ',85%,65%)', '#fff'], 12, 320, { shape: 's', size: 7, life: 0.6, g: 0 });
  fx.sound('pop'); fx.shake(4);
  if (by >= 0) { S.broken[by]++; fx.stat('bricks' + by); }
  if (q.gift && S.items_on && by >= 0) S.caps.push({ x: cx, y: cy, vx: by === 0 ? -340 : 340, k: q.gift, to: by, t: 0 });
  if (q.k === 'bomb') { fx.sound('big'); fx.ring(cx, cy, '#ffb347', 140, 0.5, 10); fx.flash('#ffb347', 0.15); for (const o of S.br) if (o.hp > 0 && o !== q && Math.abs(o.c - q.c) <= 1 && Math.abs(o.r - q.r) <= 1) hitBrick(S, o, by, fx, true); fx.stat('bomb' + by); }
}
function power(S, i, k, fx) {
  const p = S.pad[i], o = S.pad[1 - i];
  fx.sound('power'); fx.stat('pw' + i);
  if (k === 'wide') p.wide = 12; else if (k === 'laser') p.laser = 10; else if (k === 'shrink') o.shrink = 9; else if (k === 'slow') S.slow = 7; else if (k === 'guard') p.guard = 1;
  else if (k === 'fire') { for (const b of S.balls) if (b.owner === i || S.balls.length === 1) b.fire = 6; }
  else if (k === 'multi') { const src = S.balls.find((b) => b.held < 0) || S.balls[0]; if (src) for (const s of [-1, 1]) if (S.balls.length < 5) S.balls.push({ x: src.x, y: src.y, vx: src.vx, vy: src.vy + s * 260, owner: src.owner, held: -1, sp: src.sp, fire: 0, trail: [] }); }
  fx.text(PX[i] + (i ? -200 : 200), p.y, LBL(k), '#fff', 34);
}
let LANG = 'vi'; export function setLang(l) { LANG = l; }
export const NAMES = { wide: ['Thanh dài!', 'Wide paddle!'], multi: ['Nhân bóng!', 'Multiball!'], laser: ['Súng laze!', 'Lasers!'], slow: ['Chậm lại!', 'Slow-mo!'], shrink: ['Thu nhỏ đối thủ!', 'Shrink rival!'], fire: ['Bóng lửa!', 'Fireball!'], guard: ['Lưới chắn!', 'Safety net!'] };
const LBL = (k) => NAMES[k][LANG === 'en' ? 1 : 0];
export function result(S) { return S.result; }

// AI: đoán điểm bóng tới (có tính bật tường trên/dưới), đi tới đó với sai số theo độ khó
const SPD = [0.5, 0.66, 0.84, 1.0], ERR = [150, 105, 70, 30], RE = [0.4, 0.28, 0.18, 0.08];
export function predictY(b, x) { if (!b.vx) return b.y; const t = (x - b.x) / b.vx; if (t < 0) return null; let y = b.y + b.vy * t; const lo = 40 + BR, hi = WH - 40 - BR, span = hi - lo; let m = ((y - lo) % (2 * span) + 2 * span) % (2 * span); return lo + (m > span ? 2 * span - m : m); }
export function ai(S, i, diff, dt) {
  const p = S.pad[i], M = p.mem || (p.mem = { t: 0, ty: 450, e: 0 }), px = PX[i], dir = i === 0 ? 1 : -1;
  M.t -= dt;
  if (M.t <= 0) {
    M.t = RE[diff];
    const sg = S.balls.map((b) => Math.sign(b.vx)).join();
    if (sg !== M.sg) { M.sg = sg; M.e = (S.rnd() - 0.5) * 2 * ERR[diff] * (S.balls[0] ? S.balls[0].sp / 800 : 1); }
    let best = null, bt = 1e9;
    for (const b of S.balls) { if (b.held >= 0 || (dir > 0 ? b.vx >= 0 : b.vx <= 0)) continue; const t = (px - b.x) / b.vx; if (t < bt) { bt = t; best = b; } }
    // quà đang bay tới
    const cap = S.caps.find((c) => c.to === i);
    if (best) { const y = predictY(best, px); M.ty = y == null ? 450 : y; if (diff >= 2 && Math.abs(best.x - px) < 400) M.ty += (S.rnd() - 0.5) * padLen(p) * 0.6; }
    else if (cap) M.ty = cap.y;
    else M.ty = 450 + Math.sin(S.t) * 60;
  }
  const d = M.ty + M.e - p.y;
  const y = clamp(d / 60, -1, 1) * SPD[diff];
  const held = S.balls.some((b) => b.held === i);
  const a = (held && S.hold > 0.5 + (3 - diff) * 0.3) || (p.laser > 0 && p.cool <= 0 && S.rnd() < 0.08 * (diff + 1));
  return { y, a };
}
