// Xếp Gạch Rơi – lõi luật chơi thuần (không dùng DOM) để chạy trong trình duyệt lẫn kiểm thử bằng node.
// Bàn 10 cột × 20 hàng nhìn thấy + 4 hàng ẩn phía trên (khối xuất hiện ở đó). Hàng y = 0 là hàng ẩn trên cùng.
export const W = 10, H = 20, HID = 4, ROWS = H + HID;

// 7 khối 4 ô, tọa độ [x, y] (y hướng xuống) trong khung 4×4 (I, O) hoặc 3×3.
const BASE = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]],
  O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]]
};
export const KINDS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
const rot = (cs, n) => cs.map(([x, y]) => [n - 1 - y, x]);
export const SHAPES = {};
for (const k of KINDS) {
  const n = k === 'I' || k === 'O' ? 4 : 3, r = [BASE[k]];
  for (let i = 1; i < 4; i++) r.push(k === 'O' ? BASE[k] : rot(r[i - 1], n));
  SHAPES[k] = r;
}

// ---- số ngẫu nhiên có hạt giống (để thử thách hằng ngày giống nhau cho mọi người) ----
export function rng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Túi 7 khối: mỗi lượt 7 khối đều ra đúng một lần theo thứ tự xáo trộn.
export function bag(rand = Math.random) {
  const a = KINDS.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function emptyBoard() { return Array.from({ length: ROWS }, () => Array(W).fill(null)); }
export function cells(p) { return SHAPES[p.k][p.r].map(([x, y]) => [p.x + x, p.y + y]); }
export function fits(board, p) {
  for (const [x, y] of SHAPES[p.k][p.r]) {
    const bx = p.x + x, by = p.y + y;
    if (bx < 0 || bx >= W || by >= ROWS) return false;
    if (by >= 0 && board[by][bx]) return false;
  }
  return true;
}
// Khối mới: I/J/L/S/Z/T nằm cột 3–5 (I: 3–6), O cột 4–5, ngay trên mép bàn nhìn thấy.
export function spawnPiece(k) { return { k, r: 0, x: 3, y: HID - 2 }; }
export function tryMove(board, p, dx, dy) { const n = { ...p, x: p.x + dx, y: p.y + dy }; return fits(board, n) ? n : null; }
export function dropDistance(board, p) { let d = 0; while (fits(board, { ...p, y: p.y + d + 1 })) d++; return d; }

// ---- Bảng đá tường (hệ xoay tiêu chuẩn hiện đại). Số liệu gốc y hướng lên → đổi dấu y. ----
const K = (a) => a.map(([x, y]) => [x, -y]);
const KICK = {
  '01': K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]), '10': K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
  '12': K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]), '21': K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
  '23': K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]), '32': K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
  '30': K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]), '03': K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]])
};
const KICK_I = {
  '01': K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]), '10': K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
  '12': K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]), '21': K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
  '23': K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]), '32': K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
  '30': K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]), '03': K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]])
};
const KICK_180 = {
  '02': K([[0, 0], [0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0]]), '20': K([[0, 0], [0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]]),
  '13': K([[0, 0], [1, 0], [1, 2], [1, 1], [0, 2], [0, 1]]), '31': K([[0, 0], [-1, 0], [-1, 2], [-1, 1], [0, 2], [0, 1]])
};
export function kicksFor(k, from, to) {
  if (k === 'O') return [[0, 0]];
  if ((from - to + 4) % 4 === 2) return KICK_180['' + from + to];
  return (k === 'I' ? KICK_I : KICK)['' + from + to];
}
// Xoay dir = 1 (phải), -1 (trái), 2 (nửa vòng). Trả { p, kick } hoặc null.
export function rotatePiece(board, p, dir) {
  if (p.k === 'O') return null;
  const to = (p.r + dir + 4) % 4, ks = kicksFor(p.k, p.r, to);
  for (let i = 0; i < ks.length; i++) {
    const n = { k: p.k, r: to, x: p.x + ks[i][0], y: p.y + ks[i][1] };
    if (fits(board, n)) return { p: n, kick: i };
  }
  return null;
}
export function tryRotate(board, p, dir = 1) { const r = rotatePiece(board, p, dir); return r ? r.p : null; }

