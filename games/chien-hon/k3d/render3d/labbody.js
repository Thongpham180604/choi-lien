// Phòng thử của "body": dải khung hình (frame strip) cầm vũ khí theo từng họ, cận cảnh mặt / tay, đo tam giác.
// ?mode=strip&ws=sword,rifle,bow&n=6&act=atk|hvy|idle|run|hit|cast&yaw=0   ?mode=one&w=rifle&act=idle&t=0.3&yaw=0.6&d=2&hy=1.2&cls=kiem&side=0&gear=…
import * as T from '../vendor/three.min.js';
import { WEAPON, ASETS } from '../../data.js';
import { Stage } from './stage.js';
import { Rig, PX } from './rig.js';
import { Arena, fighter, rng } from '../core/arena.js';
import { dressRig } from './arm/armor.js';
import { buildBeast3D } from './arm/beast.js';
import { clsOf } from './view3d.js';
import { hit as hitL, startMove } from '../../logic.js';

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
  c.r.update(X, -f.y * PX, Z, yaw, dt, dt, c.t); if (c.dress) c.dress.update(dt, c.t); if (c.foeUp) c.foeUp();
}
// chạy một ô tới thời điểm t (giây sau lệnh)
function runTo(c, X, Z, yaw, a, t, pre = 0.6) { const dt = 1 / 60; for (let k = 0; k < pre * 60; k++) stepCell(c, X, Z, yaw, dt, a === 'run' || a === 'block' ? a : 'idle', 0);
  if (a === 'hit') { const e = c.b.f[1]; c.f.hp = 1e5; e.x = c.f.x + 60; try { hitL(c.b, e, c.f, { dmg: 1, kb: [-260, 0], stun: 0.4, from: e.x, hy: +(Q.get('hy0') || 0.85), force: +(Q.get('force') || 0.8), lvl: Q.get('lvl') || 'high' }); } catch (er) { console.warn('hit', er); c.f.st = 'hit'; c.f.t = 0; c.f.stun = 0.4; c.f.vx = -200; } }
  else if (a !== 'idle' && a !== 'run' && a !== 'block') act(c, a);
  for (let k = 0; k < Math.round(t * 60); k++) { if (a === 'atk' && Q.get('hold')) act(c, a); stepCell(c, X, Z, yaw, dt, a, 0); } }
