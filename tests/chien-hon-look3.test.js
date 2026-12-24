// Chiến Hồn – ngoại hình 3D (đợt 40): mọi lựa chọn của thẻ Ngoại hình đổi thân 3D (khoá bộ đệm + lưới), lưới hợp lệ
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBody } from '../games/chien-hon/k3d/render3d/body.js';
import { HAIRS3, BEARDS3, MARKS3, BUILD3, lookKey3, lookN } from '../games/chien-hon/k3d/render3d/look3.js';

const base = { skin: '#d6a57e', hair: 'topknot', hairC: '#1c1816', fit: 'ronin', outfitC: '#3a4058', pantsC: '#22212a', scarf: '#9e1f2a', belt: '#1c1a20' };
const sig = (S) => { const P = S.geo.attributes.position.array, C = S.geo.attributes.color.array; let a = P.length, c = 0, p = 0; for (let i = 0; i < C.length; i += 7) c += C[i]; for (let i = 0; i < P.length; i += 5) p += P[i]; return a + ':' + c.toFixed(3) + ':' + p.toFixed(1) + ':' + S.K.bk + ':' + S.K.sc; };
const variants = () => [...HAIRS3.map((h) => ({ hair: h })), ...BEARDS3.map((b) => ({ beard: b })), ...MARKS3.map((m) => ({ mark: m })), ...Object.keys(BUILD3).map((b) => ({ build: b })),
  { skin: '#4e3226' }, { hairC: '#f2d16a' }, { eye: '#3a5a7a' }, { outfitC: '#8a2a1e' }, { pantsC: '#c8c0b0' }, { belt: '#8a6a2a' }, { scarf: '#e0a03a' }, { scarf: null }];

test('không có look → thân phe như cũ; có look → khoá riêng', () => {
  assert.equal(lookKey3(null), ''); assert.equal(lookN({}), null); assert.ok(lookKey3(base).length > 10);
});
test('mỗi lựa chọn ngoại hình cho khoá và lưới 3D khác nhau', () => {
  const seenK = new Set([lookKey3(base)]), seenS = new Set([sig(buildBody('kiem', 0, { look: base }))]);
  for (const d of variants()) { const L = { ...base, ...d }; if (d.hair === base.hair || d.build === 'avg') continue; const k = lookKey3(L); assert.ok(!seenK.has(k), 'khoá trùng ' + JSON.stringify(d)); seenK.add(k);
    const s = sig(buildBody('kiem', 0, { look: L })); assert.ok(!seenS.has(s), 'lưới không đổi ' + JSON.stringify(d)); seenS.add(s); }
});
test('lưới hợp lệ ở mọi lớp / mũ / LOD: không NaN, chỉ số xương trong khung, vạt áo giữ chỉ số xương', () => {
  const ref = {}; for (const cls of ['kiem', 'thuong', 'bua']) ref[cls] = buildBody(cls, 0, {}).chains.filter((c) => c.kind === 'skirt').map((c) => c.b0).join();
  for (const cls of ['kiem', 'thuong', 'bua']) for (const cap of [false, true]) for (const lod of [0, 1]) for (const d of variants()) {
    const S = buildBody(cls, 0, { cap, lod, look: { ...base, ...d } });
    for (const v of S.geo.attributes.position.array) assert.ok(Number.isFinite(v)); for (const v of S.geo.attributes.skinIndex.array) assert.ok(v < S.bones);
    assert.equal(S.chains.filter((c) => c.kind === 'skirt').map((c) => c.b0).join(), ref[cls]); }
});
