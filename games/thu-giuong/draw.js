// Bed War – dựng cảnh: nhân vật khối, vật phẩm, giường, đạn, hạt, tay cầm góc nhìn thứ nhất
import { buildCharacter, buildSprite, buildBlock, buildCrack, buildBed, buildGem, buildUnit, buildShadow, buildOutline, buildItem, buildAccessory, buildCape, Vox, PX } from './models.js';
import { paintSkin, SKINS, NO_BLINK, skinMask, SKIN_UV } from './atlas.js';
import { ITEMS, BLOCKS, B, TEAMS, woolOf } from './data.js';
import { m4, trs, mul, persp, ident, clamp } from './math.js';

const P = PX;
export class Scene {
  constructor(r, atlasCanvas) {
    this.r = r; this.atlasTex = r.atlas;
    const ch = buildCharacter(); this.ch = {}; for (const k in ch) this.ch[k] = r.mesh(ch[k]);
    this.spr = new Map(); this.blk = new Map();
    this.unit = r.mesh(buildUnit()); this.shadow = r.mesh(buildShadow()); this.outline = r.mesh(buildOutline());
    this.cracks = []; for (let i = 0; i < 8; i++) this.cracks.push(r.mesh(buildCrack(i)));
    this.beds = TEAMS.map((t, i) => r.mesh(buildBed(i)));
    this.gemC = r.mesh(buildGem([0.37, 0.91, 1])); this.gemE = r.mesh(buildGem([0.22, 0.88, 0.48]));
    this.tnt = r.mesh(buildBlock(0, [49, 48, 48]));
    // da nhân vật: 512×512 = 8×8 ô
    this.skinCv = document.createElement('canvas'); this.skinCv.width = this.skinCv.height = 512; this.skinCtx = this.skinCv.getContext('2d');
    this.skinTex = r.texture(this.skinCv); this.skinKeys = new Array(64).fill(null); this.skinDirty = false;
    this.M = m4(); this.A = m4(); this.Bm = m4(); this.C = m4(); this.R = m4();
    this.pInit(); this.iinf = new Map(); this.chm = new Map(); this.accm = new Map();
    this.vms = new Map(); this.itm = new Map(); this.Pm = m4(); this.W = m4(); this.W0 = m4(); this.SG = m4(); this.body = m4(); this.head = m4(); this.arm = m4(); this.larm = m4();
  }
  sprite(id, team = 0) { const k = id + ':' + (ITEMS[id] && ITEMS[id].sprite === 'shield' ? team : 0); let m = this.spr.get(k); if (!m) { m = this.r.mesh(buildSprite(id, team)); this.spr.set(k, m); } return m; }
  block(b) { let m = this.blk.get(b); if (!m) { m = this.r.mesh(buildBlock(b)); this.blk.set(b, m); } return m; }
  // ô da cho một thực thể (theo khoá skin/đội/giáp)
  skinSlot(slot, skin, team, armor, tone) {
    // [w39perf] so từng trường + trả mảng uv dựng sẵn của ô (trước đây mỗi nhân vật mỗi khung tạo 1 chuỗi khoá + 1 mảng)
    const sk = this.skinKeys[slot];
    if (!sk || sk.skin !== skin || sk.team !== team || sk.armor !== armor || sk.tone !== tone) { this.skinKeys[slot] = { skin, team, armor, tone }; paintSkin(this.skinCtx, (slot % 8) * 64, (slot >> 3) * 64, skin, team, armor, tone, slot); this.skinDirty = true; }
    const U = this.skinUV || (this.skinUV = []); return U[slot] || (U[slot] = [1 / 8, 1 / 8, (slot % 8) / 8, (slot >> 3) / 8]);
  }
  flushSkins() { if (this.skinDirty) { this.r.updateTexture(this.skinTex, this.skinCv); this.skinDirty = false; } }
  // ---------- hạt: bể SoA không cấp phát; mỗi hạt là khối nhỏ (chỉ 3 mặt hướng về máy ảnh) ----------
  // 20 float/hạt: x y z vx vy vz life max size grow r g b grav drag u0 v0 us flags –
  pInit() {
    const N = 1400; this.PN = N; this.P = new Float32Array(N * 20); this.pn = 0; this.pw = 0;
    const NB = N + 256; this.pv = new Float32Array(NB * 12 * 11); this.pi = new Uint16Array(NB * 18);
    for (let q = 0; q < NB * 3; q++) { const b = q * 4, o = q * 6; this.pi[o] = b; this.pi[o + 1] = b + 1; this.pi[o + 2] = b + 2; this.pi[o + 3] = b; this.pi[o + 4] = b + 2; this.pi[o + 5] = b + 3; }
    this.SN = 480; this.S = new Float32Array(this.SN * 18); this.sn = 0; this.sw = 0; this.sv = new Float32Array(this.SN * 44); this.sk = new Float64Array(this.SN); // [w31gfx] hạt mềm
    this.corpses = []; this.stuck = []; this.cst = new Map(); this.emitAcc = 0; this.imm = new Float32Array(256 * 7); this.imN = 0;
  }
  get lo() { return this.r.q === 0; }
  set parts(_) { this.pn = 0; this.pw = 0; this.sn = 0; this.sw = 0; this.corpses.length = 0; } // main.newGame: xoá hết hiệu ứng
  get parts() { return { length: this.pn }; }
  // [w31gfx] hạt mềm: kind 0 = khói pixel (hoà trộn), 1 = quầng sáng (cộng màu)
  soft(kind, x, y, z, vx, vy, vz, life, size, grow, r, g, b, a, grav, drag) {
    const cap = this.lo ? 220 : this.SN; let i; if (this.sn < cap) i = this.sn++; else { i = this.sw; this.sw = (this.sw + 1) % this.sn; }
    const S = this.S, o = i * 18; S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = vx; S[o + 4] = vy; S[o + 5] = vz; S[o + 6] = life; S[o + 7] = life; S[o + 8] = size; S[o + 9] = grow;
    S[o + 10] = r; S[o + 11] = g; S[o + 12] = b; S[o + 13] = a; S[o + 14] = grav; S[o + 15] = drag; S[o + 16] = kind; S[o + 17] = (Math.random() * 120) | 0;
  }
  glow(x, y, z, col, size, life, a = 1) { this.soft(1, x, y, z, 0, 0.3, 0, life, size, 0.6, col[0], col[1], col[2], a, 0, 0); }
  emit(x, y, z, vx, vy, vz, life, size, r, g, b, grav, drag, flags, tile, grow) {
    if ((flags & 1) && size >= 0.5 && tile < 0) { this.soft(1, x, y, z, vx * 0.3, vy * 0.3, vz * 0.3, life * 1.6, size * 1.5, 1.2, Math.min(1.4, r), Math.min(1.4, g), Math.min(1.4, b), 0.95, 0, 2); return; } // lõi nổ → quầng sáng mềm
    const cap = this.lo ? 520 : this.PN; let i; if (this.pn < cap) i = this.pn++; else { i = this.pw; this.pw = (this.pw + 1) % this.pn; }
    const P = this.P, o = i * 20; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz; P[o + 6] = life; P[o + 7] = life; P[o + 8] = size; P[o + 9] = grow || 0;
    P[o + 10] = r; P[o + 11] = g; P[o + 12] = b; P[o + 13] = grav; P[o + 14] = drag; P[o + 18] = flags;
    if (tile >= 0) { P[o + 15] = ((tile % 16) * 16 + ((Math.random() * 12) | 0) + 0.2) / 256; P[o + 16] = ((tile >> 4) * 16 + ((Math.random() * 12) | 0) + 0.2) / 256; P[o + 17] = 3.6 / 256; } else { P[o + 15] = WU; P[o + 16] = WU; P[o + 17] = 0; }
  }
  // trong tầm nhìn? (hình cầu bán kính rad, ma trận chiếu hiện tại + giới hạn sương mù)
  visible(x, y, z, rad) {
    const m = this.r.VP; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < -rad) return false;
    const e = this.r.env; if (e && w > e.fogF + rad) return false;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13]; const k = w + rad * 2.5;
    return cx <= k && cx >= -k && cy <= k && cy >= -k;
  }
  // khối phát sáng tức thời (chỉ khung này) – gom chung lệnh vẽ của hạt
  cube(x, y, z, s, r, g, b) { const I = this.imm; if (this.imN >= 256) return; const o = this.imN++ * 7; I[o] = x; I[o + 1] = y; I[o + 2] = z; I[o + 3] = s; I[o + 4] = r; I[o + 5] = g; I[o + 6] = b; }
  nq(n) { return this.lo ? Math.ceil(n * 0.5) : n; }
  // tương thích cũ: tia hạt toả cầu
  burst(x, y, z, col, n, spd, size, grav, life, emis) {
    n = this.nq(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, b = Math.random() * 2 - 1, s = spd * (0.4 + Math.random() * 0.8), c = Math.sqrt(1 - b * b); const k = 0.8 + Math.random() * 0.4;
      this.emit(x, y, z, Math.cos(a) * c * s, b * s + spd * 0.4, Math.sin(a) * c * s, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), col[0] * k, col[1] * k, col[2] * k, grav * 18, 1.2, (emis ? 1 : 0) | (grav > 0.3 ? 2 : 0), -1, 0);
    }
  }
  // mảnh vỡ mang đúng vân của khối (lấy mẩu 4×4 px của ô vân)
  blockBurst(x, y, z, b, n = 18, cx, cy, cz, pow = 0) {
    const k = BLOCKS[b]; const tile = k ? k.t[1] : 3; n = this.nq(n);
    for (let i = 0; i < n; i++) {
      const px = x + 0.15 + Math.random() * 0.7, py = y + 0.15 + Math.random() * 0.7, pz = z + 0.15 + Math.random() * 0.7;
      let vx = (px - x - 0.5) * 4, vy = 1.5 + Math.random() * 2.5, vz = (pz - z - 0.5) * 4;
      if (pow) { const dx = px - cx, dy = py - cy, dz = pz - cz, d = Math.hypot(dx, dy, dz) || 1; const s = pow * (0.6 + Math.random() * 0.8); vx += dx / d * s; vy += dy / d * s + pow * 0.4; vz += dz / d * s; }
      const sh = 0.82 + Math.random() * 0.25; this.emit(px, py, pz, vx, vy, vz, 0.7 + Math.random() * 0.6 + (pow ? 0.5 : 0), 0.09 + Math.random() * 0.08, sh, sh, sh, 18, 0.8, 2, tile, 0);
    }
  }
  // bụi bước chân / tiếp đất (vân khối dưới chân)
  dust(x, y, z, b, n = 3, spd = 1) {
    const k = BLOCKS[b]; if (!k) return; const tile = k.t[0]; n = this.nq(n);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; const s = (0.6 + Math.random() * 0.8) * spd; this.emit(x + Math.cos(a) * 0.2, y + 0.05, z + Math.sin(a) * 0.2, Math.cos(a) * s, 0.6 + Math.random() * 0.8 * spd, Math.sin(a) * s, 0.35 + Math.random() * 0.25, 0.06 + Math.random() * 0.05, 0.95, 0.95, 0.95, 5, 3, 0, tile, 0); }
  }
  // khói: to dần, bay lên, chậm lại
  smoke(x, y, z, n, size, spd, life, shade = 0.42) {
    n = this.nq(n);
    // [w31gfx] khói = mảng pixel mềm hướng về máy ảnh, mòn dần (thay cho khối lập phương xám)
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random(); const s = spd * (0.3 + Math.random() * 0.8); const c = shade * (0.8 + Math.random() * 0.4); this.soft(0, x + (Math.random() - 0.5) * 0.4, y + (Math.random() - 0.5) * 0.4, z + (Math.random() - 0.5) * 0.4, Math.cos(a) * s, b * s * 0.6 + 0.6, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), size * (0.75 + Math.random() * 0.7), 1.5, c, c, c * 1.03, 0.92, -1.2, 1.6); }
  }
  // tia lửa phát sáng (trúng đòn, ngòi nổ, máy phát)
  sparks(x, y, z, col, n, spd, life = 0.35, size = 0.05, grav = 9) {
    if (n >= 10) this.glow(x, y, z, col, 0.35 + n * 0.02, 0.22, 0.75); // [w31gfx] chớp sáng mềm ở tâm (chí mạng, nổ, phá giường)
    n = this.nq(n);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - 1, c = Math.sqrt(1 - b * b), s = spd * (0.5 + Math.random() * 0.7); const k = 0.85 + Math.random() * 0.3; this.emit(x, y, z, Math.cos(a) * c * s, b * s + spd * 0.3, Math.sin(a) * c * s, life * (0.6 + Math.random() * 0.7), size * (0.7 + Math.random() * 0.6), Math.min(1.4, col[0] * k), Math.min(1.4, col[1] * k), Math.min(1.4, col[2] * k), grav, 2.2, 1, -1, 0); }
  }
  // tan biến thành khói + mảnh màu đội (xác ngã, hồi sinh, người máy…)
  poof(x, y, z, team) {
    const c = (TEAMS[team] || TEAMS[0]).rgb; this.smoke(x, y + 0.3, z, 18, 0.17, 2.4, 0.65, 0.9); this.burst(x, y + 0.5, z, c, 12, 3, 0.1, 0.5, 0.8); if (this.onPoof) this.onPoof(x, y, z);
  }
  stepParts(dt, world) {
    const P = this.P; let n = this.pn;
    for (let i = 0; i < n;) {
      const o = i * 20; const life = P[o + 6] - dt;
      if (life <= 0) { n--; if (i !== n) P.copyWithin(o, n * 20, n * 20 + 20); continue; }
      P[o + 6] = life; const g = P[o + 13], dr = 1 - Math.min(1, dt * P[o + 14]);
      P[o + 4] -= g * dt; P[o + 3] *= dr; P[o + 5] *= dr; if (g <= 0) P[o + 4] *= dr;
      const nx = P[o] + P[o + 3] * dt, ny = P[o + 1] + P[o + 4] * dt, nz = P[o + 2] + P[o + 5] * dt;
      if ((P[o + 18] & 2) && world && P[o + 4] < 0) { const hs = P[o + 8] * 0.5; const by = Math.floor(ny - hs); if (world.solidAt(Math.floor(nx), by, Math.floor(nz))) { P[o + 1] = by + 1 + hs; P[o + 4] = P[o + 4] < -3 ? -P[o + 4] * 0.22 : 0; P[o + 3] *= 0.55; P[o + 5] *= 0.55; P[o] = nx; P[o + 2] = nz; i++; continue; } }
      P[o] = nx; P[o + 1] = ny; P[o + 2] = nz; i++;
    }
    this.pn = n; if (this.pw >= n) this.pw = 0;
    { const S = this.S; let m = this.sn; // [w31gfx] hạt mềm
      for (let i = 0; i < m;) { const o = i * 18, life = S[o + 6] - dt; if (life <= 0) { m--; if (i !== m) S.copyWithin(o, m * 18, m * 18 + 18); continue; }
        S[o + 6] = life; const dr = 1 - Math.min(1, dt * S[o + 15]); S[o + 4] -= S[o + 14] * dt; S[o + 3] *= dr; S[o + 4] *= dr; S[o + 5] *= dr; S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt; i++; }
      this.sn = m; if (this.sw >= m) this.sw = 0; }
    let k = 0; for (const s of this.stuck) { s.t -= dt; if (s.t > 0) this.stuck[k++] = s; } this.stuck.length = k;
  }
  drawParts(emis) {
    const v = this.pv, P = this.P, cam = this.r.cam; let nv = 0, nq = 0; const want = emis ? 1 : 0;
    const put = (x, y, z, nx, ny, nz, u, w, r, g, b) => { const j = nv * 11; v[j] = x; v[j + 1] = y; v[j + 2] = z; v[j + 3] = nx; v[j + 4] = ny; v[j + 5] = nz; v[j + 6] = u; v[j + 7] = w; v[j + 8] = r; v[j + 9] = g; v[j + 10] = b; nv++; };
    const I = this.imm, nI = emis ? this.imN : 0; if (emis) this.imN = 0;
    for (let i = 0, N = this.pn + nI; i < N; i++) {
      let x, y, z, r, g, b, s, u0 = WU, v0 = WU, u1 = WU, v1 = WU;
      if (i < this.pn) {
        const o = i * 20; if ((P[o + 18] & 1) !== want) continue;
        const life = P[o + 6], mx = P[o + 7]; s = P[o + 8] * (1 + P[o + 9] * (1 - life / mx)) * Math.min(1, life / (mx * 0.35)) * 0.5; if (s <= 0.003) continue;
        x = P[o]; y = P[o + 1]; z = P[o + 2]; r = P[o + 10]; g = P[o + 11]; b = P[o + 12];
        u0 = P[o + 15]; v0 = P[o + 16]; u1 = u0 + P[o + 17]; v1 = v0 + P[o + 17];
      } else { const o = (i - this.pn) * 7; x = I[o]; y = I[o + 1]; z = I[o + 2]; s = I[o + 3]; r = I[o + 4]; g = I[o + 5]; b = I[o + 6]; }
      const sx = cam[0] > x ? 1 : -1, sy = cam[1] > y ? 1 : -1, sz = cam[2] > z ? 1 : -1;
      const fx = x + sx * s, fy = y + sy * s, fz = z + sz * s, x0 = x - s, x1 = x + s, y0 = y - s, y1 = y + s, z0 = z - s, z1 = z + s;
      // mặt cạnh tối hơn một chút → khối nổi rõ cả khi phát sáng
      const ks = emis ? 1 : 0.86;
      put(fx, y1, z0, sx, 0, 0, u0, v0, r * ks, g * ks, b * ks); put(fx, y1, z1, sx, 0, 0, u1, v0, r * ks, g * ks, b * ks); put(fx, y0, z1, sx, 0, 0, u1, v1, r * ks, g * ks, b * ks); put(fx, y0, z0, sx, 0, 0, u0, v1, r * ks, g * ks, b * ks);
      put(x0, fy, z0, 0, sy, 0, u0, v0, r, g, b); put(x1, fy, z0, 0, sy, 0, u1, v0, r, g, b); put(x1, fy, z1, 0, sy, 0, u1, v1, r, g, b); put(x0, fy, z1, 0, sy, 0, u0, v1, r, g, b);
      put(x0, y1, fz, 0, 0, sz, u0, v0, r * ks, g * ks, b * ks); put(x1, y1, fz, 0, 0, sz, u1, v0, r * ks, g * ks, b * ks); put(x1, y0, fz, 0, 0, sz, u1, v1, r * ks, g * ks, b * ks); put(x0, y0, fz, 0, 0, sz, u0, v1, r * ks, g * ks, b * ks);
      nq += 3;
    }
    if (nq) { this.r.model({ emis: emis ? 1 : 0, tint: ZT, alpha: 1, uvt: UVT0 }); this.r.drawDyn(v, nv, this.pi, nq * 6, null, this.atlasTex); }
    if (emis) this.drawSoft();
  }
  // [w31gfx] hạt mềm: khói sắp xa → gần (1 lần sắp mảng số, không cấp phát), quầng sáng cộng màu vẽ sau cùng
  drawSoft() {
    const n = this.sn; if (!n || !this.r.drawSoft) return; const S = this.S, K = this.sk, V = this.sv, cam = this.r.cam; let np = 0, ng = 0;
    for (let i = 0; i < n; i++) { const o = i * 18; if (!this.visible(S[o], S[o + 1], S[o + 2], S[o + 8] * 3)) continue; const dx = S[o] - cam[0], dy = S[o + 1] - cam[1], dz = S[o + 2] - cam[2];
      const d = Math.min(4000, Math.sqrt(dx * dx + dy * dy + dz * dz) * 8) | 0; if (S[o + 16] > 0.5) ng++; K[np++] = (S[o + 16] > 0.5 ? 1e9 : 4000 - d) * 1024 + i; }
    if (!np) return; const k = K.subarray(0, np); k.sort(); let q = 0;
    for (let j = 0; j < np; j++) { const i = k[j] % 1024, o = i * 18, life = S[o + 6], mx = S[o + 7], age = Math.min(0.999, 1 - life / mx), kind = S[o + 16];
      const sz = S[o + 8] * (kind > 0.5 ? 1 : 0.72) * (1 + S[o + 9] * age) * Math.min(1, (mx - life) / 0.06 + 0.35), a = S[o + 13] * (kind > 0.5 ? (1 - age) * (1 - age) : Math.min(1, (1 - age) * 3.2));
      const code = kind * 256 + S[o + 17] * 2 + age; let b = q * 44;
      for (let c = 0; c < 4; c++) { const cx = c === 1 || c === 2 ? 1 : -1, cy = c >= 2 ? -1 : 1; V[b] = S[o]; V[b + 1] = S[o + 1]; V[b + 2] = S[o + 2]; V[b + 3] = cx; V[b + 4] = cy; V[b + 5] = sz; V[b + 6] = code; V[b + 7] = S[o + 10]; V[b + 8] = S[o + 11]; V[b + 9] = S[o + 12]; V[b + 10] = a; b += 11; }
      q++; }
    this.r.drawSoft(V, np - ng, ng, this.pi);
  }
  // màu trung bình của ô vân (bản đồ nhỏ)
  tileCol(t) { if (!this._tc) this._tc = {}; if (this._tc[t]) return this._tc[t]; let r = [0.6, 0.6, 0.6]; if (this._actx) { const d = this._actx.getImageData((t % 16) * 16, (t >> 4) * 16, 16, 16).data; let R = 0, G = 0, Bb = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100) { R += d[i]; G += d[i + 1]; Bb += d[i + 2]; n++; } if (n) r = [R / n / 255, G / n / 255, Bb / n / 255]; } this._tc[t] = r; return r; }
  setAtlasCanvas(cv) { this._actx = cv.getContext('2d', { willReadFrequently: true }); for (let t = 0; t < 64; t++) this.tileCol(t); }
  // ---------- vật thể thế giới: vật phẩm rơi, máy phát, đạn, mũi tên cắm, thùng nổ ----------
  // mô hình + hộp bao (để căn giữa / chỉnh cỡ)
  itemInfo(id, team = 0) {
    const it = ITEMS[id]; const k = id + ':' + (it && it.sprite === 'shield' ? team : 0); let m = this.iinf.get(k);
    if (!m) {
      let data, mesh; if (RES_VOX[id]) { const V = new Vox(); RES_VOX[id](V); data = V.mesh(PX, 0.05); mesh = this.r.mesh(data); } else { data = buildItem(id, team); mesh = this.item(id, team); }
      const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; const v = data.v; for (let i = 0; i < v.length; i += 11) for (let j = 0; j < 3; j++) { if (v[i + j] < a[j]) a[j] = v[i + j]; if (v[i + j] > b[j]) b[j] = v[i + j]; }
      m = { mesh, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, len: b[1] - a[1], top: b[1] }; this.iinf.set(k, m);
    }
    return m;
  }
  // vẽ mô hình đã căn giữa: M = T(x,y,z)·Ry(ry)·Rz(rz)·S(size/s)·T(-c)
  drawCentered(id, x, y, z, ry, rz, size, team) {
    const inf = this.itemInfo(id, team), M = this.M; trs(M, x, y, z, ry, 0, rz, 1, 1, 1); sc(M, size / inf.s); tr(M, -inf.c[0], -inf.c[1], -inf.c[2]); this.r.draw(inf.mesh, M, this.atlasTex);
  }
  drawDrops(drops) {
    const r = this.r, t0 = r.time, lo = this.lo;
    for (const d of drops) {
      if (d.dead || this.far(d.x, d.y, d.z, 56)) continue; const it = ITEMS[d.id]; if (!it || !this.visible(d.x, d.y + 0.4, d.z, 0.6)) continue; const t = t0 + d.spin; /* [w39perf] vật rơi xa > 56 khối (vài điểm ảnh) bỏ qua */ const yb = d.y + 0.3 + Math.sin(t * 2.6) * 0.07;
      const nn = Math.min(3, Math.ceil(d.n / 4)); const res = it.kind === 'res'; const glow = d.id === 'crys' || d.id === 'gem' || d.id === 'gold';
      if (glow) r.model({ emis: d.id === 'gold' ? 0.12 : 0.3 });
      for (let k = 0; k < nn; k++) {
        const ox = k * 0.1, oy = k * 0.07, oz = -k * 0.08, ry = t * 1.7 + k * 0.9;
        if (it.kind === 'block' || it.kind === 'tnt') { const h = this.heldMesh(it, 0); trs(this.M, d.x + ox, yb + oy, d.z + oz, ry, 0, 0, 0.27, 0.27, 0.27); r.draw(h.mesh, this.M, this.atlasTex); }
        else this.drawCentered(d.id, d.x + ox, yb + oy + 0.05, d.z + oz, ry, 0, res ? 0.4 : 0.58, 0);
      }
      if (glow) { r.model({ emis: 0 }); if (!lo && Math.random() < 0.03) { const c = d.id === 'crys' ? [0.6, 0.95, 1] : d.id === 'gem' ? [0.5, 1, 0.65] : [1, 0.9, 0.4]; this.sparks(d.x + (Math.random() - 0.5) * 0.3, yb + 0.15, d.z + (Math.random() - 0.5) * 0.3, c, 1, 0.4, 0.6, 0.045, -0.5); } }
    }
  }
  // bóng tròn dưới vật phẩm rơi (gọi trong lượt hoà trộn)
  far(x, y, z, R) { const c = this.r.cam, dx = x - c[0], dy = y - c[1], dz = z - c[2]; return dx * dx + dy * dy + dz * dz > R * R; } // [w39perf]
  dropShadows(drops) {
    if (this.lo) return; const r = this.r; r.model({ alpha: 0.38, tint: ZT, emis: 0 });
    for (const d of drops) { if (d.dead || this.far(d.x, d.y, d.z, 32) || !this.visible(d.x, d.y, d.z, 0.4)) continue; trs(this.M, d.x, d.y + 0.012, d.z, 0, 0, 0, 0.42, 1, 0.42); r.draw(this.shadow, this.M, this.atlasTex); }
  }
  drawGens(gens) {
    const r = this.r, t = r.time, lo = this.lo; const dt = clamp(t - (this._gt || t), 0, 0.1); this._gt = t; this.emitAcc += dt;
    const emit = this.emitAcc > (lo ? 0.3 : 0.12); if (emit) this.emitAcc = 0;
    for (const gn of gens) {
      if (gn.kind === 'team') { if (emit && !lo && Math.random() < 0.5) this.sparks(gn.x + (Math.random() - 0.5) * 1.6, gn.y + 0.2, gn.z + (Math.random() - 0.5) * 1.6, Math.random() < 0.5 ? [1, 0.75, 0.35] : [0.95, 0.95, 1], 1, 0.6, 0.9, 0.05, -1.2); continue; }
      if (!this.visible(gn.x, gn.y + 2, gn.z, 1.5)) continue; const cr = gn.kind === 'crys'; const col = cr ? GC : GE; const per = gn.per || (cr ? [0, 30, 22, 15] : [0, 55, 40, 28])[gn.tier || 1];
      const prog = 1 - clamp(gn.t / per, 0, 1); const pulse = prog > 0.9 ? (prog - 0.9) * 10 : 0;
      const y = gn.y + 2.2 + Math.sin(t * 1.5) * 0.15, s = 1.1 + pulse * 0.25 + Math.sin(t * 3) * 0.03;
      r.model({ emis: 0.45 + pulse * 0.4 }); trs(this.M, gn.x, y, gn.z, t * (1.2 + prog * 2.5), 0, 0, s, s, s); r.draw(cr ? this.gemC : this.gemE, this.M, this.atlasTex);
      // vành tinh thể nhỏ quay quanh (số viên = cấp)
      const n = lo ? 0 : 3 + (gn.tier || 1) * 2;
      for (let k = 0; k < n; k++) { const a = t * 1.3 + k * 6.283 / n; const R = 0.75 + Math.sin(t * 2 + k) * 0.05; this.cube(gn.x + Math.cos(a) * R, y - 0.15 + Math.sin(a * 2 + t) * 0.12, gn.z + Math.sin(a) * R, 0.045, col[0] * 1.2, col[1] * 1.2, col[2] * 1.2); }
      if (emit) this.sparks(gn.x + (Math.random() - 0.5) * 1.4, gn.y + 0.6, gn.z + (Math.random() - 0.5) * 1.4, col, 1, 0.5, 1.4, 0.06, -0.9);
    }
    r.model({ emis: 0 });
  }
  // loại đạn → id vật phẩm (tự nhận vũ khí ném mới qua ITEMS[*].proj)
  projItem(type) {
    if (!this._pmap) { this._pmap = { arrow: 'arrow', bolt: 'arrow', hook: 'hook', snow: 'snowball', seed: 'bridge' }; for (const id in ITEMS) { const it = ITEMS[id]; if (it.proj && !this._pmap[it.proj]) this._pmap[it.proj] = id; } }
    return this._pmap[type] || (ITEMS[type] ? type : null);
  }
  // mô hình trục +Y theo hướng d tại điểm (x,y,z)
  drawAlong(id, x, y, z, dx, dy, dz, len, back = 0.5) {
    const inf = this.itemInfo(id), M = this.M; const L = Math.hypot(dx, dy, dz) || 1; const k = len / (inf.len || 1);
    ident(M); tr(M, x, y, z); bas(M, Math.abs(dy / L) < 0.9 ? [0, 1, 0] : [1, 0, 0], [dx / L, dy / L, dz / L]); sc(M, k); tr(M, -inf.c[0], -(inf.c[1] + (back - 0.5) * inf.len), -inf.c[2]);
    this.r.draw(inf.mesh, M, this.atlasTex);
  }
  drawProjs(projs, dt) {
    const r = this.r, t = r.time, lo = this.lo;
    for (const s of projs) {
      const ty = s.type;
      if (s.mdl || ty === 'tbolt') continue; // [arsenal] vẽ trong gear.js
      if (ty === 'arrow' || ty === 'bolt') { this.drawAlong('arrow', s.x, s.y, s.z, s.vx, s.vy, s.vz, ty === 'bolt' ? 0.75 : 0.85); if (!lo && Math.random() < 0.3) this.emit(s.x, s.y, s.z, 0, 0, 0, 0.25, 0.04, 0.95, 0.95, 1, 0, 0, 1, -1, 0); continue; }
      if (ty === 'ice') { r.model({ emis: 1, tint: [0.6, 0.9, 1, 0.6] }); trs(this.M, s.x, s.y, s.z, t * 8, t * 6, 0, 0.25, 0.25, 0.25); r.draw(this.unit, this.M, this.atlasTex); r.model({ emis: 0, tint: ZT }); if (Math.random() < 0.6) this.sparks(s.x, s.y, s.z, [0.6, 0.9, 1], 1, 0.3, 0.4, 0.06, 0); continue; }
      if (ty === 'hook') {
        this.drawAlong('hook', s.x, s.y, s.z, s.vx, s.vy, s.vz, 0.5, 0.2);
        const o = s.owner; if (o) { const n = lo ? 5 : 9; let px = o.x, py = o.y + 1.25, pz = o.z; for (let k = 1; k <= n; k++) { const f = k / n; const x = lerp(o.x, s.x, f), y = lerp(o.y + 1.25, s.y, f) - Math.sin(f * Math.PI) * 0.3, z = lerp(o.z, s.z, f); this.seg(IDM, [px, py, pz], [x, y, z], 0.05, [0.55, 0.42, 0.3]); px = x; py = y; pz = z; } r.model({ tint: ZT }); }
        continue;
      }
      const id = this.projItem(ty);
      const fire = ty === 'fireball'; if (fire) r.model({ emis: 1 });
      if (id) this.drawCentered(id, s.x, s.y, s.z, t * 6, ty === 'bomb' ? t * 4 : t * 2.3, fire ? 0.5 : 0.36, s.team || 0);
      else { r.model({ emis: 1, tint: [0.8, 0.5, 1, 0.7] }); trs(this.M, s.x, s.y, s.z, t * 8, t * 6, 0, 0.24, 0.24, 0.24); r.draw(this.unit, this.M, this.atlasTex); r.model({ tint: ZT }); }
      if (fire) { r.model({ emis: 0 }); if (Math.random() < (lo ? 0.35 : 0.9)) this.sparks(s.x, s.y, s.z, Math.random() < 0.5 ? [1, 0.55, 0.12] : [1, 0.85, 0.3], 1, 0.5, 0.45, 0.13, -0.5); }
      if (ty === 'bomb' && Math.random() < (lo ? 0.3 : 0.7)) this.sparks(s.x, s.y + 0.22, s.z, [1, 0.8, 0.3], 1, 1.2, 0.3, 0.04, 6);
    }
    // mũi tên cắm: mũi ngập vào khối
    for (const s of this.stuck) this.drawAlong('arrow', s.x, s.y, s.z, s.dx, s.dy, s.dz, 0.85, 0.82);
  }
  stickArrow(s) { const L = Math.hypot(s.vx, s.vy, s.vz) || 1; if (this.stuck.length > 40) this.stuck.shift(); this.stuck.push({ x: s.x, y: s.y, z: s.z, dx: s.vx / L, dy: s.vy / L, dz: s.vz / L, t: 8 }); }
  drawTnts(tnts) {
    const r = this.r;
    for (const t of tnts) {
      const fl = Math.floor(t.fuse * (t.fuse < 1 ? 8 : 4)) % 2 === 0; const sw = t.fuse < 1 ? (1 - t.fuse) * 0.14 : 0; const s = 1 + sw + (fl ? 0.02 : 0);
      r.model({ tint: [1, 1, 1, fl ? 0.55 : 0] }); trs(this.M, t.x, t.y + 0.5, t.z, 0, 0, 0, s, s, s); r.draw(this.tnt, this.M, this.atlasTex);
      if (Math.random() < (this.lo ? 0.3 : 0.8)) this.sparks(t.x, t.y + 1.05 + sw * 0.5, t.z, [1, 0.8, 0.3], 1, 1.4, 0.3, 0.045, 6);
      if (!this.lo && Math.random() < 0.08) this.smoke(t.x, t.y + 1.15, t.z, 1, 0.12, 0.3, 0.7, 0.55);
    }
    r.model({ tint: ZT });
  }
  // ---------- nhân vật ----------
  // ---------- trạng thái hoạt ảnh tay cầm (theo thời gian vẽ → mượt, không giật theo nhịp mô phỏng) ----------
  // key: khoá ổn định (người góc nhìn thứ nhất / ô thực thể). Phát hiện cú vung qua p.swingN, uống qua p.useCd, đổi đồ qua id.
  anim(key, p, it, t) {
    let st = this.vms.get(key);
    const id = it ? it.id : 'fist';
    if (!st) { st = { t, id, prevId: null, eq0: -9, swN: p.swingN || 0, sw0: -9, swK: 'slash', swD: 0.3, hurt0: -9, hurtP: 0, useCd: p.useCd || 0, dr0: -9, drIt: null, ds: 0, yaw: p.yaw, pitch: p.pitch || 0, sx: 0, sy: 0, spd: 0, sk: 0, vyS: 0, land: 0, gnd: true, vy: 0, kick: 0, pvx: p.vx || 0, pvz: p.vz || 0, pose: null, side: 1, sneakS: 0, shS: 0 }; this.vms.set(key, st); }
    const dt = clamp(t - st.t, 0, 0.1); st.t = t; st.dt = dt;
    // đổi vật phẩm → hạ xuống rồi nâng lên
    // [w32feel] đổi đồ nhanh (≈0,18 s): hạ đồ đang thấy từ đúng độ cao hiện tại (cuộn liên tục không giật / không bật lên), rồi nâng đồ mới có nảy nhẹ
    if (id !== st.id) { if (!(t - st.dr0 < 0.75 && st.drIt)) { const e = this.equip(st, t); if (!e.prev) { st.prevId = st.id; st.prevIt = st.it; } st.eqL = e.lower; st.eq0 = t; } st.id = id; }
    st.it = it;
    // cú vung mới
    const n = p.swingN || 0;
    if (n !== st.swN) {
      st.swN = n; const k = it ? (it.anim || (it.id === 'spear' ? 'stab' : it.kind)) : 'melee'; // [arsenal] it.anim; [combat] giáo dài cũng đâm
      if (p.mine) { st.swK = 'mine'; st.swD = 0.3; } // [tgplay] vung cổ điển 6 tick = 0,3 s cho đào / đặt / đánh
      else if (k === 'block' || k === 'tnt' || k === 'trap' || k === 'place') { st.swK = 'place'; st.swD = 0.3; }
      else if (k === 'throw' || k === 'wand' || k === 'hook') { st.swK = 'throw'; st.swD = 0.34; }
      else if (k === 'mine') { st.swK = 'mine'; st.swD = 0.3; } // [arsenal]
      else if (k === 'bow' || k === 'xbow') { st.swK = 'shoot'; st.swD = k === 'xbow' ? 0.36 : 0.22; }
      else if (k === 'stab') { st.swK = 'stab'; st.swD = 0.27; } // [combat] đâm thẳng: dao găm, đinh ba, lao
      else { const cd = it && it.cd ? it.cd : 0.35; st.swK = cd >= 0.8 ? 'heavy' : 'slash'; st.swD = cd > 0.5 ? clamp(cd * 0.74, 0.3, 0.66) : 0.3; }
      // [combat] như thể loại gốc: bấm khi cú vung chưa quá nửa thì giữ nguyên cú đang vung (bấm nhanh không làm tay giật); quá nửa thì vung lại
      const f = (t - st.sw0) / st.swD; const light = st.swK !== 'heavy' && st.swK !== 'shoot'; // [tgplay] như thể loại gốc: chỉ vung lại khi cú cũ đã quá nửa
      if (light && f > 0 && f < 0.5) { /* giữ */ } else { st.sw0 = t; st.side = -st.side; st.hsE = 0; } // [w32feel] chỉ đổi thuận/trái tay khi thật sự vung lại (không đổi giữa chừng)
    }
    // uống / ăn
    const uc = p.useCd || 0; if (it && it.kind === 'potion' && uc > st.useCd + 0.3) { st.dr0 = t; st.drIt = it; } st.useCd = uc;
    // bị đánh
    const hu = p.hurtT || 0; if (hu > st.hurtP + 0.1) { st.hurt0 = t; st.hside = Math.random() < 0.5 ? -1 : 1; } st.hurtP = hu;
    // dây cung (làm mượt giá trị mô phỏng 60 Hz)
    const dTarget = it && it.kind === 'bow' ? (p.draw || 0) : 0; st.ds += (dTarget - st.ds) * (dTarget < st.ds ? 1 : Math.min(1, dt * 22));
    st.shS += ((p.shieldUp ? 1 : 0) - st.shS) * Math.min(1, dt * 16);
    st.blk = (st.blk || 0) + ((p.blocking ? 1 : 0) - (st.blk || 0)) * Math.min(1, dt * 20); // [combat] đỡ kiếm (mượt)
    return st;
  }
  // [w32feel] trạng thái hạ/nâng khi đổi đồ → EQ.lower (0 = cầm bình thường, 1 = khuất dưới màn hình), EQ.prev = đang hiện đồ cũ
  equip(st, t) {
    const a = t - st.eq0, L0 = st.eqL || 0, DL = EQ_DOWN * (1 - L0); EQ.prev = false; EQ.lower = 0; EQ.rise = 0;
    if (a < 0 || a >= DL + EQ_UP) return EQ;
    if (a < DL) { const k = a / DL; EQ.lower = L0 + (1 - L0) * k * k; EQ.prev = true; } // tăng tốc khi hạ
    else { const k = (a - DL) / EQ_UP; EQ.lower = 1 - eob(k); EQ.rise = 1 - k; } // nâng lên: chậm dần, vượt nhẹ rồi về
    return EQ;
  }
  swingPhase(st, t) { const f = (t - st.sw0) / st.swD; return f >= 0 && f < 1 ? f : -1; }
  // mô hình vật phẩm khối voxel (có lưu đệm)
  item(id, team = 0) { const it = ITEMS[id]; const k = id + ':' + (it && it.sprite === 'shield' ? team : 0); let m = this.itm.get(k); if (!m) { m = this.r.mesh(buildItem(id, team)); this.itm.set(k, m); } return m; }
  heldMesh(it, team) {
    if (it.kind === 'block' || it.kind === 'tnt') { const b = it.kind === 'tnt' ? null : it.block === 'team' ? woolOf(team) : it.block; return { mesh: b == null ? this.tnt : this.block(b), cube: true }; }
    return { mesh: this.item(it.id, team), cube: false };
  }
  // dây (cung/móc) – hộp mảnh giữa 2 điểm trong khung m
  seg(m, a, b, w, col) {
    const M = this.SG; cp(M, m); const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1e-4;
    tr(M, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); const yv = [dx / L, dy / L, dz / L]; const xv = Math.abs(yv[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
    bas(M, xv, yv); M[0] *= w; M[1] *= w; M[2] *= w; M[4] *= L; M[5] *= L; M[6] *= L; M[8] *= w; M[9] *= w; M[10] *= w;
    this.r.model({ tint: [col[0], col[1], col[2], 1] }); this.r.draw(this.unit, M, this.atlasTex);
  }
  // trạng thái vận động riêng từng ô nhân vật (mượt theo thời gian vẽ): biên độ bước, chạy, trên không, thân xoay trễ, chớp mắt, bị đánh
  cstate(slot, p, t) {
    let c = this.cst.get(slot);
    if (!c || c.id !== p.id) { c = { id: p.id, t, amp: 0, run: 0, air: 0, sneak: 0, by: p.yaw, hurt0: -9, hurtP: 0, blinkAt: t + 1 + Math.random() * 3, fall: 0 }; this.cst.set(slot, c); }
    const dt = clamp(t - c.t, 0, 0.1); c.t = t; const k = kExp; kExp.dt = dt;
    const sp = Math.hypot(p.vx || 0, p.vz || 0), onG = p.onGround !== false;
    c.amp += ((onG ? clamp(sp / 4.3, 0, 1.25) : c.amp * 0.4) - c.amp) * k(10);
    c.run += ((sp > 4.7 && onG ? 1 : 0) - c.run) * k(6);
    c.air += ((onG ? 0 : 1) - c.air) * k(onG ? 16 : 9);
    c.sneak += ((p.sneak ? 1 : 0) - c.sneak) * k(14);
    c.fall += (((p.vy || 0) < -9 && !onG ? 1 : 0) - c.fall) * k(5);
    // thân xoay theo đầu: đi thì bám nhanh, đứng yên chỉ xoay khi lệch > 50°
    const d = angDiff(c.by, p.yaw);
    if (sp > 0.6) c.by += d * k(9); else { if (Math.abs(d) > 0.85) c.by += d - Math.sign(d) * 0.85; c.by += d * k(1.5); }
    const hu = p.hurtT || 0; if (hu > c.hurtP + 0.1) { c.hurt0 = t; c.hs = Math.random() < 0.5 ? -1 : 1; } c.hurtP = hu;
    if (t > c.blinkAt + 0.14) c.blinkAt = t + 1.6 + Math.random() * 3.6;
    // [w31gfx] áo choàng: lò xo tắt dần theo tốc độ tiến (gió thổi tung ra sau), rơi thì bay ngược lên, nhảy lên thì ép xuống, lắc theo bước
    if (c.capA == null) { c.capA = 0.12; c.capV = 0; c.capR = 0; }
    { const sb = Math.sin(c.by), cb = Math.cos(c.by), vx = p.vx || 0, vz = p.vz || 0, fw = -(vx * sb + vz * cb), sd = vx * cb - vz * sb, vy = p.vy || 0;
      const tg = 0.12 + clamp(fw / 4.3, -0.15, 1.35) * 0.62 + (onG ? 0 : clamp(-vy / 12, -0.45, 1) * 0.7) + Math.sin(t * 8.5 + (p.id | 0)) * 0.05 * (c.amp + c.air);
      for (let h = dt; h > 1e-4; h -= 1 / 60) { const s = Math.min(h, 1 / 60); c.capV += ((tg - c.capA) * 70 - c.capV * 8.5) * s; c.capA += c.capV * s; }
      if (c.capA < 0.05) { c.capA = 0.05; if (c.capV < 0) c.capV = 0; } else if (c.capA > 1.45) { c.capA = 1.45; if (c.capV > 0) c.capV = 0; }
      c.capR += (clamp(-sd * 0.05, -0.22, 0.22) - c.capR) * k(6); }
    return c;
  }
  // lưới nhân vật theo bộ trang phục (lớp ngoài bỏ mặt trống)
  // (phụ kiện 3D – nón, sừng, vương miện, ba lô… – gộp sẵn vào lưới đầu/thân theo đội)
  chFor(skin, armored, team) {
    const k = skin + (armored ? '|a' : '|') + team; let c = this.chm.get(k);
    if (!c) { const d = buildCharacter(skinMask(skin, armored), buildAccessory(skin, team)); c = {}; for (const q in d) c[q] = this.r.mesh(d[q]);
      // [tg] bậc chi tiết xa: thân + đầu + 2 tay ghép sẵn thành 1 lưới (gốc = hông) → nhân vật ở xa chỉ 3 lệnh vẽ thay vì 7–8
      c.up = this.r.mesh(mergeParts([[d.body, 0, 0, 0], [d.head, 0, 12 * P, 0], [armored ? d.armA : d.arm, 6 * P, 10 * P, 0], [armored ? d.larmA : d.larm, -6 * P, 10 * P, 0]]));
      { const cp = buildCape(skin, team); c.cape = cp ? this.r.mesh(cp) : null; } // [w31gfx] áo choàng
      this.chm.set(k, c); }
    return c;
  }
  character(p, game, slot, opt = {}) {
    const r = this.r, M = this.M, root = this.A, tmp = this.C, t = r.time;
    const team = p.team, hurt = opt.dead != null ? 0.35 * Math.max(0, 1 - opt.dead * 2) : p.hurtT > 0 ? 0.52 * Math.sqrt(Math.min(1, p.hurtT / 0.3)) : 0; // [combat] chớp đỏ 0,3 s · [w32feel] đậm hơn cho dễ thấy trúng đòn
    const uvt = this.skinSlot(slot, p.skin, team, p.armor || 0, p.tone || 0);
    const ghost = p.eff && p.eff.invis && !p.eff.revealed;
    const alpha = ghost ? (opt.ally ? 0.35 : 0) : 1;
    if (alpha <= 0 && !opt.showHeld) return;
    if (!this.visible(p.x, p.y + 1, p.z, 1.6)) return;
    { const e = r.env, fr = e && e.fogF ? e.fogF + 2 : 0; if (fr && !opt.near && this.far(p.x, p.y + 1, p.z, fr)) return; } // [w39perf] xa hơn tầm sương = đã hoà vào màu trời
    const cs = this.cstate(slot, p, t); const dead = opt.dead != null; const ch = this.chFor(p.skin, (p.armor || 0) > 0, team);
    const mo = this._mo || (this._mo = { uvt: null, tint: ZT, alpha: 1, emis: 0 }), tR = this._tR || (this._tR = [1, 0.15, 0.1, 0]); tR[3] = hurt; mo.uvt = uvt; mo.tint = hurt > 0.02 ? tR : ZT; mo.alpha = alpha; r.model(mo);
    const amp = dead ? 0 : cs.amp, run = cs.run, air = dead ? 0 : cs.air, sneak = cs.sneak;
    const ph = (p.walkT || 0) * 2.4; const legA = 0.62 + 0.32 * run;
    let leg = Math.sin(ph) * legA * amp;
    const hf = (t - cs.hurt0) / 0.42, hk0 = hf >= 0 && hf < 1 ? Math.sin(hf * Math.PI) * (1 - hf) : 0; // giật lùi khi trúng đòn
    const bob = Math.abs(Math.cos(ph)) * 0.045 * amp * (0.5 + run) - sneak * 0.18;
    const yawB = dead ? p.yaw : cs.by;
    if (dead) { // ngã ra sau theo hướng bị hất rồi tan biến
      const f = clamp(opt.dead / 0.42, 0, 1); const a = (f < 1 ? eo(f) : 1) * 1.5 - Math.sin(clamp((opt.dead - 0.42) / 0.2, 0, 1) * Math.PI) * 0.12;
      trs(tmp, p.x, p.y, p.z, opt.fallYaw, a, 0, 1, 1, 1); trs(this.Bm, 0, 0, 0, yawB - opt.fallYaw, 0, 0, 1, 1, 1); mul(root, tmp, this.Bm);
      const sq = opt.dead > 0.62 ? 1 - eio(clamp((opt.dead - 0.62) / 0.16, 0, 1)) * 0.75 : 1; if (sq < 1) sc(root, sq);
    } else trs(root, p.x, p.y + bob, p.z, yawB, 0, 0, 1, 1, 1);
    const draw = (mesh, x, y, z, ry, rx, rz) => { trs(tmp, x, y, z, ry, rx, rz, 1, 1, 1); mul(M, root, tmp); r.draw(mesh, M, this.skinTex); };
    // [tg] ở xa (> 24 khối, Mượt > 18): chân vẫn bước, phần trên là 1 lưới ghép, bỏ chớp mắt + vật cầm
    const cam = r.cam, ddx = p.x - cam[0], ddy = p.y - cam[1], ddz = p.z - cam[2], lodD = r.q === 0 ? 18 : 24;
    if (!dead && !opt.near && ddx * ddx + ddy * ddy + ddz * ddz > lodD * lodD) {
      const lg = Math.sin((p.walkT || 0) * 2.4) * (0.62 + 0.32 * run) * amp, sn = sneak * 0.3;
      draw(ch.leg, 2 * P, 12 * P, 0, 0, lg - sn, 0); draw(ch.lleg, -2 * P, 12 * P, 0, 0, -lg - sn, 0);
      draw(ch.up, 0, 12 * P, 0, 0, -(sneak * 0.45 + run * 0.13), 0);
      if (ch.cape) { trs(tmp, 0, 12 * P, 0, 0, -(sneak * 0.45 + run * 0.13), 0, 1, 1, 1); mul(this.body, root, tmp); this.cape(ch.cape, cs, sneak * 0.45 + run * 0.13); }
      if (hurt > 0.02) r.model({ tint: ZT });
      return;
    }
    // chân: bước / chạy / nhảy (một chân co trước) / rơi (chân duỗi, đung đưa)
    let lL = -leg, lR = leg;
    if (air > 0.01) { const fl = cs.fall; const wig = Math.sin(t * 13) * 0.25 * fl; lR = lerp(lR, 0.42 - fl * 0.2 + wig, air); lL = lerp(lL, -0.22 + fl * 0.1 - wig, air); }
    if (dead) { lR = 0.18; lL = -0.06; }
    const sz = sneak * 0.1;
    draw(ch.leg, 2 * P, 12 * P, sz, 0, lR - sneak * 0.3, air * 0.06);
    draw(ch.lleg, -2 * P, 12 * P, sz, 0, lL - sneak * 0.3, -air * 0.06);
    // thân: cúi khi ngồi/chạy, ngửa khi trúng đòn, lắc nhẹ theo bước, xoay theo cú chém
    const it = opt.held; const st = it && !dead ? this.anim('tp' + slot, p, it, t) : null;
    const f = st ? this.swingPhase(st, t) : -1;
    const stabA = f >= 0 && st.swK === 'stab' ? stabCurve(f) : 0; const blk = st && !dead ? st.blk || 0 : 0; // [combat]
    if (st) st.stabK = f >= 0 && st.swK === 'stab' ? Math.min(1, Math.sin(Math.min(1, f / 0.85) * Math.PI) * 1.8) : 0;
    // [tgplay] cú vung cổ điển (đánh/đào/đặt/ném): thân xoay sin(√t·2π)·0,2, tay vung lên-xuống theo 1−(1−t)⁴, tay ép vào trong
    // [w32feel] kiếm / rìu / công cụ khi ĐÁNH: cú chém lớn, dễ đọc từ xa – giơ cao lấy đà, chém chéo qua thân, vung quá rồi về (xoay cả thân)
    const hk1 = it ? holdKind(it) : 'fist';
    const big = f >= 0 && (st.swK === 'slash' || st.swK === 'heavy') && (hk1 === 'blade' || hk1 === 'tool' || hk1 === 'small');
    const T5 = TPP; if (big) kfEval(st.swK === 'heavy' ? TP_HV : TP_SL, f, T5); const tsd = big && st.swK !== 'heavy' ? st.side : 1;
    const classic = !big && f >= 0 && (st.swK === 'slash' || st.swK === 'heavy' || st.swK === 'mine' || st.swK === 'place' || st.swK === 'throw');
    const bY = classic ? Math.sin(Math.sqrt(f) * Math.PI * 2) * 0.2 : 0;
    let twist = 0; if (stabA) twist = -0.22 * Math.max(0, stabA); else if (classic) twist = -bY; else if (big) twist = T5[3] * tsd;
    const lean = sneak * 0.45 + run * 0.13 - hk0 * 0.45 + air * 0.05 + (big ? T5[4] : 0);
    trs(tmp, 0, 12 * P, 0, twist + Math.sin(ph) * 0.06 * amp, -lean, Math.sin(ph) * 0.025 * amp + (hk0 * 0.12 * (cs.hs || 1)), 1, 1, 1); const body = this.body; mul(body, root, tmp); r.draw(ch.body, body, this.skinTex);
    if (ch.cape) this.cape(ch.cape, cs, dead ? 0 : lean);
    // đầu (giữ hướng nhìn: bù độ xoay/ngả của thân)
    const headY = 12 * P; const hp = dead ? 0.2 : clamp(p.pitch || 0, -1.3, 1.3);
    trs(tmp, 0, headY, 0, (p.yaw - yawB) - twist * 0.8, hp + lean * 0.6 - hk0 * 0.25, 0, 1, 1, 1); const head = this.head; mul(head, body, tmp);
    r.draw(ch.head, head, this.skinTex);
    // chớp mắt / nheo khi đau / nhắm khi ngã
    if (!NO_BLINK.has(p.skin) && (dead || t < cs.blinkAt + 0.14 && t > cs.blinkAt || hk0 > 0.05)) r.draw(ch.lid, head, this.skinTex);
    // tay – đánh tay theo bước + thở khi đứng + dang khi nhảy
    const breathe = Math.sin(t * 1.7 + slot) * 0.035 * (1 - amp);
    let rArm = -leg * 0.85, rArmZ = 0.06 + breathe, lArm = leg * 0.85, lArmZ = -0.06 - breathe, rArmY = 0;
    if (air > 0.01) { const fl = cs.fall; rArm += air * (0.3 + fl * 1.6 + Math.sin(t * 15) * 0.4 * fl); lArm += air * (0.3 + fl * 1.6 - Math.sin(t * 15) * 0.4 * fl); rArmZ += air * (0.3 + fl * 0.3); lArmZ -= air * (0.3 + fl * 0.3); }
    if (hk0) { rArm -= hk0 * 0.5; lArm -= hk0 * 0.5; rArmZ += hk0 * 0.25; lArmZ -= hk0 * 0.25; }
    if (dead) { rArm = 0.4; lArm = 0.3; rArmZ = 0.5; lArmZ = -0.5; }
    const hk = it ? holdKind(it) : 'fist';
    if (it && it.kind !== 'res' && it.id !== 'fist') rArm = 0.32 - leg * 0.3 + (rArm + leg * 0.85) * 0.5;
    if (f >= 0) {
      if (big) { rArm += T5[0] + Math.max(0, hp) * 0.4 * Math.min(1, T5[0]); rArmY += T5[1] * tsd; rArmZ += T5[2]; lArm += T5[3] * tsd * 0.8; lArmZ -= Math.abs(T5[3]) * 0.4; }
      else if (classic) { const e = 1 - Math.pow(1 - f, 4), sf = Math.sin(f * Math.PI); rArm += Math.sin(e * Math.PI) * 1.2 + sf * (hp + 0.7) * 0.75; rArmY += -2 * bY; rArmZ += -0.4 * sf; lArm -= bY; }
      else if (st.swK === 'stab') { const a = stabA; rArm = lerp(rArm, 1.25 + hp * 0.7, Math.min(1, Math.abs(a) * 1.6 + 0.35)) + 0.25 * a; rArmY = 0.12 - 0.18 * Math.max(a, 0); rArmZ = 0.04; } // [combat] đâm: tay duỗi thẳng ra trước
      else if (st.swK === 'shoot') { rArm += 0.3 * (1 - f); }
    } else if (!dead && (!it || it.id === 'fist') && p.swingT > 0) { const g = clamp(1 - p.swingT / 0.25, 0, 1), e = 1 - Math.pow(1 - g, 4), sf = Math.sin(g * Math.PI); rArm += Math.sin(e * Math.PI) * 1.2 + sf * (hp + 0.7) * 0.75; rArmZ += -0.4 * sf; } // [tgplay] tay không: cùng đường vung cổ điển
    const dr = st && t - st.dr0 < 0.75 ? Math.sin(clamp((t - st.dr0) / 0.75, 0, 1) * Math.PI) : 0;
    if (dr) { rArm = 0.3 + 1.9 * Math.min(1, dr * 1.6); rArmY = 0.55 * dr; rArmZ = 0.1; }
    if (hk === 'bow' && st && st.ds > 0.02) { const k = st.ds; rArm = 1.5 + hp; lArm = 1.35 + hp; rArmY = 0.32; lArmZ = 0.25 + 0.15 * k; }
    if (hk === 'xbow' && !dead) { rArm = 1.35 + hp * 0.8; lArm = 1.4 + hp * 0.8; rArmY = 0.28; lArmZ = 0.3; }
    if (hk === 'shield' && !dead) { const u = st ? st.shS : 0; lArm = lerp(0.35 + leg * 0.3, 1.25 + hp * 0.5, u); lArmZ = lerp(-0.08, 0.32, u); }
    if (blk > 0.01 && f < 0) { rArm = lerp(rArm, 1.15 + hp * 0.3, blk); rArmY = lerp(rArmY, -0.7, blk); rArmZ = lerp(rArmZ, 0.15, blk); } // [combat] tư thế đỡ kiếm: tay đưa chéo trước ngực
    if (sneak > 0.01 && !dead) { rArm += sneak * 0.25; lArm += sneak * 0.25; }
    const arm = this.arm, larm = this.larm, ar = (p.armor || 0) > 0;
    trs(tmp, 6 * P, 10 * P, 0, rArmY, rArm, rArmZ, 1, 1, 1); mul(arm, body, tmp); r.draw(ar ? ch.armA : ch.arm, arm, this.skinTex);
    trs(tmp, -6 * P, 10 * P, 0, 0, lArm, lArmZ, 1, 1, 1); mul(larm, body, tmp); r.draw(ar ? ch.larmA : ch.larm, larm, this.skinTex);
    // vật cầm tay
    if (it && it.id !== 'fist') {
      mo.uvt = UVT0; if (ghost) mo.alpha = 0.25; if (hurt > 0.02) tR[3] = hurt * 0.5; r.model(mo);
      const showIt = dr && st.drIt ? st.drIt : it;
      this.heldModel(showIt, p, arm, larm, st, hk);
    }
    if (hurt > 0.02) r.model({ tint: ZT });
  }
  // [w31gfx] áo choàng gắn ở vai sau của thân (this.body), góc tương đối = góc lò xo (theo thế giới) + độ cúi của thân
  cape(mesh, cs, lean) {
    const tmp = this.C, M = this.M; const a = Math.max(0.05, cs.capA + lean * 0.85);
    trs(tmp, 0, 12 * P, 2.35 * P, 0, CAPE_S * a, cs.capR, 1, 1, 1); mul(M, this.body, tmp); this.r.draw(mesh, M, this.skinTex);
  }
  // xác ngã (sau khi bị hạ): giữ ảnh chụp người chơi, vẽ ~0,8 s rồi nổ thành khói
  corpse(q, slot, killer) {
    if (this.corpses.length > 8) this.corpses.shift();
    const dx = killer ? q.x - killer.x : (Math.random() - 0.5), dz = killer ? q.z - killer.z : (Math.random() - 0.5);
    this.corpses.push({ p: { id: q.id, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: 0, team: q.team, skin: q.skin, armor: q.armor || 0, tone: q.tone || 0, eff: {}, vx: 0, vz: 0, walkT: 0, hurtT: 0, onGround: true }, slot, t0: this.r.time, fy: Math.atan2(dx, dz), held: null, poof: false });
  }
  drawCorpses() {
    const t = this.r.time; let n = 0; const L = this.corpses;
    for (let i = 0; i < L.length; i++) {
      const c = L[i]; const a = t - c.t0;
      if (a > 0.8 || a < 0) { this.poof(c.p.x, c.p.y + 0.5, c.p.z, c.p.team); continue; }
      L[n++] = c; const o = this._co || (this._co = { held: null, ally: false, dead: 0, fallYaw: 0 }); o.dead = a; o.fallYaw = c.fy; this.character(c.p, null, c.slot, o);
    }
    L.length = n;
  }
  // vật trong tay nhân vật (góc nhìn thứ ba): khung nắm = đầu cánh tay
  heldModel(it, p, arm, larm, st, hk) {
    const r = this.r, M = this.M; const team = p.team; hk = hk || holdKind(it);
    if (hk === 'shield') {
      const u = st ? st.shS : (p.shieldUp ? 1 : 0); cp(M, larm); tr(M, -2.6 * P * (1 - u * 0.6), lerp(-6.5, -10.9, u) * P, 0); // [gear2] giơ lên: khiên ra trước nắm tay (tay không xuyên qua khiên)
      const up = [[-1, 0, 0], [0, 0, -1]], dn = [[0, 0, 1], [0, 1, 0]];
      bas(M, nrm(mixv(dn[0], up[0], u)), nrm(mixv(dn[1], up[1], u))); sc(M, it.id === 'shield2' ? 0.72 : 0.82);
      r.draw(this.item(it.id, team), M, this.atlasTex); return; // [gear2] khiên gỗ / tháp sắt / gai
    }
    cp(M, arm); tr(M, 0, -9.6 * P, 0);
    if (hk === 'block') { const h = this.heldMesh(it, team); tr(M, 0, -0.5 * P, -2.2 * P); ry(M, 0.6); rx(M, 0.25); sc(M, 0.3); r.draw(h.mesh, M, this.atlasTex); return; }
    if (hk === 'small') { tr(M, 0, -1 * P, -2.2 * P); rx(M, -0.25); sc(M, 0.62); tr(M, 0, 2.5 * P, 0); r.draw(this.item(it.id, team), M, this.atlasTex); return; }
    if (hk === 'bow') {
      const k = st ? st.ds : 0;
      if (k > 0.02) bas(M, [0, 1, 0], [0, 0, -1]); else bas(M, [0, 0.35, 0.94], [0, 0.94, -0.35]);
      sc(M, 0.78); r.draw(this.item(it.id, team), M, this.atlasTex);
      this.bowString(M, k, true); return;
    }
    if (hk === 'xbow') { bas(M, [1, 0, 0], [0, -1, 0]); tr(M, 0, 3 * P, 0); sc(M, 0.78); r.draw(this.item(it.id, team), M, this.atlasTex); return; }
    // lưỡi/dụng cụ: mũi hướng trước, mép lưỡi hướng xuống, hơi ngóc lên
    // [combat] đâm: lưỡi xoay dần theo trục cánh tay (mũi chĩa thẳng ra trước); đỡ: lưỡi dựng chéo ngang người
    const sa = st ? st.stabK || 0 : 0, th = sa * 1.45, ct = Math.cos(th), stt = Math.sin(th);
    bas(M, [0, -ct, stt], [0, -stt, -ct]); rz(M, 0.5 * (1 - sa)); const bk = st ? st.blk || 0 : 0; if (bk > 0.01) rz(M, -0.6 * bk);
    sc(M, it.id === 'spear' ? 0.88 : 0.84); // [w32feel] to hơn → nhìn rõ vũ khí người khác
    r.draw(this.item(it.id, team), M, this.atlasTex);
  }
  // dây cung + mũi tên lắp sẵn, trong khung cung (đơn vị voxel = P)
  bowString(B, k, arrow) {
    const nx = (4 + k * 7.5) * P, tip = 11.6 * P, ex = 4.2 * P, z = -0.5 * P;
    this.seg(B, [ex, tip, z], [nx, 0, z], 0.32 * P, [0.93, 0.93, 0.9]); this.seg(B, [ex, -tip, z], [nx, 0, z], 0.32 * P, [0.93, 0.93, 0.9]);
    this.r.model({ tint: [0, 0, 0, 0] });
    if (arrow && k > 0.02) { const M = this.R; cp(M, B); tr(M, nx, 0, z); rz(M, Math.PI / 2); tr(M, 0, 9.3 * P, 0); this.r.draw(this.item('arrow'), M, this.atlasTex); }
  }
  // ---------- tay góc nhìn thứ nhất ----------
  // [tgplay] Dựng theo kiểu cổ điển của thể loại: vật cầm ở góc dưới-phải (không thấy cánh tay khi cầm đồ), cú vung là một
  // cung chéo nhanh về phía tâm ngắm – tay đưa vào rồi về theo đường cong sin(√t·π) – nhún theo bước chân, hạ/nâng khi đổi đồ,
  // tư thế đỡ kiếm, kéo cung, uống/ăn. Phép chiếu riêng (FOV 70° cố định, mặt phẳng gần 1 cm, đã xoá độ sâu) → không xuyên tường.
  // Màn hình hẹp (điện thoại dọc, iPad): co tỉ lệ quanh điểm nắm và kéo vào trong để vật phẩm luôn nằm gọn ở góc phải.
  firstPerson(p, game, it, t, aspect, slot, bob, cr = 0) {
    const r = this.r, gl = r.gl; const st = this.anim('fp' + slot, p, it, t); const dt = st.dt;
    persp(this.Pm, FP_FOV, aspect, 0.01, 20);
    r.beginModels(this.Pm, [0, 0, 0]);
    if (r.PM.u.uL) gl.uniform3f(r.PM.u.uL, -0.32, 0.78, 0.54); // ánh sáng cố định theo máy ảnh
    { const sc = r.env && r.env.sunC; if (sc && r.PM.u.uSunC) gl.uniform3f(r.PM.u.uSunC, sc[0] * 0.72, sc[1] * 0.72, sc[2] * 0.72); } // [tgB] tay/vật cầm sát mắt: bớt nắng gắt → da, len, kim loại không bị cháy trắng
    const hurtT = p.hurtT > 0 ? 0.2 * Math.min(1, p.hurtT / 0.3) : 0; // [combat]
    const FM = FPM0; FM.tint[3] = hurtT; r.model(FM);
    const hH = Math.tan(FP_FOV / 2), hW = hH * aspect;
    // ---- trạng thái chuyển động ----
    const sp = Math.hypot(p.vx || 0, p.vz || 0), onG = p.onGround !== false;
    st.spd += ((onG ? clamp(sp / 4.3, 0, 1) : 0) - st.spd) * Math.min(1, dt * 8);
    // tay trễ theo máy ảnh (mỗi tick bám 50 %), nghiêng theo tốc độ rơi/nhảy (như "camera pitch" của thể loại gốc)
    const kl = 1 - Math.pow(0.5, dt * 20);
    st.ay = st.ay == null ? p.yaw : st.ay + angDiff(st.ay, p.yaw) * kl; st.ap = st.ap == null ? p.pitch || 0 : st.ap + ((p.pitch || 0) - st.ap) * kl;
    const lagY = clamp(angDiff(st.ay, p.yaw), -0.7, 0.7), lagP = clamp((p.pitch || 0) - st.ap, -0.7, 0.7);
    const cpT = onG ? 0 : Math.atan(-(p.vy || 0) / 20 * 0.2) * 15; st.cpit = (st.cpit || 0) + (cpT - (st.cpit || 0)) * (1 - Math.pow(0.2, dt * 20));
    if (onG && !st.gnd && st.vy < -3) st.land = Math.min(1, -st.vy / 16); st.gnd = onG; st.vy = p.vy || 0; st.land *= Math.exp(-dt * 7);
    // ---- vật phẩm hiển thị (đổi đồ: nửa đầu hạ đồ cũ, nửa sau nâng đồ mới) ----
    let showIt = it, lower = 0, rise = 0;
    { const e = this.equip(st, t); lower = e.lower; rise = e.rise; if (e.prev && st.prevId) showIt = st.prevIt || ITEMS[st.prevId]; }
    const drF = (t - st.dr0) / 0.75; const drinking = drF >= 0 && drF < 1 && st.drIt; if (drinking) { showIt = st.drIt; lower = 0; }
    const hk = showIt ? holdKind(showIt) : 'fist';
    // ---- cú vung: tiến độ 0..1 ----
    let f = this.swingPhase(st, t); const K = st.swK;
    const bk = hk === 'blade' ? st.blk || 0 : 0;
    // [w32feel] cú chém có đà cho kiếm / rìu / công cụ khi ĐÁNH: lấy đà → chém chéo qua tâm ngắm → vung quá → thu về; xen kẽ thuận/trái tay
    const melee = f >= 0 && !drinking && (K === 'slash' || K === 'heavy') && (hk === 'blade' || hk === 'tool' || hk === 'small');
    // trúng đòn (sát thương gây ra tăng trong lúc vung): khựng 55 ms (chí mạng 85 ms) đúng lúc lưỡi chém qua tâm + giật tay
    { const hn = p.hitConfN || 0, dd = p.dmgDealt || 0, nw = st.dmgP != null && (hn > st.hcP || (!hn && dd > st.dmgP + 0.01)); if (nw && f >= 0 && f < 0.5 && (K === 'slash' || K === 'heavy' || K === 'stab')) { st.hitPend = 1; st.hitC = hn ? !!p.hitConfC : !onG && (p.vy || 0) < 0; } st.dmgP = dd; st.hcP = hn; } // main.js đếm p.hitConfN khi đòn trúng (cả khi chơi online); thiếu thì dùng sát thương đã gây
    if (st.hitPend && (f < 0 || f > 0.75)) st.hitPend = 0;
    const kStrike = K === 'heavy' ? 0.44 : K === 'stab' ? 0.34 : 0.3;
    if (st.hitPend && f >= kStrike) { st.hitPend = 0; st.hit0 = t; st.hsE = t + (st.hitC ? 0.085 : 0.055); st.hitK = st.hitC ? 1.4 : 1; }
    if (t < st.hsE && f >= 0) { st.sw0 += dt; f = this.swingPhase(st, t); }
    const classic = f >= 0 && !drinking && !melee && (K === 'slash' || K === 'heavy' || K === 'mine' || K === 'place' || K === 'throw');
    const sw = classic ? f * (1 - bk) : 0, sq = Math.sqrt(sw), s1 = Math.sin(sq * Math.PI), s2 = Math.sin(sw * sw * Math.PI);
    // ---- ma trận góc nhìn thứ nhất (nhân phải như ngăn xếp ma trận cổ điển) ----
    const W = this.W; ident(W);
    const kf = clamp(aspect / 1.6, 0.55, 1); // màn hình hẹp: co quanh điểm nắm, kéo vào trong
    if (kf < 1) { tr(W, (hW - 0.467 * kf) * 0.72, -0.52, -0.72); sc(W, kf); tr(W, -0.56, 0.52, 0.72); }
    // cảm ứng: cr = phần bề ngang khung nhìn bị cụm nút ngón cái che (main.js tính từ --tcr) → dời vật cầm vào trong + nhích lên
    // để nằm giữa thanh vật phẩm và cụm nút (không bị nút Đánh/Đặt che mất)
    let tilt = 0; if (cr > 0) { const sx = clamp(cr * 2 - 0.3, 0.06, 0.34) / kf; const cx = kf < 1 ? FP_CRX_TAB : FP_CRX; tr(W, -sx * hW * 0.72 * cx, FP_CRY + sx * 0.12, 0); tilt = sx * 1.8 * FP_CRT; } else if (TOUCH) tr(W, -0.07, 0.04, 0); else tr(W, FP_PC_X, FP_PC_Y, 0);
    // nhún theo bước chân (biên độ 0.1 khi đi), nghiêng khi rơi, trễ khi xoay, khựng khi tiếp đất
    const fb = 0.1 * st.spd, bs = Math.sin(bob), bc = Math.cos(bob);
    tr(W, bs * fb * 0.5, -Math.abs(bc * fb) - st.land * 0.06, 0); rz(W, bs * fb * 3 * DEG); rx(W, Math.abs(Math.cos(bob - 0.2) * fb) * 5 * DEG); rx(W, st.cpit * DEG);
    rx(W, -lagP * 0.2); ry(W, -lagY * 0.2);
    // bị đánh: giật nghiêng
    const hf = (t - st.hurt0) / 0.38; if (hf >= 0 && hf < 1) { const k = Math.sin(hf * Math.PI) * (1 - hf); tr(W, 0, -0.05 * k, 0); rz(W, 0.14 * k * (st.hside || 1)); }
    // [w32feel] trúng đòn: tay giật ngược lại + rung nhanh tắt dần (0,16 s)
    { const ha = (t - st.hit0) / 0.16; if (ha >= 0 && ha < 1) { const k = (1 - ha) * (1 - ha) * (st.hitK || 1); tr(W, 0.012 * k, 0.018 * k, 0.03 * k); rz(W, Math.sin(ha * 40) * 0.035 * k); } }
    // [w32feel] to hơn một chút, rõ trên mọi thiết bị (điện thoại phóng nhiều hơn – màn nhỏ); nâng đồ mới lên kèm nghiêng
    { const g = TOUCH ? (kf < 1 ? FP_BIG_TAB : FP_BIG_PH) : FP_BIG_PC; tr(W, 0.56, -0.52, -0.72); sc(W, g); tr(W, -0.56, 0.52, 0.72); }
    const uvt = this.skinSlot(slot, p.skin, p.team, p.armor || 0, p.tone || 0);
    if (hk === 'fist' || hk === 'shield') {
      if (hk === 'shield') { r.model({ uvt: UVT0 }); this.fpShield(p, st, hW, hH, Math.min(hH, hW / 1.3), uvt, showIt.id); }
      // tay không: cánh tay đưa chéo lên, cú đấm vươn vào giữa rồi thu về
      tr(W, -0.3 * s1, 0.4 * Math.sin(sq * Math.PI * 2), -0.4 * Math.sin(sw * Math.PI));
      tr(W, 0.64, -0.6 - 0.6 * lower, -0.72); ry(W, 45 * DEG); ry(W, s1 * 70 * DEG); rz(W, -s2 * 20 * DEG); if (lower) rx(W, -lower * 25 * DEG);
      tr(W, -1, 3.6, 3.5); rz(W, 120 * DEG); rx(W, 200 * DEG); ry(W, -135 * DEG); tr(W, 5.6, 0, 0);
      sc(W, 1 / 16); tr(W, -6, 2, 0); rz(W, Math.PI); sc(W, 1 / P); // khớp vai → lưới cánh tay (đơn vị PX, trục Y hướng lên)
      this._uv1 = this._uv1 || { uvt: null }; this._uv1.uvt = uvt; r.model(this._uv1); r.draw(this.ch.arm, W, this.skinTex); r.model(UVM0);
      return;
    }
    if (!showIt || showIt.id === 'fist') return;
    const h = this.heldMesh(showIt, p.team);
    const inf = h.cube ? null : this.itemInfo(showIt.id, p.team), len = inf ? inf.len || 1 : 1, kmax = 1 / 16 / P;
    // vệt chém: 2 bóng mờ phát sáng của lưỡi ở các pha trước (chỉ trong đoạn chém, tắt ở mức Mượt)
    const trail = melee && bk < 0.01 && !this.lo && !h.cube ? 2 : 0, W0 = this.W0; if (trail) cp(W0, W);
    const KF = melee ? (K === 'heavy' ? SW_HV : st.side > 0 ? SW_FH : SW_BH) : null;
    for (let gp = trail; gp >= 0; gp--) {
      const fg = gp ? f - gp * (K === 'heavy' ? 0.05 : 0.04) : f;
      if (gp && (fg < KF[8] + 0.04 || fg > KF[24])) continue; if (trail) cp(W, W0);
      // uống / ăn: đưa lên miệng, rung nhẹ, hạ xuống mềm ở cuối
      if (drinking) {
        const left = (1 - drF) * 15, f1 = 1 - drF; const sh = f1 >= 0.8 ? 0 : Math.abs(Math.cos(left / 4 * Math.PI) * 0.1);
        const f3 = (1 - Math.pow(f1, 27)) * (drF > 0.86 ? 1 - sm((drF - 0.86) / 0.14) : 1);
        tr(W, 0, sh * f3, 0); tr(W, f3 * 0.6, f3 * -0.5, 0); ry(W, f3 * 90 * DEG); rx(W, f3 * 10 * DEG); rz(W, f3 * 30 * DEG);
      } else if (sw > 0) tr(W, -0.4 * s1, 0.2 * Math.sin(sq * Math.PI * 2), -0.2 * Math.sin(sw * Math.PI)); // tay đưa vào giữa – lên – về
      const S6 = SWP; if (KF) { kfEval(KF, fg, S6); const m = 1 - bk; tr(W, S6[0] * m, S6[1] * m, S6[2] * m); }
      // [combat] đâm thẳng (dao găm, đinh ba, lao, giáo): rút về rồi phóng thẳng vào tâm
      if (f >= 0 && K === 'stab' && !drinking) { const a = stabCurve(f), ap = Math.max(a, 0); tr(W, -0.22 * ap, 0.1 * ap, -0.32 * a); }
      tr(W, 0.56, -0.52 - 0.6 * lower, -0.72); if (tilt) rz(W, tilt); ry(W, 45 * DEG); // cảm ứng: dời vào trong thì nghiêng bù để lưỡi vẫn chéo như cầm bình thường
      if (lower) { rx(W, -lower * 30 * DEG); rz(W, rise * 12 * DEG); } // [w32feel] đổi đồ: chúi xuống khi hạ, nghiêng nhẹ khi nâng
      if (KF) { const m = (1 - bk) * DEG; ry(W, S6[4] * m); rz(W, S6[5] * m); rx(W, S6[3] * m); }
      else { ry(W, -s2 * 20 * DEG); rz(W, -s1 * 20 * DEG); rx(W, -s1 * 80 * DEG); }
      if (f >= 0 && K === 'stab' && !drinking) { const ap = Math.max(stabCurve(f), 0); rx(W, -ap * 50 * DEG); ry(W, ap * 25 * DEG); }
      if (f >= 0 && K === 'shoot' && !drinking) { const a = (1 - f) * (1 - f); tr(W, 0, 0.03 * a, 0.12 * a); rx(W, (hk === 'xbow' ? 14 : 6) * DEG * a); }
      sc(W, 0.4);
      // đỡ kiếm: lưỡi dựng chéo trước ngực
      if (bk > 0.01) { tr(W, -0.5 * bk, 0.2 * bk, 0); ry(W, 30 * DEG * bk); rx(W, -80 * DEG * bk); ry(W, 60 * DEG * bk); }
      // cung: nghiêng vào giữa, kéo dây thì lùi về má và run khi căng
      let k = 0;
      if (hk === 'bow') {
        const ds = st.ds; k = ds; const pw = Math.min(1, (ds * ds + ds * 2) / 3);
        rz(W, -18 * DEG); ry(W, -12 * DEG); rx(W, -8 * DEG); tr(W, -0.9, 0.2, 0);
        if (pw > 0.1) tr(W, 0, Math.sin((t * 20 - 0.1) * 1.3) * (pw - 0.1) * 0.01 * 3, 0);
        tr(W, 0, 0, pw * 0.1); W[8] *= 1 + pw * 0.2; W[9] *= 1 + pw * 0.2; W[10] *= 1 + pw * 0.2;
      }
      if (h.cube) { r.draw(h.mesh, W, this.atlasTex); return; } // khối: lập phương 0,4 xoay 45° – thấy một góc cạnh
      // biến đổi hiển thị của vật cầm tay ở góc nhìn thứ nhất
      const I = this.C; cp(I, W);
      if (hk === 'xbow') { ry(I, -45 * DEG); tr(I, -0.2, 0.42, 0.2); ry(I, 4 * DEG); rx(I, -84 * DEG); sc(I, Math.min(kmax, 1.25 / len)); }
      else {
        tr(I, 0, 4 / 16, 2 / 16); ry(I, -135 * DEG); rz(I, 25 * DEG); sc(I, 1.7);
        // cỡ như hình vật phẩm 16×16 của thể loại gốc: chiều dài mô hình voxel quy về ~1,25 ô hình (kiếm/công cụ) – không phóng to đồ nhỏ
        if (hk === 'bow') { rz(I, 225 * DEG); sc(I, Math.min(kmax, 1.2 / len)); }
        else if (hk === 'blade' || hk === 'tool') { tr(I, -0.28, -0.28, 0); rz(I, -45 * DEG); sc(I, Math.min(kmax, (hk === 'tool' ? 1.12 : 1.3) / len)); }
        else { tr(I, 0, 0.16, 0); sc(I, Math.min(kmax, 0.72 / len)); tr(I, -inf.c[0], -inf.c[1], -inf.c[2]); } // vật nhỏ (bình, quả cầu, bom…): đặt giữa hình như vật phẩm phẳng của thể loại gốc
      }
      if (gp) { // bóng mờ: cộng màu, không ghi độ sâu → lưỡi thật vẽ sau đè lên
        const GM = this._gm || (this._gm = { alpha: 0, emis: 0.75, tint: [1, 1, 1, 0.35] }); GM.alpha = gp === 1 ? 0.34 : 0.17;
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); r.model(GM); r.draw(h.mesh, I, this.atlasTex);
        gl.depthMask(true); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); r.model(FPM0); continue;
      }
      const emis = showIt.kind === 'wand' || showIt.id === 'fireball' ? 0.35 : showIt.glow || 0; if (emis) { this._em = this._em || { emis: 0 }; this._em.emis = emis; r.model(this._em); } // [arsenal] glow
      // cung đang kéo: chuyển dần sang tư thế ngắm – cung dựng nghiêng trước mặt, mũi tên song song trục nhìn (−Z)
      // nên đường tên hội tụ đúng vào tâm ngắm (điểm tụ của phép chiếu = giữa màn hình)
      if (hk === 'bow' && k > 0.01) this.bowAim(I, k, t, bob, st.spd, hW, lagY, lagP, cr);
      r.draw(h.mesh, I, this.atlasTex); if (emis) r.model(EM0);
      if (hk === 'bow') this.bowString(I, k, this.hasArrow(p, game));
    }
  }
  bowAim(I, k, t, bob, spd, hW, lagY, lagP, cr) {
    const a = sm(clamp(k * 2.2, 0, 1)), A = this.A, S = Math.hypot(I[0], I[1], I[2]) * 0.62;
    const pw = Math.min(1, (k * k + k * 2) / 3), sh = pw > 0.3 ? Math.sin(t * 26) * (pw - 0.3) * 0.004 : 0;
    const tau = -0.42, cs = Math.cos(tau), sn = Math.sin(tau), fb = 0.04 * spd;
    // trục cục bộ của khung cung: X = hướng dây→lưng cung (mũi tên chĩa về −X), Y = dọc thân cung
    A[0] = 0; A[1] = 0; A[2] = S; A[3] = 0;
    A[4] = -sn * S; A[5] = cs * S; A[6] = 0; A[7] = 0;
    A[8] = -cs * S; A[9] = -sn * S; A[10] = 0; A[11] = 0;
    A[12] = Math.min(0.24, hW * 0.15) * (cr > 0 ? 0.62 : 1) + Math.sin(bob) * fb * 0.4 + lagY * 0.03; A[13] = (cr > 0 ? -0.12 : -0.16) + sh - Math.abs(Math.cos(bob)) * fb * 0.4 + lagP * 0.03; A[14] = -0.5 - pw * 0.03; A[15] = 1;
    for (let i = 0; i < 16; i++) I[i] += (A[i] - I[i]) * a;
  }
  hasArrow(p, game) { return !game || !game.count || (game.hasAmmo ? game.hasAmmo(p) : game.count(p, 'arrow') > 0); } // [arsenal]
  fpShield(p, st, hW, hH, u, uvt, id = 'shield') {
    const r = this.r, M = this.M; const k = st.shS; const d = 0.9;
    const x = (-hW + lerp(0.5, 1.2, k) * u) * d, y = (-hH + lerp(0.42, 0.85, k) * u) * d, z = -d * lerp(1, 0.9, k);
    ident(M); tr(M, x, y, z); ry(M, lerp(0.55, 0.12, k)); rx(M, lerp(-0.2, 0, k)); rz(M, lerp(-0.12, 0, k)); sc(M, u * d * lerp(0.62, 0.78, k) * (id === 'shield2' ? 0.8 : 1));
    // tay trái phía sau khiên
    const A = this.R; cp(A, M); bas(A, [0.85, 0.4, 0.3], [-0.3, -0.45, 0.85]); tr(A, 0, 7 * P, 0);
    r.model({ uvt }); r.draw(this.ch.arm, A, this.skinTex); r.model({ uvt: [1, 1, 0, 0] });
    ry(M, Math.PI); // [gear2] mặt trước khiên (núm, màu đội) hướng ra ngoài; người cầm nhìn thấy mặt sau có quai và tay nắm
    r.draw(this.item(id, p.team), M, this.atlasTex);
  }
}

