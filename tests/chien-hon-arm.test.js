// Chiến Hồn 3D – "arm": dựng đủ mọi vũ khí / giáp / quái thú bằng hình thủ tục (chạy trong Node, không cần trình duyệt)
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, ARMORS, ASETS, BEASTS } from '../games/chien-hon/data.js';
import { weaponSpec, specKey } from '../games/chien-hon/k3d/render3d/arm/spec.js';
import { weaponGeo } from '../games/chien-hon/k3d/render3d/arm/weapon.js';
import { dressGeo } from '../games/chien-hon/k3d/render3d/arm/armor.js';
import { buildBody } from '../games/chien-hon/k3d/render3d/body.js';
import { beastSpecies } from '../games/chien-hon/k3d/render3d/arm/beast.js';

const KINDS = new Set(['blade', 'pierce', 'pole', 'blunt', 'whip', 'chain', 'fan', 'gun', 'bow', 'throw', 'fist', 'claw', 'shield', 'katar', 'tonfa', 'gaunt']);
const finite = (g) => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) return false; return true; };

test('mọi vũ khí (gốc + biến thể nguyên tố) đều có kiểu 3D hợp lệ', () => {
  for (const w of WEAPONS) { const s = weaponSpec(w); assert.ok(KINDS.has(s.mainKind), w.id + ' → ' + s.mainKind); assert.ok(s.L > 0 || s.hands, w.id + ' dài ' + s.L); assert.ok(specKey(s).length > 3); }
});
test('dựng được lưới cho mọi vũ khí gốc, không NaN, trong ngân sách tam giác', () => {
  let tot = 0, n = 0;
  for (const w of WEAPONS) { if (w.el) continue; const r = weaponGeo(w); n++; tot += r.tris; assert.ok(finite(r.geo), w.id); assert.ok(r.tris < 6000, `${w.id}: ${r.tris} tam giác`); assert.ok(r.tip > 0, w.id + ' mũi'); if (!r.hands) assert.ok(r.tris > 20, w.id + ' trống'); if (r.off) assert.ok(finite(r.off.geo), w.id + ' tay trái'); }
  assert.ok(tot / n < 2500, 'trung bình ' + tot / n);
});
test('biến thể nguyên tố / độ hiếm / thức tỉnh đổi màu phát sáng nhưng giữ hình', () => {
  const base = WEAPONS.find((w) => w.id === 'katana'), hoa = WEAPONS.find((w) => w.id === 'katana_hoa');
  const a = weaponGeo(base), b = weaponGeo(hoa), c = weaponGeo(base, { vis: { r: 5, aw: 3, glow: 1 } });
  assert.ok(Math.abs(a.tip - b.tip) < 1e-6 || hoa == null); assert.ok(b.glow > a.glow); assert.ok(c.glow > a.glow); assert.notEqual(a, c);
});
test('giáp: đủ 6 ô cho mọi món, mọi bộ 5 món có hiệu ứng bộ', () => {
  for (const cls of ['kiem', 'thuong', 'bua']) { const S = buildBody(cls, 0), rig = { cls, side: 0, K: S.K, S, f: {} };
    for (const a of ARMORS) { const R = dressGeo(rig, { gear: [a.id] }); assert.ok(R.geo && finite(R.geo), a.id); assert.ok(R.tris > 8 && R.tris < 9000, `${a.id}: ${R.tris}`); const si = R.geo.attributes.skinIndex.array; for (const k of si) assert.ok(k < S.bones, a.id + ' xương ' + k); }
    for (const s of ASETS) { const R = dressGeo(rig, { gear: s.p }); assert.ok(R.set && R.set.n >= 5, s.id); assert.ok(R.tris < 14000, `${s.id}: ${R.tris}`); } }
});
test('quái thú: đủ loài trong BEASTS', () => { for (const k of Object.keys(BEASTS)) assert.ok(beastSpecies().includes(k), k); });
