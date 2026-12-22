// Bắn Bong Bóng – luật thuần (không DOM): lưới lục giác, ghép 3, bóng rơi, bóng đặc biệt, quỹ đạo ngắm, nhịp hạ trần,
// sinh màn chơi / câu đố / thử thách ngày. main.js chỉ vẽ + nhận thao tác; mọi quy tắc nằm ở đây để kiểm thử bằng node.
export const R = 16, COLS = 10, ROWH = R * Math.sqrt(3), BW = COLS * 2 * R + R, W = BW;
export const LIMIT_Y = 470;          // vạch đỏ (toạ độ bàn chơi, trần ở y = 0 khi chưa hạ)
export const SX = BW / 2, SY = 522;  // bệ bắn
export const H = 580;                // chiều cao vùng bàn + bệ bắn

// ---------- Ô: số nguyên. -1 = trống; còn lại = loại * 16 + màu (15 = không màu) ----------
export const NC = 15;
export const K = { N: 0, ICE: 1, LOCK: 2, PET: 3, STONE: 4, STONE1: 5, BOMB: 6 };
export const mk = (k, c) => k * 16 + (c == null ? NC : c);
export const colOf = (v) => (v < 0 ? -1 : v & 15);
export const kindOf = (v) => (v < 0 ? -1 : v >> 4);
// bóng thường, bóng xích, bóng có thú con đều ghép theo màu; băng/đá/bom thì không
export const matchable = (v) => v >= 0 && (v >> 4 === 0 || v >> 4 === 2 || v >> 4 === 3);

// parity: hàng r lệch nửa ô nếu (r + parity) % 2 === 1; hàng lệch có COLS-1 ô
export const shifted = (r, parity) => (r + parity) % 2 === 1;
export const rowLen = (r, parity) => (shifted(r, parity) ? COLS - 1 : COLS);
export function cellPos(r, c, parity) { return { x: R + c * 2 * R + (shifted(r, parity) ? R : 0), y: R + r * ROWH }; }
const NB_S = [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]], NB_U = [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
export function neighbors(r, c, parity) {
  const d = shifted(r, parity) ? NB_S : NB_U, out = [];
  for (const [dr, dc] of d) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && cc < rowLen(rr, parity)) out.push([rr, cc]); }
  return out;
}
export const get = (g, r, c) => (g[r] ? g[r][c] : undefined);
const key = (r, c) => r * 16 + c;

