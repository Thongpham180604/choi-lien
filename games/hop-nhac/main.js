// Hộp Nhạc Ký Ức – nghe giai điệu rồi đục lỗ trên băng giấy để hộp nhạc chơi lại đúng; xưởng sáng tác tự do.
import { Hub, T, app, snd, store, particles, rr, txt, pill, IC, star, clamp, lerp, shade, easeOut, easeBack } from './kit.js';
import { ROWS, FREQ, NAME_VI, NAME_EN, NCOL, ALBUMS, PER, INSTR, level, empty, check, starsFor, encode, decode } from './songs.js';

const P = store('v1', { stars: {}, inst: 'box', slots: [null, null, null, null], bpm: 120, cols: 16 });
const fx = particles();
let S, scene = 'title', album = 0, L = null, mine = null, locked = null, checks = 0, hints = 0, flash = null, flashT = 0, solved = null, cur = { c: 0, r: 0 }, paint = null, overlay = null, tabA = 0;
let comp = decode(P.compose || '', 16);
const totalStars = () => Object.values(P.stars).reduce((a, b) => a + b, 0);
const instOpen = (it) => totalStars() >= it.need;
const nm = (r) => (Hub.lang() === 'en' ? NAME_EN : NAME_VI)[r];

// ---------- âm thanh nhạc cụ ----------
const hit = new Array(ROWS).fill(-9); // thời điểm (AC) lần cuối mỗi phím đàn được gảy
function voice(inst, r, at = 0, v = 1) {
  const f = FREQ[r], o = (d, x) => Object.assign({ at, attack: 0.002 }, x, { vol: (x.vol || 0.2) * v });
  if (snd.ctx) hit[r] = Math.max(hit[r], snd.now() + at);
  if (inst === 'box') { snd.tone(f, 1.6, o(0, { vol: 0.2 })); snd.tone(f * 2, 0.6, o(0, { vol: 0.06 })); snd.tone(f * 4.01, 0.12, o(0, { vol: 0.03 })); }
  else if (inst === 'mar') { snd.tone(f / 2, 0.6, o(0, { vol: 0.26, attack: 0.003 })); snd.tone(f * 2, 0.08, o(0, { vol: 0.08 })); snd.tone(f / 2 * 3.9, 0.05, o(0, { vol: 0.05 })); }
  else if (inst === 'bell') { snd.tone(f, 2.4, o(0, { vol: 0.14 })); snd.tone(f * 2.76, 1.1, o(0, { vol: 0.06 })); snd.tone(f * 5.4, 0.4, o(0, { vol: 0.03 })); snd.tone(f * 0.5, 1.6, o(0, { vol: 0.05 })); }
  else if (inst === 'harp') { snd.tone(f / 2, 1.3, o(0, { vol: 0.22, type: 'triangle', filter: 2600 })); snd.tone(f, 0.8, o(0, { vol: 0.07 })); }
  else if (inst === 'kal') { snd.tone(f, 1.0, o(0, { vol: 0.22 })); snd.tone(f * 5.95, 0.06, o(0, { vol: 0.05 })); snd.tone(f * 3, 0.15, o(0, { vol: 0.03, type: 'triangle' })); }
  else { snd.tone(f, 2.2, o(0, { vol: 0.13, attack: 0.04 })); snd.tone(f * 2.001, 1.6, o(0, { vol: 0.05, attack: 0.06 })); snd.tone(f * 1.002, 2.2, o(0, { vol: 0.06, attack: 0.05, detune: 6 })); }
}
// bộ lập lịch phát băng nhạc
let play = null; // { g, step, start, next, loop, inst, who }
function startPlay(g, step, who, loop = false, inst = P.inst) {
  snd.init(); if (!snd.ctx) return; play = { g, step, start: snd.now() + 0.08, next: 0, loop, inst, who };
}
function stopPlay() { play = null; }
function schedule() {
  if (!play || !snd.ctx) return; const now = snd.now();
  while (play.start + play.next * play.step < now + 0.12) {
    const c = play.next % play.g.length; if (!play.loop && play.next >= play.g.length) break;
    const at = play.start + play.next * play.step - now;
    for (let r = 0; r < ROWS; r++) if (play.g[c][r]) voice(play.inst, r, Math.max(0, at), 0.9);
    play.next++;
  }
  if (!play.loop && now > play.start + play.g.length * play.step + 0.4) { const w = play.who; play = null; if (w === 'win') showResult(); }
}
function playPos() { if (!play || !snd.ctx) return -1; const p = (snd.now() - play.start) / play.step; return p < 0 ? -1 : play.loop ? p % play.g.length : p; }

