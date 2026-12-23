// Thủ Giường – đồ hoạ: mã mặt gói trong aTile (pháp tuyến / cây cỏ lắc / lá rung) + chất lượng Tự động
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, BLOCKS } from '../games/thu-giuong/data.js';
import { World } from '../games/thu-giuong/world.js';
import { meshChunk } from '../games/thu-giuong/mesher.js';
import { autoQualityStep } from '../games/thu-giuong/render.js';

const verts = (m) => { const o = []; if (!m) return o; for (let i = 0; i < m.v.length; i += 7) { const t = m.v[i + 5], code = Math.floor(t / 256 + 0.002); o.push({ x: m.v[i], y: m.v[i + 1], z: m.v[i + 2], tile: t - code * 256, code }); } return o; };

test('gfx: khối đơn – 6 mặt có mã pháp tuyến đúng hình học, ô vân giữ nguyên', () => {
  const w = new World(16, 16, 16); w.set(4, 4, 4, B.ROCK);
  const v = verts(meshChunk(w, 0, 0, 0).opq); assert.equal(v.length, 24);
  const codes = new Set(v.map((p) => p.code)); assert.deepEqual([...codes].sort(), [0, 1, 2, 3, 4, 5]);
  const want = { 0: ['x', 5], 1: ['x', 4], 2: ['y', 5], 3: ['y', 4], 4: ['z', 5], 5: ['z', 4] };
  for (const p of v) { const [ax, val] = want[p.code]; assert.equal(p[ax], val, 'mặt mã ' + p.code + ' nằm ở ' + ax + '=' + val); assert.ok(BLOCKS[B.ROCK].t.includes(p.tile)); }
});

test('gfx: cây cỏ – ngọn mã 7 (lắc), gốc mã 6; kẹo mút/pha lê không lắc; lá có cờ rung (+8)', () => {
  const w = new World(16, 16, 16);
  w.set(2, 1, 2, B.DIRT); w.set(2, 2, 2, B.TGRASS);
  w.set(6, 1, 6, B.DIRT); w.set(6, 2, 6, B.LOLLI);
  w.set(10, 5, 10, B.LEAF);
  const m = meshChunk(w, 0, 0, 0);
  const xp = verts(m.xp);
  const grass = xp.filter((p) => Math.abs(p.x - 2.5) < 0.6 && Math.abs(p.z - 2.5) < 0.6), lol = xp.filter((p) => Math.abs(p.x - 6.5) < 0.6);
  assert.ok(grass.length >= 8 && lol.length >= 8);
  for (const p of grass) assert.equal(p.code, p.y > 2.5 ? 7 : 6);
  for (const p of lol) assert.equal(p.code, 6);
  const leaf = verts(m.cut); assert.equal(leaf.length, 24);
  for (const p of leaf) { assert.ok(p.code >= 8 && p.code <= 13, 'lá: ' + p.code); assert.equal(p.tile, BLOCKS[B.LEAF].t[0]); }
});

