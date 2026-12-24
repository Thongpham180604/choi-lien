// Vũ khí 3D của Rig: chuyển sang bộ dựng đầy đủ ở arm/ (mọi vũ khí của data.js/xdata.js, hệ, độ hiếm, rèn, thức tỉnh).
// Giữ chữ ký cũ buildWeapon(w, side) → { geo, tip, base, off2, back, kind, tris } để rig.js không phải đổi.
import { weaponGeo, arrowGeo } from './arm/weapon.js';
export function buildWeapon(w, side, opts) { return weaponGeo(w, opts || {}); }
export { arrowGeo };
