// Chiến Hồn 3D – lõi trận đấu 2,5D. Không DOM, không Three.js, chạy được trong Node.
// Dùng lại nguyên lõi 2D (../chien-hon/logic.js: vật lý, hitbox, combo, đỡ, AI, chiêu) và thêm chiều sâu z:
//   · trục đấu: đường thẳng nối hai võ sĩ, xoay tự do trên sàn tròn. Lõi cũ vẫn tính theo x dọc trục, y lên/xuống.
//   · né ngang (sidestep): rời khỏi trục theo z. Đòn thẳng trượt, đòn quét ngang vẫn trúng.
//   · sau khi né, trục xoay để đi qua hai người – vị trí trong thế giới không đổi, chỉ đổi hệ toạ độ.
// Đơn vị: px của bản cũ. 100 px = 1 đơn vị Three.js (xem PX trong render3d/).
import { Battle, fighter, canAct, rng } from '../../chien-hon/logic.js';
import { SKILL } from '../../chien-hon/data.js';

export { fighter, rng };
export const RING = 900;        // bán kính sàn đấu
export const SIDE_T = 0.27;     // thời gian né ngang
export const BODY_Z = 20;       // nửa bề dày thân theo chiều sâu
const MIN_HALF = 450;           // nửa chiều dài trục tối thiểu khi hai người đứng sát mép sàn
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Nửa bề rộng (theo z) của vùng đánh. Đòn thẳng hẹp → né ngang được; đòn quét rộng → bắt được người né.
const WIDE_ID = new Set(['rhKick', 'spinKick', 'lowKick', 'backFist', 'reap', 'lowSlash', 'iai', 'slam']);
const POSE_HALF = { thrust: 30, punch: 30, punch2: 32, kick: 32, smash: 44, uppercut: 40, bite: 40, dive: 60, slashDown: 78, slashUp: 78, airSlash: 78, lash: 48, spin: 230, sweep: 230 };
export function moveHalf(m) { return WIDE_ID.has(m.id) ? 230 : POSE_HALF[m.pose] || 50; }
export const tracksSide = (m) => moveHalf(m) > 100;
// Thể lực (kiểu Souls): mọi hành động đều tốn lực. Còn > 0 là còn ra đòn được; xuống ≤ 0 thì HỤT HƠI – không đánh, không né tới khi hồi đủ TIRED_OK.
export const ST = { max: 100, regen: 34, wait: 0.55, low: 28, tiredOk: 34, dodge: 25, side: 19, roll: 10, jump: 7, step: 6, light: 13, kick: 14, heavy: 28, special: 22, block: [7, 20], evade: 24, parry: 26, dmgTired: 1.15 };
export function moveCost(f, m) { if (m.nohit || m.id === 'plungeRec') return 0; return (m.btn === 'hvy' ? (m.btn && m.id !== f.w.heavy ? ST.special : ST.heavy) : m.leg ? ST.kick : ST.light) * (1 + (f.w.wt || 0) * 0.18); }
const NARROW_SK = { line: 44, strike: 0 }; // strike: theo bề rộng riêng của chiêu

export class Arena extends Battle {
  constructor(o = {}) {
    super({ ...o, W: RING, plats: [], hz: null });
    this.ax = { x: 0, z: 0, yaw: 0 }; this.turns = 0; this.pend = 0; this.sides = 0;
  }
  add(f) { f.z = 0; f.side = 0; f.sideCd = 0; f.sideBuf = 0; f.sideD = 1; f.in.side = 0; f.xoff = 0; f.st3 = ST.max; f.stWait = 0; f.tired = false; f._mv3 = null; f._st3 = f.st; f._blk3 = 0; f._par3 = 0; f._jmp3 = 0; f.tiredN = 0; return super.add(f); }

