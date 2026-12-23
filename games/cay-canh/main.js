// Vườn Bonsai – chăm cây qua từng mùa, vạch để cắt tỉa, uốn cành bằng dây đồng cho khớp dáng mẫu; vườn trưng bày & trồng tự do.
import { Hub, T, app, snd, store, particles, rr, txt, wrap, pill, IC, star, clamp, lerp, shade, easeOut, easeBack, rng } from './kit.js';
import { TW, TH, BX, BY, KINDS, SHAPES, LEVELS, inShape, newTree, grow, tips, absAng, layout, foliage, match, slash, cutNode, parFor, goals, starsFor, serialize, deserialize } from './tree.js';

const POTS = [{ c: '#7a4a3a', need: 0 }, { c: '#2f5a8a', need: 8 }, { c: '#3a7a5a', need: 18 }, { c: '#c8b090', need: 30 }, { c: '#1e1e24', need: 44 }];
const P = store('v1', { best: {}, cuts: 0, free: [], pot: 0 });
const fx = particles();
let S, scene = 'title', li = 0, tree = null, left = 0, tool = 'cut', undo = [], debris = [], born = {}, res = null, freeMode = false, freeKind = 0, path = null, bend = null, view = null;
const nm = (o) => (Hub.lang() === 'en' ? o.en : o.vi);
const totalStars = () => Object.values(P.best).reduce((a, b) => a + (b.st || 0), 0);

// ---------- vào màn ----------
function startLevel(i) { freeMode = false; li = i; const L = LEVELS[i]; tree = newTree(L.kind, L.seed); grow(tree); grow(tree); left = L.seasons; reset(); scene = 'play'; Hub.started(); }
function startFree(k) { freeMode = true; freeKind = k; tree = newTree(k, (Math.random() * 1e6) | 0); grow(tree); grow(tree); left = 99; reset(); scene = 'play'; Hub.started(); }
function reset() { undo = []; debris = []; born = {}; res = null; tool = 'cut'; path = null; bend = null; parCalc(); }
let par = 0.6; function parCalc() { par = freeMode ? 0 : parFor(li); }
function snapshot() { undo.push(JSON.stringify(tree.nodes)); if (undo.length > 20) undo.shift(); }
function doUndo() { if (!undo.length) { snd.bad(); return; } tree.nodes = JSON.parse(undo.pop()); snd.tone(500, 0.1, { type: 'triangle', vol: 0.1, slide: 350 }); }
function season() {
  if (res) return; if (!freeMode && left <= 0) { finish(); return; }
  const n0 = tree.nodes.length; grow(tree); left--; undo = []; for (let i = n0; i < tree.nodes.length; i++) born[i] = S.t;
  snd.tone(523, 0.25, { type: 'sine', vol: 0.12 }); snd.tone(784, 0.35, { type: 'sine', vol: 0.1, at: 0.12 }); snd.noise(0.6, { vol: 0.04, freq: 3000, ftype: 'bandpass', attack: 0.2 });
  const V = view; if (V) fx.burst(V.ox + BX * V.k, V.oy + 140 * V.k, KINDS[tree.kind].leaf, 16, 120, { shape: 'petal', g: 60, life: 1.2 });
}
function finish() {
  const m = match(tree, LEVELS[li].shape), st = starsFor(m, par), prev = P.best[li]; if (!prev || m > prev.m) P.best[li] = { m: +m.toFixed(3), st: Math.max(st, prev ? prev.st : 0), tree: serialize(tree) }; else if (st > prev.st) prev.st = st;
  P.$save(); res = { m, st, t0: S.t }; if (st) snd.fanfare(); else snd.bad();
  if (st) Hub.unlock('first'); if (st >= 3) Hub.unlock('three'); if (m >= 0.8) Hub.unlock('perfect'); const done = Object.values(P.best).filter((b) => b.st > 0).length; if ([0, 1, 2, 3, 4, 5].every((i) => P.best[i] && P.best[i].st)) Hub.unlock('ch1'); if (done >= LEVELS.length) Hub.unlock('all');
  Hub.saveScore(totalStars(), { mode: 'stars' });
  if (Hub.race && Hub.race.on && !freeMode) Hub.gameOver({ won: st > 0, record: false, score: +m.toFixed(3), format: (v) => Math.round(v * 100) + '%', delay: 900 }); // [w25] Đua online: chấm điểm độ giống hình mẫu
}
function saveFree() { P.free.unshift({ tree: serialize(tree), pot: P.pot }); P.free = P.free.slice(0, 6); P.$save(); snd.good(); Hub.toast(T('Đã đặt cây vào vườn trưng bày', 'Placed in your display garden')); Hub.unlock('free'); }

