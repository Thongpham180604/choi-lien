// Phòng thử hiệu ứng 3D: tung từng chiêu (mọi SKILL theo id) vào mộc nhân, bắn súng, trúng đòn theo hệ, đỡ/gạt/phá thủ, K.O., trạng thái.
// Chạy tay: mở trang, chọn chiêu. Tự động: window.LAB.run(id, times) → ảnh dải khung hình (dataURL).
globalThis.__CH3D_KEEP = 1;
import * as T from './vendor/three.min.js';
import { SKILL, SKILLS, WEAPON, WEAPONS } from '../data.js';
import { Arena, fighter, rng } from './core/arena.js';
import { useSkill } from '../logic.js';
import { Stage } from './render3d/stage.js';
import { Temple } from './render3d/temple.js';
import { Rig, PX } from './render3d/rig.js';
import { Cam } from './render3d/camera.js';
import { createFx } from './render3d/fx/index.js';

const $ = (s) => document.querySelector(s), H = 1 / 120;
const Q = new URLSearchParams(location.search);
const stage = new Stage($('#gl')); stage.setLook(Q.get('look') || 'vohiep'); stage.setQuality(Q.get('q') || 'cao'); stage.auto = false;
const size = () => stage.resize(innerWidth, innerHeight, Math.min(2, window.devicePixelRatio || 1)); size(); addEventListener('resize', size);
const temple = new Temple(stage), cam = new Cam(stage); cam.shakeK = 0;
let b = null, rigs = new Map(), now = 0, P = null, E = null; const O = {}, A = new T.Vector3(), B2 = new T.Vector3(), MID = { x: 0, z: 0 };
const fx = createFx(stage.scene, { battle: () => b, rigOf: (id) => { for (const [f, r] of rigs) if (f.id === id) return r; return null; }, look: stage.look, quality: Q.get('q') || 'cao', blood: true });
const feel = { shake: 0 };
function setup(o = {}) {
  for (const r of rigs.values()) r.dispose(); rigs.clear(); fx.reset();
  b = new Arena({ map: 'temple', rand: rng(7), mode: 'solo' }); b.noEnd = !o.ko;
  P = fighter({ id: 'P', team: 0, x: o.px ?? -200, face: 1, w: o.w || 'sword', s: [], ctrl: 'p1', col: '#ff8a5a', lv: 9 });
  E = fighter({ id: 'E', team: 1, x: o.ex ?? 160, face: -1, w: o.ew || 'sword', s: [], lv: 1, ctrl: 'dummy', col: '#7fe0c4', hp: o.ehp || 50 });
  b.add(P); b.add(E); P.lockOn = true; P.keepFace = true; P.en = 100; sync(); now = 0;
}
function sync() { for (const f of b.f) if (!rigs.has(f) && !f.beast) rigs.set(f, new Rig(stage, f, f.team ? 'thuong' : 'kiem', f.team ? 1 : 0)); for (const [f, r] of rigs) if (!b.f.includes(f) || f.vanish) { r.dispose(); rigs.delete(f); } }
function sim(dt) {
  let n = Math.round(dt / H); while (n-- > 0) { if (P.input) P.input(); b.step(H); const E2 = b.ev.slice(); b.ev.length = 0; for (const e of E2) { const r = fx.ev(e); if (r && r.shake) feel.shake = Math.max(feel.shake, r.shake); } }
  sync(); const frozen = b.hitstop > 0, gdt = frozen ? 0 : dt; now += dt;
  for (const [f, r] of rigs) { b.world(f.x, f.z || 0, O); r.update(O.x * PX, -f.y * PX, O.z * PX, b.ax.yaw, dt, gdt, now); r.mesh.visible = r.wpn.visible = !f.dead || !f.vanish; }
  fx.update(gdt, dt, 1);
  b.world(P.x, P.z, O); A.set(O.x * PX, -P.y * PX, O.z * PX); b.world(E.x, E.z, O); B2.set(O.x * PX, -E.y * PX, O.z * PX);
  cam.update(A, B2, A.y, B2.y, b.ax.yaw, dt, now); MID.x = (A.x + B2.x) / 2; MID.z = (A.z + B2.z) / 2; temple.update(now, dt, stage.cam, MID); stage.focusSun(MID.x, MID.z);
}
const draw = () => stage.render(now);
function cast(id) { P.en = 100; P.cd = {}; P.st = 'idle'; P.t = 0; const ok = useSkill(b, P, id, E); return ok; }
// chụp: thu nhỏ khung WebGL vào dải
function strip(frames, w = 384) { const h = Math.round(w * innerHeight / innerWidth), c = document.createElement('canvas'); c.width = w * frames.length; c.height = h; const g = c.getContext('2d'); frames.forEach((f, i) => g.drawImage(f, i * w, 0, w, h)); return c.toDataURL('image/jpeg', 0.8); }
function grab() { const g = stage.canvas, c = document.createElement('canvas'); c.width = g.width; c.height = g.height; c.getContext('2d').drawImage(g, 0, 0); return c; }
async function runScenario(kick, times, opt) { setup(opt); for (let i = 0; i < 20; i++) sim(1 / 60); let t = 0; const st = kick() || {}; const fr = [], info = { draws: 0, tris: 0, calls: 0 };
  for (const T0 of times) { while (t < T0 - 1e-6) { if (st.each) st.each(t); sim(1 / 60); t += 1 / 60; } draw(); const s = fx.stats(); info.draws = Math.max(info.draws, s.draws); info.calls = Math.max(info.calls, stage.sceneCalls || 0); info.tris = Math.max(info.tris, stage.sceneTris || 0); fr.push(grab()); }
  return { img: strip(fr, opt && opt.sw || 384), ...info }; }
