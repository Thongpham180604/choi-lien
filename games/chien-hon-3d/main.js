// Chiến Hồn 3D – vòng lặp chính: lõi 120 bước/giây, hình vẽ nội suy theo màn hình.
import { SKILL, WEAPON } from '../chien-hon/data.js';
import { sfx, impact, swingSfx, castSfx, moveSfx, foley, musicMode, musicHint } from '../chien-hon/audio.js';
import { Arena, fighter, rng } from './core/arena.js';
import { CLASS, LEVELS, BAL3 } from './core/roster.js';
import { Stage, QUALITY } from './render3d/stage.js';
import { Temple } from './render3d/temple.js';
import { Rig, PX } from './render3d/rig.js';
import { Fx } from './render3d/fx.js';
import { Cam } from './render3d/camera.js';
import { Input, bindKeys, bindTouch } from './input/keys.js';
import { UI, SET } from './ui/ui.js';
import * as T from './vendor/three.min.js';

const $ = (s) => document.querySelector(s), H = 1 / 120, WIN = 2, ROUND = 90, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// audio.js đọc âm lượng qua HubCore; ngoài trang chủ thì tự cấp
if (!window.HubCore) window.HubCore = { settings: () => ({ sfx: SET.sfx, music: SET.mus, sound: true }) };
if (!window.Hub) window.Hub = { sound: { muted: false, play() {} }, paused: false };
let stage, temple, fx, cam, ui, G = null, now = 0, acc = 0, last = 0, tFx = 0, state = 'load', slowK = 1, chroma = 0; const W0 = [new T.Vector3(), new T.Vector3()], V = new T.Vector3(), O = {}, DIR = { x: 1, z: 0 }, CTX = { yaw: 0 }, MID = { x: 0, z: 0 }, SCR = { x: 0, y: 0 };

function autoQ() { const m = matchMedia('(pointer: coarse)').matches, c = navigator.hardwareConcurrency || 4, g = navigator.deviceMemory || 4; return m ? (c >= 8 && g >= 6 ? 'vua' : 'thap') : c >= 8 ? 'cao' : 'vua'; }
const api = {
  sfx: (s) => sfx(s),
  act(a) {
    if (a === 'fight') { if (!SET.seen) { SET.seen = true; api.apply(); ui.how('fight'); return; } start(); } else if (a === 'how') ui.how('home0'); else if (a === 'set') ui.settings('home0'); else if (a === 'home0') ui.home(); else if (a === 'home') menu(); else if (a === 'again') start(); else if (a === 'pause') pause(); else if (a === 'resume') resume(); else if (a === 'how2') ui.how('p0'); else if (a === 'set2') ui.settings('p0'); else if (a === 'p0') ui.pause();
  },
  apply(k) { if (!stage) return; if (k === 'q') setQ(); if (k === 'look') setLook(); if (k === 'cls' || k === 'foe') menuRigs(); if (k === 'blood') fx.blood = SET.blood ? 1 : 0; if (k === 'shake') cam.shakeK = SET.shake ? 1 : 0; if (k === 'fps') ui.fps.textContent = ''; }
};
function setQ(id) { const q = id || (SET.q === 'auto' ? autoQ() : SET.q); stage.auto = true; stage.setQuality(q); temple.setQ(stage.q); fx.k = stage.q.part; stage.sun.castShadow = true; }
function setLook() { stage.setLook(SET.look); temple.setLook(stage.look); fx.setLook(stage.look); if (G) for (const r of G.rigs) r.setLook(stage.look); warm(); }
// dựng sẵn mọi chương trình đổ bóng để trận đấu không khựng ở lần đầu ra chiêu
function warm() { const s = fx, m = stage.scene; for (const w of [0, 1]) s.ward(w, G.rigs[w], true, 1); const fk = [{ k: 'crescent', c: '#d8fff0', r: 20 }, { k: 'beam', c: '#fff', len: 90 }, { k: 'meteor', r: 40 }, { k: 'ice', c: '#9fe3ff', r: 20 }, { k: 'dragon', c: '#ffd34e', r: 30 }, { k: 'orb', c: '#fff', r: 10 }]; s.frameStart(); fk.forEach((p) => s.proj(p, { x: 0, y: -40, z: 0 }, 0, 0.001)); s.flat(0, 0, 0, 0.01, 0.01, 0.1, '#fff'); s.spike(0, 0, '#fff', 0.01, 0.1, 0, 0); s.glow(0, -30, 0, 0, 0, 0, 0.1, 0.01, 0.01, 1, 1, 1, 1, 0); s.nor.add(0, -30, 0, 0, 0, 0, 0.1, 0.01, 0.01, 1, 1, 1, 1, 0); for (const t of s.tr) t.m.visible = true; s.light.intensity = 0.001; s.nor.step(0.001); s.add.step(0.001); stage.r.compile(m, stage.cam); stage.render(now); s.reset(); }

