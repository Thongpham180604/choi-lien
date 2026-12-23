// Siêu Trộm Bóng Đêm – lẻn vào toà nhà, né tầm nhìn lính gác và camera, lấy thẻ khoá, mở két, lấy kim cương rồi thoát ra.
import { Hub, T, $, clamp, lerp, rand, irand, pick, angDiff, easeOut, store, stage, keyboard, gamepads, touchPad, snd, music, fx, txt, rr, glow, sprite, shade, ui as mkUI, esc, fmtTime, difficulty } from './kit.js';
const DF = difficulty(); // w21: độ khó – tầm nhìn, tốc độ phát hiện và bước chạy của lính gác/camera
import { TS, FLOOR, WALL, LOCK, EXIT, CITIES, PER_CITY, generate, levelParams } from './gen.js';

const S = stage({ minW: 420, minH: 420, phone: { minW: 310, minH: 300 } });
const ctx = S.ctx, K = keyboard(), GP = gamepads(), F = fx(), U = mkUI($('ui'));
const pad = touchPad($('play'), [
  { side: 'l', items: [{ id: 'mv', kind: 'stick', label: T('đẩy hết cỡ để chạy', 'push fully to sprint') }] },
  { side: 'r', items: [{ kind: 'col', items: [{ id: 'smoke', kind: 'btn', label: '💨', cls: 'sm', aria: 'smoke' }, { id: 'decoy', kind: 'btn', label: '🔔', cls: 'sm', aria: 'decoy' }] }, { id: 'act', kind: 'btn', label: T('HẠ GỤC', 'TAKE<br>DOWN'), big: true, aria: 'takedown' }] }
]);
$('pauseBtn').style.display = 'none'; Hub.menuPos = 'tr'; // [w28] nút ☰ của Hub (cùng chỗ góc phải) thay nút tạm dừng riêng – chỉ một lối vào menu
const TAU = Math.PI * 2;
const CITY = [
  { n: 'Bảo Tàng Ánh Trăng', e: 'Moonlight Museum', floors: [['#5a4636', '#4e3d2f'], ['#d9d4c6', '#b9b3a3'], ['#6b2737', '#5c2130']], wall: '#2b2f45', wallTop: '#454b6b', corr: '#3b3a4a', acc: '#ffd36a' },
  { n: 'Ngân Hàng Kim Cương', e: 'Diamond Bank', floors: [['#2f4a5c', '#29414f'], ['#e8e6dc', '#cfcab8'], ['#24413a', '#1f3832']], wall: '#26303d', wallTop: '#3f5064', corr: '#33404a', acc: '#7fd6ff' },
  { n: 'Biệt Thự Sương Mù', e: 'Misty Manor', floors: [['#4d3524', '#433020'], ['#5b4a6e', '#4f4060'], ['#3a4a2f', '#334228']], wall: '#2c2433', wallTop: '#48394f', corr: '#352f3c', acc: '#c77dff' }
];
const UPG = [
  { id: 'smoke', n: 'Bom khói', e: 'Smoke bombs', d: '+1 bom khói mỗi phi vụ', de: '+1 smoke per heist', cost: [150, 350] },
  { id: 'decoy', n: 'Chuông mồi', e: 'Decoy bells', d: '+1 chuông mồi mỗi phi vụ', de: '+1 decoy per heist', cost: [120, 300] },
  { id: 'shoes', n: 'Giày êm', e: 'Soft shoes', d: 'Tiếng chân khi chạy nhỏ hơn 25%', de: 'Sprinting is 25% quieter', cost: [200, 420, 700] },
  { id: 'cloak', n: 'Áo choàng tối', e: 'Shadow cloak', d: 'Bị phát hiện chậm hơn 15%', de: 'Get spotted 15% slower', cost: [250, 520, 900] },
  { id: 'legs', n: 'Đôi chân nhanh', e: 'Quick feet', d: '+7% tốc độ di chuyển', de: '+7% move speed', cost: [180, 400] }
];
const sv = store('save', { done: {}, cash: 0, up: {}, cur: [0, 0], caught: 0, kos: 0 });
const D = sv.data;
const ul = (id) => D.up[id] || 0;
const starsAll = () => Object.values(D.done).reduce((s, d) => s + d.s, 0);
const cityOpen = (c) => c === 0 || (!!D.done[(c - 1) + '-' + (PER_CITY - 1)]);
const lvOpen = (c, l) => cityOpen(c) && (l === 0 || !!D.done[c + '-' + (l - 1)]);

let mode = 'menu', L = null, tAll = 0, mapCv = null, mapKey = '';

// ---------- nạp màn ----------
function startLevel(c, l) {
  const p = levelParams(c, l), lv = generate(p);
  const st = lv.ents.find((e) => e.t === 'start');
  L = {
    c, l, p, lv, g: lv.g.slice(), W: lv.W, H: lv.H, t: 0,
    P: { x: (st.x + 0.5) * TS, y: (st.y + 0.5) * TS, r: 10, ang: 0, vx: 0, vy: 0, sprint: false, step: 0, noiseT: 0, inSmoke: false, walk: 0 },
    guards: lv.ents.filter((e) => e.t === 'guard').map((e) => ({ x: (e.x + 0.5) * TS, y: (e.y + 0.5) * TS, wp: e.wp.map(([x, y]) => [(x + 0.5) * TS, (y + 0.5) * TS]), stops: e.stops.map(([x, y]) => [(x + 0.5) * TS, (y + 0.5) * TS]), wi: 1, ang: 0, st: 'patrol', sus: 0, wait: 0, path: null, look: 0, ko: false, spd: (62 + p.d * 22) * DF.d.spd, poly: [] })),
    cams: lv.ents.filter((e) => e.t === 'cam').map((e) => ({ x: (e.x + 0.5) * TS, y: (e.y + 0.5) * TS, base: e.base, sweep: e.sweep, sp: e.sp, ang: e.base, sus: 0, poly: [] })),
    lasers: lv.ents.filter((e) => e.t === 'laser').map((e) => ({ ...e, on: true })),
    items: lv.ents.filter((e) => ['loot', 'key', 'diamond'].includes(e.t)).map((e) => ({ ...e, px: (e.x + 0.5) * TS, py: (e.y + 0.5) * TS, got: false })),
    exit: lv.ents.find((e) => e.t === 'exit'),
    hasKey: false, hasDia: false, loot: 0, lootAll: 0, alarm: 0, alarmed: false, kos: 0, smokes: [], decoys: [], gSmoke: 1 + ul('smoke'), gDecoy: 1 + ul('decoy'), lastSeen: null, state: 'play', stT: 0, cam: { x: 0, y: 0 }, seen: 0, msg: null
  };
  L.lootAll = L.items.filter((i) => i.t === 'loot').reduce((s, i) => s + i.v, 0);
  L.cam.x = L.P.x; L.cam.y = L.P.y;
  for (const g of L.guards) {
    // bắt đầu ở điểm tuần tra xa người chơi nhất để không bị lộ ngay
    let bi = 0, bd = -1; g.wp.forEach(([x, y], i) => { const d = Math.hypot(x - L.P.x, y - L.P.y); if (d > bd) { bd = d; bi = i; } });
    if (bd > Math.hypot(g.x - L.P.x, g.y - L.P.y)) { [g.x, g.y] = g.wp[bi]; g.wi = (bi + 1) % g.wp.length; }
    const [tx, ty] = g.wp[g.wi] || g.wp[0]; g.ang = Math.atan2(ty - g.y, tx - g.x);
  }
  L.grace = 2.5;
  D.cur = [c, l]; sv.save();
  buildMap();
  mode = 'play'; U.hide(); pad.show(true); $('pauseBtn').hidden = false; F.clear();
  Hub.started();
  music.play({ id: 'sneak' + c, bpm: 84 + c * 4, root: [98, 87.3, 110][c], scale: [0, 2, 3, 7, 8], prog: [0, 3, 0, 4], seed: 70 + c, lead: 'triangle', pad: 'sine', beat: 'k.......k.s.....', bass: 'x...x...x...x.x.', intensity: 0.7 });
  if (c === 0 && l === 0) L.msg = { t: 6, s: Hub.isTouch ? T('Lấy thẻ khoá 🔑 → mở két → lấy 💎 → về lối thoát. Né vùng sáng của lính gác!', 'Grab the 🔑 card → open the vault → take the 💎 → escape. Stay out of the guards\' light!') : T('Lấy thẻ 🔑 → mở két → lấy 💎 → thoát. Shift chạy (ồn), Space hạ gục từ phía sau.', 'Get the 🔑 → open vault → take 💎 → escape. Shift sprints (noisy), Space takes down from behind.') };
}
const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= L.W || ty >= L.H ? WALL : L.g[ty * L.W + tx]);
const blocks = (v) => v === WALL || v === LOCK || v === EXIT;
const roomOf = (px, py) => { const tx = Math.floor(px / TS), ty = Math.floor(py / TS); return L.lv.rooms.find((R) => tx >= R.x && tx < R.x + R.w && ty >= R.y && ty < R.y + R.h); };

