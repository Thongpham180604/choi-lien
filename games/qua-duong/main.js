// Vịt Con Qua Đường – nhảy qua đường xe, băng qua sông bằng khúc gỗ và lá sen để về tổ.
import { TILE, COLS, ROWS, W, NESTS, RIVER, ROAD, MID, START, lanes, itemsAt, sinkState, support, hitCar, nestAt, clampX } from './logic.js';
import { makePad } from './pad.js';
import { fit16 } from './fit16.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const TOP = 30, BOT = 28, H = ROWS * TILE + TOP + BOT, TIME = 30, CAMPAIGN = 8;
const cv = $('cv'), area = $('area');
const view = fit16(cv, W, H, {  });
let level, lives, score, L, t, duck, nests, best, timer, state, stateT, fly, flyT, deathKind, lvlDeaths, extra, pops = [], tg = 0, started = false;
const pad = Hub.isTouch ? makePad($('app'), { onDir: (d) => hop(d) }) : null;

function newGame() { level = 0; lives = 3; score = 0; extra = false; started = false; startLevel(); state = 'ready'; }
function startLevel() { L = lanes(level); t = 0; nests = [false, false, false, false, false]; fly = -1; flyT = 6; lvlDeaths = 0; respawn(); }
function respawn() { duck = { x: 7 * TILE, y: START, hop: 0, fx: 7 * TILE, fy: START, dir: 'up' }; best = START; timer = TIME; }

// ---------- Nhảy ----------
const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function hop(dir) {
  if (state === 'ready') { state = 'play'; if (!started) { started = true; Hub.started(); } Hub.music.start(118); }
  if (state !== 'play' || duck.hop > 0) return;
  const [dx, dy] = D[dir], ny = duck.y + dy;
  if (ny > START || ny < 0) return;
  duck.fx = duck.x; duck.fy = duck.y; duck.dir = dir;
  let nx = duck.x + dx * TILE;
  if (!RIVER.includes(ny)) nx = Math.round(nx / TILE) * TILE; // trên bờ và đường: bám lưới ô
  duck.x = clampX(nx);
  duck.y = ny; duck.hop = 0.13;
  Hub.sound.tone(dy < 0 ? 620 : 520, 0.05, 'triangle', 0.05);
  if (duck.y < best) { best = duck.y; score += 10; }
}
function land() {
  const cx = duck.x + TILE / 2;
  if (duck.y === 0) {
    const n = nestAt(cx);
    if (n < 0 || nests[n]) return die('hedge');
    nests[n] = true; const bonus = 50 + Math.ceil(timer) * 10 + (fly === n ? 200 : 0);
    score += bonus; pops.push({ x: (NESTS[n] + 0.5) * TILE, y: 0, text: '+' + bonus, t: 1.2 });
    if (fly === n) { fly = -1; Hub.unlock('butterfly'); }
    if (timer > TIME - 8) Hub.unlock('quick');
    Hub.sound.play('bonus'); Hub.vibrate(20);
    if (nests.every(Boolean)) { score += 1000; state = 'clear'; stateT = 2.2; Hub.music.stop(); Hub.sound.play('win'); onClear(); }
    else respawn();
    checkExtra();
    return;
  }
  // trên sông mà không có gì đỡ thì chết đuối (kiểm tra liên tục trong update)
}
function die(kind) {
  if (state !== 'play') return;
  state = 'dead'; stateT = 1; deathKind = kind; lives--; lvlDeaths++;
  Hub.sound.play(kind === 'water' ? 'flag' : 'lose'); Hub.vibrate([50, 30, 50]);
}
function checkExtra() { if (!extra && score >= 10000) { extra = true; lives++; Hub.sound.play('unlock'); Hub.toast(T('Thêm một mạng!', 'Extra life!'), 1200); } }
function onClear() {
  Hub.unlock('clear1'); if (!lvlDeaths) Hub.unlock('flawless');
  if (level + 1 === CAMPAIGN) { Hub.unlock('campaign'); Hub.toast('🏆 ' + T('Phá đảo 8 màn! Chơi tiếp để săn điểm cao.', 'All 8 levels cleared! Keep going for a high score.'), 3000); }
}
function over() { state = 'over'; Hub.music.stop(); if (score >= 20000) Hub.unlock('s20k'); Hub.gameOver({ score, title: T('Vịt con hết lượt rồi!', 'Out of ducklings!'), lines: [T('Tới màn', 'Reached level') + ' ' + (level + 1) + ' · ' + T('Về tổ', 'Home') + ' ' + nests.filter(Boolean).length + '/5'], delay: 200 }); }

