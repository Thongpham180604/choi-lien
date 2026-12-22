// Rồng Con Đớp Ngọc – mô phỏng thuần: 4 rồng con ở 4 cạnh hồ, trượt dọc bờ và vươn cổ đớp ngọc lăn trong hồ.
export const WS = 1000, C = 500, POND = 410, NR = 4, REACH = 250, HEADR = 50, PEARL = 17;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// hướng nhìn vào hồ của từng rồng: 0 dưới, 1 trên, 2 trái, 3 phải
export const SIDES = [{ nx: 0, ny: -1, ax: 1, ay: 0, bx: C, by: WS - 40 }, { nx: 0, ny: 1, ax: 1, ay: 0, bx: C, by: 40 }, { nx: 1, ny: 0, ax: 0, ay: 1, bx: 40, by: C }, { nx: -1, ny: 0, ax: 0, ay: 1, bx: WS - 40, by: C }];
export const ARENAS = [
  { id: 'lotus', vi: 'Ao Sen', en: 'Lotus Pond', need: 0, n: 36, tip: ['Ao sen yên bình', 'A calm lotus pond'] },
  { id: 'rocks', vi: 'Đá Nảy', en: 'Bumper Rocks', need: 2, n: 40, rocks: [[500, 360, 46], [380, 580, 40], [620, 580, 40]], tip: ['Ngọc nảy khỏi tảng đá', 'Pearls bounce off rocks'] },
  { id: 'swirl', vi: 'Xoáy Nước', en: 'Whirlpool', need: 5, n: 42, swirl: 1, tip: ['Nước xoáy cuốn ngọc', 'The whirlpool spins pearls'] },
  { id: 'ice', vi: 'Hồ Băng', en: 'Frozen Lake', need: 9, n: 42, ice: true, tip: ['Ngọc trượt rất nhanh', 'Pearls glide fast'] },
  { id: 'night', vi: 'Đêm Đom Đóm', en: 'Firefly Night', need: 14, n: 44, night: true, gold: 0.22, tip: ['Nhiều ngọc vàng', 'Lots of golden pearls'] },
  { id: 'storm', vi: 'Mưa Ngọc', en: 'Pearl Storm', need: 20, n: 56, storm: true, tip: ['Ngọc bay vào từ mọi phía', 'Pearls fly in from all sides'] }
];
export const KINDS = { n: 1, gold: 3, rainbow: 5, urchin: -2 };

