// Phòng thử của arm: bảng tiếp xúc (contact sheet) mọi vũ khí / giáp / thú, xoay vòng, số tam giác, và trận thử có Rig thật.
// ?mode=sheet&set=base|el|all|ids&ids=a,b&page=0&per=40&look=vohiep|muc&spin=1   ?mode=armor&page=0   ?mode=fight&w=katana&w2=sshield&g1=dragon&g2=void   ?mode=beast
import * as T from '../../vendor/three.min.js';
import { WEAPONS, WEAPON, ARMORS, ASETS } from '../../../data.js';
import { Stage, QUALITY } from '../stage.js';
import { Temple } from '../temple.js';
import { surface, outline, LOOKS } from '../looks.js';
import { Rig, PX } from '../rig.js';
import { Arena, fighter, rng } from '../../core/arena.js';
import { weaponGeo } from './weapon.js';
import { dressRig } from './armor.js';
import { buildBeast3D } from './beast.js';

const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), mode = Q.get('mode') || 'sheet', lookId = Q.get('look') || 'vohiep';
window.HubCore = window.HubCore || { settings: () => ({ sfx: 0, music: 0, sound: false }) }; window.Hub = window.Hub || { sound: { muted: true, play() {} }, paused: false };
const stage = new Stage($('#gl')); stage.look = null; stage.setLook(lookId); stage.setQuality(Q.get('q') || 'cao'); stage.auto = false;
const size = () => stage.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); size(); addEventListener('resize', () => { size(); layout && layout(); });
const temple = new Temple(stage); const info = $('#info'), lbl = $('#lbl'), bar = $('#bar');
let layout = null, tick = null, now = 0; const stats = { tris: 0, calls: 0, items: 0 };
function hideTemple(keep) { for (const o of stage.scene.children) if (!o.isLight && o !== keep) o.visible = false; stage.scene.fog.near = 200; stage.scene.fog.far = 400; }
const nm = (w) => w.vi + (w.el ? '' : '');
function btn(t, f) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; bar.appendChild(b); return b; }
function go(p) { const u = new URLSearchParams(location.search); for (const k in p) u.set(k, p[k]); location.search = u.toString(); }

