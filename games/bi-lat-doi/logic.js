// Bi Lật Đối Đầu – mô phỏng thuần: bàn bi lật nằm ngang, mỗi đầu một khung thành với 2 cánh lật.
export const WW = 1600, WH = 900, BR = 16, FL = 150, FT = 13;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const D30 = Math.PI / 6;

export const ARENAS = [
  { id: 'classic', vi: 'Cổ Điển', en: 'Classic', need: 0, bump: [[800, 450, 46], [640, 300, 36], [960, 600, 36]], tip: ['3 nấm bật', '3 pop bumpers'] },
  { id: 'spin', vi: 'Con Quay', en: 'Spinner', need: 2, bump: [[800, 200, 34], [800, 700, 34]], spinner: true, tip: ['Thanh quay giữa bàn', 'A spinning bar'] },
  { id: 'portal', vi: 'Cổng Thần Kỳ', en: 'Warp Gates', need: 5, bump: [[640, 450, 36], [960, 450, 36]], portals: [[800, 170], [800, 730]], tip: ['Bi chui cổng ra cổng kia', 'Balls warp between gates'] },
  { id: 'multi', vi: 'Mưa Bi', en: 'Ball Storm', need: 9, bump: [[800, 450, 42], [560, 220, 30], [1040, 680, 30], [560, 680, 30], [1040, 220, 30]], balls: 2, tip: ['2 bi cùng lúc', 'Two balls at once'] },
  { id: 'gates', vi: 'Cổng Chắn', en: 'Sliding Walls', need: 14, bump: [[800, 450, 40]], gates: true, tip: ['Tường trượt che khung thành', 'Walls slide past the goals'] },
  { id: 'hole', vi: 'Hố Xoáy', en: 'Gravity Well', need: 20, bump: [[620, 240, 30], [980, 660, 30]], well: [800, 450], tip: ['Hố hút bẻ cong đường bi', 'A well bends the balls'] }
];
export const POWERS = ['big', 'shield', 'multi', 'fire'];

// hình học: thành bàn + rãnh dẫn mỗi đầu
export const PIV = 245;
function flipperDefs(i) {
  const s = i === 0 ? 1 : -1, x0 = i === 0 ? 0 : WW;
  const A0 = 117 * Math.PI / 180, A1 = 47 * Math.PI / 180;
  // [tâm xoay, góc nghỉ, góc bật] – cánh trên và cánh dưới đối xứng qua trục giữa
  const restU = i === 0 ? A0 : Math.PI - A0, actU = i === 0 ? A1 : Math.PI - A1;
  return [{ px: x0 + s * 150, py: PIV, rest: restU, act: actU }, { px: x0 + s * 150, py: WH - PIV, rest: -restU, act: -actU }];
}
export function walls() {
  const L = [];
  const seg = (x1, y1, x2, y2) => L.push({ x1, y1, x2, y2 });
  seg(40, 40, WW - 40, 40); seg(40, WH - 40, WW - 40, WH - 40);
  for (const i of [0, 1]) {
    const s = i === 0 ? 1 : -1, x0 = i === 0 ? 0 : WW;
    // rãnh dẫn: từ thành trên/dưới chéo xuống tâm cánh lật – sau rãnh là vùng khung thành
    seg(x0 + s * 310, 40, x0 + s * 150, PIV); seg(x0 + s * 310, WH - 40, x0 + s * 150, WH - PIV);
  }
  return L;
}
const WALLS = walls();

