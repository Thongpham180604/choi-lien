// Ninja Bóng Đêm – sinh màn chơi từ các đoạn địa hình có tham số (luôn đi qua được).
// Ô lưới: 0 trống · 1 đất đá · 2 gai hướng lên · 3 gai hướng xuống · 4 gai hướng trái · 5 gai hướng phải · 6 khối vỡ · 7 bệ một chiều
export const TS = 20;
export const E = 0, SOLID = 1, SPK_U = 2, SPK_D = 3, SPK_L = 4, SPK_R = 5, CRUMBLE = 6, ONEWAY = 7;
export const WORLDS = 5, PER_WORLD = 10;

function mulberry(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// đoạn nào có ở thế giới nào (thế giới sau giữ lại cơ chế của thế giới trước)
const POOL = [
  ['gap', 'pillars', 'spikes', 'chimney'],
  ['crumble', 'spring'],
  ['saws', 'fire'],
  ['moving', 'dash'],
  ['lasers', 'drop']
];
const CHASE_OK = { gap: 1, pillars: 1, spikes: 1, crumble: 1, dash: 1, saws: 1, fire: 1, lasers: 1, moving: 0, chimney: 0, spring: 0, drop: 1 };

export function levelSeed(w, l) { return 7919 * (w + 1) + 104729 * (l + 1) + 13; }

// opts: { world 0..4, level 0..9, seed, diff 0..1, chase, len (số đoạn), endless }
export function generate(opts) {
  const r = mulberry(opts.seed || levelSeed(opts.world, opts.level));
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const world = opts.world, d = opts.diff;
  const cells = new Map(), ground = new Map(), ents = [];
  const key = (x, y) => x + ',' + y;
  const set = (x, y, v) => { cells.set(key(x, y), v); };
  const get = (x, y) => cells.get(key(x, y)) || 0;
  const c = { x: 0, y: 0 };
  let par = 0, checkpoints = 0, segN = 0;
  const floor = (x, y) => { ground.set(x, y); set(x, y, SOLID); };
  const coin = (x, y) => ents.push({ t: 'coin', x, y });
  const flat = (n, coins) => { for (let i = 0; i < n; i++) { floor(c.x, c.y); if (coins && i % 2 === 1 && i < n - 1) coin(c.x, c.y - 1); c.x++; } par += n * 0.14; };
  const pit = (x0, x1, bottom) => { for (let x = x0; x <= x1; x++) { ground.set(x, bottom); set(x, bottom, SOLID); set(x, bottom - 1, SPK_U); } };

  // bắt đầu: tường trái + nền
  ents.push({ t: 'start', x: 1, y: -1 });
  flat(opts.chase ? 10 : 6);

  const avail = [];
  for (let i = 0; i <= Math.min(world, 4); i++) avail.push(...POOL[i]);
  const len = opts.len || 6;
  const newest = POOL[Math.min(world, 4)];
  const tut = !opts.endless && world === 0 ? ['gap', 'gap', 'chimney', 'dash', 'pillars', 'spikes'] : null;
  let last = '';
  for (let s = 0; s < len; s++) {
    let kind;
    if (opts.level === 0 && !opts.endless && world === 0) kind = ['gap', 'spikes', 'chimney', 'gap', 'pillars'][s % 5];
    else if (opts.level === 1 && !opts.endless && world === 0) kind = ['gap', 'chimney', 'pillars', 'dash', 'spikes', 'gap'][s % 6];
    else {
      // ưu tiên cơ chế mới của thế giới; tránh lặp liền
      for (let k = 0; k < 8; k++) {
        kind = r() < 0.45 ? newest[Math.floor(r() * newest.length)] : avail[Math.floor(r() * avail.length)];
        if (kind === 'dash' && world < 3 && !(world === 0 && opts.level >= 1)) kind = 'gap';
        if (opts.chase && !CHASE_OK[kind]) continue;
        if (kind !== last) break;
      }
    }
    void tut;
    last = kind;
    if (s > 0 && s % 2 === 0) { ents.push({ t: 'check', x: c.x - 1, y: c.y - 1 }); checkpoints++; }
    segFn(kind)();
    flat(ri(2, 3) + (s % 2 === 0 ? 1 : 0), r() < 0.5);
    segN++;
  }
  // đích
  flat(3);
  ents.push({ t: 'goal', x: c.x + 1, y: c.y - 1 });
  flat(6);
  const endX = c.x;

  // ---------- các đoạn ----------
  function SEG_gap() {
    const n = ri(1, d > 0.5 ? 3 : 2);
    for (let i = 0; i < n; i++) {
      const g = ri(2, 3 + Math.round(d * 1.6));
      let dy = ri(-2, 2); if (g >= 4 && dy < -1) dy = -1;
      const bottom = Math.max(c.y, c.y + dy) + ri(3, 5);
      pit(c.x, c.x + g - 1, bottom);
      // đồng xu theo đường parabol
      for (let k = 1; k < g; k += 2) coin(c.x + k, Math.min(c.y, c.y + dy) - 2);
      c.x += g; c.y += dy; par += g * 0.16 + 0.15;
      flat(ri(2, 4 - Math.round(d)));
    }
  }
  function SEG_pillars() {
    const n = ri(3, 4 + Math.round(d * 2));
    const base = c.y;
    for (let i = 0; i < n; i++) {
      const g = ri(2, 3); const bottom = base + 5;
      pit(c.x, c.x + g - 1, bottom); c.x += g;
      c.y = Math.max(base - 3, Math.min(base + 1, c.y + ri(-2, 1)));
      const w = r() < 0.4 + d * 0.4 ? 1 : 2;
      for (let k = 0; k < w; k++) { floor(c.x, c.y); c.x++; }
      coin(c.x - 1, c.y - 1); par += 0.5;
    }
    pit(c.x, c.x + 1, base + 5); c.x += 2; c.y = Math.max(base - 2, c.y - ri(0, 1)); par += 0.3;
  }
  function SEG_spikes() {
    const n = ri(8, 12 + Math.round(d * 4)); const x0 = c.x; let safe = 3;
    const low = d > 0.3 && r() < 0.6;
    for (let i = 0; i < n; i++) {
      floor(c.x, c.y);
      if (safe <= 0 && i < n - 2 && r() < 0.55) {
        const w = ri(1, 1 + Math.round(d * 1.5)); for (let k = 0; k < w && i < n - 2; k++) { set(c.x, c.y - 1, SPK_U); if (k < w - 1) { c.x++; i++; floor(c.x, c.y); } }
        coin(c.x, c.y - 3); safe = ri(2, 3);
      } else safe--;
      c.x++;
    }
    if (low) for (let x = x0 + 2; x < c.x - 1; x++) { for (let y = c.y - 8; y <= c.y - 5; y++) set(x, y, SOLID); if (d > 0.55 && r() < 0.25 && get(x, c.y - 1) !== SPK_U) set(x, c.y - 4, SPK_D); }
    par += n * 0.17;
  }
  function SEG_chimney() {
    const h = ri(5, 6 + Math.round(d * 4)); const x0 = c.x, y = c.y;
    floor(x0, y); for (let yy = y - h - 3; yy <= y - 3; yy++) set(x0, yy, SOLID);
    for (let k = 1; k <= 3; k++) floor(x0 + k, y);
    for (let yy = y - h; yy <= y; yy++) set(x0 + 4, yy, SOLID); ground.set(x0 + 4, y - h);
    for (let yy = y - h + 1; yy <= y; yy++) for (let k = 5; k <= 6; k++) set(x0 + k, yy, SOLID);
    if (d > 0.45) for (let yy = y - h + 2; yy < y - 3; yy += 3) if (r() < 0.5) set(x0 + 1, yy, SPK_R);
    coin(x0 + 2, y - Math.floor(h / 2)); coin(x0 + 2, y - h + 1);
    c.x = x0 + 5; c.y = y - h; par += 1.2 + h * 0.18;
    ents.push({ t: 'sign', x: x0 + 2, y: y - 1, k: 'wall' });
  }
  function SEG_crumble() {
    const g = ri(5, 7 + Math.round(d * 3)); const bottom = c.y + ri(4, 5);
    pit(c.x, c.x + g - 1, bottom);
    for (let k = 0; k < g; k++) { if (d > 0.4 && k > 1 && k < g - 2 && r() < 0.18) { continue; } set(c.x + k, c.y, CRUMBLE); if (k % 2) coin(c.x + k, c.y - 1); }
    c.x += g; par += g * 0.16;
  }
  function SEG_spring() {
    const h = ri(5, 7 + Math.round(d * 2)); flat(2); ents.push({ t: 'spring', x: c.x, y: c.y - 1 }); flat(2);
    for (let yy = c.y - h; yy <= c.y; yy++) set(c.x, yy, SOLID); ground.set(c.x, c.y - h);
    for (let k = 1; k <= 2; k++) for (let yy = c.y - h; yy <= c.y; yy++) set(c.x + k, yy, SOLID);
    for (let k = 1; k <= 2; k++) ground.set(c.x + k, c.y - h);
    coin(c.x - 2, c.y - 4); coin(c.x - 2, c.y - 6);
    c.x += 3; c.y -= h; par += 1.2;
  }
  function SEG_saws() {
    const n = ri(1, 2 + Math.round(d * 1.5)); const x0 = c.x, len = 5 + n * 4;
    for (let i = 0; i < len; i++) floor(x0 + i, c.y);
    for (let i = 0; i < n; i++) {
      const sx = x0 + 3 + i * 4, vert = r() < 0.5;
      if (vert) ents.push({ t: 'saw', x: sx + 0.5, y: c.y - 3.5, ax: 0, ay: 2.6, sp: 1.6 + d * 1.4 + r(), ph: r() * 6.28, r: 15 });
      else ents.push({ t: 'saw', x: sx + 0.5, y: c.y - 0.2, ax: 1.6, ay: 0, sp: 1.4 + d + r(), ph: r() * 6.28, r: 15 });
      coin(sx + 2, c.y - 1);
    }
    c.x += len; par += len * 0.2 + n * 0.6;
  }
  function SEG_fire() {
    const n = ri(2, 3 + Math.round(d * 2)); const len = n * 3 + 2;
    for (let i = 0; i < len; i++) floor(c.x + i, c.y);
    for (let i = 0; i < n; i++) ents.push({ t: 'fire', x: c.x + 2 + i * 3, y: c.y - 1, per: 2.2 - d * 0.6, ph: i * 0.55 + r() * 0.3, h: 3 });
    c.x += len; par += len * 0.18 + n * 0.5;
  }
  function SEG_moving() {
    const g = ri(8, 10 + Math.round(d * 3)); const bottom = c.y + 5;
    pit(c.x, c.x + g - 1, bottom);
    ents.push({ t: 'mover', x: c.x + 0.5, y: c.y, w: 3, x0: c.x + 0.5, x1: c.x + g - 3.5, sp: 55 + d * 35 + r() * 15, ph: r() * 6 });
    coin(c.x + Math.floor(g / 2), c.y - 2);
    c.x += g; par += g * 0.25 + 1;
  }
  function SEG_dash() {
    const g = ri(6, 7 + Math.round(d * 2)); const bottom = c.y + ri(4, 6);
    pit(c.x, c.x + g - 1, bottom);
    if (g >= 7) ents.push({ t: 'crystal', x: c.x + Math.floor(g / 2) + 0.5, y: c.y - 2.5 });
    coin(c.x + 2, c.y - 3);
    if (world === 0 || segN < 2) ents.push({ t: 'sign', x: c.x - 2, y: c.y - 1, k: 'dash' });
    c.x += g; par += g * 0.13 + 0.4;
  }
  function SEG_lasers() {
    const n = ri(2, 3 + Math.round(d)); const len = n * 4 + 2; const x0 = c.x;
    for (let i = 0; i < len; i++) { floor(x0 + i, c.y); for (let yy = c.y - 10; yy <= c.y - 6; yy++) set(x0 + i, yy, SOLID); }
    for (let i = 0; i < n; i++) ents.push({ t: 'laser', x: x0 + 2 + i * 4, y0: c.y - 5, y1: c.y - 1, per: 2.4 - d * 0.5, ph: i * 0.6, on: 0.5 + 0.08 * i });
    c.x += len; par += len * 0.2 + n * 0.6;
  }
  function SEG_drop() {
    const h = ri(6, 8 + Math.round(d * 3)); const x0 = c.x, y = c.y;
    // miệng hố rộng 3, rơi xuống, ra lối bên phải ở đáy
    for (let k = 0; k < 3; k++) { ground.set(x0 + k, y + h); set(x0 + k, y + h, SOLID); }
    for (let k = 3; k <= 6; k++) for (let yy = y; yy <= y + h - 4; yy++) set(x0 + k, yy, SOLID);
    for (let k = 3; k <= 6; k++) { ground.set(x0 + k, y + h); set(x0 + k, y + h, SOLID); }
    for (let yy = y + 2; yy < y + h - 3; yy += 2) { if (r() < 0.5) set(x0 + 2, yy, SPK_L); else set(x0, yy, SPK_R); }
    // tường trái của giếng
    for (let yy = y + 1; yy <= y + h; yy++) set(x0 - 1, yy, get(x0 - 1, yy) || SOLID);
    coin(x0 + 1, y + 3); coin(x0 + 1, y + h - 2);
    c.x = x0 + 7; c.y = y + h; par += 1 + h * 0.08;
  }
  function segFn(k) { return SEG_MAP()[k]; }
  function SEG_MAP() { return { gap: SEG_gap, pillars: SEG_pillars, spikes: SEG_spikes, chimney: SEG_chimney, crumble: SEG_crumble, spring: SEG_spring, saws: SEG_saws, fire: SEG_fire, moving: SEG_moving, dash: SEG_dash, lasers: SEG_lasers, drop: SEG_drop }; }

  // bí kíp (cuộn giấy) – đặt chỗ khó lấy: trên cao giữa một hố
  if (!opts.endless) {
    const pits = [...ground.entries()].filter(([x, y]) => get(x, y - 1) === SPK_U && x > 8 && x < c.x - 8);
    if (pits.length) { const [px] = pits[Math.floor(r() * pits.length)]; let sy = -999; for (let yy = -40; yy < 40; yy++) if (get(px - 3, yy) === SOLID || get(px + 3, yy) === SOLID) { sy = yy; break; } if (sy > -999) ents.push({ t: 'scroll', x: px, y: sy - 4 }); }
  }

  // ---------- đóng khung: lấp đất bên dưới mặt nền ----------
  let minX = -2, maxX = endX + 1, minY = 1e9, maxY = -1e9;
  for (const k of cells.keys()) { const [, y] = k.split(',').map(Number); if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const bottomFill = maxY + 3;
  for (const [x, y] of ground) for (let yy = y + 1; yy <= bottomFill; yy++) if (!get(x, yy)) set(x, yy, SOLID);
  minY -= 8;
  const W = maxX - minX + 1, H = bottomFill - minY + 1;
  const grid = new Uint8Array(W * H);
  for (const [k, v] of cells) { const [x, y] = k.split(',').map(Number); if (y < minY || y > bottomFill) continue; grid[(y - minY) * W + (x - minX)] = v; }
  for (let y = 0; y < H; y++) for (const x of [0, 1, endX - minX, endX + 1 - minX]) if (x >= 0 && x < W) grid[y * W + x] = SOLID;
  for (const e of ents) { e.x -= minX; if (e.y != null) e.y -= minY; if (e.x0 != null) { e.x0 -= minX; e.x1 -= minX; } if (e.y0 != null) { e.y0 -= minY; e.y1 -= minY; } }
  return { W, H, grid, ents, par: Math.round(par * 10) / 10 + 2, checkpoints, chase: !!opts.chase };
}

export function levelOpts(w, l) {
  const diff = Math.min(1, (w * PER_WORLD + l) / (WORLDS * PER_WORLD - 1));
  const chase = l === PER_WORLD - 1;
  return { world: w, level: l, seed: levelSeed(w, l), diff, chase, len: chase ? 9 + w : 4 + Math.floor(l / 2) + Math.min(2, w) };
}

// kiểm tra nhanh tính hợp lệ (dùng trong test): có điểm đầu, đích, lưới không rỗng
export function sanity(lv) {
  const st = lv.ents.find((e) => e.t === 'start'), gl = lv.ents.find((e) => e.t === 'goal');
  if (!st || !gl) return 'missing start/goal';
  if (lv.W < 20 || lv.H < 10) return 'too small';
  const at = (x, y) => lv.grid[y * lv.W + x];
  if (at(Math.floor(st.x), Math.floor(st.y))) return 'start blocked';
  if (at(Math.floor(gl.x), Math.floor(gl.y))) return 'goal blocked';
  return '';
}
