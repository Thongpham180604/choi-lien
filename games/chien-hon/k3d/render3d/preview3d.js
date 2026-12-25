// Chiến Hồn – hình 3D cho menu (đợt 35): CÙNG thân/khung xương/vũ khí/giáp/hiệu ứng chiêu với trận đấu (view3d.js + rig.js + arm/ + fx/).
//  • homeFrame(V3, b, …)   – cảnh nền trang chủ: trận minh hoạ của main.js vẽ bằng View3D của trận (một ngữ cảnh WebGL dùng chung với trận thật),
//                            máy quay điện ảnh chậm, né khối menu; máy yếu → một khung tĩnh; màn phủ (html.mcover) / đang cuộn → không vẽ.
//  • preview(canvas, spec, o) – xem trước nhân vật trong Trang bị / thẻ chi tiết / kết quả: một trận tí hon thật (logic.js) trong phòng chụp
//                            tối, võ sĩ mặc đúng đồ, diễn thế thủ → liên hoàn → đòn nặng → đỡ → chiêu (hiệu ứng chiêu thật), kéo để xoay.
//                            MỘT View3D ẩn dùng chung cho mọi khung xem trước (chép ảnh sang canvas 2D của khung) → không tốn thêm ngữ cảnh.
//  • icon(kind, id)       – ảnh nhỏ 3D của vũ khí (nền trong suốt), vẽ lúc rảnh, lưu IndexedDB; lỗi → giữ ảnh 2D.
//  • portrait(f, px)      – chân dung bán thân 3D (HUD, chiến dịch…), vẽ một lần rồi giữ trong bộ nhớ.
import * as T from '../vendor/three.min.js';
import { View3D, loadParts, autoQ, PX, LOOKS } from './view3d.js';
import { PARTS } from './parts.js';
import { buildWeapon } from './weapons.js';
import { surface } from './looks.js';
import { Battle, fighter } from '../../logic.js';
import { SKILL, WEAPON, ELEMS } from '../../data.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TAU = Math.PI * 2, sm = (u) => u * u * (3 - 2 * u);
const now = () => performance.now() / 1000;
const RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const PHONE = COARSE && Math.min(screen.width || 1e4, screen.height || 1e4) <= 600;
const WEAK = !IOS && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3);
const SAVE = !!(navigator.connection && navigator.connection.saveData);
export const info = { home: { mode: 'off', frames: 0, ms: 0, fps: 0, calls: 0, tris: 0, static: false }, pv: { n: 0, ms: 0, built: 0, calls: 0, tris: 0, fps: 0 }, icons: { done: 0, cached: 0, fail: 0 }, t0: 0 };

export function init() { info.t0 = performance.now(); return loadParts().then(() => true); }

