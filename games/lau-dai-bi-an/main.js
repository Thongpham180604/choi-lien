// Lâu Đài Bí Ẩn – phiêu lưu khám phá lâu đài: 20 phòng nối nhau, năng lực mở đường (nhảy đôi, lướt, leo tường), bản đồ, 3 trùm.
import { Hub, T, $, clamp, lerp, rand, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, moveBox, rng, esc, ui as mkUI, difficulty } from './kit.js';
const DF = difficulty(); // w21: độ khó – máu quái/trùm, sát thương nhận vào, thời gian bất tử sau khi trúng đòn
const fmtTime = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); };
import { ROOMS, TS, RW, RH, MW, MH, START, ITEMS, BOSS_DEF, census } from './world.js';

const TAU = Math.PI * 2, PI = Math.PI;
const RWpx = RW * TS, RHpx = RH * TS;
const S = stage({ minW: RWpx, minH: RHpx + 8 });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const pad = touchPad($('play'), [
  { side: 'l', items: [{ id: 'mv', kind: 'stick', label: T('di chuyển', 'move') }] },
  { side: 'r', items: [{ kind: 'col', items: [{ id: 'map', kind: 'btn', label: '🗺️', cls: 'sm', aria: 'map' }, { id: 'dash', kind: 'btn', label: T('LƯỚT', 'DASH'), cls: 'sm', aria: 'dash' }] }, { kind: 'col', items: [{ id: 'atk', kind: 'btn', label: '⚔️', aria: 'attack' }, { id: 'jump', kind: 'btn', label: T('NHẢY', 'JUMP'), big: true, aria: 'jump' }] }] }
]);
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
const CEN = census();
const sv = store('save', { started: false, save: START, sx: 3 * TS, sy: 11 * TS, items: {}, got: [], broken: [], boss: [false, false, false], visited: [], time: 0, deaths: 0, max: 3, done: false, best: 0 });
const D = sv.data;
const THEME = {
  gate: { wall: '#3a3448', wall2: '#2e2a3a', tile: '#6a6478', top: '#5a8a4a', plat: '#8a6a4a', light: '#ffb060', amb: 0.55 },
  hall: { wall: '#4a2c34', wall2: '#3a2228', tile: '#7a6a6a', top: '#b08a4a', plat: '#8a5a3a', light: '#ffc070', amb: 0.5 },
  crypt: { wall: '#1e2a2c', wall2: '#162022', tile: '#4a5a58', top: '#4a7a5a', plat: '#5a5040', light: '#7affc0', amb: 0.72 },
  library: { wall: '#3a2a1e', wall2: '#2c2016', tile: '#6a5a4a', top: '#8a6a3a', plat: '#7a4a2a', light: '#ffd890', amb: 0.55 },
  tower: { wall: '#28304a', wall2: '#1e2438', tile: '#5a6480', top: '#7a8aa8', plat: '#6a5a4a', light: '#a8c8ff', amb: 0.6 },
  chapel: { wall: '#2e2848', wall2: '#241e3a', tile: '#6a6488', top: '#a89ad8', plat: '#6a5040', light: '#d8b0ff', amb: 0.55 },
  throne: { wall: '#3a1220', wall2: '#2a0c16', tile: '#6a3a4a', top: '#d8a040', plat: '#7a3a2a', light: '#ff7a5a', amb: 0.62 }
};

let mode = 'menu', R = null, P = null, tAll = 0, mapOpen = false;
let fade = 0, fadeTo = null;

// ---------- phòng ----------
function loadRoom(k, from) {
  const def = ROOMS[k], [rx, ry] = k.split(',').map(Number);
  const g = [], ents = [], items = [], torches = [];
  let start = null, statue = null;
  def.m.forEach((row, y) => { for (let x = 0; x < RW; x++) {
    let ch = row[x]; const id = k + '|' + x + ',' + y;
    if (ch === 'X' && D.broken.includes(id)) ch = '.';
    if ('bksK'.includes(ch)) { { const en = mkEnemy(ch, x, y); en.hp = Math.max(1, Math.round(en.hp * DF.d.hp)); ents.push(en); } ch = '.'; }
    else if (ch === 'P') { start = [x, y]; ch = '.'; }
    else if (ch === 'S') { statue = { x: x * TS + 8, y: (y + 1) * TS }; ch = '.'; }
    else if ('hgDHC'.includes(ch)) { if (!D.got.includes(id)) items.push({ ch, id, x: x * TS + 8, y: y * TS + 8, t: Math.random() * 6 }); ch = '.'; }
    else if (ch === 'B') { ch = '.'; }
    g.push(ch);
  } });
  R = { k, rx, ry, def, th: THEME[def.th], g, ents, items, statue, start, shots: [], boss: null, sealed: false, cv: null, t: 0, torches };
  if (!D.visited.includes(k)) { D.visited.push(k); sv.save(); }
  if (def.boss != null && !D.boss[def.boss]) { R.boss = mkBoss(def.boss); }
  placeTorches(); renderRoom();
  R.banner = 2.2;
  playMusic();
}
const tile = (x, y) => (x < 0 || y < 0 || x >= RW || y >= RH) ? '.' : R.g[y * RW + x];
const solid = (x, y) => { const c = tile(x, y); return c === '#' || c === 'X' || c === 'G'; };
const oneway = (x, y) => tile(x, y) === '=';
function seal(on) {
  R.sealed = on;
  for (let y = 0; y < RH; y++) for (const x of [0, RW - 1]) { const i = y * RW + x; if (on && R.g[i] === '.') R.g[i] = 'G'; else if (!on && R.g[i] === 'G') R.g[i] = '.'; }
  renderRoom();
}
function placeTorches() {
  const r = rng(R.rx * 31 + R.ry * 17 + 5); R.torches = [];
  for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(r() * (RW - 4)), y = 2 + Math.floor(r() * 8); if (tile(x, y) === '.' && tile(x, y + 1) === '.' && !R.torches.some((t) => Math.abs(t.x - x) < 4)) R.torches.push({ x, y }); if (R.torches.length >= 3) break; }
}
function renderRoom() {
  const dpr = S.dpr * S.k * zoom(), cv = R.cv || document.createElement('canvas'); cv.width = Math.ceil(RWpx * dpr); cv.height = Math.ceil(RHpx * dpr); R.cv = cv; R.cvScale = dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const th = R.th, r = rng(R.rx * 7 + R.ry * 13 + 1);
  // tường nền
  g.fillStyle = th.wall2; g.fillRect(0, 0, RWpx, RHpx);
  for (let y = 0; y < RHpx; y += 10) for (let x = (y / 10) % 2 ? -10 : 0; x < RWpx; x += 20) { g.fillStyle = r() < 0.5 ? th.wall : shade(th.wall, -0.06 + r() * 0.08); g.fillRect(x + 0.5, y + 0.5, 19, 9); }
  // cửa sổ vòm & cột
  const kind = R.def.th;
  for (let i = 0; i < 3; i++) { const cx = 60 + i * 132 + r() * 20, cy = 60;
    if (tile(Math.floor(cx / TS), Math.floor(cy / TS)) !== '.') continue;
    g.fillStyle = kind === 'crypt' ? '#0a1414' : kind === 'library' ? '#1a1008' : '#141a34';
    g.beginPath(); g.moveTo(cx - 14, cy + 34); g.lineTo(cx - 14, cy); g.arc(cx, cy, 14, PI, 0); g.lineTo(cx + 14, cy + 34); g.closePath(); g.fill();
    if (kind === 'chapel' || kind === 'throne') { const gr = g.createLinearGradient(cx - 14, cy - 14, cx + 14, cy + 34); gr.addColorStop(0, kind === 'chapel' ? '#8a6aff' : '#ff5a5a'); gr.addColorStop(0.5, '#ffd34a'); gr.addColorStop(1, '#3a8aff'); g.globalAlpha = 0.55; g.fillStyle = gr; g.fill(); g.globalAlpha = 1; }
    else if (kind !== 'crypt' && kind !== 'library') { g.fillStyle = '#e8e8ff'; g.beginPath(); g.arc(cx + 5, cy + 2, 4, 0, TAU); g.fill(); }
    if (kind === 'library') { for (let s = 0; s < 4; s++) { g.fillStyle = '#4a2a14'; g.fillRect(cx - 14, cy - 6 + s * 10, 28, 2); for (let b = 0; b < 6; b++) { g.fillStyle = ['#8a2a2a', '#2a5a8a', '#3a7a3a', '#8a7a2a'][Math.floor(r() * 4)]; g.fillRect(cx - 13 + b * 4.5, cy - 14 + s * 10, 3.5, 8); } } }
    g.strokeStyle = shade(th.wall, 0.25); g.lineWidth = 2; g.stroke();
  }
  if (kind === 'hall' || kind === 'throne') for (let i = 0; i < 2; i++) { const x = 120 + i * 140; if (tile(Math.floor(x / TS), 3) !== '.') continue; g.fillStyle = kind === 'throne' ? '#8a1a2a' : '#2a4a8a'; g.beginPath(); g.moveTo(x - 9, 34); g.lineTo(x + 9, 34); g.lineTo(x + 9, 78); g.lineTo(x, 70); g.lineTo(x - 9, 78); g.closePath(); g.fill(); g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(x, 50, 4, 0, TAU); g.fill(); g.fillStyle = '#4a3a2a'; g.fillRect(x - 12, 31, 24, 3); }
  if (kind === 'crypt') for (let i = 0; i < 4; i++) { const x = 30 + r() * 320, y = 40 + r() * 100; if (tile(Math.floor(x / TS), Math.floor(y / TS)) !== '.') continue; g.globalAlpha = 0.35; g.strokeStyle = '#c8d8c8'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20, y + 20); g.moveTo(x + 20, y); g.lineTo(x, y + 20); g.stroke(); g.beginPath(); g.arc(x + 10, y - 3, 5, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  // gờ tối dưới khối
  g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (solid(x, y) && tile(x, y + 1) === '.') g.fillRect(x * TS, (y + 1) * TS, TS, 5);
  // ô
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const c = tile(x, y), px = x * TS, py = y * TS;
    if (c === '#' || c === 'X') {
      const edge = !solid(x, y - 1) || !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y + 1);
      g.fillStyle = edge ? th.tile : shade(th.tile, -0.45); g.fillRect(px, py, TS, TS);
      if (edge) { g.fillStyle = shade(th.tile, -0.18); g.fillRect(px, py + 7, TS, 1); g.fillRect(px + ((y % 2) ? 4 : 11), py, 1, 7); g.fillRect(px + ((y % 2) ? 11 : 4), py + 8, 1, 8); g.fillStyle = shade(th.tile, 0.18); g.fillRect(px, py, TS, 1); }
      if (!solid(x, y - 1) && tile(x, y - 1) !== '=') { g.fillStyle = th.top; g.fillRect(px, py, TS, 3); if (r() < 0.5) g.fillRect(px + r() * 12, py + 3, 2, 2 + r() * 3); }
      if (c === 'X') { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(px + 3, py + 2); g.lineTo(px + 8, py + 7); g.lineTo(px + 5, py + 12); g.moveTo(px + 8, py + 7); g.lineTo(px + 13, py + 9); g.lineTo(px + 12, py + 15); g.stroke(); g.fillStyle = 'rgba(255,220,150,.15)'; g.fillRect(px, py, TS, TS); }
    } else if (c === '=') {
      g.fillStyle = th.plat; g.fillRect(px, py, TS, 5); g.fillStyle = shade(th.plat, 0.25); g.fillRect(px, py, TS, 1.5); g.fillStyle = shade(th.plat, -0.35); g.fillRect(px, py + 5, TS, 1); g.fillRect(px + 7, py + 1, 1, 4);
      if (!solid(x, y + 1) && (x % 4 === 0)) { g.fillStyle = shade(th.plat, -0.3); g.beginPath(); g.moveTo(px + 2, py + 5); g.lineTo(px + 8, py + 5); g.lineTo(px + 2, py + 11); g.fill(); }
    } else if (c === '^') {
      g.fillStyle = '#8a8a9a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(px + i * 4, py + TS); g.lineTo(px + i * 4 + 2, py + 6); g.lineTo(px + i * 4 + 4, py + TS); g.fill(); }
      g.fillStyle = '#e8e8f8'; for (let i = 0; i < 4; i++) g.fillRect(px + i * 4 + 1.5, py + 7, 1, 3);
    } else if (c === 'G') {
      g.fillStyle = '#2a2a30'; g.fillRect(px + 2, py, 12, TS); g.fillStyle = '#6a6a78'; for (let i = 0; i < 3; i++) g.fillRect(px + 3 + i * 4, py, 2, TS); g.fillRect(px + 2, py + 6, 12, 2);
    }
  }
  // đuốc (giá)
  for (const t of R.torches) { const px = t.x * TS + 8, py = t.y * TS + 10; g.fillStyle = '#3a2a1a'; g.fillRect(px - 1.5, py, 3, 8); g.fillStyle = '#6a5a4a'; g.fillRect(px - 4, py - 1, 8, 3); }
  if (R.statue) { const { x, y } = R.statue; g.fillStyle = '#8a8aa0'; g.fillRect(x - 9, y - 4, 18, 4); g.fillStyle = '#b8b8d0'; g.beginPath(); g.ellipse(x, y - 14, 5, 9, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(x, y - 26, 4, 0, TAU); g.fill(); g.strokeStyle = '#b8b8d0'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y - 18); g.quadraticCurveTo(x - 14, y - 30, x - 6, y - 34); g.moveTo(x + 4, y - 18); g.quadraticCurveTo(x + 14, y - 30, x + 6, y - 34); g.stroke(); }
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; } return `rgb(${r | 0},${g | 0},${b | 0})`; }

