// Nối Thú – logic thuần (không DOM): đường nối ≤ 2 lần rẽ (được vòng ra ngoài viền), 9 kiểu trượt ô, chia bàn
// luôn giải được (chia theo cặp + máy tự giải thử có mô phỏng trượt), xáo bàn giải được, thông số màn theo độ khó.
// Lưới g: mảng hàng g[y][x], -1 = ô trống, số ≥ 0 = loại thú. Kích thước lấy từ chính g (g.length hàng × g[0].length cột).
export const COLS = 16, ROWS = 8;
export function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export const blank = (c, r) => Array.from({ length: r }, () => new Array(c).fill(-1));
export const clone = (g) => g.map((row) => row.slice());
export const count = (g) => { let n = 0; for (const row of g) for (const v of row) if (v >= 0) n++; return n; };
export const empty = (g) => g.every((row) => row.every((v) => v < 0));

// Chia bài theo cặp: mỗi loại xuất hiện số chẵn lần (thường 4), trộn đều.
export function deal(c, r, kinds, rand) {
  const n = c * r - (c * r) % 2, pairs = n / 2, k = Math.max(1, Math.min(kinds, pairs)), a = [];
  const order = []; for (let i = 0; i < k; i++) order.push(i);
  for (let i = 0; i < pairs; i++) { const t = order[i % k]; a.push(t, t); }
  if (n < c * r) a.push(-1);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const g = []; for (let y = 0; y < r; y++) g.push(a.slice(y * c, y * c + c));
  return g;
}
// tương thích bản cũ
export function make(rand, types = 20) { return deal(COLS, ROWS, types, rand); }

// Tìm đường: BFS theo số đoạn thẳng (≤ 3 đoạn = ≤ 2 lần rẽ). Ô ngoài bàn 1 vòng (x = -1..C, y = -1..R) luôn trống.
// Trả về danh sách điểm gấp [[x,y],...] từ a tới b (gồm 2 đầu) hoặc null.
const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
export function path(g, a, b) {
  const R = g.length, C = g[0].length;
  if (a[0] === b[0] && a[1] === b[1]) return null;
  const va = g[a[1]] && g[a[1]][a[0]], vb = g[b[1]] && g[b[1]][b[0]];
  if (va == null || va < 0 || va !== vb) return null;
  const PW = C + 2, idx = (x, y) => (y + 1) * PW + (x + 1);
  const par = new Int32Array(PW * (R + 2)).fill(-2), start = idx(a[0], a[1]), goal = idx(b[0], b[1]);
  par[start] = -1; let front = [start];
  for (let seg = 0; seg < 3 && front.length; seg++) {
    const next = [];
    for (const s of front) {
      const sx = (s % PW) - 1, sy = Math.floor(s / PW) - 1;
      for (let d = 0; d < 4; d++) {
        let x = sx + DX[d], y = sy + DY[d];
        while (x >= -1 && y >= -1 && x <= C && y <= R) {
          const i = idx(x, y);
          if (i === goal) { par[i] = s; return trace(par, goal, PW); }
          if (x >= 0 && y >= 0 && x < C && y < R && g[y][x] >= 0) break;
          if (par[i] === -2) { par[i] = s; next.push(i); }
          x += DX[d]; y += DY[d];
        }
      }
    }
    front = next;
  }
  return null;
}
function trace(par, i, PW) { const out = []; for (; i >= 0; i = par[i]) out.push([(i % PW) - 1, Math.floor(i / PW) - 1]); return out.reverse(); }
export const turns = (p) => (p ? p.length - 2 : -1);