// =====================================================================================================================
// 1) TRANG CHỦ – trận minh hoạ trong đấu trường thật, máy quay điện ảnh
// =====================================================================================================================
const H = { side: 0.5, band: null, sideT: 0, b: null, t: 0, fade: 0, n: 0, slowN: 0, static: WEAK || SAVE || RM, mx: 0, my: 1, d: 6, init: false, sfx: null, busy: false, ft: 16 };
// cột menu bên trái (máy tính / máy ngang): võ sĩ đứng giữa phần màn còn trống bên phải; màn dọc: trong khoảng trống dưới tên game
function homeLayout(box) {
  if ((H.sideT -= 1) > 0) return; H.sideT = 30; const O = window.ChOrient, rect = (el) => (O && O.rect ? O.rect(el) : el.getBoundingClientRect()), W = (O && O.w) || box.clientWidth || innerWidth, Hh = (O && O.h) || box.clientHeight || innerHeight;
  const m = document.querySelector('#ui:not([hidden]) .home .hmenu') || document.querySelector('#ui:not([hidden]) .home'); let side = 0.5; H.band = null;
  if (m && W > Hh * 1.2) { const r = rect(m); if (r.right < W * 0.72) side = Math.min(0.75, (r.right + W) / 2 / W + 0.01); }
  else if (m && Hh > W) { const br = document.querySelector('#ui:not([hidden]) .home .hbrand'); if (br) { const a = rect(br).bottom, bt = rect(m).top; if (bt - a > 80) H.band = [a / Hh, bt / Hh]; } }
  H.side = side;
}
// máy quay: quay vòng rất chậm quanh cặp võ sĩ, hơi thấp (anh hùng), khoảng cách theo khoảng hở hai người; đặt cặp võ sĩ vào phần màn trống
function homeCam(cam, a, b, ya, yb, ax, dt, time) {
  const c = cam.c, as = cam.st.aspect, port = as < 0.95, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, sep = Math.hypot(a.x - b.x, a.z - b.z), k = H.init ? 1 - Math.exp(-dt * 1.6) : 1;
  H.mx += (mx - H.mx) * k; H.mz = (H.mz || 0) + (mz - (H.mz || 0)) * k;
  const fov = port ? 40 : as > 1.9 ? 27 : 30, th = Math.tan(fov * Math.PI / 360), half = port ? 0.46 : Math.max(0.2, Math.min(H.side, 1 - H.side) - 0.03);
  const needW = (Math.max(1.6, sep) + 2.6) / (2 * half * 2 * th * as), hk = port ? (H.band ? Math.max(0.22, (H.band[1] - H.band[0]) * 0.8) : 0.36) : 0.5, needH = 1.9 / (hk * 2 * th);
  const td = clamp(Math.max(needW, needH), 3.4, 15); H.d += (td - H.d) * (H.init ? 1 - Math.exp(-dt * 0.9) : 1); H.init = true;
  const yaw = 0.16 * Math.sin(time * 0.043) + 0.07 * Math.sin(time * 0.019 + 1.3), d = H.d * (1 + 0.025 * Math.sin(time * 0.06)), sy = Math.sin(yaw), cy = Math.cos(yaw);
  const visW = 2 * d * th * as, visH = 2 * d * th, off = (H.side - 0.5) * visW, by = port && H.band ? ((H.band[0] + H.band[1]) / 2 - 0.5) : port ? 0.06 : 0;
  const ly = 0.92 + by * visH * 1.0, lx = H.mx - cy * off, lz = H.mz + sy * off;
  c.fov !== fov && ((c.fov = fov), c.updateProjectionMatrix());
  c.position.set(lx + sy * d, 0.95 + d * 0.07 + 0.12 * Math.sin(time * 0.031) + by * visH, lz + cy * d); c.up.set(0, 1, 0); c.lookAt(lx, ly, lz); c.updateMatrixWorld();
}
function hookCam(view) { const cam = view.cam; if (cam._h3) return; cam._h3 = 1; const orig = cam.update; cam.update = function (...a) { return this.h3 ? homeCam(this, ...a) : orig.apply(this, a); }; }
export function homeBusy(on) { H.busy = !!on; }
export function homeStatic(on) { H.static = !!on; H.n = 0; }
// gọi từ render() của main.js khi G.kind === 'demo'. Trả 0: chưa sẵn sàng (vẽ 2D như cũ) · 1: đã vẽ 3D · 2: giữ khung 3D đã vẽ (không vẽ gì)
export function homeFrame(V3, b, alpha, dt) {
  const view = V3 && V3.view; if (!view || !b || V3.fail) return 0;
  const box = V3.cv && V3.cv.parentElement; if (!box) return 0;
  if (!V3.shown) { V3.cv.style.display = 'block'; V3.shown = true; view.resize(box.clientWidth || 1, box.clientHeight || 1, window.devicePixelRatio || 1); }
  if (view.b !== b || H.b !== b) { hookCam(view); view.setBattle(b, (b.map && b.map.id) || 'temple', { kind: 'demo', arena: (b.map && b.map.id) || 'temple', intro: false }); H.b = b; if (window.__P3LIVE != null) H.static = !window.__P3LIVE; H.init = false; H.n = 0; H.fade = 0; H.sideT = 0; H.slowN = 0; }
  else if (H.static && H.n >= 4) return 2; // máy yếu: khung tĩnh đã vẽ xong
  if (H.busy && H.n > 2) return 2; // đang cuộn menu: giữ khung, nhường máy cho cuộn
  homeLayout(box);
  for (const f of b.f) { if (f.px != null) { f.rx = f.px + (f.x - f.px) * alpha; f.ry = f.py + (f.y - f.py) * alpha; } else { f.rx = f.x; f.ry = f.y; } }
  const t0 = performance.now(), P = view.pref, sp = view.o.sfx; P.shake = 0.15; P.flash = true; P.blood = false; view.o.sfx = null;
  H.fade = Math.min(1, H.fade + (H.static ? 1 : dt * 1.4)); const cam = view.cam; cam.h3 = true;
  try { view.render(alpha, H.static ? 1 / 60 : dt, { focus: b.f, fade: 0.84 * sm(H.fade) }); } finally { cam.h3 = false; view.o.sfx = sp; }
  H.n++; const ms = performance.now() - t0; H.ft += (ms - H.ft) * 0.1;
  // máy không kham nổi (JS + GPU > ~40 ms mỗi khung suốt 3 giây) → chuyển sang khung tĩnh cho đỡ nóng máy
  if (!H.static && H.n > 60) { const st = view.stage; if ((st.fps || 60) < 22) { if (++H.slowN > 90) { H.static = true; H.n = 4; } } else H.slowN = Math.max(0, H.slowN - 1); }
  const s = view.stats(); Object.assign(info.home, { mode: H.static ? 'static' : 'live', frames: H.n, ms: Math.round(H.ft * 10) / 10, fps: s.fps, calls: s.calls, tris: s.tris, static: H.static, q: s.q, side: H.side });
  return 1;
}

// =====================================================================================================================
// 2) PHÒNG CHỤP cho khung xem trước: nền tối ấm, đèn rọi, bệ tròn, viền sáng theo hệ vũ khí (thay đấu trường – env của View3D)
// =====================================================================================================================
const SKY_V = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const SKY_F = `varying vec3 vP; uniform vec3 cTop, cBot, cSpot; uniform float spot; void main(){ vec3 d = normalize(vP); float h = d.y;
  vec3 c = mix(cBot, cTop, smoothstep(-.25,.75,h)); float s = pow(max(0., dot(d, normalize(vec3(-.25,.55,1.)))), 6.); c += cSpot*s*spot; float r = pow(max(0., dot(d, normalize(vec3(.6,.2,-1.)))), 3.); c += cSpot*.18*r*spot; gl_FragColor = vec4(c, 1.); }`;
function floorTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 6, 128, 128, 128);
  r.addColorStop(0, '#6a5c50'); r.addColorStop(0.3, '#3d332d'); r.addColorStop(0.62, '#1d1815'); r.addColorStop(1, '#0d0b0a'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(236,214,170,.2)'; g.lineWidth = 1.2; for (const k of [44, 62]) { g.beginPath(); g.arc(128, 128, k, 0, TAU); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.moveTo(128 + Math.cos(a) * 64, 128 + Math.sin(a) * 64); g.lineTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
class Studio {
  constructor(stage) {
    this.stage = stage; const g = this.group = new T.Group(); this.floorY = 0; this.bounds = { x0: -30, x1: 30 }; this.plats = true;
    const L = stage.look; this.u = { cTop: { value: new T.Color('#171210') }, cBot: { value: new T.Color('#050404') }, cSpot: { value: new T.Color('#7a5a40') }, spot: { value: 1 } };
    this.sky = new T.Mesh(new T.SphereGeometry(60, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: SKY_V, fragmentShader: SKY_F })); this.sky.renderOrder = -10; g.add(this.sky);
    this.floor = new T.Mesh(new T.CircleGeometry(7, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: floorTex(), roughness: 0.55, metalness: 0.05, envMapIntensity: 0.4 })); this.floor.receiveShadow = true; g.add(this.floor);
    this.ring = new T.Mesh(new T.RingGeometry(0.62, 0.7, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color('#d8ccb4'), transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false })); this.ring.position.y = 0.006; g.add(this.ring);
    this.glow = new T.Mesh(new T.CircleGeometry(1.3, 40).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { c: { value: new T.Color('#d8ccb4') }, k: { value: 0.22 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform vec3 c; uniform float k; void main(){ float d = length(vU)/1.3; gl_FragColor = vec4(c*k*(1.-smoothstep(0.,1.,d)), 1.); }' })); this.glow.position.y = 0.004; g.add(this.glow);
    stage.scene.add(g); this.bakeEnv(); this.setLook(L);
  }
  // phản chiếu cho kim loại/sơn mài: hộp đèn ấm phía trước-trái, viền lạnh phía sau
  bakeEnv() { const st = this.stage; try { const pm = new T.PMREMGenerator(st.r), s = new T.Scene(), m = new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { cTop: { value: new T.Color('#3a3430') }, cBot: { value: new T.Color('#0a0807') }, cSpot: { value: new T.Color('#fff0dc') }, spot: { value: 2.6 } }, vertexShader: SKY_V, fragmentShader: SKY_F })); s.add(m); this.env = pm.fromScene(s, 0.04, 0.1, 40).texture; m.geometry.dispose(); m.material.dispose(); pm.dispose(); } catch (e) { this.env = null; } }
  setLook(L) { this.stage.scene.environment = L && L.toon ? null : this.env; const F = this.stage.scene.fog; if (F) { F.color.set('#0b0908'); F.near = 9; F.far = 40; } }
  setEl(c) { const col = new T.Color(c || '#d8ccb4'); this.ring.material.color.copy(col); this.glow.material.uniforms.c.value.copy(col); this.glow.material.uniforms.k.value = c ? 0.42 : 0.2; this.ring.material.opacity = c ? 0.55 : 0.3; }
  bare(on) { this.sky.visible = this.floor.visible = this.ring.visible = this.glow.visible = !on; }
  setQ() { /* */ }
  feet() { /* */ }
  update(dt, time, cam, mid) { const x = mid ? mid.x : 0; this.fx = this.fx == null ? x : this.fx + (x - this.fx) * Math.min(1, dt * 3); this.ring.position.x = this.glow.position.x = this.floor.position.x = this.fx; this.sky.position.copy(cam.position); this.u.spot.value = 1 + 0.04 * Math.sin(time * 1.7); }
  dispose() { this.stage.scene.remove(this.group); this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); if (this.env) this.env.dispose(); }
}
// View3D dùng phòng chụp thay đấu trường (không dựng 13 đấu trường cho một khung 270 px)
class PView extends View3D {
  buildEnv(key) { if (!this.studio) this.studio = new Studio(this.stage); this.env = this.studio; this.envKit = this.studio; this.envKey = key; }
}