// id tất định (online: máy khách mô phỏng lại phải ra y hệt chủ phòng)
function mkBall(x, y, vx, vy) { return { x, y, vx, vy, owner: -1, trail: [], fire: 0, warp: 0, id: Math.round(x * 31 + y * 17 + vx * 3 + vy) }; }
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0];
  const S = { a, t: 0, rnd: rng((match.seed || 9) + match.round * 31), goals: [0, 0], need: match.cfg.opt && match.cfg.opt.goals || 3, balls: [], serveT: 0.6, serveDir: match.round % 2 ? 1 : -1,
    fl: [flipperDefs(0), flipperDefs(1)].map((d) => d.map((f) => ({ ...f, ang: f.rest, w: 0, len: FL, hold: 0 }))),
    pw: [{ big: 0, shield: 0 }, { big: 0, shield: 0 }], tgt: null, tgtT: 4, spin: 0, gateT: 0, result: -1, hits: [0, 0], lastGoal: null, rally: 0, maxRally: 0, items_on: !(match.cfg.opt && match.cfg.opt.items === 0) };
  return S;
}
function serve(S) {
  const n = S.a.balls || 1;
  for (let k = 0; k < n; k++) {
    const ang = (S.rnd() - 0.5) * 0.9 + (k ? Math.PI : 0);
    const dir = S.serveDir * (k ? -1 : 1);
    S.balls.push(mkBall(800, 450 + (k ? 60 : -60) * (n > 1 ? 1 : 0), Math.cos(ang) * 420 * dir, Math.sin(ang) * 420));
  }
}
function closest(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1; let t = ((px - x1) * dx + (py - y1) * dy) / l; t = clamp(t, 0, 1); return { x: x1 + dx * t, y: y1 + dy * t, t }; }
function collideSeg(b, x1, y1, x2, y2, rad, e, sv, fx) {
  const c = closest(b.x, b.y, x1, y1, x2, y2); let nx = b.x - c.x, ny = b.y - c.y; const d = Math.hypot(nx, ny);
  if (d >= BR + rad || d === 0) return false;
  nx /= d; ny /= d; b.x = c.x + nx * (BR + rad); b.y = c.y + ny * (BR + rad);
  const svx = sv ? sv(c.x, c.y).x : 0, svy = sv ? sv(c.x, c.y).y : 0;
  const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (fx && -vn > 250) fx.sound('bounce'); }
  return true;
}
export function tip(f) { return { x: f.px + Math.cos(f.ang) * f.len, y: f.py + Math.sin(f.ang) * f.len }; }