// ---------- bản đồ vẽ sẵn ----------
function buildMap() {
  const sc = Math.min(2.5, S.k * S.dpr), key = L.c + ':' + L.l + ':' + sc + ':' + L.hasKey;
  if (mapKey === key && mapCv) return; mapKey = key;
  const th = CITY[L.c], W = L.W * TS, H = L.H * TS;
  mapCv = sprite(W, H, (g) => {
    g.fillStyle = '#0a0a14'; g.fillRect(0, 0, W, H);
    // sàn
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      const v = at(x, y); if (blocks(v) && v !== LOCK) continue;
      const R = L.lv.rooms.find((Q) => x >= Q.x && x < Q.x + Q.w && y >= Q.y && y < Q.y + Q.h);
      const X = x * TS, Y = y * TS;
      if (R) {
        const fl = R.kind === 'vault' ? ['#3b3f52', '#33374a'] : th.floors[R.floor];
        if (R.kind === 'vault' || R.floor === 1) { g.fillStyle = (x + y) % 2 ? fl[0] : fl[1]; g.fillRect(X, Y, TS, TS); }
        else if (R.floor === 0) { g.fillStyle = fl[0]; g.fillRect(X, Y, TS, TS); g.fillStyle = fl[1]; for (let k = 0; k < 4; k++) g.fillRect(X, Y + k * 8 + 7, TS, 1.2); g.fillRect(X + ((y * 13) % 4) * 8, Y, 1.2, TS); }
        else { g.fillStyle = fl[0]; g.fillRect(X, Y, TS, TS); g.fillStyle = fl[1]; g.fillRect(X + 4, Y + 4, TS - 8, TS - 8); g.fillStyle = 'rgba(255,220,150,.06)'; g.fillRect(X + 14, Y + 14, 4, 4); }
      } else { g.fillStyle = th.corr; g.fillRect(X, Y, TS, TS); g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(X + 1, Y + 1, TS - 2, TS - 2); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X + 14, Y + 4, 4, TS - 8); }
    }
    // thảm phòng két + bóng tối phòng tắt đèn
    for (const R of L.lv.rooms) {
      if (R.kind === 'vault') { g.strokeStyle = th.acc; g.globalAlpha = 0.35; g.lineWidth = 3; g.strokeRect(R.x * TS + 6, R.y * TS + 6, R.w * TS - 12, R.h * TS - 12); g.globalAlpha = 1; }
      else if (R.floor === 2) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(R.x * TS + 10, R.y * TS + 10, R.w * TS - 20, R.h * TS - 20); }
      // đồ đạc: bệ trưng bày / bàn
      if (R.kind !== 'vault' && R.w >= 5 && R.h >= 4) { const n = Math.min(3, Math.floor(R.w / 3)); for (let k = 0; k < n; k++) { const fx2 = (R.x + 1 + k * 2.6) * TS, fy = (R.y + 0.15) * TS; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(fx2 + 3, fy + 5, TS - 6, 12); g.fillStyle = shade(th.wallTop, 0.25); rr(g, fx2 + 2, fy + 1, TS - 4, 12, 3); g.fill(); g.fillStyle = pick(['#c77dff', '#ffd36a', '#7fd6ff', '#ff8a8a']); g.beginPath(); g.arc(fx2 + TS / 2, fy + 6, 3, 0, 7); g.fill(); } }
    }
    // tường có chiều cao giả
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      const v = at(x, y); const X = x * TS, Y = y * TS;
      if (v === WALL) {
        const open = (dx, dy) => !blocks(at(x + dx, y + dy));
        const roof = shade(th.wall, -0.5);
        g.fillStyle = roof; g.fillRect(X, Y, TS, TS);
        g.fillStyle = 'rgba(255,255,255,.025)'; if ((x * 7 + y * 3) % 5 === 0) g.fillRect(X + 6, Y + 6, TS - 12, TS - 12);
        // mép mái sáng ở cạnh giáp sàn
        g.fillStyle = th.wallTop;
        if (open(0, -1)) g.fillRect(X, Y, TS, 3); if (open(-1, 0)) g.fillRect(X, Y, 3, TS); if (open(1, 0)) g.fillRect(X + TS - 3, Y, 3, TS);
        if (open(0, 1)) { g.fillStyle = th.wall; g.fillRect(X, Y + TS - 12, TS, 12); g.fillStyle = shade(th.wall, 0.18); g.fillRect(X, Y + TS - 12, TS, 2); g.fillStyle = th.wallTop; g.fillRect(X, Y + TS - 15, TS, 3); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(X, Y + TS, TS, 7); }
      } else if (v === LOCK && !L.hasKey) {
        g.fillStyle = '#5b6170'; g.fillRect(X, Y, TS, TS); g.fillStyle = '#8b93a6'; g.fillRect(X + 3, Y + 3, TS - 6, TS - 6); g.fillStyle = '#ff4f6a'; g.fillRect(X + 12, Y + 12, 8, 8); g.fillStyle = 'rgba(0,0,0,.3)'; for (let k = 0; k < 3; k++) g.fillRect(X + 3, Y + 6 + k * 8, TS - 6, 1.5);
      } else if (v === EXIT) {
        g.fillStyle = '#1c3a2c'; g.fillRect(X, Y, TS, TS); g.strokeStyle = '#3ddc97'; g.lineWidth = 2; g.strokeRect(X + 3, Y + 3, TS - 6, TS - 6);
      }
    }
    g.fillStyle = 'rgba(6,8,28,.28)'; g.fillRect(0, 0, W, H);
    // phòng tối
    for (const R of L.lv.rooms) if (R.dark) { g.fillStyle = 'rgba(4,4,14,.5)'; g.fillRect(R.x * TS, R.y * TS, R.w * TS, R.h * TS); }
  }, sc);
}

// ---------- tầm nhìn ----------
function rayDist(x, y, a, max) {
  // DDA trên lưới ô, có tính mây khói
  const dx = Math.cos(a), dy = Math.sin(a);
  let tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  let tMaxX = dx ? ((dx > 0 ? (tx + 1) * TS - x : x - tx * TS) / Math.abs(dx)) : 1e9, tMaxY = dy ? ((dy > 0 ? (ty + 1) * TS - y : y - ty * TS) / Math.abs(dy)) : 1e9;
  const tdx = dx ? TS / Math.abs(dx) : 1e9, tdy = dy ? TS / Math.abs(dy) : 1e9;
  let d = 0;
  while (d < max) {
    if (tMaxX < tMaxY) { d = tMaxX; tMaxX += tdx; tx += sx; } else { d = tMaxY; tMaxY += tdy; ty += sy; }
    if (blocks(at(tx, ty))) break;
  }
  d = Math.min(d, max);
  for (const s of L.smokes) { const ox = s.x - x, oy = s.y - y, proj = ox * dx + oy * dy; if (proj < 0) continue; const perp2 = ox * ox + oy * oy - proj * proj, r2 = s.r * s.r; if (perp2 < r2) { const hit = proj - Math.sqrt(r2 - perp2); if (hit < d) d = Math.max(0, hit); } }
  return d;
}
function visionPoly(o, half, range) {
  const pts = [[o.x, o.y]], n = 22;
  for (let k = 0; k <= n; k++) { const a = o.ang - half + (2 * half * k) / n, d = rayDist(o.x, o.y, a, range); pts.push([o.x + Math.cos(a) * d, o.y + Math.sin(a) * d]); }
  return pts;
}
function canSee(o, half, range) {
  const P = L.P; if (P.inSmoke) return 0;
  const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy);
  const R = roomOf(P.x, P.y), dark = R && R.dark;
  const rng = range * (dark ? (P.sprint ? 0.7 : 0.52) : 1);
  if (d > rng + P.r) return 0;
  if (Math.abs(angDiff(o.ang, Math.atan2(dy, dx))) > half + 0.08) return d < 26 ? 1 : 0;
  if (rayDist(o.x, o.y, Math.atan2(dy, dx), d) < d - P.r * 0.8) return 0;
  return 1 - (d / (rng + P.r)) * 0.6;
}

