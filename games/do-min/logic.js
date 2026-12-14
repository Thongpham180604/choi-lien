// Dò Mìn – logic thuần để kiểm thử tự động.
// Bàn: { w, h, mines, cells: [{ m: bool, n: số mìn xung quanh, o: đã mở, f: cắm cờ }], placed, opened, lost }

export function create(w, h, mines) {
  const cells = [];
  for (let i = 0; i < w * h; i++) cells.push({ m: false, n: 0, o: false, f: false });
  return { w, h, mines, cells, placed: false, opened: 0, lost: false, boom: -1 };
}

export function neighbors(b, i) {
  const x = i % b.w, y = Math.floor(i / b.w), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < b.w && ny < b.h) out.push(ny * b.w + nx);
  }
  return out;
}

function countAll(b) {
  b.cells.forEach((c, i) => { c.n = neighbors(b, i).filter((j) => b.cells[j].m).length; });
}

// Đặt mìn sau lượt mở đầu tiên: ô đầu tiên (và các ô quanh nó nếu đủ chỗ) không bao giờ có mìn.
export function placeMines(b, safe, rand = Math.random) {
  const total = b.w * b.h;
  let banned = new Set([safe, ...neighbors(b, safe)]);
  if (total - banned.size < b.mines) banned = new Set([safe]);
  const pool = [];
  for (let i = 0; i < total; i++) if (!banned.has(i)) pool.push(i);
  for (let k = 0; k < b.mines; k++) {
    const j = k + Math.floor(rand() * (pool.length - k));
    [pool[k], pool[j]] = [pool[j], pool[k]];
    b.cells[pool[k]].m = true;
  }
  countAll(b);
  b.placed = true;
}

// Đề hằng ngày: mọi người cùng một bàn. Mìn đặt theo hạt giống, kèm ô "bắt đầu" chắc chắn là ô trống (số 0).
export function dailyBoard(w, h, mines, rand) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const b = create(w, h, mines);
    const pool = [...Array(w * h).keys()];
    for (let k = 0; k < mines; k++) {
      const j = k + Math.floor(rand() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j], pool[k]];
      b.cells[pool[k]].m = true;
    }
    countAll(b);
    b.placed = true;
    const cx = (w - 1) / 2, cy = (h - 1) / 2;
    let best = -1, bd = Infinity;
    b.cells.forEach((c, i) => {
      if (c.m || c.n) return;
      const d = Math.hypot(i % w - cx, Math.floor(i / w) - cy);
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) { b.start = best; return b; }
  }
  throw new Error('no daily board');
}

// Mở một ô. Trả về danh sách chỉ số ô vừa mở. Ô số 0 tự lan ra xung quanh.
export function reveal(b, i, rand) {
  if (!b.placed) placeMines(b, i, rand);
  const c = b.cells[i];
  if (c.o || c.f || b.lost) return [];
  if (c.m) { c.o = true; b.lost = true; b.boom = i; return [i]; }
  const opened = [];
  const stack = [i];
  while (stack.length) {
    const k = stack.pop();
    const ck = b.cells[k];
    if (ck.o || ck.f || ck.m) continue;
    ck.o = true; b.opened++; opened.push(k);
    if (ck.n === 0) for (const j of neighbors(b, k)) if (!b.cells[j].o) stack.push(j);
  }
  return opened;
}

// Mở nhanh: bấm vào ô số đã đủ cờ xung quanh sẽ mở các ô còn lại.
export function chord(b, i) {
  const c = b.cells[i];
  if (!c.o || !c.n) return [];
  const nb = neighbors(b, i);
  const flags = nb.filter((j) => b.cells[j].f).length;
  if (flags !== c.n) return [];
  let out = [];
  for (const j of nb) if (!b.cells[j].o && !b.cells[j].f) out = out.concat(reveal(b, j));
  return out;
}

export function toggleFlag(b, i) {
  const c = b.cells[i];
  if (c.o) return false;
  c.f = !c.f;
  return true;
}

export function flagsUsed(b) { return b.cells.filter((c) => c.f).length; }
export function isWon(b) { return !b.lost && b.placed && b.opened === b.w * b.h - b.mines; }