// ---------- cắt & uốn ----------
function toD(x, y) { return { x: (x - view.ox) / view.k, y: (y - view.oy) / view.k }; }
function cutAlong(a, b) {
  const before = layout(tree), r = slash(tree, a.x, a.y, b.x, b.y); if (!r.cut) return;
  for (const id of r.ids) { const stack = [id], segs = []; const all = JSON.parse(JSON.stringify(tree.nodes)); // nút đã chết: tìm cây con theo p
    const sub = new Set([id]); let grew = true; while (grew) { grew = false; for (const n of tree.nodes) if (!sub.has(n.id) && sub.has(n.p) && before[n.id]) { sub.add(n.id); grew = true; } }
    for (const q of sub) if (before[q]) segs.push(before[q]); void stack; void all;
    const cx = before[id].x0, cy = before[id].y0; debris.push({ segs, cx, cy, vx: (Math.random() - 0.5) * 60, vy: -40, rot: 0, vr: (Math.random() - 0.5) * 3, t: 0, kind: tree.kind }); }
  P.cuts += r.cut; if (P.cuts >= 200) Hub.unlock('cut200'); snd.noise(0.07, { vol: 0.16, freq: 5200, ftype: 'highpass' }); snd.tone(1800, 0.05, { type: 'square', vol: 0.04 }); Hub.vibrate && Hub.vibrate(8);
  const V = view; fx.burst(V.ox + b.x * V.k, V.oy + b.y * V.k, KINDS[tree.kind].leaf, 8, 120, { shape: 'petal', g: 200, life: 0.9 });
}
function pickBend(p) { const pos = layout(tree); let best = null, bd = 34; for (const n of tree.nodes) { if (!n.alive || n.d < 1 || n.id < 2) continue; const q = pos[n.id], d = Math.hypot(q.x1 - p.x, q.y1 - p.y); if (d < bd) { bd = d; best = n; } } return best; }
function doBend(n, p) { const pos = layout(tree), q = pos[n.id], pa = absAng(tree, n) - n.a, want = Math.atan2(p.y - q.y0, p.x - q.x0); let a = want - pa; while (a - n.a0 > Math.PI) a -= Math.PI * 2; while (a - n.a0 < -Math.PI) a += Math.PI * 2; n.a = clamp(a, n.a0 - 1.0, n.a0 + 1.0); n.wired = true; }

