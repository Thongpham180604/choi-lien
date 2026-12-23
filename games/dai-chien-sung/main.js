// Đại Chiến Súng Ống – đấu súng một màn hình: thùng vũ khí rơi từ trời, 8 đấu trường, 2 người đối kháng hoặc leo hạng với 8 đối thủ máy.
import { Hub, T, $, clamp, lerp, rand, irand, pick, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, bar, sprite, shade, ui as mkUI, esc, fmt, moveBox } from './kit.js';
import { TS, AW, AH, E, SOLID, PLAT, LAVA, ARENAS, build } from './arenas.js';
import { createOnline, Interp, num, q } from './net2p.js';

const S = stage({ minW: 360, minH: 300 });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const pad1 = touchPad($('play'), [
  { side: 'l', items: [{ id: 'mv', kind: 'stick', label: T('chạy · ↓ rơi xuống', 'move · ↓ drop') }] },
  { side: 'r', items: [{ id: 'jump', kind: 'btn', label: T('NHẢY', 'JUMP'), aria: 'jump' }, { id: 'fire', kind: 'btn', label: T('BẮN', 'FIRE'), big: true, aria: 'fire' }] }
]);
const pad2 = touchPad($('play'), [
  { side: 'l', items: [{ id: 'm1', kind: 'stick', cls: 'p1', label: 'P1' }, { kind: 'col', items: [{ id: 'f1', kind: 'btn', label: T('BẮN', 'FIRE'), cls: 'sm', aria: 'p1 fire' }, { id: 'j1', kind: 'btn', label: T('NHẢY', 'JUMP'), cls: 'sm', aria: 'p1 jump' }] }] },
  { side: 'r', items: [{ kind: 'col', items: [{ id: 'f2', kind: 'btn', label: T('BẮN', 'FIRE'), cls: 'sm', aria: 'p2 fire' }, { id: 'j2', kind: 'btn', label: T('NHẢY', 'JUMP'), cls: 'sm', aria: 'p2 jump' }] }, { id: 'm2', kind: 'stick', cls: 'p2', label: 'P2' }] }
], { cls: 'duo' });
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
const TAU = Math.PI * 2, PW = AW * TS, PH = AH * TS;
const WP = {
  pistol: { n: 'Súng lục', e: 'Pistol', dmg: 12, rate: 0.32, sp: 560, ammo: Infinity, kb: 90, c: '#fff3b0' },
  smg: { n: 'Tiểu liên', e: 'SMG', dmg: 6, rate: 0.075, sp: 600, ammo: 40, kb: 45, spread: 0.07, c: '#ffd36a' },
  shotgun: { n: 'Súng hoa cải', e: 'Shotgun', dmg: 8, rate: 0.75, sp: 500, ammo: 6, kb: 60, pellets: 7, life: 0.32, c: '#ffb13d' },
  sniper: { n: 'Súng bắn tỉa', e: 'Sniper', dmg: 58, rate: 1.1, sp: 1500, ammo: 4, kb: 320, c: '#9ff5ff' },
  rocket: { n: 'Bazooka', e: 'Bazooka', dmg: 42, rate: 1, sp: 240, ammo: 3, kb: 0, boom: 56, c: '#ff6a3d' },
  grenade: { n: 'Phóng lựu', e: 'Grenade launcher', dmg: 38, rate: 0.7, sp: 330, ammo: 5, kb: 0, boom: 58, lob: true, c: '#7dffb0' },
  laser: { n: 'Súng laser', e: 'Laser rifle', dmg: 5, rate: 0.05, sp: 0, ammo: 50, kb: 25, beam: true, c: '#ff5ad8' },
  minigun: { n: 'Súng máy quay', e: 'Minigun', dmg: 5, rate: 0.045, sp: 640, ammo: 90, kb: 34, spread: 0.12, slow: true, c: '#ff9f43' }
};
const WKEYS = Object.keys(WP).filter((k) => k !== 'pistol');
const BOTS = [
  { n: 'Tân Binh Tí', e: 'Rookie Tee', col: '#7fd06a', hat: 'cap', sk: 0.15 },
  { n: 'Cô Ba Hai Súng', e: 'Twin-gun Ba', col: '#ff8ac8', hat: 'bow', sk: 0.3 },
  { n: 'Cao Bồi Gió', e: 'Wind Cowboy', col: '#e0a050', hat: 'cowboy', sk: 0.42 },
  { n: 'Ninja Lửa', e: 'Fire Ninja', col: '#ff5a3d', hat: 'band', sk: 0.55 },
  { n: 'Robot Bù Lon', e: 'Bolt Bot', col: '#9aa3b8', hat: 'antenna', sk: 0.66 },
  { n: 'Sát Thủ Băng', e: 'Frost Hitman', col: '#9ff5ff', hat: 'beanie', sk: 0.76 },
  { n: 'Đại Uý Sấm', e: 'Captain Thunder', col: '#ffde59', hat: 'helmet', sk: 0.86 },
  { n: 'Bóng Ma Vũ Trụ', e: 'Cosmic Phantom', col: '#b08aff', hat: 'halo', sk: 0.97 }
];
const sv = store('save', { ladder: 0, wins: 0, seen: [], rounds: 3, flawless: 0 });
const D = sv.data;

let mode = 'menu', M = null, tAll = 0, mapCv = null, bgCv = null, cam = { x: PW / 2, y: PH / 2, z: 1 };
// ---------- trận đấu ----------
function startMatch(o) {
  const { A, g } = build(o.arena);
  M = { ...o, A, g, f: [], bul: [], items: [], crates: [], fx: [], score: [0, 0], round: 0, state: 'intro', stT: 1.6, crateT: 2.5, t: 0, slow: 0, roundDmg: [0, 0], ev: [] };
  M.f.push(mkFighter(0, A.spawn[0], '#e8483a', 'band', null));
  if (o.vs === 'bot') { const b = BOTS[o.bot]; M.f.push(mkFighter(1, A.spawn[1], b.col, b.hat, b)); } else M.f.push(mkFighter(1, A.spawn[1], '#3a8ae8', 'cap', null));
  buildArt(); resetRound(true);
  mode = 'play'; U.hide(); $('pauseBtn').hidden = false; F.clear();
  pad1.show(o.vs !== 'pvp'); pad2.show(o.vs === 'pvp');
  Hub.started();
  music.play({ id: 'a' + o.arena, bpm: 140 + o.arena * 2, root: [110, 98, 92.5, 103.8, 116.5, 123.5, 87.3, 82.4][o.arena], scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 5, 3, 4], [0, 3, 4, 3], [0, 6, 5, 4], [0, 5, 6, 4]][o.arena % 4], seed: 60 + o.arena, lead: o.arena % 2 ? 'square' : 'sawtooth', beat: 'k..sk.s.k..sk.ss', bass: 'x.xox.x.x.xox.xo', intensity: 0.85 });
}
function mkFighter(i, sp, col, hat, bot) { return { i, col, hat, bot, sx: (sp[0] + 0.5) * TS, sy: (sp[1] + 1) * TS, w: 14, h: 20, wins: 0, ai: bot ? { t: 0, react: 0, jumpT: 0, want: 0, fireT: 0, dodge: 0 } : null }; }
function resetRound(first) {
  for (const f of M.f) Object.assign(f, { x: f.sx - 7, y: f.sy - 20, vx: 0, vy: 0, hp: 100, face: f.i ? -1 : 1, wp: 'pistol', ammo: Infinity, cd: 0, onG: false, dead: false, inv: 1.2, run: 0, flash: 0, port: 0, spin: 0, coy: 0, buf: 0, drop: 0, hurtT: 0 });
  M.bul = []; M.items = []; M.crates = []; M.crateT = 2; M.roundDmg = [0, 0]; rbuf.clear();
  if (!first) M.round++;
  M.state = 'intro'; M.stT = 1.4;
}
const at = (tx, ty) => (tx < 0 || tx >= AW || ty < 0 || ty >= AH ? E : M.g[ty * AW + tx]);
const solid = (tx, ty) => (tx < 0 || tx >= AW ? ty < AH : at(tx, ty) === SOLID);
const oneway = (tx, ty) => at(tx, ty) === PLAT;