// ---------- tìm đường ----------
function pathTo(sx, sy, tx, ty) {
  const W = L.W, H = L.H, s = Math.floor(sy / TS) * W + Math.floor(sx / TS), t = Math.floor(ty / TS) * W + Math.floor(tx / TS);
  if (blocks(L.g[t])) return null;
  const prev = new Int32Array(W * H).fill(-1), q = [s]; prev[s] = s;
  for (let k = 0; k < q.length; k++) { const c = q[k]; if (c === t) break; const x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev[n] >= 0 || blocks(L.g[n])) continue; prev[n] = c; q.push(n); } }
  if (prev[t] < 0) return null;
  const out = []; for (let c = t; c !== s; c = prev[c]) out.push([(c % W + 0.5) * TS, (((c / W) | 0) + 0.5) * TS]);
  return out.reverse();
}

// ---------- người chơi ----------
function circleMove(o, dx, dy) {
  const step = (ax, ay) => {
    o.x += ax; o.y += ay;
    const x0 = Math.floor((o.x - o.r) / TS), x1 = Math.floor((o.x + o.r) / TS), y0 = Math.floor((o.y - o.r) / TS), y1 = Math.floor((o.y + o.r) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!blocks(at(tx, ty))) continue;
      const cx = clamp(o.x, tx * TS, tx * TS + TS), cy = clamp(o.y, ty * TS, ty * TS + TS), ddx = o.x - cx, ddy = o.y - cy, d = Math.hypot(ddx, ddy);
      if (d < o.r) { if (d > 0.001) { o.x = cx + ddx / d * o.r; o.y = cy + ddy / d * o.r; } else { o.x -= ax; o.y -= ay; } if (at(tx, ty) === EXIT) o.touchExit = true; if (at(tx, ty) === LOCK) o.touchLock = true; }
    }
  };
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6) || 1;
  for (let i = 0; i < n; i++) step(dx / n, dy / n);
}
function input() {
  const g = GP.poll()[0], st = pad.stick('mv');
  let x = (K.held('KeyD', 'ArrowRight') ? 1 : 0) - (K.held('KeyA', 'ArrowLeft') ? 1 : 0), y = (K.held('KeyS', 'ArrowDown') ? 1 : 0) - (K.held('KeyW', 'ArrowUp') ? 1 : 0);
  let sprint = K.held('ShiftLeft', 'ShiftRight');
  if (st.on) { x = st.x; y = st.y; sprint = st.m > 0.92; }
  if (g && (g.x || g.y)) { x = g.x; y = g.y; sprint = g.rt || g.rb || Math.hypot(g.x, g.y) > 0.97 && g.lb; }
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  return { x, y, sprint: sprint && m > 0.1, act: K.hit('Space', 'KeyE', 'Enter') || pad.tap('act') || !!(g && g.hit('a')), smoke: K.hit('KeyQ') || pad.tap('smoke') || !!(g && g.hit('x2')), decoy: K.hit('KeyF') || pad.tap('decoy') || !!(g && g.hit('y2')) };
}
function updatePlayer(dt) {
  const P = L.P, inp = input();
  const spd = (inp.sprint ? 158 : 92) * (1 + ul('legs') * 0.07);
  P.vx = lerp(P.vx, inp.x * spd, 1 - Math.exp(-dt * 16)); P.vy = lerp(P.vy, inp.y * spd, 1 - Math.exp(-dt * 16));
  P.sprint = inp.sprint;
  P.touchExit = false; P.touchLock = false;
  circleMove(P, P.vx * dt, P.vy * dt);
  const sp = Math.hypot(P.vx, P.vy);
  if (sp > 10) { P.ang = Math.atan2(P.vy, P.vx); P.walk += sp * dt * 0.09; }
  // tiếng động khi chạy
  P.noiseT -= dt;
  if (P.sprint && sp > 80 && P.noiseT <= 0) { P.noiseT = 0.32; noise(P.x, P.y, 125 * (1 - ul('shoes') * 0.25), false); snd.noise(0.05, { vol: 0.05, freq: 700 }); }
  else if (sp > 30 && Math.floor(P.walk) !== P.step) { P.step = Math.floor(P.walk); if (P.step % 2 === 0) snd.noise(0.03, { vol: 0.015, freq: 400 }); }
  P.inSmoke = L.smokes.some((s) => Math.hypot(s.x - P.x, s.y - P.y) < s.r * 0.85);
  // nhặt đồ
  for (const it of L.items) {
    if (it.got || Math.hypot(it.px - P.x, it.py - P.y) > 20) continue;
    it.got = true;
    if (it.t === 'loot') { L.loot += it.v; snd.coin(); F.text(it.px, it.py - 10, '+$' + it.v * 100, '#7dffb0', 13); F.burst(it.px, it.py, ['#7dffb0', '#ffd36a'], 10, 90, { g: 0, life: 0.4, r: 2 }); }
    else if (it.t === 'key') { L.hasKey = true; snd.power(); F.text(it.px, it.py - 12, T('Thẻ khoá!', 'Keycard!'), '#7fd6ff', 14); for (const [x, y] of L.lv.locks) { L.g[y * L.W + x] = FLOOR; F.burst((x + 0.5) * TS, (y + 0.5) * TS, ['#7dffb0', '#fff'], 10, 100, { g: 0, kind: 'sq', r: 2.5 }); } buildMap(); Hub.toast('🔓 ' + T('Két đã mở khoá', 'Vault unlocked')); }
    else if (it.t === 'diamond') { L.hasDia = true; snd.win(); F.burst(it.px, it.py, ['#9ff5ff', '#fff', '#c77dff'], 30, 200, { g: 0 }); F.ring(it.px, it.py, '#9ff5ff', 60, 0.5, 4); F.text(it.px, it.py - 14, T('Kim cương!', 'Diamond!'), '#9ff5ff', 16); Hub.toast('💎 ' + T('Chạy ra lối thoát!', 'Head for the exit!')); music.intensity = 1; }
  }
  if (P.touchExit && L.hasDia) escape();
  if (P.touchLock && !L.hasKey && !L.lockMsg) { L.lockMsg = 3; L.msg = { t: 3, s: T('Cửa két khoá – tìm thẻ khoá 🔑', 'The vault is locked – find the 🔑 keycard') }; }
  L.lockMsg = Math.max(0, (L.lockMsg || 0) - dt);
  // hạ gục
  const tg = takedownTarget();
  pad.el && pad.el.querySelector('[aria-label="takedown"]') && pad.el.querySelector('[aria-label="takedown"]').classList.toggle('off', !tg);
  if (inp.act && tg) { tg.ko = true; tg.st = 'ko'; L.kos++; D.kos++; snd.hit(); snd.tone(160, 0.2, { type: 'triangle', vol: 0.15, slide: 80 }); F.burst(tg.x, tg.y, ['#fff', '#ffd36a'], 12, 120, { g: 0, kind: 'spark', life: 0.4 }); F.shake(3, 0.15); if (D.kos >= 25) Hub.unlock('ko25'); }
  if (inp.smoke && L.gSmoke > 0) { L.gSmoke--; L.smokes.push({ x: P.x, y: P.y, r: 6, R: 74, t: 6 }); snd.noise(0.6, { vol: 0.15, freq: 500, slide: 200 }); }
  if (inp.decoy && L.gDecoy > 0) {
    L.gDecoy--; const d = rayDist(P.x, P.y, P.ang, 150) - 12; const dx = P.x + Math.cos(P.ang) * d, dy = P.y + Math.sin(P.ang) * d;
    L.decoys.push({ x0: P.x, y0: P.y, x: dx, y: dy, t: 0, ring: 0 }); snd.tone(900, 0.1, { type: 'triangle', vol: 0.08 });
  }
}
function takedownTarget() {
  const P = L.P;
  for (const g of L.guards) {
    if (g.ko || g.st === 'chase') continue;
    const d = Math.hypot(g.x - P.x, g.y - P.y); if (d > 40) continue;
    const behind = Math.abs(angDiff(g.ang, Math.atan2(P.y - g.y, P.x - g.x))) > 1.75;
    if (behind || g.st === 'stun') return g;
  }
  return null;
}
function noise(x, y, R, decoy) {
  F.ring(x, y, decoy ? '#ffd36a' : 'rgba(255,255,255,.5)', R, 0.5, 2);
  for (const g of L.guards) {
    if (g.ko || g.st === 'chase') continue;
    if (Math.hypot(g.x - x, g.y - y) < R) { g.st = 'investigate'; g.target = [x, y]; g.path = pathTo(g.x, g.y, x, y); g.sus = Math.max(g.sus, 0.3); g.wait = 0; }
  }
}
function raiseAlarm(x, y) {
  if (!L.alarmed) { Hub.toast('🚨 ' + T('Báo động!', 'Alarm!')); }
  L.alarmed = true; L.alarm = 10; L.lastSeen = [x, y];
  snd.tone(880, 0.25, { type: 'square', vol: 0.08 }); snd.tone(660, 0.25, { type: 'square', vol: 0.08, delay: 0.25 });
  for (const g of L.guards) if (!g.ko) { g.st = 'chase'; g.path = null; g.repath = 0; }
  music.play({ id: 'alarm', bpm: 150, root: 110, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 0, 6], seed: 9, lead: 'sawtooth', beat: 'k.k.s.k.k.k.s.k.' });
}

