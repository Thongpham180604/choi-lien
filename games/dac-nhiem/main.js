// Đặc Nhiệm Mưa Đạn – bắn súng cuộn ngang: 8 nhiệm vụ, 8 trùm, vũ khí nâng cấp, giải cứu con tin, 1–2 người.
import { Hub, T, $, clamp, lerp, rand, irand, pick, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, bar, sprite, shade, ui as mkUI, esc, fmt, moveBox, rng } from './kit.js';
import { TS, ROWS, BASE, MISSIONS, SOLID, ONEWAY, EMPTY, missionParams, generate } from './gen.js';
import { BOSSES } from './boss.js';
import { createOnline, Interp, num, q } from './net2p.js';

const CRATE = 3, LVH = ROWS * TS, TAU = Math.PI * 2;
const S = stage({ minW: 320, minH: 372, phone: { minW: 290, minH: 292 } });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const padSolo = touchPad($('play'), [
  { side: 'l', items: [{ id: 'mv', kind: 'stick', label: T('chạy · ngắm', 'move · aim') }] },
  { side: 'r', items: [{ kind: 'col', items: [{ id: 'gren', kind: 'btn', label: '💣', cls: 'sm', aria: 'grenade' }, { id: 'jump', kind: 'btn', label: T('NHẢY', 'JUMP'), aria: 'jump' }] }, { id: 'fire', kind: 'btn', label: T('BẮN', 'FIRE'), big: true, aria: 'fire' }] }
]);
const padCoop = touchPad($('play'), [
  { side: 'l', items: [{ id: 'm1', kind: 'stick', cls: 'p1', label: 'P1' }, { kind: 'col', items: [{ id: 'g1', kind: 'btn', label: '💣', cls: 'sm', aria: 'p1 grenade' }, { id: 'j1', kind: 'btn', label: T('NHẢY', 'JUMP'), cls: 'sm', aria: 'p1 jump' }] }] },
  { side: 'r', items: [{ kind: 'col', items: [{ id: 'g2', kind: 'btn', label: '💣', cls: 'sm', aria: 'p2 grenade' }, { id: 'j2', kind: 'btn', label: T('NHẢY', 'JUMP'), cls: 'sm', aria: 'p2 jump' }] }, { id: 'm2', kind: 'stick', cls: 'p2', label: 'P2' }] }
], { cls: 'coop' });
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu

const THEMES = [
  { n: 'Rừng Mưa Nhiệt Đới', e: 'Monsoon Jungle', sky: ['#1d3b4a', '#6fa08a'], far: '#2c5248', mid: '#1f3d2e', top: '#5bbf4a', dirt: '#5a3e2b', dirt2: '#4a3222', plat: '#7a5634', deco: 'jungle', wx: 'rain', sun: '#e8f5c8' },
  { n: 'Căn Cứ Sa Mạc', e: 'Desert Outpost', sky: ['#f08a4b', '#ffd59a'], far: '#d99a62', mid: '#b8784a', top: '#f2c77a', dirt: '#c48a52', dirt2: '#a8733f', plat: '#8a6a4a', deco: 'desert', wx: 'dust', sun: '#fff3c8' },
  { n: 'Đỉnh Núi Tuyết', e: 'Frozen Peak', sky: ['#5a7bb0', '#cfe3f5'], far: '#9fb6d6', mid: '#6d86ab', top: '#f4fbff', dirt: '#7d8ea8', dirt2: '#6a7a92', plat: '#8fa3bd', deco: 'snow', wx: 'snow', sun: '#ffffff' },
  { n: 'Thành Phố Đổ Nát', e: 'Ruined City', sky: ['#2a2238', '#a3546a'], far: '#3d3350', mid: '#2a2436', top: '#8d8d96', dirt: '#55535e', dirt2: '#47454f', plat: '#6b6b75', deco: 'city', wx: 'ember', sun: '#ffb28a' },
  { n: 'Nhà Máy Thép', e: 'Steel Foundry', sky: ['#1b1a20', '#5a2f1f'], far: '#3a2a26', mid: '#2a2224', top: '#b8752f', dirt: '#4a4048', dirt2: '#3c343b', plat: '#6a5a50', deco: 'factory', wx: 'ember', sun: '#ff8a3a' },
  { n: 'Hạm Đội Trên Mây', e: 'Sky Fleet', sky: ['#2b4f8c', '#9cc8f0'], far: '#d8e8f8', mid: '#b6cce6', top: '#a6b0c0', dirt: '#5e6878', dirt2: '#4e5868', plat: '#8a94a4', deco: 'sky', wx: null, sun: '#fffbe0' },
  { n: 'Phòng Thí Nghiệm Ngầm', e: 'Deep Lab', sky: ['#0b1a1f', '#16424a'], far: '#14343a', mid: '#0f282d', top: '#4fe0c0', dirt: '#2c3a40', dirt2: '#243036', plat: '#3d5058', deco: 'lab', wx: null, sun: '#7dffe0' },
  { n: 'Hang Ổ Lõi Đen', e: 'Black Core Lair', sky: ['#12061c', '#4a1a52'], far: '#2a1236', mid: '#1c0c26', top: '#c77dff', dirt: '#2e1d38', dirt2: '#25172e', plat: '#4a3058', deco: 'alien', wx: 'spore', sun: '#ff5ad8' }
];
const WPN = {
  P: { n: 'Súng trường', e: 'Rifle', rate: 0.15, dmg: 1, sp: 560, c: '#fff3b0' },
  M: { n: 'Súng máy', e: 'Machine gun', rate: 0.075, dmg: 0.85, sp: 620, spread: 0.07, c: '#ffd36a' },
  S: { n: 'Súng chùm', e: 'Spread', rate: 0.24, dmg: 1, sp: 470, c: '#ff9f43' },
  L: { n: 'Tia laser', e: 'Laser', rate: 0.3, dmg: 3.2, sp: 980, pierce: true, c: '#7fd6ff' },
  F: { n: 'Phun lửa', e: 'Flamer', rate: 0.045, dmg: 0.5, sp: 290, life: 0.32, pierce: true, c: '#ff7a2a' },
  R: { n: 'Tên lửa', e: 'Rockets', rate: 0.42, dmg: 3, sp: 300, home: true, boom: 38, c: '#ff5a5a' }
};
const UPG = [
  { id: 'hp', n: 'Áo giáp', e: 'Body armor', d: '+1 máu tối đa', de: '+1 max health', cost: [120, 280] },
  { id: 'gren', n: 'Túi lựu đạn', e: 'Grenade belt', d: '+1 lựu đạn khi xuất phát', de: '+1 starting grenade', cost: [80, 170, 320] },
  { id: 'dmg', n: 'Đạn xuyên giáp', e: 'AP rounds', d: '+12% sát thương', de: '+12% damage', cost: [150, 330, 620] },
  { id: 'lives', n: 'Quân tiếp viện', e: 'Reinforcements', d: '+1 mạng mỗi nhiệm vụ', de: '+1 life per mission', cost: [220, 480] },
  { id: 'start', n: 'Kho vũ khí', e: 'Arsenal', d: 'Xuất phát với súng máy', de: 'Start with the machine gun', cost: [260] }
];
const sv = store('save', { done: {}, hard: {}, credits: 0, up: {}, gkills: 0, coop: false });
const D = sv.data;
const ul = (id) => D.up[id] || 0;
const starsOf = (m) => Math.max((D.done[m] || {}).s || 0, 0);
const starsAll = () => Object.keys(D.done).reduce((s, k) => s + D.done[k].s, 0) + Object.keys(D.hard).reduce((s, k) => s + D.hard[k].s, 0);
const mOpen = (m) => m === 0 || !!D.done[m - 1];

let mode = 'menu', L = null, tAll = 0, chunks = new Map(), bgL = null, bgKey = '';

// ---------- nạp nhiệm vụ ----------
function startMission(m, coop, hard, cp, net) {
  eid = 0;
  const p = missionParams(m, hard), lv = generate(p), th = THEMES[m];
  L = {
    m, coop: !!coop, hard: !!hard, lv, th, W: lv.W, g: lv.g.slice(), t: 0,
    cam: 0, lock: false, boss: null, bossT: 0, intro: 0, crates: new Map(),
    pl: [], bul: [], eb: [], en: [], items: [], caps: [], pows: [], gren: [], haz: [], flags: [],
    spawned: new Set(), score: cp ? cp.score : 0, kills: 0, freed: 0, deaths: 0, hurt: 0, lives: 2 + ul('lives') + (coop ? 1 : 0),
    state: 'play', stT: 0, cp: cp || null, msg: null, wx: [], net: !!net
  };
  for (const e of lv.ents) {
    if (e.t === 'crate') { L.g[e.y * L.W + e.x] = CRATE; L.crates.set(e.y * L.W + e.x, { hp: 3, gift: !!e.gift }); }
    else if (e.t === 'cp') L.flags.push({ x: (e.x + 0.5) * TS, y: (e.y + 1) * TS, on: !!(cp && cp.x >= e.x) , tx: e.x });
  }
  const sx = cp ? (cp.x + 0.5) * TS : 3 * TS;
  if (cp) for (const e of lv.ents) if (e.x < cp.x + 2 && e.t !== 'cp') L.spawned.add(e);
  for (let i = 0; i < (coop ? 2 : 1); i++) L.pl.push(mkPlayer(i, sx + i * 26));
  L.cam = Math.max(0, sx - 120);
  chunks.clear(); buildBg();
  mode = 'play'; U.hide(); $('pauseBtn').hidden = false; F.clear();
  padSolo.show(!coop || !!net); padCoop.show(!!coop && !net);
  Hub.started();
  music.play({ id: 'm' + m, bpm: 132 + m * 3, root: [110, 98, 116.5, 103.8, 92.5, 123.5, 87.3, 82.4][m], scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 5, 3, 4], [0, 3, 4, 3], [0, 6, 5, 4], [0, 5, 6, 4]][m % 4], seed: 300 + m, lead: m % 2 ? 'sawtooth' : 'square', beat: 'k...s.k.k...s...', bass: 'x.x.x.xox.x.x.xo', intensity: 0.9 });
  if (m === 0 && !cp) L.msg = { t: 6, s: Hub.isTouch ? T('Cần trái chạy & ngắm (8 hướng) · giữ BẮN · thả cần để tự ngắm', 'Left stick moves & aims (8 ways) · hold FIRE · release the stick to auto-aim') : T('A D chạy · W S ngắm lên/xuống · J bắn · K nhảy · L lựu đạn', 'A D move · W S aim up/down · J fire · K jump · L grenade') };
}
function mkPlayer(i, x) {
  return { i, x, y: BASE * TS - 26 - 40, w: 14, h: 26, vx: 0, vy: 0, onG: false, face: 1, aim: 0, hp: 3 + ul('hp'), maxHp: 3 + ul('hp'), inv: 2, wpn: ul('start') ? 'M' : 'P', wl: 1, gr: 2 + ul('gren'), cd: 0, alive: true, rsp: 0, crouch: false, coy: 0, buf: 0, run: 0, safe: { x, y: BASE * TS - 26 }, flash: 0, col: i ? '#4fa8ff' : '#ff4f4f', shotT: 0 };
}
const at = (tx, ty) => (tx < 0 || tx >= L.W ? SOLID : ty < 0 || ty >= ROWS ? EMPTY : L.g[ty * L.W + tx]);
const solid = (tx, ty) => { const v = at(tx, ty); return v === SOLID || v === CRATE; };
const oneway = (tx, ty) => at(tx, ty) === ONEWAY;
const groundAtPx = (x, y) => solid(Math.floor(x / TS), Math.floor(y / TS));

