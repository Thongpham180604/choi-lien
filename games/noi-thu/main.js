// Nối Thú Cưng – nối hai ô cùng con thú bằng đường gấp ≤ 2 lần rẽ. Bàn lớn phủ kín màn hình (16×8 / 14×8 / 12×7,
// tự xoay dọc–ngang), thanh thời gian mỗi màn, 9 kiểu trượt ô, 36 màn × 3 độ khó có sao, Vô tận, Thử thách ngày,
// Thư giãn (không giờ) và Đấu 2 người cùng máy. Hình thú tự vẽ (art.js), logic thuần trong logic.js.
import { Hub, T, particles, FONT, clamp } from './kit.js';
import * as L from './logic.js';
import { drawPet, tileBg, mix, NAMES } from './art.js';
import { net2p } from './net2p.js';
// [w25] 🌐 Online: đấu trên CÙNG một bàn, mỗi người một máy, thay phiên như Đấu 2 người. Chủ phòng giữ luật: khách gửi cặp định nối,
// chủ phòng kiểm tra, áp dụng rồi gửi lại cả bàn (≈130 ô) sau mỗi nước – không bao giờ lệch. Hết giờ lượt do chủ phòng tính.
// Toạ độ gửi đi theo hướng bàn chuẩn (mỗi máy có thể xoay bàn dọc/ngang khác nhau).
const NET = net2p({
  title: () => T('Nối Thú Cưng · Online', 'Pet Link · Online'), chip: 'bl',
  onEnter() { if (S.screen === 'play') { S.screen = 'menu'; S.state = 'idle'; } S.online = false; menuView = 'main'; menuEl.hidden = false; renderMenu(); },
  onStart(g) { netBegin(g); },
  onMsg(m) { netMsg(m); },
  onResult(r) { netResult(r); },
  onExit() { S.online = false; showMenu(); },
  onBack() { if (S.online && NET.isHost) NET.send({ t: 'st', n: S.n, st: snap() }); },
  cfg: () => ({ d: S.diff, f: NET.round % 2 })
});

const cv = document.getElementById('cv'), ctx = cv.getContext('2d'), area = cv.parentElement;
const P = particles(420);
const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
let VW = 0, VH = 0, PX = 1;

// ---------- Lưu tiến trình (khoá mới, không đụng dữ liệu cũ: điểm cũ ở chế độ 'default' = Vô tận · Thường) ----------
const PROG_KEY = 'prog';
function loadProg() {
  const p = Hub.get(PROG_KEY, null) || {};
  const out = { v: 1, diff: L.DIFFS.includes(p.diff) ? p.diff : 'normal', stars: { easy: [], normal: [], hard: [] }, tut: !!p.tut, endless: p.endless || {}, duo: p.duo || 0, relax: p.relax || 0 };
  if (p.stars) for (const d of L.DIFFS) if (Array.isArray(p.stars[d])) out.stars[d] = p.stars[d].map((v) => clamp(v | 0, 0, 3));
  return out;
}
const prog = loadProg();
const saveProg = () => Hub.set(PROG_KEY, prog);
const totalStars = (d) => (d ? prog.stars[d] : [].concat(...L.DIFFS.map((k) => prog.stars[k]))).reduce((a, b) => a + (b || 0), 0);
const unlockedTo = (d) => { const s = prog.stars[d]; let i = 0; while (i < L.LEVELS && s[i] > 0) i++; return Math.min(L.LEVELS - 1, i); };

// ---------- Trạng thái ván ----------
const MODES = ['camp', 'endless', 'daily', 'relax', 'duo'];
const S = { screen: 'menu', mode: 'camp', diff: prog.diff, lv: 0, spec: null, g: null, gmode: 0, tr: false, rand: Math.random,
  time: 0, maxT: 1, hints: 0, mixes: 0, score: 0, combo: 0, comboT: 0, bestCombo: 0, sel: null, hint: null, link: null, linkT: 0,
  dying: [], off: null, state: 'idle', intro: 0, endT: 0, endFn: null, pairs: 0, total: 0, shake: null, flip: 0, tick: 0,
  cur: null, kb: false, turn: 0, pts: [0, 0], turnT: 0, streak: 0, lowWarn: false, levelsDone: 0, banner: null };
const timed = () => S.mode !== 'relax' && S.mode !== 'duo';
const GNAME = [['Đứng yên', 'Still'], ['Rơi xuống', 'Fall down'], ['Bay lên', 'Float up'], ['Dồn trái', 'Slide left'], ['Dồn phải', 'Slide right'], ['Dồn vào giữa', 'Squeeze to middle'], ['Tách lên – xuống', 'Split up & down'], ['Khép vào giữa', 'Close to centre'], ['Tách trái – phải', 'Split left & right']];
const DNAME = { easy: ['Dễ', 'Easy'], normal: ['Thường', 'Normal'], hard: ['Khó', 'Hard'] };
const tr2 = (a) => T(a[0], a[1]);

function newRand(seed) { return L.rng(seed == null ? (Math.random() * 4294967295) >>> 0 : seed); }
function specFor(mode, lv) {
  if (mode === 'daily') { const r = Hub.daily.rng(); const s = L.levelSpec('normal', 14); s.gravity = 1 + Math.floor(r() * 8); s.kinds = 28; return s; }
  if (mode === 'duo') { const s = L.levelSpec(S.diff, 3); s.gravity = 0; return s; }
  return L.levelSpec(S.diff, lv);
}
function begin(mode, lv = 0, keepScore = false, netSeed = null) {
  S.mode = mode; S.lv = lv; S.spec = specFor(mode, lv); S.online = false; S.rsel = null; S.pending = false;
  const seed = mode === 'daily' ? Hub.daily.seed : netSeed; S.rand = newRand(seed);
  const res = L.generate(S.spec.cols, S.spec.rows, S.spec.kinds, S.spec.gravity, S.rand);
  S.g = res.g; S.gmode = S.spec.gravity; S.tr = false;
  S.off = new Float32Array(S.spec.cols * S.spec.rows * 2);
  S.maxT = S.spec.time; S.time = S.maxT;
  if (!keepScore) { S.score = 0; S.bestCombo = 0; S.levelsDone = 0; S.hints = S.spec.hints; S.mixes = S.spec.mixes; S.pts = [0, 0]; }
  else { const b = S.spec; S.hints = Math.min(S.hints + 1, b.hints + 2); S.mixes = Math.min(S.mixes + 1, b.mixes + 2); if (b.autoFree) { S.hints = Math.max(S.hints, b.hints); S.mixes = Math.max(S.mixes, b.mixes); } }
  S.combo = 0; S.comboT = 0; S.sel = null; S.hint = null; S.link = null; S.dying.length = 0; S.shake = null; S.flip = 0; S.cur = null;
  S.pairs = 0; S.total = L.count(S.g) / 2; S.state = 'play'; S.intro = RM ? 0.6 : 1.5; S.endT = 0; S.endFn = null; S.lowWarn = false; S.tick = 0;
  S.turn = 0; S.turnT = L.DIFF[S.diff].turn; S.streak = 0; S.banner = null;
  S.screen = 'play'; P.clear(); menuEl.hidden = true;
  layout(true); Hub.started();
  if (!prog.tut && mode !== 'duo') { prog.tut = true; saveProg(); S.banner = { t: 5, vi: 'Chạm 2 con giống nhau – đường nối gấp tối đa 2 lần, được vòng ra ngoài viền', en: 'Tap two matching pets – the link may bend at most twice and can go round the outside' }; }
}

// ---------- Bố cục: canvas phủ kín vùng chơi, chọn hướng bàn + vị trí HUD cho ô to nhất ----------
const LY = { ok: false, hud: 'top', tw: 40, th: 44, bx: 0, by: 0, C: 1, R: 1, btn: [], hudR: null };
function fitCanvas() {
  const w = Math.max(1, Math.floor(area.clientWidth)), h = Math.max(1, Math.floor(area.clientHeight));
  let dpr = Math.min(window.devicePixelRatio || 1, 2); if (w * h * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (w * h)));
  if (w === VW && h === VH && dpr === PX) return false;
  VW = w; VH = h; PX = dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  return true;
}
function fitBoard(c, r, x, y, w, h) {
  let tw = w / (c + 0.8), th = h / (r + 0.8);
  tw = Math.min(tw, th / 0.9); th = Math.min(th, tw * 1.16);
  return { c, r, tw, th, bx: x + (w - tw * c) / 2, by: y + (h - th * r) / 2, size: Math.min(tw, th) };
}
function hudTop() { return Math.round(clamp(VH * 0.085, 74, 112)); }
function hudSide() { return Math.round(clamp(VW * 0.15, 118, 220)); }
function layout(force) {
  if (!S.spec) return;
  const pad = Math.round(clamp(Math.min(VW, VH) * 0.012, 4, 14)), nc = S.spec.cols, nr = S.spec.rows;
  let best = null;
  for (const tr of [false, true]) for (const hud of ['top', 'side']) {
    const c = tr ? nr : nc, r = tr ? nc : nr;
    const f = hud === 'top' ? fitBoard(c, r, pad, hudTop() + pad, VW - 2 * pad, VH - hudTop() - 2 * pad) : fitBoard(c, r, hudSide() + pad, pad, VW - hudSide() - 2 * pad, VH - 2 * pad);
    f.tr = tr; f.hud = hud; const sc = f.size * (tr === S.tr && !force ? 1.06 : 1) * (hud === LY.hud ? 1.02 : 1);
    if (!best || sc > best.sc) { best = f; best.sc = sc; }
  }
  LY.ok = best.size >= 6; if (!LY.ok) return; // khung đang co về 0 (đổi hướng/ẩn) – chờ lần đo sau
  if (best.tr !== S.tr) transposeBoard();
  Object.assign(LY, { hud: best.hud, tw: best.tw, th: best.th, bx: best.bx, by: best.by, C: best.c, R: best.r });
  buildHud(); bgKey = '';
}
function transposeBoard() {
  const C = S.g[0].length, R = S.g.length, off = new Float32Array(S.off.length);
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const i = (y * C + x) * 2, j = (x * R + y) * 2; off[j] = S.off[i + 1]; off[j + 1] = S.off[i]; }
  S.g = L.transpose(S.g); S.off = off; S.gmode = L.TRANSPOSE_G[S.gmode]; S.tr = !S.tr;
  const sw = (p) => (p ? [p[1], p[0]] : p);
  S.sel = sw(S.sel); S.cur = sw(S.cur); if (S.hint) S.hint = S.hint.map(sw); S.link = null; S.shake = null; S.dying.forEach((d) => { const t = d.x; d.x = d.y; d.y = t; });
}

