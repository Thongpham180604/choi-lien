// Vẽ Đường Bi – vẽ nét mực để dẫn viên bi lăn vào lọ. 24 màn, 3 ngôi sao mỗi màn, mực có hạn.
import { Hub, T, app, snd, store, particles, rr, txt, wrap, pill, IC, star, clamp, lerp, shade, easeBack } from './kit.js';
import { BR, stepBall, buildSegs, polyLen, inRect, portal, inCup } from './phys.js';
import { LEVELS } from './levels.js';

const LW = 360, LH = 560;
const CH = [['Nét đầu tiên', 'First strokes', '#3a7bd5'], ['Máy móc', 'Contraptions', '#e0892a'], ['Bậc thầy', 'Mastery', '#8e5bd6']];
const BALLS = [{ c: '#ff5d73', vi: 'Hồng ngọc', en: 'Ruby', need: 0 }, { c: '#3aa0ff', vi: 'Biển xanh', en: 'Ocean', need: 9 }, { c: '#36c28a', vi: 'Ngọc lục', en: 'Jade', need: 21 }, { c: '#ffb020', vi: 'Hổ phách', en: 'Amber', need: 36 }, { c: '#9b6bff', vi: 'Thạch anh', en: 'Amethyst', need: 54 }, { c: '#2a2a3a', vi: 'Đêm', en: 'Midnight', need: 66 }];
const P = store('v1', { stars: [], ball: 0, wins: 0 });
const fx = particles();
let S, scene = 'title', li = 0, L = null, lines = [], cur = null, inkUsed = 0, running = false, balls = [], got = [], t = 0, won = null, failT = 0, msg = '', usedPortal = false, bounced = false, chapter = 0, demoT = 0;
const sumStars = () => P.stars.reduce((a, b) => a + (b || 0), 0);

function load(i) {
  li = i; L = LEVELS[i]; lines = []; cur = null; inkUsed = 0; won = null; reset(); scene = 'play'; Hub.started();
}
function reset() { running = false; t = 0; failT = 0; balls = L.balls.map(([x, y]) => ({ x, y, vx: 0, vy: 0, r: BR, rot: 0, inCup: 0, done: false, trail: [] })); got = L.st.map(() => false); usedPortal = false; bounced = false; }
function release() { if (running) { reset(); return; } running = true; snd.pop(1.2); }