// ---------- vẽ ----------
function bg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e8efe0'); g.addColorStop(1, '#cfdcc4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(W * (0.1 + i * 0.22), H * 0.18 + (i % 2) * 30, 60 + i * 8, 0, 7); ctx.fill(); }
  // giấy dó kẻ mảnh
  ctx.strokeStyle = 'rgba(80,100,70,.06)'; ctx.lineWidth = 1; for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
}
function pot(ctx, c) {
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(BX, BY + 34, 120, 10, 0, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(40, 0, 260, 0); g.addColorStop(0, shade(c, -0.2)); g.addColorStop(0.45, shade(c, 0.15)); g.addColorStop(1, shade(c, -0.25)); ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(45, BY - 2); ctx.lineTo(255, BY - 2); ctx.lineTo(240, BY + 28); ctx.lineTo(60, BY + 28); ctx.closePath(); ctx.fill(); ctx.fillStyle = shade(c, 0.25); rr(ctx, 38, BY - 8, 224, 10, 4); ctx.fill();
  ctx.fillStyle = shade(c, -0.35); ctx.fillRect(70, BY + 28, 18, 6); ctx.fillRect(212, BY + 28, 18, 6);
  ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.ellipse(BX, BY - 6, 100, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6aa04a'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(70 + i * 20, BY - 7, 5, Math.PI, 0); ctx.fill(); }
}
function drawTree(ctx, t, k, grown = 1) {
  const K = KINDS[t.kind], pos = layout(t), now = S.t;
  const gl = (id) => (born[id] ? easeOut((now - born[id]) / 0.8) : 1) * grown;
  // nếu cây đang lớn: co đoạn mới
  if (Object.keys(born).length) for (const n of t.nodes) if (n.alive && born[n.id] && now - born[n.id] < 0.8) { const q = pos[n.id], g = gl(n.id); q.x1 = q.x0 + (q.x1 - q.x0) * g; q.y1 = q.y0 + (q.y1 - q.y0) * g; q.w *= g; }
  // cành
  ctx.lineCap = 'round';
  for (const n of t.nodes) { if (!n.alive) continue; const q = pos[n.id]; ctx.strokeStyle = K.bark; ctx.lineWidth = q.w; ctx.beginPath(); ctx.moveTo(q.x0, q.y0); ctx.lineTo(q.x1, q.y1); ctx.stroke(); }
  for (const n of t.nodes) { if (!n.alive || pos[n.id].w < 4) continue; const q = pos[n.id]; ctx.strokeStyle = 'rgba(255,240,220,.18)'; ctx.lineWidth = q.w * 0.3; ctx.beginPath(); ctx.moveTo(q.x0 - q.w * 0.2, q.y0); ctx.lineTo(q.x1 - q.w * 0.2, q.y1); ctx.stroke(); }
  for (const n of t.nodes) if (n.alive && n.wired) { const q = pos[n.id]; ctx.strokeStyle = '#c8783a'; ctx.lineWidth = 1.4; const L = Math.hypot(q.x1 - q.x0, q.y1 - q.y0), nx = (q.x1 - q.x0) / L, ny = (q.y1 - q.y0) / L; ctx.beginPath(); for (let s = 0; s < L; s += 5) { const w = q.w * 0.6 + 1, o = (s / 5) % 2 ? w : -w; ctx.lineTo(q.x0 + nx * s - ny * o, q.y0 + ny * s + nx * o); } ctx.stroke(); }
  // lá
  const fol = foliage(t, pos);
  for (const pass of [0, 1]) for (const f of fol) { const r = rng(f.id * 13 + 1), g = gl(f.id); if (g <= 0.05) continue; const R = f.r * g;
    for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = r() * R * 0.6, x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d * 0.8, rr2 = R * (0.35 + r() * 0.3), col = K.leaf[i % 4];
      if (pass === 0) { ctx.fillStyle = 'rgba(20,40,20,.18)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, rr2, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rr2, 0, 7); ctx.fill(); if (K.id === 'cherry' && i === 0) { ctx.fillStyle = '#ff6f9a'; ctx.beginPath(); ctx.arc(x, y, rr2 * 0.3, 0, 7); ctx.fill(); } if (K.id === 'pine' && i < 3) { ctx.strokeStyle = '#1a4a2a'; ctx.lineWidth = 1; for (let s = 0; s < 5; s++) { const aa = s * 1.25 + i; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(aa) * rr2 * 1.2, y + Math.sin(aa) * rr2 * 1.2); ctx.stroke(); } } }
    } }
}
function shapeOutline(ctx, si, alpha = 1) {
  const Sh = SHAPES[si]; ctx.save(); ctx.globalAlpha = alpha; ctx.beginPath();
  if (Sh.e) for (const e of Sh.e) { ctx.moveTo(e.cx + Math.cos(e.a) * e.rx, e.cy + Math.sin(e.a) * e.rx); ctx.ellipse(e.cx, e.cy, e.rx, e.ry, e.a, 0, Math.PI * 2); }
  if (Sh.tri) { const [a, b, c] = Sh.tri; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); }
  ctx.save(); if (Sh.cut) { ctx.beginPath(); ctx.rect(0, 0, TW, Sh.cut); ctx.clip(); ctx.beginPath(); if (Sh.e) for (const e of Sh.e) { ctx.moveTo(e.cx + Math.cos(e.a) * e.rx, e.cy + Math.sin(e.a) * e.rx); ctx.ellipse(e.cx, e.cy, e.rx, e.ry, e.a, 0, Math.PI * 2); } }
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill('nonzero'); ctx.setLineDash([7, 6]); ctx.strokeStyle = 'rgba(60,90,60,.65)'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); ctx.restore();
}
function layoutView() {
  const W = S.W, H = S.H, sa = Hub.safe, land = W > H * 1.05, top = 56 + sa.t, bot = land ? 12 + sa.b : 150 + sa.b, side = land ? Math.min(280, W * 0.3) : 0;
  const aw = W - sa.l - sa.r - side - 16, ah = H - top - bot, k = Math.min(aw / TW, ah / (TH + 40)); return { land, k, ox: sa.l + 8 + (aw - TW * k) / 2, oy: top + (ah - (TH + 40) * k) / 2, side, top };
}
function playScreen(ctx, W, H) {
  bg(ctx, W, H); const V = (view = layoutView()), sa = Hub.safe, L = freeMode ? null : LEVELS[li];
  ctx.save(); ctx.translate(V.ox, V.oy); ctx.scale(V.k, V.k);
  if (L) shapeOutline(ctx, L.shape); pot(ctx, POTS[P.pot].c); drawTree(ctx, tree, V.k);
  for (const d of debris) { ctx.save(); ctx.globalAlpha = clamp(1.4 - d.t, 0, 1); ctx.translate(d.cx + d.vx * d.t, d.cy + d.vy * d.t + 260 * d.t * d.t); ctx.rotate(d.rot); ctx.translate(-d.cx, -d.cy); ctx.lineCap = 'round'; for (const q of d.segs) { ctx.strokeStyle = KINDS[d.kind].bark; ctx.lineWidth = q.w; ctx.beginPath(); ctx.moveTo(q.x0, q.y0); ctx.lineTo(q.x1, q.y1); ctx.stroke(); ctx.fillStyle = KINDS[d.kind].leaf[0]; ctx.beginPath(); ctx.arc(q.x1, q.y1, 6, 0, 7); ctx.fill(); } ctx.restore(); }
  if (bend) { const q = layout(tree)[bend.id]; if (q) { ctx.strokeStyle = '#c8783a'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(q.x1, q.y1, 12, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
  ctx.restore();
  // vệt kéo cắt
  if (path && tool === 'cut' && path.length > 1) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); path.forEach((p, i) => (i ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy))); ctx.stroke(); ctx.strokeStyle = 'rgba(200,60,60,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); }
  // HUD
  ctx.fillStyle = 'rgba(40,70,40,.85)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#2a4a2a', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, freeMode ? T('Trồng tự do · ', 'Free grow · ') + nm(KINDS[tree.kind]) : '#' + (li + 1) + ' ' + nm(KINDS[L.kind]) + ' · ' + nm(SHAPES[L.shape]), 62 + sa.l, 18 + sa.t, 14, '#fff', 'left', 900, W - 140);
  txt(ctx, freeMode ? T('Mùa ', 'Season ') + (tree.season - 2) : (left > 0 ? T('Còn ', '') + left + T(' mùa', ' seasons left') : T('Tỉa lần cuối rồi hoàn thành', 'Final trim, then finish')), 62 + sa.l, 37 + sa.t, 12, '#d0f0c0', 'left', 700, W - 140);
  if (!freeMode) matchBar(ctx, W, V);
  controls(ctx, W, H, V);
  if (res) resultPanel(ctx, W, H);
}
function matchBar(ctx, W, V) {
  const m = match(tree, LEVELS[li].shape), g = goals(par), sa = Hub.safe, bw = Math.min(150, W * 0.3), x = W - bw - 14 - sa.r, y = 30 + sa.t;
  txt(ctx, T('Khớp dáng ', 'Match ') + Math.round(m * 100) + '%', x + bw, 16 + sa.t, 13, '#fff', 'right', 900);
  rr(ctx, x, y, bw, 10, 5); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill(); rr(ctx, x, y, bw * clamp(m, 0, 1), 10, 5); ctx.fillStyle = m >= g[2] ? '#ffd166' : m >= g[0] ? '#9be3b0' : '#ffb3a0'; ctx.fill();
  g.forEach((v, i) => { star(ctx, x + bw * v, y + 5, 5.5, m >= v ? '#ffd166' : 'rgba(255,255,255,.55)'); void i; });
}
function controls(ctx, W, H, V) {
  const sa = Hub.safe, land = V.land; const bx = land ? W - V.side - sa.r + 4 : sa.l + 10, by = land ? V.top + 10 : H - 140 - sa.b, bw = land ? V.side - 18 : W - sa.l - sa.r - 20;
  const half = (bw - 8) / 2, h = 54;
  if (S.button('tcut', bx, by, half, h, pill(T('Kéo cắt', 'Shears'), { color: tool === 'cut' ? '#c0503a' : '#9aa890', sel: tool === 'cut', size: 14 }))) tool = 'cut';
  if (S.button('tbend', bx + half + 8, by, half, h, pill(T('Uốn cành', 'Wire'), { color: tool === 'bend' ? '#c8783a' : '#9aa890', sel: tool === 'bend', size: 14 }))) tool = 'bend';
  const y2 = by + h + 10;
  if (S.button('undo', bx, y2, half * 0.7, h, pill('', { color: '#6a8a6a', icon: IC.undo }), { disabled: !undo.length })) doUndo();
  const nx = bx + half * 0.7 + 8, nw = bw - half * 0.7 - 8;
  if (freeMode) { const sw = (nw - 8) / 2; if (S.button('grow', nx, y2, sw, h, pill(T('Qua mùa', 'Next season'), { color: '#3a8a4a', size: 13 }))) season(); if (S.button('save', nx + sw + 8, y2, sw, h, pill(T('Trưng bày', 'Display'), { color: '#c98a00', size: 13 }))) saveFree(); }
  else if (left > 0) { if (S.button('grow', nx, y2, nw, h, pill(T('Qua mùa', 'Next season') + ' (' + left + ')', { color: '#3a8a4a', size: 15, icon: IC.play }))) season(); }
  else if (S.button('grow', nx, y2, nw, h, pill(T('Hoàn thành', 'Finish'), { color: '#c98a00', size: 15, icon: IC.check }))) finish();
  if (land) wrap(ctx, tool === 'cut' ? T('Vạch qua cành để cắt. Cắt đầu cành sẽ làm cây đâm chồi lại dày hơn ở đó.', 'Swipe across branches to cut. Cutting a tip makes it bud again, denser.') : T('Kéo đầu cành để uốn theo hướng mong muốn.', 'Drag a branch tip to bend it where you want.'), bx + bw / 2, y2 + h + 26, 12, '#3a5a3a', bw - 8);
}
function resultPanel(ctx, W, H) {
  ctx.fillStyle = 'rgba(20,40,20,.4)'; ctx.fillRect(0, 0, W, H);
  S.fit(340, 280, (c, w, h) => {
    rr(c, 0, 0, w, h, 26); c.fillStyle = '#f8fbf2'; c.fill(); c.strokeStyle = '#9bc88a'; c.lineWidth = 3; c.stroke();
    txt(c, res.st ? T('Cây đẹp quá!', 'A beautiful tree!') : T('Chưa giống dáng lắm…', 'Not quite the shape…'), w / 2, 36, 21, '#2a5a2a', 'center', 900);
    const at = S.t - res.t0; for (let k = 0; k < 3; k++) star(c, w / 2 - 54 + k * 54, 88, 22 * (k < res.st ? Math.max(0.05, easeBack(clamp(at * 2 - k * 0.35, 0, 1))) : 1), k < res.st ? '#ffc21a' : 'rgba(42,90,42,.15)');
    txt(c, T('Khớp dáng ', 'Shape match ') + Math.round(res.m * 100) + '%', w / 2, 130, 16, '#3a6a3a', 'center', 800); const g = goals(par); txt(c, '★ ' + Math.round(g[0] * 100) + '% · ★★ ' + Math.round(g[1] * 100) + '% · ★★★ ' + Math.round(g[2] * 100) + '%', w / 2, 156, 12, '#6a8a6a', 'center', 700);
    const bw = (w - 44) / 2;
    if (S.button('rAgain', 16, h - 66, bw, 48, pill(T('Trồng lại', 'Replant'), { color: '#6a8a6a', icon: IC.redo, size: 14 }))) startLevel(li);
    const nx = li + 1 < LEVELS.length && res.st;
    if (S.button('rNext', 28 + bw, h - 66, bw, 48, pill(nx ? T('Cây tiếp', 'Next tree') : T('Danh sách', 'Levels'), { color: '#3a8a4a', icon: IC.play, size: 14 }))) { if (nx) startLevel(li + 1); else { scene = 'levels'; res = null; } }
  });
}
// ---------- danh sách, vườn, tiêu đề ----------
const thumbCache = {};
function thumb(key, t, si, w, h) {
  const ck = key + ':' + w + 'x' + h + ':' + S.dpr; if (thumbCache[ck]) return thumbCache[ck];
  const cv = document.createElement('canvas'); cv.width = Math.round(w * S.dpr); cv.height = Math.round(h * S.dpr); const c = cv.getContext('2d'); c.scale(S.dpr, S.dpr); const k = Math.min(w / TW, h / (TH + 40)); c.translate((w - TW * k) / 2, (h - (TH + 40) * k) / 2); c.scale(k, k);
  if (si !== undefined && si !== null) shapeOutline(c, si, 0.9); pot(c, POTS[t && t.pot !== undefined ? t.pot : 0].c); if (t) { const saveBorn = born; born = {}; drawTree(c, t.tree || t, k); born = saveBorn; }
  return (thumbCache[ck] = cv);
}
function levelsScreen(ctx, W, H) {
  bg(ctx, W, H); const sa = Hub.safe; ctx.fillStyle = 'rgba(40,70,40,.85)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#2a4a2a', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, T('Chọn cây', 'Pick a tree') + ' · ★' + totalStars() + '/' + LEVELS.length * 3, 62 + sa.l, 26 + sa.t, 16, '#fff', 'left', 900);
  const land = W > H, cols = land ? 6 : 3, gw = Math.min(W - 20 - sa.l - sa.r, land ? 1000 : 520), cw = gw / cols, top = 60 + sa.t, chh = Math.min(cw * 1.25, (H - top - sa.b - 8) / Math.ceil(LEVELS.length / cols)), gx = W / 2 - gw / 2;
  LEVELS.forEach((L, i) => { const x = gx + (i % cols) * cw, y = top + Math.floor(i / cols) * chh, b = P.best[i], open = i === 0 || (P.best[i - 1] && P.best[i - 1].st) || b;
    if (S.button('l' + i, x + 4, y + 4, cw - 8, chh - 8, (c, X, Y, w, h, s) => { c.globalAlpha = open ? 1 : 0.45; rr(c, X, Y, w, h, 14); c.fillStyle = s.hot ? '#fff' : 'rgba(255,255,255,.75)'; c.fill();
      const th = thumb(b ? 'b' + i + ':' + b.m : 's' + i, b ? deserialize(b.tree) : null, L.shape, w - 10, h - 34); c.drawImage(th, X + 5, Y + 4, w - 10, h - 34);
      txt(c, (i + 1) + '. ' + nm(SHAPES[L.shape]), X + w / 2, Y + h - 24, 11, '#2a4a2a', 'center', 900, w - 8); for (let k = 0; k < 3; k++) star(c, X + w / 2 - 13 + k * 13, Y + h - 10, 5, b && k < b.st ? '#ffc21a' : 'rgba(42,74,42,.15)'); if (!open) IC.lock(c, X + w / 2, Y + h * 0.4, 12, '#2a4a2a'); c.globalAlpha = 1; })) { if (open) startLevel(i); else snd.bad(); } });
}
function gardenScreen(ctx, W, H) {
  bg(ctx, W, H); const sa = Hub.safe; ctx.fillStyle = 'rgba(40,70,40,.85)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#2a4a2a', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, T('Vườn trưng bày', 'Display garden'), 62 + sa.l, 26 + sa.t, 16, '#fff', 'left', 900);
  const items = []; P.free.forEach((f, i) => items.push({ key: 'f' + i + JSON.stringify(f.tree.n.length) + f.pot, t: { tree: deserialize(f.tree), pot: f.pot }, label: T('Tự do', 'Free') + ' · ' + nm(KINDS[f.tree.k]) })); Object.keys(P.best).sort((a, b) => a - b).forEach((i) => { const b = P.best[i]; items.push({ key: 'b' + i + ':' + b.m, t: deserialize(b.tree), label: '#' + (+i + 1) + ' · ' + Math.round(b.m * 100) + '%' }); });
  // chậu
  txt(ctx, T('Chậu:', 'Pot:'), sa.l + 16, 74 + sa.t, 13, '#2a4a2a', 'left', 900); POTS.forEach((p, i) => { const open = totalStars() >= p.need; if (S.button('pot' + i, sa.l + 60 + i * 52, 54 + sa.t, 44, 44, (c, X, Y, w, h) => { rr(c, X, Y, w, h, 12); c.fillStyle = P.pot === i ? '#fff' : 'rgba(255,255,255,.6)'; c.fill(); c.fillStyle = open ? p.c : '#bbb'; rr(c, X + 8, Y + 16, w - 16, 16, 4); c.fill(); if (!open) txt(c, '★' + p.need, X + w / 2, Y + 10, 9, '#555', 'center', 900); })) { if (open) { P.pot = i; P.$save(); } else { snd.bad(); Hub.toast(T('Cần ' + p.need + ' sao', 'Need ' + p.need + ' stars')); } } });
  if (!items.length) { txt(ctx, T('Hoàn thành một cây hoặc trưng bày cây tự do để thấy chúng ở đây.', 'Finish a tree or display a free-grown one to see it here.'), W / 2, H / 2, 14, '#3a5a3a', 'center', 700, W - 40); return; }
  const land = W > H, cols = land ? 5 : 3, gw = Math.min(W - 20, 1000), cw = gw / cols, top = 108 + sa.t, chh = cw * 1.2, gx = W / 2 - gw / 2;
  items.slice(0, cols * Math.max(1, Math.floor((H - top) / chh))).forEach((it, n) => { const x = gx + (n % cols) * cw, y = top + Math.floor(n / cols) * chh; rr(ctx, x + 4, y + 4, cw - 8, chh - 8, 14); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(); ctx.drawImage(thumb(it.key, it.t, null, cw - 14, chh - 34), x + 7, y + 6, cw - 14, chh - 34); txt(ctx, it.label, x + cw / 2, y + chh - 18, 11, '#2a4a2a', 'center', 800, cw - 12); });
}
let demo = null;
function titleScreen(ctx, W, H) {
  bg(ctx, W, H); const sa = Hub.safe, land = W > H * 1.1;
  if (!demo) { demo = newTree(0, 4242); for (let i = 0; i < 7; i++) grow(demo); }
  const k = land ? Math.min(H * 0.8 / (TH + 40), W * 0.45 / TW) : Math.min(W * 0.85 / TW, H * 0.48 / (TH + 40)), cx = land ? W * 0.3 : W / 2, top = land ? H * 0.1 : 96 + sa.t;
  ctx.save(); ctx.translate(cx - TW * k / 2, top); ctx.scale(k, k); ctx.translate(BX, BY); ctx.rotate(Math.sin(S.t * 0.8) * 0.01); ctx.translate(-BX, -BY); const keep = born; born = {}; pot(ctx, POTS[P.pot].c); drawTree(ctx, demo, k); born = keep; ctx.restore();
  if (Math.random() < 0.04) fx.burst(cx + (Math.random() - 0.5) * TW * k, top + 120 * k, KINDS[0].leaf, 1, 30, { shape: 'petal', g: 40, life: 3 });
  const tx = land ? W * 0.72 : W / 2; ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 12; txt(ctx, T('Vườn Bonsai', 'Bonsai Garden'), tx, (land ? H * 0.2 : 46) + sa.t, Math.min(42, (land ? W * 0.4 : W) * 0.1), '#2a5a2a', 'center', 900); ctx.restore();
  txt(ctx, T('Chăm từng mùa – tỉa từng cành – tạo dáng', 'Season by season, branch by branch'), tx, (land ? H * 0.2 + 34 : 78) + sa.t, 13, '#4a6a4a', 'center', 700, W - 30);
  const bw = Math.min(280, (land ? W * 0.4 : W) - 48), bx = tx - bw / 2; let y = land ? H * 0.36 : H * 0.66;
  if (S.button('play', bx, y, bw, 56, pill(T('Tạo dáng cây', 'Shape trees') + ' · ★' + totalStars(), { color: '#3a8a4a', size: 17, icon: IC.play }))) scene = 'levels';
  y += 64; const hw = (bw - 8) / 2; if (S.button('free', bx, y, hw, 50, pill(T('Trồng tự do', 'Free grow'), { color: '#c98a00', size: 14 }))) { const done = Object.values(P.best).filter((b) => b.st).length; const ks = KINDS.map((K, i) => i).filter((i) => i <= Math.floor(done / 3)); startFree(ks[Math.floor(Math.random() * ks.length)]); }
  if (S.button('garden', bx + hw + 8, y, hw, 50, pill(T('Vườn', 'Garden'), { color: '#6a8a6a', size: 14, icon: IC.book }))) scene = 'garden';
}
function back() { res = null; path = null; bend = null; if (scene === 'play') scene = freeMode ? 'title' : 'levels'; else scene = 'title'; }