// Nhóm cùng màu nối nhau từ (r,c) (chỉ tính bóng ghép được)
export function cluster(g, r, c, parity) {
  const v0 = get(g, r, c); if (!(v0 >= 0) || !matchable(v0)) return [];
  const col = colOf(v0), seen = new Set([key(r, c)]), out = [[r, c]], q = [[r, c]];
  while (q.length) {
    const [a, b] = q.pop();
    for (const [x, y] of neighbors(a, b, parity)) {
      const k = key(x, y), v = get(g, x, y);
      if (seen.has(k) || !(v >= 0) || !matchable(v) || colOf(v) !== col) continue;
      seen.add(k); out.push([x, y]); q.push([x, y]);
    }
  }
  return out;
}
// Các bóng không còn nối với hàng trên cùng (trần)
export function floating(g, parity) {
  const seen = new Set(), q = [];
  (g[0] || []).forEach((v, c) => { if (v >= 0) { seen.add(key(0, c)); q.push([0, c]); } });
  while (q.length) {
    const [a, b] = q.pop();
    for (const [x, y] of neighbors(a, b, parity)) { const k = key(x, y); if (!seen.has(k) && get(g, x, y) >= 0) { seen.add(k); q.push([x, y]); } }
  }
  const out = [];
  g.forEach((row, r) => row.forEach((v, c) => { if (v >= 0 && !seen.has(key(r, c))) out.push([r, c]); }));
  return out;
}
export function emptyRow(r, parity) { return new Array(rowLen(r, parity)).fill(-1); }
export function makeGrid(rows, colors, rand, parity = 0) {
  const g = [];
  for (let r = 0; r < rows; r++) g.push(Array.from({ length: rowLen(r, parity) }, () => Math.floor(rand() * colors)));
  return g;
}
// Một hàng mới cho chế độ vô tận / đua giờ: phần lớn bóng màu, thỉnh thoảng có băng/đá/bom theo tỉ lệ sp
export function newRow(len, colors, rand, sp = 0) {
  const row = [];
  let prev = -1;
  for (let c = 0; c < len; c++) {
    // 45% giữ màu ô bên trái → có cụm dễ đọc thay vì nhiễu ngẫu nhiên
    let col = prev >= 0 && rand() < 0.45 ? prev : Math.floor(rand() * colors);
    prev = col;
    const x = rand();
    if (sp > 0 && x < sp * 0.5) row.push(mk(K.ICE, col));
    else if (sp > 0 && x < sp * 0.75) row.push(mk(K.STONE));
    else if (sp > 0 && x < sp * 0.85) row.push(mk(K.BOMB));
    else row.push(col);
  }
  return row;
}
// Đẩy thêm một hàng mới từ trên xuống. Trả về parity mới.
export function pushRow(g, colors, rand, parity, sp = 0) {
  const np = 1 - parity; // hàng 0 mới có độ lệch ngược hàng 0 cũ
  g.unshift(newRow(rowLen(0, np), colors, rand, sp));
  return np;
}
const attached = (g, r, c, parity) => r === 0 || neighbors(r, c, parity).some(([a, b]) => get(g, a, b) >= 0);
// Ô trống (bám trần hoặc kề bóng) gần (x,y) nhất – y tính từ trần
export function snapCell(g, x, y, parity) {
  let best = null, bd = Infinity;
  const scan = (r0, r1) => {
    for (let r = Math.max(0, r0); r <= r1; r++) for (let c = 0; c < rowLen(r, parity); c++) {
      if (get(g, r, c) >= 0 || !attached(g, r, c, parity)) continue;
      const p = cellPos(r, c, parity), d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) { bd = d; best = [r, c]; }
    }
  };
  const rr = Math.round((y - R) / ROWH);
  scan(rr - 1, rr + 1);
  if (!best) scan(0, g.length);
  return best;
}
export function place(g, r, c, v, parity) {
  while (g.length <= r) g.push(emptyRow(g.length, parity));
  g[r][c] = v;
}
export function trim(g) { while (g.length && g[g.length - 1].every((v) => v < 0)) g.pop(); }
export function lowestRow(g) { for (let r = g.length - 1; r >= 0; r--) if (g[r].some((v) => v >= 0)) return r; return -1; }
export function lowestY(g, parity) { const r = lowestRow(g); return r < 0 ? 0 : cellPos(r, 0, parity).y; }
export const count = (g, f = (v) => v >= 0) => { let n = 0; for (const row of g) for (const v of row) if (f(v)) n++; return n; };
export const petsLeft = (g) => count(g, (v) => kindOf(v) === K.PET);
// Màu còn trên bàn (gồm cả màu bị băng – để có bóng phá băng); dùng để chọn bóng bắn
export function colorsLeft(g) {
  const s = new Set();
  for (const row of g) for (const v of row) if (v >= 0 && colOf(v) !== NC) s.add(colOf(v));
  return [...s].sort((a, b) => a - b);
}
// Bàn đã chạm vạch? ceil = độ hạ trần (px)
export const crossed = (g, parity, ceil) => lowestRow(g) >= 0 && lowestY(g, parity) + R + ceil > LIMIT_Y;
// Còn bao nhiêu hàng trống trước khi chạm vạch (để cảnh báo)
export const rowsToLine = (g, parity, ceil) => Math.floor((LIMIT_Y - ceil - R - lowestY(g, parity)) / ROWH);