export function step(S, inp, dt, fx) {
  S.t += dt; const A = S.a, live = S.result === -1;
  if (A.spinner) S.spin += dt * 1.7;
  S.gateT += dt;
  for (const pw of S.pw) { pw.big = Math.max(0, pw.big - dt); pw.shield = Math.max(0, pw.shield - dt); }
  // cánh lật
  for (let i = 0; i < 2; i++) {
    const I = inp[i] || {}, keys = [I.a, I.b];
    S.fl[i].forEach((f, k) => {
      f.len = S.pw[i].big > 0 ? FL * 1.3 : FL;
      const on = !!keys[k] && live;
      if (on && !f.on) fx.sound('click');
      f.on = on;
      const tgt = on ? f.act : f.rest, sp = on ? 22 : 13, d = tgt - f.ang, mx = sp * dt;
      const na = Math.abs(d) < mx ? tgt : f.ang + Math.sign(d) * mx;
      f.w = (na - f.ang) / dt; f.ang = na;
    });
  }
  if (live && !S.balls.length) { S.serveT -= dt; if (S.serveT <= 0) { serve(S); fx.sound('whoosh'); } }
  // mục tiêu năng lượng
  if (S.items_on && live) {
    if (!S.tgt) { S.tgtT -= dt; if (S.tgtT <= 0) S.tgt = { x: 520 + S.rnd() * 560, y: 150 + S.rnd() * 600, k: POWERS[Math.floor(S.rnd() * POWERS.length)], t: 0 }; }
    else { S.tgt.t += dt; if (S.tgt.t > 12) { S.tgt = null; S.tgtT = 3; } }
  }
  const SUB = 8, h = dt / SUB;
  for (let s = 0; s < SUB; s++) {
    for (const b of S.balls) {
      if (A.well) { const dx = A.well[0] - b.x, dy = A.well[1] - b.y, d = Math.max(60, Math.hypot(dx, dy)); const g = 2.6e7 / (d * d); b.vx += dx / d * g * h; b.vy += dy / d * g * h; }
      b.x += b.vx * h; b.y += b.vy * h;
      for (const w of WALLS) collideSeg(b, w.x1, w.y1, w.x2, w.y2, 0, 0.8, null, s === 0 ? fx : null);
      for (const q of A.bump) {
        const dx = b.x - q[0], dy = b.y - q[1], d = Math.hypot(dx, dy);
        if (d < BR + q[2]) { const nx = dx / d, ny = dy / d; b.x = q[0] + nx * (BR + q[2]); b.y = q[1] + ny * (BR + q[2]); const vn = b.vx * nx + b.vy * ny; b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; const sp = Math.max(760, Math.hypot(b.vx, b.vy)); const k = sp / Math.hypot(b.vx, b.vy); b.vx *= k; b.vy *= k; q.hit = 0.25; fx.sound('pop'); fx.ring(q[0], q[1], '#fff', q[2] + 30, 0.3, 5); fx.burst(b.x, b.y, ['#fff', '#ffd166'], 6, 300, { size: 4, life: 0.3 }); }
      }
      if (A.spinner) { const c = Math.cos(S.spin), sn = Math.sin(S.spin); collideSeg(b, 800 - c * 170, 450 - sn * 170, 800 + c * 170, 450 + sn * 170, 12, 0.9, (x, y) => ({ x: -(y - 450) * 1.7, y: (x - 800) * 1.7 }), null); }
      if (A.gates) for (const g of gatesPos(S)) collideSeg(b, g.x, g.y1, g.x, g.y2, 12, 0.9, null, null);
      for (let i = 0; i < 2; i++) {
        if (S.pw[i].shield > 0) { const x = i === 0 ? 46 : WW - 46; collideSeg(b, x, 280, x, 620, 8, 1, null, null); }
        for (const f of S.fl[i]) {
          const t = tip(f);
          if (collideSeg(b, f.px, f.py, t.x, t.y, FT, 0.45, (x, y) => ({ x: -(y - f.py) * f.w, y: (x - f.px) * f.w }), null)) {
            if (b.owner !== i || Math.abs(f.w) > 3) { if (Math.abs(f.w) > 3) { fx.sound('hit'); fx.burst(b.x, b.y, ['#fff', i ? '#ff4fa3' : '#3de0ff'], 6, 260, { size: 4, life: 0.3 }); } if (b.owner !== i) { S.rally++; S.maxRally = Math.max(S.maxRally, S.rally); fx.statMax('rally', S.rally); } b.owner = i; S.hits[i]++; }
          }
        }
      }
      if (A.portals && b.warp <= 0) { const [p, q] = A.portals; for (const [u, v] of [[p, q], [q, p]]) if (Math.hypot(b.x - u[0], b.y - u[1]) < 34) { b.x = v[0] + Math.sign(b.vx || 1) * 0; b.y = v[1]; b.warp = 0.6; fx.sound('zap'); fx.ring(v[0], v[1], '#b388ff', 70, 0.4, 6); break; } }
      b.warp = Math.max(0, b.warp - h);
      if (S.tgt && Math.hypot(b.x - S.tgt.x, b.y - S.tgt.y) < BR + 30 && b.owner >= 0) {
        const o = b.owner, k = S.tgt.k; S.tgt = null; S.tgtT = 5 + S.rnd() * 3; fx.sound('power'); fx.ring(b.x, b.y, '#ffd166', 90, 0.5, 8); fx.stat('pw' + o);
        if (k === 'big') S.pw[o].big = 9; else if (k === 'shield') S.pw[o].shield = 6; else if (k === 'multi') S.balls.push(mkBall(800, 450, (o === 0 ? 1 : -1) * 480, (S.rnd() - 0.5) * 300)); else { b.fire = 4; const sp = Math.hypot(b.vx, b.vy); b.vx = (o === 0 ? 1 : -1) * Math.abs(b.vx) / sp * 1300; b.vy = b.vy / sp * 1300; }
        fx.text(800, 120, label(k), '#ffd166', 46);
      }
    }
    // bi va bi
    for (let i = 0; i < S.balls.length; i++) for (let j = i + 1; j < S.balls.length; j++) { const a = S.balls[i], c = S.balls[j]; const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy); if (d < BR * 2 && d > 0) { const nx = dx / d, ny = dy / d, o = BR * 2 - d; a.x -= nx * o / 2; a.y -= ny * o / 2; c.x += nx * o / 2; c.y += ny * o / 2; const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; c.vx -= rv * nx; c.vy -= rv * ny; } } }
  }
  for (let k = S.balls.length - 1; k >= 0; k--) {
    const b = S.balls[k]; if (!b) continue;
    b.vy += (450 - b.y) * 1.1 * dt; // bàn hơi trũng ở giữa: bi luôn trôi về phía các cánh lật
    let sp = Math.hypot(b.vx, b.vy);
    const mx = b.fire > 0 ? 1500 : 1350, mn = 320;
    if (sp > mx) { b.vx *= mx / sp; b.vy *= mx / sp; } else if (sp < mn && sp > 0) { b.vx *= mn / sp; b.vy *= mn / sp; }
    sp = Math.hypot(b.vx, b.vy);
    if (Math.abs(b.vx) < 220) b.vx = Math.sign(b.vx || 1) * 220; // không kẹt dọc
    b.fire = Math.max(0, b.fire - dt);
    b.trail.push(b.x, b.y); if (b.trail.length > 24) b.trail.splice(0, 2);
    if (b.x < 20 || b.x > WW - 20) {
      const scorer = b.x < 20 ? 1 : 0;
      S.balls.splice(k, 1);
      if (live) {
        S.goals[scorer]++; S.lastGoal = { i: scorer, t: S.t }; S.rally = 0;
        fx.sound('big'); fx.shake(18); fx.flash(scorer ? '#ff4fa3' : '#3de0ff', 0.3); fx.vib(60);
        fx.burst(b.x < 20 ? 30 : WW - 30, b.y, [scorer ? '#ff4fa3' : '#3de0ff', '#fff'], 30, 600, { size: 6, life: 0.7 });
        fx.text(scorer ? WW * 0.25 : WW * 0.75, 450, 'GOAL!', scorer ? '#ff4fa3' : '#3de0ff', 70);
        fx.stat('goals' + scorer);
        if (S.goals[scorer] >= S.need) { S.result = scorer; S.balls.length = 0; }
        else if (!S.balls.length) { S.serveT = 1.1; S.serveDir = scorer === 0 ? 1 : -1; }
      }
    }
  }
}
let LANG = 'vi'; export function setLang(l) { LANG = l; }
function label(k) { const L = { big: ['Cánh lật khổng lồ!', 'Giant flippers!'], shield: ['Khiên khung thành!', 'Goal shield!'], multi: ['Thêm bi!', 'Multiball!'], fire: ['Bi lửa!', 'Fireball!'] }[k]; return LANG === 'en' ? L[1] : L[0]; }
export function gatesPos(S) { const y = 450 + Math.sin(S.gateT * 1.1) * 260; return [{ x: 420, y1: y - 90, y2: y + 90 }, { x: WW - 420, y1: 900 - y - 90, y2: 900 - y + 90 }]; }
export function result(S) { return S.result; }