export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0], rnd = rng((match.seed || 13) + match.round * 61);
  return { a, t: 0, rnd, left: a.n, spawnT: 0.6, opening: 4, pearls: [], score: [0, 0, 0, 0], eaten: [0, 0, 0, 0],
    d: [0, 1, 2, 3].map((i) => ({ i, pos: 0, v: 0, ext: 0, ph: 0, cd: 0, stun: 0, chomp: 0, combo: 0, lastEat: -9 })), result: -1, time: 45, freeze: 0 };
}
export function headPos(S, i) { const s = SIDES[i], d = S.d[i]; const bx = s.bx + s.ax * d.pos, by = s.by + s.ay * d.pos; const L = 60 + d.ext * REACH; return { x: bx + s.nx * L, y: by + s.ny * L, bx, by }; }
function spawn(S, fx) {
  const a = S.a, r = S.rnd();
  let k = 'n'; const g = a.gold || 0.12;
  if (r < 0.06) k = 'rainbow'; else if (r < 0.06 + g) k = 'gold'; else if (r < 0.06 + g + 0.1) k = 'urchin';
  let x = C, y = C, ang = S.rnd() * Math.PI * 2, sp = 220 + S.rnd() * 160;
  if (a.storm) { const e = S.rnd() * Math.PI * 2; x = C + Math.cos(e) * (POND - 30); y = C + Math.sin(e) * (POND - 30); ang = e + Math.PI + (S.rnd() - 0.5) * 1.2; sp = 300 + S.rnd() * 200; }
  S.pearls.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, k, t: 0, id: S.rnd() });
  fx.sound('pop');
}
export function step(S, inp, dt, fx) {
  S.t += dt; const a = S.a, live = S.result === -1;
  if (live) S.time = Math.max(0, S.time - dt);
  // thả ngọc từ đài phun giữa hồ
  if (live && S.left > 0) { S.spawnT -= dt; if (S.spawnT <= 0) { const burst = S.rnd() < 0.25 ? 3 : 1; for (let k = 0; k < burst && S.left > 0; k++) { spawn(S, fx); S.left--; } S.spawnT = S.opening > 0 ? (S.opening--, 0.12) : a.storm ? 0.38 : 0.5 + S.rnd() * 0.3; } }
  // rồng
  for (const d of S.d) {
    const I = inp[d.i] || {}, s = SIDES[d.i];
    d.cd = Math.max(0, d.cd - dt); d.stun = Math.max(0, d.stun - dt); d.chomp = Math.max(0, d.chomp - dt * 4);
    let move = (I.x || 0) * s.ax + (I.y || 0) * s.ay;
    if (I.tx != null) { const want = (s.ax ? I.tx - C : I.ty - C); move = clamp((want - d.pos) / 60, -1, 1); }
    if (d.stun > 0 || !live) move = 0;
    d.v += (move * 620 - d.v) * Math.min(1, 14 * dt); d.pos = clamp(d.pos + d.v * dt, -240, 240);
    // vươn cổ: 0 → lên (0.14s) → giữ (0.1s) → rút (0.22s)
    if (I.ap && d.ph === 0 && d.cd <= 0 && d.stun <= 0 && live) { d.ph = 1; fx.sound('whoosh'); }
    if (d.ph === 1) { d.ext += dt / 0.13; if (d.ext >= 1) { d.ext = 1; d.ph = 2; d.hold = 0.1; d.chomp = 1; fx.sound('hit'); } }
    else if (d.ph === 2) { d.hold -= dt; if (d.hold <= 0) d.ph = 3; }
    else if (d.ph === 3) { d.ext -= dt / 0.22; if (d.ext <= 0) { d.ext = 0; d.ph = 0; d.cd = 0.06; } }
    if (d.ph >= 1 && d.ph <= 2) {
      const h = headPos(S, d.i);
      for (let k = S.pearls.length - 1; k >= 0; k--) {
        const p = S.pearls[k];
        if (Math.hypot(p.x - h.x, p.y - h.y) < HEADR + PEARL) {
          S.pearls.splice(k, 1);
          const v = KINDS[p.k]; S.score[d.i] = Math.max(0, S.score[d.i] + v); S.eaten[d.i]++;
          if (p.k === 'urchin') { d.stun = 1.4; d.ph = 3; fx.sound('bad'); fx.text(h.x, h.y, '-2', '#c79bff', 34); fx.burst(h.x, h.y, ['#c79bff', '#fff'], 12, 260, { size: 5 }); fx.stat('urchin' + d.i); }
          else {
            if (S.t - d.lastEat < 1.2) d.combo++; else d.combo = 1; d.lastEat = S.t;
            fx.sound(p.k === 'n' ? 'coin' : 'power'); fx.text(h.x, h.y - 20, '+' + v, p.k === 'gold' ? '#ffd166' : p.k === 'rainbow' ? '#ff9ad5' : '#fff', p.k === 'n' ? 28 : 38);
            fx.burst(p.x, p.y, p.k === 'gold' ? ['#ffd166', '#fff'] : p.k === 'rainbow' ? ['#ff6b9a', '#ffd166', '#7cf2c8', '#8ab4ff'] : ['#ffffff', '#cfe8ff'], 10, 240, { size: 5, life: 0.5 });
            fx.stat('eat' + d.i); if (p.k === 'rainbow') fx.stat('rainbow' + d.i); fx.statMax('combo' + d.i, d.combo);
          }
        }
      }
    }
  }
  // ngọc
  const fr = a.ice ? 0.05 : 0.35;
  for (const p of S.pearls) {
    p.t += dt;
    if (a.swirl) { const dx = p.x - C, dy = p.y - C, r = Math.hypot(dx, dy) || 1; p.vx += (-dy / r * 260 - dx / r * 40) * dt; p.vy += (dx / r * 260 - dy / r * 40) * dt; }
    p.vx *= Math.exp(-fr * dt); p.vy *= Math.exp(-fr * dt);
    const sp = Math.hypot(p.vx, p.vy); if (sp < 120) { const k = 120 / (sp || 1); p.vx = sp ? p.vx * k : 120; p.vy *= k; }
    if (sp > 700) { p.vx *= 700 / sp; p.vy *= 700 / sp; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const dx = p.x - C, dy = p.y - C, r = Math.hypot(dx, dy);
    if (r > POND - PEARL) { const nx = dx / r, ny = dy / r; p.x = C + nx * (POND - PEARL); p.y = C + ny * (POND - PEARL); const vn = p.vx * nx + p.vy * ny; if (vn > 0) { p.vx -= 2 * vn * nx; p.vy -= 2 * vn * ny; } }
    if (a.rocks) for (const [rx, ry, rr] of a.rocks) { const ex = p.x - rx, ey = p.y - ry, e = Math.hypot(ex, ey); if (e < rr + PEARL) { const nx = ex / e, ny = ey / e; p.x = rx + nx * (rr + PEARL); p.y = ry + ny * (rr + PEARL); const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 2 * vn * nx * 1.1; p.vy -= 2 * vn * ny * 1.1; } } }
  }
  // ngọc va nhau
  const P = S.pearls;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const p = P[i], q = P[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d < PEARL * 2 && d > 0) { const nx = dx / d, ny = dy / d, o = (PEARL * 2 - d) / 2; p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o; const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; if (rv < 0) { p.vx += rv * nx; p.vy += rv * ny; q.vx -= rv * nx; q.vy -= rv * ny; } } }
  // hết ngọc / hết giờ
  if (live && ((S.left === 0 && !S.pearls.some((p) => p.k !== 'urchin')) || S.time <= 0)) {
    const mx = Math.max(...S.score), w = S.score.map((v, i) => (v === mx ? i : -1)).filter((i) => i >= 0);
    S.result = w.length === 1 ? w[0] : 4; // 4 = hoà
    fx.sound('score');
  }
}
export function result(S) { return S.result === 4 ? 9 : S.result; }