// ---------- vẽ sẵn ----------
function buildArt() {
  const A = M.A, sc = Math.min(2.5, S.k * S.dpr * 1.6);
  bgCv = sprite(PW, PH, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, A.sky[0]); gr.addColorStop(1, A.sky[1]); g.fillStyle = gr; g.fillRect(0, 0, PW, PH);
    let s = 7 + M.arena * 13; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    if (A.deco === 'city' || A.deco === 'train') { for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(255,255,255,${r() * 0.7})`; g.fillRect(r() * PW, r() * PH * 0.5, 1.5, 1.5); } g.fillStyle = 'rgba(0,0,0,.35)'; let x = 0; while (x < PW) { const w = 30 + r() * 50, h = 80 + r() * 160; g.fillRect(x, PH - h, w, h); g.fillStyle = 'rgba(255,210,120,.25)'; for (let k = 0; k < 10; k++) g.fillRect(x + 4 + r() * (w - 8), PH - h + 6 + r() * (h - 12), 3, 4); g.fillStyle = 'rgba(0,0,0,.35)'; x += w + 4; } }
    else if (A.deco === 'lava') { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(0, PH); g.lineTo(120, 120); g.lineTo(220, 160); g.lineTo(320, 60); g.lineTo(420, 150); g.lineTo(520, 100); g.lineTo(PW, 200); g.lineTo(PW, PH); g.fill(); g.fillStyle = 'rgba(255,120,40,.25)'; g.beginPath(); g.arc(320, 60, 40, 0, TAU); g.fill(); }
    else if (A.deco === 'lab') { g.strokeStyle = 'rgba(90,224,200,.12)'; g.lineWidth = 1; for (let x = 0; x < PW; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, PH); g.stroke(); } for (let y = 0; y < PH; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(PW, y); g.stroke(); } for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,224,200,.12)'; rr(g, 30 + k * 105, 40, 50, 90, 8); g.fill(); } }
    else if (A.deco === 'bamboo') { for (let k = 0; k < 26; k++) { const x = r() * PW, w = 6 + r() * 6; g.fillStyle = `rgba(30,80,40,${0.3 + r() * 0.4})`; g.fillRect(x, 0, w, PH); for (let y = 20; y < PH; y += 40 + r() * 20) g.fillRect(x - 2, y, w + 4, 3); } }
    else if (A.deco === 'ice') { g.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 8; k++) { const x = k * 90 + 20; g.beginPath(); g.moveTo(x, PH); g.lineTo(x + 30, 140 + r() * 60); g.lineTo(x + 60, PH); g.fill(); } }
    else if (A.deco === 'space') { for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(255,255,255,${r()})`; g.fillRect(r() * PW, r() * PH, r() * 2, r() * 2); } g.fillStyle = '#c8c0e0'; g.beginPath(); g.arc(520, 70, 40, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.arc(508, 60, 9, 0, TAU); g.arc(536, 84, 6, 0, TAU); g.fill(); }
    else if (A.deco === 'crates') { g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 5; k++) g.fillRect(20 + k * 130, 100, 80, 220); g.fillStyle = 'rgba(255,220,140,.15)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(100 + k * 150, 0); g.lineTo(60 + k * 150, PH); g.lineTo(140 + k * 150, PH); g.fill(); } }
  }, sc);
  mapCv = sprite(PW, PH, (g) => {
    for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
      const v = at(x, y), X = x * TS, Y = y * TS;
      if (v === SOLID) {
        g.fillStyle = (x + y) % 2 ? A.tile : shade(A.tile, -0.08); g.fillRect(X, Y, TS + 0.5, TS + 0.5);
        g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(X + ((x * 7) % 12) + 2, Y + ((y * 5 + x) % 12) + 4, 4, 3);
        if (at(x, y - 1) !== SOLID) { g.fillStyle = A.top; g.fillRect(X, Y, TS + 0.5, 4); g.fillStyle = shade(A.top, 0.35); g.fillRect(X, Y, TS + 0.5, 1.2); if (A.ice) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(X + 3, Y + 1, 8, 1); } }
        if (at(x - 1, y) !== SOLID) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(X, Y, 2, TS); }
        if (at(x + 1, y) !== SOLID) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + TS - 2, Y, 2, TS); }
        if (A.deco === 'train' && at(x, y + 1) !== SOLID) { g.fillStyle = '#222'; g.beginPath(); g.arc(X + 10, Y + TS + 4, 5, 0, TAU); g.fill(); }
      } else if (v === PLAT) {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X, Y + 6, TS, 3);
        g.fillStyle = shade(A.tile, 0.15); g.fillRect(X, Y, TS + 0.5, 6); g.fillStyle = A.top; g.fillRect(X, Y, TS + 0.5, 2);
        if (at(x - 1, y) !== PLAT || at(x + 1, y) !== PLAT) { g.fillStyle = shade(A.tile, -0.2); g.fillRect(X + (at(x - 1, y) !== PLAT ? 2 : TS - 5), Y + 6, 3, 6); }
      }
    }
  }, sc);
}

// ---------- điều khiển ----------
function input(f) {
  if (f.bot) return botInput(f);
  const gps = GP.poll(); const g = M.vs !== 'pvp' ? gps[0] : gps[f.i];
  let x = 0, down = false, jump = false, jumpH = false, fire = false;
  if (M.vs !== 'pvp') {
    x = (K.held('KeyD', 'ArrowRight') ? 1 : 0) - (K.held('KeyA', 'ArrowLeft') ? 1 : 0); down = K.held('KeyS', 'ArrowDown');
    jump = K.hit('KeyW', 'ArrowUp', 'KeyK', 'Space', 'KeyX'); jumpH = K.held('KeyW', 'ArrowUp', 'KeyK', 'Space', 'KeyX'); fire = K.held('KeyJ', 'KeyF', 'KeyZ');
    const st = pad1.stick('mv'); if (st.on) { x = Math.abs(st.x) > 0.3 ? Math.sign(st.x) : 0; down = st.y > 0.6; if (st.y < -0.7 && !f.stUp) jump = true; f.stUp = st.y < -0.7; if (st.y < -0.7) jumpH = true; }
    if (pad1.tap('jump')) jump = true; if (pad1.isDown('jump')) jumpH = true; if (pad1.isDown('fire')) fire = true;
  } else if (f.i === 0) {
    x = (K.held('KeyD') ? 1 : 0) - (K.held('KeyA') ? 1 : 0); down = K.held('KeyS'); jump = K.hit('KeyW', 'KeyG'); jumpH = K.held('KeyW', 'KeyG'); fire = K.held('KeyF');
    const st = pad2.stick('m1'); if (st.on) { x = Math.abs(st.x) > 0.3 ? Math.sign(st.x) : 0; down = st.y > 0.6; if (st.y < -0.7 && !f.stUp) jump = true; f.stUp = st.y < -0.7; }
    if (pad2.tap('j1')) jump = true; if (pad2.isDown('j1')) jumpH = true; if (pad2.isDown('f1')) fire = true;
  } else {
    x = (K.held('ArrowRight') ? 1 : 0) - (K.held('ArrowLeft') ? 1 : 0); down = K.held('ArrowDown'); jump = K.hit('ArrowUp', 'Period', 'Numpad2'); jumpH = K.held('ArrowUp', 'Period', 'Numpad2'); fire = K.held('Comma', 'Numpad1', 'Slash');
    const st = pad2.stick('m2'); if (st.on) { x = Math.abs(st.x) > 0.3 ? Math.sign(st.x) : 0; down = st.y > 0.6; if (st.y < -0.7 && !f.stUp) jump = true; f.stUp = st.y < -0.7; }
    if (pad2.tap('j2')) jump = true; if (pad2.isDown('j2')) jumpH = true; if (pad2.isDown('f2')) fire = true;
  }
  if (g) { if (g.x) x = Math.abs(g.x) > 0.3 ? Math.sign(g.x) : 0; if (g.y > 0.6) down = true; if (g.hit('a')) jump = true; if (g.a) jumpH = true; if (g.x2 || g.rt || g.rb) fire = true; }
  return { x, down, jump, jumpH: jumpH || jump, fire };
}
// ---------- máy ----------
function groundBelow(x, y, maxRows) { const tx = Math.floor(x / TS); for (let ty = Math.floor(y / TS); ty < Math.min(AH, Math.floor(y / TS) + maxRows); ty++) { const v = at(tx, ty); if (v === LAVA) return -1; if (v === SOLID || v === PLAT) return ty; } return -1; }
function botInput(f) {
  const ai = f.ai, sk = f.bot.sk, o = M.f[1 - f.i], dt = 1 / 120;
  ai.t += dt; ai.react -= dt; ai.jumpT -= dt; ai.fireT -= dt; ai.dodge -= dt;
  const res = { x: 0, down: false, jump: false, jumpH: true, fire: false };
  if (o.dead) return res;
  const fx2 = f.x + 7, fy = f.y + 10, ox = o.x + 7, oy = o.y + 10, dx = ox - fx2, dy = oy - fy;
  // mục tiêu: thùng vũ khí nếu đang cầm súng lục
  let tx = ox, ty = oy;
  const item = M.items.filter((it) => it.k === 'w' || (it.k === 'hp' && f.hp < 60)).sort((a, b) => Math.hypot(a.x - fx2, a.y - fy) - Math.hypot(b.x - fx2, b.y - fy))[0];
  if (item && (f.wp === 'pistol' || item.k === 'hp') && Math.hypot(item.x - fx2, item.y - fy) < 320) { tx = item.x; ty = item.y; }
  else { const W = WP[f.wp], want = f.wp === 'shotgun' || f.wp === 'laser' ? 60 : f.wp === 'sniper' ? 260 : f.wp === 'rocket' || f.wp === 'grenade' ? 180 : 130; if (Math.abs(dy) < 30) tx = ox - Math.sign(dx || 1) * want; }
  // đi vòng khi bị tường cao chặn: dùng cổng dịch chuyển hoặc leo lên tầng trên
  if (ai.det > 0) { ai.det -= dt; tx = ai.dx; ty = ai.dy; if (f.port > 0) ai.det = 0; }
  const ddx = tx - fx2;
  if (Math.abs(ddx) > 10) res.x = Math.sign(ddx);
  ai.pt = (ai.pt || 0) + dt; if (ai.pt > 0.9) { ai.pt = 0; ai.stuck = res.x && Math.abs(fx2 - (ai.lx ?? -999)) < 10 && Math.abs(ddx) > 40 ? 1 : 0; ai.lx = fx2; }
  if (ai.stuck && ai.det <= 0) { ai.stuck = 0; const P = (M.A.portals || []).map(([x, y]) => [(x + 0.5) * TS, (y + 0.5) * TS]).filter(([x, y]) => Math.abs(y - fy) < 60).sort((a, b) => Math.abs(a[0] - fx2) - Math.abs(b[0] - fx2))[0]; if (P) { ai.dx = P[0]; ai.dy = P[1]; ai.det = 3; } else { ai.dx = fx2 - res.x * 90; ai.dy = fy - 120; ai.det = 1.2; } }
  // tránh vực / dung nham phía trước
  if (f.onG && res.x) { const ahead = fx2 + res.x * 18, gb = groundBelow(ahead, f.y + f.h + 2, 6); if (gb < 0) { const far = groundBelow(fx2 + res.x * 70, f.y + f.h - 20, 8); if (far >= 0 && sk > 0.25 && (ty < fy + 40)) res.jump = true; else res.x = 0; } }
  // lên/xuống tầng
  if (ty < fy - 30 && f.onG && ai.jumpT <= 0) { res.jump = true; ai.jumpT = 0.5 + rand(0, 0.6) * (1 - sk); }
  if (ty > fy + 40 && f.onG && oneway(Math.floor(fx2 / TS), Math.floor((f.y + f.h + 2) / TS))) { const gb = groundBelow(fx2, f.y + f.h + TS + 2, 10); if (gb >= 0) res.down = true; }
  // bị kẹt tường → nhảy
  if (f.onG && res.x && solid(Math.floor((fx2 + res.x * 12) / TS), Math.floor((f.y + 10) / TS))) res.jump = true;
  // né đạn
  if (ai.dodge <= 0) { const thr = M.bul.find((b) => b.o !== f.i && Math.abs(b.y - fy) < 16 && Math.sign(fx2 - b.x) === Math.sign(b.vx) && Math.abs(fx2 - b.x) < 140); if (thr && Math.random() < sk * 0.6 && f.onG) { res.jump = true; ai.dodge = 0.6; } else if (thr) ai.dodge = 0.3; }
  // bắn
  const aligned = Math.abs(dy) < 22 + (WP[f.wp].lob ? 60 : 0), facing = Math.sign(dx) === f.face || !res.x;
  if (aligned && Math.abs(dx) < (f.wp === 'shotgun' ? 160 : f.wp === 'laser' ? 260 : 600)) {
    if (ai.react <= 0 && !ai.seen) { ai.seen = true; ai.react = 0.45 - sk * 0.35; }
    if (ai.seen && ai.react <= 0) { if (!res.x || Math.abs(dx) < 40) res.x = 0; f.face = Math.sign(dx) || f.face; if (Math.random() < 0.35 + sk * 0.65) res.fire = true; }
  } else ai.seen = false;
  if (!facing && aligned && Math.abs(dx) < 300) f.face = Math.sign(dx);
  return res;
}