test('gfx: mọi đỉnh của một đảo thật giải mã được (ô < 256, mã hợp lệ)', async () => {
  const { genMap } = await import('../games/thu-giuong/world.js');
  const w = new World(); genMap(w, 0, 4);
  let n = 0;
  for (let cy = 0; cy < w.cy; cy++) for (let cz = 0; cz < w.cz; cz++) for (let cx = 0; cx < w.cx; cx++) { const m = meshChunk(w, cx, cy, cz); if (!m) continue; for (const k of ['opq', 'trn', 'cut', 'xp']) for (const p of verts(m[k])) { assert.ok(p.tile >= 0 && p.tile < 256 && Number.isInteger(p.tile)); assert.ok([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(p.code)); n++; } }
  assert.ok(n > 1000, 'đỉnh: ' + n);
});

test('gfx: chất lượng Tự động – nâng khi dư sức lâu, trả lại khi vừa nâng mà chậm, hạ khi độ phân giải chạm sàn', () => {
  const vs = 16.7; let a = {}; let q = 0, t = 0;
  for (let i = 0; i < 4; i++) { const o = autoQualityStep(a, t += 2000, 16.6, 17, vs, q, 1, 1); assert.equal(o.q, 0); }
  let o = autoQualityStep(a, t += 2000, 16.6, 17, vs, q, 1, 1); assert.equal(o.q, 1); q = 1;
  o = autoQualityStep(a, t += 2000, 30, 34, vs, q, 1, 1); assert.equal(o.q, 0); assert.equal(o.s, 1); q = 0;
  for (let i = 0; i < 12; i++) { o = autoQualityStep(a, t += 2000, 16.6, 17, vs, q, 1, 1); assert.equal(o.q, 0, 'không thử nâng lại'); }
  a = {}; o = autoQualityStep(a, 1000, 30, 34, vs, 1, 0.65, 2); assert.equal(o.q, 0); assert.equal(o.s, 0.85);
  a = {}; o = autoQualityStep(a, 1000, 30, 34, vs, 0, 0.6, 2); assert.equal(o.q, 0, 'mức thấp nhất giữ nguyên');
  a = {}; for (let i = 0; i < 20; i++) o = autoQualityStep(a, i * 2000, 16.6, 17, vs, 2, 1, 2); assert.equal(o.q, 2, 'không vượt mức cao nhất');
});

test('gfx: hồ sơ cũ chuyển 1 lần sang chất lượng Tự động, lựa chọn sau đó được giữ', async () => {
  let saved = { set: { quality: 2, sens: 1.4 } };
  globalThis.window = globalThis.window || {}; const prev = window.Hub;
  window.Hub = { get: () => saved, set: (k, v) => { saved = JSON.parse(JSON.stringify(v)); }, t: (a) => a };
  try {
    const { loadProfile, saveProfile } = await import('../games/thu-giuong/prog.js?gfx');
    const p = loadProfile(); assert.equal(p.set.quality, -1); assert.equal(p.set.sens, 1.4);
    p.set.quality = 2; saveProfile(p); assert.equal(loadProfile().set.quality, 2, 'chọn tay sau khi chuyển → giữ nguyên');
  } finally { window.Hub = prev; }
});

// [tgB w26] hậu kỳ: giả lập GL ghi lệnh → kiểm tra dựng khung, vẽ vào khung riêng, kết thúc trả về khung mặc định; lỗi khung → tắt êm
import { Post } from '../games/thu-giuong/post.js';
function mockGL(complete = true) {
  const log = []; let id = 0; const mk = () => ({ id: ++id });
  const gl = new Proxy({ FRAMEBUFFER_COMPLETE: 1, MAX_SAMPLES: 2, log, bound: null,
    getParameter: () => 4, checkFramebufferStatus: () => (complete ? 1 : 0),
    createFramebuffer: mk, createRenderbuffer: mk, createTexture: mk,
    bindFramebuffer(t, fb) { log.push(['fb', t, fb]); if (t === 'FRAMEBUFFER' || t === 'DRAW_FRAMEBUFFER') gl.bound = fb; },
    drawArrays() { log.push(['draw', gl.bound]); }, blitFramebuffer() { log.push(['blit']); } }, {
    get(o, k) { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z0-9_]+$/.test(k)) return k; return () => {}; } });
  return gl;
}
test('gfx: hậu kỳ – vẽ cảnh vào MSAA, phân giải, 9 lượt nhỏ, lượt cuối ra màn hình', () => {
  const gl = mockGL(); const r = { gl, quad: {} }; const prog = () => ({ p: {}, u: {}, a: {} });
  const P = new Post(r, prog); assert.equal(P.begin(800, 450), true); assert.ok(P.msFB);
  assert.equal(gl.bound, P.msFB, 'cảnh vẽ vào khung MSAA');
  P.sun([0, 0, 800, 450], 0.5, 0.7, 1, [1, 1, 1]); P.end({});
  const draws = gl.log.filter((x) => x[0] === 'draw'); assert.equal(draws.length, 9, 'lọc + 2 tầng mờ + tia + ghép');
  assert.equal(draws[draws.length - 1][1], null, 'lượt ghép vẽ ra khung mặc định');
  assert.ok(gl.log.some((x) => x[0] === 'blit'));
  // 2 khung nhìn (chia đôi màn hình) → không tia nắng
  gl.log.length = 0; P.begin(800, 450); P.sun([0, 0, 400, 450], 0.5, 0.5, 1, [1, 1, 1]); P.sun([400, 0, 400, 450], 0.5, 0.5, 1, [1, 1, 1]); P.end({});
  assert.equal(gl.log.filter((x) => x[0] === 'draw').length, 8);
});
test('gfx: hậu kỳ – khung không hoàn chỉnh → begin trả false và không thử lại mỗi khung', () => {
  const gl = mockGL(false); const P = new Post({ gl, quad: {} }, () => ({ p: {}, u: {}, a: {} }));
  assert.equal(P.begin(640, 360), false); assert.equal(P.failed, true); assert.equal(P.begin(640, 360), false); assert.equal(gl.bound, null);
});
