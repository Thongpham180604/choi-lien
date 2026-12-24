// Phòng thử của "body": dải khung hình (frame strip) cầm vũ khí theo từng họ, cận cảnh mặt / tay, đo tam giác.
// ?mode=strip&ws=sword,rifle,bow&n=6&act=atk|hvy|idle|run|hit|cast&yaw=0   ?mode=one&w=rifle&act=idle&t=0.3&yaw=0.6&d=2&hy=1.2&cls=kiem&side=0&gear=…
import * as T from '../vendor/three.min.js';
import { WEAPON, ASETS } from '../../data.js';
import { Stage } from './stage.js';
import { Rig, PX } from './rig.js';
import { Arena, fighter, rng } from '../core/arena.js';
import { dressRig } from './arm/armor.js';
import { clsOf } from './view3d.js';

const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), mode = Q.get('mode') || 'strip';
window.HubCore = window.HubCore || { settings: () => ({ sfx: 0, music: 0, sound: false }) }; window.Hub = window.Hub || { sound: { muted: true, play() {} }, paused: false };
const stage = new Stage($('#gl')); stage.setLook(Q.get('look') || 'vohiep'); stage.setQuality(Q.get('q') || 'cao'); stage.auto = false;
const size = () => stage.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); size();
const lbl = $('#lbl'), info = $('#info');
stage.scene.fog.near = 200; stage.scene.fog.far = 400; stage.scene.background = new T.Color(Q.get('bg') || '#3a3230');
const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#6b5a4a', roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; stage.scene.add(floor);
{ const key = new T.DirectionalLight(0xfff0e0, +(Q.get('key') || 1.6)); key.position.set(2, 4, 6); stage.scene.add(key); stage.scene.add(key.target); }
const ACT = Q.get('act') || 'atk', yaw0 = +(Q.get('yaw') || 0);
const gearOf = () => { const g = Q.get('gear'); if (!g) return []; const s = ASETS.find((a) => a.id === g); return s ? s.p : g.split(','); };
function cell(wid, side, o = {}) {
  const b = new Arena({ map: 'temple', rand: rng(3), mode: 'sandbox' }), w = WEAPON[wid] ? wid : 'sword';
  const f = fighter({ id: 'F' + Math.random(), team: side, x: 0, face: 1, w, s: o.s || ['fire'], ctrl: 'none', lv: 5, gear: o.gear || [] }); b.add(f);
  const dummy = fighter({ id: 'D' + Math.random(), team: 1 - side, x: 900, face: -1, w: 'fist', ctrl: 'none', hp: 99 }); b.add(dummy);
  const r = new Rig(stage, f, o.cls || clsOf(f), side, { cap: false }); let dress = null; try { dress = dressRig(r, { gear: o.gear || [] }); } catch (e) { console.warn('dress', e); }
  return { b, f, r, dress, t: 0 };
}
function act(c, a) { const f = c.f, i = f.in; if (a === 'atk') i.atk = true; else if (a === 'hvy') i.hvy = true; else if (a === 'kick') i.kick = true; else if (a === 'cast') i.s[0] = true; else if (a === 'block') i.block = true; else if (a === 'jump') i.jump = true; else if (a === 'dodge') i.dodge = true; }
function stepCell(c, X, Z, yaw, dt, a, t0) {
  const f = c.f; if (a === 'run') f.in.mx = 1; if (a === 'block') f.in.block = true; if (a === 'hit' && c.t < 1e-6 + t0 && !c.hitDone && c.t >= t0) { }
  c.b.step(dt); c.b.ev.length = 0; f.en = 100; f.cd = {}; c.t += dt; if (a === 'run' && Math.abs(f.x) > 300) f.x = 0;
  f.in.atk = f.in.hvy = f.in.kick = f.in.jump = f.in.dodge = false; f.in.s.fill(false);
  c.r.update(X, -f.y * PX, Z, yaw, dt, dt, c.t); if (c.dress) c.dress.update(dt, c.t);
}
// chạy một ô tới thời điểm t (giây sau lệnh)
function runTo(c, X, Z, yaw, a, t, pre = 0.6) { const dt = 1 / 60; for (let k = 0; k < pre * 60; k++) stepCell(c, X, Z, yaw, dt, a === 'run' || a === 'block' ? a : 'idle', 0);
  if (a === 'hit') { const e = c.b.f[1]; c.f.hp = 1e5; c.b.hit && 0; c.f.st = 'hit'; c.f.t = 0; c.f.stun = 0.4; c.f.vx = -200; void e; }
  else if (a !== 'idle' && a !== 'run' && a !== 'block') act(c, a);
  for (let k = 0; k < Math.round(t * 60); k++) { if (a === 'atk' && Q.get('hold')) act(c, a); stepCell(c, X, Z, yaw, dt, a, 0); } }