// T-spin: quy tắc 3 góc. Đủ (full) khi hai góc phía mũi khối T đều kín, hoặc khi phải dùng phép đá thứ 5 (đá xa); còn lại là mini.
const CORN = [[0, 0], [2, 0], [2, 2], [0, 2]];
const FRONT = [[0, 1], [1, 2], [2, 3], [3, 0]];
export function tspinType(board, p, farKick) {
  if (p.k !== 'T') return null;
  const occ = CORN.map(([cx, cy]) => { const x = p.x + cx, y = p.y + cy; return x < 0 || x >= W || y >= ROWS || (y >= 0 && !!board[y][x]); });
  if (occ.filter(Boolean).length < 3) return null;
  const [a, b] = FRONT[p.r];
  return (occ[a] && occ[b]) || farKick ? 'full' : 'mini';
}

// ---- Điểm & sát thương theo chuẩn hiện đại ----
export const LINE_SCORE = [0, 100, 300, 500, 800];
const SPIN_SCORE = { full: [400, 800, 1200, 1600], mini: [100, 200, 400, 400] };
const PC_SCORE = [0, 800, 1200, 1800, 2000];
const ATK = { none: [0, 0, 1, 2, 4], full: [0, 2, 4, 6, 6], mini: [0, 0, 1, 1, 1] };
export const COMBO_ATK = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5];
// Điểm một lần khóa khối (chưa nhân cấp): { base, b2bApplied, difficult }
export function clearScore(lines, spin, b2bActive) {
  let base = spin ? SPIN_SCORE[spin][lines] : LINE_SCORE[lines];
  const difficult = lines > 0 && (lines === 4 || !!spin);
  const b2b = difficult && b2bActive;
  if (b2b) base = Math.floor(base * 1.5);
  return { base, b2b, difficult };
}
export function attackFor(lines, spin, b2b, combo, pc) {
  if (!lines) return 0;
  let a = ATK[spin || 'none'][lines];
  if (b2b) a += 1;
  a += COMBO_ATK[Math.min(combo, COMBO_ATK.length - 1)] || 0;
  if (pc) a += 10;
  return a;
}
export function pcBonus(lines, b2bQuad) { return b2bQuad ? 3200 : PC_SCORE[lines] || 0; }

// Thời gian rơi một ô (giây) theo cấp, đường cong chuẩn; ≤ 1/1200 giây coi như 20G (rơi ngay xuống đáy).
export function gravity(level) { const L = Math.max(1, level); return Math.pow(Math.max(0.0001, 0.8 - (L - 1) * 0.007), L - 1); }
export function levelFor(lines, start, per = 10) { return start + Math.floor(lines / per); }
export const G20 = 1 / 1200;

// Các chế độ chơi (cấu hình cho Game). id trùng tên chế độ lưu điểm.
export const MODES = {
  easy: { kind: 'marathon', startLevel: 1, goalLines: 150, maxLevel: 7, lockDelay: 0.75, levelLines: 15 },
  normal: { kind: 'marathon', startLevel: 1, goalLines: 150, maxLevel: 20 },
  hard: { kind: 'marathon', startLevel: 8, goalLines: 150, maxLevel: 22, levelLines: 8, preview: 3 },
  endless: { kind: 'marathon', startLevel: 1, maxLevel: 40, master: true },
  sprint20: { kind: 'sprint', startLevel: 1, fixedLevel: true, goalLines: 20 },
  sprint: { kind: 'sprint', startLevel: 1, fixedLevel: true, goalLines: 40 },
  ultra: { kind: 'ultra', startLevel: 1, fixedLevel: true, timeLimit: 120 },
  dig: { kind: 'dig', startLevel: 1, fixedLevel: true, dig: { total: 10, visible: 10, messy: 1 } },
  dig40: { kind: 'dig', startLevel: 1, fixedLevel: true, dig: { total: 40, visible: 10, messy: 1 } },
  'surv-e': { kind: 'survival', startLevel: 1, rise: { i0: 9, min: 3.5, decay: 0.985, messy: 0.15 }, levelEvery: 45, maxLevel: 10 },
  'surv-n': { kind: 'survival', startLevel: 2, rise: { i0: 6, min: 2, decay: 0.98, messy: 0.3 }, levelEvery: 30, maxLevel: 16 },
  'surv-h': { kind: 'survival', startLevel: 5, rise: { i0: 4, min: 1.1, decay: 0.975, messy: 0.5 }, levelEvery: 20, maxLevel: 20 },
  daily: { kind: 'daily', startLevel: 4, fixedLevel: true, timeLimit: 120, cheese: 4 },
  zen: { kind: 'zen', startLevel: 1, noGravity: true, zen: true },
  vs: { kind: 'vs', startLevel: 3, levelEvery: 40, maxLevel: 14, garbageCap: 8 }
};