// ---------- Kết quả một phát bắn ----------
// shot: { t: 'ball' | 'bomb' | 'rainbow' | 'line', c }
// Trả về { place, popped[[r,c,v,d]], dropped[[r,c,v]], changed[[r,c,from,to]], blasts[[r,c]], pets, hit }
export function resolve(g, r, c, parity, shot) {
  const res = { place: [r, c], popped: [], dropped: [], changed: [], blasts: [], pets: 0, hit: false, color: shot.c };
  const t = shot.t || 'ball';
  const removeSet = new Map(); // key -> [r,c,v,d]
  const kill = (a, b, d) => { const v = get(g, a, b); if (!(v >= 0) || removeSet.has(key(a, b))) return false; removeSet.set(key(a, b), [a, b, v, d]); return true; };
  if (t === 'ball' || t === 'rainbow') {
    let col = shot.c;
    if (t === 'rainbow') {
      // cầu vồng: lấy màu cho nhóm to nhất trong các bóng kề
      let best = -1, bn = 0;
      for (const [a, b] of neighbors(r, c, parity)) {
        const v = get(g, a, b); if (!(v >= 0) || !matchable(v)) continue;
        place(g, r, c, colOf(v), parity); const n = cluster(g, r, c, parity).length;
        if (n > bn) { bn = n; best = colOf(v); }
      }
      if (best >= 0) col = best;
      res.color = col;
    }
    place(g, r, c, col, parity);
    const grp = cluster(g, r, c, parity);
    if (grp.length >= 3) {
      res.hit = true;
      for (const [a, b] of grp) {
        const v = g[a][b];
        if (kindOf(v) === K.LOCK) { const to = colOf(v); res.changed.push([a, b, v, to]); g[a][b] = to; }
        else kill(a, b, Math.round(Math.hypot(a - r, b - c)));
      }
    }
  } else if (t === 'bomb') {
    place(g, r, c, mk(K.BOMB), parity);
    res.hit = true; res.blasts.push([r, c]);
    const p0 = cellPos(r, c, parity);
    for (let a = Math.max(0, r - 3); a <= r + 3 && a < g.length; a++) for (let b = 0; b < g[a].length; b++) {
      const p = cellPos(a, b, parity); if ((p.x - p0.x) ** 2 + (p.y - p0.y) ** 2 <= (R * 4.3) ** 2) kill(a, b, Math.round(Math.hypot(a - r, b - c)));
    }
  } else if (t === 'line') {
    place(g, r, c, shot.c == null ? 0 : shot.c, parity);
    res.hit = true; res.blasts.push([r, c]);
    for (let b = 0; b < g[r].length; b++) kill(r, b, Math.abs(b - c));
  }
  // hiệu ứng lan sang ô kề: băng vỡ, đá nứt/vỡ, bom trên bàn nổ dây chuyền
  const touched = new Set();
  const q = [...removeSet.values()];
  while (q.length) {
    const [a, b, , d] = q.shift();
    for (const [x, y] of neighbors(a, b, parity)) {
      const k = key(x, y); if (removeSet.has(k) || touched.has(k)) continue;
      const v = get(g, x, y); if (!(v >= 0)) continue;
      const kd = kindOf(v);
      if (kd === K.ICE) { touched.add(k); const to = colOf(v); res.changed.push([x, y, v, to]); g[x][y] = to; }
      else if (kd === K.STONE) { touched.add(k); const to = mk(K.STONE1); res.changed.push([x, y, v, to]); g[x][y] = to; }
      else if (kd === K.STONE1) { touched.add(k); if (kill(x, y, d + 1)) q.push(removeSet.get(k)); }
      else if (kd === K.BOMB) {
        touched.add(k); res.blasts.push([x, y]);
        if (kill(x, y, d + 1)) q.push(removeSet.get(k));
        for (const [u, w] of neighbors(x, y, parity)) if (kill(u, w, d + 2)) q.push(removeSet.get(key(u, w)));
      }
    }
  }
  for (const it of removeSet.values()) { g[it[0]][it[1]] = -1; res.popped.push(it); if (kindOf(it[2]) === K.PET) res.pets++; }
  if (res.popped.length) for (const [a, b] of floating(g, parity)) { const v = g[a][b]; res.dropped.push([a, b, v]); if (kindOf(v) === K.PET) res.pets++; g[a][b] = -1; }
  if (res.popped.length) res.hit = true;
  trim(g);
  return res;
}
// Hệ số điểm bóng rơi: rơi càng nhiều nhân càng to
export const dropMult = (n) => (n >= 15 ? 5 : n >= 10 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : 1);
export function scoreFor(res, combo = 0) {
  const pop = res.popped.length * 10, drop = res.dropped.length * 20 * dropMult(res.dropped.length);
  return pop + drop + res.pets * 100 + (combo > 1 && res.hit ? (combo - 1) * 25 : 0);
}