const cam = stage.cam; let tick = null;
if (mode === 'strip') {
  const ws = (Q.get('ws') || 'sword,katana,claymore,spear,halberd,staff,hammer,axe,rifle,smg,pistol,bazooka,bow,sshield,fan,claws,gaunt,katar,twin,duals,kusari,nunchaku,stars,whip').split(','), n = +(Q.get('n') || 6), T0 = +(Q.get('t0') || 0), T1 = +(Q.get('t1') || 0.55);
  const gx = 1.15, gz = 0, rows = ws.length, cols = n; const cells = [];
  ws.forEach((w, ri) => { for (let k = 0; k < cols; k++) { const c = cell(w, +(Q.get('side') || 0), { gear: gearOf(), cls: Q.get('cls') || undefined }); const X = (k - (cols - 1) / 2) * gx, Z = -ri * 0; const t = T0 + (T1 - T0) * (cols > 1 ? k / (cols - 1) : 0); c.X = X; c.Y = (rows - 1 - ri) * 2.15; runTo(c, 0, 0, yaw0, ACT, t); c.lab = w + ' ' + t.toFixed(2) + 's ' + c.f.st + (c.f.mv ? ':' + c.f.mv.id : ''); cells.push(c); } });
  // dựng lưới: dời cả nhân vật theo ô (mỗi ô lặp lại khung cuối với vị trí ô)
  for (const c of cells) { c.r.update(c.X, c.Y, 0, yaw0, 0, 0, c.t); if (c.dress) c.dress.update(0, c.t); }
  const H = rows * 2.15, W = cols * gx; cam.fov = 20; const d = Math.max(W / stage.aspect, H) / (2 * Math.tan(10 * Math.PI / 180)) * 1.02; cam.position.set(0, H / 2 - 0.1, d); cam.lookAt(0, H / 2 - 0.1, 0); cam.near = 0.5; cam.far = d + 50; cam.updateProjectionMatrix(); floor.visible = false;
  stage.sun.shadow.camera.left = -W; stage.sun.shadow.camera.right = W; stage.sun.shadow.camera.top = H + 2; stage.sun.shadow.camera.bottom = -4; stage.sun.shadow.camera.updateProjectionMatrix(); stage.focusSun(0, 0);
  const lab = () => { lbl.innerHTML = ''; for (const c of cells) { const p = new T.Vector3(c.X, c.Y - 0.05, 0).project(cam), e = document.createElement('div'); e.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px'; e.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 'px'; e.innerHTML = '<i>' + c.lab + '</i>'; lbl.appendChild(e); } };
  lab(); window.LAB = { cells };
} else {
  const c = cell(Q.get('w') || 'rifle', +(Q.get('side') || 0), { gear: gearOf(), cls: Q.get('cls') || undefined }); runTo(c, 0, 0, yaw0, ACT, +(Q.get('t') || 0.3));
  const dist = +(Q.get('d') || 2.6), hy = +(Q.get('hy') || 1.05), cy = +(Q.get('cy') || 0); cam.fov = 30; const R = c.r;
  const place = () => { const a = cy, at = Q.get('at') ? R.P[Q.get('at')] : null, ox = at ? at.x : 0, oy = at ? at.y : hy, oz = at ? at.z : 0; cam.position.set(ox + Math.sin(a) * dist, oy + +(Q.get('up') || 0.15), oz + Math.cos(a) * dist); cam.lookAt(ox, oy, oz); cam.updateProjectionMatrix(); stage.focusSun(0, 0); };
  place(); window.LAB = { c, R, step(dt, a) { stepCell(c, 0, 0, yaw0, dt, a || 'idle', 0); } };
  if (Q.get('live')) tick = (dt) => { stepCell(c, 0, 0, yaw0, dt, ACT === 'run' ? 'run' : 'idle', 0); };
}
let last = performance.now(), now = 0;
function frame() { const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t; now += dt; if (tick) tick(dt); stage.render(now); const ri = stage.r.info.render; info.textContent = `calls ${stage.sceneCalls} · tris ${stage.sceneTris}`; window.__STAT = { calls: stage.sceneCalls, tris: stage.sceneTris }; requestAnimationFrame(frame); }
window.__drawOnce = () => { stage.render(now); return { calls: stage.sceneCalls, tris: stage.sceneTris }; };
requestAnimationFrame(frame);