// ---------------- bảng tiếp xúc vũ khí ----------------
function sheet() {
  const set = Q.get('set') || 'base', per = +(Q.get('per') || 40), page = +(Q.get('page') || 0), spin = Q.get('spin') === '1';
  let list = set === 'all' ? WEAPONS : set === 'base' ? WEAPONS.filter((w) => !w.el) : set === 'ids' ? (Q.get('ids') || '').split(',').map((id) => WEAPON[id]).filter(Boolean) : set.startsWith('el:') ? WEAPONS.filter((w) => w.el === set.slice(3)) : WEAPONS.filter((w) => !w.el && w.g === set);
  const pages = Math.ceil(list.length / per); list = list.slice(page * per, page * per + per);
  const opts = { r: +(Q.get('r') || 0), aw: +(Q.get('aw') || 0), glow: +(Q.get('fg') || 0) };
  btn('◀', () => go({ page: Math.max(0, page - 1) })); btn(`trang ${page + 1}/${pages}`, () => {}); btn('▶', () => go({ page: Math.min(pages - 1, page + 1) }));
  for (const s of ['base', 'el:hoa', 'el:bang', 'el:loi', 'el:am', 'el:quang', 'blade', 'pole', 'heavy', 'hand', 'shield', 'gun']) btn(s, () => go({ set: s, page: 0 }));
  btn(lookId === 'muc' ? 'Võ hiệp' : 'Thủy mặc', () => go({ look: lookId === 'muc' ? 'vohiep' : 'muc' })); btn(spin ? 'dừng xoay' : 'xoay', () => go({ spin: spin ? 0 : 1 })); btn('r5 aw3', () => go({ r: 5, aw: 3, fg: 1 }));
  const grp = new T.Group(); stage.scene.add(grp); hideTemple(grp); const key = new T.DirectionalLight(0xfff2e0, 2.2); key.position.set(-2, 3, 10); stage.scene.add(key); const fill = new T.DirectionalLight(0x9fb8ff, 0.9); fill.position.set(4, -2, 6); stage.scene.add(fill); const mat = surface(stage.look, { rim: 0.6 }), ink = outline(2.3), items = [];
  for (const w of list) { const R = weaponGeo(w, opts), g = new T.Group(), msh = new T.Mesh(R.geo, mat); g.add(msh); if (stage.look.toon) { const k = new T.Mesh(R.geo, ink); k.renderOrder = -1; g.add(k); }
    if (R.off) { const o = new T.Mesh(R.off.hand ? R.off.right.geo : R.off.geo, mat); o.position.set(R.off.hand ? 0 : 0, R.off.hand ? -6 : -14, R.off.hand ? 0 : -8); if (!R.off.hand) o.rotation.set(0.2, 0.6, 0); g.add(o); }
    R.geo.computeBoundingBox(); const bb = new T.Box3().setFromObject(g); items.push({ w, R, g, bb, msh }); grp.add(g); stats.tris += R.tris; }
  stats.items = items.length;
  layout = () => { lbl.innerHTML = ''; const as = stage.aspect, cols = Math.max(1, Math.ceil(Math.sqrt(items.length * as / 1.15))), rows = Math.ceil(items.length / cols), cw = 1, ch = 1.15;
    const W = cols * cw, H = rows * ch; stage.cam.fov = 30; stage.cam.position.set(0, 0, Math.max(W / as, H) / (2 * Math.tan(15 * Math.PI / 180)) * 1.02); stage.cam.lookAt(0, 0, 0); stage.cam.updateProjectionMatrix(); stage.cam.updateMatrixWorld();
    items.forEach((it, i) => { const cx = (i % cols - (cols - 1) / 2) * cw, cy = -(Math.floor(i / cols) - (rows - 1) / 2) * ch + 0.08; const b = it.bb, sz = new T.Vector3(); b.getSize(sz); const L = Math.max(sz.x, sz.y, sz.z) || 1, s = 1.0 / L, c = new T.Vector3(); b.getCenter(c);
      it.base = { cx, cy, s, c }; it.g.scale.setScalar(s); it.g.rotation.set(0, 0, 0); const d = document.createElement('div'); const p = new T.Vector3(cx, cy - 0.52, 0).project(stage.cam); d.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px'; d.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 'px';
      d.innerHTML = `<b>${it.w.vi}</b><i>${it.w.id} · ${it.R.spec.shape} · ${it.R.tris}▲</i>`; lbl.appendChild(d); }); };
  layout();
  tick = (dt) => { for (const it of items) { const B = it.base; if (!B) continue; const a = spin ? now * 0.9 : 0.55; it.g.rotation.set(0, 0, 0); it.g.quaternion.setFromEuler(new T.Euler(0, a, -Math.PI / 2 + 0.5, 'ZYX')); it.g.updateMatrixWorld(); const c = B.c.clone().sub(it.g.position); void c;
      // giữ tâm hộp ở giữa ô sau khi xoay
      const bb = new T.Box3().setFromObject(it.g), cc = new T.Vector3(); bb.getCenter(cc); it.g.position.x += B.cx - cc.x; it.g.position.y += B.cy - cc.y; it.g.position.z += -cc.z; } };
}

// ---------------- trận thử với Rig thật (vũ khí trên tay, giáp, tư thế) ----------------
function battleRigs(specs, o = {}) {
  const b = new Arena({ map: 'temple', rand: rng(7), mode: 'solo' }), F = specs.map((s, i) => fighter({ id: 'F' + i, team: i % 2, x: s.x ?? (-170 + i * 340), face: i % 2 ? -1 : 1, w: s.w, s: [], ctrl: s.ctrl || 'ai', lv: 5, gear: s.gear || [], col: i ? '#7fe0c4' : '#ff8a5a' }));
  for (const f of F) b.add(f); const rigs = F.map((f, i) => new Rig(stage, f, specs[i].cls || 'kiem', i % 2)); const dress = rigs.map((r, i) => dressRig(r, { gear: specs[i].gear, items: specs[i].items, vis: specs[i].vis }));
  return { b, F, rigs, dress };
}
const O = {};
function stepRigs(G, dt, run) { const { b, F, rigs, dress } = G; if (run) { G.acc = (G.acc || 0) + dt; while (G.acc > 1 / 120) { G.acc -= 1 / 120; b.step(1 / 120); b.ev.length = 0; } }
  F.forEach((f, i) => { b.world(f.x, f.z || 0, O); rigs[i].update(O.x * PX, -f.y * PX, O.z * PX, b.ax.yaw, dt, run ? dt : 0, now); dress[i].update(dt, now); }); }
