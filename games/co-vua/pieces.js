// Quân cờ vẽ bằng đường nét (không phụ thuộc phông chữ của máy) – hệ toạ độ 100×100.
// Mỗi quân gồm các mảng tô (f), nét chi tiết (l) và chấm tròn (c: [x, y, r]).
const BASE = 'M24 92 Q19 92 19 88 L19 85 Q19 81 24 81 L76 81 Q81 81 81 85 L81 88 Q81 92 76 92 Z';
export const PIECES = {
  P: { f: ['M50 15 A12.5 12.5 0 0 1 59 36 Q66 39 65 44 L58 45 Q59 63 71 81 L29 81 Q41 63 42 45 L35 44 Q34 39 41 36 A12.5 12.5 0 0 1 50 15 Z', BASE], l: [] },
  R: { f: ['M27 15 L38 15 L38 23 L45 23 L45 15 L55 15 L55 23 L62 23 L62 15 L73 15 L73 34 L66 40 L66 67 L73 81 L27 81 L34 67 L34 40 L27 34 Z', BASE], l: ['M34 40 L66 40', 'M34 67 L66 67'] },
  B: { f: ['M50 20 Q71 35 65 53 Q63 59 58 61 L42 61 Q37 59 35 53 Q29 35 50 20 Z', 'M36 61 L64 61 L62 68 L38 68 Z', 'M40 68 L60 68 Q62 74 71 81 L29 81 Q38 74 40 68 Z', BASE], l: ['M55 31 L45 46', 'M44 54 L56 54'], c: [[50, 13, 6]] },
  N: { f: ['M29 81 L71 81 Q73 62 67 47 Q62 34 65 21 Q58 11 46 12 L42 5 L38 14 Q27 21 21 37 Q19 43 23 47 Q28 50 33 45 L39 41 Q45 41 47 36 Q47 47 37 57 Q28 65 29 81 Z', BASE], l: ['M57 17 Q55 30 60 44'], c: [[41, 23, 2.6]], dot: true },
  Q: { f: ['M18 31 L31 62 L36 25 L45 59 L50 20 L55 59 L64 25 L69 62 L82 31 L73 70 L27 70 Z', 'M27 70 L73 70 L75 81 L25 81 Z', BASE], l: ['M28 63 L72 63'], c: [[18, 28, 5], [36, 22, 5], [50, 16, 5.5], [64, 22, 5], [82, 28, 5]] },
  K: { f: ['M46.5 4 L53.5 4 L53.5 10 L59.5 10 L59.5 17 L53.5 17 L53.5 24 L46.5 24 L46.5 17 L40.5 17 L40.5 10 L46.5 10 Z', 'M29 38 Q22 28 33 25 Q44 23 50 31 Q56 23 67 25 Q78 28 71 38 L65 63 L35 63 Z', 'M35 63 L65 63 L71 81 L29 81 Z', BASE], l: ['M35 63 L65 63', 'M50 31 L50 58', 'M36 48 Q50 42 64 48'] }
};
const cache = {};
function paths(k) { return cache[k] || (cache[k] = { f: PIECES[k].f.map((d) => new Path2D(d)), l: PIECES[k].l.map((d) => new Path2D(d)) }); }
const INK = '#2f2752', PAPER = '#fdfbff', DARK = '#3b3166', DARK_LINE = '#d9d1f5';
// Vẽ quân cờ có tâm (x, y), cạnh khung = size
export function drawPieceArt(ctx, p, x, y, size) {
  const k = p.toUpperCase(), white = p === k, P = paths(k), sc = size / 100;
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(sc, sc);
  ctx.fillStyle = 'rgba(30,20,60,.18)'; ctx.beginPath(); ctx.ellipse(50, 93, 33, 5, 0, 0, 7); ctx.fill();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const body = white ? PAPER : DARK, edge = white ? INK : '#1d1638';
  for (const f of P.f) {
    ctx.fillStyle = body; ctx.fill(f);
    ctx.strokeStyle = edge; ctx.lineWidth = 4.2; ctx.stroke(f);
  }
  for (const c of PIECES[k].c || []) {
    ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7);
    if (PIECES[k].dot) { ctx.fillStyle = white ? INK : DARK_LINE; ctx.fill(); }
    else { ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 4.2; ctx.stroke(); }
  }
  ctx.strokeStyle = white ? INK : DARK_LINE; ctx.lineWidth = 3.2;
  for (const l of P.l) ctx.stroke(l);
  ctx.restore();
}
// Bản SVG cho nút phong cấp
export function pieceSVG(p) {
  const k = p.toUpperCase(), white = p === k, body = white ? PAPER : DARK, edge = white ? INK : '#1d1638', line = white ? INK : DARK_LINE, D = PIECES[k];
  let s = '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">';
  for (const d of D.f) s += '<path d="' + d + '" fill="' + body + '" stroke="' + edge + '" stroke-width="4.2" stroke-linejoin="round"/>';
  for (const c of D.c || []) s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="' + (D.dot ? line : body) + '"' + (D.dot ? '' : ' stroke="' + edge + '" stroke-width="4.2"') + '/>';
  for (const d of D.l) s += '<path d="' + d + '" fill="none" stroke="' + line + '" stroke-width="3.2" stroke-linecap="round"/>';
  return s + '</svg>';
}
