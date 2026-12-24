// Thủ Giường – thế giới khối: lưu trữ, va chạm, dò tia, sinh bản đồ đảo trời
import { B, BLOCKS, THEMES, woolOf } from './data.js';
import { rngOf, hash3 } from './math.js';
import { noteLight } from './light.js'; // [tggfx]

export const CS = 16;
// [map] 4 bản đồ chủ đề mới (nối vào THEMES của data.js khi nạp module – chỉ số chủ đề cũ giữ nguyên, online/lưu hồ sơ không đổi)
// build: kiểu công trình riêng trên đảo nhà / đảo giữa · sq: đảo vuông (mái nhà, sàn trạm) · tower: đảo là toà nhà cắm xuống biển
// crysDY: độ cao đảo pha lê so với đảo nhà (đa dạng độ cao: phải xây cột lên/xuống) · noDrip: không nhũ đá dưới đáy
const NEW_THEMES = [
  { id: 'castle', vi: 'Thành Trì Trên Mây', en: 'Cloud Citadel', top: B.GRASS, mid: B.DIRT, deep: B.ROCK, deco: B.MOSS, bands: [B.BRICK, B.ROCK, B.STONE, B.ROCK], tree: true,
    wall: B.BRICK, roof: B.ROOF, trim: B.ROCK, pillar: B.ROCK, path: B.PATH, rock: B.ROCK, trees: ['oak', 'pine', 'oak', 'birch'], flora: [B.TGRASS, B.FLOWER_Y, B.FLOWER_R, B.TGRASS, B.FLOWER_B], floraK: 0.07,
    sea: 'cloud', falls: B.WATER, weather: 'petals', sky2: 'rays', vines: B.LEAF, build: 'castle', crysDY: 3,
    sky: [[0.3, 0.52, 0.95], [0.86, 0.92, 1.0]], fog: [0.86, 0.92, 1.0], sun: [0.6, 0.75, 0.35], amb: 0.55, cloud: [1, 1, 1], clY: 12, sunDir: [-0.55, 0.35, -0.6] },
  { id: 'jungle', vi: 'Phế Tích Rừng Già', en: 'Jungle Ruins', top: B.GRASS, mid: B.DIRT, deep: B.MOSS, deco: B.MOSS, bands: [B.MOSS, B.DIRT, B.STONE, B.MOSS], tree: true,
    wall: B.MOSS, roof: B.LEAF, trim: B.GOLDB, pillar: B.MOSS, path: B.PATH, rock: B.MOSS, trees: ['jungle', 'jungle', 'oak', 'jungle'], flora: [B.TGRASS, B.TGRASS, B.FLOWER_R, B.FLOWER_B, B.TGRASS, B.SHROOM], floraK: 0.13,
    sea: 'swamp', seaCol: [0.1, 0.38, 0.28], falls: B.WATER, weather: 'spores', vines: B.LEAF, build: 'jungle', crysDY: -1,
    sky: [[0.28, 0.52, 0.5], [0.8, 0.92, 0.72]], fog: [0.64, 0.8, 0.62], sun: [0.55, 0.7, 0.35], amb: 0.52, cloud: [0.94, 1, 0.92], clY: 9, tint: [0.97, 1.04, 0.95], sunDir: [0.5, 0.4, 0.6] },
  { id: 'city', vi: 'Mái Nhà Thành Phố', en: 'Rooftop City', top: B.ROCK, mid: B.BRICK, deep: B.RBRICK, deco: B.BRICK, bands: [B.RBRICK, B.BRICK], tree: false,
    wall: B.RBRICK, roof: B.ROCK, trim: B.BRICK, pillar: B.BRICK, path: B.PATH, rock: B.IRONB, trees: ['tank', 'antenna', 'lamp', 'ac'], flora: [], floraK: 0,
    sea: 'water', seaCol: [0.08, 0.18, 0.3], falls: null, weather: null, sky2: 'stars', night: true, build: 'city', sq: true, tower: true, noDrip: true, crysDY: 2,
    sky: [[0.07, 0.08, 0.22], [0.66, 0.36, 0.42]], fog: [0.34, 0.24, 0.36], sun: [0.4, 0.6, 0.4], amb: 0.52, cloud: [0.5, 0.38, 0.52], clY: 9, tint: [1.0, 0.95, 1.04] },
  { id: 'space', vi: 'Trạm Vũ Trụ', en: 'Orbital Station', top: B.IRONB, mid: B.ROCK, deep: B.BASALT, deco: B.NEON_C, bands: [B.BASALT, B.ROCK, B.BASALT], tree: false,
    wall: B.IRONB, roof: B.GLASS, trim: B.NEON_C, pillar: B.ROCK, path: B.ROCK, rock: B.BASALT, trees: ['antenna', 'dish', 'ac'], flora: [], floraK: 0,
    sea: 'cloud', falls: null, weather: 'motes', sky2: 'nebula', night: true, build: 'space', sq: true, noDrip: true, crysDY: 0,
    sky: [[0.02, 0.02, 0.07], [0.2, 0.12, 0.34]], fog: [0.1, 0.07, 0.2], sun: [0.6, 0.7, 0.3], amb: 0.48, cloud: [0.22, 0.14, 0.38], clY: -6, tint: [0.95, 0.97, 1.06] },
];
for (const t of NEW_THEMES) if (!THEMES.some((x) => x.id === t.id)) THEMES.push(t);
const SOLID = new Uint8Array(256), THRU = new Uint8Array(256); for (let i = 0; i < BLOCKS.length; i++) { if (BLOCKS[i] && BLOCKS[i].solid) SOLID[i] = 1; if (BLOCKS[i] && BLOCKS[i].thru) THRU[i] = 1; }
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
    const ob = this.d[i];
    this.d[i] = v; this.placed[i] = v ? placed : 0; this.ver++;
    const cx = x >> 4, cy = y >> 4, cz = z >> 4; this.markDirty(cx, cy, cz);
    const lx = x & 15, ly = y & 15, lz = z & 15;
    if (lx === 0) this.markDirty(cx - 1, cy, cz); if (lx === 15) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz); if (ly === 15) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1); if (lz === 15) this.markDirty(cx, cy, cz + 1);
    // AO góc chéo: đánh dấu cả hàng xóm chéo khi ở mép
    if ((lx === 0 || lx === 15) && (lz === 0 || lz === 15)) this.markDirty(cx + (lx ? 1 : -1), cy, cz + (lz ? 1 : -1));
    if (ob !== v) noteLight(this, x, y, z, ob, v); // [tggfx] ánh sáng khối: ghi nhận để tính lại cục bộ (light.js)
    for (const f of this.listeners) f(x, y, z, v);
    return true;
  }
  markDirty(cx, cy, cz) { if (cx < 0 || cy < 0 || cz < 0 || cx >= this.cx || cy >= this.cy || cz >= this.cz) return; this.dirty.add((cy * this.cz + cz) * this.cx + cx); }
  markAll() { this._em = null; this._lf = null; this._lh = null; for (let i = 0; i < this.cx * this.cy * this.cz; i++) this.dirty.add(i); }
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
  moveBox(e, dx, dy, dz, out) {
    const hw = e.hw, h = e.h; let hitX = false, hitY = false, hitZ = false, ground = false;
    // Y
    if (dy) { const ny = e.y + dy; if (this.boxHits(e.x, ny, e.z, hw, h)) { hitY = true; if (dy < 0) { ground = true; e.y = this.snapDown(e, ny); } else { e.y = Math.floor(ny + h) - h - 1e-4; if (this.boxHits(e.x, e.y, e.z, hw, h)) e.y -= 0; } } else e.y = ny; }
    if (dx) { const nx = e.x + dx; if (this.boxHits(nx, e.y, e.z, hw, h)) { hitX = true; e.x = dx > 0 ? Math.floor(nx + hw) - hw - 1e-4 : Math.floor(nx - hw) + 1 + hw + 1e-4; if (this.boxHits(e.x, e.y, e.z, hw, h)) e.x -= dx; } else e.x = nx; }
    if (dz) { const nz = e.z + dz; if (this.boxHits(e.x, e.y, nz, hw, h)) { hitZ = true; e.z = dz > 0 ? Math.floor(nz + hw) - hw - 1e-4 : Math.floor(nz - hw) + 1 + hw + 1e-4; if (this.boxHits(e.x, e.y, e.z, hw, h)) e.z -= dz; } else e.z = nz; }
    if (out) { out.hitX = hitX; out.hitY = hitY; out.hitZ = hitZ; out.ground = ground; return out; } // [perf] không cấp phát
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
      if (b && !THRU[b] && (!pred || pred(b, x, y, z))) {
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
// Ba bố cục: "chữ thập" (3–4 đội), "song đấu lớn" (2 đội, đảo nhà rộng, giữa lớn) và "vòng tám" (5–8 đội đơn/đôi).
// Mỗi đảo nhà: mặt phẳng chơi ở y = G, vách nhiều tầng đá, gờ đá thấp, rễ/dây leo, thác đổ xuống biển,
// cổng máy phát, quầy bán có mái sọc màu đội, cờ đội, đèn lồng, cây/hoa theo chủ đề. Vị trí giường/hồi sinh/máy/quầy giữ đúng
// tương quan cũ để máy (ai.js) tìm đường, thủ giường, bắc cầu như trước.
export const G = 28; // mặt đất đảo (khối trên cùng ở y = G)
export const SEA_Y = 11; // [world] mặt biển (vẽ bằng shader trong render.js); thác đổ xuống tới đây
export function layoutOf(nTeams, opts = {}) { return opts.layout || (nTeams > 4 ? 'ring' : nTeams === 2 ? 'duel' : 'cross'); }
export function genMap(w, themeIdx, nTeams, seed = 7, opts = {}) {
  const th = THEMES[themeIdx] || THEMES[0];
  const rnd = rngOf(seed * 7919 + themeIdx * 31 + 1);
  const C = w.sx / 2, layout = layoutOf(nTeams, opts);
  const info = { theme: th, layout, teams: [], crys: [], gems: [], spawns: [], center: [C, G + 1, C] };
  const keep = new Uint8Array(w.sx * w.sz); // 1 = vùng chơi phải để trống (không trang trí)
  const K = (x, z) => (x >= 0 && z >= 0 && x < w.sx && z < w.sz ? keep[z * w.sx + x] : 1);
  const keepRect = (x0, z0, x1, z1) => { for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (x >= 0 && z >= 0 && x < w.sx && z < w.sz) keep[z * w.sx + x] = 1; };
  // [flow] ghi thẳng vào mảng khi sinh bản đồ (không đánh dấu đoạn/gọi listener từng khối – main gọi markAll sau đó)
  const wd = w.d, wp = w.placed, WX = w.sx, WY = w.sy, WZ = w.sz; w.ver++;
  const S = (x, y, z, b) => { x |= 0; y |= 0; z |= 0; if (x >= 0 && y >= 0 && z >= 0 && x < WX && y < WY && z < WZ) { const i = (y * WZ + z) * WX + x; wd[i] = b; wp[i] = 0; } };
  const E = (x, y, z) => !w.get(x | 0, y | 0, z | 0);
  const SE = (x, y, z, b) => { if (E(x, y, z)) S(x, y, z, b); };
  const pickA = (a) => a[(rnd() * a.length) | 0];
  const surf = (x, z, top) => { for (let y = top + 3; y >= top - 3; y--) { const b = w.get(x, y, z); if (b && BLOCKS[b].solid && !BLOCKS[b].shape) return y; } return -1; };
  const flora = th.flora || [];
  const bandOf = (x, y, z) => { const bs = th.bands || [th.deep]; const o = Math.floor(y / 2); return bs[((o % bs.length) + bs.length) % bs.length]; };
  // nhiễu tần thấp (ô 4 khối, nội suy) → mặt dưới đảo gợn mềm, khối gộp được nhiều mặt hơn (ít tam giác)
  const lowN = (x, z) => { const gx = x / 4, gz = z / 4, x0 = Math.floor(gx), z0 = Math.floor(gz), fx = gx - x0, fz = gz - z0; const h = (a, b) => hash3(a, 77, b + seed); return (h(x0, z0) * (1 - fx) + h(x0 + 1, z0) * fx) * (1 - fz) + (h(x0, z0 + 1) * (1 - fx) + h(x0 + 1, z0 + 1) * fx) * fz; };
  const fallsTo = th.sea === 'cloud' ? 10 : SEA_Y;
  // ---- đảo: hình siêu elip có nhiễu theo góc; dày ở giữa, vách nhiều dải, nhũ đá treo; rx/rz trục, ox lệch tâm phía sau ----
  const island = (cx, cz, r, top, depth, o = {}) => {
    const rb = o.rb || r, ax = o.ax || 0, az = o.az || 0; // rb: bán kính phía sau (ngược hướng ax,az)
    const loc = !!(ax || az), sd = loc ? hash3(3, 7, seed) * 100 : hash3(cx | 0, 7, cz | 0) * 100; // [map] đảo nhà: nhiễu theo toạ độ cục bộ → mọi đội cùng một hình đảo
    const sq = o.sq != null ? o.sq : th.sq, pe = sq ? 7 : 2.4, wob = sq ? 0.15 : 1; // [map] đảo vuông: góc bo nhẹ, mép thẳng
    const cells = [];
    for (let z = Math.floor(cz - Math.max(r, rb) - 2); z <= cz + Math.max(r, rb) + 2; z++) for (let x = Math.floor(cx - Math.max(r, rb) - 2); x <= cx + Math.max(r, rb) + 2; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz; const lu = loc ? dx * ax + dz * az : dx, lv = loc ? dz * ax - dx * az : dz; const ang = Math.atan2(lv, lu);
      const back = (ax || az) ? Math.max(0, -(dx * ax + dz * az)) / (Math.hypot(dx, dz) || 1) : 0;
      const s4 = o.sym4, au = Math.abs(lu), av = Math.abs(lv); // sym4: đảo giữa – nhiễu đối xứng quay 90° / lật (công bằng cho mọi đội)
      const rr = (r + (rb - r) * back) * (1 + wob * (s4 ? 0.06 * Math.cos(ang * 4 + 0.3) + 0.035 * Math.cos(ang * 8) : 0.07 * Math.sin(ang * 3 + sd) + 0.05 * Math.sin(ang * 5 + sd * 2.3))) + (hash3(s4 ? Math.floor(Math.min(au, av)) : Math.floor(lu + 64), 0, (s4 ? Math.floor(Math.max(au, av)) : Math.floor(lv + 64)) + seed) - 0.5) * 0.5 * wob;
      const dd = Math.pow(Math.pow(Math.abs(dx), pe) + Math.pow(Math.abs(dz), pe), 1 / pe);
      if (dd > rr) continue;
      const e = dd / rr, eq = Math.min(1, (Math.floor((rr - dd) / 2) * -2 + rr) / rr); const dep = Math.max(2, 2 * Math.round((depth * (1 - Math.pow(eq, 1.7)) + lowN(x, z) * 2.4 + (e > 0.86 ? -1 : 0)) / 2)); // vòng bậc 2×2 khối: ít bậc thang → ít tam giác
      for (let k = 0; k < dep; k++) {
        const y = top - k; let b;
        if (k === 0) b = o.topB || th.top; else if (k < 3) b = o.midB || th.mid;
        else b = (k > dep * 0.55 && e < 0.6) ? th.deep : (hash3(x, y, z) > 0.96 ? th.deco : bandOf(x, y, z));
        S(x, y, z, b);
      }
      // nhũ đá treo dưới đáy
      if (!th.noDrip && e < 0.7 && hash3(x, 9, z + seed) > 0.93) { const L = 1 + (hash3(x, 8, z) * 4 | 0); for (let k = 0; k < L; k++) S(x, top - dep - k, z, k === L - 1 && th.deco ? th.deco : bandOf(x, top - dep - k, z)); }
      cells.push([x, z, e, dep]);
    }
    if (th.tower && o.tower !== false) facade(cells, top);
    else if (th.build === 'space' && o.hull !== false) hull(cells, top);
    return cells;
  };
  // [map] toà nhà: mọi cột kéo xuống tới mặt biển, mặt ngoài là tường có hàng cửa kính (vài ô sáng đèn), gờ ngang mỗi 4 tầng
  const facade = (cells, top) => {
    const set = new Set(); for (const c of cells) set.add(c[0] * 1024 + c[1]);
    const mats = [B.RBRICK, B.BRICK, B.ROCK, B.SANDSTONE], wm = mats[(hash3(cells[0][0] >> 3, 3, cells[0][1] >> 3) * mats.length) | 0];
    for (const [x, z] of cells) {
      const edge = !set.has((x + 1) * 1024 + z) || !set.has((x - 1) * 1024 + z) || !set.has(x * 1024 + z + 1) || !set.has(x * 1024 + z - 1);
      for (let y = top - 1; y >= SEA_Y - 2; y--) {
        if (!E(x, y, z) && !edge) continue; const f = top - y; let b = th.deep;
        if (edge) { b = wm; if (f === 1) b = th.trim || B.BRICK; else if (f % 4 === 0) b = B.ROCK; else if (f > 2 && f % 4 !== 3 && ((x + z) % 3) !== 0) { const h = hash3(x, y >> 2, z); b = h > 0.93 ? B.LAMP : B.GLASS; } }
        S(x, y, z, b);
      }
    }
  };
  // [map] sàn trạm vũ trụ: đáy phẳng thân tàu, vòng đèn neon quanh mép dưới, cụm động cơ phát sáng ở tâm đáy
  const hull = (cells, top) => {
    let sx = 0, sz = 0; for (const c of cells) { sx += c[0]; sz += c[1]; } const mx = Math.round(sx / cells.length), mz = Math.round(sz / cells.length);
    for (const [x, z, e] of cells) { for (let y = top - 1; y >= top - 5; y--) S(x, y, z, y > top - 3 ? th.mid : th.deep); for (let y = top - 6; y >= top - 14; y--) S(x, y, z, 0); if (e > 0.86) S(x, top - 5, z, (x + z) % 2 ? B.NEON_C : B.IRONB); }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { S(mx + dx, top - 6, mz + dz, B.IRONB); if (!dx || !dz) S(mx + dx, top - 7, mz + dz, B.ROCK); }
    S(mx, top - 8, mz, B.LAMP);
  };
  // dây leo/rễ rủ ở mép, gờ đá thấp nhô ra (vách nhiều tầng)
  const rimDecor = (cells, top, cx, cz, r, fr) => { // fr = [ax, az, khoá]: đảo cùng lớp (đảo nhà / pha lê) có gờ đá giống hệt theo khung cục bộ
    const rr0 = fr ? rngOf(seed * 131 + fr[2]) : rnd, a0 = fr ? Math.atan2(fr[1], fr[0]) : 0;
    for (const [x, z, e] of cells) {
      if (e < 0.82) continue;
      if (th.vines && hash3(x, 21, z + seed) > 0.8) { const L = 1 + (hash3(x, 22, z) * 4 | 0); for (let k = 1; k <= L; k++) { const y = top - 1 - k; let ox = 0, oz = 0; if (!E(x, y, z)) { const dx = Math.sign(x + 0.5 - cx), dz = Math.sign(z + 0.5 - cz); if (Math.abs(x + 0.5 - cx) > Math.abs(z + 0.5 - cz)) ox = dx; else oz = dz; } if (E(x + ox, y, z + oz)) S(x + ox, y, z + oz, th.vines); } }
    }
    // gờ đá: vài vòng cung ngắn thấp hơn mặt 3–4 khối
    const n = 2 + (rr0() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const a = fr ? a0 + fr[3] + (rr0() - 0.5) * 2.2 : rr0() * 6.283, len = 0.5 + rr0() * 0.5, y = top - 3 - (rr0() * 2 | 0);
      for (let t = -len; t <= len; t += 0.08) for (let q = 0.2; q <= 2.2; q += 0.6) {
        const rr = r + q, x = Math.floor(cx + Math.cos(a + t / (r / 6)) * rr), z = Math.floor(cz + Math.sin(a + t / (r / 6)) * rr);
        if (!E(x, y, z) || !E(x, y + 1, z) || !E(x, y + 2, z)) continue;
        S(x, y, z, th.top); S(x, y - 1, z, th.mid); if (hash3(x, y, z) > 0.4) S(x, y - 2, z, bandOf(x, y - 2, z));
        if (flora.length && hash3(x, 31, z) < th.floraK * 1.5) SE(x, y + 1, z, pickA(flora));
      }
    }
  };
  // thác: cột nước/dung nham sát vách, từ dưới mặt đảo xuống tới biển
  const waterfall = (x, z, from) => { if (!th.falls) return; for (let y = from; y >= fallsTo; y--) { if (!E(x, y, z)) continue; S(x, y, z, th.falls); } };
  const fallAt = (cx, cz, a, r, top) => { // tìm cột ngoài vách theo góc a
    for (let rr = r * 0.6; rr < r + 3; rr += 0.5) { const x = Math.floor(cx + Math.cos(a) * rr), z = Math.floor(cz + Math.sin(a) * rr); if (E(x, top, z) && E(x, top - 2, z) && !E(Math.floor(cx + Math.cos(a) * (rr - 1)), top, Math.floor(cz + Math.sin(a) * (rr - 1)))) { waterfall(x, z, top - 2); return; } }
  };
  // ---- trang trí ----
  const canDeco = (x, z, top) => !K(x, z) && !E(x, top, z) && E(x, top + 1, z) && E(x, top + 2, z);
  const leafBall = (x, y, z, r, b, sq = 1) => { for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const d = dx * dx + dy * dy * sq + dz * dz; if (d > r * r + 0.5 || (d > r * r - 1 && hash3(x + dx, y + dy, z + dz) > 0.75)) continue; SE(x + dx, y + dy, z + dz, b); } };
  const tree = (kind, x, y, z) => {
    switch (kind) {
      case 'oak': case 'birch': case 'golden': {
        const h = 4 + (rnd() * 2 | 0) + (kind === 'birch' ? 1 : 0), leaf = kind === 'golden' ? B.LEAF_A : B.LEAF;
        for (let i = 0; i < h; i++) S(x, y + i, z, B.LOG);
        leafBall(x, y + h - 1, z, 2, leaf, 1.4); SE(x, y + h + 1, z, leaf);
        if (kind !== 'birch') { const bx = rnd() < 0.5 ? 1 : -1; S(x + bx, y + h - 3, z, B.LOG); leafBall(x + bx * 2, y + h - 2, z, 1, leaf); }
        break; }
      case 'blossom': {
        const h = 4 + (rnd() * 2 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.LOG);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rnd() < 0.7) { S(x + dx, y + h - 1, z + dz, B.LOG); }
        leafBall(x, y + h, z, 3, B.LEAF_P, 2.6); break; }
      case 'pine': {
        const h = 6 + (rnd() * 3 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.LOG);
        for (let l = 0; l < h - 2; l++) { const ly = y + 2 + l, r = Math.max(0, Math.round((h - 2 - l) * 0.5)) - (l & 1); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz)) { SE(x + dx, ly, z + dz, B.LEAF_D); if (th.snow && (l & 1) && E(x + dx, ly + 1, z + dz) && hash3(x + dx, ly, z + dz) > 0.35) SE(x + dx, ly + 1, z + dz, B.SNOW); } }
        S(x, y + h, z, B.LEAF_D); if (th.snow) S(x, y + h + 1, z, B.SNOW); break; }
      case 'spike': { const h = 5 + (rnd() * 5 | 0); for (let i = 0; i < h; i++) { S(x, y + i, z, B.ICE); if (i < h * 0.45) { SE(x + 1, y + i, z, B.ICE); SE(x, y + i, z + 1, B.ICE); } if (i < h * 0.2) { SE(x - 1, y + i, z, B.ICE); SE(x, y + i, z - 1, B.ICE); } } break; }
      case 'palm': {
        const h = 5 + (rnd() * 3 | 0), dx = rnd() < 0.5 ? 1 : -1; let px = x;
        for (let i = 0; i < h; i++) { if (i === 3 || i === 5) px += dx; S(px, y + i, z, B.LOG); }
        const ty = y + h; S(px, ty, z, B.LEAF);
        for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const L = (ax && az) ? 2 : 3; for (let k = 1; k <= L; k++) SE(px + ax * k, ty - (k >= L ? 1 : 0), z + az * k, B.LEAF); }
        break; }
      case 'cactus': {
        const h = 3 + (rnd() * 3 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.MOSS);
        if (h > 3) { const ax = rnd() < 0.5 ? 1 : 0, az = 1 - ax, sg = rnd() < 0.5 ? 1 : -1; SE(x + ax * sg, y + 1, z + az * sg, B.MOSS); SE(x + ax * sg, y + 2, z + az * sg, B.MOSS); }
        SE(x, y + h, z, B.FLOWER_R); break; }
      case 'dead': {
        const h = 4 + (rnd() * 3 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.LOG);
        for (let k = 0; k < 3; k++) { const dx = [1, -1, 0][k], dz = [0, 0, rnd() < 0.5 ? 1 : -1][k]; const by = y + h - 1 - k; SE(x + dx, by, z + dz, B.LOG); SE(x + dx * 2, by + 1, z + dz * 2, B.LOG); }
        break; }
      case 'spire': {
        const h = 4 + (rnd() * 4 | 0); for (let i = 0; i < h; i++) { S(x, y + i, z, i === h - 1 ? B.MAGMA : B.BASALT); if (i < h - 2) { SE(x + 1, y + i, z, i % 3 === 1 ? B.MAGMA : B.BASALT); if (i < h - 3) SE(x, y + i, z + 1, B.BASALT); } }
        break; }
      case 'shroomR': case 'shroomB': {
        const cap = kind === 'shroomR' ? B.CAP_R : B.CAP_B, h = 4 + (rnd() * 3 | 0), r = 2 + (rnd() < 0.5 ? 1 : 0);
        for (let i = 0; i < h; i++) S(x, y + i, z, B.STEM);
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const d = Math.hypot(dx, dz); if (d > r + 0.4) continue; SE(x + dx, y + h, z + dz, cap); if (d < r - 0.6) SE(x + dx, y + h + 1, z + dz, cap); else if (d > r - 0.4) SE(x + dx, y + h - 1, z + dz, cap); }
        break; }
      case 'lamp': { for (let i = 0; i < 3; i++) S(x, y + i, z, B.PIPE); S(x, y + 3, z, B.LANTERN); break; }
      case 'chimney': { const h = 3 + (rnd() * 2 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, i === 1 ? B.GEAR : B.RBRICK); S(x, y + h, z, B.BRASS); SE(x + 1, y, z, B.BRASS); break; }
      case 'lolli': { const h = 3 + (rnd() * 2 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.FENCE); const hb = rnd() < 0.5 ? B.CANDY : B.NEON_M; leafBall(x, y + h + 1, z, 1, hb, 1); S(x, y + h + 1, z, hb); break; }
      case 'jungle': { // [map] cây rừng già: thân 2×2 cao, tán rộng 2 tầng, rễ nổi, dây leo rủ
        const h = 8 + (rnd() * 4 | 0);
        for (let i = 0; i < h; i++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) S(x + dx, y + i, z + dz, B.LOG);
        for (const [dx, dz] of [[-1, 0], [2, 1], [0, -1], [1, 2]]) if (rnd() < 0.8) SE(x + dx, y, z + dz, B.LOG);
        leafBall(x, y + h, z, 3, B.LEAF, 2.2); leafBall(x + 1, y + h - 3, z + 1, 2, B.LEAF, 2.4);
        for (let k = 0; k < 6; k++) { const a = rnd() * 6.283, vx = Math.round(x + Math.cos(a) * 3), vz = Math.round(z + Math.sin(a) * 3), L = 2 + (rnd() * 4 | 0); for (let j = 1; j <= L; j++) SE(vx, y + h - 1 - j, vz, B.LEAF); }
        break; }
      case 'tank': { // bồn nước trên mái: 4 chân, bồn gỗ 3×3, nắp mái dốc
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { S(x + dx, y, z + dz, B.FENCE); S(x + dx, y + 1, z + dz, B.FENCE); }
        for (let k = 2; k <= 4; k++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(x + dx, y + k, z + dz, k === 3 && (dx + dz) % 2 ? B.LOG : B.PLANK);
        S(x, y + 5, z, B.ROOF); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) S(x + dx, y + 5, z + dz, B.ROOF); break; }
      case 'antenna': { const h = 6 + (rnd() * 4 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.PIPE); for (const k of [2, 4]) { SE(x + 1, y + h - k, z, B.PIPE); SE(x - 1, y + h - k, z, B.PIPE); } S(x, y + h, z, B.LAMP); S(x, y, z, B.IRONB); break; }
      case 'dish': { // chảo ăng-ten: chân ống, đĩa 3×3 nghiêng, đèn ở tâm
        for (let i = 0; i < 3; i++) S(x, y + i, z, B.PIPE);
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dz)); if (d === 2 && Math.abs(dx) === Math.abs(dz)) continue; S(x + dx, y + 3 + (d === 2 ? 1 : 0), z + dz, d === 0 ? B.NEON_C : B.IRONB); }
        break; }
      case 'ac': { S(x, y, z, B.IRONB); SE(x + 1, y, z, B.IRONB); SE(x, y + 1, z, B.PIPE); break; }
      case 'candycane': { const h = 5 + (rnd() * 2 | 0); for (let i = 0; i < h; i++) S(x, y + i, z, B.CANDY); const dx = rnd() < 0.5 ? 1 : -1; S(x + dx, y + h, z, B.CANDY); S(x + dx * 2, y + h, z, B.CANDY); S(x + dx * 2, y + h - 1, z, B.CANDY); break; }
    }
  };
  const lampPost = (x, y, z, post = B.FENCE) => { S(x, y, z, post); S(x, y + 1, z, post); S(x, y + 2, z, B.LANTERN); };
  const boulder = (x, y, z) => { const b = th.rock || B.STONE; S(x, y, z, b); if (rnd() < 0.6) SE(x + 1, y, z, b); if (rnd() < 0.5) SE(x, y, z + 1, b); if (rnd() < 0.35) SE(x, y + 1, z, b); };
  const statue = (x, y, z, dx, dz) => { // tượng hộ vệ: chân, thân, vai, đầu, tay cầm giáo vàng
    const sx = -dz, sz = dx; const m = th.wall === B.MARBLE ? B.MARBLE : (th.pillar || B.ROCK), acc = th.trim || B.GOLDB;
    S(x, y, z, th.wall === B.MARBLE ? B.GOLDB : B.BRICK); S(x + sx, y, z + sz, th.wall === B.MARBLE ? B.GOLDB : B.BRICK); S(x - sx, y, z - sz, th.wall === B.MARBLE ? B.GOLDB : B.BRICK);
    S(x, y + 1, z, m); S(x, y + 2, z, m); S(x, y + 3, z, m); S(x + sx, y + 3, z + sz, m); S(x - sx, y + 3, z - sz, m); S(x, y + 4, z, m);
    S(x + sx, y + 2, z + sz, acc); for (let k = 1; k <= 5; k++) S(x - sx, y + k, z - sz, k === 5 ? B.LAMP : B.FENCE);
  };
  // nhà nhỏ theo chủ đề: tường, cột góc, cửa, cửa sổ kính, mái dốc 2 phía (hoặc mái bằng ở sa mạc), ống khói
  const house = (cx, y, cz, hw, hd, rot) => {
    const W = th.wall || B.PLANK, Cn = th.pillar || B.LOG, Rf = th.roof || B.ROOF, flat = th.id === 'dunes';
    const at = (u, v) => rot ? [cx + v, cz + u] : [cx + u, cz + v]; const H = 3;
    for (let u = -hw; u <= hw; u++) for (let v = -hd; v <= hd; v++) {
      const [x, z] = at(u, v); const edgeU = Math.abs(u) === hw, edgeV = Math.abs(v) === hd;
      S(x, y - 1, z, th.path || B.PLANK);
      if (!edgeU && !edgeV) { for (let k = 0; k < H; k++) S(x, y + k, z, 0); continue; }
      for (let k = 0; k < H; k++) {
        let b = (edgeU && edgeV) ? Cn : W;
        if (!(edgeU && edgeV) && k === 1 && ((edgeV && Math.abs(u) === 1 && hw >= 2) || (edgeU && v === 0 && u > 0))) b = B.GLASS;
        if (edgeV && v < 0 && u === 0 && k < 2) b = 0; // cửa
        S(x, y + k, z, b);
      }
    }
    if (flat) { for (let u = -hw - 1; u <= hw + 1; u++) for (let v = -hd - 1; v <= hd + 1; v++) { const [x, z] = at(u, v); S(x, y + H, z, (Math.abs(u) === hw + 1 || Math.abs(v) === hd + 1) ? (th.trim || B.CLAY_R) : W); } }
    else for (let k = 0; k <= hd + 1; k++) for (let u = -hw - 1; u <= hw + 1; u++) for (const sg of [1, -1]) { const v = sg * (hd + 1 - k); const [x, z] = at(u, v); S(x, y + H + k, z, (Math.abs(u) === hw + 1 && th.trim) ? th.trim : Rf); if (k > 0 && Math.abs(u) === hw && Math.abs(v) < hd + 1 - 0) { for (let kk = H; kk < H + k; kk++) { const [xx, zz] = at(u, v); SE(xx, y + kk, zz, W); } } }
    const [lx, lz] = at(0, -hd - 1); SE(lx + (rot ? 1 : 0), y + 2, lz + (rot ? 0 : 0), B.LANTERN);
    if (th.id === 'brass' || th.id === 'frost' || th.id === 'meadow') { const [x, z] = at(hw - 1, 1); for (let k = H; k < H + hd + 3; k++) S(x, y + k, z, th.id === 'brass' ? B.RBRICK : B.BRICK); }
  };
  // quét hoa/cỏ/đá lên các ô trống của một đảo
  const scatter = (cells, top, k = 1) => { for (const [x, z, e] of cells) { if (!canDeco(x, z, top)) continue; const h = hash3(x, 41, z + seed); if (flora.length && h < (th.floraK || 0) * k) S(x, top + 1, z, flora[(hash3(x, 42, z) * flora.length) | 0]); else if (e > 0.7 && h > 0.985) boulder(x, top + 1, z); } };

  // ---- vị trí đảo nhà theo bố cục ----
  // [map] tâm đảo là điểm thực đối xứng qua tâm bản đồ (C = biên giữa 2 khối 63|64); ô cục bộ (u, v) có tâm tại u+½, v+½
  // → mọi đội nhận đúng ảnh đối xứng (quay/lật) của cùng một đảo: khoảng cách tới giường, máy, cầu như nhau (trước đây lệch 1 khối)
  const slots = []; // [ti, cx, cz, fx, fz] f = hướng ra ngoài (trục)
  let BR = 8.6, BB = 10.6, Lb = 3, Ls = 3, Lg = 6, Lk = 5, R = opts.R || 38;
  if (layout === 'duel') { BR = 10.2; BB = 12.2; Lg = 7; Lk = 6; R = 46; slots.push([0, C - R, C, -1, 0], [1, C + R, C, 1, 0]); }
  else if (layout === 'ring') {
    BR = 7.6; BB = 9.2; Lb = 2; Ls = 2; Lg = 5; Lk = 4; R = 48;
    const ang = [Math.PI, 0, -Math.PI / 2, Math.PI / 2, -Math.PI * 3 / 4, Math.PI / 4, -Math.PI / 4, Math.PI * 3 / 4];
    for (let ti = 0; ti < 8; ti++) { const a = ang[ti], dx = Math.cos(a), dz = Math.sin(a); const ax = Math.abs(dx) > Math.abs(dz) + 0.01 || (Math.abs(Math.abs(dx) - Math.abs(dz)) < 0.02 && ti % 2 === 0); slots.push([ti, C + dx * R, C + dz * R, ax ? Math.sign(dx) : 0, ax ? 0 : Math.sign(dz)]); }
  } else for (const [ti, fx, fz] of [[0, -1, 0], [1, 1, 0], [2, 0, -1], [3, 0, 1]]) slots.push([ti, C + fx * R, C + fz * R, fx, fz]);
  const order = []; for (let i = 0; i < Math.min(nTeams, slots.length); i++) order.push(i);

  // [map] công trình riêng theo chủ đề ở phía sau / hai góc đảo nhà (ngoài vùng giữ trống, chỉ trên nền có đất)
  const homeBuild = (kind, P, M, wool, ti) => {
    if (!kind) return;
    const ok = (u, v) => { const [x, z] = P(u, v); return !K(x, z) && !E(x, G, z) && E(x, G + 1, z); };
    const put = (u, v, y, b) => { const [x, z] = P(u, v); S(x, y, z, b); };
    const sideS = 1, bu = -Math.round(BB) + 2, cv = Math.round(BR) - 2;
    if (kind === 'castle') {
      // tường thành sau lưng máy phát (có lỗ châu mai) + 2 tháp góc mái nhọn, cờ đội trên đỉnh
      for (let v = -cv + 1; v <= cv - 2; v++) { if (!ok(bu, v)) continue; for (let y = 1; y <= 3; y++) put(bu, v, G + y, y === 2 && v % 3 === 0 ? B.ROCK : B.BRICK); if (v % 2 === 0) put(bu, v, G + 4, B.BRICK); }
      for (const sg of [1, -1]) {
        const u0 = bu + 1, v0 = M(sg, cv - 1); if (!ok(u0, v0)) continue; const H = 7;
        for (let du = -1; du <= 1; du++) for (let dv = -1; dv <= 1; dv++) { const [x, z] = P(u0 + du, v0 + dv); if (K(x, z)) continue; for (let y = G - 3; y <= G + H; y++) S(x, y, z, (du && dv) ? B.ROCK : (y === G + 4 && !du !== !dv ? B.GLASS : B.BRICK)); if ((du + dv + 2) % 2 === 0) S(x, G + H + 1, z, B.BRICK); }
        for (let du = -1; du <= 1; du++) for (let dv = -1; dv <= 1; dv++) { const [x, z] = P(u0 + du, v0 + dv); if (!K(x, z)) S(x, G + H + 2, z, B.ROOF); }
        put(u0, v0, G + H + 3, B.ROOF); put(u0, v0, G + H + 4, B.FENCE); put(u0, v0, G + H + 5, B.FENCE); put(u0, v0 + (sg > 0 ? 1 : -1), G + H + 5, wool); put(u0, v0 + (sg > 0 ? 1 : -1), G + H + 4, wool);
        put(u0 + 2, v0, G + H - 1, B.LANTERN);
      }
    } else if (kind === 'jungle') {
      // cổng đền đổ nát sau lưng máy phát (cột rêu, xà có tượng vàng), cột gãy hai bên, cây rừng già ở góc sau
      for (const v of [-4, 3]) { if (!ok(bu, v)) continue; for (let y = 1; y <= 5; y++) put(bu, v, G + y, y === 5 ? B.BRICK : B.MOSS); }
      for (let v = -4; v <= 3; v++) { const [x, z] = P(bu, v); if (K(x, z) || E(x, G, z)) continue; if (v > -4 && v < 3 && hash3(x, 13, z) < 0.2) continue; put(bu, v, G + 6, v === 0 || v === -1 ? B.GOLDB : B.MOSS); }
      put(bu, 0, G + 7, B.LANTERN); put(bu, -2, G + 5, B.LEAF); put(bu, 2, G + 4, B.LEAF);
      for (const sg of [1, -1]) { const v0 = M(sg, cv - 1); for (const u of [1, -1]) if (ok(u, v0)) { const h = 1 + ((hash3(u, ti, v0) * 3) | 0); for (let y = 1; y <= h; y++) put(u, v0, G + y, y === h && h > 2 ? B.BRICK : B.MOSS); } }
      { const v0 = M(sideS, cv - 1); if (ok(bu + 1, v0) && ok(bu + 2, v0)) { const [x, z] = P(bu + 1, v0); tree('jungle', x, G + 1, z); } }
    } else if (kind === 'city') {
      // mái nhà: bồn nước một góc, ăng-ten góc kia, bảng neon ở mép bên, cục điều hoà
      { const v0 = M(sideS, cv - 1); if (ok(bu + 1, v0) && ok(bu + 2, v0)) { const [x, z] = P(bu + 1, v0); tree('tank', x, G + 1, z); } }
      { const v0 = M(-sideS, cv - 1); if (ok(bu + 1, v0)) { const [x, z] = P(bu + 1, v0); tree('antenna', x, G + 1, z); } }
      { const v0 = M(-sideS, cv + 1); let n = 0; for (const u of [-1, 0, 1, 2]) if (ok(u, v0)) n++; if (n === 4) { for (const u of [-1, 2]) for (let y = 1; y <= 2; y++) put(u, v0, G + y, B.PIPE); for (let u = -1; u <= 2; u++) for (let y = 3; y <= 4; y++) put(u, v0, G + y, (u + y) % 2 ? B.NEON_M : B.NEON_C); } }
      for (const [u, v] of [[-1, M(sideS, 3)], [2, M(-sideS, 4)]]) if (ok(u, v)) { const [x, z] = P(u, v); tree('ac', x, G + 1, z); }
    } else if (kind === 'space') {
      // vòm kính sau lưng (đèn bên trong), chảo ăng-ten góc kia, cánh pin mặt trời chìa ra phía sau (ra khoảng trống, không rút ngắn cầu sang đội khác)
      { const v0 = M(sideS, cv - 1), u0 = bu + 1; if (ok(u0, v0)) { for (let du = -2; du <= 2; du++) for (let dv = -2; dv <= 2; dv++) for (let y = 1; y <= 3; y++) { const d = Math.hypot(du, dv, (y - 0.5) * 1.15); if (d > 2.6 || d < 1.6) continue; const [x, z] = P(u0 + du, v0 + dv); if (!K(x, z) && !E(x, G, z)) S(x, G + y, z, B.GLASS); } put(u0, v0, G + 1, B.LAMP); } }
      { const v0 = M(-sideS, cv - 1); if (ok(bu + 1, v0)) { const [x, z] = P(bu + 1, v0); tree('dish', x, G + 1, z); } }
      for (let u = bu - 2; u >= bu - 9; u--) { put(u, 0, G - 2, B.PIPE); put(u, -1, G - 2, B.PIPE); if (u < bu - 2) for (const sg of [1, -1]) for (let k = 1; k <= 3; k++) put(u, M(sg, k), G - 2, (u - bu) % 3 === 0 ? B.IRONB : B.GLASS); }
      put(bu - 10, 0, G - 2, B.NEON_C); put(bu - 10, -1, G - 2, B.NEON_C);
    }
  };
  // ---- đảo nhà ----
  for (const [ti, cx, cz, fx, fz] of slots) {
    const active = order.includes(ti), wool = active ? woolOf(ti) : B.WOOLW;
    const ax = -fx, az = -fz, sx = -az, sz = ax; // a: hướng về tâm, s: ngang
    const P = (u, v) => [Math.floor(cx + ax * (u + 0.5) + sx * (v + 0.5)), Math.floor(cz + az * (u + 0.5) + sz * (v + 0.5))]; // ô cục bộ → khối thế giới
    const M = (sg, v) => (sg > 0 ? v : -v - 1); // ô đối xứng của v qua trục giữa đảo (v = -½)
    const Pc = (u, v) => { const [x, z] = P(u, v); return [x + 0.5, z + 0.5]; };
    const cells = island(cx, cz, BR, G, layout === 'duel' ? 11 : 9, { rb: BB, ax, az });
    const tg = { id: ti, active, c: [...P(0, 0)], f: [-fx, -fz] }; tg.c.splice(1, 0, G);
    { const a = P(Lb, -1), b = P(Lb, 0); tg.bed = [a[0], G + 1, a[1], b[0], G + 1, b[1]]; }
    tg.spawn = [cx + ax * (-Ls + 0.5), G + 1, cz + az * (-Ls + 0.5), Math.atan2(-ax, -az)]; // trên trục giữa (giữa 2 ô lối đi)
    { const g = P(-Lg, 0); tg.gen = [g[0], G + 1, g[1]]; }
    { const a = Pc(-Ls, Lk), b = Pc(-Ls, -Lk - 1); tg.shop = [a[0], G + 1, a[1]]; tg.upg = [b[0], G + 1, b[1]]; }
    info.teams[ti] = tg;
    // vùng giữ trống: giường ±3, hồi sinh, máy phát ±2, quầy, lối đi giữa, hành lang ra mép trước
    const kr = (u0, v0, u1, v1) => { const a = P(u0, v0), b = P(u1, v1); keepRect(a[0], a[1], b[0], b[1]); };
    kr(Lb - 3, -4, Lb + 3, 3); kr(-Ls - 1, -2, -Ls + 1, 1); kr(-Lg - 2, -3, -Lg + 2, 2); kr(-Ls - 1, Lk - 1, -Ls + 1, Lk + 1); kr(-Ls - 1, -Lk - 2, -Ls + 1, -Lk);
    kr(-Lg, -1, BR + 2, 0); kr(-Ls, -Lk - 1, -Ls, Lk); kr(Lb, -2, BR + 2, 1);
    // nền: lối lát từ hồi sinh → giường, vòng quanh máy phát, thảm len đội dưới giường
    for (let u = -Lg + 2; u <= Lb + 1; u++) for (const v of [-1, 0]) { const [x, z] = P(u, v); if (!E(x, G, z)) S(x, G, z, th.path || B.PATH); }
    for (let v = -Lk; v <= Lk - 1; v++) { const [x, z] = P(-Ls, v); if (!E(x, G, z) && hash3(x, 5, z) > 0.25) S(x, G, z, th.path || B.PATH); }
    for (let u = Lb - 1; u <= Lb + 1; u++) for (let v = -2; v <= 1; v++) { const [x, z] = P(u, v); S(x, G, z, ((u === Lb - 1 || u === Lb + 1) && (v === -2 || v === 1)) ? (th.carpetEdge || B.PLANK) : wool); }
    // viền đảo: chấm len màu đội cách quãng trên mép (nhìn từ xa biết ngay đảo của ai)
    for (const [x, z, e] of cells) if (e > 0.9 && !K(x, z) && (x + z) % 3 === 0 && E(x, G + 1, z)) S(x, G, z, wool);
    // máy phát: bệ 3×3 + cổng vòm 2 cột, xà ngang có len đội và đèn treo
    { const [gx, gz] = P(-Lg, 0); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(gx + dx, G, gz + dz, (dx === 0 && dz === 0) ? B.IRONB : B.PAD);
      const pil = th.pillar || B.LOG, h = 4;
      for (const v of [-3, 2]) { const [x, z] = P(-Lg - 1, v); for (let y = 1; y <= h; y++) S(x, G + y, z, pil); }
      for (let v = -3; v <= 2; v++) { const [x, z] = P(-Lg - 1, v); S(x, G + h + 1, z, v === -3 || v === 2 ? (th.trim || B.LOG) : wool); }
      for (const v of [-1, 0]) { const [x, z] = P(-Lg - 1, v); S(x, G + h + 2, z, wool); }
      for (const v of [-2, 1]) { const [x, z] = P(-Lg - 1, v); S(x, G + h, z, B.LANTERN); }
      for (const v of [-3, 2]) { const [x, z] = P(-Lg - 2, v); if (!E(x, G, z)) S(x, G + 1, z, B.FENCE); }
    }
    // quầy bán & quầy nâng cấp: bệ gạch, quầy gỗ phía sau, cột + mái sọc (len đội / trắng), đèn lồng
    for (const sg of [1, -1]) {
      const [kx, kz] = P(-Ls, M(sg, Lk)); S(kx, G, kz, B.BRICK);
      const ub = (u, v) => P(u, M(sg, v));
      for (const u of [-Ls - 1, -Ls, -Ls + 1]) { const [x, z] = ub(u, Lk + 1.01); if (!E(x, G, z)) { S(x, G + 1, z, u === -Ls ? (th.wall || B.PLANK) : B.PLANK); if (u !== -Ls) S(x, G + 2, z, B.LOG); } }
      for (const u of [-Ls - 2, -Ls + 2]) { const [x, z] = ub(u, Lk + 1.01); if (!E(x, G, z)) for (let y = 1; y <= 3; y++) S(x, G + y, z, B.FENCE); const [x2, z2] = ub(u, Lk - 1.01); if (!E(x2, G, z2)) for (let y = 1; y <= 3; y++) S(x2, G + y, z2, B.FENCE); }
      for (let u = -Ls - 2; u <= -Ls + 2; u++) for (let v = Lk - 1; v <= Lk + 1; v++) { const [x, z] = ub(u, v + 0.01); S(x, G + 4, z, ((u + 10) % 2) ? wool : B.WOOLW); }
      { const [x, z] = ub(-Ls, Lk + 1.01); if (!E(x, G, z)) S(x, G + 3, z, B.LANTERN); }
    }
    // cờ đội ở hai góc trước + cột đèn bên lối đi
    for (const sg of [1, -1]) {
      const [x, z] = P(BR - 3.2, M(sg, BR - 4.2)); if (!E(x, G, z) && E(x, G + 1, z)) { for (let y = 1; y <= 4; y++) S(x, G + y, z, B.FENCE); const [bx, bz] = P(BR - 3.2, M(sg, BR - 5.2)); S(bx, G + 4, bz, wool); S(bx, G + 3, bz, wool); S(x, G + 5, z, B.LANTERN); }
      const [lx, lz] = P(0, M(sg, 2)); if (!E(lx, G, lz) && !K(lx, lz)) lampPost(lx, G + 1, lz);
    }
    // [map] mái che giường: 4 cột mảnh + khung len đội ở tầng 5 (chỗ đứng thủ giường dễ nhận ra, không chắn lối đi/xây lớp bọc)
    if (active) { const post = th.build === 'space' || th.build === 'city' ? B.PIPE : B.FENCE;
      for (const [u, v] of [[Lb - 2, -3], [Lb + 2, -3], [Lb - 2, 2], [Lb + 2, 2]]) { const [x, z] = P(u, v); if (E(x, G, z) || !E(x, G + 1, z)) continue; for (let y = 1; y <= 4; y++) S(x, G + y, z, post); }
      const beam = th.build === 'space' ? B.IRONB : th.build === 'city' ? B.ROCK : (th.trim && th.trim !== B.GOLDB ? th.trim : B.LOG);
      for (let u = Lb - 2; u <= Lb + 2; u++) for (let v = -3; v <= 2; v++) { if (u !== Lb - 2 && u !== Lb + 2 && v !== -3 && v !== 2) continue; const [x, z] = P(u, v); S(x, G + 5, z, beam); }
      for (const v of [-3, 2]) { const [x, z] = P(Lb, v); S(x, G + 6, z, wool); S(x, G + 4, z, wool); } // cờ đuôi nheo màu đội ở giữa hai xà
      for (const u of [Lb - 2, Lb + 2]) { const [x, z] = P(u, -1); S(x, G + 4, z, B.LANTERN); } }
    homeBuild(th.build, P, M, wool, ti);
    // cây, đá, hoa
    const tk = th.trees || [];
    if (tk.length) for (const [u, v] of [[1, 6.4], [1, -7.4], [-BB + 2.6, 3.2], [-BB + 2.6, -4.2]]) { if (layout === 'ring' && Math.abs(v) > 5.5) continue; const [x, z] = P(u, v); if (canDeco(x, z, G) && rnd() < 0.7) tree(pickA(tk), x, G + 1, z); }
    rimDecor(cells, G, cx, cz, BR, [ax, az, 1, Math.PI]);
    scatter(cells, G);
    // thác đổ từ vách sau (và một bên)
    { const back = Math.atan2(-az, -ax); fallAt(cx, cz, back + 0.45, BB, G); if (rnd() < 0.3) fallAt(cx, cz, back - 0.9, BR, G); }
    if (active) { S(tg.bed[0], G + 1, tg.bed[2], B.BED); S(tg.bed[3], G + 1, tg.bed[5], B.BED); }
  }

  // ---- đảo pha lê ----
  let cpos;
  if (layout === 'duel') cpos = [[-20, -22], [-20, 22], [20, -22], [20, 22]];
  else if (layout === 'ring') { cpos = []; for (let k = 0; k < 4; k++) { const a = (opts.ringCA != null ? opts.ringCA : 1.2305 /* ≈70.5°: đảo pha lê cách đều đảo trục và đảo chéo (kiểm bằng tests/thu-giuong-maps) */) + k * Math.PI / 2, rc = opts.ringCR || 28; cpos.push([Math.round(Math.cos(a) * rc), Math.round(Math.sin(a) * rc)]); } }
  else { const D = Math.round(R * 0.68); cpos = [[-D, -D], [D, -D], [-D, D], [D, D]]; }
  for (const [qx, qz] of cpos) {
    const cx = Math.floor(C + qx + Math.sign(qx) * 0.5), cz = Math.floor(C + qz + Math.sign(qz) * 0.5), top = G + 1 + (th.crysDY || 0); // [map] tâm đối xứng · đa dạng độ cao
    const fax = Math.sign(qx) === Math.sign(qz) ? Math.sign(qx) : 0, faz = fax ? 0 : Math.sign(qz); // khung cục bộ quay theo tâm
    const cells = island(cx + 0.5, cz + 0.5, 5.2, top, 7, { ax: fax, az: faz });
    keepRect(cx - 2, cz - 2, cx + 2, cz + 2);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(cx + dx, top, cz + dz, (dx === 0 && dz === 0) ? B.CRYS : B.PAD);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) S(cx + dx, top, cz + dz, th.path || B.PATH);
    info.crys.push([cx, top + 1, cz]);
    // đền nhỏ: 4 cột góc, đỉnh cột có cụm pha lê phát sáng; vòng pha lê quanh chân
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { if (E(cx + dx, top, cz + dz)) continue; for (let y = 1; y <= 3; y++) S(cx + dx, top + y, cz + dz, th.pillar || B.BRICK); S(cx + dx, top + 4, cz + dz, B.LAMP); SE(cx + dx, top + 5, cz + dz, B.CRYST); }
    for (const [x, z, e] of cells) if (canDeco(x, z, top) && hash3(x, 51, z) > 0.8) S(x, top + 1, z, e > 0.6 ? B.CRYST : pickA(flora.length ? flora : [B.CRYST]));
    rimDecor(cells, top, cx + 0.5, cz + 0.5, 5.2, [fax, faz, 2, 0]);
    if (rnd() < 0.4) fallAt(cx + 0.5, cz + 0.5, Math.atan2(qz, qx), 5.2, top);
  }

  // ---- đảo trung tâm: 3 tầng, đài kỷ niệm theo chủ đề, máy ngọc lục ----
  // vòng ngoài chỉ cao hơn đảo nhà 1 khối → máy (và người) bước/nhảy lên được, không vướng vách 2 khối
  const CR = layout === 'duel' ? 15 : 12.5, CY = G + 1;
  const cc = island(C, C, CR, CY, 12, { sym4: true });
  for (let z = -6; z < 6; z++) for (let x = -6; x < 6; x++) { const d = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) - 0.5; /* [map] đối xứng qua biên giữa */ if (d <= 4) S(C + x, CY + 1, C + z, d === 4 ? (th.path || B.PATH) : th.top); if (d <= 2) S(C + x, CY + 2, C + z, d === 2 ? (th.trim === B.LOG ? B.BRICK : th.trim || B.BRICK) : (th.wall === B.PLANK ? B.BRICK : th.wall || B.BRICK)); }
  let gp = layout === 'duel' ? [[0.5, -8.5], [-0.5, 8.5]] : layout === 'ring' ? [[-7.5, 7.5], [7.5, -7.5], [7.5, 7.5], [-7.5, -7.5]] : [[-7.5, 7.5], [7.5, -7.5]];
  for (const [gx, gz] of gp) { const x = Math.floor(C + gx), z = Math.floor(C + gz); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(x + dx, CY, z + dz, (dx === 0 && dz === 0) ? B.EMER : B.PAD); info.gems.push([x, CY + 1, z]); keepRect(x - 2, z - 2, x + 2, z + 2);
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { if (E(x + dx, CY, z + dz) || !E(x + dx, CY + 1, z + dz)) continue; S(x + dx, CY + 1, z + dz, th.pillar || B.BRICK); S(x + dx, CY + 2, z + dz, B.LANTERN); } }
  keepRect(C - 5, C - 5, C + 5, C + 5);
  // cột góc tầng 2 + đèn
  for (const [lx, lz] of [[-5, -5], [4, 4], [-5, 4], [4, -5]]) { for (let y = 1; y <= 3; y++) S(C + lx, CY + 1 + y, C + lz, th.pillar || B.BRICK); S(C + lx, CY + 5, C + lz, B.LAMP); }
  // đài giữa
  const mon = th.id;
  const Y4 = CY + 3;
  if (mon === 'meadow' || mon === 'temple') { tree(mon === 'temple' ? 'golden' : 'blossom', C, Y4, C); }
  else if (mon === 'dunes') { for (let y = 0; y < 7; y++) { S(C, Y4 + y, C, y === 6 ? B.GOLDB : B.SANDSTONE); if (y < 2) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) S(C + dx, Y4 + y, C + dz, B.SANDSTONE); } }
  else if (mon === 'frost') { tree('spike', C, Y4, C); S(C, Y4 + 9, C, B.ICE); S(C, Y4 + 10, C, B.LAMP); }
  else if (mon === 'ember') { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { S(C + dx, Y4, C + dz, B.OBS); S(C + dx, Y4 + 1, C + dz, B.OBS); } S(C, Y4, C, B.MAGMA); S(C, Y4 + 1, C, B.MAGMA); S(C, Y4 + 2, C, B.LAVA); S(C, Y4 + 3, C, B.LAVA); for (const [dx, dz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) S(C + dx, Y4, C + dz, B.OBS); }
  else if (mon === 'shroom') tree('shroomB', C, Y4, C);
  else if (mon === 'brass') { for (let y = 0; y < 6; y++) { S(C, Y4 + y, C, y === 3 ? B.GEAR : B.BRASS); } for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { S(C + dx, Y4 + 3, C + dz, B.GEAR); S(C + dx, Y4, C + dz, B.RBRICK); } S(C, Y4 + 6, C, B.COPPER); S(C, Y4 + 7, C, B.LANTERN); }
  else if (mon === 'castle') { // tháp canh giữa: thân 3×3 gạch, lỗ châu mai, mái ngói nhọn, cờ
    for (let y = 0; y < 8; y++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(C + dx, Y4 + y, C + dz, dx && dz ? B.ROCK : (y === 4 && (!dx !== !dz) ? B.GLASS : B.BRICK));
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dz)); if (d === 2) { S(C + dx, Y4 + 8, C + dz, B.BRICK); if ((dx + dz) % 2 === 0) S(C + dx, Y4 + 9, C + dz, B.BRICK); } else S(C + dx, Y4 + 8, C + dz, B.ROCK); }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(C + dx, Y4 + 9, C + dz, B.ROOF); S(C, Y4 + 10, C, B.ROOF); S(C, Y4 + 11, C, B.FENCE); S(C, Y4 + 12, C, B.LAMP); }
  else if (mon === 'jungle') { // kim tự tháp bậc rêu, đỉnh tượng vàng + đèn, cây rừng già hai bên
    for (const [r, y, b] of [[2, 0, B.MOSS], [1, 1, B.BRICK], [0, 2, B.GOLDB]]) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) S(C + dx, Y4 + y, C + dz, b);
    S(C, Y4 + 3, C, B.LANTERN); for (const [dx, dz] of [[2, 2], [-2, -2], [2, -2], [-2, 2]]) SE(C + dx, Y4 + 1, C + dz, B.LEAF); }
  else if (mon === 'city') { // toà tháp kính giữa: thân kính khung đá, đỉnh ăng-ten đèn đỏ, vòng neon
    for (let y = 0; y < 9; y++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) S(C + dx, Y4 + y, C + dz, dx && dz ? B.ROCK : (y % 3 === 2 ? B.ROCK : B.GLASS));
    S(C, Y4 + 1, C, B.LAMP); S(C, Y4 + 4, C, B.LAMP); S(C, Y4 + 7, C, B.LAMP);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) S(C + dx, Y4 + 6, C + dz, (dx + dz) % 2 ? B.NEON_M : B.NEON_C);
    tree('antenna', C, Y4 + 9, C); }
  else if (mon === 'space') { // lò phản ứng: lõi đèn trong ống kính, vòng neon lơ lửng 2 tầng
    for (let y = 0; y < 7; y++) { S(C, Y4 + y, C, y % 2 ? B.LAMP : B.NEON_C); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) S(C + dx, Y4 + y, C + dz, B.GLASS); }
    for (const [ry, rr] of [[3, 3], [6, 2]]) for (let a = 0; a < 32; a++) { const x = Math.round(C + Math.cos(a / 32 * 6.283) * rr), z = Math.round(C + Math.sin(a / 32 * 6.283) * rr); if (Math.abs(x - C) + Math.abs(z - C) > 1) S(x, Y4 + ry, z, B.NEON_C); }
    S(C, Y4 + 7, C, B.IRONB); S(C, Y4 + 8, C, B.PIPE); S(C, Y4 + 9, C, B.LAMP); }
  else if (mon === 'candy') { for (let y = 0; y < 5; y++) S(C, Y4 + y, C, B.CANDY); leafBall(C, Y4 + 6, C, 2, B.NEON_M, 1); S(C, Y4 + 6, C, B.NEON_C); }
  if (th.statues) for (const [dx, dz] of [[0, -3], [0, 3], [-3, 0], [3, 0]]) statue(C + dx * 2, CY + 1, C + dz * 2, Math.sign(dx), Math.sign(dz));
  // cây quanh trung tâm, hoa cỏ
  { const tk = th.trees || []; if (tk.length) for (const [dx, dz] of [[9, 3], [-10, -4]]) { const x = C + dx, z = C + dz; const top = surf(x, z, CY); if (top > 0 && canDeco(x, z, top)) tree(pickA(tk), x, top + 1, z); } }
  for (const [x, z, e] of cc) { const top = surf(x, z, CY + 1); if (top > 0 && canDeco(x, z, top) && hash3(x, 61, z) < (th.floraK || 0) * 1.2 && flora.length) S(x, top + 1, z, pickA(flora)); }
  rimDecor(cc, CY, C, C, CR);
  for (let k = 0; k < 2; k++) fallAt(C, C, k * 3.1 + 0.4, CR, CY);

  // ---- làng nhỏ trên đảo phụ (ngoài đường đi chính) ----
  const vil = layout === 'duel' ? [[-18, -50], [18, 50], [0, -54]] : layout === 'ring' ? [[-52, -52], [52, 52]] : [[-46, -46], [46, 46]];
  for (const [vx, vz] of vil) {
    const x = Math.round(C + vx), z = Math.round(C + vz); if (x < 8 || z < 8 || x > w.sx - 9 || z > w.sz - 9) continue;
    const top = G - 2 + (rnd() * 6 | 0); const cells = island(x + 0.5, z + 0.5, 5.6, top, 6);
    const rot = rnd() < 0.5; house(x, top + 1, z, rot ? 2 : 3, rot ? 3 : 2, rot);
    const tk = th.trees || []; if (tk.length) { const a = rnd() * 6.28; tree(pickA(tk), Math.round(x + Math.cos(a) * 4.6), top + 1, Math.round(z + Math.sin(a) * 4.6)); }
    lampPost(x + (rot ? 4 : 0), top + 1, z + (rot ? 0 : 4), th.id === 'brass' ? B.PIPE : B.FENCE);
    rimDecor(cells, top, x + 0.5, z + 0.5, 5.6); scatter(cells, top, 1.5);
    fallAt(x + 0.5, z + 0.5, Math.atan2(vz, vx), 5.6, top);
  }
  // ---- đảo nhỏ trôi nổi trang trí (vòng ngoài + vài đảo xa thấp) ----
  const outR = layout === 'ring' ? 58 : layout === 'duel' ? 56 : 52;
  for (let i = 0; i < 5; i++) {
    const a = rnd() * 6.283, r = outR + rnd() * 6, x = C + Math.cos(a) * r, z = C + Math.sin(a) * r;
    if (x < 5 || z < 5 || x > w.sx - 6 || z > w.sz - 6) continue;
    const top = G - 7 + (rnd() * 16 | 0), rr = 1.6 + rnd() * 2.2;
    if (!E(x, top, z) || !E(x, top + 6, z) || !E(x + 3, top, z) || !E(x - 3, top, z) || !E(x, top, z + 3) || !E(x, top, z - 3)) continue;
    const cells = island(x, z, rr, top, 4 + (rr | 0));
    const tk = th.trees || []; if (tk.length && rr > 2.4 && rnd() < 0.8) tree(pickA(tk), Math.floor(x), top + 1, Math.floor(z));
    else if (rnd() < 0.5) boulder(Math.floor(x), top + 1, Math.floor(z));
    scatter(cells, top, 2);
    if (rr > 2.8 && rnd() < 0.35) fallAt(x, z, rnd() * 6.283, rr, top);
  }
  info.order = order;
  info.seaY = th.sea === 'cloud' ? null : SEA_Y;
  return info;
}
