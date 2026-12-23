// Bắn Bong Bóng – ngắm, bắn, ghép từ 3 bóng cùng màu; bóng mất chỗ bám rơi nhân điểm. Trần hạ dần theo phát trượt / theo giờ.
// Chế độ: Màn chơi (120 màn có mục tiêu + sao), Vô tận (nhanh dần), Đua giờ, Giải đố (hàng bóng cố định), Thử thách ngày.
import * as L from './logic.js';
const { R, BW, ROWH, LIMIT_Y, SX, SY, H: BH, K, cellPos, kindOf, colOf, mk, NC } = L;

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const cv = document.getElementById('cv'), ctx = cv.getContext('2d'), area = document.getElementById('area'), app = cv.closest('.app');
const FONT = '"Be Vietnam Pro",system-ui,sans-serif';
const COLORS = ['#ff4d6d', '#3d8bff', '#ffc531', '#2fd27a', '#a66bff', '#22d3ee'];
const CB = ['#d55e00', '#0072b2', '#f0e442', '#009e73', '#cc79a7', '#56b4e9'];
const SHAPES = ['●', '■', '▲', '◆', '★', '✚'];
const pal = () => (Hub.settings.colorblind ? CB : COLORS);
const RM = () => Hub.reducedMotion;

// ---------- Lưu trữ (giữ dữ liệu cũ: 'mode' easy/normal/hard/adv, 'al', 'amax', 'astars') ----------
(function migrate() {
  if (Hub.get('v2', 0)) return;
  const old = Hub.get('mode', null);
  if (old === 'easy' || old === 'normal' || old === 'hard') { Hub.set('diff', old[0]); Hub.set('mode2', 'arc'); }
  else Hub.set('mode2', 'lv');
  if (Hub.get('boost', null) == null) Hub.set('boost', { bomb: 2, rainbow: 2, line: 1, aim: 2 });
  Hub.set('v2', 1);
})();
let diff = Hub.get('diff', 'n'); if (!L.DIFF[diff]) diff = 'n';
let mode2 = Hub.get('mode2', 'lv');
const boosts = () => Object.assign({ bomb: 0, rainbow: 0, line: 0, aim: 0 }, Hub.get('boost', {}));
function giveBoost(k, n = 1) { const b = boosts(); b[k] = Math.min(9, (b[k] || 0) + n); Hub.set('boost', b); }
function giveRandomBoost(n = 1) { const out = []; for (let i = 0; i < n; i++) { const k = L.BOOSTS[Math.floor(Math.random() * 4)]; giveBoost(k); out.push(k); } return out; }
const BNAME = { bomb: ['Bom', 'Bomb'], rainbow: ['Cầu vồng', 'Rainbow'], line: ['Tia sét', 'Lightning'], aim: ['Ngắm xa', 'Laser aim'] };
const bname = (k) => T(BNAME[k][0], BNAME[k][1]);

// ---------- Khung hình: dọc (HUD trên + thanh bóng đặc biệt dưới) hoặc ngang (hai cột bên) ----------
let Lay = null, px = 1;
function layout() {
  const aw = area.clientWidth, ah = area.clientHeight; if (!aw || !ah) return false;
  const wide = aw / ah > 0.92;
  let o;
  if (wide) { const SP = 178; o = { wide, W: BW + SP * 2 + 28, H: BH + 20, bx: SP + 14, by: 10, SP }; }
  else { const TH = 56; o = { wide, W: BW + 10, H: TH + BH + 70, bx: 5, by: TH, TH }; }
  const k = Math.min(aw / o.W, ah / o.H), cw = Math.floor(o.W * k), ch = Math.floor(o.H * k);
  let dpr = Math.min(window.devicePixelRatio || 1, 2); if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (cw * ch)));
  const key = cw + 'x' + ch + '@' + dpr + wide;
  if (Lay && Lay.key === key) return false;
  o.key = key; o.small = wide && ch < 470 && matchMedia('(pointer: coarse)').matches; Lay = o;
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  px = cw * dpr / o.W;
  buildButtons(); sprites.clear(); bgLayer = null; return true;
}
let btns = [];
function buildButtons() {
  const o = Lay; btns = [];
  const sw = { id: 'swap', cx: o.bx + SX - 84, cy: o.by + SY - 4, r: 36 };
  btns.push(sw);
  if (o.wide) {
    btns.push({ id: 'menu', x: 14, y: 14, w: o.SP - 6, h: 50 });
    const x0 = o.bx + BW + 14, w = (o.SP - 14) / 2;
    L.BOOSTS.forEach((b, i) => btns.push({ id: 'b:' + b, x: x0 + (i % 2) * (w + 8), y: 300 + Math.floor(i / 2) * (w + 8), w, h: w }));
  } else {
    btns.push({ id: 'menu', x: 5, y: 6, w: 46, h: 44 });
    const y = o.by + BH + 6, w = (o.W - 10 - 3 * 8) / 4;
    L.BOOSTS.forEach((b, i) => btns.push({ id: 'b:' + b, x: 5 + i * (w + 8), y, w, h: 58 }));
  }
}
const hitBtn = (x, y) => btns.find((b) => (b.r ? (x - b.cx) ** 2 + (y - b.cy) ** 2 <= b.r * b.r : x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h));

// ---------- Trạng thái ván ----------
let S = null; // ván hiện tại
let ver = 0;  // tăng mỗi khi lưới đổi (để tính lại đường ngắm)
let aim = -Math.PI / 2, shot = null, bufFire = 0, menuOpen = false;
const fx = { pops: [], falls: [], floats: [], rings: [], parts: [], shake: 0, flash: 0, push: 0, danger: 0, t: 0, banner: null };
const rnd = Math.random;
let grn = rnd; // [w25] Đua online: màu bóng / hàng mới theo một dãy riêng (Hub.race.rng) – mọi người cùng một chuỗi bóng

function cfgFor(m) { return L.DIFF[m === 'day' ? 'n' : diff]; }
function newRun(m, n) {
  grn = Hub.race && Hub.race.on ? Hub.race.rng(17) : rnd;
  const D = cfgFor(m);
  const s = { mode: m, n: n || 0, D, score: 0, combo: 0, maxCombo: 0, fired: 0, popped: 0, dropped: 0, pets: 0, ceil: 0, ceilVis: 0, parity: 0, meter: 0, special: null, aimShots: 0, over: false, started: false, stage: 0, time: 0, timeLeft: 0, def: null, best: 0, usedBoost: false };
  if (m === 'lv' || m === 'day') {
    let def;
    if (m === 'day') {
      // bàn ngày: số phát tính bằng máy chơi thử (≈0,2 s) – lưu lại để lần sau mở ngay
      const c = Hub.get('dayPar', null), dk = Hub.daily.key;
      def = L.genLevel(30 + (Hub.daily.seed % 60), Hub.daily.seed, c && c.key === dk ? c : null);
      if (!c || c.key !== dk) Hub.set('dayPar', { key: dk, par: def.par, target: def.target });
    } else def = L.genLevel(s.n);
    s.def = def; s.g = def.g.map((r) => r.slice()); s.colors = def.colors;
    s.shotsMax = s.shotsLeft = m === 'day' ? def.shots : Math.max(5, Math.round(def.shots * D.shotsF));
    s.pres = L.pressure({ miss: D.miss, rows: 1, tick: m === 'day' ? 30 : D.lvTick });
    s.petsStart = L.petsLeft(s.g);
  } else if (m === 'puz') {
    const def = L.puzzleLevel(s.n);
    s.def = def; s.g = def.g.map((r) => r.slice()); s.colors = def.colors; s.shotsMax = s.shotsLeft = def.shots; s.pres = L.pressure({ miss: 999 });
  } else {
    s.colors = m === 'arc' ? L.arcadeColors(diff, 0) : Math.max(3, Math.min(6, 4 + D.colors));
    s.g = []; for (let i = 0; i < (diff === 'e' ? 5 : diff === 'h' ? 7 : 6); i++) s.parity = L.pushRow(s.g, s.colors, grn, s.parity, 0);
    s.shotsLeft = Infinity;
    if (m === 'arc') s.pres = L.pressure({ miss: D.arcMiss, rows: 1, tickRows: D.arcRows, tick: D.arcTick, min: D.arcMin, speed: 0.95 });
    else { s.pres = L.pressure({ miss: D.miss, rows: 1, tick: D.timeTick, min: D.timeTick * 0.6, speed: 0.98 }); s.timeLeft = D.timeLen; }
  }
  S = s; shot = null; bufFire = 0; ver++;
  fx.pops.length = fx.falls.length = fx.floats.length = fx.rings.length = 0; fx.push = 0; fx.flash = 0; fx.danger = 0;
  s.cur = pickColor(0); s.next = pickColor(1);
  aim = -Math.PI / 2;
  introBanner();
  Hub.started();
}
function pickColor(i) {
  if (S.mode === 'puz') return S.def.queue[i] ?? 0;
  const left = L.colorsLeft(S.g);
  const pool = left.length ? left : Array.from({ length: S.colors }, (_, k) => k);
  return pool[Math.floor(grn() * pool.length)];
}
const goalText = () => {
  const s = S; if (!s) return '';
  if (s.mode === 'arc') return T('Cấp ', 'Stage ') + (s.stage + 1);
  if (s.mode === 'time') return '⏱ ' + Math.ceil(s.timeLeft) + 's';
  const g = s.def.goal;
  if (g === 'pets') return '🐣 ' + (s.petsStart - L.petsLeft(s.g)) + '/' + s.petsStart;
  if (g === 'score') return '🎯 ' + Math.min(s.score, s.def.target) + '/' + s.def.target;
  return '✨ ' + T('Còn ', '') + L.count(s.g) + T(' bóng', ' left');
};
const modeTitle = () => {
  const s = S; if (!s) return '';
  return s.mode === 'lv' ? T('Màn ', 'Level ') + (s.n + 1) : s.mode === 'puz' ? T('Đố ', 'Puzzle ') + (s.n + 1) : s.mode === 'day' ? T('Thử thách ngày', 'Daily') : s.mode === 'arc' ? T('Vô tận', 'Arcade') : T('Đua giờ', 'Time attack');
};
function goalLong() {
  const s = S, g = s.def ? s.def.goal : '';
  if (s.mode === 'arc') return T('Trụ càng lâu càng tốt – hàng mới rơi xuống ngày càng nhanh', 'Survive as long as you can – rows drop faster and faster');
  if (s.mode === 'time') return T('Ghi thật nhiều điểm trước khi hết giờ', 'Score as much as you can before time runs out');
  if (s.mode === 'puz') return T('Bắn sạch bàn với hàng bóng cố định', 'Clear the board with a fixed queue');
  if (g === 'pets') return T('Giải cứu ' + s.petsStart + ' chú gà con', 'Rescue ' + s.petsStart + ' chicks');
  if (g === 'score') return T('Đạt ' + s.def.target + ' điểm', 'Reach ' + s.def.target + ' points');
  return T('Bắn sạch toàn bộ bóng', 'Clear every bubble');
}
const TIPS = {
  ice: ['Bóng băng không ghép được: làm nổ bóng ngay cạnh để phá băng.', 'Ice bubbles can\'t match: pop a bubble next to them to crack the ice.'],
  stone: ['Bóng đá cần 2 lần nổ bên cạnh – hoặc làm nó rơi.', 'Stone bubbles need 2 nearby pops – or make them fall.'],
  bomb: ['Bom trên bàn nổ tung cả vùng khi có bóng nổ cạnh nó.', 'A bomb on the board blasts its area when a bubble pops next to it.'],
  lock: ['Bóng bị xích vẫn tính màu, nổ lần đầu chỉ mở xích.', 'Chained bubbles still match, but the first pop only breaks the chain.'],
  pets: ['Làm nổ hoặc làm rơi bóng có gà con để giải cứu.', 'Pop or drop the bubbles holding chicks to rescue them.']
};
function introBanner() {
  const s = S, seen = Hub.get('seen', {});
  let tip = null;
  if (s.def) {
    const has = (k) => s.g.some((row) => row.some((v) => kindOf(v) === k));
    for (const [k, kk] of [['pets', K.PET], ['ice', K.ICE], ['stone', K.STONE], ['bomb', K.BOMB], ['lock', K.LOCK]]) if (!seen[k] && has(kk)) { tip = k; break; }
    if (tip) { seen[tip] = 1; Hub.set('seen', seen); }
  }
  const sub = s.mode === 'lv' || s.mode === 'day' || s.mode === 'puz' ? s.shotsMax + T(' phát bắn', ' shots') : s.mode === 'time' ? Math.round(s.timeLeft) + T(' giây', ' seconds') : T('Mỗi ', 'A new row every ') + s.pres.miss + T(' phát trượt thêm hàng', ' misses');
  fx.banner = { t: 0, life: tip ? 4.5 : 2.4, title: modeTitle(), goal: goalLong(), sub, tip };
}