// ---------- kẻ địch ----------
function mkEnemy(ch, x, y) {
  const base = { ch, x: x * TS + 3, y: y * TS + 2, vx: 0, vy: 0, w: 10, h: 14, face: -1, hp: 1, t: Math.random() * 3, hit: 0, onG: false };
  if (ch === 'b') return { ...base, hp: 1, w: 12, h: 8, hx: x * TS, hy: y * TS, fly: true };
  if (ch === 'k') return { ...base, hp: 2, w: 10, h: 18, y: (y + 1) * TS - 18, sh: rand(1.5, 3) };
  if (ch === 's') return { ...base, hp: 2, w: 12, h: 9, y: (y + 1) * TS - 9 };
  return { ...base, hp: 5, w: 14, h: 22, y: (y + 1) * TS - 22, ch: 'K' };
}
function updEnemy(e, dt) {
  e.t += dt; e.hit = Math.max(0, e.hit - dt);
  const dx = P.x - e.x, dy = P.y - e.y, near = Math.abs(dx) < 120 && Math.abs(dy) < 70;
  if (e.ch === 'b') {
    if (e.sw > 0) { e.sw -= dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.sw <= 0) { e.vx = e.vy = 0; } }
    else { const tx = e.hx + Math.sin(e.t * 1.5) * 20, ty = e.hy + Math.sin(e.t * 3) * 6; e.x = lerp(e.x, tx, dt * 2); e.y = lerp(e.y, ty, dt * 2); e.cd = (e.cd || 0) - dt; if (near && e.cd <= 0) { const d = Math.hypot(dx, dy) || 1; e.vx = dx / d * 150; e.vy = dy / d * 150; e.sw = 0.8; e.cd = 2.2; e.hx = e.x; e.hy = e.y; } }
    e.face = Math.sign(dx) || 1; return;
  }
  // đi bộ
  e.vy = Math.min(420, e.vy + 1300 * dt);
  if (e.ch === 's') { if (e.onG) { e.vx *= 0.8; e.jt = (e.jt || 1) - dt; if (e.jt <= 0) { e.jt = rand(0.9, 1.6); e.vy = -240; e.vx = (near ? Math.sign(dx) : (Math.random() < 0.5 ? -1 : 1)) * 70; } } }
  else {
    const sp = e.ch === 'K' ? (near && Math.sign(dx) === e.face ? 85 : 30) : 28;
    const ahead = Math.floor((e.x + (e.face > 0 ? e.w + 2 : -2)) / TS), foot = Math.floor((e.y + e.h + 2) / TS), mid = Math.floor((e.y + e.h - 4) / TS);
    if (e.onG && (solid(ahead, mid) || (!solid(ahead, foot) && !oneway(ahead, foot)) || ahead <= 0 || ahead >= RW - 1)) e.face = -e.face;
    if (e.ch === 'K' && near && Math.abs(dy) < 30 && e.onG && Math.random() < dt * 0.6) e.face = Math.sign(dx) || e.face;
    e.vx = e.face * sp;
    if (e.ch === 'k') { e.sh -= dt; if (e.sh <= 0 && near) { e.sh = rand(2, 3.2); e.face = Math.sign(dx) || 1; R.shots.push({ x: e.x + 5, y: e.y + 2, vx: e.face * 90, vy: -260, r: 4, c: '#f0e8d8', g: 700, life: 3, k: 'bone' }); } }
  }
  const b = { x: e.x, y: e.y, w: e.w, h: e.h };
  moveBox(b, e.vx * dt, 0, TS, solid, null); moveBox(b, 0, e.vy * dt, TS, solid, oneway);
  e.x = b.x; e.y = b.y; e.onG = b.hitD; if (b.hitD || b.hitU) e.vy = 0;
  if (e.y > RHpx + 40) e.hp = 0;
}
function hitEnemy(e, d, dir) {
  if (e.hit > 0.15) return false;
  e.hp -= d; e.hit = 0.3; snd.hit(); F.burst(e.x + e.w / 2, e.y + e.h / 2, ['#fff', '#ffd34a'], 6, 120, { g: 0 });
  if (!e.fly) { e.vx = dir * 120; e.vy = -150; }
  if (e.hp <= 0) { F.burst(e.x + e.w / 2, e.y + e.h / 2, ['#c8c8d8', '#8a8aa0', '#fff'], 14, 160); snd.boom(0.3); if (Math.random() < 0.3) R.items.push({ ch: 'r', id: null, x: e.x + e.w / 2, y: e.y, t: 0, vy: -120 }); }
  return true;
}

