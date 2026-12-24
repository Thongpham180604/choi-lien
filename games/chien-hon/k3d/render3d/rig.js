// Khung xương 3D. Lấy tư thế 13 góc khớp của bản 2D (stepPose) làm gốc nhịp và tầm đòn, rồi dựng thành người thật trong không gian:
// vai và hông xoay riêng, tay giải IK hai khúc, đường đao nghiêng theo từng đòn, vải và tóc mô phỏng bằng dây Verlet.
import * as T from '../vendor/three.min.js';
import { solve, J } from '../../pose.js';
import { stepPose, visOf } from '../../paint.js';
import { ragWanted, ragStart, ragStep, ragLocal } from '../../rag.js';
import { buildBody, B, NB, SKC, REST, GRIP } from './body.js';
import { buildWeapon, arrowGeo } from './weapons.js';
import { surface, outline } from './looks.js';
import { boxPre, boxHands, boxBody, throwPre, throwHands } from './act3.js';
import { Rope } from './rope3.js';
import { lookKey3 } from './look3.js';

export const PX = 0.01;
const D2R = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u;
const V = () => new T.Vector3();
// góc nghiêng của mặt phẳng vung (độ quanh trục trước–sau): 0 = chém dọc, 90 = quét ngang
const ROLL = { slash: 38, slash2: -42, slash3: 24, lowSlash: 62, sweep: 80, spin: 80, backFist: 60, slashUp: -18, slashDown: 14, airSlash: 26, uppercut: -14, iai: 70, lash: 20, reap: 70 };
const WROLL = { uppercut: -62, slashUp: -48 }; // mặt phẳng lấy đà của đòn hất lên (vũ khí dưới thấp lệch sang bên tay cầm)
const KICKTW = { fKick: 0.5, rhKick: 0.8, heelFin: 0.7, pushKick: 0.18, midKick: 0.6, lowKick: 0.45, riseKick: 0.3 }; let KTS = 1; // vặn hông khi đá (rad)
const LEGROLL = { rhKick: 58, spinKick: 62, lowKick: 34, midKick: 40, axeKick: 6 };
// vũ khí một lưỡi (mép +x của khung vũ khí): kiếm cong, dao phay, mã tấu, rìu, kích, đại đao – lưỡi phải đi trước đường chém
const EDGE1 = /^(jp|tanto|willow|odm|sabre|scim|kukri|cleaver|machete|dao|falchion|butterfly|giant|scale|yoru|axe|battleaxe|tomahawk|halberd|glaive|guandao|naginata|bisento|pick)$/;
// nhịp trượt tay: lấy đà → A, vung → I (chạm), giữ tới hết theo đà, thu đòn về 0 (+ nhô 'back' giữa lúc thu)
const prof3 = (t, ts, a0, rec, du, A, I, back) => t < ts ? A * E3(t / Math.max(0.01, ts)) : t < a0 ? A + (I - A) * E3((t - ts) / Math.max(0.01, a0 - ts) * 1.25) : t < rec ? I : I * (1 - E3((t - rec) / Math.max(0.01, du - rec))) + back * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - rec) / Math.max(0.01, du - rec))));
const E3 = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); };
const REST_P = [[0, REST.hip, 0], [0, 98, 0], [0, 112, 0], [-1, 137, 0], [0, 141, 0]];
const _m = new T.Matrix4(), _q = new T.Quaternion(), _b4q = new T.Quaternion(), _x = V(), _y = V(), _z = V(), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), S1 = V();
const basis = (up, fwd, out) => { _y.copy(up).normalize(); _x.copy(fwd).addScaledVector(_y, -_y.dot(fwd)); if (_x.lengthSq() < 1e-6) { _x.set(1, 0, 0).addScaledVector(_y, -_y.x); if (_x.lengthSq() < 1e-6) _x.set(0, 0, 1); } _x.normalize(); _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); return out.setFromRotationMatrix(_m); };

const shapes = new Map();
// mọi Rig đang sống (ngắm súng/cung vào đối thủ gần nhất phía trước như logic b.aimEnemy, khi chưa khoá mục tiêu)
const LIVE = new Set(), BYF = new WeakMap();
// look (đợt 40): thân theo ngoại hình (màu, tóc, râu, dấu mặt, vóc). Thân có look giữ tối đa ~24 bản; bản cũ không còn Rig nào dùng (ref 0) thì giải phóng lưới
export function shapeOf(cls, side, cap, lod = 0, look = null) { const lk = lookKey3(look), k = cls + side + (cap ? 'c' : '') + (lod ? 'L' : '') + (lk ? '|' + lk : ''); let s = shapes.get(k);
  if (!s) { shapes.set(k, s = buildBody(cls, side, { cap, lod, look: lk ? look : null })); s.key = k; s.ref = 0; s.lk = lk; trimShapes(); } else if (lk) { shapes.delete(k); shapes.set(k, s); } return s; }
function trimShapes() { if (shapes.size <= 24) return; for (const [k, s] of shapes) { if (shapes.size <= 24) break; if (s.lk && s.ref <= 0) { shapes.delete(k); s.dead = 1; s.geo.dispose(); } } }
const shapeRel = (S) => { S.ref--; if (S.ref <= 0 && S.lk && !shapes.has(S.key) && !S.dead) { S.dead = 1; S.geo.dispose(); } };