// ---------- chiến binh ----------
function updateFighter(f, dt) {
  if (f.dead) return;
  const inp = input(f), A = M.A, W = WP[f.wp];
  f.inv = Math.max(0, f.inv - dt); f.cd -= dt; f.flash = Math.max(0, f.flash - dt); f.port = Math.max(0, f.port - dt); f.hurtT = Math.max(0, f.hurtT - dt);
  const spd = 150 * (W.slow && inp.fire ? 0.55 : 1), fr = A.ice ? (f.onG ? 2.2 : 3) : (f.onG ? 18 : 8);
  if (f.hurtT <= 0 || f.onG) f.vx = lerp(f.vx, inp.x * spd + (A.wind ? Math.sin(M.t * 0.6) * 40 : 0), 1 - Math.exp(-dt * fr));
  else f.vx *= 1 - dt * 1.5;
  if (inp.x && !(W.slow && inp.fire && f.spin > 0.3)) f.face = inp.x;
  f.coy = f.onG ? 0.08 : f.coy - dt; f.buf = inp.jump ? 0.12 : f.buf - dt;
  const grav = A.lowg ? 620 : 1150;
  if (f.buf > 0 && f.coy > 0) {
    if (inp.down && oneway(Math.floor((f.x + 7) / TS), Math.floor((f.y + f.h + 2) / TS))) { f.drop = 0.25; f.y += 2; }
    else { f.vy = A.lowg ? -330 : -410; snd.jump(); F.smoke(f.x + 7, f.y + f.h, 'rgba(255,255,255,.3)', 3, 30, 4); }
    f.buf = 0; f.coy = 0;
  }
  if (inp.down && f.onG && oneway(Math.floor((f.x + 7) / TS), Math.floor((f.y + f.h + 2) / TS)) && !inp.jump) { f.drop = 0.25; f.y += 2; }
  if (!inp.jumpH && f.vy < -140) f.vy = lerp(f.vy, -140, 1 - Math.exp(-dt * 16));
  f.vy = Math.min(f.vy + grav * dt, 620); f.drop = Math.max(0, f.drop - dt);
  const b = { x: f.x, y: f.y, w: f.w, h: f.h, dropping: f.drop > 0 }; const wasG = f.onG, vy0 = f.vy;
  moveBox(b, f.vx * dt, 0, TS, solid, oneway); moveBox(b, 0, f.vy * dt, TS, solid, oneway);
  f.x = b.x; f.y = b.y; f.onG = b.hitD; if (b.hitD) { f.vy = 0; if (!wasG && vy0 > 300) snd.land(); } if (b.hitU) f.vy = 40; if (b.hitL || b.hitR) f.vx = 0;
  // tường biên trái/phải
  if (f.x < -40 || f.x > PW + 26 || f.y > PH + 20) { die(f); return; }
  if (f.onG && Math.abs(f.vx) > 20) f.run += dt * 12;
  // ô đặc biệt
  const ftx = Math.floor((f.x + 7) / TS), fty = Math.floor((f.y + f.h - 1) / TS);
  if (at(ftx, fty) === LAVA || at(ftx, fty + 1) === LAVA && f.y + f.h > (fty + 1) * TS - 2) { F.burst(f.x + 7, f.y + f.h, ['#ff6a3d', '#ffd36a'], 20, 160); die(f); return; }
  for (const [px, py] of A.pads || []) if (f.onG && ftx === px && Math.floor((f.y + f.h + 2) / TS) === py + 1) { f.vy = A.lowg ? -560 : -680; f.onG = false; snd.tone(300, 0.2, { type: 'square', vol: 0.08, slide: 900 }); F.ring((px + 0.5) * TS, (py + 1) * TS, '#7dffb0', 24, 0.3, 3); }
  if (f.port <= 0) for (const [ax, ay, bx, by] of A.portals || []) if (Math.abs(f.x + 7 - (ax + 0.5) * TS) < 12 && Math.abs(f.y + 10 - (ay + 0.5) * TS) < 16) { F.ring(f.x + 7, f.y + 10, '#5ae0c8', 24, 0.3, 3); f.x = (bx + 0.5) * TS - 7; f.y = (by + 1) * TS - f.h - 1; f.port = 0.8; snd.tone(900, 0.2, { type: 'sine', vol: 0.1, slide: 300 }); F.ring(f.x + 7, f.y + 10, '#5ae0c8', 24, 0.3, 3); break; }
  // bắn
  if (M.vs === 'net' && !NET.host) { if (inp.fire) netFire = true; return; } // khách: chủ phòng bắn hộ + phát đồ
  fireAndPick(f, inp.fire, dt);
}
function fireAndPick(f, firing, dt) {
  const W = WP[f.wp];
  if (firing) { if (W.slow) f.spin = Math.min(1, f.spin + dt * 2.5); if (f.cd <= 0 && (!W.slow || f.spin > 0.45)) fire(f); } else f.spin = Math.max(0, f.spin - dt * 2);
  // nhặt đồ
  for (const it of M.items) if (!it.got && Math.abs(it.x - (f.x + 7)) < 14 && Math.abs(it.y - (f.y + 10)) < 16) {
    it.got = true; pickFx(f, it); NE(['p', f.i, q(it.x), q(it.y), it.k === 'w' ? WKEYS.indexOf(it.w) : -1]);
    if (it.k === 'w') { f.wp = it.w; f.ammo = WP[it.w].ammo; f.cd = 0.15; }
    else f.hp = Math.min(100, f.hp + 35);
  }
}
function pickFx(f, it) {
  if (it.k === 'w') { snd.power(); F.text(it.x, it.y - 14, T(WP[it.w].n, WP[it.w].e), WP[it.w].c, 12); if (mine(f) && !D.seen.includes(it.w)) { D.seen.push(it.w); sv.save(); if (D.seen.length >= WKEYS.length) Hub.unlock('arsenal'); } }
  else { snd.coin(); F.text(it.x, it.y - 14, '+35', '#7dffb0', 12); }
}
// người chơi trên máy này (không phải máy, không phải người ở máy kia)
const mine = (f) => !f.bot && (M.vs !== 'net' || f.i === NET.me);
// rơi vực / dung nham: khách tự phát hiện cho nhân vật của mình rồi báo chủ phòng
function die(f) { if (M.vs === 'net' && !NET.host) { if (!f.dead) { f.dead = true; f.pend = true; NET.send({ t: 'x', rd: M.round }); } return; } kill(f, null, true); }
const RECOIL = { shotgun: 140, sniper: 90, rocket: 120, minigun: 18 };
function fire(f) {
  const W = WP[f.wp]; f.cd = W.rate;
  const ox = f.x + 7 + f.face * 14, oy = f.y + 9;
  const add = (o) => M.bul.push(Object.assign({ x: ox, y: oy, vx: f.face * W.sp, vy: 0, dmg: W.dmg, kb: W.kb, life: W.life || 1.6, o: f.i, w: f.wp, c: W.c }, o));
  if (f.wp === 'shotgun') { for (let k = 0; k < W.pellets; k++) { const a = (k / (W.pellets - 1) - 0.5) * 0.35; add({ vx: f.face * Math.cos(a) * W.sp * rand(0.85, 1.1), vy: Math.sin(a) * W.sp }); } }
  else if (f.wp === 'sniper') add({});
  else if (f.wp === 'rocket') add({ vx: f.face * W.sp, acc: f.face * 500, boom: W.boom });
  else if (f.wp === 'grenade') add({ vx: f.face * W.sp + f.vx * 0.3, vy: -260, g: 900, boom: W.boom, life: 1.3, bounce: true });
  else if (f.wp === 'laser') {
    const o = M.f[1 - f.i]; let x = ox; const ty = Math.floor(oy / TS); while (x > -10 && x < PW + 10 && !solid(Math.floor(x / TS), ty)) { x += f.face * 4; if (!o.dead && x > o.x && x < o.x + o.w && oy > o.y && oy < o.y + o.h) { hit(o, W.dmg, f.face * W.kb, f.i); break; } }
    M.beam = { x0: ox, x1: x, y: oy, t: 0.06, c: W.c }; NE(['b', q(ox), q(x), q(oy)]);
  }
  else add({ vy: (W.spread ? rand(-W.spread, W.spread) : 0) * W.sp });
  if (RECOIL[f.wp]) f.vx -= f.face * RECOIL[f.wp];
  fireFx(f, f.wp); NE(['f', f.i, WKEYS.indexOf(f.wp)]);
  if (f.ammo !== Infinity) { f.ammo--; if (f.ammo <= 0) { f.wp = 'pistol'; f.ammo = Infinity; F.text(f.x + 7, f.y - 10, T('Hết đạn!', 'Empty!'), '#fff', 10); } }
}
// tiếng + chớp nòng + vỏ đạn (chủ phòng và khách cùng dùng)
function fireFx(f, wp) {
  f.flash = 0.06;
  if (wp === 'shotgun') { snd.boom(0.2); snd.shot(0.6); F.shake(3, 0.12); }
  else if (wp === 'sniper') { snd.tone(1400, 0.25, { type: 'sawtooth', vol: 0.09, slide: 200 }); F.shake(4, 0.15); }
  else if (wp === 'rocket') snd.dash();
  else if (wp === 'grenade') snd.tone(300, 0.1, { type: 'square', vol: 0.06 });
  else if (wp === 'laser') { if (Math.random() < 0.3) snd.tone(1800, 0.05, { type: 'sawtooth', vol: 0.03 }); }
  else snd.shot(wp === 'pistol' ? 0.9 : 1.2);
  F.add({ x: f.x + 7, y: f.y + 9, vx: -f.face * rand(40, 90), vy: -rand(80, 140), g: 700, c: '#e8c04a', kind: 'sq', r: 1.2, life: 0.5, vr: 20 });
}
function hit(f, dmg, kb, by, kbY = -80) {
  if (f.dead || f.inv > 0) return;
  f.hp -= dmg; f.vx += kb; f.vy = Math.min(f.vy, kbY * (Math.abs(kb) > 150 ? 1.6 : 1)); f.hurtT = Math.abs(kb) > 120 ? 0.35 : 0.08; M.roundDmg[f.i] += dmg;
  hitFx(f, dmg);
  if (M.vs === 'net') { NE(['h', f.i, q(dmg)]); if (f.i !== NET.me) NET.send({ t: 'kb', vx: q(kb), vy: q(kbY * (Math.abs(kb) > 150 ? 1.6 : 1)), h: f.hurtT, rd: M.round }); }
  if (f.hp <= 0) kill(f, by, false);
}
function hitFx(f, dmg) {
  f.flashH = 0.1;
  F.burst(f.x + 7, f.y + 10, ['#fff', f.col], 6, 120, { life: 0.3 }); F.text(f.x + 7, f.y - 6, '-' + Math.round(dmg), '#ff6b7a', 11); snd.hit(); if (dmg > 30) F.shake(5, 0.2);
  if (mine(f)) Hub.vibrate(20);
}
function boomFx(x, y, r) {
  F.burst(x, y, ['#fff', '#ffd36a', '#ff8a3d', '#ff4f4f'], 26, r * 4, { g: 200 }); F.ring(x, y, '#ffd36a', r * 1.2, 0.3, 4); F.smoke(x, y, 'rgba(70,64,70,.55)', 7, 60, 12); F.shake(6, 0.25); snd.boom(0.6);
}
function killFx(f) { F.burst(f.x + 7, f.y + 10, [f.col, '#fff', '#ffd36a'], 30, 240); F.ring(f.x + 7, f.y + 10, '#fff', 50, 0.4, 4); snd.boom(0.8); F.flash('#fff', 0.15); }
function explode(x, y, r, dmg, by) {
  NE(['e', q(x), q(y), r]); boomFx(x, y, r);
  for (const f of M.f) { if (f.dead) continue; const dx = f.x + 7 - x, dy = f.y + 10 - y, d = Math.hypot(dx, dy); if (d < r + 8) { const k = 1 - d / (r + 8) * 0.6; hit(f, dmg * k * (f.i === by ? 0.5 : 1), (dx / (d || 1)) * 380 * k, by, -320 * k); } }
}
function kill(f, by, ring) {
  if (f.dead) return; f.dead = true; f.hp = 0;
  killFx(f); NE(['k', f.i, q(f.x), q(f.y)]);
  const w = M.f[1 - f.i]; if (w.dead) return;
  M.score[w.i]++; M.state = 'ko'; M.stT = 2.2; M.slow = 1; M.lastW = w.i;
  if (ring && mine(w)) Hub.unlock('ringout');
  if (mine(w) && M.roundDmg[w.i] === 0) Hub.unlock('flawless');
  if (mine(w) && by != null && M.lastWp === 'sniper') Hub.unlock('sniper');
}