const kExp = (r) => 1 - Math.exp(-kExp.dt * r); kExp.dt = 0;
const CAPE_S = 1; // chiều xoay trục X để gấu áo choàng hất ra sau lưng (+z)
const GC = [0.37, 0.91, 1], GE = [0.22, 0.88, 0.48];
const ZT = [0, 0, 0, 0], UVT0 = [1, 1, 0, 0], WU = (15 * 16 + 8) / 256, IDM = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
// ---------- mô hình tài nguyên rơi (thỏi kim loại, tinh thể) ----------
function ingot(V, c, li, dk, md) {
  V.box(-4, 0, -2, 4, 0, 2, (x, y, z) => (z === -2 || x === 4 ? dk : md));
  V.box(-4, 1, -2, 4, 1, 2, (x, y, z) => (z === -2 ? (x & 1 ? c : md) : x === -4 || z === 2 ? li : c));
  V.box(-3, 2, -1, 3, 2, 1, (x, y, z) => (Math.abs(x) <= 1 && z === 0 ? md : z === -1 ? c : li));
}
const RES_VOX = {
  iron: (V) => ingot(V, '#d4dae1', '#f6f9fb', '#7d8692', '#aab3be'),
  gold: (V) => ingot(V, '#f7c53c', '#fff3a8', '#a8700c', '#dca226'),
  crys: (V) => { for (let y = -5; y <= 5; y++) { const r = 3 - Math.floor(Math.abs(y) * 0.6); for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.abs(x) + Math.abs(z) <= r + 1) V.set(x, y, z, y > 1 ? '#e6feff' : (x + z > 0 ? '#3ac6ec' : y > -2 ? '#8eeaff' : '#5ad8f6')); } },
  gem: (V) => { V.box(-2, -4, -1, 2, 4, 1, (x, y, z) => (Math.abs(y) === 4 ? '#7ef0a0' : x === -2 || z === -1 ? '#5fe08a' : x === 2 ? '#1a9a4a' : '#2cc463')); V.box(-3, -2, -1, 3, 2, 1, (x, y, z) => (x === -3 ? '#8ff6b4' : x === 3 ? '#14803c' : z === -1 && y > 0 ? '#b8ffd0' : '#2cc463')); },
};
const FP_FOV = 70 * Math.PI / 180, DEG = Math.PI / 180; // [tgplay] tay góc nhìn thứ nhất: FOV cố định như thể loại gốc
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function holdKind(it) {
  if (!it || it.id === 'fist') return 'fist';
  if (it.hold) return it.hold; // [arsenal]
  const k = it.kind;
  if (k === 'block' || k === 'tnt') return 'block';
  if (k === 'bow') return 'bow'; if (k === 'xbow') return 'xbow'; if (k === 'shield') return 'shield';
  if (k === 'melee') return it.id === 'baxe' || it.id === 'hammer' ? 'tool' : 'blade';
  if (k === 'wand') return 'blade';
  if (k === 'pick' || k === 'axe' || k === 'shears' || k === 'hook') return 'tool';
  return 'small';
}
// ---------- tiện ích ma trận (nhân phải tại chỗ, không cấp phát) ----------
// [w32feel] cỡ vật cầm góc nhìn thứ nhất theo thiết bị (máy tính / điện thoại / máy tính bảng) + dời trên cảm ứng
const FP_BIG_PC = 1.02, FP_BIG_PH = 1.06, FP_BIG_TAB = 1.04, FP_CRX = 0.78, FP_CRX_TAB = 1.08, FP_PC_X = -0.05, FP_PC_Y = 0.07, FP_CRY = 0.1, FP_CRT = 0.85;
const FPM0 = { tint: [1, 0.15, 0.1, 0], alpha: 1, emis: 0 }, UVM0 = { uvt: [1, 1, 0, 0] }, EM0 = { emis: 0 };
// [w32feel] khung hình cú chém: mỗi khoá 8 số = [thời điểm, x, y, z, rx°, ry°, rz°, kiểu dễ của đoạn TỚI khoá này]
// kiểu dễ: 0 tuyến tính · 1 chậm dần (lấy đà) · 2 nhanh dần rồi chậm (chém) · 3 chậm dần mạnh (vung quá) · 4 mượt hai đầu (thu về)
const SW_FH = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.12, 0.3, 0.06, 25, 0, -45, 1, 0.3, -0.3, -0.04, -0.2, -78, 0, 0, 2, 0.48, -0.38, -0.1, -0.18, -92, 0, 5, 3, 1, 0, 0, 0, 0, 0, 0, 4]);
const SW_BH = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.1, 0.04, 0.04, 40, 0, 20, 1, 0.3, -0.3, 0.22, -0.2, -55, 0, -10, 2, 0.48, -0.36, 0.24, -0.18, -62, 0, -12, 3, 1, 0, 0, 0, 0, 0, 0, 4]);
const SW_HV = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0.24, 0.14, 0.38, 0.08, 30, 0, -60, 1, 0.44, -0.3, -0.1, -0.24, -85, 0, 10, 2, 0.6, -0.38, -0.18, -0.2, -100, 0, 15, 3, 1, 0, 0, 0, 0, 0, 0, 4]);
export const FEEL = { kfEval: (K, f, o) => kfEval(K, f, o), keys: () => ({ SW_FH, SW_BH, SW_HV, TP_SL, TP_HV }), equip: (st, t) => Scene.prototype.equip.call(null, st, t), dur: () => EQ_DOWN + EQ_UP }; // [w32feel] cho kiểm thử thuần
const SWP = new Float32Array(6), TPP = new Float32Array(6);
// [w32feel] cú chém góc nhìn thứ ba: [t, Δtay lên, Δtay ngang, Δtay dang, xoay thân, cúi thân, 0, kiểu dễ]
const TP_SL = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0.12, 2.0, 0.55, -0.15, 0.3, -0.05, 0, 1, 0.32, 0.85, -0.95, 0.1, -0.42, 0.12, 0, 2, 0.5, 0.55, -1.1, 0.12, -0.5, 0.1, 0, 3, 1, 0, 0, 0, 0, 0, 0, 4]);
const TP_HV = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0.24, 2.7, 0.2, -0.1, 0.2, -0.18, 0, 1, 0.46, 0.55, -0.35, 0.05, -0.25, 0.3, 0, 2, 0.62, 0.35, -0.45, 0.05, -0.3, 0.32, 0, 3, 1, 0, 0, 0, 0, 0, 0, 4]);
const EASE = [(x) => x, (x) => 1 - (1 - x) * (1 - x), (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x)), (x) => 1 - (1 - x) * (1 - x) * (1 - x), (x) => x * x * (3 - 2 * x)];
function kfEval(K, f, o) {
  if (f <= 0) { o.fill(0); return o; } let i = 8; while (i < K.length - 8 && K[i] < f) i += 8;
  const t0 = K[i - 8], t1 = K[i], e = EASE[K[i + 7]](Math.min(1, Math.max(0, (f - t0) / (t1 - t0 || 1))));
  for (let j = 0; j < 6; j++) o[j] = K[i - 7 + j] + (K[i + 1 + j] - K[i - 7 + j]) * e; return o;
}
const EQ = { lower: 0, prev: false, rise: 0 }, EQ_DOWN = 0.075, EQ_UP = 0.11;
const eob = (x) => { const c = 1.2, y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; }; // ease-out-back (vượt ~4 %)
const sm = (x) => x * x * (3 - 2 * x), eo = (x) => 1 - (1 - x) * (1 - x) * (1 - x), eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
// [combat] đường cong đâm: rút về (âm) → phóng nhanh (1) → thu về chậm
const stabCurve = (f) => (f < 0.2 ? -0.35 * sm(f / 0.2) : f < 0.42 ? -0.35 + 1.35 * eo((f - 0.2) / 0.22) : 1 - eio((f - 0.42) / 0.58));
const mixv = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
function angDiff(a, b) { let d = (b - a) % 6.283185307; if (d > Math.PI) d -= 6.283185307; if (d < -Math.PI) d += 6.283185307; return d; }
function cp(o, a) { o.set(a); return o; }
function tr(m, x, y, z) { m[12] += m[0] * x + m[4] * y + m[8] * z; m[13] += m[1] * x + m[5] * y + m[9] * z; m[14] += m[2] * x + m[6] * y + m[10] * z; return m; }
function sc(m, s) { for (let i = 0; i < 3; i++) { m[i] *= s; m[4 + i] *= s; m[8 + i] *= s; } return m; }
function rx(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const y = m[4 + i], z = m[8 + i]; m[4 + i] = c * y + s * z; m[8 + i] = -s * y + c * z; } return m; }
function ry(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = m[i], z = m[8 + i]; m[i] = c * x - s * z; m[8 + i] = s * x + c * z; } return m; }
function rz(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = m[i], y = m[4 + i]; m[i] = c * x + s * y; m[4 + i] = -s * x + c * y; } return m; }
// đổi cơ sở: trục X/Y cục bộ → xv/yv (trong khung hiện tại), Z = X × Y (trực chuẩn hoá)
function bas(m, xv, yv) {
  const Y = nrm(yv); let X = [xv[0], xv[1], xv[2]]; const d = X[0] * Y[0] + X[1] * Y[1] + X[2] * Y[2]; X = nrm([X[0] - Y[0] * d, X[1] - Y[1] * d, X[2] - Y[2] * d]);
  const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
  for (let i = 0; i < 3; i++) { const a = m[i], b = m[4 + i], c = m[8 + i]; m[i] = a * X[0] + b * X[1] + c * X[2]; m[4 + i] = a * Y[0] + b * Y[1] + c * Y[2]; m[8 + i] = a * Z[0] + b * Z[1] + c * Z[2]; }
  return m;
}
// ---------- xem trước nhân vật 3/4 (canvas 2D, chiếu song song): hộp có vân da + phụ kiện voxel ----------
export function drawPreview(cv, skinId, tone = 0, team = 1, armor = 0, yaw = -0.55) {
  const x = cv.getContext('2d'); const W = cv.width, H = cv.height;
  const tex = document.createElement('canvas'); tex.width = tex.height = 64; paintSkin(tex.getContext('2d'), 0, 0, skinId, team, armor, tone, 3);
  const shade = (k) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const d = tex.getContext('2d').getImageData(0, 0, 64, 64); for (let i = 0; i < d.data.length; i += 4) { d.data[i] *= k; d.data[i + 1] *= k; d.data[i + 2] *= k; } g.putImageData(d, 0, 0); return c; };
  const TX = { front: tex, left: shade(0.72), right: shade(0.72), top: shade(1.12) };
  const al = 0.32, cf = Math.cos(yaw), sf = Math.sin(yaw), ca = Math.cos(al), sa = Math.sin(al);
  const s = Math.min(W / 24, H / 45), cx = W / 2, cy = H - 3.2 * s;
  const pr = (X, Y, Z) => { const xp = X * cf + Z * sf, zp = -X * sf + Z * cf; return [cx - xp * s, cy - (Y * ca + zp * sa) * s, zp * ca - Y * sa]; };
  const dir = (X, Y, Z) => { const a = pr(X, Y, Z), o = pr(0, 0, 0); return [a[0] - o[0], a[1] - o[1]]; };
  const items = [];
  // hộp kiểu da: [x0,y0,z0,x1,y1,z1] (đơn vị px da), khoá bố cục, độ phồng
  const box = (b, key, inf = 0) => {
    const [u, v, w, h, d] = SKIN_UV[key]; const [x0, y0, z0, x1, y1, z1] = [b[0] - inf, b[1] - inf, b[2] - inf, b[3] + inf, b[4] + inf, b[5] + inf];
    const sx = (x1 - x0) / w, sy = (y1 - y0) / h, sz = (z1 - z0) / d;
    const F = [['front', [x1, y1, z0], [-sx, 0, 0], [0, -sy, 0], [u + d, v + d, w, h], [0, 0, -1]], ['left', [x0, y1, z0], [0, 0, sz], [0, -sy, 0], [u + d + w, v + d, d, h], [-1, 0, 0]], ['right', [x1, y1, z1], [0, 0, -sz], [0, -sy, 0], [u, v + d, d, h], [1, 0, 0]], ['top', [x1, y1, z1], [-sx, 0, 0], [0, 0, -sz], [u + d, v, w, d], [0, 1, 0]]];
    for (const [k, O, U, V, R, n] of F) {
      const nz = -n[0] * sf + n[2] * cf; const nzz = nz * ca - n[1] * sa; if (nzz >= -0.01) continue; // mặt quay đi
      const c = [O[0] + (U[0] * R[2] + V[0] * R[3]) / 2, O[1] + (U[1] * R[2] + V[1] * R[3]) / 2, O[2] + (U[2] * R[2] + V[2] * R[3]) / 2];
      items.push({ z: pr(c[0], c[1], c[2])[2] - inf * 0.01, f: () => { const o = pr(O[0], O[1], O[2]), a = dir(U[0], U[1], U[2]), b2 = dir(V[0], V[1], V[2]); x.setTransform(a[0], a[1], b2[0], b2[1], o[0], o[1]); x.drawImage(TX[k], R[0], R[1], R[2], R[3], 0, 0, R[2], R[3]); } });
    }
  };
  const P = [['leg', [0, 0, -2, 4, 12, 2]], ['lleg', [-4, 0, -2, 0, 12, 2]], ['body', [-4, 12, -2, 4, 24, 2]], ['arm', [4, 12, -2, 8, 24, 2]], ['larm', [-8, 12, -2, -4, 24, 2]]];
  for (const [k, b] of P) { box(b, k); box(b, k === 'body' ? 'body2' : k === 'leg' ? 'leg2' : k === 'lleg' ? 'lleg2' : k === 'arm' ? 'arm2' : 'larm2', 0.3); }
  box([-4, 24, -4, 4, 32, 4], 'head'); box([-4, 24, -4, 4, 32, 4], 'hat', 0.5);
  // phụ kiện voxel: tô từng tứ giác theo màu đỉnh + ánh sáng
  const acc = buildAccessory(skinId, team); const L = [0.45, 0.8, -0.4];
  const cape = buildCape(skinId, team), CA = 0.14, cc = Math.cos(CA), cs2 = Math.sin(CA); // [w31gfx] áo choàng (nghiêng nhẹ ra sau)
  if (cape) for (let j = 0; j < cape.v.length; j += 11) { const y = cape.v[j + 1], z = cape.v[j + 2]; cape.v[j + 1] = y * cc - z * cs2 + 12 * PX; cape.v[j + 2] = -y * cs2 + z * cc + 2.35 * PX; const ny = cape.v[j + 4], nz = cape.v[j + 5]; cape.v[j + 4] = ny * cc - nz * cs2; cape.v[j + 5] = -ny * cs2 + nz * cc; }
  for (const [m, oy] of [[acc.head, 24], [acc.body, 12], [cape, 12]]) {
    if (!m) continue; const v = m.v;
    for (let q = 0; q < v.length / 44; q++) {
      const o = q * 44; const n = [v[o + 3], v[o + 4], v[o + 5]]; const nz = (-n[0] * sf + n[2] * cf) * ca - n[1] * sa; if (nz >= -0.01) continue;
      const pts = []; let zc = 0; for (let k = 0; k < 4; k++) { const j = o + k * 11; const p = pr(v[j] / PX, v[j + 1] / PX + oy, v[j + 2] / PX); pts.push(p); zc += p[2] / 4; }
      const li = 0.72 + 0.3 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]); const col = 'rgb(' + [8, 9, 10].map((i) => Math.min(255, v[o + i] * li * 255) | 0).join(',') + ')';
      items.push({ z: zc - 0.02, f: () => { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 0.6; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < 4; k++) x.lineTo(pts[k][0], pts[k][1]); x.closePath(); x.fill(); x.stroke(); } });
    }
  }
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = false;
  // bóng dưới chân
  const g = x.createRadialGradient(cx, cy + 2, 0, cx, cy + 2, 8 * s); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.save(); x.translate(cx, cy + 2); x.scale(1, 0.35); x.translate(-cx, -cy - 2); x.fillRect(cx - 8 * s, cy - 8 * s, 16 * s, 16 * s); x.restore();
  items.sort((a, b) => b.z - a.z); for (const it of items) it.f();
  x.setTransform(1, 0, 0, 1, 0, 0);
}
// [tg] ghép nhiều lưới (11 float/đỉnh: vị trí, pháp tuyến, uv, màu) – mỗi phần chỉ dời (x,y,z)
function mergeParts(list) {
  let nv = 0, ni = 0; for (const [d] of list) { nv += d.v.length; ni += d.i.length; }
  const v = new Float32Array(nv), i = new Uint16Array(ni); let ov = 0, oi = 0;
  for (const [d, x, y, z] of list) { const base = ov / 11; v.set(d.v, ov); for (let k = ov; k < ov + d.v.length; k += 11) { v[k] += x; v[k + 1] += y; v[k + 2] += z; } for (let k = 0; k < d.i.length; k++) i[oi + k] = d.i[k] + base; ov += d.v.length; oi += d.i.length; }
  return { v, i };
}