// ---------- HUD: nút bấm vẽ trên canvas (≥ 44 px) ----------
function buildHud() {
  const B = []; LY.btn = B;
  if (LY.hud === 'top') {
    const h = hudTop(), bs = Math.round(clamp(h * 0.56, 44, 60)), y = Math.round((h - 22 - bs) / 2) + 4, gap = 8;
    let x = VW - 8 - bs;
    B.push({ id: 'home', x, y, w: bs, h: bs }); x -= bs + gap;
    if (S.mode !== 'duo') { B.push({ id: 'mix', x, y, w: bs, h: bs }); x -= bs + gap; B.push({ id: 'hint', x, y, w: bs, h: bs }); x -= bs + gap; }
    LY.hudR = { x: 8, y, w: x - 8, h: bs, barY: h - 20, barX: 12, barW: VW - 24 };
  } else {
    const w = hudSide(), bs = Math.round(clamp(w * 0.36, 44, 64)), two = w - 20 >= bs * 2 + 8, infoH = 150;
    const btnH = S.mode === 'duo' ? bs : (two ? bs * 2 + 10 : bs * 3 + 20);
    const y0 = Math.max(8, Math.round((VH - infoH - btnH) / 2)); let y = y0 + infoH;
    LY.hudR = { x: 10, y: y0, w: w - 20 };
    if (S.mode !== 'duo') {
      if (two) { const bw = (w - 28) / 2; B.push({ id: 'hint', x: 10, y, w: bw, h: bs }); B.push({ id: 'mix', x: 18 + bw, y, w: bw, h: bs }); y += bs + 10; }
      else { B.push({ id: 'hint', x: 10, y, w: w - 20, h: bs }); y += bs + 10; B.push({ id: 'mix', x: 10, y, w: w - 20, h: bs }); y += bs + 10; }
    }
    B.push({ id: 'home', x: 10, y, w: w - 20, h: bs });
  }
}

