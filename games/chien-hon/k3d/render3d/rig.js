// Khung xương 3D. Lấy tư thế 13 góc khớp của bản 2D (stepPose) làm gốc nhịp và tầm đòn, rồi dựng thành người thật trong không gian:
// vai và hông xoay riêng, tay giải IK hai khúc, đường đao nghiêng theo từng đòn, vải và tóc mô phỏng bằng dây Verlet.
import * as T from '../vendor/three.min.js';
import { solve, J } from '../../pose.js';
import { stepPose, visOf } from '../../paint.js';
import { ragWanted, ragStart, ragStep, ragLocal } from '../../rag.js';
import { buildBody, B, NB, SKC, REST, GRIP } from './body.js';
import { buildWeapon } from './weapons.js';
import { surface, outline } from './looks.js';

export const PX = 0.01;
const D2R = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u;
const V = () => new T.Vector3();
// góc nghiêng của mặt phẳng vung (độ quanh trục trước–sau): 0 = chém dọc, 90 = quét ngang
const ROLL = { slash: 38, slash2: -42, slash3: 24, lowSlash: 62, sweep: 80, spin: 80, backFist: 60, slashUp: -18, slashDown: 14, airSlash: 26, uppercut: -14, iai: 70, lash: 20, reap: 70 };
const LEGROLL = { rhKick: 58, spinKick: 62, lowKick: 34, midKick: 40, axeKick: 6 };
const REST_P = [[0, REST.hip, 0], [0, 98, 0], [0, 112, 0], [-1, 137, 0], [0, 141, 0]];
const _m = new T.Matrix4(), _q = new T.Quaternion(), _b4q = new T.Quaternion(), _x = V(), _y = V(), _z = V(), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), S1 = V();
const basis = (up, fwd, out) => { _y.copy(up).normalize(); _x.copy(fwd).addScaledVector(_y, -_y.dot(fwd)); if (_x.lengthSq() < 1e-6) { _x.set(1, 0, 0).addScaledVector(_y, -_y.x); if (_x.lengthSq() < 1e-6) _x.set(0, 0, 1); } _x.normalize(); _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); return out.setFromRotationMatrix(_m); };

const shapes = new Map();
export function shapeOf(cls, side, cap, lod = 0) { const k = cls + side + (cap ? 'c' : '') + (lod ? 'L' : ''); let s = shapes.get(k); if (!s) shapes.set(k, s = buildBody(cls, side, { cap, lod })); return s; }

