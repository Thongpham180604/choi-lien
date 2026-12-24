// Máy quay 2,5D: luôn nhìn ngang trục đấu, lùi ra khi hai người xa nhau, xoay êm khi trục đổi, rung theo lực đòn, cận cảnh K.O.
import * as T from '../vendor/three.min.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (u) => u * u * (3 - 2 * u);
// lò xo giảm chấn tới hạn (không vọt, không giật khi đích đổi đột ngột như lách/nhảy/đổi mục tiêu): trả vị trí mới, vận tốc giữ trong o[k]
function spring(x, to, o, k, w, dt) { const v = o[k] || 0, e = Math.exp(-w * dt), d = x - to, t = (v + w * d) * dt; o[k] = (v - w * t) * e; return to + (d + t) * e; }
export class Cam {
  constructor(stage) { this.c = stage.cam; this.st = stage; this.yaw = null; this.d = 6; this.mx = 0; this.mz = 0; this.hy = 1; this.tr = 0; this.trT = 0; this.shakeK = 1; this.mode = 'fight'; this.t = 0; this.look = new T.Vector3(); this.punch = 0; this.ko = 0; this.roll = 0; this.v = new T.Vector3(); this.sv = {}; this.tall = 0; }
  shake(v) { this.tr = Math.min(1, this.tr + v * 0.034); }
  kick(k) { this.punch = Math.max(this.punch, k); }
  intro() { this.mode = 'intro'; this.t = 0; }
  koShot(p) { this.mode = 'ko'; this.t = 0; this.koP = p; this.koS = Math.random() < 0.5 ? 1 : -1; }
  // a, b: vị trí thế giới hai võ sĩ; ax: góc trục
  // tall: chiều cao (m) của người cao nhất trong khung (trùm / quái to) → lùi máy đủ để không cắt đầu
  update(a, b, ya, yb, ax, dt, time, tall) {
    const c = this.c, as = this.st.aspect, port = as < 0.95; if (this.yaw === null) { this.yaw = ax; this.snap = 1; } let dy = ax - this.yaw; dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2)); this.yaw += dy * (1 - Math.exp(-dt * 4.2));
    this.t += dt; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, dx = a.x - b.x, dz = a.z - b.z, sep = Math.sqrt(dx * dx + dz * dz), hi = Math.max(ya, yb), S = this.sv, tl = Math.max(1.9, tall || 0) - 1.9;
    const fov = port ? 46 : as > 1.9 ? 30 : 33, th = Math.tan(fov * Math.PI / 360), need = (sep + (port ? 1.35 : 2.5)) / 2 / (th * as), nh = (2.65 + hi * 0.8 + tl * 1.25) / 2 / th, td = clamp(Math.max(need, nh), port ? 4.8 : 4.35, (port ? 17 : 12.5) * (this.farK || 1) + tl * 2), ht = 0.92 + hi * 0.42 + tl * 0.45;
    if (this.snap || !(dt > 0)) { this.mx = mx; this.mz = mz; this.hy = ht; this.d = td; S.mx = S.mz = S.hy = S.d = 0; }
    else { this.mx = spring(this.mx, mx, S, 'mx', 12, dt); this.mz = spring(this.mz, mz, S, 'mz', 9, dt); this.hy = spring(this.hy, ht, S, 'hy', 8, dt); this.d = spring(this.d, td, S, 'd', td > this.d ? 11 : 3.6, dt); }
    this.snap = 0;
    let yaw = this.yaw, d = this.d, h = this.hy + 0.34 + this.d * 0.045, lx = this.mx, ly = this.hy + (port ? 0.42 : 0.24), lz = this.mz, f = fov, px, pz;
    if (this.mode === 'intro') { const T0 = 2.7, u = clamp(this.t / T0, 0, 1), e = 1 - sm(u); yaw += e * 1.5; d += e * 5.2; h += e * 3.6; ly += e * 0.5; if (u >= 1) this.mode = 'fight'; }
    if (this.mode === 'ko') { const u = sm(clamp(this.t / 1.1, 0, 1)), p = this.koP(); yaw += this.koS * (0.42 * u + this.t * 0.045); d = d + (Math.max(4.4, d * 0.72) - d) * u; lx += (p.x - lx) * u * 0.55; lz += (p.z - lz) * u * 0.55; h += (0.75 - h) * u * 0.6; ly += (0.7 - ly) * u * 0.7; }
    if (this.mode === 'menu') { const p = this.menuP || { x: 0, z: 0 }; const s = port ? 0 : -0.62; yaw = this.menuYaw + Math.sin(time * 0.21) * 0.1; d = port ? 5.6 : 3.75; h = 1.18 + Math.sin(time * 0.33) * 0.05; const cy = Math.cos(yaw), sy = Math.sin(yaw); lx = p.x + cy * s * (as > 1.2 ? 1.35 : 0.6); lz = p.z - sy * s * (as > 1.2 ? 1.35 : 0.6); ly = port ? 0.42 : 0.9; f = port ? 44 : 32; }
    this.punch *= Math.exp(-dt * 9); d *= 1 - this.punch * 0.1; const sy = Math.sin(yaw), cy = Math.cos(yaw); px = lx + sy * d; pz = lz + cy * d;
    this.tr = Math.max(0, this.tr - dt * 2.3); const s = this.tr * this.tr * this.shakeK, n = (q) => Math.sin(time * 71 + q * 19) * 0.6 + Math.sin(time * 113 + q * 7) * 0.4; const ox = n(1) * s * 0.17, oy = n(2) * s * 0.17; if (f !== c.fov) { c.fov = f; c.updateProjectionMatrix(); }
    c.position.set(px + cy * ox, Math.max(0.35, h + oy), pz - sy * ox); this.look.set(lx + cy * ox * 0.6, ly + oy * 0.6, lz - sy * ox * 0.6); c.up.set(0, 1, 0); c.lookAt(this.look); if (s > 0.001) c.rotateZ(n(3) * s * 0.02); c.updateMatrixWorld();
  }
}