function positions(g) { const pos = new Map(); for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) { const v = g[y][x]; if (v >= 0) { let l = pos.get(v); if (!l) pos.set(v, (l = [])); l.push([x, y]); } } return pos; }
export function allPairs(g) {
  const out = []; for (const list of positions(g).values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (path(g, list[i], list[j])) out.push([list[i], list[j]]);
  return out;
}
export function anyPair(g, rand) {
  const lists = [...positions(g).values()];
  if (rand) for (let i = lists.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [lists[i], lists[j]] = [lists[j], lists[i]]; }
  for (const list of lists) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (path(g, list[i], list[j])) return [list[i], list[j]];
  return null;
}
export const pairCount = (g) => allPairs(g).length;

// Trượt ô sau mỗi lần nối. 0 đứng yên · 1 rơi xuống · 2 bay lên · 3 dồn trái · 4 dồn phải ·
// 5 dồn vào giữa (dọc) · 6 tách ra trên/dưới · 7 dồn vào giữa (ngang) · 8 tách ra trái/phải.
// Trả về danh sách di chuyển [fx, fy, tx, ty] (để vẽ ô trượt).
export const GRAVITY_N = 9;
export function gravity(g, mode) {
  const moves = []; if (!mode) return moves;
  const R = g.length, C = g[0].length, hr = Math.floor(R / 2), hc = Math.floor(C / 2);
  const line = (cells) => { // cells: toạ độ theo thứ tự "đích trước" – ô có thú dồn về đầu danh sách
    const vals = [], from = []; for (const [x, y] of cells) if (g[y][x] >= 0) { vals.push(g[y][x]); from.push([x, y]); }
    cells.forEach(([x, y], i) => { g[y][x] = i < vals.length ? vals[i] : -1; if (i < vals.length && (from[i][0] !== x || from[i][1] !== y)) moves.push([from[i][0], from[i][1], x, y]); });
  };
  const col = (x, y0, y1) => { const c = [], s = y1 >= y0 ? 1 : -1; for (let y = y0; y !== y1 + s; y += s) c.push([x, y]); return c; };
  const row = (y, x0, x1) => { const c = [], s = x1 >= x0 ? 1 : -1; for (let x = x0; x !== x1 + s; x += s) c.push([x, y]); return c; };
  if (mode === 1) for (let x = 0; x < C; x++) line(col(x, R - 1, 0));
  else if (mode === 2) for (let x = 0; x < C; x++) line(col(x, 0, R - 1));
  else if (mode === 3) for (let y = 0; y < R; y++) line(row(y, 0, C - 1));
  else if (mode === 4) for (let y = 0; y < R; y++) line(row(y, C - 1, 0));
  else if (mode === 5) for (let x = 0; x < C; x++) { line(col(x, hr - 1, 0)); line(col(x, hr, R - 1)); }
  else if (mode === 6) for (let x = 0; x < C; x++) { line(col(x, 0, hr - 1)); line(col(x, R - 1, hr)); }
  else if (mode === 7) for (let y = 0; y < R; y++) { line(row(y, hc - 1, 0)); line(row(y, hc, C - 1)); }
  else if (mode === 8) for (let y = 0; y < R; y++) { line(row(y, 0, hc - 1)); line(row(y, C - 1, hc)); }
  return moves;
}
// Xoay bàn khi đổi màn dọc/ngang: chuyển vị (x,y)→(y,x); hướng trượt đổi theo (xuống↔phải, lên↔trái, dọc↔ngang)
export const TRANSPOSE_G = [0, 4, 3, 2, 1, 7, 8, 5, 6];
export function transpose(g) { const R = g.length, C = g[0].length, t = blank(R, C); for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) t[x][y] = g[y][x]; return t; }

