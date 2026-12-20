// Mô phỏng "cát rơi" theo ô lưới cho Hộp Cát Diệu Kỳ (thuần logic, chạy được trong Node để test).
export const E = { EMPTY: 0, SAND: 1, WATER: 2, STONE: 3, WOOD: 4, FIRE: 5, SMOKE: 6, STEAM: 7, LAVA: 8, ICE: 9, PLANT: 10, SEED: 11, OIL: 12, ACID: 13, POWDER: 14, GLASS: 15, FLOWER: 16, CLOUD: 17, SNOW: 18, ASH: 19, SPROUT: 20 };
const { EMPTY, SAND, WATER, STONE, WOOD, FIRE, SMOKE, STEAM, LAVA, ICE, PLANT, SEED, OIL, ACID, POWDER, GLASS, FLOWER, CLOUD, SNOW, ASH, SPROUT } = E;
// loại: 0 trống, 1 rắn tĩnh, 2 bột, 3 lỏng, 4 khí, 5 lửa
export const KIND = []; export const DENS = [];
function k(id, kind, dens) { KIND[id] = kind; DENS[id] = dens; }
k(EMPTY, 0, 0); k(SAND, 2, 5); k(WATER, 3, 3); k(STONE, 1, 9); k(WOOD, 1, 9); k(FIRE, 5, 0); k(SMOKE, 4, 0); k(STEAM, 4, 0); k(LAVA, 3, 4); k(ICE, 1, 9); k(PLANT, 1, 9); k(SEED, 2, 5);
k(OIL, 3, 2); k(ACID, 3, 3); k(POWDER, 2, 5); k(GLASS, 1, 9); k(FLOWER, 1, 9); k(CLOUD, 1, 9); k(SNOW, 2, 4); k(ASH, 2, 4); k(SPROUT, 1, 9);
export const FLAM = new Float32Array(32); FLAM[WOOD] = 0.035; FLAM[PLANT] = 0.06; FLAM[OIL] = 0.35; FLAM[SEED] = 0.08; FLAM[FLOWER] = 0.07; FLAM[POWDER] = 1; FLAM[SPROUT] = 0.06;
// phản ứng (để mở Sổ khám phá)
export const REACT = ['steam', 'stone', 'glass', 'burn', 'grow', 'bloom', 'oilfire', 'acid', 'boom', 'melt', 'freeze', 'rain', 'condense', 'snowmelt', 'ash', 'lavaice'];

export function makeWorld(w, h, seed = 1) {
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const W = { w, h, n: w * h, t: new Uint8Array(w * h), life: new Uint8Array(w * h), shade: new Uint8Array(w * h), stamp: new Uint8Array(w * h), frame: 1, rnd, count: new Int32Array(32), found: new Set(), boomQ: [] };
  for (let i = 0; i < W.n; i++) W.shade[i] = (rnd() * 255) | 0;
  return W;
}
export function set(W, x, y, t, life) { if (x < 0 || y < 0 || x >= W.w || y >= W.h) return; const i = y * W.w + x; W.t[i] = t; W.life[i] = life ?? defLife(W, t); W.stamp[i] = W.frame; if (t === FLOWER && life == null) W.life[i] = (W.rnd() * 6) | 0; }
export function get(W, x, y) { if (x < 0 || y < 0 || x >= W.w || y >= W.h) return STONE; return W.t[y * W.w + x]; }
function defLife(W, t) { const r = W.rnd(); if (t === FIRE) return 20 + ((r * 30) | 0); if (t === SMOKE) return 40 + ((r * 50) | 0); if (t === STEAM) return 60 + ((r * 80) | 0); if (t === SPROUT) return 10 + ((r * 18) | 0); return 0; }
function swap(W, a, b) { const t = W.t[a], l = W.life[a]; W.t[a] = W.t[b]; W.life[a] = W.life[b]; W.t[b] = t; W.life[b] = l; W.stamp[a] = W.frame; W.stamp[b] = W.frame; }
function found(W, r) { W.found.add(r); }

// có thể "chìm" xuống ô b không (b trống, khí, hoặc chất lỏng nhẹ hơn)
function canSink(W, t, b) { const u = W.t[b]; if (u === EMPTY) return true; if (u === LAVA && KIND[t] === 2) return false; const ku = KIND[u]; if (ku === 4) return true; if (ku === 5) return KIND[t] !== 4 && W.shade[b] !== 200; if (ku === 3 && KIND[t] !== 4) return DENS[u] < DENS[t]; return false; }