// ---------- trùm ----------
function mkBoss(i) {
  const def = BOSS_DEF[i], hp = Math.round(def.hp * DF.d.hp);
  if (i === 0) return { i, def, x: 17 * TS, y: 12 * TS - 34, w: 24, h: 34, vx: 0, vy: 0, hp, max: hp, st: 'wait', t: 0, face: -1, hit: 0 };
  if (i === 1) return { i, def, x: 11 * TS, y: 2 * TS, w: 30, h: 22, vx: 0, vy: 0, hp, max: hp, st: 'wait', t: 0, face: -1, hit: 0, top: 2 * TS };
  return { i, def, x: 17 * TS, y: 12 * TS - 30, w: 18, h: 30, vx: 0, vy: 0, hp, max: hp, st: 'wait', t: 0, face: -1, hit: 0, alpha: 1 };
}
function shot(x, y, vx, vy, o = {}) { R.shots.push({ x, y, vx, vy, r: o.r || 5, c: o.c || '#ff5a5a', g: o.g || 0, life: o.life || 4, k: o.k || 'orb', home: o.home || 0, warn: o.warn || 0 }); }
function updBoss(B, dt) {
  B.t += dt; B.hit = Math.max(0, B.hit - dt);
  const px = P.x + P.w / 2, py = P.y + P.h / 2, bx = B.x + B.w / 2, by = B.y + B.h / 2, enr = B.hp < B.max / 2;
  if (B.st === 'wait') { if (B.t > 1.2) { B.st = 'idle'; B.t = 0; } return; }
  if (B.st === 'dying') { if (Math.random() < 0.4) F.burst(bx + rand(-14, 14), by + rand(-14, 14), [B.def.c, '#fff', '#ffd34a'], 6, 140, { g: 0 }); if (B.t > 1.8) bossDead(B); return; }
  if (B.i === 0) { // Hiệp sĩ thạch quỷ
    B.vy = Math.min(500, B.vy + 1300 * dt);
    if (B.st === 'idle') { B.face = Math.sign(px - bx) || B.face; B.vx = B.face * (enr ? 70 : 48); if (Math.abs(px - bx) < 40 && B.t > 0.4) { B.st = 'wind'; B.t = 0; B.vx = 0; } else if (B.t > (enr ? 2.2 : 3)) { B.st = 'leap'; B.t = 0; B.vy = -460; B.vx = clamp((px - bx) * 1.1, -200, 200); snd.jump(); } }
    else if (B.st === 'wind') { B.vx = 0; if (B.t > (enr ? 0.32 : 0.45)) { B.st = 'slash'; B.t = 0; snd.dash(); } }
    else if (B.st === 'slash') { const hx = B.face > 0 ? B.x + B.w : B.x - 30; if (rectHit(hx, B.y + 4, 30, 26)) hurt(1, B.face); if (B.t > 0.25) { B.st = 'idle'; B.t = 0; } }
    else if (B.st === 'leap' && B.onG && B.t > 0.1) { B.st = 'idle'; B.t = 0; B.vx = 0; F.shake(5, 0.3); snd.boom(0.6); F.smoke(bx, B.y + B.h, 'rgba(200,200,210,.5)', 8, 60, 6);
      for (const s of [-1, 1]) shot(bx, B.y + B.h - 6, s * 150, 0, { r: 6, c: '#c8c8d8', k: 'wave', life: 1.6 });
      if (enr) for (let k = -1; k <= 1; k++) shot(bx, B.y, k * 90 + (px - bx) * 0.3, -300, { r: 5, c: '#9aa8b8', g: 700, k: 'rock' }); }
    const b = { x: B.x, y: B.y, w: B.w, h: B.h }; moveBox(b, B.vx * dt, 0, TS, solid, null); moveBox(b, 0, B.vy * dt, TS, solid, oneway); B.x = b.x; B.y = b.y; B.onG = b.hitD; if (b.hitD || b.hitU) B.vy = 0;
  } else if (B.i === 1) { // nhện chúa
    if (B.st === 'idle') { B.y = lerp(B.y, B.top, dt * 4); B.x = lerp(B.x, clamp(px - B.w / 2, 24, RWpx - 54), dt * (enr ? 1.6 : 1.1));
      B.sh = (B.sh || 1.5) - dt; if (B.sh <= 0) { B.sh = enr ? 1.4 : 2; const n = enr ? 5 : 3, a0 = Math.atan2(py - by, px - bx); for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * 0.28; shot(bx, by + 6, Math.cos(a) * 110, Math.sin(a) * 110, { r: 5, c: '#e8e0ff', k: 'web' }); } snd.tone(300, 0.15, { type: 'triangle', vol: 0.08, slide: 600 }); }
      if (Math.abs(px - bx) < 20 && B.t > 1.6) { B.st = 'drop'; B.t = 0; snd.tone(200, 0.3, { type: 'sawtooth', vol: 0.06, slide: 80 }); }
      B.sp = (B.sp || 5) - dt; if (B.sp <= 0) { B.sp = enr ? 4.5 : 6.5; for (const s of [-1, 1]) R.ents.push({ ch: 'x', x: bx + s * 20, y: by, vx: s * 60, vy: -100, w: 8, h: 6, face: s, hp: 1, t: 0, hit: 0, onG: false }); } }
    else if (B.st === 'drop') { B.y += (enr ? 420 : 320) * dt; if (B.y + B.h >= 12 * TS - 2) { B.y = 12 * TS - B.h - 2; B.st = 'floor'; B.t = 0; F.shake(5, 0.3); snd.boom(0.5); for (const s of [-1, 1]) shot(bx, B.y + B.h - 5, s * 130, 0, { r: 5, c: '#b05aff', k: 'wave', life: 1.5 }); } }
    else if (B.st === 'floor') { if (B.t > 1.1) { B.st = 'idle'; B.t = 0; } }
    if (rectHit(B.x + 4, B.y + 4, B.w - 8, B.h - 6)) hurt(1, Math.sign(px - bx));
  } else { // chúa tể bóng đêm
    const spots = [[4, 11], [19, 11], [6, 8], [17, 8]];
    if (B.st === 'idle') { B.alpha = Math.min(1, B.alpha + dt * 3); B.face = Math.sign(px - bx) || 1; if (B.t > (enr ? 0.7 : 1.1)) { B.st = 'cast'; B.t = 0; B.spell = Math.floor(Math.random() * (enr ? 4 : 3)); B.n = 0; } }
    else if (B.st === 'cast') {
      if (B.spell === 0) { if (B.t > 0.5 && B.n < (enr ? 3 : 2)) { B.n++; B.t = 0.2; const a0 = Math.atan2(py - by, px - bx); for (let k = -2; k <= 2; k++) shot(bx, by - 6, Math.cos(a0 + k * 0.22) * 140, Math.sin(a0 + k * 0.22) * 140, { r: 5, c: '#ff5a3a', k: 'fire' }); snd.tone(180, 0.2, { type: 'sawtooth', vol: 0.08, slide: 90 }); } if (B.n >= (enr ? 3 : 2) && B.t > 0.6) toTele(B); }
      else if (B.spell === 1) { if (B.n === 0) { B.n = 1; const cnt = enr ? 8 : 6; for (let k = 0; k < cnt; k++) { const x = 24 + Math.random() * (RWpx - 48); R.shots.push({ x, y: TS * 2, vx: 0, vy: 0, r: 5, c: '#d8d8ff', g: 0, life: 4, k: 'sword', warn: 0.8 + k * 0.08 }); } snd.tone(900, 0.4, { type: 'triangle', vol: 0.06, slide: 300 }); } if (B.t > 2.2) toTele(B); }
      else if (B.spell === 2) { if (B.n === 0) { B.n = 1; B.dy = P.y + P.h - 16; B.dx = px > RWpx / 2 ? -1 : 1; B.x = B.dx > 0 ? 18 : RWpx - 36; B.y = B.dy - B.h + 16; B.alpha = 1; } if (B.t > 0.7) { B.x += B.dx * 420 * dt; if (Math.random() < 0.6) F.add({ x: bx, y: by, vx: -B.dx * 40, vy: rand(-20, 20), c: '#3a0a1a', r: 6, life: 0.4, kind: 'smoke' }); if (B.x < 10 || B.x > RWpx - 30) toTele(B); } }
      else { if (B.n < 3 && B.t > 0.4 * B.n + 0.3) { B.n++; shot(bx, by, (Math.random() - 0.5) * 80, -120, { r: 6, c: '#b05aff', k: 'orb', home: 2.2, life: 4 }); } if (B.t > 2) toTele(B); }
      if (rectHit(B.x + 2, B.y + 2, B.w - 4, B.h - 4) && B.alpha > 0.5) hurt(1, Math.sign(px - bx));
    } else if (B.st === 'tele') { B.alpha = Math.max(0, B.alpha - dt * 4); if (B.t > 0.45) { let s; do { s = spots[Math.floor(Math.random() * spots.length)]; } while (Math.abs(s[0] * TS - P.x) < 60); B.x = s[0] * TS; B.y = (s[1] + 1) * TS - B.h; B.st = 'idle'; B.t = 0; } }
  }
}
function toTele(B) { B.st = 'tele'; B.t = 0; F.smoke(B.x + B.w / 2, B.y + B.h / 2, 'rgba(60,10,30,.7)', 8, 50, 7); }
function hitBoss(B, d, dir) {
  if (B.hit > 0.12 || B.st === 'wait' || B.st === 'dying' || (B.i === 2 && (B.st === 'tele' || B.alpha < 0.5))) return false;
  B.hp -= d; B.hit = 0.25; snd.hit(); F.burst(B.x + B.w / 2, B.y + B.h / 2, ['#fff', B.def.c], 8, 140, { g: 0 }); F.shake(2, 0.1);
  if (B.hp <= 0) { B.st = 'dying'; B.t = 0; R.shots.length = 0; snd.boom(1.5); F.flash('#fff', 0.3); }
  return true;
}
function bossDead(B) {
  D.boss[B.i] = true; R.boss = null; seal(false); sv.save(); snd.win(); F.shake(8, 0.5); F.ring(B.x + B.w / 2, B.y + B.h / 2, B.def.c, 120, 0.8, 6);
  if (B.i === 0) Hub.unlock('boss1'); if (B.i === 1) Hub.unlock('boss2'); P.hp = P.max;
  if (B.i === 2) { setTimeout(win, 1400); } else { toast(T('Đã hạ ', 'Defeated ') + T(B.def.n, B.def.e) + '!'); playMusic(); }
}