// ---------- vòng lặp ----------
function update(dt) {
  tAll += dt; F.update(dt);
  if (mode !== 'play' || !M) { K.end(); pad1.end(); pad2.end(); return; }
  const net = M.vs === 'net';
  if (net && NET.frozen) { K.end(); pad1.end(); pad2.end(); return; }
  if (net && !NET.host) { guestUpdate(dt); return; }
  if (net) { snapT -= dt; if (snapT <= 0) { snapT = 0.04; sendSnap(); } }
  if (M.slow > 0) { M.slow -= dt; dt *= 0.3; }
  M.t += dt;
  if (M.state === 'intro') { M.stT -= dt; if (M.stT <= 0) { M.state = 'fight'; snd.tone(880, 0.3, { type: 'square', vol: 0.1 }); } }
  else if (M.state === 'ko') { M.stT -= dt / (M.slow > 0 ? 0.3 : 1); if (M.stT <= 0) { if (Math.max(...M.score) >= M.rounds) return matchOver(); resetRound(false); } }
  if (net) remotePos(M.f[1 - NET.me], dt);
  if (M.state !== 'intro') for (const f of M.f) { if (net && f.i !== NET.me) remoteFighter(f, dt); else updateFighter(f, dt); }
  if (M.state === 'done') return;
  // thùng vũ khí rơi
  M.crateT -= dt;
  if (M.state === 'fight' && M.crateT <= 0 && M.items.filter((i) => !i.got).length < 3) {
    M.crateT = rand(4.5, 7.5); let x, tries = 0; do { x = irand(2, AW - 3); tries++; } while (tries < 20 && groundBelow((x + 0.5) * TS, 0, AH) < 0);
    M.items.push({ k: Math.random() < 0.2 ? 'hp' : 'w', w: pick(WKEYS), x: (x + 0.5) * TS, y: -20, vy: 40, t: 0, para: true });
  }
  for (const it of M.items) { it.t += dt; if (it.para) { const gy = groundBelow(it.x, it.y + 10, AH); if (gy >= 0 && it.y + 10 >= gy * TS) { it.para = false; it.y = gy * TS - 10; } else it.y += 55 * dt; if (it.y > PH) it.got = true; } }
  M.items = M.items.filter((i) => !i.got && i.t < 25);
  // đạn
  for (const b of M.bul) {
    b.life -= dt; if (b.acc) b.vx += b.acc * dt; if (b.g) b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.w === 'rocket' && Math.random() < 0.7) F.add({ x: b.x, y: b.y, kind: 'smoke', c: 'rgba(200,200,200,.45)', r: 3, life: 0.4 });
    const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
    if (solid(tx, ty) || (b.bounce && oneway(tx, ty) && b.vy > 0)) { if (b.bounce) { if (solid(tx, Math.floor((b.y - b.vy * dt) / TS))) b.vx *= -0.6; else b.vy *= -0.5; b.x -= b.vx * dt; b.y -= b.vy * dt; } else { b.life = 0; if (b.boom) explode(b.x, b.y, b.boom, WP[b.w].dmg, b.o); else F.burst(b.x, b.y, b.c, 3, 60, { life: 0.15, g: 0 }); continue; } }
    if (b.life <= 0 && b.boom) { explode(b.x, b.y, b.boom, WP[b.w].dmg, b.o); continue; }
    if (b.x < -40 || b.x > PW + 40 || b.y > PH + 40) { b.life = 0; continue; }
    for (const f of M.f) if (!f.dead && f.i !== b.o && b.x > f.x - 2 && b.x < f.x + f.w + 2 && b.y > f.y - 2 && b.y < f.y + f.h + 2) { b.life = 0; M.lastWp = b.w; if (b.boom) explode(b.x, b.y, b.boom, WP[b.w].dmg, b.o); else hit(f, b.dmg, Math.sign(b.vx) * b.kb, b.o); break; }
  }
  M.bul = M.bul.filter((b) => b.life > 0);
  if (M.beam) { M.beam.t -= dt; if (M.beam.t <= 0) M.beam = null; }
  camUpdate(dt);
  K.end(); pad1.end(); pad2.end();
}
function camUpdate(dt) {
  // camera thu phóng theo hai người
  const al = M.f.filter((f) => !f.dead); const xs = al.map((f) => f.x + 7), ys = al.map((f) => f.y + 10);
  const mx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : PW / 2, my = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : PH / 2;
  const spanX = xs.length ? Math.max(...xs) - Math.min(...xs) : PW, spanY = ys.length ? Math.max(...ys) - Math.min(...ys) : PH;
  const zMin = S.H > S.W * 1.1 ? Math.min(S.W / (PW * 0.72), S.H / PH) : Math.min(S.W / PW, S.H / PH), zt = clamp(Math.min(S.W / (spanX + 240), S.H / (spanY + 170)), zMin, Math.max(zMin, 1.7));
  cam.z = lerp(cam.z, zt, 1 - Math.exp(-dt * 3));
  const vw = S.W / cam.z, vh = S.H / cam.z;
  cam.x = lerp(cam.x, vw >= PW ? PW / 2 : clamp(mx, vw / 2, PW - vw / 2), 1 - Math.exp(-dt * 5)); cam.y = lerp(cam.y, vh >= PH ? PH / 2 : clamp(my, vh / 2, PH - vh / 2), 1 - Math.exp(-dt * 5));
}
function matchOver() {
  M.state = 'done'; mode = 'menu'; pad1.show(false); pad2.show(false); $('pauseBtn').hidden = true;
  const w = M.score[0] > M.score[1] ? 0 : 1, win = M.f[w];
  if (M.vs === 'net') { mode = 'over'; Hub.unlock('versus'); sendSnap(); NET.finish({ win: w, lines: [M.score[0] + ' – ' + M.score[1] + ' · ' + T(M.A.n, M.A.e)] }); return; }
  if (M.vs === 'bot' && w === 0) { D.wins++; Hub.unlock('first'); if (M.ladder && M.bot >= D.ladder) { D.ladder = M.bot + 1; if (D.ladder >= 4) Hub.unlock('ladder4'); if (D.ladder >= 8) Hub.unlock('ladder'); Hub.saveScore(D.ladder, { mode: 'ladder' }); } sv.save(); snd.win(); }
  else if (M.vs === 'bot') snd.lose(); else { Hub.unlock('versus'); snd.win(); }
  const name = M.vs === 'bot' ? (w === 0 ? T('Bạn', 'You') : T(BOTS[M.bot].n, BOTS[M.bot].e)) : 'P' + (w + 1);
  const next = M.ladder && w === 0 && M.bot < 7;
  U.show(`<div class="sp"></div><p class="u-sub">${esc(T(M.A.n, M.A.e))} · ${M.score[0]} – ${M.score[1]}</p>
    <h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem);color:${win.col}">${M.vs === 'bot' ? (w === 0 ? T('Chiến thắng!', 'Victory!') : T('Thua rồi!', 'Defeated!')) : esc(name) + ' ' + T('thắng!', 'wins!')}</h2>
    <canvas class="u-hero" id="hero" width="300" height="110" aria-hidden="true"></canvas>
    <div class="u-row">${next ? `<button class="btn pri" data-act="ladder" data-v="${M.bot + 1}" data-focus>▶ ${T('Đối thủ tiếp', 'Next opponent')}</button>` : ''}<button class="btn${next ? '' : ' pri'}" data-act="again" ${next ? '' : 'data-focus'}>↻ ${T('Đấu lại', 'Rematch')}</button><button class="btn" data-act="home">${T('Menu', 'Menu')}</button></div><div class="sp"></div>`);
  heroAnim([{ col: win.col, hat: win.hat, x: 150, win: true }, { col: M.f[1 - w].col, hat: M.f[1 - w].hat, x: 230, lose: true }]);
  last = { ...M, f: null };
}
let last = null;