// ---------- nền & ô (vẽ sẵn) ----------
function buildBg() {
  const th = L.th, sc = Math.min(2, S.k * S.dpr), key = L.m + ':' + sc;
  if (bgKey === key && bgL) return; bgKey = key;
  const R = rng(L.m * 71 + 5), W = 960;
  const far = sprite(W, LVH, (g) => {
    g.fillStyle = th.far;
    if (th.deco === 'city' || th.deco === 'factory') { let x = 0; while (x < W) { const w = 40 + R() * 70, h = 90 + R() * 160; g.fillRect(x, LVH - h, w, h); if (th.deco === 'factory' && R() < 0.5) g.fillRect(x + w * 0.3, LVH - h - 70, 12, 70); g.fillStyle = 'rgba(255,200,120,.18)'; for (let k = 0; k < 14; k++) g.fillRect(x + 6 + R() * (w - 12), LVH - h + 8 + R() * (h - 16), 4, 5); g.fillStyle = th.far; x += w + 6; } }
    else if (th.deco === 'sky') { for (let k = 0; k < 14; k++) { const x = R() * W, y = 160 + R() * 160, r = 30 + R() * 60; g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x + r, y + 10, r * 0.8, 0, TAU); g.arc(x - r * 0.8, y + 12, r * 0.6, 0, TAU); g.fill(); } }
    else { g.beginPath(); g.moveTo(0, LVH); let y = 200; for (let x = 0; x <= W; x += 24) { y = clamp(y + (R() - 0.5) * (th.deco === 'snow' ? 70 : 40), th.deco === 'desert' ? 220 : 120, 280); g.lineTo(x, x >= W - 24 ? 200 : y); } g.lineTo(W, LVH); g.fill(); if (th.deco === 'snow') { g.fillStyle = 'rgba(255,255,255,.5)'; } }
  }, sc);
  const mid = sprite(W, LVH, (g) => {
    g.fillStyle = th.mid;
    if (th.deco === 'jungle') { for (let x = 0; x < W; x += 34 + R() * 30) { const h = 120 + R() * 110; g.fillRect(x, LVH - h, 7, h); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.55; g.beginPath(); g.ellipse(x + 3 + Math.cos(a) * 26, LVH - h + Math.sin(a) * 10 + 8, 30, 8, a, 0, TAU); g.fill(); } } }
    else if (th.deco === 'desert') { for (let x = 0; x < W; x += 90 + R() * 120) { g.fillRect(x, LVH - 110, 10, 110); g.fillRect(x - 12, LVH - 80, 12, 6); g.fillRect(x - 12, LVH - 100, 6, 26); g.fillRect(x + 10, LVH - 70, 12, 6); g.fillRect(x + 16, LVH - 92, 6, 26); } g.beginPath(); g.moveTo(0, LVH); for (let x = 0; x <= W; x += 40) g.lineTo(x, LVH - 50 - Math.sin(x / 120) * 20); g.lineTo(W, LVH); g.fill(); }
    else if (th.deco === 'snow') { for (let x = 0; x < W; x += 30 + R() * 40) { const h = 70 + R() * 70; g.beginPath(); g.moveTo(x, LVH - h); g.lineTo(x - 20, LVH - 40); g.lineTo(x + 20, LVH - 40); g.fill(); g.fillRect(x - 3, LVH - 40, 6, 40); } }
    else if (th.deco === 'city') { let x = 0; while (x < W) { const w = 50 + R() * 60, h = 60 + R() * 120; g.beginPath(); g.moveTo(x, LVH); g.lineTo(x, LVH - h); for (let k = 0; k < 4; k++) g.lineTo(x + w * (k + 1) / 4, LVH - h + (R() - 0.3) * 30); g.lineTo(x + w, LVH); g.fill(); x += w + 20; } }
    else if (th.deco === 'factory') { for (let x = 0; x < W; x += 120) { g.fillRect(x, LVH - 130, 16, 130); g.fillRect(x, LVH - 130, 120, 10); g.strokeStyle = th.mid; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 6; k++) { g.moveTo(x + k * 20, LVH - 120); g.lineTo(x + k * 20 + 20, LVH - 60); } g.stroke(); } }
    else if (th.deco === 'sky') { for (let k = 0; k < 4; k++) { const x = 60 + k * 240 + R() * 60, y = 90 + R() * 120; g.fillRect(x, y, 120, 18); g.beginPath(); g.ellipse(x + 60, y - 4, 70, 14, 0, Math.PI, 0); g.fill(); g.fillRect(x + 100, y - 22, 8, 22); } }
    else if (th.deco === 'lab') { for (let x = 0; x < W; x += 80) { g.fillRect(x, 0, 10, LVH); g.fillRect(x, 60 + (x % 160), 80, 6); g.fillStyle = 'rgba(79,224,192,.25)'; g.fillRect(x + 20, 120 + (x * 7) % 120, 30, 50); g.fillStyle = th.mid; } }
    else { for (let x = 0; x < W; x += 50 + R() * 60) { const h = 80 + R() * 140; g.beginPath(); g.moveTo(x - 16, LVH); g.quadraticCurveTo(x + 10, LVH - h, x + 2, LVH - h - 20); g.quadraticCurveTo(x + 6, LVH - h * 0.5, x + 18, LVH); g.fill(); g.fillStyle = 'rgba(255,90,216,.4)'; g.beginPath(); g.arc(x + 2, LVH - h - 20, 4, 0, TAU); g.fill(); g.fillStyle = th.mid; } }
  }, sc);
  bgL = { far, mid };
}
function chunk(ci) {
  let c = chunks.get(ci); if (c) return c;
  const th = L.th, CW = 16, sc = Math.min(2.5, S.k * S.dpr), x0 = ci * CW;
  c = sprite(CW * TS, LVH, (g) => {
    for (let ty = 0; ty < ROWS; ty++) for (let lx = 0; lx < CW; lx++) {
      const tx = x0 + lx, v = at(tx, ty), X = lx * TS, Y = ty * TS;
      if (tx >= L.W) continue;
      if (v === SOLID) {
        const topOpen = !solid(tx, ty - 1) && at(tx, ty - 1) !== ONEWAY;
        g.fillStyle = (tx + ty) % 2 ? th.dirt : th.dirt2; g.fillRect(X, Y, TS + 0.5, TS + 0.5);
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X + ((tx * 7 + ty * 3) % 16), Y + ((tx * 5 + ty * 11) % 16) + 4, 5, 3);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(X + ((tx * 3 + ty * 13) % 18) + 2, Y + ((tx * 11) % 14) + 3, 3, 2);
        if (!solid(tx - 1, ty)) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(X, Y, 3, TS); }
        if (!solid(tx + 1, ty)) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + TS - 3, Y, 3, TS); }
        if (topOpen) {
          g.fillStyle = shade(th.top, -0.25); g.fillRect(X, Y, TS + 0.5, 8);
          g.fillStyle = th.top; g.fillRect(X, Y, TS + 0.5, 5);
          g.fillStyle = shade(th.top, 0.3); g.fillRect(X, Y, TS + 0.5, 1.5);
          if (th.deco === 'jungle') { g.fillStyle = th.top; for (let k = 0; k < 4; k++) { const gx = X + 3 + k * 6 + ((tx * 3) % 3); g.beginPath(); g.moveTo(gx, Y); g.lineTo(gx + 2, Y - 4 - ((tx + k) % 3)); g.lineTo(gx + 4, Y); g.fill(); } g.fillStyle = shade(th.top, -0.25); g.fillRect(X + 4, Y + 8, 3, 3 + (tx % 3)); g.fillRect(X + 15, Y + 8, 3, 2 + (tx % 4)); }
          else if (th.deco === 'snow') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X + 12, Y + 2, 14, 4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(180,220,255,.8)'; g.fillRect(X + 6, Y + 6, 2, 4 + (tx % 3)); }
          else if (th.deco === 'factory' || th.deco === 'lab' || th.deco === 'sky') { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + TS - 1, Y, 1, 8); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X + 4, Y + 2, 2, 2); g.fillRect(X + 18, Y + 2, 2, 2); }
          else if (th.deco === 'alien') { g.fillStyle = 'rgba(255,90,216,.6)'; if (tx % 3 === 0) { g.beginPath(); g.arc(X + 10, Y + 1, 3, 0, TAU); g.fill(); } }
        }
      } else if (v === ONEWAY) {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X, Y + 9, TS, 4);
        g.fillStyle = th.plat; g.fillRect(X, Y, TS + 0.5, 9); g.fillStyle = shade(th.plat, 0.25); g.fillRect(X, Y, TS + 0.5, 2);
        g.fillStyle = shade(th.plat, -0.3); g.fillRect(X + TS - 2, Y + 2, 1.5, 7);
        if (at(tx - 1, ty) !== ONEWAY || at(tx + 1, ty) !== ONEWAY) { g.fillStyle = shade(th.plat, -0.35); g.fillRect(X + (at(tx - 1, ty) !== ONEWAY ? 3 : TS - 7), Y + 9, 4, 14); }
      }
    }
  }, sc);
  chunks.set(ci, c); return c;
}
function dirtyTile(tx) { chunks.delete(Math.floor(tx / 16)); }

// ---------- điều khiển ----------
function input(i) {
  const solo = !L.coop || L.net, gps = GP.poll(); const g = solo ? gps[0] : gps[i];
  let x = 0, y = 0, fire = false, jump = false, jumpH = false, gren = false, stick = false;
  if (solo) {
    x = (K.held('KeyD', 'ArrowRight') ? 1 : 0) - (K.held('KeyA', 'ArrowLeft') ? 1 : 0); y = (K.held('KeyS', 'ArrowDown') ? 1 : 0) - (K.held('KeyW', 'ArrowUp') ? 1 : 0);
    fire = K.held('KeyJ', 'KeyZ'); jump = K.hit('KeyK', 'KeyX', 'Space'); jumpH = K.held('KeyK', 'KeyX', 'Space'); gren = K.hit('KeyL', 'KeyC');
    const st = padSolo.stick('mv'); if (st.on && st.m > 0.25) { x = Math.abs(st.x) > 0.35 ? Math.sign(st.x) : 0; y = Math.abs(st.y) > 0.5 ? Math.sign(st.y) : 0; stick = true; }
    if (padSolo.isDown('fire')) fire = true; if (padSolo.tap('jump')) jump = true; if (padSolo.isDown('jump')) jumpH = true; if (padSolo.tap('gren')) gren = true;
    if (padSolo.isDown('fire') && !st.on) fire = 'auto';
  } else if (i === 0) {
    x = (K.held('KeyD') ? 1 : 0) - (K.held('KeyA') ? 1 : 0); y = (K.held('KeyS') ? 1 : 0) - (K.held('KeyW') ? 1 : 0);
    fire = K.held('KeyF'); jump = K.hit('KeyG'); jumpH = K.held('KeyG'); gren = K.hit('KeyH');
    const st = padCoop.stick('m1'); if (st.on && st.m > 0.25) { x = Math.abs(st.x) > 0.35 ? Math.sign(st.x) : 0; y = Math.abs(st.y) > 0.5 ? Math.sign(st.y) : 0; }
    if (Hub.isTouch && padCoop.visible) fire = 'auto'; if (padCoop.tap('j1')) jump = true; if (padCoop.isDown('j1')) jumpH = true; if (padCoop.tap('g1')) gren = true;
  } else {
    x = (K.held('ArrowRight') ? 1 : 0) - (K.held('ArrowLeft') ? 1 : 0); y = (K.held('ArrowDown') ? 1 : 0) - (K.held('ArrowUp') ? 1 : 0);
    fire = K.held('Comma', 'Numpad1'); jump = K.hit('Period', 'Numpad2'); jumpH = K.held('Period', 'Numpad2'); gren = K.hit('Slash', 'Numpad3');
    const st = padCoop.stick('m2'); if (st.on && st.m > 0.25) { x = Math.abs(st.x) > 0.35 ? Math.sign(st.x) : 0; y = Math.abs(st.y) > 0.5 ? Math.sign(st.y) : 0; }
    if (Hub.isTouch && padCoop.visible) fire = 'auto'; if (padCoop.tap('j2')) jump = true; if (padCoop.isDown('j2')) jumpH = true; if (padCoop.tap('g2')) gren = true;
  }
  if (g) { if (g.x || g.y) { x = Math.abs(g.x) > 0.35 ? Math.sign(g.x) : 0; y = Math.abs(g.y) > 0.5 ? Math.sign(g.y) : 0; } if (g.x2 || g.rt || g.rb) fire = true; if (g.hit('a')) jump = true; if (g.a) jumpH = true; if (g.hit('b') || g.hit('lb')) gren = true; }
  if (window.__bot && i === (L.net ? NET.me : 0)) { const o = window.__bot(L.pl[0], L); if (o) ({ x, y, fire, jump, jumpH, gren } = o); }
  return { x, y, fire, jump, jumpH, gren, stick };
}

// ---------- người chơi ----------
function respawnTick(P, dt) {
  if (P.alive) return false;
  if (P.rsp > 0) { P.rsp -= dt; if (P.rsp <= 0) { Object.assign(P, { alive: true, x: L.cam + 40 + P.i * 24, y: 10, vx: 0, vy: 0, hp: P.maxHp, inv: 2.5 }); P.ep = (P.ep || 0) + 1; if (L.net && P.i !== NET.me) rbuf.clear(); F.ring(P.x + 7, P.y + 13, P.col, 40, 0.4, 3); } }
  return true;
}
function updatePlayer(P, dt) {
  const guest = L.net && !NET.host;
  if (guest ? !P.alive : respawnTick(P, dt)) return;
  const inp = input(P.i);
  P.inv = Math.max(0, P.inv - dt); P.cd -= dt; P.flash = Math.max(0, P.flash - dt); P.shotT = Math.max(0, P.shotT - dt);
  const wantCrouch = inp.y > 0 && inp.x === 0 && P.onG;
  if (wantCrouch !== P.crouch) { if (wantCrouch) { P.y += 10; P.h = 16; } else if (!solid(Math.floor((P.x + 1) / TS), Math.floor((P.y - 10) / TS)) && !solid(Math.floor((P.x + P.w - 1) / TS), Math.floor((P.y - 10) / TS))) { P.y -= 10; P.h = 26; } P.crouch = P.h === 16; }
  const spd = P.crouch ? 0 : 122;
  P.vx = lerp(P.vx, inp.x * spd, 1 - Math.exp(-dt * (P.onG ? 18 : 9)));
  if (inp.x) P.face = inp.x;
  // nhảy
  P.coy = P.onG ? 0.09 : P.coy - dt; P.buf = inp.jump ? 0.13 : P.buf - dt;
  if (P.buf > 0 && P.coy > 0) {
    if (inp.y > 0 && oneway(Math.floor((P.x + 7) / TS), Math.floor((P.y + P.h + 2) / TS))) { P.dropping = 0.25; P.y += 2; }
    else { P.vy = -402; snd.jump(); F.smoke(P.x + 7, P.y + P.h, 'rgba(255,255,255,.35)', 4, 30, 4); }
    P.buf = 0; P.coy = 0; P.onG = false;
  }
  if (!inp.jumpH && P.vy < -120) P.vy = lerp(P.vy, -120, 1 - Math.exp(-dt * 18));
  P.vy = Math.min(P.vy + 1000 * dt, 640);
  P.dropping = Math.max(0, (P.dropping || 0) - dt);
  const wasG = P.onG; const b = { x: P.x, y: P.y, w: P.w, h: P.h, dropping: P.dropping > 0 };
  moveBox(b, P.vx * dt, 0, TS, solid, oneway); moveBox(b, 0, P.vy * dt, TS, solid, oneway);
  P.x = b.x; P.y = b.y; if (b.hitD) { if (!wasG && P.vy > 300) { snd.land(); F.smoke(P.x + 7, P.y + P.h, 'rgba(255,255,255,.3)', 3, 30, 4); } P.vy = 0; P.onG = true; } else P.onG = false; if (b.hitU) P.vy = 30;
  // giới hạn màn hình
  const minX = L.lock ? L.lv.arena * TS + 2 : L.cam + 2, maxX = L.lock && L.boss && L.boss.def.wall ? L.boss.wx - P.w - 8 : L.cam + (L.vw || S.W) - P.w - 2;
  if (P.x < minX) { P.x = minX; P.vx = Math.max(0, P.vx); } if (P.x > maxX) { P.x = maxX; P.vx = Math.min(0, P.vx); }
  if (P.onG && solid(Math.floor((P.x - 8) / TS), Math.floor((P.y + P.h + 4) / TS)) && solid(Math.floor((P.x + P.w + 8) / TS), Math.floor((P.y + P.h + 4) / TS))) P.safe = { x: P.x, y: P.y + P.h - 26 };
  if (P.y > LVH + 30) { // rơi xuống vực
    if (guest) NET.send({ t: 'pit', ep: P.ep | 0 }); else hurt(P, true); if (P.alive) { P.x = Math.max(P.safe.x, L.cam + 10); P.y = P.safe.y - 30; P.vy = 0; P.vx = 0; P.h = 26; P.crouch = false; }
  }
  if (Math.abs(P.vx) > 20 && P.onG) P.run += Math.abs(P.vx) * dt * 0.08;
  // hướng ngắm 8 hướng
  let ax = inp.x, ay = inp.y;
  if (ay > 0 && P.onG && ax === 0) ay = 0;
  if (ax === 0 && ay === 0) ax = P.face;
  P.aim = Math.atan2(ay, ax);
  if (inp.fire === 'auto') { const e = nearestTarget(P); if (e) { const a = Math.atan2(e[1] - (P.y + P.h * 0.4), e[0] - (P.x + 7)); P.aim = Math.round(a / (Math.PI / 4)) * (Math.PI / 4); if (Math.abs(Math.cos(P.aim)) > 0.1) P.face = Math.sign(Math.cos(P.aim)); } }
  if (guest) { // khách: chủ phòng bắn hộ theo hướng ngắm gửi lên; ở đây chỉ chớp nòng cho thấy ngay
    if (inp.fire) { netFire = true; if (P.cd <= 0) { P.cd = WPN[P.wpn].rate; P.flash = 0.05; P.shotT = 0.25; } }
    if (inp.gren && P.gr > 0) NET.send({ t: 'gr', ep: P.ep | 0 });
    return;
  }
  if (inp.fire && P.cd <= 0) fire(P);
  if (inp.gren && P.gr > 0) throwGren(P);
  pickups(P);
}
function throwGren(P) { P.gr--; L.gren.push({ x: P.x + 7, y: P.y + 6, vx: P.face * 250 + P.vx * 0.4, vy: -300, t: 0, o: P.i, b: 0 }); snd.tone(500, 0.1, { type: 'triangle', vol: 0.08, slide: 300 }); }
function pickups(P) {
  // nhặt đồ
  for (const it of L.items) if (!it.got && it.x > P.x - 10 && it.x < P.x + P.w + 10 && it.y > P.y - 6 && it.y < P.y + P.h + 8) collect(P, it);
  for (const w of L.pows) if (!w.free && Math.abs(w.x - (P.x + 7)) < 16 && Math.abs(w.y - (P.y + P.h)) < 30) freePow(w, P);
  for (const f of L.flags) if (!f.on && P.x > f.x - 10) { f.on = true; L.cp = { x: f.tx, score: L.score }; snd.power(); Hub.toast('🚩 ' + T('Điểm hồi sinh', 'Checkpoint')); }
}
function nearestTarget(P) {
  let best = null, bd = 1e9; const px = P.x + 7, py = P.y + 10;
  for (const e of L.en) { if (e.dead || e.x + e.w < L.cam || e.x > L.cam + S.W) continue; const d = Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py); if (d < bd) { bd = d; best = [e.x + e.w / 2, e.y + e.h / 2]; } }
  for (const c of L.caps) { const d = Math.hypot(c.x - px, c.y - py); if (d < bd && c.x < L.cam + S.W) { bd = d; best = [c.x, c.y]; } }
  if (L.boss && !L.boss.armor && L.boss.y < LVH) { const b = L.boss, d = Math.hypot(b.x + b.w / 2 - px, b.y + b.h / 2 - py) * 0.7; if (d < bd) { bd = d; best = [b.x + b.w / 2, b.y + b.h / 2]; } }
  return best;
}
function fire(P) {
  const w = WPN[P.wpn], lv = P.wl, dmgK = (1 + (lv - 1) * 0.35) * (1 + ul('dmg') * 0.12);
  const ox = P.x + 7 + Math.cos(P.aim) * 14, oy = P.y + (P.crouch ? 8 : 11) + Math.sin(P.aim) * 12;
  P.cd = w.rate * (P.wpn === 'M' && lv === 3 ? 0.85 : 1); P.flash = 0.05; P.shotT = 0.25;
  const add = (a, o = {}) => L.bul.push(Object.assign({ x: ox, y: oy, vx: Math.cos(a) * w.sp, vy: Math.sin(a) * w.sp, dmg: w.dmg * dmgK, life: w.life || 1.1, k: P.wpn, pierce: !!w.pierce, hit: null, o: P.i, c: w.c }, o));
  if (P.wpn === 'S') { const n = [3, 5, 7][lv - 1]; for (let k = 0; k < n; k++) add(P.aim + (k - (n - 1) / 2) * 0.16); snd.shot(0.8); }
  else if (P.wpn === 'F') { add(P.aim + rand(-0.12, 0.12), { r: 5 + lv, vx: Math.cos(P.aim) * w.sp * rand(0.85, 1.1) + P.vx * 0.5 }); if (Math.random() < 0.3) snd.noise(0.08, { vol: 0.05, freq: 900 }); }
  else if (P.wpn === 'R') { add(P.aim, { home: true }); if (lv >= 2) add(P.aim - 0.3, { home: true }); if (lv >= 3) add(P.aim + 0.3, { home: true }); snd.dash(); }
  else if (P.wpn === 'L') { add(P.aim, { hit: new Set() }); snd.tone(1400, 0.12, { type: 'sawtooth', vol: 0.05, slide: 500, lp: 4000 }); }
  else if (P.wpn === 'M') { add(P.aim + rand(-w.spread, w.spread)); if (lv >= 2 && Math.random() < 0.5) add(P.aim + rand(-0.15, 0.15)); snd.shot(1.1); }
  else { add(P.aim); if (lv >= 2) add(P.aim, { y: oy + 4, vx: Math.cos(P.aim) * w.sp * 0.95 }); snd.shot(1); }
  F.add({ x: P.x + 7 - P.face * 2, y: oy, vx: -P.face * rand(40, 90), vy: -rand(80, 140), g: 700, c: '#e8c04a', kind: 'sq', r: 1.3, life: 0.5, vr: 20 });
}
function hurt(P, pit) {
  if (!P.alive || (P.inv > 0 && !pit) || L.god) return;
  P.hp--; L.hurt++; P.inv = 1.4;
  if (!L.net || P.i === NET.me) hurtFx(); else NE(['hu']);
  if (P.hp <= 0) die(P);
}
function hurtFx() { fwdDepth++; try { snd.hurt(); F.shake(4, 0.2); Hub.vibrate(30); F.flash('#ff2a4a', 0.08); } finally { fwdDepth--; } }
function die(P) {
  P.alive = false; L.deaths++; F.burst(P.x + 7, P.y + 13, [P.col, '#fff', '#ffd36a'], 26, 220); F.ring(P.x + 7, P.y + 13, '#fff', 50, 0.4, 4); snd.boom(0.6);
  if (P.wl > 1) P.wl--; else P.wpn = ul('start') ? 'M' : 'P';
  P.gr = Math.max(P.gr, 2);
  if (L.lives > 0) { L.lives--; P.rsp = 1.6; } else P.rsp = 0;
  if (L.pl.every((q) => !q.alive && q.rsp <= 0)) { L.state = 'over'; L.stT = 2; snd.lose(); music.stop(); }
}
function collect(P, it) {
  it.got = true;
  if (it.k === 'W') { if (P.wpn === it.w) { P.wl = Math.min(3, P.wl + 1); if (P.wl === 3) Hub.unlock('wmax'); } else { P.wpn = it.w; P.wl = Math.max(1, P.wl - 1) || 1; } snd.power(); F.text(it.x, it.y - 14, T(WPN[it.w].n, WPN[it.w].e) + (P.wl > 1 ? ' ' + 'I'.repeat(P.wl) : ''), WPN[it.w].c, 13); }
  else if (it.k === 'hp') { P.hp = Math.min(P.maxHp, P.hp + 1); snd.coin(); F.text(it.x, it.y - 14, '+❤', '#ff6b7a', 14); }
  else if (it.k === 'gr') { P.gr = Math.min(9, P.gr + 2); snd.coin(); F.text(it.x, it.y - 14, '+💣', '#ffd36a', 13); }
  else if (it.k === 'medal') { L.score += 500; snd.coin(); F.text(it.x, it.y - 14, '+500', '#ffde59', 13); }
}
function freePow(w, P) {
  w.free = true; w.t = 0; L.freed++; L.score += 1000; snd.win(); F.text(w.x, w.y - 40, T('Cảm ơn!', 'Thank you!'), '#7dffb0', 14);
  dropItem(w.x, w.y - 30, pick(['W', 'W', 'hp', 'gr']));
}
function dropItem(x, y, k) {
  const it = { x, y, vy: -200, k, t: 0, got: false };
  if (k === 'W') it.w = pick(['M', 'S', 'L', 'F', 'R'].slice(0, 2 + Math.min(3, Math.floor((L.m + 1) / 1.6))));
  L.items.push(it);
}

