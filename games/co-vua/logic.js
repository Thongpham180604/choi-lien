// Cờ Vua – luật đầy đủ (nhập thành, bắt tốt qua đường, phong cấp, chiếu hết, hết nước,
// luật 50 nước, lặp 3 lần, không đủ quân) và AI alpha-beta.
// Bàn 64 ô, chỉ số = hàng*8 + cột, hàng 0 là hàng 8 (bên Đen). Chữ hoa = Trắng.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const colorOf = (p) => (!p ? '' : p === p.toUpperCase() ? 'w' : 'b');
const FILES = 'abcdefgh';
export const sqName = (i) => FILES[i % 8] + (8 - Math.floor(i / 8));
export const sqIndex = (n) => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);

export function parse(fen = START) {
  const [rows, side, castle = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
  const board = new Array(64).fill('');
  rows.split('/').forEach((row, r) => { let c = 0; for (const ch of row) { if (/\d/.test(ch)) c += +ch; else board[r * 8 + c++] = ch; } });
  const s = { board, turn: side === 'b' ? 'b' : 'w', castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : sqIndex(ep), half: +half, full: +full, history: [], seen: {} };
  s.seen[posKey(s)] = 1;
  return s;
}
export function toFen(s) {
  const rows = [];
  for (let r = 0; r < 8; r++) { let row = '', e = 0; for (let c = 0; c < 8; c++) { const p = s.board[r * 8 + c]; if (!p) e++; else { if (e) row += e; e = 0; row += p; } } if (e) row += e; rows.push(row); }
  return rows.join('/') + ' ' + s.turn + ' ' + (s.castle || '-') + ' ' + (s.ep >= 0 ? sqName(s.ep) : '-') + ' ' + s.half + ' ' + s.full;
}
function posKey(s) { return s.board.join(',') + s.turn + s.castle + s.ep; }

const N8 = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const K8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const ok = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

export function attacked(board, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const up = by === 'w' ? 1 : -1; // tốt trắng tấn công từ hàng dưới (r+1)
  for (const dc of [-1, 1]) { const rr = r + up, cc = c + dc; if (ok(rr, cc) && board[rr * 8 + cc] === (by === 'w' ? 'P' : 'p')) return true; }
  const n = by === 'w' ? 'N' : 'n', k = by === 'w' ? 'K' : 'k';
  for (const [dr, dc] of N8) { const rr = r + dr, cc = c + dc; if (ok(rr, cc) && board[rr * 8 + cc] === n) return true; }
  for (const [dr, dc] of K8) { const rr = r + dr, cc = c + dc; if (ok(rr, cc) && board[rr * 8 + cc] === k) return true; }
  const slide = (dirs, set) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (ok(rr, cc)) { const p = board[rr * 8 + cc]; if (p) { if (colorOf(p) === by && set.includes(p.toUpperCase())) return true; break; } rr += dr; cc += dc; }
    }
    return false;
  };
  return slide(DIAG, 'BQ') || slide(ORTH, 'RQ');
}
export function inCheck(board, side) { const k = board.indexOf(side === 'w' ? 'K' : 'k'); return k < 0 || attacked(board, k, side === 'w' ? 'b' : 'w'); }

