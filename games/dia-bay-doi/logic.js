// Ném Đĩa Đối Kháng – mô phỏng thuần: hai người ở hai nửa sân, bắt đĩa và ném vào khung sau lưng đối thủ.
export const WW = 1600, WH = 900, TOP = 70, BOT = 830, PR = 32, DR = 20, MID = 800, TARGET = 12;
export const ZONE = [330, 570];
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
let LANG = 'vi'; export function setLang(l) { LANG = l === 'en' ? 'en' : 'vi'; }
const L = (vi, en) => (LANG === 'en' ? en : vi);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ARENAS = [
  { id: 'gym', vi: 'Nhà Thi Đấu', en: 'Sports Hall', need: 0, sp: 1, tip: ['Sân chuẩn', 'Standard court'] },
  { id: 'beach', vi: 'Bãi Biển', en: 'Beach', need: 2, sp: 0.86, tip: ['Cát làm chậm bước chân', 'Sand slows your feet'] },
  { id: 'blocks', vi: 'Cột Chắn', en: 'Blockers', need: 5, sp: 1, blocks: [[800, 250, 46], [800, 650, 46]], tip: ['Cột giữa sân làm đĩa bật', 'Posts in midcourt deflect the disc'] },
  { id: 'wind', vi: 'Sân Gió', en: 'Windy Court', need: 9, sp: 1, wind: true, tip: ['Gió đổi chiều làm đĩa lệch', 'Shifting wind bends the disc'] },
  { id: 'ice', vi: 'Sân Băng', en: 'Ice Court', need: 14, sp: 1, ice: true, tip: ['Trơn trượt khó dừng', 'Slippery footing'] },
  { id: 'neon', vi: 'Sân Neon', en: 'Neon Arena', need: 20, sp: 1, gate: true, tip: ['Rào chắn di động ở lưới', 'A moving barrier at the net'] }
];
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0];
  const mk = (i) => ({ i, x: i ? WW - 220 : 220, y: 450, vx: 0, vy: 0, face: i ? Math.PI : 0, hold: 0, dash: 0, cd: 0, stun: 0, run: 0, meter: 0 });
  const S = { a, p: [mk(0), mk(1)], d: { x: 220, y: 450, vx: 0, vy: 0, cv: 0, owner: -1, held: -1, spin: 0, last: -1, sup: false, trail: [] }, score: [0, 0], t: 0, res: -1, pause: 0, serve: (match.round + 1) % 2, rnd: rng((match.seed || 5) + match.round * 13), wind: 0, windT: 0, gateY: 450, rally: 0, heat: 0, lastScore: null };
  giveDisc(S, S.serve);
  return S;
}
function giveDisc(S, i) { const p = S.p[i], d = S.d; d.held = i; d.vx = d.vy = d.cv = 0; d.sup = false; p.hold = 0; d.x = p.x; d.y = p.y; d.trail.length = 0; S.rally = 0; }
function throwDisc(S, p, aim, curve, fx) {
  const d = S.d, dir = p.i ? -1 : 1;
  let ang = Math.atan2(aim.y, Math.abs(aim.x) < 0.15 && Math.abs(aim.y) < 0.15 ? 1 : aim.x * dir);
  ang = clamp(Math.abs(aim.x) + Math.abs(aim.y) < 0.2 ? 0 : ang, -1.1, 1.1);
  const quick = clamp(1 - p.hold / 0.5, 0, 1), sup = p.meter >= 1;
  const sp = (sup ? 1700 : (1000 + quick * 360) * (1 + Math.min(0.6, S.heat * 0.06))) * (S.a.id === 'beach' ? 0.95 : 1); S.heat++;
  d.vx = Math.cos(ang) * sp * dir; d.vy = Math.sin(ang) * sp; d.cv = curve ? (aim.y >= 0 ? -1 : 1) * dir * (curve === 2 ? 2600 : 1700) : 0; d.owner = p.i; d.held = -1; d.sup = sup; d.last = p.i;
  if (sup) { p.meter = 0; fx.sound('big'); fx.shake(8); fx.flash(p.i ? '#ff5d8f' : '#3ec7ff', 0.2); fx.stat('super' + p.i); } else fx.sound(quick > 0.6 ? 'whoosh' : 'jump');
  if (quick > 0.6) fx.stat('quick' + p.i);
  S.rally++;
  fx.burst(d.x, d.y, '#fff', 6, 200, { size: 4 });
}
export function step(S, inp, dt, fx) {
  S.t += dt; const a = S.a, d = S.d, live = S.res === -1;
  if (a.wind) { S.windT -= dt; if (S.windT <= 0) { S.windT = 3 + S.rnd() * 2; S.windTo = (S.rnd() - 0.5) * 2; } S.wind += ((S.windTo || 0) - S.wind) * Math.min(1, dt); }
  if (a.gate) S.gateY = 450 + Math.sin(S.t * 1.1) * 260;
  if (S.pause > 0) { S.pause -= dt; if (S.pause <= 0 && live) giveDisc(S, S.serve); }
  for (const p of S.p) {
    const I = inp[p.i] || {}, dir = p.i ? -1 : 1;
    p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt);
    let ix = I.x || 0, iy = I.y || 0; const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
    if (!live) ix = iy = 0;
    const holding = d.held === p.i;
    if (holding) {
      p.hold += dt;
      // ném: a = thẳng, b = xoáy
      if (live && S.pause <= 0 && (I.ap || I.bp || p.hold > 1.4)) throwDisc(S, p, { x: ix, y: iy }, I.bp ? (m > 0.5 ? 2 : 1) : 0, fx);
      ix *= 0.25; iy *= 0.25; // đi chậm khi cầm đĩa
    } else if (I.ap && p.cd <= 0 && live && p.stun <= 0) { // lao người
      const ang = m > 0.2 ? Math.atan2(iy, ix) : Math.atan2(d.y - p.y, d.x - p.x);
      p.vx = Math.cos(ang) * 950; p.vy = Math.sin(ang) * 950; p.dash = 0.2; p.cd = 0.9; fx.sound('whoosh');
    }
    const sp = 430 * a.sp, k = a.ice ? 2.2 : 12;
    if (p.dash <= 0 && p.stun <= 0) { p.vx += (ix * sp - p.vx) * Math.min(1, k * dt); p.vy += (iy * sp - p.vy) * Math.min(1, k * dt); }
    else if (p.stun > 0) { p.vx *= Math.exp(-6 * dt); p.vy *= Math.exp(-6 * dt); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const x0 = p.i ? MID + 40 + PR : 40 + PR, x1 = p.i ? WW - 40 - PR : MID - 40 - PR;
    p.x = clamp(p.x, x0, x1); p.y = clamp(p.y, TOP + PR, BOT - PR);
    if (Math.hypot(p.vx, p.vy) > 40) { p.face = Math.atan2(p.vy, p.vx); p.run += dt * Math.hypot(p.vx, p.vy) / 40; }
    if (p.dash > 0 && p.dash < 0.05 && d.held !== p.i) p.stun = Math.max(p.stun, 0.25); // tiếp đất sau khi lao
    if (holding) { d.x = p.x + dir * (PR + 6); d.y = p.y; }
    void dir;
  }
  // đĩa bay
  if (d.held < 0 && S.pause <= 0) {
    const spd = Math.hypot(d.vx, d.vy) || 1;
    if (d.cv) { d.vx += -d.vy / spd * d.cv * dt; d.vy += d.vx / spd * d.cv * dt; d.cv *= Math.exp(-1.2 * dt); const s2 = Math.hypot(d.vx, d.vy); d.vx *= spd / s2; d.vy *= spd / s2; }
    if (a.wind) d.vy += S.wind * 700 * dt;
    if (d.sup) d.vy += Math.sin(S.t * 22) * 2400 * dt;
    { const s3 = Math.hypot(d.vx, d.vy), mn = s3 * 0.42; if (Math.abs(d.vx) < mn) { const sg = Math.sign(d.vx) || (d.last === 1 ? -1 : 1); d.vx = sg * mn; d.vy = Math.sign(d.vy || 1) * Math.sqrt(Math.max(0, s3 * s3 - mn * mn)); } }
    d.x += d.vx * dt; d.y += d.vy * dt; d.spin += dt * 25;
    d.trail.push([d.x, d.y]); if (d.trail.length > 14) d.trail.shift();
    if (d.y < TOP + DR) { d.y = TOP + DR; d.vy = Math.abs(d.vy); d.cv *= -0.6; fx.sound('bounce'); fx.burst(d.x, d.y, '#fff', 4, 120, { size: 3 }); }
    if (d.y > BOT - DR) { d.y = BOT - DR; d.vy = -Math.abs(d.vy); d.cv *= -0.6; fx.sound('bounce'); fx.burst(d.x, d.y, '#fff', 4, 120, { size: 3 }); }
    if (a.blocks) for (const [bx, by, br] of a.blocks) { const dx = d.x - bx, dy = d.y - by, e = Math.hypot(dx, dy); if (e < br + DR) { const nx = dx / e, ny = dy / e, vn = d.vx * nx + d.vy * ny; d.x = bx + nx * (br + DR); d.y = by + ny * (br + DR); if (vn < 0) { d.vx -= 2 * vn * nx; d.vy -= 2 * vn * ny; } d.cv = 0; fx.sound('hit'); fx.ring(bx, by, '#fff', br + 20, 0.3, 5); } }
    if (a.gate && Math.abs(d.x - MID) < DR + 10 && Math.abs(d.y - S.gateY) < 80) { d.vx = -d.vx; d.x = MID + Math.sign(d.vx) * (DR + 11); fx.sound('hit'); fx.ring(MID, S.gateY, '#ff5df0', 70, 0.3, 5); }
    // bắt đĩa
    for (const p of S.p) {
      const toward = p.i ? d.vx > 0 : d.vx < 0; if (!toward || p.stun > 0) continue;
      const r = PR + DR + (p.dash > 0 ? 26 : 8);
      if (Math.hypot(d.x - p.x, d.y - p.y) < r) {
        const dive = p.dash > 0; giveDisc(S, p.i); S.rally = 0; p.vx *= 0.3; p.vy *= 0.3;
        p.meter = Math.min(1, p.meter + (dive ? 0.5 : 0.2) + (d.sup ? 0.3 : 0));
        fx.sound('pop'); fx.ring(p.x, p.y, '#fff', 60, 0.3, 5); if (dive) { fx.text(p.x, p.y - 50, L('Bắt đẹp!', 'Nice catch!'), '#ffd166', 28); fx.stat('dive' + p.i); }
        if (d.sup) { p.stun = 0.35; p.vx = (p.i ? 1 : -1) * 500; fx.shake(6); }
        break;
      }
    }
    // ghi điểm vào tường sau
    if (d.held < 0 && (d.x < 40 || d.x > WW - 40)) {
      const who = d.x < 40 ? 1 : 0, big = d.y > ZONE[0] && d.y < ZONE[1], pts = big ? 5 : 3;
      if (live) S.score[who] += pts;
      S.lastScore = { who, pts, y: d.y, x: d.x < 40 ? 40 : WW - 40, t: S.t };
      fx.sound('score'); fx.shake(big ? 12 : 8); fx.flash(who ? '#ff5d8f' : '#3ec7ff', 0.25); fx.vib(60);
      fx.burst(d.x < 40 ? 40 : WW - 40, d.y, ['#fff', '#ffd166', who ? '#ff5d8f' : '#3ec7ff'], 26, 480, { size: 7 });
      fx.text(d.x < 40 ? 140 : WW - 140, d.y, '+' + pts, '#ffd166', 54); fx.stat('pts' + who, pts); if (big) fx.stat('five' + who);
      d.vx = d.vy = 0; d.held = -2; S.pause = 1.1; S.heat = 0; S.serve = 1 - who;
      if (live && S.score[who] >= TARGET) { S.res = who; fx.slow(0.3, 0.8); }
    }
  }
}
export function result(S) { return S.res; }