// ---------- Cập nhật ----------
function update(dt) {
  tg += dt;
  for (const p of pops) p.t -= dt; pops = pops.filter((p) => p.t > 0);
  if (!L) return;
  if (state !== 'ready' && state !== 'over') t += dt;
  if (state === 'clear') { stateT -= dt; if (stateT <= 0) { level++; startLevel(); state = 'play'; Hub.music.start(118); } return; }
  if (state === 'dead') { stateT -= dt; if (stateT <= 0) { if (lives <= 0) return over(); respawn(); state = 'play'; } return; }
  if (state !== 'play') return;
  timer -= dt; if (timer <= 0) return die('time');
  // bướm ghé tổ trống
  flyT -= dt; if (flyT <= 0) { if (fly >= 0) { fly = -1; flyT = 7 + Math.random() * 5; } else { const free = nests.map((n, i) => (n ? -1 : i)).filter((i) => i >= 0); fly = free.length ? free[Math.floor(Math.random() * free.length)] : -1; flyT = 6; } }
  if (duck.hop > 0) { duck.hop -= dt; if (duck.hop <= 0) { duck.hop = 0; land(); } if (state !== 'play') return; }
  const lane = L[duck.y], cx = duck.x + TILE / 2;
  if (duck.hop > 0) return;
  if (RIVER.includes(duck.y)) {
    const s = support(lane, cx, t);
    if (!s) return die('water');
    duck.x += lane.dir * lane.speed * dt;
    if (duck.x < -TILE * 0.4 || duck.x > W - TILE * 0.6) return die('water');
  } else if (ROAD.includes(duck.y)) {
    if (hitCar(lane, duck.x + 4, duck.x + TILE - 4, t)) return die('car');
  }
}