// ---------- Bắn ----------
let guide = null, guideKey = '';
function curShot() { return S.special ? { t: S.special, c: S.special === 'line' ? S.cur : S.cur } : { t: 'ball', c: S.cur }; }
function canFire() { return S && !S.over && !menuOpen && !Hub.paused && S.shotsLeft > 0; }
function fire() {
  if (!canFire()) return;
  if (fx.banner && fx.banner.t < fx.banner.life) { fx.banner.t = fx.banner.life; return; }
  if (shot) { bufFire = 0.3; return; }
  if (!S.started) { S.started = true; Hub.music.start(112); }
  const tr = L.trace(S.g, S.parity, S.ceil, SX, SY, aim);
  shot = { ...curShot(), pts: tr.pts, seg: 0, d: 0, x: SX, y: SY, ver, ang: aim, spin: 0 };
  if (!shot.t || shot.t === 'ball') shot.t = 'ball';
  if (S.special) S.special = null; else { S.cur = S.next; S.fired++; S.next = pickColor(S.fired + 1); }
  if (S.shotsLeft !== Infinity) S.shotsLeft--;
  if (S.aimShots > 0) S.aimShots--;
  Hub.sound.tone(520, 0.05, 'triangle', 0.12);
  Hub.vibrate(8);
}
function swap() {
  if (!S || S.over || shot || menuOpen) return;
  if (S.special) return;
  [S.cur, S.next] = [S.next, S.cur]; fx.swapT = 0.18; Hub.sound.play('open');
}
function useBoost(k) {
  if (!S || S.over || shot || menuOpen) return;
  if (S.mode === 'puz') { Hub.toast(T('Giải đố không dùng bóng đặc biệt', 'No boosters in puzzles')); return; }
  const b = boosts();
  if (k === 'aim') { if (!b.aim) return noBoost(); if (S.aimShots > 0) return; b.aim--; Hub.set('boost', b); S.aimShots = 6; S.usedBoost = true; Hub.sound.play('unlock'); return; }
  if (S.special === k && S.specialFrom === 'inv') { S.special = null; giveBoost(k); Hub.sound.play('open'); return; }
  if (S.special) return;
  if (!b[k]) return noBoost();
  b[k]--; Hub.set('boost', b); S.special = k; S.specialFrom = 'inv'; S.usedBoost = true; Hub.sound.play('unlock');
}
function noBoost() { Hub.sound.play('error'); Hub.toast(T('Hết lượt – kiếm thêm bằng 3 sao, lên cấp hoặc thử thách ngày', 'None left – earn more with 3 stars, stage-ups or the daily')); }

function land() {
  const s = S, sh = shot; shot = null;
  const cell = L.snapCell(s.g, sh.x, sh.y - s.ceil, s.parity);
  if (!cell) { ver++; return; }
  const res = L.resolve(s.g, cell[0], cell[1], s.parity, sh);
  ver++;
  const bxy = (r, c) => { const p = cellPos(r, c, s.parity); return [p.x, p.y + s.ceil]; };
  // ---- hiệu ứng ----
  const [lx, ly] = bxy(cell[0], cell[1]);
  fx.land = { x: lx, y: ly, t: 0 };
  if (res.hit) {
    s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo);
    for (const [r, c, v, d] of res.popped) { const [x, y] = bxy(r, c); fx.pops.push({ x, y, v, t: -Math.min(0.35, d * 0.035) }); }
    for (const [r, c, v] of res.dropped) { const [x, y] = bxy(r, c); fx.falls.push({ x, y, v, vx: (rnd() - 0.5) * 160, vy: -60 - rnd() * 120, rot: 0 }); }
    for (const [r, c] of res.blasts) { const [x, y] = bxy(r, c); fx.rings.push({ x, y, t: 0, big: 1 }); fx.shake = Math.max(fx.shake, 0.35); fx.flash = 0.5; }
    const gain = L.scoreFor(res, s.combo);
    s.score += gain; s.popped += res.popped.length; s.dropped += res.dropped.length; s.pets += res.pets;
    fx.floats.push({ x: lx, y: ly - 10, t: 0, s: '+' + gain, big: gain >= 300 });
    if (res.dropped.length >= 3) fx.floats.push({ x: lx, y: ly + 18, t: -0.12, s: T('Rơi ×', 'Drop ×') + L.dropMult(res.dropped.length), c: '#ffd34d' });
    if (s.combo >= 2) fx.floats.push({ x: SX, y: LIMIT_Y - 36, t: -0.05, s: T('Chuỗi ×', 'Combo ×') + s.combo, c: '#7cf0ff', big: s.combo >= 4 });
    if (res.pets) { fx.floats.push({ x: lx, y: ly - 34, t: -0.2, s: '🐣 +' + res.pets, c: '#ffe066' }); Hub.sound.play('unlock'); }
    if (res.dropped.length >= 6) { fx.shake = Math.max(fx.shake, 0.25); fx.flash = Math.max(fx.flash, 0.35); }
    // âm thanh: chuỗi nốt đi lên theo số bóng nổ
    const n = res.popped.length; for (let i = 0; i < Math.min(6, n); i++) setTimeout(() => Hub.sound.tone(500 + i * 90 + s.combo * 30, 0.06, 'sine', 0.14), i * 40);
    if (res.dropped.length) setTimeout(() => Hub.sound.play('bonus'), 140);
    Hub.vibrate(res.dropped.length >= 6 || res.blasts.length ? [18, 30, 18] : 12);
    if (n >= 6) Hub.unlock('big');
    if (res.dropped.length >= 8) Hub.unlock('avalanche');
    if (s.combo >= 5) Hub.unlock('combo5');
    if (sh.t !== 'ball' && n + res.dropped.length >= 10) Hub.unlock('boost');
    if (res.pets) { const tot = Hub.get('petsTot', 0) + res.pets; Hub.set('petsTot', tot); if (tot >= 50) Hub.unlock('rescue'); }
    // thanh năng lượng → bóng đặc biệt miễn phí
    if (s.mode !== 'puz') {
      s.meter += n + res.dropped.length;
      if (s.meter >= L.METER) { s.meter = 0; if (!s.special) { s.special = ['bomb', 'rainbow', 'line'][Math.floor(grn() * 3)]; s.specialFrom = 'meter'; Hub.toast('⚡ ' + T('Thưởng bóng ', 'Bonus ') + bname(s.special) + '!'); Hub.sound.play('unlock'); } }
    }
  } else {
    s.combo = 0;
    for (const [r, c] of [cell]) { const [x, y] = bxy(r, c); fx.rings.push({ x, y, t: 0, big: 0 }); }
    Hub.sound.play('move');
  }
  for (const [r, c, from, to] of res.changed) { const [x, y] = bxy(r, c); fx.rings.push({ x, y, t: 0, big: 0, c: kindOf(from) === K.ICE ? '#c9f3ff' : '#cfc6b8' }); }
  if (res.changed.length) Hub.sound.tone(1200, 0.05, 'triangle', 0.1);
  // ---- giữ màu bóng bắn trong số màu còn trên bàn ----
  if (s.mode !== 'puz') {
    const left = L.colorsLeft(s.g);
    if (left.length) { if (!left.includes(s.cur)) s.cur = pickColor(); if (!left.includes(s.next)) s.next = pickColor(); }
  }
  // ---- thắng / thua ----
  if (checkEnd(res)) return;
  const rows = L.onMiss(s.pres, res.hit);
  if (rows) descend(rows, false);
  if (S.over) return;
  if (s.shotsLeft <= 0 && (s.mode === 'lv' || s.mode === 'day' || s.mode === 'puz')) fail(T('Hết bóng để bắn!', 'Out of shots!'));
}
function checkEnd() {
  const s = S;
  if (s.mode === 'lv' || s.mode === 'day' || s.mode === 'puz') {
    const g = s.def.goal, done = g === 'pets' ? L.petsLeft(s.g) === 0 : g === 'score' ? s.score >= s.def.target : L.count(s.g) === 0;
    if (done) { win(); return true; }
  } else if (L.count(s.g) === 0) {
    s.score += 1000; Hub.unlock('clear'); Hub.sound.play('win'); Hub.toast('✨ ' + T('Sạch bàn! +1000', 'Board cleared! +1000') + (s.mode === 'time' ? T(' · +10 giây', ' · +10 s') : ''));
    if (s.mode === 'time') s.timeLeft += 10;
    s.ceil = 0; s.ceilVis = 0; s.parity = 0; for (let i = 0; i < 5; i++) s.parity = L.pushRow(s.g, s.colors, grn, s.parity, specialRate());
    fx.push = -ROWH * 5; ver++;
  }
  if (s.mode === 'arc') {
    const st = L.arcadeStage(s.score);
    if (st > s.stage) {
      s.stage = st; s.colors = L.arcadeColors(diff, st);
      s.pres.tick = Math.max(s.pres.min, s.pres.tick * 0.9);
      fx.floats.push({ x: SX, y: 200, t: 0, s: T('Cấp ', 'Stage ') + (st + 1) + '!', c: '#ffd34d', big: true });
      if (st % 2 === 0) { const got = giveRandomBoost(); Hub.toast('🎁 ' + T('Lên cấp: +1 ', 'Stage up: +1 ') + bname(got[0])); }
      if (st + 1 >= 5) Hub.unlock('arc5');
      Hub.sound.play('flag');
    }
  }
  if (s.score >= 3000 && (s.mode === 'arc' || s.mode === 'time')) Hub.unlock('s3000');
  if (L.crossed(s.g, s.parity, s.ceil)) { fail(T('Bóng chạm vạch rồi!', 'The bubbles reached the line!')); return true; }
  return false;
}
const specialRate = () => { if (!S || S.mode === 'lv' || S.mode === 'puz') return 0; const base = S.mode === 'arc' ? Math.min(0.12, 0.015 * S.stage) : 0.04; return base * S.D.sp; };
function descend(rows, timed) {
  const s = S;
  if (s.mode === 'arc' || s.mode === 'time') {
    for (let i = 0; i < rows; i++) s.parity = L.pushRow(s.g, s.colors, grn, s.parity, specialRate());
    fx.push -= ROWH * rows;
  } else s.ceil += ROWH * rows;
  ver++;
  fx.shake = Math.max(fx.shake, 0.22);
  Hub.sound.play('flag'); Hub.vibrate([10, 40, 10]);
  if (shot) retrace();
  if (L.crossed(s.g, s.parity, s.ceil)) fail(T('Bóng chạm vạch rồi!', 'The bubbles reached the line!'));
  else if (L.rowsToLine(s.g, s.parity, s.ceil) <= 1) Hub.sound.play('error');
}
function retrace() {
  // lưới đổi khi bóng đang bay → tính lại quỹ đạo từ vị trí hiện tại theo hướng hiện tại
  const p = shot.pts, i = shot.seg * 2, dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1];
  const tr = L.trace(S.g, S.parity, S.ceil, shot.x, Math.max(shot.y, S.ceil + R + 1), Math.atan2(dy, dx));
  shot.pts = tr.pts; shot.seg = 0; shot.d = 0; shot.ver = ver;
}