// ---------- Quỹ đạo: dùng chung cho đường ngắm và cho phát bắn thật (bắn đúng như ngắm) ----------
const HIT2 = (2 * R * 0.8) ** 2;
export function hitsAt(g, parity, x, yl) {
  const r0 = Math.max(0, Math.floor((yl - R) / ROWH) - 1);
  for (let r = r0; r <= r0 + 3 && r < g.length; r++) {
    const row = g[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] < 0) continue;
      const p = cellPos(r, c, parity);
      if ((p.x - x) ** 2 + (p.y - yl) ** 2 < HIT2) return true;
    }
  }
  return false;
}
// Trả về { pts:[x0,y0,x1,y1,...] (điểm gãy), x, y (điểm dừng), len, cell, cut (bị cắt bởi maxLen/maxB) }
export function trace(g, parity, ceil, x0, y0, ang, maxLen = Infinity, maxB = 99) {
  let x = x0, y = y0, vx = Math.cos(ang), vy = Math.sin(ang), len = 0, b = 0;
  const pts = [x0, y0], st = 3;
  for (let i = 0; i < 6000; i++) {
    let nx = x + vx * st, ny = y + vy * st;
    if (nx < R || nx > BW - R) {
      const wx = nx < R ? R : BW - R, k = (wx - x) / (vx || 1e-9), by = y + vy * k;
      if (b >= maxB) { pts.push(wx, by); return { pts, x: wx, y: by, len: len + Math.abs(k), cell: null, cut: true }; }
      pts.push(wx, by); b++; vx = -vx; nx = 2 * wx - nx;
    }
    x = nx; y = ny; len += st;
    if (y - ceil <= R) { y = ceil + R; pts.push(x, y); return { pts, x, y, len, cell: snapCell(g, x, R, parity), cut: false }; }
    if (hitsAt(g, parity, x, y - ceil)) { pts.push(x, y); return { pts, x, y, len, cell: snapCell(g, x, y - ceil, parity), cut: false }; }
    if (len >= maxLen) { pts.push(x, y); return { pts, x, y, len, cell: null, cut: true }; }
  }
  pts.push(x, y); return { pts, x, y, len, cell: snapCell(g, x, y - ceil, parity), cut: false };
}
export const AIM_MIN = -Math.PI + 0.13, AIM_MAX = -0.13;
export const clampAim = (a) => Math.max(AIM_MIN, Math.min(AIM_MAX, a));

// ---------- Độ khó ----------
// guide: độ dài đường ngắm (px, Infinity = tới đích); bounces: số lần nảy được vẽ; ghost: hiện ô bóng sẽ đậu
// miss: số phát trượt trước khi trần hạ / thêm hàng; rows: số hàng mỗi lần; tick: giây giữa hai lần hạ theo giờ (0 = không)
export const DIFF = {
  e: { colors: -1, guide: Infinity, bounces: 3, ghost: true, miss: 8, rows: 1, lvTick: 0, arcTick: 24, arcMin: 8, arcRows: 1, arcMiss: 7, timeTick: 15, timeLen: 150, shotsF: 1.3, sp: 0.5 },
  n: { colors: 0, guide: Infinity, bounces: 2, ghost: true, miss: 6, rows: 1, lvTick: 0, arcTick: 18, arcMin: 7, arcRows: 1, arcMiss: 5, timeTick: 11, timeLen: 120, shotsF: 1, sp: 1 },
  h: { colors: 1, guide: 520, bounces: 1, ghost: false, miss: 4, rows: 1, lvTick: 26, arcTick: 17, arcMin: 6, arcRows: 2, arcMiss: 4, timeTick: 8, timeLen: 90, shotsF: 0.85, sp: 1.5 }
};
// Nhịp ép (trần hạ / thêm hàng): gọi onMiss sau mỗi phát trượt, onTick theo thời gian. Trả về số hàng phải hạ.
export function pressure(cfg) { return { miss: cfg.miss, missLeft: cfg.miss, tick: cfg.tick || 0, t: cfg.tick || 0, rows: cfg.rows || 1, tickRows: cfg.tickRows || cfg.rows || 1, min: cfg.min || 0, speed: cfg.speed || 1, drops: 0 }; }
export function onMiss(p, hit) {
  if (hit) return 0;
  p.missLeft--;
  if (p.missLeft > 0) return 0;
  p.missLeft = p.miss; p.drops++;
  return p.rows;
}
export function onTick(p, dt) {
  if (!p.tick) return 0;
  p.t -= dt;
  if (p.t > 0) return 0;
  p.drops++;
  // nhanh dần: mỗi lần hạ, khoảng chờ ngắn lại (tới mức sàn)
  p.tick = Math.max(p.min || p.tick, p.tick * (p.speed || 1));
  p.t += p.tick;
  return p.tickRows;
}
// Màu của chế độ vô tận theo cấp (tăng dần theo điểm)
export function arcadeColors(diff, stage) { const base = diff === 'e' ? 3 : 4; return Math.min(diff === 'e' ? 5 : 6, base + Math.floor(stage / (diff === 'h' ? 2 : 3))); }
export const arcadeStage = (score) => Math.floor(score / 1500);

// ---------- Ngẫu nhiên có hạt giống ----------
export function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }

// ---------- Màn chơi ----------
export const LV_LEN = 120, ADV_LEN = LV_LEN, PZ_LEN = 60;
const MASKS = [
  () => true,                                                              // Bức tường
  (r, c, n) => c >= Math.floor(r / 2) && c < n - Math.floor(r / 2),       // Cái phễu
  (r, c) => r % 3 !== 2 || c % 3 === 0,                                    // Giàn giáo
  (r, c, n) => Math.abs(c - (n - 1) / 2) <= 1.2 + r * 0.9 || r < 2,        // Kim cương
  (r, c, n) => c < 3 || c >= n - 3 || r < 2,                               // Cổng thành
  (r, c) => (c + r) % 4 !== 3 || r === 0,                                  // Tấm lưới
  (r, c, n) => r < 3 || (c > 1 && c < n - 2 && r < 7),                     // Cây nấm
  (r, c, n) => r < 2 || c % 3 !== 1,                                       // Rèm cửa
  (r, c, n, h) => r < 2 || Math.abs(c - (n - 1) / 2) >= (r - 1) * 0.7,     // Chữ V
  (r, c, n, h) => r === 0 || (r < h - 1 ? (c < 2 || c >= n - 2 || r % 4 === 0) : true), // Hộp quà
  (r, c, n) => r < 2 || (c + Math.floor(r / 2)) % 5 < 3,                   // Bậc thang
  (r, c, n, h) => r < 1 || Math.hypot(c - (n - 1) / 2, (r - h / 2) * 1.15) < h / 2 + 0.6 // Mặt trăng
];
export const MASK_NAMES = [['Bức tường', 'Wall'], ['Cái phễu', 'Funnel'], ['Giàn giáo', 'Scaffold'], ['Viên kim cương', 'Diamond'], ['Cổng thành', 'Gate'], ['Tấm lưới', 'Net'], ['Cây nấm', 'Mushroom'], ['Rèm cửa', 'Curtain'], ['Thung lũng', 'Valley'], ['Hộp quà', 'Gift box'], ['Bậc thang', 'Stairs'], ['Mặt trăng', 'Moon']];
// Bảng tinh chỉnh tay cho 24 màn đầu: [hình, số màu, số hàng, mục tiêu]; sau đó sinh theo công thức
const TABLE = [
  [0, 3, 5, 'clear'], [1, 3, 6, 'clear'], [3, 3, 6, 'clear'], [5, 3, 7, 'pets'], [4, 3, 7, 'clear'], [2, 3, 7, 'score'],
  [6, 4, 7, 'clear'], [7, 4, 7, 'pets'], [8, 4, 8, 'clear'], [10, 4, 8, 'score'], [11, 4, 8, 'pets'], [9, 4, 8, 'clear'],
  [1, 4, 8, 'clear'], [3, 4, 9, 'pets'], [0, 4, 8, 'score'], [5, 4, 9, 'clear'], [4, 4, 9, 'pets'], [6, 4, 9, 'clear'],
  [7, 4, 9, 'clear'], [10, 5, 9, 'pets'], [2, 5, 9, 'score'], [8, 5, 9, 'clear'], [11, 5, 10, 'pets'], [9, 5, 10, 'clear']
];
// Bóng đặc biệt xuất hiện dần: băng từ màn 9, đá từ 17, bom từ 25, xích từ 33
export const INTRO = { ice: 8, stone: 16, bomb: 24, lock: 32 };
export function levelSpec(n) {
  const t = TABLE[n];
  const mask = t ? t[0] : (n * 7 + Math.floor(n / 12)) % MASKS.length;
  const colors = t ? t[1] : n < 40 ? 5 : n < 70 ? (n % 3 === 0 ? 5 : 6) : 6;
  const rows = t ? t[2] : Math.min(11, 9 + Math.floor((n - 24) / 25) + (n % 4 === 0 ? 1 : 0));
  const goal = t ? t[3] : ['clear', 'pets', 'clear', 'score', 'pets', 'clear'][n % 6];
  const lvl = Math.min(1, n / 100);
  return {
    n, mask, colors, rows, goal,
    ice: n >= INTRO.ice ? 0.05 + lvl * 0.08 : 0,
    stone: n >= INTRO.stone ? 2 + Math.floor(lvl * 5) : 0,
    bomb: n >= INTRO.bomb ? 1 + (n % 3 === 0 ? 1 : 0) : 0,
    lock: n >= INTRO.lock ? 0.04 + lvl * 0.06 : 0,
    pets: goal === 'pets' ? 3 + Math.min(5, Math.floor(n / 15)) : n >= 6 && n % 2 ? 1 : 0,
    factor: Math.max(1.18, 1.6 - n * 0.0045) // phát bắn = máy tham lam × hệ số (giảm dần theo màn)
  };
}
export function buildBoard(sp, r) {
  const g = [], M = MASKS[sp.mask % MASKS.length];
  for (let row = 0; row < sp.rows; row++) {
    const len = rowLen(row, 0);
    g.push(Array.from({ length: len }, (_, c) => (M(row, c, len, sp.rows) ? (r() < 0.55 && row > 0 ? (row + Math.floor(c / 3)) % sp.colors : Math.floor(r() * sp.colors)) : -1)));
  }
  for (const [a, b] of floating(g, 0)) g[a][b] = -1;
  trim(g);
  const cells = []; g.forEach((row, a) => row.forEach((v, b) => { if (v >= 0) cells.push([a, b]); }));
  const pickCell = (minRow) => { for (let k = 0; k < 40; k++) { const [a, b] = cells[Math.floor(r() * cells.length)]; if (a >= minRow && kindOf(g[a][b]) === 0) return [a, b]; } return null; };
  for (let i = 0; i < sp.pets; i++) { const p = pickCell(Math.floor(g.length / 3)); if (p) g[p[0]][p[1]] = mk(K.PET, g[p[0]][p[1]]); }
  for (let i = 0; i < sp.stone; i++) { const p = pickCell(1); if (p) g[p[0]][p[1]] = mk(K.STONE); }
  for (let i = 0; i < sp.bomb; i++) { const p = pickCell(2); if (p) g[p[0]][p[1]] = mk(K.BOMB); }
  for (const [a, b] of cells) {
    const v = g[a][b]; if (kindOf(v) !== 0) continue;
    const x = r();
    if (x < sp.ice) g[a][b] = mk(K.ICE, v); else if (x < sp.ice + sp.lock) g[a][b] = mk(K.LOCK, v);
  }
  return g;
}
// Máy chơi tham lam (bỏ qua đường bay) để ước lượng số phát cần. queue: mảng màu cố định (câu đố) hoặc null (rút theo màu còn lại)
export function simulate(g0, colors, seed = 1, opts = {}) {
  const r = rng(seed * 31 + 7), g = g0.map((x) => x.slice()), cap = opts.cap || 260, goal = opts.goal || 'clear';
  const drawn = [];
  const pick = () => { const left = colorsLeft(g); const c = left.length ? left[Math.floor(r() * left.length)] : Math.floor(r() * colors); drawn.push(c); return c; };
  let shots = 0, score = 0, combo = 0, cur = pick(), next = pick();
  const done = () => (goal === 'pets' ? petsLeft(g) === 0 : goal === 'score' ? score >= (opts.target || Infinity) : count(g) === 0);
  while (!done() && shots < cap) {
    let best = null;
    for (const col of cur === next ? [cur] : [cur, next]) {
      for (let row = 0; row <= g.length; row++) for (let c = 0; c < rowLen(row, 0); c++) {
        if (get(g, row, c) >= 0 || !attached(g, row, c, 0)) continue;
        // ô có ít nhất một bóng cùng màu kề bên mới cần thử giải chi tiết
        const nb = neighbors(row, c, 0);
        let same = 0, spec = 0;
        for (const [a, b] of nb) { const v = get(g, a, b); if (v >= 0) { if (matchable(v) && colOf(v) === col) same++; else if (!matchable(v)) spec++; } }
        let gain;
        if (same >= 1) {
          const t = g.map((x) => x.slice()), res = resolve(t, row, c, 0, { t: 'ball', c: col });
          gain = res.hit ? res.popped.length + res.dropped.length * 1.5 + res.pets * 4 + res.changed.length * 0.6 : same * 0.4;
        } else gain = spec * 0.15 - row * 0.01;
        if (!best || gain > best.gain) best = { row, c, col, gain };
      }
    }
    if (!best) break;
    if (best.col !== cur) [cur, next] = [next, cur];
    const res = resolve(g, best.row, best.c, 0, { t: 'ball', c: cur }); shots++;
    combo = res.hit ? combo + 1 : 0; score += scoreFor(res, combo);
    cur = next; next = opts.queue ? (opts.queue[shots + 1] ?? 0) : pick();
  }
  return opts.full ? { shots, score, drawn, ok: done() } : shots;
}