// ---------- màn chơi ----------
function key(a, i) { return a + '-' + i; }
function startLevel(a, i) {
  album = a; L = level(a, i); mine = empty(L.cols); locked = new Array(L.cols).fill(false); checks = 0; hints = 0; flash = null; solved = null; cur = { c: 0, r: 0 }; stopPlay();
  if (L.hint0) { mine[0] = L.g[0].slice(); locked[0] = true; }
  scene = 'play'; Hub.started(); setTimeout(() => { if (scene === 'play' && L && !play) startPlay(L.g, L.step, 'target'); }, 450);
}
function setCell(g, c, r, on, mono) {
  if (mono && on) for (let k = 0; k < ROWS; k++) g[c][k] = false;
  g[c][r] = on;
}
function doCheck() {
  if (!L || solved) return; checks++; flash = check(mine, L.g); flashT = 2.6;
  const ok = flash.every(Boolean);
  if (ok) {
    const st = starsFor(checks, hints), k = key(L.a, L.i), prev = P.stars[k] || 0; if (st > prev) P.stars[k] = st; P.$save();
    solved = { st, prev, t0: S.t, shown: false }; if (Hub.race && Hub.race.on) Hub.gameOver({ won: true, record: false, delay: 1200 }); // [w25] Đua online: về đích
    snd.good(); stopPlay(); setTimeout(() => { if (solved) startPlay(L.g, L.step, 'win', false, 'glass'); }, 500);
    Hub.unlock('first'); if (checks === 1 && hints === 0) Hub.unlock('perfect'); if (L.cols >= 14) Hub.unlock('long');
    if (Array.from({ length: PER }, (_, i) => P.stars[key(0, i)]).every(Boolean)) Hub.unlock('album1');
    if (Object.keys(P.stars).length >= ALBUMS.length * PER) Hub.unlock('all');
    if (totalStars() >= 90) Hub.unlock('stars90'); if (INSTR.every(instOpen)) Hub.unlock('inst');
    Hub.saveScore(totalStars(), { mode: 'stars' });
    const g = geo(); for (let c = 0; c < L.cols; c++) { const q = g.cell(c, L.g[c].indexOf(true) < 0 ? 3 : L.g[c].indexOf(true)); fx.burst(q.x + q.w / 2, q.y + q.h / 2, NCOL, 6, 160, { life: 0.9 }); }
  } else { const bad = flash.filter((x) => !x).length; snd.bad(); Hub.toast(T(bad + ' nhịp chưa đúng', bad + ' steps are wrong'), 1300); }
}
function doHint() {
  if (!L || solved) return; const c = L.g.findIndex((col, k) => !locked[k] && col.some((v, r) => v !== mine[k][r]));
  if (c < 0) { doCheck(); return; } mine[c] = L.g[c].slice(); locked[c] = true; hints++; snd.tone(1568, 0.3, { type: 'triangle', vol: 0.1 }); for (let r = 0; r < ROWS; r++) if (mine[c][r]) voice(P.inst, r);
  const q = geo().cell(c, Math.max(0, L.g[c].indexOf(true))); fx.ring(q.x + q.w / 2, q.y + q.h / 2, '#ffd166', 40);
}
function showResult() { if (solved) solved.shown = true; snd.fanfare(); }

// ---------- bố cục ----------
function lay() {
  const W = S.W, H = S.H, sa = Hub.safe, top = 54 + sa.t, land = W > H * 1.05;
  if (!land) { const boxH = clamp(H * 0.17, 92, 150), ctrlH = 74; return { land, top, box: { x: sa.l, y: top, w: W - sa.l - sa.r, h: boxH }, grid: { x: sa.l + 10, y: top + boxH + 26, w: W - sa.l - sa.r - 20, h: H - top - boxH - 26 - ctrlH - sa.b - 8 }, ctrl: { x: sa.l + 8, y: H - ctrlH - sa.b, w: W - sa.l - sa.r - 16, h: ctrlH - 6 } }; }
  const bw = clamp(W * 0.3, 200, 380), ctrlH = 70; return { land, top, box: { x: sa.l, y: top, w: bw, h: H - top - sa.b }, grid: { x: sa.l + bw + 40, y: top + 10, w: W - sa.l - sa.r - bw - 52, h: H - top - ctrlH - sa.b - 18 }, ctrl: { x: sa.l + bw + 8, y: H - ctrlH - sa.b, w: W - sa.l - sa.r - bw - 16, h: ctrlH - 6 } };
}
// lưới: dọc (portrait: thời gian đi xuống, cao độ trái→phải) hoặc ngang (thời gian sang phải, nốt cao ở trên)
function geo(cols) {
  cols = cols || (scene === 'compose' ? comp.length : L.cols); const l = lay(), g = l.grid, v = !l.land;
  if (v) { const cw = g.w / ROWS, ch = Math.min(g.h / cols, 64), y0 = g.y + (g.h - ch * cols) / 2; return { v, cols, cw, ch, x0: g.x, y0, cell: (c, r) => ({ x: g.x + r * cw, y: y0 + c * ch, w: cw, h: ch }), at: (x, y) => ({ c: Math.floor((y - y0) / ch), r: Math.floor((x - g.x) / cw) }) }; }
  const cw = Math.min(g.w / cols, 80), ch = g.h / ROWS, x0 = g.x + (g.w - cw * cols) / 2; return { v, cols, cw, ch, x0, y0: g.y, cell: (c, r) => ({ x: x0 + c * cw, y: g.y + (ROWS - 1 - r) * ch, w: cw, h: ch }), at: (x, y) => ({ c: Math.floor((x - x0) / cw), r: ROWS - 1 - Math.floor((y - g.y) / ch) }) };
}

