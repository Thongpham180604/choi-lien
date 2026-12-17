// Logic Bắn Tàu (thuần, có kiểm thử)
export const N = 10, SHIPS = [5, 4, 3, 3, 2];
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function fits(board, x, y, len, hor) {
  for (let i = 0; i < len; i++) { const cx = x + (hor ? i : 0), cy = y + (hor ? 0 : i); if (cx >= N || cy >= N || board[cy * N + cx] >= 0) return false; }
  return true;
}
export function place(r = Math.random) {
  const board = new Array(N * N).fill(-1), ships = [];
  SHIPS.forEach((len, id) => {
    for (;;) { const hor = r() < 0.5, x = Math.floor(r() * N), y = Math.floor(r() * N); if (!fits(board, x, y, len, hor)) continue;
      const cells = []; for (let i = 0; i < len; i++) { const c = (y + (hor ? 0 : i)) * N + x + (hor ? i : 0); board[c] = id; cells.push(c); } ships.push({ len, cells, hits: 0 }); break; }
  });
  return { board, ships, shots: new Array(N * N).fill(0) }; // shots: 0 chưa, 1 trượt, 2 trúng
}
export function fire(f, c) {
  if (f.shots[c]) return null; const id = f.board[c];
  if (id < 0) { f.shots[c] = 1; return { hit: false }; }
  f.shots[c] = 2; const s = f.ships[id]; s.hits++;
  return { hit: true, sunk: s.hits === s.len ? s : null, all: f.ships.every((q) => q.hits === q.len) };
}
const nb = (c) => { const x = c % N, y = (c / N) | 0, o = []; if (x > 0) o.push(c - 1); if (x < N - 1) o.push(c + 1); if (y > 0) o.push(c - N); if (y < N - 1) o.push(c + N); return o; };
// AI: dễ = ngẫu nhiên + săn quanh điểm trúng; khó = thêm bản đồ xác suất
export function aiShot(f, hard, r = Math.random) {
  const open = []; for (let c = 0; c < N * N; c++) if (!f.shots[c]) open.push(c);
  const sunkCells = new Set(); f.ships.forEach((s) => { if (s.hits === s.len) s.cells.forEach((c) => sunkCells.add(c)); });
  const live = []; for (let c = 0; c < N * N; c++) if (f.shots[c] === 2 && !sunkCells.has(c)) live.push(c);
  if (live.length) {
    if (live.length >= 2) { const hor = live.some((a) => live.some((b) => b === a + 1 && ((a % N) < N - 1))); const ext = [];
      for (const c of live) for (const d of hor ? [-1, 1] : [-N, N]) { const t = c + d; if (t >= 0 && t < N * N && !f.shots[t] && (!hor || ((t / N) | 0) === ((c / N) | 0))) ext.push(t); }
      if (ext.length) return ext[Math.floor(r() * ext.length)]; }
    const adj = []; for (const c of live) for (const t of nb(c)) if (!f.shots[t]) adj.push(t);
    if (adj.length) return adj[Math.floor(r() * adj.length)];
  }
  if (!hard) { const par = open.filter((c) => ((c % N) + ((c / N) | 0)) % 2 === 0); const L = par.length ? par : open; return L[Math.floor(r() * L.length)]; }
  const score = new Array(N * N).fill(0);
  f.ships.forEach((s) => { if (s.hits === s.len) return; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const hor of [true, false]) {
    let ok = true; const cs = []; for (let i = 0; i < s.len; i++) { const cx = x + (hor ? i : 0), cy = y + (hor ? 0 : i); if (cx >= N || cy >= N) { ok = false; break; } const c = cy * N + cx; if (f.shots[c]) { ok = false; break; } cs.push(c); }
    if (ok) cs.forEach((c) => score[c]++); } });
  let best = open[0], bv = -1; for (const c of open) { const v = score[c] + r() * 0.5; if (v > bv) { bv = v; best = c; } }
  return best;
}
