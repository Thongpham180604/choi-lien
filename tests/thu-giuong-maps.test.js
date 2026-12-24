// [map] kiểm tra mọi bản đồ × số đội: hồi sinh đứng được, giường/máy/quầy đúng chỗ, đối xứng giữa các đội,
// đi bộ tới máy/quầy nhà không cần khối, bắc cầu tới pha lê/ngọc/giường địch được (A* của máy) với số khối hợp lý
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, BLOCKS, THEMES } from '../games/thu-giuong/data.js';
import { World, genMap, G } from '../games/thu-giuong/world.js';
import { findPath } from '../games/thu-giuong/ai.js';

const solid = (w, x, y, z) => w.solidAt(x, y, z);
const standable = (w, x, y, z) => solid(w, x, y - 1, z) && !solid(w, x, y, z) && !solid(w, x, y + 1, z);
const C = 64;
// 0-1 BFS trên ô (x, y, z), y ∈ [G-6, G+10]: đi bộ (lên 1, xuống ≤ 3) giá 0; bắc cầu sang ô kế bên cùng tầng / xây cột lên 1 tầng giá 1 khối
// → số khối ít nhất cần đặt để tới mục tiêu (như người chơi bắc cầu). Trả về Int16Array khoảng cách (-1 = không tới được)
export function blockDist(w, sx, sy, sz) {
  const Y0 = G - 6, NY = 17, SX = w.sx, SZ = w.sz, N = SX * SZ * NY, D = new Int16Array(N).fill(-1), q = new Int32Array(N * 2); let h = N, t = N;
  const key = (x, y, z) => ((y - Y0) * SZ + z) * SX + x; const fr = (x, y, z) => !solid(w, x, y, z) && !solid(w, x, y + 1, z);
  const s0 = key(sx, sy, sz); D[s0] = 0; q[t++] = s0; const fin = new Uint8Array(N);
  const relax = (k, d, front) => { if (D[k] >= 0 && D[k] <= d) return; D[k] = d; if (front) q[--h] = k; else q[t++] = k; };
  while (h < t) {
    const k = q[h++]; if (fin[k]) continue; fin[k] = 1; const d = D[k];
    const x = k % SX, z = ((k / SX) | 0) % SZ, y = ((k / (SX * SZ)) | 0) + Y0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz; if (nx < 1 || nz < 1 || nx >= SX - 1 || nz >= SZ - 1) continue; let walked = false;
      for (const dy of [0, 1, -1, -2, -3]) { const ny = y + dy; if (ny < Y0 || ny >= Y0 + NY) continue; if (!standable(w, nx, ny, nz)) continue; if (dy > 0 && solid(w, x, y + 2, z)) continue; if (dy < 0) { let ok = true; for (let k2 = 0; k2 > dy; k2--) if (solid(w, nx, y + k2, nz) || solid(w, nx, y + k2 + 1, nz)) ok = false; if (!ok) continue; } relax(key(nx, ny, nz), d, true); walked = true; break; }
      if (!walked && fr(nx, y, nz) && !solid(w, nx, y - 1, nz)) relax(key(nx, y, nz), d + 1, false);
    }
    if (y + 1 < Y0 + NY && fr(x, y + 1, z) && !solid(w, x, y + 2, z)) relax(key(x, y + 1, z), d + 1, false);
  }
  return { at: (x, y, z) => { let b = -1; for (let dy = -2; dy <= 2; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy; if (yy < Y0 || yy >= Y0 + NY) continue; const v = D[key(x + dx, yy, z + dz)]; if (v >= 0 && (b < 0 || v < b)) b = v; } return b; } };
}