// ---------- vẽ ----------
function bg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a1638'); g.addColorStop(1, '#4a2140'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,220,170,.05)'; for (let i = 0; i < 40; i++) { const x = (i * 157.3) % W, y = (i * 91.7 + S.t * 6 * (1 + i % 3)) % H; ctx.beginPath(); ctx.arc(x, H - y, 1.2 + (i % 3), 0, 7); ctx.fill(); }
}
// hộp nhạc với trục đồng gắn gai quay, lược thép rung
function musicBox(ctx, b, g, pos, cols, lid) {
  const land = lid ?? b.h > b.w * 0.9, s = land ? Math.min(b.w / 370, b.h / 310) : Math.min(b.w / 360, b.h / 140);
  ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + (land ? 0 : 4)); ctx.scale(s, s);
  const BW = 300, BH = land ? 120 : 92, by = land ? 10 : -26;
  if (land) { // nắp mở
    ctx.fillStyle = '#5a2a16'; ctx.beginPath(); ctx.moveTo(-BW / 2, by); ctx.lineTo(-BW / 2 + 16, by - 150); ctx.lineTo(BW / 2 - 16, by - 150); ctx.lineTo(BW / 2, by); ctx.closePath(); ctx.fill();
    const vg = ctx.createLinearGradient(0, by - 140, 0, by); vg.addColorStop(0, '#8a1f3a'); vg.addColorStop(1, '#4a0f22'); ctx.fillStyle = vg; ctx.beginPath(); ctx.moveTo(-BW / 2 + 14, by - 6); ctx.lineTo(-BW / 2 + 26, by - 140); ctx.lineTo(BW / 2 - 26, by - 140); ctx.lineTo(BW / 2 - 14, by - 6); ctx.closePath(); ctx.fill();
    // gương nhỏ + chú chim quay
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(0, by - 76, 50, 42, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#e0b050'; ctx.lineWidth = 4; ctx.stroke();
    const sp = play ? S.t * 3 : S.t * 0.4; ctx.save(); ctx.translate(0, by - 74); ctx.scale(Math.cos(sp), 1); bird(ctx); ctx.restore();
  }
  // thân hộp
  const wg = ctx.createLinearGradient(0, by, 0, by + BH); wg.addColorStop(0, '#a5602e'); wg.addColorStop(1, '#6a3418'); ctx.fillStyle = wg; rr(ctx, -BW / 2, by, BW, BH, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,.25)'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-BW / 2 + 10, by + 22 + k * 20); ctx.bezierCurveTo(-60, by + 14 + k * 22, 40, by + 30 + k * 18, BW / 2 - 10, by + 20 + k * 21); ctx.stroke(); }
  ctx.fillStyle = '#3a1a0c'; rr(ctx, -BW / 2 + 12, by + 10, BW - 24, BH - 24, 8); ctx.fill();
  // trục đồng
  const cx0 = -BW / 2 + 40, cx1 = BW / 2 - 40, cy = by + BH / 2 - 8, R = (BH - 40) / 2, lane = (cx1 - cx0) / ROWS;
  const cg = ctx.createLinearGradient(0, cy - R, 0, cy + R); cg.addColorStop(0, '#7a5a1a'); cg.addColorStop(0.35, '#ffe08a'); cg.addColorStop(0.6, '#d9a830'); cg.addColorStop(1, '#5a3a0a'); ctx.fillStyle = cg; rr(ctx, cx0 - 6, cy - R, cx1 - cx0 + 12, R * 2, 6); ctx.fill();
  const ph = (pos >= 0 ? pos : S.t * 0.6) / Math.max(4, cols) * 6.283;
  for (let c = 0; c < cols; c++) { const a = c / Math.max(4, cols) * 6.283 - ph + 1.5708, z = Math.cos(a - 1.5708 - 1.5708); const yy = cy - Math.cos(a) * R; if (Math.sin(a) < 0) continue;
    for (let r = 0; r < ROWS; r++) if (g && g[c] && g[c][r]) { const xx = cx0 + (r + 0.5) * lane; ctx.fillStyle = shade(NCOL[r], -0.1); ctx.beginPath(); ctx.arc(xx, yy, 3 + Math.sin(a) * 2, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(xx - 0.6, yy - 0.8, 1, 0, 7); ctx.fill(); } void z; }
  // lược thép
  const ty = cy + R + 2, now = snd.ctx ? snd.now() : 0;
  for (let r = 0; r < ROWS; r++) { const xx = cx0 + (r + 0.5) * lane, age = now - hit[r], vib = age >= 0 && age < 0.8 ? Math.sin(age * 90) * (1 - age / 0.8) * 3 : 0, lit = age >= 0 && age < 0.25;
    ctx.fillStyle = lit ? NCOL[r] : '#cfd6e0'; rr(ctx, xx - lane * 0.32 + vib, ty, lane * 0.64, 14 + (ROWS - r) * 1.6, 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(xx - lane * 0.2 + vib, ty + 2, 2, 10);
    if (lit && age < 0.02 && Math.random() < 0.6) { const m = ctx.getTransform(), k = 1 / S.dpr; fx.text((m.a * xx + m.e) * k, (m.d * ty + m.f) * k - 10, '♪', NCOL[r], 18); } }
  ctx.fillStyle = '#9aa3b0'; ctx.fillRect(cx0 - 4, ty - 2, cx1 - cx0 + 8, 5);
  // chìa vặn
  const kx = BW / 2 + 6, ka = play ? S.t * 4 : 0.3; ctx.fillStyle = '#d9a830'; ctx.fillRect(kx, by + BH / 2 - 4, 14, 8); ctx.save(); ctx.translate(kx + 20, by + BH / 2); ctx.scale(1, Math.cos(ka)); ctx.beginPath(); ctx.ellipse(0, -10, 6, 10, 0, 0, 7); ctx.ellipse(0, 10, 6, 10, 0, 0, 7); ctx.fill(); ctx.restore();
  ctx.restore();
}
function bird(ctx) {
  ctx.fillStyle = '#7ed0ff'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(12, -8, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(19, -9); ctx.lineTo(27, -6); ctx.lineTo(19, -4); ctx.fill(); ctx.fillStyle = '#1a2a3a'; ctx.beginPath(); ctx.arc(14, -10, 1.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#4aa8e0'; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(-10, -22 + Math.sin(S.t * 12) * 6, -18, -6); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-26, -2); ctx.lineTo(-24, 6); ctx.fill();
  ctx.fillStyle = '#e0b050'; ctx.fillRect(-1.5, 10, 3, 16);
}
// băng giấy đục lỗ
function grid(ctx, g, G, opt = {}) {
  const l = lay(), gr = l.grid, pos = opt.pos ?? -1;
  // nhãn nốt
  for (let r = 0; r < ROWS; r++) { const q = G.cell(0, r); if (G.v) { rr(ctx, q.x + 3, gr.y - 24, q.w - 6, 20, 8); ctx.fillStyle = NCOL[r]; ctx.fill(); txt(ctx, nm(r), q.x + q.w / 2, gr.y - 13, 12, '#2a1638', 'center', 900); }
    else { rr(ctx, G.x0 - 34, q.y + 3, 30, q.h - 6, 8); ctx.fillStyle = NCOL[r]; ctx.fill(); txt(ctx, nm(r), G.x0 - 19, q.y + q.h / 2 + 1, 12, '#2a1638', 'center', 900); } }
  // giấy
  const a = G.cell(0, G.v ? 0 : ROWS - 1), z = G.cell(G.cols - 1, G.v ? ROWS - 1 : 0), px = a.x, py = a.y, pw = z.x + z.w - a.x, ph = z.y + z.h - a.y;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.fillStyle = '#f6ead2'; rr(ctx, px - 4, py - 4, pw + 8, ph + 8, 10); ctx.fill(); ctx.restore();
  // vạch nốt & nhịp
  for (let r = 0; r < ROWS; r++) { const q0 = G.cell(0, r); ctx.fillStyle = r % 2 ? 'rgba(160,120,80,.07)' : 'rgba(255,255,255,.35)'; if (G.v) ctx.fillRect(q0.x, py, q0.w, ph); else ctx.fillRect(px, q0.y, pw, q0.h); }
  for (let c = 0; c < G.cols; c++) { const q = G.cell(c, 0); ctx.strokeStyle = c % 4 === 0 ? 'rgba(120,80,50,.35)' : 'rgba(120,80,50,.13)'; ctx.lineWidth = c % 4 === 0 ? 1.6 : 1; ctx.beginPath(); if (G.v) { ctx.moveTo(px, q.y); ctx.lineTo(px + pw, q.y); } else { ctx.moveTo(q.x, py); ctx.lineTo(q.x, py + ph); } ctx.stroke();
    if (opt.flash) { const ok = opt.flash[c], al = clamp(flashT / 0.6, 0, 1) * 0.28; ctx.fillStyle = ok ? 'rgba(60,200,120,' + al + ')' : 'rgba(240,70,90,' + al + ')'; if (G.v) ctx.fillRect(px, q.y, pw, q.h); else ctx.fillRect(q.x, py, q.w, ph); }
    if (opt.locked && opt.locked[c]) { ctx.fillStyle = 'rgba(255,209,102,.22)'; if (G.v) ctx.fillRect(px, q.y, pw, q.h); else ctx.fillRect(q.x, py, q.w, ph); }
    if (pos >= 0 && Math.floor(pos) === c) { ctx.fillStyle = 'rgba(255,190,80,.32)'; if (G.v) ctx.fillRect(px, q.y, pw, q.h); else ctx.fillRect(q.x, py, q.w, ph); } }
  // lỗ đục
  for (let c = 0; c < G.cols; c++) for (let r = 0; r < ROWS; r++) { const q = G.cell(c, r), cx = q.x + q.w / 2, cy = q.y + q.h / 2, rad = Math.min(q.w, q.h) * 0.36;
    if (g[c][r]) { const on = pos >= 0 && Math.floor(pos) === c, pu = on ? 1 + 0.25 * (1 - (pos % 1)) : 1;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(cx, cy + 1.5, rad * pu, 0, 7); ctx.fill();
      const gg = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 1, cx, cy, rad * pu); gg.addColorStop(0, shade(NCOL[r], 0.35)); gg.addColorStop(1, NCOL[r]); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(cx, cy, rad * pu, 0, 7); ctx.fill();
      ctx.strokeStyle = shade(NCOL[r], -0.35); ctx.lineWidth = 1.5; ctx.stroke(); }
    else if (opt.ghost && opt.ghost[c] && opt.ghost[c][r]) { ctx.strokeStyle = 'rgba(120,80,50,.35)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    else { ctx.fillStyle = 'rgba(120,80,50,.13)'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.5, rad * 0.18), 0, 7); ctx.fill(); } }
  // con trỏ bàn phím
  if (opt.cursor && !Hub.isTouch) { const q = G.cell(cur.c, cur.r); ctx.strokeStyle = '#c0306a'; ctx.lineWidth = 2.5; rr(ctx, q.x + 2, q.y + 2, q.w - 4, q.h - 4, 8); ctx.stroke(); }
}
function hud(ctx, W, title, sub) {
  const sa = Hub.safe; ctx.fillStyle = 'rgba(20,8,28,.7)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#4a2140', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, title, 62 + sa.l + mbX(), 19 + sa.t, 16, '#ffe9c4', 'left', 900, W - 190); if (sub) txt(ctx, sub, 62 + sa.l + mbX(), 38 + sa.t, 12, '#d9b3d0', 'left', 700, W - 190);
}
function ctrlBtn(id, x, y, w, h, icon, label, color, on) {
  return S.button(id, x, y, w, h, (c, X, Y, ww, hh, st) => {
    rr(c, X, Y, ww, hh, 16); c.fillStyle = on ? color : st.hot ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.1)'; c.fill(); c.strokeStyle = color; c.lineWidth = 2; c.stroke();
    const ic = on ? '#2a1638' : color; if (typeof icon === 'string') txt(c, icon, X + ww / 2, Y + hh * 0.36, 22, ic, 'center', 900); else icon(c, X + ww / 2, Y + hh * 0.36, 11, ic);
    txt(c, label, X + ww / 2, Y + hh * 0.78, Math.min(12, ww / 6), on ? '#2a1638' : '#ffe9c4', 'center', 800, ww - 6);
  });
}
function playScreen(ctx, W, H) {
  bg(ctx, W, H); const l = lay(), G = geo(), pos = play ? playPos() : -1, who = play && play.who;
  musicBox(ctx, l.box, who === 'mine' ? mine : L.g, pos, L.cols);
  grid(ctx, mine, G, { pos: who === 'mine' ? pos : who === 'target' ? pos : -1, flash: flashT > 0 ? flash : null, locked, cursor: true });
  hud(ctx, W, (Hub.lang() === 'en' ? L.name.en : L.name.vi), T(ALBUMS[L.a].vi, ALBUMS[L.a].en) + ' · ' + (L.i + 1) + '/' + PER + ' · ' + T('kiểm tra ', 'checks ') + checks);
  // sao dự kiến
  const sa = Hub.safe, ps = starsFor(checks + 1, hints); for (let k = 0; k < 3; k++) star(ctx, W - 76 - sa.r + k * 24, 27 + sa.t, 9, k < ps ? '#ffd166' : 'rgba(255,255,255,.2)');
  // nút
  const c = l.ctrl, n = 5, bw = Math.min(110, (c.w - (n - 1) * 8) / n), x0 = c.x + (c.w - (bw * n + (n - 1) * 8)) / 2;
  const items = [
    ['lis', IC.play, T('Nghe mẫu', 'Listen'), '#ffd166', who === 'target', () => { if (who === 'target') stopPlay(); else startPlay(L.g, L.step, 'target'); }],
    ['mine', IC.book, T('Băng của tôi', 'My tape'), '#7ed0ff', who === 'mine', () => { if (who === 'mine') stopPlay(); else startPlay(mine, L.step, 'mine'); }],
    ['chk', IC.check, T('Kiểm tra', 'Check'), '#7bd389', false, doCheck],
    ['hint', IC.star, T('Gợi ý', 'Hint'), '#ff9f43', false, doHint],
    ['clr', IC.trash, T('Xóa', 'Clear'), '#ff6fb5', false, () => { for (let k = 0; k < L.cols; k++) if (!locked[k]) mine[k] = new Array(ROWS).fill(false); snd.noise(0.25, { vol: 0.08, freq: 1500 }); }]
  ];
  if (!solved) items.forEach(([id, ic, lab, col, on, fn], i) => { if (ctrlBtn(id, x0 + i * (bw + 8), c.y, bw, c.h, ic, lab, col, on)) fn(); });
  if (solved && solved.shown) resultPanel(ctx, W, H);
}
function resultPanel(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,4,16,.55)'; ctx.fillRect(0, 0, W, H);
  S.fit(340, 330, (c, w, h) => {
    rr(c, 0, 0, w, h, 26); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff7ea'); g.addColorStop(1, '#f6e2c6'); c.fillStyle = g; c.fill(); c.strokeStyle = '#d9a830'; c.lineWidth = 3; c.stroke();
    txt(c, T('Hộp nhạc đã nhớ lại!', 'The box remembers!'), w / 2, 36, 21, '#4a2140', 'center', 900);
    txt(c, '“' + (Hub.lang() === 'en' ? L.name.en : L.name.vi) + '”', w / 2, 66, 15, '#8a4a6a', 'center', 800);
    const at = S.t - solved.t0; for (let k = 0; k < 3; k++) star(c, w / 2 - 54 + k * 54, 118, 22 * (k < solved.st ? Math.max(0.05, easeBack(clamp(at * 2 - k * 0.35, 0, 1))) : 1), k < solved.st ? '#ffc21a' : 'rgba(74,33,64,.15)');
    txt(c, T('Kiểm tra ' + checks + ' lần · gợi ý ' + hints, checks + ' checks · ' + hints + ' hints'), w / 2, 160, 13, '#6a4a5a', 'center', 700);
    const nx = INSTR.find((it) => !instOpen(it)); txt(c, nx ? T('Nhạc cụ tiếp theo: ' + nx.vi + ' (' + totalStars() + '/' + nx.need + '★)', 'Next instrument: ' + nx.en + ' (' + totalStars() + '/' + nx.need + '★)') : T('Đã mở mọi nhạc cụ!', 'All instruments unlocked!'), w / 2, 186, 12, '#8a4a6a', 'center', 700, w - 30);
    const bw = (w - 48) / 3;
    if (S.button('rl', 16, h - 70, bw, 50, pill(T('Nghe', 'Replay'), { color: '#7ed0ff', ink: '#2a1638', icon: IC.play, size: 13 }))) startPlay(L.g, L.step, 'replay', false, P.inst);
    if (S.button('rlist', 24 + bw, h - 70, bw, 50, pill(T('Danh sách', 'Levels'), { color: '#a66cff', size: 13 }))) { scene = 'levels'; stopPlay(); }
    const ni = L.i + 1 < PER ? [L.a, L.i + 1] : L.a + 1 < ALBUMS.length && totalStars() >= ALBUMS[L.a + 1].need ? [L.a + 1, 0] : null;
    if (S.button('next', 32 + bw * 2, h - 70, bw, 50, pill(ni ? T('Tiếp', 'Next') : T('Xong', 'Done'), { color: '#3fa66a', icon: ni ? IC.play : IC.check, size: 13 }))) { if (ni) startLevel(ni[0], ni[1]); else scene = 'levels'; }
  });
}
function levelsScreen(ctx, W, H) {
  bg(ctx, W, H); hud(ctx, W, T('Đĩa giai điệu', 'Melody discs'), '★ ' + totalStars() + ' / ' + ALBUMS.length * PER * 3);
  const sa = Hub.safe, top = 62 + sa.t, tw = Math.min(150, (W - sa.l - sa.r - 24) / 4 - 6);
  ALBUMS.forEach((A, a) => { const open = totalStars() >= A.need, x = W / 2 - (tw + 6) * 2 + a * (tw + 6) + 3;
    if (S.button('al' + a, x, top, tw, 64, (c, X, Y, w, h, st) => { rr(c, X, Y, w, h, 16); c.fillStyle = tabA === a ? A.c : st.hot ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)'; c.fill();
      disc(c, X + 26, Y + h / 2, 17, A.c, open); txt(c, open ? T(A.vi, A.en) : '★' + A.need, X + 48, Y + h / 2 - (open ? 7 : 0), 12, '#fff', 'left', 900, w - 52);
      if (open) { let s = 0; for (let i = 0; i < PER; i++) s += P.stars[key(a, i)] || 0; txt(c, s + '/' + PER * 3 + '★', X + 48, Y + h / 2 + 11, 11, '#ffe9c4', 'left', 700); } })) { if (open) tabA = a; else { snd.bad(); Hub.toast(T('Cần ' + A.need + '★ để mở', 'Need ' + A.need + '★ to unlock')); } } });
  const land = W > H, cols = land ? 5 : 2, rows = PER / cols, gy = top + 76, gh = H - gy - sa.b - 12, gw = Math.min(W - sa.l - sa.r - 24, land ? 900 : 520), cw = gw / cols, chh = Math.min(gh / rows, land ? 150 : 96), gx = W / 2 - gw / 2;
  for (let i = 0; i < PER; i++) { const lv = level(tabA, i), x = gx + (i % cols) * cw, y = gy + Math.floor(i / cols) * chh, st = P.stars[key(tabA, i)] || 0, open = i === 0 || P.stars[key(tabA, i - 1)] || st;
    if (S.button('lv' + i, x + 4, y + 4, cw - 8, chh - 8, (c, X, Y, w, h, s) => { c.globalAlpha = open ? 1 : 0.45; rr(c, X, Y, w, h, 18); c.fillStyle = s.hot ? 'rgba(255,240,220,.22)' : 'rgba(255,240,220,.12)'; c.fill(); c.strokeStyle = st ? ALBUMS[tabA].c : 'rgba(255,255,255,.15)'; c.lineWidth = 2; c.stroke();
      txt(c, String(i + 1), X + 22, Y + 22, 18, '#ffd166', 'center', 900); txt(c, Hub.lang() === 'en' ? lv.name.en : lv.name.vi, X + 40, Y + 22, 13, '#ffe9c4', 'left', 800, w - 48);
      // băng thu nhỏ
      const mw = w - 28, mx = X + 14, my = Y + 38, mh = Math.max(10, h - 66); c.fillStyle = 'rgba(246,234,210,.12)'; rr(c, mx, my, mw, mh, 5); c.fill();
      if (st) for (let k = 0; k < lv.cols; k++) for (let r = 0; r < ROWS; r++) if (lv.g[k][r]) { c.fillStyle = NCOL[r]; c.beginPath(); c.arc(mx + (k + 0.5) / lv.cols * mw, my + mh - (r + 0.5) / ROWS * mh, 2.2, 0, 7); c.fill(); }
      if (!open) { IC.lock(c, X + w / 2, my + mh / 2, 10, '#ffe9c4'); }
      for (let k = 0; k < 3; k++) star(c, X + w - 52 + k * 17, Y + h - 14, 6.5, k < st ? '#ffd166' : 'rgba(255,255,255,.18)'); txt(c, lv.cols + T(' nhịp', ' steps'), X + 14, Y + h - 13, 11, '#d9b3d0', 'left', 700);
      c.globalAlpha = 1; })) { if (open) startLevel(tabA, i); else snd.bad(); } }
}
function disc(c, x, y, r, col, open) {
  c.fillStyle = '#16101c'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; for (let k = 0.45; k < 1; k += 0.15) { c.beginPath(); c.arc(x, y, r * k, 0, 7); c.stroke(); }
  c.fillStyle = open ? col : '#555'; c.beginPath(); c.arc(x, y, r * 0.38, 0, 7); c.fill(); c.fillStyle = '#16101c'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill();
}
// ---------- xưởng sáng tác ----------
function composeScreen(ctx, W, H) {
  bg(ctx, W, H); const l = lay(), G = geo(comp.length), pos = play ? playPos() : -1;
  musicBox(ctx, l.box, comp, pos, comp.length); grid(ctx, comp, G, { pos, cursor: true });
  const it = INSTR.find((q) => q.id === P.inst) || INSTR[0];
  hud(ctx, W, T('Xưởng sáng tác', 'Composer'), T(it.vi, it.en) + ' · ' + P.bpm + ' BPM');
  const c = l.ctrl, n = 6, bw = Math.min(100, (c.w - (n - 1) * 6) / n), x0 = c.x + (c.w - (bw * n + (n - 1) * 6)) / 2;
  const items = [
    ['cp', play ? IC.stop : IC.play, play ? T('Dừng', 'Stop') : T('Phát', 'Play'), '#ffd166', !!play, () => { if (play) stopPlay(); else { startPlay(comp, 60 / P.bpm / 2, 'comp', true); Hub.unlock('compose'); } }],
    ['ci', IC.menu, T(it.vi, it.en), '#7ed0ff', false, () => { const open = INSTR.filter(instOpen); const k = (open.findIndex((q) => q.id === P.inst) + 1) % open.length; P.inst = open[k].id; P.$save(); voice(P.inst, 4); voice(P.inst, 2, 0.12); voice(P.inst, 0, 0.24); if (play) play.inst = P.inst; }],
    ['cs', '−', T('Chậm', 'Slower'), '#a66cff', false, () => { P.bpm = Math.max(60, P.bpm - 10); P.$save(); if (play) play.step = 60 / P.bpm / 2, play.start = snd.now() - playPos() * play.step; }],
    ['cf', '+', T('Nhanh', 'Faster'), '#a66cff', false, () => { P.bpm = Math.min(200, P.bpm + 10); P.$save(); if (play) { const p = playPos(); play.step = 60 / P.bpm / 2; play.start = snd.now() - p * play.step; } }],
    ['cl', IC.book, T('Thư viện', 'Library'), '#7bd389', false, () => { overlay = 'lib'; }],
    ['cx', IC.trash, T('Xóa', 'Clear'), '#ff6fb5', false, () => { comp = empty(comp.length); saveComp(); }]
  ];
  items.forEach(([id, ic, lab, col, on, fn], i) => { if (ctrlBtn(id, x0 + i * (bw + 6), c.y, bw, c.h, ic, lab, col, on)) fn(); });
  if (overlay === 'lib') library(ctx, W, H);
}
function saveComp() { P.compose = encode(comp); P.$save(); }
function library(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,4,16,.6)'; ctx.fillRect(0, 0, W, H);
  S.fit(380, 520, (c, w, h) => {
    rr(c, 0, 0, w, h, 24); c.fillStyle = '#2e1a3e'; c.fill(); c.strokeStyle = '#d9a830'; c.lineWidth = 2; c.stroke();
    txt(c, T('Thư viện băng nhạc', 'Tape library'), w / 2, 30, 19, '#ffe9c4', 'center', 900);
    if (S.button('lx', w - 52, 8, 44, 44, pill('', { color: '#ff6fb5', icon: IC.x, r: 22 }))) overlay = null;
    txt(c, T('Ô lưu của bạn', 'Your slots'), 18, 66, 13, '#d9b3d0', 'left', 800);
    P.slots.forEach((s, i) => { const y = 80 + i * 56; rr(c, 12, y, w - 24, 48, 12); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
      txt(c, T('Ô ', 'Slot ') + (i + 1), 26, y + 24, 14, '#ffe9c4', 'left', 900);
      if (s) { const g = decode(s, 16); for (let k = 0; k < 16; k++) for (let r = 0; r < ROWS; r++) if (g[k][r]) { c.fillStyle = NCOL[r]; c.fillRect(80 + k * 7, y + 40 - r * 4, 5, 3); } } else txt(c, T('trống', 'empty'), 80, y + 24, 12, '#8a6a8a', 'left', 700);
      if (S.button('sv' + i, w - 150, y + 6, 64, 36, pill(T('Lưu', 'Save'), { color: '#3fa66a', size: 13, r: 12 }))) { P.slots[i] = encode(comp); P.$save(); snd.good(); Hub.toast(T('Đã lưu vào ô ' + (i + 1), 'Saved to slot ' + (i + 1))); }
      if (S.button('ld' + i, w - 80, y + 6, 64, 36, pill(T('Mở', 'Load'), { color: s ? '#4d7cfe' : '#555', size: 13, r: 12 }), { disabled: !s })) { comp = decode(s, 16); saveComp(); overlay = null; snd.pop(); } });
    txt(c, T('Giai điệu đã giải – chạm để mở vào xưởng', 'Solved melodies – tap to load'), 18, 318, 12, '#d9b3d0', 'left', 800, w - 30);
    let k = 0; for (let a = 0; a < ALBUMS.length; a++) for (let i = 0; i < PER; i++) { const x = 12 + (k % 8) * ((w - 24) / 8), y = 332 + Math.floor(k / 8) * 36, done = P.stars[key(a, i)];
      if (S.button('gm' + k, x + 2, y, (w - 24) / 8 - 4, 32, (cc, X, Y, ww, hh) => { cc.globalAlpha = done ? 1 : 0.25; disc(cc, X + ww / 2, Y + hh / 2, 14, ALBUMS[a].c, done); cc.globalAlpha = 1; }, { disabled: !done })) { const lv = level(a, i); comp = empty(16); for (let q = 0; q < Math.min(16, lv.cols); q++) comp[q] = lv.g[q].slice(); saveComp(); overlay = null; Hub.toast(Hub.lang() === 'en' ? lv.name.en : lv.name.vi); startPlay(comp, 60 / P.bpm / 2, 'comp', true); }
      k++; }
  });
}
// ---------- tiêu đề ----------
let demo = null;
function titleScreen(ctx, W, H) {
  bg(ctx, W, H); const sa = Hub.safe, land = W > H * 1.1;
  if (!demo) demo = level(1, 3).g;
  const box = land ? { x: sa.l + 20, y: 40 + sa.t, w: W * 0.48, h: H - 80 - sa.t } : { x: 10, y: 100 + sa.t, w: W - 20, h: H * 0.62 - 110 - sa.t };
  musicBox(ctx, box, demo, play ? playPos() : -1, demo.length, true);
  const cx = land ? W * 0.75 : W / 2;
  ctx.save(); ctx.shadowColor = '#ff9fd0'; ctx.shadowBlur = 18; txt(ctx, T('Hộp Nhạc Ký Ức', 'Memory Music Box'), cx, (land ? H * 0.2 : 50) + sa.t, Math.min(40, (land ? W * 0.45 : W) * 0.095), '#ffe9c4', 'center', 900); ctx.restore();
  txt(ctx, T('Nghe giai điệu – đục lỗ băng nhạc – hộp nhạc nhớ lại', 'Listen – punch the tape – the box remembers'), cx, (land ? H * 0.2 + 34 : 84) + sa.t, 13, '#d9b3d0', 'center', 700, land ? W * 0.45 : W - 30);
  const bw = Math.min(280, (land ? W * 0.4 : W) - 48), bx = cx - bw / 2; let y = land ? H * 0.38 : H * 0.66;
  if (S.button('play', bx, y, bw, 58, pill(T('Giải giai điệu', 'Melody puzzles'), { color: '#d9a830', ink: '#2a1638', size: 18, icon: IC.play }))) { scene = 'levels'; stopPlay(); }
  y += 68; if (S.button('comp', bx, y, bw, 52, pill(T('Xưởng sáng tác', 'Composer'), { color: '#a66cff', size: 16, icon: IC.book }))) { scene = 'compose'; stopPlay(); }
  y += 64; txt(ctx, '★ ' + totalStars() + ' · ' + T('Nhạc cụ ', 'Instruments ') + INSTR.filter(instOpen).length + '/' + INSTR.length, cx, y, 14, '#ffe9c4', 'center', 800);
  if (S.button('demo', bx + bw / 2 - 70, y + 16, 140, 44, pill(play ? T('Dừng', 'Stop') : T('Nghe thử', 'Preview'), { color: '#5a3a6a', ink: '#ffe9c4', size: 13, icon: play ? IC.stop : IC.play, flat: true }))) { if (play) stopPlay(); else startPlay(demo, 0.3, 'demo', true); }
}
function back() { stopPlay(); overlay = null; if (scene === 'play') scene = 'levels'; else scene = 'title'; }