const TIMES = [0.12, 0.35, 0.6, 0.95, 1.5];
const SC = {
  // súng / cung: bắn 3 phát
  gun: (wid) => () => { P.w = WEAPON[wid]; P.ammo = P.w.fire ? P.w.fire.mag : 0; let k = 0; P.input = () => { P.in.atk = (k++ % 30) < 2; }; },
  melee: (wid) => () => { let k = 0; P.input = () => { P.in.atk = (k++ % 40) < 2; }; },
  hitEl: (el) => () => { const c = { fire: '#ff7a3a', ice: '#9fe3ff', bolt: '#f2e14e', wind: '#bdf2dc', earth: '#c9a46a', dark: '#8a5ad8', light: '#fff6a8', venom: '#7cf29a', blood: '#e8536f', water: '#5ab8ff', steel: '#ffffff' }[el]; const w = WEAPONS.find((q) => q.el === { fire: 'hoa', ice: 'bang', bolt: 'loi', wind: 'phong', earth: 'tho', dark: 'am', light: 'quang', venom: 'doc', blood: 'huyet', water: 'thuy' }[el] && q.g === 'blade'); return { each: (t) => { if (Math.abs(t % 0.3) < 1 / 70) b.emit({ k: 'hit', x: E.x - 20, y: E.y - 100, c, big: t > 0.5, dmg: 30, force: 0.3 + (t % 0.9), f: 'E', team: 1, dir: 1, w: w ? w.id : 'sword', by: 'P' }); } }; },
  def: () => { const ks = ['block', 'parry', 'clash', 'gbreak', 'punish']; let i = 0; return { each: (t) => { if (Math.abs(t % 0.28) < 1 / 70 && i < ks.length) b.emit({ k: ks[i++], x: E.x - 30, y: E.y - 110, dir: 1, force: 0.7, f: 'E' }); } }; },
  ko: () => { E.hp = 1; let k = 0; P.input = () => { P.in.hvy = (k++ % 50) < 2; }; },
  status: (key) => () => { const fx2 = { shield: { shield: 9, shieldHp: 300 }, aura: { aura: 9 }, gold: { gold: 9 }, titan: { titan: 9 }, rage: { rage: 9 }, burn: { burn: 9 }, curse: { curse: 9 }, seal: { seal: 9 }, sub: { sub: 9 }, slow: { slow: 9 }, haste: { haste: 9 }, iron: { iron: 9 } }[key] || {}; Object.assign(P.fx, fx2); if (key === 'aura' || key === 'gold' || key === 'titan') b.emit({ k: 'aura', x: P.x, y: P.y - 70, c: key === 'titan' ? '#b48aff' : '#ff5a5a', f: 'P', gold: key === 'gold', titan: key === 'titan' }); },
  ev: (list) => () => { let i = 0; return { each: (t) => { if (i < list.length && t >= i * 0.25) { const e = { ...list[i++] }; if (e.x === undefined) e.x = E.x; b.emit(e); } } }; }
};
window.LAB = {
  skills: SKILLS.map((s) => s.id), SKILL,
  async run(id, times = TIMES, opt = {}) { const S = SKILL[id]; if (!S) return null; let ok = false; const r = await runScenario(() => { ok = cast(id); }, times, opt); r.ok = ok; return r; },
  async scen(name, arg, times = TIMES, opt = {}) { const f = SC[name]; return runScenario(arg !== undefined ? f(arg) : f, times, opt); },
  guns: WEAPONS.filter((w) => w.kind === 'gun' && !w.el).map((w) => w.id),
  stats: () => ({ fx: fx.stats(), calls: stage.sceneCalls, tris: stage.sceneTris }),
  fx, get b() { return b; }, sim, draw, setup, cast
};
// chạy tay
setup(); const sel = $('#sk'); for (const s of SKILLS) { const o = document.createElement('option'); o.value = s.id; o.textContent = `${s.id} · ${s.vi} (${s.t}${s.p && s.p.k ? ':' + s.p.k : ''})`; sel.appendChild(o); }
$('#go').onclick = () => { setup(); for (let i = 0; i < 10; i++) sim(1 / 60); cast(sel.value); };
if (!Q.has('auto')) { let last = 0; const loop = (t) => { requestAnimationFrame(loop); const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t; sim(dt); draw(); const s = fx.stats(); $('#st').textContent = `${s.draws} fx draws · ${stage.sceneCalls} calls · ${(stage.sceneTris / 1000) | 0}k tris`; }; requestAnimationFrame(loop); }
window.LAB.ready = true;