function mk(cls, foe, lv) { const A = CLASS[cls], B = CLASS[foe], a = BAL3[cls], b = BAL3[foe];
  return [fighter({ id: 'P', team: 0, x: -170, face: 1, w: A.w, s: A.s, ctrl: 'p1', dmgMul: a.dmg, hp: a.hp, col: '#ff8a5a' }), fighter({ id: 'E', team: 1, x: 170, face: -1, w: B.w, s: B.s, lv: lv < 0 ? 1 : LEVELS[lv].lv, ctrl: lv < 0 ? 'dummy' : 'ai', dmgMul: b.dmg, hp: b.hp, col: '#7fe0c4' })]; }
function build(cls, foe, lv) { if (G) for (const r of G.rigs) r.dispose(); fx.reset(); const b = new Arena({ map: 'temple', rand: rng((Math.random() * 1e9) | 0), mode: 'solo' }), F = mk(cls, foe, lv); for (const f of F) b.add(f); F[0].lockOn = true; F[0].keepFace = true; if (lv < 0) b.noEnd = true; const rigs = F.map((f, i) => new Rig(stage, f, i ? foe : cls, i)); G = { ...(G || {}), b, F, rigs, prev: F.map(() => new T.Vector3()), cur: F.map(() => new T.Vector3()), xp: [0, 0], cls, foe, lv }; snap(); G.prev.forEach((p, i) => p.copy(G.cur[i])); cam.yaw = null; }
const snap = () => { const { b, F, cur, prev } = G; F.forEach((f, i) => { prev[i].copy(cur[i]); G.xp[i] = f.x + f.xoff; b.world(f.x, f.z, O); cur[i].set(O.x * PX, -f.y * PX, O.z * PX); }); for (const p of b.p) { b.world(p.x, p.z || 0, O); p._px = p._cx ?? O.x; p._py = p._cy ?? p.y; p._pz = p._cz ?? O.z; p._cx = O.x; p._cy = p.y; p._cz = O.z; } };
function menuRigs() { if (state !== 'menu') return; build(SET.cls, SET.foe, 1); G.F[0].face = 1; G.F[0].x = 0; G.F[1].x = 420; snap(); G.prev.forEach((p, i) => p.copy(G.cur[i])); G.rigs[1].hide = true; cam.mode = 'menu'; cam.menuP = { x: 0, z: 0 }; cam.menuYaw = 0.42; }
function menu() { state = 'menu'; Input.active = false; stage.u.desat = 0; stage.u.fade = 1; menuRigs(); ui.home(); musicMode('menu'); }
function start() { G && (G.wins = [0, 0]); state = 'fight'; build(SET.cls, SET.foe, SET.lv); G.wins = [0, 0]; G.round = 1; G.S = { dealt: 0, combo: 0, parry: 0, evade: 0, tired: 0 }; faces(); round(true); musicMode('fight', { map: 'temple' }); }
function faces() { const keep = stage.cam.position.clone(), q = stage.cam.quaternion.clone(), fov = stage.cam.fov; G.rigs.forEach((r, i) => { step3d(1 / 60, 0); const h = r.P.head, s = i ? -1 : 1, c = stage.cam; c.fov = 24; c.aspect = 1; c.position.set(h.x + s * 0.62, h.y + 0.06, h.z + 1.05); c.lookAt(h.x + s * 0.03, h.y + 0.03, h.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); stage.render(now); const g = stage.canvas, t = document.createElement('canvas'); t.width = t.height = 132; t.getContext('2d').drawImage(g, 0, 0, g.width, g.height, 0, 0, 132, 132); ui.faces(i, t); }); const c = stage.cam; c.fov = fov; c.aspect = stage.aspect; c.position.copy(keep); c.quaternion.copy(q); c.updateProjectionMatrix(); }
function round(first) { const { F, lv } = G; Input.clear(); G.phase = 'intro'; G.pt = first ? 2.7 : 1.5; G.time = lv < 0 ? 999 : ROUND; G.over = false; ui.begin(F[0], F[1], [[CLASS[G.cls].name, 'Bạn'], [CLASS[G.foe].name, lv < 0 ? 'Mộc nhân' : LEVELS[lv].name]]); ui.pips(G.wins); if (first) cam.intro(); else cam.mode = 'fight'; stage.u.desat = 0; acc = 0; Input.active = true; if (lv < 0) ui.banner('Tập luyện', 'Đánh thử thoải mái, Esc để thoát', 1.6); else ui.banner('Hiệp ' + G.round, first ? 'Đền Hoàng Hôn' : '', first ? 2 : 1.1); sfx('round'); }
function pause() { if (state !== 'fight') { if (state === 'pause') resume(); return; } state = 'pause'; window.Hub.paused = true; Input.clear(); ui.pause(); musicMode('off'); }
function resume() { state = 'fight'; window.Hub.paused = false; ui.screen(''); Input.clear(); last = 0; musicMode('fight', { map: 'temple' }); }