// ---------- vẽ ----------
function render() {
  S.begin();
  const W = S.W, H = S.H;
  if (!M) { drawMenuBg(); return; }
  { const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, M.A.sky[0]); gr.addColorStop(0.5, M.A.sky[1]); gr.addColorStop(1, shade(M.A.tile, -0.6)); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
  const [shx, shy] = F.offset();
  ctx.save(); ctx.translate(W / 2 + shx, H / 2 + shy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  // nền tràn ra ngoài đấu trường
  ctx.drawImage(bgCv, -PW, 0, PW * 3, PH); ctx.drawImage(bgCv, 0, 0, PW, PH);
  if (M.A.deco === 'train') { ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 8; k++) { const x = ((k * 140 - M.t * 400) % (PW + 200) + PW + 200) % (PW + 200) - 100; ctx.fillRect(x, PH - 70, 10, 70); } ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-PW, PH - 30, PW * 3, 6); }
  ctx.drawImage(mapCv, 0, 0, PW, PH);
  // dung nham động
  for (const [a, b, y] of M.A.lava || []) { for (let x = a; x <= b; x++) { const X = x * TS, Y = y * TS; const gr = ctx.createLinearGradient(0, Y, 0, Y + TS * 2); gr.addColorStop(0, '#ffd36a'); gr.addColorStop(0.3, '#ff6a2a'); gr.addColorStop(1, '#8a1a0a'); ctx.fillStyle = gr; ctx.fillRect(X, Y + 3 + Math.sin(M.t * 3 + x) * 2, TS + 0.5, TS * 2); } glow(ctx, (a + b + 1) * TS / 2, y * TS, (b - a) * TS * 0.7, 'rgba(255,120,40,.35)'); if (Math.random() < 0.1) F.add({ x: rand(a, b + 1) * TS, y: y * TS, vx: rand(-20, 20), vy: -rand(60, 140), g: 300, c: '#ffb13d', r: 2, life: 0.6 }); }
  for (const [px, py] of M.A.pads || []) { const X = px * TS, Y = (py + 1) * TS; ctx.fillStyle = '#2a2a2a'; ctx.fillRect(X + 2, Y - 6, TS - 4, 6); ctx.fillStyle = '#7dffb0'; ctx.fillRect(X + 4, Y - 8 - Math.abs(Math.sin(M.t * 4)) * 2, TS - 8, 3); }
  for (const [ax, ay, bx, by] of M.A.portals || []) for (const [x, y] of [[ax, ay], [bx, by]]) { const X = (x + 0.5) * TS, Y = (y + 0.5) * TS; glow(ctx, X, Y, 26, 'rgba(90,224,200,.5)'); ctx.strokeStyle = '#5ae0c8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(X, Y, 8, 14 + Math.sin(M.t * 4) * 1.5, 0, 0, TAU); ctx.stroke(); }
  // vật phẩm
  for (const it of M.items) drawItem(it);
  for (const f of M.f) drawFighter(f);
  ctx.globalCompositeOperation = 'lighter';
  for (const b of M.bul) { if (b.w === 'rocket' || b.w === 'grenade') continue; ctx.strokeStyle = b.c; ctx.lineWidth = b.w === 'sniper' ? 3 : 2.5; ctx.lineCap = 'round'; const n = Math.hypot(b.vx, b.vy) || 1, l = b.w === 'sniper' ? 40 : 10; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / n * l, b.y - b.vy / n * l); ctx.stroke(); }
  if (M.beam) { ctx.strokeStyle = M.beam.c; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(M.beam.x0, M.beam.y); ctx.lineTo(M.beam.x1, M.beam.y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  for (const b of M.bul) { if (b.w === 'rocket') { ctx.save(); ctx.translate(b.x, b.y); ctx.scale(Math.sign(b.vx) || 1, 1); ctx.fillStyle = '#ddd'; ctx.fillRect(-7, -2.5, 11, 5); ctx.fillStyle = '#ff4f4f'; ctx.fillRect(4, -2.5, 4, 5); glow(ctx, -9, 0, 8, 'rgba(255,180,80,.9)'); ctx.restore(); } else if (b.w === 'grenade') { ctx.fillStyle = '#3c5a2a'; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, TAU); ctx.fill(); ctx.fillStyle = Math.floor(b.life * 10) % 2 ? '#ff4f4f' : '#ffd36a'; ctx.fillRect(b.x - 1, b.y - 6, 2, 2); } }
  // tia ngắm súng bắn tỉa
  for (const f of M.f) if (!f.dead && f.wp === 'sniper') { ctx.strokeStyle = 'rgba(255,40,60,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x + 7 + f.face * 16, f.y + 9); ctx.lineTo(f.x + 7 + f.face * 700, f.y + 9); ctx.stroke(); }
  F.draw(ctx);
  ctx.restore();
  for (const f of M.f) { if (f.dead) continue; const sx = (f.x + 7 - cam.x) * cam.z + W / 2, sy = (f.y + 10 - cam.y) * cam.z + H / 2; if (sx < 0 || sx > W || sy < 0 || sy > H) { const ax = clamp(sx, 16, W - 16), ay = clamp(sy, 50, H - 16); ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(ax, ay, 9, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, sx < 0 ? '◀' : sx > W ? '▶' : sy < 0 ? '▲' : '▼', ax, ay + 0.5, { size: 8, color: '#fff' }); } }
  drawHud(W, H);
  F.drawFlash(ctx, W, H);
}
function drawItem(it) {
  const x = it.x, y = it.y + (it.para ? 0 : Math.sin(tAll * 3 + x) * 1.5);
  if (it.para) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 9, y - 8); ctx.lineTo(x - 14, y - 26); ctx.moveTo(x + 9, y - 8); ctx.lineTo(x + 14, y - 26); ctx.stroke(); ctx.fillStyle = it.k === 'hp' ? '#ff6b7a' : '#ffd36a'; ctx.beginPath(); ctx.ellipse(x, y - 28, 18, 9, 0, Math.PI, 0); ctx.fill(); }
  glow(ctx, x, y, 20, it.k === 'hp' ? 'rgba(255,100,120,.4)' : 'rgba(255,211,106,.35)');
  if (it.k === 'hp') { ctx.fillStyle = '#fff'; rr(ctx, x - 9, y - 9, 18, 18, 4); ctx.fill(); ctx.fillStyle = '#ff4f6a'; ctx.fillRect(x - 2, y - 6, 4, 12); ctx.fillRect(x - 6, y - 2, 12, 4); }
  else { ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 10, y - 9, 20, 18); ctx.strokeStyle = '#5a4020'; ctx.lineWidth = 2; ctx.strokeRect(x - 9, y - 8, 18, 16); ctx.fillStyle = '#ffd36a'; txt(ctx, '?', x, y + 1, { size: 12, color: '#ffde59' }); }
}
function drawGun(g, w, face, flash, spin) {
  const c = WP[w].c; g.save(); g.scale(face, 1);
  g.fillStyle = '#2b2b33';
  if (w === 'pistol') { g.fillRect(4, -2, 9, 4); g.fillRect(5, 1, 3, 4); }
  else if (w === 'smg') { g.fillRect(3, -2.5, 13, 5); g.fillRect(7, 2, 3, 5); g.fillStyle = c; g.fillRect(12, -1, 4, 1.5); }
  else if (w === 'shotgun') { g.fillRect(2, -2.5, 17, 4.5); g.fillStyle = '#7a5634'; g.fillRect(2, -1, 6, 5); }
  else if (w === 'sniper') { g.fillRect(2, -2, 22, 3.5); g.fillStyle = c; g.fillRect(8, -5, 7, 3); }
  else if (w === 'rocket') { g.fillStyle = '#4a5a3a'; g.fillRect(-4, -4, 22, 7); g.fillStyle = '#ff4f4f'; g.fillRect(16, -3, 3, 5); }
  else if (w === 'grenade') { g.fillStyle = '#3c5a2a'; g.fillRect(2, -3.5, 14, 7); g.beginPath(); g.arc(9, 0, 5, 0, TAU); g.fill(); }
  else if (w === 'laser') { g.fillRect(3, -2.5, 15, 5); g.fillStyle = c; g.fillRect(6, -1, 12, 2); glow(g, 18, 0, 6, 'rgba(255,90,216,.6)'); }
  else { g.fillRect(2, -3.5, 16, 7); g.fillStyle = '#555'; for (let k = 0; k < 3; k++) g.fillRect(16, -3 + k * 2.4 + ((spin * 20) % 2.4), 6, 1.2); }
  if (flash > 0) { glow(g, 24, 0, 10, 'rgba(255,230,140,.95)'); g.fillStyle = '#fff6c0'; g.beginPath(); g.moveTo(20, 0); g.lineTo(28, -4); g.lineTo(26, 0); g.lineTo(28, 4); g.fill(); }
  g.restore();
}
function drawChar(g, x, y, o) {
  // x = giữa, y = chân
  const f = o.face || 1, col = o.col, leg = o.air ? 0.8 : Math.sin(o.run || 0) * 1;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0, 8, 2, 0, 0, TAU); g.fill();
  g.fillStyle = shade(col, -0.45); g.fillRect(-4 + leg * 2, -5, 3.5, 5); g.fillRect(0.5 - leg * 2, -5, 3.5, 5);
  g.fillStyle = col; rr(g, -7, -20, 14, 16, 6); g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, -5, -18, 5, 9, 3); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(f * 2.5, -14, 3.2, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(f * 3.4, -14, 1.5, 0, TAU); g.fill();
  if (o.lose) { g.strokeStyle = '#111'; g.lineWidth = 1; g.beginPath(); g.moveTo(f * 1.5, -15.5); g.lineTo(f * 4.5, -12.5); g.moveTo(f * 4.5, -15.5); g.lineTo(f * 1.5, -12.5); g.stroke(); }
  const h = o.hat;
  if (h === 'band') { g.fillStyle = '#222'; g.fillRect(-7, -19, 14, 3); g.beginPath(); g.moveTo(-f * 7, -18); g.lineTo(-f * 13, -16 + Math.sin(tAll * 12) * 2); g.lineTo(-f * 12, -14); g.fill(); }
  else if (h === 'cap') { g.fillStyle = shade(col, -0.35); g.beginPath(); g.arc(0, -19, 6.5, Math.PI, 0); g.fill(); g.fillRect(f > 0 ? 0 : -10, -20, 10, 2.5); }
  else if (h === 'bow') { g.fillStyle = '#ff3a8a'; g.beginPath(); g.moveTo(0, -21); g.lineTo(-6, -25); g.lineTo(-6, -18); g.closePath(); g.moveTo(0, -21); g.lineTo(6, -25); g.lineTo(6, -18); g.closePath(); g.fill(); }
  else if (h === 'cowboy') { g.fillStyle = '#7a4a20'; g.fillRect(-10, -21, 20, 2.5); g.fillRect(-5, -27, 10, 7); }
  else if (h === 'antenna') { g.strokeStyle = '#555'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, -27); g.stroke(); g.fillStyle = Math.floor(tAll * 3) % 2 ? '#ff4f4f' : '#ffde59'; g.beginPath(); g.arc(0, -28, 2, 0, TAU); g.fill(); }
  else if (h === 'beanie') { g.fillStyle = '#3a6ab0'; g.beginPath(); g.arc(0, -19, 7, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -26, 2.5, 0, TAU); g.fill(); }
  else if (h === 'helmet') { g.fillStyle = '#5a6a3a'; g.beginPath(); g.arc(0, -18, 7.5, Math.PI, 0); g.fill(); g.fillRect(-8.5, -18.5, 17, 2); }
  else if (h === 'halo') { g.strokeStyle = '#ffde59'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -25, 6, 2, 0, 0, TAU); g.stroke(); }
  if (o.wp) { g.save(); g.translate(0, -11); drawGun(g, o.wp, f, o.flash || 0, o.spin || 0); g.restore(); }
  if (o.win) { g.fillStyle = '#ffde59'; g.font = '900 10px system-ui'; g.textAlign = 'center'; g.fillText('★', 0, -32 - Math.abs(Math.sin(tAll * 4)) * 4); }
  g.restore();
}
function drawFighter(f) {
  if (f.dead) return;
  if (f.inv > 0 && Math.floor(tAll * 14) % 2) return;
  ctx.save(); if (f.flashH > 0) { f.flashH -= 1 / 60; ctx.filter = 'brightness(2.5)'; }
  drawChar(ctx, f.x + 7, f.y + f.h, { face: f.face, col: f.col, hat: f.hat, run: f.run, air: !f.onG, wp: f.wp, flash: f.flash, spin: f.spin });
  ctx.restore();
  bar(ctx, f.x - 3, f.y - 12, 20, 3, f.hp / 100, f.hp > 50 ? '#7dffb0' : f.hp > 25 ? '#ffd36a' : '#ff4f6a');
  if (M.vs !== 'bot' || !f.bot) txt(ctx, f.bot ? '' : M.vs === 'bot' ? T('BẠN', 'YOU') : pname(f), f.x + 7, f.y - 20, { size: 7, color: f.col, stroke: 'rgba(0,0,0,.6)', sw: 2 });
}
const pname = (f) => (f.bot ? T(f.bot.n, f.bot.e) : M.vs === 'bot' ? T('Bạn', 'You') : M.vs === 'net' ? NET.name(f.i) : 'P' + (f.i + 1));
function drawHud(W, H) {
  const sa = Hub.safe || { t: 0, l: 0 }, top = 8 + sa.t / S.k, left = 8 + sa.l / S.k;
  M.f.forEach((f, i) => {
    const bw = Math.min(150, W * 0.3), x = i === 0 ? left : W - left - bw - 58 / S.k, nm = pname(f);
    ctx.fillStyle = 'rgba(10,10,20,.6)'; rr(ctx, x, top, bw, 34, 9); ctx.fill();
    ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(x + 15, top + 17, 10, 0, TAU); ctx.fill();
    txt(ctx, nm, x + 30, top + 10, { size: 9, align: 'left', color: '#fff', max: bw - 60 });
    bar(ctx, x + 30, top + 18, bw - 38, 6, f.hp / 100, f.hp > 50 ? '#7dffb0' : f.hp > 25 ? '#ffd36a' : '#ff4f6a');
    txt(ctx, f.wp === 'pistol' ? '' : T(WP[f.wp].n, WP[f.wp].e) + ' ' + f.ammo, x + 30, top + 29, { size: 7, align: 'left', color: WP[f.wp].c });
    for (let k = 0; k < M.rounds; k++) { ctx.fillStyle = k < M.score[i] ? '#ffde59' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(x + bw - 10 - k * 9, top + 9, 3, 0, TAU); ctx.fill(); }
  });
  if (M.state === 'intro') { const k = M.stT; txt(ctx, T('Hiệp ', 'Round ') + (M.round + 1), W / 2, H * 0.36, { size: 22, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 4 }); txt(ctx, k < 0.5 ? T('BẮN!', 'FIGHT!') : T('Sẵn sàng…', 'Ready…'), W / 2, H * 0.36 + 26, { size: 13, color: '#ffde59', stroke: 'rgba(0,0,0,.6)', sw: 3 }); }
  if (M.state === 'ko') { const w = M.f[M.lastW]; txt(ctx, 'K.O.!', W / 2, H * 0.36, { size: 34, color: '#ff4f6a', stroke: '#000', sw: 5 }); txt(ctx, pname(w) + ' ' + T('ghi điểm', 'scores'), W / 2, H * 0.36 + 28, { size: 12, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 3 }); }
}
function drawMenuBg() {
  const W = S.W, H = S.H; const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a0f1a'); g.addColorStop(1, '#0f1a3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.12; for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#ff4f4f' : '#4f8aff'; ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(i / 12 * TAU + tAll * 0.05); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.max(W, H), -60); ctx.lineTo(Math.max(W, H), 60); ctx.fill(); ctx.restore(); } ctx.globalAlpha = 1;
}
function heroAnim(list) {
  const cv = $('hero'); if (!cv) return; const g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), Wc = +cv.getAttribute('width'), Hc = +cv.getAttribute('height'); cv.width = Wc * dpr; cv.height = Hc * dpr;
  const tick = () => { if ($('hero') !== cv) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, Wc, Hc); g.save(); g.scale(2.4, 2.4);
    for (const c of list) drawChar(g, c.x / 2.4 * (Wc / 300) * 0.9, Hc / 2.4 - 4 - (c.win ? Math.abs(Math.sin(tAll * 5)) * 4 : 0), { face: c.face || (c.x < 150 ? 1 : -1), col: c.col, hat: c.hat, wp: c.wp, flash: c.flash && (tAll * 6) % 1 < 0.3 ? 0.1 : 0, run: c.run ? tAll * 10 : 0, win: c.win, lose: c.lose });
    g.restore(); requestAnimationFrame(tick); };
  tick();
}