// Máy tự giải thử: chọn ngẫu nhiên một cặp nối được, xoá, trượt… tới khi sạch bàn. Thử lại vài lần với lựa chọn khác.
export function solve(g0, mode, rand, tries = 4) {
  for (let t = 0; t < tries; t++) {
    const g = clone(g0), steps = [];
    for (;;) {
      if (empty(g)) return steps;
      const p = anyPair(g, rand); if (!p) break;
      steps.push(p); g[p[0][1]][p[0][0]] = -1; g[p[1][1]][p[1][0]] = -1; gravity(g, mode);
    }
  }
  return null;
}
// Mọi ô (có thú) nối được với a theo đường ≤ 2 lần rẽ, bỏ qua loại thú (chỉ xét ô trống/đầy)
export function reach(g, a) {
  const R = g.length, C = g[0].length, PW = C + 2, idx = (x, y) => (y + 1) * PW + (x + 1);
  const seen = new Uint8Array(PW * (R + 2)), hit = new Uint8Array(PW * (R + 2)), out = [];
  seen[idx(a[0], a[1])] = 1; let front = [[a[0], a[1]]];
  for (let seg = 0; seg < 3 && front.length; seg++) {
    const next = [];
    for (const [sx, sy] of front) for (let d = 0; d < 4; d++) {
      let x = sx + DX[d], y = sy + DY[d];
      while (x >= -1 && y >= -1 && x <= C && y <= R) {
        const i = idx(x, y);
        if (x >= 0 && y >= 0 && x < C && y < R && g[y][x] >= 0) { if (!hit[i] && !(x === a[0] && y === a[1])) { hit[i] = 1; out.push([x, y]); } break; }
        if (!seen[i]) { seen[i] = 1; next.push([x, y]); }
        x += DX[d]; y += DY[d];
      }
    }
    front = next;
  }
  return out;
}
// Dựng sẵn một lời giải trên bàn "ô vô danh": lặp lại – chọn 2 ô nối được (chỉ phụ thuộc chỗ trống), xoá, trượt
// (theo dõi ô nào đi đâu) – tới khi hết. Sau đó gán loại thú cho từng cặp ⇒ bàn chắc chắn giải được theo đúng thứ tự đó.
// Ưu tiên cặp ở xa nhau để bàn trông ngẫu nhiên (hai ô kề nhau luôn nối được nên quá trình không bao giờ kẹt).
export function plan(occ, mode, rand) {
  const R = occ.length, C = occ[0].length, g = blank(C, R); let id = 0;
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (occ[y][x] >= 0) g[y][x] = id++;
  const home = []; for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (g[y][x] >= 0) home[g[y][x]] = [x, y];
  const pairs = [], seq = [];
  while (pairs.length * 2 + 1 < id) {
    const cells = []; for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (g[y][x] >= 0) cells.push([x, y]);
    let best = null, bestW = -1;
    for (let t = 0; t < 6 && cells.length; t++) {
      const a = cells[Math.floor(rand() * cells.length)], rs = reach(g, a); if (!rs.length) continue;
      const b = rs[Math.floor(rand() * rs.length)], dist = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), w = (dist > 1 ? 2 : 0) + rand() + Math.min(dist, 8) * 0.15;
      if (w > bestW) { bestW = w; best = [a, b]; }
    }
    if (!best) break; // không thể xảy ra khi còn ≥ 2 ô (luôn có ô nối được với viền/hàng xóm), phòng hờ
    const [a, b] = best; pairs.push([g[a[1]][a[0]], g[b[1]][b[0]]]); seq.push([a, b]); g[a[1]][a[0]] = -1; g[b[1]][b[0]] = -1;
    gravity(g, mode);
  }
  const out = pairs.map(([p, q]) => [home[p], home[q]]); // toạ độ ban đầu của từng cặp
  out.seq = seq; // vị trí lúc xoá (để kiểm chứng lời giải)
  return out;
}
// Gán loại thú cho các cặp: các loại trong `kindPairs` (mỗi phần tử = một cặp của loại đó) trộn ngẫu nhiên
function assign(g, pairs, kindPairs, rand) {
  for (let i = kindPairs.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [kindPairs[i], kindPairs[j]] = [kindPairs[j], kindPairs[i]]; }
  pairs.forEach(([p, q], i) => { g[p[1]][p[0]] = kindPairs[i]; g[q[1]][q[0]] = kindPairs[i]; });
}
// Bàn mới luôn giải được (có tính kiểu trượt của màn): dựng lời giải rồi gán loại; mỗi loại 2 cặp (4 ô) khi đủ chỗ
export function generate(c, r, kinds, mode, rand) {
  const n = c * r - (c * r) % 2, np = n / 2, k = Math.max(1, Math.min(kinds, np)), occ = blank(c, r);
  for (let i = 0; i < n; i++) occ[Math.floor(i / c)][i % c] = 0;
  const pairs = plan(occ, mode, rand), kp = []; for (let i = 0; i < np; i++) kp.push(i % k);
  const g = blank(c, r); assign(g, pairs, kp, rand);
  return { g, solvable: pairs.length === np, seq: pairs.seq };
}
// Xáo các ô còn lại (giữ vị trí, giữ số lượng từng loại) sao cho chắc chắn giải được với kiểu trượt hiện tại.
export function shuffle(g, rand, mode = 0) {
  const cnt = new Map(); for (const row of g) for (const v of row) if (v >= 0) cnt.set(v, (cnt.get(v) || 0) + 1);
  const kp = []; for (const [v, n] of cnt) for (let i = 0; i + 1 < n; i += 2) kp.push(v);
  const odd = [...cnt].filter(([, n]) => n % 2).map(([v]) => v);
  const pairs = plan(g, mode, rand), used = new Set();
  pairs.forEach(([p, q]) => { used.add(p[0] + ',' + p[1]); used.add(q[0] + ',' + q[1]); });
  assign(g, pairs, kp, rand);
  let o = 0; for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) if (g[y][x] >= 0 && !used.has(x + ',' + y)) g[y][x] = odd[o++] ?? g[y][x];
  return anyPair(g) || count(g) === 0 ? pairs.seq : null; // trả về lời giải (vị trí lúc xoá) để kiểm chứng
}