// ---------- một View3D ẩn dùng chung ----------
let PVDEAD = 0, PVV = null, PVC = null, lastUse = 0, gcT = 0, active = null, yawKeep = 0;
const OPTS = { wopts: null, vis: null, look: 'vohiep', q: 'auto' };
export function config(o) { Object.assign(OPTS, o || {}); if (PVV && OPTS.wopts) PVV.o.wopts = OPTS.wopts; if (PVV && o && o.look && LOOKS[o.look] && PVV.stage.look.id !== o.look) PVV.setLook(o.look); }
function pvView(b) {
  if (PVV && !PVV.stage.lost) return PVV;
  const t0 = performance.now(); PVC = document.createElement('canvas'); PVC.width = PVC.height = 2;
  const q = OPTS.q && OPTS.q !== 'auto' ? OPTS.q : PHONE ? 'vua' : autoQ({ weak: WEAK, ios: IOS, phone: PHONE }) === 'thap' ? 'vua' : 'cao';
  if (PVDEAD > 2) throw new Error('p3 off'); try { PVV = new PView(PVC, b, { q, look: OPTS.look || 'vohiep', vis: OPTS.vis || undefined, wopts: OPTS.wopts || undefined, dev: { weak: WEAK, ios: IOS, phone: PHONE }, blood: false }); } catch (e) { PVDEAD++; PVC = null; throw e; }
  PVV.stage.auto = false; PVV.pref.shake = 0.35; PVV.pref.blood = 0; PVV.cam.update = pvCam; PVV.warm(); info.pv.built++; info.pv.ms = Math.round(performance.now() - t0);
  if (!gcT) gcT = setInterval(() => { if (PVV && performance.now() - lastUse > 25000) { try { PVV.dispose(); } catch (e) { /* */ } PVV = null; PVC = null; active = null; } }, 5000);
  return PVV;
}
// máy quay phòng chụp: ¾ chính diện, xoay theo tay kéo, khung vừa người + tầm vũ khí
let PC = null;
function pvCam(a, b, ya, yb, ax, dt, time) {
  const h = PC; if (!h) return; const c = this.c, as = this.st.aspect, fov = 30, th = Math.tan(fov * Math.PI / 360), f = h.hero, x = (f.rx != null ? f.rx : f.x) * PX;
  h.cx = h.cx == null || h.snap ? x : h.cx + (x - h.cx) * Math.min(1, dt * 4); h.snap = 0;
  const reach = clamp(((f.w && f.w.reach) || 60) * PX, 0.4, 2.2), wide = h.port ? 1.0 : 1.4, needW = (0.9 + reach * 0.9) * wide / (th * as), needH = (h.bust ? (h.tight ? 0.46 : h.hold ? 0.74 : 0.62) : h.mid ? 1.05 : 2.05) / (2 * th) * 1.08, d = h.bust || h.mid ? needH : clamp(Math.max(needW * 0.62, needH), 3, 9);
  if (!h.drag) h.yv *= Math.exp(-dt * 3); h.yaw += h.yv * dt; if (!h.drag && !h.hold && performance.now() - h.dragT > 3500) h.yaw += (0 - h.yaw) * Math.min(1, dt * 0.9);
  const yaw = h.base + h.yaw + (h.bust ? 0 : 0.05 * Math.sin(time * 0.4)), sy = Math.sin(yaw), cy = Math.cos(yaw); let ly = h.bust ? 1.43 : h.mid ? 1.2 : h.short ? 0.72 : 0.9, lx = h.cx + (h.bust || h.mid ? 0 : reach * 0.22 * cy), lz = 0;
  if ((h.bust || h.mid) && PVV) { const e = PVV.byId.get(f.id), hd = e && e.r.P && e.r.P.head; if (hd && hd.lengthSq() > 0) { h.hx = h.hx == null || h.snap2 ? hd.x : h.hx + (hd.x - h.hx) * Math.min(1, dt * 6); h.hy = h.hy == null || h.snap2 ? hd.y : h.hy + (hd.y - h.hy) * Math.min(1, dt * 6); h.hz = h.hz == null || h.snap2 ? hd.z : h.hz + (hd.z - h.hz) * Math.min(1, dt * 6); h.snap2 = 0; lx = h.hx; lz = h.hz; ly = h.bust ? h.hy - 0.1 : h.hy - 0.42; } }
  if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
  c.position.set(lx + sy * d, h.bust ? ly + 0.08 : h.mid ? ly + 0.16 : 1.08 + d * 0.04, lz + cy * d); c.up.set(0, 1, 0); c.lookAt(lx, ly, lz); c.updateMatrixWorld();
}