// ---------- kẻ địch ----------
const EDEF = {
  grunt: { w: 14, h: 26, hp: 2, sc: 100 }, runner: { w: 14, h: 24, hp: 1, sc: 80 }, sniper: { w: 14, h: 26, hp: 2, sc: 150 }, turret: { w: 22, h: 16, hp: 6, sc: 200 },
  drone: { w: 20, h: 12, hp: 2, sc: 120, fly: true }, shield: { w: 16, h: 26, hp: 5, sc: 220 }, mortar: { w: 18, h: 20, hp: 3, sc: 180 }, mech: { w: 30, h: 36, hp: 16, sc: 600 }
};
function spawnEnemy(k, x, y, fromBoss) {
  const d = EDEF[k], hk = (1 + L.m * 0.08) * (L.hard ? 1.3 : 1);
  const e = { id: ++eid, k, x: x - d.w / 2, y: y - d.h, w: d.w, h: d.h, hp: d.hp * hk, max: d.hp * hk, face: -1, cd: rand(0.6, 1.6), vx: 0, vy: 0, onG: false, hf: 0, t: rand(0, 5), st: 0, fly: !!d.fly, sc: d.sc };
  if (k === 'drone') { e.y = fromBoss ? y : 60 + Math.random() * 40; e.by = e.y; }
  L.en.push(e); return e;
}
const pnear = (e) => { let best = null, bd = 1e9; for (const P of L.pl) if (P.alive) { const d = Math.abs(P.x - e.x) + Math.abs(P.y - e.y) * 0.5; if (d < bd) { bd = d; best = P; } } return best; };
function eshot(x, y, a, sp, o = {}) { L.eb.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: o.r || 4, c: o.c || '#ff6a5a', k: o.k || 'b', g: o.g != null ? o.g : (o.k === 'shell' || o.k === 'rock' ? 600 : 0), life: o.life || 5, boom: o.boom || 0, home: o.home || 0, ground: o.ground || 0, t: 0 }); }
function lob(x, y, tx, ty, Tm, o = {}) { const g = o.g || 600, vx = (tx - x) / Tm, vy = (ty - y - 0.5 * g * Tm * Tm) / Tm; L.eb.push({ x, y, vx, vy, r: o.r || 5, c: o.c || '#ffb13d', k: o.k || 'shell', g, life: 6, boom: o.boom || 40, home: 0, t: 0 }); }
const espd = () => 1 + L.m * 0.05 + (L.hard ? 0.2 : 0);
function updateEnemy(e, dt) {
  const P = pnear(e); if (!P) return;
  e.t += dt; e.hf = Math.max(0, e.hf - dt); e.cd -= dt;
  const pcx = P.x + 7, pcy = P.y + P.h / 2, ecx = e.x + e.w / 2, ecy = e.y + e.h / 2, dx = pcx - ecx, adx = Math.abs(dx);
  if (e.k !== 'turret' && e.k !== 'drone') e.face = dx < 0 ? -1 : 1;
  const onScreen = e.x < L.cam + S.W - 4 && e.x + e.w > L.cam + 4;
  let mv = 0;
  if (e.k === 'grunt') { if (adx > 180) mv = Math.sign(dx) * 48; if (e.cd <= 0 && onScreen) { e.cd = rand(1.4, 2.2) / espd(); const up = pcy < ecy - 50; eshot(ecx + e.face * 10, e.y + 9, up ? Math.atan2(-1, e.face) : (e.face > 0 ? 0 : Math.PI), 175 * espd()); e.st = 0.2; snd.shot(0.6); } }
  else if (e.k === 'runner') { mv = Math.sign(dx) * 150 * espd(); if (e.onG && (solid(Math.floor((ecx + e.face * 12) / TS), Math.floor((e.y + 10) / TS)))) e.vy = -330; }
  else if (e.k === 'sniper') { if (onScreen) { if (e.st <= 0 && e.cd <= 0) { e.st = 1.1; e.la = Math.atan2(pcy - (e.y + 9), dx); } if (e.st > 0) { e.st -= dt; e.la += (Math.atan2(pcy - (e.y + 9), dx) - e.la) * Math.min(1, dt * (e.st > 0.35 ? 6 : 0)); if (e.st <= 0) { eshot(ecx, e.y + 9, e.la, 360 * espd(), { c: '#fff', r: 3 }); e.cd = 2.2 / espd(); snd.shot(1.4); } } } }
  else if (e.k === 'turret') { const a = Math.atan2(pcy - (e.y + 4), dx); e.a = clamp(a, -Math.PI, 0.25) === a ? a : (dx < 0 ? Math.PI : 0); if (e.cd <= 0 && onScreen) { e.cd = 2.2 / espd(); e.burst = 3; e.bt = 0; } if (e.burst > 0 && (e.bt -= dt) <= 0) { e.burst--; e.bt = 0.14; eshot(ecx + Math.cos(e.a) * 14, e.y + 4 + Math.sin(e.a) * 14, e.a, 190 * espd()); snd.shot(0.7); } }
  else if (e.k === 'drone') { const tx = pcx + Math.sin(e.t * 0.9) * 90 - e.w / 2, ty = e.by + Math.sin(e.t * 2.4) * 14; e.x = lerp(e.x, tx, 1 - Math.exp(-dt * 0.9)); e.y = lerp(e.y, ty, 1 - Math.exp(-dt * 2)); e.face = dx < 0 ? -1 : 1; if (e.cd <= 0 && onScreen) { e.cd = rand(1.8, 2.6) / espd(); if (adx < 40) eshot(ecx, e.y + e.h, Math.PI / 2, 50, { k: 'bomb', g: 500, r: 5, c: '#555', boom: 30 }); else eshot(ecx, e.y + e.h, Math.atan2(pcy - e.y, dx), 160 * espd()); } return; }
  else if (e.k === 'shield') { if (adx > 120) mv = Math.sign(dx) * 30; if (e.cd <= 0 && onScreen) { e.cd = 2.4 / espd(); eshot(ecx + e.face * 10, e.y + 12, e.face > 0 ? 0 : Math.PI, 170 * espd()); snd.shot(0.6); } }
  else if (e.k === 'mortar') { if (e.cd <= 0 && onScreen) { e.cd = 2.8 / espd(); lob(ecx, e.y + 2, pcx + P.vx * 0.6, P.y + P.h, 1.1 + adx / 900, { boom: 38 }); e.st = 0.25; snd.boom(0.15); } }
  else if (e.k === 'mech') { if (adx > 150) mv = Math.sign(dx) * 26; if (e.cd <= 0 && onScreen) { e.cd = 2 / espd(); if (Math.random() < 0.5) { e.burst = 6; e.bt = 0; } else { for (const s of [-0.3, 0.3]) eshot(ecx, e.y + 4, -Math.PI / 2 + s + (e.face > 0 ? 0.4 : -0.4), 140, { k: 'rocket', home: 1.5, r: 5, c: '#ff6a3d', boom: 30, life: 4 }); snd.dash(); } } if (e.burst > 0 && (e.bt -= dt) <= 0) { e.burst--; e.bt = 0.1; eshot(ecx + e.face * 16, e.y + 16, (e.face > 0 ? 0 : Math.PI) + rand(-0.08, 0.08), 210); snd.shot(0.6); } }
  e.st = Math.max(0, e.st - (e.k === 'sniper' ? 0 : dt));
  // đi bộ: không bước xuống vực
  if (mv && e.onG) { const fx2 = Math.floor((ecx + Math.sign(mv) * (e.w / 2 + 4)) / TS), fy = Math.floor((e.y + e.h + 4) / TS); if (!solid(fx2, fy) && !oneway(fx2, fy) && e.k !== 'runner') mv = 0; }
  e.vx = mv; e.vy = Math.min(e.vy + 1000 * dt, 600);
  const b = { x: e.x, y: e.y, w: e.w, h: e.h }; moveBox(b, e.vx * dt, 0, TS, solid, oneway); moveBox(b, 0, e.vy * dt, TS, solid, oneway); e.x = b.x; e.y = b.y; e.onG = b.hitD; if (b.hitD) e.vy = 0;
  if (mv) e.walk = (e.walk || 0) + Math.abs(mv) * dt * 0.1;
  if (e.y > LVH + 40) e.dead = true;
  // va chạm thân
  for (const Q of L.pl) if (Q.alive && Q.x < e.x + e.w && Q.x + Q.w > e.x && Q.y < e.y + e.h && Q.y + Q.h > e.y) { hurt(Q); if (e.k === 'runner') killEnemy(e, Q.i); }
}
function killEnemy(e, by, gren) {
  if (e.dead) return; e.dead = true; L.kills++; L.score += e.sc;
  F.burst(e.x + e.w / 2, e.y + e.h / 2, ['#ffd36a', '#ff8a3d', '#fff', '#666'], e.k === 'mech' ? 40 : 18, e.k === 'mech' ? 260 : 180, { g: 300 });
  F.smoke(e.x + e.w / 2, e.y + e.h / 2, 'rgba(60,60,70,.5)', e.k === 'mech' ? 10 : 4, 50, 10); F.text(e.x + e.w / 2, e.y - 8, '+' + e.sc, '#ffde59', 11);
  if (['turret', 'mech', 'drone', 'mortar'].includes(e.k)) { snd.boom(e.k === 'mech' ? 1 : 0.4); F.shake(e.k === 'mech' ? 6 : 2, 0.2); } else snd.hit();
  if (gren) { D.gkills = (D.gkills || 0) + 1; if (D.gkills >= 50) Hub.unlock('gren50'); }
  const r = Math.random(); if (e.k === 'mech' || r < 0.07) dropItem(e.x + e.w / 2, e.y, e.k === 'mech' ? 'W' : pick(['hp', 'gr', 'medal']));
}