const DEF = { startLevel: 1, levelLines: 10, maxLevel: 20, lockDelay: 0.5, moveLimit: 15, preview: 5, hold: true, sdf: 20, are: 0, garbageCap: 8 };

// ---- Một ván chơi ----
export class Game {
  constructor(cfg = {}) {
    this.cfg = Object.assign({}, DEF, cfg);
    const seed = this.cfg.seed != null ? this.cfg.seed : (Math.random() * 4294967296) >>> 0;
    this.seed = seed; this.rand = rng(seed); this.grand = rng(seed ^ 0x5bd1e995);
    this.board = emptyBoard(); this.queue = []; this.events = []; this.pending = []; this.outbox = 0;
    this.hold = null; this.canHold = true; this.cur = null;
    this.score = 0; this.lines = 0; this.pieces = 0; this.time = 0; this.attack = 0; this.received = 0;
    this.b2b = -1; this.combo = -1; this.maxCombo = 0; this.maxB2b = 0;
    this.st = { tss: 0, tsd: 0, tst: 0, mini: 0, quad: 0, pc: 0, single: 0, double: 0, triple: 0, holds: 0, tspin: 0, dig: 0 };
    this.over = false; this.won = false; this.reason = ''; this.ver = 0; this.spawnN = 0;
    this.level = this.cfg.startLevel; this.acc = 0; this.lockT = 0; this.moves = 0; this.lowest = 0; this.spin = null; this.areT = 0;
    this.buffer = { rot: 0, hold: false }; this.digLeft = 0; this.digAdded = 0; this.riseT = 0; this.riseI = 0; this.holeCol = Math.floor(this.grand() * W);
    if (this.cfg.queue) this.queue = this.cfg.queue.slice();
    if (this.cfg.board) { this.loadBoard(this.cfg.board); this.ver++; }
    if (this.cfg.cheese) this.addGarbage(this.cfg.cheese, -1, 1, true);
    if (this.cfg.dig) this.refillDig();
    if (this.cfg.rise) this.riseI = this.cfg.rise.i0;
    this.refill();
    this.spawnNext();
  }
  emit(type, d) { const e = d || {}; e.type = type; this.events.push(e); if (this.events.length > 200) this.events.splice(0, 100); return e; }
  // bàn đặt sẵn: mảng chuỗi từ dưới lên, '#' = ô kín (gạch rác), '.' = trống
  loadBoard(rows) {
    rows.forEach((s, i) => { const y = ROWS - 1 - i; for (let x = 0; x < W; x++) this.board[y][x] = s[x] === '.' || s[x] === ' ' ? null : (KINDS.includes(s[x]) ? s[x] : 'G'); });
  }
  refill() {
    if (this.cfg.queue && !this.cfg.queueLoop) { if (this.cfg.queueThen === 'bag') while (this.queue.length < 14) this.queue.push(...bag(this.rand)); return; }
    while (this.queue.length < 14) this.queue.push(...(this.cfg.queueLoop ? this.cfg.queue : bag(this.rand)));
  }
  get active() { return !!this.cur && !this.over; }
  get g20() { return !this.cfg.noGravity && gravity(this.level) <= G20; }
  lockDelay() {
    let d = this.cfg.lockDelay;
    if (this.cfg.master && this.level > 20) d = Math.max(0.17, 0.5 - (this.level - 20) * 0.025);
    return d;
  }
  spawnNext(fromHold) {
    this.refill();
    if (!this.queue.length) { this.finish(false, 'pieces'); return; }
    const k = fromHold || this.queue.shift();
    this.refill();
    this.place(spawnPiece(k));
    if (this.over) return;
    if (!fromHold) {
      // IRS/IHS: phím xoay/giữ bấm trong lúc chờ khối mới (đếm ngược, độ trễ xuất hiện) được áp dụng ngay khi khối ra
      const b = this.buffer;
      if (b.hold && this.cfg.hold && this.canHold) { b.hold = false; this.doHold(true); if (this.over) return; }
      if (b.rot) { const r = b.rot; b.rot = 0; this.rotate(r, true); }
    }
    this.emit('spawn', { k: this.cur.k });
  }
  // áp dụng phím đã bấm trước khi ván bắt đầu (lúc đếm ngược)
  applyBuffer() {
    const b = this.buffer;
    if (b.hold && this.cfg.hold && this.canHold && this.active) { b.hold = false; this.doHold(true); }
    if (b.rot && this.active) { const r = b.rot; b.rot = 0; this.rotate(r, true); }
    b.hold = false; b.rot = 0;
  }
  place(p) {
    if (!fits(this.board, p)) { this.cur = null; this.topOut('block', p.k); return; }
    const n = tryMove(this.board, p, 0, 1); if (n) p = n; // khối rơi xuống một hàng ngay khi xuất hiện
    this.cur = p; this.spawnN++; this.acc = 0; this.lockT = 0; this.moves = 0; this.lowest = p.y; this.spin = null;
    if (this.g20) this.sonic();
  }
  grounded() { return !!this.cur && !fits(this.board, { ...this.cur, y: this.cur.y + 1 }); }
  sonic() { const d = dropDistance(this.board, this.cur); if (d) { this.cur = { ...this.cur, y: this.cur.y + d }; this.spin = null; this.newLow(); } return d; }
  newLow() { if (this.cur.y > this.lowest) { this.lowest = this.cur.y; this.moves = 0; this.lockT = 0; } }
  afterMove() {
    if (this.g20) this.sonic();
    if (this.grounded()) {
      this.moves++;
      if (this.moves <= this.cfg.moveLimit) this.lockT = 0;
      else this.lockNow();
    }
  }
  move(dx) {
    if (!this.active) return false;
    const n = tryMove(this.board, this.cur, dx, 0); if (!n) return false;
    this.cur = n; this.spin = null; this.emit('move', { dx }); this.afterMove(); return true;
  }
  // dời hết cỡ (ARR = 0)
  slide(dx) { let k = 0; while (this.active && tryMove(this.board, this.cur, dx, 0) && k < W) { this.cur = { ...this.cur, x: this.cur.x + dx }; k++; } if (k) { this.spin = null; this.emit('move', { dx, n: k }); this.afterMove(); } return k; }
  rotate(dir, irs) {
    if (!this.active) return false;
    if (dir === 2 && !this.cfg.allow180 && !irs) return false;
    const res = rotatePiece(this.board, this.cur, dir); if (!res) { if (this.cur.k !== 'O') this.emit('rotfail'); return false; }
    this.cur = res.p;
    this.spin = this.cur.k === 'T' ? tspinType(this.board, this.cur, dir !== 2 && res.kick === 4) : null;
    this.emit('rotate', { dir, kick: res.kick, spin: this.spin, irs: !!irs });
    this.afterMove(); return true;
  }
  softStep() { if (!this.active) return false; const n = tryMove(this.board, this.cur, 0, 1); if (!n) return false; this.cur = n; this.spin = null; this.score += 1; this.newLow(); return true; }
  hardDrop() {
    if (!this.active) return false;
    const from = this.cur, d = dropDistance(this.board, this.cur);
    if (d) { this.cur = { ...this.cur, y: this.cur.y + d }; this.spin = null; }
    this.score += 2 * d;
    this.emit('hard', { d, from, to: this.cur });
    this.lock(); return true;
  }
  doHold(ihs) {
    if (!this.active || !this.cfg.hold) return false;
    if (!this.canHold) { this.emit('holdfail'); return false; }
    const k = this.cur.k, h = this.hold;
    this.hold = k; this.canHold = false; this.st.holds++;
    this.emit('hold', { k, ihs: !!ihs });
    if (h) this.spawnNext(h); else this.spawnNext();
    this.canHold = false;
    return true;
  }
  lockNow() { if (this.active) this.lock(); }
  lock() {
    const p = this.cur, cs = cells(p), b = this.board;
    let above = 0;
    for (const [x, y] of cs) { if (y < 0) { above++; continue; } b[y][x] = p.k; if (y < HID) above++; }
    this.cur = null; this.pieces++; this.canHold = true;
    if (above === 4) { this.emit('lock', { cells: cs, k: p.k, lines: 0 }); return this.topOut('lock'); }
    const rows = [];
    let garbRows = 0;
    for (let y = 0; y < ROWS; y++) if (b[y].every((c) => c)) { rows.push(y); if (b[y].includes('G')) garbRows++; }
    const n = rows.length, spin = this.spin, rowCells = rows.map((y) => b[y].slice());
    this.ver++;
    for (const y of rows) { b.splice(y, 1); b.unshift(Array(W).fill(null)); }
    const pc = n > 0 && b.every((r) => r.every((c) => !c));
    const lvl = this.level;
    const sc = clearScore(n, spin, this.b2b >= 0);
    let gained = sc.base * lvl;
    if (n) {
      if (sc.difficult) this.b2b++; else this.b2b = -1;
      this.combo++;
      if (this.combo > 0) gained += 50 * this.combo * lvl;
      if (pc) { gained += pcBonus(n, n === 4 && sc.b2b) * lvl; this.st.pc++; }
      this.maxCombo = Math.max(this.maxCombo, this.combo); this.maxB2b = Math.max(this.maxB2b, this.b2b);
      if (spin === 'full') { this.st.tspin++; this.st[['', 'tss', 'tsd', 'tst', 'tst'][n]]++; } else if (spin === 'mini') { this.st.mini++; this.st.tspin++; }
      else this.st[['', 'single', 'double', 'triple', 'quad'][n]]++;
      this.st.dig += garbRows;
    } else {
      this.combo = -1;
      if (spin === 'mini') this.st.mini++;
    }
    this.score += gained;
    let atk = attackFor(n, spin, sc.b2b, Math.max(0, this.combo), pc);
    this.attack += atk;
    // sát thương trước hết dùng để triệt tiêu rác đang chờ, phần dư mới gửi đi
    while (atk > 0 && this.pending.length) { const g = this.pending[0], c = Math.min(atk, g.n); g.n -= c; atk -= c; if (!g.n) this.pending.shift(); }
    this.outbox += atk;
    const ev = this.emit('lock', { cells: cs, k: p.k, lines: n, rows, rowCells, spin, b2b: sc.b2b, b2bCount: this.b2b, combo: this.combo, pc, gained, attack: atk, difficult: sc.difficult });
    if (n) {
      this.lines += n;
      if (!this.cfg.fixedLevel && !this.cfg.levelEvery) {
        const nl = Math.min(this.cfg.maxLevel, levelFor(this.lines, this.cfg.startLevel, this.cfg.levelLines));
        if (nl > this.level) { this.level = nl; this.emit('level', { level: nl }); }
      }
    } else if (this.pending.length) this.applyPending();
    if (this.over) return;
    if (this.cfg.dig) { this.digLeft -= garbRows; this.refillDig(); if (this.st.dig >= this.cfg.dig.total) return this.finish(true, 'dig'); }
    if (this.cfg.goalLines && this.lines >= this.cfg.goalLines) return this.finish(true, 'lines');
    if (this.cfg.check) { const r = this.cfg.check(this, ev); if (r) return this.finish(r === 'win', r); }
    if (this.over) return;
    if (this.cfg.are > 0) { this.areT = this.cfg.are; return; }
    this.spawnNext();
  }
  refillDig() {
    const d = this.cfg.dig;
    while (this.digLeft < d.visible && this.digAdded < d.total) { this.addGarbage(1, -1, d.messy, true); this.digLeft++; this.digAdded++; }
  }
  // thêm n hàng rác từ đáy (lỗ ở cột col; col < 0 → tự chọn, messy = xác suất đổi cột lỗ mỗi hàng)
  addGarbage(n, col, messy = 0, silent) {
    if (n <= 0) return;
    const b = this.board;
    for (let i = 0; i < n; i++) {
      if (col >= 0) this.holeCol = col;
      else if (messy >= 1 || this.grand() < messy) { let c; do c = Math.floor(this.grand() * W); while (c === this.holeCol && W > 1); this.holeCol = c; }
      const top = b.shift();
      if (top.some((c) => c)) { b.unshift(top); this.topOut('garbage'); return; }
      const row = Array(W).fill('G'); row[this.holeCol] = null; b.push(row); this.ver++;
      if (this.cur) {
        if (!fits(b, this.cur)) { const up = { ...this.cur, y: this.cur.y - 1 }; if (fits(b, up)) { this.cur = up; this.lowest = Math.min(this.lowest, up.y); } else { this.topOut('garbage'); return; } }
      }
    }
    this.received += n;
    if (!silent) this.emit('garbage', { n });
  }
  receive(n) { if (n > 0) { this.pending.push({ n, col: Math.floor(this.grand() * W), t: 0 }); this.emit('incoming', { n }); } }
  get pendingLines() { let s = 0; for (const g of this.pending) s += g.n; return s; }
  applyPending() {
    let cap = this.cfg.garbageCap;
    while (cap > 0 && this.pending.length && !this.over) { const g = this.pending[0], c = Math.min(cap, g.n); this.addGarbage(c, g.col, 0); g.n -= c; cap -= c; if (!g.n) this.pending.shift(); }
  }
  topOut(reason, k) {
    if (this.cfg.zen && !this.zenGuard) {
      this.zenGuard = true; this.board = emptyBoard(); this.ver++; this.cur = null; this.emit('zenclear');
      if (k) this.place(spawnPiece(k)); else this.spawnNext();
      this.zenGuard = false; return;
    }
    this.finish(false, reason);
  }
  finish(won, reason) { if (this.over) return; this.over = true; this.won = won; this.reason = reason; this.emit('end', { won, reason }); }
  // dt giây; soft = đang giữ rơi nhanh
  tick(dt, soft) {
    if (this.over) return;
    this.time += dt;
    const c = this.cfg;
    if (c.timeLimit && this.time >= c.timeLimit) { this.time = c.timeLimit; this.finish(true, 'time'); return; }
    if (c.levelEvery) { const nl = Math.min(c.maxLevel, c.startLevel + Math.floor(this.time / c.levelEvery)); if (nl > this.level) { this.level = nl; this.emit('level', { level: nl }); } }
    if (c.rise) {
      this.riseT += dt;
      if (this.riseT >= this.riseI) { this.riseT = 0; this.riseI = Math.max(c.rise.min, this.riseI * c.rise.decay); this.addGarbage(1, -1, c.rise.messy); if (this.over) return; }
    }
    if (!this.cur) { if (this.areT > 0) { this.areT -= dt; if (this.areT <= 0) { this.areT = 0; this.spawnNext(); } } return; }
    const g = gravity(this.level);
    let rate = c.noGravity ? 0 : 1 / g;
    if (soft) { const sdf = c.sdf; rate = sdf === Infinity || sdf >= 1000 ? Infinity : Math.max(rate * sdf, sdf); }
    if (this.grounded()) {
      this.acc = 0;
      this.lockT += dt;
      if (this.lockT >= this.lockDelay() && (!c.noGravity || soft || this.lockT >= 999)) this.lock();
      return;
    }
    if (rate === Infinity || g <= G20 && !soft) {
      const d = dropDistance(this.board, this.cur);
      if (soft && rate === Infinity) this.score += d;
      this.cur = { ...this.cur, y: this.cur.y + d }; if (d) this.spin = null; this.newLow(); this.acc = 0; return;
    }
    this.acc += dt * rate;
    while (this.acc >= 1) {
      this.acc -= 1;
      const n = tryMove(this.board, this.cur, 0, 1);
      if (!n) { this.acc = 0; break; }
      this.cur = n; this.spin = null; if (soft) this.score += 1; this.newLow();
    }
    if (this.grounded()) this.acc = 0;
  }
  ghost() { return this.cur ? { ...this.cur, y: this.cur.y + dropDistance(this.board, this.cur) } : null; }
  stackHeight() { for (let y = 0; y < ROWS; y++) if (this.board[y].some((c) => c)) return ROWS - y; return 0; }
  pps() { return this.time > 0 ? this.pieces / this.time : 0; }
  apm() { return this.time > 0 ? this.attack * 60 / this.time : 0; }
}