// ---------- vật lý từng khung ----------
let segs = [], circles = [];
function physics(dt) {
  t += dt; const sub = 8, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    segs = buildSegs(L, lines.concat(cur && cur.length > 1 ? [cur] : []), t);
    circles = (L.b || []).map(([x, y, r]) => ({ x, y, r, e: 1.15, kind: 'bump' }));
    for (const b of balls) {
      if (b.done || b.dead) continue;
      const hit = stepBall(b, segs, circles, h, L.fans);
      if (portal(b, L, h)) { usedPortal = true; snd.tone(300, 0.3, { type: 'sine', vol: 0.2, slide: 1200 }); fx.ring(b.x * sc + ox, b.y * sc + oy, '#b98cff', 40); }
      if (hit) {
        if (hit.kind === 'spike') { die(b, T('Ối! Gai nhọn', 'Ouch! Spikes')); continue; }
        if (hit.kind === 'bump') { bounced = true; snd.tone(520, 0.12, { type: 'sine', vol: 0.25, slide: 900 }); hit.c.pulse = 1; L._pulse = L._pulse || {}; L._pulse[hit.c.x + ',' + hit.c.y] = 1; }
        else if (hit.kind === 'tramp') { snd.tone(200, 0.25, { type: 'triangle', vol: 0.25, slide: 700 }); bounced = true; }
        else if (k === 0) snd.tone(lerp(180, 420, Math.min(1, hit.v / 800)), 0.05, { type: 'triangle', vol: Math.min(0.18, hit.v / 3000) });
      }
      if (b.y > LH + 60 || b.x < -60 || b.x > LW + 60) { die(b, T('Bi rơi mất rồi', 'The marble fell out')); continue; }
      L.st.forEach((s, i) => { if (!got[i] && Math.hypot(b.x - s[0], b.y - s[1]) < BR + 14) { got[i] = true; snd.tone(880 + i * 220, 0.18, { type: 'triangle', vol: 0.2 }); snd.tone(1320 + i * 220, 0.2, { type: 'sine', vol: 0.12, at: 0.06 }); fx.burst(s[0] * sc + ox, s[1] * sc + oy, ['#ffd166', '#fff3b0', '#ffb020'], 14, 160, { g: 200 }); } });
      if (inCup(b, L.cup)) { b.inCup += h; if (b.inCup > 0.45) { b.done = true; snd.tone(660, 0.12, { type: 'triangle', vol: 0.2 }); } } else b.inCup = 0;
    }
  }
  for (const b of balls) { if (b.done || b.dead) continue; b.rot += b.vx * dt / BR; b.trail.push([b.x, b.y]); if (b.trail.length > 14) b.trail.shift(); }
  if (balls.every((b) => b.done)) win();
}
function die(b, m) { b.dead = true; failT = 0.9; msg = m; snd.bad(); S.shake = 6; fx.burst(b.x * sc + ox, b.y * sc + oy, [BALLS[P.ball].c, '#fff'], 18, 220); Hub.vibrate && Hub.vibrate(20); }
function win() {
  if (won) return; const st = got.filter(Boolean).length; const prev = P.stars[li] || 0;
  won = { st, t0: S.t, rec: st > prev }; P.stars[li] = Math.max(prev, st); P.wins++; P.$save();
  if (Hub.race && Hub.race.on) Hub.gameOver({ won: true, record: false, delay: 900 }); // [w25] Đua online: về đích
  snd.fanfare(); for (let k = 0; k < 5; k++) setTimeout(() => fx.burst(S.W * (0.2 + Math.random() * 0.6), S.H * 0.35, ['#ffd166', '#ff6b9d', '#7cf0c4', '#9ad0ff', '#fff'], 24, 240, { g: 220, shape: 'rect', r: 4, life: 1.2 }), k * 140);
  Hub.unlock('first'); if (li >= 7 && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => P.stars[i])) Hub.unlock('ch1'); if (LEVELS.every((_, i) => P.stars[i])) Hub.unlock('all'); if (sumStars() >= LEVELS.length * 3) Hub.unlock('allstars');
  if (lines.length === 1 && li >= 4) Hub.unlock('oneline'); if (inkUsed <= L.ink * 0.3) Hub.unlock('thrifty'); if (usedPortal) Hub.unlock('portal'); if (bounced) Hub.unlock('bounce');
  Hub.saveScore(sumStars(), { mode: 'stars' });
}

// ---------- nhập nét vẽ ----------
let sc = 1, ox = 0, oy = 0;
function toL(x, y) { return [(x - ox) / sc, (y - oy) / sc]; }
function blocked(x, y) { return (L.n || []).some((r) => inRect(x, y, r)) || x < 0 || x > LW || y < 0 || y > LH; }
function addPoint(x, y) {
  if (won) return;
  if (blocked(x, y)) { if (cur && cur.length > 1) { lines.push(cur); } cur = null; return; }
  if (!cur) { cur = [[x, y]]; return; }
  const p = cur[cur.length - 1], d = Math.hypot(x - p[0], y - p[1]); if (d < 5) return;
  const left = L.ink - inkUsed; if (left <= 0) { if (!addPoint.w) { addPoint.w = 1; snd.bad(); Hub.toast(T('Hết mực!', 'Out of ink!')); } return; }
  const k = Math.min(1, left / d); const nx = p[0] + (x - p[0]) * k, ny = p[1] + (y - p[1]) * k;
  cur.push([nx, ny]); inkUsed += d * k;
  if (Math.random() < 0.5) snd.noise(0.03, { vol: 0.03, freq: 5000, ftype: 'highpass' });
}
function endStroke() { if (cur && cur.length > 1) lines.push(cur); cur = null; addPoint.w = 0; }
function undo() { if (cur) { cur = null; } const l = lines.pop(); if (l) { inkUsed = Math.max(0, inkUsed - polyLen(l)); snd.pop(0.7); } }
function clearAll() { lines = []; cur = null; inkUsed = 0; snd.pop(0.6); if (running) reset(); }