// ---------- Vẽ ----------
const TILE = new Map(); let tileKey = '';
function tileImg(k) {
  const g = Math.max(1, LY.tw * 0.05), w = LY.tw - g, h = LY.th - g, key = k;
  const want = Math.round(w * PX) + 'x' + Math.round(h * PX);
  if (want !== tileKey) { TILE.clear(); tileKey = want; }
  let c = TILE.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = Math.ceil(w * PX); c.height = Math.ceil(h * PX);
  const o = c.getContext('2d'); o.scale(PX, PX);
  const d = Math.max(2, h * 0.075), r = Math.min(w, h) * 0.2, bg = tileBg(k);
  o.fillStyle = 'rgba(40,30,80,.16)'; o.beginPath(); o.roundRect(0.5, d * 0.6, w - 1, h - d * 0.6, r); o.fill();
  o.fillStyle = mix(bg, '#5a4a8a', 0.32); o.beginPath(); o.roundRect(0, d * 0.4, w, h - d * 0.4 - 0.5, r); o.fill();
  const gr = o.createLinearGradient(0, 0, 0, h - d); gr.addColorStop(0, mix(bg, '#ffffff', 0.7)); gr.addColorStop(0.45, mix(bg, '#ffffff', 0.25)); gr.addColorStop(1, bg);
  o.fillStyle = gr; o.beginPath(); o.roundRect(0, 0, w, h - d, r); o.fill();
  o.strokeStyle = 'rgba(255,255,255,.9)'; o.lineWidth = 1.2; o.beginPath(); o.roundRect(1, 1, w - 2, h - d - 2, r * 0.85); o.stroke();
  o.save(); o.translate(w / 2, (h - d) / 2 + 0.5); drawPet(o, k, Math.min(w * 0.94, h - d) * 0.42); o.restore();
  TILE.set(key, c); return c;
}
let bgKey = '', bgC = null;
function paintBg() {
  const key = VW + 'x' + VH + '@' + PX + ':' + LY.bx + ',' + LY.by + ',' + LY.tw + ',' + LY.C + ',' + LY.R + ',' + LY.hud;
  if (key === bgKey && bgC) return; bgKey = key;
  bgC = bgC || document.createElement('canvas'); bgC.width = Math.ceil(VW * PX); bgC.height = Math.ceil(VH * PX);
  const o = bgC.getContext('2d'); o.setTransform(PX, 0, 0, PX, 0, 0);
  const gr = o.createLinearGradient(0, 0, VW * 0.3, VH); gr.addColorStop(0, '#e9f7ff'); gr.addColorStop(0.5, '#f3ecff'); gr.addColorStop(1, '#ffeef4'); o.fillStyle = gr; o.fillRect(0, 0, VW, VH);
  const r = L.rng(7); for (let i = 0; i < 26; i++) { const x = r() * VW, y = r() * VH, s = 6 + r() * 12; o.fillStyle = 'rgba(123,104,200,' + (0.05 + r() * 0.05) + ')'; paw(o, x, y, s, r() * 6.28); }
  for (let i = 0; i < 5; i++) { const x = r() * VW, y = r() * VH, rr = 80 + r() * 160, rg = o.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, ['rgba(255,214,120,.22)', 'rgba(120,200,255,.2)', 'rgba(255,150,200,.18)'][i % 3]); rg.addColorStop(1, 'rgba(255,255,255,0)'); o.fillStyle = rg; o.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  if (S.spec) { // khung bàn chơi (chừa nửa ô quanh viền cho đường nối vòng ngoài)
    const m = Math.min(LY.tw, LY.th) * 0.42, x = LY.bx - m, y = LY.by - m, w = LY.tw * LY.C + m * 2, h = LY.th * LY.R + m * 2;
    o.fillStyle = 'rgba(70,50,140,.10)'; o.beginPath(); o.roundRect(x, y + 4, w, h, 18); o.fill();
    const pg = o.createLinearGradient(0, y, 0, y + h); pg.addColorStop(0, 'rgba(255,255,255,.78)'); pg.addColorStop(1, 'rgba(248,244,255,.66)'); o.fillStyle = pg; o.beginPath(); o.roundRect(x, y, w, h, 18); o.fill();
    o.strokeStyle = 'rgba(123,104,200,.22)'; o.lineWidth = 1.5; o.stroke();
    // HUD nền
    o.fillStyle = 'rgba(255,255,255,.72)'; o.strokeStyle = 'rgba(123,104,200,.18)';
    if (LY.hud === 'top') { o.beginPath(); o.roundRect(4, 4, VW - 8, hudTop() - 6, 16); o.fill(); o.stroke(); }
    else { o.beginPath(); o.roundRect(4, 4, hudSide() - 4, VH - 8, 18); o.fill(); o.stroke(); }
  }
}
function paw(o, x, y, s, a) { o.save(); o.translate(x, y); o.rotate(a); o.beginPath(); o.ellipse(0, s * 0.3, s * 0.5, s * 0.42, 0, 0, 6.3); o.fill(); for (const [px, py] of [[-0.55, -0.25], [-0.2, -0.6], [0.2, -0.6], [0.55, -0.25]]) { o.beginPath(); o.arc(px * s, py * s, s * 0.2, 0, 6.3); o.fill(); } o.restore(); }
const cellX = (x) => (x < 0 ? LY.bx - Math.min(LY.tw, LY.th) * 0.24 : x >= LY.C ? LY.bx + LY.C * LY.tw + Math.min(LY.tw, LY.th) * 0.24 : LY.bx + (x + 0.5) * LY.tw);
const cellY = (y) => (y < 0 ? LY.by - Math.min(LY.tw, LY.th) * 0.24 : y >= LY.R ? LY.by + LY.R * LY.th + Math.min(LY.tw, LY.th) * 0.24 : LY.by + (y + 0.5) * LY.th);
let tg = 0, layC = null, layH = 0, layK = '';
const isAt = (p, x, y) => p && p[0] === x && p[1] === y;
function dyn(x, y, i) { return S.off[i] !== 0 || S.off[i + 1] !== 0 || isAt(S.sel, x, y) || isAt(S.rsel, x, y) || (S.shake && S.shake.x === x && S.shake.y === y) || (S.hint && (isAt(S.hint[0], x, y) || isAt(S.hint[1], x, y))); }
function render() {
  if (S.screen !== 'play' || !S.g || !LY.ok) { if (menuDirty) { menuDirty = false; paintBg(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bgC, 0, 0); } return; }
  paintBg();
  const { tw, th, bx, by } = LY, g = S.g, R = g.length, C = g[0].length, gap = Math.max(1, tw * 0.05), w = tw - gap, h = th - gap, lift = Math.max(2, h * 0.075);
  const flipK = S.flip > 0 ? Math.abs(Math.cos((1 - S.flip / 0.4) * Math.PI)) : 1;
  // Lớp tĩnh = nền + mọi ô đang đứng yên, chỉ vẽ lại khi bàn đổi (băm nhanh, không cấp phát) → mỗi khung 1 lệnh drawImage
  const useL = flipK >= 1 && !S.noLayer; let hsh = 7;
  if (useL) for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const i = (y * C + x) * 2; hsh = (Math.imul(hsh, 31) + (dyn(x, y, i) ? 977 : g[y][x] + 2)) | 0; }
  if (!useL) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bgC, 0, 0); }
  else {
    if (!layC || layH !== hsh || layK !== bgKey) {
      layH = hsh; layK = bgKey; layC = layC || document.createElement('canvas'); if (layC.width !== bgC.width || layC.height !== bgC.height) { layC.width = bgC.width; layC.height = bgC.height; }
      const o = layC.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.drawImage(bgC, 0, 0); o.setTransform(PX, 0, 0, PX, 0, 0);
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const v = g[y][x], i = (y * C + x) * 2; if (v >= 0 && !dyn(x, y, i)) o.drawImage(tileImg(v), bx + x * tw + gap / 2, by + y * th + gap / 2, w, h); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layC, 0, 0);
  }
  ctx.setTransform(PX, 0, 0, PX, 0, 0);
  let selDraw = null;
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    const v = g[y][x]; if (v < 0) continue;
    const i = (y * C + x) * 2; if (useL && !dyn(x, y, i)) continue;
    const X = bx + (x + S.off[i]) * tw + gap / 2, Y = by + (y + S.off[i + 1]) * th + gap / 2;
    if (S.sel && S.sel[0] === x && S.sel[1] === y) { selDraw = [v, X, Y]; continue; }
    let sx = 0; if (S.shake && S.shake.x === x && S.shake.y === y) sx = Math.sin(S.shake.t * 60) * S.shake.t * 18;
    if (flipK < 1) { ctx.drawImage(tileImg(v), X + w * (1 - flipK) / 2, Y, w * flipK, h); continue; }
    ctx.drawImage(tileImg(v), X + sx, Y, w, h);
    if (S.rsel && S.rsel[0] === x && S.rsel[1] === y) { const a = 0.6 + 0.4 * Math.sin(tg * 6); ctx.strokeStyle = 'rgba(74,143,224,' + a + ')'; ctx.lineWidth = Math.max(3, tw * 0.08); ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.roundRect(X - 1, Y - 1, w + 2, h - lift + 2, Math.min(w, h) * 0.22); ctx.stroke(); ctx.setLineDash([]); }
    if (S.hint && S.hint.some((p) => p[0] === x && p[1] === y)) { const a = 0.55 + 0.45 * Math.sin(tg * 7); ctx.strokeStyle = 'rgba(63,180,122,' + a + ')'; ctx.lineWidth = Math.max(2.5, tw * 0.07); ctx.beginPath(); ctx.roundRect(X - 1, Y - 1, w + 2, h - lift + 2, Math.min(w, h) * 0.22); ctx.stroke(); }
  }
  // ô đang chọn: nhấc lên, phóng to, viền vàng
  if (selDraw) { const [v, X, Y] = selDraw, k = 1.1 + 0.03 * Math.sin(tg * 6), cx = X + w / 2, cy = Y + h / 2 - lift * 0.8;
    ctx.fillStyle = 'rgba(242,170,40,.28)'; ctx.beginPath(); ctx.roundRect(cx - w * k / 2 - 3, cy - h * k / 2 - 3, w * k + 6, h * k + 6, Math.min(w, h) * 0.26); ctx.fill();
    ctx.drawImage(tileImg(v), cx - w * k / 2, cy - h * k / 2, w * k, h * k);
    ctx.strokeStyle = '#f2a516'; ctx.lineWidth = Math.max(2.5, tw * 0.07); ctx.beginPath(); ctx.roundRect(cx - w * k / 2, cy - h * k / 2, w * k, (h - lift) * k, Math.min(w, h) * 0.22 * k); ctx.stroke(); }
  // ô vừa nối: thu nhỏ + xoay + mờ dần
  for (const d of S.dying) { const k = d.t / 0.3, s = 1 + 0.15 * (1 - k) - (1 - k) * (1 - k) * 0; const X = bx + d.x * tw + gap / 2 + w / 2, Y = by + d.y * th + gap / 2 + h / 2;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(X, Y); ctx.rotate((1 - k) * 0.5 * d.s); ctx.scale(s * (0.4 + 0.6 * k), s * (0.4 + 0.6 * k)); ctx.drawImage(tileImg(d.v), -w / 2, -h / 2, w, h); ctx.restore(); }
  // con trỏ bàn phím
  if (S.kb && S.cur) { const X = bx + S.cur[0] * tw + gap / 2, Y = by + S.cur[1] * th + gap / 2; ctx.strokeStyle = '#4a8fe0'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -tg * 30; ctx.beginPath(); ctx.roundRect(X - 2, Y - 2, w + 4, h + 4, 10); ctx.stroke(); ctx.setLineDash([]); }
  // đường nối
  if (S.link && S.linkT > 0) drawLink();
  P.draw(ctx);
  drawHud();
  if (timed() && S.state === 'play' && S.time < Math.min(15, S.maxT * 0.15)) { const a = (0.18 + 0.14 * Math.sin(tg * 9)) * (1 - S.time / Math.min(15, S.maxT * 0.15) * 0.5); vignette(a); }
  if (S.intro > 0 && S.state === 'play') drawIntro();
  else if (S.banner && S.banner.t > 0) drawBanner(T(S.banner.vi, S.banner.en), Math.min(1, S.banner.t * 2));
}
function drawLink() {
  const pts = S.link, a = Math.min(1, S.linkT / 0.18), m = Math.min(LY.tw, LY.th);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = a;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(cellX(x), cellY(y)) : ctx.moveTo(cellX(x), cellY(y))));
  ctx.strokeStyle = 'rgba(255,180,40,.45)'; ctx.lineWidth = m * 0.26; ctx.stroke();
  ctx.strokeStyle = '#ff7a3d'; ctx.lineWidth = m * 0.11; ctx.stroke();
  ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = m * 0.04; ctx.stroke();
  // tia sáng chạy dọc đường nối
  let len = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.abs(cellX(pts[i][0]) - cellX(pts[i - 1][0])) + Math.abs(cellY(pts[i][1]) - cellY(pts[i - 1][1])); seg.push(l); len += l; }
  let d = len * Math.min(1, (0.45 - S.linkT) / 0.25); for (let i = 1; i < pts.length; i++) { if (d <= seg[i - 1]) { const k = seg[i - 1] ? d / seg[i - 1] : 0, x = cellX(pts[i - 1][0]) + (cellX(pts[i][0]) - cellX(pts[i - 1][0])) * k, y = cellY(pts[i - 1][1]) + (cellY(pts[i][1]) - cellY(pts[i - 1][1])) * k; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, m * 0.11, 0, 6.3); ctx.fill(); break; } d -= seg[i - 1]; }
  ctx.restore();
}
let vigC = null, vigKey = '';
function vignette(a) {
  const key = VW + 'x' + VH; if (key !== vigKey) { vigKey = key; vigC = document.createElement('canvas'); vigC.width = 256; vigC.height = 256; const o = vigC.getContext('2d'), rg = o.createRadialGradient(128, 128, 70, 128, 128, 182); rg.addColorStop(0, 'rgba(232,40,80,0)'); rg.addColorStop(1, 'rgba(232,40,80,1)'); o.fillStyle = rg; o.fillRect(0, 0, 256, 256); }
  ctx.globalAlpha = clamp(a, 0, 0.5); ctx.drawImage(vigC, 0, 0, VW, VH); ctx.globalAlpha = 1;
}
function txt(s, x, y, size, color, align = 'left', weight = 800) { ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y); }
function fitTxt(s, x, y, size, maxW, color, align = 'left', weight = 800) { ctx.font = weight + ' ' + size + 'px ' + FONT; const w = ctx.measureText(s).width; if (w > maxW) size = Math.max(9, size * maxW / w); txt(s, x, y, size, color, align, weight); }
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
function title() {
  if (S.mode === 'camp') return T('Màn ', 'Level ') + (S.lv + 1);
  if (S.mode === 'endless') return T('Vô tận · màn ', 'Endless · lv ') + (S.lv + 1);
  if (S.mode === 'daily') return T('Thử thách ngày', 'Daily challenge');
  if (S.mode === 'relax') return T('Thư giãn · bàn ', 'Relax · board ') + (S.lv + 1);
  return S.online ? '🌐 Online' : T('Đấu 2 người', '2 players');
}
function sub() { return (S.mode === 'daily' ? Hub.daily.label() : tr2(DNAME[S.diff])) + ' · ' + gArrow(S.gmode) + ' ' + tr2(GNAME[S.gmode]); }
function gArrow(m) { return ['•', '↓', '↑', '←', '→', '↕', '⇅', '↔', '⇆'][m] || ''; }
function drawHud() {
  const R = LY.hudR, top = LY.hud === 'top', duo = S.mode === 'duo';
  const frac = duo ? S.turnT / L.DIFF[S.diff].turn : timed() ? S.time / S.maxT : 1;
  const low = (duo ? S.turnT < 3 : timed() && S.time < Math.min(15, S.maxT * 0.15)) && S.state === 'play';
  if (top) {
    const h = R.h, cy = R.y + h / 2;
    fitTxt(title(), R.x + 6 + mbX(), cy - 3, clamp(h * 0.36, 14, 20), Math.max(60, R.w * 0.55), '#4b3a99', 'left', 900);
    fitTxt(sub(), R.x + 6 + mbX(), cy + h * 0.32, clamp(h * 0.24, 10, 14), Math.max(60, R.w * 0.55), '#6d6590', 'left', 700);
    if (duo) duoScore(R.x + R.w * 0.72, cy, clamp(h * 0.42, 16, 26), R.w * 0.5);
    else { const sx = R.x + R.w * 0.72, ss = clamp(h * 0.55, 18, 32); fitTxt(String(S.score), sx, cy + ss * 0.36, ss, R.w * 0.3, '#2b2148', 'center', 900);
      if (S.combo > 1 && S.comboT > 0) { ctx.font = '900 ' + ss + 'px ' + FONT; const a = clamp(S.comboT / S.spec.combo, 0, 1), cw = 44, chh = 20, x0 = Math.min(sx + ctx.measureText(String(S.score)).width / 2 + 6, R.x + R.w - cw), y0 = cy - chh / 2, sx2 = x0 + cw / 2; ctx.fillStyle = '#ffe2c2'; ctx.beginPath(); ctx.roundRect(x0, y0, cw, chh, 10); ctx.fill(); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.roundRect(x0, y0 + chh - 4, cw * a, 4, 2); ctx.fill(); txt('×' + S.combo, sx2, y0 + 14, 12, '#c4621c', 'center', 900); } }
    bar(R.barX, R.barY, R.barW, 14, frac, low);
  } else {
    let y = R.y + 22; const x = R.x, w = R.w, cx = x + w / 2;
    fitTxt(title(), cx, y, clamp(w * 0.13, 13, 20), w, '#4b3a99', 'center', 900); y += 20;
    fitTxt(tr2(DNAME[S.diff]) + (S.mode === 'daily' ? ' · ' + Hub.daily.label() : ''), cx, y, 12, w, '#6d6590', 'center', 700); y += 18;
    fitTxt(gArrow(S.gmode) + ' ' + tr2(GNAME[S.gmode]), cx, y, 12, w, '#6d6590', 'center', 700); y += 34;
    if (duo) duoScore(cx, y - 10, clamp(w * 0.16, 15, 24), w); else fitTxt(String(S.score), cx, y, clamp(w * 0.22, 20, 34), w, '#2b2148', 'center', 900);
    y += 14; if (!duo && S.combo > 1 && S.comboT > 0) txt(T('Combo ×', 'Combo ×') + S.combo, cx, y, 12, '#e8862a', 'center', 900);
    y += 8; bar(x, y, w, 14, frac, low);
  }
  for (const b of LY.btn) hudBtn(b);
}
function duoScore(cx, cy, size, maxW) {
  const c = ['#e8536f', '#4a8fe0'], nm = (i) => (i === NET.me ? T('Bạn', 'You') : NET.foeName.slice(0, 8));
  const a = (S.online ? nm(0) : 'P1') + ' ' + S.pts[0], b = S.pts[1] + ' ' + (S.online ? nm(1) : 'P2');
  ctx.font = '900 ' + size + 'px ' + FONT; const tw = Math.max(ctx.measureText(a).width, ctx.measureText(b).width) * 2 + 52; if (maxW && tw > maxW) { size = Math.max(10, size * maxW / tw); ctx.font = '900 ' + size + 'px ' + FONT; }
  const wa = ctx.measureText(a).width;
  txt(a, cx - 10, cy + size * 0.36, size, c[0], 'right', 900); txt(b, cx + 10, cy + size * 0.36, size, c[1], 'left', 900); txt(':', cx, cy + size * 0.32, size, '#6d6590', 'center', 900);
  const tx = S.turn ? cx + 10 : cx - 10 - wa; ctx.fillStyle = c[S.turn]; ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.roundRect(S.turn ? tx - 6 : tx - 6, cy - size * 0.62, wa + 12, size * 1.25, 10); ctx.fill(); ctx.globalAlpha = 1;
}
function bar(x, y, w, h, f, low) {
  f = clamp(f, 0, 1); ctx.fillStyle = 'rgba(60,40,120,.12)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  if (!timed() && S.mode !== 'duo') { txt('∞ ' + T('không giới hạn giờ', 'no time limit'), x + w / 2, y + h - 2, 10, '#6d6590', 'center', 800); return; }
  const c = low ? (Math.sin(tg * 12) > 0 ? '#e8536f' : '#ff8a5c') : f < 0.35 ? '#f2a516' : '#3fb47a', gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, mix(c, '#ffffff', 0.35)); gr.addColorStop(1, c); ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * f), h, h / 2); ctx.fill();
  const t = S.mode === 'duo' ? S.turnT : S.time; ctx.font = '900 ' + Math.max(10, h - 2) + 'px ' + FONT; ctx.textAlign = 'right'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(mmss(t), x + w - 6, y + h - 2.5); ctx.fillStyle = low ? '#b0213f' : '#2b2148'; ctx.fillText(mmss(t), x + w - 6, y + h - 2.5);
}
function hudBtn(b) {
  const n = b.id === 'hint' ? S.hints : b.id === 'mix' ? S.mixes : -1, inf = S.mode === 'relax' && n >= 0, off = n === 0 && !inf, cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = Math.min(b.w, b.h) * 0.24;
  ctx.globalAlpha = off ? 0.45 : 1;
  ctx.fillStyle = 'rgba(60,40,120,.14)'; ctx.beginPath(); ctx.roundRect(b.x, b.y + 3, b.w, b.h, 14); ctx.fill();
  const gr = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); const base = b.id === 'hint' ? '#ffd35a' : b.id === 'mix' ? '#a78bfa' : '#ffffff';
  gr.addColorStop(0, mix(base, '#ffffff', 0.45)); gr.addColorStop(1, base); ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,120,.18)'; ctx.lineWidth = 1; ctx.stroke();
  const ix = n >= 0 && b.w > b.h * 1.3 ? cx - r * 0.9 : cx; drawIcon(b.id, ix, cy, r);
  if (n >= 0) { const s = inf ? '∞' : String(n); if (b.w > b.h * 1.3) txt(s, cx + r * 1.2, cy + r * 0.55, r * 1.5, '#2b2148', 'center', 900); else { const bx = b.x + b.w - 7, by = b.y + 8; ctx.fillStyle = off ? '#9aa0b5' : '#e8536f'; ctx.beginPath(); ctx.arc(bx, by, 9, 0, 6.3); ctx.fill(); txt(s, bx, by + 4, 11, '#fff', 'center', 900); } }
  ctx.globalAlpha = 1;
}
function drawIcon(id, x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#3b2c7a'; ctx.fillStyle = '#3b2c7a'; ctx.lineWidth = Math.max(2, r * 0.22);
  if (id === 'hint') { ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.arc(0, -r * 0.2, r * 0.7, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(r * 0.3, r * 0.55); ctx.lineTo(-r * 0.3, r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.28, r * 0.85); ctx.lineTo(r * 0.28, r * 0.85); ctx.stroke(); }
  else if (id === 'mix') { for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-r, s * r * 0.5); ctx.bezierCurveTo(-r * 0.2, s * r * 0.5, r * 0.2, -s * r * 0.5, r * 0.9, -s * r * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.55, -s * r * 0.85); ctx.lineTo(r * 0.95, -s * r * 0.5); ctx.lineTo(r * 0.55, -s * r * 0.15); ctx.stroke(); } }
  else if (id === 'home') { ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(0, -r * 0.9); ctx.lineTo(r, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.65, -r * 0.2); ctx.lineTo(-r * 0.65, r * 0.85); ctx.lineTo(r * 0.65, r * 0.85); ctx.lineTo(r * 0.65, -r * 0.2); ctx.stroke(); }
  ctx.restore();
}
function drawBanner(s, a) {
  const w = Math.min(VW - 24, 560), m = Math.min(LY.tw, LY.th); ctx.font = '800 ' + clamp(m * 0.34, 13, 18) + 'px ' + FONT;
  const words = s.split(' '), lines = []; let cur = ''; for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(t).width > w - 36) { lines.push(cur); cur = wd; } else cur = t; } if (cur) lines.push(cur);
  const lh = clamp(m * 0.46, 18, 24), h = lines.length * lh + 22, x = (VW - w) / 2, y = LY.by + LY.th * LY.R - h - 8;
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(43,33,72,.88)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  lines.forEach((l, i) => txt(l, VW / 2, y + 14 + lh * (i + 0.72), clamp(m * 0.34, 13, 18), '#fff', 'center', 800)); ctx.globalAlpha = 1;
}
function drawIntro() {
  const k = S.intro > 1.2 ? (1.5 - S.intro) / 0.3 : Math.min(1, S.intro / 0.3), a = clamp(k, 0, 1), cy = LY.by + LY.th * LY.R / 2, h = clamp(VH * 0.2, 110, 170);
  ctx.globalAlpha = a * 0.9; const gr = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); gr.addColorStop(0, 'rgba(91,69,184,.92)'); gr.addColorStop(1, 'rgba(60,44,140,.92)'); ctx.fillStyle = gr; ctx.fillRect(0, cy - h / 2, VW, h); ctx.globalAlpha = a;
  const ts = clamp(h * 0.26, 24, 42); txt(title(), VW / 2, cy - h * 0.1, ts, '#fff', 'center', 900);
  const info = S.mode === 'duo' ? T('Lượt P1 trước · nối sai hoặc hết giờ lượt thì đổi lượt', 'P1 starts · a miss or turn timeout passes the turn') : (gArrow(S.gmode) + ' ' + tr2(GNAME[S.gmode]) + ' · ' + S.total + T(' cặp', ' pairs') + (timed() ? ' · ' + mmss(S.maxT) : ''));
  fitTxt(info, VW / 2, cy + h * 0.2, clamp(h * 0.13, 13, 19), VW - 30, '#ffe9a8', 'center', 800);
  if (S.gmode) { const ax = VW / 2, ay = cy + h * 0.38, t = (tg * 1.4) % 1; ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 3; i++) { const dd = (t + i / 3) % 1; const [dx, dy] = gDir(S.gmode); ctx.globalAlpha = a * (1 - dd); ctx.beginPath(); ctx.arc(ax + dx * (dd - 0.5) * 60, ay + dy * (dd - 0.5) * 16, 4, 0, 6.3); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
function gDir(m) { return [[0, 0], [0, 1], [0, -1], [-1, 0], [1, 0], [0, 0], [0, 0], [0, 0], [0, 0]][m] || [0, 0]; }

// ---------- Luật chơi ----------
function cellAt(px, py) { const x = Math.floor((px - LY.bx) / LY.tw), y = Math.floor((py - LY.by) / LY.th); return x >= 0 && y >= 0 && x < LY.C && y < LY.R ? [x, y] : null; }
const tileCenter = (x, y) => [LY.bx + (x + 0.5) * LY.tw, LY.by + (y + 0.5) * LY.th];
function pick(c) {
  if (S.state !== 'play' || !c) return;
  if (S.intro > 0) S.intro = 0;
  S.banner = null;
  const [x, y] = c, v = S.g[y][x]; if (v < 0) return;
  if (S.online && (S.turn !== NET.me || S.pending)) { if (performance.now() - (S.waitT || 0) > 1500) { S.waitT = performance.now(); Hub.toast(S.pending ? T('Đang gửi…', 'Sending…') : T('Chưa tới lượt bạn – lượt của ', 'Not your turn – ') + NET.foeName, 1300); } return; }
  if (!S.sel) { S.sel = c; Hub.sound.play('open'); if (S.online) NET.send({ t: 'sel', c: canon(c) }); return; }
  if (S.online && !(S.sel[0] === x && S.sel[1] === y) && !NET.isHost) { NET.send({ t: 'try', a: canon(S.sel), b: canon(c), n: S.n }); S.pending = true; S.pendSel = S.sel; S.sel = null; return; }
  if (S.online && !(S.sel[0] === x && S.sel[1] === y)) { const a = S.sel; S.sel = null; hostMove(a, c); return; }
  if (S.online && S.sel[0] === x && S.sel[1] === y) NET.send({ t: 'sel', c: null });
  if (S.sel[0] === x && S.sel[1] === y) { S.sel = null; Hub.sound.play('click'); return; }
  const a = S.sel, same = S.g[a[1]][a[0]] === v, p = same ? L.path(S.g, a, c) : null;
  if (!p) {
    if (S.mode === 'duo') { S.shake = { x, y, t: 0.35 }; Hub.sound.play('error'); S.sel = null; passTurn(T('Trượt! ', 'Miss! ')); return; }
    if (same) { S.shake = { x, y, t: 0.35 }; Hub.sound.play('error'); Hub.vibrate && Hub.vibrate(20); if (S.spec.wrongPen && timed()) { S.time = Math.max(0.01, S.time - S.spec.wrongPen); const [px, py] = tileCenter(x, y); P.text(px, py, '-' + S.spec.wrongPen + 's', '#e8536f', 18); } }
    else Hub.sound.play('open');
    S.sel = c; return;
  }
  match(a, c, p);
}
function match(a, b, p) {
  const v = S.g[a[1]][a[0]];
  S.link = p; S.linkT = 0.45; S.sel = null; S.hint = null;
  for (const q of [a, b]) { S.dying.push({ x: q[0], y: q[1], v, t: 0.3, s: Math.random() < 0.5 ? -1 : 1 }); S.g[q[1]][q[0]] = -1; const [px, py] = tileCenter(q[0], q[1]); P.burst(px, py, tileBg(v) === '#fff2bd' ? '#f2c14e' : mix(tileBg(v), '#7b68c8', 0.35), 12, 150); P.ring(px, py, '#ffd35a', Math.min(LY.tw, LY.th) * 0.8); }
  const [mx, my] = tileCenter(b[0], b[1]); S.pairs++;
  if (S.mode === 'duo') {
    S.streak++; const pts = 10 + 5 * (S.streak - 1); S.pts[S.turn] += pts; S.turnT = L.DIFF[S.diff].turn; P.text(mx, my, '+' + pts, S.turn ? '#4a8fe0' : '#e8536f', 20); Hub.sound.play('merge', S.streak);
  } else {
    S.combo = S.comboT > 0 ? S.combo + 1 : 1; S.comboT = S.spec.combo; S.bestCombo = Math.max(S.bestCombo, S.combo);
    const pts = L.matchScore(S.combo, S.spec.mult); S.score += pts; P.text(mx, my - 6, '+' + pts, '#e8862a', 18);
    if (S.combo >= 3) P.text(mx, my - LY.th * 0.7, T('Combo ×', 'Combo ×') + S.combo + '!', S.combo >= 6 ? '#e8536f' : '#7b68c8', clamp(14 + S.combo, 16, 26));
    if (S.combo >= 5) Hub.unlock('combo');
    if (timed() && S.spec.bonus) { S.time = Math.min(S.maxT, S.time + S.spec.bonus); P.text(mx, my + LY.th * 0.5, '+' + S.spec.bonus + 's', '#3fb47a', 14); }
    Hub.sound.play('merge', Math.min(10, S.combo));
  }
  // trượt ô (lưu độ lệch để ô trượt mượt tới chỗ mới)
  const C = S.g[0].length, mv = L.gravity(S.g, S.gmode);
  if (mv.length) { const old = S.off.slice(); for (const [fx, fy, tx, ty] of mv) { const i = (fy * C + fx) * 2, j = (ty * C + tx) * 2; S.off[j] = old[i] + (fx - tx); S.off[j + 1] = old[i + 1] + (fy - ty); } for (const [fx, fy] of mv) { const i = (fy * C + fx) * 2; if (S.g[fy][fx] < 0) { S.off[i] = 0; S.off[i + 1] = 0; } } }
  if (S.cur && S.g[S.cur[1]][S.cur[0]] < 0) { /* giữ con trỏ */ }
  if (S.online && !NET.isHost) return; // máy khách: bàn thật do chủ phòng gửi
  if (L.empty(S.g)) { clearBoard(); return; }
  if (!L.anyPair(S.g)) stuck();
}
function stuck() {
  let msg;
  if (S.spec.autoFree || S.mode === 'relax' || S.mode === 'duo') msg = T('Hết cặp nối – tự xáo lại', 'No moves – auto shuffle');
  else if (S.mixes > 0) { S.mixes--; msg = T('Hết cặp nối – dùng 1 lượt xáo', 'No moves – used 1 shuffle'); }
  else { const pen = Math.ceil(S.maxT * 0.1); S.time = Math.max(0.01, S.time - pen); msg = T('Hết cặp nối – xáo lại, trừ ', 'No moves – shuffled, -') + pen + 's'; }
  doShuffle(); Hub.toast(msg);
}
function doShuffle() { L.shuffle(S.g, S.rand, S.gmode); S.flip = 0.4; S.sel = null; S.hint = null; Hub.sound.play('move'); }
function useHint() {
  if (S.screen !== 'play' || S.state !== 'play' || S.mode === 'duo') return;
  if (S.mode !== 'relax' && S.hints <= 0) { Hub.sound.play('error'); return; }
  const p = L.anyPair(S.g, S.rand); if (!p) { stuck(); return; }
  if (S.mode !== 'relax') S.hints--; S.hint = p; S.intro = 0; Hub.sound.play('bonus');
}
function useMix() {
  if (S.screen !== 'play' || S.state !== 'play' || S.mode === 'duo') return;
  if (S.mode !== 'relax' && S.mixes <= 0) { Hub.sound.play('error'); return; }
  if (S.mode !== 'relax') S.mixes--; S.intro = 0; doShuffle();
}
function passTurn(pre) { S.turn = 1 - S.turn; S.turnT = L.DIFF[S.diff].turn; S.streak = 0; S.sel = null; S.rsel = null; Hub.toast((pre || '') + (S.online ? (S.turn === NET.me ? T('Tới lượt bạn!', 'Your turn!') : T('Lượt của ', 'Turn: ') + NET.foeName) : T('Lượt của P', 'Turn: P') + (S.turn + 1)), 1400); }

function clearBoard() {
  S.state = 'clear'; S.levelsDone++;
  const left = Math.max(0, S.time), st = timed() ? L.stars(left, S.maxT, S.diff) : 3;
  const bonus = timed() ? Math.round(left * 10 * S.spec.mult) : 0; S.score += bonus;
  Hub.sound.play('win');
  for (let i = 0; i < 4; i++) setTimeout(() => { if (S.screen === 'play') P.burst(LY.bx + Math.random() * LY.tw * LY.C, LY.by + Math.random() * LY.th * LY.R, ['#f2c14e', '#e8536f', '#4a8fe0', '#3fb47a'][i], 24, 220); }, i * 120);
  if (timed() && left >= S.maxT * 0.6) Hub.unlock('flash');
  if (S.score >= 2000) Hub.unlock('s2000');
  const lvN = S.lv + 1;
  if (S.mode === 'camp') {
    const arr = prog.stars[S.diff]; const prev = arr[S.lv] || 0; arr[S.lv] = Math.max(prev, st); for (let i = 0; i < S.lv; i++) arr[i] = arr[i] || 1; saveProg();
    if (lvN >= 3) Hub.unlock('lv3'); if (lvN >= 10) Hub.unlock('lv10'); if (S.diff === 'hard' && lvN >= 12) Hub.unlock('hard12'); if (lvN >= L.LEVELS) Hub.unlock('all36'); if (totalStars() >= 50) Hub.unlock('stars50');
    const lv = S.lv, last = lv + 1 >= L.LEVELS;
    endAfter(0.9, () => Hub.gameOver({ won: true, score: S.score, mode: 'c' + S.diff[0] + lvN, title: T('Qua màn ', 'Level ') + lvN + ' ' + '★'.repeat(st) + '☆'.repeat(3 - st),
      lines: [[T('Thời gian còn', 'Time left'), mmss(left)], [T('Thưởng giờ', 'Time bonus'), '+' + bonus], ['Combo', '×' + S.bestCombo], [T('Sao ' + tr2(DNAME[S.diff]), tr2(DNAME[S.diff]) + ' stars'), totalStars(S.diff) + '/' + L.LEVELS * 3]].map(([a, b]) => a + ': ' + b),
      next: last ? undefined : () => begin('camp', lv + 1) }));
    return;
  }
  if (S.mode === 'daily') {
    const d = Hub.daily.done(); if (!d || !d.score || d.score < S.score) Hub.daily.complete({ score: S.score, won: true }); Hub.unlock('daily');
    endAfter(0.9, () => Hub.gameOver({ won: true, score: S.score, mode: 'daily', title: T('Hoàn thành thử thách!', 'Challenge complete!'), lines: [T('Thời gian còn: ', 'Time left: ') + mmss(left), T('Combo cao nhất: ×', 'Best combo: ×') + S.bestCombo, Hub.daily.label()] }));
    return;
  }
  if (S.mode === 'duo' && S.online) { if (NET.isHost) { NET.send({ t: 'mv', n: S.n, st: snap() }); NET.result(S.pts[0] === S.pts[1] ? -1 : S.pts[0] > S.pts[1] ? 0 : 1, { p: S.pts.slice() }); } return; }
  if (S.mode === 'duo') {
    prog.duo++; saveProg(); Hub.unlock('duo'); const w = S.pts[0] === S.pts[1] ? -1 : S.pts[0] > S.pts[1] ? 0 : 1;
    endAfter(0.8, () => Hub.gameOver({ won: true, record: false, title: w < 0 ? T('Hoà!', 'Draw!') : T('Người chơi ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), lines: ['P1: ' + S.pts[0], 'P2: ' + S.pts[1]], againLabel: T('Đấu lại', 'Rematch') }));
    return;
  }
  // vô tận / thư giãn: sang bàn kế tiếp ngay
  if (S.mode === 'relax') { prog.relax++; saveProg(); }
  if (S.mode === 'endless') { const e = prog.endless[S.diff] || 0; if (lvN > e) { prog.endless[S.diff] = lvN; saveProg(); } if (lvN >= 3) Hub.unlock('lv3'); if (lvN >= 10) Hub.unlock('lv10'); }
  Hub.toast((S.mode === 'relax' ? T('Sạch bàn! ', 'Board cleared! ') : T('Qua màn ', 'Level ') + lvN + '! ') + (bonus ? T('Thưởng giờ +', 'Time bonus +') + bonus : ''));
  const keep = S.score, combo = S.bestCombo, done = S.levelsDone;
  endAfter(1.1, () => { begin(S.mode, S.lv + 1, true); S.score = keep; S.bestCombo = combo; S.levelsDone = done; });
}
function endAfter(t, fn) { S.endT = t; S.endFn = fn; }
function timeUp() {
  S.state = 'over'; S.sel = null; Hub.sound.play('lose');
  const pct = Math.round(S.pairs / S.total * 100), lvN = S.lv + 1;
  if (S.score >= 2000) Hub.unlock('s2000');
  if (S.mode === 'camp') endAfter(0.6, () => Hub.gameOver({ score: S.score, record: false, title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Màn ', 'Level ') + lvN + ' · ' + tr2(DNAME[S.diff]), T('Đã dọn ', 'Cleared ') + pct + '%', T('Mẹo: dùng 💡 khi bí, nối cặp ở rìa trước', 'Tip: use 💡 when stuck, clear edge pairs first')] }));
  else if (S.mode === 'daily') { endAfter(0.6, () => Hub.gameOver({ score: S.score, mode: 'daily', title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Đã dọn ', 'Cleared ') + pct + '%', Hub.daily.label()] })); const d = Hub.daily.done(); if (!d) Hub.daily.complete({ score: S.score, won: false }); }
  else endAfter(0.6, () => Hub.gameOver({ score: S.score, mode: S.diff === 'normal' ? 'default' : 'endless-' + S.diff, title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Tới màn ', 'Reached level ') + lvN + ' · ' + tr2(DNAME[S.diff]), T('Combo cao nhất: ×', 'Best combo: ×') + S.bestCombo] }));
}

function update(dt) {
  tg += dt; P.update(dt);
  if (S.screen !== 'play') return;
  if (S.linkT > 0) S.linkT -= dt; if (S.comboT > 0) S.comboT -= dt; if (S.flip > 0) S.flip = Math.max(0, S.flip - dt);
  if (S.shake) { S.shake.t -= dt; if (S.shake.t <= 0) S.shake = null; }
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  for (let i = S.dying.length - 1; i >= 0; i--) { S.dying[i].t -= dt; if (S.dying[i].t <= 0) S.dying.splice(i, 1); }
  const k = Math.exp(-15 * dt), off = S.off; for (let i = 0; i < off.length; i++) if (off[i]) { off[i] *= k; if (Math.abs(off[i]) < 0.004) off[i] = 0; }
  if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0 && S.endFn) { const f = S.endFn; S.endFn = null; f(); } return; }
  if (S.state !== 'play') return;
  if (S.intro > 0) { S.intro -= dt; return; }
  if (S.mode === 'duo' && S.online) { S.turnT = Math.max(0, S.turnT - dt); if (S.turnT <= 0 && NET.isHost) { Hub.sound.play('error'); passTurn(T('Hết giờ lượt! ', 'Turn over! ')); S.n++; NET.send({ t: 'mv', to: 1, n: S.n, st: snap() }); } return; }
  if (S.mode === 'duo') { S.turnT -= dt; if (S.turnT <= 0) { Hub.sound.play('error'); passTurn(T('Hết giờ lượt! ', 'Turn over! ')); } return; }
  if (!timed()) return;
  S.time -= dt;
  const lowT = Math.min(10, S.maxT * 0.12); if (S.time < lowT && Math.ceil(S.time) !== S.tick) { S.tick = Math.ceil(S.time); if (S.tick > 0) Hub.sound.tone(S.tick <= 3 ? 1100 : 880, 0.05, 'square', 0.12); }
  if (S.time <= 0) { S.time = 0; timeUp(); }
}

// ---------- Điều khiển ----------
cv.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || S.screen !== 'play' || !LY.ok) return; e.preventDefault();
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; S.kb = false;
  for (const b of LY.btn) if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) { if (b.id === 'hint') useHint(); else if (b.id === 'mix') useMix(); else if (b.id === 'home') showMenu(); return; }
  let c = cellAt(x, y);
  if (c && S.g[c[1]][c[0]] < 0) c = null;
  if (!c) { // chạm hụt sát mép ô (ngón tay) → lấy ô có thú gần nhất trong bán kính nửa ô
    let best = null, bd = Math.min(LY.tw, LY.th) * 0.6; for (let yy = 0; yy < LY.R; yy++) for (let xx = 0; xx < LY.C; xx++) if (S.g[yy][xx] >= 0) { const [cx, cy] = tileCenter(xx, yy), d = Math.max(Math.abs(cx - x) - LY.tw / 2, Math.abs(cy - y) - LY.th / 2); if (d < bd) { bd = d; best = [xx, yy]; } } c = best;
  }
  pick(c);
});
addEventListener('keydown', (e) => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (S.screen !== 'play') return;
  if (e.code === 'KeyH') useHint(); else if (e.code === 'KeyS') useMix();
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (d) { e.preventDefault(); S.kb = true; if (!S.cur) S.cur = [0, 0]; else { S.cur = [clamp(S.cur[0] + d[0], 0, LY.C - 1), clamp(S.cur[1] + d[1], 0, LY.R - 1)]; } }
  if ((e.code === 'Enter' || e.code === 'Space') && S.kb && S.cur) { e.preventDefault(); pick(S.cur); }
});

// ---------- Menu (DOM) ----------
const app = document.querySelector('.app'), menuEl = document.createElement('div'); menuEl.className = 'menu'; app.appendChild(menuEl);
let menuDirty = true, menuView = 'main';
function petIcon(k, size) { const c = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1); c.width = c.height = Math.round(size * d); c.style.width = c.style.height = size + 'px'; const o = c.getContext('2d'); o.scale(d, d); o.translate(size / 2, size / 2 + size * 0.04); drawPet(o, k, size * 0.42); return c; }
const MINFO = {
  camp: { k: 10, vi: ['Chiến dịch', '36 màn có sao, mỗi màn một kiểu trượt ô'], en: ['Campaign', '36 starred levels, each with its own slide twist'] },
  endless: { k: 3, vi: ['Vô tận', 'Qua màn liên tục, càng lúc càng gấp – sống được bao lâu?'], en: ['Endless', 'Back-to-back levels that keep speeding up'] },
  daily: { k: 12, vi: ['Thử thách ngày', 'Cùng một bàn cho mọi người hôm nay'], en: ['Daily challenge', 'Everyone gets the same board today'] },
  relax: { k: 2, vi: ['Thư giãn', 'Không tính giờ, gợi ý & xáo vô hạn'], en: ['Relax', 'No timer, unlimited hints & shuffles'] },
  duo: { k: 34, vi: ['Đấu 2 người', 'Chung một máy, thay phiên – ai nối nhiều hơn?'], en: ['2 players', 'Same device, take turns – who links more?'] },
  online: { k: 18, vi: ['🌐 Online', 'Mỗi người một máy, chung một bàn – thay phiên nối'], en: ['🌐 Online', 'One device each, one shared board – take turns'] }
};
const DINFO = { easy: ['Nhiều giờ · +2s mỗi cặp · 6 gợi ý', 'Lots of time · +2s per pair · 6 hints'], normal: ['Đủ 9 kiểu trượt · 3 gợi ý', 'All 9 slide types · 3 hints'], hard: ['Ít giờ · nối hỏng −3s · 1 gợi ý', 'Tight timer · miss −3s · 1 hint'] };
function badge(m) {
  if (m === 'camp') return '★ ' + totalStars(S.diff) + '/' + L.LEVELS * 3;
  if (m === 'endless') { const b = Hub.best(S.diff === 'normal' ? 'default' : 'endless-' + S.diff); return b ? T('Kỷ lục ', 'Best ') + b : T('Chưa chơi', 'New'); }
  if (m === 'daily') { const d = Hub.daily.done(); return d && d.score != null ? (d.won ? '✓ ' : '') + d.score : Hub.daily.label(); }
  if (m === 'relax') return prog.relax ? prog.relax + T(' bàn', ' boards') : '∞';
  if (m === 'online') return NET.active ? T('Phòng ', 'Room ') + NET.room.code : '1 – 1';
  return prog.duo ? prog.duo + T(' trận', ' matches') : '2P';
}
function showMenu(view = 'main') {
  if (S.screen === 'play' && S.state === 'play' && (S.pairs > 0 || S.online) && S.mode !== 'relax') { if (!confirmLeave()) return; }
  if (S.online && S.state === 'play') { S.online = false; NET.leave(true); }
  S.screen = 'menu'; S.state = 'idle'; menuView = view; menuEl.hidden = false; menuDirty = true; renderMenu();
}
let leaveArm = 0;
function confirmLeave() { const now = performance.now(); if (now - leaveArm < 2500) return true; leaveArm = now; Hub.toast(T('Chạm ⌂ lần nữa để về menu (bỏ màn đang chơi)', 'Tap ⌂ again to leave this board'), 2200); return false; }
function renderMenu() {
  menuEl.innerHTML = ''; const en = Hub.lang() === 'en';
  if (menuView === 'levels') return renderLevels();
  const wrap = document.createElement('div'); wrap.className = 'mwrap';
  const head = document.createElement('header'); head.className = 'mhead'; const logo = document.createElement('div'); logo.className = 'mlogo'; [0, 2, 3].forEach((k) => logo.appendChild(petIcon(k, 44)));
  head.appendChild(logo); head.insertAdjacentHTML('beforeend', '<div><h1>' + T('Nối Thú Cưng', 'Pet Link') + '</h1><p>' + T('Nối hai con giống nhau, đường gấp tối đa 2 lần', 'Link matching pets with at most two bends') + '</p></div>');
  wrap.appendChild(head);
  const dl = document.createElement('div'); dl.className = 'mdiff'; dl.setAttribute('role', 'radiogroup'); dl.setAttribute('aria-label', T('Độ khó', 'Difficulty'));
  for (const d of L.DIFFS) { const b = document.createElement('button'); b.className = 'dbtn d-' + d; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(S.diff === d)); b.innerHTML = '<b>' + tr2(DNAME[d]) + '</b><small>' + tr2(DINFO[d]) + '</small>'; b.onclick = () => { S.diff = d; prog.diff = d; saveProg(); Hub.sound.play('click'); renderMenu(); }; dl.appendChild(b); }
  wrap.appendChild(dl);
  const grid = document.createElement('div'); grid.className = 'mmodes';
  for (const m of MODES.concat(NET.supported ? ['online'] : [])) { const info = MINFO[m], b = document.createElement('button'); b.className = 'mcard m-' + m; const ic = document.createElement('span'); ic.className = 'mic'; ic.appendChild(petIcon(info.k, 50)); if (m === 'duo' || m === 'online') ic.appendChild(petIcon(m === 'online' ? 7 : 20, 34));
    b.appendChild(ic); b.insertAdjacentHTML('beforeend', '<span class="mtx"><b>' + (en ? info.en : info.vi)[0] + '</b><small>' + (en ? info.en : info.vi)[1] + '</small></span><em>' + badge(m) + '</em>');
    b.onclick = () => { Hub.sound.play('click'); if (m === 'camp') { menuView = 'levels'; renderMenu(); } else if (m === 'online') { if (NET.active) NET.ready(); else NET.open(); } else begin(m, 0); }; grid.appendChild(b); }
  wrap.appendChild(grid);
  wrap.insertAdjacentHTML('beforeend', '<p class="mfoot">' + T('Từ màn 2 các ô sẽ trượt (rơi, bay, dồn, tách…) sau mỗi lần nối. Hết cặp nối thì bàn tự xáo.', 'From level 2 tiles slide (fall, float, squeeze, split…) after each link. With no moves left the board reshuffles.') + '</p>');
  menuEl.appendChild(wrap);
}
function renderLevels() {
  const wrap = document.createElement('div'); wrap.className = 'mwrap lv';
  const top = document.createElement('div'); top.className = 'lvtop'; const back = document.createElement('button'); back.className = 'back'; back.setAttribute('aria-label', T('Quay lại', 'Back')); back.textContent = '‹'; back.onclick = () => { Hub.sound.play('click'); menuView = 'main'; renderMenu(); };
  top.appendChild(back); top.insertAdjacentHTML('beforeend', '<div><h2>' + T('Chiến dịch', 'Campaign') + ' · ' + tr2(DNAME[S.diff]) + '</h2><p>★ ' + totalStars(S.diff) + '/' + L.LEVELS * 3 + ' · ' + (S.diff === 'hard' ? T('3★ khi còn ≥ 30% thời gian', '3★ with ≥ 30% time left') : T('3★ khi còn ≥ 40% thời gian', '3★ with ≥ 40% time left')) + '</p></div>');
  wrap.appendChild(top);
  const grid = document.createElement('div'); grid.className = 'lvgrid'; const un = unlockedTo(S.diff), st = prog.stars[S.diff];
  for (let i = 0; i < L.LEVELS; i++) { const b = document.createElement('button'), s = st[i] || 0, lock = i > un; b.className = 'lvb' + (lock ? ' lock' : '') + (i === un ? ' cur' : ''); b.disabled = lock;
    b.innerHTML = '<b>' + (i + 1) + '</b><span class="g">' + gArrow(L.gravityFor(S.diff, i)) + '</span><i>' + (lock ? '🔒' : '<span class="on">' + '★'.repeat(s) + '</span>' + '☆'.repeat(3 - s)) + '</i>';
    b.setAttribute('aria-label', T('Màn ', 'Level ') + (i + 1) + (lock ? T(' (khoá)', ' (locked)') : ', ' + s + '★'));
    b.onclick = () => { Hub.sound.play('click'); begin('camp', i); }; grid.appendChild(b); }
  wrap.appendChild(grid); menuEl.appendChild(wrap);
  const cur = grid.querySelector('.cur'); if (cur && cur.scrollIntoView) setTimeout(() => cur.scrollIntoView({ block: 'nearest' }), 30);
}

// ---------- Hub ----------
Hub.on('restart', () => { if (S.online) { if (S.state === 'play') { Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } if (NET.active) NET.ready(); else { S.online = false; S.screen = 'menu'; menuEl.hidden = false; renderMenu(); NET.open(); } return; }
  if (S.screen !== 'play' || !S.spec) { showMenu(); return; } const m = S.mode; begin(m, m === 'camp' ? S.lv : 0); });
Hub.onBack(() => { if (S.screen === 'menu' && menuView !== 'main') { menuView = 'main'; renderMenu(); return true; } return undefined; });
Hub.on && Hub.on('lang', () => { if (S.screen === 'menu') renderMenu(); });
function onResize() { const ch = fitCanvas(); if (ch || S.screen === 'play') { layout(false); menuDirty = true; } }
if (window.ResizeObserver) new ResizeObserver(onResize).observe(area); addEventListener('resize', onResize);
fitCanvas(); showMenu(); Hub.loop(update, render, 60).start();

// ---------- [w25] Online ----------
const canon = (c) => (c && S.tr ? [c[1], c[0]] : c);
function boardStr(g) { return g.map((r) => r.map((v) => String.fromCharCode(v < 0 ? 48 : 49 + v)).join('')).join('/'); }
function parseBoard(s) { return String(s).split('/').map((r) => Array.from(r, (ch) => ch.charCodeAt(0) - 49)); }
function snap() { return { g: boardStr(S.tr ? L.transpose(S.g) : S.g), p: S.pts.slice(), tu: S.turn, tt: Math.round(S.turnT * 10) / 10, sk: S.streak, pr: S.pairs, to: S.total }; }
function load(st) {
  let g = parseBoard(st.g); if (S.tr) g = L.transpose(g);
  if (!S.g || g.length !== S.g.length || g[0].length !== S.g[0].length) return;
  const shuffled = S.g.some((r, y) => r.some((v, x) => v >= 0 && g[y][x] >= 0 && v !== g[y][x]));
  S.g = g; S.pts = st.p.slice(0, 2).map((v) => v | 0); const was = S.turn; S.turn = st.tu ? 1 : 0; S.turnT = +st.tt || 0; S.streak = st.sk | 0; S.pairs = st.pr | 0; S.total = st.to | 0;
  if (shuffled) { S.flip = 0.4; S.sel = null; Hub.sound.play('move'); }
  if (S.sel && S.g[S.sel[1]][S.sel[0]] < 0) S.sel = null;
  if (was !== S.turn) { S.sel = null; S.rsel = null; Hub.toast(S.turn === NET.me ? T('Tới lượt bạn!', 'Your turn!') : T('Lượt của ', 'Turn: ') + NET.foeName, 1300); }
  layout(false);
}
function netBegin(g) {
  const d = L.DIFFS.includes(g.cfg && g.cfg.d) ? g.cfg.d : 'normal', keep = S.diff;
  S.diff = d; begin('duo', 0, false, g.seed >>> 0); S.online = true; S.turn = g.cfg && g.cfg.f ? 1 : 0; S.n = 0; S.pending = false; S.rsel = null;
  S.keepDiff = keep;
  S.banner = S.turn === NET.me ? { t: 3.5, vi: 'Bạn đi trước! Nối sai hoặc hết giờ lượt thì đổi lượt', en: 'You go first! A miss or turn timeout passes the turn' } : { t: 3.5, vi: NET.foeName + ' đi trước – chờ tới lượt bạn nhé', en: NET.foeName + ' goes first – wait for your turn' };
}
// chủ phòng áp dụng một nước (của mình hoặc của khách), rồi gửi cả bàn
function hostMove(a, b) {
  const same = S.g[a[1]][a[0]] >= 0 && S.g[a[1]][a[0]] === S.g[b[1]][b[0]], p = same ? L.path(S.g, a, b) : null;
  S.n++; const ca = canon(a), cb = canon(b);
  if (!p) { S.shake = { x: b[0], y: b[1], t: 0.35 }; Hub.sound.play('error'); passTurn(T('Trượt! ', 'Miss! ')); NET.send({ t: 'mv', a: ca, b: cb, ok: 0, n: S.n, st: snap() }); return; }
  S.rsel = null; match(a, b, p);
  if (S.state === 'play') NET.send({ t: 'mv', a: ca, b: cb, ok: 1, n: S.n, st: snap() });
}
function netMsg(m) {
  if (!S.online || S.screen !== 'play') return;
  if (m.t === 'sel') { S.rsel = m.c ? canon(m.c) : null; if (S.rsel && (!S.g[S.rsel[1]] || S.g[S.rsel[1]][S.rsel[0]] < 0)) S.rsel = null; return; }
  if (m.t === 'try' && NET.isHost) { if (S.state !== 'play' || S.turn !== 1 || (m.n | 0) !== S.n) { NET.send({ t: 'st', n: S.n, st: snap() }); return; } const a = canon(m.a), b = canon(m.b); if (!a || !b || !S.g[a[1]] || !S.g[b[1]]) return; S.rsel = null; hostMove(a, b); return; }
  if (NET.isHost) return;
  if (m.t === 'mv') {
    S.pending = false; S.pendSel = null; S.rsel = null;
    if (m.a && m.b) { const a = canon(m.a), b = canon(m.b); if (m.ok && S.g[a[1]] && S.g[b[1]] && S.g[a[1]][a[0]] >= 0 && S.g[a[1]][a[0]] === S.g[b[1]][b[0]]) { const p = L.path(S.g, a, b); if (p) match(a, b, p); } else if (!m.ok) { S.shake = { x: b[0], y: b[1], t: 0.35 }; Hub.sound.play('error'); } }
    else if (m.to) Hub.sound.play('error');
    S.n = m.n | 0; load(m.st); return;
  }
  if (m.t === 'st') { S.pending = false; S.n = m.n | 0; load(m.st); }
}
function netResult(r) {
  if (!S.online) return;
  S.state = 'over'; S.sel = null; prog.duo++; saveProg(); Hub.unlock('duo');
  if (S.keepDiff) S.diff = S.keepDiff;
  const p = r.x && r.x.p ? r.x.p : S.pts, me = NET.me;
  endAfter(r.forfeit ? 0.1 : 0.8, () => Hub.gameOver({ won: r.win, record: false, title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('Bạn thắng!', 'You win!') : r.tie ? T('Hoà!', 'Draw!') : T('Bạn thua!', 'You lose!'),
    lines: [T('Bạn', 'You') + ': ' + p[me], NET.foeName + ': ' + p[1 - me], T('Tỉ số trận', 'Match tally') + ': ' + r.wins[0] + ' – ' + r.wins[1]], againLabel: NET.active ? T('Đấu lại', 'Rematch') : T('Phòng mới', 'New room') }));
}

// móc kiểm thử
window.__t = { net: NET,
  get S() { return S; }, get g() { return S.g; }, get state() { return S.state; }, get score() { return S.score; }, get lv() { return S.lv; }, get layout() { return { ...LY, btn: LY.btn.map((b) => ({ ...b })) }; },
  begin: (m, lv = 0, d) => { if (d) S.diff = d; begin(m, lv); S.intro = 0; }, pick: (a, b) => { pick(a); if (b) pick(b); }, anyPair: () => L.anyPair(S.g), menu: (v) => showMenu(v), hint: useHint, mix: useMix,
  setTime: (t) => { S.time = t; }, render: () => render(), update: (dt) => update(dt), solveStep: () => { const p = L.anyPair(S.g); if (p) { S.intro = 0; pick(p[0]); pick(p[1]); } return !!p; }, prog: () => prog
};
// [w28] nút ☰ của Hub ở góc trên trái: chừa chỗ cho tên chế độ ở thanh trên
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' && LY.hudR.x < 50 ? 46 : 0; }
