// Đấu trường 3D (k3d/render3d/env): ánh xạ bản đồ → chủ đề, hình dạng sàn, ánh sáng – phần không cần WebGL
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, REGIONS } from '../games/chien-hon/data.js';
import { arenaFor, lightsFor, shapeOf, THEMES, ARENAS, MAPMETA } from '../games/chien-hon/k3d/render3d/env/index.js';
import { LOOKS } from '../games/chien-hon/k3d/render3d/looks.js';

test('mọi bản đồ của data.js đều có đấu trường riêng', () => {
  for (const m of MAPS) { const a = arenaFor(m.id); assert.equal(a.theme, m.id, m.id); assert.ok(THEMES[m.id].build, m.id); assert.equal(MAPMETA[m.id].w, m.w); }
  for (const id of ARENAS) assert.ok(THEMES[id], id);
});
test('phiêu lưu, trùm, tháp, online, tập luyện, ngẫu nhiên', () => {
  for (const R of REGIONS) { const a = arenaFor('adv:' + R.map); assert.equal(a.flags.adv, 1); assert.ok(THEMES[a.theme]); }
  assert.equal(arenaFor('adv:temple').theme, 'village');
  assert.deepEqual(arenaFor('boss:snow'), { theme: 'snow', flags: { boss: 1 } }); assert.equal(arenaFor('adv:3:snow').theme, 'snow'); assert.equal(arenaFor('adv:0:temple').theme, 'village'); assert.equal(arenaFor('boss:glacier:snow').theme, 'snow'); assert.equal(arenaFor('tower:12:bamboo').theme, 'bamboo'); assert.equal(arenaFor('tower:20:roof').theme, 'sanctum'); assert.ok(arenaFor('tower:15:roof').flags.boss);
  assert.equal(arenaFor('tower:5').theme, 'sanctum'); assert.equal(arenaFor('tower:65').theme, 'stars'); assert.equal(arenaFor('tower:1').theme, 'temple'); assert.equal(arenaFor('tower:7').theme, 'bamboo');
  for (let n = 1; n <= 120; n++) assert.ok(THEMES[arenaFor('tower:' + n).theme]);
  assert.equal(arenaFor('online').theme, 'crossroads'); assert.equal(arenaFor('duo').theme, 'crossroads'); assert.equal(arenaFor('lab').theme, 'lab'); assert.equal(arenaFor('training').theme, 'lab');
  const r = arenaFor('rand', { rand: () => 0.5 }); assert.ok(THEMES[r.theme]); assert.equal(arenaFor('khong-co').theme, 'temple');
});
test('sàn tròn và sàn dài: điểm mép đúng khoảng cách, u = 0.75 nằm phía sau', () => {
  for (const shape of ['ring', 'lane']) { const S = shapeOf({ W: shape === 'lane' ? 2600 : 900, shape });
    for (let i = 0; i < 64; i++) { const u = i / 64, p = S.edge(u, 0), q = S.edge(u, 3); assert.ok(Math.abs(Math.hypot(q.x - p.x, q.z - p.z) - 3) < 1e-6); assert.ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-6); assert.ok(S.inside(p.x * 0.98, p.z * 0.98)); assert.ok(!S.inside(q.x, q.z)); }
    const b = S.edge(0.75, 2); assert.ok(b.z < -S.hz - 1.9 && Math.abs(b.x) < 1e-6, shape); }
  assert.equal(shapeOf({ W: 900 }).R, 11.4);
});
test('ánh sáng: đủ trường cho cả hai phong cách', () => {
  for (const id of Object.keys(THEMES)) for (const L of Object.values(LOOKS)) { const l = lightsFor(id, L, { boss: 1 }); for (const k of ['sun', 'sunI', 'sky', 'gnd', 'hemiI', 'fog', 'fogN', 'fogF', 'exposure', 'bloom', 'vig']) assert.ok(l[k] !== undefined, id + k); assert.equal(l.sunDir.length, 3); assert.ok(l.fogF > l.fogN); }
});
test('w36: mức chất lượng tăng dần (che khuất, tia nắng, sương, chi tiết), hậu kỳ theo chủ đề hợp lệ, mẫu rải mặt đất có đủ', async () => {
  const { QUALITY, GRADE0 } = await import('../games/chien-hon/k3d/render3d/stage.js'); const { SCATTER } = await import('../games/chien-hon/k3d/render3d/env/index.js');
  const ks = ['thap', 'vua', 'cao', 'sieu']; for (const f of ['ao', 'rays', 'hfog', 'det', 'bloom', 'sh']) for (let i = 1; i < ks.length; i++) assert.ok(QUALITY[ks[i]][f] >= QUALITY[ks[i - 1]][f], f + ' ' + ks[i]);
  assert.equal(QUALITY.thap.ao + QUALITY.thap.rays + QUALITY.thap.hfog + QUALITY.thap.det, 0, 'Thấp: không hậu kỳ nặng');
  for (const [id, th] of Object.entries(THEMES)) { if (th.grade) for (const k of Object.keys(th.grade)) assert.ok(k in GRADE0, id + ' grade.' + k); if (th.grade && th.grade.hf) assert.equal(th.grade.hf.length, 4, id);
    for (const [kind, n, pal] of th.scatter || []) { assert.ok(SCATTER[kind], id + ' scatter ' + kind); assert.ok(n > 0 && n < 400 && pal.length, id); }
    if (th.det) for (const k of Object.keys(th.det)) assert.ok(['moss', 'mossK', 'wet', 'pud', 'grain'].includes(k), id + ' det.' + k);
    const l = lightsFor(id, LOOKS.vohiep); assert.ok(!th.grade || l.grade === th.grade, id); }
});