export class Rig {
  // o.vis: Map trạng thái hình của bản 2D (dùng chung để giật người khi trúng đòn, chân dung HUD…) · o.weapon(w, side) → Object3D của arm (không có → kiếm/thương/búa của bộ kit)
  constructor(stage, f, cls, side, o = {}) {
    this.stage = stage; this.f = f; this.cls = cls; this.side = side; this.o = o; this.cap = !!o.cap; this.lod = o.lod ?? (stage.qid === 'thap' ? 1 : 0); const S = this.S = shapeOf(cls, side, this.cap, this.lod), W = this.W = this.mkW(f.w); this.K = S.K; this.visM = o.vis || new Map(); this.v = visOf(this.visM, f); this.att = [];
    const n = S.bones; this.bones = Array.from({ length: n }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); this.q = Array.from({ length: n }, () => new T.Quaternion()); this.pos = Array.from({ length: n }, V);
    const inv = [], sw = S.K.sw; const rest = [...REST_P, [0, REST.sh, sw], [0, REST.elb, sw], [0, REST.wri, sw], [0, REST.sh, -sw], [0, REST.elb, -sw], [0, REST.wri, -sw], [0, REST.hip, REST.hipW], [0, REST.knee, REST.hipW], [0, REST.ank, REST.hipW], [0, REST.hip, -REST.hipW], [0, REST.knee, -REST.hipW], [0, REST.ank, -REST.hipW]];
    for (let i = 0; i < NB; i++) inv.push(new T.Matrix4().makeTranslation(-rest[i][0], -rest[i][1], -rest[i][2]));
    this.chains = S.chains.map((c) => { const dir = new T.Vector3(...c.dir).normalize(), at = new T.Vector3(...c.at), hint = c.kind === 'skirt' ? new T.Vector3(Math.cos(c.ang), 0, Math.sin(c.ang)) : new T.Vector3(1, 0.3, 0), rq = basis(dir.clone().negate(), hint, new T.Quaternion()), bp = new T.Vector3(...REST_P[c.bone]);
      for (let k = 0; k < c.n; k++) inv.push(new T.Matrix4().compose(at.clone().addScaledVector(dir, c.len * k), rq, new T.Vector3(1, 1, 1)).invert());
      return { ...c, dirL: dir, hintL: hint, atL: at.sub(bp), P: Array.from({ length: c.n + 1 }, V), Q: Array.from({ length: c.n + 1 }, V), init: false }; });
    this.skel = new T.Skeleton(this.bones, inv); this.mesh = new T.SkinnedMesh(S.geo, undefined); this.mesh.frustumCulled = false; this.mesh.bind(this.skel, new T.Matrix4()); this.ink = new T.SkinnedMesh(S.geo, undefined); this.ink.frustumCulled = false; this.ink.bind(this.skel, new T.Matrix4());
    this.mkWpn(W); this.hd = this.holdOf(W, f.w); this.gunK = 0; this.aimP = 0;
    for (const m of [this.mesh]) { m.castShadow = true; m.receiveShadow = true; } this.ink.renderOrder = -1;
    stage.scene.add(this.mesh, this.ink, this.wpn, this.wpnInk); this.wid = f.w && f.w.id; this.setLook(stage.look);
    this.P = {}; for (const k of ['hip', 'neck', 'head', 'shR', 'elR', 'haR', 'shL', 'elL', 'haL', 'hpR', 'knR', 'anR', 'hpL', 'knL', 'anL', 'gR', 'gL']) this.P[k] = V();
    this.root = V(); this.prev = V(); this.yaw = null; this.roll = 0; this.lroll = 0; this.tip = V(); this.base = V(); this.handW = V(); this.dir = V(); this.open = 0; this.p = new Float32Array(13); this.flash = 0; this.fl = new T.Vector3(); this.breath = side * 2; this.tire = 0; this.lat = 0; this.chestQ = new T.Quaternion(); this.dropW = null; this.H = new T.Quaternion(); this.fpW = [V(), V()]; this.vis = 1;
  }
  // vũ khí: hình của arm (Object3D, userData.tip/base/twoHand/off2) hoặc lưới của bộ kit (W.geo)
  // kiểu cầm theo họ vũ khí: súng trường áp báng vào hõm vai, súng máy/phun lửa ôm ngang hông, ống phóng vác vai, súng ngắn hai tay, cung (tay kia kéo dây), khiên trên cẳng tay
  holdOf(W, w) { const d = (w && w.draw) || {}, sh = (W.spec && W.spec.shape) || '', k = W.kind, L = d.len || 40; let mode = null;
    if (k === 'gun') { if (/^(mini|flame|drum)$/.test(sh)) mode = 'hip'; else if (/^(tube|cannon)$/.test(sh)) mode = 'tube'; else if (/^(pistol|revolver|derringer)$/.test(sh) || (sh === 'sci' && L < 40) || (!W.off2 && L < 40)) mode = W.off ? 'duals' : 'pistol'; else mode = 'shoulder'; }
    else if (k === 'bow') mode = 'bow'; else if (k === 'shield' || (W.off && W.off.kind === 'shield')) mode = 'shield';
    let stock = 0; if (W.geo && (mode === 'shoulder' || mode === 'tube' || mode === 'hip')) { if (!W.geo.boundingBox) W.geo.computeBoundingBox(); stock = clamp(-W.geo.boundingBox.min.y, 4, 46); }
    // tay nắm: trục cán (ax) và tâm nắm (c) trong khung vũ khí (x = lưỡi/nóc súng, y = mũi) · cL: tâm nắm tay trái (đỡ nòng / tay sau)
    const grip = W.hands ? null : k === 'gun' ? { ax: [0.96, 0.28], c: [-3, -1.3], cL: [-1.6, 0] } : k === 'bow' ? { ax: [1, 0], c: [0, 0], cL: [0, 0] } : { ax: [0, 1], c: [0, -1], cL: [0, 0] };
    return { mode, stock, grip, off2: mode === 'pistol' ? 0 : W.off2 || (mode === 'bow' ? -38 : mode ? 20 : 0) }; }
  mkW(w) { const ext = this.o && this.o.weapon ? this.o.weapon(w, this.side) : null; if (!ext) return buildWeapon(w, this.side, this.o && this.o.wopts ? this.o.wopts(this.f, w) : undefined); const u = ext.userData || {}, tp = u.tip ? u.tip.y : u.len || 80, bs = u.base ? u.base.y : Math.min(14, tp * 0.2);
    return { obj: ext, tip: tp, base: bs, off2: u.twoHand ? u.off2 || 22 : 0, back: u.back || 0, kind: u.kind || 'blade', off: u.offhand || null, tris: 0 }; }
  mkWpn(W) { const ink = this.stage.look && this.stage.look.toon;
    if (W.obj) { this.wpn = W.obj; this.wpnInk = new T.Object3D(); W.obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } }); if (W.off) { W.off.matrixAutoUpdate = false; this.stage.scene.add(W.off); } }
    else { this.wpn = new T.Mesh(W.geo, undefined); this.wpnInk = new T.Mesh(W.geo, undefined); this.wpn.castShadow = true; this.wpnInk.renderOrder = -1;
      // tay trái (khiên, kiếm đôi, súng thứ hai) của bộ arm: bản ghi { geo, mat4 } trong hệ xương bàn tay trái → dựng thành khối riêng (trước đây bị bỏ sót → Rig.update lỗi mỗi khung)
      if (W.off && W.off.geo && !W.off.isObject3D && !W.off.hand) { const g = new T.Group(), m = new T.Mesh(W.off.geo, undefined), mi = new T.Mesh(W.off.geo, undefined); for (const o of [m, mi]) { o.matrixAutoUpdate = false; o.matrix.copy(W.off.mat4); o.frustumCulled = false; } m.castShadow = true; mi.renderOrder = -1; g.add(m, mi); g.userData = { kind: W.off.kind, mesh: m, ink: mi }; this.offRec = W.off; W.off = g; }
      else if (W.off && !W.off.isObject3D) W.off = null;
      if (W.off) { W.off.matrixAutoUpdate = false; this.stage.scene.add(W.off); } }
    this.wpn.matrixAutoUpdate = this.wpnInk.matrixAutoUpdate = false; this.wpn.frustumCulled = this.wpnInk.frustumCulled = false; void ink; }
  // đổi vũ khí giữa trận (nhặt vũ khí, đổi đồ ở phòng tập): dựng lại riêng phần vũ khí
  setWeapon(w) { const s = this.stage.scene; this.offRec = null; s.remove(this.wpn, this.wpnInk); if (this.W.off) s.remove(this.W.off); this.dropW0(); this.W = this.mkW(w); this.wid = w.id; this.mkWpn(this.W); this.hd = this.holdOf(this.W, w); s.add(this.wpn, this.wpnInk); this.setLook(this.look || this.stage.look); }
  dropW0() { const W = this.W; if (W.geo && !W.cached && !W.spec) W.geo.dispose(); else if (W.obj && W.obj.userData.dispose) W.obj.userData.dispose(); }
  // gắn một khối vào xương (giáp, mũ, áo choàng của arm): mỗi khung chép ma trận xương sang khối
  attach(bone, obj) { obj.matrixAutoUpdate = false; obj.frustumCulled = false; this.stage.scene.add(obj); this.att.push([bone, obj]); return obj; }
  // dùng lại khung xương cho võ sĩ khác (bể rig): giữ lưới, đặt lại trạng thái động
  retarget(f) { this.f = f; this.v = visOf(this.visM, f); this.yaw = null; this.init = false; this.dropW = null; this.flash = 0; this.roll = this.lroll = this.lat = this.open = 0; this.fs = undefined; for (const c of this.chains) c.init = false; if ((f.w && f.w.id) !== this.wid) this.setWeapon(f.w); this.show(true); }
  show(on) { this.hide = !on; for (const m of [this.mesh, this.ink, this.wpn, this.wpnInk]) m.visible = on && (m !== this.ink || this.look.toon); for (const [, o] of this.att) o.visible = on; if (this.W.off) this.W.off.visible = on; }
  setLook(look) {
    for (const m of [this.mat, this.wmat, this.imat, this.wimat]) if (m) m.dispose(); this.look = look; this.mat = surface(look, { fab: 1 }); this.wmat = surface(look, { rim: 0.6 }); this.mesh.material = this.mat; if (!this.W.obj) this.wpn.material = this.wmat; const ou = this.W.off && this.W.off.userData; if (ou && ou.mesh) ou.mesh.material = this.wmat;
    this.ink.visible = this.wpnInk.visible = look.toon; this.imat = outline(3.1); this.wimat = outline(2.3); this.ink.material = this.imat; if (!this.W.obj) this.wpnInk.material = this.wimat; if (ou && ou.ink) { ou.ink.material = this.wimat; ou.ink.visible = look.toon; }
  }
  hurt(k, c) { this.flash = Math.max(this.flash, k); if (c) this.fl.set(...c); else this.fl.set(1, 0.95, 0.88); }
  // ---- mỗi khung hình ----  pos: vị trí thế giới (đơn vị Three), axYaw: hướng trục đấu, dt: thời gian thật, gdt: thời gian trận (0 lúc khựng hình)
  update(X, Y, Z, axYaw, dt, gdt, time) {
    const f = this.f, v = this.v, P = this.P, K = this.K, sc = f.sc * K.sc, rag0 = v.rag;
    const st0 = f.st; let sidePose = f.side && f.st === 'dodge'; if (sidePose) f.st = 'idle'; stepPose(f, v, dt); f.st = st0;
    if (ragWanted(f)) { if (!v.rag || v.rag.blend > 0) ragStart(f, v, 1); this.thud = ragStep(f, v, gdt || dt * 0.02, 1e5); } else { this.thud = 0; if (v.rag) { v.rag.blend += dt / 0.3; ragStep(f, v, dt, 1e5); if (v.rag.blend >= 1) v.rag = null; } } void rag0;
    const p = this.p, dp = v.dp || v.p; p.set(dp.subarray ? dp.subarray(0, 13) : dp);
    const calm = f.st === 'idle' || f.st === 'run' || f.st === 'block'; this.tire += ((f.tired ? 1 : 0) - this.tire) * Math.min(1, dt * 5); this.breath += dt * (2.1 + this.tire * 6); const br = Math.sin(this.breath);
    if (calm) { p[0] += this.tire * (13 + br * 3) + br * 0.7; p[1] += this.tire * 12; p[2] -= this.tire * 16; p[10] += this.tire * 6; }
    let foot = solve(p); const wa0 = p[11] * D2R; let lift = (f.ground ? foot : Math.max(0, foot)) + (v.hop || 0) + 5, spin = -(p[12] || 0) * D2R; const rag = v.rag;
    if (v.pivY != null && (f.st === 'dodge' || f.st === 'getup')) { const ty = v.pivY + (v.pivK ? (J[1] - Math.max(0, foot) - v.pivY) * v.pivK : 0); lift = J[1] - ty + 5; }
    let rk = 0; if (rag) { rk = rag.blend > 0 ? 1 - rag.blend : 1; rk = rk * rk * (3 - 2 * rk); }
    // v.cStow còn nguyên sau khi niệm chiêu: chỉ v.wS (0..1, bản 2D làm mượt) cho biết vũ khí đang cất hay đã về tay
    const stowK = v.cStow && !rk ? clamp(v.wS || 0, 0, 1) : 0, stow = stowK > 0.5; void stow;
    // ---- 1. điểm khớp trong hệ của nhân vật (px; x trước, y lên, z phải) ----
    const cs = Math.cos(spin), sn = Math.sin(spin), hx = J[0], hy = -J[1] + lift; const put = (o, i, z) => { let x = J[i] - hx, y = -J[i + 1] + lift - hy; o.set(hx + cs * x - sn * y, hy + sn * x + cs * y, z); };
    let R = null; if (rk > 0) { R = ragLocal(f, v, f.x, f.y); }
    const stz = f.st === 'atk' ? 11 : f.st === 'run' ? 7 : 12; put(P.hip, 0, 0); put(P.neck, 2, 0); put(P.head, 4, 0); put(P.shR, 22, 0); put(P.shL, 24, 0); put(P.elR, 6, 0); put(P.haR, 8, 0); put(P.elL, 10, 0); put(P.haL, 12, 0); put(P.knR, 14, stz * 0.9); put(P.anR, 16, stz); put(P.knL, 18, -stz * 0.9); put(P.anL, 20, -stz);
    if (R) { const mix = (o, k, z) => { o.x = lerp(o.x, R[k * 2], rk); o.y = lerp(o.y, -R[k * 2 + 1] + 3, rk); o.z = lerp(o.z, z, rk); }; mix(P.hip, 0, 0); mix(P.neck, 1, 0); mix(P.head, 2, 0); mix(P.elR, 3, 0); mix(P.haR, 4, 0); mix(P.elL, 5, 0); mix(P.haL, 6, 0); mix(P.knR, 7, 12); mix(P.anR, 8, 15); mix(P.knL, 9, -13); mix(P.anL, 10, -17); mix(P.shR, 11, 0); mix(P.shL, 12, 0); spin *= 1 - rk; }
    // nằm sấp: hông áp xuống sàn thay vì chổng lên (mô phỏng 2D chống gối), chân duỗi ra
    if (rk && rag.t > 0.2) { const kk = clamp((rag.t - 0.2) / 0.35, 0, 1) * rk, sq = (o, m) => { if (o.y > m) o.y = lerp(o.y, m + (o.y - m) * 0.18, kk); }; const h0 = P.hip.y; if (P.neck.y < 40) { sq(P.hip, 13); const dr = (h0 - P.hip.y) * 0.55, s = Math.sign(P.hip.x - P.neck.x) || 1; sq(P.knR, 10); sq(P.knL, 10); for (const o of [P.knR, P.anR, P.knL, P.anL]) o.x += s * dr * (o === P.anR || o === P.anL ? 1.5 : 1); } }
    // nằm nghiêng / xoay: không để khớp nào chui xuống sàn
    if (f.ground || rk) { let mn = 1e9; for (const k in P) if (k !== 'hpR' && k !== 'hpL' && k !== 'gR' && k !== 'gL' && P[k].y < mn) mn = P[k].y; if (mn < 4) for (const k in P) P[k].y += 4 - mn; }
    // ---- 2. thân: hướng cột sống, xoay vai / hông ----
    const U = _a.subVectors(P.neck, P.hip).normalize(), up = this.up || (this.up = V()); up.copy(U);
    const m = f.mv, leg = m && m.leg, atk = f.st === 'atk' && m && !m.nohit, fc = this.fs === undefined ? (this.fs = f.face) : (this.fs += (f.face - this.fs) * Math.min(1, dt * 12));
    const open = (f.st === 'dead' || rk > 0.5 ? 0.12 : f.st === 'run' ? 0.12 : atk ? 0.2 : 0.42), tw = Math.sin(v.twist || 0); this.open += (open - this.open) * Math.min(1, dt * 10);
    // xoay thân 3D theo nhịp đòn: lấy đà (vai phải lùi) → vặn hông vai vào đòn → theo đà rồi thả lỏng; nặng tay (búa) vặn nhiều hơn
    let t3 = 0; if (atk && !leg && !rk) { const a0 = Math.max(0.04, m.a0 || 0.1), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.1), du = Math.max(a1 + 0.05, m.dur || a1 + 0.2), u = f.t, E = (q) => q * q * (3 - 2 * q), A = this.cls === 'bua' ? 0.34 : 0.24, Fw = this.cls === 'bua' ? 0.42 : 0.32;
      t3 = u < a0 ? -A * E(clamp(u / a0, 0, 1)) : u < a1 ? lerp(-A, Fw, E(clamp((u - a0) / (a1 - a0), 0, 1))) : Fw * (1 - E(clamp((u - a1) / (du - a1), 0, 1))); if (m.pose === 'thrust' || m.pose === 'punch' || m.pose === 'punch2') t3 *= 0.7; }
    this.tw3 = (this.tw3 || 0) + (t3 - (this.tw3 || 0)) * Math.min(1, dt * 30);
    // nghỉ: dồn trọng tâm qua lại thật chậm, vai nhô theo nhịp thở
    const idl = f.st === 'idle' && f.ground && !rk ? 1 : 0; this.idl = (this.idl || 0) + (idl - (this.idl || 0)) * Math.min(1, dt * 4); this.wsT = (this.wsT || this.side * 3) + dt * 0.85; const wsh = Math.sin(this.wsT) * this.idl;
    const psi = -this.open * fc + clamp(tw * 0.95, -1.05, 1.05) + (f.st === 'run' && f.ground ? Math.sin((P.anL.x - P.anR.x) * 0.018) * 0.28 : 0) + this.tw3 + wsh * 0.05, psh = -this.open * fc * 0.55 + tw * 0.35 + this.tw3 * 0.45 - wsh * 0.06;
    P.hip.z += wsh * 1.6; P.hip.y -= Math.abs(wsh) * 0.4 * this.idl; P.neck.z += wsh * 0.5; P.head.z += wsh * 0.3;
    const fwd = this.fwd || (this.fwd = V()), rt = this.rt || (this.rt = V()); _b.set(0, 0, 1); rt.copy(_b).addScaledVector(up, -up.dot(_b)).normalize(); fwd.crossVectors(up, rt); // fwd ⟂ up trong mặt phẳng đòn
    const cf = this.cf || (this.cf = V()), cr = this.cr || (this.cr = V()); cr.copy(rt).multiplyScalar(Math.cos(psi)).addScaledVector(fwd, Math.sin(psi)); cf.copy(fwd).multiplyScalar(Math.cos(psi)).addScaledVector(rt, -Math.sin(psi));
    const pf = this.pf || (this.pf = V()), pr = this.pr || (this.pr = V()); pr.copy(rt).multiplyScalar(Math.cos(psh)).addScaledVector(fwd, Math.sin(psh)); pf.copy(fwd).multiplyScalar(Math.cos(psh)).addScaledVector(rt, -Math.sin(psh));
    P.hpR.copy(P.hip).addScaledVector(pr, REST.hipW); P.hpL.copy(P.hip).addScaledVector(pr, -REST.hipW);
    const swd = K.sw, sx = 0.4; const hR = _c.copy(P.haR), hL = _d.copy(P.haL), eR = _e.copy(P.elR), eL = _b.copy(P.elL), s2R = this.s2R || (this.s2R = V()), s2L = this.s2L || (this.s2L = V()); s2R.copy(P.shR); s2L.copy(P.shL); void sx;
    P.shR.copy(P.neck).addScaledVector(up, -5).addScaledVector(cr, swd).addScaledVector(cf, 1); P.shL.copy(P.neck).addScaledVector(up, -5).addScaledVector(cr, -swd).addScaledVector(cf, 1); if (calm) { const bq = (br * 0.5 + 0.5) * (0.6 + this.tire * 1.4); P.shR.addScaledVector(up, bq * 0.7); P.shL.addScaledVector(up, bq * 0.7); }
    // tay: chi dang ra trước thì khép về giữa, buông xuống thì ở bên hông
    const armZ = (h, s, sg) => { const r = clamp(Math.hypot(h.x - s.x, Math.min(0, h.y - s.y) * 0.25) / 50, 0, 1); return sg * lerp(swd + 5, sg > 0 ? 5 : 9, r * r * (3 - 2 * r)); };
    hR.z = lerp(armZ(hR, s2R, 1), P.shR.z + 9, rk); hL.z = lerp(armZ(hL, s2L, -1), P.shL.z - 11, rk); eR.z = P.shR.z + (hR.z - P.shR.z) * 0.4 + 7; eL.z = P.shL.z + (hL.z - P.shL.z) * 0.4 - 7;
    // ---- 3. mặt phẳng vung: nghiêng tay + vũ khí quanh trục trước–sau đi qua ngực ----
    let rt0 = 0; if (atk && !leg) { rt0 = ROLL[m.id] ?? ROLL[m.pose] ?? 0; const a = m.a0, u = f.t; rt0 *= u < a * 0.5 ? clamp(u / (a * 0.5), 0, 1) : u > m.a1 ? clamp(1 - (u - m.a1) / Math.max(0.08, m.dur - m.a1), 0, 1) : 1; if (this.cls === 'bua') rt0 *= 0.85; }
    this.roll += (rt0 - this.roll) * Math.min(1, dt * 26); const ro = this.roll * D2R * (1 - rk) * (f.face > 0 ? 1 : 1);
    const wa = rk > 0.4 ? Math.atan2(P.haR.x - P.elR.x, -(P.haR.y - P.elR.y)) + 0.3 : wa0 - spin; const wd = this.wd || (this.wd = V()), we = this.we || (this.we = V()); wd.set(Math.sin(wa), -Math.cos(wa), 0); we.set(Math.cos(wa), Math.sin(wa), 0);
    if (Math.abs(ro) > 0.005) { const cy = P.neck.y - 14, c = Math.cos(ro), s = Math.sin(ro); const rx = (o, piv, pz) => { const y = o.y - piv, z = o.z - pz; o.y = piv + y * c - z * s; o.z = pz + y * s + z * c; }; rx(hR, cy, 6); rx(eR, cy, 6); if (v.gk > 0.3) { rx(hL, cy, 6); rx(eL, cy, 6); } rx(wd, 0, 0); rx(we, 0, 0); }
    else if (!rk) { wd.z = (f.st === 'atk' ? 0 : -0.1); wd.normalize(); }
    if (hR.y < 7) hR.y = 7;
    const Hd = this.hd, gm = Hd && Hd.mode, gun = gm === 'shoulder' || gm === 'hip' || gm === 'tube' || gm === 'pistol';
    if (gun || gm === 'shield') this.hold3(gm, Hd, f, v, P, hR, hL, eR, eL, wd, we, up, cf, cr, rk, dt);
    else this.gunK = 0;
    const ik = (sh, ha, el, out) => { const l1 = 30.4, l2 = 27.4; let dx = ha.x - sh.x, dy = ha.y - sh.y, dz = ha.z - sh.z, d = Math.hypot(dx, dy, dz) || 1; const mx = (l1 + l2) * 1.07; if (d > mx) { const k = mx / d; ha.set(sh.x + dx * k, sh.y + dy * k, sh.z + dz * k); dx *= k; dy *= k; dz *= k; d = mx; } const st = Math.max(1, d / (l1 + l2 - 0.5)), a = l1 * st, b = l2 * st, t = clamp((a * a - b * b + d * d) / (2 * d), -a, a), h = Math.sqrt(Math.max(0, a * a - t * t));
      dx /= d; dy /= d; dz /= d; let px = el.x - sh.x, py = el.y - sh.y, pz = el.z - sh.z; const q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const l = Math.hypot(px, py, pz) || 1; out.set(sh.x + dx * t + px / l * h, sh.y + dy * t + py / l * h, sh.z + dz * t + pz / l * h); };
    // ---- cầm: hR/hL là điểm cầm trên vũ khí → đổi ra cổ tay để giải IK, nắm tay ôm đúng cán ----
    const gd = Hd && Hd.grip, gK = gd && !f.dead ? (1 - rk) * (1 - stowK) : 0, hsz = this.cls === 'bua' ? 1.28 : 1; this.gK = gK; P.gR.copy(hR);
    const W = this.W, two = W.off2 && !rk && !(gun && this.gunK > 0.02) ? clamp(v.gk ?? 1, 0, 1) * (1 - stowK) : 0; if (two > 0.01) { hL.x = lerp(hL.x, hR.x + wd.x * W.off2, two); hL.y = lerp(hL.y, hR.y + wd.y * W.off2, two); hL.z = lerp(hL.z, hR.z + wd.z * W.off2 - 1, two); eL.set(lerp(eL.x, P.shL.x - 14, two), lerp(eL.y, P.shL.y - 34, two), lerp(eL.z, P.shL.z - 12, two)); }
    const lw = gK * Math.max(two, gun && gm !== 'pistol' ? this.gunK : gm === 'pistol' ? this.gunK * 0.0 : 0); this.lw = lw; P.gL.copy(hL);
    if (gK > 0.001) { this.toWrist(hR, eR, wd, we, gd.ax, gd.c, hsz, gK); if (lw > 0.001) this.toWrist(hL, eL, wd, we, gun ? [0, 1] : gd.ax, gun ? gd.cL : gd.c, hsz, lw); }
    ik(P.shR, hR, eR, P.elR); P.haR.copy(hR);
    ik(P.shL, hL, eL, P.elL); P.haL.copy(hL);
    // đá vòng: chân đá quét theo mặt phẳng nghiêng
    const lr = leg && f.st === 'atk' ? LEGROLL[m.id] || 0 : 0; this.lroll += (lr - this.lroll) * Math.min(1, dt * 20);
    if (this.lroll > 0.5) { const F = Math.abs(p[6]) > Math.abs(p[8]), kn = F ? P.knR : P.knL, an = F ? P.anR : P.anL, hp = F ? P.hpR : P.hpL, a = this.lroll * D2R * (F ? 1 : -1) * clamp((Math.abs(F ? p[6] : p[8]) - 25) / 45, 0, 1), c = Math.cos(a), s = Math.sin(a), az = an.x > 30 ? 0 : 1; for (const o of [kn, an]) { const y = o.y - hp.y - 14, z = (o.z - hp.z) * az; o.y = hp.y + 14 + y * c - z * s; o.z = hp.z + y * s * -0.6 + z * c; } }
    // né ngang: nghiêng người theo hướng lách, chân bắt chéo, nhún nhẹ
    let lz = 0, lh = 0; if (sidePose) { const u = clamp(f.sideT / 0.27, 0, 1), d = f.side * f.face; lz = d * Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.42; lh = Math.sin(Math.PI * u) * 9; const s = Math.sin(Math.PI * u) * 17 * d; P.anR.z += s * (d > 0 ? 1.5 : 0.3); P.anL.z += s * (d > 0 ? 0.3 : 1.5); P.knR.z += s; P.knL.z += s; P.hip.y -= 5 * Math.sin(Math.PI * u); }
    this.lat += (lz - this.lat) * Math.min(1, dt * 24);
    // ---- 4. ra thế giới ----
    let tgt = axYaw + (f.face < 0 ? Math.PI : 0); if (this.yaw === null) this.yaw = tgt; let dy = tgt - this.yaw; dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2)); if (Math.abs(dy) > 3 && f.face < 0) dy = -Math.abs(dy); this.yaw += dy * (1 - Math.exp(-dt * (atk ? 34 : 17)));
    const yaw = this.yaw + (v.tw != null && !rk ? -Math.PI * 2 * v.tw * (f.face > 0 ? 1 : -1) : 0), cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(this.lat), sl = Math.sin(this.lat), k = PX * sc, ox = rk ? 0 : ((v.lunge || 0) - (v.sv || 0) * 0.7);
    this.root.set(X, Y, Z); const mv = this.root.distanceTo(this.prev) > 1.2 || !this.init; const jx = this.root.x - this.prev.x, jy = this.root.y - this.prev.y, jz = this.root.z - this.prev.z; this.prev.copy(this.root); this.init = true;
    const toW = (o, off) => { const x = o.x + off, y = o.y + (off || off === 0 ? 0 : 0) + lh, y2 = y * cl - o.z * sl * 0, z2 = o.z + y * sl; o.set(X + (x * cy + z2 * sy) * k, Y + Math.max(0, y2) * k, Z + (-x * sy + z2 * cy) * k); };
    const dirW = (o) => { const x = o.x, y = o.y, z = o.z + y * sl; o.set(x * cy + z * sy, y, -x * sy + z * cy).normalize(); };
    for (const n in P) toW(P[n], ox); for (const o of [up, cf, cr, pf, pr, wd, we]) dirW(o);
    // ---- 5. xương ----
    const Qs = this.q, Ps = this.pos, thA = _c.copy(P.knR).add(P.knL).multiplyScalar(0.5).sub(P.hip).normalize(), pu = _d.copy(up).multiplyScalar(1.5).addScaledVector(thA, -0.55).normalize();
    Ps[0].copy(P.hip); basis(pu, pf, Qs[0]); basis(up, cf, Qs[2]); Qs[1].slerpQuaternions(Qs[0], Qs[2], 0.5); Ps[1].copy(P.hip).addScaledVector(pu, 13 * k); Ps[2].copy(P.hip).addScaledVector(up, 27 * k); this.chestQ.copy(Qs[2]);
    Ps[3].copy(P.neck).addScaledVector(up, -1 * k); _e.subVectors(P.head, P.neck).normalize(); const hf = this.hf || (this.hf = V()); hf.set(cy, 0, -sy).multiplyScalar(1 - rk).addScaledVector(cf, 0.35 + rk).normalize();
    { const lt = f.lt || null; let lp = 0, ly = 0; if (lt && !rk && !f.dead) { const dx = Math.abs(lt.x - f.x) + 60, dy2 = (f.y - lt.y) / (f.sc || 1); lp = clamp(Math.atan2(dy2, dx), -0.32, 0.42); ly = clamp(Math.atan2((lt.z || 0) - (f.z || 0), dx), -0.5, 0.5); } // nhìn theo đối thủ (cao thấp, lệch sâu)
      this.lp = (this.lp || 0) + (lp - (this.lp || 0)) * Math.min(1, dt * 6); this.ly = (this.ly || 0) + (ly - (this.ly || 0)) * Math.min(1, dt * 6);
      _e.addScaledVector(hf, -this.lp * 0.8).normalize(); _c.crossVectors(_e, hf); hf.addScaledVector(_c, -this.ly * (f.face > 0 ? 1 : -1) * 0.7).normalize(); }
    basis(_e, hf, Qs[4]); Qs[3].slerpQuaternions(Qs[2], Qs[4], 0.5); Ps[4].copy(P.neck).addScaledVector(_e, 3 * k);
    const limb = (i, a, b, c, hint) => { Ps[i].copy(a); basis(_c.subVectors(a, b), hint, Qs[i]); Ps[i + 1].copy(b); basis(_c.subVectors(b, c), hint, Qs[i + 1]); Ps[i + 2].copy(c); };
    const bend = (a, b, c, def) => { _d.addVectors(a, c).multiplyScalar(0.5).sub(b); const l = _d.length() / k; return _d.normalize().multiplyScalar(clamp(l / 6, 0, 1)).addScaledVector(def, 1 - clamp(l / 6, 0, 1) + 0.05); };
    limb(5, P.shR, P.elR, P.haR, bend(P.shR, P.elR, P.haR, cf)); limb(8, P.shL, P.elL, P.haL, bend(P.shL, P.elL, P.haL, cf));
    if (gm === 'shield' && this.gunK > 0.01) { _c.subVectors(P.elL, P.haL).normalize(); _e.copy(cf).multiplyScalar(-1).addScaledVector(up, -0.25); _d.crossVectors(_c, _e); if (_d.lengthSq() > 1e-4) { basis(_c, _d, _b4q); Qs[9].slerp(_b4q, this.gunK); } } // khiên: mặt ngoài cẳng tay (−z xương) quay về phía đối thủ
    limb(11, P.hpR, P.knR, P.anR, _d.copy(bend(P.hpR, P.knR, P.anR, pf)).multiplyScalar(-0.35).addScaledVector(pf, 1).addScaledVector(pr, 0.16)); limb(14, P.hpL, P.knL, P.anL, _d.copy(bend(P.hpL, P.knL, P.anL, pf)).multiplyScalar(-0.35).addScaledVector(pf, 1).addScaledVector(pr, -0.42));
    const foot3 = (i, an, sg, pitch) => { const g = clamp(1 - (an.y - 0.075 * sc) / 0.16, 0, 1) * (rk ? 0 : 1); _c.set(0, 1, 0); _e.copy(pf).setY(0); if (_e.lengthSq() < 0.01) _e.set(cy, 0, -sy); _e.normalize().addScaledVector(pr, sg * 0.22); basis(_c, _e, _q); Qs[i].copy(Qs[i - 1]).slerp(_q, g * 0.96); if (pitch) { _q.setFromAxisAngle(_z.set(0, 0, 1), -clamp(pitch, -60, 60) * D2R * 0.8); Qs[i].multiply(_q); } };
    foot3(13, P.anR, 0.6, !rk && v.fp ? v.fp[0] : 0); foot3(16, P.anL, -1.6, !rk && v.fp ? v.fp[1] : 0);
    this.dir.copy(wd); basis(wd, we, _q); Qs[7].copy(Qs[6]).slerp(_q, rk ? 0 : 0.9 * (1 - stowK)); if (two > 0.5) Qs[10].copy(Qs[9]).slerp(_q, 0.9); else if (gun && this.gunK > 0.3) { _c.copy(wd).multiplyScalar(-1).addScaledVector(we, 0.5); basis(_c, cr, _b4q); Qs[10].copy(Qs[9]).slerp(_b4q, 0.75 * this.gunK); } else Qs[10].copy(Qs[9]);
    // ---- 6. vải, tóc ----
    this.cloth(clamp(gdt > 0 ? gdt : dt * 0.12, 0, 0.034), k, mv ? [jx, jy, jz] : null, time);
    S1.setScalar(k); for (let i = 0; i < NB; i++) this.bones[i].matrixWorld.compose(Ps[i], Qs[i], S1);
    for (const c of this.chains) for (let i = 0; i < c.n; i++) { const b = c.b0 + i; _c.subVectors(c.P[i], c.P[i + 1]); basis(_c, c.hintW, _q); this.bones[b].matrixWorld.compose(c.P[i], _q, S1); }
    // ---- 7. vũ khí ----
    this.handW.copy(P.haR).addScaledVector(wd, 0); _c.copy(_y.subVectors(P.haR, P.elR).normalize()); this.handW.addScaledVector(_c, 4 * k); basis(wd, we, _q);
    if (this.gK > 0.001) { const gd = this.hd.grip, hsz = this.cls === 'bua' ? 1.28 : 1; // nắm tay quay theo cán; vũ khí đặt từ cổ tay thật (IK có thể với không tới) → luôn nằm trong lòng nắm
      this.handQ(P.haR, P.elR, wd, we, gd.ax, gd.c, hsz, _b4q); Qs[7].copy(Qs[6]).slerp(_b4q, this.gK); this.bones[7].matrixWorld.compose(Ps[7], Qs[7], S1);
      _a.set(GRIP.x * hsz * k, GRIP.y * hsz * k, 0).applyQuaternion(_b4q).add(P.haR).addScaledVector(we, -gd.c[0] * k).addScaledVector(wd, -gd.c[1] * k); this.handW.lerp(_a, this.gK);
      if (this.lw > 0.001) { const gun = this.W.kind === 'gun'; this.handQ(P.haL, P.elL, wd, we, gun ? [0, 1] : gd.ax, gun ? gd.cL : gd.c, hsz, _b4q); Qs[10].copy(Qs[9]).slerp(_b4q, this.lw); this.bones[10].matrixWorld.compose(Ps[10], Qs[10], S1); } }
    if (stowK > 0.001) { _a.copy(Ps[2]).addScaledVector(cf, -13 * k * this.K.bk).addScaledVector(cr, (W.off2 ? 24 : 14) * k).addScaledVector(up, 18 * k); _c.copy(up).multiplyScalar(-1).addScaledVector(cr, -0.75).normalize(); basis(_c, cf, _b4q); const e = stowK * stowK * (3 - 2 * stowK); this.handW.lerp(_a, e); _q.slerp(_b4q, e); this.dir.set(0, 1, 0).applyQuaternion(_q); }
    if (f.dead && rk > 0.6) { if (!this.dropW) this.dropW = { p: this.handW.clone(), q: _q.clone(), v: new T.Vector3((this.rand = Math.sin(time * 91)) * 0.8, 1.6, Math.cos(time * 57) * 0.8), w: 7, y0: 0, t: 0 }; const d = this.dropW, g = gdt || 0; d.t += g; d.v.y -= 12 * g; d.p.addScaledVector(d.v, g); if (d.p.y < 0.05) { d.p.y = 0.05; if (d.v.y < -1) this.clank = 1; d.v.y *= -0.25; d.v.x *= 0.5; d.v.z *= 0.5; d.w *= 0.3; } _c.set(0, 1, 0).applyQuaternion(d.q); _e.copy(_c).setY(0); if (_e.lengthSq() < 0.02) _e.set(1, 0, 0); basis(_e, _d.set(0, 0, 1), _q); d.q.slerp(_q, 1 - Math.exp(-g * (d.p.y < 0.3 ? 14 : 4))); this.handW.copy(d.p); _q.copy(d.q); } else if (!f.dead) this.dropW = null;
    S1.setScalar(k); this.wpn.matrix.compose(this.handW, _q, S1); this.wpnInk.matrix.copy(this.wpn.matrix); this.wpn.matrixWorldNeedsUpdate = this.wpnInk.matrixWorldNeedsUpdate = true;
    if (W.off) { W.off.matrix.compose(P.haL, Qs[10], S1); W.off.matrixWorldNeedsUpdate = true; W.off.visible = !rk && !(f.vanish || f.gone); }
    for (const [bi, o] of this.att) { o.matrix.copy(this.bones[bi].matrixWorld); o.matrixWorldNeedsUpdate = true; }
    _c.set(0, 1, 0).applyQuaternion(_q); this.tip.copy(this.handW).addScaledVector(_c, W.tip * k); this.base.copy(this.handW).addScaledVector(_c, W.base * k);
    this.flash = Math.max(0, this.flash - dt * 7); const rg = f.fx.rage > 0 ? 0.16 + 0.07 * Math.sin(time * 9) : 0, sh = f.fx.shield ? 0.1 : 0, u = this.mat.u; u.uFlash.value.copy(this.fl).multiplyScalar(this.flash); if (this.flash < 0.05) u.uFlash.value.set(rg * 1.4, rg * 0.25 + sh, sh * 0.8); this.wmat.u.uFlash.value.copy(u.uFlash.value).multiplyScalar(0.6);
    this.wmat.u.uGlow.value = 1 + (f.chg || 0) * 3; const as = this.stage.aspect; this.imat.u.uAsp.value = this.wimat.u.uAsp.value = as; const vs = !(f.vanish || f.gone) && !this.hide; this.mesh.visible = this.wpn.visible = vs; this.ink.visible = this.wpnInk.visible = vs && this.look.toon; for (const [, o] of this.att) o.visible = vs;
  }
  // điểm cầm h (trên vũ khí) → cổ tay: tâm nắm F = h + c (khung vũ khí), trục cán a; tay hướng về khuỷu (e) → cổ tay = F − a·gx − y·gy
  toWrist(h, e, wd, we, ax, c, hs, k) { const a = _x.set(we.x * ax[0] + wd.x * ax[1], we.y * ax[0] + wd.y * ax[1], we.z * ax[0] + wd.z * ax[1]).normalize(), F = _z.set(h.x + we.x * c[0] + wd.x * c[1], h.y + we.y * c[0] + wd.y * c[1], h.z + we.z * c[0] + wd.z * c[1]);
    const u = _y.subVectors(e, F); u.addScaledVector(a, -u.dot(a)); if (u.lengthSq() < 1e-4) u.copy(we).multiplyScalar(-1).addScaledVector(a, -a.dot(we) * -1); u.normalize();
    h.x = lerp(h.x, F.x - a.x * GRIP.x * hs - u.x * GRIP.y * hs, k); h.y = lerp(h.y, F.y - a.y * GRIP.x * hs - u.y * GRIP.y * hs, k); h.z = lerp(h.z, F.z - a.z * GRIP.x * hs - u.z * GRIP.y * hs, k); }
  // hướng xương bàn tay (thế giới): +x theo trục cán, +y về phía khuỷu
  handQ(wr, el, wd, we, ax, c, hs, out) { const a = _x.set(we.x * ax[0] + wd.x * ax[1], we.y * ax[0] + wd.y * ax[1], we.z * ax[0] + wd.z * ax[1]).normalize(), u = _y.subVectors(el, wr); u.addScaledVector(a, -u.dot(a)); if (u.lengthSq() < 1e-10) u.copy(we).multiplyScalar(-1); u.normalize();
    _z.crossVectors(a, u); _m.makeBasis(a, u, _z); void c; void hs; return out.setFromRotationMatrix(_m); }
  // tư thế cầm theo kiểu (hệ toạ độ nhân vật, px: x trước, y lên, z phải) – trộn mượt với tư thế 2D bằng gunK
  hold3(gm, Hd, f, v, P, hR, hL, eR, eL, wd, we, up, cf, cr, rk, dt) {
    const st = f.st, ok = !rk && !f.dead && (st === 'idle' || st === 'run' || st === 'shoot' || st === 'air' || st === 'block' || (st === 'chan' && gm !== 'shield') || (gm === 'shield' && st !== 'down' && st !== 'getup' && st !== 'hit'));
    const tg = ok ? 1 : 0; this.gunK += (tg - this.gunK) * Math.min(1, dt * (tg ? 9 : 16)); const g = this.gunK; if (g < 0.002) return;
    const sm = (u) => u * u * (3 - 2 * u), G = sm(clamp(g, 0, 1)), shoot = st === 'shoot' || (f.fireCd > 0 && st !== 'run');
    if (gm === 'shield') { // khiên: cẳng tay trái chắn ngang trước ngực, giơ cao khi đỡ, kéo về khi chém
      const bl = st === 'block' ? 1 : 0, at = st === 'atk' ? 1 : 0, x = 13 + bl * 6 - at * 5, y = P.shL.y - 22 + bl * 12, z = -4 - at * 4;
      hL.x = lerp(hL.x, P.shL.x + x, G); hL.y = lerp(hL.y, y, G); hL.z = lerp(hL.z, P.shL.z + 6 + z, G); eL.set(lerp(eL.x, P.shL.x + 2, G), lerp(eL.y, P.shL.y - 24, G), lerp(eL.z, P.shL.z - 10, G)); return; }
    // hướng ngắm: 2D cho góc (wd), giới hạn ±35°; lúc không bắn hạ nòng (low ready) cho tự nhiên
    let pt = Math.atan2(wd.y, Math.max(0.2, wd.x)); pt = clamp(pt, -0.62, 0.62); const rdy = shoot ? 0 : st === 'run' ? 0.3 : 0.17; this.aimP += (lerp(pt, pt * 0.3 - rdy, rdy ? 1 : 0) - this.aimP) * Math.min(1, dt * 14);
    const ax = Math.cos(this.aimP), ay = Math.sin(this.aimP), nx = -ay, ny = ax; // A = hướng nòng, N = phía trên súng
    let Sx, Sy, Sz;
    if (gm === 'shoulder') { Sx = P.shR.x + 2; Sy = P.shR.y - 3.5; Sz = P.shR.z - 4; }
    else if (gm === 'tube') { Sx = P.shR.x - 2; Sy = P.shR.y + 7; Sz = P.shR.z - 2; }
    else if (gm === 'hip') { Sx = P.hip.x + 4; Sy = P.hip.y + 16; Sz = P.shR.z * 0.6 + 4; }
    else { const ext = shoot ? 1 : 0.55; Sx = P.shR.x + 10 + 24 * ext; Sy = P.shR.y - 10 + 4 * ext; Sz = P.shR.z * 0.35; } // súng ngắn: duỗi tay khi bắn, co về thế thủ
    let rx, ry, rz; if (gm === 'pistol') { rx = Sx; ry = Sy; rz = Sz; } else { const s0 = Hd.stock * (gm === 'tube' ? 0.42 : 0.92), dr = gm === 'tube' ? 7 : 4; rx = Sx + ax * s0 - nx * dr; ry = Sy + ay * s0 - ny * dr; rz = Sz; }
    hR.x = lerp(hR.x, rx, G); hR.y = lerp(hR.y, ry, G); hR.z = lerp(hR.z, rz, G);
    let o2 = gm === 'pistol' ? -3 : Hd.off2; if (gm !== 'pistol') { // tay đỡ trượt dọc ốp nòng cho tới chỗ với tới (như bản 2D lo/hi)
      const mr = 55, px0 = rx - nx * 3 - P.shL.x, py0 = ry - ny * 3 - P.shL.y, pz0 = rz - 2 - P.shL.z, b2 = px0 * ax + py0 * ay, c2 = px0 * px0 + py0 * py0 + pz0 * pz0 - mr * mr, dd = b2 * b2 - c2; if (dd > 0) o2 = Math.min(o2, -b2 + Math.sqrt(dd)); o2 = Math.max(o2, 6); }
    const lx = rx + ax * o2 - nx * (gm === 'pistol' ? 3.5 : -1), ly = ry + ay * o2 - ny * (gm === 'pistol' ? 3.5 : -1), lz = rz - (gm === 'pistol' ? 2.5 : 2);
    const lk = gm === 'pistol' ? G * (shoot ? 1 : 0.85) : G; hL.x = lerp(hL.x, lx, lk); hL.y = lerp(hL.y, ly, lk); hL.z = lerp(hL.z, lz, lk);
    // khuỷu: tay cò xuôi xuống và hơi mở ra ngoài, tay đỡ khép dưới nòng
    eR.set(lerp(eR.x, P.shR.x + (gm === 'pistol' ? 6 : -2), G), lerp(eR.y, P.shR.y - (gm === 'tube' ? 12 : 24), G), lerp(eR.z, P.shR.z + (gm === 'hip' ? 6 : 10), G));
    eL.set(lerp(eL.x, (P.shL.x + lx) * 0.5, lk), lerp(eL.y, Math.min(P.shL.y, ly) - 16, lk), lerp(eL.z, P.shL.z - 4, lk));
    wd.set(lerp(wd.x, ax, G), lerp(wd.y, ay, G), wd.z * (1 - G)).normalize(); we.set(-wd.y, wd.x, 0).normalize(); void up; void cf; void cr;
  }
  cloth(dt, k, jump, time) {
    const Ps = this.pos, Qs = this.q, P = this.P, h = dt, g = -9.8 * 1.5 * h * h, legs = this.legs || (this.legs = [[P.hpR, P.knR, 9.5], [P.knR, P.anR, 7.6], [P.hpL, P.knL, 9.5], [P.knL, P.anL, 7.6]]), wind = this.stage.wind; const f = this.f; void f;
    for (const c of this.chains) { const Q = Qs[c.bone], B0 = Ps[c.bone], n = c.n, L = c.len * k, hw = c.hintW || (c.hintW = V()), dw = c.dirW || (c.dirW = V()); hw.copy(c.hintL).applyQuaternion(Q); dw.copy(c.dirL).applyQuaternion(Q); const a = c.P[0].copy(c.atL).multiplyScalar(k).applyQuaternion(Q).add(B0);
      if (!c.init) { c.init = true; for (let i = 1; i <= n; i++) { c.P[i].copy(a).addScaledVector(dw, L * i); c.Q[i].copy(c.P[i]); } }
      if (jump) for (let i = 1; i <= n; i++) { c.P[i].x += jump[0]; c.P[i].y += jump[1]; c.P[i].z += jump[2]; c.Q[i].x += jump[0]; c.Q[i].y += jump[1]; c.Q[i].z += jump[2]; }
      if (h <= 0) continue; const dmp = Math.pow(c.damp, h * 60), stf = 1 - Math.pow(1 - c.stiff, h * 60);
      for (let i = 1; i <= n; i++) { const p = c.P[i], q = c.Q[i], vx = clamp((p.x - q.x) * dmp, -0.22, 0.22), vy = clamp((p.y - q.y) * dmp, -0.22, 0.22), vz = clamp((p.z - q.z) * dmp, -0.22, 0.22), wv = c.kind === 'skirt' ? 0.25 : 1, wt = time * 3.1 + i * 0.7 + c.b0; q.copy(p); p.x += vx + (wind.x + Math.sin(wt) * 0.7) * wv * h * h * 3.2; p.y += vy + g * (c.kind === 'skirt' ? 1 : 0.62); p.z += vz + (wind.z + Math.cos(wt * 0.8) * 0.7) * wv * h * h * 3.2;
        const o = c.P[i - 1]; p.x += (o.x + dw.x * L - p.x) * stf; p.y += (o.y + dw.y * L - p.y) * stf; p.z += (o.z + dw.z * L - p.z) * stf; } }
    // giữ dáng vạt áo: các dây cạnh nhau không dạt quá xa / chập vào nhau
    for (let it = 0; it < 2; it++) { for (let i = 0; i < SKC; i++) { const a = this.chains[i], b = this.chains[(i + 1) % SKC]; for (let j = 1; j <= a.n; j++) { const p = a.P[j], q = b.P[j], r = a.rest || (a.rest = Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2])), R0 = (r + j * 3.4) * k; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz) || 1e-4, lo = R0 * 0.55, hi = R0 * 1.35, e = d < lo ? d - lo : d > hi ? d - hi : 0; if (e) { const s = e / d * 0.4; p.x += dx * s; p.y += dy * s; p.z += dz * s; q.x -= dx * s; q.y -= dy * s; q.z -= dz * s; } } }
      for (const c of this.chains) { const L = c.len * k; for (let i = 1; i <= c.n; i++) { const p = c.P[i], o = c.P[i - 1];
        if (c.legs) for (const [A, B1, r] of legs) { const abx = B1.x - A.x, aby = B1.y - A.y, abz = B1.z - A.z, t = clamp(((p.x - A.x) * abx + (p.y - A.y) * aby + (p.z - A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1), 0, 1), dx = p.x - A.x - abx * t, dy = p.y - A.y - aby * t, dz = p.z - A.z - abz * t, d = Math.hypot(dx, dy, dz) || 1e-4, m = (r * this.K.bk + c.rad) * k; if (d < m) { let ux = dx / d, uy = dy / d, uz = dz / d; if (c.kind === 'skirt') { ux = ux * 0.5 + c.hintW.x * 0.8; uy = uy * 0.5 + c.hintW.y * 0.8; uz = uz * 0.5 + c.hintW.z * 0.8; } const s = m - d; p.x += ux * s; p.y += uy * s; p.z += uz * s; } }
        if (c.torso) { const A = P.hip, B1 = P.neck, abx = B1.x - A.x, aby = B1.y - A.y, abz = B1.z - A.z, t = clamp(((p.x - A.x) * abx + (p.y - A.y) * aby + (p.z - A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1), 0, 1), dx = p.x - A.x - abx * t, dy = p.y - A.y - aby * t, dz = p.z - A.z - abz * t, d = Math.hypot(dx, dy, dz) || 1e-4, m = (14.5 * this.K.bk) * k; if (d < m) { const s = (m - d) / d; p.x += dx * s; p.y += dy * s; p.z += dz * s; } }
        if (p.y < 0.02) p.y = 0.02; const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, d = Math.hypot(dx, dy, dz) || 1e-4, s = L / d; p.x = o.x + dx * s; p.y = o.y + dy * s; p.z = o.z + dz * s; } } }
  }
  dispose() { const s = this.stage.scene; s.remove(this.mesh, this.ink, this.wpn, this.wpnInk); if (this.W.off) s.remove(this.W.off); for (const [, o] of this.att) s.remove(o); this.att.length = 0; if (this.dress && this.dress.dispose) this.dress.dispose(); this.skel.dispose(); this.dropW0(); for (const m of [this.mat, this.wmat, this.imat, this.wimat]) m.dispose(); }
}
void B;