export function checkMap(th, nT, seed) {
  const w = new World(128, 64, 128); const m = genMap(w, th, nT, seed); const id = THEMES[th].id + '/' + nT + '/' + seed; const out = { id, bridges: [] };
  assert.equal(m.order.length, Math.min(nT, 8), id + ' số đội');
  const tms = m.order.map((t) => m.teams[t]);
  for (const t of tms) {
    const [sx, sy, sz] = t.spawn, x = Math.floor(sx), z = Math.floor(sz);
    assert.ok(standable(w, x, sy, z), `${id} đội ${t.id}: hồi sinh không đứng được`);
    assert.ok(w.groundY(x, z, sy) >= G - 1, `${id} đội ${t.id}: hồi sinh trên khoảng trống`);
    for (const k of [0, 3]) { assert.equal(w.get(t.bed[k], t.bed[k + 1], t.bed[k + 2]), B.BED, `${id} đội ${t.id}: thiếu giường`); assert.ok(solid(w, t.bed[k], t.bed[k + 1] - 1, t.bed[k + 2]), `${id}: giường lơ lửng`); }
    assert.ok(solid(w, t.gen[0], t.gen[1] - 1, t.gen[2]), `${id} đội ${t.id}: máy phát không có bệ`);
    for (const q of [t.shop, t.upg]) assert.ok(standable(w, Math.floor(q[0]), q[1], Math.floor(q[2])), `${id} đội ${t.id}: quầy bị chắn/lơ lửng`);
    // đi bộ trên đảo nhà (0 khối): hồi sinh → máy phát, quầy, nâng cấp, giường
    const bd = blockDist(w, x, sy, z); t._bd = bd;
    for (const [nm, q] of [['máy', t.gen], ['quầy', t.shop], ['nâng cấp', t.upg], ['giường', [t.bed[0], t.bed[1], t.bed[2]]]]) assert.equal(bd.at(Math.floor(q[0]), q[1], Math.floor(q[2])), 0, `${id} đội ${t.id}: không đi bộ tới ${nm}`);
  }
  // đối xứng: khoảng cách từ tâm tới hồi sinh/giường/máy như nhau giữa các đội cùng lớp (vòng 8: 4 đảo trục + 4 đảo chéo)
  const cls = m.layout === 'ring' ? [tms.filter((t) => t.id < 4), tms.filter((t) => t.id >= 4)] : [tms];
  for (const grp of cls) { if (grp.length < 2) continue;
    for (const [key, f] of [['spawn', (t) => [t.spawn[0], t.spawn[2]]], ['gen', (t) => [t.gen[0] + 0.5, t.gen[2] + 0.5]], ['bed', (t) => [(t.bed[0] + t.bed[3]) / 2 + 0.5, (t.bed[2] + t.bed[5]) / 2 + 0.5]]]) {
      const ds = grp.map((t) => { const [x, z] = f(t); return Math.hypot(x - C, z - C); }); assert.ok(Math.max(...ds) - Math.min(...ds) < 0.75, `${id}: lệch đối xứng ${key} ${ds.map((d) => d.toFixed(2))}`); } }
  assert.ok(m.crys.length >= 2 && m.gems.length >= 2, id + ' thiếu máy giữa');
  // bắc cầu được: mỗi đội → mọi máy pha lê/ngọc và giường địch; số khối cần như nhau giữa các đội (công bằng)
  const per = [];
  for (const t0 of tms) { const bd = t0._bd, row = [];
    for (const [nm, q] of [...m.crys.map((c) => ['pha lê', c]), ...m.gems.map((c) => ['ngọc', c]), ...tms.filter((t) => t !== t0).map((t) => ['giường ' + t.id, [t.bed[0], t.bed[1], t.bed[2]]])]) {
      const n = bd.at(Math.floor(q[0]), q[1], Math.floor(q[2])); assert.ok(n > 0, `${id} đội ${t0.id}: không tới được ${nm}`); assert.ok(n <= 60, `${id} đội ${t0.id}: tới ${nm} cần ${n} khối (quá xa)`); row.push(n);
    }
    per.push(row.slice().sort((a, b) => a - b)); }
  const near = per.map((r) => r[0]), far = per.map((r) => r[r.length - 1]);
  assert.ok(Math.max(...near) - Math.min(...near) <= 3, `${id}: mục tiêu gần nhất lệch giữa các đội ${near}`);
  out.near = near; out.far = far;
  return out;
}

test('bản đồ: ≥ 12 chủ đề, có ảnh thu nhỏ, mã chủ đề không trùng', async () => {
  const fs = await import('node:fs');
  assert.ok(THEMES.length >= 12);
  assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
  for (const t of THEMES) { assert.ok(fs.existsSync(new URL(`../games/thu-giuong/maps/${t.id}.webp`, import.meta.url)), 'thiếu maps/' + t.id + '.webp'); assert.ok(t.vi && t.en && t.sky && t.top); for (const k of ['top', 'mid', 'deep']) assert.ok(BLOCKS[t[k]] && BLOCKS[t[k]].solid, t.id + '.' + k); }
});
for (let th = 0; th < THEMES.length; th++) test(`bản đồ ${THEMES[th].id}: 2/3/4/8 đội đứng được, đối xứng, bắc cầu tới được mọi mục tiêu`, () => {
  for (const nT of [2, 3, 4, 8]) for (const seed of [7, 424242]) checkMap(th, nT, seed);
});
test('bản đồ: sinh tất định theo hạt giống (online hai máy dựng giống hệt)', () => {
  for (const th of [0, THEMES.length - 1, THEMES.length - 2]) { const a = new World(128, 64, 128), b = new World(128, 64, 128); genMap(a, th, 4, 99); genMap(b, th, 4, 99); assert.ok(Buffer.compare(Buffer.from(a.d), Buffer.from(b.d)) === 0); }
});
