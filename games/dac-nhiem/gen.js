// Đặc Nhiệm Mưa Đạn – tạo bản đồ nhiệm vụ cuộn ngang từ các đoạn địa hình có tham số.
export const TS = 24, ROWS = 15, BASE = 12, MISSIONS = 8;
export const EMPTY = 0, SOLID = 1, ONEWAY = 2;
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// bảng quái theo nhiệm vụ: càng về sau càng nhiều loại
const POOL = [
  ['grunt', 'grunt', 'runner', 'turret'],
  ['grunt', 'runner', 'sniper', 'turret', 'drone'],
  ['grunt', 'runner', 'sniper', 'turret', 'drone', 'shield'],
  ['grunt', 'sniper', 'turret', 'drone', 'shield', 'mortar'],
  ['grunt', 'runner', 'turret', 'drone', 'shield', 'mortar', 'mech'],
  ['grunt', 'sniper', 'drone', 'drone', 'shield', 'mortar', 'mech'],
  ['grunt', 'runner', 'sniper', 'turret', 'shield', 'mortar', 'mech'],
  ['grunt', 'runner', 'sniper', 'turret', 'drone', 'shield', 'mortar', 'mech']
];
export function missionParams(m, hard) { return { m, seed: 4242 + m * 977 + (hard ? 31 : 0), len: 190 + m * 14, d: Math.min(1, m / 7) * 0.8 + (hard ? 0.25 : 0), hard: !!hard, pows: 3 }; }
export function generate(o) {
  const r = mulberry(o.seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pk = (a) => a[Math.floor(r() * a.length)];
  const W = o.len + 90, H = ROWS, g = new Uint8Array(W * H);
  const ents = [];
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = v; };
  const ground = (x, top) => { for (let y = top; y < H; y++) set(x, y, SOLID); };
  const pool = POOL[o.m];
  const enemy = (x, y, k) => ents.push({ t: 'e', k: k || pk(pool), x, y });
  let x = 0, h = BASE;
  // khu xuất phát an toàn
  for (; x < 14; x++) ground(x, h);
  const cps = [Math.floor(o.len * 0.36), Math.floor(o.len * 0.7)];
  const powAt = [Math.floor(o.len * 0.2), Math.floor(o.len * 0.52), Math.floor(o.len * 0.85)];
  let nextCp = 0, nextPow = 0, last = '', lastPick = 0;
  while (x < o.len) {
    if (nextCp < cps.length && x >= cps[nextCp]) { for (let i = 0; i < 6; i++) ground(x + i, h); ents.push({ t: 'cp', x: x + 2, y: h - 1 }); x += 6; nextCp++; continue; }
    const kinds = ['flat', 'flat', 'gap', 'step', 'plats', 'bunker', 'crates', 'stairs', 'bridge'];
    const pow = nextPow < powAt.length && x >= powAt[nextPow];
    let k = pow ? pk(['flat', 'crates', 'plats']) : pk(kinds); if (k === last && k !== 'flat' && !pow) k = 'flat'; last = k;
    if (x - lastPick > 38 && !pow) { ents.push({ t: 'pickup', x: x + 2, y: h - 5 }); lastPick = x; }
    if (k === 'flat') {
      const n = ri(8, 13); for (let i = 0; i < n; i++) ground(x + i, h);
      const ne = 1 + Math.round(r() * (1 + o.d * 2)); for (let i = 0; i < ne; i++) enemy(x + ri(3, n - 1), h - 1);
      if (r() < 0.35) { const py = h - ri(3, 4), px = x + ri(1, n - 5); for (let i = 0; i < 4; i++) set(px + i, py, ONEWAY); if (r() < 0.6) enemy(px + 2, py - 1, pk(['sniper', 'grunt', 'turret'])); }
      if (pow) { ents.push({ t: 'pow', x: x + Math.floor(n / 2), y: h - 1 }); nextPow++; }
      x += n;
    } else if (k === 'gap') {
      const w = ri(2, 3 + Math.round(o.d * 2)); ground(x, h); ground(x + 1, h); x += 2;
      if (w > 3) { const px = x + Math.floor(w / 2) - 1; for (let i = 0; i < 2; i++) set(px + i, h - 2, ONEWAY); }
      if (r() < 0.5) ents.push({ t: 'e', k: 'drone', x: x + 1, y: h - 6 });
      x += w; for (let i = 0; i < 3; i++) ground(x + i, h); x += 3;
    } else if (k === 'step') {
      const nh = clampH(h + pk([-2, -1, 1, 2])); const n = ri(7, 11); for (let i = 0; i < n; i++) ground(x + i, nh); enemy(x + ri(2, n - 1), nh - 1); if (nh < h && r() < 0.5) enemy(x + 1, nh - 1, 'turret'); h = nh; x += n;
    } else if (k === 'plats') {
      const n = ri(12, 16); for (let i = 0; i < n; i++) ground(x + i, h);
      const p1 = h - 3, p2 = h - 6; for (let i = 2; i < 7; i++) set(x + i, p1, ONEWAY); for (let i = 7; i < 12; i++) set(x + i, p2, ONEWAY);
      enemy(x + 9, p2 - 1, pk(['sniper', 'turret', 'mortar'].filter((q) => pool.includes(q)).concat(['grunt']))); enemy(x + 4, p1 - 1); enemy(x + n - 2, h - 1);
      if (r() < 0.6) ents.push({ t: 'pickup', x: x + 9, y: p2 - 3 });
      if (pow) { ents.push({ t: 'pow', x: x + 4, y: p1 - 1 }); nextPow++; }
      x += n;
    } else if (k === 'bunker') {
      const n = ri(10, 13); for (let i = 0; i < n; i++) ground(x + i, h);
      const bx = x + ri(4, 6), bh = ri(2, 3); for (let i = 0; i < 3; i++) for (let j = 1; j <= bh; j++) set(bx + i, h - j, SOLID);
      set(bx - 2, h - 2, ONEWAY); set(bx - 3, h - 2, ONEWAY);
      enemy(bx + 1, h - bh - 1, 'turret'); enemy(bx + 5, h - 1, pool.includes('shield') ? 'shield' : 'grunt'); x += n;
    } else if (k === 'crates') {
      const n = ri(9, 12); for (let i = 0; i < n; i++) ground(x + i, h);
      const cx = x + ri(2, 4); ents.push({ t: 'crate', x: cx, y: h - 1 }, { t: 'crate', x: cx + 1, y: h - 1 }, { t: 'crate', x: cx, y: h - 2, gift: true });
      enemy(x + n - 2, h - 1); if (pow) { ents.push({ t: 'pow', x: x + n - 4, y: h - 1 }); nextPow++; }
      x += n;
    } else if (k === 'stairs') {
      const up = h > 9; const n = 4; for (let s = 0; s < n; s++) { const hh = clampH(h + (up ? -s : s)); for (let i = 0; i < 2; i++) ground(x + s * 2 + i, hh); } h = clampH(h + (up ? -(n - 1) : n - 1)); x += n * 2; enemy(x - 1, h - 1);
    } else if (k === 'bridge') {
      // cầu một chiều qua vực, có lính trên cầu
      ground(x, h); x++; const n = ri(7, 10); for (let i = 0; i < n; i++) set(x + i, h, ONEWAY); enemy(x + ri(2, n - 2), h - 1, pk(['grunt', 'runner', 'shield'].filter((q) => pool.includes(q)))); if (r() < 0.7) ents.push({ t: 'e', k: 'drone', x: x + 3, y: h - 6 }); x += n; for (let i = 0; i < 3; i++) ground(x + i, h); x += 3;
    }
  }
  // đoạn dẫn vào đấu trường trùm
  for (let i = 0; i < 6; i++) ground(x + i, h); x += 6;
  const arena = x; for (let i = 0; i < 26; i++) ground(x + i, BASE);
  for (let y = 0; y < H; y++) set(x + 25, y, SOLID);
  ents.push({ t: 'boss', x: arena, y: BASE - 1 });
  // bục nhỏ trong đấu trường để né
  for (let i = 0; i < 3; i++) { set(arena + 5 + i, BASE - 4, ONEWAY); set(arena + 17 + i, BASE - 4, ONEWAY); }
  const Wf = arena + 26;
  const g2 = new Uint8Array(Wf * H); for (let y = 0; y < H; y++) for (let xx = 0; xx < Wf; xx++) g2[y * Wf + xx] = g[y * W + xx];
  return { W: Wf, H, g: g2, ents: ents.filter((e) => e.x < arena || e.t === 'boss'), arena };
}
const clampH = (h) => (h < 8 ? 8 : h > 13 ? 13 : h);
// kiểm tra: đi bộ/nhảy được từ đầu tới đấu trường (nhảy cao ~3 ô, xa ~5 ô)
export function traversable(lv) {
  const { W, H, g } = lv, at = (x, y) => (x < 0 || x >= W || y < 0 ? EMPTY : y >= H ? EMPTY : g[y * W + x]);
  const standable = (x, y) => at(x, y) === EMPTY && (at(x, y + 1) === SOLID || at(x, y + 1) === ONEWAY) && at(x, y - 1) === EMPTY;
  const seen = new Set(), q = [];
  for (let y = 0; y < H; y++) if (standable(1, y)) { q.push([1, y]); seen.add(1 + ',' + y); }
  let maxX = 0;
  while (q.length) {
    const [x, y] = q.pop(); maxX = Math.max(maxX, x);
    for (let dx = -5; dx <= 5; dx++) for (let dy = -3; dy <= 6; dy++) {
      const nx = x + dx, ny = y + dy; if (seen.has(nx + ',' + ny) || !standable(nx, ny)) continue;
      // không xuyên qua khối đặc ở giữa (kiểm tra thô theo đường thẳng phía trên)
      let ok = true; const top = Math.min(y, ny) - (dy < 0 ? 0 : 1);
      for (let sx = Math.min(x, nx); sx <= Math.max(x, nx); sx++) if (at(sx, Math.max(0, top)) === SOLID && Math.abs(dx) > 1) { ok = false; break; }
      if (!ok) continue; seen.add(nx + ',' + ny); q.push([nx, ny]);
    }
  }
  return maxX >= lv.arena;
}
