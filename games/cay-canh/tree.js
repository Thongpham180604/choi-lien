// Vườn Bonsai – cây sinh thủ tục, cắt tỉa, uốn cành, chấm độ khớp dáng (thuần, không DOM).
export const TW = 300, TH = 360, BX = 150, BY = 330, CELL = 10, GX = TW / CELL, GY = TH / CELL;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const KINDS = [
  { id: 'maple', vi: 'Phong lá đỏ', en: 'Red maple', bark: '#6a4a3a', leaf: ['#e84a2a', '#ff7a3a', '#c8302a', '#ffa04a'], r: 15, spread: 0.55, vig: 1 },
  { id: 'pine', vi: 'Thông đen', en: 'Black pine', bark: '#5a4a40', leaf: ['#2a6a3a', '#3a8a4a', '#1f5a30', '#4a9a5a'], r: 14, spread: 0.6, vig: 0.95 },
  { id: 'cherry', vi: 'Anh đào', en: 'Cherry', bark: '#5a3a3a', leaf: ['#ffb3c8', '#ffd0dc', '#ff8fb0', '#ffffff'], r: 15, spread: 0.5, vig: 1.05 },
  { id: 'juniper', vi: 'Tùng xanh', en: 'Juniper', bark: '#7a5a4a', leaf: ['#3a8a7a', '#5aaa8a', '#2a6a6a', '#7ac0a0'], r: 13, spread: 0.65, vig: 1.05 },
  { id: 'ginkgo', vi: 'Bạch quả', en: 'Ginkgo', bark: '#6a5a4a', leaf: ['#ffd23f', '#ffe066', '#e8b020', '#fff0a0'], r: 15, spread: 0.5, vig: 0.95 }
];
// dáng mục tiêu: các hình elip (cx, cy, rx, ry, góc)
const E = (cx, cy, rx, ry, a = 0) => ({ cx, cy, rx, ry, a });
export const SHAPES = [
  { id: 'round', vi: 'Tán tròn', en: 'Round crown', e: [E(150, 130, 92, 82)] },
  { id: 'upright', vi: 'Trực thẳng', en: 'Formal upright', tri: [[150, 30], [55, 225], [245, 225]] },
  { id: 'wind', vi: 'Hướng gió', en: 'Windswept', e: [E(180, 125, 105, 62, -0.2)] },
  { id: 'twin', vi: 'Song tán', en: 'Twin crowns', e: [E(105, 140, 62, 62), E(195, 120, 66, 66)] },
  { id: 'dome', vi: 'Vòm thấp', en: 'Low dome', e: [E(150, 175, 125, 85)], cut: 200 },
  { id: 'broom', vi: 'Chổi xòe', en: 'Broom', e: [E(150, 115, 120, 80)], cut: 185 },
  { id: 'slant', vi: 'Thế nghiêng', en: 'Slanting', e: [E(118, 125, 88, 70, 0.3)] },
  { id: 'tall', vi: 'Ngọn cao', en: 'Tall flame', e: [E(150, 120, 62, 105)] }
];
export function inShape(S, x, y) {
  if (S.cut && y > S.cut) return false;
  if (S.e) for (const e of S.e) { const c = Math.cos(-e.a), s = Math.sin(-e.a), dx = x - e.cx, dy = y - e.cy, u = dx * c - dy * s, v = dx * s + dy * c; if ((u * u) / (e.rx * e.rx) + (v * v) / (e.ry * e.ry) <= 1) return true; }
  if (S.tri) { const [a, b, c] = S.tri, d = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]); const p = [x, y], d1 = d(p, a, b), d2 = d(p, b, c), d3 = d(p, c, a); if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true; }
  return false;
}
export const LEVELS = [];
{ const plan = [[0, 0, 5], [1, 1, 5], [2, 0, 6], [3, 6, 6], [4, 2, 6], [0, 3, 6], [1, 4, 7], [2, 5, 6], [3, 7, 7], [4, 1, 7], [0, 6, 7], [1, 2, 7], [2, 0, 7], [3, 3, 7], [4, 7, 8], [0, 5, 7], [1, 4, 8], [2, 7, 8]];
  plan.forEach(([k, s, n], i) => LEVELS.push({ kind: k, shape: s, seasons: n, seed: 1000 + i * 37 })); }

