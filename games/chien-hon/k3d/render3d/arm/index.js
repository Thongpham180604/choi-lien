// Chiến Hồn 3D – "arm": vũ khí, giáp, quái thú. Cổng vào chung cho các phần khác (Rig, phòng đồ, lab, cửa hàng 3D).
import * as T from '../../vendor/three.min.js';
import { surface, LOOKS } from '../looks.js';
import { weaponGeo, weaponCacheStats, EMPTY } from './weapon.js';
import { dressRig, dressGeo, dressCacheSize } from './armor.js';
import { buildBeast3D, beastAtk, beastSpecies } from './beast.js';
import { weaponSpec } from './spec.js';

export { weaponGeo, dressRig, dressGeo, buildBeast3D, beastAtk, beastSpecies, weaponSpec };
const MATS = new Map();
const matFor = (look) => { const k = look.id; let m = MATS.get(k); if (!m) MATS.set(k, m = surface(look, { rim: 0.6, eng: 1 })); return m; };
// Vũ khí thành vật thể 3D độc lập (phòng đồ, cửa hàng, rơi đồ, lab). Khung: gốc = nắm tay phải, +y mũi, +x lưỡi/nóc súng, z mặt phẳng; đơn vị px 2D (×0.01 = mét).
// userData: { grip, tip, len, kind, twoHand, base, back, off2, hands, glow, glowC, tris }
export function buildWeapon3D(w, opts = {}) {
  const R = weaponGeo(w, opts), look = opts.look || LOOKS.vohiep, mat = opts.material || matFor(look), g = new T.Group();
  if (R.geo && R.geo !== EMPTY) g.add(new T.Mesh(R.geo, mat));
  let offhand = null;
  // găng/móng/katar: dựng trong khung bàn tay nghỉ (body.js) – dressRig gắn chúng lên xương bàn tay; ở đây chỉ hiện khi xem riêng (opts.standalone)
  if (R.off && R.off.hand) { if (opts.standalone) { const a = new T.Mesh(R.off.right.geo, mat), b = new T.Mesh(R.off.geo, mat); b.position.z = -(opts.handGap ?? 34); g.add(a, b); } }
  else if (R.off) { offhand = new T.Group(); const o = new T.Mesh(R.off.geo, mat); o.matrixAutoUpdate = false; o.matrix.copy(R.off.mat4); offhand.add(o); offhand.userData = { kind: R.off.kind, frame: 'bone10' }; if (opts.standalone) { offhand.position.z = -(opts.handGap ?? 34); g.add(offhand); } }
  if (opts.scale) g.scale.setScalar(opts.scale); // mặc định KHÔNG nướng tỉ lệ (Rig nhân 0.01·sc)
  g.userData = { grip: new T.Vector3(0, 0, 0), tip: new T.Vector3(0, R.tip, 0), base: new T.Vector3(0, R.base || 0, 0), offhand, len: R.len, kind: R.kind, twoHand: R.twoHand, baseY: R.base, back: R.back, off2: R.off2, hands: !!R.hands, glow: R.glow, glowC: R.glowC, tris: R.tris, spec: R.spec };
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export function armStats() { return { weapons: weaponCacheStats(), dress: dressCacheSize() }; }