// AI: chọn viên ngọc giá trị nhất sẽ đi vào tầm, trượt tới, đớp đúng lúc
const RE = [0.32, 0.2, 0.12, 0.06], LAG = [0.1, 0.06, 0.03, 0.01], AVOID = [0.4, 0.75, 0.95, 1];
export function ai(S, i, diff, dt) {
  const d = S.d[i], s = SIDES[i], M = d.mem || (d.mem = { t: 0, tgt: null, want: 0 });
  M.t -= dt;
  if (M.t <= 0) {
    M.t = RE[diff] * (0.7 + S.rnd() * 0.6);
    let best = null, bv = -1e9;
    for (const p of S.pearls) {
      if (p.k === 'urchin' && S.rnd() < AVOID[diff]) continue;
      // vị trí sau 0.25s
      const fx = p.x + p.vx * 0.25, fy = p.y + p.vy * 0.25;
      const along = (fx - C) * s.ax + (fy - C) * s.ay, depth = (fx - s.bx) * s.nx + (fy - s.by) * s.ny;
      if (depth < 40 || depth > 60 + REACH + 20 || Math.abs(along) > 260) continue;
      const v = KINDS[p.k] * 40 - Math.abs(along - d.pos) * 0.3 - depth * 0.1;
      if (v > bv) { bv = v; best = p; }
    }
    M.tgt = best;
  }
  let x = 0, y = 0, a = false;
  const p = M.tgt && S.pearls.includes(M.tgt) ? M.tgt : null;
  if (p) {
    const along = (p.x - C) * s.ax + (p.y - C) * s.ay;
    const m = clamp((along - d.pos) / 50, -1, 1); x = m * s.ax; y = m * s.ay;
    // dự đoán chỗ đầu rồng sẽ chạm tới sau ~0.13s
    const lead = 0.13 + LAG[diff];
    const px = p.x + p.vx * lead, py = p.y + p.vy * lead, bx = s.bx + s.ax * d.pos, by = s.by + s.ay * d.pos;
    const along2 = (px - bx) * s.ax + (py - by) * s.ay, depth = (px - bx) * s.nx + (py - by) * s.ny;
    if (Math.abs(along2) < HEADR * 0.9 && depth > 60 && depth < 60 + REACH + HEADR * 0.5 && d.ph === 0) a = true;
  } else { const m = clamp(-d.pos / 80, -1, 1); x = m * s.ax; y = m * s.ay; }
  return { x, y, a };
}