// ---------- Kết thúc ----------
function totalStars(key) { return Object.values(Hub.get(key, {})).reduce((a, b) => a + b, 0); }
function win() {
  const s = S; s.over = true; Hub.music.stop(); shot = null;
  const bonus = s.shotsLeft * 50; s.score += bonus;
  if (L.count(s.g) === 0) Hub.unlock('clear');
  if (s.mode === 'day') {
    const prev = Hub.daily.done(), best = Math.max(s.score, (prev && prev.score) || 0);
    if (!prev) { giveBoost('bomb'); giveBoost('rainbow'); }
    Hub.daily.complete({ score: best }); Hub.unlock('daily');
    Hub.gameOver({ won: true, score: s.score, mode: 'daily', title: T('Xong thử thách ngày!', 'Daily complete!'), lines: [T('Phát còn lại', 'Shots left') + ': ' + s.shotsLeft, T('Chuỗi dài nhất', 'Best combo') + ': ' + s.maxCombo, '📅 ' + Hub.daily.label(), ...(prev ? [] : ['🎁 ' + T('Thưởng +1 Bom, +1 Cầu vồng', 'Reward +1 Bomb, +1 Rainbow')])], delay: 900 });
    return;
  }
  const puz = s.mode === 'puz', skey = puz ? 'pstars' : 'astars', mkey = puz ? 'pmax' : 'amax', LEN = puz ? L.PZ_LEN : L.LV_LEN;
  const k = puz ? L.puzzleStars(s.shotsLeft, s.shotsMax - s.def.par) : L.advStars(s.shotsLeft, s.shotsMax);
  const all = Hub.get(skey, {}), prevK = all[s.n] || 0;
  const rewards = [];
  if (k > prevK) { all[s.n] = k; Hub.set(skey, all); if (k === 3 && !puz) rewards.push(...giveRandomBoost()); }
  if (!prevK && !puz && (s.n + 1) % 5 === 0) rewards.push(...giveRandomBoost());
  if (s.n + 1 > Hub.get(mkey, 0)) Hub.set(mkey, Math.min(LEN - 1, s.n + 1));
  if (!puz) { if (s.n + 1 >= 10) Hub.unlock('adv10'); if (s.n + 1 >= 60) Hub.unlock('adv60'); if (s.n + 1 >= L.LV_LEN) Hub.unlock('adv120'); if (k === 3) Hub.unlock('adv3'); }
  else if (s.n + 1 >= 20) Hub.unlock('puz20');
  const nx = s.n < LEN - 1;
  if (nx) Hub.set(puz ? 'pl' : 'al', s.n + 1);
  const lines = ['★'.repeat(k) + '☆'.repeat(3 - k), T('Điểm ván', 'Score') + ': ' + s.score, T('Phát còn lại', 'Shots left') + ': ' + s.shotsLeft + ' (+' + bonus + ')'];
  if (rewards.length) lines.push('🎁 ' + T('Thưởng ', 'Reward ') + rewards.map((k) => '+1 ' + bname(k)).join(', '));
  Hub.gameOver({ next: nx ? () => { Hub.music.stop(); startMode(s.mode, s.n + 1); } : undefined, won: true, score: totalStars(skey), mode: puz ? 'puz' : 'adv', format: (v) => v + ' ★', title: (puz ? T('Giải xong câu đố ', 'Puzzle ') : T('Qua màn ', 'Level ')) + (s.n + 1) + '!', lines, delay: 900 });
}
function fail(why) {
  const s = S; if (s.over) return; s.over = true; Hub.music.stop(); shot = null;
  fx.shake = 0.4;
  if (s.mode === 'arc' || s.mode === 'time') {
    const m = s.mode === 'arc' ? { e: 'easy', n: 'normal', h: 'hard' }[diff] : 'time-' + diff;
    if (s.mode === 'time' && s.score >= 5000) Hub.unlock('timer');
    Hub.gameOver({ score: s.score, mode: m, title: why, lines: [T('Số phát', 'Shots') + ': ' + s.fired, T('Chuỗi dài nhất', 'Best combo') + ': ' + s.maxCombo, T('Bóng rơi', 'Dropped') + ': ' + s.dropped, ...(s.mode === 'arc' ? [T('Cấp', 'Stage') + ': ' + (s.stage + 1)] : [])], delay: 800 });
    return;
  }
  if (s.mode === 'day') { Hub.gameOver({ won: false, score: s.score, mode: 'daily', title: why, lines: [T('Thử lại thoải mái – mỗi ngày một bàn mới', 'Retry as often as you like – a new board every day')], delay: 800 }); return; }
  const tip = s.def.goal === 'pets' ? T('mẹo: bắn vào chỗ nối phía trên gà con để cả chùm rơi', 'tip: hit the joint above the chicks so the whole bunch drops') : T('mẹo: bắn vào chỗ nối để cả chùm rơi, nảy tường để vào khe', 'tip: hit the joints so whole clusters drop; bank off the walls');
  Hub.gameOver({ won: false, record: false, title: why, lines: [(s.mode === 'puz' ? T('Đố ', 'Puzzle ') : T('Màn ', 'Level ')) + (s.n + 1) + ' · ' + goalText(), tip], delay: 800 });
}
// Hết giờ (đua giờ)
function timeUp() { fail(T('Hết giờ!', 'Time\'s up!')); }

// ---------- Cập nhật ----------
const keys = { l: 0, r: 0 };
function update(dt) {
  fx.t += dt;
  stepFx(dt);
  if (!S || menuOpen) return;
  if (keys.l || keys.r) aim = L.clampAim(aim + (keys.r - keys.l) * dt * (keys.fine ? 0.5 : 1.7));
  if (S.over) return;
  if (fx.banner && fx.banner.t < fx.banner.life) { fx.banner.t += dt; if (!S.started) return; }
  S.ceilVis += (S.ceil - S.ceilVis) * Math.min(1, dt * 10);
  if (S.started) {
    S.time += dt;
    if (S.mode === 'time') { S.timeLeft -= dt; if (S.timeLeft <= 0) { S.timeLeft = 0; return timeUp(); } }
    const rows = L.onTick(S.pres, dt);
    if (rows) { descend(rows, true); if (S.over) return; }
  }
  const dl = L.rowsToLine(S.g, S.parity, S.ceil);
  fx.danger += ((dl <= 1 ? 1 : dl <= 2 ? 0.45 : 0) - fx.danger) * Math.min(1, dt * 4);
  if (bufFire > 0) { bufFire -= dt; if (!shot && bufFire > 0) { bufFire = 0; fire(); } }
  if (!shot) return;
  if (shot.ver !== ver) retrace();
  // bay theo đúng đường đã tính (khớp đường ngắm)
  let mv = 1100 * dt;
  const p = shot.pts;
  shot.spin += dt * 12;
  while (mv > 0 && shot) {
    const i = shot.seg * 2; if (i + 3 >= p.length) { land(); break; }
    const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], sl = Math.hypot(bx - ax, by - ay);
    const rem = sl - shot.d;
    if (mv < rem) { shot.d += mv; const k = shot.d / (sl || 1); shot.x = ax + (bx - ax) * k; shot.y = ay + (by - ay) * k; mv = 0; }
    else { mv -= rem; shot.seg++; shot.d = 0; shot.x = bx; shot.y = by; if ((shot.seg + 1) * 2 + 1 < p.length) Hub.sound.tone(760, 0.03, 'triangle', 0.08); }
  }
}
function stepFx(dt) {
  let j = 0;
  for (const p of fx.pops) { p.t += dt; if (p.t > 0 && !p.burst) { p.burst = 1; burst(p.x, p.y, p.v); } if (p.t < 0.22) fx.pops[j++] = p; } fx.pops.length = j;
  j = 0; for (const f of fx.falls) { f.vy += 1500 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.rot += f.vx * dt * 0.05; if (f.x < R || f.x > BW - R) f.vx = -f.vx; if (f.y < BH + 40) fx.falls[j++] = f; else if (!RM()) sparkle(f.x, BH - 10, f.v); } fx.falls.length = j;
  j = 0; for (const f of fx.floats) { f.t += dt; if (f.t > 0) f.y -= 34 * dt; if (f.t < 1.1) fx.floats[j++] = f; } fx.floats.length = j;
  j = 0; for (const r of fx.rings) { r.t += dt; if (r.t < (r.big ? 0.5 : 0.3)) fx.rings[j++] = r; } fx.rings.length = j;
  j = 0; for (const p of fx.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.vx *= 0.985; p.life -= dt; if (p.life > 0) fx.parts[j++] = p; } fx.parts.length = j;
  fx.shake = Math.max(0, fx.shake - dt); fx.flash = Math.max(0, fx.flash - dt * 2.5);
  fx.push += (0 - fx.push) * Math.min(1, dt * 9); if (Math.abs(fx.push) < 0.3) fx.push = 0;
  if (fx.land) { fx.land.t += dt; if (fx.land.t > 0.2) fx.land = null; }
  if (fx.swapT > 0) fx.swapT -= dt;
}
function burst(x, y, v) {
  if (RM() || fx.parts.length > 260) return;
  const c = colOf(v) === NC ? '#cfd3e6' : pal()[colOf(v)] || '#fff';
  for (let i = 0; i < 7; i++) { const a = rnd() * 6.283, sp = 70 + rnd() * 170; fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.45 + rnd() * 0.25, c, r: 2 + rnd() * 2.5 }); }
}
function sparkle(x, y, v) { if (fx.parts.length > 260) return; const c = colOf(v) === NC ? '#cfd3e6' : pal()[colOf(v)]; for (let i = 0; i < 3; i++) fx.parts.push({ x, y, vx: (rnd() - 0.5) * 120, vy: -120 - rnd() * 120, life: 0.4, c, r: 2 }); }