const STEP = 1 / 120;
const T_ = (vi, en) => (window.Hub && Hub.t ? Hub.t(vi, en) : vi), L_ = (o) => (window.Hub && Hub.lang && Hub.lang() === 'en' ? o.en || o.vi : o.vi);
// spec: { w, gear, col, look, s } như ui.js pvSpec · o: { skill, weaponOnly, onLbl, still, bust }
export function preview(c, spec, o = {}) {
  if (!c || PVDEAD > 2) return null; const x2 = c.getContext('2d'); if (!x2) return null;
  const W0 = WEAPON[spec.w] || WEAPON.fist, sk = o.skill ? [o.skill] : (spec.s || []).filter((id) => SKILL[id]).slice(0, 4);
  const b = new Battle({ map: 'temple', W: 4000, mode: 'sandbox', noEnd: true, hz: null, plats: [], rand: Math.random });
  const hero = b.add(fighter({ w: W0.id, gear: spec.gear || [], col: spec.col, look: spec.look, name: 'pv', s: sk, team: spec.team || 0, x: 0, face: 1, ctrl: 'pv', lv: 8 }));
  const dummy = b.add(fighter({ w: 'fist', team: spec.team ? 0 : 1, x: 1900, face: -1, ctrl: 'pv', hp: 80, name: 'pvdummy', col: '#3a3430', look: { skin: '#5a4a40', hair: 'shaved', outfit: '#2a2420', pants: '#1a1614' } })); dummy.dummy = true; dummy.post = true; dummy.calm = true;
  const el = W0.el && ELEMS.find((e) => e.id === W0.el), gun = W0.kind === 'gun';
  let steps = [], si = -1, cur = null, pt = 0, ci = 0, kSkill = 0, lbl = '', acc = 0, cw = 0, ch = 0, rw = 0, rh = 0, ro = null, drawn = 0;
  const h = { c, hero, b, fig: !!o.bare, base: o.bust ? 0.75 : o.bare ? -0.4 : -0.62, yaw: o.yaw != null ? o.yaw : yawKeep, yv: 0, drag: false, dragT: -1e9, cx: null, snap: 1, bust: !!o.bust, mid: false, port: false, hold: !!o.hold, tight: !!o.tight };
  const build = () => { const S2 = [];
    if (o.idle) { S2.push({ k: 'idle', d: 6, l: T_('Thế thủ', 'Guard') }); return S2; } // thẻ Ngoại hình: đứng yên thế thủ, chỉ thở
    if (o.skill) { S2.push({ k: 'idle', d: 0.7, l: T_('Thế thủ', 'Guard') }, { k: 'cast', id: o.skill, l: L_(SKILL[o.skill]) }, { k: 'idle', d: 1.1, l: T_('Thế thủ', 'Guard') }); return S2; }
    S2.push({ k: 'idle', d: 1.4, l: T_('Thế thủ', 'Guard') });
    S2.push(gun ? { k: 'shoot', n: 3, l: T_('Bắn', 'Fire') } : { k: 'combo', n: Math.min(3, (W0.chain && W0.chain.length) || 3), l: T_('Liên hoàn', 'Combo') });
    S2.push({ k: 'idle', d: 0.5 }, { k: 'hvy', l: T_('Đòn nặng', 'Heavy') }, { k: 'idle', d: 0.45 }, { k: 'block', d: 1.3, l: T_('Đỡ đòn', 'Block') });
    if (!o.weaponOnly && sk.length) { const id = sk[kSkill++ % sk.length]; S2.push({ k: 'idle', d: 0.4 }, { k: 'cast', id, l: L_(SKILL[id]) }); }
    return S2; };
  const next = () => { si++; if (si >= steps.length) { steps = build(); si = 0; } cur = steps[si]; pt = 0; ci = 0; cur.go = 0; if (cur.l && cur.l !== lbl) { lbl = cur.l; if (o.onLbl) o.onLbl(lbl); } };
  const free = () => hero.st === 'idle' || hero.st === 'run' || hero.st === 'block';
  // một bước logic 120 Hz: nhập lệnh theo kịch bản rồi cho trận chạy thật (hiệu ứng chiêu, vệt chém, va chạm… y như trong trận)
  const tick = () => { const i = hero.in; if (!cur) next(); pt += STEP; i.block = false; i.mx = 0;
    hero.hp = hero.maxHp; hero.en = 100; hero.guard = 100; hero.rage = 0; dummy.hp = dummy.maxHp; dummy.x = 1900; dummy.vx = 0;
    const k = cur.k;
    if (k === 'idle') { if (pt >= cur.d) next(); else if (free() && Math.abs(hero.x) > 30 && pt > 0.1) { i.mx = -Math.sign(hero.x) * 0.25; } hero.face = 1; }
    else if (k === 'block') { i.block = true; if (pt >= cur.d) next(); }
    else if (k === 'combo' || k === 'shoot') { if (ci < cur.n && (free() || (hero.st === 'atk' && hero.mv && hero.t >= (hero.mv.can || hero.mv.a1)) || (gun && hero.st === 'shoot')) && pt >= ci * (gun ? 0.32 : 0.05)) { i.atk = true; ci++; } if (ci >= cur.n && free() && pt > 0.3) next(); else if (pt > 4) next(); }
    else if (k === 'hvy') { if (!cur.go && free()) { i.hvy = true; cur.go = 1; } else if (cur.go && free() && pt > 0.25) next(); else if (pt > 3.5) next(); }
    else if (k === 'cast') { const n = hero.skills.indexOf(cur.id); if (!cur.go && free() && n >= 0) { hero.cd = {}; i.s[n] = true; cur.go = 1; } else if (cur.go && free() && pt > 0.5 && !b.p.length) next(); else if (pt > 4.5 || n < 0) next(); }
    for (const f of b.f) { f.px = f.x; f.py = f.y; }
    b.step(STEP); };
  const fit = () => { if (o.size) { cw = o.size; ch = o.sizeH || o.size; return 1; } const dpr = Math.min(2, window.devicePixelRatio || 1); if (!ro || !rw) { rw = c.clientWidth; rh = c.clientHeight; } const w = rw || 240, hh = rh || 280; if (w !== cw || hh !== ch) { cw = w; ch = hh; c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); } return dpr; };
  if (!o.size && 'ResizeObserver' in window) { ro = new ResizeObserver((es) => { const r = es[es.length - 1].contentRect; rw = Math.round(r.width); rh = Math.round(r.height); }); ro.observe(c); }
  // kéo để xoay (chuột / chạm ngang); cuộn dọc trên điện thoại vẫn hoạt động (touch-action: pan-y)
  let px0 = 0, pid = null; const pd = (e) => { if (e.button > 0) return; pid = e.pointerId; px0 = e.clientX; h.drag = true; h.yv = 0; try { c.setPointerCapture(pid); } catch (er) { /* */ } }, pm = (e) => { if (!h.drag || e.pointerId !== pid) return; const dx = e.clientX - px0; px0 = e.clientX; h.yaw += dx * 0.012; h.yv = dx * 0.012 * 60; h.dragT = performance.now(); if (o.still || RM) render(1 / 60); }, pu = () => { h.drag = false; h.dragT = performance.now(); yawKeep = h.yaw; };
  c.addEventListener('pointerdown', pd); c.addEventListener('pointermove', pm); c.addEventListener('pointerup', pu); c.addEventListener('pointercancel', pu); c.style.touchAction = o.touch || 'pan-y'; c.style.cursor = 'grab'; c.classList.add('p3d');
  const render = (dt) => {
    const v = pvView(b); lastUse = performance.now(); const dpr = fit(); h.port = cw < ch * 0.8; h.short = ch < 190 && !o.bare;
    if (v.b !== b) { v.setBattle(b, 'temple', { kind: 'pv', arena: 'pv', intro: false }); h.snap = 1; v.cam.yaw = 0; if (v.studio) v.studio.setEl(el ? el.c : null); }
    if (v.studio) v.studio.bare(!!o.bare);
    if (v.stage.cw !== cw || v.stage.ch !== ch || v.stage.dpr !== dpr) v.resize(cw, ch, dpr);
    for (const e of b.ev) { try { v.event(e); } catch (er) { /* */ } } b.ev.length = 0;
    for (const f of b.f) { f.rx = f.x; f.ry = f.y; }
    PC = h; const t0 = performance.now(); v.render(1, dt, { focus: [hero], p1: null }); PC = null;
    x2.setTransform(1, 0, 0, 1, 0, 0); x2.clearRect(0, 0, c.width, c.height); x2.drawImage(PVC, 0, 0, c.width, c.height); drawn++; if (o.size) return;
    const ms = performance.now() - t0; info.pv.n++; info.pv.fms = Math.round(((info.pv.fms || ms) * 0.9 + ms * 0.1) * 10) / 10; const s = v.stats(); info.pv.calls = s.calls; info.pv.tris = s.tris; info.pv.fps = s.fps; };
  const P = { c, f: hero, ro, is3d: true,
    // thẻ Ngoại hình: khung toàn thân / nửa người / cận mặt, xoay theo nút
    zoom(m) { h.bust = m === 'face'; h.mid = m === 'body'; h.base = m === 'face' ? 1.05 : m === 'body' ? 0.35 : -0.62; h.snap2 = 1; if (o.still || RM) render(1 / 60); },
    spin(a) { h.yaw += a; h.dragT = performance.now(); if (o.still || RM) render(1 / 60); },
    redraw() { render(1 / 60); render(1 / 60); },
    step(dt) {
      if (!c.isConnected) return; if (active !== P && (!active || !active.c.isConnected || active.c._off || active.born < P.born)) active = P; if (active !== P) return;
      acc += Math.min(0.08, dt); let n = 0; while (acc >= STEP && n < 12) { tick(); acc -= STEP; n++; } if (n >= 12) acc = 0;
      try { render(dt); } catch (e) { console.warn('[p3] preview', e); P.fail = true; } },
    dispose() { c.removeEventListener('pointerdown', pd); c.removeEventListener('pointermove', pm); c.removeEventListener('pointerup', pu); c.removeEventListener('pointercancel', pu); if (ro) ro.disconnect(); if (active === P) active = null; } };
  P.born = performance.now(); active = P;
  // ảnh tĩnh (giảm chuyển động / ảnh chụp): chạy 0,4 s thế thủ rồi vẽ một khung
  if (o.still || RM) { for (let i = 0; i < 48; i++) tick(); render(1 / 60); render(1 / 60); }
  return P;
}

