// Cờ Tướng – luật đầy đủ và AI alpha-beta. Bàn 9 cột × 10 hàng, chỉ số = hàng*9 + cột.
// Hàng 0 ở trên (bên Đen), hàng 9 ở dưới (bên Đỏ). Chữ hoa = Đỏ, chữ thường = Đen.
// K tướng, A sĩ, B tượng, N mã, R xe, C pháo, P tốt.
export const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w';

export function parse(fen = START) {
  const [rows, side] = fen.split(' ');
  const board = new Array(90).fill('');
  rows.split('/').forEach((row, r) => {
    let c = 0;
    for (const ch of row) { if (/\d/.test(ch)) c += +ch; else board[r * 9 + c++] = ch; }
  });
  return { board, turn: side === 'b' ? 'b' : 'w', history: [], quiet: 0 };
}
export function toFen(s) {
  const rows = [];
  for (let r = 0; r < 10; r++) {
    let row = '', e = 0;
    for (let c = 0; c < 9; c++) { const p = s.board[r * 9 + c]; if (!p) e++; else { if (e) row += e; e = 0; row += p; } }
    if (e) row += e; rows.push(row);
  }
  return rows.join('/') + ' ' + s.turn;
}
export const colorOf = (p) => (!p ? '' : p === p.toUpperCase() ? 'w' : 'b');
const inBoard = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
const inPalace = (r, c, side) => c >= 3 && c <= 5 && (side === 'w' ? r >= 7 : r <= 2);
const ownHalf = (r, side) => (side === 'w' ? r >= 5 : r <= 4);

// Nước đi giả hợp lệ (chưa xét tự chiếu): [{ from, to }]
export function pseudoMoves(board, side) {
  const out = [];
  for (let i = 0; i < 90; i++) {
    const p = board[i];
    if (!p || colorOf(p) !== side) continue;
    const r = Math.floor(i / 9), c = i % 9, t = p.toUpperCase();
    const add = (rr, cc) => { if (!inBoard(rr, cc)) return; const q = board[rr * 9 + cc]; if (!q || colorOf(q) !== side) out.push({ from: i, to: rr * 9 + cc }); };
    if (t === 'K') { for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inPalace(r + dr, c + dc, side)) add(r + dr, c + dc); }
    else if (t === 'A') { for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (inPalace(r + dr, c + dc, side)) add(r + dr, c + dc); }
    else if (t === 'B') {
      for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
        const rr = r + dr, cc = c + dc;
        if (inBoard(rr, cc) && ownHalf(rr, side) && !board[(r + dr / 2) * 9 + c + dc / 2]) add(rr, cc);
      }
    } else if (t === 'N') {
      for (const [dr, dc, lr, lc] of [[2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0], [1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1]]) {
        if (inBoard(r + dr, c + dc) && !board[(r + lr) * 9 + c + lc]) add(r + dr, c + dc);
      }
    } else if (t === 'R' || t === 'C') {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let rr = r + dr, cc = c + dc, jumped = false;
        while (inBoard(rr, cc)) {
          const q = board[rr * 9 + cc];
          if (t === 'R') { if (!q) out.push({ from: i, to: rr * 9 + cc }); else { if (colorOf(q) !== side) out.push({ from: i, to: rr * 9 + cc }); break; } }
          else if (!jumped) { if (!q) out.push({ from: i, to: rr * 9 + cc }); else jumped = true; }
          else if (q) { if (colorOf(q) !== side) out.push({ from: i, to: rr * 9 + cc }); break; }
          rr += dr; cc += dc;
        }
      }
    } else if (t === 'P') {
      const f = side === 'w' ? -1 : 1;
      add(r + f, c);
      if (!ownHalf(r, side)) { add(r, c - 1); add(r, c + 1); }
    }
  }
  return out;
}

function kingPos(board, side) { const k = side === 'w' ? 'K' : 'k'; return board.indexOf(k); }

// Ô sq có bị bên `by` tấn công không
export function attacked(board, sq, by) {
  return pseudoMoves(board, by).some((m) => m.to === sq);
}
function generalsFace(board) {
  const a = kingPos(board, 'w'), b = kingPos(board, 'b');
  if (a < 0 || b < 0 || a % 9 !== b % 9) return false;
  for (let i = b + 9; i < a; i += 9) if (board[i]) return false;
  return true;
}
export function inCheck(board, side) {
  const k = kingPos(board, side);
  if (k < 0) return true;
  return generalsFace(board) || attacked(board, k, side === 'w' ? 'b' : 'w');
}
export function legalMoves(s, side = s.turn) {
  return pseudoMoves(s.board, side).filter((m) => {
    const cap = s.board[m.to];
    s.board[m.to] = s.board[m.from]; s.board[m.from] = '';
    const ok = !inCheck(s.board, side);
    s.board[m.from] = s.board[m.to]; s.board[m.to] = cap;
    return ok;
  });
}
export function makeMove(s, m) {
  const cap = s.board[m.to];
  s.history.push({ from: m.from, to: m.to, piece: s.board[m.from], cap, quiet: s.quiet });
  s.board[m.to] = s.board[m.from]; s.board[m.from] = '';
  s.quiet = cap ? 0 : s.quiet + 1;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  return cap;
}
export function undoMove(s) {
  const h = s.history.pop(); if (!h) return null;
  s.board[h.from] = h.piece; s.board[h.to] = h.cap; s.quiet = h.quiet;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  return h;
}
// Kết quả: null (đang chơi) | { winner: 'w'|'b'|null, reason }
export function result(s) {
  if (!legalMoves(s).length) return { winner: s.turn === 'w' ? 'b' : 'w', reason: inCheck(s.board, s.turn) ? 'checkmate' : 'stalemate' };
  if (s.quiet >= 120) return { winner: null, reason: 'quiet' };
  return null;
}
export function perft(s, depth) {
  if (!depth) return 1;
  let n = 0;
  for (const m of legalMoves(s)) { makeMove(s, m); n += perft(s, depth - 1); undoMove(s); }
  return n;
}

