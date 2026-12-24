// Dây động của roi / xích / liềm xích / chuỳ sao băng / chuỳ xích / yo-yo / kiếm mềm (urumi) / côn nhị-tam khúc (đợt 37 – melee2).
// Mô phỏng Verlet trong toạ độ thế giới: nút 0 gắn vào cán (theo tay), các nút sau bị kéo theo đà – đầu roi trễ nhịp rồi vụt
// qua như roi thật (sóng truyền dọc dây, đầu nặng văng theo quán tính), rơi theo trọng lực, không xuyên sàn.
// Lúc ra đòn, một lực dẫn nhẹ kéo dây duỗi về phía đích đúng khung trúng (a0) để hình khớp với đòn đánh của logic.
// Lưới: một SkinnedMesh / dây, mỗi nút một xương (đặt ma trận thế giới trực tiếp như dây vải của Rig). Không cấp phát mỗi khung.
import * as T from '../vendor/three.min.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _m = new T.Matrix4(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3(), _a = new T.Vector3(), _d = new T.Vector3(), _q = new T.Quaternion(), _s = new T.Vector3(), I4 = new T.Matrix4();

export class Rope {
  constructor(stage, R, mat, imat) {
    this.R = R; const n = R.Y.length - 1; this.n = n; this.stage = stage;
    this.bones = []; const inv = []; for (let j = 0; j < n; j++) { const b = new T.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; this.bones.push(b); inv.push(new T.Matrix4().makeTranslation(0, -R.Y[j], 0)); }
    this.skel = new T.Skeleton(this.bones, inv);
    this.mesh = new T.SkinnedMesh(R.geo, mat); this.mesh.bind(this.skel, I4); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.ink = new T.SkinnedMesh(R.geo, imat); this.ink.bind(this.skel, I4); this.ink.frustumCulled = false; this.ink.renderOrder = -1;
    for (const o of [this.mesh, this.ink]) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; }
    stage.scene.add(this.mesh, this.ink);
    this.P = []; this.Q = []; this.X = []; for (let i = 0; i <= n; i++) { this.P.push(new T.Vector3()); this.Q.push(new T.Vector3()); this.X.push(new T.Vector3(1, 0, 0)); }
    this.L = new Float32Array(n); this.w = new Float32Array(n + 1); for (let j = 0; j < n; j++) this.L[j] = R.Y[j + 1] - R.Y[j];
    for (let i = 0; i <= n; i++) this.w[i] = i === 0 ? 0 : i === n ? 1 / R.head : 1;
    this.anc = new T.Vector3(); this.anc0 = new T.Vector3(); this.ax = new T.Vector3(); this.init = false; this.k = 0.01; this.tip = new T.Vector3(); this.floor = 0;
    this.G = new T.Vector3(); this.gk = 0; // đích dẫn (thế giới) và cường độ
  }
  setMat(mat, imat, toon) { this.mesh.material = mat; this.ink.material = imat; this.ink.visible = !!toon && this.mesh.visible; }
  show(on, toon) { this.mesh.visible = on; this.ink.visible = on && !!toon; }
  reset() { this.init = false; }
  // wm: ma trận thế giới của khối vũ khí (đã gồm tỉ lệ k) · h: bước thời gian trận (0 khi khựng hình) · floor: độ cao sàn dưới chân
  // guide: { on 0..1, dir (thế giới, đơn vị) } – kéo dây duỗi thẳng ra đích · jump: [dx,dy,dz] dời cả dây khi nhân vật dịch chuyển tức thời
  step(wm, k, h, floor, guide, jump) { const R = this.R, n = this.n, P = this.P, Q = this.Q, L = this.L, W = this.w;
    if (jump && this.init) for (let i = 0; i <= n; i++) { P[i].x += jump[0]; P[i].y += jump[1]; P[i].z += jump[2]; Q[i].x += jump[0]; Q[i].y += jump[1]; Q[i].z += jump[2]; } // dịch chuyển tức thời (lướt, đặt lại vị trí): dây đi theo
    if (jump && this.init) { this.anc.x += jump[0]; this.anc.y += jump[1]; this.anc.z += jump[2]; }
    this.k = k; this.floor = floor;
    // điểm nối + trục cán (thế giới)
    this.anc0.copy(this.anc); this.anc.set(R.anchor[0], R.anchor[1], R.anchor[2]).applyMatrix4(wm); this.ax.setFromMatrixColumn(wm, 1).normalize().multiplyScalar(R.dir);
    const far = this.init && this.anc.distanceToSquared(this.anc0) > 2.25;
    if (!this.init || far) { this.init = true; this.anc0.copy(this.anc); P[0].copy(this.anc); Q[0].copy(this.anc);
      for (let i = 1; i <= n; i++) { _d.copy(this.ax).multiplyScalar(0.35).y -= 1; _d.normalize(); P[i].copy(P[i - 1]).addScaledVector(_d, L[i - 1] * k); if (P[i].y < floor + 0.01) P[i].y = floor + 0.01; Q[i].copy(P[i]); } }
    if (h > 0) { const ns = clamp(Math.ceil(h / (1 / 120)), 1, 4), hs = h / ns, g = -11.5 * hs * hs, dmp = Math.pow(1 - R.drag, hs * 60), gk = guide ? guide.on : 0;
      for (let s = 1; s <= ns; s++) { const u = s / ns; P[0].lerpVectors(this.anc0, this.anc, u); Q[0].copy(P[0]);
        for (let i = 1; i <= n; i++) { const p = P[i], q = Q[i]; let vx = (p.x - q.x) * dmp, vy = (p.y - q.y) * dmp, vz = (p.z - q.z) * dmp; const vl = Math.sqrt(vx * vx + vy * vy + vz * vz), mx = 40 * hs; if (vl > mx) { const c = mx / vl; vx *= c; vy *= c; vz *= c; }
          q.copy(p); p.x += vx; p.y += vy + g; p.z += vz; }
        // dẫn khi ra đòn: dây duỗi thẳng theo hướng đích, mạnh dần về phía ngọn (gốc vẫn theo tay)
        if (gk > 0.001) { let acc = 0; for (let i = 1; i <= n; i++) { acc += L[i - 1] * k; const t = i / n, kk = gk * (0.12 + 0.5 * t) * (1 / ns) * 2.2; _a.copy(P[0]).addScaledVector(guide.dir, acc); P[i].lerp(_a, clamp(kk, 0, 0.9)); } }
        for (let it = 0; it < 3; it++) {
          // độ cứng uốn: nút i kéo về phía nối dài đoạn trước (gốc dây nối tiếp trục cán)
          for (let i = 1; i <= n; i++) { const b = R.bend[0] + (R.bend[1] - R.bend[0]) * (i - 1) / Math.max(1, n - 1); if (b <= 0) continue; if (i === 1) _d.copy(this.ax); else _d.subVectors(P[i - 1], P[i - 2]).normalize(); _a.copy(P[i - 1]).addScaledVector(_d, L[i - 1] * k); P[i].lerp(_a, b * 0.5); }
          // giữ độ dài từng đoạn (khối lượng: đầu nặng ít bị kéo)
          for (let j = 0; j < n; j++) { const a = P[j], b = P[j + 1], wa = W[j], wb = W[j + 1], ws = wa + wb; if (ws <= 0) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - L[j] * k) / d / ws;
            a.x += dx * e * wa; a.y += dy * e * wa; a.z += dz * e * wa; b.x -= dx * e * wb; b.y -= dy * e * wb; b.z -= dz * e * wb; }
          const fr = floor + R.rad * k; for (let i = 1; i <= n; i++) if (P[i].y < fr) { P[i].y = fr; Q[i].x += (P[i].x - Q[i].x) * 0.3; Q[i].z += (P[i].z - Q[i].z) * 0.3; } } } }
    else P[0].copy(this.anc);
    // xương: đặt ở nút j, +y về nút j+1, trục x truyền song song từ cán (không xoắn)
    _x.setFromMatrixColumn(wm, 0).normalize(); _s.setScalar(k);
    for (let j = 0; j < n; j++) { _y.subVectors(P[j + 1], P[j]); const l = _y.length(); if (l < 1e-6) _y.copy(this.ax); else _y.multiplyScalar(1 / l);
      _x.addScaledVector(_y, -_y.dot(_x)); if (_x.lengthSq() < 1e-6) { _x.set(1, 0, 0).addScaledVector(_y, -_y.x); if (_x.lengthSq() < 1e-6) _x.set(0, 0, 1); } _x.normalize(); _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); _q.setFromRotationMatrix(_m);
      this.bones[j].matrixWorld.compose(P[j], _q, _s); this.X[j].copy(_x); }
    // đầu dây (quả nặng / ngọn roi): theo hướng đoạn cuối
    this.tip.copy(P[n]); return this.tip; }
  dispose() { this.stage.scene.remove(this.mesh, this.ink); this.skel.dispose(); }
}