// Máy chơi "có hình học": quét góc ngắm thật (trace) như người chơi, chọn phát tốt nhất. Dùng để định số phát của màn
// (bảng LV_PAR dưới đây được tính sẵn bằng hàm này) và để tạo hàng bóng câu đố chắc chắn giải được.
export function geoPlay(g0, colors, seed = 1, opts = {}) {
  const r = rng(seed * 131 + 17), g = g0.map((x) => x.slice()), cap = opts.cap || 200, goal = opts.goal || 'clear', N = opts.angles || 140, parity = 0;
  const drawn = [], trail = [];
  const pick = () => { const l = colorsLeft(g); const c = l.length ? l[Math.floor(r() * l.length)] : Math.floor(r() * colors); drawn.push(c); return c; };
  let qi = 2, shots = 0, score = 0, combo = 0, cur = opts.queue ? opts.queue[0] ?? 0 : pick(), next = opts.queue ? opts.queue[1] ?? 0 : pick();
  const done = () => (goal === 'pets' ? petsLeft(g) === 0 : goal === 'score' ? score >= (opts.target || Infinity) : count(g) === 0);
  while (!done() && shots < cap) {
    let best = null;
    for (const [ci, col] of cur === next ? [[0, cur]] : [[0, cur], [1, next]]) {
      let lastCell = '';
      for (let i = 0; i <= N; i++) {
        const a = AIM_MIN + (AIM_MAX - AIM_MIN) * i / N;
        const tr = trace(g, parity, 0, SX, SY, a); if (!tr.cell) continue;
        const ck = tr.cell[0] * 16 + tr.cell[1]; if (ck === lastCell) continue; lastCell = ck;
        let same = 0; for (const [a2, b] of neighbors(tr.cell[0], tr.cell[1], parity)) { const v = get(g, a2, b); if (matchable(v) && colOf(v) === col) same++; }
        let gain;
        if (same) { const t = g.map((x) => x.slice()), res = resolve(t, tr.cell[0], tr.cell[1], parity, { t: 'ball', c: col }); gain = res.hit ? res.popped.length + res.dropped.length * 1.5 + res.pets * 4 + res.changed.length * 0.5 : same * 0.4 - tr.cell[0] * 0.03; }
        else gain = -tr.cell[0] * 0.03;
        if (!best || gain > best.gain) best = { gain, ci, cell: tr.cell };
      }
    }
    if (!best) break;
    if (best.ci === 1) [cur, next] = [next, cur];
    const res = resolve(g, best.cell[0], best.cell[1], parity, { t: 'ball', c: cur }); shots++;
    combo = res.hit ? combo + 1 : 0; score += scoreFor(res, combo); trail.push(score);
    cur = next;
    if (opts.queue) next = opts.queue[qi++] ?? 0;
    else { next = pick(); if (!opts.noFix) { const l = colorsLeft(g); if (l.length) { if (!l.includes(cur)) cur = l[Math.floor(r() * l.length)]; if (!l.includes(next)) next = l[Math.floor(r() * l.length)]; } } }
  }
  return { shots, score, drawn, trail, ok: done() };
}
// Màn chơi n (0..LV_LEN-1) hoặc màn ngày (seed) → { g, colors, goal, target, shots, par, spec }
// Số phát = số phát máy "có hình học" cần (LV_PAR, tính sẵn) × hệ số rộng rãi ở màn đầu, chặt dần về sau.
export const lvFactor = (n) => Math.max(1.15, 1.5 - n * 0.003);
const LV_CACHE = new Map();
export function levelBoard(n, seed) {
  const sp = levelSpec(n), r = rng(seed || n * 7349 + 11);
  if (seed) { sp.mask = seed % MASKS.length; sp.goal = ['clear', 'pets', 'score'][(seed >>> 3) % 3]; sp.pets = sp.goal === 'pets' ? 5 : 0; }
  let g = buildBoard(sp, r);
  if (count(g) < 12) g = buildBoard({ ...sp, mask: 0 }, r);
  return { g, sp };
}
export function genLevel(n, seed, preset) {
  const k = n + ':' + (seed || 0);
  if (!LV_CACHE.has(k)) {
    const { g, sp } = levelBoard(n, seed);
    let par, target = 0;
    const t = preset ? [preset.par, preset.target] : seed ? null : LV_PAR[n];
    if (t != null) { par = Array.isArray(t) ? t[0] : t; target = Array.isArray(t) ? t[1] : 0; }
    else {
      const run = geoPlay(g, sp.colors, 2, { goal: sp.goal === 'score' ? 'clear' : sp.goal, angles: 44 });
      par = run.shots;
      if (sp.goal === 'score') { target = Math.max(300, Math.round(run.score * 0.7 / 50) * 50); par = run.trail.findIndex((x) => x >= target) + 1 || run.shots; }
    }
    const shots = Math.ceil(par * (seed ? 1.35 : lvFactor(n))) + 2;
    LV_CACHE.set(k, { g, colors: sp.colors, goal: sp.goal, target, shots, par, spec: sp, pets: petsLeft(g) });
  }
  const c = LV_CACHE.get(k);
  return { ...c, g: c.g.map((x) => x.slice()) };
}
export function advLevel(n) { return genLevel(n); }
// Câu đố: bàn nhỏ, hàng bóng bắn cố định biết trước (PZ_Q – lời giải của máy có hình học), số phát vừa khít
const pzSpec = (n) => ({ mask: (n * 5 + 3) % MASKS.length, colors: n < 10 ? 3 : n < 35 ? 4 : 5, rows: Math.min(8, 4 + Math.floor(n / 12)), pets: 0, stone: n >= 15 ? 1 + (n % 3) : 0, bomb: n >= 25 && n % 2 ? 1 : 0, ice: n >= 8 ? 0.08 : 0, lock: n >= 40 ? 0.08 : 0 });
export const puzzleColors = (n) => pzSpec(n).colors;
export function puzzleBoard(n) {
  const r = rng(n * 9973 + 5), sp = pzSpec(n);
  let g = buildBoard(sp, r);
  if (count(g) < 10) g = buildBoard({ ...sp, mask: 0 }, r);
  return g;
}
export const pzSlack = (n) => (n < 10 ? 6 : n < 25 ? 5 : n < 45 ? 4 : 3);
export function puzzleLevel(n) {
  const g = puzzleBoard(n), q = (PZ_Q[n] || '0').split('').map(Number), par = q.length - 1, slack = pzSlack(n);
  const queue = q.slice(); for (let i = 0; queue.length < par + slack + 4; i++) queue.push(q[i % q.length]);
  return { g, colors: puzzleColors(n), goal: 'clear', target: 0, shots: par + slack, queue, spec: pzSpec(n), pets: 0, par };
}
// Sao: còn nhiều phát → nhiều sao
export const advStars = (left, total) => (left >= total * 0.35 ? 3 : left >= total * 0.15 ? 2 : 1);
export const puzzleStars = (left, slack) => (left >= Math.ceil(slack / 2) ? 3 : left >= 1 ? 2 : 1);
// Phần thưởng bóng đặc biệt: đầy thanh năng lượng sau METER điểm bóng (nổ + rơi)
export const METER = 36;
export const BOOSTS = ['bomb', 'rainbow', 'line', 'aim'];
// [bảng tính sẵn – sinh bằng geoPlay, xem tests/ban-bong.test.js]
export const LV_PAR = [15,23,15,7,17,[11,1650],21,9,15,[8,1100],11,18,19,17,[13,1700],28,11,20,40,6,[26,1750],21,16,29,50,21,36,[12,2050],29,21,19,22,22,[17,1600],28,58,48,2,41,[21,1900],37,65,27,25,36,[18,1050],36,33,26,25,31,[11,1100],17,65,31,29,66,[22,2100],40,37,43,43,50,[18,2150],21,41,24,24,31,[15,1050],24,33,48,22,47,[32,2400],20,44,55,22,69,[60,2000],28,65,35,28,42,[20,1900],52,42,33,32,71,[6,1900],33,49,32,27,21,[33,2900],32,61,62,44,37,[35,2900],30,28,67,8,43,[9,1350],20,32,51,15,62,[41,2550],39,51];
export const PZ_Q = ["002202110222","02110200","02010022112122","010020102","10122","111002100","1010112","2000112020011","212022100000","200001001","0203123120010","01130222233","110112013332222","123003012122","1032031220","2201032311","213002311320300","312230313133","323311202210212","0010001002110013133012033","023122012300033","01103223011300","1120111210302002","1131231100000","2031221113303000","220211021303311","2111202010022","3133110222120000331221","310321021101","033120233302231111","0310032003323","011302303121111203333","11302221311001331001","12301023222131013103003","2011201000","3422323213134341202234100","43040121343312343300244201","432011420041302232223","412210012344404444","003420231002211","024213012404020231321111","2404134330122102440242114","1330204042234033","331133402424421231033421441404422000","32033214240322413420300324322","2213014342041122232414001120303","402321041203433401012141110300000","3134343130032400","424100322320321011410333","12130043420212210013","022214330304240003313020","2410033424020041411331004444","133000143012213212444242431","341344341342301241241004400","3001313310400024","23114341403343310334042224","442414012244221040422323321","441200400430041342304000","13341404013240210343431421022","003342011400124240244"];