// ---------- nhập liệu ----------
function curGrid() { return scene === 'compose' ? comp : scene === 'play' && !solved ? mine : null; }
function editAt(x, y, first) {
  const g = curGrid(); if (!g || overlay) return false; const G = geo(), q = G.at(x, y); if (q.c < 0 || q.c >= G.cols || q.r < 0 || q.r >= ROWS) return false;
  if (scene === 'play' && locked[q.c]) { if (first) snd.bad(); return true; }
  const mono = scene === 'play' && !L.poly;
  if (first) paint = !g[q.c][q.r]; else if (g[q.c][q.r] === paint) return true;
  setCell(g, q.c, q.r, paint, mono); cur = { c: q.c, r: q.r }; if (paint) voice(P.inst, q.r); else snd.tone(300, 0.05, { type: 'triangle', vol: 0.06 });
  if (scene === 'compose') saveComp(); return true;
}
S = app({
  update(dt) { fx.update(dt); schedule(); flashT = Math.max(0, flashT - dt); },
  render(ctx, W, H) { if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'levels') levelsScreen(ctx, W, H); else if (scene === 'play') playScreen(ctx, W, H); else compose(); fx.draw(ctx);
    function compose() { composeScreen(ctx, W, H); } },
  down(x, y) { paint = null; editAt(x, y, true); },
  move(x, y, held) { if (held && paint !== null) editAt(x, y, false); },
  up() { paint = null; },
  key(code) {
    if (code === 'Escape') { if (overlay) overlay = null; else back(); return; }
    if (scene === 'title') { if (code === 'Enter') S.press('play'); return; }
    if (scene === 'play' && solved && solved.shown) { if (code === 'Enter' || code === 'Space') S.press('next'); return; }
    const g = curGrid(); if (!g) return; const cols = g.length, v = !lay().land;
    const mv = { ArrowUp: v ? [-1, 0] : [0, 1], ArrowDown: v ? [1, 0] : [0, -1], ArrowLeft: v ? [0, -1] : [-1, 0], ArrowRight: v ? [0, 1] : [1, 0] }[code];
    if (mv) { cur.c = clamp(cur.c + mv[0], 0, cols - 1); cur.r = clamp(cur.r + mv[1], 0, ROWS - 1); return; }
    const m = /^Digit([1-8])$/.exec(code); const mono = scene === 'play' && !L.poly;
    if (m && !(scene === 'play' && locked[cur.c])) { const r = +m[1] - 1; setCell(g, cur.c, r, true, mono); voice(P.inst, r); cur.r = r; cur.c = Math.min(cols - 1, cur.c + 1); if (scene === 'compose') saveComp(); return; }
    if (code === 'Space' && !(scene === 'play' && locked[cur.c])) { setCell(g, cur.c, cur.r, !g[cur.c][cur.r], mono); if (g[cur.c][cur.r]) voice(P.inst, cur.r); if (scene === 'compose') saveComp(); return; }
    if (code === 'Backspace' && !(scene === 'play' && locked[cur.c])) { g[cur.c] = new Array(ROWS).fill(false); cur.c = Math.max(0, cur.c - 1); return; }
    if (scene === 'play') { if (code === 'KeyL') S.press('lis'); if (code === 'KeyP') S.press('mine'); if (code === 'Enter') S.press('chk'); if (code === 'KeyH') S.press('hint'); }
    if (scene === 'compose' && code === 'Enter') S.press('cp');
  }
});
Hub.onBack(() => { if (scene !== 'title') { back(); return true; } });
Hub.on('restart', () => { if (scene === 'play' && L) startLevel(L.a, L.i); });
if (Hub.race) Hub.race.adapt({ levels: { count: () => ALBUMS.length * PER, cur: () => (L ? L.a * PER + L.i : 0), label: (i) => T(ALBUMS[Math.floor(i / PER)].vi, ALBUMS[Math.floor(i / PER)].en) + ' · ' + (i % PER + 1) + '/' + PER }, load: (c) => { const i = Math.max(0, Math.min(ALBUMS.length * PER - 1, c.lv | 0)); startLevel(Math.floor(i / PER), i % PER); }, rankBy: 'time', dur: 300 });
window.__t = { get scene() { return scene; }, get L() { return L; }, get mine() { return mine; }, get solved() { return solved; }, P, startLevel, doCheck, doHint, solve: () => { for (let c = 0; c < L.cols; c++) mine[c] = L.g[c].slice(); }, setScene: (s) => { scene = s; }, setComp: (g) => { comp = g; }, level, play: () => play, showResult };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
