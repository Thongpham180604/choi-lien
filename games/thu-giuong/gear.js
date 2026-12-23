// Thủ Giường – [arsenal] vẽ vũ khí/thiết bị mới: đạn có mô hình voxel, tháp canh, bệ phóng, bẫy keo, chim ưng, vòm giường,
// mây khói, khối băng quanh người bị đóng băng, bóng mờ chỗ đặt thiết bị; lớp 2D: loá mắt, mù, ống ngắm, thanh máu tháp canh.
import { ITEMS, TEAMS } from './data.js';
import { buildGearMeshes, buildDome, Vox } from './models.js';
import { m4, trs, angDiff } from './math.js';

const T4 = [0, 0, 0, 0];
const PSC = { bug: 0.7, trident: 0.62, javelin: 0.8, boomer: 0.85, knife: 0.62, taxe: 0.75, web: 0.85 }; // tỉ lệ mô hình đạn bay
const hsh = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
function gearOf(S, r) {
  if (S.__gear && S.__gear.r === r) return S.__gear;
  const g = S.__gear = { r, team: [], dome: r.mesh(buildDome()), M: m4(), N: m4(), tint: [0, 0, 0, 0], puff: r.mesh(puffQuad()), puffTex: r.texture(puffCanvas(), false), mo: { alpha: 1, tint: [0, 0, 0, 0], emis: 0 } };
  return g;
}
// [flow] cụm khói mềm: 1 tấm vuông luôn quay về máy ảnh, vân tròn mờ dần ở mép (thay khối lập phương cạnh cứng) – rẻ như cũ (1 lần vẽ/cụm)
function puffQuad() {
  // 11 float/đỉnh: vị trí, pháp tuyến, uv, màu (trên sáng, dưới tối nhẹ → có khối); vẽ cả 2 mặt
  const v = new Float32Array(4 * 11), P = [[-0.5, -0.5, 0, 1], [0.5, -0.5, 1, 1], [0.5, 0.5, 1, 0], [-0.5, 0.5, 0, 0]];
  P.forEach(([x, y, u, w], i) => { const c = y > 0 ? 1 : 0.8; v.set([x, y, 0, 0, 0, 1, u, w, c, c, c * 1.02], i * 11); });
  return { v, i: new Uint16Array([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) };
}
function puffCanvas() {
  const N = 64, cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(N, N) : Object.assign(document.createElement('canvas'), { width: N, height: N }); const x = cv.getContext('2d');
  // vài vầng tròn mờ chồng nhau (cố định) → mép gợn như mây, giữa đặc
  for (const [cx, cy, r, a] of [[32, 34, 26, 0.9], [22, 28, 15, 0.55], [42, 26, 16, 0.55], [30, 20, 14, 0.5], [40, 40, 14, 0.45], [22, 40, 13, 0.45]]) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  }
  return cv;
}
// [tgA26] rồng Đột tử (thân + 2 cánh, màu đội) và bọ gặm – mô hình voxel riêng của gear.js
const hx = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function dragonVox(team, part) {
  const V = new Vox(), tc = hx((TEAMS[team] || TEAMS[0]).col), dark = mixc([0.12, 0.1, 0.16], tc, 0.28), mid = mixc([0.2, 0.17, 0.26], tc, 0.42), belly = mixc([0.85, 0.78, 0.62], tc, 0.2), eye = [1, 0.92, 0.35], horn = [0.92, 0.88, 0.8];
  const sc = (x, y, z) => (((x * 3 + y * 5 + z * 7) & 7) === 0 ? mid : dark);
  if (part === 'body') {
    for (let z = -8; z <= 8; z++) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = (x / 4.2) ** 2 + (y / 3.6) ** 2 + (z / 8.6) ** 2; if (d <= 1) V.set(x, y, z, y <= -2 ? belly : sc(x, y, z)); }
    V.box(-2, 0, -13, 1, 4, -8, (x, y, z) => (y === 0 ? belly : sc(x, y, z))); // cổ
    V.box(-3, 2, -19, 2, 6, -14, (x, y, z) => (y === 2 ? belly : sc(x, y, z))); // đầu
    V.box(-2, 2, -23, 1, 4, -20, (x, y, z) => (y === 2 ? [0.55, 0.15, 0.12] : sc(x, y, z))); V.set(-2, 4, -23, [0.05, 0.05, 0.05]); V.set(1, 4, -23, [0.05, 0.05, 0.05]); // mõm, lỗ mũi
    V.box(-3, 5, -18, -3, 5, -17, eye); V.box(2, 5, -18, 2, 5, -17, eye); // mắt sáng
    for (const sx of [-3, 2]) { V.set(sx, 7, -15, horn); V.set(sx, 8, -14, horn); V.set(sx, 9, -13, horn); }
    for (let z = 9; z <= 28; z++) { const r = Math.max(0, 2.6 - (z - 9) * 0.13), yo = Math.round(Math.sin((z - 9) * 0.25) * 1.2); for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if ((x + 0.5) ** 2 + y * y <= r * r + 0.4) V.set(x, y + yo, z, y < 0 ? belly : sc(x, y, z)); if (z > 26) V.set(0, yo, z, tc); }
    for (let z = -12; z <= 22; z += 3) { const top = z < -8 ? 5 : z <= 8 ? Math.round(3.6 * Math.sqrt(Math.max(0, 1 - (z / 8.6) ** 2))) + 1 : 2 + Math.round(Math.sin((z - 9) * 0.25) * 1.2); V.set(0, top, z, tc); V.set(0, top + 1, z, mixc(tc, [1, 1, 1], 0.25)); } // gai lưng màu đội
    for (const [lx, lz] of [[-4, -4], [3, -4], [-4, 5], [3, 5]]) V.box(lx, -6, lz, lx, -4, lz + 1, dark); // chân
  } else {
    const sd = part === 'wingL' ? -1 : 1;
    for (let i = 0; i < 20; i++) { const x = sd * (4 + i), len = Math.round(12 - i * 0.45), z0 = -4 + Math.round(i * 0.25), yy = 2 + Math.round(i * 0.18);
      V.set(x, yy, z0 - 1, dark); // xương cánh
      for (let z = z0; z < z0 + len; z++) V.set(x, yy, z, ((z - z0) % 5 === 4 && i % 2) ? dark : mixc(mid, tc, 0.35 + 0.25 * (i / 20))); }
  }
  return V.mesh(1 / 10, 0.05);
}
function bugVox() {
  const V = new Vox(), a = [0.62, 0.66, 0.72], b = [0.48, 0.52, 0.58], c = [0.78, 0.82, 0.88];
  for (let k = 0; k < 4; k++) { const r = [2.4, 2.8, 2.4, 1.6][k], z = -4 + k * 3; for (let y = 0; y <= 3; y++) for (let x = -3; x <= 3; x++) for (let zz = z; zz < z + 3; zz++) if ((x + 0.5) ** 2 + (y - 0.5) ** 2 * 1.4 <= r * r) V.set(x, y, zz, y >= 2 ? (k & 1 ? c : a) : b); }
  V.set(-2, 2, -5, [0.9, 0.15, 0.15]); V.set(1, 2, -5, [0.9, 0.15, 0.15]); V.box(-1, 0, -6, 0, 0, -6, [0.3, 0.3, 0.35]); // mắt, hàm
  for (const z of [-3, 0, 3]) { V.set(-4, 0, z, b); V.set(3, 0, z, b); }
  return V.mesh(1 / 16, 0.06);
}
function teamMeshes(G, r, team) { let t = G.team[team]; if (!t) { const d = buildGearMeshes(team); t = G.team[team] = {}; for (const k in d) t[k] = r.mesh(d[k]); } return t; }
// ma trận: trục Y của mô hình hướng theo vector d (đạn bay thẳng), tỉ lệ s
function alignY(M, x, y, z, dx, dy, dz, s, roll) {
  const l = Math.hypot(dx, dy, dz) || 1; const Y = [dx / l, dy / l, dz / l];
  let X = Math.abs(Y[1]) < 0.95 ? [Y[2], 0, -Y[0]] : [1, 0, 0]; const xl = Math.hypot(X[0], X[1], X[2]) || 1; X = [X[0] / xl, X[1] / xl, X[2] / xl];
  let Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
  if (roll) { const c = Math.cos(roll), sn = Math.sin(roll); const X2 = [X[0] * c + Z[0] * sn, X[1] * c + Z[1] * sn, X[2] * c + Z[2] * sn]; Z = [Z[0] * c - X[0] * sn, Z[1] * c - X[1] * sn, Z[2] * c - X[2] * sn]; X = X2; }
  M[0] = X[0] * s; M[1] = X[1] * s; M[2] = X[2] * s; M[3] = 0; M[4] = Y[0] * s; M[5] = Y[1] * s; M[6] = Y[2] * s; M[7] = 0; M[8] = Z[0] * s; M[9] = Z[1] * s; M[10] = Z[2] * s; M[11] = 0; M[12] = x; M[13] = y; M[14] = z; M[15] = 1;
  return M;
}
// gọi trong drawEntities (sau người chơi, trước bóng/vết nứt); trạng thái GL: models đang bật, không trộn màu
export function drawGear(app, v, alpha, cam) {
  const g = app.game, S = app.scene, r = app.r; if (!g || !S) return; const gl = r.gl;
  const G = gearOf(S, r), M = G.M, t = r.time; const me = v.p;
  // ---- đạn có mô hình ----
  for (const s of g.projs) {
    if (s.type === 'tbolt') { r.model({ emis: 1, tint: [1, 0.85, 0.35, 0.8] }); alignY(M, s.x, s.y, s.z, s.vx, s.vy, s.vz, 1, 0); M[0] *= 0.09; M[1] *= 0.09; M[2] *= 0.09; M[4] *= 0.45; M[5] *= 0.45; M[6] *= 0.45; M[8] *= 0.09; M[9] *= 0.09; M[10] *= 0.09; r.draw(S.unit, M, r.atlas); r.model({ emis: 0, tint: T4 }); continue; }
    if (!s.mdl) continue;
    const it = ITEMS[s.mdl]; const sc = (s.sc || 1) * (PSC[s.mdl] || 1);
    if (it && it.glow) r.model({ emis: it.glow });
    if (s.align || (s.type === 'trident' && !s.ret)) alignY(M, s.x, s.y, s.z, s.vx, s.vy, s.vz, sc, 0);
    else if (s.type === 'boomer' || s.type === 'trident') { trs(M, s.x, s.y, s.z, t * 18, Math.PI / 2, 0, sc, sc, sc); }
    else if (s.stuck) trs(M, s.x, s.y, s.z, (s.ox || 0) * 3, 0, 0, sc, sc, sc);
    else trs(M, s.x, s.y, s.z, t * (s.spin || 6), t * (s.spin || 6) * 0.6, 0, sc, sc, sc);
    if (s.type === 'sticky' && s.fuse != null && s.fuse < 1 && Math.floor(s.fuse * 10) % 2 === 0) r.model({ tint: [1, 1, 1, 0.6] });
    r.draw(S.item(s.mdl, s.team || 0), M, r.atlas);
    r.model({ emis: 0, tint: T4 });
    if (s.type === 'sticky' && Math.random() < 0.3) S.burst(s.x, s.y + 0.3, s.z, [1, 0.7, 0.2], 1, 0.6, 0.05, -0.5, 0.3, true);
  }
  // ---- thiết bị ----
  for (const e of g.ents) {
    const tm = teamMeshes(G, r, e.team); const hurt = e.hurtT > 0 ? 0.6 : 0;
    if (e.kind === 'turret') {
      const blink = e.life < 5 && Math.floor(t * 6) % 2 === 0;
      r.model({ tint: hurt ? [1, 0.2, 0.15, hurt] : blink ? [1, 1, 1, 0.35] : T4 });
      trs(M, e.x, e.y + 7 / 12, e.z, 0, 0, 0, 1, 1, 1); r.draw(tm.tBase, M, r.atlas);
      const kick = e.fire > 0 ? e.fire * 0.4 : 0;
      trs(M, e.x, e.y + 10 / 12, e.z, e.yaw, e.pitch, 0, 1, 1, 1); if (kick) { M[12] -= M[8] * -kick; M[13] -= M[9] * -kick; M[14] -= M[10] * -kick; }
      r.draw(tm.tHead, M, r.atlas); r.model({ tint: T4 });
      if (e.fire > 0.08) { r.model({ emis: 1, tint: [1, 0.9, 0.4, 1] }); const fx = -Math.sin(e.yaw) * Math.cos(e.pitch), fy = Math.sin(e.pitch), fz = -Math.cos(e.yaw) * Math.cos(e.pitch); trs(M, e.x + fx * 0.95, e.y + 10 / 12 + 0.2 + fy * 0.95, e.z + fz * 0.95, t * 20, t * 13, 0, 0.16, 0.16, 0.16); r.draw(S.unit, M, r.atlas); r.model({ emis: 0, tint: T4 }); }
    } else if (e.kind === 'pad') {
      const b = e.fire > 0 ? 1 + Math.sin((0.35 - e.fire) / 0.35 * Math.PI) * 0.6 : 1 + Math.sin(t * 4) * 0.04;
      r.model({ tint: hurt ? [1, 0.2, 0.15, hurt] : T4, emis: 0.15 }); trs(M, e.x, e.y + 0.01, e.z, t * 0.5, 0, 0, 1, b, 1); r.draw(tm.pad, M, r.atlas); r.model({ emis: 0, tint: T4 });
      if (Math.random() < 0.08) S.burst(e.x + (Math.random() - 0.5) * 0.6, e.y + 0.2, e.z + (Math.random() - 0.5) * 0.6, [0.6, 1, 0.7], 1, 0.3, 0.05, -1.2, 0.6, true);
    } else if (e.kind === 'golem') { // [gear2] người đá canh: thân + 2 tay (bước đi đung đưa, đấm = giơ tay ra trước)
      const blink = e.life < 5 && Math.floor(t * 6) % 2 === 0; r.model({ tint: hurt ? [1, 0.2, 0.15, hurt] : blink ? [1, 1, 1, 0.35] : T4 });
      const dd = e._lx == null ? 0 : Math.hypot(e.x - e._lx, e.z - e._lz); e._lx = e.x; e._lz = e.z; e._wt = (e._wt || 0) + Math.min(dd, 0.3); e._mv = (e._mv || 0) + ((dd > 0.004 ? 1 : 0) - (e._mv || 0)) * 0.15;
      const sw = Math.sin(e._wt * 3.2) * 0.55 * e._mv, pf = e.fire > 0 ? Math.sin(Math.min(1, (0.45 - e.fire) / 0.3) * Math.PI * 0.5) : 0, bob = Math.abs(Math.sin(e._wt * 3.2)) * 0.04 * e._mv;
      trs(M, e.x, e.y + bob, e.z, e.yaw, 0, Math.sin(e._wt * 3.2) * 0.04 * e._mv, 1, 1, 1); r.draw(tm.gBody, M, r.atlas);
      const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
      for (const [ox, sd] of [[-8 / 12, -1], [7 / 12, 1]]) { const oz = -0.5 / 12; trs(M, e.x + ox * cy + oz * sy, e.y + bob + 17.4 / 12, e.z - ox * sy + oz * cy, e.yaw, sd * sw + pf * 1.9, -sd * 0.06, 1, 1, 1); r.draw(tm.gArm, M, r.atlas); }
      r.model({ tint: T4 });
    } else if (e.kind === 'dragon') { // [tgA26] rồng: đập cánh chậm khi lượn, khép cánh khi bổ nhào; miệng loé lửa khi phun/cắn
      const D = G.drag || (G.drag = []); const dm = D[e.team] || (D[e.team] = { body: r.mesh(dragonVox(e.team, 'body')), wl: r.mesh(dragonVox(e.team, 'wingL')), wr: r.mesh(dragonVox(e.team, 'wingR')) });
      const sp = Math.hypot(e.vx || 0, e.vz || 0), yaw = sp > 0.5 ? Math.atan2(-e.vx, -e.vz) : (e.yaw || 0), dive = e.st === 'dive', pitch = Math.max(-0.6, Math.min(0.5, Math.atan2(e.vy || 0, Math.max(1, sp)))) * 0.8;
      const ph = t * (dive ? 3 : 4.2) + e.x * 0.1, flap = dive ? 0.25 : Math.sin(ph) * 0.65 + 0.1, bob = dive ? 0 : -Math.sin(ph) * 0.18;
      r.model({ tint: e.fire > 0 ? [1, 0.5, 0.2, Math.min(0.5, e.fire)] : T4, emis: 0 });
      trs(M, e.x, e.y + bob, e.z, yaw, pitch, 0, 1, 1, 1); r.draw(dm.body, M, r.atlas);
      trs(M, e.x, e.y + bob, e.z, yaw, pitch, -flap, 1, 1, 1); r.draw(dm.wl, M, r.atlas);
      trs(M, e.x, e.y + bob, e.z, yaw, pitch, flap, 1, 1, 1); r.draw(dm.wr, M, r.atlas);
      r.model({ tint: T4 });
      if (e.fire > 0 && Math.random() < 0.6) { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); S.burst(e.x + fx * 2.2, e.y + 0.3, e.z + fz * 2.2, [1, 0.55, 0.15], 3, 2.5, 0.12, -0.5, 0.4, true); }
    } else if (e.kind === 'bug') { // [tgA26] bọ gặm: lắc lư khi bò, bật lên khi cắn
      const bm = G.bug || (G.bug = r.mesh(bugVox())); const dd = e._lx == null ? 0 : Math.hypot(e.x - e._lx, e.z - e._lz); e._lx = e.x; e._lz = e.z; e._wt = (e._wt || 0) + dd;
      const blink = e.life < 3 && Math.floor(t * 6) % 2 === 0; r.model({ tint: hurt ? [1, 0.2, 0.15, hurt] : blink ? [1, 1, 1, 0.35] : T4 });
      trs(M, e.x, e.y + (e.fire > 0 ? 0.15 : 0) + Math.abs(Math.sin(e._wt * 9)) * 0.03, e.z, (e.yaw || 0) + Math.sin(e._wt * 12) * 0.18, e.fire > 0 ? 0.3 : 0, 0, 1, 1, 1); r.draw(bm, M, r.atlas); r.model({ tint: T4 });
    } else if (e.kind === 'hawk') {
      const yaw = Math.atan2(-e.vx, -e.vz), flap = Math.sin(t * (e.st === 'dive' ? 22 : 9) + e.x) * (e.st === 'dive' ? 0.25 : 0.6), bank = e.st === 'dive' ? -0.5 : 0.15;
      trs(M, e.x, e.y, e.z, yaw, bank * 0.6, 0, 1, 1, 1); r.draw(tm.hBody, M, r.atlas);
      mulInto(M, e, yaw, bank, flap); r.draw(tm.hWingL, M, r.atlas);
      mulInto(M, e, yaw, bank, -flap); r.draw(tm.hWingR, M, r.atlas);
    }
  }
  // ---- trong suốt: bẫy keo, vòm giường, băng, bóng mờ chỗ đặt ----
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  for (const e of g.ents) {
    if (e.kind !== 'glue') continue;
    if (e.web) { r.model({ alpha: 0.82, emis: 0.15 }); trs(M, e.x, e.y + 0.02, e.z, e.x * 5 + e.z * 3, 0, 0, 1, 1, 1); r.draw(teamMeshes(G, r, e.team).web, M, r.atlas); r.model({ emis: 0 }); continue; } // [gear2] tơ nhện: ai cũng thấy
    const own = !me || me.team === e.team;
    const a = own ? 0.85 : 0.14 + (Math.hypot(e.x - cam.x, e.z - cam.z) < 3 ? 0.12 : 0); r.model({ alpha: a });
    trs(M, e.x, e.y + 0.01, e.z, e.x * 7, 0, 0, 1, 1, 1); r.draw(teamMeshes(G, r, e.team).glue, M, r.atlas);
  }
  for (const Tm of g.teams) {
    if (!Tm || !(Tm.domeT > 0) || !Tm.bed) continue; const bd = g.map.teams[Tm.id].bed; if (!bd) continue;
    const c = TEAMS[Tm.id].rgb, pulse = 0.16 + Math.sin(t * 3) * 0.04 + (Tm.domeT < 8 && Math.floor(t * 4) % 2 ? 0.12 : 0);
    r.model({ alpha: pulse, tint: [c[0], c[1], c[2], 0.75], emis: 0.6 }); trs(M, (bd[0] + bd[3]) / 2 + 0.5, bd[1] - 0.05, (bd[2] + bd[5]) / 2 + 0.5, t * 0.2, 0, 0, 3.1, 2.6, 3.1); r.draw(G.dome, M, r.atlas);
  }
  r.model({ alpha: 0.42, tint: [0.6, 0.9, 1, 0.65], emis: 0.3 });
  for (const p of g.players) { if (!p.alive || !(p.eff.frozen > 0) || (p === me && cam.fp)) continue; trs(M, p.x, p.y + 0.95, p.z, 0.3, 0, 0, 1.05, 2.0, 1.05); r.draw(S.unit, M, r.atlas); }
  if (me && me.alive && app.state === 'match') {
    const it = g.heldItem(me);
    if (it.kind === 'deploy') { const c = g.deployCell(me); if (c) { const ok = [0.4, 1, 0.55]; r.model({ alpha: 0.28 + Math.sin(t * 6) * 0.06, tint: [ok[0], ok[1], ok[2], 0.85], emis: 0.5 });
      if (it.dep === 'tower') { for (const [x, y, z] of g.towerCells(c.x, c.y, c.z, me)) { if (y > c.y + 1) continue; trs(M, x + 0.5, y + 0.5, z + 0.5, 0, 0, 0, 1, 1, 1); r.draw(S.unit, M, r.atlas); } }
      else if (it.dep === 'wall') { for (const [x, y, z] of g.wallCells(c.x, c.y, c.z, me)) { trs(M, x + 0.5, y + 0.5, z + 0.5, 0, 0, 0, 1, 1, 1); r.draw(S.unit, M, r.atlas); } }
      else { trs(M, c.x + 0.5, c.y + 0.1, c.z + 0.5, 0, 0, 0, 0.9, 0.2, 0.9); r.draw(S.unit, M, r.atlas); } } }
  }
  // ---- mây khói: các cụm mềm (tấm quay về máy ảnh) phồng lên, xoay chậm, trôi lên rồi tan ----
  if (g.clouds.length) {
    const V = r.V, rx = V[0], ry = V[4], rz = V[8], ux = V[1], uy = V[5], uz = V[9], fx = V[2], fy = V[6], fz = V[10]; const mo = G.mo, tn = mo.tint;
    for (const c of g.clouds) {
      const age = c.max - c.t, grow = Math.min(1, age * 2.2 + 0.15), fade = Math.min(1, c.t / 1.6);
      const np = r.q ? 20 : 12; // máy yếu: ít cụm hơn, cụm to hơn
      for (let k = 0; k < np; k++) {
        const h1 = hsh(k, 1, c.x), h2 = hsh(k, 2, c.z), h3 = hsh(k, 3, c.y), h4 = hsh(k, 4, 7);
        const a = h1 * 6.283 + age * (h4 - 0.5) * 0.3, d = Math.sqrt(h2) * c.r * (0.35 + 0.65 * grow), sz = (1.9 + h3 * 1.6) * grow * (np < 20 ? 1.25 : 1);
        const px = c.x + Math.cos(a) * d, py = c.y - 0.7 + h3 * 2.6 * grow + age * 0.12, pz = c.z + Math.sin(a) * d;
        const gv = 0.76 + h4 * 0.16; mo.alpha = (0.62 + h2 * 0.3) * fade; tn[0] = gv; tn[1] = gv + 0.01; tn[2] = gv + 0.04; tn[3] = 0.72; mo.emis = 0.35; r.model(mo);
        // xoay trong mặt phẳng màn hình
        const ro = h1 * 6.283 + age * (h2 - 0.5) * 0.5, cs = Math.cos(ro) * sz, sn = Math.sin(ro) * sz;
        M[0] = rx * cs + ux * sn; M[1] = ry * cs + uy * sn; M[2] = rz * cs + uz * sn; M[3] = 0;
        M[4] = ux * cs - rx * sn; M[5] = uy * cs - ry * sn; M[6] = uz * cs - rz * sn; M[7] = 0;
        M[8] = fx; M[9] = fy; M[10] = fz; M[11] = 0; M[12] = px; M[13] = py; M[14] = pz; M[15] = 1;
        r.draw(G.puff, M, G.puffTex);
      }
    }
  }
  r.model({ alpha: 1, tint: T4, emis: 0 }); gl.depthMask(true); gl.disable(gl.BLEND);
  // tên đang cháy: tia lửa trên người
  if (!app.paused) for (const p of g.players) if (p.alive && p.eff.burn && Math.random() < 0.5) S.burst(p.x + (Math.random() - 0.5) * 0.5, p.y + Math.random() * 1.7, p.z + (Math.random() - 0.5) * 0.5, [1, 0.5 + Math.random() * 0.3, 0.1], 1, 0.4, 0.08, -1.2, 0.45, true);
}
// cánh chim: quay quanh gốc cánh (trục Z thân) – tính trực tiếp để khỏi cấp phát
function mulInto(M, e, yaw, bank, flap) {
  trs(M, e.x, e.y, e.z, yaw, bank * 0.6, flap, 1, 1, 1);
}
// lớp 2D trong overlay2d: c đã scale theo DPR và cắt theo khung R (đơn vị CSS px)
export function overlayGear(app, v, c, R) {
  const g = app.game, me = v.p; if (!g) return;
  // thanh máu tháp canh
  if (app.state === 'match') for (const e of g.ents) { if (e.kind !== 'turret' && e.kind !== 'golem') continue; const s = app.project(e.x, e.y + (e.kind === 'golem' ? 2.35 : 1.55), e.z, R); if (!s || s[2] > 22) continue; const bw = 30; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(s[0] - bw / 2, s[1], bw, 4); c.fillStyle = TEAMS[e.team].col; c.fillRect(s[0] - bw / 2, s[1], bw * Math.max(0, e.hp) / e.max, 4); }
  if (!me || !me.alive) return;
  const W = R.w, H = R.h, cx = R.x + W / 2, cy = R.y + H / 2;
  if (app.state === 'match' && g.heldItem(me).gad === 'compass') drawCompass(g, me, c, cx, R.y + Math.max(64, H * 0.2));
  if (me.zoom) { // ống ngắm nỏ xạ thủ
    const rad = Math.min(W, H) * 0.42; c.save(); c.fillStyle = 'rgba(4,6,10,.92)'; c.beginPath(); c.rect(R.x, R.y, W, H); c.arc(cx, cy, rad, 0, Math.PI * 2, true); c.fill('evenodd');
    c.strokeStyle = 'rgba(20,24,30,.9)'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(10,12,16,.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - rad, cy); c.lineTo(cx - 8, cy); c.moveTo(cx + 8, cy); c.lineTo(cx + rad, cy); c.moveTo(cx, cy - rad); c.lineTo(cx, cy - 8); c.moveTo(cx, cy + 8); c.lineTo(cx, cy + rad); c.stroke();
    c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(cx, cy, 2.2, 0, Math.PI * 2); c.fill();
    for (let k = 1; k <= 3; k++) { c.fillStyle = 'rgba(10,12,16,.8)'; c.fillRect(cx - 5, cy + k * rad * 0.18, 10, 1.5); }
    if (me.xbowT > 0) { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(cx - 40, cy + rad * 0.78, 80 * (1 - me.xbowT / 2.4), 4); }
    c.restore();
  }
  const fl = me.eff.flash || 0; if (fl > 0) { c.fillStyle = `rgba(255,255,245,${Math.min(0.97, fl / 1.1)})`; c.fillRect(R.x, R.y, W, H); }
  const bl = Math.max(me.eff.blind ? Math.min(1, me.eff.blind) : 0, 0);
  if (bl > 0) { const gr = c.createRadialGradient(cx, cy, Math.min(W, H) * 0.12, cx, cy, Math.max(W, H) * 0.62); gr.addColorStop(0, 'rgba(70,74,82,.25)'); gr.addColorStop(0.5, `rgba(40,42,48,${0.75 * bl})`); gr.addColorStop(1, `rgba(16,17,20,${0.95 * bl})`); c.fillStyle = gr; c.fillRect(R.x, R.y, W, H); }
  if (me.eff.frozen > 0) { const a = Math.min(1, me.eff.frozen); const gr = c.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(160,230,255,0)'); gr.addColorStop(1, `rgba(170,235,255,${0.75 * a})`); c.fillStyle = gr; c.fillRect(R.x, R.y, W, H); }
  if (me.eff.burn > 0) { const gr = c.createLinearGradient(0, R.y + H, 0, R.y + H * 0.6); gr.addColorStop(0, 'rgba(255,110,20,.35)'); gr.addColorStop(1, 'rgba(255,110,20,0)'); c.fillStyle = gr; c.fillRect(R.x, R.y + H * 0.6, W, H * 0.4); }
  if (me.eff.venom > 0) { c.strokeStyle = 'rgba(110,230,70,.35)'; c.lineWidth = 14; c.strokeRect(R.x + 7, R.y + 7, W - 14, H - 14); }
}

// [gear2] la bàn săn: kim chỉ kẻ địch gần nhất (không chỉ kẻ tàng hình), kèm khoảng cách
function drawCompass(g, me, c, x, y) {
  let best = null, bd = 1e9;
  for (const q of g.players) { if (!q.alive || q.team === me.team || (q.dummy && !g.cfg.dummyTargets) || (q.eff && q.eff.invis && !q.eff.revealed)) continue; const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < bd) { bd = d; best = q; } }
  const r = 30; c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(14,16,24,.62)'; c.beginPath(); c.arc(0, 0, r + 6, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e0b040'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  if (!best) { c.fillStyle = '#cfd6e0'; c.font = '700 13px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('—', 0, 0); c.restore(); return; }
  const rel = angDiff(me.yaw, Math.atan2(-(best.x - me.x), -(best.z - me.z))); const col = TEAMS[best.team].col;
  c.rotate(-rel); c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -r + 4); c.lineTo(9, 4); c.lineTo(0, -2); c.lineTo(-9, 4); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#3a3e46'; c.beginPath(); c.moveTo(0, r - 6); c.lineTo(6, 4); c.lineTo(-6, 4); c.closePath(); c.fill();
  c.rotate(rel); c.fillStyle = '#ffffff'; c.font = '800 13px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)';
  const tx = Math.round(bd) + 'm'; c.strokeText(tx, 0, r + 9); c.fillText(tx, 0, r + 9); c.restore();
}
