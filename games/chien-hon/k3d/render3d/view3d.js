// Chiến Hồn – vẽ MỌI trận của game chính bằng 3D. Đọc trận của logic.js (Battle, bất kỳ số võ sĩ: đội, sinh tồn, phân thân, quái, trùm,
// 2 người, online), dựng khung xương cho từng võ sĩ (tư thế 13 góc khớp của pose.js qua rig.js), vũ khí, đạn, chiêu, đấu trường, máy quay.
// Không đổi luật: chỉ đọc trạng thái trận. Bản 2D (scene.js) vẫn giữ nguyên để dùng khi máy không có WebGL2 hoặc người chơi chọn 2D.
// Toạ độ: x của trận → X (×0,01), y (âm là lên) → −Y, chiều sâu z (lách ngang) → Z. Máy quay đứng phía +Z nhìn ngang đường đấu.
import * as T from '../vendor/three.min.js';
import { Stage, QUALITY } from './stage.js';
import { LOOKS, surface } from './looks.js';
import { Rig, PX } from './rig.js';
import { lookKey3 } from './look3.js';
import { Cam } from './camera.js';
import { Gov, startQ, deviceClass, PXCAP } from './gov.js';
import { Temple } from './temple.js';
import { Fx } from './fx.js';
import { Builder, MAT, rgb, xf, G } from './geo.js';
import { PARTS, loadParts } from './parts.js';
import { ARMOR } from '../../data.js';
import { postStep } from '../../paint.js';

export { QUALITY, LOOKS, PX, loadParts };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TAU = Math.PI * 2;
const _v = new T.Vector3(), _w = new T.Vector3(), _a = new T.Vector3(), _b = new T.Vector3(), O = { x: 0, z: 0 }, DIR = { x: 1, z: 0 }, CTX = { yaw: 0 }, MID = { x: 0, z: 0 };

// mức chất lượng khởi đầu theo máy (Tự động); máy yếu → Thấp
// (đợt 36) theo loại máy thật: iPhone / iPad / Android (tên GPU Adreno/Mali…) / máy tính (card rời, đồ hoạ tích hợp, GPU phần mềm) – gov.js
export function autoQ(o = {}) { return deviceClass(o).q; }
let RMQ = null; const RM = () => { try { if (!RMQ && typeof matchMedia === 'function') RMQ = matchMedia('(prefers-reduced-motion: reduce)'); return !!(RMQ && RMQ.matches); } catch (e) { return false; } }; // đọc mỗi khung: đổi cài đặt hệ thống giữa chừng cũng theo
// có WebGL2 không (không tạo ngữ cảnh lâu dài)
export function hasGL2() { try { const c = document.createElement('canvas'), gl = c.getContext('webgl2'); if (!gl) return false; const ok = !!gl.getParameter; const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); return ok; } catch (e) { return false; } }

// thân người theo vũ khí: nặng → lực sĩ, cán dài → thương tướng, còn lại → kiếm khách
export function clsOf(f) { const w = f.w || {}; if (w.g === 'heavy' || (w.wt || 0) >= 0.85) return 'bua'; if (w.draw && w.draw.t === 'pole') return 'thuong'; return 'kiem'; }
const sideOf = (f) => (f.team === 0 ? 0 : 1);
const skipF = (f) => f.gone || (f.dead && f.deadT > 2.5 && !f.main);