  // ---- thể lực ----
  spend(f, n) {
    if (!n || f.fx.rage > 0 && (n *= 0.5) < 0) return; f.st3 -= n; f.stWait = ST.wait;
    if (f.st3 <= 0 && !f.tired) { f.st3 = Math.max(f.st3, -12); f.tired = true; f.tiredN++; f.defMul *= ST.dmgTired; this.emit({ k: 'tired', f: f.id, x: f.x, y: f.y - 150 }); this.emit({ k: 'text', s: 'HỤT HƠI!', en: 'WINDED!', x: f.x, y: f.y - 190, c: '#e8c98a' }); }
  }
  refund(f, n) { f.st3 = Math.min(ST.max, f.st3 + n); f.stWait = 0; }
  // Chạy sau khi máy nghĩ, trước khi lõi 2D đọc phím: hết hơi thì bỏ lệnh; máy cấp cao biết giữ sức
  pre(f, dt) {
    const i = f.in, B = f.buf; void dt;
    if (f.ctrl === 'ai' && !f.beast && !f.dead) { const T = this.nearestEnemy(f), open = T && (T.st === 'hit' || T.tired || (T.st === 'atk' && T.mv && T.t > T.mv.a1)), keep = f.lv >= 6 ? ST.low : f.lv >= 4 ? 16 : 0;
      if (f.tired || (f.st3 < keep && !open)) { i.atk = i.kick = i.hvy = false; if (T && f.lv >= 4 && !i.block && Math.abs(T.x - f.x) < 230 && f.ground) i.mx = -Math.sign(T.x - f.x) || 1; } }
    if (!f.tired) return;
    if (i.atk || i.kick || i.hvy || i.dodge || i.side) f.gasp = 0.25; // giao diện: nháy thanh thể lực
    i.atk = i.kick = i.hvy = i.dodge = false; i.step = 0; i.side = 0; f.sideBuf = 0; B.atk = B.kick = B.hvy = B.step = 0; if (f.st !== 'down') B.dodge = 0;
  }
  stamina(f, dt) {
    if (f.beast) return; if (f.gasp > 0) f.gasp -= dt;
    if (f.mv !== f._mv3) { if (f.mv && f.st === 'atk') this.spend(f, moveCost(f, f.mv)); f._mv3 = f.mv; }
    if (f.st !== f._st3) { if (f.st === 'dodge') this.spend(f, f.side ? ST.side : f.wakeRoll ? ST.roll : ST.dodge); else if (f.st === 'air' && f.vy < -200) this.spend(f, ST.jump); f._st3 = f.st; }
    if ((f.steps || 0) !== f._jmp3) { f._jmp3 = f.steps || 0; this.spend(f, ST.step); }
    if ((f.blkN || 0) !== f._blk3) { f._blk3 = f.blkN || 0; this.spend(f, ST.block[0] + ST.block[1] * (f.blkForce || 0.2)); }
    if ((f.parries || 0) !== f._par3) { f._par3 = f.parries || 0; this.refund(f, ST.parry); }
    if (f.stWait > 0) f.stWait -= dt; else if (f.st3 < ST.max && !f.dead) f.st3 = Math.min(ST.max, f.st3 + ST.regen * dt * (f.st === 'block' ? 0.4 : f.st === 'atk' ? 0.5 : 1) * (1 - (f.w.wt || 0) * 0.08));
    if (f.tired && f.st3 >= ST.tiredOk) { f.tired = false; f.defMul /= ST.dmgTired; }
  }
  // toạ độ thế giới (px) của điểm (x dọc trục, z ngang trục)
  world(x, z, out) { const a = this.ax, c = Math.cos(a.yaw), s = Math.sin(a.yaw); out.x = a.x + x * c + z * s; out.z = a.z - x * s + z * c; return out; }
  local(X, Z, out) { const a = this.ax, c = Math.cos(a.yaw), s = Math.sin(a.yaw), dx = X - a.x, dz = Z - a.z; out.x = dx * c - dz * s; out.z = dx * s + dz * c; return out; }

  // ---- cổng chiều sâu, lõi 2D gọi ở ba chỗ: đòn cận chiến, đạn, chiêu diện rộng ----
  zGate(f, o, m) {
    const dz = Math.abs((o.z || 0) - (f.z || 0)); if (dz <= moveHalf(m) + BODY_Z) return true;
    if (o.side && m.evaded !== o.id) { m.evaded = o.id; this.evade(o); }
    return false;
  }
  zProj(p, e) {
    const pz = p.anchor && p.owner ? p.owner.z || 0 : p.z || 0, half = (p.w && p.len !== undefined ? p.w / 2 : p.r || 12) + BODY_Z;
    if (Math.abs((e.z || 0) - pz) <= half) return true;
    if (e.side && p.evaded !== e.id) { p.evaded = e.id; this.evade(e); }
    return false;
  }
  zHit(a, d, o) {
    if (!a || o.melee || o.proj || !o.sk || !d.z) return true;
    const S = SKILL[o.sk], n = S && NARROW_SK[S.t]; if (n === undefined) return true;
    const half = (n || ((S.p && S.p.w) || 90) / 2) + BODY_Z; if (Math.abs(d.z - (a.z || 0)) <= half) return true;
    if (d.side) this.evade(d); return false;
  }
  evade(f) {
    f.evades = (f.evades || 0) + 1; f.en = Math.min(100, f.en + 10); f.dodgeCd = Math.min(f.dodgeCd, 0.05); f.sideCd = 0; this.refund(f, ST.evade);
    this.emit({ k: 'evade', f: f.id, x: f.x, y: f.y - 70 });
    this.emit({ k: 'text', s: 'LÁCH NGƯỜI!', en: 'SIDESTEP!', x: f.x, y: f.y - 190, c: '#bfe8d8' });
  }