// ---------- vẽ ----------
function paper(ctx, W, H) {
  ctx.fillStyle = '#fbf6ea'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(80,140,220,.16)'; ctx.lineWidth = 1; const g = 22;
  ctx.beginPath(); for (let x = (W / 2) % g; x < W; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += g) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
  ctx.strokeStyle = 'rgba(230,80,90,.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(34, H); ctx.stroke();
}
function inkLine(ctx, pl, col, w) {
  if (pl.length < 2) return; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = w + 2; ctx.beginPath(); pl.forEach((p, i) => (i ? ctx.lineTo(p[0] + 1.5, p[1] + 2) : ctx.moveTo(p[0] + 1.5, p[1] + 2))); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pl.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = w * 0.3; ctx.beginPath(); pl.forEach((p, i) => (i ? ctx.lineTo(p[0] - 0.8, p[1] - 0.8) : ctx.moveTo(p[0] - 0.8, p[1] - 0.8))); ctx.stroke();
}
function marble(ctx, x, y, r, rot, col) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, shade(col, 0.6)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -0.45));
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x + 2, y + r * 0.85, r * 0.9, r * 0.3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.arc(x + Math.cos(rot) * r * 0.2, y + Math.sin(rot) * r * 0.2, r * 0.62, rot, rot + 2.2); ctx.stroke(); ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.14, -0.6, 0, 7); ctx.fill();
}
function drawLevel(ctx) {
  const tt = S.t;
  // vùng cấm
  for (const r of L.n || []) { ctx.save(); ctx.fillStyle = 'rgba(230,70,80,.07)'; ctx.fillRect(r[0], r[1], r[2], r[3]); ctx.beginPath(); ctx.rect(r[0], r[1], r[2], r[3]); ctx.clip(); ctx.strokeStyle = 'rgba(230,70,80,.28)'; ctx.lineWidth = 2; for (let k = -r[3]; k < r[2]; k += 14) { ctx.beginPath(); ctx.moveTo(r[0] + k, r[1] + r[3]); ctx.lineTo(r[0] + k + r[3], r[1]); ctx.stroke(); } ctx.restore(); ctx.strokeStyle = 'rgba(230,70,80,.5)'; ctx.setLineDash([6, 5]); ctx.strokeRect(r[0], r[1], r[2], r[3]); ctx.setLineDash([]); }
  // tường
  for (const w of L.w || []) inkLine(ctx, [[w[0], w[1]], [w[2], w[3]]], '#5b5670', 10);
  for (const w of L.ice || []) { inkLine(ctx, [[w[0], w[1]], [w[2], w[3]]], '#8fd8f5', 10); }
  for (const w of L.tr || []) { const mx = (w[0] + w[2]) / 2; ctx.strokeStyle = '#7a7a8a'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 12; k++) ctx.lineTo(mx - 20 + (k % 2) * 40, w[1] + 2 + k * 1.6); ctx.stroke(); inkLine(ctx, [[w[0], w[1]], [w[2], w[3]]], '#2fb36d', 9); }
  for (const s of L.s || []) { const dx = s[2] - s[0], dy = s[3] - s[1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / 12)); const nx = dy / l, ny = -dx / l; ctx.fillStyle = '#e6464f'; for (let k = 0; k < n; k++) { const a = k / n, b2 = (k + 1) / n, m = (a + b2) / 2; ctx.beginPath(); ctx.moveTo(s[0] + dx * a, s[1] + dy * a); ctx.lineTo(s[0] + dx * m + nx * 11 * (ny <= 0 ? 1 : -1) * (ny <= 0 ? 1 : 1), s[1] + dy * m + ny * 11 * (ny <= 0 ? 1 : 1)); ctx.lineTo(s[0] + dx * b2, s[1] + dy * b2); ctx.fill(); } inkLine(ctx, [[s[0], s[1]], [s[2], s[3]]], '#9b2a33', 4); }
  for (const m of L.m || []) { ctx.strokeStyle = 'rgba(70,110,200,.35)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo((m[0] + m[2]) / 2, (m[1] + m[3]) / 2); ctx.lineTo((m[0] + m[2]) / 2 + m[4], (m[1] + m[3]) / 2 + m[5]); ctx.stroke(); ctx.setLineDash([]); const k = (Math.sin(t / m[6] * Math.PI * 2) + 1) / 2; inkLine(ctx, [[m[0] + m[4] * k, m[1] + m[5] * k], [m[2] + m[4] * k, m[3] + m[5] * k]], '#4a7bd8', 12); }
  for (const c of L.b || []) { const [x, y, r] = c; const pk = L._pulse && L._pulse[x + ',' + y] || 0; const rr2 = r * (1 + pk * 0.15); ctx.fillStyle = '#f3e4c8'; ctx.fillRect(x - r * 0.3, y, r * 0.6, r * 0.9); const g = ctx.createRadialGradient(x - rr2 * 0.3, y - rr2 * 0.4, 2, x, y, rr2); g.addColorStop(0, '#ff9cbc'); g.addColorStop(1, '#e0457a'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr2, Math.PI, 0); ctx.quadraticCurveTo(x, y + rr2 * 0.5, x - rr2, y); ctx.fill(); ctx.fillStyle = '#fff'; [[-0.4, -0.5, 0.18], [0.3, -0.6, 0.14], [0.05, -0.2, 0.12]].forEach(([a, b2, s2]) => { ctx.beginPath(); ctx.arc(x + a * rr2, y + b2 * rr2, s2 * rr2, 0, 7); ctx.fill(); }); }
  for (const p of L.p || []) { for (let k = 0; k < 3; k++) { ctx.strokeStyle = ['#b98cff', '#ff9a5c', '#7cd4ff'][k]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p[0], p[1], 18 - k * 5, tt * (2 + k) + k, tt * (2 + k) + k + 4.4); ctx.stroke(); } ctx.fillStyle = 'rgba(120,70,220,.18)'; ctx.beginPath(); ctx.arc(p[0], p[1], 18, 0, 7); ctx.fill(); }
  // lọ
  const [cx, cy, cw] = L.cup, h = 56; ctx.fillStyle = 'rgba(150,215,235,.25)'; rr(ctx, cx - cw / 2, cy - h, cw, h, 8); ctx.fill(); ctx.strokeStyle = '#5aa7c4'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - cw / 2 - 2, cy - h - 4); ctx.lineTo(cx - cw / 2 + 4, cy); ctx.lineTo(cx + cw / 2 - 4, cy); ctx.lineTo(cx + cw / 2 + 2, cy - h - 4); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - cw / 2 + 8, cy - h + 8); ctx.lineTo(cx - cw / 2 + 11, cy - 10); ctx.stroke();
  txt(ctx, '★', cx, cy - h - 16 + Math.sin(tt * 3) * 3, 16, '#e0892a', 'center', 900);
  // sao
  L.st.forEach((s, i) => { if (got[i]) return; const b = 1 + 0.08 * Math.sin(tt * 4 + i); ctx.save(); ctx.translate(s[0], s[1]); ctx.rotate(Math.sin(tt * 2 + i) * 0.15); ctx.scale(b, b); star(ctx, 0, 0, 13, '#ffcf3a', '#c98a00'); ctx.restore(); });
  // nét vẽ
  for (const pl of lines) inkLine(ctx, pl, '#24356e', 7); if (cur) inkLine(ctx, cur, '#3b56b0', 7);
  // bi
  const col = BALLS[P.ball].c;
  for (const b of balls) { if (b.dead) continue; ctx.globalAlpha = 0.18; b.trail.forEach((p, i) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], BR * i / b.trail.length, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; marble(ctx, b.x, b.y, BR, b.rot, col); }
  if (!running && !won) { for (const b of balls) { ctx.strokeStyle = 'rgba(36,53,110,.35)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x, b.y + BR + 4); ctx.lineTo(b.x, b.y + 60); ctx.stroke(); ctx.setLineDash([]); } }
}
function playScreen(ctx, W, H) {
  paper(ctx, W, H);
  const sa = Hub.safe, land = W > H * 1.05, top = land ? 10 + sa.t : 56 + sa.t, side = land ? 84 : 0, bot = land ? 8 : 70 + sa.b, lw = land ? clamp(W * 0.22, 150, 220) : 0;
  const aw = W - sa.l - sa.r - side - lw - 16, ah = H - top - bot - 8; sc = Math.min(aw / LW, ah / LH); ox = sa.l + lw + 8 + (aw - LW * sc) / 2; oy = top + (ah - LH * sc) / 2;
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.55)'; rr(ctx, ox - 6, oy - 6, LW * sc + 12, LH * sc + 12, 14); ctx.fill(); ctx.strokeStyle = 'rgba(36,53,110,.18)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc); drawLevel(ctx); ctx.restore();
  for (const k in L._pulse || {}) L._pulse[k] = Math.max(0, L._pulse[k] - 0.06);
  // thanh trên (dọc) / cột trái (ngang – để sân chơi cao trọn màn hình)
  const left = clamp(1 - inkUsed / L.ink, 0, 1);
  if (!land) {
    ctx.fillStyle = 'rgba(251,246,234,.92)'; ctx.fillRect(0, 0, W, top - 4); ctx.strokeStyle = 'rgba(36,53,110,.12)'; ctx.beginPath(); ctx.moveTo(0, top - 4); ctx.lineTo(W, top - 4); ctx.stroke();
    if (S.button('back', 8 + sa.l + mbX(), 6 + sa.t, 44, 44, pill('', { color: '#24356e', icon: IC.back, r: 22 }))) { scene = 'levels'; }
    txt(ctx, (li + 1) + '. ' + T(L.vi, L.en), 62 + sa.l, 20 + sa.t, 16, '#24356e', 'left', 900, W - 200);
    const iw = Math.min(180, W - 210), ix = 62 + sa.l, iy = 34 + sa.t;
    rr(ctx, ix, iy, iw, 10, 5); ctx.fillStyle = 'rgba(36,53,110,.12)'; ctx.fill(); rr(ctx, ix, iy, iw * left, 10, 5); ctx.fillStyle = left > 0.25 ? '#3b56b0' : '#e6464f'; ctx.fill(); txt(ctx, T('Mực', 'Ink'), ix + iw + 8, iy + 5, 11, '#5b5670', 'left', 800);
    for (let k = 0; k < 3; k++) star(ctx, W - 24 - sa.r - k * 26, 28 + sa.t, 10, got[2 - k] ? '#ffcf3a' : 'rgba(36,53,110,.15)', got[2 - k] ? '#c98a00' : null);
  } else {
    const lx = sa.l + 8, ly = top, lh = H - ly - 8 - sa.b;
    ctx.fillStyle = 'rgba(255,255,255,.62)'; rr(ctx, lx, ly, lw - 8, lh, 16); ctx.fill(); ctx.strokeStyle = 'rgba(36,53,110,.14)'; ctx.lineWidth = 2; ctx.stroke();
    if (S.button('back', lx + 8, ly + 8, 44, 44, pill('', { color: '#24356e', icon: IC.back, r: 22 }))) { scene = 'levels'; }
    for (let k = 0; k < 3; k++) star(ctx, lx + 70 + k * 24, ly + 30, 10, got[k] ? '#ffcf3a' : 'rgba(36,53,110,.15)', got[k] ? '#c98a00' : null);
    const tx = lx + (Hub.isTouch ? 20 : 12), cw = lw - (Hub.isTouch ? 40 : 32); let ty = ly + 72; ty += wrap(ctx, (li + 1) + '. ' + T(L.vi, L.en), tx, ty, 16, '#24356e', cw, 1.25, 'left', 900);
    ty += 8; txt(ctx, T('Mực', 'Ink') + ' ' + Math.round(left * 100) + '%', tx, ty, 12, '#5b5670', 'left', 800);
    ty += 14; rr(ctx, tx, ty, cw, 12, 6); ctx.fillStyle = 'rgba(36,53,110,.12)'; ctx.fill(); rr(ctx, tx, ty, cw * left, 12, 6); ctx.fillStyle = left > 0.25 ? '#3b56b0' : '#e6464f'; ctx.fill();
  }
  // nút
  const bs = land ? [W - side - sa.r + 10, top + 10, 64, 64, 0, 74] : [W / 2 - 150, H - 64 - sa.b, 0, 52, 1, 0];
  const items = [['undo', '', IC.undo, '#5b5670'], ['clear', '', IC.trash, '#5b5670'], ['go', running ? T('Đặt lại', 'Reset') : T('Thả bi', 'Drop'), running ? IC.redo : IC.play, running ? '#e0892a' : '#2fb36d']];
  items.forEach((it, i) => {
    let x, y, w, h;
    if (land) { x = bs[0]; y = bs[1] + i * 74; w = 64; h = 64; } else { const ww = [60, 60, 160][i]; x = W / 2 - 150 + [0, 70, 140][i]; y = bs[1]; w = ww; h = 52; }
    if (S.button(it[0], x, y, w, h, pill(land && i === 2 ? '' : it[1], { color: it[3], icon: it[2], size: 17 }))) { if (it[0] === 'undo') undo(); else if (it[0] === 'clear') clearAll(); else release(); }
  });
  if (failT > 0) { ctx.save(); ctx.globalAlpha = clamp(failT * 2, 0, 1); txt(ctx, msg, W / 2, oy + 60, 22, '#e6464f', 'center', 900); ctx.restore(); }
  if (!running && !won && lines.length === 0 && !cur) { ctx.save(); ctx.globalAlpha = 0.55 + 0.35 * Math.sin(S.t * 3); txt(ctx, T('Vẽ đường cho bi rồi bấm Thả bi', 'Draw a path, then press Drop'), W / 2, oy + LH * sc - 20, 14, '#24356e', 'center', 800, LW * sc); ctx.restore(); }
  if (won) winCard(ctx, W, H);
}
function winCard(ctx, W, H) {
  ctx.fillStyle = 'rgba(36,53,110,.25)'; ctx.fillRect(0, 0, W, H);
  S.fit(320, 290, (c, w, h) => {
    rr(c, 0, 0, w, h, 22); c.fillStyle = '#fffdf6'; c.fill(); c.strokeStyle = '#24356e'; c.lineWidth = 3; c.stroke();
    txt(c, won.st === 3 ? T('Hoàn hảo!', 'Perfect!') : T('Vào lọ rồi!', 'In the jar!'), w / 2, 40, 26, '#24356e', 'center', 900);
    const at = S.t - won.t0; for (let k = 0; k < 3; k++) { const s = k < won.st ? Math.max(0.05, easeBack(clamp(at * 3 - k * 0.45, 0, 1))) : 1; star(c, w / 2 - 56 + k * 56, 100, 22 * s, k < won.st ? '#ffcf3a' : 'rgba(36,53,110,.12)', k < won.st ? '#c98a00' : null); }
    txt(c, T('Mực đã dùng: ', 'Ink used: ') + Math.round(inkUsed / L.ink * 100) + '% · ' + T('Số nét: ', 'Strokes: ') + lines.length, w / 2, 150, 13, '#5b5670', 'center', 700);
    if (won.st < 3) txt(c, T('Thử gom đủ 3 sao nhé!', 'Try to collect all 3 stars!'), w / 2, 174, 13, '#e0892a', 'center', 800);
    if (S.button('wr', 18, h - 68, (w - 48) / 2, 48, pill(T('Chơi lại', 'Retry'), { color: '#5b5670', icon: IC.redo }))) load(li);
    const nx = li < LEVELS.length - 1;
    if (S.button('wn', 30 + (w - 48) / 2, h - 68, (w - 48) / 2, 48, pill(nx ? T('Màn tiếp', 'Next') : T('Danh sách', 'Levels'), { color: '#2fb36d', icon: nx ? IC.play : IC.menu }))) { if (nx) load(li + 1); else scene = 'levels'; }
  });
}
function titleScreen(ctx, W, H) {
  paper(ctx, W, H); const sa = Hub.safe, land = W > H * 1.2, tx = land ? W * 0.3 : W / 2;
  // bi minh họa lăn trên nét vẽ nguệch ngoạc
  demoT += 1 / 60; const k = (demoT % 4) / 4; const path = [[0.1, 0.18], [0.4, 0.3], [0.7, 0.26], [0.9, 0.38]];
  ctx.save(); ctx.translate(land ? 0 : 0, 0); const sx = land ? W * 0.6 : W, sy = H * (land ? 0.9 : 0.55);
  inkLine(ctx, path.map(([a, b]) => [a * sx, b * sy + 40]), '#24356e', 6);
  const seg = Math.min(2, Math.floor(k * 3)), u = k * 3 - seg, p0 = path[seg], p1 = path[seg + 1]; const mx = lerp(p0[0], p1[0], u) * sx, my = lerp(p0[1], p1[1], u) * sy + 40 - 14; marble(ctx, mx, my, 12, demoT * 8, BALLS[P.ball].c); ctx.restore();
  const ty = land ? H * 0.5 : H * 0.36;
  txt(ctx, T('Vẽ Đường Bi', 'Draw the Path'), tx, ty, Math.min(50, (land ? W * 0.5 : W) * 0.12), '#24356e', 'center', 900);
  ctx.strokeStyle = '#e0892a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx - 110, ty + 30); ctx.quadraticCurveTo(tx, ty + 42, tx + 110, ty + 26); ctx.stroke();
  txt(ctx, T('Một nét mực – một đường lăn', 'One stroke of ink – one rolling path'), tx, ty + 58, 14, '#5b5670', 'center', 700, W - 40);
  const bw = Math.min(280, (land ? W * 0.4 : W) - 48), bx = (land ? W * 0.72 : W / 2) - bw / 2; let y = land ? H / 2 - 70 : Math.max(ty + 90, H * 0.55);
  if (S.button('play', bx, y, bw, 58, pill(T('Chơi', 'Play') + '  ★ ' + sumStars() + '/' + LEVELS.length * 3, { color: '#2fb36d', size: 20, icon: IC.play }))) { scene = 'levels'; }
  y += 72; if (S.button('balls', bx, y, bw, 50, pill(T('Bộ sưu tập bi', 'Marble collection'), { color: '#3b56b0' }))) scene = 'balls';
}
function levelsScreen(ctx, W, H) {
  paper(ctx, W, H); const sa = Hub.safe;
  if (S.button('back', 8 + sa.l + mbX(), 6 + sa.t, 44, 44, pill('', { color: '#24356e', icon: IC.back, r: 22 }))) scene = 'title';
  txt(ctx, T('Chọn màn', 'Levels'), W / 2, 28 + sa.t, 20, '#24356e', 'center', 900);
  txt(ctx, '★ ' + sumStars() + '/' + LEVELS.length * 3, W - 16 - sa.r, 28 + sa.t, 15, '#c98a00', 'right', 900);
  const tw = Math.min(130, (W - 30) / 3);
  CH.forEach((c, i) => { if (S.button('c' + i, W / 2 - tw * 1.5 + i * tw + 3, 62 + sa.t, tw - 6, 40, pill(T(c[0], c[1]), { color: chapter === i ? c[2] : '#c9c2b0', ink: chapter === i ? '#fff' : '#5b5670', size: 13 }))) chapter = i; });
  const cols = W > 560 ? 4 : 3, cw = Math.min(120, (W - 30) / cols - 10), y0 = 120 + sa.t;
  for (let j = 0; j < 8; j++) {
    const i = chapter * 8 + j, Lv = LEVELS[i]; const x = W / 2 - (cols * (cw + 10) - 10) / 2 + (j % cols) * (cw + 10), y = y0 + Math.floor(j / cols) * (cw + 10);
    const open = i === 0 || P.stars[i - 1] || P.stars[i] || (j === 0 && P.stars.filter(Boolean).length >= chapter * 6);
    if (S.button('L' + i, x, y, cw, cw, (c, X, Y, w, h, st) => { c.globalAlpha = open ? 1 : 0.45; rr(c, X, Y, w, h, 16); c.fillStyle = st.hot ? '#fff' : 'rgba(255,255,255,.8)'; c.fill(); c.strokeStyle = CH[chapter][2]; c.lineWidth = 2.5; c.stroke();
      txt(c, String(i + 1), X + w / 2, Y + h * 0.38, w * 0.3, CH[chapter][2], 'center', 900); for (let k = 0; k < 3; k++) star(c, X + w / 2 - 18 + k * 18, Y + h * 0.75, 7, k < (P.stars[i] || 0) ? '#ffcf3a' : 'rgba(36,53,110,.15)');
      if (!open) IC.lock(c, X + w - 16, Y + 16, 7, '#5b5670'); c.globalAlpha = 1; })) { if (open) load(i); else { snd.bad(); Hub.toast(T('Qua màn trước để mở', 'Clear the previous level first')); } }
  }
}
function ballsScreen(ctx, W, H) {
  paper(ctx, W, H); const sa = Hub.safe;
  if (S.button('back', 8 + sa.l + mbX(), 6 + sa.t, 44, 44, pill('', { color: '#24356e', icon: IC.back, r: 22 }))) scene = 'title';
  txt(ctx, T('Bộ sưu tập bi', 'Marble collection'), W / 2, 28 + sa.t, 20, '#24356e', 'center', 900);
  const cols = 3, cw = Math.min(120, (W - 40) / cols - 10); const tot = sumStars();
  BALLS.forEach((b, i) => { const x = W / 2 - (cols * (cw + 10) - 10) / 2 + (i % cols) * (cw + 10), y = 80 + sa.t + Math.floor(i / cols) * (cw + 46); const open = tot >= b.need;
    if (S.button('b' + i, x, y, cw, cw + 36, (c, X, Y, w, h) => { rr(c, X, Y, w, h, 16); c.fillStyle = P.ball === i ? 'rgba(255,207,58,.25)' : 'rgba(255,255,255,.7)'; c.fill(); if (P.ball === i) { c.strokeStyle = '#c98a00'; c.lineWidth = 3; c.stroke(); } c.globalAlpha = open ? 1 : 0.3; marble(c, X + w / 2, Y + w / 2, w * 0.28, S.t * (P.ball === i ? 2 : 0), b.c); c.globalAlpha = 1; txt(c, open ? T(b.vi, b.en) : '🔒 ★' + b.need, X + w / 2, Y + w + 14, 13, '#24356e', 'center', 800, w - 6); })) { if (open) { P.ball = i; P.$save(); snd.pop(); } else snd.bad(); } });
}