// ---------- lính gác ----------
function updateGuard(g, dt) {
  if (g.ko) return;
  const P = L.P;
  const seen = canSee(g, 0.62, 205 * Math.sqrt(DF.d.vis));
  const det = (L.grace > 0 ? 0 : 1) * (1.05 + L.p.d * 0.9) * DF.d.vis * (1 - ul('cloak') * 0.15) * (P.sprint ? 1.3 : 1);
  if (seen) { g.sus = Math.min(1, g.sus + seen * det * dt); g.lastP = [P.x, P.y]; L.seen += dt; } else g.sus = Math.max(0, g.sus - dt * (g.st === 'chase' ? 0.05 : 0.18));
  if (seen && g.sus >= 1 && g.st !== 'chase') raiseAlarm(P.x, P.y);
  if (seen && g.st === 'chase') L.lastSeen = [P.x, P.y];
  if (seen && g.sus > 0.3 && g.st !== 'chase' && g.st !== 'sus') { g.st = 'sus'; g.wait = 0.5; snd.tone(520, 0.12, { type: 'triangle', vol: 0.08, slide: 780 }); }
  let speed = g.spd, tx = null, ty = null;
  if (g.st === 'patrol') {
    const [wx, wy] = g.wp[g.wi];
    if (g.wait > 0) { g.wait -= dt; g.ang += Math.sin(tAll * 1.6 + g.x) * dt * 1.4; return; }
    tx = wx; ty = wy;
    if (Math.hypot(wx - g.x, wy - g.y) < 3) { g.wi = (g.wi + 1) % g.wp.length; if (g.stops.some(([sx, sy]) => Math.hypot(sx - wx, sy - wy) < 4)) g.wait = rand(1, 2.2); }
  } else if (g.st === 'sus') {
    g.wait -= dt; const [lx, ly] = g.lastP || [P.x, P.y];
    const a = Math.atan2(ly - g.y, lx - g.x); g.ang += clamp(angDiff(g.ang, a), -dt * 4, dt * 4);
    if (g.wait <= 0) { g.st = 'investigate'; g.target = [lx, ly]; g.path = pathTo(g.x, g.y, lx, ly); }
    return;
  } else if (g.st === 'investigate' || g.st === 'search') {
    speed = g.spd * 1.05;
    if (g.path && g.path.length) { [tx, ty] = g.path[0]; if (Math.hypot(tx - g.x, ty - g.y) < 4) g.path.shift(); }
    else { g.look = (g.look || 0) + dt; g.ang += dt * 2.2; if (g.look > 2.6) { g.look = 0; g.st = 'return'; g.path = pathTo(g.x, g.y, g.wp[g.wi][0], g.wp[g.wi][1]); } return; }
  } else if (g.st === 'return') {
    if (g.path && g.path.length) { [tx, ty] = g.path[0]; if (Math.hypot(tx - g.x, ty - g.y) < 4) g.path.shift(); } else { g.st = 'patrol'; return; }
  } else if (g.st === 'chase') {
    speed = g.spd * 1.75 + 20;
    g.repath -= dt;
    const tgt = seen ? [P.x, P.y] : L.lastSeen || [P.x, P.y];
    if (seen && rayDist(g.x, g.y, Math.atan2(P.y - g.y, P.x - g.x), Math.hypot(P.x - g.x, P.y - g.y)) >= Math.hypot(P.x - g.x, P.y - g.y) - 2) { tx = P.x; ty = P.y; }
    else { if (g.repath <= 0 || !g.path) { g.repath = 0.5; g.path = pathTo(g.x, g.y, tgt[0], tgt[1]); } if (g.path && g.path.length) { [tx, ty] = g.path[0]; if (Math.hypot(tx - g.x, ty - g.y) < 4) g.path.shift(); } else if (L.alarm <= 0) { g.st = 'search'; g.path = null; g.look = 0; } }
    if (Math.hypot(P.x - g.x, P.y - g.y) < P.r + 11 && !P.inSmoke) caught(g);
  }
  if (tx != null) {
    const a = Math.atan2(ty - g.y, tx - g.x); g.ang += clamp(angDiff(g.ang, a), -dt * 6, dt * 6);
    const d = Math.hypot(tx - g.x, ty - g.y), s = Math.min(d, speed * dt);
    const o = { x: g.x, y: g.y, r: 9 }; circleMove(o, Math.cos(a) * s, Math.sin(a) * s); g.x = o.x; g.y = o.y; g.walk = (g.walk || 0) + s * 0.09;
  }
}
function updateCam(c, dt) {
  c.ang = c.base + Math.sin(tAll * c.sp) * c.sweep;
  const s = canSee(c, 0.42, 230 * Math.sqrt(DF.d.vis));
  if (s) { c.sus = Math.min(1, c.sus + s * 2.4 * (1 - ul('cloak') * 0.15) * dt); if (c.sus >= 1) { raiseAlarm(L.P.x, L.P.y); c.sus = 0.6; } }
  else c.sus = Math.max(0, c.sus - dt * 0.5);
}
function caught(g) {
  if (L.state !== 'play') return;
  L.state = 'caught'; L.stT = 1.4; D.caught++; sv.save();
  snd.lose(); F.shake(8, 0.4); F.flash('#ff2a4a', 0.25); Hub.vibrate([40, 40, 80]);
  F.text(g.x, g.y - 30, T('Bắt được rồi!', 'Gotcha!'), '#ff6b7a', 18, 1.4);
}
function escape() {
  if (L.state !== 'play') return;
  L.state = 'escape'; L.stT = 1.2; snd.win(); F.flash('#3ddc97', 0.2);
}