function onEvent(e) {
  if (e.k === 'sfx') { sfx(e.s); return; } const b = G.b, me = e.f === 'P', wp = typeof e.w === 'string' ? WEAPON[e.w] : null; if (!moveSfx(e, b, wp && wp.g)) { if (e.k === 'hit') { if (wp) impact(wp.g, e.big, e.dmg); } else if (e.k === 'swing') { if (wp) swingSfx(wp.g, e.heavy); } else if (e.k === 'cast') { if (SKILL[e.id]) castSfx(SKILL[e.id].g); } else if (e.k === 'die' || (e.k === 'land' && e.big)) sfx('fall'); else if (e.k === 'pdodge') sfx('pdodge'); else if (e.k === 'counter') sfx('counter'); }
  const src = e.f === 'P' ? G.F[0] : e.f === 'E' ? G.F[1] : null; let z = e.z; if (z === undefined) z = src ? src.z : 0; const x = e.x !== undefined ? e.x : src ? src.x : 0; b.world(x, z, O); const P = { x: O.x * PX, z: O.z * PX }, c = Math.cos(b.ax.yaw), s = Math.sin(b.ax.yaw); DIR.x = c; DIR.z = -s; CTX.yaw = b.ax.yaw;
  switch (e.k) {
    case 'shake': cam.shake(e.v); return;
    case 'hit': { const F = e.force || 0.3, y = clamp(-e.y * PX, 0.1, 3), d = e.dir || 1, r = G.rigs[me ? 0 : 1]; fx.hit(P.x, y, P.z, c * d, -s * d, F, e.ch || e.pun, e.leg, e.c); if (SET.flash) r.hurt(0.35 + F * 0.5); cam.shake(2 + F * 9); cam.kick(F * 0.9); if (e.big || F > 0.6) chroma = SET.flash ? 0.5 + F * 0.5 : 0; if (SET.numbers && e.dmg >= 1) pop3(P.x + ((e.combo || 0) % 3 - 1) * 0.2, y + 0.2 + ((e.combo || 0) % 4) * 0.13, P.z, Math.round(e.dmg), e.ch || e.big ? 'big' : ''); if (me && Input.touch && navigator.vibrate) navigator.vibrate(e.big ? 35 : 14); if (!me) G.S.combo = Math.max(G.S.combo, e.combo || 0); return; }
    case 'text': pop3(P.x, Math.max(1.7, -e.y * PX + 0.3), P.z, e.s, 'txt', e.c, 0.95); return;
    case 'parry': if (me) G.S.parry++; cam.shake(7); cam.kick(0.8); break; case 'evade': if (me) G.S.evade++; break; case 'tired': if (me) G.S.tired++; break; case 'clash': cam.shake(6); break; case 'gbreak': cam.shake(8); break; case 'rage': cam.kick(1); break;
    case 'ko': ko(b.winner); return;
  }
  fx.ev(e, P, DIR, CTX);
}
function pop3(x, y, z, t, cls, c, life) { V.set(x, y, z).project(stage.cam); if (V.z > 1) return; ui.pop((V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * innerHeight, t, cls, c, life); }
function ko(w) { if (G.over) return; G.over = true; G.phase = 'ko'; G.pt = 3.1; G.w = w; Input.active = false; cam.koShot(() => G.rigs[w === 0 ? 1 : 0].P.hip); if (SET.flash) chroma = 1; sfx('ko'); ui.banner(w < 0 ? 'Hòa' : 'K.O.', '', 1.7); if (w >= 0) G.wins[w]++; ui.pips(G.wins); }
function endRound() { const { F, S, wins } = G; S.dealt += F[1].taken || 0; if (wins[0] >= WIN || wins[1] >= WIN) { const win = wins[0] > wins[1]; state = 'result'; G.phase = 'end'; musicMode(win ? 'win' : 'lose'); ui.result(win, S); return; } G.round++; build(G.cls, G.foe, G.lv); round(false); }

// một khung hình 3D: a = tỉ lệ nội suy giữa hai bước lõi
function step3d(dt, a) {
  const { b, F, rigs, prev, cur } = G, frozen = b.hitstop > 0, slow = b.slow > 0 ? 0.3 : 1, run = state === 'fight' && G.phase !== 'intro', gdt = state === 'menu' || !run ? dt : frozen ? 0 : dt * slow; now += dt; fx.frameStart();
  for (let i = 0; i < 2; i++) { const f = F[i], w = W0[i].lerpVectors(prev[i], cur[i], a), r = rigs[i]; f.rx = G.xp[i] + (f.x + f.xoff - G.xp[i]) * a; f.ry = -w.y / PX; r.update(w.x, w.y, w.z, b.ax.yaw, dt * slow, gdt, now); if (r.hide) r.mesh.visible = r.ink.visible = r.wpn.visible = r.wpnInk.visible = false; const m = f.mv, tr = fx.tr[i];
    if (!frozen && f.st === 'atk' && m && !m.leg && !m.nohit && f.t > m.a0 * 0.55 && f.t < m.a1 + 0.05) tr.push(r.tip, r.base, now, r.P.neck); tr.update(now - (frozen ? dt * 0.6 : 0), r.cls === 'bua' ? 0.17 : 0.13, stage.look.toon ? 1 : 0.85); if (!r.hide) fx.ward(i, r, !!f.fx.shield && !f.dead, dt); if (r.thud > 0) { fx.dust(r.P.hip.x, r.P.hip.z, 8, 1.4); sfx('fall'); r.thud = 0; } if (r.clank) { r.clank = 0; sfx('block'); }
    if (f.fx.rage > 0 && Math.random() < dt * 26) { const c = fx.col('#ff6a3a', 2.4); fx.glow(r.P.hip.x + (Math.random() - 0.5) * 0.5, 0.2 + Math.random(), r.P.hip.z + (Math.random() - 0.5) * 0.5, 0, 1.6, 0, 0.5, 0.05, 0.01, c[0], c[1], c[2], 0.9, 1, 0.5, 0, 5); } }
  for (const p of b.p) if (p._cx !== undefined) { O.x = (p._px + (p._cx - p._px) * a) * PX; O.y = -(p._py + (p._cy - p._py) * a) * PX; O.z = (p._pz + (p._cz - p._pz) * a) * PX; fx.proj(p, O, b.ax.yaw, gdt); } fx.frameEnd(gdt, dt);
  cam.update(W0[0], W0[1], W0[0].y, W0[1].y, b.ax.yaw, dt, now); MID.x = cam.mode === 'menu' ? W0[0].x : (W0[0].x + W0[1].x) / 2; MID.z = cam.mode === 'menu' ? W0[0].z : (W0[0].z + W0[1].z) / 2; O.x = rigs[0].P.hip.x; O.z = rigs[0].P.hip.z; O.y = cur[0].y; V.set(rigs[1].hide ? 99 : rigs[1].P.hip.x, cur[1].y, rigs[1].P.hip.z); temple.feet(O, V); temple.update(now, dt, stage.cam, MID); stage.focusSun(MID.x, MID.z);
}
function tickFight(dt) {
  const { b, F } = G; if (G.phase === 'intro') { G.pt -= dt; if (G.pt <= 0) { G.phase = 'fight'; if (G.lv >= 0) { ui.banner('Đấu!', '', 0.8); sfx('counter'); } Input.clear(); } return 0; }
  acc += dt; let n = 0; if (Input.active) Input.apply(F[0]); while (acc >= H && n < 9) { acc -= H; n++; b.step(H); snap(); if (b.ev.length) { const E = b.ev.slice(); b.ev.length = 0; for (const e of E) onEvent(e); } } if (n >= 9) acc = 0;
  if (G.phase === 'fight' && b.hitstop <= 0 && G.lv >= 0) { G.time -= dt; if (G.time <= 0 && !G.over) { const p = F[0].hp / F[0].maxHp, q = F[1].hp / F[1].maxHp, w = p === q ? -1 : p > q ? 0 : 1; b.over = true; G.over = true; G.phase = 'ko'; G.pt = 2.4; G.w = w; Input.active = false; ui.banner('Hết giờ', w < 0 ? 'Hòa' : w === 0 ? 'Bạn thắng hiệp này' : 'Đối thủ thắng hiệp này', 1.9); if (w >= 0) G.wins[w]++; ui.pips(G.wins); } }
  if (G.lv < 0) { const d = F[1]; if (d.st !== 'hit' && d.hp < d.maxHp) d.hp = Math.min(d.maxHp, d.hp + d.maxHp * dt * 0.5); if (d.hp < d.maxHp * 0.2) d.hp = d.maxHp * 0.5; }
  if (G.phase === 'ko') { G.pt -= dt; if (G.pt < 0.35) stage.u.fade = clamp(G.pt / 0.35, 0, 1); if (G.pt <= 0) { stage.u.fade = 1; endRound(); } } foley(b, dt); musicHint(F[0], b); return acc / H;
}
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden) { last = 0; return; } if (!last) { last = t; return; } const ms = t - last; last = t; if (ms < 1) return; const dt = Math.min(ms / 1000, 0.05); if (state === 'pause') return; stage.govern(ms);
  let a = 1; if (state === 'fight') a = tickFight(dt); step3d(dt, a); chroma *= Math.exp(-dt * 9); stage.u.speed = chroma; const P = G.F[0]; stage.u.red = state === 'fight' && !P.dead && P.hp < P.maxHp * 0.25 ? 0.3 + 0.14 * Math.sin(now * 5) : 0; stage.u.desat += ((G.phase === 'ko' && G.w === 1 && state !== 'menu' ? 0.55 : P.tired && state === 'fight' ? 0.22 : 0) - stage.u.desat) * Math.min(1, dt * 5);
  if (state === 'fight') { V.set(W0[0].x, W0[0].y - 0.09, W0[0].z).project(stage.cam); SCR.x = (V.x * 0.5 + 0.5) * innerWidth; SCR.y = (-V.y * 0.5 + 0.5) * innerHeight; ui.tick(dt, G.F, G.time, SCR); } stage.render(now);
  if (SET.fps && (tFx += dt) > 0.4) { tFx = 0; ui.fps.textContent = `${Math.round(stage.fps)} khung/giây · ${stage.q.name} ${Math.round(stage.scale * 100)}% · ${stage.sceneCalls} lượt vẽ`; }
}
async function boot() {
  const bar = $('.lb u'), say = (p, s) => { bar.style.width = p + '%'; if (s) $('#loadT').textContent = s; return new Promise((r) => setTimeout(r, 16)); };
  try { stage = new Stage($('#gl')); } catch (e) { $('#loadT').textContent = 'Trình duyệt này chưa bật WebGL2 nên không chạy được bản 3D. Hãy cập nhật trình duyệt hoặc bật tăng tốc phần cứng rồi tải lại trang.'; return; }
  await say(25); stage.look = null; stage.setLook(SET.look); const size = () => stage.resize(innerWidth, innerHeight, window.devicePixelRatio || 1); stage.setQuality(SET.q === 'auto' ? autoQ() : SET.q); size(); addEventListener('resize', size); temple = new Temple(stage); await say(55, 'Đang mài kiếm…'); fx = new Fx(stage); cam = new Cam(stage); fx.blood = SET.blood ? 1 : 0; cam.shakeK = SET.shake ? 1 : 0; fx.k = stage.q.part; stage.onDrop = (q) => { if (SET.q === 'auto') setQ(q); }; ui = new UI(api);
  bindKeys($('#gl')); bindTouch($('#tz'), $('#knob'), $('#pad')); Input.onPause = () => { if (state === 'fight' || state === 'pause') pause(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'fight') pause(); });
  await say(75, 'Võ sĩ đang vào sân…'); menu(); step3d(1 / 60, 1); warm(); if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); await say(100); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 700);
  if (!globalThis.__CH3D_KEEP) requestAnimationFrame(frame);
}
// cho kiểm thử tự động: tự bước khung hình
export const dbg = { frame(ms) { last = last || 1; frame(last + ms); }, get G() { return G; }, get stage() { return stage; }, get state() { return state; }, Input, SET, api, step: (dt) => { stage.auto = false; let a = 1; if (state === 'fight') a = tickFight(dt); step3d(dt, a); if (state === 'fight') { V.set(W0[0].x, W0[0].y - 0.09, W0[0].z).project(stage.cam); SCR.x = (V.x * 0.5 + 0.5) * innerWidth; SCR.y = (-V.y * 0.5 + 0.5) * innerHeight; ui.tick(dt, G.F, G.time, SCR); } }, draw: () => stage.render(now) }; void QUALITY; void slowK;
if (globalThis.__CH3D_KEEP) globalThis.CH3D = dbg;
boot();