// ---------- đạn & va chạm ----------
function bossApi() {
  const P = () => { let best = null; for (const Q of L.pl) if (Q.alive && (!best || Math.random() < 0.002)) best = Q; return best || L.pl[0]; };
  return {
    tgt() { const Q = L.bossT0 && L.bossT0.alive ? L.bossT0 : (L.bossT0 = P()); return { cx: Q.x + 7, cy: Q.y + Q.h / 2, x: Q.x, y: Q.y }; },
    shot: (x, y, a, sp, o) => eshot(x, y, a, sp, o), lob: (x, y, tx, ty, Tm, o) => lob(x, y, tx, ty, Tm, o),
    hazard: (h) => L.haz.push(Object.assign({ tw: h.warn }, h)), spawn: (k, x, y) => { if (L.en.length < 10) spawnEnemy(k, x, y, true); }, F, snd,
    gy: BASE * TS, ax0: L.lv.arena * TS, ax1: (L.lv.arena + 25) * TS, get t() { return L.t; }
  };
}
let BA = null;
function explode(x, y, r, dmg, owner) {
  F.burst(x, y, ['#fff', '#ffd36a', '#ff8a3d', '#ff4f4f'], 22, r * 4, { g: 200 }); F.ring(x, y, '#ffd36a', r * 1.2, 0.3, 4); F.smoke(x, y, 'rgba(70,64,70,.55)', 6, 60, 12); F.shake(4, 0.2); snd.boom(0.5);
  if (owner == null) { for (const P of L.pl) if (P.alive && Math.hypot(P.x + 7 - x, P.y + P.h / 2 - y) < r * 0.8) hurt(P); return; }
  for (const e of L.en) if (!e.dead && Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < r + e.w / 2) damageEnemy(e, dmg, owner, owner === 'g');
  if (L.boss && !L.boss.armor && Math.hypot(L.boss.x + L.boss.w / 2 - x, L.boss.y + L.boss.h / 2 - y) < r + Math.max(L.boss.w, L.boss.h) / 2) damageBoss(dmg * 0.8);
  for (const [k, c] of L.crates) { const tx = k % L.W, ty = Math.floor(k / L.W); if (Math.hypot((tx + 0.5) * TS - x, (ty + 0.5) * TS - y) < r + 12) hitCrate(k, 5); }
  for (const c of L.caps) if (!c.dead && Math.hypot(c.x - x, c.y - y) < r + 10) openCap(c);
}
function damageEnemy(e, dmg, owner, gren) { e.hp -= dmg; e.hf = 0.07; if (e.hp <= 0) killEnemy(e, owner, gren); }
function damageBoss(dmg) {
  const b = L.boss; if (!b || b.dead || b.armor) return;
  b.hp -= dmg; b.hf = 0.06; L.score += Math.round(dmg * 10);
  if (b.hp <= 0) { b.dead = true; b.dieT = 2.4; L.score += 5000 + L.m * 1000; music.stop(); snd.boom(1.5); F.shake(12, 0.8); F.flash('#fff', 0.3); L.eb.length = 0; L.haz.length = 0; for (const e of L.en) killEnemy(e); }
}
function hitCrate(k, dmg) {
  const c = L.crates.get(k); if (!c) return; c.hp -= dmg; c.hf = 0.06;
  if (c.hp <= 0) { L.crates.delete(k); NE(['cr', k]); const tx = k % L.W, ty = Math.floor(k / L.W); L.g[k] = EMPTY; dirtyTile(tx); F.burst((tx + 0.5) * TS, (ty + 0.5) * TS, ['#a87a4a', '#7a5634', '#d9a86a'], 14, 160, { kind: 'sq', r: 3 }); snd.hit(); if (c.gift) dropItem((tx + 0.5) * TS, ty * TS, 'W'); else if (Math.random() < 0.5) dropItem((tx + 0.5) * TS, ty * TS, pick(['gr', 'hp', 'medal'])); }
}
function openCap(c) { c.dead = true; F.burst(c.x, c.y, ['#fff', '#ffd36a', '#7fd6ff'], 16, 160); snd.power(); dropItem(c.x, c.y, 'W'); }
function updateBullets(dt) {
  for (const b of L.bul) {
    b.life -= dt;
    if (b.home) { let best = null, bd = 260; for (const e of L.en) { if (e.dead) continue; const d = Math.hypot(e.x + e.w / 2 - b.x, e.y + e.h / 2 - b.y); if (d < bd) { bd = d; best = [e.x + e.w / 2, e.y + e.h / 2]; } } if (L.boss && !L.boss.armor && !best) best = [L.boss.x + L.boss.w / 2, L.boss.y + L.boss.h / 2]; if (best) { const a = Math.atan2(b.vy, b.vx), ta = Math.atan2(best[1] - b.y, best[0] - b.x); let d = ta - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const na = a + clamp(d, -dt * 5, dt * 5), sp = Math.hypot(b.vx, b.vy) * (1 + dt * 0.8); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } if (Math.random() < 0.6) F.add({ x: b.x, y: b.y, kind: 'smoke', c: 'rgba(200,200,200,.4)', r: 3, life: 0.35 }); }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.k === 'F') { b.vx *= 1 - dt * 2.5; b.vy = b.vy * (1 - dt * 2.5) - 60 * dt; }
    const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
    if (at(tx, ty) === CRATE) { hitCrate(ty * L.W + tx, b.dmg); b.life = 0; F.burst(b.x, b.y, '#d9a86a', 3, 80, { life: 0.2 }); continue; }
    if (solid(tx, ty) && ty >= 0) { b.life = 0; if (WPN[b.k].boom) explode(b.x, b.y, WPN[b.k].boom, b.dmg, b.o); else F.burst(b.x, b.y, b.c, 3, 80, { life: 0.2, g: 0 }); continue; }
    if (b.x < L.cam - 30 || b.x > L.cam + S.W + 30 || b.y < -40 || b.y > LVH + 20) { b.life = 0; continue; }
    for (const e of L.en) {
      if (e.dead || b.life <= 0 || (b.hit && b.hit.has(e))) continue;
      if (b.x > e.x - 2 && b.x < e.x + e.w + 2 && b.y > e.y - 2 && b.y < e.y + e.h + 2) {
        if (e.k === 'shield' && Math.sign(b.vx) === -e.face && !b.pierce && !WPN[b.k].boom && Math.abs(b.y - (e.y + e.h / 2)) < 12) { b.life = 0; F.burst(b.x, b.y, ['#fff', '#7fd6ff'], 4, 120, { kind: 'spark', g: 0, life: 0.2 }); snd.tone(1800, 0.04, { type: 'square', vol: 0.03 }); break; }
        if (WPN[b.k].boom) { explode(b.x, b.y, WPN[b.k].boom, b.dmg, b.o); b.life = 0; break; }
        damageEnemy(e, b.dmg, b.o); F.burst(b.x, b.y, ['#fff', b.c], 3, 90, { life: 0.18, g: 0 });
        if (b.hit) b.hit.add(e); else if (!b.pierce) { b.life = 0; break; }
      }
    }
    for (const c of L.caps) if (!c.dead && b.life > 0 && Math.hypot(c.x - b.x, c.y - b.y) < 14) { openCap(c); if (!b.pierce) b.life = 0; }
    const B = L.boss;
    if (B && !B.dead && b.life > 0 && b.x > B.x && b.x < B.x + B.w && b.y > B.y && b.y < B.y + B.h) {
      if (B.armor) { if (B.def.wall || B.y < LVH) { b.life = 0; F.burst(b.x, b.y, ['#fff', '#aab'], 3, 100, { kind: 'spark', g: 0, life: 0.15 }); } }
      else { if (WPN[b.k].boom) explode(b.x, b.y, WPN[b.k].boom, b.dmg, b.o); else { damageBoss(b.dmg); F.burst(b.x, b.y, ['#fff', b.c], 3, 90, { life: 0.18, g: 0 }); } if (!b.hit) b.life = 0; else if (!b.hit.has(B)) { b.hit.add(B); } }
    }
  }
  L.bul = L.bul.filter((b) => b.life > 0);
  for (const b of L.eb) {
    b.t += dt; b.life -= dt;
    if (b.home) { const P = pnear(b) || L.pl[0]; const a = Math.atan2(b.vy, b.vx), ta = Math.atan2(P.y + 13 - b.y, P.x + 7 - b.x); let d = ta - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const na = a + clamp(d, -dt * b.home, dt * b.home), sp = Math.min(240, Math.hypot(b.vx, b.vy) + dt * 80); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; if (Math.random() < 0.5) F.add({ x: b.x, y: b.y, kind: 'smoke', c: 'rgba(200,190,190,.4)', r: 3, life: 0.4 }); }
    b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.ground) { b.y = BASE * TS - b.r; if (Math.random() < 0.5) F.add({ x: b.x, y: b.y + 4, vx: rand(-20, 20), vy: -rand(40, 90), g: 300, c: b.c, r: 2, life: 0.3 }); }
    const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
    if (!b.ground && (solid(tx, ty) || (b.vy > 0 && oneway(tx, ty) && b.k !== 'b'))) { b.life = 0; if (b.boom) explode(b.x, b.y, b.boom, 0, null); else F.burst(b.x, b.y, b.c, 3, 60, { life: 0.2, g: 0 }); continue; }
    if (b.x < L.cam - 60 || b.x > L.cam + S.W + 60 || b.y > LVH + 20 || b.y < -200) { b.life = 0; continue; }
    for (const P of L.pl) {
      if (!P.alive) continue;
      if (b.x + b.r > P.x + 2 && b.x - b.r < P.x + P.w - 2 && b.y + b.r > P.y + 2 && b.y - b.r < P.y + P.h) { b.life = 0; if (b.boom) explode(b.x, b.y, b.boom, 0, null); else hurt(P); break; }
    }
  }
  L.eb = L.eb.filter((b) => b.life > 0);
  // lựu đạn
  for (const g of L.gren) {
    g.t += dt; g.vy += 800 * dt; const ob = { x: g.x - 4, y: g.y - 4, w: 8, h: 8 }; moveBox(ob, g.vx * dt, 0, TS, solid, null); if (ob.hitL || ob.hitR) g.vx *= -0.5; moveBox(ob, 0, g.vy * dt, TS, solid, oneway); if (ob.hitD) { g.vy *= -0.45; g.vx *= 0.7; g.b++; if (g.b < 3) snd.tone(300, 0.04, { vol: 0.05 }); } g.x = ob.x + 4; g.y = ob.y + 4;
    const touch = L.en.some((e) => !e.dead && g.x > e.x && g.x < e.x + e.w && g.y > e.y && g.y < e.y + e.h) || (L.boss && !L.boss.armor && g.x > L.boss.x && g.x < L.boss.x + L.boss.w && g.y > L.boss.y && g.y < L.boss.y + L.boss.h);
    if (g.t > 1.2 || touch || g.y > LVH) { g.dead = true; explode(g.x, g.y, 62, 9 * (1 + ul('dmg') * 0.12), 'g'); }
  }
  L.gren = L.gren.filter((g) => !g.dead);
  // vùng nguy hiểm của trùm
  for (const h of L.haz) { if (h.tw > 0) { h.tw -= dt; if (h.tw <= 0) { if (h.k === 'beam') snd.tone(200, 0.4, { type: 'sawtooth', vol: 0.1, slide: 120 }); else snd.boom(0.4); } continue; } h.t -= dt; for (const P of L.pl) if (P.alive && P.x < h.x + h.w && P.x + P.w > h.x && P.y < h.y + h.h && P.y + P.h > h.y) hurt(P); }
  L.haz = L.haz.filter((h) => h.tw > 0 || h.t > 0);
}

// ---------- vòng lặp ----------
function update(dt) {
  tAll += dt; F.update(dt);
  if (mode !== 'play' || !L) { K.end(); padSolo.end(); padCoop.end(); return; }
  if (L.net && NET.frozen) { K.end(); padSolo.end(); padCoop.end(); return; }
  if (L.msg) { L.msg.t -= dt; if (L.msg.t <= 0) L.msg = null; }
  if (L.net && !NET.host) { guestUpdate(dt); return; }
  if (L.net) { fwdOn = true; snapT -= dt; if (snapT <= 0) { snapT = 1 / 15; sendSnap(); } }
  try { hostUpdate(dt); } finally { fwdOn = false; }
}
function hostUpdate(dt) {
  if (L.state !== 'play') { L.stT -= dt; if (L.stT <= 0) { if (L.net) netEnd(L.state === 'win'); else if (L.state === 'over') showOver(); else showWin(); } K.end(); padSolo.end(); padCoop.end(); return; }
  L.t += dt;
  if (L.net) remotePos(L.pl[1 - NET.me], dt);
  for (const P of L.pl) { if (L.net && P.i !== NET.me) remotePlayer(P, dt); else updatePlayer(P, dt); }
  // xuất hiện kẻ địch / con tin / bình vũ khí khi camera tới gần
  for (const e of L.lv.ents) {
    if (L.spawned.has(e) || e.x * TS > L.cam + S.W + 50) continue; L.spawned.add(e);
    if (e.t === 'e') spawnEnemy(e.k, (e.x + 0.5) * TS, (e.y + 1) * TS);
    else if (e.t === 'pow') L.pows.push({ x: (e.x + 0.5) * TS, y: (e.y + 1) * TS, free: false, t: 0 });
    else if (e.t === 'pickup') L.caps.push({ x: L.cam + S.W + 20, y: (e.y + 0.5) * TS, by: (e.y + 0.5) * TS, t: 0 });
  }
  for (const e of L.en) if (!e.dead) updateEnemy(e, dt);
  L.en = L.en.filter((e) => !e.dead && e.x > L.cam - 160);
  for (const c of L.caps) { c.t += dt; c.x -= 55 * dt; c.y = c.by + Math.sin(c.t * 3) * 22; if (c.x < L.cam - 30) c.dead = true; }
  L.caps = L.caps.filter((c) => !c.dead);
  for (const it of L.items) { it.t += dt; it.vy = Math.min(it.vy + 700 * dt, 400); const ny = it.y + it.vy * dt; if (solid(Math.floor(it.x / TS), Math.floor((ny + 8) / TS)) || oneway(Math.floor(it.x / TS), Math.floor((ny + 8) / TS)) && it.vy > 0) { it.vy = 0; it.y = Math.floor((ny + 8) / TS) * TS - 8; } else it.y = ny; if (it.t > 14 || it.y > LVH + 20 || it.x < L.cam - 30) it.got = true; }
  L.items = L.items.filter((it) => !it.got);
  for (const w of L.pows) if (w.free) { w.t += dt; w.x -= 60 * dt * (w.t > 0.8 ? 1 : 0); }
  L.pows = L.pows.filter((w) => !w.free || w.t < 4);
  updateBullets(dt);
  // camera: chỉ tiến về phía trước
  const alive = L.pl.filter((P) => P.alive); const ax = alive.length ? alive.reduce((s, P) => s + P.x, 0) / alive.length : L.cam + S.W * 0.4;
  const lead = L.coop ? alive.reduce((m, P) => Math.min(m, P.x), 1e9) : ax;
  const arenaX = L.lv.arena * TS, arenaW = 25 * TS;
  if (!L.lock) {
    const target = L.coop ? Math.min(ax - S.W * 0.45, lead - 30) : ax - S.W * 0.4;
    L.cam = Math.max(L.cam, lerp(L.cam, target, 1 - Math.exp(-dt * 5)));
    L.cam = Math.min(L.cam, L.W * TS - S.W);
    if (alive.some((P) => P.x > arenaX + 40)) { L.lock = true; L.intro = 2.2; music.stop(); snd.tone(220, 0.5, { type: 'sawtooth', vol: 0.12 }); snd.tone(220, 0.5, { type: 'sawtooth', vol: 0.12, delay: 0.6 }); }
  } else {
    const maxC = L.W * TS - S.W, minC = Math.min(arenaX, maxC);
    L.cam = lerp(L.cam, clamp(ax - S.W / 2, minC, maxC), 1 - Math.exp(-dt * 3));
    if (L.intro > 0) { L.intro -= dt; if (L.intro <= 0) startBoss(); }
  }
  // camera dọc (điện thoại ngang: khung thấp hơn chiều cao màn → bám theo người chơi)
  { const ay = alive.length ? alive.reduce((s, P) => s + P.y, 0) / alive.length : LVH / 2, tY = clamp(ay - S.H * 0.55, 0, Math.max(0, LVH - S.H)); L.camY = L.camY == null ? tY : lerp(L.camY, tY, 1 - Math.exp(-dt * 4)); }
  if (L.boss) updateBoss(dt);
  K.end(); padSolo.end(); padCoop.end();
}
function startBoss() {
  const def = BOSSES[L.m]; BA = bossApi();
  const hk = (L.coop ? 1.5 : 1) * (L.hard ? 1.35 : 1);
  const b = { def, hp: def.hp * hk * 1.4, max: def.hp * hk * 1.4, w: def.w, h: def.h, x: 0, y: 0, hf: 0, armor: false };
  def.init(b, BA); L.boss = b; L.bossT0 = null;
  music.play({ id: 'boss' + L.m, bpm: 160, root: 82.4, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], seed: 900 + L.m, lead: 'sawtooth', beat: 'k.k.s.k.k.k.s.ks', bass: 'xxx.xxx.xxx.xoxo', intensity: 1 });
}
function updateBoss(dt) {
  const b = L.boss; b.hf = Math.max(0, b.hf - dt);
  if (b.dead) { b.dieT -= dt; if (Math.random() < dt * 14) { const x = b.x + rand(0, b.w), y = b.y + rand(0, b.h); F.burst(x, y, ['#fff', '#ffd36a', '#ff8a3d'], 12, 200); F.ring(x, y, '#ffd36a', 40, 0.3, 3); snd.boom(0.4); } if (b.dieT <= 0) { L.boss = null; L.state = 'win'; L.stT = 1.2; snd.win(); } return; }
  if (L.bossT0 && !L.bossT0.alive) L.bossT0 = null;
  if (Math.random() < dt * 0.3) L.bossT0 = null;
  b.def.update(b, dt, BA);
  if (!b.armor && !b.def.wall) for (const P of L.pl) if (P.alive && P.x < b.x + b.w - 6 && P.x + P.w > b.x + 6 && P.y < b.y + b.h - 4 && P.y + P.h > b.y + 6 && b.y < LVH) hurt(P);
}