export function step(W) {
  const w = W.w, h = W.h, T = W.t, rnd = W.rnd; W.frame = (W.frame % 250) + 1; const F = W.frame; const cnt = W.count; cnt.fill(0);
  const dirL = F & 1;
  for (let y = h - 1; y >= 0; y--) {
    for (let xx = 0; xx < w; xx++) {
      const x = dirL ? xx : w - 1 - xx, i = y * w + x, t = T[i];
      if (t === EMPTY) continue;
      cnt[t]++;
      if (W.stamp[i] === F) continue;
      const kd = KIND[t];
      if (kd === 1) { if (t === STONE || t === GLASS || t === WOOD) continue; statics(W, x, y, i, t); continue; }
      if (kd === 2) { powder(W, x, y, i, t); continue; }
      if (kd === 3) { liquid(W, x, y, i, t); continue; }
      if (kd === 4) { gas(W, x, y, i, t); continue; }
      if (kd === 5) { fire(W, x, y, i); continue; }
    }
  }
  if (W.boomQ.length) { const q = W.boomQ; W.boomQ = []; for (const [x, y] of q) explode(W, x, y); }
}
function nb(W, x, y, fn) { // 4 ô kề
  if (y > 0) fn((y - 1) * W.w + x); if (y < W.h - 1) fn((y + 1) * W.w + x); if (x > 0) fn(y * W.w + x - 1); if (x < W.w - 1) fn(y * W.w + x + 1);
}
function ignite(W, j, boost = 1) {
  const u = W.t[j]; if (!FLAM[u]) return false;
  if (W.rnd() > FLAM[u] * boost) return false;
  if (u === POWDER) { W.boomQ.push([j % W.w, (j / W.w) | 0]); W.t[j] = FIRE; W.life[j] = 10; return true; }
  if (u === OIL) found(W, 'oilfire'); else found(W, 'burn');
  W.t[j] = FIRE; W.life[j] = u === WOOD ? 70 + ((W.rnd() * 80) | 0) : u === OIL ? 30 + ((W.rnd() * 30) | 0) : 25 + ((W.rnd() * 25) | 0);
  W.shade[j] = u === WOOD ? 200 : W.shade[j]; W.stamp[j] = W.frame; return true;
}
function explode(W, cx, cy) {
  found(W, 'boom'); const R = 7;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d = dx * dx + dy * dy; if (d > R * R) continue; const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= W.w || y >= W.h) continue;
    const j = y * W.w + x, u = W.t[j];
    if (u === STONE && W.rnd() < 0.6) continue; if (u === GLASS && W.rnd() < 0.4) continue; if (u === CLOUD) continue;
    if (u === POWDER && (dx || dy)) { W.boomQ.push([x, y]); }
    if (u === WATER) { W.t[j] = STEAM; W.life[j] = 60; continue; }
    if (u === WOOD || u === PLANT) { if (d > R * R * 0.45 || W.rnd() < 0.5) { W.t[j] = FIRE; W.life[j] = 80 + ((W.rnd() * 80) | 0); W.shade[j] = 200; W.stamp[j] = W.frame; continue; } }
    W.t[j] = d < R * R * 0.45 ? FIRE : (W.rnd() < 0.5 ? SMOKE : EMPTY); W.life[j] = 10 + ((W.rnd() * 25) | 0); W.stamp[j] = W.frame;
  }
}
function statics(W, x, y, i, t) {
  const T = W.t, rnd = W.rnd;
  if (t === ICE) {
    nb(W, x, y, (j) => { const u = T[j]; if (u === WATER && rnd() < 0.006) { T[j] = ICE; W.stamp[j] = W.frame; found(W, 'freeze'); } else if ((u === FIRE || u === LAVA) && rnd() < 0.35) { T[i] = WATER; W.stamp[i] = W.frame; found(W, 'melt'); } });
  } else if (t === PLANT) {
    if (rnd() < 0.35) nb(W, x, y, (j) => { if (T[j] === WATER && rnd() < 0.05) { T[j] = PLANT; W.stamp[j] = W.frame; found(W, 'grow'); } });
  } else if (t === CLOUD) {
    if (y < W.h - 1 && T[i + W.w] === EMPTY && rnd() < 0.025) { T[i + W.w] = WATER; W.stamp[i + W.w] = W.frame; found(W, 'rain'); }
  } else if (t === SPROUT) {
    if (rnd() < 0.18) {
      const l = W.life[i];
      if (l > 0 && y > 0) { const a = i - W.w, ua = T[a]; if (ua === EMPTY || KIND[ua] === 4) { T[a] = SPROUT; W.life[a] = l - 1; W.stamp[a] = W.frame; W.shade[a] = W.shade[i]; T[i] = PLANT; W.shade[i] = 255; } else { T[i] = PLANT; W.shade[i] = 255; bloom(W, x, y); } }
      else { T[i] = PLANT; W.shade[i] = 255; bloom(W, x, y - 1); }
    }
  }
}
function bloom(W, cx, cy) {
  found(W, 'bloom'); const hue = (W.rnd() * 6) | 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (dx * dx + dy * dy > 5) continue; const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= W.w || y >= W.h) continue; const j = y * W.w + x; if (W.t[j] === EMPTY || KIND[W.t[j]] === 4) { W.t[j] = FLOWER; W.life[j] = dx === 0 && dy === 0 ? 9 : hue; W.stamp[j] = W.frame; } }
}
function powder(W, x, y, i, t) {
  const T = W.t, w = W.w, rnd = W.rnd;
  // phản ứng
  if (t === SNOW) { let melt = false; nb(W, x, y, (j) => { const u = T[j]; if (u === FIRE || u === LAVA) melt = true; else if (u === WATER && rnd() < 0.004) melt = true; }); if (melt && rnd() < 0.2) { T[i] = WATER; W.stamp[i] = W.frame; found(W, 'snowmelt'); return; } if (rnd() < 0.35) return; }
  if (t === SAND && rnd() < 0.05) { let hot = false; nb(W, x, y, (j) => { if (T[j] === LAVA) hot = true; }); if (hot && rnd() < 0.25) { T[i] = GLASS; W.stamp[i] = W.frame; found(W, 'glass'); return; } }
  if (t === SEED) {
    const below = y < W.h - 1 ? T[i + w] : STONE;
    if (below !== EMPTY && KIND[below] !== 3 && KIND[below] !== 4 && below !== SEED && rnd() < 0.05) {
      // cần nước trong bán kính 4
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= W.h) continue; const j = yy * w + xx; if (T[j] === WATER) { T[j] = EMPTY; T[i] = SPROUT; W.life[i] = 8 + ((rnd() * 16) | 0); W.shade[i] = (rnd() * 255) | 0; W.stamp[i] = W.frame; return; } }
    }
  }
  if (y >= W.h - 1) return;
  const b = i + w;
  if (canSink(W, t, b)) { swap(W, i, b); return; }
  const d = rnd() < 0.5 ? -1 : 1;
  for (const dd of [d, -d]) { const nx = x + dd; if (nx < 0 || nx >= w) continue; const bb = b + dd; if (canSink(W, t, bb) && (t !== ASH || rnd() < 0.7)) { swap(W, i, bb); return; } }
}
function liquid(W, x, y, i, t) {
  const T = W.t, w = W.w, h = W.h, rnd = W.rnd;
  if (t === LAVA) {
    let done = false;
    nb(W, x, y, (j) => { if (done) return; const u = T[j];
      if (u === WATER || u === SNOW) { if (rnd() < 0.3) { T[i] = STONE; found(W, 'stone'); } W.stamp[i] = W.frame; T[j] = STEAM; W.life[j] = 60 + ((rnd() * 60) | 0); W.stamp[j] = W.frame; found(W, 'steam'); done = true; }
      else if (u === ICE) { if (rnd() < 0.15) T[i] = STONE; T[j] = WATER; W.stamp[i] = W.stamp[j] = W.frame; found(W, 'lavaice'); done = true; }
      else if (FLAM[u]) ignite(W, j); });
    if (done) return;
    if (y > 0 && T[i - w] === EMPTY && rnd() < 0.006) { T[i - w] = FIRE; W.life[i - w] = 8 + ((rnd() * 10) | 0); W.stamp[i - w] = W.frame; }
    if (rnd() < 0.55) return; // chảy chậm
  } else if (t === ACID) {
    let used = false;
    nb(W, x, y, (j) => { if (used) return; const u = T[j]; if (u === EMPTY || u === ACID || u === GLASS || u === WATER || KIND[u] === 4 || u === FIRE || u === CLOUD) return; if (u === STONE && rnd() > 0.04) return; if (rnd() < 0.2) { T[j] = rnd() < 0.3 ? SMOKE : EMPTY; W.life[j] = 30; W.stamp[j] = W.frame; found(W, 'acid'); if (rnd() < 0.35) { T[i] = EMPTY; used = true; } } });
    if (used) return;
  } else if (t === WATER) {
    if (rnd() < 0.3) { let gone = false; nb(W, x, y, (j) => { if (gone) return; if (T[j] === FIRE) { T[j] = SMOKE; W.life[j] = 30; if (rnd() < 0.5) { T[i] = STEAM; W.life[i] = 60 + ((rnd() * 60) | 0); W.stamp[i] = W.frame; found(W, 'steam'); gone = true; } } }); if (gone) return; }
  }
  if (y < h - 1) { const b = i + w; if (canSink(W, t, b)) { swap(W, i, b); return; } const d = rnd() < 0.5 ? -1 : 1; for (const dd of [d, -d]) { const nx = x + dd; if (nx >= 0 && nx < w && canSink(W, t, b + dd)) { swap(W, i, b + dd); return; } } }
  // chảy ngang
  const spread = t === WATER || t === ACID ? 4 : t === OIL ? 3 : 1; const d = rnd() < 0.5 ? -1 : 1;
  for (const dd of [d, -d]) {
    let tx = x, moved = false;
    for (let s = 1; s <= spread; s++) { const nx = x + dd * s; if (nx < 0 || nx >= w) break; const j = y * w + nx, u = T[j]; if (u === EMPTY || KIND[u] === 4) { tx = nx; moved = true; if (y < h - 1 && T[j + w] === EMPTY) break; } else if (KIND[u] === 3 && DENS[u] < DENS[t]) { tx = nx; moved = true; break; } else break; }
    if (moved) { swap(W, i, y * w + tx); return; }
  }
}
function gas(W, x, y, i, t) {
  const T = W.t, w = W.w, rnd = W.rnd;
  let l = W.life[i]; if (l > 0) W.life[i] = --l;
  if (l === 0) { if (t === STEAM && rnd() < 0.35) { T[i] = WATER; found(W, 'condense'); } else T[i] = EMPTY; W.stamp[i] = W.frame; return; }
  if (y === 0) { if (t === STEAM && rnd() < 0.02) { T[i] = WATER; W.stamp[i] = W.frame; found(W, 'condense'); } return; }
  const r = rnd(); const dx = r < 0.33 ? -1 : r < 0.66 ? 1 : 0;
  const nx = Math.max(0, Math.min(w - 1, x + dx)), j = (y - 1) * w + nx;
  if (T[j] === EMPTY || (KIND[T[j]] === 3 && rnd() < 0.3)) { swap(W, i, j); return; }
  const k2 = y * w + Math.max(0, Math.min(w - 1, x + (rnd() < 0.5 ? -1 : 1))); if (T[k2] === EMPTY) swap(W, i, k2);
}
function fire(W, x, y, i) {
  const T = W.t, w = W.w, rnd = W.rnd;
  let l = W.life[i];
  const bst = W.shade[i] === 200 ? 1.5 : 4;
  nb(W, x, y, (j) => { const u = T[j]; if (FLAM[u]) ignite(W, j, bst); else if (u === WATER && rnd() < 0.4) { T[i] = SMOKE; W.life[i] = 25; T[j] = rnd() < 0.5 ? STEAM : WATER; W.life[j] = 70; found(W, 'steam'); l = 0; } });
  if (T[i] !== FIRE) return;
  for (let k = 2; k <= 3; k++) { const a = i - k * w; if (a >= 0 && T[a] === ICE && rnd() < 0.06) { T[a] = WATER; W.stamp[a] = W.frame; found(W, 'melt'); } }
  if (l <= 1) { const wood = W.shade[i] === 200; T[i] = wood && rnd() < 0.3 ? ASH : rnd() < 0.5 ? SMOKE : EMPTY; if (T[i] === ASH) found(W, 'ash'); W.life[i] = 40; W.stamp[i] = W.frame; return; }
  W.life[i] = l - 1;
  if (W.shade[i] === 200) return; // gỗ đang cháy đứng yên
  if (y > 0 && rnd() < 0.3) { const nx = Math.max(0, Math.min(w - 1, x + ((rnd() * 3) | 0) - 1)), j = (y - 1) * w + nx; if (T[j] === EMPTY) swap(W, i, j); }
}
// đếm số ô loại t trong hình chữ nhật
export function countIn(W, t, x0, y0, x1, y1) { let n = 0; for (let y = Math.max(0, y0); y < Math.min(W.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W.w, x1); x++) if (W.t[y * W.w + x] === t) n++; return n; }
export function total(W, t) { let n = 0; for (let i = 0; i < W.n; i++) if (W.t[i] === t) n++; return n; }
// nén / giải nén thế giới (lưu tác phẩm)
export function encode(W) { let out = '', cur = W.t[0], run = 0; for (let i = 0; i <= W.n; i++) { const v = i < W.n ? W.t[i] : -1; if (v === cur && run < 1295) run++; else { out += cur.toString(36) + run.toString(36).padStart(2, '0'); cur = v; run = 1; } } return W.w + 'x' + W.h + ':' + out; }
export function decode(str, seed) {
  const m = /^(\d+)x(\d+):(.*)$/.exec(str || ''); if (!m) return null; const W = makeWorld(+m[1], +m[2], seed); const s = m[3]; let p = 0;
  for (let i = 0; i + 2 < s.length && p < W.n; i += 3) { const t = parseInt(s[i], 36), n = parseInt(s.slice(i + 1, i + 3), 36); for (let k2 = 0; k2 < n && p < W.n; k2++) W.t[p++] = t; }
  return W;
}