// ---------- online: mỗi người một máy ----------
// Mỗi bên tự chạy chuyển động nhân vật của mình (bấm là chạy/nhảy ngay, không trễ mạng) rồi gửi vị trí 30 lần/giây.
// Chủ phòng giữ phần còn lại: bắn (theo nút bắn khách gửi), đạn, trúng đạn, máu, thùng vũ khí, hiệp và tỉ số;
// gửi ảnh chụp 25 lần/giây kèm sự kiện (bắn, trúng, nổ, nhặt đồ, hạ gục) để máy khách vẽ lại hiệu ứng.
// Nhân vật bên kia được nội suy ~110 ms sau thời điểm hiện tại cho mượt.
let netFire = false, sendT = 0, snapT = 0;
const rbuf = new Interp();
const NET = createOnline({
  title: T('Đại Chiến Súng Ống', 'Gun Brawl Arena'), kind: 'rt', colors: ['#e8483a', '#3a8ae8'], hud: { pos: 'top', off: 2 },
  hint: T('Mỗi ván một đấu trường ngẫu nhiên, thắng 3 hiệp. Chủ phòng là áo đỏ bên trái, khách áo xanh bên phải. Điều khiển như chơi một người.', 'Random arena each match, first to 3 rounds. Host is red on the left, guest blue on the right. Single-player controls.'),
  onStart: (m) => { netFire = false; sendT = snapT = 0; startMatch({ arena: Math.floor(m.rnd() * ARENAS.length), vs: 'net', rounds: 3, ladder: false }); },
  onMsg: netMsg,
  onOppGone: () => netStop(),
  onEnd: () => netStop(),
  onExit: () => showTitle(),
  onBack: () => { if (NET.host && M && M.vs === 'net') sendSnap(); }
});
function netStop() { if (M && M.vs === 'net') M.state = 'done'; mode = 'over'; pad1.show(false); pad2.show(false); $('pauseBtn').hidden = true; }
const NE = (a) => { if (M && M.vs === 'net' && NET.host && M.ev.length < 120) M.ev.push(a); };
const wIdx = (w) => WKEYS.indexOf(w), wKey = (i) => WKEYS[i | 0] || 'pistol';
function sendSnap() {
  if (!M) return;
  const fs = M.f.map((f) => [q(f.x), q(f.y), q(f.vx), f.face, f.onG ? 1 : 0, q(f.hp), wIdx(f.wp), f.ammo === Infinity ? -1 : f.ammo, f.dead ? 1 : 0, q(f.inv, 2), q(f.spin, 2)]);
  const b = M.bul.slice(-60).map((x) => [q(x.x), q(x.y), q(x.vx), q(x.vy), wIdx(x.w), x.o]);
  const it = M.items.map((x) => [q(x.x), q(x.y), x.k === 'hp' ? -1 : wIdx(x.w), x.para ? 1 : 0]);
  NET.send({ t: 's', at: q(NET.hostNow(), 1), mt: q(M.t, 2), st: M.state, rd: M.round, sc: M.score, lw: M.lastW | 0, f: fs, b, it, ev: M.ev });
  M.ev = [];
}
// chủ phòng: vị trí nhân vật khách lấy từ bộ đệm nội suy
function remotePos(f, dt) {
  const o = rbuf.at(NET.renderT()); if (!o) return;
  const a = o.a, b = o.b, k = Math.min(1, o.f);
  f.x = a.x + (b.x - a.x) * k; f.y = a.y + (b.y - a.y) * k; f.vx = b.vx; f.face = b.face; f.onG = !!b.onG;
  if (f.onG && Math.abs(f.vx) > 20) f.run += dt * 12;
}
function remoteFighter(f, dt) {
  if (f.dead) return;
  f.inv = Math.max(0, f.inv - dt); f.cd -= dt; f.flash = Math.max(0, f.flash - dt); f.hurtT = Math.max(0, f.hurtT - dt);
  fireAndPick(f, !!f.rfire, dt);
}
function resetOwn() {
  for (const f of M.f) Object.assign(f, { x: f.sx - 7, y: f.sy - 20, vx: 0, vy: 0, hp: 100, face: f.i ? -1 : 1, wp: 'pistol', ammo: Infinity, cd: 0, onG: false, dead: false, pend: false, inv: 1.2, run: 0, flash: 0, port: 0, spin: 0, coy: 0, buf: 0, drop: 0, hurtT: 0 });
  M.bul = []; M.items = []; M.beam = null; rbuf.clear();
}
// khách: tự chạy nhân vật mình, vẽ bên kia theo ảnh chụp, đạn bay tiếp giữa hai ảnh chụp
function guestUpdate(dt) {
  M.t += dt; if (M.slow > 0) M.slow -= dt;
  const me = M.f[NET.me];
  if (M.state === 'fight' || M.state === 'ko') updateFighter(me, dt);
  remotePos(M.f[1 - NET.me], dt);
  for (const b of M.bul) {
    if (b.acc) b.vx += b.acc * dt; if (b.g) b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.w === 'rocket' && Math.random() < 0.7) F.add({ x: b.x, y: b.y, kind: 'smoke', c: 'rgba(200,200,200,.45)', r: 3, life: 0.4 });
    if (!b.bounce && solid(Math.floor(b.x / TS), Math.floor(b.y / TS))) b.life = 0;
  }
  M.bul = M.bul.filter((b) => b.life > 0 && b.x > -40 && b.x < PW + 40 && b.y < PH + 40);
  for (const it of M.items) if (it.para) it.y += 55 * dt;
  if (M.beam) { M.beam.t -= dt; if (M.beam.t <= 0) M.beam = null; }
  sendT -= dt;
  if (sendT <= 0 && M.state !== 'done') { sendT = 1 / 30; NET.send({ t: 'g', at: q(NET.hostNow(), 1), rd: M.round, x: q(me.x), y: q(me.y), vx: q(me.vx), fc: me.face, g: me.onG ? 1 : 0, fi: netFire ? 1 : 0 }); netFire = false; }
  camUpdate(dt);
  K.end(); pad1.end(); pad2.end();
}
function netMsg(d) {
  if (!M || M.vs !== 'net' || mode !== 'play') return;
  if (NET.host) {
    const f = M.f[1 - NET.me];
    if (d.t === 'g') { if ((d.rd | 0) !== M.round) return; rbuf.push(+d.at || 0, { x: num(d.x, -60, PW + 60, f.x), y: num(d.y, -200, PH + 60, f.y), vx: num(d.vx, -900, 900), face: d.fc < 0 ? -1 : 1, onG: !!d.g }); if (d.fi) f.rfire = true; else f.rfire = false; }
    else if (d.t === 'x') { if ((d.rd | 0) === M.round && (M.state === 'fight' || M.state === 'ko')) { F.burst(f.x + 7, f.y + f.h, ['#ff6a3d', '#ffd36a'], 20, 160); kill(f, null, true); } }
    return;
  }
  if (d.t === 's') {
    if ((d.rd | 0) !== M.round) { M.round = d.rd | 0; resetOwn(); }
    if (d.st !== M.state) { if (d.st === 'fight' && M.state === 'intro') snd.tone(880, 0.3, { type: 'square', vol: 0.1 }); if (d.st === 'ko') M.slow = 1; M.state = ['intro', 'fight', 'ko', 'done'].includes(d.st) ? d.st : M.state; }
    M.t = num(d.mt, 0, 1e6, M.t); M.score = [num(d.sc && d.sc[0], 0, 9), num(d.sc && d.sc[1], 0, 9)]; M.lastW = d.lw ? 1 : 0;
    (d.f || []).slice(0, 2).forEach((a, i) => {
      const f = M.f[i]; if (!Array.isArray(a)) return;
      f.hp = num(a[5], -100, 100, f.hp); f.wp = a[6] < 0 ? 'pistol' : wKey(a[6]); f.ammo = a[7] < 0 ? Infinity : a[7] | 0; f.inv = num(a[9], 0, 5); f.spin = num(a[10], 0, 1);
      if (i === NET.me) f.dead = !!a[8] || !!f.pend;
      else { f.dead = !!a[8]; rbuf.push(+d.at || 0, { x: num(a[0], -60, PW + 60), y: num(a[1], -200, PH + 60), vx: num(a[2], -900, 900), face: a[3] < 0 ? -1 : 1, onG: !!a[4] }); }
    });
    M.bul = (d.b || []).map((a) => { const w = a[4] < 0 ? 'pistol' : wKey(a[4]), W = WP[w]; return { x: +a[0], y: +a[1], vx: +a[2], vy: +a[3], w, o: a[5] | 0, c: W.c, life: 1, acc: w === 'rocket' ? Math.sign(+a[2]) * 500 : 0, g: w === 'grenade' ? 900 : 0, bounce: w === 'grenade' }; });
    M.items = (d.it || []).map((a) => ({ x: +a[0], y: +a[1], k: a[2] < 0 ? 'hp' : 'w', w: wKey(a[2]), para: !!a[3], t: 0 }));
    for (const e of d.ev || []) playEv(e);
  } else if (d.t === 'kb') {
    const f = M.f[NET.me]; if ((d.rd | 0) !== M.round || f.dead) return;
    f.vx += num(d.vx, -900, 900); f.vy = Math.min(f.vy, num(d.vy, -900, 0)); f.hurtT = num(d.h, 0, 1);
  }
}
function playEv(e) {
  if (!Array.isArray(e)) return;
  const f = M.f[e[1] ? 1 : 0];
  if (e[0] === 'f') { const wp = e[2] < 0 ? 'pistol' : wKey(e[2]); fireFx(f, wp); if (f.i === NET.me && RECOIL[wp]) f.vx -= f.face * RECOIL[wp]; }
  else if (e[0] === 'h') hitFx(f, num(e[2], 0, 200));
  else if (e[0] === 'k') killFx({ x: num(e[2], -60, PW + 60), y: num(e[3], -200, PH + 60), col: f.col });
  else if (e[0] === 'e') boomFx(num(e[1], -60, PW + 60), num(e[2], -60, PH + 60), num(e[3], 10, 90, 50));
  else if (e[0] === 'p') pickFx(f, { x: num(e[2], 0, PW), y: num(e[3], -40, PH), k: e[4] < 0 ? 'hp' : 'w', w: wKey(e[4]) });
  else if (e[0] === 'b') M.beam = { x0: +e[1] || 0, x1: +e[2] || 0, y: +e[3] || 0, t: 0.06, c: WP.laser.c };
}

