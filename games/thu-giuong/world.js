// Thủ Giường – thế giới khối: lưu trữ, va chạm, dò tia, sinh bản đồ đảo trời
import { B, BLOCKS, THEMES } from './data.js';
import { rngOf, hash3 } from './math.js';

export const CS = 16;
const SOLID = new Uint8Array(256); for (let i = 0; i < BLOCKS.length; i++) if (BLOCKS[i] && BLOCKS[i].solid) SOLID[i] = 1;
export class World {
  constructor(sx = 128, sy = 64, sz = 128) {
    this.sx = sx; this.sy = sy; this.sz = sz;
    this.d = new Uint8Array(sx * sy * sz);
    this.placed = new Uint8Array(sx * sy * sz); // 1 = người chơi đặt (phá được)
    this.cx = sx / CS; this.cy = sy / CS; this.cz = sz / CS;
    this.dirty = new Set(); this.ver = 0; this.listeners = [];
  }
  idx(x, y, z) { return (y * this.sz + z) * this.sx + x; }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz; }
  get(x, y, z) { x |= 0; y |= 0; z |= 0; if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return 0; return this.d[(y * this.sz + z) * this.sx + x]; }
  gf(x, y, z) { return this.get(Math.floor(x), Math.floor(y), Math.floor(z)); }
  isPlaced(x, y, z) { return this.in(x, y, z) && this.placed[this.idx(x, y, z)] === 1; }
  set(x, y, z, v, placed = 0) {
    if (!this.in(x, y, z)) return false;
    const i = this.idx(x, y, z); if (this.d[i] === v && this.placed[i] === placed) return false;
    this.d[i] = v; this.placed[i] = v ? placed : 0; this.ver++;
    const cx = x >> 4, cy = y >> 4, cz = z >> 4; this.markDirty(cx, cy, cz);
    const lx = x & 15, ly = y & 15, lz = z & 15;
    if (lx === 0) this.markDirty(cx - 1, cy, cz); if (lx === 15) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz); if (ly === 15) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1); if (lz === 15) this.markDirty(cx, cy, cz + 1);
    // AO góc chéo: đánh dấu cả hàng xóm chéo khi ở mép
    if ((lx === 0 || lx === 15) && (lz === 0 || lz === 15)) this.markDirty(cx + (lx ? 1 : -1), cy, cz + (lz ? 1 : -1));
    for (const f of this.listeners) f(x, y, z, v);
    return true;
  }
  markDirty(cx, cy, cz) { if (cx < 0 || cy < 0 || cz < 0 || cx >= this.cx || cy >= this.cy || cz >= this.cz) return; this.dirty.add((cy * this.cz + cz) * this.cx + cx); }
  markAll() { for (let i = 0; i < this.cx * this.cy * this.cz; i++) this.dirty.add(i); }
  solidAt(x, y, z) { return SOLID[this.get(x, y, z)] === 1; }
  // chiều cao khối (giường, bẫy thấp)
  bh(b) { const k = BLOCKS[b]; return k.low || 1; }

  // va chạm hộp: pos = chân (giữa), hw nửa rộng, h cao; trả về true nếu chồng lấn khối đặc
  boxHits(x, y, z, hw, h) {
    const x0 = Math.floor(x - hw), x1 = Math.floor(x + hw - 1e-6), y0 = Math.floor(y), y1 = Math.floor(y + h - 1e-6), z0 = Math.floor(z - hw), z1 = Math.floor(z + hw - 1e-6);
    for (let yy = y0; yy <= y1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) {
      const b = this.get(xx, yy, zz); if (!b) continue; const k = BLOCKS[b]; if (!k.solid) continue;
      const top = yy + (k.low || 1); if (y < top - 1e-6 && y + h > yy + 1e-6) return true;
    }
    return false;
  }
  // di chuyển hộp theo từng trục; trả về cờ va chạm
  moveBox(e, dx, dy, dz) {
    const hw = e.hw, h = e.h; let hitX = false, hitY = false, hitZ = false, ground = false;
    // Y
    if (dy) { const ny = e.y + dy; if (this.boxHits(e.x, ny, e.z, hw, h)) { hitY = true; if (dy < 0) { ground = true; e.y = this.snapDown(e, ny); } else { e.y = Math.floor(ny + h) - h - 1e-4; if (this.boxHits(e.x, e.y, e.z, hw, h)) e.y -= 0; } } else e.y = ny; }
    if (dx) { const nx = e.x + dx; if (this.boxHits(nx, e.y, e.z, hw, h)) { hitX = true; e.x = dx > 0 ? Math.floor(nx + hw) - hw - 1e-4 : Math.floor(nx - hw) + 1 + hw + 1e-4; if (this.boxHits(e.x, e.y, e.z, hw, h)) e.x -= dx; } else e.x = nx; }
    if (dz) { const nz = e.z + dz; if (this.boxHits(e.x, e.y, nz, hw, h)) { hitZ = true; e.z = dz > 0 ? Math.floor(nz + hw) - hw - 1e-4 : Math.floor(nz - hw) + 1 + hw + 1e-4; if (this.boxHits(e.x, e.y, e.z, hw, h)) e.z -= dz; } else e.z = nz; }
    return { hitX, hitY, hitZ, ground };
  }
  snapDown(e, ny) {
    // tìm mặt trên cao nhất dưới chân trong vùng hộp
    const hw = e.hw; let best = -1e9;
    const x0 = Math.floor(e.x - hw), x1 = Math.floor(e.x + hw - 1e-6), z0 = Math.floor(e.z - hw), z1 = Math.floor(e.z + hw - 1e-6);
    const yy0 = Math.floor(ny), yy1 = Math.floor(e.y);
    for (let yy = yy0; yy <= yy1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const b = this.get(xx, yy, zz); if (!b || !BLOCKS[b].solid) continue; const top = yy + (BLOCKS[b].low || 1); if (top <= e.y + 1e-3 && top > best) best = top; }
    return best > -1e8 ? best : e.y;
  }
  // có khối đỡ dưới hộp (để ngồi xổm không rơi mép)
  supported(x, y, z, hw) { return this.boxHits(x, y - 0.06, z, hw, 0.05); }

  // dò tia DDA: trả {x,y,z,nx,ny,nz,t,b} hoặc null
  ray(ox, oy, oz, dx, dy, dz, maxD, pred) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9)), tdz = Math.abs(1 / (dz || 1e-9));
    let tx = (dx > 0 ? x + 1 - ox : ox - x) * tdx, ty = (dy > 0 ? y + 1 - oy : oy - y) * tdy, tz = (dz > 0 ? z + 1 - oz : oz - z) * tdz;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 256; i++) {
      const b = this.get(x, y, z);
      if (b && (!pred || pred(b, x, y, z))) {
        const k = BLOCKS[b];
        if (k.low) { // khối thấp: kiểm tra giao với hộp thấp
          const top = y + k.low; const hy = oy + dy * t; if (hy <= top + 1e-4 || ny === 1) return { x, y, z, nx, ny, nz, t, b };
          if (dy < 0) { const tt = (top - oy) / dy; if (tt < Math.min(tx, ty, tz)) return { x, y, z, nx: 0, ny: 1, nz: 0, t: tt, b }; }
        } else return { x, y, z, nx, ny, nz, t, b };
      }
      if (tx < ty && tx < tz) { if (tx > maxD) break; x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { if (ty > maxD) break; y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { if (tz > maxD) break; z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
      if (y < -2 || y > this.sy + 2) break;
    }
    return null;
  }
  // có đường nhìn thẳng (không khối đặc chắn)
  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1;
    const h = this.ray(ax, ay, az, dx / d, dy / d, dz / d, d, (b) => !BLOCKS[b].glass);
    return !h || h.t >= d - 0.3;
  }
  // mặt đất cao nhất tại cột (x,z) dưới y
  groundY(x, z, fromY = this.sy - 1) {
    x |= 0; z |= 0; if (x < 0 || z < 0 || x >= this.sx || z >= this.sz) return -1;
    const st = this.sx * this.sz, d = this.d; let y = Math.min(fromY | 0, this.sy - 1); let i = (y * this.sz + z) * this.sx + x;
    for (; y >= 0; y--, i -= st) { const b = d[i]; if (b && SOLID[b]) return y; }
    return -1;
  }
}