// AI: bật cánh khi bi tới gần cánh và đang lao về khung thành mình
const LAG = [0.16, 0.09, 0.05, 0.02], MISS = [0.3, 0.14, 0.06, 0.015];
export function ai(S, i, diff, dt) {
  const m = S.aim || (S.aim = [{ hold: [0, 0], plan: [0, 0], seen: {} }, { hold: [0, 0], plan: [0, 0], seen: {} }]); const M = m[i];
  const out = [false, false];
  for (let k = 0; k < 2; k++) {
    const f = S.fl[i][k];
    if (M.hold[k] > 0) { M.hold[k] -= dt; out[k] = true; continue; }
    if (M.plan[k] > 0) { M.plan[k] -= dt; if (M.plan[k] <= 0) { M.hold[k] = 0.22; out[k] = true; } continue; }
    for (const b of S.balls) {
      const toward = i === 0 ? b.vx < 0 : b.vx > 0;
      if (!toward) continue;
      // dự đoán vị trí sau một khoảng nhìn trước
      const look = LAG[diff] + 0.05;
      const px = b.x + b.vx * look, py = b.y + b.vy * look, t = tip(f);
      const c = closest(px, py, f.px, f.py, t.x, t.y), d = Math.hypot(px - c.x, py - c.y);
      if (d < BR + FT + 22) {
        if (S.rnd() < MISS[diff] * (M.seen[b.id] ? 0 : 1)) { M.seen[b.id] = 1; continue; }
        // mức khó cao: chờ bi tới phần đầu cánh để đánh xa hơn
        M.plan[k] = diff >= 2 && c.t < 0.4 ? 0.03 : 0.001; M.seen[b.id] = 0;
      }
    }
  }
  return { a: out[0], b: out[1] };
}
