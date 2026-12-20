// Vật lý bi lăn cho Vẽ Đường Bi: bi tròn va chạm đoạn thẳng có độ dày (capsule), nảy, ma sát, cổng dịch chuyển.
export const G = 980, BR = 12;
export function closest(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9; let t = ((px - ax) * dx + (py - ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return [ax + dx * t, ay + dy * t]; }
// segs: [{ax,ay,bx,by,r,e,kind}] ; circles: [{x,y,r,e,kind}]
export function stepBall(b, segs, circles, dt, fans) {
  b.vy += G * dt;
  if (fans) for (const f of fans) if (b.x > f.x && b.x < f.x + f.w && b.y > f.y && b.y < f.y + f.h) { b.vx += f.fx * dt; b.vy += f.fy * dt; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  let hit = null;
  for (const s of segs) {
    const [cx, cy] = closest(b.x, b.y, s.ax, s.ay, s.bx, s.by); let dx = b.x - cx, dy = b.y - cy; const d = Math.hypot(dx, dy), R = b.r + s.r;
    if (d >= R) continue;
    if (s.kind === 'spike') return { kind: 'spike', x: cx, y: cy };
    let nx, ny; if (d < 1e-6) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
    b.x += nx * (R - d); b.y += ny * (R - d);
    // vận tốc của đoạn (bệ di chuyển)
    const svx = s.vx || 0, svy = s.vy || 0, rvx = b.vx - svx, rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const e = s.e ?? 0.25; let tx = rvx - vn * nx, ty = rvy - vn * ny;
      const fr = s.kind === 'ice' ? 0 : 0.4 * dt; tx *= 1 - fr; ty *= 1 - fr;
      let nv = -vn * e; if (s.kind === 'tramp') nv = Math.max(nv, 520);
      b.vx = svx + tx + nx * nv; b.vy = svy + ty + ny * nv;
      if (-vn > 140) hit = { kind: s.kind || 'line', v: -vn };
    }
    b.ground = true;
  }
  for (const c of circles) {
    const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy), R = b.r + c.r; if (d >= R || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d; b.x += nx * (R - d); b.y += ny * (R - d); const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { const e = c.e ?? 1.15; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; const sp = Math.hypot(b.vx, b.vy); if (c.kind === 'bump' && sp < 420) { b.vx *= 420 / sp; b.vy *= 420 / sp; } hit = { kind: c.kind || 'bump', v: -vn, c }; }
  }
  const sp = Math.hypot(b.vx, b.vy); if (sp > 1400) { b.vx *= 1400 / sp; b.vy *= 1400 / sp; }
  return hit;
}
// đoạn thẳng cắt đoạn thẳng (để cắt nét vẽ qua vùng cấm)
export function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
export function polyLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }
// mô phỏng nhanh (dùng cho test): trả về 'win' | 'fail' | 'timeout'
export function portal(b, L, dt) {
  if (!L.p) return false; b.pcd = Math.max(0, (b.pcd || 0) - dt); if (b.pcd > 0) return false;
  for (let k = 0; k < 2; k++) { const a = L.p[k], o = L.p[1 - k]; if (Math.hypot(b.x - a[0], b.y - a[1]) < 18) { b.x = o[0]; b.y = o[1]; b.pcd = 0.6; return true; } }
  return false;
}
export function inCup(b, c) { return b.x > c[0] - c[2] / 2 + 4 && b.x < c[0] + c[2] / 2 - 4 && b.y > c[1] - 44 && b.y < c[1]; }
// mô phỏng nhanh (dùng cho test): trả về 'win' | 'fail' | 'timeout'
export function simulate(level, lines, maxT = 14) {
  let segs = buildSegs(level, lines); const circles = (level.b || []).map(([x, y, r]) => ({ x, y, r, e: 1.15, kind: 'bump' }));
  const balls = level.balls.map(([x, y]) => ({ x, y, vx: 0, vy: 0, r: BR, inCup: 0 }));
  const dt = 1 / 600; let t = 0;
  while (t < maxT) {
    if (level.m) segs = buildSegs(level, lines, t);
    for (const b of balls) { if (b.done) continue; const h = stepBall(b, segs, circles, dt, level.fans); portal(b, level, dt); if (h && h.kind === 'spike') return 'fail'; if (b.y > 640 || b.x < -60 || b.x > 420) return 'fail'; if (inCup(b, level.cup)) { b.inCup += dt; if (b.inCup > 0.5) b.done = true; } else b.inCup = 0; }
    if (balls.every((b) => b.done)) return 'win'; t += dt;
  }
  return 'timeout';
}
export function cupSegs(c) { const [x, y, w] = c, h = 56; return [[x - w / 2, y - h, x - w / 2 + 4, y], [x - w / 2 + 4, y, x + w / 2 - 4, y], [x + w / 2 - 4, y, x + w / 2, y - h]]; }
export function buildSegs(L, lines, t = 0) {
  const out = [];
  for (const w of L.w || []) out.push({ ax: w[0], ay: w[1], bx: w[2], by: w[3], r: 5, e: 0.2, kind: 'wall' });
  for (const w of L.ice || []) out.push({ ax: w[0], ay: w[1], bx: w[2], by: w[3], r: 5, e: 0.1, kind: 'ice' });
  for (const w of L.s || []) out.push({ ax: w[0], ay: w[1], bx: w[2], by: w[3], r: 4, kind: 'spike' });
  for (const w of L.tr || []) out.push({ ax: w[0], ay: w[1], bx: w[2], by: w[3], r: 6, e: 0.9, kind: 'tramp' });
  for (const m of L.m || []) { const k = (Math.sin(t / m[6] * Math.PI * 2) + 1) / 2, ox = m[4] * k, oy = m[5] * k; const dk = Math.cos(t / m[6] * Math.PI * 2) * Math.PI / m[6]; out.push({ ax: m[0] + ox, ay: m[1] + oy, bx: m[2] + ox, by: m[3] + oy, r: 6, e: 0.2, kind: 'move', vx: m[4] * dk, vy: m[5] * dk }); }
  for (const s of cupSegs(L.cup)) out.push({ ax: s[0], ay: s[1], bx: s[2], by: s[3], r: 4, e: 0.15, kind: 'cup' });
  for (const pl of lines) for (let i = 1; i < pl.length; i++) out.push({ ax: pl[i - 1][0], ay: pl[i - 1][1], bx: pl[i][0], by: pl[i][1], r: 3.5, e: 0.25, kind: 'line' });
  return out;
}
