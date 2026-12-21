// Thủ Giường – dựng cảnh: nhân vật khối, vật phẩm, giường, đạn, hạt, tay cầm góc nhìn thứ nhất
import { buildCharacter, buildSprite, buildBlock, buildCrack, buildBed, buildGem, buildUnit, buildShadow, buildOutline, buildItem, buildAccessory, Vox, PX } from './models.js';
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
    this.vms = new Map(); this.itm = new Map(); this.Pm = m4(); this.W = m4(); this.SG = m4(); this.body = m4(); this.head = m4(); this.arm = m4(); this.larm = m4();
  }
  sprite(id, team = 0) { const k = id + ':' + (ITEMS[id] && ITEMS[id].sprite === 'shield' ? team : 0); let m = this.spr.get(k); if (!m) { m = this.r.mesh(buildSprite(id, team)); this.spr.set(k, m); } return m; }
  block(b) { let m = this.blk.get(b); if (!m) { m = this.r.mesh(buildBlock(b)); this.blk.set(b, m); } return m; }
  // ô da cho một thực thể (theo khoá skin/đội/giáp)
  skinSlot(slot, skin, team, armor, tone) {
    const key = skin + '|' + team + '|' + armor + '|' + tone;
    if (this.skinKeys[slot] !== key) { this.skinKeys[slot] = key; paintSkin(this.skinCtx, (slot % 8) * 64, (slot >> 3) * 64, skin, team, armor, tone, slot); this.skinDirty = true; }
    return [1 / 8, 1 / 8, (slot % 8) / 8, (slot >> 3) / 8];
  }
  flushSkins() { if (this.skinDirty) { this.r.updateTexture(this.skinTex, this.skinCv); this.skinDirty = false; } }
  // ---------- hạt: bể SoA không cấp phát; mỗi hạt là khối nhỏ (chỉ 3 mặt hướng về máy ảnh) ----------
  // 20 float/hạt: x y z vx vy vz life max size grow r g b grav drag u0 v0 us flags –
  pInit() {
    const N = 1400; this.PN = N; this.P = new Float32Array(N * 20); this.pn = 0; this.pw = 0;
    const NB = N + 256; this.pv = new Float32Array(NB * 12 * 11); this.pi = new Uint16Array(NB * 18);
    for (let q = 0; q < NB * 3; q++) { const b = q * 4, o = q * 6; this.pi[o] = b; this.pi[o + 1] = b + 1; this.pi[o + 2] = b + 2; this.pi[o + 3] = b; this.pi[o + 4] = b + 2; this.pi[o + 5] = b + 3; }
    this.corpses = []; this.stuck = []; this.cst = new Map(); this.emitAcc = 0; this.imm = new Float32Array(256 * 7); this.imN = 0;
  }
  get lo() { return this.r.q === 0; }
  set parts(_) { this.pn = 0; this.pw = 0; this.corpses.length = 0; } // main.newGame: xoá hết hiệu ứng
  get parts() { return { length: this.pn }; }
  emit(x, y, z, vx, vy, vz, life, size, r, g, b, grav, drag, flags, tile, grow) {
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
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random(); const s = spd * (0.3 + Math.random() * 0.8); const c = shade * (0.8 + Math.random() * 0.4); this.emit(x + (Math.random() - 0.5) * 0.4, y + (Math.random() - 0.5) * 0.4, z + (Math.random() - 0.5) * 0.4, Math.cos(a) * s, b * s * 0.6 + 0.6, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.6), c, c, c * 1.03, -1.2, 1.6, 0, -1, 1.6); }
  }
  // tia lửa phát sáng (trúng đòn, ngòi nổ, máy phát)
  sparks(x, y, z, col, n, spd, life = 0.35, size = 0.05, grav = 9) {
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
    if (!nq) return;
    this.r.model({ emis: emis ? 1 : 0, tint: ZT, alpha: 1, uvt: UVT0 });
    this.r.drawDyn(v, nv, this.pi, nq * 6, null, this.atlasTex);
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
      if (d.dead) continue; const it = ITEMS[d.id]; if (!it || !this.visible(d.x, d.y + 0.4, d.z, 0.6)) continue; const t = t0 + d.spin; const yb = d.y + 0.3 + Math.sin(t * 2.6) * 0.07;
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
  dropShadows(drops) {
    if (this.lo) return; const r = this.r; r.model({ alpha: 0.38, tint: ZT, emis: 0 });
    for (const d of drops) { if (d.dead || !this.visible(d.x, d.y, d.z, 0.4)) continue; trs(this.M, d.x, d.y + 0.012, d.z, 0, 0, 0, 0.42, 1, 0.42); r.draw(this.shadow, this.M, this.atlasTex); }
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
    if (id !== st.id) { if (!(t - st.dr0 < 0.75 && st.drIt)) { st.prevId = st.id; st.prevIt = st.it; st.eq0 = t; } st.id = id; }
    st.it = it;
    // cú vung mới
    const n = p.swingN || 0;
    if (n !== st.swN) {
      st.swN = n; const k = it ? (it.anim || (it.id === 'spear' ? 'stab' : it.kind)) : 'melee'; // [arsenal] it.anim; [combat] giáo dài cũng đâm
      if (p.mine) { st.swK = 'mine'; st.swD = 0.25; }
      else if (k === 'block' || k === 'tnt' || k === 'trap' || k === 'place') { st.swK = 'place'; st.swD = 0.2; }
      else if (k === 'throw' || k === 'wand' || k === 'hook') { st.swK = 'throw'; st.swD = 0.34; }
      else if (k === 'mine') { st.swK = 'mine'; st.swD = 0.2; } // [arsenal]
      else if (k === 'bow' || k === 'xbow') { st.swK = 'shoot'; st.swD = k === 'xbow' ? 0.36 : 0.22; }
      else if (k === 'stab') { st.swK = 'stab'; st.swD = 0.27; } // [combat] đâm thẳng: dao găm, đinh ba, lao
      else { const cd = it && it.cd ? it.cd : 0.35; st.swK = cd >= 0.8 ? 'heavy' : 'slash'; st.swD = cd > 0.5 ? clamp(cd * 0.74, 0.3, 0.66) : 0.3; st.side = -st.side; }
      // [combat] như thể loại gốc: bấm khi cú vung chưa quá nửa thì giữ nguyên cú đang vung (bấm nhanh không làm tay giật); quá nửa thì vung lại
      const f = (t - st.sw0) / st.swD; const light = st.swK === 'slash' || st.swK === 'stab';
      if (light && f > 0 && f < 0.5) { /* giữ */ } else st.sw0 = (f > 0 && f < 1 && st.swK !== 'mine') ? t - st.swD * 0.08 : t;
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
    return c;
  }
  // lưới nhân vật theo bộ trang phục (lớp ngoài bỏ mặt trống)
  // (phụ kiện 3D – nón, sừng, vương miện, ba lô… – gộp sẵn vào lưới đầu/thân theo đội)
  chFor(skin, armored, team) {
    const k = skin + (armored ? '|a' : '|') + team; let c = this.chm.get(k);
    if (!c) { const d = buildCharacter(skinMask(skin, armored), buildAccessory(skin, team)); c = {}; for (const q in d) c[q] = this.r.mesh(d[q]); this.chm.set(k, c); }
    return c;
  }
  character(p, game, slot, opt = {}) {
    const r = this.r, M = this.M, root = this.A, tmp = this.C, t = r.time;
    const team = p.team, hurt = opt.dead != null ? 0.35 * Math.max(0, 1 - opt.dead * 2) : p.hurtT > 0 ? 0.36 * Math.sqrt(Math.min(1, p.hurtT / 0.3)) : 0; // [combat] chớp đỏ 0,3 s, nhẹ hơn
    const uvt = this.skinSlot(slot, p.skin, team, p.armor || 0, p.tone || 0);
    const ghost = p.eff && p.eff.invis && !p.eff.revealed;
    const alpha = ghost ? (opt.ally ? 0.35 : 0) : 1;
    if (alpha <= 0 && !opt.showHeld) return;
    if (!this.visible(p.x, p.y + 1, p.z, 1.6)) return;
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
    let twist = 0; if (stabA) twist = -0.22 * Math.max(0, stabA); else if (f >= 0 && (st.swK === 'slash' || st.swK === 'heavy')) { const w = st.swK === 'heavy' ? 0.32 : 0.16; twist = f < w ? -0.25 * sm(f / w) : f < 0.55 ? -0.25 + 0.6 * eo((f - w) / (0.55 - w)) : 0.35 * (1 - eio((f - 0.55) / 0.45)); }
    const lean = sneak * 0.45 + run * 0.13 - hk0 * 0.32 + air * 0.05;
    trs(tmp, 0, 12 * P, 0, twist + Math.sin(ph) * 0.06 * amp, -lean, Math.sin(ph) * 0.025 * amp + (hk0 * 0.12 * (cs.hs || 1)), 1, 1, 1); const body = this.body; mul(body, root, tmp); r.draw(ch.body, body, this.skinTex);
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
      if (st.swK === 'slash' || st.swK === 'heavy') { const w = st.swK === 'heavy' ? 0.32 : 0.16; const up = f < w ? sm(f / w) : f < 0.5 ? 1 - eo((f - w) / (0.5 - w)) : 0; const sk = f < w ? 0 : f < 0.5 ? eo((f - w) / (0.5 - w)) : 1 - eio((f - 0.5) / 0.5); rArm += 1.9 * up + 0.75 * sk; rArmY = 0.6 * sk; rArmZ = 0.05 + 0.3 * sk; lArm += 0.3 * sk; lArmZ -= 0.15 * sk; }
      else if (st.swK === 'stab') { const a = stabA; rArm = lerp(rArm, 1.25 + hp * 0.7, Math.min(1, Math.abs(a) * 1.6 + 0.35)) + 0.25 * a; rArmY = 0.12 - 0.18 * Math.max(a, 0); rArmZ = 0.04; } // [combat] đâm: tay duỗi thẳng ra trước
      else if (st.swK === 'mine') { const a = Math.sin(f * Math.PI); rArm += 0.6 + 0.6 * a; rArmY = 0.25 * a; }
      else if (st.swK === 'place') { const a = f < 0.35 ? eo(f / 0.35) : 1 - eio((f - 0.35) / 0.65); rArm += 1.0 * a; }
      else if (st.swK === 'throw') { const a = f < 0.3 ? -sm(f / 0.3) : -1 + 2.2 * eo((f - 0.3) / 0.7) * (1 - (f - 0.3) / 0.7 * 0.55); rArm += 1.2 + a * 1.1; }
      else if (st.swK === 'shoot') { rArm += 0.3 * (1 - f); }
    } else if (!dead && (!it || it.id === 'fist') && p.swingT > 0) { const sw = Math.sin((1 - p.swingT / 0.25) * Math.PI); rArm = 0.6 + sw * 1.4; rArmZ = 0.3 * sw; rArmY = -0.4 * sw; }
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
      cp(M, larm); tr(M, -2.6 * P, -6.5 * P, 0); const u = st ? st.shS : (p.shieldUp ? 1 : 0);
      const up = [[-1, 0, 0], [0, 0, -1]], dn = [[0, 0, 1], [0, 1, 0]];
      bas(M, nrm(mixv(dn[0], up[0], u)), nrm(mixv(dn[1], up[1], u))); sc(M, 0.82);
      r.draw(this.item('shield', team), M, this.atlasTex); return;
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
    sc(M, it.id === 'spear' ? 0.8 : 0.74);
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
  // Phép chiếu riêng (FOV cố định, mặt phẳng gần 1 cm, đã xoá độ sâu) → không xuyên tường, kích thước ổn định trên mọi tỉ lệ màn hình.
  firstPerson(p, game, it, t, aspect, slot, bob) {
    const r = this.r, gl = r.gl; const st = this.anim('fp' + slot, p, it, t); const dt = st.dt;
    const fovy = 1.0; persp(this.Pm, fovy, aspect, 0.01, 20);
    r.beginModels(this.Pm, [0, 0, 0]);
    if (r.PM.u.uL) gl.uniform3f(r.PM.u.uL, -0.32, 0.78, 0.54); // ánh sáng cố định theo máy ảnh
    const hurtT = p.hurtT > 0 ? 0.2 * Math.min(1, p.hurtT / 0.3) : 0; // [combat]
    r.model({ tint: [1, 0.15, 0.1, hurtT], alpha: 1, emis: 0 });
    const hH = Math.tan(fovy / 2), hW = hH * aspect; const u = Math.min(hH, hW / 1.3); // u = đơn vị bố cục (theo cạnh ngắn hiệu dụng)
    // ---- trạng thái chuyển động ----
    const sp = Math.hypot(p.vx || 0, p.vz || 0), onG = p.onGround !== false;
    st.spd += ((onG ? clamp(sp / 4.3, 0, 1.3) : 0) - st.spd) * Math.min(1, dt * 8);
    st.sk += ((p.sprint && sp > 2 ? 1 : 0) - st.sk) * Math.min(1, dt * 7);
    st.sneakS += ((p.sneak ? 1 : 0) - st.sneakS) * Math.min(1, dt * 10);
    const dyaw = angDiff(st.yaw, p.yaw), dpit = (p.pitch || 0) - st.pitch; st.yaw = p.yaw; st.pitch = p.pitch || 0;
    if (dt > 0) { const tx = clamp(dyaw / dt * 0.018, -0.14, 0.14), ty = clamp(-dpit / dt * 0.018, -0.12, 0.12); st.sx += (tx - st.sx) * Math.min(1, dt * 9); st.sy += (ty - st.sy) * Math.min(1, dt * 9); }
    if (onG && !st.gnd && st.vy < -3) st.land = Math.min(1, -st.vy / 16); st.gnd = onG; st.vy = p.vy || 0; st.land *= Math.exp(-dt * 7);
    st.vyS += (clamp(-(p.vy || 0) * 0.005, -0.05, 0.06) - st.vyS) * Math.min(1, dt * 8);
    const dvx = (p.vx || 0) - st.pvx, dvz = (p.vz || 0) - st.pvz; st.pvx = p.vx || 0; st.pvz = p.vz || 0; if (Math.hypot(dvx, dvz) > 3.2) st.kick = 1; st.kick *= Math.exp(-dt * 6);
    // ---- vật phẩm hiển thị (đổi đồ: nửa đầu hạ đồ cũ, nửa sau nâng đồ mới) ----
    const eqF = (t - st.eq0) / 0.3; let showIt = it, lower = 0;
    if (eqF >= 0 && eqF < 1) { if (eqF < 0.5) { lower = eio(eqF / 0.5); if (st.prevId) showIt = st.prevIt || ITEMS[st.prevId]; } else lower = 1 - eo((eqF - 0.5) / 0.5); }
    const drF = (t - st.dr0) / 0.75; const drinking = drF >= 0 && drF < 1 && st.drIt; if (drinking) { showIt = st.drIt; lower = 0; }
    const hk = showIt ? holdKind(showIt) : 'fist';
    const PO = POSE[hk];
    // ---- tư thế mục tiêu ----
    let x = hW - PO.ax * u, y = -hH + (PO.ay + (TOUCH ? 0.08 : 0)) * u, z = -PO.d; // điểm nắm (toạ độ máy ảnh, độ sâu d)
    x *= PO.d; y *= PO.d;
    let ax = 0, ay = 0, az = 0; // góc quay khung cổ tay
    const U = u * PO.d; const x0 = x, y0 = y, z0 = z;
    // thở + nhún bước + chạy nhanh + ngồi
    y += Math.sin(t * 1.7) * 0.006 * U; az += Math.sin(t * 0.85) * 0.012;
    const bA = st.spd * (1 + st.sk * 0.6);
    x += Math.sin(bob) * 0.045 * U * bA; y += (-Math.abs(Math.cos(bob)) * 0.05 + 0.025) * U * bA; az += Math.sin(bob) * 0.03 * bA;
    x += 0.05 * U * st.sk; y -= 0.07 * U * st.sk; az -= 0.2 * st.sk; ax -= 0.12 * st.sk;
    y -= 0.05 * U * st.sneakS;
    // quán tính khi xoay máy ảnh + rơi/nhảy/tiếp đất
    x += st.sx * U; y += st.sy * U + st.vyS * U - st.land * 0.16 * U; az += st.sx * 0.9; ax += st.sy * 0.6;
    // bị đánh / bị hất
    const hf = (t - st.hurt0) / 0.38; if (hf >= 0 && hf < 1) { const k = Math.sin(hf * Math.PI) * (1 - hf); y -= 0.1 * U * k; x += 0.05 * U * k * st.hside; az += 0.22 * k * st.hside; ax += 0.15 * k; }
    y -= st.kick * 0.06 * U; ax += st.kick * 0.12;
    // đổi đồ
    y -= lower * 0.85 * U; ax += lower * 0.5;
    // vung / đào / đặt / ném / bắn
    const f = this.swingPhase(st, t);
    if (f >= 0 && !drinking) {
      const K = st.swK;
      if (K === 'slash' || K === 'heavy') {
        const hv = K === 'heavy', w = hv ? 0.3 : 0.14, wa = hv ? 0.6 : 0.32;
        const a = f < w ? -wa * sm(f / w) : f < 0.5 ? -wa + (1 + wa) * eo((f - w) / (0.5 - w)) : 1 - eio((f - 0.5) / 0.5);
        const ap = Math.max(a, 0);
        x -= 0.46 * U * ap + 0.06 * U * Math.min(a, 0); y += 0.1 * U * Math.sin(Math.PI * f) - 0.1 * U * ap - 0.1 * U * Math.min(a, 0); z -= 0.24 * ap;
        az += 0.85 * a; ax -= 1.3 * a; ay += 0.4 * a;
        if (hk === 'fist') { x += 0.18 * U * ap; z -= 0.12 * ap; ax += 0.6 * a; az -= 0.6 * a; }
      } else if (K === 'stab') { // [combat] đâm: rút về rồi phóng thẳng vào giữa màn hình, mũi hướng trước
        const a = stabCurve(f), ap = Math.max(a, 0);
        x -= 0.3 * U * ap - 0.04 * U * Math.min(a, 0); y += 0.14 * U * ap; z -= 0.42 * a; ax -= 1.3 * ap - 0.15 * Math.min(a, 0); ay += 0.4 * ap; az += 0.2 * ap;
      } else if (K === 'mine') {
        const a = Math.sin(f * Math.PI); x -= 0.12 * U * a; y -= 0.1 * U * a; z -= 0.08 * a; ax -= 0.85 * a; az += 0.25 * a;
      } else if (K === 'place') {
        const a = f < 0.35 ? eo(f / 0.35) : 1 - eio((f - 0.35) / 0.65); x -= 0.12 * U * a; y += 0.05 * U * a; z -= 0.22 * a; ax -= 0.4 * a;
      } else if (K === 'throw') {
        const a = f < 0.28 ? -sm(f / 0.28) : -1 + 2 * eo((f - 0.28) / 0.4) - (f > 0.68 ? eio((f - 0.68) / 0.32) : 0);
        y += 0.06 * U * -Math.min(a, 0) + 0.04 * U * Math.max(a, 0); z += 0.08 * -Math.min(a, 0) - 0.25 * Math.max(a, 0); ax += 0.5 * -Math.min(a, 0) - 0.7 * Math.max(a, 0); x -= 0.1 * U * Math.max(a, 0);
      } else if (K === 'shoot') {
        const a = (1 - f) * (1 - f); z += 0.1 * a; ax += (hk === 'xbow' ? 0.35 : 0.12) * a; y += 0.02 * U * a;
      }
    }
    // [combat] đỡ kiếm (góc 1): kiếm đưa chéo trước màn hình, lưỡi ngả sang trái, tay nâng lên
    const bk = hk === 'blade' ? st.blk || 0 : 0;
    if (bk > 0.01) { x -= 0.3 * U * bk; y += 0.17 * U * bk; z += 0.04 * bk; az += 1.0 * bk; ax -= 0.35 * bk; ay -= 0.45 * bk; }
    // cung: kéo dây → đưa vào giữa, run khi căng hết
    let k = 0;
    if (hk === 'bow') { k = st.ds; x -= 0.66 * U * k; y += 0.12 * U * k; z -= 0.25 * k; if (k > 0.97) { x += Math.sin(t * 47) * 0.004 * U; y += Math.cos(t * 39) * 0.004 * U; } }
    // uống / ăn: đưa lên miệng, lắc nhẹ
    if (drinking) { const g = drF < 0.22 ? eio(drF / 0.22) : drF > 0.82 ? 1 - eio((drF - 0.82) / 0.18) : 1; x -= (x - 0.12 * U) * g; y += 0.32 * U * g; z += 0.1 * g; ax += 0.9 * g + Math.sin(t * 26) * 0.05 * g; az -= 0.35 * g; y += Math.sin(t * 22) * 0.008 * U * g; }
    // ---- làm mượt (khử giật khi các hoạt ảnh chen nhau) ----
    const tgt = [x, y, z, ax, ay, az];
    if (!st.pose || st.poseHk !== hk) st.pose = tgt.slice(); else { const a = 1 - Math.exp(-dt * 42); for (let i = 0; i < 6; i++) st.pose[i] += (tgt[i] - st.pose[i]) * a; }
    st.poseHk = hk; const ps = st.pose;
    // ---- khung cổ tay W ----
    const W = this.W; ident(W); tr(W, ps[0], ps[1], ps[2]); ry(W, ps[4]); rx(W, ps[3]); rz(W, ps[5]); sc(W, U * PO.k);
    // khiên: tay trái riêng
    const uvt = this.skinSlot(slot, p.skin, p.team, p.armor || 0, p.tone || 0);
    if (hk === 'shield') { this.fpShield(p, st, hW, hH, u, uvt); }
    // ---- khung vật phẩm ----
    const I = this.C; cp(I, W); if (PO.ix2 && k > 0) bas(I, mixv(PO.ix, PO.ix2, k), mixv(PO.iy, PO.iy2, k)); else bas(I, PO.ix, PO.iy); if (PO.off) tr(I, PO.off[0] * P, PO.off[1] * P, PO.off[2] * P);
    // ---- cánh tay: vai cố định ngoài mép dưới (theo nhún bước), tay luôn nối vai → nắm tay nên vung không bẻ tay ----
    if (PO.arm) {
      r.model({ uvt });
      const Ls = 20 * P * U * PO.k, ad = PO.arm[1], sA = U * PO.k;
      const SR = [x0 + ad[0] * Ls + (ps[0] - x0) * 0.3, y0 + ad[1] * Ls + (ps[1] - y0) * 0.3, z0 + ad[2] * Ls + (ps[2] - z0) * 0.3];
      if (hk === 'bow' && k > 0.02) {
        // kéo cung: tay trái (từ mép dưới-trái) giữ thân cung, tay phải kéo dây về phía mặt
        const SL = [ps[0] - 0.3 * Ls, ps[1] - 0.6 * Ls, ps[2] + 0.75 * Ls];
        this.fpArm(ps, mixv(SR, SL, Math.min(1, k * 1.6)), [0.86, -0.42, 0.28], sA);
        const nx = (4 + k * 7.5) * P, nk = [I[0] * nx + I[8] * -0.5 * P + I[12], I[1] * nx + I[9] * -0.5 * P + I[13], I[2] * nx + I[10] * -0.5 * P + I[14]];
        this.fpArm(nk, [nk[0] + 0.35 * Ls, nk[1] - 0.5 * Ls, nk[2] + 0.8 * Ls], PO.arm[0], sA * 0.9);
      } else this.fpArm(ps, SR, PO.arm[0], sA);
    }
    r.model({ uvt: [1, 1, 0, 0] });
    if (!showIt || showIt.id === 'fist' || hk === 'shield') return;
    // ---- vật phẩm ----
    const h = this.heldMesh(showIt, p.team);
    if (h.cube) { sc(I, PO.cube); r.draw(h.mesh, I, this.atlasTex); return; }
    const emis = showIt.kind === 'wand' || showIt.id === 'fireball' ? 0.35 : showIt.glow || 0; if (emis) r.model({ emis }); // [arsenal] glow
    r.draw(h.mesh, I, this.atlasTex); if (emis) r.model({ emis: 0 });
    if (hk === 'bow') this.bowString(I, k, this.hasArrow(p, game));
  }
  // cánh tay khối (2 đoạn) từ nắm tay H tới vai S, toạ độ máy ảnh
  fpArm(H, S, xv, scale) {
    const A = this.M; ident(A); tr(A, H[0], H[1], H[2]); bas(A, xv, [S[0] - H[0], S[1] - H[1], S[2] - H[2]]); sc(A, scale); for (let i = 0; i < 3; i++) { A[i] *= 1.22; A[8 + i] *= 1.22; }
    tr(A, 0, 9.4 * P, 0); this.r.draw(this.ch.arm, A, this.skinTex); tr(A, 0, 12 * P, 0); this.r.draw(this.ch.arm, A, this.skinTex);
  }
  hasArrow(p, game) { return !game || !game.count || (game.hasAmmo ? game.hasAmmo(p) : game.count(p, 'arrow') > 0); } // [arsenal]
  fpShield(p, st, hW, hH, u, uvt) {
    const r = this.r, M = this.M; const k = st.shS; const d = 0.9;
    const x = (-hW + lerp(0.5, 1.2, k) * u) * d, y = (-hH + lerp(0.42, 0.85, k) * u) * d, z = -d * lerp(1, 0.9, k);
    ident(M); tr(M, x, y, z); ry(M, lerp(0.55, 0.12, k)); rx(M, lerp(-0.2, 0, k)); rz(M, lerp(-0.12, 0, k)); sc(M, u * d * lerp(0.62, 0.78, k));
    // tay trái phía sau khiên
    const A = this.R; cp(A, M); bas(A, [0.85, 0.4, 0.3], [-0.3, -0.45, 0.85]); tr(A, 0, 7 * P, 0);
    r.model({ uvt }); r.draw(this.ch.arm, A, this.skinTex); r.model({ uvt: [1, 1, 0, 0] });
    r.draw(this.item('shield', p.team), M, this.atlasTex);
  }
}

const kExp = (r) => 1 - Math.exp(-kExp.dt * r); kExp.dt = 0;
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
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
// ---------- tư thế góc nhìn thứ nhất theo loại đồ ----------
// ax/ay: vị trí nắm tính từ góc dưới-phải (đơn vị u), d: độ sâu, k: tỉ lệ, ix/iy: trục X/Y vật phẩm trong khung cổ tay, arm: trục X/Y cánh tay
const ARM = [[0.86, 0.42, -0.28], [0.5, -0.62, 0.62]], ARMF = [[0.82, 0.55, -0.1], [0.5, -0.78, 0.38]];
const POSE = {
  blade: { ax: 0.62, ay: 0.36, d: 1, k: 0.86, ix: [0.78, 0.3, 0.55], iy: [-0.3, 0.78, -0.55], arm: ARM },
  tool: { ax: 0.6, ay: 0.34, d: 1, k: 0.86, ix: [0.55, 0.38, 0.74], iy: [-0.38, 0.82, -0.44], arm: ARM },
  bow: { ax: 0.78, ay: 0.62, d: 1, k: 0.86, ix: [0.82, 0.2, 0.55], iy: [-0.42, 0.88, -0.1], ix2: [0.5, -0.22, 0.84], iy2: [0.4, 0.9, 0.0], arm: ARM },
  xbow: { ax: 0.72, ay: 0.42, d: 1, k: 1, ix: [1, 0, -0.05], iy: [-0.05, 0.06, -1], off: [0, 3, 0], arm: ARM },
  block: { ax: 0.6, ay: 0.36, d: 1, k: 0.86, ix: [0.72, -0.12, 0.68], iy: [0.25, 0.95, -0.12], off: [-1.5, 4.2, -1.5], cube: 8.5 * PX, arm: ARM },
  small: { ax: 0.6, ay: 0.36, d: 1, k: 0.86, ix: [0.9, 0, 0.42], iy: [-0.12, 0.97, 0.15], off: [-0.6, 5.2, -1], arm: ARM },
  fist: { ax: 0.62, ay: 0.5, d: 1, k: 0.86, ix: [1, 0, 0], iy: [0, 1, 0], arm: ARMF },
  shield: { ax: 0.42, ay: 0.12, d: 1, k: 0.86, ix: [1, 0, 0], iy: [0, 1, 0], arm: ARM },
};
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
  for (const [m, oy] of [[acc.head, 24], [acc.body, 12]]) {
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