// ---------- cây ----------
export function newTree(kind, seed) {
  const t = { kind, seed, season: 0, nodes: [], cuts: 0 };
  add(t, -1, -Math.PI / 2, 44, 0); add(t, 0, (rng(seed)() - 0.5) * 0.3, 34, 0); return t;
}
function add(t, parent, ang, len, depth) { const n = { id: t.nodes.length, p: parent, a: ang, a0: ang, len, d: depth, alive: true, age: 0 }; t.nodes.push(n); return n; }
export const kids = (t, n) => t.nodes.filter((q) => q.alive && q.p === n.id);
export function tips(t) { const has = new Set(); for (const n of t.nodes) if (n.alive && n.p >= 0) has.add(n.p); return t.nodes.filter((n) => n.alive && !has.has(n.id)); }
export function grow(t) {
  const K = KINDS[t.kind], r = rng(t.seed * 7 + t.season * 131 + t.nodes.length); t.season++;
  for (const n of t.nodes) if (n.alive) { n.age++; if (n.d > 0) n.len = Math.min(n.len * 1.04, 70); }
  for (const n of tips(t)) { if (n.d >= 8) continue;
    const abs = absAng(t, n), split = n.d < 1 ? 2 : r() < 0.72 ? 2 : 1, base = n.d === 0 ? 42 : n.len;
    for (let k = 0; k < split; k++) { let off = split === 2 ? (k ? 1 : -1) * K.spread * (0.6 + r() * 0.7) : (r() - 0.5) * 0.6; let a = abs + off; a = a + (-Math.PI / 2 - a) * 0.18; const len = Math.max(11, base * (0.76 + r() * 0.12) * K.vig); add(t, n.id, a - abs, len, n.d + 1); } }
}
export function absAng(t, n) { let a = 0, q = n; while (q) { a += q.a; q = q.p >= 0 ? t.nodes[q.p] : null; } return a; }
export function layout(t) { // trả về vị trí đầu/cuối mỗi đốt + độ dày
  const pos = new Array(t.nodes.length); const cnt = new Array(t.nodes.length).fill(0);
  for (let i = t.nodes.length - 1; i >= 0; i--) { const n = t.nodes[i]; if (!n.alive) continue; cnt[i] += 1; if (n.p >= 0) cnt[n.p] += cnt[i]; }
  for (const n of t.nodes) { if (!n.alive) continue; const P0 = n.p >= 0 ? pos[n.p] : { x1: BX, y1: BY, ang: 0 }; const ang = P0.ang + n.a; pos[n.id] = { x0: P0.x1, y0: P0.y1, x1: P0.x1 + Math.cos(ang) * n.len, y1: P0.y1 + Math.sin(ang) * n.len, ang, w: Math.min(26, 2 + Math.sqrt(cnt[n.id]) * 2.4) }; }
  return pos;
}
// tán lá: ở đầu các cành nhỏ
export function foliage(t, pos) {
  const out = [], K = KINDS[t.kind], tp = new Set(tips(t).map((n) => n.id));
  for (const n of t.nodes) { if (!n.alive || n.d < 2) continue; const p = pos[n.id]; if (tp.has(n.id)) out.push({ x: p.x1, y: p.y1, r: K.r + Math.min(5, n.age * 1.5), id: n.id }); else out.push({ x: p.x1, y: p.y1, r: K.r * 0.9, id: n.id }); }
  return out;
}
export function coverage(fol) { const g = new Uint8Array(GX * GY); for (const f of fol) { const x0 = Math.max(0, Math.floor((f.x - f.r) / CELL)), x1 = Math.min(GX - 1, Math.floor((f.x + f.r) / CELL)), y0 = Math.max(0, Math.floor((f.y - f.r) / CELL)), y1 = Math.min(GY - 1, Math.floor((f.y + f.r) / CELL)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = (x + 0.5) * CELL - f.x, dy = (y + 0.5) * CELL - f.y; if (dx * dx + dy * dy <= f.r * f.r) g[y * GX + x] = 1; } } return g; }
const maskCache = {};
export function shapeMask(si) { if (maskCache[si]) return maskCache[si]; const g = new Uint8Array(GX * GY); for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) if (inShape(SHAPES[si], (x + 0.5) * CELL, (y + 0.5) * CELL)) g[y * GX + x] = 1; return (maskCache[si] = g); }
export function match(t, si) { const pos = layout(t), cov = coverage(foliage(t, pos)), m = shapeMask(si); let I = 0, U = 0; for (let i = 0; i < cov.length; i++) { if (cov[i] && m[i]) I++; if (cov[i] || m[i]) U++; } return U ? I / U : 0; }
export function cutNode(t, id) { let n = 0; const kill = (i) => { const q = t.nodes[i]; if (!q.alive) return; q.alive = false; n++; for (const c of t.nodes) if (c.alive && c.p === i) kill(c.id); }; if (id > 0) kill(id); t.cuts += n ? 1 : 0; return n; }
// cắt theo đường vạch: các đốt bị đoạn thẳng (ax,ay)-(bx,by) cắt ngang
export function slash(t, ax, ay, bx, by) { const pos = layout(t), hit = []; for (const n of t.nodes) { if (!n.alive || n.id === 0) continue; const p = pos[n.id]; if (segX(ax, ay, bx, by, p.x0, p.y0, p.x1, p.y1)) hit.push(n.id); } const top = hit.filter((id) => !hit.includes(t.nodes[id].p)); let c = 0; for (const id of top) c += cutNode(t, id) ? 1 : 0; return { cut: c, ids: top }; }
function segX(a, b, c, d, e, f, g, h) { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(a, b, c, d, e, f) !== o(a, b, c, d, g, h) && o(e, f, g, h, a, b) !== o(e, f, g, h, c, d); }
const parCache = {};
export function parFor(i) { if (parCache[i] === undefined) parCache[i] = Math.max(greedy(LEVELS[i]).m, greedy(LEVELS[i], 0.8).m); return parCache[i]; }
export function goals(par) { return [Math.round(par * 70) / 100, Math.round(par * 85) / 100, Math.round(Math.min(0.85, par * 0.95) * 100) / 100]; }
export const starsFor = (m, par) => { const g = goals(par); return m >= g[2] ? 3 : m >= g[1] ? 2 : m >= g[0] ? 1 : 0; };
export function serialize(t) { return { k: t.kind, s: t.season, n: t.nodes.filter((n) => n.alive).map((n) => [n.id, n.p, +n.a.toFixed(3), +n.len.toFixed(1), n.d, n.age]) }; }
export function deserialize(o) { const t = { kind: o.k, seed: 1, season: o.s, nodes: [], cuts: 0 }; const max = Math.max(...o.n.map((q) => q[0])); for (let i = 0; i <= max; i++) t.nodes.push({ id: i, p: -1, a: 0, a0: 0, len: 0, d: 0, alive: false, age: 0 }); for (const [id, p, a, len, d, age] of o.n) Object.assign(t.nodes[id], { p, a, a0: a, len, d, alive: true, age }); return t; }
// người tỉa "tham lam": cắt cành có lá nằm ngoài dáng (dùng để kiểm thử độ khả thi)
export function greedy(L, K = 1.5) {
  const t = newTree(L.kind, L.seed), S = SHAPES[L.shape]; grow(t); grow(t);
  for (let s = 0; s < L.seasons; s++) { grow(t); const pos = layout(t), fol = foliage(t, pos), inn = new Array(t.nodes.length).fill(0), out = new Array(t.nodes.length).fill(0);
    for (const f of fol) { let q = t.nodes[f.id]; const ok = inShape(S, f.x, f.y); while (q) { if (ok) inn[q.id]++; else out[q.id]++; q = q.p >= 0 ? t.nodes[q.p] : null; } }
    for (let i = t.nodes.length - 1; i > 1; i--) { const n = t.nodes[i]; if (!n.alive || !(out[i] > inn[i] * K)) continue; const di = inn[i], dout = out[i]; cutNode(t, i); let q = n.p >= 0 ? t.nodes[n.p] : null; while (q) { inn[q.id] -= di; out[q.id] -= dout; q = q.p >= 0 ? t.nodes[q.p] : null; } } }
  return { t, m: match(t, L.shape) };
}
