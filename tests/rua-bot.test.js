import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GW, GH, CELL, NOZ, SOAP, JOBS, TYPES, makeDirt, spray, progress, parFor, starsFor, payFor } from '../games/rua-bot/wash.js';

function mask() { const m = new Uint8Array(GW * GH); for (let y = 10; y < 65; y++) for (let x = 10; x < 90; x++) m[y * GW + x] = x < 50 ? 1 : 2; return m; }
function sweep(D, m, tool, press, secs) { // quét đều khắp vật
  const dt = 1 / 30; let t = 0; while (t < secs) { for (let y = 40; y < 260; y += 14) for (let x = 40; x < 360; x += 14) spray(D, m, x, y, tool, press, dt * 0.05); t += dt * 0.05 * 16 * 24; }
}
test('rua-bot: mọi việc có bẩn, bắt đầu ~0%, rửa đủ lâu thì sạch 100%', () => {
  const m = mask();
  JOBS.forEach((J, j) => {
    const D = makeDirt(m, J), p0 = progress(D, m, 2);
    assert.ok(p0.all < 0.05, 'việc ' + j + ' bắt đầu ' + p0.all);
    const types = new Set(); for (let i = 0; i < m.length; i++) if (m[i]) types.add(TYPES[D.type[i]].id);
    for (const k of Object.keys(J.mix)) if (J.mix[k] >= 0.6) assert.ok(types.has(k) || types.size > 1, 'việc ' + j + ' thiếu ' + k);
    if (types.has('grease')) sweep(D, m, Object.assign({ soap: true }, SOAP), 1, 20);
    sweep(D, m, NOZ[3], 2.6, 400);
    assert.ok(progress(D, m, 2).all > 0.999, 'việc ' + j + ' chưa sạch');
  });
});
test('rua-bot: dầu mỡ cần xà phòng, gỉ sét chậm hơn bùn', () => {
  const m = mask();
  const g = makeDirt(m, { mix: { grease: 1 }, seed: 3 }); const a0 = g.amt.reduce((s, v) => s + v, 0); sweep(g, m, NOZ[0], 1, 30); assert.ok(g.amt.reduce((s, v) => s + v, 0) > a0 * 0.4, 'dầu mỡ trôi quá dễ');
  sweep(g, m, Object.assign({ soap: true }, SOAP), 1, 20); sweep(g, m, NOZ[0], 1, 60); assert.ok(progress(g, m, 2).all > 0.9);
  const mud = makeDirt(m, { mix: { mud: 1 }, seed: 4 }), rust = makeDirt(m, { mix: { rust: 1 }, seed: 4 });
  sweep(mud, m, NOZ[0], 1, 20); sweep(rust, m, NOZ[0], 1, 20); assert.ok(progress(mud, m, 2).all > progress(rust, m, 2).all + 0.2);
  const p = parFor(mud, m); assert.ok(p.p3 > 10 && p.p2 > p.p3);
  assert.equal(starsFor(p.p3, p), 3); assert.equal(starsFor(p.p2, p), 2); assert.equal(starsFor(p.p2 + 1, p), 1);
  assert.ok(payFor(19, 3) > payFor(0, 1));
});
