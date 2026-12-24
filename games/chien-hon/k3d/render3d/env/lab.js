// Phòng thử đấu trường: đổi đấu trường / phong cách / chất lượng / góc quay, đo lượt vẽ, tam giác, thời gian dựng.
// ?a=<id>&look=muc&q=cao&yaw=0.6&cycle=1&shape=lane&W=2600 · phím ←/→ đổi, L phong cách, Q chất lượng, O quay vòng, P bệ thử
import * as T from '../../vendor/three.min.js';
import { Stage, QUALITY } from '../stage.js';
import { Rig, PX } from '../rig.js';
import { Cam } from '../camera.js';
import { Arena, fighter, rng } from '../../core/arena.js';
import { CLASS } from '../../core/roster.js';
import { buildArena, applyLights, ARENAS, MAPMETA } from './index.js';

const qs = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const IDS = [...ARENAS.filter((a) => a !== 'village'), 'adv:temple', 'adv:bamboo', 'boss:volcano', 'tower:5', 'tower:62'];
const st = { i: Math.max(0, IDS.indexOf(qs.get('a') || 'temple')), look: qs.get('look') || 'vohiep', q: qs.get('q') || 'cao', yaw: qs.has('yaw') ? +qs.get('yaw') : null, orbit: false, plats: qs.get('plats') !== '0', cycle: qs.has('cycle') };
let stage, cam, A = null, B = null, F = [], rigs = [], now = 0, last = 0, ft = 16; const O = {}, MID = { x: 0, y: 1.1, z: 0 };
function fighters() { for (const r of rigs) r.dispose(); rigs = [];
  B = new Arena({ map: 'temple', rand: rng(7), mode: 'solo' }); F = [fighter({ id: 'P', team: 0, x: -170, face: 1, w: CLASS.kiem.w, s: [], ctrl: 'dummy', col: '#ff8a5a' }), fighter({ id: 'E', team: 1, x: 170, face: -1, w: CLASS.bua.w, s: [], ctrl: 'dummy', col: '#7fe0c4' })]; for (const f of F) B.add(f); B.noEnd = true; rigs = F.map((f, i) => new Rig(stage, f, i ? 'bua' : 'kiem', i)); }
function show(id, look, q) {
  const t0 = performance.now(); if (A) { A.dispose(); A = null; } if (look) st.look = look; if (q) st.q = q; stage.setQuality(st.q); stage.setLook(st.look);
  const meta = MAPMETA[id.split(':').pop()] || {}, adv = id.startsWith('adv:'), W = +(qs.get('W') || 0) || (adv ? 2600 : meta.w || 900);
  A = buildArena(id, stage.look, { stage, W, shape: qs.get('shape') || undefined, plats: st.plats ? undefined : [] }); stage.scene.add(A.group); stage.look = applyLights(stage, A.lights, A.env); fighters(); A.setQ(stage.q);
  stage.r.compile(stage.scene, stage.cam); const ms = performance.now() - t0; A.stats.total = Math.round(ms); return A.stats; }
function step(dt) { now += dt; B.step(1 / 120); for (let i = 0; i < 2; i++) { const f = F[i]; B.world(f.x, f.z, O); rigs[i].update(O.x * PX, -f.y * PX, O.z * PX, B.ax.yaw, dt, dt, now); }
  const a = rigs[0].P.hip, b = rigs[1].P.hip; MID.x = (a.x + b.x) / 2; MID.z = (a.z + b.z) / 2; const yaw = st.yaw !== null ? st.yaw : st.orbit ? now * 0.25 : B.ax.yaw; cam.update(a, b, 0, 0, yaw, dt, now); if (st.view) { const v = st.view, c = stage.cam; c.position.set(v[0], v[1], v[2]); c.lookAt(v[3], v[4], v[5]); c.updateMatrixWorld(); }
  A.feet([{ x: a.x, y: 0, z: a.z }, { x: b.x, y: 0, z: b.z }]); A.update(dt, now, stage.cam, MID); stage.focusSun(MID.x, MID.z); }
function measure() { const r = stage.r, vis = rigs.flatMap((x) => [x.mesh, x.ink, x.wpn, x.wpnInk]), keep = vis.map((m) => m.visible); vis.forEach((m) => { m.visible = false; }); stage.render(now); const all = stage.sceneCalls, tris = stage.sceneTris; stage.sun.castShadow = false; stage.render(now); const main = stage.sceneCalls; stage.sun.castShadow = true; vis.forEach((m, i) => { m.visible = keep[i]; }); stage.render(now); void r; return { calls: main, shadowCalls: all - main, tris: Math.round(tris), withFighters: stage.sceneCalls, trisAll: stage.sceneTris }; }
function hud() { const s = A.stats; $('#hud').innerHTML = `<b>${A.name}</b> <i>${IDS[st.i]} · ${stage.look.name} · ${QUALITY[st.q].name}</i><br>${Math.round(1000 / ft)} khung/giây · ${stage.sceneCalls} lượt vẽ · ${(stage.sceneTris / 1000).toFixed(0)}k tam giác · dựng ${s.total ?? s.ms} ms`; }
function bar() { $('#bar').innerHTML = IDS.map((id, i) => `<button data-i="${i}" aria-pressed="${i === st.i}">${id}</button>`).join('') + `<button data-k="look">Phong cách</button><button data-k="q">Chất lượng</button><button data-k="orbit">Quay vòng</button>`; }
function go(i) { st.i = (i + IDS.length) % IDS.length; show(IDS[st.i]); bar(); }
function frame(t) { requestAnimationFrame(frame); const ms = last ? t - last : 16; last = t; ft += (ms - ft) * 0.1; step(Math.min(0.05, ms / 1000)); stage.render(now); hud(); if (st.cycle && now > (st.next || 8)) { st.next = now + 8; go(st.i + 1); } }
function boot() {
  stage = new Stage($('#gl')); stage.auto = false; const size = () => stage.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); size(); addEventListener('resize', size); cam = new Cam(stage); cam.shakeK = 0; show(IDS[st.i]); bar();
  addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(st.i + 1); else if (e.key === 'ArrowLeft') go(st.i - 1); else if (e.key === 'l') { st.look = st.look === 'muc' ? 'vohiep' : 'muc'; go(st.i); } else if (e.key === 'q') { const k = Object.keys(QUALITY); st.q = k[(k.indexOf(st.q) + 1) % k.length]; go(st.i); } else if (e.key === 'o') st.orbit = !st.orbit; else if (e.key === 'p') { st.plats = !st.plats; go(st.i); } });
  $('#bar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) go(+b.dataset.i); else if (b.dataset.k === 'look') { st.look = st.look === 'muc' ? 'vohiep' : 'muc'; go(st.i); } else if (b.dataset.k === 'q') { const k = Object.keys(QUALITY); st.q = k[(k.indexOf(st.q) + 1) % k.length]; go(st.i); } else if (b.dataset.k === 'orbit') st.orbit = !st.orbit; });
  if (!globalThis.__LAB_MANUAL) requestAnimationFrame(frame);
}
// cho kiểm thử tự động
globalThis.LAB = { IDS, show: (id, look, q) => show(id, look, q), step: (dt, n = 1) => { for (let i = 0; i < n; i++) step(dt); }, render: () => stage.render(now), measure, set yaw(v) { st.yaw = v; }, set view(v) { st.view = v; }, get A() { return A; }, get stage() { return stage; }, hud: () => hud(), ready: true };
try { boot(); } catch (e) { document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;top:40px;left:10px;color:#f88">${e.stack}</pre>`); throw e; }