// ---------- người chơi ----------
function newPlayer(x, y) { return { x, y, w: 10, h: 14, vx: 0, vy: 0, face: 1, onG: false, coy: 0, jbuf: 0, dj: false, dashT: 0, dashCd: 0, airDash: true, atkT: 0, atkCd: 0, atkDir: 0, inv: 0, hp: D.max, max: D.max, cling: false, safe: [x, y], drop: 0, land: 0 }; }
const has = (k) => !!D.items[k];
function input() {
  const g = GP.poll()[0], st = pad.stick('mv');
  let x = 0, y = 0;
  if (K.held('ArrowLeft', 'KeyA')) x -= 1; if (K.held('ArrowRight', 'KeyD')) x += 1; if (K.held('ArrowUp', 'KeyW')) y -= 1; if (K.held('ArrowDown', 'KeyS')) y += 1;
  if (st.on) { if (Math.abs(st.x) > 0.3) x = Math.sign(st.x); if (Math.abs(st.y) > 0.5) y = Math.sign(st.y); }
  let j = K.held('Space', 'KeyK', 'KeyZ') || pad.isDown('jump'), jh = K.hit('Space', 'KeyK', 'KeyZ') || pad.tap('jump');
  let a = K.hit('KeyJ', 'KeyX') || pad.tap('atk'), d = K.hit('KeyL', 'ShiftLeft', 'ShiftRight', 'KeyC') || pad.tap('dash');
  let m = K.hit('KeyM', 'Tab') || pad.tap('map');
  if (g) { if (Math.abs(g.x) > 0.3) x = Math.sign(g.x); if (Math.abs(g.y) > 0.5) y = Math.sign(g.y); if (g.a) j = true; if (g.hit('a')) jh = true; if (g.hit('x2')) a = true; if (g.hit('b') || g.hit('rb') || g.hit('rt')) d = true; if (g.hit('y2')) m = true; }
  if (window.__bot) Object.assign(window.__botIn = { x, y, j, jh, a, d, m }, window.__bot(P, R) || {});
  return window.__bot ? window.__botIn : { x, y, j, jh, a, d, m };
}
function updPlayer(dt, inp) {
  P.inv = Math.max(0, P.inv - dt); P.dashCd = Math.max(0, P.dashCd - dt); P.atkCd = Math.max(0, P.atkCd - dt); P.drop = Math.max(0, P.drop - dt);
  if (inp.jh) P.jbuf = 0.12; else P.jbuf = Math.max(0, P.jbuf - dt);
  P.coy = P.onG ? 0.1 : Math.max(0, P.coy - dt);
  if (inp.x) P.face = inp.x;
  // lướt
  if (inp.d && has('dash') && P.dashCd <= 0 && (P.onG || P.airDash) && !P.cling) { P.dashT = 0.17; P.dashCd = 0.38; if (!P.onG) P.airDash = false; P.vy = 0; snd.dash(); P.inv = Math.max(P.inv, 0.17); }
  // tấn công
  if (inp.a && P.atkCd <= 0) { P.atkT = 0.18; P.atkCd = 0.3; P.atkDir = inp.y < 0 ? -1 : (inp.y > 0 && !P.onG ? 1 : 0); P.hitSet = new Set(); snd.tone(520, 0.07, { type: 'triangle', vol: 0.06, slide: 260 }); snd.noise(0.06, { vol: 0.05, freq: 3000, filter: 'highpass' }); }
  if (P.atkT > 0) { P.atkT -= dt; doAttack(); }
  // bám tường
  const wallL = solid(Math.floor((P.x - 1) / TS), Math.floor((P.y + 3) / TS)) || solid(Math.floor((P.x - 1) / TS), Math.floor((P.y + P.h - 3) / TS));
  const wallR = solid(Math.floor((P.x + P.w + 1) / TS), Math.floor((P.y + 3) / TS)) || solid(Math.floor((P.x + P.w + 1) / TS), Math.floor((P.y + P.h - 3) / TS));
  P.cling = has('claw') && (!P.onG || inp.y < 0) && P.dashT <= 0 && ((wallL && inp.x < 0) || (wallR && inp.x > 0));
  if (P.dashT > 0) { P.dashT -= dt; P.vx = P.face * 330; P.vy = 0; if (Math.random() < 0.8) F.add({ x: P.x + 5, y: P.y + 7 + rand(-4, 4), vx: -P.face * 40, c: 'rgba(200,220,255,.6)', r: 3, life: 0.25, kind: 'smoke' }); breakX(); }
  else if (P.cling) {
    P.vx = 0; P.vy = inp.y < 0 ? -75 : inp.y > 0 ? 110 : 0; P.airDash = true; P.dj = false; P.face = wallL ? 1 : -1;
    const wc = Math.floor(wallL ? (P.x - 1) / TS : (P.x + P.w + 1) / TS);
    if (inp.y < 0 && !solid(wc, Math.floor((P.y - 2) / TS))) { P.cling = false; P.vy = -250; P.vx = -P.face * 90; P.wj = 0.18; }
    else if (inp.jh || P.jbuf > 0) { P.jbuf = 0; P.cling = false; P.vy = -360; P.vx = P.face * 160; P.wj = 0.16; snd.jump(); }
  } else {
    const acc = P.onG ? 1400 : 900, tgt = inp.x * 112;
    if (P.wj > 0) P.wj -= dt; else P.vx = P.vx < tgt ? Math.min(tgt, P.vx + acc * dt) : Math.max(tgt, P.vx - acc * dt);
    P.vy = Math.min(430, P.vy + 1300 * dt * (P.vy < 0 && !inp.j ? 2.2 : 1));
    if (P.jbuf > 0 && (P.coy > 0)) { P.jbuf = 0; P.coy = 0; P.vy = -385; P.onG = false; snd.jump(); F.smoke(P.x + 5, P.y + P.h, 'rgba(255,255,255,.3)', 3, 25, 3); if (inp.y > 0 && standingOnOneway()) { P.vy = 0; P.drop = 0.25; P.y += 2; } }
    else if (P.jbuf > 0 && !P.onG && has('dj') && !P.dj) { P.jbuf = 0; P.dj = true; P.vy = -345; snd.tone(660, 0.12, { type: 'triangle', vol: 0.08, slide: 990 }); F.ring(P.x + 5, P.y + P.h, '#a8e0ff', 14, 0.3, 2); }
  }
  if (P.onG && inp.y > 0 && inp.jh && standingOnOneway()) { P.drop = 0.25; P.y += 2; P.vy = 30; }
  const b = { x: P.x, y: P.y, w: P.w, h: P.h, dropping: P.drop > 0 };
  const wasG = P.onG;
  moveBox(b, P.vx * dt, 0, TS, solid, null);
  if (b.hitL || b.hitR) { if (P.dashT > 0) breakX(); P.vx = 0; }
  moveBox(b, 0, P.vy * dt, TS, solid, oneway);
  P.x = b.x; P.y = b.y; P.onG = b.hitD;
  if (b.hitU) P.vy = 0;
  if (P.onG) { if (!wasG && P.vy > 200) { snd.land(); F.smoke(P.x + 5, P.y + P.h, 'rgba(255,255,255,.3)', 3, 25, 3); } P.vy = 0; P.dj = false; P.airDash = true; const cx = Math.floor((P.x + 5) / TS), cy = Math.floor((P.y + P.h + 1) / TS); if (solid(cx, cy) && tile(cx, cy - 1) !== '^' && tile(cx - 1, cy - 1) !== '^' && tile(cx + 1, cy - 1) !== '^') P.safe = [P.x, P.y]; }
  // gai
  for (const [ox, oy] of [[2, P.h - 2], [P.w - 2, P.h - 2], [P.w / 2, P.h / 2]]) if (tile(Math.floor((P.x + ox) / TS), Math.floor((P.y + oy) / TS)) === '^') { spikeHit(); break; }
}
function standingOnOneway() { const y = Math.floor((P.y + P.h + 1) / TS); return oneway(Math.floor((P.x + 1) / TS), y) || oneway(Math.floor((P.x + P.w - 1) / TS), y); }
function breakX() {
  const fx0 = Math.floor((P.x + (P.face > 0 ? P.w + 2 : -3)) / TS);
  for (const yy of [Math.floor((P.y + 2) / TS), Math.floor((P.y + P.h - 2) / TS)]) if (tile(fx0, yy) === 'X') {
    for (let y = 0; y < RH; y++) { const i = y * RW + fx0; if (R.g[i] === 'X' && Math.abs(y - yy) <= 3) { R.g[i] = '.'; D.broken.push(R.k + '|' + fx0 + ',' + y); F.burst(fx0 * TS + 8, y * TS + 8, [R.th.tile, '#ccc', '#888'], 10, 160); } }
    sv.save(); snd.boom(0.6); F.shake(4, 0.2); renderRoom(); return;
  }
}
function atkBox() { const d = P.atkDir; if (d < 0) return [P.x - 6, P.y - 18, P.w + 12, 20]; if (d > 0) return [P.x - 6, P.y + P.h - 2, P.w + 12, 20]; return P.face > 0 ? [P.x + P.w - 2, P.y - 4, 24, 20] : [P.x - 22, P.y - 4, 24, 20]; }
function doAttack() {
  const [x, y, w, h] = atkBox(), ov = (o) => x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y;
  let pogo = false;
  for (const e of R.ents) if (!P.hitSet.has(e) && e.hp > 0 && ov(e)) { P.hitSet.add(e); if (hitEnemy(e, 1, P.face)) pogo = true; }
  if (R.boss && !P.hitSet.has(R.boss) && ov(R.boss)) { P.hitSet.add(R.boss); if (hitBoss(R.boss, 1, P.face)) pogo = true; }
  for (const s of R.shots) if (s.k === 'bone' || s.k === 'web') if (x < s.x + s.r && x + w > s.x - s.r && y < s.y + s.r && y + h > s.y - s.r) { s.life = 0; F.burst(s.x, s.y, '#fff', 4, 80, { g: 0 }); pogo = true; }
  if (P.atkDir > 0 && !P.hitSet.has('sp')) { const ty = Math.floor((y + h - 4) / TS); for (let tx = Math.floor(x / TS); tx <= Math.floor((x + w) / TS); tx++) if (tile(tx, ty) === '^') { pogo = true; P.hitSet.add('sp'); break; } }
  if (pogo && P.atkDir > 0) { P.vy = -330; P.dj = false; P.airDash = true; P.atkT = 0; snd.tone(880, 0.06, { type: 'square', vol: 0.05 }); }
  if (pogo && P.atkDir === 0) P.vx -= P.face * 60;
}
function rectHit(x, y, w, h) { return P.x < x + w && P.x + P.w > x && P.y < y + h && P.y + P.h > y; }
function hurt(d, dir) {
  if (P.inv > 0) return; d = Math.max(1, Math.floor(d * DF.d.dmg + 0.3)); P.hp -= d; P.inv = DF.i === 0 ? 1.6 : 1.1; P.vx = (dir || -P.face) * 160; P.vy = -220; snd.hurt(); F.shake(5, 0.25); F.flash('#ff2a4a', 0.15); Hub.vibrate(40); R.hurtRun = true;
  if (P.hp <= 0) die();
}
function spikeHit() { if (P.inv > 0.3) { return; } P.hp -= 1; snd.hurt(); F.flash('#ff2a4a', 0.15); F.shake(4, 0.2); R.hurtRun = true; if (P.hp <= 0) return die(); P.x = P.safe[0]; P.y = P.safe[1]; P.vx = P.vy = 0; P.inv = 1.0; }
function die() {
  if (mode !== 'play' || P.dead) return; P.dead = true; D.deaths++; sv.save(); snd.lose(); F.burst(P.x + 5, P.y + 7, ['#e8483a', '#fff', '#c8c8d8'], 24, 200);
  fadeTo = () => { respawn(); }; fade = 0.001;
}
function respawn() { loadRoom(D.save); P = newPlayer(D.sx, D.sy); P.hp = P.max; }