// ---------- menu ----------
let sel = { arena: 0, rounds: D.rounds || 3, bot: 3 };
function showTitle() {
  M = null; mode = 'menu'; pad1.show(false); pad2.show(false); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 128, root: 110, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], seed: 33, lead: 'square', beat: 'k..sk.s.k..sk.ss', bass: 'x.xox.x.x.xox.xo', intensity: 0.8 });
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Đại Chiến Súng Ống', 'Gun Brawl Arena')}<small>${T('Thùng súng rơi · ai nhanh tay hơn?', 'Crates drop · who grabs first?')}</small></h1>
    <canvas class="u-hero" id="hero" width="300" height="110" aria-hidden="true"></canvas>
    <div class="u-col"><button class="btn pri" data-act="lmap" data-focus>🏆 ${T('Leo hạng', 'Ladder')} · ${D.ladder}/8</button><button class="btn gold" data-act="vs">👥 ${T('2 người đối kháng', '2-player versus')}</button><button class="btn" data-act="quick">🤖 ${T('Đấu nhanh với máy', 'Quick match vs CPU')}</button>${NET.supported ? `<button class="btn" data-act="net">🌐 ${T('Online · mỗi người một máy', 'Online · one device each')}</button>` : ''}</div>
    <p class="u-keys">${Hub.isTouch ? T('Cần trái chạy (gạt lên để nhảy, gạt xuống để rơi qua sàn) · NHẢY · BẮN. 2 người: mỗi người nửa màn hình.', 'Left stick moves (flick up to jump, down to drop) · JUMP · FIRE. 2 players: one half of the screen each.') : T('1 người: <kbd>A</kbd><kbd>D</kbd> chạy · <kbd>W</kbd>/<kbd>Space</kbd> nhảy · <kbd>S</kbd> rơi xuống · <kbd>J</kbd>/<kbd>F</kbd> bắn<br>2 người: P1 <kbd>WASD</kbd> + <kbd>F</kbd> bắn · P2 phím mũi tên + <kbd>,</kbd> bắn · tay cầm', 'Solo: <kbd>A</kbd><kbd>D</kbd> move · <kbd>W</kbd>/<kbd>Space</kbd> jump · <kbd>S</kbd> drop · <kbd>J</kbd>/<kbd>F</kbd> fire<br>Versus: P1 <kbd>WASD</kbd> + <kbd>F</kbd> fire · P2 arrows + <kbd>,</kbd> fire · gamepads')}</p><div class="sp"></div>`);
  heroAnim([{ col: '#e8483a', hat: 'band', x: 80, wp: 'shotgun', flash: true, face: 1 }, { col: '#3a8ae8', hat: 'cap', x: 220, wp: 'rocket', face: -1 }]);
}
function showLadder() {
  M = null; mode = 'menu'; pad1.show(false); pad2.show(false); $('pauseBtn').hidden = true;
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Leo hạng', 'Ladder')}</h2><span class="pill">🏆 ${D.ladder}/8</span></div>
    <div class="lgrid">${BOTS.map((b, i) => { const ok = i <= D.ladder, done = i < D.ladder; return `<button class="lcard${done ? ' done' : ''}" data-act="ladder" data-v="${i}" ${ok ? '' : 'disabled'} style="--c:${b.col}"><canvas data-bot="${i}" width="64" height="64"></canvas><b>${ok ? esc(T(b.n, b.e)) : '???'}</b><small>${esc(T(ARENAS[i].n, ARENAS[i].e))}</small><i>${done ? '✔' : ok ? '⚔' : '🔒'}</i></button>`; }).join('')}</div>
    <p class="u-keys">${T('Mỗi đối thủ một đấu trường riêng, càng lên cao càng khôn: biết né đạn, giành thùng vũ khí và tránh vực.', 'Each rival fights on their own arena and gets smarter as you climb: dodging shots, racing for crates and avoiding pits.')}</p>`);
  U.root.querySelectorAll('canvas[data-bot]').forEach((c) => { const i = +c.dataset.bot, b = BOTS[i], g = c.getContext('2d'), d = 2; c.width = 64 * d; c.height = 64 * d; g.scale(d * 2.2, d * 2.2); if (i <= D.ladder) drawChar(g, 14.5, 27, { face: 1, col: b.col, hat: b.hat }); else { g.fillStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.arc(14.5, 16, 8, 0, TAU); g.fill(); } });
}
function showSetup(vs) {
  M = null; mode = 'menu'; pad1.show(false); pad2.show(false); $('pauseBtn').hidden = true; setupVs = vs;
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${vs === 'bot' ? T('Đấu nhanh', 'Quick match') : T('2 người đối kháng', '2-player versus')}</h2></div>
    <div class="agrid">${ARENAS.map((a, i) => `<button class="acard" data-act="arena" data-v="${i}" aria-pressed="${sel.arena === i}" style="--a:${a.sky[0]};--b:${a.sky[1]};--c:${a.top}"><b>${esc(T(a.n, a.e))}</b><small>${a.lowg ? T('Trọng lực thấp', 'Low gravity') : a.ice ? T('Sàn băng trơn', 'Slippery ice') : a.portals ? T('Cổng dịch chuyển', 'Portals') : a.lava ? T('Dung nham', 'Lava') : a.wind ? T('Gió thổi', 'Wind') : a.scroll ? T('Rơi là thua', 'Don\'t fall') : a.pads ? T('Bệ bật nhảy', 'Jump pads') : T('Có vực', 'Pits')}</small></button>`).join('')}</div>
    <div class="w-tabs modes">${[3, 5, 7].map((r) => `<button class="w-tab" data-act="rounds" data-v="${r}" aria-pressed="${sel.rounds === r}">${T('Thắng ', 'First to ')}${r}</button>`).join('')}</div>
    ${vs === 'bot' ? `<div class="w-tabs modes">${[[1, T('Dễ', 'Easy')], [3, T('Vừa', 'Normal')], [5, T('Khó', 'Hard')], [7, T('Siêu', 'Expert')]].map(([b, l]) => `<button class="w-tab" data-act="lvl" data-v="${b}" aria-pressed="${sel.bot === b}">${l}</button>`).join('')}</div>` : ''}
    <div class="u-row"><button class="btn pri" data-act="go" data-focus>⚔ ${T('Vào trận', 'Fight!')}</button></div>`);
}
let setupVs = 'bot';
U.on('home', showTitle); U.on('net', () => NET.open()); U.on('lmap', showLadder); U.on('vs', () => showSetup('pvp')); U.on('quick', () => showSetup('bot'));
U.on('arena', (v) => { sel.arena = +v; showSetup(setupVs); }); U.on('rounds', (v) => { sel.rounds = +v; D.rounds = +v; sv.save(); showSetup(setupVs); }); U.on('lvl', (v) => { sel.bot = +v; showSetup(setupVs); });
U.on('go', () => startMatch({ arena: sel.arena, vs: setupVs, bot: sel.bot, rounds: sel.rounds, ladder: false }));
U.on('ladder', (v) => { const i = +v; if (i <= D.ladder) startMatch({ arena: i, vs: 'bot', bot: i, rounds: 3, ladder: true }); });
U.on('again', () => { if (last) startMatch({ arena: last.arena, vs: last.vs, bot: last.bot, rounds: last.rounds, ladder: last.ladder }); });
Hub.on('restart', () => { if (M && M.vs === 'net') { if (NET.playing) Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (M) startMatch({ arena: M.arena, vs: M.vs, bot: M.bot, rounds: M.rounds, ladder: M.ladder }); else showTitle(); });
Hub.onBack(() => { if (M && M.vs === 'net' && NET.active) { NET.leave(); return true; } if (mode === 'menu' && !$('hero')) { showTitle(); return true; } return undefined; });
S.onResize(() => { if (M) buildArt(); });
Hub.loop(update, render, 120).start();
showTitle();
window.__t = { NET, get M() { return M; }, get mode() { return mode; }, D, start: startMatch, title: showTitle, ladder: showLadder, setup: showSetup, give(i, w) { M.f[i].wp = w; M.f[i].ammo = WP[w].ammo; }, ko(i) { kill(M.f[i], 1 - i, true); } };