// ---- Điều khiển: DAS (giữ để trượt), ARR (tốc độ lặp), ưu tiên hướng bấm sau cùng, rơi nhanh. Không dùng DOM. ----
export class Controller {
  constructor(game, o = {}) { this.game = game; this.das = o.das != null ? o.das : 0.15; this.arr = o.arr != null ? o.arr : 0.033; this.held = {}; this.dir = 0; this.dasT = 0; this.arrT = 0; this.keys = 0; this.frozen = false; this.clock = o.clock || null; this.pressT = 0; }
  setGame(g) { this.game = g; }
  press(a) {
    const g = this.game; if (this.held[a]) return; this.held[a] = true; this.keys++;
    const live = g.active && !this.frozen;
    if (a === 'left' || a === 'right') { this.dir = a === 'left' ? -1 : 1; this.dasT = 0; this.arrT = 0; if (this.clock) this.pressT = this.clock(); if (live) g.move(this.dir); }
    else if (a === 'cw' || a === 'ccw' || a === 'r180') { const d = a === 'cw' ? 1 : a === 'ccw' ? -1 : 2; if (live) g.rotate(d); else if (d !== 2 || g.cfg.allow180) g.buffer.rot = d; }
    else if (a === 'hold') { if (live) g.doHold(); else if (g.cfg.hold) g.buffer.hold = true; }
    else if (a === 'hard') { if (live) g.hardDrop(); }
  }
  release(a) {
    if (!this.held[a]) return; this.held[a] = false;
    if ((a === 'left' && this.dir === -1) || (a === 'right' && this.dir === 1)) {
      const other = a === 'left' ? 'right' : 'left';
      if (this.held[other]) { this.dir = other === 'left' ? -1 : 1; this.dasT = 0; this.arrT = 0; if (this.clock) this.pressT = this.clock(); if (this.game.active && !this.frozen) this.game.move(this.dir); } else this.dir = 0;
    }
    if (a === 'cw' || a === 'ccw' || a === 'r180') this.game.buffer.rot = 0;
    if (a === 'hold') this.game.buffer.hold = false;
  }
  releaseAll() { for (const k in this.held) if (this.held[k]) this.release(k); }
  update(dt) {
    const g = this.game;
    // DAS tính theo thời gian thực kể từ lúc bấm (khung hình bị khựng không làm khối trượt oan)
    const adv = (t) => (this.clock ? Math.min(t + dt, this.clock() - this.pressT) : t + dt);
    if (this.frozen) { if (this.dir) this.dasT = adv(this.dasT); return; }
    if (this.dir) {
      const prev = this.dasT; this.dasT = adv(this.dasT);
      if (this.clock && this.dasT >= this.das && prev < this.das) this.arrT = Math.min(this.arrT, 0);
      if (this.dasT >= this.das && g.active) {
        if (this.arr <= 0) g.slide(this.dir);
        else { this.arrT += dt; let n = 0; while (this.arrT >= this.arr && n < W) { this.arrT -= this.arr; n++; if (!g.move(this.dir)) { this.arrT = 0; break; } } }
      }
    }
    g.tick(dt, !!this.held.soft);
  }
}