// ---------- vẽ ----------
function render() {
  if (L && L.net && !NET.host && L.gcam != null) { const c0 = L.cam; L.cam = L.gcam; try { renderInner(); } finally { L.cam = c0; } return; }
  renderInner();
}
function renderInner() {
  S.begin();
  const W = S.W, H = S.H;
  if (!L) { drawMenuBg(); return; }
  const th = L.th, oy = H >= LVH ? H - LVH : -Math.min(L.camY || 0, LVH - H);
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  glow(ctx, W * 0.75, oy + 70, 90, th.sun, 0.55); ctx.fillStyle = th.sun; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(W * 0.75, oy + 70, 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  const [shx, shy] = F.offset();
  // thị sai
  for (const [lay, k] of [[bgL.far, 0.15], [bgL.mid, 0.4]]) { const off = -((L.cam * k) % 960); for (let x = off; x < W; x += 960) ctx.drawImage(lay, x, oy, 960, LVH); }
  ctx.save(); ctx.translate(Math.round((-L.cam + shx) * S.k * S.dpr) / (S.k * S.dpr), Math.round((oy + shy) * S.k * S.dpr) / (S.k * S.dpr));
  // ô
  const c0 = Math.floor(L.cam / (16 * TS)), c1 = Math.floor((L.cam + W) / (16 * TS));
  for (let c = c0; c <= c1; c++) ctx.drawImage(chunk(c), c * 16 * TS, 0, 16 * TS, LVH);
  // thùng gỗ
  for (const [k, c] of L.crates) { const tx = k % L.W, ty = Math.floor(k / L.W), X = tx * TS, Y = ty * TS; if (X > L.cam + W || X + TS < L.cam) continue; ctx.fillStyle = c.hf > 0 ? '#fff' : c.gift ? '#c8a050' : '#a87a4a'; ctx.fillRect(X + 1, Y + 1, TS - 2, TS - 2); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.strokeRect(X + 2, Y + 2, TS - 4, TS - 4); ctx.beginPath(); ctx.moveTo(X + 3, Y + 3); ctx.lineTo(X + TS - 3, Y + TS - 3); ctx.stroke(); if (c.gift) txt(ctx, '★', X + TS / 2, Y + TS / 2 + 1, { size: 11, color: '#fff3b0' }); }
  // cờ hồi sinh
  for (const f of L.flags) { ctx.fillStyle = '#ddd'; ctx.fillRect(f.x - 1, f.y - 44, 3, 44); ctx.fillStyle = f.on ? '#3ddc97' : '#ff5a5a'; ctx.beginPath(); const wv = Math.sin(tAll * 6) * 3; ctx.moveTo(f.x + 2, f.y - 44); ctx.lineTo(f.x + 24, f.y - 38 + wv); ctx.lineTo(f.x + 2, f.y - 30); ctx.fill(); }
  // con tin
  for (const w of L.pows) drawPow(w);
  for (const it of L.items) drawItem(it);
  for (const c of L.caps) drawCap(c);
  // vùng nguy hiểm (cảnh báo)
  for (const h of L.haz) drawHaz(h);
  if (L.boss) { ctx.save(); if (L.boss.hf > 0) ctx.filter = 'brightness(2.2)'; L.boss.def.draw(ctx, L.boss, tAll); ctx.restore(); }
  for (const e of L.en) drawEnemy(e);
  for (const P of L.pl) drawPlayer(P);
  for (const g of L.gren) { ctx.fillStyle = '#3c4a2a'; ctx.beginPath(); ctx.arc(g.x, g.y, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = Math.floor(g.t * 10) % 2 ? '#ff4f4f' : '#ffd36a'; ctx.fillRect(g.x - 1, g.y - 6, 2, 2); }
  // đạn người chơi
  ctx.globalCompositeOperation = 'lighter';
  for (const b of L.bul) {
    if (b.k === 'L') { ctx.strokeStyle = b.c; ctx.lineWidth = 4; ctx.lineCap = 'round'; const n = Math.hypot(b.vx, b.vy); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / n * 44, b.y - b.vy / n * 44); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
    else if (b.k === 'F') { const k = 1 - b.life / 0.32; glow(ctx, b.x, b.y, (b.r || 6) * (1 + k * 1.5), k < 0.5 ? 'rgba(255,220,120,.9)' : 'rgba(255,90,40,.6)'); }
    else if (b.k === 'R') { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.fillStyle = '#ddd'; ctx.fillRect(-7, -2.5, 10, 5); ctx.fillStyle = '#ff5a5a'; ctx.fillRect(3, -2.5, 4, 5); glow(ctx, -9, 0, 8, 'rgba(255,180,80,.9)'); ctx.restore(); }
    else { const n = Math.hypot(b.vx, b.vy); ctx.strokeStyle = b.c; ctx.lineWidth = b.k === 'S' ? 3.5 : 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / n * 12, b.y - b.vy / n * 12); ctx.stroke(); }
  }
  ctx.globalCompositeOperation = 'source-over';
  // đạn địch
  for (const b of L.eb) {
    if (b.k === 'rocket') { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.fillStyle = '#555'; ctx.fillRect(-7, -3, 12, 6); ctx.fillStyle = b.c; ctx.fillRect(4, -3, 4, 6); glow(ctx, -9, 0, 9, 'rgba(255,140,60,.9)'); ctx.restore(); }
    else if (b.k === 'bomb' || b.k === 'shell' || b.k === 'rock') { ctx.fillStyle = b.k === 'rock' ? b.c : '#333'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); if (b.k !== 'rock') { ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.4, 0, TAU); ctx.fill(); } }
    else if (b.k === 'wave') { glow(ctx, b.x, b.y, 18, 'rgba(255,200,120,.6)'); ctx.fillStyle = b.c; ctx.beginPath(); ctx.moveTo(b.x - 10, b.y + b.r); ctx.lineTo(b.x, b.y - 14); ctx.lineTo(b.x + 10, b.y + b.r); ctx.fill(); }
    else { glow(ctx, b.x, b.y, b.r * 3, 'rgba(255,90,80,.5)'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = b.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke(); }
  }
  F.draw(ctx);
  ctx.restore();
  drawWeather(W, H);
  drawHud(W, H);
  F.drawFlash(ctx, W, H);
}
function drawWeather(W, H) {
  const k = L.th.wx; if (!k) return;
  const n = k === 'rain' ? 70 : 40;
  for (let i = 0; i < n; i++) {
    const s = i * 97.13, sp = k === 'rain' ? 520 : k === 'snow' ? 40 : k === 'dust' ? 120 : 30;
    if (k === 'rain') { const x = ((s * 7 + tAll * 140 - L.cam * 0.9) % (W + 40) + W + 40) % (W + 40) - 20, y = (s * 3 + tAll * sp) % (H + 20) - 10; ctx.strokeStyle = 'rgba(200,230,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); ctx.stroke(); }
    else { const x = ((s * 5 - L.cam * 1.1 + Math.sin(tAll + i) * 20 + (k === 'dust' ? -tAll * sp : 0)) % (W + 20) + W + 20) % (W + 20) - 10, y = ((s * 2 + tAll * (k === 'ember' || k === 'spore' ? -sp : sp)) % (H + 20) + H + 20) % (H + 20) - 10; ctx.fillStyle = k === 'snow' ? 'rgba(255,255,255,.8)' : k === 'dust' ? 'rgba(255,220,160,.35)' : k === 'spore' ? 'rgba(255,120,230,.5)' : 'rgba(255,160,80,.7)'; ctx.beginPath(); ctx.arc(x, y, k === 'snow' ? 2 : 1.4, 0, TAU); ctx.fill(); }
  }
}
function drawSoldier(g, x, y, o) {
  // x,y = chân giữa; o: { face, aim, run, crouch, col, band, skin, gun, flash, air }
  const f = o.face, cr = o.crouch;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0, 9, 2.5, 0, 0, TAU); g.fill();
  const leg = o.air ? 0.6 : Math.sin(o.run * 2.2), legY = cr ? -6 : -11;
  g.strokeStyle = o.pants || '#3a4a5c'; g.lineWidth = 4.5; g.lineCap = 'round';
  if (cr) { g.beginPath(); g.moveTo(-2, legY); g.lineTo(-6 * f + 2, -3); g.lineTo(-2, -1); g.moveTo(2, legY); g.lineTo(6 * f, -4); g.lineTo(6 * f + 2 * f, -1); g.stroke(); }
  else { g.beginPath(); g.moveTo(-1, legY); g.lineTo(-1 + leg * 5, -1); g.moveTo(1, legY); g.lineTo(1 - leg * 5, -1); g.stroke(); g.fillStyle = '#222'; g.fillRect(-1 + leg * 5 - 3, -3, 6, 3); g.fillRect(1 - leg * 5 - 3, -3, 6, 3); }
  const ty = cr ? -6 : -11;
  // thân
  g.fillStyle = o.col; rr(g, -5, ty - 12, 10, 13, 3); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-5, ty - 3, 10, 2.5);
  g.fillStyle = shade(o.col, -0.3); g.fillRect(-1 * f - 1, ty - 12, 2, 11);
  // đầu
  g.fillStyle = o.skin || '#f0c49a'; g.beginPath(); g.arc(f * 0.5, ty - 17, 5, 0, TAU); g.fill();
  g.fillStyle = o.hair || '#2a1f18'; g.beginPath(); g.arc(f * 0.5, ty - 18.5, 5.2, Math.PI * 1.05, Math.PI * 1.95); g.fill();
  if (o.band) { g.fillStyle = o.band; g.fillRect(-5, ty - 20, 11, 2.6); g.beginPath(); g.moveTo(-f * 5, ty - 19); g.lineTo(-f * 11, ty - 17 + Math.sin(o.run * 3) * 2); g.lineTo(-f * 10, ty - 15 + Math.sin(o.run * 3) * 2); g.closePath(); g.fill(); }
  if (o.helmet) { g.fillStyle = o.helmet; g.beginPath(); g.arc(f * 0.5, ty - 18, 6, Math.PI, 0); g.fill(); g.fillRect(-6 + f * 0.5, ty - 18.5, 12, 2); }
  g.fillStyle = '#1a1a1a'; g.fillRect(f * 2.5, ty - 18, 1.6, 2);
  // tay + súng theo hướng ngắm
  g.save(); g.translate(0, ty - 8); g.rotate(o.aim); if (Math.cos(o.aim) < -0.01) g.scale(1, -1);
  g.fillStyle = o.skin || '#f0c49a'; g.fillRect(0, -1.5, 8, 3);
  g.fillStyle = o.gun || '#2b2b33'; g.fillRect(4, -3, 13, 4.5); g.fillRect(6, 1, 3, 4); g.fillStyle = '#555'; g.fillRect(14, -2.5, 4, 2);
  if (o.flash > 0) { glow(g, 21, -1, 12, 'rgba(255,230,140,.95)'); g.fillStyle = '#fff6c0'; g.beginPath(); g.moveTo(18, -1); g.lineTo(26, -5); g.lineTo(24, -1); g.lineTo(26, 3); g.fill(); }
  g.restore();
  g.restore();
}
function drawPlayer(P) {
  if (!P.alive) return;
  if (P.inv > 0 && Math.floor(tAll * 16) % 2) return;
  drawSoldier(ctx, P.x + 7, P.y + P.h, { face: P.face, aim: P.aim, run: P.run, crouch: P.crouch, col: P.i ? '#2f6fb8' : '#c8392f', band: P.i ? '#4fa8ff' : '#ff4f4f', pants: '#3b4a33', gun: P.wpn === 'P' ? '#2b2b33' : shade(WPN[P.wpn].c, -0.4), flash: P.flash, air: !P.onG, hair: P.i ? '#e8c060' : '#2a1f18' });
  if (L.coop) txt(ctx, L.net ? NET.name(P.i) : 'P' + (P.i + 1), P.x + 7, P.y - 14, { size: 8, color: P.col, stroke: 'rgba(0,0,0,.6)', sw: 2 });
}
function drawEnemy(e) {
  ctx.save(); if (e.hf > 0) ctx.filter = 'brightness(2.5)';
  const cx = e.x + e.w / 2, by = e.y + e.h, th = L.th;
  const uni = ['#6b5a3a', '#a8895a', '#e8eef5', '#5a5a64', '#4a4048', '#5a6478', '#3a4a50', '#4a2a5a'][L.m];
  if (e.k === 'grunt' || e.k === 'runner' || e.k === 'sniper') {
    const P = pnear(e), aim = e.k === 'sniper' && e.la != null ? e.la : P && e.k === 'grunt' && P.y + P.h / 2 < e.y - 40 ? Math.atan2(-1, e.face) : e.face > 0 ? 0 : Math.PI;
    drawSoldier(ctx, cx, by, { face: e.face, aim: e.k === 'runner' ? (e.face > 0 ? 0.6 : Math.PI - 0.6) : aim, run: e.walk || 0, col: e.k === 'runner' ? shade(uni, 0.15) : uni, helmet: e.k === 'grunt' ? shade(uni, -0.25) : null, band: e.k === 'runner' ? '#222' : null, skin: '#d9a77a', pants: shade(uni, -0.35), gun: e.k === 'runner' ? '#999' : '#1a1a1a', flash: e.st > 0 && e.k === 'grunt' ? 0.1 : 0, hair: '#111', air: !e.onG });
    if (e.k === 'sniper' && e.st > 0 && e.la != null) { ctx.strokeStyle = `rgba(255,40,60,${e.st < 0.35 ? 0.9 : 0.45})`; ctx.lineWidth = e.st < 0.35 ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(cx, e.y + 9); ctx.lineTo(cx + Math.cos(e.la) * 900, e.y + 9 + Math.sin(e.la) * 900); ctx.stroke(); }
  } else if (e.k === 'shield') {
    drawSoldier(ctx, cx, by, { face: e.face, aim: e.face > 0 ? 0 : Math.PI, run: e.walk || 0, col: '#3b4550', helmet: '#2b333c', skin: '#d9a77a', pants: '#2b333c' });
    ctx.fillStyle = '#7f93ad'; rr(ctx, cx + e.face * 7 - 3, e.y - 2, 6, e.h - 2, 2); ctx.fill(); ctx.fillStyle = 'rgba(159,230,255,.7)'; ctx.fillRect(cx + e.face * 7 - 1, e.y + 4, 2, 8);
  } else if (e.k === 'turret') {
    ctx.fillStyle = '#4a4f5c'; rr(ctx, e.x, e.y + 6, e.w, e.h - 6, 3); ctx.fill(); ctx.fillStyle = '#6b7182'; ctx.beginPath(); ctx.arc(cx, e.y + 6, 9, Math.PI, 0); ctx.fill();
    ctx.save(); ctx.translate(cx, e.y + 4); ctx.rotate(e.a == null ? Math.PI : e.a); ctx.fillStyle = '#2b2e38'; ctx.fillRect(2, -2.5, 15, 5); ctx.restore();
    ctx.fillStyle = e.burst > 0 ? '#ff4f4f' : '#ffde59'; ctx.beginPath(); ctx.arc(cx, e.y + 5, 2.5, 0, TAU); ctx.fill();
  } else if (e.k === 'drone') {
    ctx.fillStyle = '#3c4250'; rr(ctx, e.x, e.y + 3, e.w, e.h - 3, 4); ctx.fill(); ctx.fillStyle = '#ff4f4f'; ctx.beginPath(); ctx.arc(cx, e.y + 8, 2.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(200,210,230,.7)'; ctx.lineWidth = 2; const r = Math.cos(tAll * 40) * 9; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 9 - r, e.y + 1); ctx.lineTo(cx + s * 9 + r, e.y + 1); ctx.stroke(); }
  } else if (e.k === 'mortar') {
    ctx.fillStyle = '#4a503c'; rr(ctx, e.x, e.y + 8, e.w, e.h - 8, 3); ctx.fill(); ctx.save(); ctx.translate(cx, e.y + 10); ctx.rotate(e.face > 0 ? -0.9 : -Math.PI + 0.9); ctx.fillStyle = '#2b2e28'; ctx.fillRect(0, -4, 16 - (e.st > 0 ? 3 : 0), 8); ctx.restore();
    ctx.fillStyle = '#6a7050'; ctx.fillRect(e.x + 2, e.y + e.h - 4, e.w - 4, 4);
  } else if (e.k === 'mech') {
    const s = Math.sin((e.walk || 0) * 1.4) * 3;
    ctx.fillStyle = '#3c4250'; ctx.fillRect(cx - 10 + s, e.y + 22, 6, 14); ctx.fillRect(cx + 4 - s, e.y + 22, 6, 14); ctx.fillStyle = '#2b2f3a'; ctx.fillRect(cx - 13 + s, by - 3, 11, 3); ctx.fillRect(cx + 2 - s, by - 3, 11, 3);
    ctx.fillStyle = '#6b7385'; rr(ctx, e.x, e.y, e.w, 24, 5); ctx.fill(); ctx.fillStyle = '#ffde59'; ctx.fillRect(cx + e.face * 6 - 4, e.y + 6, 8, 4);
    ctx.fillStyle = '#2b2e38'; ctx.fillRect(e.face > 0 ? e.x + e.w - 2 : e.x - 12, e.y + 14, 14, 5); ctx.fillStyle = '#4a505e'; ctx.fillRect(cx - 8, e.y - 6, 16, 7); ctx.fillStyle = '#ff6a3d'; ctx.fillRect(cx - 6, e.y - 5, 4, 4); ctx.fillRect(cx + 2, e.y - 5, 4, 4);
    bar(ctx, e.x, e.y - 12, e.w, 3, e.hp / e.max, '#ff5a5a');
  }
  ctx.restore();
}
function drawPow(w) {
  const x = w.x, y = w.y;
  if (!w.free) {
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x - 12, y - 30, 3, 30); ctx.fillRect(x + 9, y - 30, 3, 30);
    drawSoldier(ctx, x, y, { face: 1, aim: 1.4, run: 0, crouch: true, col: '#d8cfb0', skin: '#f0c49a', pants: '#8a8070', hair: '#5a3a20', gun: 'rgba(0,0,0,0)' });
    ctx.strokeStyle = '#a07a40'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 10, y - 14); ctx.lineTo(x + 10, y - 10); ctx.stroke();
    txt(ctx, 'HELP!', x, y - 38 + Math.sin(tAll * 4) * 2, { size: 8, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 2 });
  } else drawSoldier(ctx, x, y, { face: -1, aim: w.t < 0.8 ? -Math.PI / 2 : Math.PI, run: w.t * 12, col: '#d8cfb0', skin: '#f0c49a', pants: '#8a8070', hair: '#5a3a20', gun: 'rgba(0,0,0,0)' });
}
function drawItem(it) {
  const x = it.x, y = it.y + Math.sin(tAll * 4 + x) * 1.5; if (it.t > 11 && Math.floor(tAll * 10) % 2) return;
  if (it.k === 'W') { const w = WPN[it.w]; glow(ctx, x, y, 22, w.c + 'aa'); ctx.fillStyle = '#2b2e38'; rr(ctx, x - 10, y - 9, 20, 18, 5); ctx.fill(); ctx.strokeStyle = w.c; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, it.w, x, y + 1, { size: 12, color: w.c }); }
  else if (it.k === 'hp') { glow(ctx, x, y, 16, 'rgba(255,90,110,.6)'); txt(ctx, '❤', x, y, { size: 15, color: '#ff4f6a' }); }
  else if (it.k === 'gr') { ctx.fillStyle = '#3c4a2a'; ctx.beginPath(); ctx.arc(x, y + 1, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd36a'; ctx.fillRect(x - 1.5, y - 8, 3, 4); txt(ctx, '+2', x + 10, y - 6, { size: 8, color: '#fff' }); }
  else { glow(ctx, x, y, 14, 'rgba(255,222,89,.6)'); ctx.fillStyle = '#ffde59'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#c8392f'; ctx.fillRect(x - 3, y - 12, 6, 6); txt(ctx, '★', x, y + 0.5, { size: 7, color: '#a87a20' }); }
}
function drawCap(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.sin(c.t * 3) * 0.2);
  glow(ctx, 0, 0, 20, 'rgba(255,230,140,.4)');
  ctx.fillStyle = '#9aa3b8'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c8392f'; ctx.fillRect(-3, -7, 6, 14);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(-4, -2, 6, 2, 0, Math.PI, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 12, -2); ctx.lineTo(s * 20, -8 + Math.sin(c.t * 20) * 3); ctx.lineTo(s * 16, 0); ctx.fill(); }
  ctx.restore();
}
function drawHaz(h) {
  if (h.tw > 0) { ctx.fillStyle = `rgba(255,50,60,${0.12 + (Math.floor(tAll * 12) % 2) * 0.12})`; ctx.fillRect(h.x, h.y, h.w, h.h); ctx.strokeStyle = 'rgba(255,80,80,.8)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5; ctx.strokeRect(h.x, h.y, h.w, h.h); ctx.setLineDash([]); return; }
  if (h.k === 'beam') { glow(ctx, h.x + h.w / 2, h.y + h.h / 2, Math.max(h.w, h.h) * 0.6, 'rgba(255,60,90,.35)'); ctx.fillStyle = '#ff3355'; ctx.fillRect(h.x, h.y, h.w, h.h); ctx.fillStyle = '#fff'; if (h.w > h.h) ctx.fillRect(h.x, h.y + h.h / 2 - 2, h.w, 4); else ctx.fillRect(h.x + h.w / 2 - 3, h.y, 6, h.h); }
  else if (h.k === 'pillar') { const g = ctx.createLinearGradient(h.x, 0, h.x + h.w, 0); g.addColorStop(0, 'rgba(199,125,255,.2)'); g.addColorStop(0.5, '#ff5ad8'); g.addColorStop(1, 'rgba(199,125,255,.2)'); ctx.fillStyle = g; ctx.fillRect(h.x, h.y, h.w, h.h); }
  else { ctx.fillStyle = 'rgba(255,200,120,.5)'; ctx.fillRect(h.x, h.y, h.w, h.h); }
}
function drawHud(W, H) {
  const sa = Hub.safe || { t: 0, l: 0, r: 0 }, top = 8 + sa.t / S.k, left = 8 + sa.l / S.k;
  L.pl.forEach((P, i) => {
    const bw = 46 + P.maxHp * 12, x = i === 0 ? left : W - left - bw - 44, y = top;
    ctx.fillStyle = 'rgba(10,10,20,.6)'; rr(ctx, x, y, bw, 36, 10); ctx.fill();
    ctx.fillStyle = P.col; rr(ctx, x + 4, y + 4, 28, 28, 7); ctx.fill(); txt(ctx, P.wpn, x + 18, y + 18, { size: 14, color: '#fff' }); if (P.wl > 1) txt(ctx, 'I'.repeat(P.wl), x + 18, y + 30, { size: 7, color: '#ffde59' });
    for (let k = 0; k < P.maxHp; k++) txt(ctx, '❤', x + 42 + k * 12, y + 12, { size: 10, color: k < P.hp && P.alive ? '#ff4f6a' : 'rgba(255,255,255,.2)' });
    txt(ctx, '💣' + P.gr, x + 42, y + 27, { size: 9, align: 'left', color: '#fff' });
    if (!P.alive && P.rsp > 0) txt(ctx, T('Hồi sinh…', 'Respawn…'), x + 80, y + 27, { size: 9, color: '#ffd36a' });
  });
  txt(ctx, fmt(L.score), W / 2, top + 11, { size: 15, color: '#fff', stroke: 'rgba(0,0,0,.5)', sw: 3 });
  txt(ctx, '♥×' + L.lives + '   🎖' + L.freed + '/3', W / 2, top + 28, { size: 9, color: 'rgba(255,255,255,.85)', stroke: 'rgba(0,0,0,.5)', sw: 2 });
  if (L.boss) { const b = L.boss, bw = Math.min(360, W - 140); txt(ctx, T(b.def.n, b.def.e), W / 2, top + 46, { size: 10, color: '#ffd36a', stroke: 'rgba(0,0,0,.6)', sw: 3 }); bar(ctx, W / 2 - bw / 2, top + 54, bw, 7, b.hp / b.max, b.armor ? '#8a93a8' : '#ff4f5a'); }
  if (L.intro > 0) { const a = Math.min(1, L.intro * 2, (2.2 - L.intro) * 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(120,0,10,.55)'; ctx.fillRect(0, H * 0.4 - 28, W, 56); txt(ctx, '⚠ ' + T('CẢNH BÁO', 'WARNING') + ' ⚠', W / 2, H * 0.4 - 10, { size: 18, color: '#ffde59' }); txt(ctx, T(BOSSES[L.m].n, BOSSES[L.m].e), W / 2, H * 0.4 + 12, { size: 13, color: '#fff' }); ctx.globalAlpha = 1; }
  if (L.msg) { ctx.globalAlpha = Math.min(1, L.msg.t); ctx.fillStyle = 'rgba(10,10,20,.7)'; rr(ctx, 12, top + 64, W - 24, 30, 10); ctx.fill(); txt(ctx, L.msg.s, W / 2, top + 79, { size: 10.5, color: '#fff', max: W - 40 }); ctx.globalAlpha = 1; }
  if (!L.lock && L.t < 3) txt(ctx, T('NHIỆM VỤ ', 'MISSION ') + (L.m + 1) + ' · ' + T(L.th.n, L.th.e), W / 2, H * 0.3, { size: 16, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 4 });
  if (!L.lock && L.cam + S.W < L.lv.arena * TS && L.t > 3 && L.en.length === 0 && Math.floor(tAll * 2) % 2) txt(ctx, 'GO ▶', W - 50, H * 0.45, { size: 18, color: '#ffde59', stroke: 'rgba(0,0,0,.5)', sw: 3 });
}
function drawMenuBg() {
  const W = S.W, H = S.H, th = THEMES[Math.floor(tAll / 8) % 8];
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120c0a'); g.addColorStop(1, '#3a1a10'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = (i * 97 + tAll * 40 * (1 + (i % 3))) % (W + 40) - 20, y = H - ((i * 53 + tAll * 30 * (1 + i % 2)) % H); ctx.fillStyle = `rgba(255,${120 + (i % 4) * 30},60,${0.3 + (i % 3) * 0.2})`; ctx.fillRect(x, y, 2, 2); }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, H - 60 - Math.sin(x / 70) * 20 - (x * 13 % 30)); ctx.lineTo(W, H); ctx.fill();
}

// ---------- online hợp sức: mỗi người một máy ----------
// Chủ phòng chạy cả nhiệm vụ (kẻ địch, trùm, đạn, vật phẩm, máu, mạng). Mỗi bên tự chạy chuyển động lính của mình
// (bấm là chạy/nhảy ngay) rồi gửi vị trí + hướng ngắm + nút bắn 30 lần/giây; chủ phòng bắn hộ khách theo đúng hướng ngắm đó.
// Chủ phòng gửi ảnh chụp 15 lần/giây: kẻ địch + trùm được nội suy theo mã số, đạn bay tiếp giữa hai ảnh chụp;
// hiệu ứng/âm thanh phát ra trong lượt cập nhật của chủ phòng được ghi lại và phát lại trên máy khách.
let eid = 0, netFire = false, sendT = 0, snapT = 0, netMission = 0, netCp = null, fwdOn = false, fwdDepth = 0, EVQ = [], snapN = 0, crN = -1;
const rbuf = new Interp(), sbuf = new Interp(30);
const FWD = [[F, ['burst', 'ring', 'smoke', 'text', 'shake', 'flash']], [snd, ['tone', 'noise', 'jump', 'land', 'coin', 'shot', 'hit', 'boom', 'hurt', 'power', 'dash', 'win', 'lose']], [music, ['play', 'stop']]];
const enc = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);
FWD.forEach(([ns, names], id) => names.forEach((n) => { const f = ns[n]; if (typeof f !== 'function') return; ns[n] = function (...a) { if (fwdOn && !fwdDepth && EVQ.length < 160) EVQ.push([id, n, ...a.map(enc)]); fwdDepth++; try { return f.apply(this, a); } finally { fwdDepth--; } }; }));
const NE = (a) => { if (L && L.net && NET.host && EVQ.length < 200) EVQ.push([3, ...a]); };
const NET = createOnline({
  title: T('Đặc Nhiệm Mưa Đạn', 'Bullet Rain Commando'), kind: 'rt', colors: ['#ff4f4f', '#4fa8ff'], hud: { pos: 'bottom', off: 4 },
  hint: T('Hợp sức qua nhiệm vụ của chủ phòng. Hoàn thành thì ván sau sang nhiệm vụ tiếp; thua thì chơi lại từ cờ hồi sinh. Điều khiển như chơi một người.', 'Co-op through the host\'s mission. Clear it to move on to the next; fail and retry from the last flag. Single-player controls.'),
  cfg: () => ({ m: netMission, cp: netCp }),
  onStart: (m) => {
    const c = (m.cfg && m.cfg[0]) || {}, mi = Math.max(0, Math.min(MISSIONS - 1, c.m | 0)), cp = c.cp && typeof c.cp === 'object' ? { x: num(c.cp.x, 0, 999), score: num(c.cp.score, 0, 1e7) } : null;
    netFire = false; sendT = snapT = 0; snapN = 0; crN = -1; EVQ = []; rbuf.clear(); sbuf.clear();
    startMission(mi, true, false, cp, true); L.msg = null;
  },
  onMsg: netMsg,
  onOppGone: () => netStop(),
  onEnd: () => netStop(),
  onExit: () => showTitle(),
  onBack: () => { if (NET.host && L && L.net) { crN = -1; sendSnap(); } }
});
NET.idelay = 140;
function netStop() { if (L && L.net && L.state === 'play') L.state = 'done'; mode = 'over'; padSolo.show(false); padCoop.show(false); $('pauseBtn').hidden = true; }
function netEnd(won) {
  if (mode !== 'play') return;
  mode = 'over'; padSolo.show(false); padCoop.show(false); $('pauseBtn').hidden = true;
  if (won) { Hub.unlock('coop'); netCp = null; netMission = Math.min(MISSIONS - 1, L.m + 1); } else netCp = L.cp ? { x: L.cp.x, score: Math.floor(L.cp.score * 0.7) } : null;
  sendSnap();
  NET.finish({ win: -1, title: won ? T('Hoàn thành nhiệm vụ!', 'Mission clear!') : T('Nhiệm vụ thất bại!', 'Mission failed!'), lines: [T('Nhiệm vụ ', 'Mission ') + (L.m + 1) + ' · ' + T(L.th.n, L.th.e), fmt(L.score) + T(' điểm', ' pts') + ' · ' + L.kills + T(' hạ gục', ' kills') + ' · 🎖' + L.freed + '/3'] });
}
// gói đối tượng thường (chỉ số / chữ / mảng nhỏ) để gửi qua mạng
function pack(o, keys, d = 0) {
  const r = {};
  for (const k of keys || Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'number') r[k] = Number.isFinite(v) ? Math.round(v * 100) / 100 : (v > 0 ? 1e9 : 0);
    else if (typeof v === 'boolean' || typeof v === 'string') r[k] = v;
    else if (d < 2 && Array.isArray(v) && v.length <= 60) r[k] = v.map((x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x && typeof x === 'object' ? pack(x, null, d + 1) : x));
    else if (d < 2 && v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && k !== 'def' && k !== 'safe') r[k] = pack(v, null, d + 1);
  }
  return r;
}
const EK = ['id', 'k', 'x', 'y', 'w', 'h', 'hp', 'max', 'face', 'hf', 't', 'st', 'a', 'la', 'walk', 'burst', 'onG', 'fly'];
const PK = ['x', 'y', 'h', 'vx', 'face', 'aim', 'crouch', 'onG', 'hp', 'maxHp', 'alive', 'inv', 'rsp', 'wpn', 'wl', 'gr', 'shotT', 'ep'];
function sendSnap() {
  if (!L) return;
  snapN++;
  const d = { t: 's', at: q(NET.hostNow(), 1), lt: q(L.t, 2), st: L.state, stT: q(L.stT, 2), cam: q(L.cam, 1), vw: q(S.W, 1), lock: L.lock ? 1 : 0, intro: q(L.intro, 2),
    sc: L.score, ki: L.kills, fr: L.freed, de: L.deaths, li: L.lives,
    p: L.pl.map((P) => pack(P, PK)), e: L.en.filter((e) => !e.dead).map((e) => pack(e, EK)), bo: L.boss ? Object.assign(pack(L.boss), { def: L.m }) : null,
    b: L.bul.slice(-80).map((b) => [q(b.x), q(b.y), q(b.vx), q(b.vy), b.k, q(b.life, 2), b.r || 0]),
    eb: L.eb.slice(-90).map((b) => [q(b.x), q(b.y), q(b.vx), q(b.vy), b.r, b.c, b.k, b.g || 0, b.ground ? 1 : 0]),
    g: L.gren.map((g) => [q(g.x), q(g.y), q(g.t, 2)]),
    hz: L.haz.map((h) => pack(h, ['x', 'y', 'w', 'h', 'k', 'tw', 't'])),
    it: L.items.map((it) => [q(it.x), q(it.y), it.k, it.w || '', q(it.t, 1)]),
    ca: L.caps.map((c) => [q(c.x), q(c.by), q(c.t, 2)]),
    pw: L.pows.map((w) => [q(w.x), q(w.y), w.free ? 1 : 0, q(w.t, 2)]),
    fl: L.flags.map((f) => (f.on ? 1 : 0)), ev: EVQ };
  if (L.crates.size !== crN || snapN % 30 === 0) { crN = L.crates.size; d.cr = [...L.crates.keys()]; }
  EVQ = [];
  NET.send(d);
}
// chủ phòng: lính của khách lấy vị trí từ bộ đệm nội suy
function remotePos(P, dt) {
  if (!P.alive) return;
  const o = rbuf.at(NET.renderT()); if (!o) return;
  const a = o.a, b = o.b, k = Math.min(1, o.f);
  P.x = a.x + (b.x - a.x) * k; P.y = a.y + (b.y - a.y) * k; P.vx = b.vx; P.face = b.face; P.aim = b.aim; P.onG = b.onG;
  if (P.h !== b.h) { P.h = b.h; P.crouch = b.h === 16; }
  if (Math.abs(P.vx) > 20 && P.onG) P.run += Math.abs(P.vx) * dt * 0.08;
}
function remotePlayer(P, dt) {
  if (respawnTick(P, dt)) return;
  P.inv = Math.max(0, P.inv - dt); P.cd -= dt; P.flash = Math.max(0, P.flash - dt); P.shotT = Math.max(0, P.shotT - dt);
  if (P.rfire && P.cd <= 0) fire(P);
  pickups(P);
}
// khách: tự chạy lính mình; phần còn lại vẽ theo ảnh chụp của chủ phòng
function guestUpdate(dt) {
  const me = L.pl[NET.me], op = L.pl[1 - NET.me];
  if (L.state === 'play') updatePlayer(me, dt);
  // lính chủ phòng + kẻ địch + trùm: nội suy giữa hai ảnh chụp
  const rt = NET.renderT(), o = sbuf.at(rt);
  if (o) {
    const k = Math.min(1, o.f), A = o.a, B = o.b;
    const pa = A.p[1 - NET.me], pb = B.p[1 - NET.me];
    if (pa && pb) { op.x = pa.x + (pb.x - pa.x) * k; op.y = pa.y + (pb.y - pa.y) * k; op.vx = pb.vx; op.face = pb.face; op.aim = pb.aim; op.h = pb.h; op.crouch = !!pb.crouch; op.onG = !!pb.onG; if (Math.abs(op.vx) > 20 && op.onG) op.run += Math.abs(op.vx) * dt * 0.08; op.flash = pb.shotT > 0.1 && (tAll * 18) % 1 < 0.5 ? 0.05 : 0; }
    const byId = new Map(); for (const e of A.e || []) byId.set(e.id, e);
    L.en = (B.e || []).map((e) => { const a = byId.get(e.id); return a ? Object.assign({}, e, { x: a.x + (e.x - a.x) * k, y: a.y + (e.y - a.y) * k }) : Object.assign({}, e); });
    if (B.bo && BOSSES[B.bo.def]) { const ba = A.bo; L.boss = Object.assign({}, B.bo, { def: BOSSES[B.bo.def] }); if (ba) { L.boss.x = ba.x + (B.bo.x - ba.x) * k; L.boss.y = ba.y + (B.bo.y - ba.y) * k; } } else L.boss = null;
  }
  for (const b of L.bul) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (b.k === 'F') { b.vx *= 1 - dt * 2.5; b.vy = b.vy * (1 - dt * 2.5) - 60 * dt; } }
  L.bul = L.bul.filter((b) => b.life > 0);
  for (const b of L.eb) { b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.ground) b.y = BASE * TS - b.r; }
  for (const g of L.gren) g.t += dt;
  for (const c of L.caps) { c.t += dt; c.x -= 55 * dt; c.y = c.by + Math.sin(c.t * 3) * 22; }
  for (const it of L.items) it.t += dt;
  for (const w of L.pows) if (w.free) { w.t += dt; w.x -= 60 * dt * (w.t > 0.8 ? 1 : 0); }
  // camera: theo chủ phòng, nhưng giữ lính mình trong khung khi màn hình hai máy khác cỡ
  const vw = L.vw || S.W; let c = L.camT == null ? L.cam : L.camT;
  L.cam = L.cam + (c - L.cam) * (1 - Math.exp(-dt * 10));
  let gc = L.cam + (vw - S.W) / 2; if (me.alive) gc = clamp(gc, me.x + 80 - S.W, me.x - 80); gc = clamp(gc, 0, Math.max(0, L.W * TS - S.W));
  L.gcam = L.gcam == null ? gc : lerp(L.gcam, gc, 1 - Math.exp(-dt * 6));
  { const al = L.pl.filter((P) => P.alive), ay = al.length ? al.reduce((s, P) => s + P.y, 0) / al.length : LVH / 2, tY = clamp(ay - S.H * 0.55, 0, Math.max(0, LVH - S.H)); L.camY = L.camY == null ? tY : lerp(L.camY, tY, 1 - Math.exp(-dt * 4)); }
  sendT -= dt;
  if (sendT <= 0 && me.alive && L.state === 'play') { sendT = 1 / 30; NET.send({ t: 'g', at: q(NET.hostNow(), 1), ep: me.ep | 0, x: q(me.x), y: q(me.y), vx: q(me.vx), f: me.face, a: q(me.aim, 2), h: me.h, og: me.onG ? 1 : 0, fi: netFire ? 1 : 0 }); netFire = false; }
  K.end(); padSolo.end(); padCoop.end();
}
const EVN = new Set(FWD.flatMap(([, n]) => n));
function netMsg(d) {
  if (!L || !L.net || !d) return;
  if (NET.host) {
    const P = L.pl[1 - NET.me];
    if (d.t === 'g') { if ((d.ep | 0) !== (P.ep | 0) || !P.alive) return; rbuf.push(+d.at || 0, { x: num(d.x, -100, L.W * TS + 100, P.x), y: num(d.y, -300, LVH + 200, P.y), vx: num(d.vx, -600, 600), face: d.f < 0 ? -1 : 1, aim: num(d.a, -4, 4), h: d.h === 16 ? 16 : 26, onG: !!d.og }); P.rfire = !!d.fi; }
    else if (d.t === 'gr') { if ((d.ep | 0) === (P.ep | 0) && P.alive && P.gr > 0 && L.state === 'play') { fwdOn = true; try { throwGren(P); } finally { fwdOn = false; } } }
    else if (d.t === 'pit') { if ((d.ep | 0) === (P.ep | 0) && L.state === 'play') { fwdOn = true; try { hurt(P, true); } finally { fwdOn = false; } rbuf.clear(); } }
    return;
  }
  if (d.t !== 's') return;
  const me = L.pl[NET.me];
  L.t = num(d.lt, 0, 1e6, L.t); L.stT = num(d.stT, -9, 99); L.camT = num(d.cam, 0, L.W * TS, L.cam); L.vw = num(d.vw, 200, 4000, S.W); L.intro = num(d.intro, -9, 9);
  if (d.lock && !L.lock) L.lock = true;
  if (['play', 'over', 'win', 'done'].includes(d.st)) L.state = d.st;
  L.score = num(d.sc, 0, 1e8); L.kills = num(d.ki, 0, 1e6); L.freed = num(d.fr, 0, 9); L.deaths = num(d.de, 0, 999); L.lives = num(d.li, 0, 99);
  (d.p || []).slice(0, 2).forEach((s, i) => {
    const P = L.pl[i]; if (!P || !s) return;
    for (const k of ['hp', 'maxHp', 'inv', 'rsp', 'wl', 'gr', 'shotT', 'ep']) P[k] = num(s[k], -9, 999, P[k]);
    if (WPN[s.wpn]) P.wpn = s.wpn;
    if (i === NET.me) {
      if (!s.alive && P.alive) P.alive = false;
      else if (s.alive && !P.alive) Object.assign(P, { alive: true, x: num(s.x, 0, L.W * TS), y: num(s.y, -100, LVH), vx: 0, vy: 0, h: 26, crouch: false });
    } else P.alive = !!s.alive;
  });
  sbuf.push(+d.at || 0, { p: d.p || [], e: Array.isArray(d.e) ? d.e : [], bo: d.bo || null });
  L.bul = (d.b || []).map((a) => ({ x: +a[0], y: +a[1], vx: +a[2], vy: +a[3], k: WPN[a[4]] ? a[4] : 'P', life: num(a[5], 0, 3), r: +a[6] || 0, c: (WPN[a[4]] || WPN.P).c }));
  L.eb = (d.eb || []).map((a) => ({ x: +a[0], y: +a[1], vx: +a[2], vy: +a[3], r: num(a[4], 1, 30, 4), c: typeof a[5] === 'string' ? a[5] : '#ff6a5a', k: String(a[6] || 'b'), g: +a[7] || 0, ground: !!a[8], t: 0 }));
  L.gren = (d.g || []).map((a) => ({ x: +a[0], y: +a[1], t: +a[2] || 0 }));
  L.haz = (d.hz || []).map((h) => Object.assign({}, h));
  L.items = (d.it || []).map((a) => ({ x: +a[0], y: +a[1], k: String(a[2]), w: WPN[a[3]] ? a[3] : 'M', t: +a[4] || 0 }));
  L.caps = (d.ca || []).map((a) => ({ x: +a[0], by: +a[1], y: +a[1], t: +a[2] || 0 }));
  L.pows = (d.pw || []).map((a) => ({ x: +a[0], y: +a[1], free: !!a[2], t: +a[3] || 0 }));
  (d.fl || []).forEach((v, i) => { const f = L.flags[i]; if (f && v && !f.on) { f.on = true; Hub.toast('🚩 ' + T('Điểm hồi sinh', 'Checkpoint')); } });
  if (Array.isArray(d.cr)) { const keep = new Set(d.cr); for (const k of [...L.crates.keys()]) if (!keep.has(k)) removeCrate(k); }
  for (const e of d.ev || []) {
    if (!Array.isArray(e)) continue;
    if (e[0] === 3) { if (e[1] === 'hu') { if (me.alive) hurtFx(); } else if (e[1] === 'cr') removeCrate(e[2] | 0); continue; }
    const ns = [F, snd, music][e[0]], n = e[1];
    if (ns && EVN.has(n) && typeof ns[n] === 'function') try { ns[n](...e.slice(2)); } catch (er) { /* */ }
  }
}
function removeCrate(k) { if (!L.crates.has(k)) return; L.crates.delete(k); L.g[k] = EMPTY; dirtyTile(k % L.W); }