const cam = stage.cam; let tick = null;
if (mode === 'tips') { // kiểm tra r.tip = miệng nòng / mũi thật trên lưới đã đặt vào tay (mọi vũ khí gốc): ?mode=tips&act=idle|atk
  const out = []; const ids = Q.get('ws') ? Q.get('ws').split(',') : Object.keys(WEAPON).filter((k) => !WEAPON[k].el);
  for (const id of ids) { let c; try { c = cell(id, 0, {}); runTo(c, 0, 0, 0, ACT, 0.25, 0.3); } catch (e) { out.push(id + ' ERR ' + e.message); continue; } const r = c.r, W = r.W, g = (W.geoN || W.geo);
    r.wpn.updateMatrixWorld(true); const P = g.attributes.position.array; let my = -1e9; for (let i = 1; i < P.length; i += 3) if (P[i] > my) my = P[i]; const v = new T.Vector3(), a = new T.Vector3(); let n = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > my - 1) { a.add(v.set(P[i], P[i + 1], P[i + 2])); n++; } a.divideScalar(Math.max(1, n)).applyMatrix4(r.wpn.matrixWorld);
    const d = a.distanceTo(r.tip), dir = r.mdir.clone();
    out.push([id, W.kind, (W.spec && W.spec.shape) || '', 'd=' + (d * 100).toFixed(1) + 'cm', 'dirDot=' + dir.dot(new T.Vector3().setFromMatrixColumn(r.wpn.matrixWorld, 1).normalize()).toFixed(3)].join(' '));
    r.dispose(); if (c.dress && c.dress.dispose) c.dress.dispose(); }
  window.__OUT = out;
} else if (mode === 'beast') { // dải khung hình quái thú: ?mode=beast&sp=wolf,golem,bat,slime,spirit&st=run|idle|atk|hit|dead&n=8&t1=0.6&yaw=-0.5
  const sp = (Q.get('sp') || 'wolf,golem,bat,slime,spirit').split(','), n = +(Q.get('n') || 8), T1 = +(Q.get('t1') || 0.6), st = Q.get('st') || 'run', gx = 1.5, gy = 2.1, yaw = Q.get('yaw') ? +Q.get('yaw') : -0.5; const cells = [];
  sp.forEach((s, ri) => { for (let k = 0; k < n; k++) { const B = buildBeast3D(s, { look: stage.look, stage }), t = T1 * k / Math.max(1, n - 1), f = { st, t: 0, face: 1, mv: st === 'atk' ? { a0: 0.2, a1: 0.35, dur: 0.6 } : null, fly: s === 'bat' || s === 'spirit', vx: st === 'run' ? +(Q.get('vx') || 260) : 0, dead: st === 'dead', ground: true, fx: {}, hitN: 0 };
    const X = (k - (n - 1) / 2) * gx, Y = (sp.length - 1 - ri) * gy + (f.fly ? 0.5 : 0); for (let i = 0; i <= Math.round((t + 0.4) * 60); i++) { f.t = Math.max(0, i / 60 - 0.4); if (st === 'hit' && i === 24) f.hitN = 1; B.update(f, X, Y, 0, yaw, 1 / 60, 1 / 60, i / 60); } cells.push({ X, Y, lab: s + ' ' + t.toFixed(2) + 's ' + st }); } });
  const H = sp.length * gy, W = n * gx; cam.fov = 20; const d = Math.max(W / stage.aspect, H) / (2 * Math.tan(10 * Math.PI / 180)) * 1.02; cam.position.set(0, H / 2 - 0.1, d); cam.lookAt(0, H / 2 - 0.1, 0); cam.near = 0.5; cam.far = d + 50; cam.updateProjectionMatrix(); floor.visible = false;
  stage.sun.shadow.camera.left = -W; stage.sun.shadow.camera.right = W; stage.sun.shadow.camera.top = H + 2; stage.sun.shadow.camera.bottom = -4; stage.sun.shadow.camera.updateProjectionMatrix(); stage.focusSun(0, 0);
  lbl.innerHTML = ''; for (const c of cells) { const p = new T.Vector3(c.X, c.Y - 0.05, 0).project(cam), e = document.createElement('div'); e.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px'; e.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 'px'; e.innerHTML = '<i>' + c.lab + '</i>'; lbl.appendChild(e); }
} else if (mode === 'metric') { // số đo từng đòn: edge = lưỡi dẫn đường chém (+1 lưỡi đi trước, −1 sống đi trước) · popH = bước nhảy lớn nhất của tay (m/khung) · flip = góc quay lớn nhất của vũ khí (độ/khung) · body = khoảng cách nhỏ nhất cán/lưỡi ↔ cột sống (m)
  const ms = (Q.get('ms') || 'hammer:smash').split(','), out = [], R0 = Math.random; let sd = 7; Math.random = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  const segD = (a, b, c, d) => { let best = 1e9; for (let i = 0; i <= 8; i++) { const p = a.clone().lerp(b, i / 8); for (let j = 0; j <= 8; j++) { const q = c.clone().lerp(d, j / 8); best = Math.min(best, p.distanceTo(q)); } } return best; };
  for (const spec of ms) { const [w, id] = spec.split(':'); sd = 7; const c = cell(w, 0, {}), f = c.f, r = c.r, dt = 1 / 60; for (let k = 0; k < 36; k++) stepCell(c, 0, 0, yaw0, dt, 'idle', 0);
    if (Q.get('air')) { f.y = -260; f.ground = false; f.vy = -200; f.st = 'air'; for (let k = 0; k < 6; k++) stepCell(c, 0, 0, yaw0, dt, 'idle', 0); }
    startMove(c.b, f, id, 'atk', Q.get('dir') || 'n'); const mv = f.mv, D = mv.dur; const pt = r.tip.clone(), ph = r.handW.clone(), pq = new T.Quaternion(), q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), ex = new T.Vector3(), vv = new T.Vector3(), ax = new T.Vector3();
    let tipY = 9, es = 0, ea = 0, ew = 0, popH = 0, flip = 0, body = 9, n = 0, bodyT = 0, popT = 0, flT = 0, fl2 = 0; const FL = [];
    for (let t = 0; t < D; t += dt) { stepCell(c, 0, 0, yaw0, dt, 'atk0', 0); if (f.mv !== mv) break; n++; r.wpn.matrix.decompose(_p, q, _s); if (n === 1) pq.copy(q); { const a = 2 * Math.acos(Math.min(1, Math.abs(q.dot(pq)))) * 180 / Math.PI; FL.push(a.toFixed(0) + '/' + (r.handW.distanceTo(ph) * 100).toFixed(0)); if (a > flip) { flip = a; flT = t; } } pq.copy(q);
      { const h = r.handW.distanceTo(ph); if (h > popH) { popH = h; popT = t; } } ph.copy(r.handW); vv.subVectors(r.tip, pt); pt.copy(r.tip); ax.copy(r.mdir); vv.addScaledVector(ax, -vv.dot(ax)); const sp = vv.length() / dt;
      if (sp > 2.5 && t >= (c.r.v.ts != null ? c.r.v.ts : 0) - 1e-4 && t <= mv.a1 + 0.05) { ex.set(1, 0, 0).applyQuaternion(q); const dd = ex.dot(vv.normalize()); es += dd * sp; ea += Math.abs(dd) * sp; ew += sp; }
      tipY = Math.min(tipY, r.tip.y); const bd = segD(r.base, r.tip, r.P.hip, r.P.neck); if (bd < body) { body = bd; bodyT = t; } }
    out.push(spec + ' dur=' + D.toFixed(2) + ' a0=' + mv.a0.toFixed(2) + ' edge=' + (ew ? es / ew : 0).toFixed(2) + ' |e|=' + (ew ? ea / ew : 0).toFixed(2) + ' popH=' + popH.toFixed(3) + '@' + popT.toFixed(2) + ' flip=' + flip.toFixed(0) + '@' + flT.toFixed(2) + (Q.get('fl') ? ' [' + FL.join(' ') + ']' : '') + ' body=' + body.toFixed(2) + '@' + bodyT.toFixed(2) + ' tipY=' + tipY.toFixed(2));
    r.dispose(); if (c.dress && c.dress.dispose) c.dress.dispose(); }
  Math.random = R0; window.__OUT = out;
} else if (mode === 'dump') { // từng khung của một đòn (hệ nhân vật, cm): t st | tay phải: tới/lên/ngang, duỗi (vai→tay) | tay trái | tốc độ tay (m/khung) | vũ khí quay (°/khung) · ?mode=dump&ms=fist:jab
  const out = [], R0 = Math.random; let sd = 7; Math.random = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  for (const spec of (Q.get('ms') || 'fist:jab').split(',')) { const [w, id] = spec.split(':'); sd = 7; const c = cell(w, 0, {}), f = c.f, r = c.r, dt = 1 / 60; for (let k = 0; k < 36; k++) stepCell(c, 0, 0, yaw0, dt, 'idle', 0);
    const ac = id[0] === '@' ? id.slice(1) : null; if (ac) act(c, ac === 'shoot' ? 'atk' : ac); else startMove(c.b, f, id, 'atk', Q.get('dir') || 'n'); const mv = f.mv, D = ac ? +(Q.get('dur') || 0.6) : mv.dur; out.push(spec + ' dur=' + D.toFixed(3) + (mv ? ' a0=' + mv.a0.toFixed(3) + ' a1=' + mv.a1.toFixed(3) + ' pose=' + mv.pose : ''));
    const L = (o) => { const x = o.x - r.root.x, z = o.z - r.root.z, c2 = Math.cos(r.yaw), s2 = Math.sin(r.yaw); return [(x * c2 - z * s2) * 100, (o.y - r.root.y) * 100, (x * s2 + z * c2) * 100].map((v) => v.toFixed(0).padStart(4)).join(','); };
    const ph = r.handW.clone(), pl = r.P.haL.clone(), pq = new T.Quaternion(), q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(); r.wpn.matrix.decompose(_p, pq, _s);
    for (let t = 0; t < D + 0.05; t += dt) { if (ac === 'shoot' || ac === 'block') act(c, ac === 'shoot' ? 'atk' : ac); stepCell(c, 0, 0, yaw0, dt, ac === 'block' ? 'block' : 'atk0', 0); r.wpn.matrix.decompose(_p, q, _s); const fl = 2 * Math.acos(Math.min(1, Math.abs(q.dot(pq)))) * 180 / Math.PI; pq.copy(q);
      const P = r.P; out.push(t.toFixed(3) + ' ' + f.st.padEnd(5) + ' R[' + L(P.haR) + '] ext' + (P.haR.distanceTo(P.shR) * 100).toFixed(0).padStart(3) + ' L[' + L(P.haL) + '] ext' + (P.haL.distanceTo(P.shL) * 100).toFixed(0).padStart(3) + ' vR' + (r.handW.distanceTo(ph)).toFixed(3) + ' vL' + P.haL.distanceTo(pl).toFixed(3) + ' rot' + fl.toFixed(0).padStart(4) + ' tip[' + L(r.tip) + '] g' + (r.rg ? r.rg.on.toFixed(2) : '-') + ' shR[' + L(P.shR) + '] hip[' + L(P.hip) + '] lg' + (r.v.lunge || 0).toFixed(0) + ' p0=' + r.p[0].toFixed(0) + ' p2=' + r.p[2].toFixed(0) + ' anR[' + L(P.anR) + '] anL[' + L(P.anL) + ']'); ph.copy(r.handW); pl.copy(P.haL); }
    r.dispose(); if (c.dress && c.dress.dispose) c.dress.dispose(); }
  Math.random = R0; window.__OUT = out;
} else if (mode === 'seq') {
  // dải mảnh nối các điểm (bản three rút gọn không có Line): bề rộng vuông góc trong mặt phẳng nhìn (máy quay nhìn dọc −z)
  const ribbon = (pts, col) => { const a = [], w = 0.006; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; let dx = q.x - p.x, dy = q.y - p.y; const l = Math.sqrt(dx * dx + dy * dy) || 1; dx = -dy / l * w; dy = (q.x - p.x) / l * w; a.push(p.x - dx, p.y - dy, p.z, p.x + dx, p.y + dy, p.z, q.x + dx, q.y + dy, q.z, p.x - dx, p.y - dy, p.z, q.x + dx, q.y + dy, q.z, q.x - dx, q.y - dy, q.z); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(a), 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, depthTest: false, side: 2 })); m.frustumCulled = false; return m; }; // chuỗi khung của một đòn (đều theo thời lượng đòn) + vệt mũi vũ khí: ?mode=seq&ms=hammer:smash,katana:slash2&n=10&yaw=-0.5&trail=1&air=1&dir=fwd
  // Math.random có hạt cố định mỗi ô (biến thể đòn tay không, nhịp thở) → các ô cùng một hàng là cùng một lần ra đòn
  const ms = (Q.get('ms') || 'hammer:smash').split(','), n = +(Q.get('n') || 10), gx = +(Q.get('gx') || 1.25), gy = 2.3, R0 = Math.random; let sd = 1; const seed = (x) => { sd = x; Math.random = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }; };
  const cells = [], trails = [];
  const go = (w, id, t, rec) => { seed(7); const c = cell(w, 0, { gear: gearOf(), cls: Q.get('cls') || undefined }), f = c.f, dt = 1 / 60; for (let k = 0; k < 36; k++) stepCell(c, 0, 0, yaw0, dt, 'idle', 0);
    if (Q.get('air')) { f.y = -260; f.ground = false; f.vy = -200; f.st = 'air'; for (let k = 0; k < 6; k++) stepCell(c, 0, 0, yaw0, dt, 'idle', 0); }
    const ac = id[0] === '@' ? id.slice(1) : null; // @block @cast @shoot @kick @hvy: lệnh người chơi thật (giữ đỡ, niệm chiêu, ném/bắn, đá, đòn nặng)
    if (ac) { act(c, ac === 'shoot' ? 'atk' : ac); } else if (id === 'reload') { f.reload = f.w.fire.reload; f.ammo = 0; } else startMove(c.b, f, id, 'atk', Q.get('dir') || 'n');
    const D = ac ? +(Q.get('dur') || (ac === 'shoot' ? 0.6 : ac === 'cast' ? 0.9 : ac === 'block' ? 0.5 : 0.5)) : id === 'reload' ? f.w.fire.reload : f.mv ? f.mv.dur : 0.5; c.mv = f.mv;
    if (rec) rec.push(c.r.tip.clone(), c.r.handW.clone()); const N = Math.round(t * 60); for (let k = 0; k < N; k++) { if (ac === 'shoot' || ac === 'block') act(c, ac === 'shoot' ? 'atk' : ac); stepCell(c, 0, 0, yaw0, dt, ac === 'block' ? 'block' : 'atk0', 0); if (rec) rec.push(c.r.tip.clone(), c.r.handW.clone()); } c.D = D; return c; };
  ms.forEach((spec, ri) => { const [w, id] = spec.split(':'); const probe = go(w, id, 0); const D = probe.D, mv = probe.mv; probe.r.dispose(); if (probe.dress && probe.dress.dispose) probe.dress.dispose();
    const Y = (ms.length - 1 - ri) * gy; let tr = null; if (Q.get('trail')) { tr = []; const g = go(w, id, D + 0.05, tr); window.TR = tr; g.r.dispose(); if (g.dress && g.dress.dispose) g.dress.dispose(); }
    const f0 = +(Q.get('t0') || 0), f1 = +(Q.get('t1') || 1); for (let k = 0; k < n; k++) { const t = D * (f0 + (f1 - f0) * k / Math.max(1, n - 1)), c = go(w, id, t); c.X = (k - (n - 1) / 2) * gx; c.Y = Y; c.lab = w + ':' + id + ' ' + t.toFixed(2) + (mv && Math.abs(t - mv.a0) < D / (2 * (n - 1)) ? ' ◆a0' : mv && t > mv.a0 && t <= mv.a1 + 1e-3 ? ' ●' : ''); cells.push(c);
      if (tr) { const pts = []; for (let i = 0; i < tr.length; i += 2) pts.push(tr[i].clone().add(new T.Vector3(c.X, c.Y, 0))); const hp = []; for (let i = 1; i < tr.length; i += 2) hp.push(tr[i].clone().add(new T.Vector3(c.X, c.Y, 0)));
        trails.push(ribbon(pts, 0x66ffcc), ribbon(hp, 0xffcc44)); } } });
  Math.random = R0; for (const l of trails) { l.renderOrder = 9; stage.scene.add(l); }
  for (const c of cells) { c.r.update(c.X, c.Y - c.f.y * PX, 0, yaw0, 0, 0, c.t); if (c.dress) c.dress.update(0, c.t); }
  const H = ms.length * gy, W = n * gx; cam.fov = 20; const d = Math.max(W / stage.aspect, H) / (2 * Math.tan(10 * Math.PI / 180)) * 1.02; cam.position.set(0, H / 2 - 0.1, d); cam.lookAt(0, H / 2 - 0.1, 0); cam.near = 0.5; cam.far = d + 50; cam.updateProjectionMatrix(); floor.visible = false;
  stage.sun.shadow.camera.left = -W; stage.sun.shadow.camera.right = W; stage.sun.shadow.camera.top = H + 2; stage.sun.shadow.camera.bottom = -4; stage.sun.shadow.camera.updateProjectionMatrix(); stage.focusSun(0, 0);
  lbl.innerHTML = ''; for (const c of cells) { const p = new T.Vector3(c.X, c.Y - 0.05, 0).project(cam), e = document.createElement('div'); e.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px'; e.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 'px'; e.innerHTML = '<i>' + c.lab + '</i>'; lbl.appendChild(e); }
  window.LAB = { cells };
} else if (mode === 'strip') {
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
  const c = cell(Q.get('w') || 'rifle', +(Q.get('side') || 0), { gear: gearOf(), cls: Q.get('cls') || undefined });
  // &foe=X,Y,Z: đặt một hình nhân đối thủ (Rig thật) để thử ngắm súng/cung vào đích (cả cao thấp, lệch sâu)
  if (Q.get('foe')) { const [fx, fy, fz] = Q.get('foe').split(',').map(Number), d = c.b.f[1], fr = new Rig(stage, d, 'kiem', 1, { cap: false }); d.x = c.f.x + fx / PX; d.y = -(fy || 0) / PX; d.z = (fz || 0) / PX; c.f.lt = d; c.f.lockOn = true; const up = () => fr.update(fx, fy || 0, fz || 0, Math.PI, 1 / 60, 1 / 60, c.t); for (let i = 0; i < 30; i++) up(); c.foeUp = up; }
  runTo(c, 0, 0, yaw0, ACT, +(Q.get('t') || 0.3));
  const dist = +(Q.get('d') || 2.6), hy = +(Q.get('hy') || 1.05), cy = +(Q.get('cy') || 0); cam.fov = 30; const R = c.r;
  const place = () => { const a = cy, at = Q.get('at') ? R.P[Q.get('at')] : null, ox = at ? at.x : 0, oy = at ? at.y : hy, oz = at ? at.z : 0; cam.position.set(ox + Math.sin(a) * dist, oy + +(Q.get('up') || 0.15), oz + Math.cos(a) * dist); cam.lookAt(ox, oy, oz); cam.updateProjectionMatrix(); stage.focusSun(0, 0); };
  place(); window.LAB = { c, R, step(dt, a) { stepCell(c, 0, 0, yaw0, dt, a || 'idle', 0); } };
  if (Q.get('live')) tick = (dt) => { stepCell(c, 0, 0, yaw0, dt, ACT === 'run' ? 'run' : 'idle', 0); };
}
let last = performance.now(), now = 0;
function frame() { const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t; now += dt; if (tick) tick(dt); stage.render(now); const ri = stage.r.info.render; info.textContent = `calls ${stage.sceneCalls} · tris ${stage.sceneTris}`; window.__STAT = { calls: stage.sceneCalls, tris: stage.sceneTris }; requestAnimationFrame(frame); }
window.__drawOnce = () => { stage.render(now); return { calls: stage.sceneCalls, tris: stage.sceneTris }; };
requestAnimationFrame(frame);