// ---- Máy chơi (đối thủ): chấm điểm mọi chỗ đặt khối có thể thả thẳng xuống ----
function evalBoard(b, lines, w) {
  const hts = new Array(W).fill(0); let holes = 0, cover = 0;
  for (let x = 0; x < W; x++) {
    let seen = false, blocks = 0;
    for (let y = 0; y < ROWS; y++) { if (b[y][x]) { if (!seen) { hts[x] = ROWS - y; seen = true; } blocks++; } else if (seen) { holes++; cover += blocks; } }
  }
  let agg = 0, bump = 0, maxH = 0, wells = 0;
  for (let x = 0; x < W; x++) { agg += hts[x]; maxH = Math.max(maxH, hts[x]); if (x) bump += Math.abs(hts[x] - hts[x - 1]); const l = x ? hts[x - 1] : 99, r = x < W - 1 ? hts[x + 1] : 99, d = Math.min(l, r) - hts[x]; if (d > 2) wells += d - 2; }
  let rowT = 0; for (let y = HID; y < ROWS; y++) { let p = true; for (let x = 0; x < W; x++) { const f = !!b[y][x]; if (f !== p) rowT++; p = f; } if (!p) rowT++; }
  const danger = maxH > 14 ? (maxH - 14) * (maxH - 14) * 3 : 0;
  const lineVal = maxH > 10 ? [0, 3, 6, 10, 18][lines] : w.greedy ? [0, 1, 3, 6, 14][lines] : [0, -1.5, -0.6, 2, 14][lines];
  return -0.51 * agg - 3.6 * holes - 0.25 * cover - 0.18 * bump - 0.35 * wells - 0.3 * rowT - danger + lineVal * 2.2;
}
function simLock(b, p) {
  const nb = b.map((r) => r.slice());
  for (const [x, y] of cells(p)) if (y >= 0) nb[y][x] = p.k;
  let lines = 0;
  for (let y = 0; y < ROWS; y++) if (nb[y].every((c) => c)) { nb.splice(y, 1); nb.unshift(Array(W).fill(null)); lines++; }
  return { nb, lines };
}
export function bestPlacements(board, k, w = {}) {
  const out = [];
  const rots = k === 'O' ? [0] : k === 'I' || k === 'S' || k === 'Z' ? [0, 1] : [0, 1, 2, 3];
  for (const r of rots) {
    for (let x = -3; x < W; x++) {
      const p = { k, r, x, y: 0 };
      if (!fits(board, p)) continue;
      const q = { ...p, y: dropDistance(board, p) };
      const { nb, lines } = simLock(board, q);
      if (cells(q).every(([, y]) => y < HID)) continue;
      out.push({ r, x, y: q.y, lines, v: evalBoard(nb, lines, w) });
    }
  }
  out.sort((a, b) => b.v - a.v);
  return out;
}
// chọn kế hoạch: { hold, r, x }; mistake = xác suất chọn phương án kém hơn
export function aiPlan(game, o = {}) {
  if (!game.cur) return null;
  const rand = o.rand || Math.random;
  const a = bestPlacements(game.board, game.cur.k, o);
  let alt = null;
  if (game.cfg.hold && game.canHold) { const hk = game.hold || game.queue[0]; if (hk && hk !== game.cur.k) alt = bestPlacements(game.board, hk, o); }
  let pick = a, hold = false;
  if (alt && alt.length && (!a.length || alt[0].v > a[0].v + 0.5)) { pick = alt; hold = true; }
  if (!pick.length) return { hold: false, r: game.cur.r, x: game.cur.x };
  let i = 0;
  if (o.mistake && rand() < o.mistake) i = Math.min(pick.length - 1, 1 + Math.floor(rand() * Math.min(4, pick.length - 1)));
  return { hold, r: pick[i].r, x: pick[i].x };
}
// một bước thực hiện kế hoạch (để máy "bấm phím" như người): trả true khi đã thả khối
export function aiStep(game, plan) {
  if (!game.active || !plan) return false;
  if (plan.hold && !plan.held) { plan.held = true; game.doHold(); return false; }
  if (game.cur.r !== plan.r) { const d = ((plan.r - game.cur.r + 4) % 4); if (!game.rotate(d === 3 ? -1 : 1)) plan.r = game.cur.r; return false; }
  if (game.cur.x !== plan.x) { if (!game.move(Math.sign(plan.x - game.cur.x))) plan.x = game.cur.x; return false; }
  game.hardDrop(); return true;
}

// Cấp đối thủ máy: số khối/giây, xác suất sai, có ưu tiên xóa nhiều hàng
export const CPU = [
  { pps: 0.55, mistake: 0.35 },
  { pps: 0.85, mistake: 0.2 },
  { pps: 1.2, mistake: 0.1 },
  { pps: 1.7, mistake: 0.05 },
  { pps: 2.4, mistake: 0.02 },
  { pps: 3.4, mistake: 0 }
];

// Đổi định dạng thời gian 83.456 → "1:23.45"
export function fmtTime(s) {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60), r = s - m * 60, cs = Math.floor((r - Math.floor(r)) * 100);
  return m + ':' + String(Math.floor(r)).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
}