// ---------- sinh bản đồ ----------
// Bố cục: 4 đảo đội ở 4 hướng, đảo pha lê ở 4 góc chéo, đảo trung tâm có ngọc lục.
export const G = 28; // mặt đất đảo (khối trên cùng ở y = G)
export function genMap(w, themeIdx, nTeams, seed = 7, opts = {}) {
  const th = THEMES[themeIdx] || THEMES[0];
  const rnd = rngOf(seed * 7919 + themeIdx * 31 + 1);
  const C = w.sx / 2;
  const R = opts.R || 38;
  const info = { theme: th, teams: [], crys: [], gems: [], spawns: [], center: [C, G + 1, C] };
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // đội 0 tây, 1 đông, 2 bắc, 3 nam
  const order = nTeams === 2 ? [0, 1] : nTeams === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  // đảo: hình tròn vuông hóa, thân hình nón ngược có nhiễu
  const island = (cx, cz, r, top, depth, flat = 0) => {
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
      const dd = Math.pow(Math.pow(Math.abs(dx), 2.6) + Math.pow(Math.abs(dz), 2.6), 1 / 2.6);
      const n = hash3(x, 0, z + seed) * 0.9;
      if (dd > r + n * 0.6 - 0.2) continue;
      const edge = dd / r; const dep = Math.max(1, Math.round(depth * (1 - edge * edge) + hash3(x, 1, z) * 2.2));
      for (let k = 0; k < dep; k++) { const y = top - k; const b = k === 0 ? th.top : k < 3 ? th.mid : (hash3(x, y, z) > 0.86 ? th.deco : th.deep); w.set(x, y, z, b); }
      // gò nhẹ trên mặt
      if (!flat && edge < 0.55 && hash3(x, 5, z + seed) > 0.985) w.set(x, top + 1, z, th.top);
    }
  };
  const tree = (x, y, z) => {
    if (th.cactus) { const h = 2 + (rnd() * 2 | 0); for (let i = 0; i < h; i++) w.set(x, y + i, z, B.MOSS); return; }
    const h = 4 + (rnd() * 2 | 0); for (let i = 0; i < h; i++) w.set(x, y + i, z, B.LOG);
    const leaf = th.pine ? B.SNOW : B.LEAF;
    if (th.pine) { for (let l = 0; l < 4; l++) { const r = 2 - (l >> 1); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + (l & 1 ? 0 : 1) && !(dx === 0 && dz === 0 && l < 3)) w.set(x + dx, y + h - 3 + l, z + dz, B.LEAF); } w.set(x, y + h + 1, z, leaf); return; }
    for (let dy = -2; dy <= 1; dy++) { const r = dy >= 0 ? 1 : 2; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === -2 || rnd() < 0.5)) continue; if (!w.get(x + dx, y + h + dy, z + dz)) w.set(x + dx, y + h + dy, z + dz, B.LEAF); } }
  };
  const pad = (x, z, y, mid) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.set(x + dx, y, z + dz, (dx === 0 && dz === 0) ? mid : B.PAD); };
  // đảo đội
  for (let ti = 0; ti < 4; ti++) {
    const [fx, fz] = dirs[ti]; const cx = Math.round(C + fx * R), cz = Math.round(C + fz * R);
    island(cx + 0.5, cz + 0.5, 8.6, G, 9, 1);
    const active = order.includes(ti);
    const tg = { id: ti, active, c: [cx, G, cz], f: [-fx, -fz] };
    // hướng tiến (về tâm) = -dir
    const ax = -fx, az = -fz, sx = -az, sz = ax; // trục ngang
    tg.bed = [cx + ax * 3 - sx, G + 1, cz + az * 3 - sz, cx + ax * 3, G + 1, cz + az * 3];
    tg.spawn = [cx - ax * 3 + 0.5, G + 1, cz - az * 3 + 0.5, Math.atan2(-ax, -az)];
    tg.gen = [cx - ax * 6, G + 1, cz - az * 6];
    tg.shop = [cx - ax * 3 + sx * 5 + 0.5, G + 1, cz - az * 3 + sz * 5 + 0.5];
    tg.upg = [cx - ax * 3 - sx * 5 + 0.5, G + 1, cz - az * 3 - sz * 5 + 0.5];
    pad(tg.gen[0], tg.gen[2], G, B.IRONB);
    // bệ cửa hàng
    w.set(Math.floor(tg.shop[0]), G, Math.floor(tg.shop[2]), B.BRICK); w.set(Math.floor(tg.upg[0]), G, Math.floor(tg.upg[2]), B.BRICK);
    if (active) { w.set(tg.bed[0], G + 1, tg.bed[2], B.BED); w.set(tg.bed[3], G + 1, tg.bed[5], B.BED); }
    // cây trang trí ở góc
    info.teams[ti] = tg;
  }
  // đảo pha lê (4 góc chéo)
  const D = Math.round(R * 0.68);
  for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = Math.round(C + qx * D), cz = Math.round(C + qz * D);
    island(cx + 0.5, cz + 0.5, 4.6, G + 1, 6);
    pad(cx, cz, G + 1, B.CRYS); info.crys.push([cx, G + 2, cz]);
    if (th.tree && rnd() < 0.8) tree(cx + 3 * qx, G + 2, cz - 2 * qz); else if (th.cactus) tree(cx - 2 * qx, G + 2, cz + 3 * qz);
  }
  // đảo trung tâm
  island(C, C, 12.5, G + 2, 11);
  for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { const d = Math.max(Math.abs(x), Math.abs(z)); if (d <= 4) w.set(C + x, G + 3, C + z, th.top); if (d <= 2) w.set(C + x, G + 4, C + z, th.top); }
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) { if (Math.max(Math.abs(x), Math.abs(z)) <= 1) w.set(C + x, G + 4, C + z, B.BRICK); }
  // 2 máy ngọc lục đối xứng
  for (const [gx, gz] of [[-1, 1], [1, -1]]) { const x = C + gx * 7, z = C + gz * 7; pad(x, z, G + 2, B.EMER); info.gems.push([x, G + 3, z]); }
  // cột đèn và cây ở trung tâm
  for (const [lx, lz] of [[-7, -7], [7, 7]]) { for (let y = 1; y <= 3; y++) w.set(C + lx, G + 2 + y, C + lz, B.BRICK); w.set(C + lx, G + 6, C + lz, B.LAMP); }
  if (th.tree || th.cactus) { tree(C + 9, G + 3, C + 3); tree(C - 9, G + 3, C - 3); tree(C + 3, G + 3, C - 9); }
  // đá trôi nổi trang trí ngoài rìa
  for (let i = 0; i < 14; i++) { const a = rnd() * 6.283, r = 50 + rnd() * 10, x = C + Math.cos(a) * r, z = C + Math.sin(a) * r; if (x < 4 || z < 4 || x > w.sx - 5 || z > w.sz - 5) continue; island(x, z, 1.4 + rnd() * 1.6, G - 6 + (rnd() * 14 | 0), 4); }
  info.order = order;
  return info;
}
