// Hạt hiệu ứng trong hệ tọa độ thế giới (ô) + độ cao z (ô, hướng lên màn hình). Kho cố định, không cấp phát mỗi khung hình.
const MAX = 900;
export class FX {
  constructor() { this.p = []; this.n = 0; for (let i = 0; i < MAX; i++) this.p.push({ k: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, life: 1, t: 0, c: '#fff', r: 0.1, r2: 0, rot: 0, vr: 0, s: '' }); this.lite = false; }
  add(k, x, y, z, c, r, life) {
    if (this.n >= MAX) return null; const q = this.p[this.n++];
    q.k = k; q.x = x; q.y = y; q.z = z; q.vx = q.vy = q.vz = 0; q.g = 0; q.life = life; q.t = 0; q.c = c; q.r = r; q.r2 = 0; q.rot = 0; q.vr = 0; return q;
  }
  // 0 chấm, 1 tia, 2 vòng sóng, 3 ánh sáng cộng, 4 khói, 5 chữ, 6 mảnh vỡ, 7 lửa, 8 vết cháy (mặt đất), 9 vòng đất (mặt đất)
  burst(x, y, z, c, n, sp, g = 6, r = 0.06) { if (this.lite) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random() * 0.7), q = this.add(0, x, y, z, c, r * (0.6 + Math.random() * 0.8), 0.35 + Math.random() * 0.35); if (!q) return; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * 0.6; q.vz = sp * (0.3 + Math.random()); q.g = g; } }
  sparks(x, y, z, c, n, sp) { if (this.lite) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.8), q = this.add(1, x, y, z, c, 0.025, 0.18 + Math.random() * 0.2); if (!q) return; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * 0.6; q.vz = Math.sin(a) * v * 0.5 + 1; q.g = 4; } }
  ring(x, y, c, r, life = 0.4, ground = false) { const q = this.add(ground ? 9 : 2, x, y, 0, c, r, life); return q; }
  glow(x, y, z, c, r, life) { return this.add(3, x, y, z, c, r, life); }
  smoke(x, y, z, n, r = 0.25, c = '#6a6070') { if (this.lite) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const q = this.add(4, x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r * 0.6, z + Math.random() * r, c, r * (0.5 + Math.random() * 0.5), 0.7 + Math.random() * 0.6); if (!q) return; q.vx = (Math.random() - 0.5) * 0.4; q.vz = 0.4 + Math.random() * 0.4; q.r2 = q.r * 2.2; } }
  text(x, y, z, s, c, size = 0.34, life = 0.9) { const q = this.add(5, x, y, z, c, size, life); if (q) { q.s = s; q.vz = 0.9; } }
  debris(x, y, c, n, sp = 2) { if (this.lite) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random() * 0.7), q = this.add(6, x, y, 0.1, c, 0.05 + Math.random() * 0.05, 0.6 + Math.random() * 0.4); if (!q) return; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * 0.6; q.vz = 2 + Math.random() * 2.5; q.g = 11; q.vr = (Math.random() - 0.5) * 18; } }
  flame(x, y, z, c, r = 0.14, vx = 0, vy = 0, life = 0.45) { const q = this.add(7, x, y, z, c, r * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.6)); if (q) { q.vx = vx + (Math.random() - 0.5) * 0.5; q.vy = vy + (Math.random() - 0.5) * 0.3; q.vz = 0.6 + Math.random() * 0.6; } return q; }
  scorch(x, y, r, c = 'rgba(20,12,10,.38)', life = 6) { this.add(8, x, y, 0, c, r, life); }
  update(dt) {
    let j = 0; const P = this.p;
    for (let i = 0; i < this.n; i++) {
      const q = P[i]; q.t += dt; if (q.t >= q.life) continue;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= q.g * dt; q.rot += q.vr * dt;
      if (q.k === 6 && q.z < 0) { q.z = 0; q.vz *= -0.35; q.vx *= 0.6; q.vy *= 0.6; q.vr *= 0.5; }
      if (q.k === 0 && q.z < 0) { q.z = 0; q.vz = 0; q.vx *= 0.8; q.vy *= 0.8; }
      if (j !== i) { P[i] = P[j]; P[j] = q; } j++;
    }
    this.n = j;
  }
  clear() { this.n = 0; }
}