// ---- Độ khó & màn chơi ----
// Dễ: bàn nhỏ ô to, ít loại thú, nhiều giờ, +2 giây mỗi cặp, 6 gợi ý/5 xáo, chỉ trượt 4 hướng đơn giản từ màn 4.
// Thường: bàn 14×8, cộng 0,5 giây mỗi cặp, 3/3, đủ 9 kiểu trượt. Khó: bàn 16×8, nhiều loại, ít giờ, không cộng giờ,
// 1/1, nối hỏng (cùng hình mà không có đường) bị trừ 3 giây, màn nào cũng trượt.
export const DIFFS = ['easy', 'normal', 'hard'];
export const DIFF = {
  easy: { cols: 12, rows: 7, k0: 12, k1: 24, sec0: 2.3, sec1: 1.5, bonus: 2, hints: 6, mixes: 5, wrongPen: 0, combo: 4, mult: 1, autoFree: true, turn: 15 },
  normal: { cols: 14, rows: 8, k0: 18, k1: 32, sec0: 1.6, sec1: 1.05, bonus: 0.5, hints: 3, mixes: 3, wrongPen: 0, combo: 3, mult: 1.5, autoFree: false, turn: 10 },
  hard: { cols: 16, rows: 8, k0: 26, k1: 36, sec0: 1.1, sec1: 0.72, bonus: 0, hints: 1, mixes: 1, wrongPen: 3, combo: 2.5, mult: 2, autoFree: false, turn: 7 }
};
export const LEVELS = 36, KINDS_MAX = 36;
export function gravityFor(diff, n) {
  if (diff === 'easy') return n < 3 ? 0 : [1, 3, 2, 4, 0][(n - 3) % 5];
  if (diff === 'hard') return (n % 8) + 1;
  return n % 9;
}
export function levelSpec(diff, n) {
  const D = DIFF[diff] || DIFF.normal, f = Math.min(1, n / 30), extra = Math.max(0, n - 35);
  const kinds = Math.min(KINDS_MAX, Math.round(D.k0 + (D.k1 - D.k0) * f) + Math.floor(extra / 4));
  const sec = (D.sec0 + (D.sec1 - D.sec0) * f) * Math.max(0.7, 1 - extra * 0.015);
  const tiles = D.cols * D.rows;
  return { diff, n, cols: D.cols, rows: D.rows, kinds, gravity: gravityFor(diff, n), time: Math.ceil(tiles * sec), bonus: D.bonus, hints: D.hints, mixes: D.mixes, wrongPen: D.wrongPen, combo: D.combo, mult: D.mult, autoFree: D.autoFree };
}
// Sao theo phần thời gian còn lại (Khó: ngưỡng thấp hơn vì đồng hồ đã rất gắt)
export function stars(left, total, diff = 'normal') { const f = total > 0 ? left / total : 0, [a, b] = diff === 'hard' ? [0.3, 0.12] : [0.4, 0.2]; return f >= a ? 3 : f >= b ? 2 : 1; }
// Điểm một lần nối theo chuỗi combo
export function matchScore(combo, mult = 1) { return Math.round((10 + 5 * Math.min(10, Math.max(0, combo - 1))) * mult); }