// ---------- màn hình ----------
function result() { return { s: 1 + (L.freed >= 3 ? 1 : 0) + (L.deaths === 0 ? 1 : 0) }; }
function showWin() {
  mode = 'menu'; padSolo.show(false); padCoop.show(false); $('pauseBtn').hidden = true;
  const { s } = result(), tbl = L.hard ? D.hard : D.done, prev = tbl[L.m];
  const bonus = Math.max(0, 3000 - Math.floor(L.t) * 10) + (L.deaths === 0 ? 3000 : 0); L.score += bonus;
  const cr = Math.round((L.kills * 2 + L.freed * 25 + s * 30 + 40) * (L.hard ? 1.5 : 1));
  tbl[L.m] = { s: Math.max(prev ? prev.s : 0, s), sc: Math.max(prev ? prev.sc : 0, L.score) };
  D.credits += cr; sv.save();
  const total = Object.values(D.done).reduce((a, d) => a + (d.sc || 0), 0) + Object.values(D.hard).reduce((a, d) => a + (d.sc || 0), 0);
  Hub.saveScore(total, { mode: 'score' });
  Hub.unlock('m1'); if (L.m === MISSIONS - 1) Hub.unlock('all8'); if (L.coop) Hub.unlock('coop'); if (L.hurt === 0) Hub.unlock('nohit'); if (L.freed >= 3) Hub.unlock('pows'); if (L.hard) Hub.unlock('hard'); if (L.score >= 30000) Hub.unlock('score');
  const last = L.m === MISSIONS - 1, m = L.m, coop = L.coop, hard = L.hard;
  U.show(`<div class="sp"></div><p class="u-sub">${T('Nhiệm vụ', 'Mission')} ${m + 1} · ${esc(T(THEMES[m].n, THEMES[m].e))}${hard ? ' · ' + T('Khó', 'Hard') : ''}</p>
    <h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${last ? T('Chiến dịch hoàn tất!', 'Campaign complete!') : T('Hoàn thành!', 'Mission clear!')}</h2>
    <div class="stars3">${[0, 1, 2].map((i) => `<span class="bigstar${i < s ? ' on' : ''}" style="--i:${i}">★</span>`).join('')}</div>
    <div class="goals"><span class="on">💥 ${T('Hạ trùm', 'Boss down')}</span><span class="${L.freed >= 3 ? 'on' : ''}">🎖 ${T('Cứu 3 con tin', 'Rescue 3 hostages')} (${L.freed}/3)</span><span class="${L.deaths ? '' : 'on'}">🛡 ${T('Không mất mạng', 'No lives lost')}</span></div>
    <div class="u-stats"><div><b>${fmt(L.score)}</b><small>${T('Điểm', 'Score')}</small></div><div><b>${L.kills}</b><small>${T('Hạ gục', 'Kills')}</small></div><div><b>+${cr}</b><small>${T('Huân chương', 'Medals')}</small></div></div>
    <div class="u-row">${!last ? `<button class="btn pri" data-act="go" data-v="${m + 1}" data-focus>▶ ${T('Nhiệm vụ tiếp', 'Next mission')}</button>` : ''}<button class="btn" data-act="go" data-v="${m}">↻ ${T('Chơi lại', 'Replay')}</button><button class="btn" data-act="map">${T('Bản đồ', 'Map')}</button></div><div class="sp"></div>`);
  sel = { coop, hard };
}
function showOver() {
  mode = 'menu'; padSolo.show(false); padCoop.show(false); $('pauseBtn').hidden = true;
  const cp = L.cp, m = L.m; sel = { coop: L.coop, hard: L.hard };
  lastCp = cp ? { x: cp.x, score: Math.floor(cp.score * 0.7) } : null;
  U.show(`<div class="sp"></div><h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${T('Thất bại!', 'Mission failed!')}</h2>
    <p class="u-sub">${pick([T('Mẹo: ngồi xuống (S) để né đạn bay ngang.', 'Tip: crouch (S) to duck horizontal shots.'), T('Mẹo: lựu đạn bay qua khiên và gây sát thương diện rộng.', 'Tip: grenades fly over shields and deal area damage.'), T('Mẹo: bắn bình bay để lấy vũ khí mới – nhặt cùng loại để lên cấp.', 'Tip: shoot flying capsules for weapons – grab the same one to level it up.'), T('Mẹo: tia đỏ của lính bắn tỉa báo trước phát bắn – hãy nhảy hoặc ngồi.', 'Tip: a sniper\'s red line warns of the shot – jump or duck.'), T('Mẹo: xuống + nhảy để rơi qua sàn mỏng.', 'Tip: down + jump drops through thin platforms.')])}</p>
    <div class="u-stats"><div><b>${fmt(L.score)}</b><small>${T('Điểm', 'Score')}</small></div><div><b>${L.kills}</b><small>${T('Hạ gục', 'Kills')}</small></div></div>
    <div class="u-row">${cp ? `<button class="btn pri" data-act="cont" data-focus>🚩 ${T('Tiếp tục từ cờ', 'Continue from flag')}</button>` : ''}<button class="btn${cp ? '' : ' pri'}" data-act="go" data-v="${m}">↻ ${T('Làm lại từ đầu', 'Restart mission')}</button><button class="btn" data-act="map">${T('Bản đồ', 'Map')}</button></div><div class="sp"></div>`);
}
let sel = { coop: false, hard: false }, lastCp = null;
function showTitle() {
  L = null; mode = 'menu'; padSolo.show(false); padCoop.show(false); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 128, root: 110, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], seed: 77, lead: 'square', beat: 'k...s...k.k.s...', bass: 'x.x.x.xox.x.x.xo', intensity: 0.8 });
  let nm = 0; while (nm < MISSIONS - 1 && D.done[nm]) nm++;
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Đặc Nhiệm Mưa Đạn', 'Bullet Rain Commando')}<small>${T('8 nhiệm vụ · 8 trùm · 1–2 người', '8 missions · 8 bosses · 1–2 players')}</small></h1>
    <canvas class="u-hero" id="hero" width="420" height="120" aria-hidden="true"></canvas>
    <div class="u-stats"><div><b>★ ${starsAll()}/48</b><small>${T('Sao', 'Stars')}</small></div><div><b>${D.credits}</b><small>🎖 ${T('Huân chương', 'Medals')}</small></div><div><b>${Object.keys(D.done).length}/8</b><small>${T('Nhiệm vụ', 'Missions')}</small></div></div>
    <div class="u-col"><button class="btn pri" data-act="go1" data-v="${nm}" data-focus>▶ ${T('1 người', '1 player')} · ${T('Nhiệm vụ', 'Mission')} ${nm + 1}</button><button class="btn gold" data-act="go2" data-v="${nm}">👥 ${T('2 người hợp sức', '2-player co-op')}</button>${NET.supported ? `<button class="btn" data-act="net" data-v="${nm}">🌐 ${T('Online hợp sức · mỗi người một máy', 'Online co-op · one device each')}</button>` : ''}<button class="btn" data-act="map">🗺️ ${T('Chọn nhiệm vụ', 'Mission select')}</button><button class="btn" data-act="shop">🎖 ${T('Kho quân nhu', 'Armory')}</button></div>
    <p class="u-keys">${Hub.isTouch ? T('Cần trái chạy & ngắm · giữ BẮN · NHẢY · 💣 lựu đạn. 2 người: mỗi người một cần + nút, tự động bắn.', 'Left stick move & aim · hold FIRE · JUMP · 💣 grenade. Co-op: one stick + buttons each, auto-fire.') : T('<kbd>A</kbd><kbd>D</kbd> chạy · <kbd>W</kbd><kbd>S</kbd> ngắm · <kbd>J</kbd> bắn · <kbd>K</kbd> nhảy · <kbd>L</kbd> lựu đạn<br>2 người: P1 <kbd>WASD</kbd> <kbd>F</kbd><kbd>G</kbd><kbd>H</kbd> · P2 phím mũi tên <kbd>,</kbd><kbd>.</kbd><kbd>/</kbd> · tay cầm', '<kbd>A</kbd><kbd>D</kbd> move · <kbd>W</kbd><kbd>S</kbd> aim · <kbd>J</kbd> fire · <kbd>K</kbd> jump · <kbd>L</kbd> grenade<br>Co-op: P1 <kbd>WASD</kbd> <kbd>F</kbd><kbd>G</kbd><kbd>H</kbd> · P2 arrows <kbd>,</kbd><kbd>.</kbd><kbd>/</kbd> · gamepads')}</p><div class="sp"></div>`);
  const cv = $('hero'), g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = 420 * dpr; cv.height = 120 * dpr;
  const tick = () => { if (!$('hero') || $('hero') !== cv) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 420, 120); const t = performance.now() / 1000;
    g.save(); g.scale(2, 2);
    g.fillStyle = 'rgba(255,177,61,.25)'; g.fillRect(10, 54, 190, 1.5);
    const a1 = Math.sin(t * 1.3) * 0.25, f1 = (t * 7) % 1 < 0.35, f2 = (t * 7 + 0.5) % 1 < 0.35;
    drawSoldier(g, 70, 54, { face: 1, aim: a1, run: t * 7, col: '#c8392f', band: '#ff4f4f', pants: '#3b4a33', flash: f1 ? 0.1 : 0 });
    drawSoldier(g, 48, 54, { face: 1, aim: -0.78, run: t * 7 + 1.3, col: '#2f6fb8', band: '#4fa8ff', pants: '#3b4a33', hair: '#e8c060', flash: f2 ? 0.1 : 0 });
    g.strokeStyle = '#ffd36a'; g.lineWidth = 1.6; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const k = ((t * 2.2 + i / 4) % 1), d = 22 + k * 120; g.globalAlpha = 1 - k * 0.6; g.beginPath(); g.moveTo(70 + Math.cos(a1) * d, 43 + Math.sin(a1) * d); g.lineTo(70 + Math.cos(a1) * (d - 7), 43 + Math.sin(a1) * (d - 7)); g.stroke(); g.beginPath(); g.moveTo(48 + Math.cos(-0.78) * d, 43 + Math.sin(-0.78) * d); g.lineTo(48 + Math.cos(-0.78) * (d - 7), 43 + Math.sin(-0.78) * (d - 7)); g.stroke(); }
    g.globalAlpha = 1;
    drawSoldier(g, 168, 54, { face: -1, aim: Math.PI, run: t * 3, col: '#6b5a3a', helmet: '#4a3e28', skin: '#d9a77a', pants: '#4a3e28' });
    g.restore();
    requestAnimationFrame(tick); };
  tick();
}
let mapSel = { coop: false, hard: false };
function showMap() {
  L = null; mode = 'menu'; padSolo.show(false); padCoop.show(false); $('pauseBtn').hidden = true;
  const hardOk = !!D.done[MISSIONS - 1];
  const cards = THEMES.map((th, m) => { const ok = mOpen(m), d = (mapSel.hard ? D.hard : D.done)[m]; return `<button class="mcard" data-act="go" data-v="${m}" ${ok ? '' : 'disabled'} style="--a:${th.sky[0]};--b:${th.sky[1]};--c:${th.top}"><span class="mn">${m + 1}</span><b>${esc(T(th.n, th.e))}</b><small>${ok ? '☠ ' + esc(T(BOSSES[m].n, BOSSES[m].e)) : '🔒'}</small><i>${d ? '★'.repeat(d.s) + '☆'.repeat(3 - d.s) : ok ? '☆☆☆' : ''}</i></button>`; }).join('');
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Chọn nhiệm vụ', 'Mission select')}</h2><span class="pill">★ ${starsAll()}</span></div>
    <div class="w-tabs modes"><button class="w-tab" data-act="pc" data-v="0" aria-pressed="${!mapSel.coop}">👤 ${T('1 người', '1 player')}</button><button class="w-tab" data-act="pc" data-v="1" aria-pressed="${mapSel.coop}">👥 ${T('2 người', '2 players')}</button><button class="w-tab" data-act="hd" ${hardOk ? '' : 'disabled'} aria-pressed="${mapSel.hard}">${hardOk ? '🔥' : '🔒'} ${T('Khó', 'Hard')}</button></div>
    <div class="mgrid">${cards}</div>
    <p class="u-keys">${T('★ hạ trùm · ★ cứu cả 3 con tin · ★ không mất mạng. Hoàn thành chiến dịch để mở chế độ Khó (thưởng x1.5).', '★ beat the boss · ★ rescue all 3 hostages · ★ lose no lives. Finish the campaign to unlock Hard mode (x1.5 rewards).')}</p>`);
}
function showShop() {
  L = null; mode = 'menu'; padSolo.show(false); padCoop.show(false);
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Kho quân nhu', 'Armory')}</h2><span class="pill">🎖 ${D.credits}</span></div>
    <div class="u-cards">${UPG.map((u) => { const lv = ul(u.id), mx = u.cost.length; return `<div class="card"><h4>${esc(T(u.n, u.e))}</h4><p>${esc(T(u.d, u.de))}</p><div class="lvl">${u.cost.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div><button class="btn sm${lv < mx ? ' gold' : ''}" data-act="buy" data-v="${u.id}" ${lv >= mx ? 'disabled' : ''}>${lv >= mx ? T('Tối đa', 'Max') : '🎖 ' + u.cost[lv]}</button></div>`; }).join('')}</div>
    <p class="u-keys">${T('Vũ khí nhặt được: M súng máy · S súng chùm · L tia laser · F phun lửa · R tên lửa tự dẫn. Nhặt cùng loại để lên cấp III.', 'Pickups: M machine gun · S spread · L laser · F flamer · R homing rockets. Grab the same letter to reach level III.')}</p>`);
}
U.on('home', showTitle); U.on('net', (v) => { netMission = +v || 0; netCp = null; NET.open(); }); U.on('map', showMap); U.on('shop', showShop);
U.on('go1', (v) => { mapSel.coop = false; startMission(+v, false, false); });
U.on('go2', (v) => { mapSel.coop = true; startMission(+v, true, false); });
U.on('go', (v) => { if (mOpen(+v)) startMission(+v, L ? sel.coop : mapSel.coop, L ? sel.hard : mapSel.hard); });
U.on('pc', (v) => { mapSel.coop = v === '1'; showMap(); });
U.on('hd', () => { mapSel.hard = !mapSel.hard; showMap(); });
U.on('cont', () => { if (L) startMission(L.m, sel.coop, sel.hard, lastCp); });
U.on('buy', (id) => { const u = UPG.find((x) => x.id === id), lv = ul(id), cost = u.cost[lv]; if (cost == null) return; if (D.credits < cost) { snd.hurt(); Hub.toast(T('Chưa đủ huân chương', 'Not enough medals')); return; } D.credits -= cost; D.up[id] = lv + 1; sv.save(); snd.power(); if (UPG.every((x) => ul(x.id) >= 1)) Hub.unlock('armory'); showShop(); });
Hub.on('restart', () => { if (L && L.net) { if (NET.playing) Hub.toast(T('Đang chơi online – không chơi lại giữa chừng được', 'Online mission in progress'), 1500); return; } if (L) startMission(L.m, L.coop, L.hard); else showTitle(); });
Hub.onBack(() => { if (L && L.net && NET.active) { NET.leave(); return true; } if (mode === 'menu' && !$('hero')) { showTitle(); return true; } return undefined; });
S.onResize(() => { chunks.clear(); bgKey = ''; if (L) buildBg(); });
Hub.loop(update, render, 120).start();
showTitle();
window.__t = { NET, get L() { return L; }, get mode() { return mode; }, D, start: startMission, title: showTitle, map: showMap, shop: showShop, boss() { L.cam = Math.min(L.lv.arena * TS, L.W * TS - S.W); for (const P of L.pl) { P.x = L.lv.arena * TS + 64 + P.i * 20; P.y = 200; } for (const e of L.lv.ents) if (e.t !== 'boss') L.spawned.add(e); L.en.length = 0; }, god() { L.god = true; }, wipe() { L.lives = 0; for (const P of L.pl) if (P.alive) die(P); }, give(w, l) { for (const P of L.pl) { P.wpn = w; P.wl = l || 1; } } };