// ---------- vòng lặp ----------
function update(dt) {
  tAll += dt; F.update(dt);
  if (mode !== 'play' || !L) { K.end(); pad.end(); return; }
  if (L.msg) { L.msg.t -= dt; if (L.msg.t <= 0) L.msg = null; }
  if (L.state !== 'play') { L.stT -= dt; if (L.stT <= 0) { if (L.state === 'caught') showFail(); else showWin(); } K.end(); pad.end(); return; }
  L.t += dt; L.grace -= dt;
  updatePlayer(dt);
  for (const g of L.guards) updateGuard(g, dt);
  for (const c of L.cams) updateCam(c, dt);
  for (const z of L.lasers) {
    const k = ((tAll + z.ph) % z.per) / z.per; z.on = k < 0.62; z.warn = k > 0.9;
    if (z.on) { const P = L.P, x0 = (z.x0 + (z.x0 === z.x1 ? 0.5 : 0)) * TS, y0 = (z.y0 + (z.y0 === z.y1 ? 0.5 : 0)) * TS, x1 = (z.x1 + (z.x0 === z.x1 ? 0.5 : 1)) * TS, y1 = (z.y1 + (z.y0 === z.y1 ? 0.5 : 1)) * TS; if (P.x + P.r * 0.6 > Math.min(x0, x1) - 3 && P.x - P.r * 0.6 < Math.max(x0, x1) + 3 && P.y + P.r * 0.6 > Math.min(y0, y1) - 3 && P.y - P.r * 0.6 < Math.max(y0, y1) + 3) { if (!z.trip) { z.trip = 1; raiseAlarm(P.x, P.y); } } else z.trip = 0; }
  }
  for (const s of L.smokes) { s.t -= dt; s.r = s.t > 5.4 ? lerp(s.r, s.R, 1 - Math.exp(-dt * 8)) : s.t < 1 ? s.R * s.t : s.R; if (Math.random() < 0.5) F.add({ x: s.x + rand(-s.r, s.r) * 0.7, y: s.y + rand(-s.r, s.r) * 0.7, kind: 'smoke', c: 'rgba(200,205,225,.5)', r: rand(10, 18), life: 0.9, vx: rand(-10, 10), vy: rand(-10, 10) }); }
  L.smokes = L.smokes.filter((s) => s.t > 0);
  for (const d of L.decoys) { d.t += dt; if (d.t > 0.45 && d.ring <= 0) { d.ring = 0.8; noise(d.x, d.y, 230, true); snd.tone(1320, 0.3, { type: 'sine', vol: 0.12 }); snd.tone(1760, 0.4, { type: 'sine', vol: 0.08, delay: 0.1 }); } else if (d.ring > 0) d.ring -= dt; }
  L.decoys = L.decoys.filter((d) => d.t < 4);
  if (L.alarm > 0) { L.alarm -= dt; if (L.alarm <= 0) { for (const g of L.guards) if (g.st === 'chase') { g.st = 'search'; g.path = L.lastSeen ? pathTo(g.x, g.y, ...L.lastSeen) : null; g.look = 0; } music.play({ id: 'sneak' + L.c, bpm: 84 + L.c * 4, root: [98, 87.3, 110][L.c], scale: [0, 2, 3, 7, 8], prog: [0, 3, 0, 4], seed: 70 + L.c, lead: 'triangle', pad: 'sine', beat: 'k.......k.s.....', bass: 'x...x...x...x.x.', intensity: 0.8 }); } }
  // camera
  const P = L.P;
  L.cam.x = lerp(L.cam.x, P.x + P.vx * 0.3, 1 - Math.exp(-dt * 6)); L.cam.y = lerp(L.cam.y, P.y + P.vy * 0.3, 1 - Math.exp(-dt * 6));
  const mw = L.W * TS, mh = L.H * TS;
  const mx = 30, myT = 64, myB = 30;
  L.cam.x = mw + mx * 2 > S.W ? clamp(L.cam.x, S.W / 2 - mx, mw - S.W / 2 + mx) : mw / 2; L.cam.y = mh + myT + myB > S.H ? clamp(L.cam.y, S.H / 2 - myT, mh - S.H / 2 + myB) : mh / 2 - (myT - myB) / 2;
  K.end(); pad.end();
}