export class Rig {
  // o.vis: Map trạng thái hình của bản 2D (dùng chung để giật người khi trúng đòn, chân dung HUD…) · o.weapon(w, side) → Object3D của arm (không có → kiếm/thương/búa của bộ kit)
  constructor(stage, f, cls, side, o = {}) {
    this.stage = stage; this.f = f; this.cls = cls; this.side = side; this.o = o; this.cap = !!o.cap; this.lod = o.lod ?? (stage.qid === 'thap' ? 1 : 0); const S = this.S = shapeOf(cls, side, this.cap, this.lod, f.look), W = this.W = this.mkW(f.w); S.ref++; this.lk = S.lk || ''; this.K = S.K; this.visM = o.vis || new Map(); this.v = visOf(this.visM, f); this.att = [];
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
    this.mdir = new T.Vector3(1, 0, 0); this.aimY = 0; this.rcl = 0; this.lastCd = 0; this.bw = { st: 'draw', k: 0.6, t: 0, hk: 0, n: 0 }; this.sp = { p: 0, pv: 0, r: 0, rv: 0, h: 0, hv: 0, tw: 0, twv: 0 }; this.hitN = f.hitN || 0; this.pst = f.st; this.bl = null; this.eR = this.hd.eK ? Math.PI : 0; this.aR = this.aL = 0; LIVE.add(this); BYF.set(f, this);
  }
  // vũ khí: hình của arm (Object3D, userData.tip/base/twoHand/off2) hoặc lưới của bộ kit (W.geo)
  // kiểu cầm theo họ vũ khí: súng trường áp báng vào hõm vai, súng máy/phun lửa ôm ngang hông, ống phóng vác vai, súng ngắn hai tay, cung (tay kia kéo dây), khiên trên cẳng tay
  holdOf(W, w) { const d = (w && w.draw) || {}, sh = (W.spec && W.spec.shape) || '', k = W.kind, L = d.len || 40; let mode = null;
    if (k === 'gun') { if (/^(mini|flame|drum)$/.test(sh)) mode = 'hip'; else if (/^(tube|cannon)$/.test(sh)) mode = 'tube'; else if (/^(pistol|revolver|derringer)$/.test(sh) || (sh === 'sci' && L < 40) || (!W.off2 && L < 40)) mode = W.off ? 'duals' : 'pistol'; else mode = 'shoulder'; }
    else if (k === 'bow') mode = 'bow'; else if (k === 'shield' || (W.off && W.off.kind === 'shield')) mode = 'shield';
    let stock = 0; if (W.geo && (mode === 'shoulder' || mode === 'tube' || mode === 'hip')) { if (!W.geo.boundingBox) W.geo.computeBoundingBox(); stock = clamp(-W.geo.boundingBox.min.y, 4, 46); }
    // tay nắm: trục cán (ax) và tâm nắm (c) trong khung vũ khí (x = lưỡi/nóc súng, y = mũi) · cL: tâm nắm tay trái (đỡ nòng / tay sau)
    const grip = W.hands ? null : k === 'gun' ? { ax: [0.96, 0.28], c: [-3, -1.3], cL: [-1.6, 0] } : k === 'bow' ? { ax: [1, 0], c: [0, 0], cL: [0, 0] } : { ax: [0, 1], c: [0, -1], cL: [0, 0] };
    // eK: 1 = một lưỡi (lật lưỡi theo chiều chém) · sf: kiểu trượt tay trên cán (h nặng / p cán dài / s gậy cầm giữa)
    const eK = !mode && W.spec && EDGE1.test(W.spec.shape || '') ? 1 : 0, g = w && w.g, sf = mode || !W.off2 ? '' : g === 'heavy' ? 'h' : g === 'pole' && d.t === 'pole' ? (d.both && !d.tip ? 's' : 'p') : '';
    return { mode, stock, grip, eK, sf, off2: mode === 'pistol' ? 0 : W.off2 || (mode === 'bow' ? -38 : mode ? 20 : 0) }; }
  mkW(w) { const ext = this.o && this.o.weapon ? this.o.weapon(w, this.side) : null; if (!ext) return { ...buildWeapon(w, this.side, this.o && this.o.wopts ? this.o.wopts(this.f, w) : undefined) }; // bản sao nông: mkWpn gán W.off = khối riêng của Rig – không được ghi vào bản ghi dùng chung trong cache (trước đây 2 người cùng khiên dùng chung 1 khối → khiên biến mất) const u = ext.userData || {}, tp = u.tip ? u.tip.y : u.len || 80, bs = u.base ? u.base.y : Math.min(14, tp * 0.2);
    return { obj: ext, tip: tp, base: bs, off2: u.twoHand ? u.off2 || 22 : 0, back: u.back || 0, kind: u.kind || 'blade', off: u.offhand || null, tris: 0 }; }
  mkWpn(W) { const ink = this.stage.look && this.stage.look.toon;
    if (W.obj) { this.wpn = W.obj; this.wpnInk = new T.Object3D(); W.obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } }); if (W.off) { W.off.matrixAutoUpdate = false; this.stage.scene.add(W.off); } }
    else { const g0 = W.rope ? W.rope.geoH : W.str && W.geoN ? W.geoN : W.geo; this.wpn = new T.Mesh(g0, undefined); if (W.rope) this.rope = new Rope(this.stage, W.rope, undefined, undefined); /* roi/xích/côn: phần dây là dây động (rope3) */ this.wpnInk = new T.Mesh(g0, undefined); if (W.str && W.geoN) this.mkBow(W); this.wpn.castShadow = true; this.wpnInk.renderOrder = -1;
      // tay trái (khiên, kiếm đôi, súng thứ hai) của bộ arm: bản ghi { geo, mat4 } trong hệ xương bàn tay trái → dựng thành khối riêng (trước đây bị bỏ sót → Rig.update lỗi mỗi khung)
      if (W.off && W.off.geo && !W.off.isObject3D && !W.off.hand) { const g = new T.Group(), m = new T.Mesh(W.off.geo, undefined), mi = new T.Mesh(W.off.geo, undefined); for (const o of [m, mi]) { o.matrixAutoUpdate = false; o.matrix.copy(W.off.mat4); o.frustumCulled = false; } m.castShadow = true; mi.renderOrder = -1; g.add(m, mi); g.userData = { kind: W.off.kind, mesh: m, ink: mi }; this.offRec = W.off; W.off = g; }
      else if (W.off && !W.off.isObject3D) W.off = null;
      if (W.off) { W.off.matrixAutoUpdate = false; this.stage.scene.add(W.off); } }
    this.wpn.matrixAutoUpdate = this.wpnInk.matrixAutoUpdate = false; this.wpn.frustumCulled = this.wpnInk.frustumCulled = false; void ink; }
  // cung: dây động (2 đoạn từ hai đầu cánh tới khấc, cong về tay kéo) + mũi tên đặt sẵn trên dây – con của khối vũ khí (toạ độ px của vũ khí)
  mkBow(W) { const s = W.str, g = new T.BufferGeometry(), pos = new Float32Array(16 * 3), idx = []; for (let sg = 0; sg < 2; sg++) for (let k = 0; k < 4; k++) { const a = sg * 8 + k, b = sg * 8 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); const mt = new T.MeshBasicMaterial({ color: new T.Color(...s.c).multiplyScalar(s.glow ? 1.6 : 0.85) }), str = new T.Mesh(g, mt); str.matrixAutoUpdate = false; str.frustumCulled = false; this.wpn.add(str);
    const ar = new T.Mesh(this.lod ? undefined : arrowGeo(66, W.glowC || null), undefined); /* LOD (Thấp / đám đông): không vẽ mũi tên đặt sẵn (bớt một lượt vẽ) */ ar.matrixAutoUpdate = false; ar.frustumCulled = false; ar.castShadow = true; this.wpn.add(ar); this.bstr = { g, pos, mt, str, ar, s, N: new T.Vector3(...s.rest) }; this.setStr(this.bstr.N); }
  // đặt khấc dây tại N (px, khung vũ khí): hai lăng trụ mảnh a→N→b
  setStr(N) { const B = this.bstr, P = B.pos, s = B.s, r = 0.3; let o = 0; for (const [a, b] of [[s.a, N], [N, s.b]]) { const ax = Array.isArray(a) ? a[0] : a.x, ay = Array.isArray(a) ? a[1] : a.y, az = Array.isArray(a) ? a[2] : a.z, bx = Array.isArray(b) ? b[0] : b.x, by = Array.isArray(b) ? b[1] : b.y, bz = Array.isArray(b) ? b[2] : b.z;
      let dx = bx - ax, dy = by - ay; const l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l; for (let e = 0; e < 2; e++) { const x = e ? bx : ax, y = e ? by : ay, z = e ? bz : az; for (let k = 0; k < 4; k++) { const c = [1, 0, -1, 0][k] * r, w = [0, 1, 0, -1][k] * r; P[o++] = x - dy * c; P[o++] = y + dx * c; P[o++] = z + w; } } }
    B.g.attributes.position.needsUpdate = true; B.g.computeBoundingSphere(); }
  // đổi vũ khí giữa trận (nhặt vũ khí, đổi đồ ở phòng tập): dựng lại riêng phần vũ khí
  setWeapon(w) { const s = this.stage.scene; this.offRec = null; this.dropBow(); if (this.rope) { this.rope.dispose(); this.rope = null; } s.remove(this.wpn, this.wpnInk); if (this.W.off) s.remove(this.W.off); this.dropW0(); this.W = this.mkW(w); this.wid = w.id; this.mkWpn(this.W); this.hd = this.holdOf(this.W, w); this.eR = this.hd.eK ? Math.PI : 0; this.aR = this.aL = 0; s.add(this.wpn, this.wpnInk); this.setLook(this.look || this.stage.look); }
  dropBow() { const B = this.bstr; if (!B) return; B.g.dispose(); B.mt.dispose(); this.bstr = null; }
  dropW0() { const W = this.W; if (W.geo && !W.cached && !W.spec) W.geo.dispose(); else if (W.obj && W.obj.userData.dispose) W.obj.userData.dispose(); }
  // gắn một khối vào xương (giáp, mũ, áo choàng của arm): mỗi khung chép ma trận xương sang khối
  attach(bone, obj) { obj.matrixAutoUpdate = false; obj.frustumCulled = false; this.stage.scene.add(obj); this.att.push([bone, obj]); return obj; }
  // dùng lại khung xương cho võ sĩ khác (bể rig): giữ lưới, đặt lại trạng thái động
  retarget(f) { BYF.set(f, this); this.hitN = f.hitN || 0; this.pst = f.st; this.bl = null; for (const k in this.sp) this.sp[k] = 0; if (this.locks) for (const L of this.locks) { L.on = false; L.st = null; L.w = 0; } this.f = f; this.lastCd = f.fireCd || 0; this.rcl = 0; this.v = visOf(this.visM, f); this.yaw = null; this.init = false; this.dropW = null; this.flash = 0; this.roll = this.lroll = this.lat = this.open = 0; this.fs = undefined; for (const c of this.chains) c.init = false; if (this.rope) this.rope.reset(); if ((f.w && f.w.id) !== this.wid) this.setWeapon(f.w); this.show(true); }
  show(on) { this.hide = !on; for (const m of [this.mesh, this.ink, this.wpn, this.wpnInk]) m.visible = on && (m !== this.ink || this.look.toon); for (const [, o] of this.att) o.visible = on; if (this.W.off) this.W.off.visible = on; if (this.rope) this.rope.show(on, this.look && this.look.toon); }
  setLook(look) {
    for (const m of [this.mat, this.wmat, this.imat, this.wimat]) if (m) m.dispose(); this.look = look; this.mat = surface(look, { fab: 1, eng: 1 }); this.wmat = surface(look, { rim: 0.6, eng: 1 }); this.mesh.material = this.mat; if (!this.W.obj) this.wpn.material = this.wmat; const ou = this.W.off && this.W.off.userData; if (ou && ou.mesh) ou.mesh.material = this.wmat;
    this.ink.visible = this.wpnInk.visible = look.toon; this.imat = outline(3.1); this.wimat = outline(2.3); this.ink.material = this.imat; if (!this.W.obj) this.wpnInk.material = this.wimat; if (ou && ou.ink) { ou.ink.material = this.wimat; ou.ink.visible = look.toon; } if (this.bstr) this.bstr.ar.material = this.wmat; if (this.rope) this.rope.setMat(this.wmat, this.wimat, look.toon);
  }
  hurt(k, c) { this.flash = Math.max(this.flash, k); if (c) this.fl.set(...c); else this.fl.set(1, 0.95, 0.88); }
  // ---- mỗi khung hình ----  pos: vị trí thế giới (đơn vị Three), axYaw: hướng trục đấu, dt: thời gian thật, gdt: thời gian trận (0 lúc khựng hình)
  update(X, Y, Z, axYaw, dt, gdt, time) {
    const f = this.f, v = this.v, P = this.P, K = this.K, sc = f.sc * K.sc, rag0 = v.rag; this._X = X; this._Y = Y; this._Z = Z; this._k = PX * sc;
    // phát bắn mới (súng, cung, nỏ): fireCd nhảy lên → giật súng / buông dây
    { const cd = f.fireCd || 0; if (cd > this.lastCd + 0.02 && !f.dead) { this.rcl = 1; if (this.hd && this.hd.mode === 'bow') { const b = this.bw; b.hk = b.k; b.st = 'rel'; b.t = 0; } } this.lastCd = cd; this.rcl *= Math.exp(-dt * 13); }
    const st0 = f.st; let sidePose = f.side && f.st === 'dodge'; if (sidePose) f.st = 'idle'; stepPose(f, v, dt); f.st = st0;
    if (ragWanted(f)) { if (!v.rag || v.rag.blend > 0) ragStart(f, v, 1); this.thud = ragStep(f, v, gdt || dt * 0.02, 1e5); } else { this.thud = 0; if (v.rag) { v.rag.blend += dt / 0.3; ragStep(f, v, dt, 1e5); if (v.rag.blend >= 1) v.rag = null; } } void rag0;
    const p = this.p, dp = v.dp || v.p; p.set(dp.subarray ? dp.subarray(0, 13) : dp); boxBody(this, f, v, p);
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
    this.upper(f, v, P, rk, dt, sc);
    // ---- 2. thân: hướng cột sống, xoay vai / hông ----
    const U = _a.subVectors(P.neck, P.hip).normalize(), up = this.up || (this.up = V()); up.copy(U);
    const m = f.mv, leg = m && m.leg, atk = f.st === 'atk' && m && !m.nohit, fc = this.fs === undefined ? (this.fs = f.face) : (this.fs += (f.face - this.fs) * Math.min(1, dt * 12));
    const open = (f.st === 'dead' || rk > 0.5 ? 0.12 : f.st === 'run' ? 0.12 : atk ? 0.2 : 0.42), tw = Math.sin(v.twist || 0); this.open += (open - this.open) * Math.min(1, dt * 10);
    // xoay thân 3D theo nhịp đòn: lấy đà (vai phải lùi) → vặn hông vai vào đòn → theo đà rồi thả lỏng; nặng tay (búa) vặn nhiều hơn
    let t3 = 0; if (atk && !leg && !rk) { const a0 = Math.max(0.04, m.a0 || 0.1), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.1), du = Math.max(a1 + 0.05, m.dur || a1 + 0.2), u = f.t, E = (q) => q * q * (3 - 2 * q), A = this.cls === 'bua' ? 0.34 : 0.24, Fw = this.cls === 'bua' ? 0.42 : 0.32;
      t3 = u < a0 ? -A * E(clamp(u / a0, 0, 1)) : u < a1 ? lerp(-A, Fw, E(clamp((u - a0) / (a1 - a0), 0, 1))) : Fw * (1 - E(clamp((u - a1) / (du - a1), 0, 1))); if (m.pose === 'thrust' || m.pose === 'punch' || m.pose === 'punch2') t3 *= 0.7; }
    const bxK = boxPre(this, f, v, m, atk && !leg && !rk, dt); if (bxK) t3 = 0; const thw = rk ? 0 : throwPre(this, f, dt); // ném: vặn thân theo nhịp ném // quyền: vặn hông/vai theo tay ra đòn (act3)
    this.tw3 = (this.tw3 || 0) + (t3 - (this.tw3 || 0)) * Math.min(1, dt * 30);
    // đá: hông lật vào đòn (chân trụ xoay gót về phía đích) – nạp gối → hông xoay tới đỉnh lúc chạm → thu chân hông trả về
    let kt = 0; if (atk && leg && !rk) { const a0 = Math.max(0.04, m.a0 || 0.1), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.1), du = Math.max(a1 + 0.05, m.dur || a1 + 0.2), u = f.t, E = (q) => q * q * (3 - 2 * q), K = (KICKTW[m.id] || 0) * KTS;
      kt = u < a0 ? K * 0.55 * E(clamp(u / a0, 0, 1)) : u < a1 ? lerp(K * 0.55, K, E(clamp((u - a0) / (a1 - a0), 0, 1))) : K * (1 - E(clamp((u - a1) / (du - a1), 0, 1))); }
    this.ktw = (this.ktw || 0) + (kt - (this.ktw || 0)) * Math.min(1, dt * 24);
    // nghỉ: dồn trọng tâm qua lại thật chậm, vai nhô theo nhịp thở
    const idl = f.st === 'idle' && f.ground && !rk ? 1 : 0; this.idl = (this.idl || 0) + (idl - (this.idl || 0)) * Math.min(1, dt * 4); this.wsT = (this.wsT || this.side * 3) + dt * 0.85; const wsh = Math.sin(this.wsT) * this.idl;
    const bowK = this.hd && this.hd.mode === 'bow' ? this.gunK : 0; // cung: vai cầm cung chĩa về đích, ngực mở ngang
    const psi = this.sp.tw + bowK * (0.62 + this.open * fc) - this.open * fc + clamp(tw * 0.95, -1.05, 1.05) + (f.st === 'run' && f.ground ? Math.sin((P.anL.x - P.anR.x) * 0.018) * 0.28 : 0) + this.tw3 + this.bx.tw + thw + wsh * 0.05 + this.ktw * 0.45, psh = bowK * (0.22 + this.open * fc * 0.55) - this.open * fc * 0.55 + tw * 0.35 + this.tw3 * 0.45 + this.bx.tw * 0.6 + thw * 0.55 - wsh * 0.06 + this.ktw;
    P.hip.z += wsh * 1.6; P.hip.y -= Math.abs(wsh) * 0.4 * this.idl; P.neck.z += wsh * 0.5; P.head.z += wsh * 0.3;
    const fwd = this.fwd || (this.fwd = V()), rt = this.rt || (this.rt = V()); _b.set(0, 0, 1); rt.copy(_b).addScaledVector(up, -up.dot(_b)).normalize(); fwd.crossVectors(up, rt); // fwd ⟂ up trong mặt phẳng đòn
    const cf = this.cf || (this.cf = V()), cr = this.cr || (this.cr = V()); cr.copy(rt).multiplyScalar(Math.cos(psi)).addScaledVector(fwd, Math.sin(psi)); cf.copy(fwd).multiplyScalar(Math.cos(psi)).addScaledVector(rt, -Math.sin(psi));
    const pf = this.pf || (this.pf = V()), pr = this.pr || (this.pr = V()); pr.copy(rt).multiplyScalar(Math.cos(psh)).addScaledVector(fwd, Math.sin(psh)); pf.copy(fwd).multiplyScalar(Math.cos(psh)).addScaledVector(rt, -Math.sin(psh));
    P.hpR.copy(P.hip).addScaledVector(pr, REST.hipW); P.hpL.copy(P.hip).addScaledVector(pr, -REST.hipW);
    const swd = K.sw, sx = 0.4; const hR = _c.copy(P.haR), hL = _d.copy(P.haL), eR = _e.copy(P.elR), eL = _b.copy(P.elL), s2R = this.s2R || (this.s2R = V()), s2L = this.s2L || (this.s2L = V()); s2R.copy(P.shR); s2L.copy(P.shL); void sx;
    P.shR.copy(P.neck).addScaledVector(up, -5).addScaledVector(cr, swd).addScaledVector(cf, 1); P.shL.copy(P.neck).addScaledVector(up, -5).addScaledVector(cr, -swd).addScaledVector(cf, 1); if (calm) { const bq = (br * 0.5 + 0.5) * (0.6 + this.tire * 1.4); P.shR.addScaledVector(up, bq * 0.7); P.shL.addScaledVector(up, bq * 0.7); }
    // tay: chi dang ra trước thì khép về giữa, buông xuống thì ở bên hông
    const armZ = (h, s, sg) => { const r = clamp(Math.sqrt((h.x - s.x) * (h.x - s.x) + (Math.min(0, h.y - s.y) * 0.25) * (Math.min(0, h.y - s.y) * 0.25)) / 50, 0, 1); return sg * lerp(swd + 5, sg > 0 ? 5 : 9, r * r * (3 - 2 * r)); };
    hR.z = lerp(armZ(hR, s2R, 1), P.shR.z + 9, rk); hL.z = lerp(armZ(hL, s2L, -1), P.shL.z - 11, rk); eR.z = P.shR.z + (hR.z - P.shR.z) * 0.4 + 7; eL.z = P.shL.z + (hL.z - P.shL.z) * 0.4 - 7;
    // ---- 3. mặt phẳng vung: nghiêng tay + vũ khí quanh trục trước–sau đi qua ngực ----
    let rt0 = 0; if (atk && !leg) { rt0 = ROLL[m.id] ?? ROLL[m.pose] ?? 0; const a = m.a0, u = f.t; rt0 *= u < a * 0.5 ? clamp(u / (a * 0.5), 0, 1) : u > m.a1 ? clamp(1 - (u - m.a1) / Math.max(0.08, m.dur - m.a1), 0, 1) : 1; if (this.cls === 'bua') rt0 *= 0.85;
      // hất lên (kiri-age): lúc lấy đà vũ khí hạ thấp ra sau bên hông (waki-gamae) – mặt phẳng vung nghiêng sang bên, mũi lướt sát sàn chứ không cắm xuống
      const wr = WROLL[m.pose]; if (wr && this.hd && !this.hd.mode && u < a) { const ts = v.ts != null ? Math.min(v.ts, a * 0.8) : a * 0.5, k0 = u < ts ? E3(u / Math.max(0.02, ts * 0.6)) : 1 - E3((u - ts) / Math.max(0.02, a - ts)); rt0 = rt0 + (wr - rt0) * k0; } }
    this.roll += (rt0 - this.roll) * Math.min(1, dt * 26); const ro = this.roll * D2R * (1 - rk) * (f.face > 0 ? 1 : 1);
    const wa = rk > 0.4 ? Math.atan2(P.haR.x - P.elR.x, -(P.haR.y - P.elR.y)) + 0.3 : wa0 - spin; const wd = this.wd || (this.wd = V()), we = this.we || (this.we = V()); wd.set(Math.sin(wa), -Math.cos(wa), 0); we.set(Math.cos(wa), Math.sin(wa), 0);
    if (Math.abs(ro) > 0.005) { const cy = P.neck.y - 14, c = Math.cos(ro), s = Math.sin(ro); const rx = (o, piv, pz) => { const y = o.y - piv, z = o.z - pz; o.y = piv + y * c - z * s; o.z = pz + y * s + z * c; }; rx(hR, cy, 6); rx(eR, cy, 6); if (v.gk > 0.3) { rx(hL, cy, 6); rx(eL, cy, 6); } rx(wd, 0, 0); rx(we, 0, 0); }
    else if (!rk) { wd.z = (f.st === 'atk' ? 0 : -0.1); wd.normalize(); }
    if (!rk) boxHands(this, f, v, m, P, hR, hL, eR, eL, wd, we, sc);
    if (!rk && thw !== undefined) throwHands(this, f, P, hR, hL, eR, eL, wd);
    // đỡ (3D): cán dài / búa / đao hai tay đưa NGANG trước trán – đỡ bằng phần cán giữa hai tay; kiếm một tay chéo che đầu, mũi chúc sang trái, lưỡi hướng ra ngoài
    { const g = f.w && f.w.g, d = (f.w && f.w.draw) || {}, fam = !this.hd || this.hd.mode || rk || f.dead ? 0 : g === 'heavy' || d.t === 'pole' || d.t === 'bat' || (this.W.off2 && g === 'blade') ? 2 : g === 'blade' && d.t !== 'whip' && d.t !== 'fan' && !d.twin ? 1 : 0;
      this.blk = (this.blk || 0) + ((f.st === 'block' && fam ? 1 : 0) - (this.blk || 0)) * Math.min(1, dt * 16); const bk = this.blk * this.blk * (3 - 2 * this.blk);
      if (bk > 0.002 && fam) { const o2 = this.W.off2 || 0, sg = fam === 2 && o2 < 0 ? -1 : 1, half = fam === 2 ? Math.abs(o2) * 0.5 : 0;
        // điểm giữa hai tay: trước trán, cao hơn vai; cán nghiêng nhẹ (đầu vũ khí cao hơn) chéo qua thân
        const _a = this.bkd || (this.bkd = V()); _a.set(fam === 2 ? 0.16 : 0.35, fam === 2 ? 0.22 : 0.42, -1).normalize().multiplyScalar(sg); const cx = P.neck.x + (fam === 2 ? 26 : 22), cyy = P.neck.y + (fam === 2 ? 4 : 15), cz = fam === 2 ? 0 : P.shR.z + 2;
        hR.set(lerp(hR.x, cx - _a.x * half, bk), lerp(hR.y, cyy - _a.y * half, bk), lerp(hR.z, cz - _a.z * half, bk)); eR.set(lerp(eR.x, P.shR.x + 6, bk), lerp(eR.y, P.shR.y - 6, bk), lerp(eR.z, P.shR.z + 14, bk));
        wd.lerp(_a, bk).normalize(); we.set(1, 0, 0).addScaledVector(wd, -wd.x).normalize(); if (fam === 2) eL.set(lerp(eL.x, P.shL.x + 6, bk), lerp(eL.y, P.shL.y - 6, bk), lerp(eL.z, P.shL.z - 14, bk)); } }
    if (hR.y < 7) hR.y = 7;
    const Hd = this.hd, gm = Hd && Hd.mode, gun = gm === 'shoulder' || gm === 'hip' || gm === 'tube' || gm === 'pistol';
    if (gun || gm === 'shield' || gm === 'bow') this.hold3(gm, Hd, f, v, P, hR, hL, eR, eL, wd, we, up, cf, cr, rk, dt);
    else this.gunK = 0;
    // mũi/đầu vũ khí không cắm xuống sàn (đà vung lớn làm tư thế vẽ vọt quá đích): nâng vũ khí quanh điểm cầm cho đầu vừa chạm đất
    const gclamp = (lo) => { if (!rk && !stowK && !gun && gm !== 'bow' && wd.y < 0) { const L = this.W.tip || 0, m0 = lo || (this.cls === 'bua' || (f.w && f.w.g === 'heavy') ? 7 : 2) + (Hd && Hd.eK && this.W.spec && /axe|halberd|glaive|guandao|naginata|bisento|pick/.test(this.W.spec.shape) ? 12 : 0), ty = hR.y + wd.y * L; if (L > 20 && ty < m0) { const y2 = Math.max(-0.999, (m0 - hR.y) / L), h0 = Math.sqrt(wd.x * wd.x + wd.z * wd.z) || 1, h1 = Math.sqrt(1 - y2 * y2) / h0; wd.set(wd.x * h1, y2, wd.z * h1); we.addScaledVector(wd, -we.dot(wd)).normalize(); } } };
    gclamp();
    this.edge(Hd, f, v, m, atk && !leg, wd, we, rk, dt); this.slide(Hd, f, v, m, atk && !leg, rk, dt);
    // cổ tay người có giới hạn: vũ khí cận chiến không quay quá ~3000°/s (≈50°/khung) – tư thế 2D đổi pha trong 1 khung (lấy đà ngắn, đổi đòn giữa chừng)
    // thì vũ khí bắt kịp trong 2–3 khung thay vì lật tức thì. Không áp cho súng/cung, ragdoll, cất vũ khí.
    { const lim = !rk && !stowK && !gun && gm !== 'bow' && !f.dead && dt > 0 && this.wq0; const wq = this.wq || (this.wq = new T.Quaternion()); basis(wd, we, wq);
      if (lim) { const a = this.wq0.angleTo(wq), mx = 52 * D2R * dt * 60; if (a > mx) { _b4q.copy(wq); wq.copy(this.wq0).slerp(_b4q, mx / a); wd.set(0, 1, 0).applyQuaternion(wq); we.set(1, 0, 0).applyQuaternion(wq); } }
      gclamp(3); basis(wd, we, (this.wq0 || (this.wq0 = new T.Quaternion()))); } // (sau giới hạn: chỉ nhấc đủ khỏi sàn)
    const ik = (sh, ha, el, out) => { const l1 = 30.4, l2 = 27.4; let dx = ha.x - sh.x, dy = ha.y - sh.y, dz = ha.z - sh.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; const mx = (l1 + l2) * 1.07; if (d > mx) { const k = mx / d; ha.set(sh.x + dx * k, sh.y + dy * k, sh.z + dz * k); dx *= k; dy *= k; dz *= k; d = mx; } const st = Math.max(1, d / (l1 + l2 - 0.5)), a = l1 * st, b = l2 * st, t = clamp((a * a - b * b + d * d) / (2 * d), -a, a), h = Math.sqrt(Math.max(0, a * a - t * t));
      dx /= d; dy /= d; dz /= d; let px = el.x - sh.x, py = el.y - sh.y, pz = el.z - sh.z; const q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const l = Math.sqrt(px * px + py * py + pz * pz) || 1; out.set(sh.x + dx * t + px / l * h, sh.y + dy * t + py / l * h, sh.z + dz * t + pz / l * h); };
    // ---- cầm: hR/hL là điểm cầm trên vũ khí → đổi ra cổ tay để giải IK, nắm tay ôm đúng cán ----
    const gd = Hd && Hd.grip, gK = gd && !f.dead ? (1 - rk) * (1 - stowK) : 0, hsz = this.cls === 'bua' ? 1.28 : 1; this.gK = gK; P.gR.copy(hR);
    const W = this.W, two = W.off2 && !rk && !((gun || gm === 'bow') && this.gunK > 0.02) ? clamp(v.gk ?? 1, 0, 1) * (1 - stowK) : 0, o2 = W.off2 + this.aL; if (two > 0.01) { hL.x = lerp(hL.x, hR.x + wd.x * o2, two); hL.y = lerp(hL.y, hR.y + wd.y * o2, two); hL.z = lerp(hL.z, hR.z + wd.z * o2 - 1, two); eL.set(lerp(eL.x, P.shL.x - 14, two), lerp(eL.y, P.shL.y - 34, two), lerp(eL.z, P.shL.z - 12, two)); }
    const lw = gK * Math.max(two, (gun && gm !== 'pistol') || gm === 'bow' ? this.gunK : 0); this.lw = lw; P.gL.copy(hL);
    if (this.aR) { const a = this.aR * gK; hR.x += wd.x * a; hR.y += wd.y * a; hR.z += wd.z * a; } // tay trên trượt dọc cán (điểm nắm dời, vũ khí giữ nguyên chỗ)
    if (gK > 0.001) { this.toWrist(hR, eR, wd, we, gd.ax, gd.c, hsz, gK); if (lw > 0.001) this.toWrist(hL, eL, wd, we, gun ? [0, 1] : gd.ax, gun ? gd.cL : gd.c, hsz, lw); }
    ik(P.shR, hR, eR, P.elR); P.haR.copy(hR);
    ik(P.shL, hL, eL, P.elL); P.haL.copy(hL);
    // đá vòng: chân đá quét theo mặt phẳng nghiêng
    const lr = leg && f.st === 'atk' ? LEGROLL[m.id] || 0 : 0; this.lroll += (lr - this.lroll) * Math.min(1, dt * 20);
    if (this.lroll > 0.5) { const F = Math.abs(p[6]) > Math.abs(p[8]), kn = F ? P.knR : P.knL, an = F ? P.anR : P.anL, hp = F ? P.hpR : P.hpL, a = this.lroll * D2R * (F ? 1 : -1) * clamp((Math.abs(F ? p[6] : p[8]) - 25) / 45, 0, 1), c = Math.cos(a), s = Math.sin(a), az = an.x > 30 ? 0 : 1; for (const o of [kn, an]) { const y = o.y - hp.y - 14, z = (o.z - hp.z) * az; o.y = hp.y + 14 + y * c - z * s; o.z = hp.z + y * s * -0.6 + z * c; } }
    // né ngang: nghiêng người theo hướng lách, chân bắt chéo, nhún nhẹ
    let lz = 0, lh = 0; if (sidePose) { const u = clamp(f.sideT / 0.27, 0, 1), d = f.side * f.face; lz = d * Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.42; lh = Math.sin(Math.PI * u) * 9; const s = Math.sin(Math.PI * u) * 17 * d; P.anR.z += s * (d > 0 ? 1.5 : 0.3); P.anL.z += s * (d > 0 ? 0.3 : 1.5); P.knR.z += s; P.knL.z += s; P.hip.y -= 5 * Math.sin(Math.PI * u); }
    this.lat += (lz - this.lat) * Math.min(1, dt * 24);
    this.blendT(f, P, rk, dt);
    // ---- 4. ra thế giới ----
    let tgt = axYaw + (f.face < 0 ? Math.PI : 0); if (this.yaw === null) this.yaw = tgt; let dy = tgt - this.yaw; dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2)); if (Math.abs(dy) > 3 && f.face < 0) dy = -Math.abs(dy); this.yaw += dy * (1 - Math.exp(-dt * (atk ? 34 : 17)));
    const yaw = this.yaw + (v.tw != null && !rk ? -Math.PI * 2 * v.tw * (f.face > 0 ? 1 : -1) : 0), cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(this.lat), sl = Math.sin(this.lat), k = PX * sc, ox = rk ? 0 : ((v.lunge || 0) - (v.sv || 0) * 0.7);
    this.root.set(X, Y, Z); const mv = this.root.distanceTo(this.prev) > 1.2 || !this.init; const jx = this.root.x - this.prev.x, jy = this.root.y - this.prev.y, jz = this.root.z - this.prev.z; this.prev.copy(this.root); this.init = true;
    const toW = (o, off) => { const x = o.x + off, y = o.y + (off || off === 0 ? 0 : 0) + lh, y2 = y * cl - o.z * sl * 0, z2 = o.z + y * sl; o.set(X + (x * cy + z2 * sy) * k, Y + Math.max(0, y2) * k, Z + (-x * sy + z2 * cy) * k); };
    const dirW = (o) => { const x = o.x, y = o.y, z = o.z + y * sl; o.set(x * cy + z * sy, y, -x * sy + z * cy).normalize(); };
    for (const n in P) toW(P[n], ox); for (const o of [up, cf, cr, pf, pr, wd, we]) dirW(o);
    this.footLock(f, P, Y, sc, rk, dt, mv || dt <= 0 || jx * jx + jz * jz > 0.0625 * sc * sc ? [jx, jy, jz] : null, sidePose); // dịch chuyển tức thời (lướt/nhảy chớp, đặt lại vị trí): dời điểm khoá theo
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
      this.handQ(P.haR, P.elR, wd, we, gd.ax, gd.c, hsz, _b4q); { const pr = clamp(((this.hd.eK ? Math.PI - this.eR : 0) + (this.ro2 || 0)) * 0.45, -1.2, 1.2); if (Math.abs(pr) > 0.01) _b4q.premultiply(_q.setFromAxisAngle(wd, pr)); basis(wd, we, _q); } Qs[7].copy(Qs[6]).slerp(_b4q, this.gK); this.bones[7].matrixWorld.compose(Ps[7], Qs[7], S1);
      _a.set(GRIP.x * hsz * k, GRIP.y * hsz * k, 0).applyQuaternion(_b4q).add(P.haR).addScaledVector(we, -gd.c[0] * k).addScaledVector(wd, -(gd.c[1] + this.aR) * k); this.handW.lerp(_a, this.gK);
      if (this.lw > 0.001) { const gun = this.W.kind === 'gun'; this.handQ(P.haL, P.elL, wd, we, gun ? [0, 1] : gd.ax, gun ? gd.cL : gd.c, hsz, _b4q); Qs[10].copy(Qs[9]).slerp(_b4q, this.lw); this.bones[10].matrixWorld.compose(Ps[10], Qs[10], S1); } }
    if (stowK > 0.001) { _a.copy(Ps[2]).addScaledVector(cf, -13 * k * this.K.bk).addScaledVector(cr, (W.off2 ? 24 : 14) * k).addScaledVector(up, 18 * k); _c.copy(up).multiplyScalar(-1).addScaledVector(cr, -0.75).normalize(); basis(_c, cf, _b4q); const e = stowK * stowK * (3 - 2 * stowK); this.handW.lerp(_a, e); _q.slerp(_b4q, e); this.dir.set(0, 1, 0).applyQuaternion(_q); }
    if (f.dead && rk > 0.6) { if (!this.dropW) this.dropW = { p: this.handW.clone(), q: _q.clone(), v: new T.Vector3((this.rand = Math.sin(time * 91)) * 0.8, 1.6, Math.cos(time * 57) * 0.8), w: 7, y0: 0, t: 0 }; const d = this.dropW, g = gdt || 0; d.t += g; d.v.y -= 12 * g; d.p.addScaledVector(d.v, g); if (d.p.y < 0.05) { d.p.y = 0.05; if (d.v.y < -1) this.clank = 1; d.v.y *= -0.25; d.v.x *= 0.5; d.v.z *= 0.5; d.w *= 0.3; } _c.set(0, 1, 0).applyQuaternion(d.q); _e.copy(_c).setY(0); if (_e.lengthSq() < 0.02) _e.set(1, 0, 0); basis(_e, _d.set(0, 0, 1), _q); d.q.slerp(_q, 1 - Math.exp(-g * (d.p.y < 0.3 ? 14 : 4))); this.handW.copy(d.p); _q.copy(d.q); } else if (!f.dead) this.dropW = null;
    S1.setScalar(k); this.wpn.matrix.compose(this.handW, _q, S1); this.wpnInk.matrix.copy(this.wpn.matrix); this.wpn.matrixWorldNeedsUpdate = this.wpnInk.matrixWorldNeedsUpdate = true;
    if (W.off) { W.off.matrix.compose(P.haL, Qs[10], S1); W.off.matrixWorldNeedsUpdate = true; W.off.visible = !rk && !(f.vanish || f.gone); }
    for (const [bi, o] of this.att) { o.matrix.copy(this.bones[bi].matrixWorld); o.matrixWorldNeedsUpdate = true; }
    // mũi / miệng nòng thật: trục +y của vũ khí + lệch nòng (x, súng: nòng nằm trên tay cầm) + lệch z → đạn, lửa đầu nòng, vệt chém bắt đầu đúng chỗ
    _c.set(0, 1, 0).applyQuaternion(_q); _e.set(1, 0, 0).applyQuaternion(_q); _d.set(0, 0, 1).applyQuaternion(_q); this.mdir.copy(_c);
    const tY = this.bstr ? 18.4 : W.tip; this.tip.copy(this.handW).addScaledVector(_c, tY * k).addScaledVector(_e, (W.tipX || 0) * k).addScaledVector(_d, (W.tipZ || 0) * k); this.base.copy(this.handW).addScaledVector(_c, W.base * k);
    if (this.bstr) this.bowStr(P, Qs, k, dt);
    if (this.rope && (this.jv || (this.jv = [0, 0, 0]))) { this.jv[0] = jx; this.jv[1] = jy; this.jv[2] = jz; }
    if (this.rope) { // dây động: theo cán, trễ nhịp theo đà; ra đòn → dẫn dây duỗi tới đích đúng khung trúng
      const Rp = this.rope, gd = this.rg || (this.rg = { on: 0, dir: V() }); let on = 0; if (f.ground) this.gY = Y;
      if (atk && !leg && !rk && m.hb && v.mvRef === m && m.pose !== 'spin') { const t = f.t, a0 = m.a0, a1 = Math.max(m.a1, a0 + 0.03), rec = Math.max(a1 + 0.02, v.rec != null ? v.rec : a1 + 0.1), ld = Math.min(0.1, a0 * 0.7);
        on = t < a0 - ld ? 0 : t < a0 ? E3((t - a0 + ld) / ld) : t < a1 ? 1 : t < rec ? 1 - E3((t - a1) / (rec - a1)) : 0;
        if (on > 0) { const Lw = Rp.R.Y[Rp.n] * k, hy = Y + -(m.hb[1] + m.hb[3] * 0.5) * k, dy = clamp((hy - Rp.anc.y) / Math.max(Lw, 1.1 * sc), -0.6, 0.5), hz = Math.sqrt(1 - dy * dy); gd.dir.set(cy * hz, dy, -sy * hz); } }
      gd.on = on; Rp.step(this.wpn.matrix, k, rk ? dt : gdt, f.ground ? Y : Math.min(Y, this.gY ?? 0), on > 0 ? gd : null, mv || dt <= 0 || jx * jx + jz * jz > 0.0625 * sc * sc ? this.jv || (this.jv = [0, 0, 0]) : null); this.tip.copy(Rp.tip); }
    this.flash = Math.max(0, this.flash - dt * 7); const rg = f.fx.rage > 0 ? 0.16 + 0.07 * Math.sin(time * 9) : 0, sh = f.fx.shield ? 0.1 : 0, u = this.mat.u; u.uFlash.value.copy(this.fl).multiplyScalar(this.flash); if (this.flash < 0.05) u.uFlash.value.set(rg * 1.4, rg * 0.25 + sh, sh * 0.8); this.wmat.u.uFlash.value.copy(u.uFlash.value).multiplyScalar(0.6);
    this.wmat.u.uGlow.value = 1 + (f.chg || 0) * 3; this.wmat.u.uTime.value = time || 0; const as = this.stage.aspect; this.imat.u.uAsp.value = this.wimat.u.uAsp.value = as; const vs = !(f.vanish || f.gone) && !this.hide; this.mesh.visible = this.wpn.visible = vs; if (this.rope) this.rope.show(vs, this.look.toon); this.ink.visible = this.wpnInk.visible = vs && this.look.toon; for (const [, o] of this.att) o.visible = vs;
  }
  // thân trên cộng thêm (hệ nhân vật): giật theo hướng trúng đòn (lò xo hơi dư → lắc rồi hồi), lấy đà / dồn người theo đòn đánh, đá thì ngả thân đối trọng
  upper(f, v, P, rk, dt, sc) { const S = this.sp, n = f.hitN || 0;
    if (n !== this.hitN) { this.hitN = n; if (!rk && !f.dead && dt > 0) { const F = clamp(f.hitForce ?? 0.5, 0.15, 1), hy = f.hitY ?? 0.6, a = f.lastBy && BYF.get(f.lastBy); let ax = 1, az = 0;
        if (a && this.yaw != null && a.P.hip.lengthSq() > 0) { const dx = a.P.hip.x - this.root.x, dz = a.P.hip.z - this.root.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, l = Math.sqrt(lx * lx + lz * lz) || 1; ax = lx / l; az = lz / l; }
        const lv = hy > 0.72 ? 0 : hy > 0.35 ? 1 : 2; S.pv += ax * F * [3.2, -3.4, -1.8][lv]; S.rv += -az * F * 3.2; S.hv += ax * F * [5.5, 2.2, 1][lv]; S.twv += (Math.sign(f.hitSpin || 0) || (az >= 0 ? 1 : -1)) * F * 2; } }
    const h = clamp(dt, 0, 0.034), K = 240, C = 2 * Math.sqrt(K) * 0.55, KH = 340, CH = 2 * Math.sqrt(KH) * 0.5;
    S.pv += (-K * S.p - C * S.pv) * h; S.p += S.pv * h; S.rv += (-K * S.r - C * S.rv) * h; S.r += S.rv * h; S.hv += (-KH * S.h - CH * S.hv) * h; S.h += S.hv * h; S.twv += (-K * S.tw - C * S.twv) * h; S.tw += S.twv * h;
    for (const k of ['p', 'r', 'h', 'tw']) S[k] = clamp(S[k], -0.32, 0.32);
    // lấy đà – ra đòn – theo đà: ngả ra sau lúc vung lên, đổ người tới lúc chém, rồi thu về; đá: thân ngả ngược để giữ thăng bằng
    const m = f.mv; let ln = 0; if (f.st === 'atk' && m && !rk) { const a0 = Math.max(0.04, m.a0 || 0.1), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.1), du = Math.max(a1 + 0.05, m.dur || a1 + 0.2), u = f.t, E = (q) => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, hv = this.cls === 'bua' ? 1.4 : 1;
      if (m.leg) ln = u < a0 ? 0.05 * E(u / a0) : u < a1 ? lerp(0.05, 0.2, E((u - a0) / (a1 - a0))) : 0.2 * (1 - E((u - a1) / (du - a1)));
      else ln = hv * (u < a0 ? 0.07 * E(u / a0) : u < a1 ? lerp(0.07, -0.13, E((u - a0) / (a1 - a0))) : -0.13 * (1 - E((u - a1) / (du - a1)))); }
    this.lean = (this.lean || 0) + (ln - (this.lean || 0)) * Math.min(1, dt * 20);
    const pt = S.p + this.lean, rl = S.r; if (Math.abs(pt) + Math.abs(rl) + Math.abs(S.h) < 1e-4) return;
    const px = P.hip.x, py = P.hip.y + 6, pz = P.hip.z, cp = Math.cos(pt), sp = Math.sin(pt), cr = Math.cos(rl), sr = Math.sin(rl);
    for (const k of ['neck', 'head', 'shR', 'shL', 'elR', 'elL', 'haR', 'haL']) { const o = P[k]; let x = o.x - px, y = o.y - py, z = o.z - pz; const x1 = x * cp - y * sp, y1 = x * sp + y * cp; x = x1; y = y1; const z1 = z * cr + y * sr, y2 = -z * sr + y * cr; o.set(px + x, py + y2, pz + z1); }
    if (Math.abs(S.h) > 1e-4) { const H = P.head, N = P.neck, c = Math.cos(S.h), s = Math.sin(S.h), x = H.x - N.x, y = H.y - N.y; H.x = N.x + x * c - y * s; H.y = N.y + x * s + y * c; } }
  // chuyển trạng thái mượt (quán tính hoá): lúc đổi trạng thái, độ lệch giữa tư thế cũ và mới được giữ lại rồi tắt dần → không giật hình giữa đứng/chạy/nhảy/lộn/đỡ/né/niệm/trúng/ngã/dậy
  blendT(f, P, rk, dt) { const keys = this.bk || (this.bk = Object.keys(P)), st = f.st + (rk > 0.5 ? 'R' : '') + (this.gunK > 0.5 ? 'G' : ''); let B = this.bl;
    if (!B) { B = this.bl = { last: {}, off: {}, a: 0, r: 0 }; for (const k of keys) { B.last[k] = P[k].clone(); B.off[k] = V(); } this.pst = st; return; }
    if (st !== this.pst && dt > 0) { const to = f.st, fast = to === 'hit' || to === 'down' || to === 'atk' && !(f.mv && f.mv.leg) ? 26 : to === 'dodge' || to === 'air' ? 16 : 12; let mx = 0;
      for (const k of keys) { B.off[k].subVectors(B.last[k], P[k]); mx = Math.max(mx, B.off[k].lengthSq()); } B.a = mx > 4900 ? 0.0 : 1; B.r = fast; } // lệch quá xa (dịch chuyển tức thời) → bỏ
    this.pst = st; if (B.a > 0.002 && dt > 0) { B.a *= Math.exp(-dt * B.r); const e = B.a; for (const k of keys) P[k].addScaledVector(B.off[k], e); }
    for (const k of keys) B.last[k].copy(P[k]); }
  // khoá chân (thế giới): bàn chân chạm đất đứng yên tại chỗ đặt, hông/gối tự giải IK hai khúc → hết trượt chân khi đứng thủ, dồn trọng tâm, ra đòn, chạy.
  // Nhả khi nhấc chân (gait 2D), khi chân bị kéo quá xa (bước mới), khi bay/né/trúng đòn/ngã, khi quay mặt. Dịch chuyển tức thời (mv) → dời điểm khoá theo.
  footLock(f, P, Y, sc, rk, dt, jump, side) { const st = f.st, okS = !rk && f.ground && !f.dead && !side && (st === 'idle' || st === 'run' || st === 'block' || st === 'shoot' || st === 'cast' || st === 'chan' || (st === 'atk' && !(f.mv && f.mv.leg)));
    const Ls = this.locks || (this.locks = [{ on: false, w: 0, p: V(), yaw: 0 }, { on: false, w: 0, p: V(), yaw: 0 }]), lim = (st === 'run' ? 0.16 : st === 'atk' ? 0.15 : 0.12) * sc, th = Y + 0.085 * sc, va = this.fv || (this.fv = [V(), V(), V()]);
    for (let i = 0; i < 2; i++) { const L = Ls[i], hp = i ? P.hpL : P.hpR, kn = i ? P.knL : P.knR, an = i ? P.anL : P.anR;
      if (jump && L.on) { L.p.x += jump[0]; L.p.y += jump[1]; L.p.z += jump[2]; if (L.s0) { L.s0.x += jump[0]; L.s0.z += jump[2]; } }
      let T = null; const down = okS && an.y < th;
      if (dt > 0) {
        if (L.st === 'step') { // bước bù: nhấc chân theo vòng cung tới chỗ mới thay vì trượt trên sàn
          if (!okS) { L.st = null; L.on = false; L.w = 0; } else { L.t += dt / 0.15; const u = clamp(L.t, 0, 1), e = u * u * (3 - 2 * u); T = va[0].set(lerp(L.s0.x, an.x, e), Math.max(an.y, L.s0.y + Math.sin(Math.PI * u) * 0.075 * sc), lerp(L.s0.z, an.z, e)); if (u >= 1) { L.st = null; L.on = true; L.w = 1; L.p.copy(an); L.yaw = this.yaw; } } }
        else { if (down && !L.on) { L.on = true; L.p.copy(an); L.yaw = this.yaw; L.w = 1; } // chạm đất: khoá ngay tại chỗ (không nhảy hình)
          const far = L.on && L.w > 0.9 && (Math.sqrt((an.x - L.p.x) * (an.x - L.p.x) + (an.z - L.p.z) * (an.z - L.p.z)) > lim || Math.abs(this.yaw - L.yaw) > 0.5);
          if (far && down) { L.st = 'step'; L.t = 0; (L.s0 || (L.s0 = V())).copy(L.p); L.on = false; T = va[0].copy(L.p); }
          else if (L.on && down) L.w += (1 - L.w) * Math.min(1, dt * 22); else if (L.on) { L.w -= dt * 10; if (L.w <= 0) { L.w = 0; L.on = false; } } } }
      if (!T) { if (!L.on || L.w < 0.01) continue; const e = L.w * L.w * (3 - 2 * L.w); T = va[0].set(lerp(an.x, L.p.x, e), an.y, lerp(an.z, L.p.z, e)); }
      const l1 = hp.distanceTo(kn), l2 = kn.distanceTo(an), d = va[1].subVectors(T, hp); let D = d.length(); const mx = (l1 + l2) * 0.999; if (D > mx) { T.copy(hp).addScaledVector(d, mx / D); D = mx; } if (D < 1e-5) continue; d.divideScalar(D);
      const pole = va[2].subVectors(kn, hp); pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-10) pole.copy(this.pf || d); pole.normalize();
      const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); kn.copy(hp).addScaledVector(d, a).addScaledVector(pole, h); an.copy(T); } }
  // lưỡi đi trước: vũ khí một lưỡi đứng thủ với lưỡi chúc về phía đối thủ / mặt đất (lật 180° quanh sống so với mặt phẳng vung 2D);
  // ra đòn: cổ tay xoay sấp/ngửa để lưỡi dẫn đường chém theo chiều chém của đòn (v.cutS: −1 bổ xuống, +1 hất lên), từ lúc lấy đà tới hết theo đà
  edge(Hd, f, v, m, atk, wd, we, rk, dt) { if (!Hd || Hd.mode) return;
    // chém ngang (mặt phẳng vung gần nằm ngang): sau khi chạm, hai cổ tay lật úp theo đà (roll-over) rồi trả lại lúc thu đòn
    let ro = 0; if (atk && !rk && v.mvRef === m && (ROLL[m.id] ?? ROLL[m.pose] ?? 0) >= 60) { const t = f.t, rec = Math.max(m.a1 + 0.02, v.rec != null ? v.rec : m.a1), du = m.dur; ro = t < m.a0 ? 0 : t < rec ? 1.05 * E3((t - m.a0) / (rec - m.a0)) : 1.05 * (1 - E3((t - rec) / Math.max(0.05, du - rec))); }
    this.ro2 = (this.ro2 || 0) + (ro - (this.ro2 || 0)) * Math.min(1, dt * 20);
    if (!Hd.eK) { const a = this.ro2; if (Math.abs(a) > 1e-3) this.rotWe(wd, we, a); return; } let tg = Math.PI;
    const live = atk && f.t <= (v.rec != null ? v.rec : m.a1) && v.mvRef === m; if (live && v.cutS) tg = v.cutS > 0 ? 0 : Math.PI;
    // cổ tay xoay đều tay (không lật lưỡi trong một khung): kịp xoay xong trước khung chạm; thu đòn / đứng thủ xoay chậm về thế lưỡi chúc
    if (rk > 0.5 || f.dead) tg = this.eR; const mx = dt * Math.PI / (live ? Math.max(0.07, 0.9 * m.a0) : 0.3), d = tg - this.eR; this.eR += d > mx ? mx : d < -mx ? -mx : d;
    this.rotWe(wd, we, this.eR + this.ro2 * (this.eR > 1.57 ? -1 : 1)); }
  rotWe(wd, we, a) { if (Math.abs(a) < 1e-3) return; const c = Math.cos(a), sn = Math.sin(a), nx = wd.y * we.z - wd.z * we.y, ny = wd.z * we.x - wd.x * we.z, nz = wd.x * we.y - wd.y * we.x;
    we.set(we.x * c + nx * sn, we.y * c + ny * sn, we.z * c + nz * sn); }
  // tay trượt trên cán (px dọc trục vũ khí, + về phía mũi): búa/rìu tạ – lấy đà tay trên trượt lên sát đầu búa, bổ xuống tay trên tuột về sát tay dưới,
  // thu đòn kéo đầu búa lên thì tay lại trượt lên; giáo – đâm: tay sau đẩy cán lướt qua tay trước (điểm nắm tay trước lùi dần về đuôi cán); gậy – xoay cán đổi chỗ nắm
  slide(Hd, f, v, m, atk, rk, dt) { const sf = Hd && Hd.sf; let aT = 0, aB = 0;
    if (sf && atk && !rk && v.mvRef === m) { const t = f.t, a0 = m.a0, a1 = m.a1, du = m.dur, ts = Math.min(v.ts != null ? v.ts : a0 * 0.6, a0 - 0.004), rec = Math.max(a1, v.rec != null ? v.rec : a1), span = Math.abs(this.W.off2), L = this.W.tip || 80;
      if (sf === 'h') { const over = m.pose === 'smash' || m.pose === 'slam' || m.id === 'crush' || m.id === 'cleave', A = Math.min(0.34 * L, 28) * (over ? 1 : 0.55), I = -Math.max(0, span - 8); aT = prof3(t, ts, a0, rec, du, A, I, over ? A * 0.6 : A * 0.3); }
      else if (sf === 'p') { if (m.pose === 'thrust') aT = prof3(t, ts, a0, rec, du, 6, -0.5 * span, 0); else aT = prof3(t, ts, a0, rec, du, 0.15 * span, -0.35 * span, 0.1 * span); }
      else if (sf === 's') { const u = clamp(t / Math.max(0.05, du), 0, 1), sh = (m.pose === 'spin' ? 16 : 9) * Math.sin(Math.PI * u) * (v.cutS || 1); aT = sh; aB = sh; } }
    // tay trên (gần mũi) là tay phải khi off2 < 0 (tay trái nắm thấp hơn trên cán), ngược lại là tay trái
    const top = this.W.off2 < 0, tR = top ? aT : aB, tL = top ? aB : aT, kk = Math.min(1, dt * (atk ? 30 : 12));
    this.aR += (tR - this.aR) * kk; this.aL += (tL - this.aL) * kk; }
  // điểm cầm h (trên vũ khí) → cổ tay: tâm nắm F = h + c (khung vũ khí), trục cán a; tay hướng về khuỷu (e) → cổ tay = F − a·gx − y·gy
  toWrist(h, e, wd, we, ax, c, hs, k) { const a = _x.set(we.x * ax[0] + wd.x * ax[1], we.y * ax[0] + wd.y * ax[1], we.z * ax[0] + wd.z * ax[1]).normalize(), F = _z.set(h.x + we.x * c[0] + wd.x * c[1], h.y + we.y * c[0] + wd.y * c[1], h.z + we.z * c[0] + wd.z * c[1]);
    const u = _y.subVectors(e, F); u.addScaledVector(a, -u.dot(a)); if (u.lengthSq() < 1e-4) u.copy(we).multiplyScalar(-1).addScaledVector(a, -a.dot(we) * -1); u.normalize();
    h.x = lerp(h.x, F.x - a.x * GRIP.x * hs - u.x * GRIP.y * hs, k); h.y = lerp(h.y, F.y - a.y * GRIP.x * hs - u.y * GRIP.y * hs, k); h.z = lerp(h.z, F.z - a.z * GRIP.x * hs - u.z * GRIP.y * hs, k); }
  // hướng xương bàn tay (thế giới): +x theo trục cán, +y về phía khuỷu
  handQ(wr, el, wd, we, ax, c, hs, out) { const a = _x.set(we.x * ax[0] + wd.x * ax[1], we.y * ax[0] + wd.y * ax[1], we.z * ax[0] + wd.z * ax[1]).normalize(), u = _y.subVectors(el, wr); u.addScaledVector(a, -u.dot(a)); if (u.lengthSq() < 1e-10) u.copy(we).multiplyScalar(-1); u.normalize();
    _z.crossVectors(a, u); _m.makeBasis(a, u, _z); void c; void hs; return out.setFromRotationMatrix(_m); }
  // hướng ngắm (hệ nhân vật): tới ngực đối thủ đang khoá / gần nhất phía trước (như logic aimEnemy) – nòng súng, mũi tên chĩa đúng vào đích, kể cả lệch chiều sâu
  aimAt(f, O) { let tr = f.lt ? BYF.get(f.lt) : null; if (tr && (tr.f !== f.lt || tr.hide)) tr = null;
    if (!tr) { let bd = 1100; for (const r of LIVE) { const o = r.f; if (r === this || !o || o.dead || o.team === f.team || r.hide || r.f.gone) continue; const dx = (o.x - f.x) * (f.face || 1); if (dx < 8) continue; const d = Math.abs(dx) + Math.abs((o.y || 0) - (f.y || 0)) * 0.5; if (d < bd) { bd = d; tr = r; } } }
    if (!tr) { const o = f.lt; if (!o || o.dead || this.yaw == null) return null; const dx = (o.x - f.x) * (f.face || 1); if (dx < 8) return null; // đích không có Rig (quái, hình nhân): theo toạ độ logic như fire()
      const hy = (f.y || 0) - 92 * (f.sc || 1), ty = (o.y || 0) - (o.hh || 90) * (o.sc || 1) * 0.55; return [clamp(Math.atan2(hy - ty, dx), -0.75, 0.75), 0]; }
    if (this.yaw == null) return null; const k = this._k, c = Math.cos(this.yaw), sn = Math.sin(this.yaw), H = tr.P.hip, N = tr.P.neck, wx = H.x + (N.x - H.x) * 0.6 - this._X, wy = H.y + (N.y - H.y) * 0.6 - this._Y, wz = H.z + (N.z - H.z) * 0.6 - this._Z;
    const x = (wx * c - wz * sn) / k - O.x, y = wy / k - O.y, z = (wx * sn + wz * c) / k - O.z; if (x < 12) return null; return [clamp(Math.atan2(y, Math.sqrt(x * x + z * z)), -0.75, 0.75), clamp(Math.atan2(z, x), -0.7, 0.7)]; }
  // tư thế cầm theo kiểu (hệ toạ độ nhân vật, px: x trước, y lên, z phải) – trộn mượt với tư thế 2D bằng gunK
  hold3(gm, Hd, f, v, P, hR, hL, eR, eL, wd, we, up, cf, cr, rk, dt) {
    const st = f.st, ok = !rk && !f.dead && (st === 'idle' || st === 'run' || st === 'shoot' || st === 'air' || st === 'block' || (st === 'chan' && gm !== 'shield') || (gm === 'shield' && st !== 'down' && st !== 'getup' && st !== 'hit'));
    const tg = ok ? 1 : 0; this.gunK += (tg - this.gunK) * Math.min(1, dt * (tg ? 9 : 16)); const g = this.gunK; if (g < 0.002) return;
    const sm = (u) => u * u * (3 - 2 * u), G = sm(clamp(g, 0, 1)), shoot = st === 'shoot' || (f.fireCd > 0 && st !== 'run');
    if (gm === 'shield') { // khiên: cẳng tay trái chắn ngang trước ngực, giơ cao khi đỡ, kéo về khi chém
      const bl = st === 'block' ? 1 : 0, m = f.mv, bs = st === 'atk' && m && m.id === 'bash' ? 1 : 0, at = st === 'atk' && !bs ? 1 : 0;
      // húc khiên: co khiên sát ngực (vai giấu sau khiên) → cả thân dồn tới, cẳng tay đẩy khiên thẳng ra trước ngực → giữ khi chạm → thu về
      let bx = 0, by = 0, bz = 0; if (bs) { const a0 = Math.max(0.04, m.a0 || 0.1), a1 = Math.max(a0 + 0.02, m.a1 || a0 + 0.08), du = Math.max(a1 + 0.05, m.dur || 0.4), u = f.t, E = (q) => q * q * (3 - 2 * q);
        const d = u < a0 ? -E(clamp(u / a0, 0, 1)) : u < a1 ? lerp(-1, 1, E(clamp((u - a0) / Math.max(0.02, (a1 - a0) * 0.6), 0, 1))) : 1 - E(clamp((u - a1) / (du - a1), 0, 1)) * 1; bx = d > 0 ? d * 17 : d * 6; by = (d > 0 ? d : -d) * 8; bz = Math.abs(d) * 5; }
      const x = 13 + bl * 6 - at * 5 + bx, y = P.shL.y - 22 + bl * 12 + by, z = -4 - at * 4 + bz;
      hL.x = lerp(hL.x, P.shL.x + x, G); hL.y = lerp(hL.y, y, G); hL.z = lerp(hL.z, P.shL.z + 6 + z, G); eL.set(lerp(eL.x, P.shL.x + 2, G), lerp(eL.y, P.shL.y - 24, G), lerp(eL.z, P.shL.z - 10, G)); return; }
    const bow = gm === 'bow', O = bow ? _a.set(P.neck.x + 2, P.neck.y + 4, P.neck.z + 2) : _a.set(P.shR.x + 6, P.shR.y - 4, P.shR.z * 0.3), aim = this.aimAt(f, O);
    // hướng ngắm: tới đích (aimAt) – không có đích thì theo góc 2D (wd); lúc không bắn hạ nòng (low ready), cung chạy thì hạ cung
    let pt = aim ? aim[0] : bow ? 0 : clamp(Math.atan2(wd.y, Math.max(0.2, wd.x)), -0.62, 0.62), yw = aim ? aim[1] : 0; const rdy = bow ? (st === 'run' && !shoot ? 0.32 : 0) : shoot ? 0 : st === 'run' ? 0.3 : 0.17;
    const rc = this.rcl * (gm === 'tube' ? 1.5 : gm === 'pistol' ? 1.2 : bow ? 0.3 : 1); // giật: nòng hất lên rồi về
    const tp = (rdy ? pt * 0.3 - rdy : pt) + rc * (gm === 'tube' ? 0.06 : 0.16), ty = yw * (rdy ? 0.5 : 1), ka = Math.min(1, dt * (shoot ? 22 : 12));
    this.aimP += (tp - this.aimP) * ka; this.aimY += (ty - this.aimY) * ka;
    const cp = Math.cos(this.aimP), sp = Math.sin(this.aimP), cyw = Math.cos(this.aimY), syw = Math.sin(this.aimY);
    const Ax = cp * cyw, Ay = sp, Az = cp * syw, Nx = -sp * cyw, Ny = cp, Nz = -sp * syw; // A = hướng nòng/tên, N = phía trên súng
    if (bow) { // cung: tay cầm cung duỗi về đích, tay kia móc dây kéo về cằm; buông → dây bật, tay theo đà ra sau, rồi về lại dây
      const b = this.bw, DL = 50, gx = O.x + Ax * DL, gy = O.y + Ay * DL, gz = O.z + Az * DL; b.t += dt;
      const want = st === 'run' && !shoot ? 0.35 : 1; let hk;
      if (b.st === 'rel') { hk = b.hk; if (b.t > 0.2) { b.st = 'back'; b.t = 0; } } else if (b.st === 'back') { const u = sm(clamp(b.t / 0.2, 0, 1)); hk = b.hk * (1 - u); if (u >= 1) { b.st = 'draw'; b.k = 0; b.t = 0; } } else { b.k += (want - b.k) * Math.min(1, dt * (b.k < want ? 5.5 : 9)); hk = b.k; }
      const fl = b.st === 'rel' ? Math.sin(Math.min(1, b.t / 0.09) * Math.PI / 2) : 0, dd = 4 + hk * (DL - 4) + fl * 7; b.n = b.st === 'draw' ? hk : 0;
      hR.x = lerp(hR.x, gx, G); hR.y = lerp(hR.y, gy, G); hR.z = lerp(hR.z, gz, G);
      const lx = gx - Ax * dd, ly = gy - Ay * dd + fl * 1.5, lz = gz - Az * dd - fl * 2.5; hL.x = lerp(hL.x, lx, G); hL.y = lerp(hL.y, ly, G); hL.z = lerp(hL.z, lz, G);
      eR.set(lerp(eR.x, (P.shR.x + gx) * 0.5, G), lerp(eR.y, (P.shR.y + gy) * 0.5 - 3, G), lerp(eR.z, (P.shR.z + gz) * 0.5 + 8, G)); // khuỷu tay cung xoay ra ngoài, không chạm dây
      eL.set(lerp(eL.x, lx - Ax * 24, G), lerp(eL.y, ly + 4, G), lerp(eL.z, lz - 9, G)); // khuỷu tay kéo dây nâng ngang vai, ra sau
      const ca = 0.16; wd.set(lerp(wd.x, Ax, G), lerp(wd.y, Ay, G), lerp(wd.z, Az, G)).normalize(); // cánh cung nghiêng nhẹ (canting)
      const t1 = this.t1 || (this.t1 = V()); t1.set(Nx, Ny, Nz).multiplyScalar(Math.cos(ca)).add(S1.set(Ay * Nz - Az * Ny, Az * Nx - Ax * Nz, Ax * Ny - Ay * Nx).multiplyScalar(Math.sin(ca))); we.copy(t1).addScaledVector(wd, -wd.dot(t1)).normalize(); return; }
    let Sx, Sy, Sz;
    if (gm === 'shoulder') { Sx = P.shR.x + 2; Sy = P.shR.y - 3.5; Sz = P.shR.z - 4; }
    else if (gm === 'tube') { Sx = P.shR.x - 2; Sy = P.shR.y + 7; Sz = P.shR.z - 2; }
    else if (gm === 'hip') { Sx = P.hip.x + 4; Sy = P.hip.y + 16; Sz = P.shR.z * 0.6 + 4; }
    else { const ext = shoot ? 1 : 0.55; Sx = P.shR.x + 10 + 24 * ext; Sy = P.shR.y - 10 + 4 * ext; Sz = P.shR.z * 0.35; } // súng ngắn: duỗi tay khi bắn, co về thế thủ
    const kb = rc * (gm === 'pistol' ? 3 : gm === 'tube' ? 2.5 : 3.5); Sx -= Ax * kb; Sy -= Ay * kb; Sz -= Az * kb; // giật lùi theo nòng
    let rx, ry, rz; if (gm === 'pistol') { rx = Sx; ry = Sy; rz = Sz; } else { const s0 = Hd.stock * (gm === 'tube' ? 0.42 : 0.92), dr = gm === 'tube' ? 7 : 4; rx = Sx + Ax * s0 - Nx * dr; ry = Sy + Ay * s0 - Ny * dr; rz = Sz + Az * s0 - Nz * dr; }
    hR.x = lerp(hR.x, rx, G); hR.y = lerp(hR.y, ry, G); hR.z = lerp(hR.z, rz, G);
    let o2 = gm === 'pistol' ? -3 : Hd.off2; if (gm !== 'pistol') { // tay đỡ trượt dọc ốp nòng cho tới chỗ với tới (như bản 2D lo/hi)
      const mr = 55, px0 = rx - Nx * 3 - P.shL.x, py0 = ry - Ny * 3 - P.shL.y, pz0 = rz - Nz * 3 - 2 - P.shL.z, b2 = px0 * Ax + py0 * Ay + pz0 * Az, c2 = px0 * px0 + py0 * py0 + pz0 * pz0 - mr * mr, dd = b2 * b2 - c2; if (dd > 0) o2 = Math.min(o2, -b2 + Math.sqrt(dd)); o2 = Math.max(o2, 6); }
    const nd = gm === 'pistol' ? 3.5 : -1, lx = rx + Ax * o2 - Nx * nd, ly = ry + Ay * o2 - Ny * nd, lz = rz + Az * o2 - Nz * nd - (gm === 'pistol' ? 2.5 : 2);
    const lk = gm === 'pistol' ? G * (shoot ? 1 : 0.85) : G; hL.x = lerp(hL.x, lx, lk); hL.y = lerp(hL.y, ly, lk); hL.z = lerp(hL.z, lz, lk);
    // khuỷu: tay cò xuôi xuống và hơi mở ra ngoài, tay đỡ khép dưới nòng
    eR.set(lerp(eR.x, P.shR.x + (gm === 'pistol' ? 6 : -2), G), lerp(eR.y, P.shR.y - (gm === 'tube' ? 12 : 24), G), lerp(eR.z, P.shR.z + (gm === 'hip' ? 6 : 10), G));
    eL.set(lerp(eL.x, (P.shL.x + lx) * 0.5, lk), lerp(eL.y, Math.min(P.shL.y, ly) - 16, lk), lerp(eL.z, P.shL.z - 4, lk));
    wd.set(lerp(wd.x, Ax, G), lerp(wd.y, Ay, G), lerp(wd.z, Az, G)).normalize(); we.set(Nx, Ny, Nz); we.addScaledVector(wd, -(wd.x * Nx + wd.y * Ny + wd.z * Nz)).normalize(); void up; void cf; void cr;
    // thay đạn (f.reload): nghiêng súng, chĩa nòng lên, kéo súng sát ngực → tay đỡ xuống thắt lưng lấy băng → đưa lên lắp vào ổ → vỗ/kéo khoá nòng → về chỗ đỡ
    const RT = f.w && f.w.fire && f.w.fire.reload; if (RT && f.reload > 0 && gm !== 'bow') { const u = clamp(1 - f.reload / RT, 0, 1), r = E3(u / 0.12) * (1 - E3((u - 0.88) / 0.12)) * G; if (r > 0.002) {
      const sx = hL.x, sy = hL.y, sz = hL.z, k2 = gm === 'pistol' ? 0.5 : 1; hR.x -= 7 * r * k2; hR.y += 2 * r; hR.z -= 2 * r;
      wd.addScaledVector(up, 0.55 * r).normalize(); we.addScaledVector(wd, -we.dot(wd)).normalize(); this.rotWe(wd, we, -0.55 * r);
      if (gm !== 'duals') { const Bx = P.hip.x + 6, By = P.hip.y + 6, Bz = P.shL.z - 1, Mx = hR.x + wd.x * 7 - we.x * 7, My = hR.y + wd.y * 7 - we.y * 7, Mz = hR.z + wd.z * 7 - we.z * 7 - 1, Kx = hR.x + we.x * 5 - wd.x * 2, Ky = hR.y + we.y * 5 - wd.y * 2, Kz = hR.z + we.z * 5 - 2;
        // chặng: giữ → thắt lưng → ổ đạn → khoá nòng → về chỗ đỡ (không cấp phát mỗi khung)
        let ax = sx, ay = sy, az = sz, bx = sx, by = sy, bz = sz, q = 0; if (u >= 0.15 && u < 0.45) { bx = Bx; by = By; bz = Bz; q = (u - 0.15) / 0.3; } else if (u >= 0.45 && u < 0.72) { ax = Bx; ay = By; az = Bz; bx = Mx; by = My; bz = Mz; q = (u - 0.45) / 0.27; } else if (u >= 0.72 && u < 0.86) { ax = Mx; ay = My; az = Mz; bx = Kx; by = Ky; bz = Kz; q = (u - 0.72) / 0.14; } else if (u >= 0.86) { ax = Kx; ay = Ky; az = Kz; q = (u - 0.86) / 0.14; }
        const e = E3(q), tx = ax + (bx - ax) * e, ty = ay + (by - ay) * e + Math.sin(Math.PI * q) * 3, tz = az + (bz - az) * e;
        hL.set(lerp(sx, tx, r), lerp(sy, ty, r), lerp(sz, tz, r)); eL.set(lerp(eL.x, (P.shL.x + hL.x) * 0.5 - 6, r), lerp(eL.y, Math.min(P.shL.y, hL.y) - 14, r), lerp(eL.z, P.shL.z - 8, r)); } } }
  }
  // dây cung và mũi tên theo tay kéo (khung vũ khí, px): đang kéo → khấc = tâm nắm tay trái; vừa buông → dây bật về và rung tắt dần
  bowStr(P, Qs, k, dt) { const B = this.bstr, b = this.bw, s = B.s, N = B.N, on = this.gunK > 0.05 && this.gK > 0.05 && !this.f.dead;
    _m.copy(this.wpn.matrix).invert();
    if (on && b.st === 'draw' && this.lw > 0.3) { const hs = this.cls === 'bua' ? 1.28 : 1; _a.set(GRIP.x * hs * k, GRIP.y * hs * k, 0).applyQuaternion(Qs[10]).add(P.haL).applyMatrix4(_m); N.set(clamp(_a.x, -2.5, 2.5), Math.min(s.rest[1], _a.y), clamp(_a.z, -2.5, 2.5)); B.osc = N.y - s.rest[1]; B.ot = 0; }
    else { B.ot = (B.ot || 0) + dt; const o = (B.osc || 0) * Math.exp(-B.ot * 26) * Math.cos(B.ot * 95); N.x += (s.rest[0] - N.x) * Math.min(1, dt * 30); N.z += (s.rest[2] - N.z) * Math.min(1, dt * 30); N.y = s.rest[1] + o; }
    this.setStr(N); const vis = on && !this.lod && b.st === 'draw' && b.n > 0.12; B.ar.visible = vis && this.wpn.visible;
    if (vis) { _c.set(0, 1, 1.4).sub(N).normalize(); _q.setFromUnitVectors(_e.set(0, 1, 0), _c); B.ar.matrix.compose(N, _q, S1.setScalar(1)); B.ar.matrixWorldNeedsUpdate = true; } }
  cloth(dt, k, jump, time) {
    const Ps = this.pos, Qs = this.q, P = this.P, h = dt, g = -9.8 * 1.5 * h * h, legs = this.legs || (this.legs = [[P.hpR, P.knR, 9.5], [P.knR, P.anR, 7.6], [P.hpL, P.knL, 9.5], [P.knL, P.anL, 7.6]]), wind = this.stage.wind; const f = this.f; void f;
    for (const c of this.chains) { const Q = Qs[c.bone], B0 = Ps[c.bone], n = c.n, L = c.len * k, hw = c.hintW || (c.hintW = V()), dw = c.dirW || (c.dirW = V()); hw.copy(c.hintL).applyQuaternion(Q); dw.copy(c.dirL).applyQuaternion(Q); const a = c.P[0].copy(c.atL).multiplyScalar(k).applyQuaternion(Q).add(B0);
      if (!c.init) { c.init = true; for (let i = 1; i <= n; i++) { c.P[i].copy(a).addScaledVector(dw, L * i); c.Q[i].copy(c.P[i]); } }
      if (jump) for (let i = 1; i <= n; i++) { c.P[i].x += jump[0]; c.P[i].y += jump[1]; c.P[i].z += jump[2]; c.Q[i].x += jump[0]; c.Q[i].y += jump[1]; c.Q[i].z += jump[2]; }
      if (h <= 0) continue; const dmp = Math.pow(c.damp, h * 60), stf = 1 - Math.pow(1 - c.stiff, h * 60);
      for (let i = 1; i <= n; i++) { const p = c.P[i], q = c.Q[i], vx = clamp((p.x - q.x) * dmp, -0.22, 0.22), vy = clamp((p.y - q.y) * dmp, -0.22, 0.22), vz = clamp((p.z - q.z) * dmp, -0.22, 0.22), wv = c.kind === 'skirt' ? 0.25 : 1, wt = time * 3.1 + i * 0.7 + c.b0; q.copy(p); p.x += vx + (wind.x + Math.sin(wt) * 0.7) * wv * h * h * 3.2; p.y += vy + g * (c.kind === 'skirt' ? 1 : 0.62); p.z += vz + (wind.z + Math.cos(wt * 0.8) * 0.7) * wv * h * h * 3.2;
        const o = c.P[i - 1]; p.x += (o.x + dw.x * L - p.x) * stf; p.y += (o.y + dw.y * L - p.y) * stf; p.z += (o.z + dw.z * L - p.z) * stf; } }
    // giữ dáng vạt áo: các dây cạnh nhau không dạt quá xa / chập vào nhau
    for (let it = 0; it < 2; it++) { for (let i = 0; i < SKC; i++) { const a = this.chains[i], b = this.chains[(i + 1) % SKC]; for (let j = 1; j <= a.n; j++) { const p = a.P[j], q = b.P[j], r = a.rest || (a.rest = Math.sqrt((a.at[0] - b.at[0]) * (a.at[0] - b.at[0]) + (a.at[2] - b.at[2]) * (a.at[2] - b.at[2]))), R0 = (r + j * 3.4) * k; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, lo = R0 * 0.55, hi = R0 * 1.35, e = d < lo ? d - lo : d > hi ? d - hi : 0; if (e) { const s = e / d * 0.4; p.x += dx * s; p.y += dy * s; p.z += dz * s; q.x -= dx * s; q.y -= dy * s; q.z -= dz * s; } } }
      for (const c of this.chains) { const L = c.len * k; for (let i = 1; i <= c.n; i++) { const p = c.P[i], o = c.P[i - 1];
        if (c.legs) for (let q = 0; q < 4; q++) { const LG = legs[q], A = LG[0], B1 = LG[1], r = LG[2]; const abx = B1.x - A.x, aby = B1.y - A.y, abz = B1.z - A.z, t = clamp(((p.x - A.x) * abx + (p.y - A.y) * aby + (p.z - A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1), 0, 1), dx = p.x - A.x - abx * t, dy = p.y - A.y - aby * t, dz = p.z - A.z - abz * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, m = (r * this.K.bk + c.rad) * k; if (d < m) { let ux = dx / d, uy = dy / d, uz = dz / d; if (c.kind === 'skirt') { ux = ux * 0.5 + c.hintW.x * 0.8; uy = uy * 0.5 + c.hintW.y * 0.8; uz = uz * 0.5 + c.hintW.z * 0.8; } const s = m - d; p.x += ux * s; p.y += uy * s; p.z += uz * s; } }
        if (c.torso) { const A = P.hip, B1 = P.neck, abx = B1.x - A.x, aby = B1.y - A.y, abz = B1.z - A.z, t = clamp(((p.x - A.x) * abx + (p.y - A.y) * aby + (p.z - A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1), 0, 1), dx = p.x - A.x - abx * t, dy = p.y - A.y - aby * t, dz = p.z - A.z - abz * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, m = (14.5 * this.K.bk) * k; if (d < m) { const s = (m - d) / d; p.x += dx * s; p.y += dy * s; p.z += dz * s; } }
        if (p.y < 0.02) p.y = 0.02; const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, s = L / d; p.x = o.x + dx * s; p.y = o.y + dy * s; p.z = o.z + dz * s; } } }
  }
  dispose() { LIVE.delete(this); if (!this.relS) { this.relS = 1; shapeRel(this.S); } this.dropBow(); if (this.rope) { this.rope.dispose(); this.rope = null; } const s = this.stage.scene; s.remove(this.mesh, this.ink, this.wpn, this.wpnInk); if (this.W.off) s.remove(this.W.off); for (const [, o] of this.att) s.remove(o); this.att.length = 0; if (this.dress && this.dress.dispose) this.dress.dispose(); this.skel.dispose(); this.dropW0(); for (const m of [this.mat, this.wmat, this.imat, this.wimat]) m.dispose(); }
}
void B;
