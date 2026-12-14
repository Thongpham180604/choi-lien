// Ghép Số – logic thuần (không phụ thuộc DOM) để kiểm thử tự động.
// Ô số: { id, v, r, c }.  Hướng: 'up' | 'down' | 'left' | 'right'.

let nextId = 1;
export function newId() { return nextId++; }
export function setNextId(n) { nextId = n; }

export function emptyCells(tiles, n) {
  const used = new Set(tiles.map((t) => t.r * n + t.c));
  const out = [];
  for (let i = 0; i < n * n; i++) if (!used.has(i)) out.push({ r: Math.floor(i / n), c: i % n });
  return out;
}

export function spawn(tiles, n, rand = Math.random, p4 = 0.1) {
  const cells = emptyCells(tiles, n);
  if (!cells.length) return null;
  const cell = cells[Math.floor(rand() * cells.length)];
  const t = { id: newId(), v: rand() < p4 ? 4 : 2, r: cell.r, c: cell.c, fresh: true };
  tiles.push(t);
  return t;
}

// Trả về { tiles, moved, gained, merged: [giá trị mới], consumed: [{id, r, c}] }
export function move(tiles, n, dir) {
  const vertical = dir === 'up' || dir === 'down';
  const forward = dir === 'up' || dir === 'left';
  const out = [];
  const consumed = [];
  const merged = [];
  let gained = 0, moved = false;
  for (let line = 0; line < n; line++) {
    const inLine = tiles.filter((t) => (vertical ? t.c : t.r) === line)
      .sort((a, b) => (vertical ? a.r - b.r : a.c - b.c));
    if (!forward) inLine.reverse();
    let pos = 0;
    let last = null; // ô vừa đặt, còn được ghép không
    for (const t of inLine) {
      if (last && last.v === t.v && !last.justMerged) {
        last.v *= 2;
        last.justMerged = true;
        gained += last.v;
        merged.push(last.v);
        const target = { r: last.r, c: last.c };
        consumed.push({ id: t.id, r: target.r, c: target.c });
        moved = true;
        continue;
      }
      const idx = forward ? pos : n - 1 - pos;
      const nt = { id: t.id, v: t.v, r: vertical ? idx : line, c: vertical ? line : idx };
      if (nt.r !== t.r || nt.c !== t.c) moved = true;
      out.push(nt);
      last = nt;
      pos++;
    }
  }
  for (const t of out) { if (t.justMerged) { t.merged = true; } delete t.justMerged; }
  return { tiles: out, moved, gained, merged, consumed };
}

export function canMove(tiles, n) {
  if (tiles.length < n * n) return true;
  const g = toGrid(tiles, n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (c + 1 < n && g[r][c] === g[r][c + 1]) return true;
    if (r + 1 < n && g[r][c] === g[r + 1][c]) return true;
  }
  return false;
}

export function toGrid(tiles, n) {
  const g = Array.from({ length: n }, () => Array(n).fill(0));
  for (const t of tiles) g[t.r][t.c] = t.v;
  return g;
}
export function fromGrid(g) {
  const tiles = [];
  g.forEach((row, r) => row.forEach((v, c) => { if (v) tiles.push({ id: newId(), v, r, c }); }));
  return tiles;
}
export function maxTile(tiles) { return tiles.reduce((m, t) => Math.max(m, t.v), 0); }