// ---------- quái 3D mặc định (arm.buildBeast3D thay được) ----------
const BCOL = { wolf: ['#6d6862', '#3a3532', '#d8d0c0'], slime: ['#5fc874', '#2f7a44', '#c8ffd4'], bat: ['#3c3244', '#1e1824', '#ff6a5a'], golem: ['#7d776c', '#4a463e', '#ffb050'], spirit: ['#bfe6ff', '#6aa8d8', '#ffffff'] };
class Beast3 {
  constructor(stage, f, look) {
    this.f = f; this.kind = BCOL[f.beast] ? f.beast : 'wolf'; this.g = new T.Group(); this.mat = surface(look, { rim: 0.8, glow: 1.2 }); this.parts = {}; const C = BCOL[this.kind], c0 = rgb(f.col && this.kind !== 'spirit' ? f.col : C[0]), c1 = rgb(C[1]), c2 = rgb(C[2]), glow = [0, 0.5, 1.6];
    const mk = (fn, name, x = 0, y = 0, z = 0) => { const b = new Builder(false); fn(b); const m = new T.Mesh(b.build(), this.mat); m.castShadow = true; m.position.set(x, y, z); const piv = new T.Group(); piv.position.set(x, y, z); m.position.set(0, 0, 0); piv.add(m); this.g.add(piv); this.parts[name] = piv; return piv; };
    const K = this.kind;
    if (K === 'wolf') { mk((b) => { b.geo(G.sph, xf(0, 0, 0, 0, 0, 0, 34, 15, 13), c0, MAT.fur); b.geo(G.sph, xf(28, 6, 0, 0, 0, 0.3, 14, 12, 11), c0, MAT.fur); b.geo(G.sph, xf(44, 8, 0, 0, 0, -0.15, 13, 7, 7), c1, MAT.fur); for (const s of [-1, 1]) { b.geo(G.cone5, xf(32, 22, s * 5, 0, 0, 0, 3.5, 9, 3), c1, MAT.fur); b.geo(G.sphL, xf(46, 13, s * 4.2, 0, 0, 0, 1.8, 1.8, 1.8), c2, glow); } b.geo(G.cone5, xf(-36, 6, 0, 0, 0, 2.1, 5, 26, 5), c1, MAT.fur); }, 'body', 0, 44, 0);
      for (const [n, x, z] of [['l0', 22, 8], ['l1', 22, -8], ['l2', -24, 8], ['l3', -24, -8]]) mk((b) => { b.geo(G.cyl8, xf(0, -18, 0, 0, 0, 0, 4.2, 36, 4.2), c1, MAT.fur); b.geo(G.sphL, xf(2, -36, 0, 0, 0, 0, 5, 3, 4), c1, MAT.fur); }, n, x, 42, z); }
    else if (K === 'slime') { mk((b) => { b.geo(G.dome, xf(0, 0, 0, 0, 0, 0, 30, 46, 28), c0, [0.05, 0.25, 0.25]); b.geo(G.sph, xf(0, 14, 0, 0, 0, 0, 14, 12, 12), c2, glow); for (const s of [-1, 1]) b.geo(G.sphL, xf(20, 26, s * 8, 0, 0, 0, 4, 5, 4), rgb('#14201a'), MAT.hair); }, 'body', 0, 0, 0); }
    else if (K === 'bat') { mk((b) => { b.geo(G.sph, xf(0, 0, 0, 0, 0, 0, 12, 14, 11), c0, MAT.fur); b.geo(G.sph, xf(8, 12, 0, 0, 0, 0, 8, 8, 8), c0, MAT.fur); for (const s of [-1, 1]) { b.geo(G.cone5, xf(6, 22, s * 4, 0, 0, 0, 3, 9, 2.5), c1, MAT.fur); b.geo(G.sphL, xf(14, 14, s * 3.5, 0, 0, 0, 1.6, 1.6, 1.6), c2, glow); } }, 'body', 0, 40, 0);
      for (const s of [-1, 1]) mk((b) => { b.geo(G.box, xf(0, 0, s * 26, 0, 0, 0, 22, 1.5, 48), c1, MAT.leather); b.geo(G.cyl8, xf(8, 0, s * 26, Math.PI / 2, 0, 0, 1.5, 50, 1.5), c0, MAT.fur); }, s > 0 ? 'wr' : 'wl', 0, 44, s * 6); }
    else if (K === 'golem') { mk((b) => { b.geo(G.box, xf(0, 0, 0, 0, 0, 0.08, 46, 56, 40), c0, MAT.stone); b.geo(G.box, xf(4, 40, 0, 0, 0, 0, 26, 22, 24), c0, MAT.stone); b.geo(G.box, xf(17.5, 42, 0, 0, 0, 0, 1, 5, 16), c2, glow); b.geo(G.sph, xf(12, 4, 0, 0, 0, 0, 9, 9, 9), c2, glow); for (const s of [-1, 1]) b.geo(G.box, xf(-4, 26, s * 24, 0.2 * s, 0, 0, 30, 16, 16), c1, MAT.stone); }, 'body', 0, 92, 0);
      for (const s of [-1, 1]) { mk((b) => { b.geo(G.box, xf(0, -26, 0, 0, 0, 0, 16, 52, 16), c1, MAT.stone); b.geo(G.box, xf(4, -56, 0, 0, 0, 0, 22, 18, 20), c0, MAT.stone); }, s > 0 ? 'ar' : 'al', 0, 116, s * 32); mk((b) => { b.geo(G.box, xf(0, -32, 0, 0, 0, 0, 20, 64, 20), c1, MAT.stone); }, s > 0 ? 'lr' : 'll', 0, 64, s * 13); } }
    else { mk((b) => { b.geo(G.cone, xf(0, 22, 0, 0, 0, 0, 22, 62, 20), c0, [0, 0.4, 0.55]); b.geo(G.sph, xf(2, 58, 0, 0, 0, 0, 13, 15, 13), c0, [0, 0.4, 0.6]); for (const s of [-1, 1]) b.geo(G.sphL, xf(13, 60, s * 5, 0, 0, 0, 2.6, 3.2, 2.6), c2, [0, 0.4, 3]); }, 'body', 0, 30, 0); }
    stage.scene.add(this.g); this.ph = 0; this.tip = new T.Vector3(); this.hip = new T.Vector3(); this.flash = 0; this.fl = new T.Vector3(1, 0.9, 0.85); this.P = { hip: this.hip, head: this.hip, neck: this.hip };
  }
  hurt(k) { this.flash = Math.max(this.flash, k); }
  update(X, Y, Z, dt, gdt, time) {
    const f = this.f, g = this.g, P = this.parts, K = this.kind, s = PX * (f.sc || 1), dead = f.dead, atk = f.st === 'atk', hit = f.st === 'hit', u = atk && f.mv ? clamp(f.t / Math.max(0.05, f.mv.a1 || 0.3), 0, 1) : 0, sw = Math.sin(u * Math.PI);
    g.position.set(X, Y, Z); g.scale.setScalar(s); this.fc = this.fc === undefined ? f.face : this.fc + (f.face - this.fc) * Math.min(1, dt * 12); g.rotation.y = this.fc >= 0 ? -(1 - this.fc) * Math.PI / 2 : Math.PI + (1 + this.fc) * Math.PI / 2;
    this.ph += gdt * (2 + Math.abs(f.vx || 0) * 0.028); const ph = this.ph, run = f.ground !== false && Math.abs(f.vx || 0) > 20 ? 1 : 0;
    this.dk = (this.dk || 0) + ((dead ? 1 : 0) - (this.dk || 0)) * Math.min(1, dt * 5); g.rotation.z = this.dk * Math.PI / 2 * 0.95 * (K === 'spirit' || K === 'slime' ? 0 : 1); g.rotation.x = hit ? Math.sin(time * 40) * 0.06 : 0;
    if (K === 'wolf') { const b = P.body; b.rotation.z = -sw * 0.22 + (hit ? 0.15 : 0); b.position.x = sw * 20; b.position.y = 44 + Math.sin(ph * 2) * 2 * run; for (let i = 0; i < 4; i++) { const l = P['l' + i], q = (i === 0 || i === 3 ? 0 : Math.PI); l.rotation.z = Math.sin(ph + q) * 0.55 * run + (atk && i < 2 ? -sw * 0.5 : 0); } }
    else if (K === 'slime') { const b = P.body, q = 1 + Math.sin(ph * 1.6) * 0.08 + sw * 0.25 - (hit ? 0.15 : 0); b.scale.set(1 / Math.sqrt(q) + sw * 0.25, q, 1 / Math.sqrt(q)); b.position.x = sw * 18; if (dead) b.scale.multiplyScalar(Math.max(0.01, 1 - this.dk)); }
    else if (K === 'bat') { const fl = Math.sin(time * 18) * 0.8; P.wl.rotation.x = fl; P.wr.rotation.x = -fl; P.body.position.x = P.wl.position.x = P.wr.position.x = sw * 22; g.position.y += Math.sin(time * 4) * 0.05; }
    else if (K === 'golem') { P.body.rotation.z = -sw * 0.18; P.ar.rotation.z = -sw * 2.2 + Math.sin(ph) * 0.3 * run; P.al.rotation.z = -sw * 1.6 - Math.sin(ph) * 0.3 * run; P.lr.rotation.z = Math.sin(ph) * 0.45 * run; P.ll.rotation.z = -Math.sin(ph) * 0.45 * run; }
    else { P.body.position.y = 30 + Math.sin(time * 2.6) * 6; P.body.position.x = sw * 26; P.body.rotation.z = -sw * 0.3; }
    this.hip.set(X, Y + (K === 'golem' ? 0.9 : 0.45) * (f.sc || 1), Z); this.tip.set(X + (f.face || 1) * 0.5 * (f.sc || 1), Y + 0.4, Z);
    this.flash = Math.max(0, this.flash - dt * 7); const U = this.mat.u; if (U) { U.uFlash.value.copy(this.fl).multiplyScalar(this.flash); if (f.boss || f.elite) U.uGlow.value = 1.3 + 0.2 * Math.sin(time * 5); }
    g.visible = !(f.vanish || f.gone) && !(dead && this.dk > 0.98 && K === 'slime');
  }
  show(on) { this.g.visible = on; this.hide = !on; }
  setLook(look) { if (this.mat) this.mat.dispose(); this.mat = surface(look, { rim: 0.8, glow: 1.2 }); this.g.traverse((m) => { if (m.isMesh) m.material = this.mat; }); }
  dispose(stage) { stage.scene.remove(this.g); this.g.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); this.mat.dispose(); }
}