// ---------- Hình bóng (vẽ sẵn theo độ phân giải) ----------
const sprites = new Map();
function shade(c, f) { const n = parseInt(c.slice(1), 16), m = (v) => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))); return 'rgb(' + m(n >> 16) + ',' + m((n >> 8) & 255) + ',' + m(n & 255) + ')'; }
function ballBody(x, m, r, col) {
  const gr = x.createRadialGradient(m - r * 0.35, m - r * 0.42, r * 0.08, m, m, r);
  gr.addColorStop(0, shade(col, 1.65)); gr.addColorStop(0.25, shade(col, 1.08)); gr.addColorStop(0.75, col); gr.addColorStop(1, shade(col, 0.6));
  x.fillStyle = gr; x.beginPath(); x.arc(m, m, r - 0.6, 0, 6.283); x.fill();
  x.strokeStyle = shade(col, 0.5); x.globalAlpha = 0.5; x.lineWidth = 1; x.stroke(); x.globalAlpha = 1;
}
function gloss(x, m, r) {
  x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = r * 0.15; x.lineCap = 'round'; x.beginPath(); x.arc(m, m, r * 0.66, Math.PI * 1.08, Math.PI * 1.42); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(m - r * 0.38, m - r * 0.44, r * 0.11, 0, 6.283); x.fill();
  x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.ellipse(m + r * 0.2, m + r * 0.45, r * 0.42, r * 0.17, -0.3, 0, 6.283); x.fill();
}
function sprite(key, rr = R) {
  const k = key + ':' + rr + ':' + (Hub.settings.colorblind ? 1 : 0);
  let c = sprites.get(k); if (c) return c;
  const sc = px, sz = Math.ceil(rr * 2 * sc) + 4; c = document.createElement('canvas'); c.width = c.height = sz;
  const x = c.getContext('2d'); x.scale(sc, sc); const m = sz / sc / 2, r = rr, P = pal();
  const sym = (ci) => { if (Hub.settings.colorblind && ci >= 0 && ci < 6) { x.fillStyle = 'rgba(255,255,255,.92)'; x.font = '800 ' + Math.round(r * 0.95) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(SHAPES[ci], m, m + 1); } };
  if (typeof key === 'number') {
    const kd = kindOf(key), ci = colOf(key), col = P[ci] || '#888';
    if (kd === K.N) { ballBody(x, m, r, col); gloss(x, m, r); sym(ci); }
    else if (kd === K.ICE) {
      ballBody(x, m, r, col); sym(ci);
      const g2 = x.createLinearGradient(m - r, m - r, m + r, m + r); g2.addColorStop(0, 'rgba(235,252,255,.85)'); g2.addColorStop(0.5, 'rgba(190,235,255,.55)'); g2.addColorStop(1, 'rgba(160,220,255,.75)');
      x.fillStyle = g2; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; x.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 1.3; x.stroke();
      x.lineWidth = 0.9; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(m - r * 0.5, m - r * 0.2); x.lineTo(m, m + r * 0.1); x.lineTo(m + r * 0.45, m - r * 0.35); x.moveTo(m, m + r * 0.1); x.lineTo(m + r * 0.1, m + r * 0.6); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(m - r * 0.42, m - r * 0.45, r * 0.12, 0, 6.283); x.fill();
    } else if (kd === K.LOCK) {
      ballBody(x, m, r, col); gloss(x, m, r); sym(ci);
      x.strokeStyle = '#3b3f52'; x.lineWidth = r * 0.22; x.setLineDash([r * 0.32, r * 0.16]);
      x.beginPath(); x.moveTo(m - r * 0.75, m - r * 0.55); x.lineTo(m + r * 0.75, m + r * 0.55); x.moveTo(m + r * 0.75, m - r * 0.55); x.lineTo(m - r * 0.75, m + r * 0.55); x.stroke(); x.setLineDash([]);
      x.strokeStyle = '#9aa1b8'; x.lineWidth = r * 0.09; x.beginPath(); x.moveTo(m - r * 0.75, m - r * 0.55); x.lineTo(m + r * 0.75, m + r * 0.55); x.moveTo(m + r * 0.75, m - r * 0.55); x.lineTo(m - r * 0.75, m + r * 0.55); x.stroke();
      x.fillStyle = '#e8b83a'; x.strokeStyle = '#7a5a12'; x.lineWidth = 1; x.beginPath(); x.roundRect ? x.roundRect(m - r * 0.3, m - r * 0.05, r * 0.6, r * 0.48, 2) : x.rect(m - r * 0.3, m - r * 0.05, r * 0.6, r * 0.48); x.fill(); x.stroke();
      x.beginPath(); x.arc(m, m - r * 0.05, r * 0.2, Math.PI, 0); x.lineWidth = r * 0.1; x.strokeStyle = '#e8b83a'; x.stroke();
    } else if (kd === K.PET) {
      ballBody(x, m, r, col);
      x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(m, m + r * 0.05, r * 0.62, 0, 6.283); x.fill();
      // gà con
      x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(m, m + r * 0.1, r * 0.46, 0, 6.283); x.fill();
      x.fillStyle = '#ffb92e'; x.beginPath(); x.ellipse(m - r * 0.4, m + r * 0.2, r * 0.13, r * 0.22, 0.5, 0, 6.283); x.ellipse(m + r * 0.4, m + r * 0.2, r * 0.13, r * 0.22, -0.5, 0, 6.283); x.fill();
      x.fillStyle = '#2a2140'; x.beginPath(); x.arc(m - r * 0.16, m, r * 0.07, 0, 6.283); x.arc(m + r * 0.16, m, r * 0.07, 0, 6.283); x.fill();
      x.fillStyle = '#ff8a3d'; x.beginPath(); x.moveTo(m - r * 0.1, m + r * 0.12); x.lineTo(m + r * 0.1, m + r * 0.12); x.lineTo(m, m + r * 0.27); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,120,140,.5)'; x.beginPath(); x.arc(m - r * 0.28, m + r * 0.16, r * 0.07, 0, 6.283); x.arc(m + r * 0.28, m + r * 0.16, r * 0.07, 0, 6.283); x.fill();
      x.fillStyle = '#ffd84a'; x.beginPath(); x.ellipse(m, m - r * 0.38, r * 0.06, r * 0.12, 0, 0, 6.283); x.fill();
      gloss(x, m, r); sym(ci);
    } else if (kd === K.STONE || kd === K.STONE1) {
      const gr = x.createRadialGradient(m - r * 0.3, m - r * 0.35, r * 0.1, m, m, r); gr.addColorStop(0, '#d9d4cc'); gr.addColorStop(0.5, '#9c958b'); gr.addColorStop(1, '#5d574f');
      x.fillStyle = gr; x.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, rr2 = r * (0.86 + ((i * 37) % 7) / 60); x.lineTo(m + Math.cos(a) * rr2, m + Math.sin(a) * rr2); } x.closePath(); x.fill();
      x.strokeStyle = '#4a443d'; x.lineWidth = 1.2; x.stroke();
      x.strokeStyle = 'rgba(50,44,38,.75)'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(m - r * 0.2, m - r * 0.7); x.lineTo(m, m - r * 0.2); x.lineTo(m - r * 0.25, m + r * 0.25);
      if (kd === K.STONE1) { x.moveTo(m, m - r * 0.2); x.lineTo(m + r * 0.55, m + r * 0.1); x.lineTo(m + r * 0.4, m + r * 0.6); x.moveTo(m - r * 0.25, m + r * 0.25); x.lineTo(m - r * 0.7, m + r * 0.35); x.moveTo(m - r * 0.25, m + r * 0.25); x.lineTo(m + r * 0.05, m + r * 0.75); }
      x.stroke();
      x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(m - r * 0.4, m - r * 0.4, r * 0.14, 0, 6.283); x.fill();
    } else if (kd === K.BOMB) key = 'bomb';
  }
  if (key === 'bomb') {
    const gr = x.createRadialGradient(m - r * 0.3, m - r * 0.3, r * 0.1, m, m + r * 0.1, r); gr.addColorStop(0, '#6a6f88'); gr.addColorStop(0.5, '#2b2e40'); gr.addColorStop(1, '#0e0f18');
    x.fillStyle = gr; x.beginPath(); x.arc(m, m + r * 0.08, r * 0.86, 0, 6.283); x.fill();
    x.fillStyle = '#8a8fa6'; x.fillRect(m - r * 0.22, m - r * 0.92, r * 0.44, r * 0.28);
    x.strokeStyle = '#c9a26a'; x.lineWidth = r * 0.1; x.lineCap = 'round'; x.beginPath(); x.moveTo(m, m - r * 0.9); x.quadraticCurveTo(m + r * 0.3, m - r * 1.15, m + r * 0.5, m - r * 0.95); x.stroke();
    x.fillStyle = '#ff6b3d'; x.beginPath(); x.arc(m + r * 0.52, m - r * 0.95, r * 0.12, 0, 6.283); x.fill();
    x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.ellipse(m - r * 0.35, m - r * 0.2, r * 0.18, r * 0.1, -0.7, 0, 6.283); x.fill();
  } else if (key === 'rainbow') {
    for (let i = 0; i < 6; i++) { x.fillStyle = P[i]; x.beginPath(); x.moveTo(m, m); x.arc(m, m, r - 0.6, i * Math.PI / 3 - Math.PI / 2, (i + 1) * Math.PI / 3 - Math.PI / 2); x.closePath(); x.fill(); }
    const g3 = x.createRadialGradient(m - r * 0.3, m - r * 0.35, 0, m, m, r); g3.addColorStop(0, 'rgba(255,255,255,.85)'); g3.addColorStop(0.45, 'rgba(255,255,255,.15)'); g3.addColorStop(1, 'rgba(0,0,0,.25)');
    x.fillStyle = g3; x.beginPath(); x.arc(m, m, r - 0.6, 0, 6.283); x.fill(); gloss(x, m, r);
  } else if (key === 'line') {
    ballBody(x, m, r, '#7fb6ff');
    x.fillStyle = '#fff8c2'; x.strokeStyle = '#d9a400'; x.lineWidth = 1; x.beginPath();
    x.moveTo(m + r * 0.1, m - r * 0.75); x.lineTo(m - r * 0.38, m + r * 0.08); x.lineTo(m - r * 0.02, m + r * 0.08); x.lineTo(m - r * 0.15, m + r * 0.75); x.lineTo(m + r * 0.4, m - r * 0.12); x.lineTo(m + r * 0.04, m - r * 0.12); x.closePath(); x.fill(); x.stroke();
    gloss(x, m, r);
  } else if (key === 'aim') {
    ballBody(x, m, r, '#5b6b8f');
    x.strokeStyle = '#ff5d7a'; x.lineWidth = r * 0.13; x.beginPath(); x.arc(m, m, r * 0.5, 0, 6.283); x.moveTo(m, m - r * 0.8); x.lineTo(m, m + r * 0.8); x.moveTo(m - r * 0.8, m); x.lineTo(m + r * 0.8, m); x.stroke();
    x.fillStyle = '#ff5d7a'; x.beginPath(); x.arc(m, m, r * 0.12, 0, 6.283); x.fill();
  }
  sprites.set(k, c);
  return c;
}
function drawBall(v, x, y, s = 1, rr = R) {
  const sp = sprite(v, rr), d = sp.width / px * s;
  ctx.drawImage(sp, x - d / 2, y - d / 2, d, d);
}
// Vẽ nhanh: toạ độ thiết bị làm tròn, không co giãn (ảnh vẽ sẵn đúng độ phân giải) – nhanh hơn nhiều trên máy dựng hình bằng CPU
// và sắc nét hơn. Gọi giữa gridBegin()/gridEnd(); (ox, oy) = gốc logic hiện tại.
let gOX = 0, gOY = 0;
function gridBegin(ox, oy) { gOX = ox; gOY = oy; ctx.setTransform(1, 0, 0, 1, 0, 0); }
function gridEnd() { ctx.setTransform(px, 0, 0, px, gOX * px, gOY * px); }
function blitBall(v, x, y) { const sp = sprite(v); ctx.drawImage(sp, Math.round((x + gOX) * px - sp.width / 2), Math.round((y + gOY) * px - sp.height / 2)); }
const shotKey = (t, c) => (t === 'ball' ? c : t);

