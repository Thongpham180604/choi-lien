// Cờ Caro – luật và AI (dùng chung cho Web Worker và kiểm thử).
export const N = 15;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

export function emptyBoard() { return new Array(N * N).fill(0); }

// Trả về mảng các ô tạo thành hàng ≥ 5 quân nếu nước đi tại idx thắng, ngược lại null.
export function winLine(b, idx) {
  const p = b[idx]; if (!p) return null;
  const x0 = idx % N, y0 = Math.floor(idx / N);
  for (const [dx, dy] of DIRS) {
    const line = [idx];
    for (const s of [1, -1]) {
      let x = x0 + dx * s, y = y0 + dy * s;
      while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === p) { line.push(y * N + x); x += dx * s; y += dy * s; }
    }
    if (line.length >= 5) return line;
  }
  return null;
}
export function isFull(b) { return b.every((v) => v); }

// Điểm của một chuỗi theo độ dài và số đầu bị chặn.
function runScore(len, open) {
  if (len >= 5) return 1e7;
  if (open === 0) return 0;
  if (len === 4) return open === 2 ? 1e6 : 1e4;
  if (len === 3) return open === 2 ? 1e4 : 600;
  if (len === 2) return open === 2 ? 400 : 40;
  return open === 2 ? 15 : 3;
}

// Giá trị nếu người chơi p đặt quân tại ô trống idx (xét 4 hướng, cho phép một ô trống ở giữa).
export function cellScore(b, idx, p) {
  const x0 = idx % N, y0 = Math.floor(idx / N);
  let total = 0, fours = 0, threes = 0;
  for (const [dx, dy] of DIRS) {
    let len = 1, open = 0, gap = 0;
    for (const s of [1, -1]) {
      let x = x0 + dx * s, y = y0 + dy * s, usedGap = false;
      for (;;) {
        if (x < 0 || y < 0 || x >= N || y >= N) break;
        const v = b[y * N + x];
        if (v === p) { len++; }
        else if (v === 0 && !usedGap) {
          const nx = x + dx * s, ny = y + dy * s;
          if (nx >= 0 && ny >= 0 && nx < N && ny < N && b[ny * N + nx] === p) { usedGap = true; gap++; }
          else { open++; break; }
        } else { if (v === 0) open++; break; }
        x += dx * s; y += dy * s;
      }
    }
    if (gap && len >= 5) len = 4; // có ô trống ở giữa thì chưa phải 5 liền
    const sc = runScore(len, open) * (gap ? 0.8 : 1);
    if (len === 4 && open) fours++;
    if (len === 3 && open === 2) threes++;
    total += sc;
  }
  if (fours >= 2 || (fours && threes)) total += 5e5; // đòn kép
  else if (threes >= 2) total += 5e4;
  return total;
}

export function candidates(b) {
  const out = [];
  let any = false;
  for (let i = 0; i < N * N; i++) {
    if (b[i]) { any = true; continue; }
    const x = i % N, y = Math.floor(i / N);
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < N && ny < N && b[ny * N + nx]) { near = true; break; }
    }
    if (near) out.push(i);
  }
  if (!any) return [Math.floor(N * N / 2)];
  return out;
}

function ranked(b, me) {
  const opp = 3 - me;
  return candidates(b).map((i) => {
    const a = cellScore(b, i, me), d = cellScore(b, i, opp);
    return { i, a, d, s: a + d * 0.9 };
  }).sort((x, y) => y.s - x.s);
}

function evaluate(b, me, turn) {
  // tổng điểm tốt nhất mỗi bên có thể đạt ở nước kế tiếp – ước lượng thế cờ
  const list = candidates(b);
  let mine = 0, theirs = 0;
  for (const i of list) { mine = Math.max(mine, cellScore(b, i, me)); theirs = Math.max(theirs, cellScore(b, i, 3 - me)); }
  return turn === me ? mine * 1.5 - theirs : mine - theirs * 1.5;
}

function minimax(b, depth, alpha, beta, me, turn, deadline) {
  if (depth === 0 || Date.now() > deadline) return evaluate(b, me, turn);
  const moves = ranked(b, turn).slice(0, 8);
  if (!moves.length) return 0;
  if (turn === me) {
    let best = -Infinity;
    for (const m of moves) {
      b[m.i] = turn;
      const v = winLine(b, m.i) ? 1e9 + depth : minimax(b, depth - 1, alpha, beta, me, 3 - turn, deadline);
      b[m.i] = 0;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    b[m.i] = turn;
    const v = winLine(b, m.i) ? -1e9 - depth : minimax(b, depth - 1, alpha, beta, me, 3 - turn, deadline);
    b[m.i] = 0;
    if (v < best) best = v;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

// Chọn nước cho máy. level: 'easy' | 'medium' | 'hard'. Máy không gian lận: chỉ nhìn bàn cờ công khai.
export function bestMove(board, me, level = 'medium', rand = Math.random) {
  const b = board.slice();
  const list = ranked(b, me);
  if (list.length === 1) return list[0].i;
  // luôn thắng ngay nếu có thể; chặn khi đối thủ sắp thắng (trừ mức dễ đôi khi sơ suất)
  const win = list.find((m) => m.a >= 1e7);
  if (win) return win.i;
  const block = list.find((m) => m.d >= 1e7);
  if (block && (level !== 'easy' || rand() < 0.85)) return block.i;
  if (level === 'easy') {
    const top = list.slice(0, 6).filter((m) => m.d < 1e6 || rand() < 0.5);
    const pool = top.length ? top : list.slice(0, 3);
    return pool[Math.floor(rand() * pool.length)].i;
  }
  if (level === 'medium') {
    const top = list.slice(0, 2);
    return top[rand() < 0.8 ? 0 : top.length - 1].i;
  }
  const deadline = Date.now() + 1200;
  let best = list[0].i, bestV = -Infinity;
  for (const m of list.slice(0, 10)) {
    b[m.i] = me;
    const v = minimax(b, 3, -Infinity, Infinity, me, 3 - me, deadline) + m.s * 1e-3;
    b[m.i] = 0;
    if (v > bestV) { bestV = v; best = m.i; }
  }
  return best;
}