function fight() {
  const w1 = Q.get('w') || 'katana', w2 = Q.get('w2') || 'sshield', g1 = ASETS.find((s) => s.id === (Q.get('g1') || 'dragon')), g2 = ASETS.find((s) => s.id === (Q.get('g2') || 'void'));
  const G = battleRigs([{ w: w1, gear: g1 ? g1.p : [] }, { w: w2, gear: g2 ? g2.p : [] }]); temple.setQ(stage.q);
  const pose = Q.get('pose'); if (pose) for (const f of G.F) { f.ctrl = 'dummy'; }
  btn('Võ hiệp/Thủy mặc', () => go({ look: lookId === 'muc' ? 'vohiep' : 'muc' })); for (const id of ['sword', 'katana', 'spear', 'hammer', 'sshield', 'twin', 'duals', 'rifle', 'bow', 'claws', 'gaunt', 'fan', 'kusari', 'nunchaku', 'scythe', 'bazooka']) btn(id, () => go({ w: id }));
  const cam = stage.cam; let yaw = 0.0, dist0 = +(Q.get('d') || 4.2), hy = +(Q.get('hy') || 1.15);
  tick = (dt) => { stepRigs(G, dt, !pose); const a = G.rigs[0].P.hip, bb = G.rigs[1].P.hip, mx = (a.x + bb.x) / 2, mz = (a.z + bb.z) / 2, ax = G.b.ax.yaw; const side = new T.Vector3(Math.sin(ax), 0, Math.cos(ax)); yaw = +(Q.get('yaw') || 0); const dist = dist0 * Math.max(1, 1.25 / stage.aspect);
    cam.fov = 34; cam.position.set(mx + side.x * dist * Math.cos(yaw) + Math.cos(ax) * dist * Math.sin(yaw), hy + 0.3, mz + side.z * dist * Math.cos(yaw) - Math.sin(ax) * dist * Math.sin(yaw)); cam.lookAt(mx, hy, mz); cam.updateProjectionMatrix();
    temple.update(now, dt, cam, { x: mx, z: mz }); stage.focusSun(mx, mz); };
  window.LAB = G;
}
// ---------------- bảng giáp: mỗi bộ một hình nhân ----------------
function armor() {
  const page = +(Q.get('page') || 0), per = +(Q.get('per') || 6), cls = Q.get('cls') || 'kiem';
  const looks = [...ASETS.map((s) => ({ name: s.vi + ' (5+)', gear: s.p, n: s.p.length })), ...['head', 'body', 'hands', 'feet', 'back'].flatMap((sl) => ARMORS.filter((a) => a.slot === sl && !a.set).map((a) => ({ name: a.vi, gear: [a.id] }))),
    ...[['h0', 'b0'], ['h1', 'b1', 'k1'], ['h4', 'b4', 'g4', 'k4'], ['h5', 'b5', 'k5'], ['h7', 'b7', 'g7', 'k7'], ['hD', 'bD', 'kD'], ['hS', 'bS', 'kS'], ['h2', 'b2', 'k2'], ['h3', 'b3', 'k3'], ['h6', 'b6r', 'k6r'], ['h6b', 'b6', 'k6']].map((g) => ({ name: g.join('+'), gear: g }))];
  if (Q.get('gear')) looks.splice(0, looks.length, ...Q.get('gear').split(';').map((g) => ({ name: g, gear: g.split(',') }))); const pages = Math.ceil(looks.length / per), L = looks.slice(page * per, page * per + per);
  btn('◀', () => go({ page: Math.max(0, page - 1) })); btn(`trang ${page + 1}/${pages}`, () => {}); btn('▶', () => go({ page: Math.min(pages - 1, page + 1) })); btn('Võ hiệp/Thủy mặc', () => go({ look: lookId === 'muc' ? 'vohiep' : 'muc' })); for (const c of ['kiem', 'thuong', 'bua']) btn(c, () => go({ cls: c }));
  const specs = L.map((l, i) => ({ w: Q.get('w') || 'sword', gear: l.gear, x: (i - (L.length - 1) / 2) * 120, cls, ctrl: 'dummy' })); const G = battleRigs(specs); for (const f of G.F) { f.face = 1; } G.F.forEach((f, i) => { f.x = (i - (L.length - 1) / 2) * 130; });
  hideTemple(null); for (const r of G.rigs) { r.mesh.visible = true; } for (const d of G.dress) { if (d.mesh) d.mesh.visible = true; }
  stage.scene.traverse((o) => { if (o.isSkinnedMesh || (o.isMesh && o.parent === stage.scene && G.rigs.some((r) => r.wpn === o || r.wpnInk === o))) o.visible = true; });
  for (const r of G.rigs) { r.mesh.visible = true; r.wpn.visible = true; r.ink.visible = r.wpnInk.visible = stage.look.toon; } for (const d of G.dress) { d.mesh.visible = true; if (d.ink) d.ink.visible = stage.look.toon; }
  const spin = Q.get('spin') === '1', yaw0 = +(Q.get('yaw') || 0.5); let tri = 0; for (const d of G.dress) tri += d.tris; stats.tris = tri; stats.items = L.length;
  layout = () => { lbl.innerHTML = ''; }; tick = (dt) => { const n = L.length, Y = (spin ? now * 0.6 : yaw0) + (+(Q.get('y0') || 0)); G.rigs.forEach((r, i) => { G.F[i].face = 1; r.update((i - (n - 1) / 2) * 1.3, 0, 0, Y, dt, dt, now); G.dress[i].update(dt, now); }); const cam = stage.cam, W = n * 1.3 + 0.4; cam.fov = 26; const d = Math.max(W / stage.aspect, 2.1) / (2 * Math.tan(13 * Math.PI / 180)) * 1.05; cam.position.set(0, 1.25, d); cam.lookAt(0, 0.95, 0); cam.updateProjectionMatrix(); stage.focusSun(0, 0);
    lbl.innerHTML = ''; G.rigs.forEach((r, i) => { const p = r.P.hip.clone(); p.y = 0; p.project(cam); const e = document.createElement('div'); e.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px'; e.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 4 + 'px'; e.innerHTML = `<b>${L[i].name}</b><i>${G.dress[i].tris}▲ ${G.dress[i].set ? G.dress[i].set.id + '×' + G.dress[i].set.n : ''}</i>`; lbl.appendChild(e); }); };
  window.LAB = G;
}
function beasts() {
  const sp = Q.get('sp') ? Q.get('sp').split(',') : ['slime', 'wolf', 'bat', 'golem', 'spirit']; hideTemple(null); const gap = 1.7, X0 = (i) => (i - (sp.length - 1) / 2) * gap; const list = sp.map((s, i) => { const B = buildBeast3D(s, { look: stage.look }); B.group.position.set(X0(i), 0, 0); stage.scene.add(B.group); return B; }); stats.items = list.length; stats.tris = list.reduce((a, b) => a + b.tris, 0);
  const st = Q.get('st') || 'idle', fk = sp.map((s) => ({ st, t: 0, face: 1, mv: st === 'atk' ? { a0: 0.2, a1: 0.35, dur: 0.6 } : null, fly: s === 'bat' || s === 'spirit', vx: st === 'run' ? 200 : 0, dead: st === 'dead', deadT: 0, ground: true, fx: {} }));
  tick = (dt) => { fk.forEach((f) => { f.t = (f.t + dt) % 0.8; if (f.dead) f.deadT += dt; }); list.forEach((B, i) => B.update(fk[i], X0(i), fk[i].fly ? 0.5 : 0, 0, Math.PI / 2 * 0 + (Q.get('yaw') ? +Q.get('yaw') : -0.6), dt, dt, now)); const cam = stage.cam; cam.fov = 30; const W = sp.length * gap + 0.6, d = Math.max(W / stage.aspect, 1.9) / (2 * Math.tan(15 * Math.PI / 180)); cam.position.set(0, 1.0 + d * 0.12, d); cam.lookAt(0, 0.7, 0); cam.updateProjectionMatrix(); stage.focusSun(0, 0); };
  for (const s of ['idle', 'run', 'atk', 'hit', 'dead']) btn(s, () => go({ st: s }));
}
({ sheet, fight, armor, beast: beasts })[mode]();
let last = 0; const keep = !!Q.get('still');
function frame(t) { if (!keep) requestAnimationFrame(frame); const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t; now += dt; if (tick) tick(dt); stage.render(now);
  info.textContent = `${mode} · ${stage.look.name} · ${stats.items} món · ${stats.tris.toLocaleString()} tam giác (món) · cảnh: ${stage.sceneCalls} lượt vẽ, ${(stage.sceneTris || 0).toLocaleString()} tam giác`; }
requestAnimationFrame(frame);
window.LABSTEP = (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { now += dt; if (tick) tick(dt); } stage.render(now); return { calls: stage.sceneCalls, tris: stage.sceneTris }; };
void QUALITY; void LOOKS;