// ---------- AI ----------
const VAL = { K: 10000, R: 600, C: 285, N: 270, B: 120, A: 120, P: 30 };
function pieceScore(p, i) {
  const t = p.toUpperCase(), side = colorOf(p);
  const r = Math.floor(i / 9), c = i % 9;
  let v = VAL[t];
  if (t === 'P') {
    const adv = side === 'w' ? 9 - r : r; // số hàng đã tiến
    if (adv >= 5) v += 40 + (c >= 2 && c <= 6 ? 30 : 10) - (adv === 9 ? 40 : 0);
    if (adv >= 7 && adv <= 8) v += 20;
  } else if (t === 'N' || t === 'R') {
    v += (4 - Math.abs(c - 4)) * 4;
    const adv = side === 'w' ? 9 - r : r;
    if (adv >= 4 && adv <= 7) v += 10;
  } else if (t === 'C') { if (c === 4) v += 10; }
  return v;
}
export function evaluate(board, side) {
  let s = 0;
  for (let i = 0; i < 90; i++) { const p = board[i]; if (!p) continue; const v = pieceScore(p, i); s += colorOf(p) === side ? v : -v; }
  return s;
}
function ordered(s, moves) {
  return moves.map((m) => { const cap = s.board[m.to]; return { m, k: cap ? VAL[cap.toUpperCase()] * 10 - VAL[s.board[m.from].toUpperCase()] : 0 }; })
    .sort((a, b) => b.k - a.k).map((x) => x.m);
}
function search(s, depth, alpha, beta, ctx, ply) {
  if (Date.now() > ctx.deadline) { ctx.stop = true; return 0; }
  ctx.nodes++;
  if (depth === 0) return quiesce(s, alpha, beta, ctx, 0);
  const moves = ordered(s, legalMoves(s));
  if (!moves.length) return -100000 + ply;
  for (const m of moves) {
    makeMove(s, m);
    const v = -search(s, depth - 1, -beta, -alpha, ctx, ply + 1);
    undoMove(s);
    if (ctx.stop) return 0;
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
function quiesce(s, alpha, beta, ctx, d) {
  const stand = evaluate(s.board, s.turn);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (d > 4 || Date.now() > ctx.deadline) return alpha;
  const caps = ordered(s, pseudoMoves(s.board, s.turn).filter((m) => s.board[m.to]));
  for (const m of caps) {
    if (s.board[m.to].toUpperCase() === 'K') return 100000;
    makeMove(s, m);
    const v = inCheck(s.board, s.turn === 'w' ? 'b' : 'w') ? -Infinity : -quiesce(s, -beta, -alpha, ctx, d + 1);
    undoMove(s);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
// level: easy | medium | hard. Trả về { from, to }.
export function bestMove(state, level = 'medium', rand = Math.random) {
  const s = { board: state.board.slice(), turn: state.turn, history: [], quiet: state.quiet || 0 };
  const moves = ordered(s, legalMoves(s));
  if (!moves.length) return null;
  const cfg = { easy: { depth: 1, time: 300, noise: 120 }, medium: { depth: 3, time: 900, noise: 15 }, hard: { depth: 5, time: 1600, noise: 0 } }[level];
  const ctx = { deadline: Date.now() + cfg.time, stop: false, nodes: 0 };
  let best = moves[0], order = moves;
  for (let d = 1; d <= cfg.depth; d++) {
    let alpha = -Infinity, cur = null;
    const scored = [];
    for (const m of order) {
      makeMove(s, m);
      let v = -search(s, d - 1, -Infinity, -alpha + (cfg.noise ? cfg.noise : 0), ctx, 1);
      undoMove(s);
      if (ctx.stop) break;
      if (cfg.noise) v += (rand() - 0.5) * cfg.noise;
      scored.push({ m, v });
      if (v > alpha) { alpha = v; cur = m; }
    }
    if (ctx.stop && !cur) break;
    if (cur) best = cur;
    if (ctx.stop) break;
    order = scored.sort((a, b) => b.v - a.v).map((x) => x.m).concat(order.filter((m) => !scored.some((x) => x.m === m)));
  }
  return { from: best.from, to: best.to };
}
