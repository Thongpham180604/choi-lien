// Chia Hình – chia bảng thành các hình chữ nhật, mỗi hình chứa đúng một con số và có diện tích bằng đúng số đó (lối chơi kiểu Shikaku). Kéo để vẽ hình, chạm hình để xoá.
import { puzzle, rng, Hub, T, text, TOP } from './puzzle.js';
const W = 360, H = 620, N = 30, SIZE = { s6: 6, s8: 8, s10: 10 };
const HUES = [262, 340, 150, 40, 200, 20, 100, 300, 180, 60];
function gen(n, i, seed) { const r = rng(seed * 7919 + i * 104729 + n * 31), own = new Array(n * n).fill(-1), rects = [], maxA = Math.min(n * 2, 4 + Math.floor(i / 3) + (n >> 1));
  for (let c = 0; c < n * n; c++) { if (own[c] >= 0) continue; const x0 = c % n, y0 = (c / n) | 0, opts = [];
    for (let h = 1; y0 + h <= n; h++) for (let w = 1; x0 + w <= n; w++) { if (w * h > maxA) break; let ok = true; for (let y = y0; y < y0 + h && ok; y++) for (let x = x0; x < x0 + w; x++) if (own[y * n + x] >= 0) { ok = false; break; } if (!ok) break; opts.push([w, h]); }
    let pickO = opts.filter(([w, h]) => w * h >= 2 && w * h <= maxA); if (!pickO.length) pickO = opts; const wt = pickO.map(([w, h]) => Math.sqrt(w * h) * (w === h ? 0.8 : 1)); let tot = wt.reduce((a, b) => a + b, 0), u = r() * tot, k = 0; while (u > wt[k]) u -= wt[k++];
    const [w, h] = pickO[Math.min(k, pickO.length - 1)], id = rects.length; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) own[y * n + x] = id; rects.push([x0, y0, w, h]); }
  const num = new Array(n * n).fill(0); for (const [x, y, w, h] of rects) { const cx = x + Math.floor(r() * w), cy = y + Math.floor(r() * h); num[cy * n + cx] = w * h; }
  return { n, num, rs: [], par: rects.length, sol: rects }; }