// AI: dự đoán đường đĩa để chặn; khi cầm đĩa thì ngắm chỗ xa đối thủ
const RE = [0.36, 0.22, 0.12, 0.05], ERR = [150, 80, 36, 10], HOLD = [0.7, 0.45, 0.25, 0.12], SMART = [0.2, 0.5, 0.8, 1];
function predictY(S, x) { // y khi đĩa tới hoành độ x (có tính dội tường, bỏ qua xoáy)
  const d = S.d; if (Math.abs(d.vx) < 1) return d.y;
  const tt = (x - d.x) / d.vx; if (tt < 0) return d.y;
  let y = d.y + d.vy * tt; const lo = TOP + DR, hi = BOT - DR, span = hi - lo;
  y = ((y - lo) % (2 * span) + 2 * span) % (2 * span); return lo + (y > span ? 2 * span - y : y);
}
export function ai(S, i, diff, dt) {
  const p = S.p[i], o = S.p[1 - i], d = S.d, dir = i ? -1 : 1, M = p.mem || (p.mem = { t: 0, ty: 450, tx: p.x, err: 0, aim: null, hold: 0 });
  M.t -= dt;
  let x = 0, y = 0, a = false, b = false;
  if (d.held === i) {
    if (!M.aim) {
      M.hold = HOLD[diff] * (0.6 + S.rnd() * 0.8);
      // ngắm phía xa đối thủ; đôi khi vào vùng 5 điểm
      const targetY = S.rnd() < SMART[diff] ? (o.y > 450 ? 170 + S.rnd() * 120 : 730 - S.rnd() * 120) : 200 + S.rnd() * 500;
      const tx = i ? 40 : WW - 40, dx = Math.abs(tx - p.x);
      let ay = clamp((targetY - p.y) / dx, -1.4, 1.4); if (S.rnd() < 0.3 * SMART[diff]) ay = (o.y > 450 ? -1 : 1) * (0.9 + S.rnd() * 0.4); // dội tường
      M.aim = { x: dir, y: ay, curve: S.rnd() < 0.15 + 0.2 * SMART[diff] };
    }
    M.hold -= dt;
    if (M.hold <= 0) { x = M.aim.x; y = M.aim.y; const n = Math.hypot(x, y); x /= n; y /= n; if (M.aim.curve) b = true; else a = true; M.aim = null; }
  } else {
    M.aim = null;
    const coming = i ? d.vx > 0 : d.vx < 0;
    if (M.t <= 0) {
      M.t = RE[diff];
      if (coming && d.held < 0) { const lx = i ? Math.max(p.x, MID + 140) : Math.min(p.x, MID - 140); M.tx = i ? WW - 230 : 230; M.ty = predictY(S, i ? M.tx : M.tx) + (S.rnd() - 0.5) * ERR[diff] + (d.cv && diff >= 2 ? Math.sign(d.vx * d.cv) * 40 : 0); void lx; }
      else { M.tx = i ? WW - 260 : 260; M.ty = 450 + (o.y - 450) * 0.3; }
    }
    const dx = M.tx - p.x, dy = M.ty - p.y, dd = Math.hypot(dx, dy);
    if (dd > 12) { x = dx / dd * Math.min(1, dd / 60); y = dy / dd * Math.min(1, dd / 60); }
    // lao người khi đĩa sắp bay qua mà không kịp
    if (coming && d.held < 0 && p.cd <= 0 && diff >= 1) { const ty = predictY(S, p.x), tt = (p.x - d.x) / (d.vx || 1); if (tt > 0 && tt < 0.25 && Math.abs(ty - p.y) > 50 && Math.abs(ty - p.y) < 200) { a = true; x = 0; y = Math.sign(ty - p.y); } }
  }
  return { x, y, a, b };
}
