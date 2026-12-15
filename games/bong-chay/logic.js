// Bông Chạy Đường Dài – logic thuần (không vẽ) để kiểm thử được.
export const W = 640, H = 300, GROUND = 250;
export const PX = 96, PW = 24, PH = 24;
export const G = 2300, JUMP = -760, JUMP2 = -640;
export const SPEED0 = 270, SPEED_MAX = 640, ACCEL = 5.5;
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function newRun(seed = 1) {
  return { t: 0, dist: 0, speed: SPEED0, y: GROUND - PH, vy: 0, ground: true, jumps: 0, obs: [], coins: [], items: [], nextAt: 520, coinsGot: 0, shield: false, dead: false, rand: mulberry(seed), seed, hitT: 0, nearMiss: 0, maxJumpsInAir: 0 };
}
// Thời gian bay của một cú nhảy đơn: 2·|JUMP|/G
export const AIR = 2 * -JUMP / G;
function spawn(r) {
  const R = r.rand, x = W + 40;
  const lvl = Math.min(1, r.dist / 30000); // 0 → 1 sau 3 km
  const k = R();
  if (k < 0.42) {
    const w = 22 + Math.floor(R() * (12 + 14 * lvl)), h = 22 + Math.floor(R() * (10 + 10 * lvl));
    r.obs.push({ type: 'rock', x, y: GROUND - h, w, h });
    if (R() < 0.25 + 0.25 * lvl) r.obs.push({ type: 'rock', x: x + w + 4, y: GROUND - 20, w: 20, h: 20 });
  } else if (k < 0.62) {
    const w = 56 + Math.floor(R() * 40 * (0.5 + lvl));
    r.obs.push({ type: 'log', x, y: GROUND - 18, w, h: 18 });
  } else if (k < 0.82 && r.dist > 1500) {
    // ong bay thấp: phải nhảy; ong bay cao: đứng yên/ không nhảy cao
    const high = R() < 0.5;
    r.obs.push({ type: 'bee', x, y: high ? GROUND - PH - 46 : GROUND - 34, by: high ? GROUND - PH - 46 : GROUND - 34, w: 26, h: 20, ph: R() * 6, high });
  } else {
    const w = 24 + Math.floor(R() * 14), h = 30 + Math.floor(R() * 14 * (0.5 + lvl));
    r.obs.push({ type: 'fence', x, y: GROUND - h, w, h });
  }
  // xu: chuỗi vòng cung qua chướng ngại hoặc hàng thẳng
  if (R() < 0.55) {
    const n = 5, arc = R() < 0.6, cx = x + 20;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      r.coins.push({ x: cx - 80 + u * 160, y: arc ? GROUND - 60 - Math.sin(u * Math.PI) * 70 : GROUND - 22 - (r.obs[r.obs.length - 1].type === 'bee' && !r.obs[r.obs.length - 1].high ? 70 : 0), got: false });
    }
  }
  if (!r.shield && r.items.length === 0 && R() < 0.07 && r.dist > 2500) r.items.push({ type: 'shield', x: x + 220, y: GROUND - 110, got: false });
  // khoảng cách tới chướng ngại tiếp: luôn đủ để đáp đất rồi nhảy lại
  const minGap = r.speed * (AIR + 0.18);
  r.nextAt = minGap + R() * r.speed * (1.1 - 0.5 * lvl) + 40;
}
export function jump(r) {
  if (r.dead) return false;
  if (r.ground) { r.vy = JUMP; r.ground = false; r.jumps = 1; return 'jump'; }
  if (r.jumps < 2) { r.vy = JUMP2; r.jumps = 2; return 'jump2'; }
  return false;
}
// Thả nút sớm thì nhảy thấp hơn
export function release(r) { if (r.vy < -300) r.vy = -300; }
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
// Trả về danh sách sự kiện: 'coin', 'shield', 'hit', 'block', 'land'
export function step(r, dt) {
  const ev = [];
  if (r.dead) return ev;
  r.t += dt;
  r.speed = Math.min(SPEED_MAX, r.speed + ACCEL * dt);
  const dx = r.speed * dt;
  r.dist += dx;
  r.hitT = Math.max(0, r.hitT - dt);
  // người chơi
  r.vy += G * dt; r.y += r.vy * dt;
  if (r.y >= GROUND - PH) { if (!r.ground) ev.push('land'); r.y = GROUND - PH; r.vy = 0; r.ground = true; r.jumps = 0; }
  // thế giới cuộn
  r.nextAt -= dx;
  if (r.nextAt <= 0) spawn(r);
  for (const o of r.obs) { o.x -= dx; if (o.type === 'bee') { o.ph += dt * 6; o.y = o.by + Math.sin(o.ph) * 5; o.x -= 30 * dt; } }
  for (const c of r.coins) c.x -= dx;
  for (const it of r.items) it.x -= dx;
  r.obs = r.obs.filter((o) => o.x + o.w > -20);
  r.coins = r.coins.filter((c) => c.x > -20 && !c.got);
  r.items = r.items.filter((i) => i.x > -20 && !i.got);
  // va chạm (hộp nhỏ hơn hình một chút cho dễ chịu)
  const me = { x: PX + 4, y: r.y + 4, w: PW - 8, h: PH - 6 };
  for (const c of r.coins) if (!c.got && Math.abs(c.x - (PX + PW / 2)) < 18 && Math.abs(c.y - (r.y + PH / 2)) < 20) { c.got = true; r.coinsGot++; ev.push('coin'); }
  for (const it of r.items) if (!it.got && Math.abs(it.x - (PX + PW / 2)) < 22 && Math.abs(it.y - (r.y + PH / 2)) < 26) { it.got = true; r.shield = true; ev.push('shield'); }
  for (const o of r.obs) {
    if (o.hit) continue;
    if (overlap(me, o)) {
      o.hit = true;
      if (r.shield || r.hitT > 0) { r.shield = false; r.hitT = 1; ev.push('block'); }
      else { r.dead = true; ev.push('hit'); break; }
    } else if (!o.passed && o.x + o.w < PX) { o.passed = true; }
  }
  return ev;
}
export const meters = (r) => Math.floor(r.dist / 40);
export const score = (r) => meters(r) + r.coinsGot * 5;