export function pseudoMoves(s, side = s.turn) {
  const b = s.board, out = [], opp = side === 'w' ? 'b' : 'w';
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || colorOf(p) !== side) continue;
    const r = i >> 3, c = i & 7, t = p.toUpperCase();
    const push = (to, extra) => out.push(Object.assign({ from: i, to }, extra));
    if (t === 'P') {
      const f = side === 'w' ? -1 : 1, start = side === 'w' ? 6 : 1, last = side === 'w' ? 0 : 7;
      const addP = (to, extra) => { if ((to >> 3) === last) for (const q of 'QRBN') push(to, Object.assign({ promo: side === 'w' ? q : q.toLowerCase() }, extra)); else push(to, extra); };
      const one = (r + f) * 8 + c;
      if (ok(r + f, c) && !b[one]) { addP(one); if (r === start && !b[(r + 2 * f) * 8 + c]) push((r + 2 * f) * 8 + c, { double: true }); }
      for (const dc of [-1, 1]) {
        const rr = r + f, cc = c + dc; if (!ok(rr, cc)) continue;
        const to = rr * 8 + cc;
        if (b[to] && colorOf(b[to]) === opp) addP(to);
        else if (to === s.ep) push(to, { ep: true });
      }
    } else if (t === 'N' || t === 'K') {
      for (const [dr, dc] of t === 'N' ? N8 : K8) { const rr = r + dr, cc = c + dc; if (ok(rr, cc)) { const q = b[rr * 8 + cc]; if (!q || colorOf(q) === opp) push(rr * 8 + cc); } }
      if (t === 'K') {
        const home = side === 'w' ? 60 : 4, rk = side === 'w' ? 'R' : 'r';
        if (i === home && !attacked(b, i, opp)) {
          const cs = s.castle;
          if (cs.includes(side === 'w' ? 'K' : 'k') && b[home + 3] === rk && !b[home + 1] && !b[home + 2] && !attacked(b, home + 1, opp) && !attacked(b, home + 2, opp)) push(home + 2, { castle: 'k' });
          if (cs.includes(side === 'w' ? 'Q' : 'q') && b[home - 4] === rk && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(b, home - 1, opp) && !attacked(b, home - 2, opp)) push(home - 2, { castle: 'q' });
        }
      }
    } else {
      const dirs = t === 'B' ? DIAG : t === 'R' ? ORTH : DIAG.concat(ORTH);
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (ok(rr, cc)) { const q = b[rr * 8 + cc]; if (!q) push(rr * 8 + cc); else { if (colorOf(q) === opp) push(rr * 8 + cc); break; } rr += dr; cc += dc; }
      }
    }
  }
  return out;
}
const CASTLE_MASK = { 0: 'q', 4: 'kq', 7: 'k', 56: 'Q', 60: 'KQ', 63: 'K' };
export function makeMove(s, m) {
  const b = s.board, p = b[m.from];
  const h = { m, piece: p, cap: b[m.to], castle: s.castle, ep: s.ep, half: s.half, capSq: m.to };
  if (m.ep) { h.capSq = m.to + (colorOf(p) === 'w' ? 8 : -8); h.cap = b[h.capSq]; b[h.capSq] = ''; }
  b[m.to] = m.promo || p; b[m.from] = '';
  if (m.castle) { const rf = m.castle === 'k' ? m.from + 3 : m.from - 4, rt = m.castle === 'k' ? m.from + 1 : m.from - 1; b[rt] = b[rf]; b[rf] = ''; }
  let cs = s.castle;
  for (const sq of [m.from, m.to]) if (CASTLE_MASK[sq]) for (const ch of CASTLE_MASK[sq]) cs = cs.replace(ch, '');
  s.castle = cs;
  s.ep = m.double ? (m.from + m.to) / 2 : -1;
  s.half = p.toUpperCase() === 'P' || h.cap ? 0 : s.half + 1;
  if (s.turn === 'b') s.full++;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  s.history.push(h);
  if (s.seen) { h.key = posKey(s); s.seen[h.key] = (s.seen[h.key] || 0) + 1; }
  return h.cap;
}
export function undoMove(s) {
  const h = s.history.pop(); if (!h) return null;
  if (s.seen && h.key) { if (--s.seen[h.key] <= 0) delete s.seen[h.key]; }
  const b = s.board, m = h.m;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  if (s.turn === 'b') s.full--;
  b[m.from] = h.piece; b[m.to] = '';
  if (h.cap) b[h.capSq] = h.cap;
  if (m.castle) { const rf = m.castle === 'k' ? m.from + 3 : m.from - 4, rt = m.castle === 'k' ? m.from + 1 : m.from - 1; b[rf] = b[rt]; b[rt] = ''; }
  s.castle = h.castle; s.ep = h.ep; s.half = h.half;
  return h;
}
export function legalMoves(s) {
  const side = s.turn;
  return pseudoMoves(s).filter((m) => { const seen = s.seen; s.seen = null; makeMove(s, m); const bad = inCheck(s.board, side); undoMove(s); s.seen = seen; return !bad; });
}
export function insufficient(board) {
  const rest = [];
  for (let i = 0; i < 64; i++) { const p = board[i]; if (p && p.toUpperCase() !== 'K') rest.push([p.toUpperCase(), (i >> 3) + (i & 7)]); }
  if (!rest.length) return true;
  if (rest.length === 1 && (rest[0][0] === 'B' || rest[0][0] === 'N')) return true;
  if (rest.every((x) => x[0] === 'B') && rest.every((x) => x[1] % 2 === rest[0][1] % 2)) return true;
  return false;
}
// null | { winner: 'w'|'b'|null, reason }
export function result(s) {
  if (!legalMoves(s).length) return inCheck(s.board, s.turn) ? { winner: s.turn === 'w' ? 'b' : 'w', reason: 'checkmate' } : { winner: null, reason: 'stalemate' };
  if (s.half >= 100) return { winner: null, reason: 'fifty' };
  if (s.seen && s.seen[posKey(s)] >= 3) return { winner: null, reason: 'repetition' };
  if (insufficient(s.board)) return { winner: null, reason: 'material' };
  return null;
}
export function perft(s, d) {
  if (!d) return 1;
  let n = 0; const seen = s.seen; s.seen = null;
  for (const m of legalMoves(s)) { makeMove(s, m); n += perft(s, d - 1); undoMove(s); }
  s.seen = seen; return n;
}
// Ký hiệu đại số rút gọn (SAN) cho danh sách nước đi.
export function san(s, m) {
  const p = s.board[m.from], t = p.toUpperCase();
  let out;
  if (m.castle) out = m.castle === 'k' ? 'O-O' : 'O-O-O';
  else {
    const cap = s.board[m.to] || m.ep;
    if (t === 'P') out = (cap ? FILES[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
    else {
      const others = legalMoves(s).filter((x) => x.to === m.to && x.from !== m.from && s.board[x.from] === p);
      let dis = '';
      if (others.length) { if (others.every((x) => (x.from & 7) !== (m.from & 7))) dis = FILES[m.from & 7]; else if (others.every((x) => (x.from >> 3) !== (m.from >> 3))) dis = sqName(m.from)[1]; else dis = sqName(m.from); }
      out = t + dis + (cap ? 'x' : '') + sqName(m.to);
    }
  }
  makeMove(s, m);
  const r = result(s);
  if (r && r.reason === 'checkmate') out += '#'; else if (inCheck(s.board, s.turn)) out += '+';
  undoMove(s);
  return out;
}

// ---------- AI ----------
const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
// Bảng điểm vị trí (góc nhìn Trắng, hàng 0 = hàng 8)
const PST = {
  P: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  N: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  B: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  R: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  Q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  K: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  KE: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
};
export function evaluate(board, side) {
  let mat = 0;
  for (const p of board) if (p && p.toUpperCase() !== 'P' && p.toUpperCase() !== 'K') mat += VAL[p.toUpperCase()];
  const end = mat <= 2600;
  let sc = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i]; if (!p) continue;
    const t = p.toUpperCase(), w = p === t;
    const idx = w ? i : (7 - (i >> 3)) * 8 + (i & 7);
    const v = VAL[t] + PST[t === 'K' && end ? 'KE' : t][idx];
    sc += w ? v : -v;
  }
  return side === 'w' ? sc : -sc;
}
function ordered(s, moves) {
  return moves.map((m) => { const c = s.board[m.to]; return { m, k: (c ? VAL[c.toUpperCase()] * 10 - VAL[s.board[m.from].toUpperCase()] : 0) + (m.promo ? 8000 : 0) }; })
    .sort((a, b) => b.k - a.k).map((x) => x.m);
}
function search(s, depth, alpha, beta, ctx, ply) {
  if ((++ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;
  if (ply && s.half >= 100) return 0;
  if (depth <= 0) return quiesce(s, alpha, beta, ctx, 0);
  const moves = ordered(s, legalMoves(s));
  if (!moves.length) return inCheck(s.board, s.turn) ? -100000 + ply : 0;
  for (const m of moves) {
    makeMove(s, m);
    const v = -search(s, depth - 1 + (inCheck(s.board, s.turn) && ply < 6 ? 1 : 0), -beta, -alpha, ctx, ply + 1);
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
  if (d > 5) return alpha;
  const side = s.turn;
  for (const m of ordered(s, pseudoMoves(s).filter((m) => s.board[m.to] || m.promo))) {
    makeMove(s, m);
    if (inCheck(s.board, side)) { undoMove(s); continue; }
    const v = -quiesce(s, -beta, -alpha, ctx, d + 1);
    undoMove(s);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
export function bestMove(state, level = 'medium', rand = Math.random) {
  const s = parse(toFen(state)); s.seen = null;
  const moves = ordered(s, legalMoves(s));
  if (!moves.length) return null;
  const cfg = { easy: { depth: 1, time: 300, noise: 160 }, medium: { depth: 3, time: 1000, noise: 20 }, hard: { depth: 6, time: 1800, noise: 0 } }[level] || { depth: 3, time: 1000, noise: 20 };
  const ctx = { deadline: Date.now() + cfg.time, stop: false, nodes: 0 };
  let best = moves[0], order = moves;
  for (let d = 1; d <= cfg.depth; d++) {
    let alpha = -Infinity, cur = null; const scored = [];
    for (const m of order) {
      makeMove(s, m);
      let v = -search(s, d - 1, -Infinity, -alpha + cfg.noise, ctx, 1);
      undoMove(s);
      if (ctx.stop) break;
      if (cfg.noise) v += (rand() - 0.5) * cfg.noise;
      scored.push({ m, v });
      if (v > alpha) { alpha = v; cur = m; }
    }
    if (cur) best = cur;
    if (ctx.stop) break;
    if (alpha > 90000) break;
    order = scored.sort((a, b) => b.v - a.v).map((x) => x.m);
  }
  return best;
}