// ---------- nhập liệu ----------
S = app({
  update(dt) { fx.update(dt); for (const d of debris) { d.t += dt; d.rot += d.vr * dt; } debris = debris.filter((d) => d.t < 1.4); for (const id in born) if (S.t - born[id] > 1) delete born[id]; },
  render(ctx, W, H) { if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'levels') levelsScreen(ctx, W, H); else if (scene === 'garden') gardenScreen(ctx, W, H); else if (scene === 'play' && tree) playScreen(ctx, W, H); fx.draw(ctx); },
  down(x, y) { if (scene !== 'play' || res || !view) return; const p = toD(x, y); snapshot(); if (tool === 'cut') path = [{ x: p.x, y: p.y, sx: x, sy: y }]; else { bend = pickBend(p); if (!bend) { undo.pop(); snd.bad(); } else { snd.tone(300, 0.08, { type: 'triangle', vol: 0.08 }); Hub.unlock('wire'); } } },
  move(x, y, held) { if (!held || scene !== 'play' || res) return; const p = toD(x, y); if (tool === 'cut' && path) { const last = path[path.length - 1]; cutAlong(last, p); path.push({ x: p.x, y: p.y, sx: x, sy: y }); if (path.length > 14) path.shift(); } else if (bend) doBend(bend, p); },
  up() { if (path && tool === 'cut' && undo.length && JSON.stringify(tree.nodes) === undo[undo.length - 1]) undo.pop(); path = null; bend = null; },
  key(code) {
    if (code === 'Escape') { back(); return; } if (scene === 'title' && code === 'Enter') S.press('play');
    if (scene !== 'play') return; if (res) { if (code === 'Enter') S.press('rNext'); return; }
    if (code === 'Space' || code === 'Enter') S.press('grow'); if (code === 'KeyZ') doUndo(); if (code === 'KeyC') tool = 'cut'; if (code === 'KeyB') tool = 'bend';
  }
});
Hub.onBack(() => { if (scene !== 'title') { back(); return true; } });
Hub.on('restart', () => { if (scene === 'play') { if (freeMode) startFree(freeKind); else startLevel(li); } });
if (Hub.race) Hub.race.adapt({ levels: { count: () => LEVELS.length, cur: () => li, label: (i) => T('Màn ', 'Level ') + (i + 1) }, load: (c) => startLevel(Math.max(0, Math.min(LEVELS.length - 1, c.lv | 0))), fmt: (v) => Math.round(v * 100) + '%', dur: 300 });
window.__t = { get scene() { return scene; }, get tree() { return tree; }, get res() { return res; }, P, startLevel, startFree, season, finish, setScene: (s) => (scene = s), cut: (ax, ay, bx, by) => cutAlong({ x: ax, y: ay }, { x: bx, y: by }), match: () => match(tree, LEVELS[li].shape), autoPrune: () => { const L = LEVELS[li]; const pos = layout(tree); for (const f of foliage(tree, pos)) if (tree.nodes[f.id].alive && !inShape(SHAPES[L.shape], f.x, f.y) && tree.nodes[f.id].d > 3) cutNode(tree, f.id); } };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
