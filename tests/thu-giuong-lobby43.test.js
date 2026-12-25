// [w43] sảnh mới: máy ảnh chân dung nhân vật (render.js heroCam) – khung hình đúng vị trí/cỡ, không méo theo tỉ lệ màn hình
import test from 'node:test';
import assert from 'node:assert/strict';
import { heroCam } from '../games/thu-giuong/render.js';

// chiếu một điểm thế giới lên màn hình theo quy ước của renderer: hướng nhìn (-sin yaw, -cos yaw), pitch dương = ngẩng lên
function project(c, x, y, z, asp) {
  const dx = x - c.x, dy = y - c.y, dz = z - c.z;
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
  const f0 = dx * fx + dz * fz, r = dx * rx + dz * rz; // trước / phải (mặt phẳng ngang)
  const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); const fwd = f0 * cp + dy * sp, up = dy * cp - f0 * sp;
  const t = Math.tan(c.fov / 2); return [0.5 + r / (fwd * t * asp) / 2, 0.5 - up / (fwd * t) / 2, fwd];
}
const H = { x: 40, y: 41, z: 64, fx: 1, fz: 0 };
for (const [asp, fr] of [[1920 / 914, { x: 0.5, y: 0.55, h: 0.56 }], [844 / 390, { x: 0.46, y: 0.55, h: 0.62 }], [1180 / 820, { x: 0.3, y: 0.55, h: 0.5 }]]) {
  test(`heroCam đặt nhân vật đúng chỗ (tỉ lệ ${asp.toFixed(2)}, x ${fr.x})`, () => {
    const c = { ...heroCam(H, 0, 0, 0, asp, fr) };
    const mid = project(c, H.x, H.y + 0.98, H.z, asp), head = project(c, H.x, H.y + 1.85, H.z, asp), feet = project(c, H.x, H.y, H.z, asp);
    assert.ok(mid[2] > 2, 'nhân vật ở trước máy ảnh');
    assert.ok(Math.abs(mid[0] - fr.x) < 0.03, `ngang ${mid[0]} ≈ ${fr.x}`);
    assert.ok(Math.abs(mid[1] - fr.y) < 0.05, `dọc ${mid[1]} ≈ ${fr.y}`);
    const hh = feet[1] - head[1]; assert.ok(Math.abs(hh - fr.h) < 0.08, `cao ${hh} ≈ ${fr.h}`);
  });
}
test('heroCam: thị sai con trỏ nhỏ, trả về cùng một object (không cấp phát mỗi khung)', () => {
  const a = { ...heroCam(H, 3, 0, 0, 2, { x: 0.5, y: 0.5, h: 0.6 }) }; const o = heroCam(H, 3, 1, 1, 2, { x: 0.5, y: 0.5, h: 0.6 });
  assert.ok(Math.hypot(o.x - a.x, o.z - a.z) < 1.2 && Math.abs(o.y - a.y) < 0.4);
  assert.equal(heroCam(H, 4, 0, 0, 2, { x: 0.5, y: 0.5, h: 0.6 }), o);
});
