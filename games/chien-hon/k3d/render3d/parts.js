// Các phần đồ họa của nhóm khác (arm = vũ khí/giáp/quái, fx = hiệu ứng chiêu, env = đấu trường), nạp lười cùng view3d.js.
// Phần nào chưa có / lỗi nạp → null: view3d.js dùng hình mặc định của bộ kit (weapons.js, fx.js, temple.js) – trận vẫn chạy.
export const PARTS = { arm: null, fx: null, env: null, err: {} };
let P0 = null;
const opt = (k, p) => p.then((m) => { PARTS[k] = m; return m; }, (e) => { PARTS[k] = null; PARTS.err[k] = String((e && e.message) || e); return null; });
export function loadParts() {
  return P0 || (P0 = Promise.all([opt('arm', import('./arm/index.js')), opt('fx', import('./fx/index.js')), opt('env', import('./env/index.js'))]).then(() => PARTS));
}