  step(dt) {
    if (!(this.hitstop > 0)) {
      const d = this.slow > 0 ? dt * 0.3 : dt;
      for (const f of this.f) { if (f.ctrl === 'ai' && !f.dead) this.aiSide(f, d); this.sideStep(f, d); }
      for (const p of this.p) { if (p.anchor) p.z = p.owner.z || 0; else if (p.vz) p.z = (p.z || 0) + p.vz * d; }
    }
    const n = this.p.length; super.step(dt);
    // đạn mới sinh trong bước này xuất phát từ chỗ người bắn
    if (this.p.length > n) for (const p of this.p) if (p.z === undefined) p.z = (p.owner && p.owner.z) || 0;
    for (const p of this.p) if (p.z === undefined) p.z = (p.owner && p.owner.z) || 0;
    // chiêu áp sát (Vô Ảnh Trảm, Thuấn Bộ…): người tung chiêu theo cả chiều sâu của mục tiêu
    for (const f of this.f) { const S = f.skillId && (f.st === 'chan' || f.st === 'cast') ? SKILL[f.skillId] : null; if (S && (S.t === 'omni' || S.t === 'blink' || S.t === 'swap')) { const T = this.nearestEnemy(f); if (T) f.z += (T.z - f.z) * Math.min(1, dt * 30); } }
    if (!(this.hitstop > 0)) for (const f of this.f) this.stamina(f, this.slow > 0 ? dt * 0.3 : dt);
    this.align(dt);
  }

  sideStep(f, dt) {
    if (f.sideCd > 0) f.sideCd -= dt;
    if (f.in.side) { f.sideBuf = f.ctrl === 'ai' ? 0.06 : 0.16; f.sideD = f.in.side < 0 ? -1 : 1; f.in.side = 0; } else if (f.sideBuf > 0) f.sideBuf -= dt;
    if (f.side) {
      if (f.st !== 'dodge' || f.dead) { f.side = 0; f.sideT = 0; return; }
      const u0 = clamp(f.sideT / SIDE_T, 0, 1); f.sideT += dt; const u1 = clamp(f.sideT / SIDE_T, 0, 1), E = (u) => 1 - (1 - u) * (1 - u);
      f.z += f.side * f.sideL * (E(u1) - E(u0)); f.vx *= Math.pow(0.02, dt);
      return;
    }
    if (f.sideBuf > 0 && !f.tired && f.sideCd <= 0 && f.ground && !f.dead && !f.beast && !(f.fx.root > 0) && f.st !== 'dodge' && canAct(f)) {
      const T = this.nearestEnemy(f), dist = T ? Math.abs(T.x - f.x) : 300;
      f.sideBuf = 0; f.st = 'dodge'; f.t = 0; f.mv = null; f.inv = 0; f.wakeRoll = 0; f.crouch = false; f.dodgeDir = -f.face; f.vx *= 0.25;
      f.side = f.sideD; f.sideT = 0; f.sideL = clamp(62 + dist * 0.16, 74, 118) * (1 - (f.w.wt || 0) * 0.12); f.sideCd = 0.42 + (f.w.wt || 0) * 0.12;
      f.sideN = (f.sideN || 0) + 1; this.sides++;
      this.emit({ k: 'side', f: f.id, x: f.x, y: f.y, d: f.side }); this.emit({ k: 'sfx', s: 'dash' });
    }
  }

  // Máy cũng biết lách: đọc đòn thẳng đang lao tới hoặc đạn bay tới. Cấp càng cao đọc càng tốt; mỗi đòn chỉ cân nhắc một lần.
  aiSide(f) {
    if (f.beast || f.sideCd > 0 || !f.ground || f.st === 'dodge') return;
    const k = clamp((f.lv - 2) * 0.055, 0, 0.4); if (!k) return;
    const T = this.nearestEnemy(f); if (!T) return; const dx = T.x - f.x, dist = Math.abs(dx);
    if (T.st === 'atk' && T.mv && !tracksSide(T.mv) && !T.mv.nohit && T.mv !== f._sideSaw && T.t > 0.05 && T.t < T.mv.a0 * 0.7 && dist < (T.w.reach || 80) * T.sc + 90 && T.face === -Math.sign(dx)) {
      f._sideSaw = T.mv; if (canAct(f) && this.rand() < k * (moveHalf(T.mv) < 46 ? 1 : 0.35)) f.in.side = this.freeSide(f);
      return;
    }
    for (const p of this.p) if (p.team !== f.team && !p.anchor && !p.sideSaw && (p.r || 0) < 60 && p.vx && (f.x - p.x) * p.vx > 0 && Math.abs(f.x - p.x) < Math.abs(p.vx) * 0.24) {
      p.sideSaw = 1; if (canAct(f) && this.rand() < k * 1.2) { f.in.side = this.freeSide(f); return; }
    }
  }
  // né về phía còn nhiều sàn hơn
  freeSide(f) { const p = this.world(f.x, 60, {}), q = this.world(f.x, -60, {}); const a = Math.hypot(p.x, p.z), b = Math.hypot(q.x, q.z); return Math.abs(a - b) < 30 ? (this.rand() < 0.5 ? 1 : -1) : a < b ? 1 : -1; }