// ---------- Nền vẽ sẵn ----------
let bgLayer = null;
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function paintBg() {
  const o = Lay, c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const x = c.getContext('2d'); x.scale(px, px);
  const g = x.createLinearGradient(0, 0, 0, o.H); g.addColorStop(0, '#21184d'); g.addColorStop(0.55, '#1a2a5e'); g.addColorStop(1, '#0f3b57');
  x.fillStyle = g; x.fillRect(0, 0, o.W, o.H);
  // bong bóng mờ trang trí
  const r0 = L.rng(7);
  for (let i = 0; i < 26; i++) { const bx = r0() * o.W, by = r0() * o.H, br = 6 + r0() * 34; const gg = x.createRadialGradient(bx - br * 0.3, by - br * 0.3, 0, bx, by, br); gg.addColorStop(0, 'rgba(255,255,255,.10)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gg; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill(); }
  // giếng bàn chơi
  const bx = o.bx, by = o.by;
  x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 18; x.shadowOffsetY = 6;
  x.fillStyle = '#16123a'; x.beginPath(); x.roundRect ? x.roundRect(bx - 4, by - 4, BW + 8, BH + 8, 18) : x.rect(bx - 4, by - 4, BW + 8, BH + 8); x.fill(); x.restore();
  const wg = x.createLinearGradient(0, by, 0, by + BH); wg.addColorStop(0, '#2c2470'); wg.addColorStop(0.75, '#1f2f6a'); wg.addColorStop(1, '#173d63');
  x.fillStyle = wg; x.beginPath(); x.roundRect ? x.roundRect(bx, by, BW, BH, 14) : x.rect(bx, by, BW, BH); x.fill();
  // lưới chấm lục giác mờ
  x.fillStyle = 'rgba(255,255,255,.05)';
  for (let r = 0; r * ROWH + R < LIMIT_Y; r++) for (let cc = 0; cc < L.rowLen(r, 0); cc++) { const p = cellPos(r, cc, 0); x.beginPath(); x.arc(bx + p.x, by + p.y, 2, 0, 6.283); x.fill(); }
  // vùng bệ bắn
  const pg = x.createLinearGradient(0, by + LIMIT_Y, 0, by + BH); pg.addColorStop(0, 'rgba(10,8,30,.15)'); pg.addColorStop(1, 'rgba(10,8,30,.5)');
  x.fillStyle = pg; x.fillRect(bx, by + LIMIT_Y + 2, BW, BH - LIMIT_Y - 2);
  // bệ
  const sx = bx + SX, sy = by + SY;
  const bg2 = x.createRadialGradient(sx, sy + 20, 4, sx, sy + 20, 58); bg2.addColorStop(0, '#5a4bb0'); bg2.addColorStop(1, '#2a2168');
  x.fillStyle = bg2; x.beginPath(); x.ellipse(sx, sy + 30, 62, 22, 0, 0, 6.283); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.stroke();
  // nôi bóng kế tiếp
  const nx = bx + SX - 84, ny = by + SY - 4;
  x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.arc(nx, ny, 26, 0, 6.283); x.fill(); x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.5; x.stroke();
  // khung kính viền
  x.strokeStyle = 'rgba(160,190,255,.35)'; x.lineWidth = 2; x.beginPath(); x.roundRect ? x.roundRect(bx, by, BW, BH, 14) : x.rect(bx, by, BW, BH); x.stroke();
  // các bảng bên (chế độ ngang) / thanh trên + dưới (dọc)
  x.fillStyle = 'rgba(255,255,255,.06)'; x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5;
  const card = (cx, cy, w, h) => { x.beginPath(); x.roundRect ? x.roundRect(cx, cy, w, h, 16) : x.rect(cx, cy, w, h); x.fill(); x.stroke(); };
  if (o.wide) { card(10, 76, o.SP - 2, 214); card(o.bx + BW + 10, 10, o.SP - 2, 276); }
  bgLayer = { c, key: o.key };
}

// ---------- Vẽ ----------
let trCache = null;
function guideFor() {
  const s = S, aimLong = s.aimShots > 0, D = s.D;
  const len = aimLong ? Infinity : D.guide, nb = aimLong ? 3 : D.bounces;
  const k = aim.toFixed(4) + ':' + ver + ':' + s.ceil + ':' + len + ':' + nb;
  if (guideKey === k) return guide;
  guideKey = k; guide = L.trace(s.g, s.parity, s.ceil, SX, SY, aim, len, nb); guide.ghost = !!aimLong; // chỉ hiện vòng đích khi dùng bóng Ngắm xa; bình thường chỉ có đường chéo
  return guide;
}
function render() {
  if (!Lay) layout(); if (!Lay) return;
  const o = Lay, s = S;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!bgLayer || bgLayer.key !== o.key) paintBg();
  ctx.drawImage(bgLayer.c, 0, 0);
  ctx.setTransform(px, 0, 0, px, 0, 0);
  if (!s) return;
  const bx = o.bx, by = o.by;
  let shx = 0, shy = 0;
  if (fx.shake > 0 && !RM()) { shx = (rnd() - 0.5) * fx.shake * 14; shy = (rnd() - 0.5) * fx.shake * 10; }
  ctx.save(); ctx.translate(bx + shx, by + shy);
  ctx.beginPath(); ctx.rect(0, 0, BW, BH); ctx.clip();
  const cy = s.ceilVis, py = fx.push;
  // trần (khối ép) – thấy rõ khi trần hạ xuống
  if (cy > 1) {
    ctx.fillStyle = '#3e3678'; ctx.fillRect(0, 0, BW, cy); ctx.fillStyle = '#4f4596'; ctx.fillRect(0, cy - 10, BW, 10);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let xx = 12; xx < BW; xx += 28) { ctx.beginPath(); ctx.arc(xx, cy - 6, 2.4, 0, 6.283); ctx.fill(); }
  }
  const warnRow = s.pres && s.pres.missLeft === 1 && s.pres.miss < 99;
  const wob = (warnRow || (s.pres && s.pres.tick && s.pres.t < 2.5)) && !RM() ? Math.sin(fx.t * 40) * 1.2 : 0;
  ctx.fillStyle = '#8c7de0'; ctx.fillRect(0, cy - 3 + wob, BW, 4);
  // vạch đỏ
  const dg = fx.danger, pulse = 0.5 + 0.5 * Math.sin(fx.t * 9);
  if (dg > 0.02) { const vg = ctx.createLinearGradient(0, LIMIT_Y - 120, 0, LIMIT_Y); vg.addColorStop(0, 'rgba(255,40,80,0)'); vg.addColorStop(1, 'rgba(255,40,80,' + (0.28 * dg * (0.6 + 0.4 * pulse)).toFixed(3) + ')'); ctx.fillStyle = vg; ctx.fillRect(0, LIMIT_Y - 120, BW, 120); }
  ctx.strokeStyle = 'rgba(255,90,120,' + (0.55 + dg * 0.45 * pulse).toFixed(3) + ')'; ctx.lineWidth = 2 + dg * 1.5; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(0, LIMIT_Y); ctx.lineTo(BW, LIMIT_Y); ctx.stroke(); ctx.setLineDash([]);
  // lưới bóng
  const g = s.g, par = s.parity;
  let bombs = 0;
  gridBegin(bx + shx, by + shy);
  for (let r = 0; r < g.length; r++) {
    const row = g[r];
    for (let c = 0; c < row.length; c++) {
      const v = row[c]; if (v < 0) continue;
      const p = cellPos(r, c, par);
      blitBall(v, p.x, p.y + cy + py + (r === 0 ? wob : 0));
      if (v >> 4 === K.BOMB) bombs++;
    }
  }
  for (const f of fx.falls) blitBall(f.v, f.x, f.y);
  gridEnd();
  if (bombs && !RM()) {
    // tia lửa ngòi bom nhấp nháy
    ctx.fillStyle = 'rgba(255,200,80,' + (0.55 + 0.45 * Math.sin(fx.t * 14)).toFixed(2) + ')'; ctx.beginPath();
    for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] >= 0 && g[r][c] >> 4 === K.BOMB) { const p = cellPos(r, c, par), x = p.x + R * 0.52, y = p.y + cy + py - R * 0.87; ctx.moveTo(x + 2.6, y); ctx.arc(x, y, 2.6, 0, 6.283); }
    ctx.fill();
  }
  // bóng đáp: nảy nhẹ
  if (fx.land) { const k = 1 - fx.land.t / 0.2; ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * k).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fx.land.x, fx.land.y + py, R * (1 + (1 - k) * 0.5), 0, 6.283); ctx.stroke(); }
  // nổ
  for (const p of fx.pops) {
    if (p.t < 0) { drawBall(p.v, p.x, p.y); continue; }
    const k = p.t / 0.22; ctx.globalAlpha = 1 - k; drawBall(p.v, p.x, p.y, 1 + k * 0.5); ctx.globalAlpha = 1;
  }
  ctx.lineWidth = 3;
  for (const r of fx.rings) { const life = r.big ? 0.5 : 0.3, k = r.t / life; ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.c || (r.big ? '#ffb347' : '#ffffff'); ctx.beginPath(); ctx.arc(r.x, r.y, R * (r.big ? 1 + k * 4 : 0.9 + k * 1.4), 0, 6.283); ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (const p of fx.parts) { ctx.globalAlpha = Math.min(1, p.life * 2.4); ctx.fillStyle = p.c; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
  ctx.globalAlpha = 1;
  // đường ngắm
  if (!shot && !s.over) {
    const gd = guideFor(), pts = gd.pts, col = s.special ? '#ffffff' : pal()[s.cur];
    ctx.fillStyle = col;
    const ph = 16 - (fx.t * 40) % 16;
    let total = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], ay = pts[i + 1], bx2 = pts[i + 2], by2 = pts[i + 3], sl = Math.hypot(bx2 - ax, by2 - ay);
      for (let d = (16 - ((total + ph) % 16)) % 16; d < sl; d += 16) {
        const tt = total + d; if (tt < 34) continue;
        const fade = gd.cut ? Math.max(0.12, 1 - tt / (gd.len + 1)) : 1;
        ctx.globalAlpha = 0.85 * fade; ctx.beginPath(); ctx.arc(ax + (bx2 - ax) * d / sl, ay + (by2 - ay) * d / sl, 3.2, 0, 6.283); ctx.fill();
      }
      total += sl;
    }
    ctx.globalAlpha = 1;
    if (gd.ghost && gd.cell && !gd.cut) {
      const p = cellPos(gd.cell[0], gd.cell[1], par);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(p.x, p.y + cy, R - 2, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
  }
  // bóng đang bay
  if (shot) {
    const key = shotKey(shot.t, shot.c);
    if (!RM()) { ctx.globalAlpha = 0.3; const p = shot.pts, i = shot.seg * 2; const dx = (p[i + 2] ?? p[i]) - p[i], dy = (p[i + 3] ?? p[i + 1]) - p[i + 1], dl = Math.hypot(dx, dy) || 1; drawBall(key, shot.x - dx / dl * 14, shot.y - dy / dl * 14, 0.8); ctx.globalAlpha = 1; }
    gridBegin(bx + shx, by + shy); blitBall(key, shot.x, shot.y); gridEnd();
  }
  // bệ bắn: ống phóng + vòng năng lượng
  drawLauncher(s);
  // nổi chữ
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const f of fx.floats) {
    if (f.t < 0) continue;
    ctx.globalAlpha = Math.min(1, (1.1 - f.t) * 2.5); const sz = f.big ? 24 : 17; ctx.font = '900 ' + sz + 'px ' + FONT;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,10,50,.75)'; ctx.strokeText(f.s, f.x, f.y); ctx.fillStyle = f.c || '#fff'; ctx.fillText(f.s, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (fx.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (fx.flash * 0.3).toFixed(3) + ')'; ctx.fillRect(0, 0, BW, BH); }
  if (fx.banner && fx.banner.t < fx.banner.life) drawBanner(fx.banner);
  ctx.restore();
  drawHud(s);
}
function drawLauncher(s) {
  const x = SX, y = SY;
  // vòng năng lượng (đầy = bóng đặc biệt)
  if (s.mode !== 'puz') {
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(x, y, 25, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    const k = Math.min(1, s.meter / L.METER); if (k > 0) { ctx.strokeStyle = k > 0.8 ? '#ffd34d' : '#7cf0ff'; ctx.beginPath(); ctx.arc(x, y, 25, Math.PI * 0.9 - Math.PI * 0.8 * k, Math.PI * 0.9); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(aim + Math.PI / 2);
  const gr = ctx.createLinearGradient(-9, 0, 9, 0); gr.addColorStop(0, '#6d5fd0'); gr.addColorStop(0.5, '#b9adff'); gr.addColorStop(1, '#5a4bb8');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(-8, -R - 22); ctx.lineTo(8, -R - 22); ctx.lineTo(10, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe28a'; ctx.fillRect(-8, -R - 24, 16, 4);
  ctx.restore();
  if (!s.over && !shot) drawBall(shotKey(s.special || 'ball', s.cur), x, y, fx.swapT > 0 ? 1 - fx.swapT * 2 : 1);
  else if (shot && !s.over) drawBall(s.special ? s.special : s.cur, x, y, 0.85);
  // bóng kế tiếp (chạm để đổi)
  const nx = SX - 84, ny = SY - 4;
  if (!s.over) drawBall(s.next, nx, ny, 0.9);
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(nx, ny, 22, -2.4, -0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(nx, ny, 22, 0.75, 2.25); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(T('đổi ⇄', 'swap ⇄'), nx, ny + 34);
  if (s.mode === 'puz') { // hàng chờ của câu đố
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '700 9px ' + FONT; ctx.fillText(T('chờ', 'queue'), 24, LIMIT_Y + 16);
    for (let i = 0; i < 3; i++) { const v = s.def.queue[s.fired + 2 + i]; if (v == null || s.fired + 2 + i >= s.shotsMax + 1) break; ctx.globalAlpha = 0.85 - i * 0.2; drawBall(v, 24, LIMIT_Y + 34 + i * 22, 0.62); } ctx.globalAlpha = 1;
  }
  // phát còn lại
  if (s.shotsLeft !== Infinity) {
    const low = s.shotsLeft <= 3;
    ctx.fillStyle = low ? '#ff6b8a' : '#ffffff'; ctx.font = '900 30px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText(String(s.shotsLeft), SX + 94, SY - 12);
    ctx.font = '700 11px ' + FONT; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(T('phát còn lại', 'shots left'), SX + 94, SY + 10);
  } else if (s.mode === 'time') {
    const low = s.timeLeft <= 10;
    ctx.fillStyle = low ? '#ff6b8a' : '#ffffff'; ctx.font = '900 28px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText(fmtTime(s.timeLeft), SX + 94, SY - 12);
    ctx.font = '700 11px ' + FONT; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(T('thời gian', 'time'), SX + 94, SY + 10);
  }
  // nhịp ép trần: chấm phát trượt + vòng giờ
  drawPressure(s, 236, BH - 16);
}
const fmtTime = (t) => { const v = Math.max(0, Math.ceil(t)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
function drawPressure(s, x, y) {
  const p = s.pres; if (!p || p.miss >= 99) return;
  const n = p.miss, left = p.missLeft, gap = Math.min(9, 62 / n);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i < left ? (left === 1 ? '#ff6b8a' : '#b9adff') : 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(x + i * gap, y, 3.6, 0, 6.283); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 10px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const lbl = s.mode === 'arc' || s.mode === 'time' ? T('hàng mới', 'new row') : T('trần hạ', 'ceiling');
  ctx.textAlign = 'right'; ctx.fillText(lbl, x - 8, y);
  if (p.tick) {
    const k = Math.max(0, p.t / p.tick), cx = x + n * gap + 14;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(cx, y, 9, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = p.t < 2.5 ? '#ff6b8a' : '#7cf0ff'; ctx.beginPath(); ctx.arc(cx, y, 9, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); ctx.stroke();
  }
}
function drawBanner(b) {
  const a = Math.min(1, b.t * 5, (b.life - b.t) * 4);
  ctx.globalAlpha = Math.max(0, a);
  const w = BW - 40, h = b.tip ? 176 : 124, x = 20, y = 150 - (1 - a) * 20;
  ctx.fillStyle = 'rgba(16,10,44,.88)'; rr(x, y, w, h, 18); ctx.fill(); ctx.strokeStyle = 'rgba(185,173,255,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd34d'; ctx.font = '900 24px ' + FONT; ctx.fillText(b.title, BW / 2, y + 30);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 15px ' + FONT; ctx.fillText(b.goal, BW / 2, y + 62, w - 20);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '700 13px ' + FONT; ctx.fillText(b.sub, BW / 2, y + 88, w - 20);
  if (b.tip) {
    const kk = { ice: mk(K.ICE, 1), stone: mk(K.STONE), bomb: 'bomb', lock: mk(K.LOCK, 0), pets: mk(K.PET, 2) }[b.tip];
    drawBall(kk, x + 30, y + 136);
    ctx.textAlign = 'left'; ctx.fillStyle = '#c9f3ff'; ctx.font = '700 12px ' + FONT;
    wrap(T(TIPS[b.tip][0], TIPS[b.tip][1]), x + 54, y + 126, w - 66, 15);
  }
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '600 11px ' + FONT; ctx.fillText(T('chạm để bắt đầu', 'tap to start'), BW / 2, y + h - 12);
  ctx.globalAlpha = 1;
}
function wrap(t, x, y, w, lh) { const ws = t.split(' '); let line = ''; for (const wd of ws) { const tt = line ? line + ' ' + wd : wd; if (ctx.measureText(tt).width > w && line) { ctx.fillText(line, x, y); y += lh; line = wd; } else line = tt; } if (line) ctx.fillText(line, x, y); }
function drawBtn(b, label, sub, active, disabled) {
  ctx.globalAlpha = disabled ? 0.45 : 1;
  ctx.fillStyle = active ? 'rgba(255,211,77,.25)' : 'rgba(255,255,255,.09)'; rr(b.x, b.y, b.w, b.h, 14); ctx.fill();
  ctx.strokeStyle = active ? '#ffd34d' : 'rgba(255,255,255,.18)'; ctx.lineWidth = active ? 2.5 : 1.5; ctx.stroke();
  ctx.globalAlpha = 1;
}
function drawHud(s) {
  const o = Lay;
  ctx.textBaseline = 'middle';
  const bst = boosts(), puz = s.mode === 'puz';
  // nút menu
  const mb = btns.find((b) => b.id === 'menu');
  drawBtn(mb);
  ctx.fillStyle = '#fff'; ctx.font = '800 15px ' + FONT; ctx.textAlign = 'center';
  if (o.wide) ctx.fillText('☰  ' + T('Menu', 'Menu'), mb.x + mb.w / 2, mb.y + mb.h / 2);
  else { for (let i = -1; i <= 1; i++) { ctx.fillRect(mb.x + 13, mb.y + mb.h / 2 + i * 7 - 1.25, 20, 2.5); } }
  // bóng đặc biệt
  for (const b of btns) {
    if (!b.id.startsWith('b:')) continue;
    const k = b.id.slice(2), n = bst[k] || 0, act = s.special === k || (k === 'aim' && s.aimShots > 0);
    drawBtn(b, '', '', act, puz || (!n && !act));
    ctx.globalAlpha = puz || (!n && !act) ? 0.45 : 1;
    const big = b.h > 64, cx = b.x + b.w / 2, cyy = b.y + (big ? b.h * 0.4 : b.h * 0.42);
    drawBall(k, cx, cyy, big ? 1.25 : 1);
    ctx.font = '700 ' + (big ? 12 : 10.5) + 'px ' + FONT; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.textAlign = 'center';
    ctx.fillText(k === 'aim' && s.aimShots > 0 ? T('còn ', '') + s.aimShots + T(' phát', ' shots') : bname(k), cx, b.y + b.h - (big ? 12 : 9));
    // số lượng
    ctx.fillStyle = n ? '#ffd34d' : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(b.x + b.w - 12, b.y + 12, 10, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#2a1d00'; ctx.font = '900 12px ' + FONT; ctx.fillText(String(n), b.x + b.w - 12, b.y + 12.5);
    ctx.globalAlpha = 1;
  }
  const title = modeTitle(), goal = goalText();
  if (o.wide) {
    const x = 10 + (o.SP - 2) / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9adff'; ctx.font = '800 13px ' + FONT; ctx.fillText(diffName(s.mode === 'day' ? 'n' : diff).toUpperCase(), x, 98);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 22px ' + FONT; ctx.fillText(title, x, 124, o.SP - 16);
    if (s.mode === 'lv' || s.mode === 'puz') { const k = Hub.get(s.mode === 'puz' ? 'pstars' : 'astars', {})[s.n] || 0; ctx.fillStyle = '#ffd34d'; ctx.font = '800 16px ' + FONT; ctx.fillText('★'.repeat(k) + '☆'.repeat(3 - k), x, 148); }
    ctx.fillStyle = '#ffe9a8'; ctx.font = '800 15px ' + FONT; ctx.fillText(goal, x, 176, o.SP - 16);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 11px ' + FONT; ctx.fillText(T('ĐIỂM', 'SCORE'), x, 212);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px ' + FONT; ctx.fillText(String(s.score), x, 240);
    if (s.combo >= 2) { ctx.fillStyle = '#7cf0ff'; ctx.font = '800 13px ' + FONT; ctx.fillText(T('Chuỗi ×', 'Combo ×') + s.combo, x, 270); }
    else if (s.mode === 'lv' || s.mode === 'day') { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '700 11px ' + FONT; ctx.fillText('3★: ' + T('còn ≥ ', '≥ ') + Math.ceil(s.shotsMax * 0.35) + T(' phát', ' shots left'), x, 270); }
    else if (s.mode === 'arc' || s.mode === 'time') { const bv = Hub.best(s.mode === 'arc' ? { e: 'easy', n: 'normal', h: 'hard' }[diff] : 'time-' + diff); if (bv) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '700 11px ' + FONT; ctx.fillText(T('Kỷ lục ', 'Best ') + bv, x, 270); } }
    if (o.small) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '700 12px ' + FONT; ctx.fillText(T('📱 Xoay dọc để bàn to hơn', '📱 Rotate for a bigger board'), x, 318, o.SP - 8); }
    // cột phải: bóng kế tiếp + hướng dẫn nhanh
    const rx = o.bx + BW + 10 + (o.SP - 2) / 2;
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 11px ' + FONT; ctx.fillText(T('BÓNG ĐANG BẮN', 'CURRENT'), rx, 32);
    drawBall(shotKey(s.special || 'ball', s.cur), rx - 34, 70, 1.4); drawBall(s.next, rx + 34, 70, 1.1);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 11px ' + FONT; ctx.fillText(T('kế tiếp', 'next'), rx + 34, 98);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 12px ' + FONT;
    const tips = Hub.input && matchMedia('(pointer: coarse)').matches ? [T('Kéo để ngắm · thả để bắn', 'Drag to aim · release'), T('Chạm bóng nhỏ để đổi', 'Tap small ball to swap')] : [T('Chuột: ngắm & bấm để bắn', 'Mouse: aim & click'), T('← → ngắm · Space bắn', '← → aim · Space fire'), T('X đổi bóng · 1–4 đặc biệt', 'X swap · 1–4 boosters')];
    tips.forEach((t, i) => ctx.fillText(t, rx, 130 + i * 19, o.SP - 16));
    if (s.mode !== 'puz') {
      const k = Math.min(1, s.meter / L.METER), w = o.SP - 40, x0 = rx - w / 2;
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 11px ' + FONT; ctx.fillText(T('NĂNG LƯỢNG → BÓNG THƯỞNG', 'ENERGY → BONUS BALL'), rx, 228, o.SP - 16);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(x0, 242, w, 12, 6); ctx.fill();
      if (k > 0) { const gg = ctx.createLinearGradient(x0, 0, x0 + w, 0); gg.addColorStop(0, '#7cf0ff'); gg.addColorStop(1, '#ffd34d'); ctx.fillStyle = gg; rr(x0, 242, Math.max(12, w * k), 12, 6); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '800 11px ' + FONT; ctx.fillText(T('BÓNG ĐẶC BIỆT', 'BOOSTERS'), rx, 288);
  } else {
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '900 17px ' + FONT; ctx.fillText(title, 60, 18, 150);
    ctx.fillStyle = '#ffe9a8'; ctx.font = '800 13px ' + FONT; ctx.fillText(goal, 60, 39, 170);
    if (s.mode === 'lv' || s.mode === 'puz') { const k = Hub.get(s.mode === 'puz' ? 'pstars' : 'astars', {})[s.n] || 0; ctx.fillStyle = '#ffd34d'; ctx.font = '800 12px ' + FONT; ctx.textAlign = 'left'; ctx.fillText('★'.repeat(k) + '☆'.repeat(3 - k), 60 + Math.min(150, ctx.measureText(title).width + 46), 18); }
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 10px ' + FONT; ctx.fillText(T('ĐIỂM', 'SCORE') + ' · ' + diffName(s.mode === 'day' ? 'n' : diff), o.W - 8, 15);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 24px ' + FONT; ctx.fillText(String(s.score), o.W - 8, 38);
  }
}
const diffName = (d) => ({ e: T('Dễ', 'Easy'), n: T('Vừa', 'Normal'), h: T('Khó', 'Hard') }[d]);

// ---------- Điều khiển ----------
let aiming = false, ptrType = 'mouse';
const toLocal = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * Lay.W, (e.clientY - r.top) / r.height * Lay.H]; };
function aimAt(x, y) {
  const bx = x - Lay.bx, by = y - Lay.by;
  let a = Math.atan2(by - SY, bx - SX);
  if (a > 0) a = a > Math.PI / 2 ? L.AIM_MIN : L.AIM_MAX;
  aim = L.clampAim(a);
  return by;
}
cv.addEventListener('pointerdown', (e) => {
  if (!S || !Lay || e.button > 0) return;
  e.preventDefault(); ptrType = e.pointerType;
  const [x, y] = toLocal(e);
  const b = hitBtn(x, y);
  if (b) { if (b.id === 'menu') Hub.menu(); else if (b.id === 'swap') swap(); else useBoost(b.id.slice(2)); return; }
  if (S.over || Hub.paused || menuOpen) return;
  if (fx.banner && fx.banner.t < fx.banner.life) { fx.banner.t = fx.banner.life; return; }
  aiming = true; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  aimAt(x, y);
});
cv.addEventListener('pointermove', (e) => {
  if (!S || !Lay) return;
  const [x, y] = toLocal(e);
  if (aiming || (e.pointerType === 'mouse' && !hitBtn(x, y))) aimAt(x, y);
  cv.style.cursor = hitBtn(x, y) ? 'pointer' : 'crosshair';
});
const up = (e) => {
  if (!aiming) return; aiming = false;
  const [x, y] = toLocal(e);
  const by = aimAt(x, y);
  if (e.type === 'pointercancel') return;
  // kéo xuống dưới bệ bắn = huỷ phát
  if (by < SY - 6 || e.pointerType === 'mouse') fire();
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (menuOpen || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.l = 1; keys.fine = e.shiftKey; }
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.r = 1; keys.fine = e.shiftKey; }
  else if (/^Digit[1-4]$/.test(e.code)) useBoost(L.BOOSTS[+e.code.slice(5) - 1]);
  else if (e.code === 'KeyM') openMenu('home', true);
});
addEventListener('keyup', (e) => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
addEventListener('blur', () => { keys.l = keys.r = 0; });
Hub.input.onAction((a) => { if (menuOpen) return; if (a === 'a') fire(); else if (a === 'b') swap(); });
Hub.input.onDir((d) => { if (d === 'up' && !menuOpen) fire(); });

// ---------- Menu chế độ / chọn màn (DOM, nút to) ----------
const menu = document.getElementById('menu');
// [w28] bảng chế độ đang mở (che nút ☰ vẽ trên bàn): hiện ☰ của Hub; đang chơi: dùng nút ☰ trên bàn
new MutationObserver(() => { Hub.menuBtn = !menu.hidden; }).observe(menu, { attributes: true, attributeFilter: ['hidden'] }); Hub.menuBtn = !menu.hidden;
let menuView = 'home';
// [w28] nút ☰ vẽ trên bàn chơi là lối vào menu chung của Hub (tạm dừng, cài đặt, thoát); "Chế độ & màn" là một mục trong đó (phím M vẫn mở thẳng)
Hub.menuItems = [{ vi: 'Chế độ & màn', en: 'Modes & levels', icon: 'grid', on: () => openMenu() }];
function openMenu(view = 'home', byKey = false) {
  menuOpen = true; aiming = false; keys.l = keys.r = 0; menuView = view; Hub.music.stop(); renderMenu(); menu.hidden = false;
  if (byKey) { const f = menu.querySelector('.primary') || menu.querySelector('.mode.cur'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 30); }
}
function closeMenu() { menuOpen = false; menu.hidden = true; if (S && S.started && !S.over) Hub.music.start(112); }
const MODES = [
  { id: 'lv', icon: '🗺️', vi: 'Màn chơi', en: 'Levels', dvi: '120 màn: bắn sạch, cứu gà con, đạt điểm', den: '120 levels: clear, rescue chicks, hit the score' },
  { id: 'arc', icon: '♾️', vi: 'Vô tận', en: 'Arcade', dvi: 'Hàng mới rơi nhanh dần, trụ lâu nhất', den: 'Rows drop faster and faster – survive' },
  { id: 'time', icon: '⏱️', vi: 'Đua giờ', en: 'Time attack', dvi: 'Ghi điểm tối đa trước khi hết giờ', den: 'Max score before the clock hits zero' },
  { id: 'puz', icon: '🧩', vi: 'Giải đố', en: 'Puzzles', dvi: '60 câu đố: hàng bóng cố định, vừa khít', den: '60 puzzles: fixed queue, tight shot count' },
  { id: 'day', icon: '📅', vi: 'Thử thách ngày', en: 'Daily', dvi: 'Một bàn mới mỗi ngày, thưởng bóng đặc biệt', den: 'A new board every day, booster reward' }
];
function modeSub(id) {
  if (id === 'lv') return (Hub.get('amax', 0) + 1) + '/' + L.LV_LEN + ' · ' + totalStars('astars') + '★';
  if (id === 'puz') return (Hub.get('pmax', 0) + 1) + '/' + L.PZ_LEN + ' · ' + totalStars('pstars') + '★';
  if (id === 'arc') { const b = Hub.best({ e: 'easy', n: 'normal', h: 'hard' }[diff]); return b ? T('Kỷ lục ', 'Best ') + b : T('Chưa có kỷ lục', 'No record yet'); }
  if (id === 'time') { const b = Hub.best('time-' + diff); return b ? T('Kỷ lục ', 'Best ') + b : T('Chưa có kỷ lục', 'No record yet'); }
  const d = Hub.daily.done(); return Hub.daily.label() + (d ? ' · ✓ ' + (d.score || '') : '');
}
const DIFF_D = { e: ['Nhiều phát, ngắm tới đích, trần hạ chậm', 'More shots, full aim line, slow ceiling'], n: ['Cân bằng: đường ngắm vừa, trần hạ sau 6 phát trượt', 'Balanced: medium aim line, ceiling drops every 6 misses'], h: ['Ít phát, ngắm ngắn, thêm màu, trần hạ theo giờ', 'Fewer shots, short aim, extra colour, timed ceiling'] };
function renderMenu() {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const b = boosts();
  if (menuView === 'home') {
    const resume = S && S.started && !S.over;
    menu.innerHTML = '<div class="mc"><div class="mh"><h2>' + T('Bắn Bong Bóng', 'Bubble Pop') + '</h2>' +
      (resume ? '<button class="primary" data-a="resume">▶ ' + T('Tiếp tục ván', 'Resume') + ' · ' + esc(modeTitle()) + '</button>' : '') +
      '<div class="dseg" role="group" aria-label="' + T('Độ khó', 'Difficulty') + '">' + ['e', 'n', 'h'].map((d) => '<button data-d="' + d + '" aria-pressed="' + (d === diff) + '">' + diffName(d) + '</button>').join('') + '</div>' +
      '<p class="dd">' + esc(T(DIFF_D[diff][0], DIFF_D[diff][1])) + '</p></div>' +
      '<div class="modes">' + MODES.map((m) => '<button class="mode' + (m.id === mode2 ? ' cur' : '') + '" data-m="' + m.id + '"><span class="mi">' + m.icon + '</span><span class="mt"><b>' + T(m.vi, m.en) + '</b><small>' + esc(T(m.dvi, m.den)) + '</small><em>' + esc(modeSub(m.id)) + '</em></span></button>').join('') + '</div>' +
      '<div class="inv"><span>' + T('Bóng đặc biệt', 'Boosters') + ':</span>' + L.BOOSTS.map((k) => '<span class="chip">' + bname(k) + ' <b>' + (b[k] || 0) + '</b></span>').join('') + '</div></div>';
  } else {
    const puz = menuView === 'puz', LEN = puz ? L.PZ_LEN : L.LV_LEN, max = Hub.get(puz ? 'pmax' : 'amax', 0), st = Hub.get(puz ? 'pstars' : 'astars', {}), cur = Math.min(max, Hub.get(puz ? 'pl' : 'al', 0));
    let h = '<div class="mc lv"><div class="lvh"><button class="back" data-a="home" aria-label="' + T('Quay lại', 'Back') + '">‹</button><h2>' + (puz ? T('Giải đố', 'Puzzles') : T('Màn chơi', 'Levels')) + '</h2><span class="tot">' + totalStars(puz ? 'pstars' : 'astars') + ' / ' + LEN * 3 + ' ★</span></div>' +
      '<button class="primary" data-l="' + cur + '">▶ ' + (puz ? T('Chơi câu đố ', 'Play puzzle ') : T('Chơi màn ', 'Play level ')) + (cur + 1) + '</button><div class="grid">';
    for (let i = 0; i < LEN; i++) {
      const k = st[i] || 0, lock = i > max;
      const tag = puz ? '' : (() => { const sp = L.levelSpec(i); return sp.goal === 'pets' ? '🐣' : sp.goal === 'score' ? '🎯' : ''; })();
      h += '<button class="lvb' + (i === cur ? ' cur' : '') + (k ? ' done' : '') + '" data-l="' + i + '"' + (lock ? ' disabled aria-label="' + T('Khoá', 'Locked') + '"' : '') + '><b>' + (lock ? '🔒' : i + 1) + '</b><i>' + (lock ? '' : '★'.repeat(k) + '<span>' + '★'.repeat(3 - k) + '</span>') + '</i>' + (tag && !lock ? '<u>' + tag + '</u>' : '') + '</button>';
    }
    menu.innerHTML = h + '</div></div>';
    const c = menu.querySelector('.lvb.cur'); if (c) setTimeout(() => c.scrollIntoView({ block: 'center' }), 0);
  }
}
menu.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  Hub.sound.play('click');
  if (t.dataset.a === 'resume') return closeMenu();
  if (t.dataset.a === 'home') { menuView = 'home'; return renderMenu(); }
  if (t.dataset.d) { diff = t.dataset.d; Hub.set('diff', diff); return renderMenu(); }
  if (t.dataset.m) {
    const m = t.dataset.m; mode2 = m; Hub.set('mode2', m);
    if (m === 'lv' || m === 'puz') { menuView = m; return renderMenu(); }
    return startMode(m, 0);
  }
  if (t.dataset.l != null) { const n = +t.dataset.l; startMode(menuView === 'puz' ? 'puz' : 'lv', n); }
});
function startMode(m, n) {
  mode2 = m; Hub.set('mode2', m);
  if (m === 'lv') Hub.set('al', n); if (m === 'puz') Hub.set('pl', n);
  Hub.music.stop();
  newRun(m, n);
  menuOpen = false; menu.hidden = true;
}
Hub.on('restart', () => { Hub.music.stop(); if (S) startMode(S.mode, S.n); else startMode(mode2, 0); });
if (Hub.race) Hub.race.adapt({
  modes: MODES.filter((m) => m.id !== 'day').map((m) => [m.id, m.vi, m.en]), mode: () => (mode2 === 'day' ? 'arc' : mode2),
  levels: { count: (m) => (m === 'lv' ? L.LV_LEN : m === 'puz' ? L.PZ_LEN : 1), cur: () => (S && (S.mode === 'lv' || S.mode === 'puz') ? S.n : 0), label: (i, m) => (m === 'puz' ? T('Câu đố ', 'Puzzle ') : T('Màn ', 'Level ')) + (i + 1) },
  load: (c) => { const m = MODES.some((x) => x.id === c.mode && x.id !== 'day') ? c.mode : 'arc'; Hub.music.stop(); mode2 = m; newRun(m, m === 'lv' || m === 'puz' ? c.lv : 0); menuOpen = false; menu.hidden = true; },
  score: () => (S ? S.score : null), rankBy: (m) => (m === 'lv' || m === 'puz' ? 'time' : 'score'), dur: 180
});
Hub.on('pause', () => { Hub.music.stop(); aiming = false; keys.l = keys.r = 0; });
Hub.on('resume', () => { if (S && S.started && !S.over && !menuOpen) Hub.music.start(112); });
Hub.on('settings', () => { sprites.clear(); if (!menu.hidden) renderMenu(); });

// ---------- Khởi động ----------
if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(area);
addEventListener('resize', () => layout());
layout();
{
  const m = mode2 === 'puz' ? 'puz' : mode2 === 'lv' ? 'lv' : mode2;
  const n = m === 'lv' ? Math.min(Hub.get('al', 0), Hub.get('amax', 0)) : m === 'puz' ? Math.min(Hub.get('pl', 0), Hub.get('pmax', 0)) : 0;
  newRun(m, n);
}
Hub.loop(update, render, 120).start();
if (!Hub.get('menuSeen', 0)) { Hub.set('menuSeen', 1); openMenu(); }

// móc kiểm thử
window.__bb2 = { get g() { return S.g; }, get shotsLeft() { return S.shotsLeft; }, get over() { return S.over; }, get lvl() { return S.def; } };
window.__bb = {
  win: () => win(), get al() { return S.n; }, get mode() { return S.mode; }, get S() { return S; }, get L() { return L; }, get aim() { return aim; }, set aim(v) { aim = L.clampAim(v); },
  fire, swap, useBoost, openMenu, closeMenu, startMode, render, update, setDiff: (d) => { diff = d; Hub.set('diff', d); }, get shot() { return shot; }, get menuOpen() { return menuOpen; }, get layout() { return Lay; }
};