// ---------- vòng lặp ----------
function update(dt) {
  tAll += dt; F.update(dt);
  if (fade > 0) { fade += dt * 3; if (fade >= 1 && fadeTo) { const f = fadeTo; fadeTo = null; f(); } if (fade >= 2) fade = 0; }
  if (mode !== 'play' || !R) { K.end(); pad.end(); return; }
  const inp = input();
  if (inp.m) { mapOpen = !mapOpen; snd.click(); }
  if (mapOpen) { if (K.hit('Escape')) mapOpen = false; K.end(); pad.end(); return; }
  D.time += dt; R.t += dt; R.banner = Math.max(0, (R.banner || 0) - dt);
  if (!P.dead && (fade === 0 || fade > 1)) updPlayer(dt, inp);
  pad.el && pad.el.querySelector('[aria-label="dash"]')?.classList.toggle('off', !has('dash'));
  // kẻ địch
  for (const e of R.ents) {
    if (e.hp <= 0) continue;
    if (e.ch === 'x') { e.vy = Math.min(400, e.vy + 1200 * dt); const b = { x: e.x, y: e.y, w: e.w, h: e.h }; moveBox(b, e.vx * dt, 0, TS, solid, null); if (b.hitL || b.hitR) e.vx = -e.vx; moveBox(b, 0, e.vy * dt, TS, solid, oneway); e.x = b.x; e.y = b.y; if (b.hitD) { e.vy = 0; e.vx = Math.sign(P.x - e.x) * 70; } e.hit = Math.max(0, e.hit - dt); }
    else updEnemy(e, dt);
    if (!P.dead && P.dashT <= 0 && rectHit(e.x, e.y, e.w, e.h)) hurt(1, Math.sign(P.x - e.x) || 1);
  }
  R.ents = R.ents.filter((e) => e.hp > 0);
  // trùm
  if (R.boss) { if (!R.sealed && P.x > 3 * TS && P.x < RWpx - 3 * TS) { seal(true); R.boss.st = 'wait'; R.boss.t = 0; music.play({ id: 'boss' + R.boss.i, bpm: 150, root: [98, 87.3, 73.4][R.boss.i], scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 6], seed: 90 + R.boss.i, lead: 'sawtooth', pad: 'square', beat: 'k.k.s.k.k.kks.k.', bass: 'xxoxxxoxxxoxxxox' }); R.bossShow = 2; }
    if (R.sealed) updBoss(R.boss, dt); }
  // đạn
  for (const s of R.shots) {
    s.life -= dt;
    if (s.k === 'sword') { if (s.warn > 0) { s.warn -= dt; continue; } s.vy = Math.min(520, s.vy + 1400 * dt); }
    if (s.home) { const a = Math.atan2(s.vy, s.vx), ta = Math.atan2(P.y + 7 - s.y, P.x + 5 - s.x); let d = Math.atan2(Math.sin(ta - a), Math.cos(ta - a)); const na = a + clamp(d, -s.home * dt, s.home * dt), sp = Math.min(150, Math.hypot(s.vx, s.vy) + 60 * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; }
    s.vy += (s.g || 0) * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.k !== 'wave' && solid(Math.floor(s.x / TS), Math.floor(s.y / TS))) { s.life = 0; F.burst(s.x, s.y, s.c, 4, 60, { g: 0 }); }
    if (s.k === 'wave' && (s.x < TS || s.x > RWpx - TS)) s.life = 0;
    if (!P.dead && P.dashT <= 0 && s.life > 0 && Math.abs(s.x - (P.x + 5)) < s.r + 4 && Math.abs(s.y - (P.y + 7)) < s.r + 6) { hurt(1, Math.sign(P.x - s.x) || 1); s.life = 0; }
  }
  R.shots = R.shots.filter((s) => s.life > 0);
  // vật phẩm
  for (const it of R.items) {
    it.t += dt; if (it.ch === 'r') { it.vy = Math.min(300, (it.vy || 0) + 600 * dt); it.y += it.vy * dt; if (solid(Math.floor(it.x / TS), Math.floor((it.y + 4) / TS))) { it.y = Math.floor((it.y + 4) / TS) * TS - 4; it.vy = 0; } if (it.t > 8) it.gone = true; }
    if (!P.dead && Math.abs(it.x - (P.x + 5)) < 12 && Math.abs(it.y - (P.y + 7)) < 14) pickup(it);
  }
  R.items = R.items.filter((it) => !it.gone);
  // tượng lưu
  if (R.statue && !P.dead && Math.abs(R.statue.x - (P.x + 5)) < 14 && Math.abs(R.statue.y - (P.y + P.h)) < 20) { if (!R.saved) { R.saved = true; D.save = R.k; D.sx = P.x; D.sy = P.y; P.hp = P.max; sv.save(); snd.power(); F.ring(R.statue.x, R.statue.y - 16, '#a8e0ff', 30, 0.6, 3); toast(T('Đã lưu · hồi đầy máu', 'Saved · health restored')); } } else if (R.statue) R.saved = false;
  // chuyển phòng
  if (!P.dead) {
    const cx = P.x + P.w / 2, cy = P.y + P.h / 2; let nx = R.rx, ny = R.ry;
    if (cx < 0) nx--; else if (cx > RWpx) nx++; else if (cy < 0) ny--; else if (cy > RHpx) ny++;
    if (nx !== R.rx || ny !== R.ry) {
      const k2 = nx + ',' + ny;
      if (ROOMS[k2]) { const dx = nx - R.rx, dy = ny - R.ry; loadRoom(k2); if (dx) P.x = dx > 0 ? -P.w / 2 + 1 : RWpx - P.w / 2 - 1; if (dy) { P.y = dy > 0 ? -P.h / 2 + 1 : RHpx - P.h / 2 - 1; if (dy < 0) P.vy = Math.min(P.vy, -340); } P.safe = [P.x + (dx > 0 ? 8 : dx < 0 ? -8 : 0), P.y]; R.hurtRun = false; }
      else { P.x = clamp(P.x, 0, RWpx - P.w); if (P.y > RHpx) die(); }
    }
  }
  K.end(); pad.end();
}
function pickup(it) {
  it.gone = true; if (it.id) { D.got.push(it.id); sv.save(); }
  F.burst(it.x, it.y, ['#ffd34a', '#fff'], 12, 140, { g: 0 });
  if (it.ch === 'g') { snd.coin(); F.text(it.x, it.y - 10, '+💎', '#7af0ff', 10); if (gemCount() >= CEN.gems) Hub.unlock('gems'); }
  else if (it.ch === 'r') { snd.coin(); P.hp = Math.min(P.max, P.hp + 1); }
  else if (it.ch === 'h') { D.max++; P.max = D.max; P.hp = P.max; sv.save(); snd.power(); toast(T('Bình máu! Tối đa +1 tim', 'Heart vessel! Max health +1')); if (D.max >= 3 + CEN.hearts) Hub.unlock('hearts'); }
  else { const k = ITEMS[it.ch]; D.items[k] = true; sv.save(); snd.win(); F.flash('#fff', 0.25); F.ring(it.x, it.y, '#ffd34a', 60, 0.8, 4); showAbility(k); }
  checkFull();
}
const gemCount = () => D.got.filter((id) => { const [k, xy] = id.split('|'); const [x, y] = xy.split(',').map(Number); return ROOMS[k].m[y][x] === 'g'; }).length;
function pct() { const tot = CEN.gems + CEN.hearts + CEN.items + CEN.rooms + 3; return Math.round((D.got.length + D.visited.length + D.boss.filter(Boolean).length) / tot * 100); }
function checkFull() { if (pct() >= 100) Hub.unlock('full'); }
const ABIL = {
  dj: { i: '👢', n: 'Giày Gió', e: 'Wind Boots', d: 'Nhấn NHẢY lần nữa khi đang trên không để nhảy đôi.', de: 'Press JUMP again in mid-air to double jump.' },
  dash: { i: '🧥', n: 'Áo Choàng Bóng', e: 'Shadow Cloak', d: 'Nhấn LƯỚT để lao nhanh, xuyên qua kẻ địch và phá tường nứt.', de: 'Press DASH to burst forward, pass through foes and smash cracked walls.' },
  claw: { i: '🧤', n: 'Móng Vuốt Leo', e: 'Climbing Claws', d: 'Giữ hướng vào tường để bám, ↑/↓ để leo, NHẢY để bật ra.', de: 'Hold toward a wall to cling, ↑/↓ to climb, JUMP to kick off.' }
};
function showAbility(k) {
  const a = ABIL[k]; mode = 'menu'; pad.show(false);
  U.show(`<div class="sp"></div><div class="abil"><span>${a.i}</span><h2 class="u-h">${esc(T(a.n, a.e))}</h2><p>${esc(T(a.d, a.de))}</p><button class="btn pri" data-act="resume" data-focus>${T('Tiếp tục', 'Continue')}</button></div><div class="sp"></div>`);
}
U.on('resume', () => { U.hide(); mode = 'play'; pad.show(true); K.clear(); });
let toastT = 0, toastS = '';
function toast(s) { toastS = s; toastT = 2.4; }
function win() {
  if (mode !== 'play') return; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true; music.stop();
  const first = !D.done; D.done = true; const sec = Math.floor(D.time), p = pct();
  const score = 10000 + p * 100 + Math.max(0, 3600 - sec) * 5 - D.deaths * 50; if (score > D.best) D.best = score; sv.save();
  Hub.saveScore(Math.max(0, score), { mode: 'score' }); Hub.unlock('win'); if (sec < 900) Hub.unlock('speed'); if (D.deaths === 0) Hub.unlock('deathless');
  if (rcBak) Hub.gameOver({ won: true, record: false, score: p, format: (v) => v + '%', delay: 900 }); // [w25] đua online: phá đảo
  snd.win();
  U.show(`<div class="sp"></div><h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,3rem)">${T('Lâu đài đã được giải phóng!', 'The castle is free!')}</h2>
    <p class="u-sub">${T('Chúa Tể Bóng Đêm đã bị đánh bại.', 'The Lord of Shadows has fallen.')}</p>
    <div class="u-stats"><div><b>${fmtTime(sec)}</b><small>${T('Thời gian', 'Time')}</small></div><div><b>${p}%</b><small>${T('Hoàn thành', 'Completion')}</small></div><div><b>${D.deaths}</b><small>${T('Lần ngã', 'Deaths')}</small></div><div><b>${Math.max(0, score)}</b><small>${T('Điểm', 'Score')}</small></div></div>
    ${p < 100 ? `<p class="u-keys">${T('Vẫn còn bí mật trong lâu đài… Tiếp tục khám phá để đạt 100%.', 'Secrets remain in the castle… keep exploring for 100%.')}</p>` : ''}
    <div class="u-row"><button class="btn pri" data-act="explore" data-focus>🗺️ ${T('Tiếp tục khám phá', 'Keep exploring')}</button><button class="btn" data-act="home">${T('Menu', 'Menu')}</button></div><div class="sp"></div>`);
  if (first) F.flash('#fff', 0.5);
}
U.on('explore', () => { U.hide(); mode = 'play'; pad.show(true); $('pauseBtn').hidden = false; playMusic(); });
function playMusic() {
  const th = R ? R.def.th : 'gate', i = Object.keys(THEME).indexOf(th);
  music.play({ id: 'm' + th, bpm: [92, 100, 84, 88, 96, 80, 104][i], root: [110, 98, 82.4, 103.8, 123.5, 92.5, 87.3][i], scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 6], [0, 2, 5, 4], [0, 4, 5, 3], [0, 3, 4, 0], [0, 1, 5, 4]][i], seed: 40 + i * 5, lead: 'triangle', pad: 'sine', beat: th === 'crypt' ? 'k.......s.......' : 'k...s...k.k.s...', intensity: th === 'crypt' ? 0.55 : 0.9 });
}