// ---------- mộc nhân phòng tập (f.post): cọc gỗ + thân rơm + tay đòn, lắc khi trúng như paint.js drawPost/postStep ----------
// (trước đây dùng thân người võ phục chàm như "bạn tập" → không giống bản 2D; cọc dựng lại hình ở đây, lưới chung cho mọi mộc nhân)
let POSTG = null;
function postGeo() {
  if (POSTG) return POSTG; const mk = (fn) => { const b = new Builder(false); fn(b); return b.build(); };
  const wood = rgb('#6a4a30'), woodD = rgb('#4a3626'), woodB = rgb('#5a4230'), straw = rgb('#b8985a'), strawD = rgb('#9a7a40'), rope = rgb('#5a3e22'), red = rgb('#8a2a24'), cream = rgb('#d8c8a0'), ind = rgb('#2e3a56'), STRAW = [0, 0.95, 0];
  const base = mk((b) => { b.geo(G.box, xf(0, 3, 0, 0, 0, 0, 84, 6, 12), woodB, MAT.wood); b.geo(G.box, xf(0, 3.2, 0, 0, Math.PI / 2, 0, 66, 6.4, 11), woodD, MAT.wood); b.geo(G.cyl8, xf(0, 11, 0, 0, 0, 0, 9, 10, 9), woodD, MAT.wood); });
  const body = mk((b) => { b.geo(G.cyl, xf(0, 72, 0, 0, 0, 0, 4.6, 122, 4.6), wood, MAT.wood); // cọc (gốc ở pivot y = 14 → đặt tương đối)
    b.loft([{ y: 46, rx: 12, rz: 11, c: strawD, m: STRAW }, { y: 50, rx: 14.5, rz: 13, c: straw, m: STRAW }, { y: 70, rx: 15.5, rz: 14, c: straw, m: STRAW }, { y: 94, rx: 18.5, rz: 16, c: straw, m: STRAW }, { y: 110, rx: 19, rz: 16.5, c: straw, m: STRAW }, { y: 118, rx: 12, rz: 11, c: strawD, m: STRAW }], 16);
    for (const [y, r] of [[107, 18.9], [86, 17.6], [64, 15.4]]) b.geo(G.tor, xf(0, y, 0, Math.PI / 2, 0, 0, r, r, 9), rope, MAT.leather);
    b.geo(G.box, xf(17.2, 75, 0, 0, 0, -0.08, 1.4, 15, 15), red, MAT.cloth); b.geo(G.cyl8, xf(18.2, 75.5, 0, 0, 0, Math.PI / 2, 3.4, 1, 3.4), cream, MAT.cloth); b.geo(G.cyl8, xf(18.8, 75.5, 0, 0, 0, Math.PI / 2, 1.6, 1, 1.6), red, MAT.cloth);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.geo(G.cone5, xf(Math.cos(a) * 11, 42, Math.sin(a) * 10, Math.PI, 0, 0, 2.2, 9, 2.2), strawD, STRAW); }
    b.geo(G.box, xf(0, 120, 0, 0, 0, 0, 10, 5, 10), rope, MAT.wood); });
  const head = mk((b) => { b.geo(G.sph, xf(0, 16, 0, 0, 0, 0, 12, 13.5, 12), straw, STRAW); b.geo(G.tor, xf(0, 20, 0, Math.PI / 2, 0, 0, 12.4, 12.4, 14), ind, MAT.cloth); b.geo(G.box, xf(0, 2, 0, 0, 0, 0, 10, 5, 10), rope, MAT.wood); });
  const tail = mk((b) => { b.geo(G.box, xf(-8, 0, 0, 0, 0, 0, 16, 3.2, 1.4), ind, MAT.cloth); b.geo(G.box, xf(-6, -4, 2, 0, 0, -0.5, 12, 2.6, 1.2), ind, MAT.cloth); });
  const arm = mk((b) => { b.geo(G.cyl8, xf(17, 0, 0, 0, 0, Math.PI / 2, 3, 34, 3), wood, MAT.wood); b.geo(G.sph, xf(29, 0, 0, 0, 0, 0, 7.5, 5.6, 5.6), straw, STRAW); for (const x of [25, 31]) b.geo(G.tor, xf(x, 0, 0, 0, Math.PI / 2, 0, 5.4, 5.4, 6), rope, MAT.leather); });
  return (POSTG = { base, body, head, tail, arm });
}
class Post3 {
  constructor(stage, f, look) {
    this.f = f; this.v = {}; const Gm = postGeo(); this.mat = surface(look, { rim: 0.5 }); const M = (g) => { const m = new T.Mesh(g, this.mat); m.castShadow = true; m.receiveShadow = true; return m; };
    this.g = new T.Group(); this.g.add(M(Gm.base)); const piv = this.piv = new T.Group(); piv.position.y = 14; this.g.add(piv); const body = M(Gm.body); body.position.y = 0; piv.add(body);
    const hd = this.hd = new T.Group(); hd.position.y = 120; hd.add(M(Gm.head)); piv.add(hd); this.tails = []; for (const z of [-3, 3]) { const t = new T.Group(); t.position.set(-11, 20, z); t.add(M(Gm.tail)); hd.add(t); this.tails.push(t); }
    this.arms = []; for (const s of [-1, 1]) { const a = new T.Group(); a.position.set(6, 100, s * 7); a.rotation.y = s * 0.32; a.add(M(Gm.arm)); piv.add(a); this.arms.push(a); }
    stage.scene.add(this.g); this.hip = new T.Vector3(); this.head = new T.Vector3(); this.tip = new T.Vector3(); this.P = { hip: this.hip, neck: this.head, head: this.head }; this.flash = 0; this.fl = new T.Vector3(1, 0.9, 0.8);
  }
  hurt(k) { this.flash = Math.max(this.flash, k); }
  update(X, Y, Z, dt, gdt, time) {
    const f = this.f, v = this.v, s = PX * (f.sc || 1); try { postStep(f, v, gdt || 0); } catch (e) { /* */ } const pw = v.pw || 0, pa = v.pa || 0, g = this.g;
    g.position.set(X, Y, Z); g.scale.setScalar(s); g.rotation.y = f.face >= 0 ? 0 : Math.PI;
    this.piv.rotation.z = -pw; this.arms[0].rotation.z = pa * 0.5 + 0.08; this.arms[1].rotation.z = -pa * 0.5 + 0.04; this.hd.rotation.z = -(pw * 0.6 + pa * 0.1);
    const sw = Math.sin(time * 2.2 + (f.home || 0)) * 0.12 + pw * 1.6 + pa * 0.3; for (let i = 0; i < 2; i++) { this.tails[i].rotation.z = -0.35 + sw * (i ? 0.8 : 1); this.tails[i].rotation.y = (i ? -0.25 : 0.25); }
    this.hip.set(X, Y + 0.9 * (f.sc || 1), Z); this.head.set(X, Y + 1.4 * (f.sc || 1), Z); this.tip.set(X + (f.face || 1) * 0.3, Y + 1, Z);
    this.flash = Math.max(this.flash - dt * 7, (v.poH || 0) * 0.4); const U = this.mat.u; if (U && U.uFlash) U.uFlash.value.copy(this.fl).multiplyScalar(this.flash);
    g.visible = !this.hide && !(f.vanish || f.gone);
  }
  show(on) { this.g.visible = on; this.hide = !on; }
  setLook(look) { if (this.mat) this.mat.dispose(); this.mat = surface(look, { rim: 0.5 }); this.g.traverse((m) => { if (m.isMesh) m.material = this.mat; }); }
  dispose(stage) { stage.scene.remove(this.g); this.mat.dispose(); } // lưới dùng chung (postGeo) – không huỷ
}

// ---------- đấu trường mặc định: Đền Hoàng Hôn của bộ kit cho mọi bản đồ (env.buildArena thay được) ----------
function kitArena(stage) { const t = new Temple(stage); return { group: t.g, floorY: 0, bounds: { x0: -11, x1: 11 }, kit: t, update(dt, time, cam, mid) { t.update(time, dt, cam, mid); }, setQ(q) { t.setQ(q); }, setLook(L) { t.setLook(L); }, feet(a, b) { t.feet(a, b); }, dispose() { stage.scene.remove(t.g); } }; }

// có giáp đầu (mũ/mão/vương miện của arm) → thân không kèm nón lá / búi tóc
const headArmor = (f) => { const A = PARTS.arm; if (!A || !A.isHead) { const g = f.gear; if (!g || !g.length || !ARMOR) return false; return g.some((id) => ARMOR[id] && ARMOR[id].slot === 'head'); } return A.isHead(f); };
const ZM = new T.Matrix4().makeScale(0, 0, 0);
// đoạn thẳng a→b cắt hộp (phép thử phiến, không cấp phát)
function segBox(a, b, bb) { let t0 = 0, t1 = 1; for (let i = 0; i < 3; i++) { const k = i === 0 ? 'x' : i === 1 ? 'y' : 'z', d = b[k] - a[k], lo = bb.min[k], hi = bb.max[k]; if (Math.abs(d) < 1e-6) { if (a[k] < lo || a[k] > hi) return false; continue; } let u = (lo - a[k]) / d, v = (hi - a[k]) / d; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return false; } return t1 > 0.02 && t0 < 0.95; }
const Q_ORDER = ['thap', 'vua', 'cao', 'sieu'];
const OWN = { shake: 1, hit: 1, parry: 1, clash: 1, gbreak: 1, rage: 1, counter: 1, die: 1 };
export function createView3D(canvas, battle, o = {}) { return new View3D(canvas, battle, o); }