const geo = (n) => { const cs = Math.min(Math.floor((W - 24) / n), 56); return { cs, ox: (W - cs * n) / 2, oy: TOP + 22 }; };
const cellOf = (s, x, y, clampIt) => { const { cs, ox, oy } = geo(s.n); let c = Math.floor((x - ox) / cs), r = Math.floor((y - oy) / cs); if (clampIt) { c = Math.max(0, Math.min(s.n - 1, c)); r = Math.max(0, Math.min(s.n - 1, r)); } return c >= 0 && r >= 0 && c < s.n && r < s.n ? [c, r] : null; };
const inside = ([x, y, w, h], cx, cy) => cx >= x && cy >= y && cx < x + w && cy < y + h;
const overl = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
function nums(s, R) { const o = []; for (let y = R[1]; y < R[1] + R[3]; y++) for (let x = R[0]; x < R[0] + R[2]; x++) if (s.num[y * s.n + x]) o.push(s.num[y * s.n + x]); return o; }
const good = (s, R) => { const k = nums(s, R); return k.length === 1 && k[0] === R[2] * R[3]; };
puzzle({ tl: [45, 90, 150], /* [w21] giây chuẩn của Thử thách giờ theo chế độ */
  W, H, modes: [['s6', '6×6', '6×6'], ['s8', '8×8', '8×8'], ['s10', '10×10', '10×10']], count: () => N,
  level: (m, i) => gen(SIZE[m], i, 29), par: (s) => s.par,
  down(x, y, s, ui) { const c = cellOf(s, x, y); ui.a = c; ui.b = c; ui.drag = !!c; return null; },
  move(x, y, isDown, s, ui) { if (isDown && ui.drag) ui.b = cellOf(s, x, y, true); return null; },
  up(x, y, s, ui) { if (!ui.drag) return null; ui.drag = false; const a = ui.a, b = ui.b; ui.a = ui.b = null; if (!a || !b) return null;
    if (a[0] === b[0] && a[1] === b[1]) { const k = s.rs.findIndex((R) => inside(R, a[0], a[1])); if (k >= 0) return ['del', k]; }
    return ['add', Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]) + 1, Math.abs(a[1] - b[1]) + 1]; },
  key(c, s, ui, go) { const n = s.n; ui.cur = ui.cur || [0, 0]; ui.kb = true; const [x, y] = ui.cur;
    if (c === 'ArrowLeft') ui.cur = [Math.max(0, x - 1), y]; if (c === 'ArrowRight') ui.cur = [Math.min(n - 1, x + 1), y]; if (c === 'ArrowUp') ui.cur = [x, Math.max(0, y - 1)]; if (c === 'ArrowDown') ui.cur = [x, Math.min(n - 1, y + 1)];
    if (c === 'Space' || c === 'Enter') { if (!ui.anchor) ui.anchor = ui.cur.slice(); else { const a = ui.anchor, b = ui.cur; ui.anchor = null; if (a[0] === b[0] && a[1] === b[1]) { const k = s.rs.findIndex((R) => inside(R, a[0], a[1])); if (k >= 0) return go(['del', k]); } go(['add', Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]) + 1, Math.abs(a[1] - b[1]) + 1]); } }
    if (c === 'Escape') ui.anchor = null; },
  apply(s, m) { if (m[0] === 'del') { s.rs.splice(m[1], 1); Hub.sound.tone(260, 0.06, 'triangle', 0.07); return s; }
    const R = m.slice(1); if (R[2] * R[3] === 1 && !s.num[R[1] * s.n + R[0]]) return null; s.rs = s.rs.filter((q) => !overl(q, R)); s.rs.push(R); Hub.sound.tone(good(s, R) ? 720 : 420, 0.06, 'sine', 0.08); return s; },
  // Gợi ý: đặt hộ một hình đúng của lời giải mà bạn chưa vẽ
  reveal(s) { const R = s.sol.find((q) => !s.rs.some((r) => r[0] === q[0] && r[1] === q[1] && r[2] === q[2] && r[3] === q[3])); return R ? { move: ['add', R[0], R[1], R[2], R[3]] } : null; },
  solved: (s) => s.rs.reduce((a, R) => a + R[2] * R[3], 0) === s.n * s.n && s.rs.every((R) => good(s, R)),
  onSolve(mode, i) { if (mode === 's10' && i >= 19) Hub.unlock('carpenter'); },
  hint: (s) => T('Đã phủ ', 'Covered ') + s.rs.reduce((a, R) => a + R[2] * R[3], 0) + '/' + s.n * s.n + T(' ô', ' cells'),
  draw(ctx, s, ui) { const n = s.n, { cs, ox, oy } = geo(n);
    ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.roundRect(ox - 8, oy, cs * n + 16, cs * n + 12, 14); ctx.fill(); ctx.fillStyle = '#cfc2ec'; ctx.beginPath(); ctx.roundRect(ox - 6, oy - 6, cs * n + 12, cs * n + 12, 12); ctx.fill(); for (let c = 0; c < n * n; c++) { ctx.fillStyle = ((c % n) + ((c / n) | 0)) % 2 ? '#fbf9ff' : '#fff'; ctx.fillRect(ox + (c % n) * cs, oy + ((c / n) | 0) * cs, cs, cs); } // [w20] khay có bóng + ô bàn cờ nhạt
    ctx.strokeStyle = '#ece6fb'; ctx.lineWidth = 1; ctx.beginPath(); for (let t = 1; t < n; t++) { ctx.moveTo(ox + t * cs, oy); ctx.lineTo(ox + t * cs, oy + n * cs); ctx.moveTo(ox, oy + t * cs); ctx.lineTo(ox + n * cs, oy + t * cs); } ctx.stroke();
    s.rs.forEach((R, k) => { const ok = good(s, R), hue = HUES[(R[0] * 3 + R[1] * 7) % HUES.length]; ctx.fillStyle = ok ? 'hsla(' + hue + ',70%,82%,.9)' : 'rgba(232,83,111,.16)'; ctx.strokeStyle = ok ? 'hsl(' + hue + ',45%,45%)' : '#e8536f'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(ox + R[0] * cs + 3, oy + R[1] * cs + 3, R[2] * cs - 6, R[3] * cs - 6, 8); ctx.fill(); ctx.stroke(); });
    if (ui.drag && ui.a && ui.b) { const x = Math.min(ui.a[0], ui.b[0]), y = Math.min(ui.a[1], ui.b[1]), w = Math.abs(ui.a[0] - ui.b[0]) + 1, h = Math.abs(ui.a[1] - ui.b[1]) + 1; ctx.fillStyle = 'rgba(242,193,78,.3)'; ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(ox + x * cs + 2, oy + y * cs + 2, w * cs - 4, h * cs - 4, 8); ctx.fill(); ctx.stroke(); text(ctx, w + '×' + h + ' = ' + w * h, ox + (x + w / 2) * cs, oy + y * cs - 10 < TOP ? oy + (y + h) * cs + 14 : oy + y * cs - 10, 13, '#b07a10', 'center', 900); }
    for (let c = 0; c < n * n; c++) if (s.num[c]) { const x = ox + (c % n) * cs + cs / 2, y = oy + ((c / n) | 0) * cs + cs / 2; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, cs * 0.32, 0, 7); ctx.fill(); text(ctx, String(s.num[c]), x, y + 1, cs * 0.42, '#352d5c', 'center', 900); }
    if (ui.kb && ui.cur) { const [x, y] = ui.cur; ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 3; ctx.strokeRect(ox + x * cs + 2, oy + y * cs + 2, cs - 4, cs - 4); if (ui.anchor) { ctx.setLineDash([5, 4]); ctx.strokeRect(ox + ui.anchor[0] * cs + 4, oy + ui.anchor[1] * cs + 4, cs - 8, cs - 8); ctx.setLineDash([]); } }
    text(ctx, T('Kéo để vẽ hình chữ nhật · chạm vào hình để xoá', 'Drag to draw a rectangle · tap one to remove it'), W / 2, oy + n * cs + 28, 11.5, '#655e85', 'center', 700);
    text(ctx, T('Mỗi hình chứa đúng 1 số = số ô của hình', 'Each rectangle holds exactly one number = its area'), W / 2, oy + n * cs + 46, 11, '#8a83a8', 'center', 700);
  }
});