// =====================================================================================================================
// 3) ẢNH NHỎ 3D cho danh sách vũ khí: vẽ trong View3D dùng chung, nền trong suốt (tách nền bằng hai lần vẽ: nền đen / nền trắng)
// =====================================================================================================================
const ICV = 'w35a'; let idb = null;
const dbOpen = () => idb || (idb = new Promise((res) => { try { const r = indexedDB.open('ch3d-icons', 1); r.onupgradeneeded = () => r.result.createObjectStore('i'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } }));
const dbGet = (k) => dbOpen().then((d) => d && new Promise((res) => { try { const q = d.transaction('i').objectStore('i').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } }));
const dbPut = (k, v) => dbOpen().then((d) => { if (!d) return; try { d.transaction('i', 'readwrite').objectStore('i').put(v, k); } catch (e) { /* */ } });
let ICS = null;
function iconStage() {
  if (ICS) return ICS; const v = pvView(new Battle({ map: 'temple', rand: Math.random })), st = v.stage; lastUse = performance.now();
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 2, 0.1, 50), sun = new T.DirectionalLight('#fff4e6', 3.4), rim = new T.DirectionalLight('#9fc0ff', 1.6), hemi = new T.HemisphereLight('#d8d0c8', '#30261e', 1.25);
  sun.position.set(-2, 3, 4); rim.position.set(3, 1, -3); scene.add(sun, rim, hemi); const bg = new T.Color(0, 0, 0);
  ICS = { v, st, scene, cam, bg, grp: new T.Group() }; scene.add(ICS.grp); return ICS;
}
// một ảnh: dựng vũ khí → khung vừa hộp bao → vẽ hai nền → alpha = 1 − (trắng − đen)
function renderIcon(w, W = 168, Hh = 84) {
  const I = iconStage(), st = I.st, r = st.r; const A = PARTS.arm; let obj = null, geo = null;
  try { obj = A && A.buildWeapon3D ? A.buildWeapon3D(w, { side: 0, look: st.look, tier: 'cao', el: w.el || null }) : null; } catch (e) { obj = null; }
  if (!obj) { const k = buildWeapon(w, 0); if (!k || !k.geo) return null; geo = k.geo; obj = new T.Mesh(k.geo, surface(st.look, { rim: 0.6 })); }
  else obj.traverse((m) => { if (m.isMesh && m.material && !m.material.vertexColors && !m.material.userData) { /* */ } });
  const g = new T.Group(); g.add(obj); obj.rotation.z = -Math.PI / 2 + 0.22; obj.rotation.y = 0.35; I.grp.add(g); g.updateMatrixWorld(true);
  const bx = new T.Box3().setFromObject(g), cs = new T.Vector3(), sz = new T.Vector3(); bx.getCenter(cs); bx.getSize(sz); g.position.sub(cs);
  const asp = W / Hh, th = Math.tan(I.cam.fov * Math.PI / 360), d = Math.max(sz.x / (2 * th * asp), sz.y / (2 * th), 10) * 1.12 + sz.z * 0.5; I.cam.aspect = asp; I.cam.near = d * 0.2; I.cam.far = d * 4; I.cam.position.set(0, 0, d); I.cam.lookAt(0, 0, 0); I.cam.updateProjectionMatrix();
  const env0 = I.scene.environment; I.scene.environment = st.scene.environment;
  r.setRenderTarget(null); r.setPixelRatio(1); r.setSize(W, Hh, false); const out = [], oc = r.outputColorSpace, otm = r.toneMapping, ote = r.toneMappingExposure; r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  for (const k of [0, 1]) { I.scene.background = k ? new T.Color(1, 1, 1) : new T.Color(0, 0, 0); r.render(I.scene, I.cam); const c = document.createElement('canvas'); c.width = W; c.height = Hh; c.getContext('2d').drawImage(st.canvas, 0, 0); out.push(c.getContext('2d').getImageData(0, 0, W, Hh)); }
  r.outputColorSpace = oc; r.toneMapping = otm; r.toneMappingExposure = ote; I.scene.environment = env0; I.grp.remove(g); if (geo && !geo.userData.keep) { /* weapon geos are cached by arm – không giải phóng */ }
  st.w = st.h = 0; st.alloc(); // trả lại kích thước bộ đệm cho khung xem trước
  const a = out[0].data, bW = out[1].data, o = new ImageData(W, Hh), d2 = o.data;
  for (let i = 0; i < a.length; i += 4) { const al = clamp(1 - ((bW[i] - a[i]) + (bW[i + 1] - a[i + 1]) + (bW[i + 2] - a[i + 2])) / 765, 0, 1); d2[i + 3] = al * 255; if (al > 0.004) { d2[i] = Math.min(255, a[i] / al); d2[i + 1] = Math.min(255, a[i + 1] / al); d2[i + 2] = Math.min(255, a[i + 2] / al); } }
  const c = document.createElement('canvas'); c.width = W; c.height = Hh; c.getContext('2d').putImageData(o, 0, 0); return c;
}
const iconMem = new Map(), iconQ = []; let iconBusy = false;
// trả Promise<url|null>; ảnh đã lưu → tức thì; chưa có → xếp hàng vẽ lúc rảnh (một ảnh mỗi lần rảnh, ~15–40 ms)
export function icon(kind, id) {
  if (kind !== 'w') return Promise.resolve(null); const key = ICV + ':' + kind + ':' + id; if (iconMem.has(key)) return iconMem.get(key);
  const p = dbGet(key).then((blob) => { if (blob) { info.icons.cached++; return URL.createObjectURL(blob); } return new Promise((res) => { iconQ.push({ id, key, res }); pumpIcons(); }); });
  iconMem.set(key, p); return p;
}
function pumpIcons() {
  if (iconBusy || !iconQ.length) return; iconBusy = true; const go = (dl) => { const t0 = performance.now(); try { while (iconQ.length && (performance.now() - t0 < 12) && (!dl || dl.timeRemaining() > 4 || dl.didTimeout)) { const it = iconQ.shift(), w = WEAPON[it.id]; let c = null; try { c = w ? renderIcon(w) : null; } catch (e) { console.warn('[p3] icon', it.id, e); }
        if (!c) { info.icons.fail++; it.res(null); continue; } info.icons.done++; c.toBlob((bl) => { if (!bl) { it.res(null); return; } dbPut(it.key, bl); it.res(URL.createObjectURL(bl)); }, 'image/webp', 0.9); } } finally { iconBusy = false; if (iconQ.length) pumpIcons(); } };
  if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1200 }); else setTimeout(go, 30);
}