export class View3D {
  constructor(canvas, b, o = {}) {
    this.o = o; this.canvas = canvas; const st = this.stage = new Stage(canvas); // ném lỗi khi không có WebGL2 → main.js giữ bản 2D
    st.look = null; st.setLook(o.look && LOOKS[o.look] ? o.look : 'vohiep'); this.qAuto = !o.q || o.q === 'auto';
    // bậc khởi đầu theo loại máy (đã học từ phiên trước nếu có); bộ điều chỉnh riêng (gov.js) thay cho Stage.govern: hạ độ phân giải trước, hạ bậc sau, không tự nâng bậc
    const dc = this.dev = startQ({ ...(o.dev || {}), gl: st.r.getContext() }); st.setQuality(this.qAuto ? dc.q : o.q); st.auto = false; if (this.qAuto && dc.learned) st.scale = Math.max(st.q.minPx, dc.scale);
    this.gov = new Gov(st, { cls: dc.cls }); this.gov.onDrop = (q) => { if (!this.qAuto) return false; this.setQuality(q, true); return true; }; // (đợt 43) bậc chọn tay → không hạ bậc, báo false để gov không nhảy độ phân giải lên lại this.cpuMs = 0; this.lostT = 0; this.dead = false; this.shaderErr = null; this.rm = RM();
    // WebGL: mất ngữ cảnh (máy thu hồi GPU khi nền / hết bộ nhớ) → chờ khôi phục; quá 4 s không về → main.js chuyển sang 2D. Lỗi biên dịch shader → ghi lại (main.js về 2D nếu lúc dựng)
    // (đợt 43) mất ngữ cảnh lặp lại (GPU/trình điều khiển sập vì quá tải – cả màn hình chớp, có khi trình duyệt đóng thẻ): lần 2 trong 3 phút → hạ một bậc, lần 3 → bỏ 3D (main.js về 2D)
    canvas.addEventListener('webglcontextlost', () => { const n = performance.now(); this.lostAt = n; this.lossT = (this.lossT || []).filter((t) => n - t < 180000); this.lossT.push(n); });
    canvas.addEventListener('webglcontextrestored', () => { this.lostAt = 0; this.restored = (this.restored || 0) + 1; this.envDirty = 1; if (this.lossT && this.lossT.length >= 2) this.degrade = this.lossT.length; });
    try { st.r.debug.onShaderError = (gl, prog, vs, fs) => { let m = ''; try { m = (gl.getShaderInfoLog(fs) || '') + (gl.getShaderInfoLog(vs) || '') + (gl.getProgramInfoLog(prog) || ''); } catch (e) { /* */ } this.shaderErr = (m || 'shader').slice(0, 300); console.warn('[3d] shader', this.shaderErr); }; } catch (e) { /* */ }
    this.cam = new Cam(st); this.kfx = new Fx(st); this.fx2 = null; this.env = null; this.envKey = null; this.envKit = null;
    if (PARTS.fx && PARTS.fx.createFx) { try { const WV = new T.Vector3(); this.fx2 = PARTS.fx.createFx(st.scene, { stage: st, PX, look: st.look, world: (x, y, z) => WV.set(x * PX, -y * PX, (z || 0) * PX), rigOf: (id) => { const e = this.byId.get(id); return e ? e.r : null; }, fighter: (id) => { const e = this.byId.get(id); return e ? e.f : null; }, battle: () => this.b, quality: st.qid, blood: o.blood !== false }); } catch (e) { console.warn('[3d] fx', e); this.fx2 = null; } }
    this.ents = new Map(); this.byId = new Map(); this.pool = []; this.slots = []; this.now = 0; this.chroma = 0; this.koed = false; this.marks = []; this.walls = []; this.platM = null; this.stats0 = { calls: 0, tris: 0 };
    this.pref = { shake: 1, flash: 1, blood: 1, nums: 1 }; this.kfx.k = st.q.part; this.setBattle(b, o.map, o);
  }
  // ---- trận mới / hiệp mới: giữ ngữ cảnh GL, giữ rig trong bể, dựng lại đấu trường khi đổi bản đồ ----
  setBattle(b, mapId, o = {}) {
    this.b = b; this.mapId = mapId || (b.map && b.map.id) || 'temple'; this.koed = false; this.kind = o.kind || this.kind;
    for (const [f, e] of this.ents) this.free(f, e); this.ents.clear(); this.byId.clear(); this.kfx.reset(); if (this.fx2 && this.fx2.reset) this.fx2.reset();
    const key = o.arena || this.mapId; if (key !== this.envKey) this.buildEnv(key, b);
    this.buildPlats(b); this.cam.yaw = null; this.cam.farK = 1; if (o.intro && b.t === 0) this.cam.intro(); else this.cam.mode = 'fight';
    this.stage.u.desat = 0; this.stage.u.fade = 1; this.stage.u.red = 0;
  }
  buildEnv(key, b) {
    const st = this.stage; if (this.env && this.env !== this.envKit) { try { this.env.dispose(); } catch (e) { /* */ } } this.env = null;
    if (PARTS.env && PARTS.env.buildArena) { try { this.env = PARTS.env.buildArena(key, st.look, { stage: st, W: b.W, plats: b.plats || [], hz: b.hz, quality: st.q }); if (this.env && this.env.group && !this.env.group.parent) st.scene.add(this.env.group); if (this.env && PARTS.env.applyLights) this.relight(); } catch (e) { console.warn('[3d] env', key, e); this.env = null; } }
    if (this.envKit) this.envKit.group.visible = !this.env;
    if (!this.env) { if (!this.envKit) this.envKit = kitArena(st); this.envKit.group.visible = true; this.env = this.envKit; }
    this.envKey = key; this.occ = null; if (this.warmed) this.warm();
  }
  // (đợt 36) vật cảnh tiền cảnh (miếu, cột, cây… nằm giữa máy quay và đường đấu) che võ sĩ → tạm ẩn khi đang che, hiện lại khi hết che 0,4 s.
  // Chỉ xét lưới đứng trước đường đấu (tâm z > 1,6 m), không phải lưới gộp cả sân; kiểm mỗi khung (nhiều vật: 2 khung một lần), tia tới cổ + hông ≤ 4 võ sĩ đang đánh.
  occlude(L, now) {
    const env = this.env; if (!env || !env.group) return; let O = this.occ;
    if (!O) { O = this.occ = []; env.group.updateMatrixWorld(true); const bb = new T.Box3(), m = new T.Matrix4(); const ok = (b) => !b.isEmpty() && (b.min.z + b.max.z) / 2 > 1.6 && b.max.y > 0.6 && b.max.x - b.min.x < 14 && b.min.z < 9;
      env.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.visible) return;
        if (o.isInstancedMesh) { if (o.count > 400) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); bb.copy(o.geometry.boundingBox).applyMatrix4(m); if (ok(bb)) O.push({ o, i, bb: bb.clone(), off: 0, t: 0, m0: new T.Matrix4() }); } return; }
        bb.setFromObject(o); if (ok(bb)) O.push({ o, bb: bb.clone(), off: 0, t: 0 }); }); }
    if (!O.length || (O.length > 40 && (this._tk & 1))) return; const c = this.stage.cam.position; let k = 0;
    for (const it of O) { let hit = false; for (const f of L) { const e = this.ents.get(f); if (!e || !e.r.P) continue; const P = e.r.P; if ((P.neck && segBox(c, P.neck, it.bb)) || (P.hip && segBox(c, P.hip, it.bb))) hit = true; if (hit || ++k > 3) break; } k = 0;
      if (hit) { it.t = now; if (!it.off) { it.off = 1; if (it.m0) { it.o.getMatrixAt(it.i, it.m0); it.o.setMatrixAt(it.i, ZM); it.o.instanceMatrix.needsUpdate = true; } else { it.vis = it.o.visible; it.o.visible = false; } } }
      else if (it.off && now - it.t > 0.4) { it.off = 0; if (it.m0) { it.o.setMatrixAt(it.i, it.m0); it.o.instanceMatrix.needsUpdate = true; } else it.o.visible = it.vis !== false; } }
  }
  // ánh sáng riêng từng đấu trường (env.applyLights) → dựng lại vật liệu rig/hiệu ứng cho viền sáng đúng màu
  relight() { const st = this.stage, A = this.env; st.look = PARTS.env.applyLights(st, A.lights, A.env) || st.look; const L = st.look; for (const [, e] of this.ents) e.r.setLook(L); for (const p of this.pool) p.r.setLook(L); this.kfx.setLook(L); if (this.fx2 && this.fx2.setLook) this.fx2.setLook(L); this.lit = 1; }
  // bệ đứng: khối đá đơn giản nếu đấu trường không tự dựng (env trả về plats: true)
  buildPlats(b) {
    const st = this.stage; if (this.platM) { st.scene.remove(this.platM); this.platM.geometry.dispose(); this.platM = null; } const P = b.plats || []; if (!P.length || (this.env && this.env.plats)) return;
    const B = new Builder(false), stone = rgb('#6a5e58'), trim = rgb('#a8803e'), wood = rgb('#4a3226'); for (const [x, y, w] of P) { const X = x * PX, Y = -y * PX; B.geo(G.box, xf(X, Y - 0.08, 0, 0, 0, 0, w * PX, 0.16, 1.5), stone, MAT.stone); B.geo(G.box, xf(X, Y - 0.005, 0, 0, 0, 0, w * PX + 0.04, 0.03, 1.54), trim, MAT.gold); for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) B.geo(G.cyl8, xf(X + s * (w * PX / 2 - 0.12), (Y - 0.16) / 2, z, 0, 0, 0, 0.06, Math.max(0.05, Y - 0.16), 0.06), wood, MAT.wood); }
    this.platM = new T.Mesh(B.build(), surface(st.look, { scene: 1, rim: 0.4 })); this.platM.castShadow = this.platM.receiveShadow = true; st.scene.add(this.platM);
  }
  // ---- rig cho một võ sĩ: lấy từ bể (cùng thân + phe) hoặc dựng mới ----
  slot() { let i = this.slots.indexOf(false); if (i < 0) { i = this.slots.length; this.slots.push(true); } else this.slots[i] = true; const fx = this.kfx; while (fx.tr.length <= i) fx.tr.push(new fx.tr[0].constructor(fx.scene)); return i; }
  // (đợt 40) thân theo ngoại hình: đổi look (thẻ Ngoại hình, xem trước) → dựng lại rig; bể rig chỉ dùng lại khi cùng ngoại hình
  ent(f) {
    let e = this.ents.get(f); if (e) { if (e.beast || e.lkRef === f.look) return e; e.lkRef = f.look; if (lookKey3(f.look) === e.lk) return e; this.drop(f, e); }
    const st = this.stage, side = sideOf(f), beast = !!f.beast || !!f.post, cap = !beast && headArmor(f), lk = beast ? '' : lookKey3(f.look), key = beast ? 'B:' + (f.post ? 'post' : f.beast) : clsOf(f) + side + (cap ? 'c' : '') + (lk ? '|' + lk : ''); let r = null;
    const pi = this.pool.findIndex((p) => p.key === key && (beast || p.r.side === side)); if (pi >= 0 && !beast) { r = this.pool[pi].r; this.pool.splice(pi, 1); r.retarget(f); }
    if (!r && f.post) r = new Post3(st, f, st.look);
    if (!r && beast) { const sp = PARTS.arm && PARTS.arm.buildBeast3D; if (sp) { try { const bo = sp({ beast: f.beast, boss: !!f.boss, col: f.col, sc: f.sc }, { look: st.look, stage: st }); if (bo && bo.group) { if (!bo.group.parent) st.scene.add(bo.group); const hip = new T.Vector3(); r = { ext: bo, f, P: { hip, neck: hip, head: hip }, tip: bo.tip || new T.Vector3(), base: hip, hurt(k, c) { if (bo.hurt) bo.hurt(k, c); }, show(on) { bo.group.visible = on; }, setLook(L) { if (bo.setLook) bo.setLook(L); },
      update(X, Y, Z, dt, gdt, now) { bo.update(f, X, Y, Z, 0, dt, gdt, now); hip.set(X, Y + 0.5 * (f.sc || 1), Z); }, dispose() { bo.dispose(); } }; } } catch (er) { console.warn('[3d] beast', er); } } if (!r) r = new Beast3(st, f, st.look); }
    if (!r) { r = new Rig(st, f, clsOf(f), side, { vis: this.o.vis, wopts: this.o.wopts, cap }); this.dress(r); }
    else if (!beast && r.dress !== undefined) this.dress(r);
    e = { f, r, key, beast, lk, lkRef: f.look, slot: beast ? -1 : this.slot(), seen: 0 }; if (e.slot >= 0) this.kfx.tr[e.slot].look(st.look, side); this.ents.set(f, e); this.byId.set(f.id, e);
    if (f.clone && r.mat && r.mat.u) { e.ghost = 1; } return e;
  }
  // giáp / khiên tay trái / áo choàng (arm.dressRig): mặc lại mỗi khi rig đổi chủ
  dress(r) { const A = PARTS.arm; if (r.dress && r.dress.dispose) { try { r.dress.dispose(); } catch (er) { /* */ } } r.dress = null; if (!A || !A.dressRig) return; try { r.dress = A.dressRig(r) || null; } catch (er) { this.err('dress', er); } }
  drop(f, e) { if (e.slot >= 0) { this.slots[e.slot] = false; const t = this.kfx.tr[e.slot]; t.a.length = 0; t.m.visible = false; } if (this.kfx.wards[e.slot]) this.kfx.wards[e.slot].visible = false; try { e.r.dispose(); } catch (er) { this.err('drop', er); } this.ents.delete(f); if (this.byId.get(f.id) === e) this.byId.delete(f.id); }
  free(f, e) { if (e.slot >= 0) { this.slots[e.slot] = false; const t = this.kfx.tr[e.slot]; t.a.length = 0; t.m.visible = false; } if (this.kfx.wards[e.slot]) this.kfx.wards[e.slot].visible = false;
    if (e.beast || e.r.ext) { if (e.r.dispose.length) e.r.dispose(this.stage); else e.r.dispose(); return; } e.r.show(false); const d = e.r.dress; if (d) { try { if (d.dispose) d.dispose(); } catch (er) { /* */ } e.r.dress = null; } // giáp (lưới riêng trong cảnh, không thuộc rig) phải gỡ theo – không thì nằm lại giữa sàn ở tư thế cuối
    if (this.pool.length < 14) this.pool.push(e); else e.r.dispose(); }
  // đám đông (> 5 võ sĩ): chỉ người chơi + 4 người gần nhất đổ bóng → giữ < 300k tam giác, < 150 lượt vẽ khi đội/sinh tồn đông
  lod(p1) { const n = this.ents.size, cx = p1 ? p1.x : 0; let L = this._lod || (this._lod = []); L.length = 0; for (const [f, e] of this.ents) if (!e.beast) L.push(e); if (n > 5) L.sort((a, b) => Math.abs(a.f.x - cx) - Math.abs(b.f.x - cx));
    for (let i = 0; i < L.length; i++) { const e = L[i], on = n <= 5 || i < 5 || e.f === p1; if (e.sh === on) continue; e.sh = on; const r = e.r; for (const m of [r.mesh, r.wpn, r.dress && r.dress.mesh]) if (m) m.traverse((o) => { if (o.isMesh) o.castShadow = on; }); } }
  // ---- sự kiện từ lõi trận (gọi cho mọi phần tử b.ev sau mỗi bước) ----
  event(e) {
    const b = this.b; if (!b) return; let hint = null; if (this.fx2) { try { hint = this.fx2.ev(e); } catch (er) { this.err('fx.ev', er); } } if (this.env && this.env.ev && this.env !== this.envKit) { try { this.env.ev(e); } catch (er) { this.err('env.ev', er); } }
    const src = e.f != null ? this.byId.get(e.f) : null, sf = src ? src.f : null, z = e.z !== undefined ? e.z : sf ? sf.z || 0 : 0, x = e.x !== undefined ? e.x : sf ? sf.x : 0, P = O; P.x = x * PX; P.z = z * PX; DIR.x = 1; DIR.z = 0; CTX.yaw = 0; const cam = this.cam, pf = this.pref;
    if (hint) { if (hint.hurt && pf.flash) { const h = this.byId.get(hint.hurt.f); if (h && h.r.hurt) h.r.hurt(hint.hurt.k || 0.5, hint.hurt.c); } if (hint.flash && pf.flash) this.chroma = Math.max(this.chroma, hint.flash * 0.8); if (hint.chroma && pf.flash) this.chroma = Math.max(this.chroma, hint.chroma); if (!OWN[e.k]) { if (hint.shake) cam.shake(hint.shake); if (hint.kick) cam.kick(hint.kick); } }
    switch (e.k) {
      case 'shake': cam.shake(e.v || 3); return;
      case 'hit': { const F = e.force || (e.big ? 0.7 : 0.3), y = clamp(-(e.y || -90) * PX, 0.1, 4), d = e.dir || 1; if (!this.fx2) this.kfx.hit(P.x, y, P.z, d, 0, F, e.ch || e.pun, e.leg, e.c); if (src && pf.flash) src.r.hurt(0.35 + F * 0.5); cam.shake(2 + F * 9); cam.kick(F * 0.9); if ((e.big || F > 0.6) && pf.flash) { const k = this.ents.size > 2 && sf && this.p1 && sf !== this.p1 && e.by !== (this.p1 && this.p1.id) ? 0.35 : 1; this.chroma = Math.max(this.chroma, (0.5 + F * 0.5) * k); } return; }
      case 'parry': cam.shake(7); cam.kick(0.8); break; case 'clash': cam.shake(6); break; case 'gbreak': cam.shake(8); break; case 'rage': cam.kick(1); break; case 'counter': cam.kick(0.6); break;
      case 'die': if (src && src.f.main) cam.shake(6); break;
    }
    if (!this.fx2) { try { this.kfx.ev(e, P, DIR, CTX); } catch (er) { this.err('kfx.ev', er); } }
  }
  err(w, e) { const k = w + (e && e.message); if (!this._er) this._er = new Set(); if (this._er.has(k) || this._er.size > 10) return; this._er.add(k); console.warn('[3d] ' + w, e); }
  // ---- một khung hình. opt: { focus:[f], p1, paused, slowmo } ----
  render(alpha, dt, opt = {}) {
    const b = this.b, st = this.stage; if (!b) return; if (st.lost) { if (this.lostAt && performance.now() - this.lostAt > 4000) this.dead = true; return; }
    if (this.degrade) { const k = this.degrade, i = Q_ORDER.indexOf(st.qid); this.degrade = 0; if (k >= 3) { this.dead = true; return; } if (i > 0) { console.warn('[3d] mất ngữ cảnh WebGL lặp lại → hạ bậc', Q_ORDER[i - 1]); this.setQuality(Q_ORDER[i - 1], true); if (this.qAuto && this.gov) this.gov.learn(); } }
    const t0 = performance.now();
    const paused = !!opt.paused, frozen = b.hitstop > 0, slow = b.slow > 0 ? 0.3 : 1, rdt = paused ? 0 : dt, gdt = paused || frozen ? 0 : dt * slow; this.now += rdt;
    if (!paused) { st.govern(dt * 1000); if (opt.live) this.gov.tick(opt.raw || dt, this.cpuMs, opt.vs || 0); } this.p1 = opt.p1 || null;
    this.kfx.frameStart(); const now = this.now, pf = this.pref; this.kfx.blood = pf.blood ? 1 : 0; this.rm = RM(); this.cam.shakeK = pf.shake * (this.rm ? 0.35 : 1);
    // võ sĩ
    let tick = (this._tk = (this._tk || 0) + 1); for (const f of b.f) { if (skipF(f)) continue; const e = this.ent(f); e.seen = tick; const r = e.r, X = (f.rx != null ? f.rx : f.x) * PX, Y = -(f.ry != null ? f.ry : f.y) * PX, Z = (f.z || 0) * PX;
      if (e.beast) { try { r.update(X, Y, Z, rdt, gdt, now); } catch (er) { this.err('beast', er); } continue; }
      if (f.w && f.w.id !== r.wid) { r.setWeapon(f.w); if (r.dress && r.dress.setWeapon) { try { r.dress.setWeapon(f.w); } catch (er) { this.err('dress.w', er); } } }
      // chiêu xong (paint.js castRecover đặt v.cid = null, v.wS về 0) nhưng v.cStow vẫn giữ chỗ cất → rig.js cứ để vũ khí ở hông/sau lưng
      // trong khi võ sĩ đánh như đang cầm. Bản 2D chỉ vẽ chỗ cất khi v.wS > 0,01 → xoá dấu cất khi chiêu đã hết hẳn.
      { const v = r.v; if (v && v.cStow && (v.cid == null || v.castPh === 4) && !(v.wS > 0.01)) v.cStow = null; }
      try { r.update(X, Y, Z, 0, rdt * slow, gdt, now); } catch (er) { this.err('rig', er); continue; } if (r.dress && r.dress.update) r.dress.update(rdt, now);
      if (e.ghost && r.mat.u) r.mat.u.uFlash.value.set(0.1, 0.2, 0.42);
      const m = f.mv, tr = this.kfx.tr[e.slot], on = !frozen && f.st === 'atk' && m && !m.leg && !m.nohit && f.t > m.a0 * 0.55 && f.t < m.a1 + 0.05 && !r.hide;
      if (this.fx2 && this.fx2.trail) { try { this.fx2.trail(f, r, on, now); } catch (er) { this.err('fx.trail', er); } } else { if (on) tr.push(r.tip, r.base, now, r.P.neck); tr.update(now - (frozen ? rdt * 0.6 : 0), r.cls === 'bua' ? 0.17 : 0.13, st.look.toon ? 1 : 0.85); }
      this.kfx.ward(e.slot, r, !!(f.fx && f.fx.shield) && !f.dead && !r.hide, rdt);
      if (r.thud > 0) { this.kfx.dust(r.P.hip.x, r.P.hip.z, 8, 1.4); r.thud = 0; if (this.o.sfx) this.o.sfx('fall'); } if (r.clank) { r.clank = 0; if (this.o.sfx) this.o.sfx('block'); }
      if (f.fx && f.fx.rage > 0 && Math.random() < rdt * 26) { const c = this.kfx.col('#ff6a3a', 2.4); this.kfx.glow(r.P.hip.x + (Math.random() - 0.5) * 0.5, 0.2 + Math.random(), r.P.hip.z + (Math.random() - 0.5) * 0.5, 0, 1.6, 0, 0.5, 0.05, 0.01, c[0], c[1], c[2], 0.9, 1, 0.5, 0, 5); } }
    for (const [f, e] of this.ents) if (e.seen !== tick) { this.ents.delete(f); this.byId.delete(f.id); this.free(f, e); }
    this.lod(opt.p1);
    // đạn / chiêu bay
    for (const p of b.p) { _v.set((p.x || 0) * PX, -(p.y || 0) * PX, (p.z || 0) * PX); this.muzzleFix(p); if (this.fx2 && this.fx2.proj) { try { this.fx2.proj(p, _v, gdt); } catch (er) { this.err('fx.proj', er); } } else { try { this.kfx.proj(p, _v, 0, gdt); } catch (er) { this.err('kfx.proj', er); } } }
    this.drawMarks(b, now); this.drawWalls(b);
    if (this.fx2 && this.fx2.update) { try { this.fx2.update(gdt, rdt); } catch (er) { this.err('fx.update', er); } } this.kfx.frameEnd(gdt, rdt);
    // máy quay: khung hai đầu (mảng L dùng lại, không cấp phát mỗi khung) của nhóm đang đánh (1–1: hai người; đám đông: người ngoài cùng hai bên)
    let L = opt.focus; if (!L || !L.length) { L = this._fL || (this._fL = []); L.length = 0; for (const f of b.f) if (f.main && !f.dead) L.push(f); } let x0 = 1e9, x1 = -1e9, y0 = 0, y1 = 0, z0 = 0, z1 = 0, n = 0;
    let tall = 0; for (const f of L) { const e = this.ents.get(f); if (!e) continue; const h = e.r.P.hip, x = h.x; n++; const tt = (f.hh || 150) * (f.sc || 1) * PX; if (tt > tall) tall = tt; if (x < x0) { x0 = x; y0 = Math.max(0, -(f.ry != null ? f.ry : f.y) * PX); z0 = h.z; } if (x > x1) { x1 = x; y1 = Math.max(0, -(f.ry != null ? f.ry : f.y) * PX); z1 = h.z; } }
    if (!n) { x0 = -1; x1 = 1; } if (x1 - x0 < 0.6) { const m = (x0 + x1) / 2; x0 = m - 0.3; x1 = m + 0.3; } { const fL = opt.freeL || 0, fR = opt.freeR || 0; if (fL || fR) { // (đợt 36) vùng màn bị nút cảm ứng che (tỉ lệ bề ngang mỗi bên): khung cặp đấu vừa đúng phần trống còn lại
        const inner = x1 - x0 + 1.6, W = inner / Math.max(0.4, 1 - fL - fR); x0 -= fL * W - 0.45; x1 += fR * W - 0.45; } else { const sp = x1 - x0 + 1.4; x0 -= sp * (opt.padL || 0); x1 += sp * (opt.padR || 0); } } _a.set(x0, 0, z0 * 0.5); _b.set(x1, 0, z1 * 0.5); this.cam.farK = n > 2 ? 1.75 : 1;
    if (b.over && !this.koed && !b.noEnd) { this.koed = true; const lo = b.f.find((f) => f.main && f.dead && f.team !== b.winner) || b.f.find((f) => f.main && f.dead); const le = lo && this.ents.get(lo); if (le) this.cam.koShot(() => le.r.P.hip); if (pf.flash) this.chroma = 1; }
    if (!paused) this.cam.update(_a, _b, y0, y1, 0, rdt, now, tall); MID.x = (x0 + x1) / 2; MID.z = 0;
    // đấu trường
    const env = this.env; if (env) { if (env.feet) { const F = this._ft || (this._ft = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }]); let n2 = 0; for (const f of L) { const e = this.ents.get(f); if (!e) continue; const p = e.r.P.hip, o = F[n2]; o.x = p.x; o.z = p.z; o.y = Math.max(0, -(f.ry != null ? f.ry : f.y) * PX); if (++n2 === 2) break; } if (n2) { if (n2 < 2) { F[1].x = 99; F[1].y = F[1].z = 0; } env.feet(F[0], F[1]); } } try { env.update(rdt, now, st.cam, MID); if (env.wind && b.wind != null) env.wind(b.wind); } catch (er) { this.err('env.update', er); } }
    if (env && env !== this.envKit) { try { this.occlude(L, now); } catch (er) { this.err('occ', er); } }
    st.focusSun(MID.x, MID.z); if (this.bd) this.drawBackdrop(now);
    // hậu kỳ: loé màu khi trúng mạnh, đỏ viền khi máu thấp, nhạt màu lúc K.O. thua / hụt hơi
    this.chroma *= Math.exp(-rdt * 11); st.u.speed = Math.min(0.55, this.chroma * 0.7); /* nhoè tốc độ ngắn, nhẹ hơn (trước: cả khung nhoè liên tục khi chiêu dồn dập) */ const p1 = opt.p1, lowHp = p1 && !p1.dead && p1.hp < p1.maxHp * 0.25 && !b.over;
    st.u.red = lowHp ? 0.3 + 0.14 * Math.sin(now * 5) : 0; const lost = b.over && p1 && b.winner !== p1.team && !b.noEnd; st.u.desat += ((lost ? 0.55 : p1 && p1.tired ? 0.22 : 0) - st.u.desat) * Math.min(1, rdt * 5);
    st.u.fade = opt.fade != null ? opt.fade : 1;
    if (this.rm) st.u.speed = 0; // giảm chuyển động (cài đặt hệ thống): không nhoè tốc độ
    // (đợt 36) Thấp (hoặc đang chật vật ở độ phân giải tối thiểu): bản đồ bóng vẽ 1 khung / 2 – lượt bóng là ~40 % thời gian CPU của three
    // (vẽ lại mọi vật đổ bóng), bóng trễ 16 ms không thấy được ở 60 khung/giây
    { const sm = st.r.shadowMap, half = st.qid === 'thap' || (st.qid === 'vua' && st.scale <= st.q.minPx + 0.01); if (half) { sm.autoUpdate = false; if ((this._tk & 1) || this.shDirty !== st.qid) { sm.needsUpdate = true; this.shDirty = st.qid; } } else if (!sm.autoUpdate) sm.autoUpdate = true; }
    st.render(now); this.stats0.calls = st.sceneCalls; this.stats0.tris = st.sceneTris; this.cpuMs = performance.now() - t0;
  }
  // phông 2D đứng trong không gian 3D (Phiêu lưu: cổng trại, sạp hàng, lò rèn, NPC… của adv.js): vẽ vào một canvas rồi dán lên tấm phẳng
  // đặt sau đường đấu (Z = −0,6) → võ sĩ đứng TRƯỚC sạp/NPC, không bị hình 2D che. fn(ctx, WX, WY, z) như opt.under của bản 2D; vw(w) báo bề ngang canvas cho hàm cắt.
  setBackdrop(fn, vw) { this.bd = fn; this.bdVw = vw; if (!fn && this.bdM) this.bdM.visible = false; }
  drawBackdrop(now) {
    const st = this.stage; if (!this.bd) return; const hi = st.q.part >= 0.8, W = hi ? 2048 : 1024, H = hi ? 640 : 320;
    if (!this.bdM || this.bdC.width !== W) { if (this.bdM) { st.scene.remove(this.bdM); this.bdM.material.map.dispose(); this.bdM.material.dispose(); this.bdM.geometry.dispose(); } const c = this.bdC = document.createElement('canvas'); c.width = W; c.height = H; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      this.bdM = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); this.bdM.renderOrder = 4; this.bdM.frustumCulled = false; st.scene.add(this.bdM); this.bdT = -1; }
    this.bdM.visible = true; if (now - this.bdT < (hi ? 1 / 24 : 1 / 14)) return; this.bdT = now;
    const span = 24, s = W / span, hgt = H / s, Ytop = hgt - 0.6, X0 = Math.round((MID.x - span / 2) * 4) / 4, g = this.bdC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    const WX = (x) => (x * PX - X0) * s, WY = (y) => (Ytop + y * PX) * s; if (this.bdVw) this.bdVw(W); try { this.bd(g, WX, WY, s * PX); } catch (e) { this.err('backdrop', e); } if (this.bdVw) this.bdVw(0);
    this.bdM.material.map.needsUpdate = true; this.bdM.position.set(X0 + span / 2, Ytop - hgt / 2, -0.6); this.bdM.scale.set(span, hgt, 1);
  }
  // vạch cảnh báo (thiên thạch, nhảy giáng, vùng nổ…): vòng sáng đập trên sàn
  drawMarks(b, now) {
    const M = this.marks; let i = 0; for (const mk of b.marks || []) { let m = M[i]; if (!m) { m = M[i] = new T.Mesh(new T.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: new T.Color('#ff5a3a') })); m.renderOrder = 9; this.stage.scene.add(m); m._c = ''; }
      const c = mk.c || '#ff5a3a'; if (m._c !== c) { m.material.color.set(c); m._c = c; } const r = Math.max(0.3, (mk.w || 80) * PX * 0.5), k = mk._t0 ? clamp(1 - mk.t / mk._t0, 0, 1) : 0.5; m.position.set((mk.x || 0) * PX, 0.04, 0); m.scale.set(r, 1, Math.max(0.5, r * 0.55)); m.material.opacity = 0.35 + 0.4 * Math.abs(Math.sin(now * 10)) * (0.5 + k); m.visible = true; i++; }
    for (; i < M.length; i++) M[i].visible = false;
  }
  // tường đất (chiêu Tường): khối đá trồi lên, nứt theo máu
  drawWalls(b) {
    const W = this.walls; let i = 0; for (const w of b.walls || []) { let m = W[i]; if (!m) { const B = new Builder(false); B.geo(G.box, xf(0, 0.5, 0, 0, 0, 0, 0.42, 1, 1.4), rgb('#7a6a58'), MAT.stone); B.geo(G.box, xf(0, 1.02, 0, 0, 0, 0.1, 0.5, 0.08, 1.5), rgb('#5a4a3e'), MAT.stone); m = W[i] = new T.Mesh(B.build(), surface(this.stage.look, { scene: 1, rim: 0.4 })); m.castShadow = true; this.stage.scene.add(m); }
      const k = w.max ? clamp(w.hp / w.max, 0.15, 1) : 1, h = (w.h || 190) * PX; m.position.set((w.x || 0) * PX, 0, 0); m.scale.set(1, h * (0.55 + 0.45 * k), 1); m.visible = true; i++; }
    for (; i < W.length; i++) W[i].visible = false;
  }
  // logic (x, y, z px) → toạ độ màn hình CSS trong khung canvas; null khi ở sau máy quay
  // đạn bắn từ tay (lõi 2D: điểm cố định trước ngực) → hình 3D bắt đầu ở đầu nòng/đầu vũ khí thật rồi nhập dần vào đường bay của lõi (va chạm không đổi)
  muzzleFix(p) { const o = p.owner, e = o && this.ents.get(o); if (p._m3 === 0 || !e || !e.r.tip || e.r.hide || o.beast || o.post) { if (p._m3 === undefined) p._m3 = 0; return; } const t = e.r.tip;
    if (p.anchor) { if (p.k !== 'beam' && p.k !== 'omega' && p.k !== 'gatling') { p._m3 = 0; return; } _v.lerp(t, 0.85); return; }
    if (p._m3 === undefined) { const dx = t.x - _v.x, dy = t.y - _v.y, dz = t.z - _v.z; if (dx * dx + dy * dy + dz * dz > 2.6 || p.xk === 'sum' || p.xk === 'zone' || p.xk === 'trap') { p._m3 = 0; return; } p._m3 = 1; p._mx = dx; p._my = dy; p._mz = dz; p._sx = p.x; p._sy = p.y; }
    const d = Math.hypot(p.x - p._sx, p.y - p._sy), u = Math.min(1, d / 260), k = 1 - u * u * (3 - 2 * u); if (k <= 0) { p._m3 = 0; return; } _v.x += p._mx * k; _v.y += p._my * k; _v.z += p._mz * k; }
  toScreen(x, y, z, out = {}) { const c = this.stage.cam; _w.set(x * PX, -y * PX, (z || 0) * PX).project(c); if (_w.z > 1) return null; out.x = (_w.x * 0.5 + 0.5) * this.stage.cw; out.y = (-_w.y * 0.5 + 0.5) * this.stage.ch; return out; }
  // khung 2D gần đúng quanh tâm trận (cho số sát thương, chữ, dấu khoá mục tiêu, chạm chọn mục tiêu của bản 2D)
  view2d(k, out = {}) { const m = MID.x / PX, a = this.toScreen(m, 0, 0, {}), c = this.toScreen(m + 100, 0, 0, {}), d = this.toScreen(m, -100, 0, {}); if (!a || !c || !d) return null; const zx = (c.x - a.x) / 100, zy = (a.y - d.y) / 100; out.z = ((zx + zy) / 2) * k; out.gy = a.y * k; out.cx = a.x * k; out.x = m; out.y = 0; return out; }
  // trần điểm ảnh theo bậc (gov.js PXCAP): iPad / màn lớn / điện thoại DPR 3 không vẽ quá nhiều điểm ảnh (GPU + bộ nhớ). Đổi khung (xoay máy,
  // toàn màn hình) → máy quay nhảy thẳng tới khung mới, bộ điều chỉnh bỏ số đo cũ.
  resize(w, h, dpr) { const st = this.stage, a0 = st.aspect; this.sz = [w, h, dpr || 1]; const cap = PXCAP[st.qid] || 3.7e6, d = Math.max(0.5, Math.min(dpr || 1, Math.sqrt(cap / Math.max(1, w * h)))); st.resize(w, h, d);
    if (Math.abs(st.aspect - a0) > 0.05) { this.cam.snap = 1; if (this.gov) this.gov.reset(1); } }
  setQuality(q, auto) { const st = this.stage; if (!auto) this.qAuto = !q || q === 'auto'; st.setQuality(this.qAuto && !auto ? (this.dev ? this.dev.q : autoQ(this.o.dev)) : q); if (this.sz) this.resize(...this.sz); if (this.gov) this.gov.reset(1.5); if (this.envKit) this.envKit.setQ(st.q); if (this.env && this.env !== this.envKit && this.env.setQ) this.env.setQ(st.q); this.kfx.k = st.q.part; }
  setLook(id) { const st = this.stage; st.setLook(id); if (this.env && this.env !== this.envKit && this.b) { const k = this.envKey; this.envKey = null; this.buildEnv(k, this.b); } const L = st.look; if (this.envKit) this.envKit.setLook(L); this.kfx.setLook(L); this.kfx.tr.forEach((t, i) => t.look(L, i % 2)); for (const [, e] of this.ents) e.r.setLook(L); for (const p of this.pool) p.r.setLook(L); if (this.fx2 && this.fx2.setLook) this.fx2.setLook(L); if (this.platM) this.buildPlats(this.b); this.warm(); }
  // (đợt 36) biên dịch shader song song (KHR_parallel_shader_compile, có ở Chrome/Android/Safari mới) trước khi warm(): luồng chính không đứng
  // chờ từng chương trình (màn "Đang dựng sàn đấu 3D…" vẫn chạy); máy không có phần mở rộng → bỏ qua, warm() biên dịch như cũ
  async prep() { const st = this.stage, r = st.r; try { if (r.compileAsync && r.getContext().getExtension('KHR_parallel_shader_compile')) await Promise.race([r.compileAsync(st.scene, st.cam), new Promise((ok) => setTimeout(ok, 6000))]); } catch (e) { /* */ } if (!this.b) return; this.warm(); }
  // dựng sẵn mọi chương trình đổ bóng (lần ra chiêu đầu không khựng)
  warm() { this.warmed = 1;
    const st = this.stage, s = this.kfx; try { const r0 = [...this.ents.values()].find((e) => !e.beast); if (r0) s.ward(0, r0.r, true, 1);
      const fk = [{ k: 'crescent', c: '#d8fff0', r: 20 }, { k: 'beam', c: '#fff', len: 90 }, { k: 'meteor', r: 40 }, { k: 'ice', c: '#9fe3ff', r: 20 }, { k: 'dragon', c: '#ffd34e', r: 30 }, { k: 'orb', c: '#fff', r: 10 }]; s.frameStart(); fk.forEach((p) => s.proj(p, { x: 0, y: -40, z: 0 }, 0, 0.001)); s.flat(0, 0, 0, 0.01, 0.01, 0.1, '#fff'); s.spike(0, 0, '#fff', 0.01, 0.1, 0, 0); s.glow(0, -30, 0, 0, 0, 0, 0.1, 0.01, 0.01, 1, 1, 1, 1, 0); s.nor.add(0, -30, 0, 0, 0, 0, 0.1, 0.01, 0.01, 1, 1, 1, 1, 0); for (const t of s.tr) t.m.visible = true; s.light.intensity = 0.001;
      this.drawMarks({ marks: [{ x: 0, w: 1, c: '#fff' }] }, 0); this.drawWalls({ walls: [{ x: 0, h: 1 }] }); if (this.fx2 && this.fx2.warm) this.fx2.warm(st.r, st.cam); st.r.compile(st.scene, st.cam); st.render(this.now); s.reset(); this.drawMarks({ marks: [] }, 0); this.drawWalls({ walls: [] }); if (r0) s.ward(0, r0.r, false, 1); } catch (e) { this.err('warm', e); }
    // bộ đệm HDR (16-bit float + khử răng cưa) không dựng được trên máy/trình duyệt cũ → báo để main.js về 2D thay vì màn đen
    try { const gl = st.r.getContext(); if (st.rt) { st.r.setRenderTarget(st.rt); const fb = gl.checkFramebufferStatus(gl.FRAMEBUFFER); st.r.setRenderTarget(null); this.fbErr = fb !== gl.FRAMEBUFFER_COMPLETE ? fb : 0; } } catch (e) { /* */ }
  }
  stats() { const st = this.stage; return { calls: st.sceneCalls || 0, tris: st.sceneTris || 0, fps: Math.round(st.fps || 0), q: st.qid, scale: st.scale, dev: this.dev && this.dev.cls, px: st.w * st.h, cpu: +this.cpuMs.toFixed(2), gov: this.gov && this.gov.log.slice(-6), lost: !!st.lost, dead: this.dead, rigs: this.ents.size, pool: this.pool.length, w: st.w, h: st.h, parts: { arm: !!PARTS.arm, fx: !!this.fx2, env: !!(this.env && this.env !== this.envKit), err: PARTS.err } }; }
  dispose() { for (const [f, e] of this.ents) { e.r.show && e.r.show(false); void f; } for (const e of this.pool) e.r.dispose(); for (const [, e] of this.ents) { if (e.beast) e.r.dispose(this.stage); else e.r.dispose(); } this.ents.clear(); this.pool = []; if (this.fx2 && this.fx2.dispose) this.fx2.dispose(); if (this.env && this.env.dispose) this.env.dispose(); const r = this.stage.r; r.dispose(); const ext = r.getContext().getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); this.b = null; }
}
void TAU;