// ---------- Vẽ ----------
const CAR = ['#f29cb8', '#7cc4f0', '#f2c14e', '#a99be0', '#5cc49a'];
// Nền tĩnh vẽ sẵn một lần theo độ phân giải màn hình: bờ cỏ có hoa, sông có gradient sâu, mặt đường nhựa có lề, tổ rơm
let bgC = null, bgS = 0;
function bgPaint(c) { const RH = ROWS * TILE;
  const gr = (y, h) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#7fc98f'); g.addColorStop(1, '#5fb381'); c.fillStyle = g; c.fillRect(0, y, W, h); c.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 4; x < W; x += 9) c.fillRect(x, y + ((x * 7) % (h - 4)), 1.5, 3); for (let x = 10; x < W; x += 37) { c.fillStyle = ['#fff', '#f6e27a', '#f6a6c5'][x % 3]; c.beginPath(); c.arc(x, y + 6 + (x % 11), 1.6, 0, 7); c.fill(); } };
  gr(0, TILE); const rv = c.createLinearGradient(0, TILE, 0, TILE * 6); rv.addColorStop(0, '#5aa8dc'); rv.addColorStop(0.5, '#4a94cc'); rv.addColorStop(1, '#5aa8dc'); c.fillStyle = rv; c.fillRect(0, TILE, W, TILE * 5);
  c.fillStyle = 'rgba(0,30,60,.18)'; c.fillRect(0, TILE, W, 4); c.fillRect(0, TILE * 6 - 4, W, 4);
  for (let i = 0; i < NESTS.length; i++) { const x = NESTS[i] * TILE; c.fillStyle = '#4a94cc'; c.fillRect(x - 3, 4, TILE + 6, TILE - 4); c.fillStyle = '#b08a52'; c.beginPath(); c.ellipse(x + TILE / 2, TILE / 2 + 3, 11, 7, 0, 0, 7); c.fill(); c.strokeStyle = '#d9b98a'; c.lineWidth = 1; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + TILE / 2, TILE / 2 + 3, 8 + (k % 2), k, k + 1.2); c.stroke(); } c.fillStyle = '#7a5a30'; c.beginPath(); c.ellipse(x + TILE / 2, TILE / 2 + 2, 6, 3, 0, 0, 7); c.fill(); }
  gr(MID * TILE, TILE); gr(START * TILE, TILE);
  const rd = c.createLinearGradient(0, ROAD[0] * TILE, 0, ROAD[0] * TILE + TILE * 5); rd.addColorStop(0, '#4f4868'); rd.addColorStop(1, '#3e3856'); c.fillStyle = rd; c.fillRect(0, ROAD[0] * TILE, W, TILE * 5);
  c.globalAlpha = 0.08; c.fillStyle = '#fff'; for (let i = 0; i < 500; i++) c.fillRect((i * 7919) % W, ROAD[0] * TILE + (i * 104729) % (TILE * 5), 1, 1); c.globalAlpha = 1;
  c.fillStyle = '#c9c3dd'; c.fillRect(0, ROAD[0] * TILE, W, 2.5); c.fillRect(0, (ROAD[4] + 1) * TILE - 2.5, W, 2.5);
  c.fillStyle = 'rgba(255,255,255,.45)'; for (const y of ROAD.slice(1)) for (let x = 4; x < W; x += 30) c.fillRect(x, y * TILE - 1, 14, 2); }