// =====================================================================================================================
// 4) CHÂN DUNG bán thân 3D (HUD, chiến dịch, kết quả…): canvas vuông, vẽ một lần cho mỗi võ sĩ + kích thước
// =====================================================================================================================
const portC = new Map();
export function portrait(f, px, flip) {
  if (!f || f.beast) return null; const key = portKey(f, px, flip); let c = portC.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = px;
  try { const P = preview(c, { w: f.w && f.w.id, gear: f.gear || [], col: f.col, look: f.look || {}, s: [], team: f.team === 0 ? 0 : 1 }, { still: true, bust: true, size: px }); if (P) P.dispose(); } catch (e) { return null; }
  if (flip) { const t = document.createElement('canvas'); t.width = t.height = px; const g = t.getContext('2d'); g.translate(px, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); c = t; }
  if (portC.size > 40) portC.delete(portC.keys().next().value); portC.set(key, c); return c;
}
// chân dung vẽ lúc rảnh (HUD gọi mỗi khung): có sẵn → canvas, chưa → null và xếp hàng (không làm khựng khung đầu trận)
const portQ = new Map(); let portBusy = false;
const portKey = (f, px, flip) => px + '|' + (flip ? 1 : 0) + '|' + (f.team === 0 ? 0 : 1) + '|' + (f.w && f.w.id) + '|' + (f.gear || []).join(',') + '|' + JSON.stringify(f.look || {}) + '|' + f.col;
export function portraitLater(f, px, flip) {
  if (!f || f.beast || !px) return null; const k = portKey(f, px, flip), c = portC.get(k); if (c) return c; if (portQ.has(k)) return null; portQ.set(k, [f, px, flip]);
  if (!portBusy) { portBusy = true; const go = () => { if (!PVV && OPTS.busy && OPTS.busy()) { setTimeout(go, 1500); return; } /* (đợt 43) đang đánh online: không dựng View3D thứ hai giữa trận (biên dịch ~30 chương trình đổ bóng = khựng 0,2–1 s → hai máy lệch, quay lại nhiều); HUD giữ chân dung 2D tới lúc hết trận */ const it = portQ.entries().next().value; if (!it) { portBusy = false; return; } portQ.delete(it[0]); try { portrait(...it[1]); } catch (e) { /* */ } if (portQ.size) setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 2500 }) : go()), 60); else portBusy = false; }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 300); }
  return null;
}
// dáng toàn thân nền đen (màn VS: vẽ bằng globalCompositeOperation 'lighten' lên nền tối → không thấy khung), vẽ lúc rảnh
const figC = new Map(), figQ = new Map(); let figBusy = false;
function figure(f, w, hh, flip) { const k = 'F' + portKey(f, w + 'x' + hh, flip); let c = figC.get(k); if (c) return c; c = document.createElement('canvas'); c.width = w; c.height = hh;
  const P = preview(c, { w: f.w && f.w.id, gear: f.gear || [], col: f.col, look: f.look || {}, s: [], team: f.team === 0 ? 0 : 1 }, { still: true, bare: true, size: w, sizeH: hh }); if (P) P.dispose();
  if (flip) { const t = document.createElement('canvas'); t.width = w; t.height = hh; const g = t.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); c = t; }
  if (figC.size > 12) figC.delete(figC.keys().next().value); figC.set(k, c); return c; }