// ---------- vẽ ----------
let light = null;
function zoom() { return Math.max(1, Math.min(S.H / RHpx, S.W / (RWpx * 0.62))); }
function render() {
  S.begin(); const W = S.W, H = S.H;
  ctx.fillStyle = '#07060c'; ctx.fillRect(0, 0, W, H);
  if (!R) return;
  const z = zoom(); if (Math.abs(R.cvScale - S.dpr * S.k * z) > 0.01) renderRoom();
  const vw = W / z, vh = H / z, px = P ? P.x + 5 : RWpx / 2, py = P ? P.y + 7 : RHpx / 2;
  const tcx = vw >= RWpx ? -(vw - RWpx) / 2 : clamp(px - vw / 2, 0, RWpx - vw), tcy = vh >= RHpx ? -(vh - RHpx) / 2 : clamp(py - vh / 2, 0, RHpx - vh);
  if (!R.cam || R.cam.k !== R.k) R.cam = { x: tcx, y: tcy, k: R.k }; R.cam.x = lerp(R.cam.x, tcx, 0.15); R.cam.y = lerp(R.cam.y, tcy, 0.15);
  const ox = Math.round(-R.cam.x * z), oy = Math.round(-R.cam.y * z), [sx, sy] = F.offset();
  ctx.save(); ctx.translate(ox + sx, oy + sy); ctx.scale(z, z);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, RWpx, RHpx); ctx.clip();
  ctx.drawImage(R.cv, 0, 0, RWpx, RHpx);
  // đuốc
  for (const t of R.torches) { const px = t.x * TS + 8, py = t.y * TS + 8, f = Math.sin(tAll * 18 + t.x) * 1.2; ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(px - 3.5, py + 2); ctx.quadraticCurveTo(px + f, py - 10, px + 3.5, py + 2); ctx.fill(); ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(px - 1.8, py + 2); ctx.quadraticCurveTo(px + f * 0.5, py - 5, px + 1.8, py + 2); ctx.fill(); }
  // vật phẩm
  for (const it of R.items) drawItem(it);
  // kẻ địch
  for (const e of R.ents) drawEnemy(e);
  if (R.boss) drawBoss(R.boss);
  // đạn
  for (const s of R.shots) drawShot(s);
  // người chơi
  if (P && !P.dead) drawPlayer();
  F.draw(ctx);
  drawLight(ox, oy);
  ctx.restore();
  ctx.restore();
  drawHud(Math.max(0, ox), Math.max(0, oy), Math.min(W, RWpx * z), Math.min(H, RHpx * z));
  if (mapOpen) drawMap(W, H);
  F.drawFlash(ctx, W, H);
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade < 1 ? fade : 2 - fade})`; ctx.fillRect(0, 0, W, H); }
}
function drawLight() {
  const dpr = R.cvScale; if (!light) light = document.createElement('canvas');
  if (light.width !== R.cv.width || light.height !== R.cv.height) { light.width = R.cv.width; light.height = R.cv.height; }
  const g = light.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, RWpx, RHpx);
  g.fillStyle = `rgba(4,2,12,${R.th.amb})`; g.fillRect(0, 0, RWpx, RHpx);
  g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  if (P && !P.dead) hole(P.x + 5, P.y + 6, 70, 0.9);
  for (const t of R.torches) hole(t.x * TS + 8, t.y * TS + 4, 56 + Math.sin(tAll * 9 + t.x) * 3, 0.85);
  for (const it of R.items) hole(it.x, it.y, 26, 0.7);
  for (const s of R.shots) hole(s.x, s.y, 18, 0.6);
  if (R.statue) hole(R.statue.x, R.statue.y - 16, 40, 0.6);
  if (R.boss) hole(R.boss.x + R.boss.w / 2, R.boss.y + R.boss.h / 2, 60, 0.7);
  ctx.drawImage(light, 0, 0, RWpx, RHpx);
  // ánh đuốc ấm
  ctx.globalCompositeOperation = 'lighter';
  for (const t of R.torches) glow(ctx, t.x * TS + 8, t.y * TS + 4, 40, R.th.light, 0.18);
  ctx.globalCompositeOperation = 'source-over';
}
function drawItem(it) {
  const y = it.y + Math.sin(it.t * 3) * 2;
  if (it.ch === 'g') { ctx.save(); ctx.translate(it.x, y); ctx.fillStyle = '#5af0ff'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, -1); ctx.lineTo(0, 6); ctx.lineTo(-5, -1); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e8ffff'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(2, -1); ctx.lineTo(-2, -1); ctx.closePath(); ctx.fill(); if (Math.sin(it.t * 4) > 0.9) { ctx.fillStyle = '#fff'; ctx.fillRect(3, -6, 1.5, 1.5); } ctx.restore(); }
  else if (it.ch === 'r') { heart(it.x, it.y, 4, '#ff5a6a'); }
  else if (it.ch === 'h') { glow(ctx, it.x, y, 16, '#ff5a6a', 0.5); ctx.fillStyle = '#e8e8f0'; rr(ctx, it.x - 5, y - 8, 10, 14, 3); ctx.fill(); heart(it.x, y, 3.5, '#ff3a5a'); }
  else { glow(ctx, it.x, y, 22, '#ffd34a', 0.6 + 0.2 * Math.sin(it.t * 5)); ctx.fillStyle = '#5a3a1a'; rr(ctx, it.x - 8, y + 2, 16, 8, 2); ctx.fill(); txt(ctx, ABIL[ITEMS[it.ch]].i, it.x, y - 3, { size: 12 }); }
}
function heart(x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + s); ctx.bezierCurveTo(x - s * 2, y - s * 0.4, x - s, y - s * 1.6, x, y - s * 0.6); ctx.bezierCurveTo(x + s, y - s * 1.6, x + s * 2, y - s * 0.4, x, y + s); ctx.fill(); }
function drawEnemy(e) {
  const x = e.x, y = e.y, fl = e.hit > 0 && Math.floor(tAll * 30) % 2;
  ctx.save(); if (fl) ctx.filter = 'brightness(3)';
  if (e.ch === 'b') { const w = Math.sin(e.t * 18) * 5; ctx.fillStyle = '#3a2a4a'; ctx.beginPath(); ctx.moveTo(x + 6, y + 4); ctx.lineTo(x - 4, y + w); ctx.lineTo(x + 1, y + 6); ctx.moveTo(x + 6, y + 4); ctx.lineTo(x + 16, y + w); ctx.lineTo(x + 11, y + 6); ctx.fill(); ctx.beginPath(); ctx.arc(x + 6, y + 4, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff5a5a'; ctx.fillRect(x + 4, y + 3, 1.5, 1.5); ctx.fillRect(x + 7, y + 3, 1.5, 1.5); }
  else if (e.ch === 'k') { const st = Math.sin(e.t * 8) * 2; ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 5, y + 6); ctx.lineTo(x + 5, y + 12); ctx.moveTo(x + 5, y + 12); ctx.lineTo(x + 2 + st, y + 18); ctx.moveTo(x + 5, y + 12); ctx.lineTo(x + 8 - st, y + 18); ctx.moveTo(x + 1, y + 8); ctx.lineTo(x + 9, y + 8); ctx.stroke(); ctx.fillStyle = '#f0e8d8'; ctx.beginPath(); ctx.arc(x + 5, y + 3, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a1010'; ctx.fillRect(x + 3 + e.face, y + 2, 1.5, 1.5); ctx.fillRect(x + 6 + e.face, y + 2, 1.5, 1.5); }
  else if (e.ch === 's') { const sq = e.onG ? 1 + Math.sin(e.t * 6) * 0.08 : 0.85; ctx.fillStyle = '#5ad87a'; ctx.beginPath(); ctx.ellipse(x + 6, y + 9 - 4.5 / sq, 6.5 * sq, 4.5 / sq, 0, PI, TAU); ctx.lineTo(x + 12.5, y + 9); ctx.lineTo(x - 0.5, y + 9); ctx.fill(); ctx.fillStyle = '#c8ffd8'; ctx.beginPath(); ctx.arc(x + 4, y + 4, 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#0a2a14'; ctx.fillRect(x + 4 + e.face, y + 5, 1.5, 2); ctx.fillRect(x + 7 + e.face, y + 5, 1.5, 2); }
  else if (e.ch === 'x') { ctx.fillStyle = '#6a3a8a'; ctx.beginPath(); ctx.ellipse(x + 4, y + 3, 4, 3, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6a3a8a'; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 4, y + 3); ctx.lineTo(x - 1, y + 6 + Math.sin(e.t * 20 + i) * 1.5); ctx.moveTo(x + 4, y + 3); ctx.lineTo(x + 9, y + 6 + Math.cos(e.t * 20 + i) * 1.5); ctx.stroke(); } }
  else { const st = Math.sin(e.t * 6) * 2; ctx.fillStyle = '#4a5468'; ctx.fillRect(x + 2, y + 6, 10, 11); ctx.fillStyle = '#2a3040'; ctx.fillRect(x + 3 + st * 0.5, y + 17, 3, 5); ctx.fillRect(x + 8 - st * 0.5, y + 17, 3, 5); ctx.fillStyle = '#8a94a8'; ctx.beginPath(); ctx.arc(x + 7, y + 4, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff5a3a'; ctx.fillRect(x + 7 + e.face * 2 - 1, y + 3, 3, 1.5); ctx.fillStyle = '#6a7488'; ctx.fillRect(e.face > 0 ? x + 12 : x - 2, y + 7, 4, 10); ctx.strokeStyle = '#d8e0f0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(e.face > 0 ? x : x + 14, y + 8); ctx.lineTo(e.face > 0 ? x - 2 : x + 16, y - 4); ctx.stroke(); }
  ctx.restore();
}
function drawBoss(B) {
  const x = B.x, y = B.y, fl = B.hit > 0 && Math.floor(tAll * 30) % 2; ctx.save(); if (fl) ctx.filter = 'brightness(2.5)';
  if (B.st === 'dying') ctx.globalAlpha = Math.max(0, 1 - B.t / 1.8);
  if (B.i === 0) {
    const f = B.face; ctx.fillStyle = '#5a6474'; ctx.beginPath(); ctx.moveTo(x + 12 - f * 4, y + 10); ctx.lineTo(x + 12 - f * 22, y - 2 + Math.sin(tAll * 4) * 3); ctx.lineTo(x + 12 - f * 16, y + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a94a4'; rr(ctx, x + 3, y + 10, 18, 16, 4); ctx.fill(); ctx.fillStyle = '#6a7484'; ctx.fillRect(x + 5, y + 26, 5, 8); ctx.fillRect(x + 14, y + 26, 5, 8);
    ctx.fillStyle = '#a8b4c4'; ctx.beginPath(); ctx.arc(x + 12, y + 7, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#5a6474'; ctx.beginPath(); ctx.moveTo(x + 6, y + 2); ctx.lineTo(x + 3, y - 5); ctx.lineTo(x + 9, y + 1); ctx.moveTo(x + 18, y + 2); ctx.lineTo(x + 21, y - 5); ctx.lineTo(x + 15, y + 1); ctx.fill();
    ctx.fillStyle = B.st === 'wind' ? '#ffd34a' : '#ff5a3a'; ctx.fillRect(x + 12 + f * 2 - 2, y + 6, 4, 2);
    const sw = B.st === 'wind' ? -1.4 : B.st === 'slash' ? 0.9 : -0.4; ctx.save(); ctx.translate(x + 12 + f * 9, y + 14); ctx.scale(f, 1); ctx.rotate(sw); ctx.fillStyle = '#d8e0f0'; ctx.fillRect(0, -2, 28, 4); ctx.fillStyle = '#8a6a2a'; ctx.fillRect(-4, -3, 5, 6); ctx.restore();
    if (B.st === 'slash') { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 12 + f * 8, y + 14, 26, f > 0 ? -1 : PI - 0.9, f > 0 ? 0.9 : PI + 1); ctx.stroke(); }
  } else if (B.i === 1) {
    if (B.y > B.top + 2) { ctx.strokeStyle = 'rgba(230,230,255,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 15, TS * 2); ctx.lineTo(x + 15, y); ctx.stroke(); }
    ctx.strokeStyle = '#4a2a6a'; ctx.lineWidth = 2.5; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const a = Math.sin(tAll * 8 + i) * 2; ctx.beginPath(); ctx.moveTo(x + 15, y + 11); ctx.lineTo(x + 15 + s * (16 + i * 3), y + 2 + i * 4 + a); ctx.lineTo(x + 15 + s * (22 + i * 2), y + 16 + i * 4); ctx.stroke(); }
    const gr = ctx.createRadialGradient(x + 12, y + 6, 2, x + 15, y + 11, 18); gr.addColorStop(0, '#c88aff'); gr.addColorStop(1, '#3a1a5a'); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x + 15, y + 11, 15, 11, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff3a5a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 10 + i * 5, y + 14, 1.8, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.moveTo(x + 15, y + 2); ctx.lineTo(x + 18, y + 7); ctx.lineTo(x + 15, y + 9); ctx.lineTo(x + 12, y + 7); ctx.fill();
  } else {
    ctx.globalAlpha *= B.alpha; const f = B.face, fl2 = Math.sin(tAll * 6) * 2;
    ctx.fillStyle = '#1a0610'; ctx.beginPath(); ctx.moveTo(x + 9, y + 4); ctx.lineTo(x - 6 + fl2, y + 30); ctx.lineTo(x + 24 - fl2, y + 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a0a1a'; rr(ctx, x + 3, y + 8, 12, 18, 3); ctx.fill(); ctx.fillStyle = '#d8b0c0'; ctx.beginPath(); ctx.arc(x + 9, y + 5, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.moveTo(x + 4, y + 1); ctx.lineTo(x + 5, y - 5); ctx.lineTo(x + 7, y - 1); ctx.lineTo(x + 9, y - 6); ctx.lineTo(x + 11, y - 1); ctx.lineTo(x + 13, y - 5); ctx.lineTo(x + 14, y + 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff3a5a'; ctx.fillRect(x + 9 + f * 2 - 1.5, y + 4, 3, 1.5);
    if (B.st === 'cast') glow(ctx, x + 9 + f * 10, y + 12, 10, '#ff3a5a', 0.7);
  }
  ctx.restore();
}
function drawShot(s) {
  if (s.k === 'sword') { if (s.warn > 0) { ctx.globalAlpha = 0.3 + 0.3 * Math.sin(tAll * 30); ctx.fillStyle = '#d8d8ff'; ctx.fillRect(s.x - 1, TS * 2, 2, RHpx - TS * 4); ctx.globalAlpha = 1; } ctx.save(); ctx.translate(s.x, s.y); ctx.fillStyle = '#d8d8ff'; ctx.beginPath(); ctx.moveTo(-2, -12); ctx.lineTo(2, -12); ctx.lineTo(2, 6); ctx.lineTo(0, 10); ctx.lineTo(-2, 6); ctx.fill(); ctx.fillStyle = '#8a6a2a'; ctx.fillRect(-5, -14, 10, 3); ctx.restore(); return; }
  if (s.k === 'bone') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(tAll * 12); ctx.fillStyle = '#f0e8d8'; ctx.fillRect(-5, -1.5, 10, 3); ctx.beginPath(); ctx.arc(-5, 0, 2.5, 0, TAU); ctx.arc(5, 0, 2.5, 0, TAU); ctx.fill(); ctx.restore(); return; }
  if (s.k === 'wave') { ctx.fillStyle = s.c; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(s.x - 6, s.y + 6); ctx.quadraticCurveTo(s.x, s.y - 12, s.x + 6, s.y + 6); ctx.fill(); ctx.globalAlpha = 1; return; }
  glow(ctx, s.x, s.y, s.r * 2.4, s.c, 0.6); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = s.c; ctx.lineWidth = 1.5; ctx.stroke();
}
function drawPlayer() {
  const x = P.x, y = P.y, f = P.face; if (P.inv > 0 && P.dashT <= 0 && Math.floor(tAll * 16) % 2) return;
  const run = P.onG && Math.abs(P.vx) > 20, st = run ? Math.sin(tAll * 16) * 2.5 : 0;
  ctx.save(); ctx.translate(x + 5, y);
  // áo choàng
  ctx.fillStyle = has('dash') ? '#3a2a6a' : '#a82a3a'; ctx.beginPath(); ctx.moveTo(-1 * f, 5); ctx.quadraticCurveTo(-f * (8 + Math.abs(P.vx) / 30), 9 + Math.sin(tAll * 10) * 1.5, -f * (5 + Math.abs(P.vx) / 40), 14); ctx.lineTo(f * 1, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a3448'; ctx.fillRect(-3 + st * 0.4, 10, 2.5, 4); ctx.fillRect(0.5 - st * 0.4, 10, 2.5, 4);
  ctx.fillStyle = '#c8ccd8'; rr(ctx, -4, 4, 8, 7.5, 2); ctx.fill(); ctx.fillStyle = '#8a8ea0'; ctx.fillRect(-4, 8, 8, 1.2);
  ctx.fillStyle = '#d8dce8'; ctx.beginPath(); ctx.arc(0, 2.5, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a1a2a'; ctx.fillRect(f > 0 ? 0 : -4, 1.8, 4, 1.4);
  ctx.fillStyle = '#e8483a'; ctx.beginPath(); ctx.moveTo(-1, -1.5); ctx.quadraticCurveTo(-f * 6, -6, -f * 7, 0); ctx.lineTo(0, -0.5); ctx.fill();
  if (has('dj')) { ctx.fillStyle = '#5af0ff'; ctx.fillRect(-3 + st * 0.4, 13, 2.5, 1.2); ctx.fillRect(0.5 - st * 0.4, 13, 2.5, 1.2); }
  ctx.restore();
  // kiếm
  if (P.atkT > 0) {
    const [bx, by, bw, bh] = atkBox(), k = 1 - P.atkT / 0.18; ctx.strokeStyle = `rgba(255,255,255,${0.9 - k * 0.6})`; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
    const cx = P.x + 5, cy = P.y + 7;
    if (P.atkDir === 0) ctx.arc(cx, cy, 18, f > 0 ? -1.2 + k * 0.4 : PI - 0.8 + k * 0.4, f > 0 ? 1 + k * 0.2 : PI + 1.2 + k * 0.2);
    else if (P.atkDir < 0) ctx.arc(cx, cy, 16, PI + 0.3, TAU - 0.3); else ctx.arc(cx, cy, 16, 0.3, PI - 0.3);
    ctx.stroke(); ctx.strokeStyle = 'rgba(168,224,255,.5)'; ctx.lineWidth = 6; ctx.stroke(); ctx.lineCap = 'butt'; void bx; void by; void bw; void bh;
  } else { ctx.strokeStyle = '#d8e0f0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(P.x + 5 + f * 4, P.y + 9); ctx.lineTo(P.x + 5 + f * 9, P.y + 3); ctx.stroke(); }
  if (P.cling) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(P.face > 0 ? P.x - 2 : P.x + P.w, P.y + 4, 2, 6); }
}
function drawHud(ox, oy, RW_, RH_) {
  const x0 = ox + 6, y0 = oy + 8;
  for (let i = 0; i < P.max; i++) { heart(x0 + 7 + i * 13, y0 + 5, 4.2, i < P.hp ? '#ff4a5a' : 'rgba(255,255,255,.18)'); }
  txt(ctx, '💎 ' + gemCount() + '/' + CEN.gems, x0 + 2, y0 + 20, { size: 9, align: 'left', color: '#bff8ff', stroke: 'rgba(0,0,0,.6)', sw: 2.5 });
  let ax = x0 + 64; for (const k of ['dj', 'dash', 'claw']) { ctx.globalAlpha = has(k) ? 1 : 0.18; txt(ctx, ABIL[k].i, ax, y0 + 20, { size: 9 }); ax += 14; } ctx.globalAlpha = 1;
  if (R.boss && R.sealed) { const B = R.boss, w = Math.min(220, RW_ - 80), bx = ox + (RW_ - w) / 2, by = oy + RH_ - 16; ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(ctx, bx - 2, by - 2, w + 4, 8, 4); ctx.fill(); ctx.fillStyle = B.def.c; rr(ctx, bx, by, w * Math.max(0, B.hp / B.max), 4, 2); ctx.fill(); txt(ctx, T(B.def.n, B.def.e), ox + RW_ / 2, by - 8, { size: 9, color: '#fff', stroke: 'rgba(0,0,0,.7)', sw: 3 }); }
  if (R.banner > 0) { ctx.globalAlpha = Math.min(1, R.banner * 2, (2.2 - R.banner) * 4); txt(ctx, T(R.def.n, R.def.e), ox + RW_ / 2, oy + 30, { size: 14, color: '#ffe8c8', stroke: 'rgba(0,0,0,.7)', sw: 4 }); ctx.globalAlpha = 1; }
  if (toastT > 0) { toastT -= 1 / 60; ctx.globalAlpha = Math.min(1, toastT * 2); txt(ctx, toastS, ox + RW_ / 2, oy + RH_ * 0.32, { size: 11, color: '#fff', stroke: 'rgba(0,0,0,.8)', sw: 4, max: RW_ - 20 }); ctx.globalAlpha = 1; }
}
function drawMap(W, H) {
  ctx.fillStyle = 'rgba(6,4,14,.9)'; ctx.fillRect(0, 0, W, H);
  const cw = Math.min((W - 40) / MW, (H - 70) / MH / 0.6), chh = cw * 0.6, mx = (W - cw * MW) / 2, my = (H - chh * MH) / 2 + 10;
  txt(ctx, T('BẢN ĐỒ LÂU ĐÀI', 'CASTLE MAP') + ` · ${pct()}%`, W / 2, my - 18, { size: 13, color: '#ffe8c8' });
  for (const [k, r] of Object.entries(ROOMS)) {
    const [x, y] = k.split(',').map(Number), px = mx + x * cw, py = my + y * chh, vis = D.visited.includes(k);
    if (!vis) continue;
    const th = THEME[r.th]; ctx.fillStyle = th.wall; ctx.strokeStyle = shade(th.tile, 0.3); ctx.lineWidth = 2; rr(ctx, px + 3, py + 3, cw - 6, chh - 6, 4); ctx.fill(); ctx.stroke();
    // cửa
    ctx.fillStyle = th.wall; for (let j = 0; j < RH; j++) { if (x < MW - 1 && r.m[j][RW - 1] !== '#' && ROOMS[(x + 1) + ',' + y]) ctx.fillRect(px + cw - 5, py + chh * (j + 0.5) / RH - 2, 8, 4); }
    for (let i = 0; i < RW; i++) { if (r.m[RH - 1][i] !== '#' && ROOMS[x + ',' + (y + 1)]) ctx.fillRect(px + cw * (i + 0.5) / RW - 2, py + chh - 5, 4, 8); }
    let ic = ''; if (r.boss != null) ic = D.boss[r.boss] ? '' : '💀'; if (r.m.some((row) => row.includes('S'))) ic += '🗿';
    const left = r.m.some((row, yy) => [...row].some((ch, xx) => 'hDHC'.includes(ch) && !D.got.includes(k + '|' + xx + ',' + yy)));
    if (left) ic += '✦';
    if (ic) txt(ctx, ic, px + cw / 2, py + chh / 2 + 1, { size: Math.min(14, cw * 0.18) });
    if (k === R.k && Math.floor(tAll * 3) % 2) { ctx.fillStyle = '#ff5a6a'; ctx.beginPath(); ctx.arc(px + 4 + (P.x / RWpx) * (cw - 8), py + 4 + (P.y / RHpx) * (chh - 8), 4, 0, TAU); ctx.fill(); }
  }
  txt(ctx, (Hub.isTouch ? T('Chạm 🗺️ để đóng', 'Tap 🗺️ to close') : T('M / Tab để đóng', 'M / Tab to close')) + ` · ⏱ ${fmtTime(Math.floor(D.time))}`, W / 2, my + chh * MH + 18, { size: 10, color: 'rgba(255,255,255,.6)' });
}

// ---------- menu ----------
function startGame(fresh) {
  if (fresh) { Object.assign(D, { started: true, save: START, sx: 3 * TS, sy: 11 * TS, items: {}, got: [], broken: [], boss: [false, false, false], visited: [], time: 0, deaths: 0, max: 3, done: false }); sv.save(); }
  D.started = true; mode = 'play'; mapOpen = false; U.hide(); pad.show(true); $('pauseBtn').hidden = false; F.clear(); Hub.started();
  loadRoom(D.save); P = newPlayer(D.sx, D.sy);
  if (fresh) toast(T('Hãy tìm đường vào sâu trong lâu đài…', 'Find your way deep into the castle…'));
}
function showTitle() {
  mode = 'menu'; R = null; pad.show(false); $('pauseBtn').hidden = true; mapOpen = false;
  music.play({ id: 'title', bpm: 76, root: 98, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], seed: 12, lead: 'triangle', pad: 'sine', beat: 'k.......s.......', intensity: 0.7 });
  const cont = D.started;
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Lâu Đài Bí Ẩn', 'Secret Castle')}<small>${T('20 phòng · 3 năng lực · 3 trùm', '20 rooms · 3 abilities · 3 bosses')}</small></h1>
    <canvas class="u-hero" id="hero" width="300" height="120" aria-hidden="true"></canvas>
    ${cont ? `<div class="u-stats"><div><b>${pct()}%</b><small>${T('Hoàn thành', 'Completion')}</small></div><div><b>${fmtTime(Math.floor(D.time))}</b><small>${T('Thời gian', 'Time')}</small></div><div><b>${D.boss.filter(Boolean).length}/3</b><small>${T('Trùm', 'Bosses')}</small></div></div>` : ''}
    <div class="u-col">${DF.html(T('máu quái & sát thương', 'enemy HP & damage'))}${cont ? `<button class="btn pri" data-act="cont" data-focus>▶ ${T('Chơi tiếp', 'Continue')}</button><button class="btn" data-act="new">✦ ${T('Chơi mới', 'New game')}</button>` : `<button class="btn pri" data-act="new" data-focus>▶ ${T('Bắt đầu', 'Start')}</button>`}</div>
    <p class="u-keys">${Hub.isTouch ? T('Cần trái di chuyển (gạt lên/xuống để chém lên/xuống) · NHẢY · ⚔️ chém · LƯỚT · 🗺️ bản đồ', 'Left stick moves (push up/down to aim slashes) · JUMP · ⚔️ slash · DASH · 🗺️ map') : T('<kbd>←</kbd><kbd>→</kbd>/<kbd>A</kbd><kbd>D</kbd> đi · <kbd>Space</kbd>/<kbd>K</kbd> nhảy · <kbd>J</kbd>/<kbd>X</kbd> chém (giữ ↑/↓ để chém lên/xuống) · <kbd>L</kbd>/<kbd>Shift</kbd> lướt · <kbd>↓</kbd>+nhảy xuống sàn · <kbd>M</kbd> bản đồ', 'Arrows/A D move · Space/K jump · J/X slash (hold ↑/↓ to aim) · L/Shift dash · ↓+jump drop down · M map')}</p><div class="sp"></div>`);
  if (cont) U.root.querySelector('[data-act="new"]').dataset.act = 'newc';
  hero();
}
function hero() {
  const c = $('hero'); if (!c) return; const g = c.getContext('2d'), d = 2; c.width = 600; c.height = 240;
  const draw = () => { if (!c.isConnected) return; requestAnimationFrame(draw); const t = performance.now() / 1000; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, 300, 120);
    const sky = g.createLinearGradient(0, 0, 0, 120); sky.addColorStop(0, '#1a1438'); sky.addColorStop(1, '#3a2048'); g.fillStyle = sky; rr(g, 0, 0, 300, 120, 14); g.fill();
    g.fillStyle = '#f0e8c8'; g.beginPath(); g.arc(240, 30, 14, 0, TAU); g.fill(); g.fillStyle = '#1a1438'; g.beginPath(); g.arc(246, 26, 12, 0, TAU); g.fill();
    g.fillStyle = '#0c0a18'; const tw = (x, w, h) => { g.fillRect(x, 120 - h, w, h); for (let i = 0; i < w; i += 6) g.fillRect(x + i, 120 - h - 4, 3, 4); g.beginPath(); g.moveTo(x - 2, 120 - h - 4); g.lineTo(x + w / 2, 120 - h - 22); g.lineTo(x + w + 2, 120 - h - 4); g.fill(); };
    g.fillRect(70, 70, 160, 50); tw(60, 26, 70); tw(214, 26, 70); tw(132, 36, 92); tw(100, 18, 58); tw(182, 18, 58);
    for (const [x, y] of [[146, 50], [158, 50], [70, 66], [224, 66], [146, 80]]) { g.fillStyle = `rgba(255,200,100,${0.6 + 0.3 * Math.sin(t * 3 + x)})`; g.fillRect(x, y, 4, 7); }
    for (let i = 0; i < 4; i++) { const x = (t * 20 + i * 80) % 340 - 20, y = 30 + Math.sin(t * 2 + i) * 8; g.fillStyle = '#0c0a18'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y - 3 + Math.sin(t * 20 + i) * 3); g.lineTo(x - 2, y + 1); g.lineTo(x + 2, y + 1); g.lineTo(x + 6, y - 3 + Math.sin(t * 20 + i) * 3); g.fill(); }
  }; draw();
}
U.on('cont', () => startGame(false)); U.on('diff', (v) => { DF.set(+v); showTitle(); });
U.on('new', () => startGame(true));
U.on('newc', () => { U.show(`<div class="sp"></div><h2 class="u-h">${T('Xoá tiến trình và chơi lại từ đầu?', 'Erase progress and start over?')}</h2><div class="u-row"><button class="btn pri" data-act="new" data-focus>${T('Chơi mới', 'New game')}</button><button class="btn" data-act="home">${T('Huỷ', 'Cancel')}</button></div><div class="sp"></div>`); });
U.on('home', showTitle);
Hub.on('restart', () => { if (R) { P.dead = false; respawn(); } });
Hub.on('pause', () => { if (D.started) sv.save(); });
Hub.onBack(() => { if (mapOpen) { mapOpen = false; return true; } if (mode === 'menu' && !U.root.querySelector('.u-logo')) { showTitle(); return true; } return undefined; });
addEventListener('pointerdown', (e) => { if (mapOpen && mode === 'play' && !e.target.closest('.tp-btn')) mapOpen = false; });
Hub.loop(update, render, 120).start();
showTitle();
// [w25] Đua online: mọi người vào một lâu đài mới cùng độ khó; khám phá được nhiều % nhất trong thời gian đua (phá đảo = về đích).
// Tiến trình thật được cất riêng: trong lúc đua không ghi đè bản lưu, rời phòng thì trả lại nguyên vẹn.
let rcBak = null, rcDf = null;
const svSave = sv.save; sv.save = () => { if (!rcBak) svSave(); };
if (Hub.race) Hub.race.adapt({ modes: () => [0, 1, 2, 3].map((i) => [String(i), DF.label(i)]), mode: () => String(DF.i), dur: 600,
  load: (c) => { if (!rcBak) { rcBak = JSON.parse(JSON.stringify(D)); rcDf = DF.i; } if (c.mode != null) DF.set(+c.mode); startGame(true); },
  score: () => (R ? pct() : null), fmt: (v) => v + '%',
  leave: () => { if (!rcBak) return; for (const k of Object.keys(D)) delete D[k]; Object.assign(D, rcBak); rcBak = null; if (rcDf != null) DF.set(rcDf); rcDf = null; showTitle(); } });
window.__t = { get R() { return R; }, get P() { return P; }, get mode() { return mode; }, D, start: startGame, title: showTitle,
  go(k, x, y) { loadRoom(k); P.x = x * TS; P.y = y * TS; P.vx = P.vy = 0; }, give(k) { D.items[k] = true; }, god() { P.max = P.hp = 99; }, map(v) { mapOpen = v; } };