// ---------- vẽ ----------
function render() {
  S.begin();
  const W = S.W, H = S.H;
  ctx.fillStyle = '#07070f'; ctx.fillRect(0, 0, W, H);
  if (!L) { drawMenuBg(); return; }
  const [shx, shy] = F.offset();
  ctx.save(); ctx.translate(Math.round((W / 2 - L.cam.x + shx) * S.k * S.dpr) / (S.k * S.dpr), Math.round((H / 2 - L.cam.y + shy) * S.k * S.dpr) / (S.k * S.dpr));
  ctx.drawImage(mapCv, 0, 0, L.W * TS, L.H * TS);
  const th = CITY[L.c];
  // lối thoát
  { const e = L.exit, x = (e.x + 0.5) * TS, y = (e.y + 0.5) * TS; if (L.hasDia) glow(ctx, x, y, 50 + Math.sin(tAll * 5) * 8, 'rgba(61,220,151,.7)'); txt(ctx, '⇱', x, y, { size: 18, color: L.hasDia ? '#7dffb0' : '#3d6b56' }); }
  // tia laser
  for (const z of L.lasers) {
    const vert = z.x0 === z.x1, x0 = (z.x0 + (vert ? 0.5 : 0)) * TS, y0 = (z.y0 + (vert ? 0 : 0.5)) * TS, x1 = (z.x1 + (vert ? 0.5 : 1)) * TS, y1 = (z.y1 + (vert ? 1 : 0.5)) * TS;
    ctx.fillStyle = '#555a6e'; ctx.fillRect(x0 - 4, y0 - 4, 8, 8); ctx.fillRect(x1 - 4, y1 - 4, 8, 8);
    if (z.on) { ctx.strokeStyle = 'rgba(255,50,80,.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.stroke(); }
    else if (z.warn) { ctx.strokeStyle = 'rgba(255,50,80,.4)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); }
  }
  // đồ vật
  for (const it of L.items) {
    if (it.got) continue; const x = it.px, y = it.py + Math.sin(tAll * 3 + it.x) * 1.5;
    if (it.t === 'loot') { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, it.py + 9, 9, 3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = it.v > 1 ? '#e0b44a' : '#c9a46a'; ctx.beginPath(); ctx.arc(x, y + 2, 8, 0, TAU); ctx.fill(); ctx.fillStyle = shade(it.v > 1 ? '#e0b44a' : '#c9a46a', -0.2); ctx.fillRect(x - 3, y - 8, 6, 5); txt(ctx, '$', x, y + 3, { size: 9, color: '#3b2a08' }); }
    else if (it.t === 'key') { glow(ctx, x, y, 26, 'rgba(127,214,255,.6)'); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(tAll * 2) * 0.3); ctx.fillStyle = '#7fd6ff'; rr(ctx, -9, -6, 18, 12, 2); ctx.fill(); ctx.fillStyle = '#1b3a5a'; ctx.fillRect(-9, -3, 18, 3); ctx.fillStyle = '#ffd36a'; ctx.fillRect(-6, 1, 5, 3); ctx.restore(); }
    else if (it.t === 'diamond') { ctx.fillStyle = '#4a4f66'; rr(ctx, x - 13, it.py + 2, 26, 12, 3); ctx.fill(); glow(ctx, x, y - 6, 40, 'rgba(159,245,255,.7)'); ctx.save(); ctx.translate(x, y - 6); ctx.fillStyle = '#9ff5ff'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(10, -3); ctx.lineTo(0, 10); ctx.lineTo(-10, -3); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(4, -3); ctx.lineTo(-4, -3); ctx.fill(); ctx.fillStyle = 'rgba(80,140,255,.4)'; ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(10, -3); ctx.lineTo(3, -3); ctx.fill(); ctx.restore(); if (Math.random() < 0.08) F.add({ x: x + rand(-10, 10), y: y - 6 + rand(-10, 10), c: '#fff', r: 1.5, life: 0.4 }); }
  }
  // tầm nhìn (ánh đèn pin)
  ctx.globalCompositeOperation = 'lighter';
  for (const g of L.guards) {
    if (g.ko) continue;
    const poly = visionPoly(g, 0.62, 205 * Math.sqrt(DF.d.vis));
    const c = g.st === 'chase' ? '255,60,70' : g.sus > 0.3 ? '255,170,60' : '255,230,140';
    const gr = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, 205); gr.addColorStop(0, `rgba(${c},.32)`); gr.addColorStop(1, `rgba(${c},.04)`);
    ctx.fillStyle = gr; ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
  }
  for (const c of L.cams) {
    const poly = visionPoly(c, 0.42, 230 * Math.sqrt(DF.d.vis));
    const gr = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 230); gr.addColorStop(0, `rgba(255,80,100,${0.22 + c.sus * 0.2})`); gr.addColorStop(1, 'rgba(255,80,100,.03)');
    ctx.fillStyle = gr; ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // camera
  for (const c of L.cams) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang); ctx.fillStyle = '#2a2d3a'; rr(ctx, -8, -6, 18, 12, 3); ctx.fill(); ctx.fillStyle = '#5b6170'; ctx.fillRect(6, -4, 6, 8); ctx.fillStyle = c.sus > 0.1 ? '#ff4f6a' : (Math.floor(tAll * 2) % 2 ? '#ff4f6a' : '#552030'); ctx.beginPath(); ctx.arc(-3, 0, 2, 0, TAU); ctx.fill(); ctx.restore(); }
  // chuông mồi
  for (const d of L.decoys) { const k = Math.min(1, d.t / 0.45), x = lerp(d.x0, d.x, k), y = lerp(d.y0, d.y, k) - Math.sin(k * Math.PI) * 30; txt(ctx, '🔔', x, y, { size: 14 }); }
  // lính gác
  for (const g of L.guards) drawGuard(g);
  drawThief(L.P);
  F.draw(ctx);
  ctx.restore();
  // viền báo động
  if (L.alarm > 0) { const a = 0.25 + Math.sin(tAll * 10) * 0.15; const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); gr.addColorStop(0, 'rgba(255,0,40,0)'); gr.addColorStop(1, `rgba(255,0,40,${a})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
  else { const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.8); gr.addColorStop(0, 'rgba(0,0,10,0)'); gr.addColorStop(1, 'rgba(0,0,10,.55)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
  drawHud(th);
  F.drawFlash(ctx, W, H);
}
function drawGuard(g) {
  ctx.save(); ctx.translate(g.x, g.y);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(2, 4, 12, 9, 0, 0, TAU); ctx.fill();
  if (g.ko) { ctx.rotate(0.6); ctx.fillStyle = '#2d4a7a'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(10, 0, 5.5, 0, TAU); ctx.fill(); ctx.restore(); txt(ctx, 'z', g.x + 10 + Math.sin(tAll * 2) * 2, g.y - 14 - (tAll * 10) % 8, { size: 11, color: '#bcd' }); return; }
  ctx.rotate(g.ang);
  const sw = Math.sin((g.walk || 0) * 2) * 3;
  ctx.fillStyle = '#1e2c4a'; ctx.beginPath(); ctx.ellipse(sw, -6, 4, 3, 0, 0, TAU); ctx.ellipse(-sw, 6, 4, 3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2d4a7a'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd36a'; ctx.fillRect(-2, -9, 3, 3);
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(1, 0, 6.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1b2840'; ctx.beginPath(); ctx.arc(0, 0, 6.8, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.fillRect(3, -5, 4, 10);
  ctx.fillStyle = '#444'; ctx.fillRect(7, 5, 8, 3); ctx.fillStyle = '#fff6c0'; ctx.fillRect(14, 5, 2, 3);
  ctx.restore();
  // biểu tượng trạng thái + đồng hồ nghi ngờ
  if (g.st === 'chase') txt(ctx, '!', g.x, g.y - 22, { size: 18, color: '#ff4f6a', stroke: '#000', sw: 3 });
  else if (g.sus > 0.05 || g.st === 'investigate' || g.st === 'search') {
    txt(ctx, '?', g.x, g.y - 22, { size: 15, color: '#ffd36a', stroke: '#000', sw: 3 });
    if (g.sus > 0.05) { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(g.x, g.y - 22, 11, 0, TAU); ctx.stroke(); ctx.strokeStyle = g.sus > 0.7 ? '#ff4f6a' : '#ffd36a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(g.x, g.y - 22, 11, -Math.PI / 2, -Math.PI / 2 + TAU * g.sus); ctx.stroke(); }
  }
  if (takedownTarget() === g) { ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(g.x, g.y, 18 + Math.sin(tAll * 8) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
}
export function drawThiefAt(g2, x, y, ang, walk, sprint, alpha) {
  g2.save(); g2.translate(x, y); g2.globalAlpha = alpha;
  g2.fillStyle = 'rgba(0,0,0,.35)'; g2.beginPath(); g2.ellipse(2, 4, 11, 8, 0, 0, TAU); g2.fill();
  g2.rotate(ang);
  const sw = Math.sin(walk * 2) * (sprint ? 4 : 2.5);
  g2.fillStyle = '#15131f'; g2.beginPath(); g2.ellipse(sw, -6, 4, 3, 0, 0, TAU); g2.ellipse(-sw, 6, 4, 3, 0, 0, TAU); g2.fill();
  g2.fillStyle = '#8a6a3a'; g2.beginPath(); g2.ellipse(-8, 0, 6, 8, 0, 0, TAU); g2.fill(); g2.fillStyle = '#6a4f28'; g2.fillRect(-10, -1, 4, 2);
  g2.fillStyle = '#2b2838'; g2.beginPath(); g2.ellipse(0, 0, 8, 11, 0, 0, TAU); g2.fill();
  g2.strokeStyle = '#e8e6f0'; g2.lineWidth = 1.5; g2.beginPath(); g2.moveTo(-4, -9); g2.lineTo(-4, 9); g2.moveTo(1, -10); g2.lineTo(1, 10); g2.stroke();
  g2.fillStyle = '#1a1826'; g2.beginPath(); g2.arc(2, 0, 6.5, 0, TAU); g2.fill();
  g2.fillStyle = '#e8364f'; g2.fillRect(4, -5, 2.5, 10);
  g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(6.5, -2.4, 1.3, 0, TAU); g2.arc(6.5, 2.4, 1.3, 0, TAU); g2.fill();
  g2.restore(); g2.globalAlpha = 1;
}
function drawThief(P) {
  if (L.state === 'caught' && Math.floor(tAll * 10) % 2) return;
  drawThiefAt(ctx, P.x, P.y, P.ang, P.walk, P.sprint, P.inSmoke ? 0.5 : (roomOf(P.x, P.y) || {}).dark ? 0.78 : 1);
}
function drawHud(th) {
  const W = S.W, H = S.H, sa = Hub.safe || { t: 0, l: 0 }, top = 10 + sa.t / S.k, left = 10 + sa.l / S.k;
  ctx.fillStyle = 'rgba(8,8,20,.65)'; rr(ctx, left, top, 210, 44, 12); ctx.fill();
  txt(ctx, (L.c + 1) + '-' + (L.l + 1), left + 12, top + 14, { size: 12, align: 'left', color: th.acc });
  txt(ctx, fmtTime(L.t), left + 12, top + 31, { size: 12, align: 'left', color: 'rgba(255,255,255,.75)' });
  txt(ctx, '$' + L.loot * 100 + '/' + L.lootAll * 100, left + 64, top + 14, { size: 12, align: 'left', color: '#7dffb0' });
  txt(ctx, (L.hasKey ? '🔑' : '▫') + ' ' + (L.hasDia ? '💎' : '▫'), left + 64, top + 31, { size: 12, align: 'left', color: '#fff' });
  txt(ctx, '💨' + L.gSmoke + '  🔔' + L.gDecoy, left + 150, top + 22, { size: 11, align: 'center', color: '#fff' });
  if (L.alarmed) txt(ctx, '🚨', left + 200, top + 4, { size: 12 });
  // mũi tên chỉ mục tiêu
  let tgt = null, label = '';
  if (!L.hasKey) { const k = L.items.find((i) => i.t === 'key'); tgt = [k.px, k.py]; label = '🔑'; }
  else if (!L.hasDia) { const d = L.items.find((i) => i.t === 'diamond'); tgt = [d.px, d.py]; label = '💎'; }
  else { tgt = [(L.exit.x + 0.5) * TS, (L.exit.y + 0.5) * TS]; label = '⇱'; }
  const sx = tgt[0] - L.cam.x + W / 2, sy = tgt[1] - L.cam.y + H / 2;
  if (sx < 20 || sy < 60 || sx > W - 20 || sy > H - 20) {
    const a = Math.atan2(sy - H / 2, sx - W / 2), rx = W / 2 - 34, ry = H / 2 - 50, k = Math.min(rx / Math.abs(Math.cos(a) || 1e-3), ry / Math.abs(Math.sin(a) || 1e-3));
    const ax = W / 2 + Math.cos(a) * k, ay = H / 2 + 10 + Math.sin(a) * k;
    ctx.save(); ctx.translate(ax, ay); ctx.fillStyle = 'rgba(8,8,20,.7)'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill(); ctx.rotate(a); ctx.fillStyle = th.acc; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(15, -6); ctx.lineTo(15, 6); ctx.fill(); ctx.restore(); txt(ctx, label, ax, ay + 1, { size: 13 });
  }
  if (L.msg) { ctx.globalAlpha = Math.min(1, L.msg.t); ctx.fillStyle = 'rgba(8,8,20,.75)'; rr(ctx, 14, top + 92 - 22, W - 28, 44, 14); ctx.fill(); txt(ctx, L.msg.s, W / 2, top + 92, { size: 12, color: '#fff', max: W - 50 }); ctx.globalAlpha = 1; }
  if (L.alarm > 0) txt(ctx, T('BÁO ĐỘNG ', 'ALARM ') + Math.ceil(L.alarm), W / 2, top + 64, { size: 16, color: '#ff4f6a', stroke: 'rgba(0,0,0,.6)' });
}
function drawMenuBg() {
  const W = S.W, H = S.H, t = tAll;
  const gr = ctx.createRadialGradient(W * 0.5, H * 0.3, 10, W * 0.5, H * 0.3, Math.max(W, H)); gr.addColorStop(0, '#1c1a3a'); gr.addColorStop(1, '#07070f'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) { const x = W * (0.2 + k * 0.6), a = Math.PI / 2 + Math.sin(t * 0.6 + k * 2) * 0.5; const g2 = ctx.createRadialGradient(x, 0, 5, x, 0, H * 0.9); g2.addColorStop(0, 'rgba(255,230,140,.25)'); g2.addColorStop(1, 'rgba(255,230,140,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + Math.cos(a - 0.3) * H, Math.sin(a - 0.3) * H); ctx.lineTo(x + Math.cos(a + 0.3) * H, Math.sin(a + 0.3) * H); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- kết quả ----------
function stars() { return 1 + (L.loot >= L.lootAll ? 1 : 0) + (L.alarmed ? 0 : 1); }
function showWin() {
  mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  const s = stars(), k = L.c + '-' + L.l, prev = D.done[k];
  const cash = L.loot * 100 + 200 + (s === 3 ? 150 : 0);
  D.done[k] = { s: Math.max(prev ? prev.s : 0, s), t: Math.min(prev ? prev.t : 1e9, L.t) };
  D.cash += cash; sv.save();
  Hub.unlock('first');
  if (Hub.race && Hub.race.on) Hub.gameOver({ won: true, record: false, delay: 800 }); // [w25] đua online: về đích
  if (!L.alarmed) Hub.unlock('ghost');
  if (!L.alarmed && L.kos === 0 && L.seen === 0) Hub.unlock('shadow');
  if (L.loot >= L.lootAll) Hub.unlock('greedy');
  if (L.l === PER_CITY - 1) Hub.unlock('city');
  if (Object.keys(D.done).length >= CITIES * PER_CITY) Hub.unlock('legend');
  if (starsAll() >= 60) Hub.unlock('stars60');
  Hub.saveScore(starsAll(), { mode: 'stars' });
  const last = L.c === CITIES - 1 && L.l === PER_CITY - 1, nc = L.l === PER_CITY - 1 ? L.c + 1 : L.c, nl = L.l === PER_CITY - 1 ? 0 : L.l + 1;
  U.show(`<div class="sp"></div><p class="u-sub">${esc(T(CITY[L.c].n, CITY[L.c].e))} · ${L.c + 1}-${L.l + 1}</p>
    <h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${T('Phi vụ thành công!', 'Heist complete!')}</h2>
    <div class="stars3">${[0, 1, 2].map((i) => `<span class="bigstar${i < s ? ' on' : ''}" style="--i:${i}">★</span>`).join('')}</div>
    <div class="goals"><span class="on">💎 ${T('Lấy kim cương', 'Steal the diamond')}</span><span class="${L.loot >= L.lootAll ? 'on' : ''}">💰 ${T('Gom hết tiền', 'All the cash')} (${L.loot * 100}/${L.lootAll * 100})</span><span class="${L.alarmed ? '' : 'on'}">🤫 ${T('Không báo động', 'No alarm')}</span></div>
    <div class="u-stats"><div><b>$${cash}</b><small>${T('Thu về', 'Earned')}</small></div><div><b>${fmtTime(L.t)}</b><small>${T('Thời gian', 'Time')}</small></div><div><b>${L.kos}</b><small>${T('Hạ gục', 'Takedowns')}</small></div></div>
    <div class="u-row">${!last ? `<button class="btn pri" data-act="lv" data-v="${nc}-${nl}" data-focus>▶ ${T('Phi vụ tiếp', 'Next heist')}</button>` : ''}<button class="btn" data-act="lv" data-v="${L.c}-${L.l}">↻ ${T('Chơi lại', 'Replay')}</button><button class="btn" data-act="map">${T('Bản đồ', 'Map')}</button></div><div class="sp"></div>`);
}
function showFail() {
  mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  U.show(`<div class="sp"></div><h2 class="u-logo" style="font-size:clamp(1.8rem,7vw,2.8rem)">${T('Bị tóm!', 'Busted!')}</h2>
    <p class="u-sub">${pick([T('Mẹo: đi bộ không gây tiếng động – chỉ chạy khi chắc chắn an toàn.', 'Tip: walking is silent – only sprint when it is safe.'), T('Mẹo: lính gác đứng ở tâm phòng sẽ nhìn quanh một lúc rồi đi tiếp.', 'Tip: guards pause in room centres and look around, then move on.'), T('Mẹo: ném chuông mồi để dụ lính gác đi chỗ khác.', 'Tip: throw a decoy bell to lure guards away.'), T('Mẹo: trong phòng tối lính gác nhìn ngắn hơn nhiều.', 'Tip: guards see much less in dark rooms.'), T('Mẹo: tới gần từ phía sau để hạ gục lính gác.', 'Tip: sneak up from behind to take a guard down.')])}</p>
    <div class="u-row"><button class="btn pri" data-act="lv" data-v="${L.c}-${L.l}" data-focus>↻ ${T('Thử lại', 'Try again')}</button><button class="btn" data-act="map">${T('Bản đồ', 'Map')}</button></div><div class="sp"></div>`);
}

// ---------- menu ----------
function showTitle() {
  L = null; mode = 'menu'; pad.show(false); $('pauseBtn').hidden = true;
  music.play({ id: 'menu', bpm: 80, root: 98, scale: [0, 2, 3, 7, 8], prog: [0, 3, 0, 4], seed: 4, lead: 'triangle', pad: 'sine', beat: 'k.......k.s.....', bass: 'x...x...x...x.x.', intensity: 0.75 });
  let [c, l] = D.cur; if (!lvOpen(c, l)) { c = 0; l = 0; }
  U.show(`<div class="sp"></div><h1 class="u-logo">${T('Siêu Trộm Bóng Đêm', 'Night Heist')}<small>${T('Lẻn vào · Lấy trộm · Biến mất', 'Sneak in · Steal · Vanish')}</small></h1>
    <canvas class="u-hero" id="hero" width="420" height="140" aria-hidden="true"></canvas>
    <div class="u-stats"><div><b>★ ${starsAll()}/${CITIES * PER_CITY * 3}</b><small>${T('Sao', 'Stars')}</small></div><div><b>$${D.cash}</b><small>${T('Tiền', 'Cash')}</small></div><div><b>${Object.keys(D.done).length}/${CITIES * PER_CITY}</b><small>${T('Phi vụ', 'Heists')}</small></div></div>
    ${DF.html(T('lính gác', 'guards'))}
    <div class="u-col"><button class="btn pri" data-act="lv" data-v="${c}-${l}" data-focus>▶ ${T('Phi vụ', 'Heist')} ${c + 1}-${l + 1}</button><button class="btn" data-act="map">🗺️ ${T('Bản đồ phi vụ', 'Heist map')}</button><button class="btn" data-act="shop">🧰 ${T('Đồ nghề', 'Gear')}</button></div>
    <p class="u-keys">${Hub.isTouch ? T('Cần trái để đi (đẩy hết cỡ = chạy, gây tiếng động) · HẠ GỤC từ phía sau · 💨 bom khói · 🔔 chuông mồi', 'Left stick to move (push fully = sprint, noisy) · TAKE DOWN from behind · 💨 smoke · 🔔 decoy') : T('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> đi · <kbd>Shift</kbd> chạy (ồn) · <kbd>Space</kbd> hạ gục · <kbd>Q</kbd> bom khói · <kbd>F</kbd> chuông mồi', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Shift</kbd> sprint (noisy) · <kbd>Space</kbd> takedown · <kbd>Q</kbd> smoke · <kbd>F</kbd> decoy')}</p><div class="sp"></div>`);
  const cv = $('hero'), g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = 420 * dpr; cv.height = 140 * dpr;
  const tick = () => { if (!cv.isConnected) return; requestAnimationFrame(tick); const t = performance.now() / 1000; g.setTransform(dpr * 2, 0, 0, dpr * 2, 0, 0); g.clearRect(0, 0, 210, 70); const x = 105 + Math.sin(t * 0.7) * 60; g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(170, 35, 2, 170, 35, 90); gr.addColorStop(0, 'rgba(255,230,140,.35)'); gr.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(170, 35); const a = Math.PI + Math.sin(t * 0.9) * 0.6; g.lineTo(170 + Math.cos(a - 0.5) * 120, 35 + Math.sin(a - 0.5) * 120); g.lineTo(170 + Math.cos(a + 0.5) * 120, 35 + Math.sin(a + 0.5) * 120); g.fill(); g.globalCompositeOperation = 'source-over'; drawThiefAt(g, x, 40, Math.cos(t * 0.7) > 0 ? 0 : Math.PI, t * 6, false, 1); g.font = '16px sans-serif'; g.fillText('💎', 20, 44); };
  tick();
}
let mapC = 0;
function showMap(c) {
  L = null; mode = 'menu'; pad.show(false); if (c != null) mapC = c; else mapC = cityOpen(D.cur[0]) ? D.cur[0] : 0;
  const tabs = CITY.map((t, i) => `<button class="w-tab" data-act="city" data-v="${i}" aria-pressed="${i === mapC}" ${cityOpen(i) ? '' : 'disabled'} style="background:linear-gradient(160deg,${t.wallTop},${t.wall})"><small>${cityOpen(i) ? T('Khu ', 'Area ') + (i + 1) : '🔒'}</small>${esc(T(t.n, t.e))}</button>`).join('');
  let gr = ''; for (let l = 0; l < PER_CITY; l++) { const d = D.done[mapC + '-' + l], ok = lvOpen(mapC, l); gr += `<button class="lv" data-act="lv" data-v="${mapC}-${l}" ${ok ? '' : 'disabled'}>${ok ? l + 1 : '<span class="lk">🔒</span>'}${d ? `<small>${'★'.repeat(d.s)}${'☆'.repeat(3 - d.s)}</small>` : ''}</button>`; }
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Bản đồ phi vụ', 'Heist map')}</h2><span class="pill">★ ${starsAll()}</span></div><div class="w-tabs">${tabs}</div><div class="u-grid">${gr}</div>
    <p class="u-keys">${T('★ lấy kim cương và thoát · ★ gom hết tiền · ★ không để báo động. Mỗi khu mới thêm camera, tia laser và nhiều phòng tối hơn.', '★ steal the diamond and escape · ★ grab all the cash · ★ never trigger the alarm. Each area adds cameras, lasers and darker rooms.')}</p>`);
}
function showShop() {
  L = null; mode = 'menu';
  U.show(`<div class="u-top"><button class="u-back" data-act="home" aria-label="${T('Quay lại', 'Back')}">‹</button><h2 class="u-h">${T('Đồ nghề', 'Gear')}</h2><span class="pill">$${D.cash}</span></div>
    <div class="u-cards">${UPG.map((u) => { const lv = ul(u.id), mx = u.cost.length; return `<div class="card"><h4>${esc(T(u.n, u.e))}</h4><p>${esc(T(u.d, u.de))}</p><div class="lvl">${u.cost.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div><button class="btn sm${lv < mx ? ' gold' : ''}" data-act="buy" data-v="${u.id}" ${lv >= mx ? 'disabled' : ''}>${lv >= mx ? T('Tối đa', 'Max') : '$' + u.cost[lv]}</button></div>`; }).join('')}</div>`);
}
U.on('home', showTitle); U.on('diff', (v) => { DF.set(+v); showTitle(); }); U.on('map', () => showMap()); U.on('city', (v) => showMap(+v)); U.on('shop', showShop);
U.on('lv', (v) => { const [c, l] = v.split('-').map(Number); if (lvOpen(c, l)) startLevel(c, l); });
U.on('buy', (id) => { const u = UPG.find((x) => x.id === id), lv = ul(id), cost = u.cost[lv]; if (cost == null) return; if (D.cash < cost) { snd.hurt(); Hub.toast(T('Chưa đủ tiền', 'Not enough cash')); return; } D.cash -= cost; D.up[id] = lv + 1; sv.save(); snd.power(); if (UPG.every((x) => ul(x.id) >= 1)) Hub.unlock('gear'); showShop(); });
Hub.on('restart', () => { if (L) startLevel(L.c, L.l); else showTitle(); });
Hub.onBack(() => { if (mode === 'menu' && !$('hero')) { showTitle(); return true; } return undefined; });
S.onResize(() => { if (L) { mapKey = ''; buildMap(); } });
Hub.loop(update, render, 120).start();
showTitle();
// [w25] Đua online: cùng phi vụ + cùng độ khó, ai thoát ra trước thắng (bị tóm thì thử lại; đồ nghề mỗi người giữ của mình)
let rcDf = null;
if (Hub.race) Hub.race.adapt({ modes: () => [0, 1, 2, 3].map((i) => [String(i), DF.label(i)]), mode: () => String(DF.i),
  levels: { count: () => CITIES * PER_CITY, cur: () => (L ? L.c * PER_CITY + L.l : D.cur[0] * PER_CITY + D.cur[1]), label: (i) => T('Phi vụ ', 'Heist ') + (Math.floor(i / PER_CITY) + 1) + '-' + (i % PER_CITY + 1) },
  rankBy: 'time', dur: 300,
  load: (c) => { if (rcDf == null) rcDf = DF.i; if (c.mode != null) DF.set(+c.mode); const i = Math.max(0, Math.min(CITIES * PER_CITY - 1, c.lv | 0)); startLevel(Math.floor(i / PER_CITY), i % PER_CITY); },
  score: () => (L ? L.loot * 100 : null), fmt: (v) => '$' + v,
  leave: () => { if (rcDf != null) { DF.set(rcDf); rcDf = null; } } });
window.__t = { get L() { return L; }, get mode() { return mode; }, D, start: startLevel, title: showTitle, map: showMap, shop: showShop, tp(x, y) { L.P.x = (x + 0.5) * TS; L.P.y = (y + 0.5) * TS; }, grab() { const k = L.items.find((i) => i.t === 'key'); L.P.x = k.px; L.P.y = k.py; } };