function bg(ctx) { const sc = Math.min(3, Math.max(1, ctx.getTransform().a)); if (!bgC || bgS !== sc) { bgS = sc; bgC = document.createElement('canvas'); bgC.width = Math.ceil(W * sc); bgC.height = Math.ceil(ROWS * TILE * sc); const c = bgC.getContext('2d'); c.scale(sc, sc); bgPaint(c); } ctx.drawImage(bgC, 0, 0, W, ROWS * TILE); }
function render() {
  const ctx = view.ctx;
  ctx.fillStyle = '#2b2640'; ctx.fillRect(0, 0, W, H);
  if (!L) return;
  ctx.save(); ctx.translate(0, TOP);
  // nền
  bg(ctx);
  ctx.fillStyle = 'rgba(255,255,255,.2)'; for (const y of RIVER) for (let k = 0; k < 5; k++) { const x = ((k * 97 + y * 41 + tg * 14 * (y % 2 ? 1 : -1)) % (W + 30)) - 15; ctx.fillRect(x, y * TILE + 9 + (k % 2) * 6, 14, 2); }
  // làn sông và đường
  for (const y of [...RIVER, ...ROAD]) {
    const lane = L[y];
    for (const it of itemsAt(lane, t)) {
      const x = it.sx, py = y * TILE;
      if (lane.kind === 'log') { ctx.fillStyle = 'rgba(0,30,60,.22)'; rr(ctx, x + 2, py + 6, it.len, TILE - 6, 8); ctx.fill(); ctx.fillStyle = '#8f6838'; rr(ctx, x, py + 3, it.len, TILE - 6, 8); ctx.fill(); ctx.fillStyle = '#a97f4a'; rr(ctx, x + 1, py + 4, it.len - 2, 7, 4); ctx.fill(); ctx.fillStyle = 'rgba(70,45,20,.45)'; for (let k = 10; k < it.len - 6; k += 18) { ctx.fillRect(x + k, py + 12, 9, 1.5); ctx.fillRect(x + k + 6, py + 16, 7, 1.5); } ctx.fillStyle = '#e0c08e'; ctx.beginPath(); ctx.ellipse(x + it.len - 4, py + TILE / 2, 3.5, 8, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#a97f4a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + it.len - 4, py + TILE / 2, 1.8, 4.5, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(x - 2, py + TILE - 3); ctx.lineTo(x + it.len + 2, py + TILE - 3); ctx.stroke(); }
      else if (lane.kind === 'pad') { const s = sinkState(lane, it.i, t); if (s === 2) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; for (let k = 0; k < it.len; k += TILE) { ctx.beginPath(); ctx.arc(x + k + TILE / 2, py + TILE / 2, 8, 0, 7); ctx.stroke(); } continue; } ctx.globalAlpha = s === 1 ? 0.55 : 1; for (let k = 0; k < it.len; k += TILE) { ctx.fillStyle = 'rgba(0,30,60,.2)'; ctx.beginPath(); ctx.arc(x + k + TILE / 2 + 1.5, py + TILE / 2 + 2, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#4fb88a'; ctx.beginPath(); ctx.moveTo(x + k + TILE / 2, py + TILE / 2); ctx.arc(x + k + TILE / 2, py + TILE / 2, 10, 0.4, Math.PI * 2 - 0.1); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(30,110,70,.6)'; ctx.lineWidth = 1; ctx.beginPath(); for (let v = 0; v < 5; v++) { const a = 0.9 + v * 1.1; ctx.moveTo(x + k + TILE / 2, py + TILE / 2); ctx.lineTo(x + k + TILE / 2 + Math.cos(a) * 8, py + TILE / 2 + Math.sin(a) * 8); } ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x + k + TILE / 2 - 3, py + TILE / 2 - 4, 3, 0, 7); ctx.fill(); if ((it.i + k / TILE) % 3 === 0) { ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x + k + TILE / 2 - 2, py + TILE / 2 - 2, 3, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1; }
      else drawVehicle(ctx, lane, it, x, py);
    }
  }
  // tổ đã có vịt, bướm
  for (let i = 0; i < NESTS.length; i++) { const x = NESTS[i] * TILE + TILE / 2; if (nests[i]) drawDuck(ctx, x, TILE / 2 + 1, 'down', 0.85); else if (fly === i) { const f = Math.abs(Math.sin(tg * 10)); ctx.fillStyle = '#f2a65c'; ctx.beginPath(); ctx.ellipse(x - 4, TILE / 2, 4, 5 * f + 1, -0.3, 0, 7); ctx.ellipse(x + 4, TILE / 2, 4, 5 * f + 1, 0.3, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 1, TILE / 2 - 4, 2, 9); } }
  // vịt
  if (state === 'dead') {
    const k = 1 - stateT, x = duck.x + TILE / 2, y = duck.y * TILE + TILE / 2;
    if (deathKind === 'water') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, y, 4 + k * 12, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 2 + k * 6, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    else { ctx.globalAlpha = 1 - k * 0.8; drawDuck(ctx, x, y, duck.dir, 1, k); ctx.globalAlpha = 1; for (let q = 0; q < 3; q++) { const a = tg * 6 + q * 2.1; ctx.fillStyle = '#f2c14e'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const aa = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 1.6 : 3.8; ctx.lineTo(x + Math.cos(a) * 10 + Math.cos(aa) * r, y - 14 - k * 6 + Math.sin(a) * 3 + Math.sin(aa) * r); } ctx.fill(); } }
  } else if (state !== 'over') {
    const k = duck.hop > 0 ? duck.hop / 0.13 : 0;
    const x = (duck.x * (1 - k) + duck.fx * k) + TILE / 2, y = (duck.y * (1 - k) + duck.fy * k) * TILE + TILE / 2 - Math.sin(k * Math.PI) * 6;
    drawDuck(ctx, x, y, duck.dir, 1 + Math.sin(k * Math.PI) * 0.12);
  }
  ctx.textAlign = 'center'; ctx.font = '800 12px "Be Vietnam Pro",system-ui'; ctx.fillStyle = '#fff';
  for (const p of pops) ctx.fillText(p.text, p.x, p.y + 14 - (1.2 - p.t) * 12);
  if (state === 'ready') { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; ctx.fillStyle = 'rgba(43,38,64,.92)'; rr(ctx, 20, MID * TILE - 34, W - 40, 92, 16); ctx.fill(); ctx.restore(); ctx.fillStyle = '#f2c14e'; ctx.fillRect(36, MID * TILE - 34, W - 72, 3); ctx.fillStyle = '#fff'; ctx.font = '800 18px "Be Vietnam Pro",system-ui'; ctx.textBaseline = 'middle'; ctx.fillText(T('Đưa 5 vịt con về tổ!', 'Get 5 ducklings home!'), W / 2, MID * TILE - 10); ctx.font = '600 12px "Be Vietnam Pro",system-ui'; ctx.fillText(Hub.isTouch ? T('Vuốt, chạm hoặc bấm nút hướng để nhảy', 'Swipe, tap or use the d-pad to hop') : T('Bấm phím mũi tên để nhảy', 'Press an arrow key to hop'), W / 2, MID * TILE + 16); ctx.fillText(T('Né xe, nhảy lên gỗ và lá sen để qua sông', 'Dodge cars, ride logs and lily pads across'), W / 2, MID * TILE + 36); }
  if (state === 'clear') { ctx.fillStyle = 'rgba(43,38,64,.9)'; rr(ctx, 20, MID * TILE - 20, W - 40, 64, 16); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 18px "Be Vietnam Pro",system-ui'; ctx.textBaseline = 'middle'; ctx.fillText(T('Cả nhà đã về tổ! +1000', 'Everyone is home! +1000'), W / 2, MID * TILE + 12); }
  ctx.restore();
  // HUD
  ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '800 16px "Be Vietnam Pro",system-ui'; ctx.fillText(String(score), 10, TOP / 2);
  ctx.textAlign = 'center'; ctx.font = '700 12px "Be Vietnam Pro",system-ui'; ctx.fillStyle = '#c9bff0'; ctx.fillText(T('Kỷ lục ', 'Best ') + Math.max(Hub.best() || 0, score), W / 2, TOP / 2);
  ctx.textAlign = 'right'; ctx.fillText(T('Màn ', 'Lv ') + (level + 1), W - 10, TOP / 2);
  const by = TOP + ROWS * TILE + BOT / 2;
  for (let i = 0; i < Math.min(lives, 7); i++) drawDuck(ctx, 14 + i * 18, by, 'up', 0.6);
  const tw = 120, tx = W - tw - 10; ctx.fillStyle = 'rgba(255,255,255,.15)'; rr(ctx, tx, by - 5, tw, 10, 5); ctx.fill();
  ctx.fillStyle = timer < 8 ? '#e8536f' : '#a6e0c6'; rr(ctx, tx, by - 5, Math.max(0, tw * timer / TIME), 10, 5); ctx.fill();
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawVehicle(ctx, lane, it, x, py) {
  const c = CAR[(lane.y + it.i) % CAR.length], f = lane.dir > 0;
  if (lane.kind === 'bike') { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 5, py + 17, 4, 0, 7); ctx.arc(x + 19, py + 17, 4, 0, 7); ctx.fill(); ctx.fillStyle = c; rr(ctx, x + 4, py + 7, 16, 8, 3); ctx.fill(); ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.arc(x + 12, py + 6, 4, 0, 7); ctx.fill(); return; }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(ctx, x + 2, py + 5, it.len - 2, TILE - 6, 6); ctx.fill();
  ctx.fillStyle = '#2b2440'; ctx.fillRect(x + 4, py + 2, 5, 3); ctx.fillRect(x + it.len - 9, py + 2, 5, 3); ctx.fillRect(x + 4, py + TILE - 5, 5, 3); ctx.fillRect(x + it.len - 9, py + TILE - 5, 5, 3);
  ctx.fillStyle = c; rr(ctx, x + 1, py + 3, it.len - 2, TILE - 6, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, x + 3, py + 4, it.len - 6, 4, 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,235,255,.85)';
  if (lane.kind === 'truck') { rr(ctx, f ? x + it.len - 14 : x + 4, py + 6, 10, TILE - 12, 3); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(f ? x + 4 : x + 16, py + 6, it.len - 22, TILE - 12); }
  else { rr(ctx, x + 6, py + 6, it.len - 12, TILE - 12, 3); ctx.fill(); ctx.fillStyle = c; ctx.fillRect(x + it.len / 2 - 1, py + 6, 2, TILE - 12); }
  ctx.fillStyle = '#fff6d8'; ctx.fillRect(f ? x + it.len - 3 : x + 1, py + 5, 2, 3); ctx.fillRect(f ? x + it.len - 3 : x + 1, py + TILE - 8, 2, 3);
}
function drawDuck(ctx, x, y, dir, s, sq = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (1 + sq * 0.4), s * (1 - sq * 0.5));
  ctx.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(1.5, 4, 8, 9, 0, 0, 7); ctx.fill();
  { const g = ctx.createRadialGradient(-3, -2, 1, 0, 2, 10); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#e9a92a'); ctx.fillStyle = g; } ctx.beginPath(); ctx.ellipse(0, 2, 8, 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e9b23a'; ctx.beginPath(); ctx.ellipse(-6, 4, 3, 5, 0.3, 0, 7); ctx.ellipse(6, 4, 3, 5, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7cf62'; ctx.beginPath(); ctx.arc(0, -5, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2853c'; ctx.beginPath(); ctx.ellipse(0, -10.5, 3, 2.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.fillRect(-3, -7, 1.6, 1.6); ctx.fillRect(1.6, -7, 1.6, 1.6);
  ctx.restore();
}

// ---------- Điều khiển ----------
const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
window.addEventListener('keydown', (e) => { const d = KM[e.code]; if (d) { e.preventDefault(); hop(d); } else if (e.code === 'Space' && state === 'ready') { e.preventDefault(); hop('up'); } });
let sw = null;
area.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; });
area.addEventListener('pointermove', (e) => { if (!sw || sw.id !== e.pointerId || sw.moved) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) { sw.moved = true; hop(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); } });
area.addEventListener('pointerup', (e) => { if (sw && !sw.moved && e.pointerType !== 'mouse') hop('up'); sw = null; });
let gpPrev = null;
setInterval(() => { try { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) return; const b = (n) => g.buttons[n] && g.buttons[n].pressed; const ax = g.axes[0] || 0, ay = g.axes[1] || 0; const d = b(12) || ay < -0.5 ? 'up' : b(13) || ay > 0.5 ? 'down' : b(14) || ax < -0.5 ? 'left' : b(15) || ax > 0.5 ? 'right' : null; if (d && d !== gpPrev) hop(d); gpPrev = d; } catch (e) { /* */ } }, 40);
Hub.on('restart', () => { Hub.music.stop(); newGame(); });
Hub.on('pause', () => Hub.music.stop());
Hub.on('resume', () => { if (state === 'play') Hub.music.start(118); });
newGame();
Hub.loop(update, render).start();
window.__t = window.__qd = { st: () => ({ state, level, lives, score, duck: { x: Math.round(duck.x), y: duck.y }, nests: nests.filter(Boolean).length, timer: Math.round(timer) }), home: () => { duck.y = 1; duck.x = NESTS[nests.indexOf(false)] * TILE; duck.hop = 0; hop('up'); }, god: () => { lives = 99; } };