// ---------- khởi động ----------
S = app({
  update(dt) {
    fx.update(dt);
    if (scene === 'play' && L) {
      if (running && !won) physics(dt);
      if (failT > 0) { failT -= dt; if (failT <= 0) reset(); }
    }
  },
  render(ctx, W, H) {
    if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'levels') levelsScreen(ctx, W, H); else if (scene === 'balls') ballsScreen(ctx, W, H); else if (scene === 'play' && L) playScreen(ctx, W, H);
    fx.draw(ctx);
  },
  down(x, y) { if (scene !== 'play' || won) return; const [lx, ly] = toL(x, y); cur = null; addPoint(lx, ly); },
  move(x, y, d) { if (!d || scene !== 'play' || won) return; const [lx, ly] = toL(x, y); addPoint(lx, ly); },
  up() { if (scene === 'play') endStroke(); },
  key(code, e) {
    if (scene === 'play') { if (code === 'Space' || code === 'Enter') { if (won) S.press('wn'); else release(); } if (code === 'KeyZ' || (code === 'KeyZ' && e.ctrlKey)) undo(); if (code === 'Delete' || code === 'Backspace' || code === 'KeyC') clearAll(); if (code === 'KeyR') { if (won) load(li); else reset(); } if (code === 'Escape') scene = 'levels'; }
    else if (scene === 'title' && (code === 'Enter' || code === 'Space')) scene = 'levels';
    else if (code === 'Escape') scene = 'title';
  }
});
Hub.onBack(() => { if (scene === 'play') { scene = 'levels'; return true; } if (scene !== 'title') { scene = 'title'; return true; } });
Hub.on('restart', () => { if (scene === 'play') load(li); });
if (Hub.race) Hub.race.adapt({ levels: { count: () => LEVELS.length, cur: () => li, label: (i) => T('Màn ', 'Level ') + (i + 1) }, load: (c) => load(Math.max(0, Math.min(LEVELS.length - 1, c.lv | 0))), rankBy: 'time', dur: 300 });
window.__t = { get scene() { return scene; }, get won() { return won; }, get balls() { return balls; }, load, release, setLines: (ls) => { lines = ls.map((l) => l.map((p) => [...p])); inkUsed = lines.reduce((a, l) => a + polyLen(l), 0); }, LEVELS, P, setScene: (s) => (scene = s) };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