  // Xoay trục đấu đi qua hai võ sĩ chính khi có người lệch trục
  align(dt) {
    const M = this.f.filter((f) => f.main && !f.gone); if (M.length < 2) return; const [a, b] = M;
    if (Math.abs(a.z) < 0.01 && Math.abs(b.z) < 0.01) { this.pend = 0; return; }
    if (a.side || b.side) return;
    const lying = (f) => f.dead || f.st === 'down' || (f.st === 'hit' && f.air && !f.ground);
    if (lying(a) || lying(b)) return;
    // chiêu đang giáng xuống một điểm đã định trên trục: chờ (tối đa 0,6 s) rồi mới xoay
    this.pend += dt; if ((this.later.length || this.marks.length) && this.pend < 0.6) return;
    this.pend = 0; this.turnTo(a, b);
  }
  turnTo(a, b) {
    const L = a.x <= b.x ? a : b, R = L === a ? b : a, pl = this.world(L.x, L.z, {}), pr = this.world(R.x, R.z, {}), dx = pr.x - pl.x, dz = pr.z - pl.z, d = Math.hypot(dx, dz), old = this.ax;
    const yaw = d > 12 ? Math.atan2(-dz, dx) : old.yaw, c = Math.cos(yaw), s = Math.sin(yaw);
    // gốc trục = chân đường vuông góc hạ từ tâm sàn → giới hạn hai đầu trục đối xứng ±W
    const t = pl.x * c - pl.z * s, ox = pl.x - t * c, oz = pl.z + t * s, h2 = ox * ox + oz * oz;
    const co = Math.cos(old.yaw), so = Math.sin(old.yaw), next = { x: ox, z: oz, yaw };
    const map = (e, vel) => { const w = this.world(e.x, e.z || 0, {}), px = w.x - ox, pz = w.z - oz, x = px * c - pz * s, z = px * s + pz * c;
      if (vel) { const vz = e.vz || 0, wx = e.vx * co + vz * so, wz = -e.vx * so + vz * co; e.vx = wx * c - wz * s; e.vz = wx * s + wz * c; } if (e.xoff !== undefined) e.xoff += e.x - x; e.x = x; e.z = z; };
    for (const f of this.f) { map(f); if (f === a || f === b) f.z = 0; }
    for (const p of this.p) if (!p.anchor) map(p, true);
    for (const m of this.marks) map(m); for (const w of this.walls) map(w);
    this.ax = next; this.W = Math.max(MIN_HALF, Math.sqrt(Math.max(0, RING * RING - h2))); this.turns++;
    let dy = yaw - old.yaw; dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2)); this.emit({ k: 'axis', d: dy });
  }
}

// AI đấu AI trên sàn 3D – dùng cho kiểm thử và cân bằng
export function simulate3(o) {
  const b = new Arena({ map: 'temple', rand: rng(o.seed || 1) });
  const A = b.add(fighter({ id: 'A', team: 0, x: -220, face: 1, w: o.wa, s: o.sa || [], lv: o.la || 5, dmgMul: o.da, hp: o.ha })), B = b.add(fighter({ id: 'B', team: 1, x: 220, face: -1, w: o.wb, s: o.sb || [], lv: o.lb || 5, dmgMul: o.db, hp: o.hb }));
  const lim = o.limit || 120; let t = 0, h = 0;
  while (!b.over && t < lim) { b.step(1 / 120); t += 1 / 120; if (o.each) o.each(b); b.ev.length = 0;
    for (const f of b.f) { if (!Number.isFinite(f.x + f.y + f.z + f.hp + f.vx)) throw new Error('NaN ' + f.st); h = (Math.imul(h, 31) + Math.round(f.x * 64) + Math.round(f.z * 64) * 7 + Math.round(f.hp)) | 0; } }
  return { winner: b.winner, t, A, B, b, hash: h };
}