export function figureLater(f, w, hh, flip) {
  if (!f || f.beast || !w || !hh) return null; w = Math.min(1024, Math.round(w)); hh = Math.min(1400, Math.round(hh)); const k = 'F' + portKey(f, w + 'x' + hh, flip), c = figC.get(k); if (c) return c; if (figQ.has(k)) return null; figQ.set(k, [f, w, hh, flip]);
  if (!figBusy) { figBusy = true; const go = () => { const it = figQ.entries().next().value; if (!it) { figBusy = false; return; } figQ.delete(it[0]); try { figure(...it[1]); } catch (e) { /* */ } if (figQ.size) setTimeout(go, 30); else figBusy = false; }; setTimeout(go, 0); }
  return null;
}

// =====================================================================================================================
// 5) ẢNH MẪU cho thẻ Ngoại hình (đợt 40): mỗi lựa chọn (kiểu tóc, râu, dấu mặt, vóc, bộ mẫu) vẽ bằng chính thân 3D với ngoại hình hiện tại
//    mode 'face' (cận mặt) | 'full' (toàn thân, nền trong). Vẽ lúc rảnh, một ảnh mỗi lượt; thumbClear() bỏ hàng đợi cũ khi đổi trang / đổi màu
// =====================================================================================================================
const thC = new Map(), thQ = []; let thBusy = false;
const thKey = (spec, px, mode) => mode + px + '|' + (spec.w || '') + '|' + (spec.gear || []).join(',') + '|' + JSON.stringify(spec.look || {}) + '|' + spec.col;
export function thumbClear() { for (const it of thQ) it.res(null); thQ.length = 0; }
export function thumb(spec, px, mode = 'face', yaw) {
  const k = thKey(spec, px, mode) + '|' + (yaw == null ? '' : yaw), c0 = thC.get(k); if (c0) return Promise.resolve(c0);
  return new Promise((res) => { thQ.push({ k, spec, px, mode, res, yaw }); pumpTh(); });
}
function pumpTh() {
  if (thBusy || !thQ.length) return; thBusy = true;
  const go = (dl) => { const t0 = performance.now(); try { while (thQ.length && performance.now() - t0 < 24 && (!dl || dl.timeRemaining() > 3 || dl.didTimeout)) { const it = thQ.shift(); let c = thC.get(it.k);
      if (!c) { c = document.createElement('canvas'); const face = it.mode === 'face', w = it.px, hh = face ? it.px : Math.round(it.px * 1.35); c.width = w; c.height = hh;
        try { const P = preview(c, { w: it.spec.w || 'sword', gear: it.spec.gear || [], col: it.spec.col, look: it.spec.look || {}, s: [], team: 0 }, { still: true, bust: face, bare: !face, tight: face, size: w, sizeH: hh, yaw: face ? (it.yaw != null ? it.yaw : 0.25) : 0.85 }); if (P) P.dispose(); } catch (e) { c = null; }
        if (c) { if (thC.size > 96) thC.delete(thC.keys().next().value); thC.set(it.k, c); } }
      it.res(c); } } finally { thBusy = false; if (thQ.length) setTimeout(pumpTh, 16); } };
  if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 400 }); else setTimeout(go, 16);
}
