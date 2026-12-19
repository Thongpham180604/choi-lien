// Chiến Hồn – bối cảnh, camera, đạn/chiêu, hiệu ứng.
import { ragWanted, ragStart, ragStep, flinch, ragHand } from './rag.js';
import { MAP, SKILL, WEAPON } from './data.js';
const TURN_T = 0.13;
const ZN = 1.8; // zoom danh nghĩa: phông nền được bố cục cho mức zoom này
import { drawHuman, drawBeast, drawWeapon, visOf, stepPose, rgba, shade } from './paint.js';
import { J as PJ } from './pose.js';
import { TW, LH, VIS, GTW, GTH, bakeMap, blitLayer, lightOf } from './bg.js';
function lerpC(a, b, t) { const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

const OUT = '#14101f';
const TAU = Math.PI * 2;
function srand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// phông nền đấu trường (6 lớp thị sai vẽ sẵn, vật thể động) – xem bg.js
// ---------- ảnh mẫu vẽ sẵn (quầng sáng, khói, vết nứt) – mỗi khung chỉ drawImage, không gradient/shadowBlur ----------
const SPR = new Map();
// màu bất kỳ (rgb(), tên màu) → #rrggbb để rgba() hiểu được
let _hx = null; const HEXC = new Map();
function hexOf(c) { if (typeof c !== 'string') return '#ffffff'; if (/^#[0-9a-f]{6}$/i.test(c) || /^#[0-9a-f]{3}$/i.test(c)) return c; let v = HEXC.get(c); if (v) return v; if (!_hx) _hx = document.createElement('canvas').getContext('2d'); _hx.fillStyle = '#ffffff'; _hx.fillStyle = c; v = /^#[0-9a-f]{6}$/i.test(_hx.fillStyle) ? _hx.fillStyle : '#ffffff'; HEXC.set(c, v); return v; }
function spr(key, w, h, fn) { let c = SPR.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); SPR.set(key, c); } return c; }
const glowS = (c0) => { const col = hexOf(c0); return spr('g' + col, 64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.18, rgba(col, 0.62)); g.addColorStop(0.5, rgba(col, 0.16)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); };
const puffS = (c0) => { const col = hexOf(c0); return spr('p' + col, 64, 64, (x) => { const r = srand(parseInt(col.slice(1), 16) || 7); for (let i = 0; i < 7; i++) { const cx = 22 + r() * 20, cy = 22 + r() * 20, rr = 12 + r() * 10, g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, rgba(col, 0.42)); g.addColorStop(0.6, rgba(col, 0.2)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } }); };
// vết nứt mặt đất (nhìn nghiêng, dẹt theo phối cảnh) – 3 kiểu
const crackS = (v) => spr('k' + v, 320, 60, (x, w, h) => { const r = srand(v * 7919 + 3), cx = w / 2, cy = h / 2;
  x.save(); x.translate(cx, cy); x.scale(1, 0.2); const g = x.createRadialGradient(0, 0, 0, 0, 0, 120); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.5, 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 120, 0, TAU); x.fill(); x.restore();
  x.lineCap = 'round'; x.lineJoin = 'round';
  const seg = (px, py, an, len, wd, d) => { const pts = [[px, py]]; let X = px, Y = py; const n = 5 + ((r() * 3) | 0); for (let i = 0; i < n; i++) { an += (r() - 0.5) * 0.8; X += Math.cos(an) * len / n; Y += Math.sin(an) * len / n * 0.28; pts.push([X, Y]); }
    for (let pass = 0; pass < 2; pass++) { x.strokeStyle = pass ? 'rgba(10,5,12,0.85)' : 'rgba(255,255,255,0.13)'; for (let i = 1; i < pts.length; i++) { x.lineWidth = Math.max(0.6, wd * (1 - i / pts.length)); x.beginPath(); x.moveTo(pts[i - 1][0], pts[i - 1][1] + (pass ? 0 : 1.2)); x.lineTo(pts[i][0], pts[i][1] + (pass ? 0 : 1.2)); x.stroke(); } }
    if (d > 0) { const k = (pts.length / 2) | 0; seg(pts[k][0], pts[k][1], an + (r() < 0.5 ? -0.9 : 0.9), len * 0.45, wd * 0.55, d - 1); } };
  for (let i = 0; i < 7; i++) seg(cx + (r() - 0.5) * 10, cy + (r() - 0.5) * 3, (i / 7) * TAU + r() * 0.5, 50 + r() * 80, 3.2, 1); });
// dải tối mềm sau tiêu đề điện ảnh (mờ dần lên trên/xuống dưới)
const titleBandS = () => spr('tband', 4, 64, (x) => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(6,3,14,0)'); g.addColorStop(0.3, 'rgba(6,3,14,0.58)'); g.addColorStop(0.5, 'rgba(6,3,14,0.72)'); g.addColorStop(0.7, 'rgba(6,3,14,0.58)'); g.addColorStop(1, 'rgba(6,3,14,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); });
// quầng sáng thuôn dọc lưỡi vũ khí (trục x), mép mềm – vẽ sẵn theo màu
const bladeGlowS = (c0) => { const col = hexOf(c0); return spr('bl' + col, 128, 32, (x) => { x.save(); x.translate(64, 16); x.scale(1, 0.25); const g = x.createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(0.35, rgba(col, 0.45)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); x.restore(); }); };
// bảng 8 nấc màu vệt thông thạo: c2 (đuôi) → c1 (đầu)
const CPL = new Map();
function cosPal(c1, c2) { const k = c1 + c2; let p = CPL.get(k); if (!p) { p = []; for (let i = 0; i < 8; i++) p.push(lerpC(hexOf(c2), hexOf(c1), Math.pow(i / 7, 1.4))); CPL.set(k, p); } return p; }
// hạt môi trường có chiều sâu: đốm mềm vẽ sẵn
const softS = (col) => spr('s' + col, 32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.45, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
// dải sương trôi sát mặt đất
const fogS = (col) => spr('f' + col, 256, 64, (x) => { const r = srand(41); for (let i = 0; i < 14; i++) { const cx = 30 + r() * 196, cy = 30 + (r() - 0.5) * 14, rr = 18 + r() * 22; x.save(); x.translate(cx, cy); x.scale(2.4, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, rr); g.addColorStop(0, rgba(col, 0.3)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(-rr, -rr, rr * 2, rr * 2); x.restore(); } });
// màu theo mức alpha lượng tử hoá – tránh tạo chuỗi màu mới mỗi khung (rgba() ghi nhớ mọi khoá)
const ra = (h, a) => rgba(hexOf(h), Math.round(Math.max(0, Math.min(1, +a)) * 40) / 40);
function diamond(ctx, x, y, a, L, w) { const c = Math.cos(a), s = Math.sin(a); ctx.beginPath(); ctx.moveTo(x + c * L, y + s * L); ctx.lineTo(x - s * w, y + c * w); ctx.lineTo(x - c * L, y - s * L); ctx.lineTo(x + s * w, y - c * w); ctx.closePath(); ctx.fill(); }

// ---------- hệ nguyên tố: tra từ vũ khí / chiêu / màu chiêu ----------
const EL_ID = { hoa: 'fire', bang: 'ice', loi: 'bolt', phong: 'wind', tho: 'earth', am: 'dark', quang: 'light', doc: 'venom', huyet: 'blood', thuy: 'water' };
const EL_G = { fire: 'fire', ice: 'ice', bolt: 'bolt', wind: 'wind', earth: 'earth', dark: 'dark', ki: 'ki', venom: 'venom', blood: 'blood' };
const EL_C = { fire: '#ff9a4a', ice: '#cff2ff', bolt: '#f6ee9a', wind: '#e0fff2', earth: '#d0b07a', dark: '#a67af0', light: '#fff2b8', venom: '#8af2a0', blood: '#ff5a72', water: '#8ad0ff' };
function elOfSkill(s) { if (!s) return null; if (s.el) return EL_ID[s.el] || null; if (s.id === 'water' || s.c === '#5ab8ff') return 'water'; return EL_G[s.g] || null; }
let COL_EL = null;
function elOfCol(c) { if (!COL_EL) { COL_EL = new Map(); for (const id in SKILL) { const s = SKILL[id], el = elOfSkill(s); if (el && s.c && !COL_EL.has(s.c)) COL_EL.set(s.c, el); } } return COL_EL.get(c) || null; }
// kiểu đòn: lưỡi sắc (vệt chém mảnh), cùn (sóng nén), nặng (nứt đất, bụi), súng
const EDGE = { blade: 1, saber: 1, claw: 1, katar: 1, cleaver: 1, saw: 1, fan: 1 }, EDGE_TIP = { spear: 1, trident: 1, glaive: 1, scythe: 1, sickle: 1, axe: 1 };
function hitKind(W) { if (!W) return 0; if (W.kind === 'gun') return { gun: 1 }; const d = W.draw || {}, heavy = W.g === 'heavy' || W.wt >= 0.85, edge = !!(EDGE[d.t] || EDGE_TIP[d.tip] || d.t === 'whip'); return { heavy, edge, blunt: !edge }; }
const isWarm = (c) => { if (!c || c[0] !== '#' || c.length < 7) return true; const R = parseInt(c.slice(1, 3), 16), B = parseInt(c.slice(5, 7), 16); return R > 190 && B < 130; };
const FX_BG = { gring: 1, circle: 1, shock: 1, after: 1, spike: 1, hand: 1, coffin: 1, sand: 1, geyser: 1, log: 1, crack: 1, scorch: 1 };
// đấu sĩ do người chơi điều khiển: HUD (main.js) hiện băng rôn phản đòn / đỡ / né hoàn hảo / nộ hồn cho họ
const hudOwn = (f) => !!f && f.ctrl === 'human';
// hướng + độ dài bóng đổ theo nguồn sáng chính của bản đồ (âm: bóng ngả sang trái). Đêm/ánh sáng tán xạ: chỉ bóng tiếp đất
const LDIR = Object.fromEntries(Object.entries(VIS).map(([k, v]) => [k, v.ldir]));
// vũ khí không rơi khỏi tay khi gục (gắn vào tay / tay không)
const NODROP = { none: 1, claw: 1, katar: 1, tonfa: 1, fist: 1, gauntlet: 1 };
const AMB = Object.fromEntries(Object.entries(VIS).map(([k, v]) => [k, v.amb]));

// ---------- giới hạn ánh sáng cộng màu ----------
// Khung có nhiều chiêu cùng lúc: các lớp 'lighter' cộng dồn đẩy cả vùng về trắng (nhất là trên bản đồ sáng). Trong các lượt vẽ hiệu ứng,
// mỗi lần đặt globalAlpha khi đang 'lighter' được cộng vào "tải sáng"; khung sau hạ hệ số LK theo tải đó (mượt), nên hiệu ứng giữ màu.
// Chỉ 1 phép gọi JS thêm mỗi lần đặt alpha; ngoài lượt hiệu ứng (LT = 0) không đổi gì.
let LK = 1, LT = 0, LOAD = 0, GA = null, GCO = null;
function lightCap(ctx) { if (ctx.__lc) return; let P = Object.getPrototypeOf(ctx); while (P && !Object.getOwnPropertyDescriptor(P, 'globalAlpha')) P = Object.getPrototypeOf(P); if (!P) return;
  GA = Object.getOwnPropertyDescriptor(P, 'globalAlpha'); GCO = Object.getOwnPropertyDescriptor(P, 'globalCompositeOperation'); if (!GA || !GA.set || !GCO) return;
  Object.defineProperty(ctx, 'globalAlpha', { configurable: true, get() { return GA.get.call(this); }, set(v) { if (LT && GCO.get.call(this) === 'lighter') { LOAD += v; v *= LK; } GA.set.call(this, v); } }); ctx.__lc = 1; }
export class Scene {
  constructor() { this.layers = null; this.mapId = null; this.cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 }; this.shake = 0; this.kx = 0; this.ky = 0; this.fx = []; this.parts = []; this.pool = []; this.nums = []; this.vis = new Map(); this.time = 0; this.flash = 0; this.flashC = '#fff'; this.amb = []; this.bolt = 0; this.koT = 0; this.texts = []; this.quality = 1; this._dt = 0.016; this.pad = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; }
  setMap(id, s) {
    const m = MAP[id] || MAP.temple; this.map = m; const bs = Math.max(0.75, Math.min(1.5, s * (this.quality ? 0.85 : 0.55)));
    if (this.mapId === id && this.bgScale === bs) return; this.mapId = id; this.bgScale = bs;
    const B = bakeMap(id, m, bs, this.quality); this.layers = B.layers; this.bgProps = B.props; this.bgMists = B.mists; this.V = B.V; this.skyTop = B.skyTop; this.amb = []; this.vis.clear();
    this.light = lightOf(id); this.fore = B.fore; this.gtile = B.gtile; this.skyG = null; this.gG = null; this.gapG = null; this.fogG = null;
    { const L = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; let a = 0; for (const c of m.sky) a += L(c); this.bright = Math.max(0, Math.min(1, (a / m.sky.length - 0.35) / 0.45)); }
    for (const p of B.props) if (p.k === 'lamp' || p.k === 'fire') glowS(p.c);
    // vẽ sẵn các ảnh mẫu hay dùng ngay khi nạp bản đồ để trận đấu không bị khựng lần đầu
    for (const c of ['#ffe6b8', '#fff4dc', '#ffc070', '#ffe2a8', '#ffe0a0', '#ff9038', '#b03814', '#ffb04a', '#ff6a2a', '#ffc870', '#d8ecff', '#e0f4ff', '#140a06']) glowS(c);
    for (const c of [this.dustC(), '#3a3034', '#c8c0c8', '#3a3036']) puffS(c); for (let i = 0; i < 3; i++) crackS(i);
    fogS(this.V.mist); for (const c of ['#ffffff', '#ff8a3a', '#ffe0a8', '#f4ffd8', '#b49aff', ...Object.values(this.V.ambC || {})]) softS(c);
  }
  reset() { this.fx.length = 0; this.parts.length = 0; this.nums.length = 0; this.texts.length = 0; this.vis.clear(); this.koT = 0; this.flash = 0; this.kx = this.ky = 0; }
  // hạt dùng lại từ bể (đỡ rác bộ nhớ trên điện thoại); mọi hạt cùng một khuôn trường
  sp(t, x, y, vx, vy, life, c, r, g) { const p = this.pool.pop() || {}; p.t = t; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.l0 = life; p.c = c; p.r = r || 3; p.g = g || 0; p.rot = Math.random() * TAU; p.vr = 0; this.parts.push(p); return p; }
  // camera giật theo hướng đòn (có kiềm chế), cộng dồn rồi tắt dần
  kick(dx, dy) { this.kx = Math.max(-14, Math.min(14, this.kx + dx)); this.ky = Math.max(-10, Math.min(10, this.ky + (dy || 0))); }
  // ---------- camera ----------
  // Khung hình kiểu phim võ thuật: người đấu chiếm ~58% chiều cao màn ngang (điện thoại ngang cũng vậy), đường đất ~15% từ đáy.
  // Zoom động: gần nhau → cận, xa nhau → lùi (luôn đủ chỗ cho cả hai + tầm vũ khí); lùi nhanh, tiến chậm (không bao giờ cắt người).
  // Bám dọc khi nhảy/đứng bệ: ưu tiên lia lên, chỉ lùi zoom một phần. Rung tay rất nhẹ khi đứng yên (tắt khi rung tắt).
  // Có nút cảm ứng: chừa dải đáy/phải cho nút, đặt đường đất cao hơn một chút để không che chân.
  gyF(vw, vh) { return vh > vw ? 0.62 : this.pad ? 0.83 : 0.855; }
  frame(b, focus, vw, vh, dt, adv) {
    const c = this.cam; let x0 = 1e9, x1 = -1e9, yHead = 0, yLow = -1e9, H = 0, n = 0;
    const list = focus && focus.length ? focus : b.f.filter((f) => f.main && !f.dead);
    for (const f of list) { const fx = f.rx != null ? f.rx : f.x, fy = Math.min(0, f.ry != null ? f.ry : f.y), h = (f.hh || 150) * (f.sc || 1) + 14; n++;
      x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); yHead = Math.min(yHead, fy - h); yLow = Math.max(yLow, fy); H = Math.max(H, h); }
    if (!n) { x0 = -100; x1 = 100; yLow = 0; H = 164; yHead = -H; }
    const land = vw >= vh, gyF = this.gyF(vw, vh), topF = land ? 0.15 : 0.22, many = n > 2;
    // cỡ đích: người cao nhất ≈ 58% màn ngang; màn dọc bị bề ngang giới hạn
    const zFit = (land ? 0.58 : 0.3) * vh / Math.max(120, H);
    // bề ngang: tầm vũ khí ~130 mỗi bên; có nút cảm ứng → chỉ dùng phần giữa màn
    const pl = this.pad && land, cf = this.cf = pl ? 0.42 : 0.5, useW = vw * (pl ? 0.58 : 0.92), mX = many ? 150 : 135, spanW = Math.max(adv ? 820 : 0, x1 - x0 + mX * 2), zW = useW / spanW;
    // dọc: từ đỉnh đầu cao nhất tới chân thấp nhất phải nằm giữa dải HUD trên và đáy (cho phép đất trượt xuống tới sát đáy khi nhảy)
    const vSpan = Math.max(H, yLow - yHead), zV = ((land ? 0.97 : 0.9) - topF) * vh / vSpan;
    const zMin = adv ? 0.62 : 0.5, zMax = land ? (adv ? 1.5 : 2.3) : 1.4;
    c.tz = Math.max(zMin, Math.min(zMax, zFit, zW, zV));
    c.tx = (x0 + x1) / 2;
    // lia dọc: giữ đầu người cao nhất dưới mép HUD; chân thấp nhất không rơi khỏi đáy
    { const z = c.tz, gy = gyF * vh; let ty = Math.min(0, yHead + (gy - topF * vh) / z); ty = Math.max(ty, yLow - (vh * 0.985 - gy) / z); c.ty = Math.min(0, ty); }
    const hl = vw * cf / c.tz, hr = vw * (1 - cf) / c.tz; c.tx = Math.max(-b.W + hl - 60, Math.min(b.W - hr + 60, c.tx)); if (hl + hr > 2 * b.W + 120) c.tx = (hr - hl) / 2;
    // làm mượt: lùi nhanh (không cắt người khi văng xa), tiến chậm; trục dọc lên nhanh xuống êm
    const kx = 1 - Math.exp(-dt * 6.5), ky = 1 - Math.exp(-dt * (c.ty < c.y ? 7 : 4)), kz = 1 - Math.exp(-dt * (c.tz < c.z ? 6 : 2.2));
    c.x += (c.tx - c.x) * kx; c.y += (c.ty - c.y) * ky; c.z += (c.tz - c.z) * kz;
    // lệch tức thời còn cắt người (văng quá nhanh) → kéo zoom ngay về mức an toàn
    if (dt > 0) { const L = vw * (pl ? cf - 0.03 : cf), R = vw * (pl ? 0.72 - cf : 1 - cf), m = mX * 0.55; if (x0 - m < c.x - L / c.z || x1 + m > c.x + R / c.z) c.z = Math.max(zMin, Math.min(c.z, L / Math.max(c.x - x0 + m, 1), R / Math.max(x1 + m - c.x, 1))); }
    // rung tay rất nhẹ (máy quay cầm tay): biên độ vài điểm ảnh, tần số thấp
    const T = this.time; this.hand = this.handOn === false ? 0 : 1; c.hx = Math.sin(T * 0.53) * 1.4 + Math.sin(T * 1.27 + 1.1) * 0.6; c.hy = Math.sin(T * 0.71 + 0.4) * 1.0 + Math.sin(T * 1.9) * 0.35;
  }
  // ---------- va chạm: lóe sáng, tia lửa, vệt chém, nứt đất, hiệu ứng hệ ----------
  impact(x, y, d, big, W, el, c, team) {
    const q = this.quality, K = hitKind(W), heavy = K && K.heavy, edge = K && K.edge, gun = K && K.gun, ec = el ? (el === 'ki' ? c : EL_C[el]) : null, R = Math.random;
    const base = d > 0 ? -0.32 : Math.PI + 0.32;
    this.fx.push({ t: 'impact', x, y, life: big ? 0.15 : 0.1, l0: big ? 0.15 : 0.1, s: (big ? 1.4 : 1) * (heavy ? 1.2 : gun ? 0.6 : 1), a: base + (R() - 0.5) * 0.5, c: ec || '#ffe6b8' });
    if (edge || (!K && big)) this.fx.push({ t: 'cut', x, y, a: (d > 0 ? -0.6 : 0.6) + (R() - 0.5) * 0.7 + (R() < 0.3 ? Math.PI / 2 * (R() < 0.5 ? 1 : -1) * 0.6 : 0), d, life: big ? 0.24 : 0.16, l0: big ? 0.24 : 0.16, s: (big ? 1.35 : 1) * (heavy ? 1.25 : 1), c: ec || '#ffffff', heavy });
    // tia lửa: lưỡi sắc toé nhiều tia mảnh, vũ khí cùn ít tia và nặng
    const ns = Math.round((gun ? 4 : edge ? 9 : 5) * (big ? 1.6 : 1) * (q ? 1 : 0.5));
    for (let i = 0; i < ns; i++) { const a = base + (R() - 0.5) * (edge ? 1.4 : 2.2), s = (edge ? 380 : 260) + R() * (big ? 720 : 480); this.sp('spark', x, y, Math.cos(a) * s, Math.sin(a) * s, 0.14 + R() * 0.26, i % 3 ? (ec || '#ffc070') : '#fff4dc', 1, 1500); }
    if (!edge && !gun) this.fx.push({ t: 'shock2', x, y, d, life: big ? 0.22 : 0.16, l0: big ? 0.22 : 0.16, r: (big ? 46 : 32) * (heavy ? 1.2 : 1) });
    if (heavy) { const dust = this.dustC(); if (big) { this.fx.push({ t: 'crack', x, v: (R() * 3) | 0, life: 1.8, l0: 1.8, s: 0.75 + R() * 0.3 }); for (let i = 0; i < (q ? 5 : 3); i++) { const p = this.sp('rock', x + (R() - 0.5) * 40, -2, (R() - 0.5) * 380, -220 - R() * 380, 0.8, shade(this.map ? this.map.ground : '#5a4a4a', 0.25), 2 + R() * 3.5, 1600); p.vr = (R() - 0.5) * 20; } }
      for (let i = 0; i < (big ? (q ? 6 : 3) : 2); i++) { const s = (R() < 0.5 ? -1 : 1) * (60 + R() * 260); this.sp('dust', x + (R() - 0.5) * 40, -4, s, -20 - R() * 50, 0.6 + R() * 0.4, dust, 9 + R() * 10, 0); } }
    if (el && q) this.elBurst(x, y, el, big ? 7 : 4, d, ec);
    else if (el) this.elBurst(x, y, el, 2, d, ec);
    this.kick(d * (heavy ? (big ? 9 : 4) : big ? 5 : 2), heavy && big ? 3 : 0);
    if (big) this.cam.z *= heavy ? 1.03 : 1.018;
  }
  // điểm nhấn theo hệ – ít hạt nhưng đúng chất liệu
  elBurst(x, y, el, n, d, c) { const R = Math.random;
    switch (el) {
      case 'fire': for (let i = 0; i < n; i++) this.sp('ember', x + (R() - 0.5) * 30, y + (R() - 0.5) * 30, (R() - 0.5) * 160 + d * 60, -80 - R() * 200, 0.4 + R() * 0.5, R() < 0.5 ? '#ffb04a' : '#ff6a2a', 1.6 + R() * 1.6, -120);
        for (let i = 0; i < 3; i++) this.sp('fire', x + (R() - 0.5) * 20, y + (R() - 0.5) * 20, d * 60 + (R() - 0.5) * 80, -60 - R() * 60, 0.3 + R() * 0.2, 'F', 12 + R() * 8, 0); this.sp('smoke', x, y - 10, d * 20, -60, 0.9, '#3a3036', 14, 0); break;
      case 'ice': for (let i = 0; i < n; i++) { const a = (d > 0 ? 0 : Math.PI) + (R() - 0.5) * 2.4, s = 160 + R() * 380, p = this.sp('shard', x, y, Math.cos(a) * s, Math.sin(a) * s - 120, 0.45 + R() * 0.3, '#e6f8ff', 3 + R() * 4, 1400); p.vr = (R() - 0.5) * 24; }
        for (let i = 0; i < 2; i++) this.sp('smoke', x + (R() - 0.5) * 24, y + (R() - 0.5) * 24, (R() - 0.5) * 60, -20, 0.6, '#dff4ff', 16, 0); break;
      case 'bolt': this.fx.push({ t: 'zapS', x, y, life: 0.16, l0: 0.16, c: c || '#f6ee9a', seed: R() * 1000 }); for (let i = 0; i < n; i++) { const a = R() * TAU, s = 500 + R() * 600; this.sp('spark', x, y, Math.cos(a) * s, Math.sin(a) * s, 0.06 + R() * 0.08, '#ffffff', 1, 0); } break;
      case 'wind': this.fx.push({ t: 'gust', x, y, d, life: 0.3, l0: 0.3, c: c || '#e0fff2' }); break;
      case 'earth': for (let i = 0; i < n; i++) { const p = this.sp('rock', x, y, d * (80 + R() * 260) + (R() - 0.5) * 120, -120 - R() * 260, 0.6, R() < 0.5 ? '#8a6a4a' : '#a88a5a', 2 + R() * 3, 1500); p.vr = (R() - 0.5) * 20; } this.sp('dust', x, y, d * 40, -20, 0.6, '#c8b08a', 16, 0); break;
      case 'dark': for (let i = 0; i < n; i++) this.sp('wisp', x + (R() - 0.5) * 36, y + (R() - 0.5) * 36, (R() - 0.5) * 80 + d * 40, -30 - R() * 70, 0.5 + R() * 0.4, '#1e1230', 12 + R() * 10, 0);
        for (let i = 0; i < 3; i++) this.sp('mote', x + (R() - 0.5) * 40, y + (R() - 0.5) * 40, (R() - 0.5) * 60, -60 - R() * 60, 0.5, c || '#a67af0', 2.5, 0); break;
      case 'light': case 'ki': for (let i = 0; i < n; i++) { const a = R() * TAU, s = 60 + R() * 200; this.sp('mote', x, y, Math.cos(a) * s, Math.sin(a) * s - 40, 0.4 + R() * 0.4, c || '#fff2b8', 2 + R() * 1.6, 0); } break;
      case 'venom': for (let i = 0; i < n; i++) { const a = (d > 0 ? -0.6 : Math.PI + 0.6) + (R() - 0.5) * 1.6, s = 140 + R() * 300; this.sp('drop', x, y, Math.cos(a) * s, Math.sin(a) * s, 0.5, '#7ae890', 2.4 + R() * 1.6, 1500); } this.sp('smoke', x, y, d * 20, -30, 0.8, '#5ac870', 18, 0); break;
      case 'blood': for (let i = 0; i < n; i++) this.sp('mote', x + (R() - 0.5) * 30, y + (R() - 0.5) * 30, (R() - 0.5) * 100, -50 - R() * 120, 0.45 + R() * 0.3, '#ff4a64', 2.2, 0); this.sp('wisp', x, y, 0, -40, 0.5, '#4a0e1c', 14, 0); break;
      case 'water': for (let i = 0; i < n + 2; i++) { const a = (d > 0 ? -0.7 : Math.PI + 0.7) + (R() - 0.5) * 1.8, s = 160 + R() * 360; this.sp('drop', x, y, Math.cos(a) * s, Math.sin(a) * s, 0.5, '#9ad8ff', 2 + R() * 2, 1500); } this.fx.push({ t: 'ring2', x, y, life: 0.25, l0: 0.25, r: 44, c: '#bfe8ff' }); break;
    } }
  // ---------- sự kiện từ lõi ----------
  event(e, b) {
    const R = Math.random, q = this.quality; if (this.skEvent(e, b) || this.cbEvent(e, b)) return;
    switch (e.k) {
      case 'hit': { let tf = null; const W = e.w ? WEAPON[e.w] : null, K = hitKind(W), hv = !!(K && K.heavy), el = W ? (W.el ? EL_ID[W.el] : null) : elOfCol(e.c), crit = this._crit; this._crit = 0;
        // sức nặng cú đánh: đòn to / vũ khí nặng / sát thương cao → thân bị đẩy lệch, vặn người rõ hơn
        const pw = (e.big ? 1.5 : 0.75) + (hv ? 0.9 : 0) + Math.min(1.2, (e.dmg || 0) / 45);
        if (b && e.f != null) { tf = b.f.find((f) => f.id === e.f); if (tf && !tf.beast) flinch(visOf(this.vis, tf), pw, e.dir, tf.face); }
        const A0 = b && e.by != null ? b.f.find((f) => f.id === e.by) : null, thr = !!(A0 && A0.mv && A0.mv.id === 'throw'); // quật ngã: thân đập đất ('slam' lo phần lớn), không vệt chém vũ khí
        if (thr) this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.1, l0: 0.1, s: 0.9, a: (R() - 0.5) * 0.4, c: '#ffe6c8', blunt: 1 }); else if (e.leg) this.legImpact(e, b); else this.impact(e.x, e.y, e.dir || 1, e.big, W, el, e.c, e.team); this.hitExtra(e, b);
        // thông thạo 3★+: tia lửa mang màu vệt chém của người chơi
        if (b && e.by != null && e.w && !e.sk && !e.leg && !thr) { const A = b.f.find((f) => f.id === e.by), cs = A && A.look && A.look.cos; if (cs && cs.spark) this.cosSpark(e.x, e.y, e.dir || 1, e.big, cs); }
        this.nums.push({ x: e.x + (R() - 0.5) * 16, y: e.y - 34, v: e.dmg, life: crit ? 1.05 : 0.8, l0: crit ? 1.05 : 0.8, big: e.big, crit, c: crit ? '#ffd27a' : e.team === 0 ? '#e88a8a' : '#efe6d2', vx: (e.dir || 1) * (14 + R() * 14) });
        // ánh sáng trúng đòn: chớp sáng/nhạt màu rất ngắn, mạnh theo lực đánh (không phải khối trắng)
        const vv = this.vis.get(e.f); if (vv) { vv.fl0 = vv.flash = e.big || hv ? 0.1 : 0.065; vv.flK = Math.min(1, 0.3 + pw * 0.18); } break; }
      case 'block': { let bf = null, bd = 1e9; if (b) { for (const f of b.f) { const d = Math.abs(f.x - e.x); if (f.st === 'block' && d < bd) { bd = d; bf = f; } } if (bf && !bf.beast) visOf(this.vis, bf).bk = 0.14; }
        // va kiếm: chớp lạnh + chùm tia lửa nóng bắn ngược về phía kẻ tấn công
        const dir = bf ? bf.face : 1, lo = !!(bf && bf.crouch), ey = lo ? bf.y - 30 * bf.sc : e.y; if (lo) this.lowBlock(e.x, ey, dir); this.fx.push({ t: 'impact', x: e.x, y: ey, life: 0.09, l0: 0.09, s: 0.85, a: (dir > 0 ? -0.9 : Math.PI + 0.9), c: '#d8ecff' }); this.fx.push({ t: 'shield', x: e.x, y: ey, life: 0.18, l0: 0.18, c: e.c, d: dir, lo });
        for (let i = 0; i < (q ? 11 : 5) - (lo ? 3 : 0); i++) { const a = (dir > 0 ? (lo ? -0.3 : -0.55) : Math.PI + (lo ? 0.3 : 0.55)) + (R() - 0.5) * (lo ? 1.1 : 1.7), s = 260 + R() * 620; this.sp('spark', e.x, ey, Math.cos(a) * s, Math.sin(a) * s, 0.16 + R() * 0.28, i % 2 ? '#ffc070' : '#fff6e0', 1, 1600); }
        this.kick(-dir * 2);
        // bổ vỡ (vũ khí nặng) đập vào thủ: mảnh thủ văng
        if (bf && b) { const at = b.f.find((f) => f.team !== bf.team && f.st === 'atk' && f.mv && f.mv.id === 'crush' && Math.abs(f.x - bf.x) < 300); if (at) { for (let i = 0; i < (q ? 6 : 3); i++) { const a = (dir > 0 ? -0.5 : Math.PI + 0.5) + (R() - 0.5) * 1.8, v2 = 200 + R() * 380, p = this.sp('shard', e.x, e.y, Math.cos(a) * v2, Math.sin(a) * v2 - 100, 0.5 + R() * 0.3, R() < 0.5 ? '#cfeaff' : '#ffe6a8', 2.5 + R() * 3, 1500); p.vr = (R() - 0.5) * 24; } this.shake = Math.max(this.shake, 6); } }
        break; }
      case 'counter': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.3, l0: 0.3, r: 80, c: '#ffb04a' }); this.shake = Math.max(this.shake, 5);
        // người chơi phản đòn → băng rôn HUD đã báo, bỏ chữ nổi trong thế giới
        if (b && b.f.some((f) => hudOwn(f) && (f.counters || 0) > (f._hc || 0))) this.dropText('PHẢN ĐÒN!'); break;
      case 'cancel': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.25, l0: 0.25, r: 60, c: e.c || '#fff' }); break;
      case 'chg': this.sp('mote', e.x + (R() - 0.5) * 80, e.y + (R() - 0.5) * 90, 0, -60, 0.35, e.c || '#ffd34e', 2.4, 0); break;
      case 'chgfull': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.4, l0: 0.4, r: 110, c: '#ffd34e' }); this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.2, l0: 0.2, s: 1.3, a: 0, c: '#ffe08a' }); this.texts.push({ s: 'TỤ LỰC ĐẦY!', en: 'FULL CHARGE!', x: e.x, y: e.y - 90, life: 0.8, c: '#ffd34e', sz: 22 }); break;
      case 'slam': { this.shake = Math.max(this.shake, 9); this.groundHit(e.x, 1.1, '#e0b45a'); // quật ngã: thân đập đất – chớp va chạm sát đất, vòng bụi toả rộng, đá vụn
        this.fx.push({ t: 'impact', x: e.x, y: -24, life: 0.2, l0: 0.2, s: 1.7, a: (R() - 0.5) * 0.4, c: '#ffe6b8' }); this.fx.push({ t: 'gring', x: e.x, y: 0, life: 0.5, l0: 0.5, r: 170 });
        for (let i = 0; i < (q ? 8 : 4); i++) { const sd = i % 2 ? 1 : -1; this.sp('dust', e.x + sd * R() * 30, -6, sd * (160 + R() * 360), -20 - R() * 60, 0.7 + R() * 0.4, this.dustC(), 12 + R() * 12, 0); }
        this.kick(0, 6); break; }
      case 'pdodge': if (b && hudOwn(b.f.find((f) => f.id === e.f))) this.dropText('NÉ HOÀN HẢO!'); this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: 150, c: '#9fe3ff' }); this.flash = 0.08; this.flashC = '#9fe3ff'; break;
      case 'rage': if (b && hudOwn(b.f.find((f) => f.id === e.f))) this.dropText('NỘ HỒN!'); this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.6, l0: 0.6, r: 220, c: '#ff3a4a' }); this.flash = 0.1; this.flashC = '#ff3a4a'; break;
      case 'parry': { const pf = b && b.f.find((q2) => q2.id === e.f); if (pf && pf.st === 'atk' && pf.mv && pf.mv.id === 'shBash') { // húc khiên gạt đòn: vòng khiên kim loại đập ra phía trước
          this.fx.push({ t: 'shring', x: e.x, y: e.y, d: pf.face, life: 0.42, l0: 0.42 }); for (let i = 0; i < (q ? 10 : 5); i++) { const a = (pf.face > 0 ? 0 : Math.PI) + (R() - 0.5) * 2, v2 = 260 + R() * 520; this.sp('spark', e.x, e.y, Math.cos(a) * v2, Math.sin(a) * v2, 0.2 + R() * 0.2, i % 2 ? '#ffe2a0' : '#fff6e0', 1, 1500); } this.kick(pf.face * 3); }
        this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.35, l0: 0.35, r: 90, c: '#fff' }); this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.22, l0: 0.22, s: 1.9, a: -0.25, c: '#e0f4ff' });
        for (let i = 0; i < (q ? 16 : 8); i++) { const a = R() * TAU, s = 300 + R() * 600; this.sp('spark', e.x, e.y, Math.cos(a) * s, Math.sin(a) * s, 0.2 + R() * 0.25, i % 2 ? '#fff6e0' : '#ffc070', 1, 1400); }
        if (!(b && b.f.some((f) => hudOwn(f) && (f.parries || 0) > (f._hp || 0)))) this.texts.push({ s: 'ĐỠ HOÀN HẢO!', en: 'PARRY!', x: e.x, y: e.y - 70, life: 0.9, c: '#cfe8ff', sz: 17 }); this.flash = 0.05; this.flashC = '#fff'; break; }
      case 'shake': this.shake = Math.max(this.shake, e.v * 0.85); break;
      case 'text': { if (e.s === 'CHÍ MẠNG!') { this._crit = 1; break; } if (e.s === 'ĐÒN THẤP!' || e.s === 'ĐÒN TRÊN!') break; // tầm đòn sai: nhãn nhỏ riêng (lvlhit) // chí mạng: thể hiện bằng con số sát thương lớn, màu vàng – không cần chữ
        if (e.s === 'TÚM!' || e.s === 'BỊ TÚM!') this.gripFx(e, b);
        // tiêu đề điện ảnh giữa màn hình: big:1 (life tuỳ chọn); chuyển pha của trùm (chữ màn hình phát lúc trùm đang vận công) cũng hiện kiểu này
        const big = e.big || (e.screen && b && !/[→←]/.test(e.s) && b.f.some((f) => f.boss && !f.dead && f.st === 'cast'));
        // chữ trùng (cùng nội dung) khi bản cũ còn hiện: chỉ kéo dài, không chồng thêm
        const dup = e.screen || big ? this.texts.find((t) => t.s === e.s && t.screen && t.life > 0) : null;
        if (dup) { if (!dup.big) dup.life = Math.max(dup.life, 1.1); break; }
        const L = e.life || (big ? 2.9 : 1.1); this.texts.push({ s: e.s, en: e.en, x: e.x, y: e.y, life: L, l0: L, c: e.c || '#fff', sz: e.screen ? 20 : 17, screen: e.screen || big, big: !!big, sub: e.sub, suben: e.suben }); break; }
      case 'boom': this.boom(e); break;
      case 'land': if (e.big) { for (let i = 0; i < (q ? 8 : 4); i++) { const sd = R() < 0.5 ? -1 : 1; this.sp('dust', e.x + sd * R() * 26, e.y - 2, sd * (90 + R() * 300), -R() * 30, 0.5 + R() * 0.3, this.dustC(), 8 + R() * 9, 0); }
          this.fx.push({ t: 'gring', x: e.x, y: e.y, life: 0.42, l0: 0.42, r: 95 }); this.kick(0, 3); }
        else if (e.soft) { // tiếp đất nặng (khựng chân): váy bụi rộng hai bên + vòng bụi thấp
          for (let i = 0; i < (q ? 7 : 3); i++) { const sd = i % 2 ? -1 : 1; this.sp('fdust', e.x + sd * (8 + R() * 14), e.y - 1, sd * (90 + R() * 200), -4 - R() * 22, 0.5 + R() * 0.25, this.dustC(), 7 + R() * 6, 0); }
          this.fx.push({ t: 'gring', x: e.x, y: e.y, life: 0.34, l0: 0.34, r: 64 }); this.kick(0, 1.5); }
        else { const sf = b && b.f.find((f) => f.stepT > 0.1 && f.ground && Math.abs(f.x - e.x) < 70);
          if (sf) { const d = sf.stepDir || sf.face; for (let i = 0; i < (q ? 5 : 2); i++) this.sp('fdust', e.x - d * (4 + R() * 12), e.y - 1, -d * (60 + R() * 160), -3 - R() * 16, 0.38 + R() * 0.2, this.dustC(), 5 + R() * 5, 0); this.sp('dust', e.x - d * 14, e.y - 6, -d * 70, -12, 0.45, this.dustC(), 7, 0); }
          else for (let i = 0; i < (q ? 4 : 2); i++) { const sd = i % 2 ? -1 : 1; this.sp('fdust', e.x + sd * (6 + R() * 10), e.y - 1, sd * (50 + R() * 110), -R() * 18, 0.4 + R() * 0.2, this.dustC(), 5 + R() * 4, 0); } } break;
      case 'jump': for (let i = 0; i < 4; i++) this.sp('dust', e.x, e.y - 2, (R() - 0.5) * 200, -R() * 40, 0.35, this.dustC(), 5 + R() * 6, 0); break;
      case 'jump2': this.fx.push({ t: 'ring2', x: e.x, y: e.y + 30, life: 0.25, l0: 0.25, r: 34, c: e.c }); break;
      case 'shock': if (e.big) { this.plungeShock(e); break; } this.fx.push({ t: 'shock', x: e.x, y: e.y, life: 0.4, l0: 0.4, r: 150, c: e.c }); this.groundHit(e.x, 1, null); break;
      case 'dash': this.fx.push({ t: 'speed', x: e.x, y: e.y, d: e.d, life: 0.22, l0: 0.22, c: e.c }); for (let i = 0; i < 3; i++) this.sp('dust', e.x - e.d * 10, e.y + 68, -e.d * (60 + R() * 120), -R() * 30, 0.35, this.dustC(), 6 + R() * 5, 0); break;
      case 'cast': this.fx.push({ t: 'circle', x: e.x, f: e.f, life: Math.max(0.35, e.t + 0.2), l0: Math.max(0.35, e.t + 0.2), c: e.c }); break;
      case 'aura': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: 160, c: e.c }); if (e.gold) { this.flash = 0.15; this.flashC = '#fff2a8'; } break;
      case 'poof': for (let i = 0; i < 9; i++) this.sp('smoke', e.x + (R() - 0.5) * 40, e.y + (R() - 0.5) * 60, (R() - 0.5) * 120, -30 - R() * 60, 0.5, '#e8e4f0', 14 + R() * 12, 0); break;
      case 'after': this.fx.push({ t: 'after', x: e.x, y: e.y, f: e.f, face: e.face, life: 0.3, l0: 0.3, c: e.c }); break;
      case 'spike': this.fx.push({ t: 'spike', x: e.x, life: 0.7, l0: 0.7, c: e.c }); for (let i = 0; i < (q ? 5 : 2); i++) { const p = this.sp('shard', e.x + (R() - 0.5) * 20, -10, (R() - 0.5) * 300, -200 - R() * 300, 0.5, '#e8f8ff', 3 + R() * 3, 1400); p.vr = (R() - 0.5) * 20; } this.sp('smoke', e.x, -10, 0, -30, 0.6, '#e0f4ff', 18, 0); break;
      case 'bolt': { this.fx.push({ t: 'bolt', x: e.x, life: 0.32, l0: 0.32, c: e.c || '#f2e14e', seed: R() * 1000 }); this.fx.push({ t: 'scorch', x: e.x, life: 1.6, l0: 1.6, s: 0.6 }); this.flash = Math.max(this.flash, 0.06); this.flashC = '#fffbe0'; this.bolt = 0.15;
        for (let i = 0; i < (q ? 10 : 5); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.6, s = 300 + R() * 600; this.sp('spark', e.x, -4, Math.cos(a) * s, Math.sin(a) * s, 0.15 + R() * 0.2, i % 2 ? '#ffffff' : '#f6ee9a', 1, 1600); } break; }
      case 'hand': this.fx.push({ t: 'hand', x: e.x, life: 0.9, l0: 0.9, c: e.c }); this.groundHit(e.x, 0.8, null); break;
      case 'coffin': this.fx.push({ t: 'coffin', x: e.x, life: 2.2, l0: 2.2, c: e.c, w: e.w }); for (let i = 0; i < 4; i++) this.sp('smoke', e.x + (R() - 0.5) * 60, -20 - R() * 80, (R() - 0.5) * 60, -20, 0.8, '#e6f8ff', 22, 0); break;
      case 'sand': this.fx.push({ t: 'sand', x: e.x, life: 1.4, l0: 1.4, c: e.c }); for (let i = 0; i < 6; i++) this.sp('dust', e.x + (R() - 0.5) * 80, -4, (R() - 0.5) * 200, -40 - R() * 80, 0.8, '#d8b88a', 14, 0); break;
      case 'blackfire': this.fx.push({ t: 'blackfire', x: e.x, life: 1.2, l0: 1.2, c: e.c }); for (let i = 0; i < 6; i++) this.sp('wisp', e.x + (R() - 0.5) * 60, -R() * 60, (R() - 0.5) * 40, -60 - R() * 80, 0.8, '#140a20', 18, 0); break;
      case 'crush': this.fx.push({ t: 'ring', x: e.x, y: -70, life: 0.3, l0: 0.3, r: 80, c: e.c }); this.fx.push({ t: 'impact', x: e.x, y: -70, life: 0.14, l0: 0.14, s: 1.4, a: 0, c: '#ffe6b8' }); break;
      case 'wave': this.fx.push({ t: 'wave', x: e.x, y: e.y, r: e.r, kind: e.kind, life: 0.55, l0: 0.55, c: e.c }); if (e.kind === 'flash') { this.flash = 0.3; this.flashC = '#fffbe0'; }
        if (e.kind === 'quake') { this.groundHit(e.x, 1.6, null); for (let i = 0; i < (q ? 20 : 10); i++) { const p = this.sp('rock', e.x + (R() - 0.5) * e.r * 2, 0, (R() - 0.5) * 100, -200 - R() * 400, 0.8, '#8a6a4a', 3 + R() * 4, 1400); p.vr = (R() - 0.5) * 16; } } break;
      case 'slashfx': this.fx.push({ t: 'cut', x: e.x, y: e.y, a: (R() - 0.5) * 1.2, d: e.d || 1, life: e.big ? 0.3 : 0.2, l0: e.big ? 0.3 : 0.2, s: e.big ? 2.2 : 1.6, c: e.c || '#fff' }); break;
      case 'log': this.fx.push({ t: 'log', x: e.x, y: e.y, life: 1, l0: 1, c: e.c }); break;
      case 'rise': this.fx.push({ t: 'ring2', x: e.x, y: -10, life: 0.3, l0: 0.3, r: 60, c: e.c }); this.groundHit(e.x, 0.6, null); for (let i = 0; i < 8; i++) { const p = this.sp('rock', e.x + (R() - 0.5) * 50, 0, (R() - 0.5) * 200, -200 - R() * 300, 0.6, '#8a6a4a', 3 + R() * 4, 1400); p.vr = (R() - 0.5) * 16; } break;
      case 'crumble': for (let i = 0; i < 12; i++) { const p = this.sp('rock', e.x + (R() - 0.5) * 40, -R() * 180, (R() - 0.5) * 200, -R() * 200, 0.7, '#8a6a4a', 4 + R() * 5, 1400); p.vr = (R() - 0.5) * 12; } for (let i = 0; i < 4; i++) this.sp('dust', e.x + (R() - 0.5) * 40, -R() * 100, (R() - 0.5) * 80, -10, 0.7, '#b89a7a', 16, 0); break;
      case 'geyser': this.fx.push({ t: 'geyser', x: e.x, life: 0.7, l0: 0.7, c: '#ff7a3a' }); for (let i = 0; i < (q ? 12 : 6); i++) this.sp('ember', e.x + (R() - 0.5) * 30, -10, (R() - 0.5) * 200, -400 - R() * 400, 0.8, R() < 0.5 ? '#ffb04a' : '#ff6a2a', 2.5, 900); this.fx.push({ t: 'scorch', x: e.x, life: 1.6, l0: 1.6, s: 0.5 }); break;
      case 'zap': this.fx.push({ t: 'zap', pts: e.pts, life: 0.14, l0: 0.14, c: e.c, seed: R() * 100 }); break;
      case 'muzzle': this.muzzle(e); break;
      case 'pop': for (let i = 0; i < 5; i++) this.sp('spark', e.x, e.y, (R() - 0.5) * 300, (R() - 0.5) * 300, 0.15, e.c || '#fff', 1, 0); break;
      case 'clink': this.fx.push({ t: 'impact', x: e.x, y: -10, life: 0.07, l0: 0.07, s: 0.6, a: -0.3, c: '#e0eeff' }); for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.4, s = 200 + R() * 300; this.sp('spark', e.x, -10, Math.cos(a) * s, Math.sin(a) * s, 0.2, '#fff', 1, 1500); } break;
      case 'ward': this.fx.push({ t: 'hex', x: e.x, y: e.y, life: 0.25, l0: 0.25, c: e.c }); break;
      case 'armor': this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.15, l0: 0.15, r: 40, c: '#ffb04a' }); break;
      case 'swing': if (e.mv === 'iai' && b) { const f = b.f.find((q2) => q2.id === e.f); if (f && !f.beast) { const v = visOf(this.vis, f), cs = f.look && f.look.cos; v.iai = { x0: f.x, ag: 0, c: cs ? cs.c1 : '#e8f4ff', c2: cs ? cs.c2 : '#9fc4ff' };
          this.fx.push({ t: 'impact', x: f.x + f.face * 18, y: f.y - 96 * f.sc, life: 0.12, l0: 0.12, s: 0.9, a: f.face > 0 ? 0 : Math.PI, c: '#e8f4ff' }); } } break;
      case 'gbreak': this.guardShatter(e, b); break;
      case 'die': if (e.main || e.boss) { this.flash = 0.1; this.flashC = '#fff'; } break;
      case 'ko': this.koT = 2.4; break;
    }
  }
  // bụi bước chân: rất nhẹ, sát đất, đi theo nhịp sải chân; trượt chân khi dừng gấp / bị đánh lùi
  steps(f, v, dt) { const R = Math.random, vx = Math.abs(f.vx || 0), sc = f.sc, dust = this.dustC(), pv = v.pvx || 0; v.pvx = vx; v.stD = (v.stD || 0) + vx * dt;
    if (f.st === 'run' && vx > 140) { if (v.stD > 64 * sc) { v.stD = 0; v.stF = !v.stF; if (this.quality || v.stF) for (let i = 0; i < (this.quality ? 2 : 1); i++) this.sp('fdust', f.x - f.face * (v.stF ? 4 : 14) * sc + (R() - 0.5) * 8, f.y - 1, -f.face * vx * (0.08 + R() * 0.14), -6 - R() * 16, 0.45 + R() * 0.2, dust, 5 + R() * 4, 0); } }
    else if (f.st === 'hit' && vx > 190) { if (v.stD > 26 * sc) { v.stD = 0; const d = Math.sign(f.vx); this.sp('fdust', f.x - d * 8 * sc, f.y - 1, d * vx * 0.25, -6 - R() * 16, 0.45, dust, 5 + R() * 4, 0); } }
    else if (pv > 240 && vx < pv * 0.4 && (f.st === 'idle' || f.st === 'block' || f.st === 'atk')) { const d = f.face; for (let i = 0; i < (this.quality ? 3 : 1); i++) this.sp('fdust', f.x + d * (6 + R() * 8) * sc, f.y - 1, d * (40 + R() * pv * 0.3), -R() * 16, 0.42 + R() * 0.15, dust, 4 + R() * 4, 0); }
    else if (f.st === 'dodge' && f.wakeRoll && vx > 120) { if (v.stD > 22 * sc) { v.stD = 0; const d = Math.sign(f.vx); this.sp('fdust', f.x - d * 10 * sc + (R() - 0.5) * 10, f.y - 1, -d * (30 + R() * 70), -4 - R() * 14, 0.4 + R() * 0.2, dust, 5 + R() * 4, 0); } }
    else if (vx < 20) v.stD = 0; }
  // thân đổ xuống đất
  bodyThud(x, imp, f) { const R = Math.random, k = Math.min(1, (imp - 260) / 900), dust = this.dustC(), n = Math.round((this.quality ? 3 : 2) + k * (this.quality ? 5 : 2));
    for (let i = 0; i < n; i++) { const sd = R() < 0.5 ? -1 : 1; this.sp('dust', x + sd * R() * 34 * f.sc, -2, sd * (50 + R() * 200 * (0.5 + k)), -6 - R() * 30, 0.5 + R() * 0.4, dust, 6 + R() * 8 * (0.6 + k), 0); }
    if (k > 0.4) { this.kick(0, 1.5 + k * 2.5); this.fx.push({ t: 'gring', x, y: 0, life: 0.34, l0: 0.34, r: 50 + k * 50 }); } }
  // vũ khí tuột khỏi tay khi gục: thanh cứng 2 đầu (Verlet), nảy thấp, xoay khi một đầu chạm đất trước, trượt rồi nằm yên
  dropWeapon(f, v) { const W = f.w, d = W && W.draw; if (!d || NODROP[d.t || 'none'] || d.twin) return; const h = ragHand(v); if (!h) return; const R = Math.random;
    const L = ((d.len || 40) + 19) * f.sc, ex = h[0] - v.rag.P[6], ey = h[1] - v.rag.P[7], el = Math.hypot(ex, ey) || 1; let ux = ex / el, uy = ey / el; const a = (R() - 0.5) * 0.8; [ux, uy] = [ux * Math.cos(a) - uy * Math.sin(a), ux * Math.sin(a) + uy * Math.cos(a)];
    const vx = Math.max(-420, Math.min(420, h[2] * 0.45)) + (R() - 0.5) * 60, vy = Math.max(-260, Math.min(h[3] * 0.3, 0)) - 60 - R() * 90, spin = (R() < 0.5 ? -1 : 1) * (120 + R() * 200), dt = 1 / 120;
    const A = [h[0] - ux * 12 * f.sc, h[1] - uy * 12 * f.sc], B = [A[0] + ux * L, A[1] + uy * L];
    v.wdrop = { A, B, Ap: [A[0] - vx * dt, A[1] - vy * dt], Bp: [B[0] - (vx - uy * spin) * dt, B[1] - (vy + ux * spin) * dt], L, acc: 0, sleep: 0, sc: f.sc, face: f.face }; }
  stepDrop(w, dt, W) { const h = 1 / 120, g = 2700; w.acc += Math.min(dt, 0.05); if (w.sleep > 0.6) return; const R = Math.random;
    while (w.acc >= h) { w.acc -= h; let hitV = 0, hx = 0;
      for (const [P, Q] of [[w.A, w.Ap], [w.B, w.Bp]]) { const vx = (P[0] - Q[0]) * 0.999, vy = (P[1] - Q[1]) * 0.999; Q[0] = P[0]; Q[1] = P[1]; P[0] += vx; P[1] += vy + g * h * h; }
      for (let it = 0; it < 3; it++) { const dx = w.B[0] - w.A[0], dy = w.B[1] - w.A[1], dd = Math.hypot(dx, dy) || 0.001, df = (dd - w.L) / dd * 0.5; w.A[0] += dx * df; w.A[1] += dy * df; w.B[0] -= dx * df; w.B[1] -= dy * df;
        for (const [P, Q] of [[w.A, w.Ap], [w.B, w.Bp]]) { if (P[1] > -1.5) { const vin = P[1] - Q[1]; P[1] = -1.5; const vx = P[0] - Q[0]; Q[0] = P[0] - vx * 0.7; if (vin > 0) { Q[1] = P[1] + vin * 0.32; if (it === 0 && vin / h > hitV) { hitV = vin / h; hx = P[0]; } } }
          if (W) { const lim = W - 4; if (P[0] > lim) { P[0] = lim; Q[0] = lim; } else if (P[0] < -lim) { P[0] = -lim; Q[0] = -lim; } } } }
      if (hitV > 170) { const k = Math.min(1, hitV / 900); this.sp('spark', hx, -3, (R() - 0.5) * 300, -120 - R() * 200 * k, 0.12 + R() * 0.1, '#fff4dc', 1, 1500); this.sp('fdust', hx, -2, (R() - 0.5) * 120, -10, 0.4, this.dustC(), 4 + k * 5, 0); } }
    const mv = Math.abs(w.A[0] - w.Ap[0]) + Math.abs(w.A[1] - w.Ap[1]) + Math.abs(w.B[0] - w.Bp[0]) + Math.abs(w.B[1] - w.Bp[1]); w.sleep = mv < 0.05 && w.A[1] > -3 && w.B[1] > -3 ? w.sleep + dt : 0; }
  drawDrop(ctx, f, w, WX, WY, z) { const x = WX(w.A[0]), y = WY(w.A[1]), a = Math.atan2(w.B[1] - w.A[1], w.B[0] - w.A[0]), s = w.sc * z;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s * (Math.cos(a) < 0 ? -1 : 1)); drawWeapon(ctx, f.w, 12, 0, 90, f, false, this.time); ctx.restore(); }
  // bỏ chữ nổi vừa tạo (cùng khung) khi HUD đã hiện băng rôn cho sự kiện đó
  dropText(s) { const T2 = this.texts; for (let i = T2.length - 1; i >= 0; i--) if (T2[i].s === s && T2[i].life > 1) { T2.splice(i, 1); return; } }
  // va mạnh xuống đất: vết nứt + bụi toả ngang + đá vụn
  groundHit(x, k, ring) { const R = Math.random, q = this.quality, dust = this.dustC();
    this.fx.push({ t: 'crack', x, v: (R() * 3) | 0, life: 1.9, l0: 1.9, s: 0.7 * k + 0.2 });
    if (ring) this.fx.push({ t: 'shock', x, y: 0, life: 0.35, l0: 0.35, r: 130 * k, c: ring });
    for (let i = 0; i < (q ? 8 : 4) * Math.min(1.5, k); i++) { const s = (R() < 0.5 ? -1 : 1) * (80 + R() * 420 * k); this.sp('dust', x + (R() - 0.5) * 50, -4, s, -10 - R() * 70, 0.7 + R() * 0.6, dust, 10 + R() * 14 * k, 0); }
    for (let i = 0; i < (q ? 6 : 3); i++) { const p = this.sp('rock', x + (R() - 0.5) * 40, -2, (R() - 0.5) * 420, -200 - R() * 380, 0.8, shade(this.map ? this.map.ground : '#5a4a4a', 0.3), 2 + R() * 3, 1600); p.vr = (R() - 0.5) * 20; } }
  // bổ nhào vũ khí nặng chạm đất: hai vòng chấn động rộng, nứt đất lớn, cột bụi + đá văng cao, máy quay dập xuống
  plungeShock(e) { const R = Math.random, q = this.quality, x = e.x, dust = this.dustC(), rk = shade(this.map ? this.map.ground : '#5a4a4a', 0.25);
    this.fx.push({ t: 'shock', x, y: 0, life: 0.5, l0: 0.5, r: 250, c: e.c || '#fff' }); this.fx.push({ t: 'shock', x, y: 0, life: 0.34, l0: 0.34, r: 150, c: '#fff4dc' });
    this.fx.push({ t: 'gring', x, y: 0, life: 0.6, l0: 0.6, r: 260 }); this.fx.push({ t: 'impact', x, y: -8, life: 0.2, l0: 0.2, s: 2, a: 0, c: '#ffe6b8' });
    this.fx.push({ t: 'crack', x, v: (R() * 3) | 0, life: 2.4, l0: 2.4, s: 1.35 });
    for (let i = 0; i < (q ? 12 : 6); i++) { const sd = R() < 0.5 ? -1 : 1; this.sp('dust', x + sd * R() * 50, -6, sd * (140 + R() * 520), -14 - R() * 90, 0.8 + R() * 0.6, dust, 14 + R() * 16, 0); }
    for (let i = 0; i < (q ? 4 : 2); i++) this.sp('dust', x + (R() - 0.5) * 40, -20, (R() - 0.5) * 80, -160 - R() * 140, 0.9, dust, 16 + R() * 10, 0);
    for (let i = 0; i < (q ? 12 : 6); i++) { const p = this.sp('rock', x + (R() - 0.5) * 60, -2, (R() - 0.5) * 620, -320 - R() * 520, 1, rk, 2.5 + R() * 4.5, 1700); p.vr = (R() - 0.5) * 22; }
    this.kick(0, 7); this.cam.z *= 1.025; }
  // vỡ thủ: khiên/thế thủ vỡ thành mảnh kính lạnh văng ra phía trước; bị bổ vỡ (vũ khí nặng) thì mảnh vàng, to hơn, kèm nứt đất
  guardShatter(e, b) { const R = Math.random, q = this.quality, d0 = b && b.f.find((f) => f.id === e.f), face = d0 ? d0.face : 1;
    const cr = !!(d0 && b.f.some((f) => f.team !== d0.team && f.st === 'atk' && f.mv && f.mv.id === 'crush' && Math.abs(f.x - d0.x) < 320)), k = cr ? 1.35 : 1;
    this.fx.push({ t: 'gshat', x: e.x + face * 18, y: e.y, d: face, life: 0.5, l0: 0.5, s: k, seed: R() * 99, c: cr ? '#ffd890' : '#bfe6ff' });
    this.fx.push({ t: 'ring2', x: e.x + face * 18, y: e.y, life: 0.26, l0: 0.26, r: 54 * k, c: '#ffd34e' });
    const n = Math.round((q ? 12 : 6) * k); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 - face * (0.5 + R() * 0.9) + (R() - 0.5) * 0.8, v2 = 220 + R() * 420 * k, p = this.sp('shard', e.x + face * 20, e.y + (R() - 0.5) * 50, Math.cos(a) * v2, Math.sin(a) * v2 - 160, 0.6 + R() * 0.4, cr && i % 2 ? '#ffe2a0' : i % 3 ? '#d8f0ff' : '#ffffff', 2.5 + R() * 3.5 * k, 1500); p.vr = (R() - 0.5) * 26; }
    for (let i = 0; i < (q ? 8 : 4); i++) { const a = R() * TAU, v2 = 300 + R() * 500; this.sp('spark', e.x, e.y, Math.cos(a) * v2, Math.sin(a) * v2, 0.18 + R() * 0.2, '#ffe6a8', 1, 1400); }
    if (cr) this.groundHit(d0 ? d0.x : e.x, 0.8, null); this.shake = Math.max(this.shake, cr ? 9 : 6); this.kick(-face * 5, 2); }
  // túm: chớp tay nắm ngắn ở thân đối thủ
  gripFx(e, b) { let o = null, bd = 90; if (b) for (const f of b.f) { const d = Math.abs(f.x - e.x); if (f.st === 'hit' && d < bd) { bd = d; o = f; } }
    const y = o ? o.y - o.hh * o.sc * 0.62 : e.y + 90; this.fx.push({ t: 'ring2', x: e.x, y, life: 0.22, l0: 0.22, r: 38, c: e.s === 'TÚM!' ? '#ffd34e' : '#ff6a5a' }); this.fx.push({ t: 'impact', x: e.x, y, life: 0.1, l0: 0.1, s: 0.8, a: 0, c: '#fff0d0' }); this.kick(0, 1); }
  cosSpark(x, y, d, big, cs) { const R = Math.random, n = Math.round((this.quality ? 7 : 3) * (big ? 1.5 : 1)), base = d > 0 ? -0.3 : Math.PI + 0.3;
    for (let i = 0; i < n; i++) { const a = base + (R() - 0.5) * 2, v2 = 300 + R() * (big ? 700 : 480); this.sp('spark', x, y, Math.cos(a) * v2, Math.sin(a) * v2, 0.16 + R() * 0.24, i % 2 ? cs.c1 : cs.c2, 1, 1300); }
    this.fx.push({ t: 'ring2', x, y, life: 0.14, l0: 0.14, r: big ? 34 : 24, c: cs.c1 }); }
  boom(e) { const R = Math.random, q = this.quality, r0 = e.r || 90, warm = isWarm(e.c), low = e.y > -70;
    this.fx.push({ t: 'flashG', x: e.x, y: e.y, r: r0 * 1.15, life: 0.18, l0: 0.2, c: warm ? '#ffe2a8' : e.c });
    this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.24, l0: 0.24, r: r0 * 1.1, c: warm ? '#ffd8a0' : e.c });
    for (let i = 0; i < (q ? 5 : 3); i++) { const a = R() * TAU, s = r0 * (0.6 + R() * 1.4); this.sp('fire', e.x + Math.cos(a) * r0 * 0.2, e.y + Math.sin(a) * r0 * 0.15, Math.cos(a) * s, Math.sin(a) * s * 0.7 - 60, 0.35 + R() * 0.3, warm ? 'F' : e.c, r0 * (0.13 + R() * 0.1), -60); }
    for (let i = 0; i < (q ? 10 : 5); i++) { const a = R() * TAU, s = 160 + R() * 520; this.sp('ember', e.x, e.y, Math.cos(a) * s, Math.sin(a) * s - 200, 0.5 + R() * 0.5, warm ? (R() < 0.5 ? '#ffd34e' : '#ff7a3a') : e.c, 1.4 + R() * 1.6, 900); }
    for (let i = 0; i < (q ? 4 : 2); i++) this.sp('smoke', e.x + (R() - 0.5) * r0, e.y + (R() - 0.5) * r0 * 0.5, (R() - 0.5) * 60, -40 - R() * 60, 1 + R() * 0.7, warm ? '#3a3034' : shade(e.c, -0.6), r0 * (0.18 + R() * 0.14), 0);
    if (low) { this.fx.push({ t: 'scorch', x: e.x, life: 2.4, l0: 2.4, s: r0 / 110 }); if (r0 >= 110) this.fx.push({ t: 'crack', x: e.x, v: (R() * 3) | 0, life: 2, l0: 2, s: Math.min(1.6, r0 / 130) }); for (let i = 0; i < (q ? 5 : 3); i++) { const s = (R() < 0.5 ? -1 : 1) * (120 + R() * 400); this.sp('dust', e.x, -4, s, -10 - R() * 40, 0.8, this.dustC(), 14 + R() * 12, 0); } }
    this.flash = Math.max(this.flash, r0 > 150 ? 0.1 : 0.04); this.flashC = warm ? '#ffe8c0' : e.c; this.kick((R() - 0.5) * 6, r0 > 150 ? 5 : 3); }
  muzzle(e) { const R = Math.random, q = this.quality, p = e.p, d = e.d || 1;
    if (p === 'arrow' || p === 'star' || p === 'kunai' || p === 'boomerang' || p === 'bomb') return; // cung/ném: không có lửa đầu nòng
    const col = p === 'rail' ? '#bfe8ff' : p === 'plasma' ? '#d0b8ff' : p === 'frost' ? '#cff2ff' : p === 'zap' ? '#e8f0ff' : '#ffc870';
    this.fx.push({ t: 'muzzle', x: e.x, y: e.y, d, life: p === 'flame' ? 0.03 : 0.065, l0: 0.065, p, rot: R(), c: col, big: p === 'pellet' || p === 'rail' || p === 'rocket' || p === 'grenade' });
    if (p === 'bullet' || p === 'pellet' || p === 'rail') { const s = this.sp('shell', e.x - d * 12, e.y + 2, -d * (90 + R() * 90), -220 - R() * 120, 0.9, '#d8b060', 2, 1700); s.vr = (R() - 0.5) * 40;
      if (q) for (let i = 0; i < 1; i++) this.sp('smoke', e.x + d * (8 + i * 10), e.y, d * (40 + R() * 40), -20 - R() * 30, 0.5, '#c8c0c8', 5 + i * 3, 0); }
    if (p === 'rocket' || p === 'grenade') for (let i = 0; i < 4; i++) this.sp('smoke', e.x - d * 20, e.y, -d * (60 + R() * 80), -10 - R() * 30, 0.7, '#a8a0a8', 10 + i * 3, 0);
    if (p === 'pellet' || p === 'rail') this.kick(-d * 2); }
  dustC() { return (VIS[this.mapId] || VIS.temple).dust; }

  toWorld(sx, sy) { const v = this.view; return v ? [(sx - v.cx) / v.z + v.x, (sy - v.gy) / v.z + v.y] : [0, 0]; }
  // ---------- vẽ toàn cảnh ----------
  draw(ctx, b, vw, vh, dt, opt) {
    this.time += dt; this._dt = dt; this._vw = vw; this._vh = vh; const T = this.time, c = this.cam, m = this.map || MAP.temple;
    // rung: nhiễu mượt (tổng sin lệch pha) thay vì giật ngẫu nhiên từng khung + cú giật có hướng tắt dần
    const sh = this.shake > 0.2 ? this.shake : 0; this.shake *= Math.pow(0.0008, dt); const kd = Math.pow(0.0004, dt); this.kx *= kd; this.ky *= kd;
    const shx = (sh ? sh * (Math.sin(T * 53.1) * 0.6 + Math.sin(T * 91.7 + 1.3) * 0.4) * 0.8 : 0) + this.kx, shy = (sh ? sh * (Math.sin(T * 61.3 + 0.7) * 0.6 + Math.sin(T * 79.1 + 2.1) * 0.4) * 0.8 : 0) + this.ky;
    const z = c.z, gy = vh * this.gyF(vw, vh), cx = vw * (this.cf || 0.5), hx = this.hand ? c.hx || 0 : 0, hy = this.hand ? c.hy || 0 : 0;
    const WX = (x) => (x - c.x) * z + cx + shx + hx, WY = (y) => gy + (y - c.y) * z + shy + hy;
    this.view = { z, gy: gy + hy, cx: cx + hx, x: c.x, y: c.y };
    // trời + 6 lớp nền thị sai + vật thể động (cờ, đèn, sương trôi)
    const gl = WY(0); this._gl = gl;
    this.drawBg(ctx, vw, vh, gy, z, shy, dt);
    // sương mù chân trời (gradient dựng một lần theo đơn vị, co giãn bằng phép biến đổi → không tạo gradient mỗi khung khi zoom đổi liên tục)
    if (!this.fogG || this.fogK !== m.id) { const fg = ctx.createLinearGradient(0, 0, 0, 140); fg.addColorStop(0, rgba(m.fog, 0)); fg.addColorStop(1, rgba(m.fog, 0.3)); this.fogG = fg; this.fogK = m.id; }
    ctx.save(); ctx.translate(0, gl - 140 * z); ctx.scale(1, z); ctx.fillStyle = this.fogG; ctx.fillRect(0, 0, vw, 140); ctx.restore();
    // mặt đất
    this.drawGround(ctx, b, vw, vh, WX, WY, z, gl);
    // dải sương trôi sát đất (lớp sau nhân vật)
    if (this.quality) this.drawMist(ctx, vw, gl, z, 0);
    // bệ
    this._gy = gl; for (const [px, py, pw] of b.plats) this.drawPlat(ctx, WX(px - pw / 2), WY(py), pw * z, z);
    // vạch cảnh báo
    for (const mk of b.marks) this.drawMark(ctx, mk, WX, WY, z);
    // tường đất
    for (const w of b.walls) this.drawWall(ctx, w, WX, WY, z);
    if (opt && opt.under) opt.under(ctx, WX, WY, z);
    // bóng đổ: quầng mềm + bóng tiếp đất đậm sát chân + (ban ngày) bóng dài ngả theo hướng nắng. Ảnh vẽ sẵn, mỗi người 2–3 drawImage
    if (!this.shSpr) { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(64, 16, 2, 64, 16, 64); g.addColorStop(0, 'rgba(6,2,12,0.62)'); g.addColorStop(0.35, 'rgba(6,2,12,0.42)'); g.addColorStop(1, 'rgba(6,2,12,0)'); x.setTransform(1, 0, 0, 0.25, 0, 12); x.fillStyle = g; x.fillRect(0, -48, 128, 128); this.shSpr = c;
      this.shL = [1, -1].map((dr) => { const c2 = document.createElement('canvas'); c2.width = 128; c2.height = 16; const x2 = c2.getContext('2d'), g2 = x2.createLinearGradient(dr > 0 ? 0 : 128, 0, dr > 0 ? 128 : 0, 0); g2.addColorStop(0, 'rgba(6,2,12,0.55)'); g2.addColorStop(0.5, 'rgba(6,2,12,0.22)'); g2.addColorStop(1, 'rgba(6,2,12,0)'); x2.fillStyle = g2; x2.beginPath(); x2.ellipse(64, 8, 63, 7, 0, 0, TAU); x2.fill(); return c2; }); }
    const ld = LDIR[this.mapId] || 0, gY = WY(0);
    for (const f of b.f) { if (f.dead && f.deadT > 2.5 && !f.main) continue; const vv = this.vis.get(f.id), rg = vv && vv.rag, hgt = Math.max(0, -(f.ry != null ? f.ry : f.y)), s = Math.max(0.3, 1 - hgt / 500), big = f.beast === 'golem' ? 1.4 : 1, flat = f.st === 'down' || f.dead ? 1.5 : 1;
      const fx0 = WX(rg ? rg.P[0] : f.rx != null ? f.rx : f.x), w = 46 * f.sc * z * s * big * flat, h = 11 * z * s;
      ctx.globalAlpha = Math.min(1, 0.5 + s * 0.5) * 0.85; ctx.drawImage(this.shSpr, fx0 - w, gY + 2 - h, w * 2, h * 2);
      if (s > 0.55) { const cw = w * 0.5, ch = h * 0.5; ctx.globalAlpha = (s - 0.55) * 1.6; ctx.drawImage(this.shSpr, fx0 - cw, gY + 1 - ch, cw * 2, ch * 2); }
      if (ld) { const L = 120 * f.sc * z * Math.abs(ld) * big * (flat > 1 ? 0.6 : 1) * s, th = 10 * z * s, img = this.shL[ld > 0 ? 0 : 1]; ctx.globalAlpha = 0.5 * Math.abs(ld) * s * s; ctx.drawImage(img, ld > 0 ? fx0 - 8 * z : fx0 + 8 * z - L, gY + 1 - th * 0.5, L, th); } }
    ctx.globalAlpha = 1;
    // hiệu ứng nền (vòng phép dưới chân, vết nứt…)
    this.drawFx(ctx, b, WX, WY, z, dt, 0);
    // đấu sĩ
    const order = b.f.slice().sort((a, c2) => (a.main ? 1 : 0) - (c2.main ? 1 : 0));
    for (const f of b.f) { const vv = this.vis.get(f.id); if (vv && vv.wdrop && !(f.deadT > 2.5 && !f.main)) { this.stepDrop(vv.wdrop, dt, b.W); this.drawDrop(ctx, f, vv.wdrop, WX, WY, z); } }
    // hệ số sáng cho khung này theo tải sáng khung trước (bản đồ sáng: ngưỡng thấp hơn)
    lightCap(ctx); { const B = 34 - 16 * (this.bright || 0), tg = Math.max(0.42, Math.min(1, B / Math.max(1, this.lload || 0))); LK += (tg - LK) * (tg < LK ? Math.min(1, dt * 20) : Math.min(1, dt * 4)); if (!(LK > 0)) LK = 1; this.lk = LK; }
    LOAD = 0; LT = 1;
    this._b = b; if (this._tags) this._tags.length = 0; for (const f of order) this.drawFighter(ctx, f, WX, WY, z, dt, opt);
    if (this._tags && this._tags.length) this.drawTags(ctx, vw, vh, z);
    // dấu mục tiêu đang khoá
    if (opt && opt.lt && !opt.lt.dead) { const f = opt.lt, x = WX(f.rx != null ? f.rx : f.x), yb = WY(f.ry != null ? f.ry : f.y), top = yb - ((f.hh || 150) * f.sc + 18) * z - Math.abs(Math.sin(T * 3)) * 3 * z, k = Math.min(1.2, Math.max(0.7, z));
      ctx.save(); ctx.strokeStyle = 'rgba(224,138,110,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, yb + 2, 34 * f.sc * z, 7 * z, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(224,138,110,0.85)'; ctx.strokeStyle = 'rgba(20,10,8,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, top + 8 * k); ctx.lineTo(x - 6 * k, top); ctx.lineTo(x + 6 * k, top); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    // đạn/chiêu
    for (const p of b.p) this.drawProj(ctx, p, WX, WY, z, T);
    this.drawFx(ctx, b, WX, WY, z, dt, 1);
    this.drawParts(ctx, WX, WY, z, dt);
    LT = 0; if (dt > 0) this.lload = LOAD;
    this.drawAmbient(ctx, vw, vh, dt, gy, z);
    if (this.fore && this.quality) { const F = this.fore, k = 1.35, h = Math.min((vh - gy) * 0.85, 220 * z * 0.5), w = h * 1800 / 220, base = vh + 6; let ox = (-(c.x * z * k + shx * 1.4) % w + w) % w - w; ctx.globalAlpha = 0.92; for (let x = ox; x < vw; x += w) ctx.drawImage(F, x, base - h, w + 1, h); ctx.globalAlpha = 1; }
    this.drawNums(ctx, WX, WY, z, dt, opt);
    if (opt && opt.over) opt.over(ctx, WX, WY, z);
    if (this.flash > 0) { ctx.fillStyle = ra(this.flashC, Math.min(0.5 - 0.22 * (this.bright || 0), this.flash * 3.5) * (0.5 + LK * 0.5)); ctx.fillRect(0, 0, vw, vh); this.flash -= dt; }
    // viền tối nhẹ
    if (this.quality) { // ảnh viền tối vẽ sẵn ở độ phân giải thấp rồi phóng to: rẻ hơn tô gradient toàn màn hình mỗi khung
      const k = vw / vh; if (!this.vig || this.vigK !== k) { const h = 90, w = Math.round(h * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createRadialGradient(w / 2, h * 0.55, h * 0.45, w / 2, h * 0.55, h * 1.05); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,6,24,0.38)'); x.fillStyle = g; x.fillRect(0, 0, w, h); this.vig = c; this.vigK = k; }
      ctx.drawImage(this.vig, 0, 0, vw, vh); }
  }
  // phông nền: lớp vẽ sẵn trượt theo thị sai; sau mỗi lớp vẽ vật thể động thuộc lớp đó (rẻ: vài path/drawImage)
  drawBg(ctx, vw, vh, gy, z, shy, dt) {
    const c = this.cam, m = this.map || MAP.temple, T = this.time, q = this.quality, Ls = this.layers, lamps = this._lamps || (this._lamps = []); lamps.length = 0;
    if (!Ls) { ctx.fillStyle = m.sky[0]; ctx.fillRect(0, 0, vw, vh); return; }
    if (!this.propsL || this.propsK !== this.bgProps) { this.propsK = this.bgProps; this.propsL = Ls.map((_, i) => this.bgProps.filter((p) => p.L === i)); this.mistL = Ls.map((_, i) => this.bgMists.filter((p) => p.L === i)); }
    const zr = z / ZN; for (let i = 0; i < Ls.length; i++) { const L = Ls[i], s = Math.max(0.3, (1 + (zr - 1) * L.zk) * (1 + (ZN - 1) * L.zk * 0.3)), w = TW * s, h = (LH - L.y0) * s, base = gy - c.y * z * L.yk + shy * 0.5, top = base - h;
      const ox = ((vw / 2 - w / 2 - c.x * z * L.par) % w + w) % w - w;
      if (i === 0 && top > 0) { ctx.fillStyle = this.skyTop; ctx.fillRect(0, 0, vw, top + 1); }
      for (let x = ox; x < vw; x += w) blitLayer(ctx, L, x, top, w + 1, h);
      if (i === 0 && this._gl > base + 1) { ctx.fillStyle = this.gapG || (this.gapG = rgba(lerpC(hexOf(m.fog), hexOf(m.ground), 0.55), 1)); ctx.fillRect(0, base - 1, vw, this._gl - base + 2); }
      if (i === 0) { if (this.bolt > 0) { this.bolt -= dt; ctx.fillStyle = ra('#e6ebff', this.bolt * 3); ctx.fillRect(0, 0, vw, vh); } if (m.hz === 'storm' && Math.random() < dt * 0.25) this.bolt = 0.12; }
      if (q) for (const M of this.mistL[i]) { const S = fogS(this.V.mist), hh = M.h * s * 1.6, my = base - (LH - M.y) * s - hh / 2; ctx.globalAlpha = M.a * 0.85;
        for (let k = 0; k < 2; k++) { const ww = vw * (0.8 + k * 0.2), span = vw + ww, xx = ((T * M.sp * (1 + k * 0.35) - c.x * z * L.par + k * 431) % span + span) % span - ww; ctx.drawImage(S, xx, my + k * hh * 0.12, ww, hh); } ctx.globalAlpha = 1; }
      const PL = this.propsL[i]; if (PL.length) for (let x = ox; x < vw; x += w) for (const p of PL) { const sx = x + p.x * s; if (sx < -140 || sx > vw + 140) continue; this.drawProp(ctx, p, sx, base - (LH - p.y) * s, s, T, q, i, lamps); } }
  }
  drawProp(ctx, p, sx, sy, s, T, q, li, lamps) {
    const ph = p.ph != null ? p.ph : (p.ph = (p.x * 0.37) % 6.28);
    switch (p.k) {
      case 'lamp': { if (!q && !p.blink) break; const f = p.blink ? 0.15 + 0.85 * Math.pow(Math.max(0, Math.sin(T * 2.2 + ph)), 6) : p.slow ? 0.82 + 0.18 * Math.sin(T * 1.3 + ph) : 0.8 + 0.11 * Math.sin(T * 9.1 + ph) + 0.09 * Math.sin(T * 23.7 + ph * 2), r = p.r * s * (0.95 + f * 0.08);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, p.a * f); ctx.drawImage(glowS(p.c), sx - r, sy - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        if (li >= 2 && lamps.length < 140) lamps.push(sx, sy, r, p.c, p.a * f); break; }
      case 'fire': { if (!q) break; const w = p.w * s, h = p.h * s, wb = Math.sin(T * 11 + ph) * w * 0.25, hk = 0.85 + 0.15 * Math.sin(T * 17 + ph * 3); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) { const kw = k ? 0.5 : 1; ctx.fillStyle = k ? '#ffe8a0' : p.c; ctx.globalAlpha = k ? 0.9 : 0.75; ctx.beginPath(); ctx.moveTo(sx - w / 2 * kw, sy); ctx.quadraticCurveTo(sx - w * 0.45 * kw + wb, sy - h * 0.5 * kw, sx + wb * 1.4, sy - h * hk * (k ? 0.6 : 1)); ctx.quadraticCurveTo(sx + w * 0.45 * kw + wb, sy - h * 0.45 * kw, sx + w / 2 * kw, sy); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; break; }
      case 'ban': { const w = p.w * s, h = p.h * s, n = q ? 5 : 3, A = h * 0.13, pts = this._bp || (this._bp = []); pts.length = 0;
        for (let k = 0; k <= n; k++) { const v = k / n, o = (Math.sin(T * 1.7 + ph + v * 2.4) + 0.4 * Math.sin(T * 3.1 + ph * 2 + v * 4)) * v * A; pts.push(o); }
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(sx, sy); for (let k = 1; k <= n; k++) ctx.lineTo(sx + pts[k], sy + h * k / n); ctx.lineTo(sx + w * 0.5 + pts[n] * 0.9, sy + h * 0.9); ctx.lineTo(sx + w + pts[n], sy + h); for (let k = n - 1; k >= 0; k--) ctx.lineTo(sx + w + pts[k] * 1.05, sy + h * k / n); ctx.closePath(); ctx.fill();
        if (p.c2) { ctx.fillStyle = p.c2; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(sx + w * 0.62, sy); for (let k = 1; k <= n; k++) ctx.lineTo(sx + w * 0.62 + pts[k] * 1.02 + Math.sin(T * 2 + ph + k) * w * 0.05, sy + h * k / n); for (let k = n; k >= 0; k--) ctx.lineTo(sx + w + pts[k] * 1.05, sy + h * k / n); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx, sy, w, Math.max(1, 3 * s)); } break; }
      case 'flag': { const w = p.w * s, h = p.h * s, n = q ? 6 : 3; ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let k = 1; k <= n; k++) { const u = k / n; ctx.lineTo(sx + w * u, sy + Math.sin(T * 3.2 + ph - u * 3.4) * u * h * 0.28 + u * h * 0.08); }
        for (let k = n; k >= 0; k--) { const u = k / n, yy = sy + h * (1 - u * 0.25) + Math.sin(T * 3.2 + ph - u * 3.4) * u * h * 0.28; ctx.lineTo(sx + w * u - (k === n ? w * 0.12 : 0), yy - (k === n ? h * 0.3 : 0)); }
        ctx.closePath(); ctx.fill(); ctx.fillStyle = p.c2; ctx.fillRect(sx, sy, Math.max(2, 4 * s), h); break; }
      case 'pf': { if (!q) break; const n = p.n, x1 = sx + (p.x1 - p.x) * s, y1 = sy + (p.y1 - p.y) * s, my = Math.max(sy, y1) + p.sag * 2 * s, fw = (x1 - sx) / n * 0.7, fh = 12 * s;
        for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), cc = u * u, px = a * sx + b * (sx + x1) / 2 + cc * x1, py = a * sy + b * my + cc * y1, sw = Math.sin(T * 3 + ph + k * 0.9) * fh * 0.35;
          ctx.fillStyle = p.cols[k % p.cols.length]; ctx.beginPath(); ctx.moveTo(px - fw / 2, py); ctx.lineTo(px + fw / 2, py); ctx.lineTo(px + fw / 2 + sw, py + fh); ctx.lineTo(px - fw / 2 + sw, py + fh); ctx.closePath(); ctx.fill(); } break; }
      case 'neon': { if (!q) break; const on = Math.sin(T * 0.9 + ph) > -0.85 || ((T * 14 + ph) % 1) > 0.5; if (!on) { ctx.fillStyle = 'rgba(8,6,20,0.55)'; ctx.fillRect(sx - p.w * s / 2, sy - p.h * s / 2, p.w * s, p.h * s); break; }
        const r = p.h * s; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 + 0.06 * Math.sin(T * 7 + ph); ctx.drawImage(glowS(p.c), sx - r, sy - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; break; }
    }
  }
  drawGround(ctx, b, vw, vh, WX, WY, z, gy) {
    const m = this.map, id = this.mapId, V = this.V || VIS.temple, q = this.quality;
    if (!this.gG || this.gK !== id + Math.round(gy) + vh) { const gg = ctx.createLinearGradient(0, gy, 0, vh); gg.addColorStop(0, shade(m.ground, 0.06)); gg.addColorStop(0.3, m.ground); gg.addColorStop(1, shade(m.ground, -0.5)); this.gG = gg; this.gK = id + Math.round(gy) + vh;
      // mặt đất phối cảnh: gần máy quay tối dần + phản ánh màu trời ở mép xa (ướt thì bóng hơn)
      const sg = ctx.createLinearGradient(0, gy, 0, vh); sg.addColorStop(0, rgba(m.fog, 0.22 + (V.wet || 0) * 0.12)); sg.addColorStop(0.35, rgba(m.fog, 0.04)); sg.addColorStop(0.6, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(4,2,8,0.42)'); this.gS = sg; }
    ctx.fillStyle = this.gG; ctx.fillRect(0, gy, vw, vh - gy);
    // vân mặt đất vẽ sẵn, bám theo thế giới, chia dải ngang: dải càng gần máy quay càng giãn rộng & trượt nhanh hơn (phối cảnh thật, thị sai mặt sàn)
    if (this.gtile) { const T = this.gtile, cx = this.view ? this.view.cx : vw / 2, x0w = WX(0), K = q ? 6 : 4, bandH = vh - gy + 2, srcH = T.height * 0.62, spx = T.width / GTW;
      for (let j = 0; j < K; j++) { const u0 = j / K, u1 = (j + 1) / K, e0 = u0 * u0 * 0.35 + u0 * 0.65, e1 = u1 * u1 * 0.35 + u1 * 0.65, kx = 0.78 + (u0 + u1) * 0.45, w = GTW * z * kx, ox0 = cx + (x0w - cx) * kx, dy = gy + bandH * u0, dh = bandH * (u1 - u0) + 0.6, sy = srcH * e0, sh2 = Math.max(1, srcH * (e1 - e0));
        let ox = ((ox0 % w) + w) % w - w; for (let x = ox; x < vw; x += w) ctx.drawImage(T, 0, sy, GTW * spx, sh2, x, dy, w + 0.5, dh); } }
    ctx.fillStyle = this.gS; ctx.fillRect(0, gy, vw, vh - gy);
    // mặt đất ướt: ánh đèn nền phản chiếu thành vệt dọc
    const wet = V.wet, Lp = this._lamps; if (wet && q && Lp && Lp.length) { ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < Lp.length; k += 5) { const sx = Lp[k], sy = Lp[k + 1], r = Lp[k + 2], hh = Math.min(vh - gy, (gy - sy) * 0.5 + r * 1.5); if (hh <= 0) continue; ctx.globalAlpha = Math.min(1, Lp[k + 4] * wet * 0.6); ctx.drawImage(glowS(Lp[k + 3]), sx - r * 0.35, gy, r * 0.7, hh); } ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    // mép xa của sàn: dải tối mảnh (chỗ sàn gặp nền) + vệt sáng rất nhẹ – không còn dải màu đặc + đường trắng
    ctx.fillStyle = rgba(V.top, 0.32); ctx.fillRect(0, gy - 1, vw, Math.max(2, 3 * z)); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, gy + 2 * z, vw, Math.max(1, 1.5 * z));
    ctx.fillStyle = rgba(V.rim, 0.08); ctx.fillRect(0, gy - 1, vw, 1);
    const step = 120 * z, x0 = ((WX(0) % step) + step) % step - step;
    if (id === 'volcano') { ctx.globalCompositeOperation = 'lighter'; const pulse = 0.32 + Math.sin(this.time * 2) * 0.12; ctx.strokeStyle = ra('#ff6e28', pulse); ctx.lineWidth = 2 * z; ctx.beginPath(); for (let x = x0; x < vw; x += step) { ctx.moveTo(x + 10 * z, gy + 8 * z); ctx.lineTo(x + 34 * z, gy + 20 * z); ctx.lineTo(x + 28 * z, gy + 44 * z); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    if (id === 'void') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = ra('#a078ff', 0.1 + Math.sin(this.time * 1.5) * 0.04); for (let x = x0; x < vw; x += step) ctx.fillRect(x, gy + 4 * z, 30 * z, 1.5); ctx.globalCompositeOperation = 'source-over'; }
    // mép bản đồ
    const L = WX(-b.W), Rr = WX(b.W); ctx.fillStyle = 'rgba(10,6,24,0.55)'; if (L > 0) ctx.fillRect(0, 0, L, vh); if (Rr < vw) ctx.fillRect(Rr, 0, vw - Rr, vh);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); if (L > 0) { ctx.moveTo(L, 0); ctx.lineTo(L, vh); } if (Rr < vw) { ctx.moveTo(Rr, 0); ctx.lineTo(Rr, vh); } ctx.stroke();
  }
  // sương mỏng trôi ngang sát đất: 3 dải ảnh vẽ sẵn, thị sai theo camera
  drawMist(ctx, vw, gy, z, front) {
    const V = this.V || VIS.temple, a = V.mistA, S = fogS(V.mist), T = this.time, c = this.cam;
    ctx.globalAlpha = a; for (let i = 0; i < 3; i++) { const w = vw * (0.55 + i * 0.12), h = (34 + i * 10) * z, sp = 0.5 + i * 0.15, span = vw + w; let x = ((T * (8 + i * 5) - c.x * z * sp + i * 377) % span + span) % span - w; ctx.drawImage(S, x, gy - h * 0.62, w, h); }
    ctx.globalAlpha = 1;
  }
  // bệ đứng: vật liệu thật theo bản đồ (gỗ có giàn chống xuống đất, đá có trụ, pha lê/đá trôi lơ lửng, sắt treo xích), không viền đen
  drawPlat(ctx, x, y, w, z) {
    const id = this.mapId, V = this.V || VIS.temple, col = V.plat, gy = this._gy || y + 200, h = 13 * z, rim = V.rim;
    const mat = id === 'void' || id === 'cavern' ? 'cry' : id === 'volcano' ? 'iron' : id === 'snow' || id === 'desert' || id === 'storm' || id === 'field' ? 'stone' : 'wood';
    const dk = lerpC(col, '#000000', 0.45), md = lerpC(col, '#000000', 0.2);
    if (mat === 'wood' || mat === 'stone') { // trụ/giàn chống (lùi sau, tối & mờ hơn)
      const pw = (mat === 'wood' ? 6 : 14) * z; ctx.fillStyle = rgba(dk, 0.92); for (const u of [0.14, 0.86]) { const px = x + w * u - pw / 2; ctx.fillRect(px, y + h, pw, gy - y - h); }
      if (mat === 'wood') { ctx.strokeStyle = rgba(dk, 0.85); ctx.lineWidth = 3.5 * z; ctx.beginPath(); ctx.moveTo(x + w * 0.14, y + h + 4 * z); ctx.lineTo(x + w * 0.38, Math.min(gy, y + h + 60 * z)); ctx.moveTo(x + w * 0.86, y + h + 4 * z); ctx.lineTo(x + w * 0.62, Math.min(gy, y + h + 60 * z)); ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (const u of [0.14, 0.86]) ctx.fillRect(x + w * u - pw / 2, y + h, pw * 0.35, gy - y - h); } }
    if (mat === 'iron') { ctx.strokeStyle = 'rgba(30,20,20,0.85)'; ctx.lineWidth = 2 * z; ctx.setLineDash([5 * z, 3 * z]); ctx.beginPath(); for (const u of [0.1, 0.9]) { ctx.moveTo(x + w * u, y); ctx.lineTo(x + w * u + (u - 0.5) * 30 * z, 0); } ctx.stroke(); ctx.setLineDash([]); }
    // bóng đổ mềm dưới bệ
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + 4 * z, y + h, w - 8 * z, 5 * z);
    if (mat === 'cry') { // khối đá/pha lê trôi: mặt trên phẳng, đáy lởm chởm thu nhọn
      const g = ctx.createLinearGradient(0, y, 0, y + 46 * z); g.addColorStop(0, shade(col, 0.1)); g.addColorStop(1, rgba(dk, 0.2)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w * 0.92, y + h * 1.4); ctx.lineTo(x + w * 0.7, y + h * 2.4); ctx.lineTo(x + w * 0.56, y + h * 3.6); ctx.lineTo(x + w * 0.42, y + h * 2.6); ctx.lineTo(x + w * 0.22, y + h * 2.1); ctx.lineTo(x + w * 0.06, y + h * 1.2); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(rim, 0.22); ctx.fillRect(x + 2, y, w - 4, Math.max(1.5, 2 * z)); ctx.globalCompositeOperation = 'source-over'; return; }
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, shade(col, 0.08)); g.addColorStop(0.5, col); g.addColorStop(1, md); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (mat === 'wood') { ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 1; k < 3; k++) { ctx.moveTo(x, y + h * k / 3); ctx.lineTo(x + w, y + h * k / 3 + (k - 1.5) * z); } for (let k = 1; k < 5; k++) { const xx = x + w * k / 5 + ((k * 37) % 11) * z; ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); } ctx.stroke(); }
    else if (mat === 'stone') { ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let k = 1; k < 4; k++) ctx.fillRect(x + w * k / 4 + ((k * 13) % 7) * z, y, 1.5 * z, h); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x, y + h * 0.5, w, 1); }
    else { ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 0; k < w; k += 8 * z) ctx.fillRect(x + k, y + 3 * z, 4 * z, h - 6 * z); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,90,30,0.18)'; ctx.fillRect(x, y + h - 2 * z, w, 2 * z); ctx.globalCompositeOperation = 'source-over'; }
    // mép trên hứng sáng + mép dưới tối (không viền)
    ctx.fillStyle = rgba(rim, 0.3); ctx.fillRect(x, y, w, Math.max(1, 1.5 * z)); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + h - Math.max(1, 2 * z), w, Math.max(1, 2 * z));
  }
  // vạch cảnh báo dưới đất: nền tối để đọc được trên mọi bản đồ (kể cả tuyết/sa mạc sáng), vành màu đậm + viền tối,
  // lõi lấp đầy dần theo thời gian còn lại, nhịp nhấp nháy nhanh dần; dấu riêng cho chiêu trùm (nhảy đập / vòng nổ / ngắm bắn)
  drawMark(ctx, mk, WX, WY, z) {
    if (mk._t0 == null || mk.t > mk._t0) mk._t0 = Math.max(0.05, mk.t);
    const a = Math.max(0, Math.min(1, 1 - mk.t / 1.2)), p = Math.max(0, Math.min(1, 1 - mk.t / mk._t0)), x = WX(mk.x), y = WY(0) + 2 * z, w = (mk.w || 80) * z, hw = w / 2, eh = Math.max(7, Math.min(22, hw * 0.16)) * Math.max(0.7, z);
    const c = mk.k === 'lava' ? '#ff7a3a' : mk.c || (mk.k === 'storm' || mk.k === 'bolt' ? '#f2e14e' : '#ff5a6a'), boss = mk.k === 'leap' || mk.k === 'nova' || mk.k === 'aim';
    const blink = 0.75 + 0.25 * Math.sin(this.time * (10 + p * 22));
    ctx.fillStyle = 'rgba(8,4,14,' + (0.22 + a * 0.18).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(x, y, hw + 5 * z, eh + 3 * z, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = ra(c, (0.14 + a * 0.16) * blink); ctx.beginPath(); ctx.ellipse(x, y, hw, eh, 0, 0, TAU); ctx.fill();
    if (p > 0.02) { ctx.fillStyle = ra(c, 0.22 + p * 0.3); ctx.beginPath(); ctx.ellipse(x, y, hw * p, eh * p, 0, 0, TAU); ctx.fill(); }
    ctx.lineWidth = (boss ? 5 : 4) * Math.max(0.7, z); ctx.strokeStyle = 'rgba(10,6,18,0.6)'; ctx.beginPath(); ctx.ellipse(x, y, hw, eh, 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = (boss ? 2.6 : 2) * Math.max(0.75, z); ctx.strokeStyle = ra(c, (0.65 + a * 0.35) * blink); ctx.setLineDash(boss ? [] : [6, 5]); ctx.lineDashOffset = -this.time * 30; ctx.stroke(); ctx.setLineDash([]);
    if (boss) { ctx.strokeStyle = ra('#ffffff', 0.5 + p * 0.45); ctx.lineWidth = Math.max(1.5, 2 * z); ctx.beginPath(); ctx.ellipse(x, y, hw * Math.max(0.04, 1 - p), eh * Math.max(0.04, 1 - p), 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(10,6,18,0.7)'; const tri = (tx, ty, dx2, dy2, sz) => { ctx.beginPath(); ctx.moveTo(tx + dx2 * sz, ty + dy2 * sz); ctx.lineTo(tx - dy2 * sz * 0.7, ty + dx2 * sz * 0.7); ctx.lineTo(tx + dy2 * sz * 0.7, ty - dx2 * sz * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); };
      ctx.strokeStyle = ra(c, 0.95); ctx.lineWidth = 1.5; const sz = 11 * Math.max(0.8, z), off = 10 * z * (1 - p);
      if (mk.k === 'leap') { tri(x - hw - 6 * z - off, y, 1, 0, sz); tri(x + hw + 6 * z + off, y, -1, 0, sz); tri(x, y - eh - 14 * z - off, 0, 1, sz); }
      else if (mk.k === 'nova') { for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + this.time * 0.8, ex = Math.cos(an), ey = Math.sin(an); ctx.strokeStyle = ra(c, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + ex * hw * 0.86, y + ey * eh * 0.86); ctx.lineTo(x + ex * (hw + 9 * z), y + ey * (eh + 9 * z * eh / hw)); ctx.stroke(); } }
      else { const H = Math.min(y, 340 * z); ctx.fillStyle = ra(c, 0.08 + p * 0.14); ctx.fillRect(x - hw * 0.5, y - H, hw, H); ctx.strokeStyle = ra(c, 0.6 + p * 0.4); ctx.lineWidth = Math.max(1, 1.6 * z); ctx.beginPath(); ctx.moveTo(x, y - H); ctx.lineTo(x, y); ctx.moveTo(x - hw - 8 * z, y); ctx.lineTo(x - hw * 0.4, y); ctx.moveTo(x + hw * 0.4, y); ctx.lineTo(x + hw + 8 * z, y); ctx.stroke(); } }
    if (mk.k === 'bolt' || mk.k === 'storm' || mk.k === 'meteor') { ctx.fillStyle = ra(c, 0.06 + a * 0.1); ctx.fillRect(x - hw, 0, w, y); }
  }
  drawWall(ctx, w, WX, WY, z) {
    const x = WX(w.x), y = WY(0), h = w.h * z * Math.min(1, (5 - w.t) * 6 + 0.1), ww = 40 * z;
    ctx.fillStyle = '#8a6a44'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - ww / 2, y); ctx.lineTo(x - ww / 2 + 4 * z, y - h); ctx.lineTo(x + ww / 2 - 4 * z, y - h - 6 * z); ctx.lineTo(x + ww / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 1; i < 5; i++) { ctx.moveTo(x - ww / 2 + 2, y - h * i / 5); ctx.lineTo(x + ww / 2 - 2, y - h * i / 5 + 4); } ctx.stroke();
    const dmg = 1 - w.hp / w.max; if (dmg > 0.3) { ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(x - 6 * z, y - h * 0.7); ctx.lineTo(x + 2 * z, y - h * 0.5); ctx.lineTo(x - 4 * z, y - h * 0.3); ctx.stroke(); }
  }
  drawFighter(ctx, f, WX, WY, z, dt, opt) {
    const v = visOf(this.vis, f); if (f.dead && f.deadT > 2.5 && !f.main) return;
    if (!f.beast) { stepPose(f, v, dt);
      const b = this._b;
      let thud = 0;
      if (ragWanted(f)) { if (!v.rag || v.rag.blend > 0) ragStart(f, v, b ? b.grav : 1); if (f.dead && !v.wdone) { v.wdone = 1; this.dropWeapon(f, v); } thud = ragStep(f, v, dt, b && b.W); }
      else if (v.rag) { v.rag.blend += dt / 0.3; ragStep(f, v, dt, b && b.W); if (v.rag.blend >= 1) v.rag = null; }
      // thân đổ xuống đất: bụi toả sát mặt đất theo lực va, cú nặng rung nhẹ máy quay
      if (thud && v.rag) this.bodyThud(v.rag.impX, thud, f);
      if (!f.dead) v.wdrop = v.wdone = null;
      if (f.ground && !f.dead) this.steps(f, v, dt); }
    v.flash -= dt; const fk = v.flash > 0 ? (v.flK || 0.5) * Math.min(1, (v.flash / (v.fl0 || 0.07)) * 1.6) : 0;
    // bóng mờ khi lướt né: vài dáng người nhạt màu lạnh để lại phía sau
    if (f.st === 'dodge' && this.quality && !f.beast && !f.dead) { v.ag = (v.ag || 0) - dt; if (v.ag <= 0) { v.ag = 0.06; this.fx.push({ t: 'after', x: f.rx != null ? f.rx : f.x, y: f.ry != null ? f.ry : f.y, f: f.id, face: f.face, life: 0.2, l0: 0.2, c: '#9fc4ff', a: 0.26 }); } } else v.ag = 0;
    // bạt đao: bóng mờ dọc đường lướt, xong nhát chém thì một đường sáng ngang sắc lẹm nối điểm rút kiếm → điểm dừng
    if (v.iai) { const I = v.iai; if (f.st !== 'atk' || !f.mv || f.mv.id !== 'iai' || f.dead) v.iai = null;
      else { I.ag -= dt; if (I.ag <= 0 && f.t < f.mv.a1) { I.ag = 0.03; this.fx.push({ t: 'after', x: f.x, y: f.y, f: f.id, face: f.face, life: 0.22, l0: 0.22, c: I.c2, a: 0.26 }); }
        if (f.t >= f.mv.a1) { const y0 = f.y - 96 * f.sc; this.fx.push({ t: 'iai', x0: I.x0 - f.face * 30, x1: f.x + f.face * 70 * f.sc, y: y0, d: f.face, life: 0.5, l0: 0.5, c: I.c, c2: I.c2 });
          for (let i = 0; i < (this.quality ? 8 : 4); i++) { const R = Math.random, a = (f.face > 0 ? 0 : Math.PI) + (R() - 0.5) * 0.7, v2 = 400 + R() * 600; this.sp('spark', f.x + f.face * 50, y0, Math.cos(a) * v2, Math.sin(a) * v2 * 0.5, 0.15 + R() * 0.15, I.c, 1, 600); }
          this.flash = Math.max(this.flash, 0.05); this.flashC = I.c2; this.kick(f.face * 6, 0); v.iai = null; } } }
    const x = WX(f.rx != null ? f.rx : f.x), y = WY(f.ry != null ? f.ry : f.y), s = f.sc * z * (f.fx.titan ? 1.12 : 1);
    // hào quang
    if (f.fx.aura || f.fx.gold || f.fx.titan || f.fx.rage) this.drawAura(ctx, f, x, y, s);
    // vệt chém
    if (v.trail.length > 2 && !f.beast) this.drawTrail(ctx, v, WX, WY, f);
    // quay người: lật dần qua ~0.13 s thay vì lật tức thì
    if (v.face == null) v.face = f.face;
    if (v.face !== f.face) { v.face = f.face; v.turn = v.rag || f.dead ? 0 : TURN_T; }
    // quay người: người thật xoay quanh trục dọc (tay chân trước/sau tách theo chiều sâu), không lật như tờ giấy
    let fx = f.face, th = 0; if (v.turn > 0) { v.turn -= dt; const u = 1 - Math.max(0, v.turn) / TURN_T; th = Math.PI * (u * u * (3 - 2 * u)); fx = -f.face; }
    if (v.tw != null) th += Math.PI * 2 * v.tw;
    v.yaw = null; if (th) { const c = Math.cos(th), sn = Math.sin(th); if (c < 0) fx = -fx;
      if (f.beast) fx *= Math.max(0.3, Math.abs(c)); else v.yaw = [Math.abs(c), c >= 0 ? sn : -sn]; }
    ctx.save(); ctx.translate(x + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face, y - (v.hop || 0) * s); ctx.scale(s * fx, s);
    if (f.clone) ctx.globalAlpha = 0.72; if (f.inv > 0 && f.st === 'dodge') ctx.globalAlpha = 0.6;
    if (f.fx.slow) ctx.filter = 'none';
    let tip = null;
    if (f.beast) drawBeast(ctx, f, v, this.time, { flash: fk, light: this.light });
    else tip = drawHuman(ctx, f, v, this.time, { flash: fk, rim: this.map && this.map.fog, light: this.light, noWeapon: !!v.wdrop });
    ctx.restore(); ctx.globalAlpha = 1;
    if (!f.beast) this.footTrail(ctx, f, v, fx * s, s, z, dt, WX, WY);
    // lưu vệt chém đầu vũ khí (toạ độ thế giới)
    const atk = f.st === 'atk' && f.mv && !f.mv.dive && f.t > f.mv.a0 * 0.6 && f.t < f.mv.a1 + 0.06, cos = f.look && f.look.cos;
    if (tip && atk && f.w.kind !== 'gun' && !f.mv.leg) { const sx = fx * s, k = 1 / z, hy = -(v.hop || 0) * s * k, ox = ((v.lunge || 0) - (v.sv || 0) * 0.7) * f.sc * f.face;
      // kiểu vệt: 0 chém (dải mảnh bám đúng đường đầu lưỡi), 1 đâm (vệt thẳng), 2 vũ khí cùn (chỉ nhoè mờ)
      if (v.trMv !== f.mv) { v.trMv = f.mv; v.trail.length = 0; const K = hitKind(f.w) || {}; v.trM = f.mv.pose === 'thrust' ? 1 : K.blunt ? 2 : 0; v.trL = (K.heavy ? 0.14 : 0.11) * (cos ? cos.len || 1 : 1); }
      v.trail.push([f.x + (tip[0] * sx) * k + ox, f.y + hy + tip[1] * s * k, f.x + (tip[2] * sx) * k + ox, f.y + hy + tip[3] * s * k, v.trL || 0.11]); if (v.trail.length > (cos ? 18 : 14)) v.trail.shift(); }
    // thông thạo vũ khí (chỉ người chơi): lưỡi toả sáng (ảnh vẽ sẵn) + hạt sáng quanh vũ khí
    if (cos && tip && !f.dead && f.w.kind !== 'gun' && (cos.glow || cos.aura)) this.cosBlade(ctx, f, v, cos, tip, x + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face, y - (v.hop || 0) * s, fx * s, s, z, dt);
    for (const t of v.trail) t[4] -= dt; while (v.trail.length && v.trail[0][4] <= 0) v.trail.shift();
    // trạng thái
    if (f.fx.shield) { ctx.strokeStyle = ra('#7affc8', 0.5 + Math.sin(this.time * 8) * 0.2); ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(122,255,200,0.08)'; ctx.beginPath(); ctx.ellipse(x, y - f.hh * 0.55 * s, 46 * s, f.hh * 0.62 * s, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (f.fx.burn && Math.random() < dt * 30) { const dk = f.fx.burnDps > 20; this.sp(dk ? 'wisp' : 'ember', f.x + (Math.random() - 0.5) * 30, f.y - Math.random() * f.hh * f.sc, (Math.random() - 0.5) * 30, -120, 0.5, dk ? '#2a1a40' : Math.random() < 0.5 ? '#ff7a3a' : '#ffb04a', dk ? 8 : 1.6 + Math.random() * 1.4, dk ? 0 : -60); }
    if (f.fx.heal && Math.random() < dt * 14) this.sp('plus', f.x + (Math.random() - 0.5) * 40, f.y - Math.random() * 120, 0, -70, 0.7, '#7cf29a', 4, 0);
    if (f.fx.root) { ctx.strokeStyle = '#8a5ad8'; ctx.lineWidth = 3 * z; ctx.beginPath(); ctx.ellipse(x, y - 8 * z, 24 * z, 7 * z, 0, 0, TAU); ctx.stroke(); }
    if (f.fx.slow) { ctx.fillStyle = 'rgba(160,220,255,0.25)'; ctx.beginPath(); ctx.ellipse(x, y - f.hh * 0.5 * s, 26 * s, f.hh * 0.55 * s, 0, 0, TAU); ctx.fill(); }
    if (f.fx.sub) { ctx.font = 'bold ' + (16 * z | 0) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('🪵', x, y - (f.hh + 24) * s); }
    // thanh máu nhỏ trên đầu (quái, đồng đội, máy phụ)
    if (opt && opt.bars && !f.dead && (f.beast || !f.main || opt.bars === 'all') && f.hp < f.maxHp) { const bw = 50 * z, bx = x - bw / 2, by = y - (f.hh * f.sc + 18) * z; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6); ctx.fillStyle = f.team === 0 ? '#7cf29a' : '#ff5a6a'; ctx.fillRect(bx, by, bw * f.hp / f.maxHp, 4); }
    if (opt && opt.names && f.lvTag && !f.dead) (this._tags || (this._tags = [])).push(f, x, y - (f.hh * f.sc + 26) * z);
  }
  // bảng tên quái (phiêu lưu): xếp chồng theo chiều dọc khi đứng sát nhau, giữ trong mép màn hình (màn dọc)
  drawTags(ctx, vw, vh, z) {
    const L = this._tags, n = L.length / 3, fs = Math.max(10, 12 * z | 0), h = fs + 4, B = this._tagB || (this._tagB = []); B.length = 0;
    ctx.font = '600 ' + fs + 'px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    const idx = this._tagI || (this._tagI = []); idx.length = 0; for (let i = 0; i < n; i++) idx.push(i); idx.sort((a, c) => L[c * 3 + 2] - L[a * 3 + 2] || L[a * 3 + 1] - L[c * 3 + 1]);
    // trùm/tinh anh đặt trước để giữ đúng chỗ
    idx.sort((a, c) => (L[c * 3].boss ? 1 : 0) - (L[a * 3].boss ? 1 : 0));
    for (const i of idx) { const f = L[i * 3], x0 = L[i * 3 + 1], tw = ctx.measureText(f.lvTag).width + 6; let y = L[i * 3 + 2];
      const x = Math.max(tw / 2 + 4, Math.min(vw - tw / 2 - 4, x0)); y = Math.max(h + 2, Math.min(vh - 4, y));
      for (let it = 0; it < 8; it++) { let hit = false; for (let k = 0; k < B.length; k += 4) if (Math.abs(B[k] - x) < (B[k + 2] + tw) / 2 && Math.abs(B[k + 1] - y) < h) { y = B[k + 1] - h; hit = true; } if (!hit) break; }
      if (y < h + 2) y = h + 2; B.push(x, y, tw, 0);
      ctx.fillStyle = f.boss ? '#ffd34e' : '#fff'; ctx.strokeText(f.lvTag, x, y); ctx.fillText(f.lvTag, x, y); } }
  drawAura(ctx, f, x, y, s) {
    if (this.skAura(ctx, f, x, y, s)) return;
    const T = this.time, gold = f.fx.gold, titan = f.fx.titan, c = gold ? '#ffd34e' : titan ? '#b48aff' : '#ff4a5a';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (titan) { ctx.fillStyle = 'rgba(180,138,255,0.16)'; ctx.beginPath(); ctx.ellipse(x, y - 110 * s, 80 * s, 130 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(200,170,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + f.face * 10 * s, y - 210 * s, 22 * s, 0, TAU); ctx.moveTo(x - 60 * s, y - 170 * s); ctx.lineTo(x + 60 * s, y - 170 * s); ctx.stroke(); }
    const n = 9; ctx.fillStyle = ra(c, gold ? 0.32 : 0.24);
    ctx.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n, ang = Math.PI * (0.15 + u * 0.7), fl = 1 + Math.sin(T * 14 + i * 2.3) * 0.18; const r = (gold ? 74 : 62) * s * fl; const px = x + Math.cos(ang + Math.PI) * 44 * s * (u < 0.5 ? 1 : -1) * Math.abs(Math.cos(ang)) * 1.6, py = y - 70 * s - Math.sin(ang) * r; if (i === 0) ctx.moveTo(x - 40 * s, y); ctx.lineTo(px + (u - 0.5) * 30 * s, py - (i % 2) * 22 * s); } ctx.lineTo(x + 40 * s, y); ctx.closePath(); ctx.fill();
    if (Math.random() < 0.5) this.sp('ember', f.x + (Math.random() - 0.5) * 50, f.y - Math.random() * 120, 0, -260, 0.35, c, 1.6, 0);
    ctx.restore();
  }
  drawTrail(ctx, v, WX, WY, f) {
    // vệt vũ khí bám sát đường đi thật của đầu lưỡi (nội suy Catmull-Rom qua các mẫu từng khung), sống rất ngắn, mảnh
    const t = v.trail, n = t.length, W = f.w, d = W.draw || {}; if (n < 2) return;
    const heavy = W.g === 'heavy' || W.wt >= 0.85, el = W.el ? EL_ID[W.el] : null, mode = v.trM || 0, L0 = v.trL || 0.11;
    // màu vệt thông thạo (người chơi): c1 lõi sáng ở đầu vệt → c2 ở đuôi; trạng thái nộ/kim thân vẫn được ưu tiên
    const cos = !f.fx.gold && !f.fx.rage && f.look && f.look.cos, CP = cos ? cosPal(cos.c1, cos.c2) : null;
    const c = cos ? cos.c2 : d.t === 'saber' ? d.c : f.fx.gold ? '#ffd34e' : f.fx.rage ? '#ff6a5a' : el ? EL_C[el] : d.glow || (heavy ? '#d8d0c4' : '#dde6f4'), edgeC = cos ? cos.c1 : '#ffffff';
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (mode === 1) { // đâm: một vệt thẳng thon dần từ điểm bắt đầu tới mũi, không vẽ cung
      const a = t[0], l = t[n - 1], k = Math.max(0, l[4] / L0), x0 = WX(a[0]), y0 = WY(a[1]), x1 = WX(l[0]), y1 = WY(l[1]), dx = x1 - x0, dy = y1 - y0, ln = Math.hypot(dx, dy);
      if (ln > 6 && k > 0.02) { const nx = -dy / ln, ny = dx / ln, wd = (heavy ? 3.2 : 2.2) * Math.max(0.7, this.cam.z);
        ctx.fillStyle = ra(c, 0.34 * k); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 + nx * wd, y1 + ny * wd); ctx.lineTo(x1 + dx / ln * 3, y1 + dy / ln * 3); ctx.lineTo(x1 - nx * wd, y1 - ny * wd); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = ra(edgeC, 0.7 * k); ctx.lineWidth = cos ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(x0 + dx * (cos ? 0.2 : 0.45), y0 + dy * (cos ? 0.2 : 0.45)); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.restore(); return; }
    const O = this._tO || (this._tO = []), I = this._tI || (this._tI = []), A = this._tA || (this._tA = []); O.length = I.length = A.length = 0;
    const bw = mode === 2 ? 0.55 : heavy ? 0.42 : 0.3; // bề rộng dải = phần lưỡi gần mũi (mảnh), không phải cả thân kiếm
    const cr = (p0, p1, p2, p3, u) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); };
    const push = (ox, oy, ix, iy, al) => { O.push(WX(ox), WY(oy)); I.push(WX(ox + (ix - ox) * bw), WY(oy + (iy - oy) * bw)); A.push(al); };
    for (let i = 0; i < n - 1; i++) { const a = t[Math.max(0, i - 1)], b2 = t[i], c2 = t[i + 1], e = t[Math.min(n - 1, i + 2)];
      for (let s = 0; s < 3; s++) { const u = s / 3; push(cr(a[0], b2[0], c2[0], e[0], u), cr(a[1], b2[1], c2[1], e[1], u), cr(a[2], b2[2], c2[2], e[2], u), cr(a[3], b2[3], c2[3], e[3], u), b2[4] + (c2[4] - b2[4]) * u); } }
    const l = t[n - 1]; push(l[0], l[1], l[2], l[3], l[4]);
    const m = A.length, sm = (mode === 2 ? 0.07 : heavy ? 0.26 : 0.34) * (cos ? 1.5 : 1);
    for (let i = 1; i < m; i++) { const k = Math.max(0, A[i] / L0), u = i / (m - 1), al = sm * (cos ? u : u * u) * k; if (al < 0.012) continue;
      ctx.fillStyle = CP ? ra(CP[Math.min(7, (u * u * 8) | 0)], al) : ra(c, al); ctx.beginPath(); ctx.moveTo(O[i * 2 - 2], O[i * 2 - 1]); ctx.lineTo(O[i * 2], O[i * 2 + 1]); ctx.lineTo(I[i * 2], I[i * 2 + 1]); ctx.lineTo(I[i * 2 - 2], I[i * 2 - 1]); ctx.closePath(); ctx.fill(); }
    // mép lưỡi: một nét sáng mảnh chạy đúng theo đường mũi vũ khí (vũ khí cùn không có)
    if (mode !== 2) { ctx.strokeStyle = edgeC; const e0 = Math.max(1, m - (cos ? 20 : 14)); for (let i = e0; i < m; i++) { const u = (i - e0 + 1) / (m - e0), k = Math.max(0, A[i] / L0); ctx.globalAlpha = u * k * 0.9; ctx.lineWidth = (0.6 + u * 1.3) * (cos ? 1.25 : 1); ctx.beginPath(); ctx.moveTo(O[i * 2 - 2], O[i * 2 - 1]); ctx.lineTo(O[i * 2], O[i * 2 + 1]); ctx.stroke(); } }
    ctx.restore();
  }
  // lưỡi toả sáng (4★): một ảnh quầng thuôn vẽ sẵn kéo dọc thân vũ khí + chấm sáng ở mũi; hồn khí (5★): hạt sáng bay quanh vũ khí
  cosBlade(ctx, f, v, cos, tip, X0, Y0, sx, s, z, dt) {
    const tx = X0 + tip[0] * sx, ty = Y0 + tip[1] * s, bx = X0 + tip[2] * sx, by = Y0 + tip[3] * s, dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy); if (L < 4) return;
    const T = this.time, atk = f.st === 'atk' ? 1 : 0, R = Math.random;
    if (cos.glow) { const a = Math.atan2(dy, dx), th = Math.max(10, 20 * s), pul = 0.78 + 0.22 * Math.sin(T * 3.1 + f.x * 0.01);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(bx, by); ctx.rotate(a); ctx.globalAlpha = (0.42 + atk * 0.2) * pul; ctx.drawImage(bladeGlowS(cos.c2), -L * 0.12, -th / 2, L * 1.3, th);
      ctx.globalAlpha = 0.5 * pul; ctx.drawImage(bladeGlowS(cos.c1), L * 0.15, -th * 0.18, L * 0.9, th * 0.36); ctx.restore();
      const r = Math.max(6, 12 * s) * (0.85 + 0.15 * pul); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 * pul; ctx.drawImage(glowS(cos.c1), tx - r, ty - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    if (cos.aura && this.quality && R() < dt * (atk ? 26 : 12)) { const u = 0.25 + R() * 0.8, sx0 = bx + dx * u + (R() - 0.5) * 10 * s, sy0 = by + dy * u + (R() - 0.5) * 10 * s, sh = this.view;
      const wx = (sx0 - sh.cx) / sh.z + sh.x, wy = (sy0 - sh.gy) / sh.z + sh.y; this.sp('mote', wx, wy, (R() - 0.5) * 40, -30 - R() * 50, 0.5 + R() * 0.5, R() < 0.55 ? cos.c2 : cos.c1, 1.2 + R() * 1.1, -20); }
  }
  // vệt hạt theo hệ phía sau đạn chiêu
  trailEl(p, el, c) { const R = Math.random; if (R() > this._dt * 32) return; const rr = p.r || 12, x = p.x + (R() - 0.5) * rr, y = p.y + (R() - 0.5) * rr, vx = -(p.vx || 0) * 0.08, vy = -(p.vy || 0) * 0.08;
    switch (el) {
      case 'fire': this.sp('fire', x, y, vx, vy - 30, 0.28, 'F', Math.min(26, rr * 0.7), -40); break;
      case 'ice': this.sp('mote', x, y, vx, vy + 20, 0.45, '#dff6ff', 1.8, 60); break;
      case 'bolt': { const a = R() * TAU; this.sp('spark', x, y, Math.cos(a) * 420, Math.sin(a) * 420, 0.07, '#fffbe0', 1, 0); break; }
      case 'wind': this.sp('mote', x, y, vx * 3, vy, 0.3, '#f0fff8', 1.4, 0); break;
      case 'dark': this.sp('wisp', x, y, vx, vy - 20, 0.5, '#1a1028', Math.min(22, rr * 0.8), 0); break;
      case 'light': case 'ki': this.sp('mote', x, y, vx, vy - 20, 0.4, c, 1.8, 0); break;
      case 'venom': this.sp('drop', x, y, vx, vy, 0.4, '#7ae890', 2, 900); break;
      case 'blood': this.sp('mote', x, y, vx, vy - 30, 0.4, '#ff4a64', 1.8, 0); break;
      case 'water': this.sp('drop', x, y, vx, vy, 0.4, '#9ad8ff', 2, 900); break;
      case 'earth': { const q = this.sp('rock', x, y, vx, vy, 0.4, '#8a6a4a', 2, 1200); q.vr = 10; break; }
    } }
  drawProj(ctx, p, WX, WY, z, T) {
    if (p.sk) { ctx.save(); const done = this.skProj(ctx, p, WX, WY, z, T); ctx.restore(); if (done) return; }
    const x = WX(p.x), y = WY(p.y), c = p.c || '#fff', k = p.k; ctx.save();
    const disc = (r, col, a) => { ctx.fillStyle = ra(col, a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    const halo = (xx, yy, r, col, a) => { ctx.globalAlpha = a; ctx.drawImage(glowS(col), xx - r, yy - r, r * 2, r * 2); ctx.globalAlpha = 1; };
    switch (k) {
      case 'bullet': case 'pellet': { const L = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / L, uy = p.vy / L; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,180,90,0.3)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * 70 * z, y - uy * 70 * z); ctx.stroke();
        ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = k === 'pellet' ? 1.8 : 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * 20 * z, y - uy * 20 * z); ctx.stroke(); break; }
      case 'rail': { ctx.globalCompositeOperation = 'lighter'; const d = Math.sign(p.vx) || 1; ctx.strokeStyle = 'rgba(140,220,255,0.35)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - d * 220 * z, y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - d * 160 * z, y); ctx.stroke(); halo(x, y, 18 * z, '#8ad8ff', 0.8); break; }
      case 'flame': { ctx.globalCompositeOperation = 'lighter'; const age = 1 - p.life / (p.life0 || 0.4), r = (10 + age * 30) * z; halo(x, y, r * 1.5, age < 0.35 ? '#ffc060' : age < 0.7 ? '#ff6a2a' : '#a03018', 0.75 * (1 - age)); if (age < 0.4) halo(x, y, r * 0.6, '#fff2c0', 0.7 * (1 - age));
        if (age > 0.6 && Math.random() < this._dt * 6) this.sp('smoke', p.x, p.y, p.vx * 0.2, -40, 0.6, '#3a3036', 12, 0); break; }
      case 'grenade': case 'bomb': { ctx.fillStyle = k === 'bomb' ? '#2a2a34' : '#4f6a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9 * z, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(x - 3 * z, y - 3 * z, 3 * z, 0, TAU); ctx.fill(); if (k === 'bomb') { ctx.strokeStyle = '#d8b07a'; ctx.beginPath(); ctx.moveTo(x + 3 * z, y - 8 * z); ctx.quadraticCurveTo(x + 8 * z, y - 16 * z, x + 12 * z, y - 14 * z); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; halo(x + 12 * z, y - 14 * z, (8 + Math.random() * 5) * z, '#ffd34e', 0.9); } break; }
      case 'rocket': { const d = Math.sign(p.vx) || 1; ctx.translate(x, y); ctx.scale(d, 1); ctx.fillStyle = '#6a7a5a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(18 * z, 0); ctx.lineTo(8 * z, -6 * z); ctx.lineTo(-14 * z, -6 * z); ctx.lineTo(-14 * z, 6 * z); ctx.lineTo(8 * z, 6 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,170,60,0.85)'; ctx.beginPath(); ctx.moveTo(-14 * z, -5 * z); ctx.lineTo((-30 - Math.random() * 14) * z, 0); ctx.lineTo(-14 * z, 5 * z); ctx.fill(); ctx.globalAlpha = 0.7; ctx.drawImage(glowS('#ffa040'), -40 * z, -18 * z, 36 * z, 36 * z); ctx.globalAlpha = 1;
        if (Math.random() < 0.7) this.sp('smoke', p.x - d * 20, p.y, -d * 20, -20, 0.6, '#8a8090', 8, 0); break; }
      case 'frost': { ctx.globalCompositeOperation = 'lighter'; halo(x, y, 18 * z, '#9fe3ff', 0.6); ctx.fillStyle = '#f2fbff'; const a = Math.atan2(p.vy, p.vx); diamond(ctx, x, y, a, 12 * z, 3.6 * z); ctx.globalAlpha = 0.7; diamond(ctx, x, y, a + T * 9, 6 * z, 1.6 * z); ctx.globalAlpha = 1; if (Math.random() < this._dt * 25) this.sp('mote', p.x, p.y, -p.vx * 0.05, 20, 0.4, '#dff6ff', 1.6, 40); break; }
      case 'plasma': { ctx.globalCompositeOperation = 'lighter'; halo(x, y, 30 * z, '#b48aff', 0.6); disc(7 * z, '#d8c4ff', 0.7); disc(3.5 * z, '#ffffff', 1); ctx.strokeStyle = 'rgba(180,138,255,0.4)'; ctx.lineWidth = 6 * z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(p.vx) * 40 * z, y); ctx.stroke(); break; }
      case 'arrow': case 'kunai': { const a = Math.atan2(p.vy, p.vx); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-28 * z, 0); ctx.lineTo(-70 * z, 0); ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-28 * z, 0); ctx.lineTo(8 * z, 0); ctx.stroke(); ctx.strokeStyle = k === 'arrow' ? '#c8a070' : '#4a4560'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#dfe6f2'; ctx.beginPath(); ctx.moveTo(14 * z, 0); ctx.lineTo(4 * z, -4 * z); ctx.lineTo(4 * z, 4 * z); ctx.fill(); if (k === 'arrow') { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(-28 * z, 0); ctx.lineTo(-20 * z, -5 * z); ctx.lineTo(-16 * z, 0); ctx.lineTo(-20 * z, 5 * z); ctx.fill(); } break; }
      case 'star': case 'boomerang': { ctx.translate(x, y); ctx.rotate(T * 22); ctx.fillStyle = k === 'star' ? '#c9d0de' : '#c97a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); if (k === 'star') for (let i = 0; i < 8; i++) { const r = (i % 2 ? 4 : 12) * z, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } else { ctx.moveTo(-16 * z, -10 * z); ctx.quadraticCurveTo(0, 2 * z, 16 * z, -10 * z); ctx.lineTo(12 * z, -2 * z); ctx.quadraticCurveTo(0, 10 * z, -12 * z, -2 * z); } ctx.closePath(); ctx.fill(); ctx.stroke(); break; }
      case 'kiball': case 'disc': { ctx.globalCompositeOperation = 'lighter'; if (k === 'disc') { halo(x, y, p.r * 2 * z, c, 0.4); ctx.translate(x, y); ctx.scale(1, 0.4); ctx.strokeStyle = ra(c, 0.9); ctx.lineWidth = 5 * z; ctx.beginPath(); ctx.arc(0, 0, p.r * z, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); } else { halo(x, y, p.r * 2.6 * z, c, 0.75); disc(p.r * 0.7 * z, c, 0.7); disc(p.r * 0.4 * z, '#ffffff', 1); } break; }
      case 'fireball': case 'flamefist': { ctx.globalCompositeOperation = 'lighter'; const r = p.r * z, d = Math.sign(p.vx) || 1; halo(x - d * r * 0.4, y, r * 2.6, '#ff5a1a', 0.5);
        for (let i = 0; i < 4; i++) halo(x - d * i * r * 0.55, y + Math.sin(T * 30 + i * 1.7) * 3 * z, r * (1.5 - i * 0.22), i < 2 ? '#ffb04a' : '#ff5a2a', 0.55 - i * 0.08);
        disc(r * 0.42, '#fff6d8', 0.95);
        if (k === 'flamefist') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,200,120,0.9)'; ctx.strokeStyle = '#7a2a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x + d * r * 0.3, y, r * 0.45, r * 0.38, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
        if (Math.random() < this._dt * 30) this.sp('fire', p.x - d * p.r * 0.5, p.y + (Math.random() - 0.5) * p.r, -d * 40, -40, 0.3, 'F', p.r * 0.8, -40);
        if (Math.random() < this._dt * 14) this.sp('ember', p.x, p.y, -d * 60 + (Math.random() - 0.5) * 60, -60, 0.4, '#ff8a3a', 1.6, 0); break; }
      case 'orb': case 'raikiri': case 'kick': { ctx.globalCompositeOperation = 'lighter'; const r = p.r * z * (k === 'kick' ? 1.4 : 1);
        if (k === 'orb') { halo(x, y, r * 2.4, c, 0.6); disc(r * 0.85, c, 0.4); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, r * (0.4 + i * 0.25), T * 18 + i * 2, T * 18 + i * 2 + 2.4); ctx.stroke(); } disc(r * 0.3, '#fff', 1); }
        else if (k === 'raikiri') { halo(x, y, r * 2.4, c, 0.55); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(x, y); let px = x, py = y; for (let j = 0; j < 4; j++) { px += (Math.random() - 0.5) * 20 * z - (p.face || 1) * 8 * z; py += (Math.random() - 0.5) * 22 * z; ctx.lineTo(px, py); } } ctx.stroke(); disc(r * 0.45, '#fff', 0.9); }
        else { halo(x, y, r * 1.6, c, 0.35); ctx.strokeStyle = ra(c, 0.6); ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, y, r * (1 - i * 0.2), r * 0.5, 0, T * 20 + i, T * 20 + i + 4); ctx.stroke(); } }
        break; }
      case 'beam': case 'omega': { const L = p.len * z, w = p.w * z * (0.85 + Math.sin(T * 40) * 0.08), d = p.face || 1, fade = Math.min(1, p.life * 5); ctx.globalCompositeOperation = 'lighter'; halo(x, y, w * 1.8, c, 0.8 * fade); halo(x + d * L, y, w * 1.4, c, 0.7 * fade); ctx.translate(x, y); ctx.scale(d, 1);
        ctx.fillStyle = ra(c, 0.25 * fade); ctx.fillRect(0, -w * 0.62, L, w * 1.24);
        ctx.fillStyle = ra(c, 0.6 * fade); ctx.fillRect(0, -w * 0.38, L, w * 0.76); ctx.fillStyle = ra('#ffffff', 0.95 * fade); ctx.fillRect(0, -w * 0.15, L, w * 0.3); ctx.beginPath(); ctx.arc(L, 0, w * 0.42, 0, TAU); ctx.fill();
        ctx.fillStyle = ra('#ffffff', 0.45 * fade); for (let i = 0; i < 6; i++) { const px = ((T * 1600 + i * 260) % Math.max(1, L)); ctx.fillRect(px, (Math.random() - 0.5) * w, 40 * z, 1.5); } break; }
      case 'fist': case 'gatling': { const d = p.face || 1, L = (p.len || 0) * z; ctx.translate(x, y); ctx.scale(d, 1);
        if (k === 'fist') { ctx.strokeStyle = OUT; ctx.lineWidth = 12 * z; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke(); ctx.strokeStyle = '#f3d2b5'; ctx.lineWidth = 8.5 * z; ctx.stroke(); ctx.fillStyle = '#f3d2b5'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(L, 0, 22 * z, 19 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(c, 0.5); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(L - 40 * z - i * 30 * z, -24 * z + i * 18 * z); ctx.lineTo(L - 80 * z - i * 30 * z, -24 * z + i * 18 * z); } ctx.stroke(); }
        else { for (let i = 0; i < 10; i++) { const px = 30 * z + Math.random() * L, py = (Math.random() - 0.5) * 70 * z; ctx.strokeStyle = 'rgba(20,16,31,0.6)'; ctx.lineWidth = 7 * z; ctx.beginPath(); ctx.moveTo(0, py * 0.3); ctx.lineTo(px, py); ctx.stroke(); ctx.fillStyle = '#f6c08a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, py, 10 * z, 0, TAU); ctx.fill(); ctx.stroke(); } }
        break; }
      case 'dragon': case 'water': { const s = p.seg, col = p.tint ? c : k === 'water' ? '#5ab8ff' : '#ff7a3a', col2 = p.tint ? '#ffffff' : k === 'water' ? '#d8f2ff' : '#ffd34e'; if (s.length < 4) break; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = ra(col, 0.22); ctx.lineWidth = 62 * z; ctx.beginPath(); ctx.moveTo(WX(s[0]), WY(s[1])); for (let i = 2; i < s.length; i += 2) ctx.lineTo(WX(s[i]), WY(s[i + 1])); ctx.stroke(); ctx.strokeStyle = ra(col, 0.45); ctx.lineWidth = 36 * z; ctx.stroke(); ctx.strokeStyle = ra(col2, 0.7); ctx.lineWidth = 12 * z; ctx.stroke();
        if (Math.random() < this._dt * 30) { if (k === 'water' && !p.tint) this.sp('drop', p.x, p.y + (Math.random() - 0.5) * 30, -(p.vx || 0) * 0.1, -100 - Math.random() * 100, 0.5, '#9ad8ff', 2.4, 1200); else this.sp('fire', p.x, p.y, -(p.vx || 0) * 0.1, -40, 0.3, p.tint ? col : 'F', 16, -30); }
        ctx.globalCompositeOperation = 'source-over'; const d = Math.sign(p.vx) || 1; ctx.translate(x, y); ctx.scale(d, 1); ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-14 * z, -18 * z); ctx.lineTo(30 * z, -10 * z); ctx.lineTo(40 * z, 0); ctx.lineTo(26 * z, 6 * z); ctx.lineTo(34 * z, 16 * z); ctx.lineTo(-10 * z, 16 * z); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6 * z, -16 * z); ctx.lineTo(-24 * z, -34 * z); ctx.lineTo(4 * z, -18 * z); ctx.fillStyle = col2; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(14 * z, -6 * z, 3.4 * z, 0, TAU); ctx.fill(); break; }
      case 'tornado': case 'twister': { ctx.globalCompositeOperation = 'lighter'; const h = (p.h || 170) * z, w = (p.w || 70) * z; ctx.lineCap = 'round'; for (let i = 0; i < 9; i++) { const u = i / 8, yy = y + h / 2 - u * h, ww = w * (0.25 + u * 0.75) / 2; ctx.strokeStyle = ra(c, 0.18 + u * 0.3); ctx.lineWidth = 2 + u * 3; ctx.beginPath(); ctx.ellipse(x + Math.sin(T * 10 + i) * 8 * z, yy, ww, ww * 0.25, 0, T * 12 + i, T * 12 + i + 4.6); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = ((T * 1.7 + i * 0.25) % 1), yy = y + h / 2 - u * h, ww = w * (0.25 + u * 0.75) / 2, a = T * 16 + i * 1.6; ctx.moveTo(x + Math.cos(a) * ww, yy + Math.sin(a) * ww * 0.25); ctx.lineTo(x + Math.cos(a + 0.5) * ww, yy + Math.sin(a + 0.5) * ww * 0.25); } ctx.stroke();
        if (Math.random() < this._dt * 12) this.sp('dust', p.x + (Math.random() - 0.5) * (p.w || 70), -4, (Math.random() - 0.5) * 120, -60, 0.5, this.dustC(), 10, 0);
        if (k === 'twister') { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = T * 16 + i * 2.1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * w * 0.4, y + Math.sin(a * 0.7) * h * 0.3); ctx.lineTo(x + Math.cos(a) * w * 0.4 + 26 * z, y + Math.sin(a * 0.7) * h * 0.3 - 12 * z); ctx.stroke(); } } break; }
      case 'crescent': case 'antislash': { const d = Math.sign(p.vx) || 1, h = (p.h || 120) * z; ctx.translate(x, y); ctx.scale(d, 1);
        if (k === 'crescent') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(glowS(c), -h * 0.4, -h * 0.6, h * 0.9, h * 1.2); ctx.globalAlpha = 1; }
        ctx.fillStyle = k === 'antislash' ? 'rgba(20,16,31,0.92)' : ra(c, 0.42); ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.45, 0, -h * 0.1, h / 2); ctx.quadraticCurveTo(h * 0.16, 0, -h * 0.1, -h / 2); ctx.fill();
        ctx.fillStyle = k === 'antislash' ? 'rgba(80,20,40,0.5)' : ra(c, 0.16); ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.16, 0, -h * 0.1, h / 2); ctx.quadraticCurveTo(-h * 0.3, 0, -h * 0.1, -h / 2); ctx.fill();
        ctx.strokeStyle = k === 'antislash' ? '#ff3a5a' : '#fff'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.45, 0, -h * 0.1, h / 2); ctx.stroke(); break; }
      case 'chain': { ctx.strokeStyle = '#3a2a5a'; ctx.lineWidth = 6 * z; ctx.setLineDash([8 * z, 4 * z]); const o = p.owner; ctx.beginPath(); ctx.moveTo(WX(o.x + o.face * 30), WY(o.y - 88)); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x + Math.sign(p.vx) * 14 * z, y); ctx.lineTo(x, y - 7 * z); ctx.lineTo(x, y + 7 * z); ctx.fill(); break; }
      case 'sword': { ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, -130 * z, 0, -40 * z); g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(1, 'rgba(200,220,255,0.35)'); ctx.fillStyle = g; ctx.fillRect(-3 * z, -130 * z, 6 * z, 90 * z); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#dfe6f2'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-4 * z, -40 * z); ctx.lineTo(4 * z, -40 * z); ctx.lineTo(4 * z, 22 * z); ctx.lineTo(0, 34 * z); ctx.lineTo(-4 * z, 22 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8c66a'; ctx.fillRect(-10 * z, -42 * z, 20 * z, 4 * z); break; }
      case 'rock': { ctx.globalCompositeOperation = 'lighter'; halo(x, y, 46 * z, '#b48aff', 0.4); ctx.globalCompositeOperation = 'source-over'; ctx.translate(x, y); ctx.rotate(T * 4); ctx.fillStyle = '#7a6a8a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = (22 + (i % 3) * 5) * z; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(-6 * z, -6 * z, 10 * z, 0, TAU); ctx.fill(); break; }
      case 'meteor': case 'spirit': { const r = p.r * z, L = Math.hypot(p.vx || 0, p.vy || 1) || 1, ux = (p.vx || 0) / L, uy = (p.vy || 1) / L; ctx.globalCompositeOperation = 'lighter'; const tc = p.tint ? c : k === 'spirit' ? '#9fe3ff' : '#ff7a3a';
        for (let i = 5; i >= 1; i--) halo(x - ux * r * i * 1.1, y - uy * r * i * 1.1, r * (2.2 - i * 0.25), tc, 0.32 - i * 0.04);
        halo(x, y, r * 2.4, tc, 0.55);
        if (k === 'meteor') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#5a3a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.2); ctx.lineTo(x, y + r * 0.2); ctx.lineTo(x + r * 0.3, y - r * 0.5); ctx.stroke();
          if (Math.random() < this._dt * 40) this.sp('fire', p.x + (Math.random() - 0.5) * p.r, p.y - Math.random() * p.r, -(p.vx || 0) * 0.15, -(p.vy || 0) * 0.15, 0.4, p.tint ? tc : 'F', p.r * 0.9, 0); }
        else { disc(r * 0.8, '#d8f6ff', 0.7); disc(r * 0.45, '#ffffff', 1); } break; }
      case 'well': { ctx.translate(x, y); const r = 70 * z * (1 + Math.sin(T * 10) * 0.05); ctx.fillStyle = 'rgba(10,6,24,0.85)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(glowS(c), -r * 1.2, -r * 1.2, r * 2.4, r * 2.4); ctx.globalAlpha = 1; for (let i = 0; i < 4; i++) { ctx.strokeStyle = ra(c, 0.5 - i * 0.1); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, r * (0.5 + i * 0.22), -T * 8 + i, -T * 8 + i + 3.6); ctx.stroke(); }
        if (Math.random() < this._dt * 30) { const a = Math.random() * TAU; this.sp('mote', p.x + Math.cos(a) * 110, p.y + Math.sin(a) * 110, -Math.cos(a) * 220, -Math.sin(a) * 220, 0.45, c, 1.8, 0); } break; }
      default: { ctx.globalCompositeOperation = 'lighter'; halo(x, y, (p.r || 8) * 2.2 * z, c, 0.85); disc((p.r || 8) * 0.4 * z, '#ffffff', 0.9); }
    }
    ctx.restore();
    if (p.sk && this.quality && !p.anchor && k !== 'flame' && k !== 'fireball' && k !== 'meteor' && k !== 'dragon' && k !== 'water') { const el = elOfSkill(SKILL[p.sk]); if (el) this.trailEl(p, el, c); }
  }
  drawFx(ctx, b, WX, WY, z, dt, layer) {
    const L = this.fx; let w = 0; if (L.length > 160) L.splice(0, L.length - 160);
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (layer === 1) e.life -= dt; if (e.life <= 0) continue; L[w++] = e;
      const u = 1 - e.life / e.l0, q = 1 - u;
      if ((layer === 0) !== (FX_BG[e.t] === 1)) continue;
      ctx.save();
      switch (e.t) {
        case 'ring': case 'ring2': ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(e.c, q * (e.t === 'ring2' ? 0.75 : 0.7)); ctx.lineWidth = (e.t === 'ring2' ? 2 : 3.5) * q + 0.8; ctx.beginPath(); ctx.arc(WX(e.x), WY(e.y), e.r * z * (0.3 + easeO(u) * 0.9), 0, TAU); ctx.stroke(); break;
        case 'shield': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(e.c, q * 0.55); ctx.lineWidth = 2.5; const x = WX(e.x), y = WY(e.y), a0 = (e.d || 1) > 0 ? 0 : Math.PI; ctx.beginPath(); if (e.lo) ctx.ellipse(x - (e.d || 1) * 10 * z, y, 26 * z, 16 * z, 0, a0 - 1.2, a0 + 1.2); else ctx.arc(x - (e.d || 1) * 14 * z, y, 34 * z, a0 - 1.1, a0 + 1.1); ctx.stroke(); break; }
        case 'hex': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(e.c, q); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * TAU; ctx.lineTo(WX(e.x) + Math.cos(a) * 50 * z, WY(e.y) + Math.sin(a) * 60 * z); } ctx.stroke(); break; }
        case 'flashG': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q; const R = e.r * z * (0.6 + u * 0.5); ctx.drawImage(glowS(e.c), WX(e.x) - R, WY(e.y) - R, R * 2, R * 2); break; }
        case 'boom': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q; const R = e.r * z * (0.5 + easeO(u)); ctx.drawImage(glowS(e.c), WX(e.x) - R, WY(e.y) - R, R * 2, R * 2); break; }
        case 'shock': { ctx.strokeStyle = ra(e.c || '#fff', q * 0.8); ctx.lineWidth = 3 * q + 1; ctx.beginPath(); ctx.ellipse(WX(e.x), WY(0), e.r * z * easeO(u), 14 * z * easeO(u), 0, Math.PI, TAU); ctx.stroke(); break; }
        case 'gring': { const R = e.r * z * (0.25 + easeO(u) * 0.85), x = WX(e.x), y = WY(e.y || 0) + 2 * z; ctx.strokeStyle = ra(this.dustC(), q * 0.4); ctx.lineWidth = 2.2 * q + 0.6; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.13, 0, 0, TAU); ctx.stroke();
          ctx.strokeStyle = ra('#000000', q * 0.16); ctx.lineWidth = 3 * q + 1; ctx.beginPath(); ctx.ellipse(x, y + 1.5 * z, R * 0.7, R * 0.09, 0, 0, TAU); ctx.stroke(); break; }
        case 'shock2': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra('#ffffff', q * 0.38); ctx.lineWidth = 1.8 * q + 0.5; const R = e.r * z * (0.3 + easeO(u) * 0.8); ctx.beginPath(); ctx.ellipse(WX(e.x) + (e.d || 1) * u * 16 * z, WY(e.y), R * 0.36, R, 0, 0, TAU); ctx.stroke(); break; }
        case 'crack': { const s = e.s * z, W2 = 300 * s, H2 = 56 * s; ctx.globalAlpha = Math.min(1, e.life / 0.7) * Math.min(1, u * 14); ctx.drawImage(crackS(e.v), WX(e.x) - W2 / 2, WY(0) - H2 / 2 + 3 * z, W2, H2); break; }
        case 'scorch': { const s = e.s * z, W2 = 150 * s, H2 = 22 * s; ctx.globalAlpha = 0.55 * Math.min(1, e.life / 0.8); ctx.drawImage(glowS('#140a06'), WX(e.x) - W2, WY(0) - H2 + 3 * z, W2 * 2, H2 * 2); break; }
        case 'speed': { ctx.strokeStyle = ra('#ffffff', q * 0.5); ctx.lineWidth = 1.4; ctx.beginPath(); for (let k = 0; k < 5; k++) { const yy = WY(e.y) + (k - 2) * 14 * z, xx = WX(e.x) - e.d * k * 8 * z; ctx.moveTo(xx, yy); ctx.lineTo(xx - e.d * 60 * z * q, yy); } ctx.stroke(); break; }
        case 'circle': { const f = b.f.find((f2) => f2.id === e.f), x = WX(f ? f.x : e.x), y = WY(f ? f.y : 0), r = 70 * z * Math.min(1, u * 4); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * (1 - u * 0.6); ctx.drawImage(glowS(e.c), x - r * 1.3, y - r * 0.4, r * 2.6, r * 0.8); ctx.globalAlpha = 1; ctx.translate(x, y); ctx.scale(1, 0.28); ctx.rotate(this.time * 3);
          ctx.strokeStyle = ra(e.c, 0.8 * (1 - u * 0.6)); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.moveTo(r * 0.72, 0); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke(); ctx.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * TAU / 6 * 2; ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); } ctx.stroke(); break; }
        case 'after': { const f = b.f.find((f2) => f2.id === e.f); if (!f || f.beast) break; ctx.globalAlpha = q * (e.a || 0.5); const v = visOf(this.vis, f); ctx.translate(WX(e.x), WY(e.y)); ctx.scale(f.sc * z * e.face, f.sc * z); drawHuman(ctx, f, v, this.time, { sil: e.c, noWeapon: true }); break; }
        case 'spike': { const h = Math.min(1, u * 6) * (1 - Math.max(0, u - 0.7) / 0.3) * 110 * z, x = WX(e.x), y = WY(0); const g = ctx.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, '#f4fcff'); g.addColorStop(1, '#8ac4e8'); ctx.fillStyle = g; ctx.strokeStyle = '#4a7aa0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 18 * z, y); ctx.lineTo(x - 4 * z, y - h); ctx.lineTo(x + 3 * z, y - h * 0.7); ctx.lineTo(x + 16 * z, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.moveTo(x - 8 * z, y); ctx.lineTo(x - 4 * z, y - h); ctx.lineTo(x - 2 * z, y); ctx.fill(); ctx.fillStyle = 'rgba(40,80,120,0.25)'; ctx.beginPath(); ctx.moveTo(x + 3 * z, y - h * 0.7); ctx.lineTo(x + 16 * z, y); ctx.lineTo(x + 4 * z, y); ctx.fill(); break; }
        case 'bolt': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(0), r = srandF(e.seed + ((this.time * 30) | 0)), top = -20; ctx.lineJoin = 'round';
          ctx.beginPath(); let px = x + (r() - 0.5) * 60 * z, py = top; ctx.moveTo(px, py); const br = []; while (py < y) { py += (18 + r() * 22) * z; px = x + (r() - 0.5) * 46 * z * (1 - py / y * 0.6); ctx.lineTo(px, Math.min(py, y)); if (r() < 0.22 && py < y * 0.85) br.push(px, py); }
          ctx.strokeStyle = ra(e.c, q * 0.35); ctx.lineWidth = (10 * q + 3) * Math.max(0.7, z); ctx.stroke(); ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = 2.2; ctx.stroke();
          ctx.beginPath(); for (let k = 0; k < br.length; k += 2) { let bx = br[k], by = br[k + 1]; const dir = r() < 0.5 ? -1 : 1; ctx.moveTo(bx, by); for (let j = 0; j < 4; j++) { bx += dir * (8 + r() * 14) * z; by += (10 + r() * 16) * z; ctx.lineTo(bx, by); } } ctx.strokeStyle = ra(e.c, q * 0.8); ctx.lineWidth = 1.2; ctx.stroke();
          ctx.globalAlpha = q; ctx.drawImage(glowS(e.c), x - 110 * z, y - 40 * z, 220 * z, 80 * z); break; }
        case 'hand': { const x = WX(e.x), y = WY(0), rise = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.7) / 0.3), h = 150 * z * rise; ctx.fillStyle = '#9a7a54'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - 30 * z, y); ctx.lineTo(x - 26 * z, y - h * 0.7); for (let k = 0; k < 4; k++) { const fx = x - 26 * z + k * 16 * z; ctx.lineTo(fx, y - h); ctx.lineTo(fx + 10 * z, y - h); ctx.lineTo(fx + 12 * z, y - h * 0.72); } ctx.lineTo(x + 34 * z, y - h * 0.55); ctx.lineTo(x + 30 * z, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + 8 * z, y - h * 0.6, 22 * z, h * 0.6); break; }
        case 'coffin': { const x = WX(e.x), y = WY(0), a = Math.min(1, u * 8) * (1 - Math.max(0, u - 0.85) / 0.15); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(190,235,255,0.5)'; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 38 * z, y); ctx.lineTo(x - 44 * z, y - 120 * z); ctx.lineTo(x - 10 * z, y - 175 * z); ctx.lineTo(x + 30 * z, y - 160 * z); ctx.lineTo(x + 42 * z, y - 60 * z); ctx.lineTo(x + 34 * z, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(80,140,190,0.22)'; ctx.beginPath(); ctx.moveTo(x - 10 * z, y - 175 * z); ctx.lineTo(x + 30 * z, y - 160 * z); ctx.lineTo(x + 42 * z, y - 60 * z); ctx.lineTo(x + 34 * z, y); ctx.lineTo(x + 6 * z, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(x - 20 * z, y - 140 * z); ctx.lineTo(x - 30 * z, y - 60 * z); ctx.moveTo(x - 4 * z, y - 150 * z); ctx.lineTo(x - 12 * z, y - 120 * z); ctx.stroke(); break; }
        case 'sand': { const x = WX(e.x), y = WY(0), a = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.8) / 0.2); ctx.globalAlpha = a; for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#e0c08a' : '#c9a46a'; ctx.beginPath(); ctx.ellipse(x + Math.sin(this.time * 6 + k) * 10 * z, y - k * 22 * z, (44 - k * 3) * z, 16 * z, 0, 0, TAU); ctx.fill(); } break; }
        case 'blackfire': { const x = WX(e.x), y = WY(0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * q; ctx.drawImage(glowS('#7a3ad0'), x - 70 * z, y - 120 * z, 140 * z, 140 * z); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; for (let k = 0; k < 6; k++) { const fl = Math.sin(this.time * 20 + k * 2) * 8; ctx.fillStyle = k % 2 ? 'rgba(20,10,30,0.85)' : 'rgba(80,30,110,0.6)'; ctx.beginPath(); ctx.moveTo(x - 40 * z + k * 14 * z, y); ctx.quadraticCurveTo(x - 46 * z + k * 14 * z, y - 60 * z, x - 32 * z + k * 14 * z + fl, y - (110 + fl * 3) * z * (1 - u * 0.5)); ctx.quadraticCurveTo(x - 24 * z + k * 14 * z, y - 50 * z, x - 26 * z + k * 14 * z, y); ctx.fill(); } break; }
        case 'wave': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), r = e.r * z * easeO(u); if (e.kind === 'haki') { for (let k = 0; k < 3; k++) { ctx.strokeStyle = ra(k % 2 ? '#1a0a1a' : e.c, q * 0.8); ctx.globalCompositeOperation = k % 2 ? 'source-over' : 'lighter'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r * (1 - k * 0.2), 0, TAU); ctx.stroke(); } }
          else if (e.kind === 'quake') { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = ra('#3a2a1a', q); ctx.lineWidth = 3; ctx.beginPath(); for (let k = -6; k <= 6; k++) { ctx.moveTo(x + k * r / 6, WY(0)); ctx.lineTo(x + k * r / 6 + 14 * z, WY(0) + 10 * z); } ctx.stroke(); }
          else { ctx.globalAlpha = q * 0.5; ctx.drawImage(glowS(e.c), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.strokeStyle = ra('#ffffff', q * 0.8); ctx.lineWidth = 2.5 * q + 1; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); } break; }
        case 'log': { const x = WX(e.x), y = WY(e.y) - 50 * z + u * u * 50 * z; ctx.translate(x, y); ctx.rotate(u * 2); ctx.globalAlpha = 1 - Math.max(0, u - 0.7) / 0.3; ctx.fillStyle = '#a07444'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-14 * z, -40 * z, 28 * z, 80 * z); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8b07a'; ctx.beginPath(); ctx.ellipse(0, -40 * z, 14 * z, 5 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); break; }
        case 'geyser': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(0), h = 300 * z * Math.min(1, u * 4) * q; ctx.globalAlpha = 0.8; ctx.drawImage(glowS('#ff6a2a'), x - 60 * z, y - h - 30 * z, 120 * z, h + 60 * z); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,120,40,0.55)'; ctx.fillRect(x - 20 * z, y - h, 40 * z, h); ctx.fillStyle = 'rgba(255,230,150,0.8)'; ctx.fillRect(x - 7 * z, y - h, 14 * z, h); break; }
        case 'zap': { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(e.c, q); ctx.lineWidth = 3; ctx.beginPath(); const P = e.pts; for (let k = 0; k < P.length - 1; k++) { const [x0, y0] = P[k], [x1, y1] = P[k + 1]; ctx.moveTo(WX(x0), WY(y0)); for (let j = 1; j <= 6; j++) { const t = j / 6; ctx.lineTo(WX(x0 + (x1 - x0) * t) + (j < 6 ? (Math.random() - 0.5) * 18 : 0), WY(y0 + (y1 - y0) * t) + (j < 6 ? (Math.random() - 0.5) * 18 : 0)); } } ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); break; }
        case 'zapS': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), r = srandF(e.seed + ((this.time * 40) | 0)); ctx.beginPath(); for (let k = 0; k < 4; k++) { let a = r() * TAU, px = x, py = y; ctx.moveTo(px, py); for (let j = 0; j < 4; j++) { a += (r() - 0.5) * 1.4; px += Math.cos(a) * 11 * z; py += Math.sin(a) * 11 * z; ctx.lineTo(px, py); } } ctx.strokeStyle = ra(e.c, q * 0.6); ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = 1.1; ctx.stroke(); break; }
        case 'gust': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), d = e.d || 1; ctx.lineCap = 'round'; ctx.strokeStyle = ra(e.c, q * 0.55); ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = 0; k < 3; k++) { const R = (26 + k * 9) * z * (0.6 + u * 0.9), cx2 = x - d * 18 * z + d * u * 40 * z, cy2 = y + (k - 1) * 14 * z, a0 = (d > 0 ? -0.9 : Math.PI - 0.3) + u * 0.5 * d; ctx.moveTo(cx2 + Math.cos(a0) * R, cy2 + Math.sin(a0) * R); ctx.arc(cx2, cy2, R, a0, a0 + 1.2); } ctx.stroke(); break; }
        case 'impact': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), R = 30 * z * e.s;
          ctx.globalAlpha = q * 0.7; ctx.drawImage(glowS(e.c), x - R * 1.35, y - R * 1.35, R * 2.7, R * 2.7);
          const Lr = R * (e.blunt ? 0.75 + u * 0.7 : 1.5 + u * 1.6), Wd = R * (e.blunt ? 0.11 : 0.075) * (0.35 + q); ctx.globalAlpha = q; ctx.fillStyle = '#fffaf0'; diamond(ctx, x, y, e.a, Lr, Wd); diamond(ctx, x, y, e.a + 1.6, Lr * (e.blunt ? 0.8 : 0.42), Wd * 0.8);
          ctx.beginPath(); ctx.arc(x, y, R * 0.18 * (0.4 + q), 0, TAU); ctx.fill(); break; }
        case 'cut': { const L2 = 86 * z * e.s, head = Math.min(1, u * 5), tail = Math.max(0, u * 1.5 - 0.3); if (head - tail < 0.03) break; const sag = L2 * 0.2, wd = (e.heavy ? 11 : 7) * z * e.s;
          ctx.translate(WX(e.x), WY(e.y)); ctx.rotate(e.a); ctx.scale(e.d || 1, 1); ctx.globalCompositeOperation = 'lighter';
          const N = 10, ox = this._cO || (this._cO = []), ix = this._cI || (this._cI = []); ox.length = ix.length = 0;
          for (let j = 0; j <= N; j++) { const s = j / N, t = tail + (head - tail) * s, px = L2 * (2 * t - 1), py = -4 * sag * t * (1 - t), dx = 2 * L2, dy = -4 * sag * (1 - 2 * t), ln = Math.hypot(dx, dy), nx = -dy / ln, ny = dx / ln, th = wd * q * s * (1 - s * 0.35); ox.push(px - nx * th * 0.15, py - ny * th * 0.15); ix.push(px + nx * th, py + ny * th); }
          ctx.fillStyle = ra(e.c, 0.42 * q); ctx.beginPath(); ctx.moveTo(ox[0], ox[1]); for (let j = 1; j <= N; j++) ctx.lineTo(ox[j * 2], ox[j * 2 + 1]); for (let j = N; j >= 0; j--) ctx.lineTo(ix[j * 2], ix[j * 2 + 1]); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = Math.max(1, 1.8 * z * q); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ox[0], ox[1]); for (let j = 1; j <= N; j++) ctx.lineTo(ox[j * 2], ox[j * 2 + 1]); ctx.stroke(); break; }
        case 'iai': { // đường chém ngang: lõi trắng mảnh + quầng màu, tách đôi rồi tan; đầu đường loé sáng
          ctx.globalCompositeOperation = 'lighter'; const x0 = WX(e.x0), x1 = WX(e.x1), y = WY(e.y), a0 = Math.min(x0, x1), len = Math.abs(x1 - x0), gr = Math.min(1, u * 8), H = (18 + 30 * u) * z, gap = easeO(u) * 7 * z;
          const xs = e.d > 0 ? a0 : a0 + len * (1 - gr), lw = len * gr; ctx.globalAlpha = q * q * 0.8; ctx.drawImage(beamS(e.c2), xs, y - H / 2, lw, H);
          ctx.globalAlpha = 1; ctx.fillStyle = ra(e.c, q); const th = Math.max(1, 2.6 * z * q); ctx.fillRect(xs, y - gap - th / 2, lw, th); if (u > 0.08) { ctx.fillStyle = ra(e.c, q * 0.7); ctx.fillRect(xs, y + gap - th * 0.35, lw, th * 0.7); }
          const hx = e.d > 0 ? x1 : x0, R2 = 60 * z * (0.6 + u); ctx.globalAlpha = q * 0.9; ctx.drawImage(glowS(e.c), hx - R2, y - R2 * 0.5, R2 * 2, R2); ctx.globalAlpha = q; ctx.fillStyle = '#fffaf0'; diamond(ctx, hx, y, 0, 46 * z * (0.5 + u), 2.4 * z * q); break; }
        case 'shring': { // vòng khiên: vành kim loại dày + đinh tán quay, đập ra phía trước
          ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x) + e.d * easeO(u) * 26 * z, y = WY(e.y), r = (34 + easeO(u) * 70) * z; ctx.lineWidth = Math.max(1.5, 7 * z * q);
          ctx.strokeStyle = ra('#ffd690', q * 0.8); ctx.beginPath(); ctx.ellipse(x, y, r * 0.55, r, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = Math.max(1, 2 * z); ctx.strokeStyle = ra('#ffffff', q); ctx.beginPath(); ctx.ellipse(x, y, r * 0.42, r * 0.8, 0, 0, TAU); ctx.stroke();
          ctx.fillStyle = ra('#fff2c8', q); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + u * 2 * e.d; ctx.fillRect(x + Math.cos(a) * r * 0.55 - 2 * z, y + Math.sin(a) * r - 2 * z, 4 * z, 4 * z); }
          ctx.globalAlpha = q * 0.6; ctx.drawImage(glowS('#ffd690'), x - r * 0.7, y - r * 0.9, r * 1.4, r * 1.8); break; }
        case 'gshat': { // thế thủ vỡ: vành thủ cong tách thành mảnh, văng ra và xoay
          const x = WX(e.x), y = WY(e.y), r = 44 * z * e.s, d = e.d, sp = easeO(u), rr = srandF(e.seed);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q * 0.55; ctx.drawImage(glowS(e.c), x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); ctx.globalAlpha = 1;
          ctx.lineJoin = 'round'; for (let k = 0; k < 6; k++) { const a0 = -1.15 + k * 0.383, a1 = a0 + 0.36, mid = (a0 + a1) / 2, am = d > 0 ? mid : Math.PI - mid, ox = Math.cos(am) * sp * (40 + rr() * 50) * z, oy = Math.sin(am) * sp * (30 + rr() * 40) * z + sp * sp * 40 * z, rot = (rr() - 0.5) * sp * 2.4;
            const cx = x + ox, cy = y + oy, mx = cx + Math.cos(am) * r * 0.9, my = cy + Math.sin(am) * r * 0.9; ctx.save(); ctx.translate(mx, my); ctx.rotate(rot); ctx.translate(-mx, -my);
            const A0 = d > 0 ? a0 : Math.PI - a1, A1 = d > 0 ? a1 : Math.PI - a0; ctx.beginPath(); ctx.arc(cx, cy, r, A0, A1); ctx.arc(cx, cy, r * 0.8, A1, A0, true); ctx.closePath();
            ctx.fillStyle = ra(e.c, q * 0.7); ctx.fill(); ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore(); }
          if (u < 0.3) { ctx.strokeStyle = ra('#ffffff', 1 - u / 0.3); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = (d > 0 ? 0 : Math.PI) + (k - 2) * 0.4; ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); ctx.lineTo(x + Math.cos(a + 0.12) * r * 1.15, y + Math.sin(a + 0.12) * r * 1.15); } ctx.stroke(); } break; }
        default: if (!this.cbFx(ctx, e, WX, WY, z, u, q, b)) this.skFx(ctx, e, WX, WY, z, u, q, b); break;
        case 'muzzle': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), d = e.d, B = e.big ? 1.45 : 1, L = (22 + e.rot * 14) * z * B, k = Math.max(0, e.life / e.l0), H = 28 * z * B;
          ctx.globalAlpha = k * 0.85; ctx.drawImage(glowS(e.c), x + d * 8 * z - H, y - H, H * 2, H * 2); ctx.globalAlpha = 1;
          if (e.p !== 'flame') { ctx.fillStyle = e.c === '#ffc870' ? '#ffe6a0' : e.c; ctx.beginPath(); ctx.moveTo(x, y - 5 * z); ctx.lineTo(x + d * L * 0.45, y - 9 * z * (0.6 + e.rot * 0.5) * B); ctx.lineTo(x + d * L * 0.55, y - 3 * z); ctx.lineTo(x + d * L, y); ctx.lineTo(x + d * L * 0.55, y + 3 * z); ctx.lineTo(x + d * L * 0.45, y + 9 * z * (1.1 - e.rot * 0.5) * B); ctx.lineTo(x, y + 5 * z); ctx.closePath(); ctx.fill();
            diamond(ctx, x + d * 5 * z, y, d > 0 ? -1.15 : Math.PI + 1.15, 9 * z * B, 1.6 * z); diamond(ctx, x + d * 5 * z, y, d > 0 ? 1.15 : Math.PI - 1.15, 9 * z * B, 1.6 * z);
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x + d * 7 * z, y, 7 * z, 3.4 * z, 0, 0, TAU); ctx.fill(); } break; }
      }
      ctx.restore();
    }
    if (layer === 1) L.length = w;
  }
  drawParts(ctx, WX, WY, z, dt) {
    const P = this.parts, pool = this.pool, cap = this.quality ? 420 : 200; if (P.length > cap) { const n = P.length - cap; for (let i = 0; i < n; i++) if (pool.length < 600) pool.push(P[i]); P.splice(0, n); }
    let w = 0; const drag = Math.pow(0.05, dt);
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.life -= dt; if (p.life <= 0) { if (pool.length < 600) pool.push(p); continue; } P[w++] = p;
      p.vy += p.g * dt; const t = p.t; if (t === 'dust' || t === 'fdust' || t === 'smoke' || t === 'wisp' || t === 'fire' || t === 'mote') { p.vx *= drag; p.vy *= t === 'mote' ? drag : Math.pow(0.3, dt); } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > 0 && (t === 'rock' || t === 'shell' || t === 'shard' || (t === 'spark' && p.g > 0))) { p.y = 0; p.vy *= -0.32; p.vx *= 0.55; p.vr *= 0.5; if (t === 'spark') p.life = Math.min(p.life, 0.08); }
      if (t === 'drop' && p.y > 0) p.life = 0; }
    P.length = w;
    // lượt 1: hạt phủ thường (khói, bụi, đá, vỏ đạn, mảnh băng, giọt)
    for (let i = 0; i < w; i++) { const p = P[i], t = p.t, a = p.life / p.l0, x = WX(p.x), y = WY(p.y);
      switch (t) {
        case 'smoke': case 'dust': case 'wisp': { const R = p.r * z * (1.9 - a * 0.9); ctx.globalAlpha = Math.min(1, a * 1.6) * (t === 'wisp' ? 0.75 : t === 'dust' ? 0.7 : 0.6); ctx.drawImage(puffS(p.c), x - R, y - R, R * 2, R * 2); break; }
        case 'fdust': { const R = p.r * z * (2 - a); ctx.globalAlpha = Math.min(1, a * 1.5) * 0.62; ctx.drawImage(puffS(p.c), x - R * 1.3, y - R, R * 2.6, R * 1.6); break; }
        case 'rock': { ctx.globalAlpha = Math.min(1, a * 3); const r2 = p.r * z, c = Math.cos(p.rot) * r2, s = Math.sin(p.rot) * r2; ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(x + c, y + s); ctx.lineTo(x - s * 0.8, y + c * 0.8); ctx.lineTo(x - c, y - s); ctx.lineTo(x + s * 0.6, y - c * 0.6); ctx.closePath(); ctx.fill(); break; }
        case 'shell': { ctx.globalAlpha = Math.min(1, a * 3); const c = Math.cos(p.rot) * 3 * z, s = Math.sin(p.rot) * 3 * z; ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1.4, 2.2 * z); ctx.beginPath(); ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); ctx.stroke(); break; }
        case 'shard': { ctx.globalAlpha = Math.min(1, a * 2.5); const r2 = p.r * z, c = Math.cos(p.rot), s = Math.sin(p.rot); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(x + c * r2 * 1.4, y + s * r2 * 1.4); ctx.lineTo(x - s * r2 * 0.4, y + c * r2 * 0.4); ctx.lineTo(x - c * r2, y - s * r2); ctx.closePath(); ctx.fill(); break; }
        case 'drop': { ctx.globalAlpha = Math.min(1, a * 2); ctx.strokeStyle = p.c; ctx.lineWidth = p.r * z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.018 * z, y - p.vy * 0.018 * z); ctx.stroke(); break; }
        case 'plus': ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.fillRect(x - 4 * z, y - 1.2 * z, 8 * z, 2.4 * z); ctx.fillRect(x - 1.2 * z, y - 4 * z, 2.4 * z, 8 * z); break;
      } }
    // lượt 2: hạt phát sáng cộng màu (tia lửa, than hồng, lửa, đốm sáng)
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < w; i++) { const p = P[i], t = p.t, a = p.life / p.l0, x = WX(p.x), y = WY(p.y);
      switch (t) {
        case 'spark': { ctx.globalAlpha = Math.min(1, a * 1.5); ctx.strokeStyle = a > 0.6 ? '#fffaf0' : p.c; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.017 * z, y - p.vy * 0.017 * z); ctx.stroke(); break; }
        case 'ember': { const R = p.r * z * 3; ctx.globalAlpha = Math.min(1, a * 1.4) * (0.75 + Math.sin(p.rot * 7 + p.life * 30) * 0.25); ctx.drawImage(glowS(p.c), x - R, y - R, R * 2, R * 2); break; }
        case 'fire': { const R = p.r * z * (1 + (1 - a) * 1.2); ctx.globalAlpha = Math.min(1, a * 1.8) * 0.62; ctx.drawImage(glowS(p.c === 'F' ? (a > 0.8 ? '#ffe0a0' : a > 0.45 ? '#ff9038' : '#b03814') : p.c), x - R, y - R, R * 2, R * 2); break; }
        case 'mote': { const R = p.r * z * 2.6; ctx.globalAlpha = Math.min(1, a * 2); ctx.drawImage(glowS(p.c), x - R, y - R, R * 2, R * 2); break; }
      } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  // hạt môi trường theo bản đồ: nhiều tầng sâu (xa: nhỏ, mờ, chậm; gần: to, mềm), thị sai theo camera
  drawAmbient(ctx, vw, vh, dt, gy, z) {
    const id = this.mapId, conf = AMB[id]; if (!conf) return; const c = this.cam, T = this.time, R = Math.random, q = this.quality;
    if (!this.amb.length || this.ambK !== id) { this.amb = conf.map(([k, n]) => ({ k, n: Math.round(n * (q ? 1 : 0.35)), a: [] })); this.ambK = id; this.spl = []; this.acx = c.x; }
    const dcx = (c.x - this.acx) * z; this.acx = c.x;
    for (const G of this.amb) { const A = G.a, k = G.k; while (A.length < G.n) A.push({ x: R() * vw, y: R() * vh, s: 0.35 + R() * 1.25, ph: R() * 6 });
      const add = k === 'ember' || k === 'dust' || k === 'mote'; if (add) ctx.globalCompositeOperation = 'lighter';
      const ac = this.V && this.V.ambC, col = ac && ac[k] ? ac[k] : k === 'snow' ? '#ffffff' : k === 'ember' ? '#ff8a3a' : k === 'dust' ? (id === 'bamboo' ? '#f4ffd8' : '#ffe0a8') : k === 'mote' ? '#b49aff' : null, S = col ? softS(col) : null;
      if (k === 'rain' || k === 'drizzle') { ctx.strokeStyle = k === 'rain' ? '#b8c8f0' : '#b0a8e0'; ctx.lineWidth = 1; }
      for (const p of A) { const s = p.s; p.x -= dcx * s * 0.6;
        switch (k) {
          case 'rain': p.y += 950 * s * dt; p.x -= 230 * s * dt; break;
          case 'drizzle': p.y += 700 * s * dt; p.x -= 90 * s * dt; break;
          case 'ember': p.y -= (25 + 45 * s) * dt; p.x += Math.sin(T * 1.3 + p.ph) * 26 * dt; break;
          case 'mote': p.y -= (10 + 20 * s) * dt; p.x += Math.sin(T * 0.8 + p.ph) * 14 * dt; break;
          case 'dust': p.y += Math.sin(T * 0.6 + p.ph) * 8 * dt; p.x += (6 + Math.sin(T * 0.4 + p.ph) * 10) * dt; break;
          case 'ash': p.y += (14 + 18 * s) * dt; p.x += (Math.sin(T * 1.2 + p.ph) * 20 - 10) * dt; break;
          case 'sand': p.x += (140 + 160 * s) * dt; p.y += Math.sin(T * 2 + p.ph) * 12 * dt; break;
          case 'drip': p.y += (380 + 300 * s) * dt; break;
          default: p.y += (28 + 38 * s) * dt; p.x += (Math.sin(T * 1.3 + p.ph) * 34 * s - 18 * s) * dt;
        }
        if (p.y > vh + 12) { p.y = -12; p.x = R() * vw; } if (p.y < -12) { p.y = vh + 12; p.x = R() * vw; } if (p.x < -14) p.x += vw + 28; if (p.x > vw + 14) p.x -= vw + 28;
        switch (k) {
          case 'snow': { const r2 = (1.6 + s * 2.6); ctx.globalAlpha = 0.35 + Math.min(1, s) * 0.5; ctx.drawImage(S, p.x - r2, p.y - r2, r2 * 2, r2 * 2); break; }
          case 'ember': { const r2 = 2 + s * 3; ctx.globalAlpha = (0.45 + Math.sin(T * 5 + p.ph * 3) * 0.3) * Math.min(1, s); ctx.drawImage(S, p.x - r2, p.y - r2, r2 * 2, r2 * 2); break; }
          case 'mote': { const r2 = 1.5 + s * 2.5; ctx.globalAlpha = (0.35 + Math.sin(T * 3 + p.ph) * 0.3) * Math.min(1, s); ctx.drawImage(S, p.x - r2, p.y - r2, r2 * 2, r2 * 2); break; }
          case 'dust': { const r2 = 1.2 + s * 2; ctx.globalAlpha = (0.18 + Math.sin(T * 1.6 + p.ph) * 0.14) * (p.y < gy ? 1 : 0.4); ctx.drawImage(S, p.x - r2, p.y - r2, r2 * 2, r2 * 2); break; }
          case 'ash': ctx.globalAlpha = 0.45 * Math.min(1, s); ctx.fillStyle = id === 'field' ? '#3a3834' : '#4a3a3a'; ctx.fillRect(p.x, p.y, 1.2 + s * 1.4, 1 + s); break;
          case 'sand': ctx.globalAlpha = (0.12 + s * 0.12) * (p.y > gy - 160 * z ? 1 : 0.35); ctx.fillStyle = '#ffd8a8'; ctx.fillRect(p.x, p.y, 8 + s * 14, 1 + s * 0.6); break;
          case 'drip': ctx.globalAlpha = 0.25 + s * 0.2; ctx.fillStyle = '#9ae8ff'; ctx.fillRect(p.x, p.y, 1.2, 6 + s * 6); break;
          case 'rain': case 'drizzle': { const L = (k === 'rain' ? 12 : 9) + s * 10, dx = k === 'rain' ? 0.24 : 0.13; ctx.globalAlpha = (k === 'rain' ? 0.14 : 0.1) + s * 0.16; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + L * dx, p.y - L); ctx.stroke();
            if (k === 'rain' && s > 0.9 && q && p.y > gy + (s - 1) * 30 * z && !p.sp) { p.sp = 1; if (this.spl.length < 24) this.spl.push({ x: p.x, y: p.y, t: 0.16 }); p.y = -12 - R() * 40; p.x = R() * vw; } else if (p.y < gy) p.sp = 0; break; }
          case 'petal': { ctx.globalAlpha = 0.5 + Math.min(1, s) * 0.45; ctx.fillStyle = s < 0.8 ? '#ffd2e2' : '#ffb4d0'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2 + s * 3, 1 + s * 1.3, T * 2 + p.ph, 0, TAU); ctx.fill(); break; }
          case 'leaf': case 'leafo': { ctx.globalAlpha = 0.45 + Math.min(1, s) * 0.45; ctx.fillStyle = k === 'leaf' ? (s < 0.8 ? '#9ac890' : '#6aa860') : (s < 0.8 ? '#e8a070' : '#c86a3a'); ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.5 + s * 3.5, 1 + s * 0.9, T * 1.5 + p.ph, 0, TAU); ctx.fill(); break; }
        } }
      if (add) ctx.globalCompositeOperation = 'source-over'; }
    // bọt mưa bắn trên mặt đất
    if (this.spl && this.spl.length) { ctx.strokeStyle = '#c8d4f4'; ctx.lineWidth = 1; let w = 0; for (const s of this.spl) { s.t -= dt; if (s.t <= 0) continue; this.spl[w++] = s; const u = 1 - s.t / 0.16; ctx.globalAlpha = (1 - u) * 0.5; ctx.beginPath(); ctx.ellipse(s.x, s.y, 2 + u * 7, 1 + u * 1.6, 0, Math.PI, TAU); ctx.stroke(); } this.spl.length = w; }
    ctx.globalAlpha = 1;
  }
  drawNums(ctx, WX, WY, z, dt, opt) {
    // số sát thương kiểu "trầm": chữ đậm vừa, nhỏ, viền mảnh, trôi chậm và chững lại; chí mạng to hơn, màu vàng ấm
    const N = this.nums; let w = 0; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; const zs = Math.max(0.8, Math.min(1.1, z));
    for (const n of N) { n.life -= dt; if (n.life <= 0) continue; N[w++] = n; const u = 1 - n.life / (n.l0 || 0.8); n.y -= 46 * (1 - u) * dt; n.x += (n.vx || 0) * (1 - u) * dt;
      const a = Math.min(1, n.life * 4) * Math.min(1, u * 14 + 0.2), s = (n.crit ? 24 : n.big ? 17 : 14) * zs * (1 + Math.max(0, 0.08 - u) * (n.crit ? 4 : 2));
      ctx.font = (n.crit ? '800 ' : '600 ') + (s | 0) + 'px system-ui, sans-serif'; ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(12,8,18,0.8)'; ctx.lineWidth = n.crit ? 3.5 : 2.6; const x = WX(n.x), y = WY(n.y); ctx.strokeText(n.v, x, y); ctx.fillStyle = n.c; ctx.fillText(n.v, x, y); }
    N.length = w;
    const T2 = this.texts; w = 0; const en = opt && opt.en; let si = 0;
    for (const t of T2) { t.life -= dt; if (t.life <= 0) continue; T2[w++] = t; const s = en && t.en ? t.en : t.s; if (t.big) { this.drawTitle(ctx, t, s, en); continue; }
      if (t.lv) { this.drawLv(ctx, t, s, WX(t.x), WY(t.y), zs); continue; }
      const a = Math.min(1, t.life * 3) * 0.95; ctx.globalAlpha = a; ctx.font = 'italic 700 ' + t.sz + 'px system-ui, sans-serif'; const x = t.screen ? ctx.canvas.width / (opt.scale || 1) / 2 : WX(t.x), y = t.screen ? 120 + (si++) * (t.sz + 10) : WY(t.y) - (1.1 - t.life) * 18;
      ctx.strokeStyle = 'rgba(12,8,18,0.82)'; ctx.lineWidth = 3; ctx.strokeText(s, x, y); ctx.fillStyle = t.c; ctx.fillText(s, x, y); }
    T2.length = w; ctx.globalAlpha = 1;
  }
  // tiêu đề điện ảnh (chuyển pha trùm…): dải tối mờ ngang màn hình, chữ lớn giãn chữ, hai vạch vàng mở rộng, vào/ra mượt
  drawTitle(ctx, t, s, en) {
    const vw = this._vw || 640, vh = this._vh || 360, L0 = t.l0 || 2.9, el = L0 - t.life, ain = Math.min(1, el / 0.32), aout = Math.min(1, t.life / 0.55), a = ain * aout, e = easeO(ain);
    const port = vh > vw, sz = Math.round(Math.max(22, Math.min(port ? vw * 0.075 : 50, vw * 0.052))), cy = port ? vh * 0.27 : vh * 0.3, cx = vw / 2;
    const band = titleBandS(); ctx.globalAlpha = a * 0.9; ctx.drawImage(band, 0, cy - sz * 1.55, vw, sz * 2.9);
    ctx.font = '900 ' + sz + 'px system-ui, sans-serif'; const ls = Math.round(sz * 0.12); if ('letterSpacing' in ctx) ctx.letterSpacing = ls + 'px';
    let tw = ctx.measureText(s).width, k = 1; if (tw > vw * 0.9) { k = vw * 0.9 / tw; tw *= k; }
    const sc = k * (1 + (1 - e) * 0.18); ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.32; const gw = tw / sc * 0.75 + sz * 2; ctx.drawImage(glowS(t.c), -gw, -sz * 1.1, gw * 2, sz * 2); ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,6,18,0.9)'; ctx.lineWidth = Math.max(4, sz * 0.14); ctx.strokeText(s, ls / 2, 0); ctx.fillStyle = t.c; ctx.fillText(s, ls / 2, 0);
    ctx.globalAlpha = a * 0.55; ctx.fillStyle = '#ffffff'; ctx.fillText(s, ls / 2, -sz * 0.04); ctx.globalAlpha = a; ctx.fillStyle = t.c; ctx.fillText(s, ls / 2, sz * 0.02);
    ctx.restore(); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.textBaseline = 'alphabetic';
    // vạch trang trí hai bên + hình thoi
    const rw = Math.min(vw * 0.42, tw * 0.45 + sz * 2.4) * e, ry = cy + sz * 0.86; ctx.globalAlpha = a; ctx.fillStyle = t.c; ctx.fillRect(cx - rw, ry, rw * 2, Math.max(1, sz * 0.045));
    ctx.globalAlpha = a * 0.5; ctx.fillRect(cx - rw * 0.7, cy - sz * 0.88, rw * 1.4, 1); ctx.globalAlpha = a; diamond(ctx, cx, ry + sz * 0.02, 0, sz * 0.22, sz * 0.12); diamond(ctx, cx - rw, ry + sz * 0.02, 0, sz * 0.12, sz * 0.07); diamond(ctx, cx + rw, ry + sz * 0.02, 0, sz * 0.12, sz * 0.07);
    const sub = en ? t.suben || t.sub : t.sub; if (sub) { ctx.font = '700 ' + Math.round(sz * 0.36) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8e0f0'; ctx.fillText(sub, cx, ry + sz * 0.62); }
    ctx.globalAlpha = 1;
  }
}
const easeO = (u) => 1 - (1 - u) * (1 - u) * (1 - u);
function srandF(seed) { let a = seed | 0; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; }
// ==================== Hiệu ứng chiêu thức: chất liệu theo hệ × hình dáng theo kiểu chiêu ====================
// Mọi ảnh vẽ sẵn (lưỡi lửa, tinh thể băng, đá, tia sáng, bọt độc, cánh hoa…) cache theo màu; hạt dùng chung pool của Scene.
// Bảng màu theo hệ: [lõi sáng, sáng, chính, tối]
const PAL = { fire: ['#fff4d0', '#ffb347', '#ff5a1a', '#4a1206'], ice: ['#ffffff', '#d8f6ff', '#7cc8ff', '#1e4a7a'], bolt: ['#ffffff', '#fff6a0', '#f2d23e', '#5a4ab8'], wind: ['#ffffff', '#e6fff4', '#8fe0c0', '#2a6a5a'],
  earth: ['#fff0c8', '#e0b878', '#8a6a44', '#2e2216'], water: ['#ffffff', '#bfe8ff', '#3a9cff', '#0a2e5a'], dark: ['#e8d8ff', '#a77af2', '#5a2aa0', '#0c0614'], light: ['#ffffff', '#fffbe0', '#ffe07a', '#b07a1a'],
  venom: ['#efffd8', '#a8f27a', '#3ac850', '#12381a'], blood: ['#ffe0e6', '#ff6a82', '#b0142e', '#2a040c'] };
const CPAL = new Map();
function colPal(c) { const h = hexOf(c); let p = CPAL.get(h); if (!p) { const h6 = h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h; p = ['#ffffff', lerpC(h6, '#ffffff', 0.5), h6, lerpC(h6, '#000000', 0.75)]; CPAL.set(h, p); } return p; }
const SKI = new Map();
// thông tin vẽ của một chiêu: hệ (chất liệu), kiểu chiêu, bản Cực Hạn, chiêu gốc (chiêu lấy ý tưởng anime)
function skInfo(id) { if (!id) return null; let o = SKI.get(id); if (o) return o; const s = SKILL[id]; if (!s) return null;
  const base = s.base || id, b0 = SKILL[base] || s, el = elOfSkill(s) || 'ki', c = hexOf(s.c);
  o = { id, el, form: s.form || null, max: /_max$/.test(id), swift: /_swift$/.test(id), base, anime: b0.insp ? base : null, ult: s.g === 'ult' || s.form === 'thien', c, P: s.el && PAL[el] ? PAL[el] : el === 'water' ? PAL.water : colPal(c) };
  o.K = o.max ? 1.35 : o.ult ? 1.2 : 1; SKI.set(id, o); return o; }
// ---- ảnh vẽ sẵn ----
// lưỡi lửa: chân ở (16,50), ngọn ở (16,2)
const flameS = (c0, c1) => spr('fl' + c0 + c1, 32, 64, (x) => { // nhiều lớp: viền mờ rộng → thân → lõi sáng; ngọn cong chữ S và một lưỡi phụ
  const lick = (k, h) => { const cx = 16, by = 52, X = (v) => cx + (v - cx) * k, Y = (v) => by - (by - v) * h; x.beginPath(); x.moveTo(X(18), Y(1)); x.bezierCurveTo(X(14), Y(12), X(27), Y(22), X(27), Y(36)); x.bezierCurveTo(X(28), Y(48), X(22), Y(60), X(16), Y(60)); x.bezierCurveTo(X(9), Y(60), X(3), Y(50), X(5), Y(38)); x.bezierCurveTo(X(6), Y(30), X(9), Y(26), X(8), Y(16)); x.bezierCurveTo(X(12), Y(22), X(13), Y(28), X(14), Y(30)); x.bezierCurveTo(X(14), Y(20), X(20), Y(12), X(18), Y(1)); x.closePath(); x.fill(); };
  const g = (a0, a1, cc) => { const gg = x.createRadialGradient(16, 50, 1, 16, 40, 40); gg.addColorStop(0, rgba(c0, a0)); gg.addColorStop(0.4, rgba(cc, a1)); gg.addColorStop(1, rgba(cc, 0)); return gg; };
  x.fillStyle = g(0.4, 0.3, c1); lick(1.15, 1); x.fillStyle = g(0.8, 0.7, c1); lick(0.85, 0.88); x.fillStyle = g(1, 0.8, c0); lick(0.45, 0.55); });
// tinh thể: mũi ở (12,0), chân ở y=62
const crystS = (c, dk) => spr('cr' + c + dk, 24, 64, (x) => { x.lineJoin = 'round'; x.fillStyle = rgba(c, 0.9); x.beginPath(); x.moveTo(12, 0); x.lineTo(22, 15); x.lineTo(19, 63); x.lineTo(5, 63); x.lineTo(2, 15); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.moveTo(12, 0); x.lineTo(2, 15); x.lineTo(5, 63); x.lineTo(10, 63); x.lineTo(9, 16); x.closePath(); x.fill();
  x.fillStyle = rgba(dk, 0.45); x.beginPath(); x.moveTo(12, 0); x.lineTo(22, 15); x.lineTo(19, 63); x.lineTo(15, 63); x.lineTo(15, 16); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 1; x.beginPath(); x.moveTo(12, 1); x.lineTo(9, 16); x.lineTo(15, 16); x.closePath(); x.stroke(); });
// đá: 3 biến thể, sáng góc trên trái
const rockS = (v, c) => spr('rk' + v + c, 32, 32, (x) => { const r = srand(v * 977 + 5), P = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r() * 0.5, rr = 10 + r() * 5; P.push(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr); }
  x.fillStyle = c; x.strokeStyle = 'rgba(20,12,8,0.85)'; x.lineWidth = 1.6; x.beginPath(); for (let i = 0; i < 16; i += 2) x.lineTo(P[i], P[i + 1]); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,240,200,0.32)'; x.beginPath(); x.moveTo(P[8], P[9]); for (let i = 10; i < 16; i += 2) x.lineTo(P[i], P[i + 1]); x.lineTo(16, 16); x.closePath(); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.moveTo(P[0], P[1]); x.lineTo(P[2], P[3]); x.lineTo(P[4], P[5]); x.lineTo(16, 16); x.closePath(); x.fill(); x.stroke(); });
// mặt cắt dải sáng (theo trục y): mép trong suốt → màu → lõi trắng
const beamS = (c) => spr('bm' + c, 4, 64, (x) => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.22, rgba(c, 0.35)); g.addColorStop(0.4, rgba(c, 0.85)); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.6, rgba(c, 0.85)); g.addColorStop(0.78, rgba(c, 0.35)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(0, 0, 4, 64); });
// vệt thon: đầu sáng ở bên phải
const rayS = (c) => spr('ry' + c, 64, 12, (x) => { const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.7, rgba(c, 0.6)); g.addColorStop(1, rgba(c, 1)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 6); x.quadraticCurveTo(40, 1, 64, 4); x.lineTo(64, 8); x.quadraticCurveTo(40, 11, 0, 6); x.fill(); x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(40, 5.2, 24, 1.6); });
const bubS = (c) => spr('bb' + c, 24, 24, (x) => { const g = x.createRadialGradient(12, 12, 4, 12, 12, 11); g.addColorStop(0, rgba(c, 0.12)); g.addColorStop(0.8, rgba(c, 0.5)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(0, 0, 24, 24); x.strokeStyle = rgba(c, 0.95); x.lineWidth = 1.4; x.beginPath(); x.arc(12, 12, 8.5, 0, TAU); x.stroke(); x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.arc(9, 9, 2.2, 0, TAU); x.fill(); });
const petalS = () => spr('petal', 20, 12, (x) => { const g = x.createLinearGradient(0, 0, 20, 0); g.addColorStop(0, '#ffe6f0'); g.addColorStop(1, '#f07aa8'); x.fillStyle = g; x.beginPath(); x.moveTo(1, 6); x.quadraticCurveTo(8, -2, 19, 4); x.lineTo(16, 6); x.lineTo(19, 8); x.quadraticCurveTo(8, 14, 1, 6); x.fill(); });
// đặt ảnh xoay quanh điểm neo (ax, ay theo tỉ lệ ảnh), không save/restore
function rimg(ctx, S, x, y, a, w, h, ax, ay) { ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(S, -w * ax, -h * ay, w, h); ctx.rotate(-a); ctx.translate(-x, -y); }
const glow = (ctx, col, x, y, R, a) => { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(glowS(col), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1; };
// lưỡi lửa hướng theo góc a (ngọn chỉ về a)
const tongue = (ctx, P, x, y, a, L, al) => { ctx.globalAlpha = al; rimg(ctx, flameS(P[0], P[2]), x, y, a + Math.PI / 2, L * 0.5, L, 0.5, 50 / 64); ctx.globalAlpha = 1; };
const cryst = (ctx, I, x, y, a, L, al) => { ctx.globalAlpha = al; rimg(ctx, crystS(I.P[1], I.P[3]), x, y, a + Math.PI / 2, L * 0.38, L, 0.5, 1); ctx.globalAlpha = 1; };
// tia chớp gãy khúc từ (x0,y0) tới (x1,y1)
function jag(ctx, r, x0, y0, x1, y1, n, amp) { ctx.moveTo(x0, y0); const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; for (let j = 1; j < n; j++) { const t = j / n, o = (r() - 0.5) * amp * 2; ctx.lineTo(x0 + dx * t + nx * o, y0 + dy * t + ny * o); } ctx.lineTo(x1, y1); }

Object.assign(Scene.prototype, {
  // ---------- quả cầu theo chất liệu hệ (toạ độ màn hình) ----------
  elOrb(ctx, x, y, r, I, T, ux, uy, sd) {
    const P = I.P, el = I.el, bx = -ux, by = -uy, ba = Math.atan2(by, bx); ctx.globalCompositeOperation = 'lighter';
    switch (el) {
      case 'fire': glow(ctx, P[2], x + bx * r * 0.5, y + by * r * 0.5, r * 3, 0.5); ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 5; i++) { const f = Math.sin(T * 26 + i * 1.9 + sd), a = ba + (i - 2) * 0.3 + f * 0.1 - 0.25, L = r * (2.6 + 0.6 * f - Math.abs(i - 2) * 0.4); ctx.globalAlpha = 0.92; rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#d8401a'), x + Math.cos(a) * r * 0.1, y + Math.sin(a) * r * 0.1, a + Math.PI / 2, L * 0.55, L, 0.5, 50 / 64); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; tongue(ctx, P, x, y, ba - 0.3, r * 1.6, 0.6); glow(ctx, P[1], x, y, r * 1.5, 0.9); glow(ctx, P[0], x, y, r * 0.75, 1);
        ctx.strokeStyle = 'rgba(255,240,220,0.13)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, r * (1.7 + Math.sin(T * 17) * 0.1), r * (1.6 + Math.cos(T * 13) * 0.1), T * 2, 0, TAU); ctx.stroke(); break;
      case 'ice': glow(ctx, P[2], x, y, r * 2.8, 0.45); glow(ctx, P[1], x, y, r * 1.3, 0.6);
        ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + T * 1.5 + sd; cryst(ctx, I, x + Math.cos(a) * r * 0.1, y + Math.sin(a) * r * 0.1, a, r * (i % 2 ? 1.05 : 1.45), 0.95); }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffffff', x, y, r * 0.7, 0.9);
        for (let i = 0; i < 2; i++) { const a = -T * 4 + i * Math.PI + sd; ctx.fillStyle = '#f4fcff'; diamond(ctx, x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 0.9, a, r * 0.32, r * 0.12); } break;
      case 'bolt': { glow(ctx, P[2], x, y, r * 3, 0.55); glow(ctx, P[1], x, y, r * 1.2, 0.9); const rr = srandF(((T * 30) | 0) * 7 + sd * 100); ctx.beginPath();
        for (let i = 0; i < 5; i++) { const a = rr() * TAU, L = r * (1.3 + rr() * 1.1); jag(ctx, rr, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 4, r * 0.35); }
        for (let i = 0; i < 2; i++) { const a = ba + (rr() - 0.5) * 0.8, L = r * (2.5 + rr() * 2); jag(ctx, rr, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 6, r * 0.45); }
        ctx.lineJoin = 'round'; ctx.strokeStyle = ra(P[2], 0.55); ctx.lineWidth = Math.max(2, r * 0.22); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * 0.08); ctx.stroke(); glow(ctx, '#ffffff', x, y, r * 0.6, 1); break; }
      case 'wind': { glow(ctx, P[2], x, y, r * 2.4, 0.3); ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const R = r * (0.55 + i * 0.38), a0 = T * (16 - i * 3) + i * 2.1 + sd; ctx.strokeStyle = ra(i ? P[1] : '#ffffff', 0.75 - i * 0.15); ctx.lineWidth = Math.max(1.2, r * (0.2 - i * 0.04)); ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.8, ba, a0, a0 + 3.6); ctx.stroke(); }
        for (let i = 0; i < 3; i++) { const o = (i - 1) * r * 0.7, L = r * (3 + i % 2); ctx.globalAlpha = 0.55; rimg(ctx, rayS(P[1]), x - uy * o, y + ux * o, Math.atan2(uy, ux), L, r * 0.35, 1, 0.5); } ctx.globalAlpha = 1; glow(ctx, '#ffffff', x, y, r * 0.55, 0.8); break; }
      case 'earth': { glow(ctx, P[1], x, y, r * 2.4, 0.4); ctx.globalCompositeOperation = 'source-over'; const v = (sd * 3 | 0) % 3; rimg(ctx, rockS(v, P[2]), x, y, T * 7 + sd, r * 2.3, r * 2.3, 0.5, 0.5);
        for (let i = 0; i < 3; i++) { const a = T * 9 + i * 2.1 + sd; rimg(ctx, rockS((v + i + 1) % 3, '#a88a5a'), x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 0.7, a, r * 0.6, r * 0.6, 0.5, 0.5); }
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], 0.7); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - r * 0.4, y - r * 0.2); ctx.lineTo(x, y + r * 0.1); ctx.lineTo(x + r * 0.35, y - r * 0.3); ctx.stroke(); break; }
      case 'water': { glow(ctx, P[2], x, y, r * 2.6, 0.45); ctx.globalCompositeOperation = 'source-over'; const wb = Math.sin(T * 14 + sd) * 0.08;
        ctx.fillStyle = ra(P[2], 0.55); ctx.beginPath(); ctx.ellipse(x + bx * r * 0.15, y + by * r * 0.15, r * (1.08 + wb + Math.abs(ux) * 0.18), r * (1.08 - wb + Math.abs(uy) * 0.18), ba, 0, TAU); ctx.fill();
        ctx.strokeStyle = ra(P[1], 0.9); ctx.lineWidth = Math.max(1.2, r * 0.12); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.arc(x, y, r * 0.7, -2.6, -1.4); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], 0.6); ctx.beginPath(); ctx.arc(x, y, r * 0.45, T * 12, T * 12 + 3.4); ctx.stroke(); glow(ctx, '#ffffff', x - r * 0.3, y - r * 0.35, r * 0.4, 0.7); break; }
      case 'dark': { glow(ctx, P[2], x, y, r * 2.8, 0.55); ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 4; i++) { const f = Math.sin(T * 9 + i * 1.7 + sd), a = ba + (i - 1.5) * 0.45; ctx.globalAlpha = 0.6; ctx.drawImage(puffS(P[3]), x + Math.cos(a) * r * (1.2 + f * 0.2) - r, y + Math.sin(a) * r * (1.2 + f * 0.2) - r, r * 2, r * 2); }
        ctx.globalAlpha = 1; ctx.fillStyle = ra(P[3], 0.95); ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = ra(P[1], 0.9); ctx.lineWidth = Math.max(1.4, r * 0.14); ctx.beginPath(); ctx.arc(x, y, r * 0.88, T * 5, T * 5 + 4.4); ctx.stroke(); ctx.strokeStyle = ra(P[0], 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r * 0.6, -T * 7, -T * 7 + 2); ctx.stroke(); break; }
      case 'light': { glow(ctx, P[2], x, y, r * 3.4, 0.6); ctx.globalAlpha = 0.9; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + T * 0.8 + sd, L = r * (i % 2 ? 2.2 : 3.2); rimg(ctx, rayS(P[1]), x, y, a, L, r * 0.5, 0, 0.5); } ctx.globalAlpha = 0.5; for (let i = 0; i < 4; i++) rimg(ctx, rayS(P[1]), x, y, i * Math.PI / 2 + Math.PI / 4 - T * 0.6, r * 1.6, r * 0.35, 0, 0.5);
        ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 1.4, 1); glow(ctx, '#ffffff', x, y, r * 0.8, 1); break; }
      case 'venom': { glow(ctx, P[2], x, y, r * 2.4, 0.4); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ra(P[3], 0.85); ctx.beginPath(); ctx.arc(x, y + r * 0.08, r * 0.95, 0, TAU); ctx.fill(); ctx.fillStyle = ra(P[2], 0.9); ctx.beginPath(); ctx.arc(x - r * 0.08, y - r * 0.05, r * 0.78, 0, TAU); ctx.fill();
        for (let i = 0; i < 4; i++) { const ph = (T * 1.8 + i * 0.25 + sd) % 1, a = i * 1.7 + sd * 3, R = r * (0.25 + ph * 0.5); ctx.globalAlpha = 1 - ph; ctx.drawImage(bubS(P[1]), x + Math.cos(a) * r * 0.9 - R, y + Math.sin(a) * r * 0.9 - R - ph * r * 0.6, R * 2, R * 2); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x - r * 0.25, y - r * 0.3, r * 0.6, 0.8); break; }
      case 'blood': { glow(ctx, P[2], x, y, r * 2.6, 0.55); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ra(P[3], 0.9); ctx.beginPath(); ctx.ellipse(x + bx * r * 0.2, y + by * r * 0.2, r * 1.15, r * 0.85, ba, 0, TAU); ctx.fill();
        ctx.fillStyle = ra(P[2], 0.95); ctx.beginPath(); ctx.moveTo(x - ux * r * 0.2 + bx * r * 2.2, y + by * r * 2.2); ctx.quadraticCurveTo(x - uy * r, y + ux * r, x + ux * r * 0.9, y + uy * r * 0.9); ctx.quadraticCurveTo(x + uy * r, y - ux * r, x + bx * r * 2.2, y + by * r * 2.2); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], 0.8); ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.arc(x, y, r * 0.7, ba + 2.2, ba + 4.1); ctx.stroke(); glow(ctx, P[1], x + ux * r * 0.3, y + uy * r * 0.3, r * 0.6, 0.8); break; }
      default: { // ki / linh hồn: lõi sáng + đuôi hồn lửa uốn lượn
        glow(ctx, P[2], x, y, r * 2.8, 0.6); for (let i = 0; i < 3; i++) { const f = Math.sin(T * 12 + i * 2 + sd), a = ba + f * 0.25 + (i - 1) * 0.2; ctx.globalAlpha = 0.7; rimg(ctx, flameS(P[1], P[2]), x, y, a + Math.PI / 2, r * 1.3, r * (3.2 - i * 0.5), 0.5, 50 / 64); }
        ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 1.3, 0.9); glow(ctx, '#ffffff', x, y, r * 0.7, 1); ctx.strokeStyle = ra(P[1], 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r * 1.15, T * 6 + sd, T * 6 + sd + 2.2); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  },
  // đầu đạn rơi (mưa chiêu): hình kéo dài theo hướng rơi
  elFall(ctx, x, y, r, I, T, ux, uy, sd) {
    const P = I.P, a = Math.atan2(uy, ux); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.55; rimg(ctx, rayS(P[2]), x, y, a, r * 9, r * 1.4, 1, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85; rimg(ctx, rayS(P[1]), x, y, a, r * 7, r * 0.9, 1, 0.5); ctx.globalAlpha = 1;
    switch (I.el) {
      case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, x - ux * r * 2.4, y - uy * r * 2.4, a, r * 3.2, 1); break;
      case 'earth': ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS((sd * 3 | 0) % 3, P[2]), x, y, T * 9 + sd, r * 2.2, r * 2.2, 0.5, 0.5); break;
      case 'bolt': { const rr = srandF(((T * 30) | 0) + sd * 99); ctx.beginPath(); jag(ctx, rr, x - ux * r * 9, y - uy * r * 9, x, y, 6, r * 0.9); ctx.strokeStyle = ra(P[2], 0.6); ctx.lineWidth = r * 0.4; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, r * 0.14); ctx.stroke(); glow(ctx, P[1], x, y, r * 1.6, 0.9); break; }
      case 'water': ctx.fillStyle = ra(P[1], 0.85); ctx.beginPath(); ctx.moveTo(x - ux * r * 3, y - uy * r * 3); ctx.quadraticCurveTo(x - uy * r, y + ux * r, x + ux * r * 0.8, y + uy * r * 0.8); ctx.quadraticCurveTo(x + uy * r, y - ux * r, x - ux * r * 3, y - uy * r * 3); ctx.fill(); glow(ctx, '#ffffff', x, y, r * 0.6, 0.7); break;
      case 'wind': ctx.strokeStyle = ra(P[1], 0.85); ctx.lineWidth = Math.max(1.4, r * 0.3); ctx.beginPath(); ctx.arc(x, y, r * 1.6, a + Math.PI * 0.6 + T * 20, a + Math.PI * 1.6 + T * 20); ctx.stroke(); glow(ctx, '#ffffff', x, y, r * 0.6, 0.7); break;
      case 'dark': case 'blood': ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ra(I.el === 'dark' ? P[3] : P[2], 0.95); diamond(ctx, x - ux * r * 1.6, y - uy * r * 1.6, a, r * 3, r * 0.55); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = ra(P[1], 0.8); diamond(ctx, x - ux * r * 1.6, y - uy * r * 1.6, a, r * 2.4, r * 0.18); break;
      case 'light': ctx.globalAlpha = 0.9; rimg(ctx, rayS('#ffffff'), x, y, a, r * 5, r * 0.6, 1, 0.5); ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 2.2, 0.9); break;
      default: this.elOrb(ctx, x, y, r, I, T, ux, uy, sd);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  },
  // ---------- vẽ đạn của chiêu (trả về true nếu đã vẽ) ----------
  skProj(ctx, p, WX, WY, z, T) {
    const I = skInfo(p.sk); if (!I) return false; const k = p.k, A = I.anime, x = WX(p.x), y = WY(p.y), sd = p._sd || (p._sd = Math.random() * 10), K = I.K, P = I.P;
    const sp = Math.hypot(p.vx || 0, p.vy || 0), ux = sp > 1 ? p.vx / sp : (p.face || 1), uy = sp > 1 ? p.vy / sp : 0;
    switch (k) {
      case 'kiball': {
        if (A === 'sakura') { this.petals(ctx, x, y, z, T, sd); break; }
        const r = (p.r || 10) * z;
        if (p.fall) { this.elFall(ctx, x, y, r * 1.05 * K, I, T, ux, uy, sd); break; }
        if (A === 'quincy' || I.form === 'tien') { this.arrow(ctx, x, y, r, I, T, ux, uy, sd, z); break; }
        if (I.form === 'lien') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; rimg(ctx, rayS(P[1]), x, y, Math.atan2(uy, ux), r * 6, r * 1.4, 1, 0.5); ctx.globalAlpha = 1; this.elOrb(ctx, x, y, r * 0.85, I, T, ux, uy, sd); break; }
        if (p.boom) { // khối nổ: lõi bất ổn + hai vành quỹ đạo
          const pr = 1 + Math.sin(T * 22 + sd) * 0.12; this.elOrb(ctx, x, y, r * pr * 1.3 * K, I, T, ux, uy, sd); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = Math.max(1.2, 2 * z);
          for (let i = 0; i < 2; i++) { ctx.strokeStyle = ra(i ? P[0] : P[1], 0.75); ctx.beginPath(); ctx.ellipse(x, y, r * 1.9 * K, r * 0.55 * K, (i ? 1 : -1) * 0.7 + T * (i ? 3 : -3), 0, TAU); ctx.stroke(); }
          ctx.globalCompositeOperation = 'source-over'; if (A === 'spiritgun') this.shockRings(ctx, x, y, r, ux, T, P); break; }
        this.elOrb(ctx, x, y, r * (I.form === 'cau' ? 1.6 : 1.25) * K, I, T, ux, uy, sd); if (A === 'spiritgun') this.shockRings(ctx, x, y, r, ux, T, P); break; }
      case 'disc': this.skDisc(ctx, x, y, p.r * z * K * 1.45, I, T, sd, z); break;
      case 'crescent': case 'antislash': if (A === 'dismantle') { this.cleave(ctx, p, x, y, z, I); break; } this.skCrescent(ctx, p, x, y, z, I, T, sd); break;
      case 'tornado': case 'twister': this.skTornado(ctx, p, x, y, z, I, T, sd); break;
      case 'beam': case 'omega': this.skBeam(ctx, p, x, y, z, I, T); break;
      case 'orb': case 'raikiri': case 'kick': this.skDash(ctx, p, x, y, z, I, T, sd); break;
      case 'spirit': case 'meteor': if (!p.tint && k === 'meteor') { const r = p.r * z, a = Math.atan2(uy, ux), FP = PAL.fire; ctx.globalCompositeOperation = 'lighter';
          for (let i = 6; i >= 1; i--) glow(ctx, i > 3 ? FP[2] : FP[1], x - ux * r * i * 0.9, y - uy * r * i * 0.9, r * (2.4 - i * 0.22), 0.34 - i * 0.03);
          ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 7; i++) { const f = Math.sin(T * 24 + i * 1.7), aa = a + Math.PI + (i - 3) * 0.22, L = r * (3.2 + f * 0.5 - Math.abs(i - 3) * 0.4); ctx.globalAlpha = 0.9; rimg(ctx, flameS(FP[1], i % 2 ? FP[2] : '#d8401a'), x + Math.cos(aa) * r * 0.4, y + Math.sin(aa) * r * 0.4, aa + Math.PI / 2, L * 0.5, L, 0.5, 50 / 64); }
          ctx.globalAlpha = 1; rimg(ctx, rockS(2, '#4a3030'), x, y, T * 3, r * 2.3, r * 2.3, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 2.4 * z; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.15); ctx.lineTo(x - r * 0.05, y + r * 0.2); ctx.lineTo(x + r * 0.35, y - r * 0.45); ctx.moveTo(x - r * 0.05, y + r * 0.2); ctx.lineTo(x + r * 0.1, y + r * 0.6); ctx.stroke(); glow(ctx, FP[1], x + ux * r * 0.6, y + uy * r * 0.6, r * 1.2, 0.6);
          if (Math.random() < this._dt * 40) this.sp('fire', p.x + (Math.random() - 0.5) * p.r, p.y - Math.random() * p.r, -(p.vx || 0) * 0.15, -(p.vy || 0) * 0.15, 0.4, 'F', p.r * 0.9, 0); break; }
        { const r = p.r * z; ctx.globalCompositeOperation = 'lighter';
        for (let i = 6; i >= 1; i--) glow(ctx, P[i > 3 ? 2 : 1], x - ux * r * i * 0.9, y - uy * r * i * 0.9, r * (2.3 - i * 0.22), 0.3 - i * 0.03);
        glow(ctx, P[2], x, y, r * 3.4, 0.45); this.elOrb(ctx, x, y, r * 1.05, I, T, ux, uy, sd);
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], 0.5); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r * 0.5, T * 2, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
        if (Math.random() < this._dt * 40) this.elSpark(p.x - ux * p.r, p.y - uy * p.r, I, -ux * 120, -uy * 120, p.r * 0.5); break; }
      case 'dragon': case 'water': this.skDragon(ctx, p, WX, WY, z, I, T); break;
      case 'fireball': if (A === 'fuga') { this.arrow(ctx, x, y, p.r * z * 0.8, I, T, ux, uy, sd, z, 1); break; } return false;
      case 'well': this.skWell(ctx, p, x, y, z, I, T); break;
      case 'fist': case 'gatling': { if (!A && !I.max) return false; const d = p.face || 1, L = (k === 'fist' ? p.len : p.len * 0.8) * z, w = (p.w || 80) * z; ctx.globalCompositeOperation = 'lighter';
        if (k === 'gatling') { glow(ctx, P[2], x + d * L * 0.5, y, L * 0.6, 0.45); return false; }
        // áp lực gió phía trước nắm đấm: hình nón, vòng xung kích, đường gió
        const tx = x + d * L; ctx.globalAlpha = 0.6; rimg(ctx, beamS(P[1]), x, y, d > 0 ? 0 : Math.PI, L + w * 0.6, w * 1.4, 0, 0.5); ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) { const ph = (T * 5 + i / 3) % 1; ctx.strokeStyle = ra(i % 2 ? P[1] : '#ffffff', 0.7 * (1 - ph)); ctx.lineWidth = 3 * z; ctx.beginPath(); ctx.ellipse(tx + d * ph * w * 1.4, y, w * 0.25 * (0.5 + ph), w * (0.5 + ph * 0.9), 0, 0, TAU); ctx.stroke(); }
        ctx.strokeStyle = ra('#ffffff', 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 6; i++) { const oy = (i - 2.5) * w * 0.22, px = x + d * ((T * 2400 * z + i * 97 * z) % Math.max(1, L + w)); ctx.moveTo(px, y + oy); ctx.lineTo(px - d * 60 * z, y + oy); } ctx.stroke();
        if (A === 'smash' || I.el === 'ki') { const rr = srandF(((T * 30) | 0) + 3); ctx.beginPath(); for (let i = 0; i < 3; i++) jag(ctx, rr, x + d * L * rr(), y + (rr() - 0.5) * w, x + d * L * rr(), y + (rr() - 0.5) * w, 4, 10 * z); ctx.strokeStyle = ra(P[1], 0.9); ctx.lineWidth = 1.8; ctx.stroke(); }
        if (Math.random() < this._dt * 30) this.sp('dust', p.x + d * p.len * Math.random(), -4, d * 300, -40, 0.6, this.dustC(), 14, 0); return false; }
      default: return false;
    }
    if (I.max && k !== 'dragon' && k !== 'beam' && k !== 'omega' && !p.fall && A !== 'quincy' && A !== 'dismantle') { // Cực Hạn: vành hào quang kép quay ngược chiều + tia toả
      const R = Math.max(26 * z, (p.r || 20) * z * 2.2); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 2 * z; ctx.strokeStyle = ra(P[1], 0.75);
      for (let i = 0; i < 2; i++) { const a0 = T * (i ? -7 : 5) + sd; ctx.beginPath(); ctx.arc(x, y, R * (1 + i * 0.22), a0, a0 + 1.9); ctx.moveTo(x + Math.cos(a0 + Math.PI) * R * (1 + i * 0.22), y + Math.sin(a0 + Math.PI) * R * (1 + i * 0.22)); ctx.arc(x, y, R * (1 + i * 0.22), a0 + Math.PI, a0 + Math.PI + 1.9); ctx.stroke(); }
      ctx.globalAlpha = 0.5; for (let i = 0; i < 4; i++) rimg(ctx, rayS(P[1]), x, y, T * 1.5 + i * Math.PI / 2, R * 1.6, 6 * z, 0, 0.5); ctx.globalAlpha = 1; }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (this.quality && !p.anchor && k !== 'dragon') this.trailEl(p, A === 'sakura' ? null : I.el, P[1]);
    return true;
  },
  elSpark(x, y, I, vx, vy, s) { const R = Math.random, P = I.P; if (this.parts.length > (this.quality ? 300 : 120)) return; // ngân sách hạt: đông chiêu thì bớt hạt phụ
    switch (I.el) {
      case 'fire': this.sp('fire', x, y, vx, vy - 40, 0.35, 'F', s * 1.1, -40); break;
      case 'ice': { const q = this.sp('shard', x, y, vx + (R() - 0.5) * 200, vy - 100, 0.5, '#e6f8ff', 3, 900); q.vr = 12; break; }
      case 'bolt': { const a = R() * TAU; this.sp('spark', x, y, Math.cos(a) * 500, Math.sin(a) * 500, 0.08, '#fff', 1, 0); break; }
      case 'earth': { const q = this.sp('rock', x, y, vx + (R() - 0.5) * 200, vy - 120, 0.6, P[2], 3, 1400); q.vr = 10; break; }
      case 'water': case 'venom': this.sp('drop', x, y, vx + (R() - 0.5) * 200, vy - 160, 0.5, P[1], 2.4, 1300); break;
      case 'dark': this.sp('wisp', x, y, vx * 0.3, -40, 0.6, P[3], s * 1.2, 0); break;
      default: this.sp('mote', x, y, vx * 0.5, vy * 0.5 - 40, 0.45, P[1], 2, 0);
    } },
  // mũi tên năng lượng (Thần Tiễn, Linh Tiễn, Khai Hỏa Tiễn)
  arrow(ctx, x, y, r, I, T, ux, uy, sd, z, fire) {
    const P = I.P, a = Math.atan2(uy, ux), L = (fire ? 120 : 80) * z; ctx.globalCompositeOperation = 'lighter';
    glow(ctx, P[2], x - ux * L * 0.3, y - uy * L * 0.3, L * 0.5, 0.35); ctx.globalAlpha = 0.9; rimg(ctx, rayS(P[1]), x, y, a, L * 1.6, r * 1.6, 1, 0.5); ctx.globalAlpha = 1;
    if (fire) { for (let i = 0; i < 4; i++) tongue(ctx, P, x - ux * L * (0.15 + i * 0.18), y - uy * L * (0.15 + i * 0.18), a + Math.PI + (i % 2 ? 0.35 : -0.35) + Math.sin(T * 30 + i) * 0.1, r * (3 - i * 0.4), 0.8); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.2, r * 0.25); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * L * 0.7, y - uy * L * 0.7); ctx.stroke();
    ctx.fillStyle = P[0]; diamond(ctx, x, y, a, r * 1.8, r * 0.7); ctx.fillStyle = ra(P[1], 0.9); diamond(ctx, x - ux * L * 0.62, y - uy * L * 0.62, a + 0.6, r * 1.2, r * 0.3); diamond(ctx, x - ux * L * 0.62, y - uy * L * 0.62, a - 0.6, r * 1.2, r * 0.3);
    if (I.el === 'ice') { ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, x + ux * r, y + uy * r, a, r * 3, 1); }
    else if (I.el === 'bolt') { const rr = srandF(((T * 30) | 0) + sd * 50); ctx.beginPath(); jag(ctx, rr, x, y, x - ux * L, y - uy * L, 6, r * 1.4); ctx.strokeStyle = ra(P[1], 0.8); ctx.lineWidth = 1.2; ctx.stroke(); }
    else if (I.el === 'earth') { ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS(1, P[2]), x, y, a, r * 2.4, r * 1.6, 0.4, 0.5); }
    glow(ctx, '#ffffff', x, y, r * 1.4, 0.9); ctx.globalCompositeOperation = 'source-over'; },
  petals(ctx, x, y, z, T, sd) { const S = petalS(); for (let i = 0; i < 5; i++) { const a = T * 4 + i * 1.3 + sd, ox = Math.sin(a) * 18 * z + (i - 2) * 6 * z, oy = -i * 12 * z + Math.cos(a * 1.3) * 6 * z, s = (0.8 + (i % 3) * 0.25) * z;
    ctx.globalAlpha = 0.95; rimg(ctx, S, x + ox, y + oy, a * 1.7, 20 * s, 12 * s * Math.abs(Math.cos(a * 2)) + 2 * z, 0.5, 0.5); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffc0d8', x, y - 20 * z, 30 * z, 0.35); ctx.globalCompositeOperation = 'source-over'; },
  shockRings(ctx, x, y, r, ux, T, P) { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const ph = (T * 4 + i / 3) % 1; ctx.strokeStyle = ra(P[1], 0.6 * (1 - ph)); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - ux * r * (1 + ph * 4), y, r * 0.5, r * (1 + ph * 0.8), 0, 0, TAU); ctx.stroke(); } ctx.globalCompositeOperation = 'source-over'; },
  // nhát chém vô hình (Giải Trảm): đường cắt mảnh sắc, gần như không có thân sáng
  cleave(ctx, p, x, y, z, I) { const h = (p.h || 120) * z, d = Math.sign(p.vx) || 1, a = (p._sd % 1 - 0.5) * 1.2; ctx.translate(x, y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ra(I.P[1], 0.35); ctx.lineWidth = 5 * z; ctx.beginPath(); ctx.moveTo(-d * 40 * z, -h / 2); ctx.lineTo(d * 10 * z, h / 2); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-d * 60 * z, -h * 0.3); ctx.lineTo(-d * 20 * z, h * 0.4); ctx.stroke(); ctx.rotate(-a); ctx.translate(-x, -y); },
  skDisc(ctx, x, y, r, I, T, sd, z) { const P = I.P, el = I.el; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y, r * 2.4, 0.45); ctx.translate(x, y); ctx.scale(1, 0.42);
    ctx.strokeStyle = ra(P[2], 0.9); ctx.lineWidth = 6 * z; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = P[0]; ctx.lineWidth = 2 * z; ctx.stroke();
    const n = 6, rot = T * 18 + sd; if (el === 'earth' || el === 'ice' || el === 'blood' || el === 'dark') ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, cx = Math.cos(a) * r, cy = Math.sin(a) * r, ta = a + Math.PI / 2;
      if (el === 'fire') tongue(ctx, P, cx, cy, a + Math.PI * 0.75, r * 0.9, 0.85);
      else if (el === 'ice' || el === 'blood') cryst(ctx, I, cx, cy, a + 0.5, r * 0.75, 1);
      else if (el === 'earth') rimg(ctx, rockS(i % 3, P[2]), cx, cy, a, r * 0.6, r * 0.6, 0.5, 0.5);
      else if (el === 'dark') { ctx.globalAlpha = 0.7; ctx.drawImage(puffS(P[3]), cx - r * 0.4, cy - r * 0.4, r * 0.8, r * 0.8); ctx.globalAlpha = 1; }
      else { ctx.fillStyle = ra(P[1], 0.9); diamond(ctx, cx, cy, ta, r * 0.45, r * 0.1); } }
    if (el === 'bolt') { const rr = srandF(((T * 30) | 0) + sd); ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = rr() * TAU; jag(ctx, rr, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a + 1.4) * r, Math.sin(a + 1.4) * r, 4, r * 0.4); } ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = ra(P[1], 0.18); ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, TAU); ctx.fill(); ctx.scale(1, 1 / 0.42); ctx.translate(-x, -y); glow(ctx, '#ffffff', x, y, r * 0.5, 0.8); },
  skCrescent(ctx, p, x, y, z, I, T, sd) { const P = I.P, d = Math.sign(p.vx) || 1, h = (p.h || 120) * z * (I.max ? 1.08 : 1), anti = p.k === 'antislash', el = I.el; ctx.translate(x, y); ctx.scale(d, 1);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, anti ? '#ff3a5a' : P[2], h * 0.05, 0, h * 0.7, anti ? 0.5 : 0.55);
    // vệt mờ phía sau
    ctx.globalAlpha = 0.5; rimg(ctx, rayS(anti ? '#ff3a5a' : P[1]), 0, -h * 0.25, 0, h * 1.2, h * 0.12, 1, 0.5); rimg(ctx, rayS(anti ? '#ff3a5a' : P[1]), 0, h * 0.25, 0, h * 1.2, h * 0.12, 1, 0.5); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = anti ? 'rgba(14,8,20,0.95)' : el === 'earth' ? ra(P[2], 0.95) : el === 'dark' ? ra(P[3], 0.92) : el === 'blood' ? ra(P[2], 0.9) : ra(P[2], 0.62);
    ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.5, 0, -h * 0.1, h / 2); ctx.quadraticCurveTo(h * 0.14, 0, -h * 0.1, -h / 2); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = ra(anti ? '#ff3a5a' : P[1], 0.35); ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.14, 0, -h * 0.1, h / 2); ctx.quadraticCurveTo(-h * 0.34, 0, -h * 0.1, -h / 2); ctx.fill();
    ctx.strokeStyle = anti ? '#ff5a72' : P[0]; ctx.lineWidth = Math.max(1.6, 2.6 * z); ctx.beginPath(); ctx.moveTo(-h * 0.1, -h / 2); ctx.quadraticCurveTo(h * 0.5, 0, -h * 0.1, h / 2); ctx.stroke();
    // chất liệu dọc mép ngoài
    for (let i = 1; i < 6; i++) { const t = i / 6, mx = 2 * (1 - t) * t * h * 0.5 - h * 0.1 * ((1 - t) * (1 - t) + t * t), my = -h / 2 + h * t, out = Math.atan2(my * 0.6, h * 0.5);
      switch (el) {
        case 'fire': tongue(ctx, P, mx - h * 0.05, my, Math.PI + out * 0.5 - 0.3 * Math.sign(my) + Math.sin(T * 25 + i) * 0.15, h * 0.32, 0.8); break;
        case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, mx, my, out * 0.8, h * (0.16 + (i % 2) * 0.08), 1); ctx.globalCompositeOperation = 'lighter'; break;
        case 'earth': ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS(i % 3, P[2]), mx + h * 0.02, my, i, h * 0.13, h * 0.13, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; break;
        case 'dark': if (i % 2) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.55; ctx.drawImage(puffS(P[3]), mx - h * 0.35, my - h * 0.12, h * 0.24, h * 0.24); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; } break;
        case 'venom': ctx.drawImage(bubS(P[1]), mx - h * 0.1 - Math.sin(T * 6 + i) * h * 0.05, my - h * 0.04, h * 0.08, h * 0.08); break;
        case 'water': if (Math.random() < this._dt * 10) this.sp('drop', p.x - d * h * 0.1 / z, p.y + (my / z), -d * 60, -120, 0.4, P[1], 2, 1200); break;
      } }
    if (el === 'bolt') { const rr = srandF(((T * 30) | 0) + sd * 9); ctx.beginPath(); jag(ctx, rr, -h * 0.1, -h / 2, h * 0.4, -h * 0.05, 5, h * 0.06); jag(ctx, rr, h * 0.4, h * 0.05, -h * 0.1, h / 2, 5, h * 0.06); ctx.strokeStyle = ra(P[1], 0.9); ctx.lineWidth = 1.6; ctx.stroke(); }
    if (el === 'light') { ctx.globalAlpha = 0.7; for (let i = 0; i < 3; i++) rimg(ctx, rayS('#ffffff'), h * 0.3, (i - 1) * h * 0.25, Math.PI, h * 0.6, h * 0.06, 0, 0.5); ctx.globalAlpha = 1; }
    if (anti) { ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.5; ctx.drawImage(puffS('#100818'), -h * (0.3 + i * 0.15), -h * 0.35 + i * h * 0.25, h * 0.3, h * 0.3); } ctx.globalAlpha = 1; }
    ctx.scale(d, 1); ctx.translate(-x, -y); },
  skTornado(ctx, p, x, y, z, I, T, sd) { const P = I.P, h = (p.h || 170) * z, w = (p.w || 70) * z, el = I.el, dk = el === 'dark' || el === 'earth'; ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y, h * 0.55, 0.35);
    ctx.globalCompositeOperation = 'source-over'; // thân lốc: vệt màu đậm (đọc rõ trên nền sáng) rồi viền sáng cộng màu
    for (let i = 0; i < 10; i++) { const u = i / 9, yy = y + h / 2 - u * h, ww = w * (0.22 + u * 0.78) / 2, cx = x + Math.sin(T * 10 + i) * 8 * z, a0 = T * 12 + i; ctx.strokeStyle = ra(i % 2 ? P[2] : P[3], 0.25 + u * 0.3); ctx.lineWidth = (3 + u * 5) * Math.max(0.7, z); ctx.beginPath(); ctx.ellipse(cx, yy, ww, ww * 0.28, 0, a0, a0 + 4.4); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) { const u = i / 9, yy = y + h / 2 - u * h, ww = w * (0.22 + u * 0.78) / 2, cx = x + Math.sin(T * 10 + i) * 8 * z, a0 = T * 12 + i; ctx.strokeStyle = ra(P[1], 0.25 + u * 0.35); ctx.lineWidth = (1 + u * 1.6) * Math.max(0.7, z); ctx.beginPath(); ctx.ellipse(cx, yy - 1.5 * z, ww, ww * 0.28, 0, a0 + 0.4, a0 + 3.2); ctx.stroke(); }
    if (dk) { ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { const u = ((T * 0.9 + i / 4) % 1), yy = y + h / 2 - u * h, ww = w * (0.22 + u * 0.78) / 2, a = T * 9 + i * 1.6; ctx.globalAlpha = 0.5 * Math.sin(u * Math.PI); ctx.drawImage(puffS(P[3]), x + Math.cos(a) * ww - ww * 0.5, yy - ww * 0.5, ww, ww); } ctx.globalAlpha = 1; }
    // vật bị cuốn theo: lửa, mảnh băng, đá, giọt nước, tia sét…
    for (let i = 0; i < 6; i++) { const u = ((T * 0.7 + i / 6 + sd) % 1), yy = y + h / 2 - u * h, ww = w * (0.22 + u * 0.78) / 2, a = T * 11 + i * 2.3, cx = x + Math.cos(a) * ww, cy = yy + Math.sin(a) * ww * 0.28, back = Math.sin(a) < 0, al = Math.sin(u * Math.PI) * (back ? 0.5 : 1);
      switch (el) {
        case 'fire': ctx.globalCompositeOperation = 'lighter'; tongue(ctx, P, cx, cy, -Math.PI / 2 - Math.cos(a) * 0.6, 26 * z, al); break;
        case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, cx, cy, a * 2, 16 * z, al); break;
        case 'earth': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al; rimg(ctx, rockS(i % 3, P[2]), cx, cy, a * 3, 12 * z, 12 * z, 0.5, 0.5); ctx.globalAlpha = 1; break;
        case 'water': case 'venom': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(bubS(P[1]), cx - 5 * z, cy - 5 * z, 10 * z, 10 * z); ctx.globalAlpha = 1; break;
        case 'bolt': if (i < 2) { ctx.globalCompositeOperation = 'lighter'; const rr = srandF(((T * 30) | 0) + i * 7); ctx.beginPath(); jag(ctx, rr, cx, cy, x + (rr() - 0.5) * w, cy - 30 * z, 4, 10 * z); ctx.strokeStyle = ra('#ffffff', al); ctx.lineWidth = 1.4; ctx.stroke(); } break;
        default: ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], cx, cy, 6 * z, al);
      } }
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = ((T * 1.7 + i * 0.25) % 1), yy = y + h / 2 - u * h, ww = w * (0.22 + u * 0.78) / 2, a = T * 16 + i * 1.6; ctx.moveTo(x + Math.cos(a) * ww, yy + Math.sin(a) * ww * 0.28); ctx.lineTo(x + Math.cos(a + 0.5) * ww, yy + Math.sin(a + 0.5) * ww * 0.28); } ctx.stroke();
    if (Math.random() < this._dt * 12) this.sp('dust', p.x + (Math.random() - 0.5) * (p.w || 70), -4, (Math.random() - 0.5) * 120, -60, 0.5, el === 'fire' ? '#3a3036' : this.dustC(), 10, 0); },
  skBeam(ctx, p, x, y, z, I, T) { const P = I.P, A = I.anime, el = I.el, d = p.face || 1, fade = Math.min(1, p.life * 5), L = p.len * z, omega = p.k === 'omega', w = p.w * z * (0.88 + Math.sin(T * 40) * 0.07) * (I.max ? 1.08 : 1);
    if (A === 'spear13') { // lưỡi kiếm vươn dài
      ctx.translate(x, y); ctx.scale(d, 1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade; ctx.drawImage(beamS('#c8d8ff'), 0, -w * 1.4, L, w * 2.8); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#e8eef8'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -3 * z); ctx.lineTo(L - 16 * z, -3 * z); ctx.lineTo(L, 0); ctx.lineTo(L - 16 * z, 3 * z); ctx.lineTo(0, 3 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(0, -1.2 * z, L - 16 * z, 1.2 * z); ctx.globalAlpha = 1; ctx.scale(d, 1); ctx.translate(-x, -y); return; }
    ctx.translate(x, y); ctx.scale(d, 1); ctx.globalCompositeOperation = 'lighter';
    const c1 = A === 'cero' ? '#ff2a4a' : P[2], c2 = A === 'cero' ? '#ff8a9a' : P[1];
    glow(ctx, c1, 0, 0, w * 2.2, 0.85 * fade); glow(ctx, c1, L, 0, w * 1.8, 0.8 * fade);
    if (I.max || omega) { ctx.globalAlpha = 0.3 * fade; ctx.drawImage(beamS(c1), w * 0.5, -w * 1.4, Math.max(0, L - w * 0.5), w * 2.8); glow(ctx, c1, w * 0.3, 0, w * 2.6, 0.5 * fade); ctx.globalAlpha = 1; ctx.strokeStyle = ra(c2, 0.5 * fade); ctx.lineWidth = 1.5 * z; for (let s2 = -1; s2 <= 1; s2 += 2) { ctx.beginPath(); for (let px = 0; px <= L; px += 12 * z) ctx.lineTo(px, s2 * w * (1.05 + Math.sin(px / (40 * z) - T * 18) * 0.15)); ctx.stroke(); } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.7 * fade; ctx.drawImage(beamS(c1), 0, -w * 1.05, L, w * 2.1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75 * fade; ctx.drawImage(beamS(c2), 0, -w * 0.5, L, w * 1.0); ctx.globalAlpha = 1;
    // lõi tối cho Ám / Hư Thiểm / Hư Thức
    if ((el === 'dark' && A !== 'purple') || A === 'cero') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ra(A === 'cero' ? '#2a0008' : P[3], 0.7 * fade); ctx.fillRect(0, -w * 0.16, L, w * 0.32); ctx.globalCompositeOperation = 'lighter'; }
    else { ctx.fillStyle = ra('#ffffff', 0.9 * fade); ctx.fillRect(0, -w * 0.11, L, w * 0.22); }
    const n = Math.min(14, Math.ceil(L / (46 * z))), sp = 46 * z, sh = (T * 700 * z) % sp;
    if (A === 'purple') { ctx.lineWidth = 3 * z; for (let s2 = 0; s2 < 2; s2++) { ctx.strokeStyle = ra(s2 ? '#5a8aff' : '#ff4a4a', 0.7 * fade); ctx.beginPath(); for (let px = 0; px <= L; px += 10 * z) ctx.lineTo(px, Math.sin(px / (50 * z) - T * 26 + s2 * Math.PI) * w * 0.7 * Math.min(1, px / (80 * z))); ctx.stroke(); } }
    else switch (A === 'galick' || A === 'laxus' ? 'bolt' : A === 'makanko' ? 'drill' : el) {
      case 'fire': for (let i = 0; i < n; i++) { const px = i * sp + sh, f = Math.sin(T * 30 + i * 1.3); if (px > L) break; tongue(ctx, P, px, -w * 0.35, -Math.PI / 2 - 0.9 + f * 0.2, w * (0.9 + f * 0.25), 0.75 * fade); tongue(ctx, P, px + sp * 0.5, w * 0.35, Math.PI / 2 + 0.9 - f * 0.2, w * (0.8 - f * 0.2), 0.6 * fade); } break;
      case 'ice': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < n; i++) { const px = i * sp + sp * 0.3; if (px > L) break; const s2 = (i * 37 % 10) / 10; cryst(ctx, I, px, -w * 0.3, -Math.PI / 2 - 0.5 + s2, w * (0.6 + s2 * 0.5), fade); cryst(ctx, I, px + sp * 0.5, w * 0.3, Math.PI / 2 + 0.4 - s2 * 0.8, w * (0.5 + s2 * 0.4), fade); } ctx.globalCompositeOperation = 'lighter'; break;
      case 'bolt': { const rr = srandF(((T * 30) | 0) * 3 + 1); ctx.beginPath(); for (let i = 0; i < 3; i++) jag(ctx, rr, 0, (rr() - 0.5) * w * 0.4, L, (rr() - 0.5) * w * 0.4, Math.max(4, n * 2), w * 0.5); ctx.strokeStyle = ra(c2, 0.7 * fade); ctx.lineWidth = 2.6 * z; ctx.stroke(); ctx.strokeStyle = ra('#ffffff', fade); ctx.lineWidth = 1.2; ctx.stroke(); break; }
      case 'wind': case 'drill': case 'ki': { ctx.lineWidth = (A === 'makanko' ? 2.6 : 2) * z; if (el === 'wind') ctx.globalCompositeOperation = 'source-over'; for (let s = 0; s < 2; s++) { ctx.strokeStyle = el === 'wind' ? ra(s ? P[3] : P[2], 0.55 * fade) : ra(s ? c2 : '#ffffff', 0.8 * fade); ctx.beginPath(); for (let px = 0; px <= L; px += 8 * z) { const ph = px / (A === 'makanko' ? 28 * z : 60 * z) - T * 30 + s * Math.PI; ctx.lineTo(px, Math.sin(ph) * w * (A === 'makanko' ? 0.9 : 0.55)); } ctx.stroke(); } break; }
      case 'earth': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < n; i++) { const px = (i * sp + sh * 2) % Math.max(1, L), py = ((i * 53) % 9 - 4) / 4 * w * 0.45; rimg(ctx, rockS(i % 3, P[2]), px, py, T * 8 + i, w * 0.45, w * 0.45, 0.5, 0.5); } ctx.globalCompositeOperation = 'lighter'; break;
      case 'water': ctx.lineWidth = 2 * z; for (let s = -1; s <= 1; s += 2) { ctx.strokeStyle = ra(s < 0 ? '#ffffff' : P[1], 0.8 * fade); ctx.beginPath(); for (let px = 0; px <= L; px += 10 * z) ctx.lineTo(px, s * w * (0.42 + Math.sin(px / (24 * z) - T * 24) * 0.12)); ctx.stroke(); } break;
      case 'dark': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < n; i++) { const px = i * sp + sh, sy = i % 2 ? -1 : 1; if (px > L) break; ctx.globalAlpha = 0.5 * fade; ctx.drawImage(puffS(P[3]), px - w * 0.5, sy * w * 0.45 - w * 0.5, w, w); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; break;
      case 'light': ctx.globalAlpha = 0.7 * fade; for (let i = 0; i < 4; i++) rimg(ctx, rayS('#ffffff'), L, 0, i * Math.PI / 2 + T * 2, w * 2.4, w * 0.25, 0, 0.5); ctx.globalAlpha = 1; break;
      case 'venom': for (let i = 0; i < n; i++) { const px = (i * sp + sh * 1.5) % Math.max(1, L), py = Math.sin(i * 2.3 + T * 5) * w * 0.4, R = w * (0.15 + (i % 3) * 0.06); ctx.drawImage(bubS(P[1]), px - R, py - R, R * 2, R * 2); } break;
      case 'blood': ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ra(P[2], 0.9 * fade); for (let i = 0; i < n; i++) { const px = i * sp + sp * 0.4; if (px > L) break; diamond(ctx, px, (i % 2 ? -1 : 1) * w * 0.3, (i % 2 ? -1 : 1) * 2.2, w * 0.5, w * 0.08); } ctx.globalCompositeOperation = 'lighter'; break;
    }
    // miệng chưởng: vòng tụ khí quay + điểm chạm loé
    ctx.strokeStyle = ra(c2, 0.7 * fade); ctx.lineWidth = 2 * z; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(w * 0.2 + i * w * 0.5, 0, w * 0.25, w * (0.9 - i * 0.2), 0, T * 10 + i, T * 10 + i + 4); ctx.stroke(); }
    glow(ctx, '#ffffff', 0, 0, w * 0.8, fade); glow(ctx, '#ffffff', L, 0, w * 0.75, fade);
    if (omega) { const R = w * (0.9 + Math.sin(T * 20) * 0.06); glow(ctx, c1, L, 0, R * 2.2, 0.8 * fade); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ra(A === 'purple' ? '#1a0630' : P[3], 0.65 * fade); ctx.beginPath(); ctx.arc(L, 0, R * 0.7, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 3 * z; for (let i = 0; i < 3; i++) { ctx.strokeStyle = ra(i === 0 ? '#ff5a5a' : i === 1 ? '#5a8aff' : '#e0c8ff', 0.7 * fade); ctx.beginPath(); ctx.arc(L, 0, R * (0.75 + i * 0.12), T * (8 + i * 3) * (i % 2 ? -1 : 1), T * (8 + i * 3) * (i % 2 ? -1 : 1) + 3.6); ctx.stroke(); } }
    ctx.scale(d, 1); ctx.translate(-x, -y);
    if (p.len > 40 && Math.random() < this._dt * (omega ? 50 : 26)) { const ex = p.x + d * p.len; this.elSpark(ex, p.y + (Math.random() - 0.5) * p.w, I, d * 100, -100, p.w * 0.3); if (Math.random() < 0.5) this.sp('mote', ex, p.y + (Math.random() - 0.5) * p.w, d * (120 + Math.random() * 200), (Math.random() - 0.5) * 300, 0.3, c2, 2, 0); } },
  skDash(ctx, p, x, y, z, I, T, sd) { const P = I.P, A = I.anime, d = Math.sign(p.vx || (p.owner && p.owner.face) || 1), r = p.r * z * (p.k === 'kick' ? 1.3 : 1), el = I.el; ctx.globalCompositeOperation = 'lighter';
    // vệt tốc độ phía sau
    ctx.globalAlpha = 0.7; for (let i = 0; i < 5; i++) { const o = (i - 2) * r * 0.42; rimg(ctx, rayS(P[1]), x - d * r * 0.3, y + o, d > 0 ? 0 : Math.PI, r * (3.5 + (i % 2) * 1.5), r * 0.3, 1, 0.5); } ctx.globalAlpha = 1;
    if (A === 'thunderbr' || p.k === 'raikiri') { const rr = srandF(((T * 30) | 0) + sd * 13); ctx.beginPath(); for (let i = 0; i < 3; i++) jag(ctx, rr, x + d * r, y + (rr() - 0.5) * r, x - d * r * 7, y + (rr() - 0.5) * r * 2.5, 7, r * 0.6); ctx.strokeStyle = ra(P[1], 0.75); ctx.lineWidth = 3 * z; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3; ctx.stroke(); glow(ctx, P[1], x, y, r * 2.6, 0.7); glow(ctx, '#ffffff', x + d * r * 0.4, y, r * 0.8, 1); return; }
    if (A === 'waterbr') { ctx.lineCap = 'round'; glow(ctx, P[2], x, y, r * 2.4, 0.4); ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) { const R = r * (1.1 + i * 0.35), a0 = T * 14 + i * 2; ctx.strokeStyle = ra(i ? P[2] : '#1a6ad8', 0.85 - i * 0.15); ctx.lineWidth = (9 - i * 2) * z; ctx.beginPath(); ctx.ellipse(x - d * i * r * 0.3, y, R * 1.3, R, 0, a0, a0 + 4); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6 * z; ctx.stroke(); }
      for (let i = 0; i < 4; i++) { const a = T * 14 + i * 1.6; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.15, 2.4 * z, 0, TAU); ctx.fill(); } ctx.globalCompositeOperation = 'lighter';
      if (Math.random() < this._dt * 40) this.sp('drop', p.x - d * 20, p.y + (Math.random() - 0.5) * 60, -d * 150, -200, 0.5, '#bfe8ff', 2.4, 1300); return; }
    if (A === 'rock') { glow(ctx, '#ffd34e', x + d * r * 0.4, y, r * 2.6, 0.9); glow(ctx, '#ffffff', x + d * r * 0.5, y, r, 1); ctx.strokeStyle = 'rgba(255,230,140,0.8)'; ctx.lineWidth = 2.4 * z; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + d * r * 0.5, y, r * (1.2 + ((T * 5 + i / 3) % 1) * 1.2), 0, TAU); ctx.stroke(); } return; }
    if (p.k === 'kick') { glow(ctx, P[2], x, y, r * 1.8, 0.4); ctx.strokeStyle = ra(P[1], 0.7); ctx.lineWidth = 3 * z; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, y, r * (1 - i * 0.2), r * 0.5, 0, T * 20 + i, T * 20 + i + 4); ctx.stroke(); } if (el !== 'ki') this.elOrb(ctx, x + d * r * 0.4, y, r * 0.35, I, T, d, 0, sd); return; }
    // khối cầu bọc thân (Xung Kích) + vòng lửa mặt trời cho chiêu múa kiếm lửa
    const ro = r * (p.big ? 1.5 : 1.8), ox = x - d * ro * 0.35; this.elOrb(ctx, ox, y, ro, I, T, d, 0, sd); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], 0.45); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(ox, y, ro * 1.25, d > 0 ? -1.2 : Math.PI - 1.2, d > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
    if (A === 'sunbr' || A === 'flamebr' || p.big) { ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 12; i++) { const a = T * (A === 'flamebr' ? -9 : 9) + i / 12 * TAU, L = ro * (0.9 + (i % 3) * 0.25); ctx.globalAlpha = 0.9; rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#d8401a'), ox + Math.cos(a) * ro * 1.15, y + Math.sin(a) * ro * 1.15, a + Math.PI / 2 + (A === 'flamebr' ? -1 : 1) * 0.9, L * 0.55, L, 0.5, 50 / 64); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[0], 0.7); ctx.lineWidth = 2.5 * z; ctx.beginPath(); ctx.arc(ox, y, ro * 1.15, 0, TAU); ctx.stroke(); }
    else { ctx.strokeStyle = ra(P[0], 0.6); ctx.lineWidth = 1.6 * z; ctx.beginPath(); ctx.arc(x, y, r * 1.2, T * 12, T * 12 + 4); ctx.stroke(); }
    if (Math.random() < this._dt * 30) this.elSpark(p.x - d * p.r, p.y + (Math.random() - 0.5) * p.r, I, -d * 200, -40, p.r * 0.5); },
  skDragon(ctx, p, WX, WY, z, I, T) { const s = p.seg, n = s.length >> 1; if (n < 4) return; const P = I.P, el = I.el, solid = el === 'earth' || el === 'dark' || el === 'blood' || el === 'venom', d = Math.sign(p.vx) || 1;
    const X = this._dX || (this._dX = []), Y = this._dY || (this._dY = []); X.length = Y.length = 0; for (let i = 0; i < n; i++) { X.push(WX(s[i * 2])); Y.push(WY(s[i * 2 + 1])); } X.push(WX(p.x) - d * 10 * z); Y.push(WY(p.y));
    const m = X.length, Wd = (i) => (6 + (i / (m - 1)) * 24) * z * I.K;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
    for (let i = 2; i < m; i += 3) glow(ctx, P[2], X[i], Y[i], Wd(i) * 2.8, solid ? 0.3 : 0.45);
    // thân thon dần về đuôi: lưng màu chính, bụng sáng, sống lưng
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 1; i < m; i++) { ctx.strokeStyle = ra(solid ? P[3] : P[2], solid ? 1 : 0.9); ctx.lineWidth = Wd(i) * 2 + 3; ctx.beginPath(); ctx.moveTo(X[i - 1], Y[i - 1]); ctx.lineTo(X[i], Y[i]); ctx.stroke(); }
    for (let i = 1; i < m; i++) { ctx.strokeStyle = ra(solid ? P[2] : P[1], 1); ctx.lineWidth = Wd(i) * 2 - 1; ctx.beginPath(); ctx.moveTo(X[i - 1], Y[i - 1]); ctx.lineTo(X[i], Y[i]); ctx.stroke(); }
    for (let i = 1; i < m; i++) { ctx.strokeStyle = ra(solid ? P[1] : '#ffffff', solid ? 0.55 : 0.8); ctx.lineWidth = Wd(i) * 0.7; ctx.beginPath(); ctx.moveTo(X[i - 1], Y[i - 1] + Wd(i - 1) * 0.45); ctx.lineTo(X[i], Y[i] + Wd(i) * 0.45); ctx.stroke(); }
    ctx.strokeStyle = ra(P[3], solid ? 0.5 : 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 2; i < m - 1; i++) { const w2 = Wd(i) * 0.8, ax = X[i] - X[i - 1], ay = Y[i] - Y[i - 1], al = Math.hypot(ax, ay) || 1, nx = -ay / al, ny = ax / al; ctx.moveTo(X[i] - nx * w2 - ax / al * w2 * 0.4, Y[i] - ny * w2 - ay / al * w2 * 0.4); ctx.quadraticCurveTo(X[i] + ax / al * w2 * 0.3, Y[i] + ay / al * w2 * 0.3, X[i] + nx * w2 - ax / al * w2 * 0.4, Y[i] + ny * w2 - ay / al * w2 * 0.4); } ctx.stroke();
    // vây / gai lưng theo hệ
    for (let i = 2; i < m - 1; i += 2) { const x = X[i], y = Y[i] - Wd(i) * 0.9, a = -Math.PI / 2 - d * 0.7;
      if (el === 'fire') { ctx.globalCompositeOperation = 'lighter'; tongue(ctx, P, x, y + Wd(i) * 0.3, a + Math.sin(T * 20 + i) * 0.2, Wd(i) * 2.4, 0.8); ctx.globalCompositeOperation = 'source-over'; }
      else if (el === 'ice') cryst(ctx, I, x, y + 3 * z, a, Wd(i) * 1.6, 1);
      else { ctx.fillStyle = solid ? P[3] : P[1]; diamond(ctx, x - d * Wd(i) * 0.3, y, a, Wd(i) * 0.8, Wd(i) * 0.2); } }
    if (el === 'bolt') { ctx.globalCompositeOperation = 'lighter'; const rr = srandF(((T * 30) | 0) + 5); ctx.beginPath(); for (let i = 2; i < m - 1; i += 3) jag(ctx, rr, X[i], Y[i], X[i] + (rr() - 0.5) * 90 * z, Y[i] + (rr() - 0.5) * 90 * z, 4, 10 * z); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke(); }
    if (el === 'water' || el === 'ice') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5 * z; ctx.beginPath(); for (let i = 1; i < m; i++) ctx.lineTo(X[i], Y[i] - Wd(i) * 0.45); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    // đầu rồng
    const x = WX(p.x), y = WY(p.y); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x, y, 56 * z, 0.6); ctx.globalCompositeOperation = 'source-over'; ctx.translate(x, y); ctx.scale(d * 1.3 * I.K, 1.3 * I.K);
    ctx.fillStyle = P[2]; ctx.strokeStyle = solid ? OUT : ra(P[3], 0.85); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-16 * z, -16 * z); ctx.quadraticCurveTo(14 * z, -20 * z, 34 * z, -8 * z); ctx.lineTo(46 * z, -2 * z); ctx.lineTo(30 * z, 3 * z); ctx.lineTo(42 * z, 12 * z + Math.sin(T * 14) * 4 * z); ctx.lineTo(14 * z, 12 * z); ctx.quadraticCurveTo(-6 * z, 18 * z, -16 * z, 10 * z); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P[0]; ctx.beginPath(); ctx.moveTo(-4 * z, -16 * z); ctx.quadraticCurveTo(-20 * z, -30 * z, -34 * z, -30 * z); ctx.quadraticCurveTo(-18 * z, -22 * z, 6 * z, -15 * z); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = ra(P[0], 0.8); ctx.lineWidth = 1.6 * z; ctx.beginPath(); ctx.moveTo(40 * z, 0); ctx.quadraticCurveTo(52 * z, 10 * z, 46 * z + Math.sin(T * 8) * 6 * z, 26 * z); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffffff', 16 * z, -7 * z, 7 * z, 1); if (el === 'fire' || el === 'ki') tongue(ctx, P, 46 * z, 4 * z, 0, 28 * z, 0.8);
    ctx.scale(1 / (d * 1.3 * I.K), 1 / (1.3 * I.K)); ctx.translate(-x, -y); ctx.globalCompositeOperation = 'source-over';
    if (Math.random() < this._dt * 30) this.elSpark(p.x - d * 30, p.y + (Math.random() - 0.5) * 30, I, -d * 80, -60, 14); },
  skWell(ctx, p, x, y, z, I, T) { const P = I.P, A = I.anime, r = 70 * z * (1 + Math.sin(T * 10) * 0.05) * (I.max ? 1.25 : 1); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y, r * 1.5, 0.55);
    ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a0 = -T * (A === 'kamui' ? 5 : 8) + i * TAU / 6; ctx.strokeStyle = ra(i % 2 ? P[1] : P[2], 0.6); ctx.lineWidth = (3 - i * 0.3) * z; ctx.beginPath(); for (let j = 0; j <= 12; j++) { const t = j / 12, R = r * (1.3 - t * 1.1), a = a0 + t * 3.2; ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R * (A === 'kamui' ? 1 : 0.9)); } ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(6,2,14,0.92)'; ctx.beginPath(); ctx.arc(x, y, r * 0.32, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[0], 0.9); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, TAU); ctx.stroke(); glow(ctx, P[1], x, y, r * 0.5, 0.35);
    if (Math.random() < this._dt * 36) { const a = Math.random() * TAU; this.sp('mote', p.x + Math.cos(a) * 130, p.y + Math.sin(a) * 130, -Math.cos(a) * 280, -Math.sin(a) * 280, 0.45, P[1], 2, 0); } },
  // ---------- sự kiện của chiêu: tụ khí, cột trời, bộc phá, trúng đòn ----------
  skEvent(e, b) { const R = Math.random, q = this.quality; if (!this.ck) { this.ck = new Map(); this.fsk = new Map(); this.hT = new Map(); }
    switch (e.k) {
      case 'cast': { const I = skInfo(e.id); if (!I) return false; this.ck.set(hexOf(e.c), e.id); this.fsk.set(e.f, e.id); if ((SKILL[e.id] || {}).t === 'blink') return false; const big = I.max || I.ult, tt = Math.max(0.12, e.t);
        this.fx.push({ t: 'chg', f: e.f, I, life: tt + 0.02, l0: tt + 0.02, big, x: e.x, y: e.y });
        if (big) { this.fx.push({ t: 'dim', life: tt + 0.5, l0: tt + 0.5, k: I.ult ? 0.42 : 0.3 }); this.fx.push({ t: 'rune', f: e.f, x: e.x, I, life: tt + 0.6, l0: tt + 0.6 }); }
        return false; }
      case 'bolt': { const I = this.ckI(e.c); if (!I || I.el === 'bolt' && !I.anime && !I.max) return false; if (I.anime === 'sixrods') { this.fx.push({ t: 'rods', x: e.x, life: 1.2, l0: 1.2, I }); this.flash = 0.06; this.flashC = '#fff6c8'; return true; }
        if (I.el === 'bolt') return false; this.pillar(e.x, e.w || 80, I); return true; }
      case 'blackfire': { const I = this.ckI(e.c); if (I && I.anime === 'coffin2') { this.fx.push({ t: 'casket', x: e.x, life: 1.6, l0: 1.6, w: e.w || 110 }); for (let i = 0; i < 6; i++) this.sp('wisp', e.x + (R() - 0.5) * 90, -R() * 160, (R() - 0.5) * 60, -40, 0.9, '#0c0614', 20, 0); this.shake = Math.max(this.shake, 6); return true; } return false; }
      case 'wave': { const I = this.ckI(e.c); if (!I) return false; if (I.anime === 'timestop') { this.fx.push({ t: 'tstop', x: e.x, y: e.y, life: 2.6, l0: 2.6, r: e.r }); this.flash = 0.15; this.flashC = '#fffbe0'; return true; }
        if (e.kind && e.kind !== 'repel') return false; this.fx.push({ t: 'nova', x: e.x, y: e.y, r: e.r, I, life: 0.7, l0: 0.7, red: I.anime === 'red' });
        const n = q ? 14 : 7; for (let i = 0; i < n; i++) { const a = R() * TAU, s = e.r * (1.2 + R() * 1.2); this.elSpark(e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30, I, Math.cos(a) * s, Math.sin(a) * s * 0.6, 12); }
        if (I.el === 'earth' || I.el === 'water' || I.max) this.groundHit(e.x, I.max ? 1.3 : 0.9, null); if (I.max || I.ult) { this.flash = 0.08; this.flashC = I.P[1]; } return true; }
      case 'boom': { const I = this.ckI(e.c); if (I && I.el !== 'fire' && I.el !== 'ki') { this.fx.push({ t: 'skhit', x: e.x, y: e.y, I, s: Math.max(1.2, (e.r || 90) / 70), life: 0.45, l0: 0.45, a: R() * TAU }); } return false; }
      case 'spike': { const I = this.ckI(e.c); if (I && I.anime === 'halfhalf') { this._hh = (this._hh || 0) + 1; if (this._hh % 2) { this.fx.push({ t: 'pillar', x: e.x, w: 46, I: skInfo('hoa_tru'), life: 0.6, l0: 0.6, small: 1 }); for (let i = 0; i < 4; i++) this.sp('ember', e.x + (R() - 0.5) * 30, -20, (R() - 0.5) * 120, -300 - R() * 200, 0.6, '#ffb04a', 2, 300); return true; } } return false; }
      case 'pop': { const I = this.ckI(e.c); if (!I) return false; this.fx.push({ t: 'skhit', x: e.x, y: Math.min(e.y, -6), I, s: 0.75 * I.K, life: 0.3, l0: 0.3, a: R() * TAU, d: 1 }); for (let i = 0; i < (q ? 4 : 2); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.2, v = 150 + R() * 250; this.elSpark(e.x, Math.min(e.y, -6), I, Math.cos(a) * v, Math.sin(a) * v, 8); } return true; }
      case 'slashfx': { const I = this.ckI(e.c); if (I && I.anime === 'asura') { for (let k = -1; k <= 1; k++) this.fx.push({ t: 'cut', x: e.x, y: e.y + k * 22, a: (R() - 0.5) * 0.6 + k * 0.35, d: e.d || 1, life: 0.3, l0: 0.3, s: e.big ? 2.2 : 1.7, c: k ? '#9ad89a' : '#ffffff' }); return true; } return false; }
      case 'hit': { if (!e.sk) return false; const I = skInfo(e.sk); if (!I) return false; const tk = this.hT.get(e.sk) || -9; if (this.time - tk < 0.07) return false; this.hT.set(e.sk, this.time);
        const s = (e.big ? 1.25 : 0.85) * I.K; this.fx.push({ t: 'skhit', x: e.x, y: e.y, I, s, life: 0.36 * Math.min(1.4, s), l0: 0.36 * Math.min(1.4, s), a: R() * TAU, d: e.dir || 1 });
        const n = Math.round((q ? 6 : 3) * s); for (let i = 0; i < n; i++) { const a = (e.dir > 0 ? 0 : Math.PI) + (R() - 0.5) * 2.4, v = 150 + R() * 350; this.elSpark(e.x, e.y, I, Math.cos(a) * v, Math.sin(a) * v - 80, 10); }
        if (I.anime === 'blackflash') { this.fx.push({ t: 'bflash', x: e.x, y: e.y, life: 0.35, l0: 0.35, seed: R() * 99 }); this.flash = 0.06; this.flashC = '#ff2a4a'; this.shake = Math.max(this.shake, 8); }
        if (I.max && e.big) { this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.35, l0: 0.35, r: 120, c: I.P[1] }); this.kick((e.dir || 1) * 4, 2); }
        return false; }
    }
    return false; },
  ckI(c) { const id = this.ck && this.ck.get(hexOf(c)); return id ? skInfo(id) : null; },
  pillar(x, w, I) { const R = Math.random, P = I.P; this.fx.push({ t: 'pillar', x, w, I, life: 0.9 * (I.max ? 1.2 : 1), l0: 0.9 * (I.max ? 1.2 : 1) }); this.fx.push({ t: 'pillarB', x, w, I, life: 1.4, l0: 1.4 });
    this.flash = Math.max(this.flash, 0.05); this.flashC = P[1]; this.kick(0, 4);
    for (let i = 0; i < (this.quality ? 12 : 6); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.4, s = 250 + R() * 500; this.elSpark(x + (R() - 0.5) * w * 0.5, -8, I, Math.cos(a) * s, Math.sin(a) * s, 14); }
    if (I.el === 'earth' || I.el === 'ice' || I.el === 'blood') this.groundHit(x, 0.9, null);
    if (I.el !== 'light' && I.el !== 'wind') this.fx.push({ t: 'scorch', x, life: 1.6, l0: 1.6, s: 0.55 }); },
  // ---------- vẽ hiệu ứng chiêu (gọi từ drawFx) ----------
  skFx(ctx, e, WX, WY, z, u, q, b) {
    switch (e.t) {
      case 'dim': { const k = Math.min(1, u * 6) * Math.min(1, (e.life) / 0.35); ctx.fillStyle = ra('#06020e', e.k * k); ctx.fillRect(-100, -100, 6000, 4000); break; }
      case 'rune': { const f = b.f.find((f2) => f2.id === e.f), x = WX(f ? f.x : e.x), y = WY(f ? f.y : 0), P = e.I.P, R = 120 * z * easeO(Math.min(1, u * 3)), a = Math.min(1, (e.life) / 0.3); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * a; ctx.drawImage(glowS(P[2]), x - R * 1.4, y - R * 0.45, R * 2.8, R * 0.9); ctx.globalAlpha = 1; ctx.translate(x, y); ctx.scale(1, 0.26); ctx.strokeStyle = ra(P[1], 0.85 * a); ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.stroke(); ctx.rotate(-this.time * 1.6);
        ctx.beginPath(); for (let k = 0; k < 24; k++) { const an = k / 24 * TAU; ctx.moveTo(Math.cos(an) * R * 0.86, Math.sin(an) * R * 0.86); ctx.lineTo(Math.cos(an) * R * (k % 3 ? 0.92 : 1), Math.sin(an) * R * (k % 3 ? 0.92 : 1)); } ctx.stroke();
        ctx.beginPath(); for (let k = 0; k <= 8; k++) { const an = k * TAU * 3 / 8; ctx.lineTo(Math.cos(an) * R * 0.8, Math.sin(an) * R * 0.8); } ctx.stroke(); break; }
      case 'chg': { const f = b.f.find((f2) => f2.id === e.f); if (!f || f.dead) { e.life = 0; break; } const I = e.I, P = I.P, sc = f.sc, hx = f.x + f.face * 30 * sc, hy = f.y - 96 * sc, x = WX(hx), y = WY(hy), k = Math.min(1, u * 1.15), B = e.big ? 1.6 : 1;
        if (f.st !== 'cast') { // xả chiêu: loé + vòng nổ nhỏ ở tay
          e.life = 0; this.fx.push({ t: 'ring2', x: hx, y: hy, life: 0.16, l0: 0.16, r: 34 * B, c: P[1] }); this.fx.push({ t: 'impact', x: hx, y: hy, life: 0.12, l0: 0.12, s: 0.9 * B, a: f.face > 0 ? 0 : Math.PI, c: P[1] }); if (e.big) { this.shake = Math.max(this.shake, 6); this.flash = Math.max(this.flash, 0.05); this.flashC = P[1]; } break; }
        ctx.globalCompositeOperation = 'lighter'; const R0 = (10 + k * 26) * z * B, fl = 1 + Math.sin(this.time * 40) * 0.08; glow(ctx, P[2], x, y, R0 * 2.4 * fl, 0.55 + k * 0.3); glow(ctx, P[1], x, y, R0 * fl, 0.9); glow(ctx, '#ffffff', x, y, R0 * 0.45, k);
        ctx.strokeStyle = ra(P[1], 0.5 + k * 0.4); ctx.lineWidth = 1.6; for (let i = 0; i < 2; i++) { const rr = R0 * (2.4 - k * 1.2) * (1 + i * 0.4), a0 = this.time * (9 + i * 4) * (i ? -1 : 1); ctx.beginPath(); ctx.arc(x, y, rr, a0, a0 + 2.2); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, rr, a0 + Math.PI, a0 + Math.PI + 1.4); ctx.stroke(); }
        if (I.el === 'bolt' && Math.random() < 0.5) { const rr = srandF((this.time * 30) | 0); ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = rr() * TAU; jag(ctx, rr, x, y, x + Math.cos(a) * R0 * 2.2, y + Math.sin(a) * R0 * 2.2, 4, R0 * 0.4); } ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); }
        // hạt hội tụ về tay
        if (Math.random() < this._dt * (e.big ? 60 : 34)) { const a = Math.random() * TAU, d0 = (70 + Math.random() * 60) * B, px = hx + Math.cos(a) * d0, py = hy + Math.sin(a) * d0, el = I.el;
          if (el === 'earth') { const r2 = this.sp('rock', f.x + (Math.random() - 0.5) * 120, -2, (hx - f.x) * 0.5, -260, 0.4, P[2], 2 + Math.random() * 2, 300); r2.vr = 8; }
          else if (el === 'fire') this.sp('ember', px, py + 40, (hx - px) * 2.5, (hy - py) * 2.5 - 40, 0.35, P[1], 1.6, 0);
          else if (el === 'dark') this.sp('wisp', px, py, (hx - px) * 2.6, (hy - py) * 2.6, 0.35, P[3], 8, 0);
          else if (el === 'ice') { const s2 = this.sp('shard', px, py, (hx - px) * 2.6, (hy - py) * 2.6, 0.36, '#e6f8ff', 2.4, 0); s2.vr = 10; }
          else this.sp('mote', px, py, (hx - px) * 2.7, (hy - py) * 2.7, 0.36, P[1], 2, 0); }
        break; }
      case 'pillarB': { const x = WX(e.x), y = WY(0), P = e.I.P, W = e.w * z, k = Math.min(1, e.life / 0.8); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * k; ctx.drawImage(glowS(P[2]), x - W * 1.4, y - W * 0.3, W * 2.8, W * 0.6); ctx.globalAlpha = 1; break; }
      case 'pillar': this.drawPillar(ctx, e, WX, WY, z, u, q); break;
      case 'nova': this.drawNova(ctx, e, WX, WY, z, u, q); break;
      case 'skhit': this.drawSkHit(ctx, e, WX, WY, z, u, q); break;
      case 'rods': { const x = WX(e.x), P = e.I.P; ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const t0 = i * 0.03, k = Math.max(0, Math.min(1, (u * e.l0 - t0) / 0.12)), a = (i % 2 ? -1 : 1) * (0.25 + (i >> 1) * 0.22), yy = WY(-55 - (i >> 1) * 22), L = 70 * z, off = (1 - k) * 260 * z, fa = Math.min(1, e.life / 0.3);
          const cx = x + Math.cos(a) * (i % 2 ? 1 : -1) * (20 * z + off), cy = yy - Math.sin(Math.abs(a)) * off * 0.3; ctx.globalAlpha = fa; rimg(ctx, beamS(P[2]), cx, cy, a, L * 2, 14 * z, 0.5, 0.5); ctx.globalAlpha = 1; } glow(ctx, P[1], x, WY(-80), 70 * z, Math.min(1, e.life / 0.3) * 0.5); break; }
      case 'casket': { const x = WX(e.x), y = WY(0), W = e.w * z * 0.9, H = 210 * z, up = easeO(Math.min(1, u * 4)), out = Math.max(0, (u - 0.75) / 0.25), h = H * up; ctx.globalAlpha = 1 - out;
        ctx.fillStyle = '#08040e'; ctx.fillRect(x - W / 2, y - h, W, h); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(170,110,255,0.75)'; ctx.lineWidth = 2; ctx.strokeRect(x - W / 2, y - h, W, h);
        ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x - W / 2, y - h * i / 4); ctx.lineTo(x + W / 2, y - h * i / 4); } ctx.moveTo(x, y - h); ctx.lineTo(x, y); ctx.strokeStyle = 'rgba(140,80,230,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
        if (u > 0.45) { const rr = srandF(7 + ((u * 20) | 0)); ctx.fillStyle = '#e8d8ff'; for (let i = 0; i < 6; i++) diamond(ctx, x + (rr() - 0.5) * W, y - rr() * h, rr() * TAU, (30 + rr() * 40) * z * (1 - out), 2.2 * z); }
        ctx.globalAlpha = 0.4 * (1 - out); ctx.drawImage(glowS('#6a3ad0'), x - W, y - h - W * 0.4, W * 2, h + W * 0.8); ctx.globalAlpha = 1; break; }
      case 'tstop': { const x = WX(e.x), y = WY(e.y), ph = u * e.l0, k = Math.min(1, e.life / 0.4), R = (ph < 0.3 ? ph / 0.3 : Math.max(0, 1 - (ph - 0.3) / 0.25)) * e.r * z * 1.5;
        if (ph > 0.3) { ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = ra('#808080', Math.min(1, (ph - 0.3) * 4) * 0.85 * k); ctx.fillRect(-100, -100, 6000, 4000); }
        if (R > 1) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra('#ffd34e', 0.7 * k); ctx.lineWidth = 3; if (R > 1) { ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); } ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.moveTo(x + Math.cos(a) * 60 * z, y + Math.sin(a) * 60 * z); ctx.lineTo(x + Math.cos(a) * 72 * z, y + Math.sin(a) * 72 * z); } ctx.arc(x, y, 72 * z, 0, TAU); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(this.time * 0.3 - 1.57) * 50 * z, y + Math.sin(this.time * 0.3 - 1.57) * 50 * z); ctx.stroke(); break; }
      case 'bflash': { const x = WX(e.x), y = WY(e.y), r = srandF(e.seed + ((u * 30) | 0)); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = r() * TAU; jag(ctx, r, x, y, x + Math.cos(a) * (60 + r() * 70) * z, y + Math.sin(a) * (60 + r() * 70) * z, 5, 14 * z); }
        ctx.lineJoin = 'round'; ctx.strokeStyle = ra('#ff2a4a', q * 0.9); ctx.lineWidth = 6 * z; ctx.stroke(); ctx.strokeStyle = ra('#000000', q); ctx.lineWidth = 2.6 * z; ctx.stroke(); break; }
    } },
  drawPillar(ctx, e, WX, WY, z, u, q) { const I = e.I, P = I.P, el = I.el, x = WX(e.x), y = WY(0), W = e.w * z * (I.max ? 1.3 : 1), H = (e.small ? 150 : 380) * z * (I.max ? 1.2 : 1), rise = easeO(Math.min(1, u * 5)), T = this.time, fo = Math.min(1, e.life / 0.35), sd = e.x * 0.01;
    // cột sáng giáng xuống trong khoảnh khắc đầu
    ctx.globalCompositeOperation = 'lighter'; if (!e.small && u < 0.35) { const k = 1 - u / 0.35; ctx.globalAlpha = k; rimg(ctx, beamS(P[1]), x, y - 600 * z, Math.PI / 2, 620 * z, W * 1.1 * (0.6 + k * 0.6), 0, 0.5); ctx.globalAlpha = 1; glow(ctx, '#ffffff', x, y - 10 * z, W * 1.2 * k, k); }
    glow(ctx, P[2], x, y - H * 0.4 * rise, Math.max(W, H * 0.45), 0.4 * fo);
    switch (el) {
      case 'fire': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9; i++) { const ox = (i - 4) / 4 * W * 0.45, f = Math.sin(T * 24 + i * 2.1), h = H * rise * (0.45 + (1 - Math.abs(i - 4) / 4) * 0.55) * (0.85 + f * 0.15) * fo; ctx.globalAlpha = 0.9; rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#d8401a'), x + ox, y + 4 * z, ox / W * 0.4 + f * 0.05, h * 0.5, h, 0.5, 50 / 64); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const f = Math.sin(T * 30 + i * 1.7); tongue(ctx, P, x + (i - 1.5) * W * 0.12, y, -Math.PI / 2 + f * 0.06, H * 0.5 * rise * fo * (0.8 + f * 0.2), 0.7); } glow(ctx, P[0], x, y - 20 * z, W * 0.5, fo);
        if (Math.random() < this._dt * 30) this.sp('smoke', e.x + (Math.random() - 0.5) * e.w * 0.5, -H * 0.8 / z * rise, (Math.random() - 0.5) * 40, -60, 1, '#3a2a2a', 20, 0); break;
      case 'ice': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 7; i++) { const t = (i - 3) / 3, h = H * 0.62 * rise * (1 - Math.abs(t) * 0.5) * (0.8 + ((i * 7) % 5) * 0.06); ctx.globalAlpha = fo; rimg(ctx, crystS(P[1], P[3]), x + t * W * 0.4, y + 6 * z, t * 0.45, h * 0.34, h, 0.5, 1); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffffff', x, y - H * 0.3 * rise, W * 0.6, 0.5 * fo);
        if (Math.random() < this._dt * 20) this.sp('smoke', e.x + (Math.random() - 0.5) * e.w, -20, (Math.random() - 0.5) * 80, -20, 0.8, '#e6f8ff', 18, 0); break;
      case 'wind': ctx.lineCap = 'round'; for (let i = 0; i < 12; i++) { const t = i / 11, yy = y - t * H * rise, ww = W * (0.35 + t * 0.45); ctx.strokeStyle = ra(i % 2 ? P[1] : '#ffffff', (0.3 + t * 0.4) * fo); ctx.lineWidth = (2 + t * 3) * z; ctx.beginPath(); ctx.ellipse(x, yy, ww, ww * 0.22, 0, T * 14 + i, T * 14 + i + 4.2); ctx.stroke(); } break;
      case 'earth': { ctx.globalCompositeOperation = 'source-over'; const h = H * 0.6 * rise, sh = 1 - Math.max(0, u - 0.7) / 0.3; ctx.globalAlpha = sh; const r = srandF(9);
        for (let s = 0; s < 3; s++) { const ox = (s - 1) * W * 0.34, hh = h * (s === 1 ? 1 : 0.62), ww = W * (s === 1 ? 0.34 : 0.24); ctx.fillStyle = s === 1 ? P[2] : shade(P[2], -0.15); ctx.strokeStyle = 'rgba(20,12,8,0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + ox - ww, y + 2); ctx.lineTo(x + ox - ww * (0.7 + r() * 0.2), y - hh * 0.6); ctx.lineTo(x + ox - ww * 0.15, y - hh); ctx.lineTo(x + ox + ww * 0.3, y - hh * 0.92); ctx.lineTo(x + ox + ww * (0.75 + r() * 0.2), y - hh * 0.5); ctx.lineTo(x + ox + ww, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,240,200,0.25)'; ctx.beginPath(); ctx.moveTo(x + ox - ww, y + 2); ctx.lineTo(x + ox - ww * 0.75, y - hh * 0.6); ctx.lineTo(x + ox - ww * 0.15, y - hh); ctx.lineTo(x + ox - ww * 0.2, y + 2); ctx.closePath(); ctx.fill(); }
        ctx.globalAlpha = 1; break; }
      case 'water': { const h = H * rise * fo, ww = W * 0.55 * (1 + Math.sin(T * 20) * 0.05); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.85; rimg(ctx, beamS(P[2]), x, y, -Math.PI / 2, h, ww * 1.6, 0, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra('#ffffff', 0.7 * fo); ctx.lineWidth = 2 * z; ctx.beginPath(); for (let k = 0; k < 2; k++) { ctx.moveTo(x + (k ? 1 : -1) * ww * 0.5, y); for (let yy = 0; yy < h; yy += 14 * z) ctx.lineTo(x + (k ? 1 : -1) * ww * (0.5 + Math.sin(yy / (18 * z) + T * 20 + k) * 0.12), y - yy); } ctx.stroke(); rimg(ctx, beamS(P[1]), x, y, -Math.PI / 2, h, ww * 0.7, 0, 0.5); ctx.globalAlpha = 1; glow(ctx, '#ffffff', x, y - h, ww * 1.1, 0.8 * fo);
        if (Math.random() < this._dt * 50) this.sp('drop', e.x + (Math.random() - 0.5) * e.w * 0.5, -h / z, (Math.random() - 0.5) * 400, -100 - Math.random() * 200, 0.7, P[1], 2.6, 1400); break; }
      case 'dark': { const h = H * rise; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.85 * fo; rimg(ctx, beamS(P[3]), x, y, -Math.PI / 2, h, W * 1.2, 0, 0.5); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], 0.7 * fo); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.moveTo(x - W * 0.3, y); ctx.lineTo(x - W * 0.3, y - h); ctx.moveTo(x + W * 0.3, y); ctx.lineTo(x + W * 0.3, y - h); ctx.stroke();
        if (Math.random() < this._dt * 30) this.sp('wisp', e.x + (Math.random() - 0.5) * e.w * 0.6, -Math.random() * h / z, (Math.random() - 0.5) * 40, -80, 0.7, P[3], 16, 0); break; }
      case 'light': { const h = H * 1.4 * rise; ctx.globalAlpha = fo; rimg(ctx, beamS(P[1]), x, y, -Math.PI / 2, h, W * 1.3, 0, 0.5); for (let i = 0; i < 7; i++) rimg(ctx, rayS('#ffffff'), x, y - 4 * z, -Math.PI / 2 + (i - 3) * 0.32, W * (1.4 + (i % 2) * 0.8) * rise, W * 0.18, 0, 0.5); ctx.globalAlpha = 1; glow(ctx, '#ffffff', x, y - 10 * z, W * 0.9, fo);
        if (Math.random() < this._dt * 30) this.sp('mote', e.x + (Math.random() - 0.5) * e.w, -10, 0, -200 - Math.random() * 200, 0.7, P[1], 2, 0); break; }
      case 'venom': { const h = H * 0.8 * rise * fo; ctx.globalAlpha = 0.8; rimg(ctx, beamS(P[2]), x, y, -Math.PI / 2, h, W * 1.1, 0, 0.5); ctx.globalAlpha = 1; for (let i = 0; i < 6; i++) { const ph = (T * 1.4 + i / 6) % 1, R = (5 + (i % 3) * 4) * z * (0.6 + ph); ctx.globalAlpha = (1 - ph) * fo; ctx.drawImage(bubS(P[1]), x + Math.sin(i * 2.4 + T * 3) * W * 0.3 - R, y - ph * h - R, R * 2, R * 2); } ctx.globalAlpha = 1; break; }
      case 'blood': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 7; i++) { const t = (i - 3) / 3, h = H * 0.55 * rise * (1 - Math.abs(t) * 0.45); ctx.globalAlpha = fo; rimg(ctx, crystS(P[2], P[3]), x + t * W * 0.42, y + 6 * z, t * 0.55, h * 0.26, h, 0.5, 1); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x, y - 30 * z, W * 0.7, 0.6 * fo); break;
      default: { const h = H * rise; ctx.globalAlpha = fo; rimg(ctx, beamS(P[2]), x, y, -Math.PI / 2, h, W, 0, 0.5); ctx.globalAlpha = 1; for (let i = 0; i < 3; i++) { const ph = (T * 2 + i / 3) % 1; glow(ctx, P[1], x + Math.sin(T * 6 + i * 2) * W * 0.25, y - ph * h, 10 * z, (1 - ph) * fo); } }
    } },
  drawNova(ctx, e, WX, WY, z, u, q) { const I = e.I, P = I.P, el = I.el, x = WX(e.x), y = WY(e.y), R = e.r * z * easeO(u) * (I.max ? 1.05 : 1), T = this.time, sd = e.x;
    ctx.globalCompositeOperation = 'lighter'; if (u < 0.3) glow(ctx, P[1], x, y, e.r * z * 0.6, (1 - u / 0.3) * 0.9);
    glow(ctx, e.red ? '#ff3a3a' : P[2], x, y, R, q * 0.45);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = ra(e.red ? '#ff3a3a' : P[2], q * 0.6); ctx.lineWidth = (10 * q + 2) * z; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ra(e.red ? '#ff8a8a' : P[1], q * 0.7); ctx.lineWidth = (5 * q + 1) * z; ctx.stroke(); ctx.strokeStyle = ra('#ffffff', q * 0.9); ctx.lineWidth = 1.6 * q + 0.6; ctx.beginPath(); ctx.arc(x, y, R * 0.97, 0, TAU); ctx.stroke();
    if (e.red) { ctx.strokeStyle = ra('#ff5a5a', q * 0.5); ctx.lineWidth = 3 * z; for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, R * (1 - i * 0.18), 0, TAU); ctx.stroke(); } return; }
    const n = el === 'fire' ? 16 : 12;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (sd % 1) * 3, cx = x + Math.cos(a) * R * 0.92, cy = y + Math.sin(a) * R * 0.92;
      switch (el) {
        case 'fire': { ctx.globalCompositeOperation = 'source-over'; const L = (60 + (i % 3) * 20) * z * Math.min(1, q * 1.6) * I.K; ctx.globalAlpha = Math.min(1, q * 1.8); rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#d8401a'), cx, cy, a + Math.PI / 2 + Math.sin(T * 20 + i) * 0.15, L * 0.5, L, 0.5, 50 / 64); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; break; }
        case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, x + Math.cos(a) * R * 0.75, y + Math.sin(a) * R * 0.75, a, (36 + (i % 2) * 24) * z * Math.min(1, q * 2), Math.min(1, q * 2)); ctx.globalCompositeOperation = 'lighter'; break;
        case 'light': ctx.globalAlpha = q; rimg(ctx, rayS('#ffffff'), x, y, a, R * (1 + (i % 2) * 0.3), 10 * z, 0, 0.5); ctx.globalAlpha = 1; break;
        case 'dark': if (i % 2) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.75 * q; ctx.drawImage(puffS(P[3]), cx - 40 * z, cy - 40 * z, 80 * z, 80 * z); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; } break;
        case 'venom': if (i % 2) { ctx.globalAlpha = 0.7 * q; ctx.drawImage(puffS(P[2]), cx - 36 * z, cy - 36 * z, 72 * z, 72 * z); ctx.drawImage(bubS(P[1]), cx - 8 * z, cy - 8 * z - u * 30 * z, 16 * z, 16 * z); ctx.globalAlpha = 1; } break;
        case 'blood': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, q * 2); rimg(ctx, crystS(P[2], P[3]), x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7, a + Math.PI / 2, 12 * z, 46 * z, 0.5, 1); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; break;
        case 'earth': if (i % 2) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, q * 2); rimg(ctx, rockS(i % 3, P[2]), cx, cy, a + u * 4, 26 * z, 26 * z, 0.5, 0.5); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; } break;
        case 'water': ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = ra(P[2], q * 0.7); ctx.lineWidth = 4 * z; ctx.beginPath(); ctx.arc(cx, cy, 20 * z * (0.5 + u), a - 1.2, a + 1.2); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra('#ffffff', q * 0.8); ctx.lineWidth = 1.5 * z; ctx.stroke(); break;
        case 'wind': ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = ra(i % 2 ? P[2] : P[3], q * 0.55); ctx.lineWidth = 2.4 * z; ctx.beginPath(); ctx.arc(x, y, R * (0.6 + (i % 3) * 0.12), a + u * 3, a + u * 3 + 0.5); ctx.stroke(); break;
      } }
    if (el === 'earth' || el === 'water' || el === 'fire') { const gy = WY(0), Rg = e.r * z * easeO(Math.min(1, u * 1.3)); ctx.globalCompositeOperation = 'source-over';
      for (let sd2 = -1; sd2 <= 1; sd2 += 2) for (let k = 0; k < 3; k++) { const gx = x + sd2 * Rg * (0.45 + k * 0.25), h = (70 - k * 14) * z * Math.min(1, q * 2) * I.K, w2 = (22 - k * 4) * z;
        if (el === 'earth') { ctx.fillStyle = k % 2 ? P[2] : shade(P[2], -0.2); ctx.strokeStyle = 'rgba(20,12,8,0.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(gx - w2, gy + 2); ctx.lineTo(gx - w2 * 0.2, gy - h); ctx.lineTo(gx + w2 * 0.35, gy - h * 0.8); ctx.lineTo(gx + w2, gy + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else if (el === 'water') { ctx.fillStyle = ra(P[2], 0.75 * q); ctx.beginPath(); ctx.moveTo(gx - sd2 * w2 * 2, gy); ctx.quadraticCurveTo(gx, gy - h * 1.2, gx + sd2 * w2 * 1.2, gy - h * 0.6); ctx.quadraticCurveTo(gx + sd2 * w2 * 0.6, gy - h * 0.3, gx + sd2 * w2, gy); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ra('#ffffff', 0.8 * q); ctx.lineWidth = 1.6 * z; ctx.stroke(); }
        else { ctx.globalAlpha = Math.min(1, q * 1.6); rimg(ctx, flameS(P[1], P[2]), gx, gy + 2, Math.sin(T * 18 + k) * 0.1, h * 0.55, h * 1.1, 0.5, 50 / 64); ctx.globalAlpha = 1; } }
      ctx.globalCompositeOperation = 'lighter'; }
    if (el === 'bolt') { const r = srandF(((T * 30) | 0) + 3); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = r() * TAU; jag(ctx, r, x, y, x + Math.cos(a) * R, y + Math.sin(a) * R, 7, 16 * z); } ctx.lineJoin = 'round'; ctx.strokeStyle = ra(P[2], q * 0.7); ctx.lineWidth = 3.5 * z; ctx.stroke(); ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = 1.3; ctx.stroke(); } },
  drawSkHit(ctx, e, WX, WY, z, u, q) { const I = e.I, P = I.P, el = I.el, x = WX(e.x), y = WY(e.y), s = e.s * z, R = 52 * s * (0.4 + easeO(u) * 0.8); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, P[2], x, y, R * 1.3, q * 0.6); glow(ctx, '#ffffff', x, y, 18 * s * q, q * 0.75);
    switch (el) {
      case 'fire': for (let i = 0; i < 7; i++) { const a = e.a + i / 7 * TAU; tongue(ctx, P, x + Math.cos(a) * R * 0.3, y + Math.sin(a) * R * 0.3, a, R * 0.9 * q + 8 * s, 0.9 * q); } break;
      case 'ice': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { const a = e.a + i / 6 * TAU; cryst(ctx, I, x, y, a, (i % 2 ? 26 : 42) * s * Math.min(1, u * 6), Math.min(1, q * 2.5)); } break;
      case 'bolt': { const r = srandF(e.a * 100 + ((u * 25) | 0)); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = r() * TAU; jag(ctx, r, x, y, x + Math.cos(a) * R * 1.3, y + Math.sin(a) * R * 1.3, 5, 9 * s); } ctx.strokeStyle = ra(P[2], q * 0.7); ctx.lineWidth = 3 * z; ctx.stroke(); ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = 1.2; ctx.stroke(); break; }
      case 'wind': ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.strokeStyle = ra(i ? P[1] : '#ffffff', q * 0.8); ctx.lineWidth = (3 - i) * z; ctx.beginPath(); ctx.arc(x, y, R * (0.6 + i * 0.25), e.a + u * 5 + i * 2, e.a + u * 5 + i * 2 + 2.4); ctx.stroke(); } break;
      case 'earth': ctx.strokeStyle = ra(P[1], q * 0.7); ctx.lineWidth = 3 * q * z; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.45, 0, 0, TAU); ctx.stroke(); break;
      case 'water': ctx.strokeStyle = ra(P[1], q); ctx.lineWidth = 2.4 * z; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(x, y, R * (1 - i * 0.3), R * (0.7 - i * 0.2), 0, 0, TAU); ctx.stroke(); } break;
      case 'dark': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 5; i++) { const a = e.a + i / 5 * TAU, rr = R * (1.1 - u * 0.6); ctx.globalAlpha = q * 0.75; ctx.drawImage(puffS(P[3]), x + Math.cos(a) * rr - 18 * s, y + Math.sin(a) * rr - 18 * s, 36 * s, 36 * s); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ra(P[1], q); ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(x, y, R * 0.5, 0, TAU); ctx.stroke(); break;
      case 'light': ctx.globalAlpha = q; for (let i = 0; i < 8; i++) rimg(ctx, rayS('#ffffff'), x, y, e.a + i * Math.PI / 4, R * (i % 2 ? 1 : 1.7), 7 * s, 0, 0.5); ctx.globalAlpha = 1; break;
      case 'venom': for (let i = 0; i < 6; i++) { const a = e.a + i / 6 * TAU, rr = R * (0.4 + u * 0.8), B = (6 + (i % 3) * 3) * s; ctx.globalAlpha = q; ctx.drawImage(bubS(P[1]), x + Math.cos(a) * rr - B, y + Math.sin(a) * rr - B, B * 2, B * 2); } ctx.globalAlpha = 1; break;
      case 'blood': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 7; i++) { const a = e.a + i / 7 * TAU; ctx.globalAlpha = Math.min(1, q * 2.5); rimg(ctx, crystS(P[2], P[3]), x, y, a + Math.PI / 2, 8 * s, 40 * s * Math.min(1, u * 6), 0.5, 1); } ctx.globalAlpha = 1; break;
      default: ctx.strokeStyle = ra(P[1], q * 0.9); ctx.lineWidth = 2.4 * z; ctx.beginPath(); ctx.arc(x, y, R * 0.8, 0, TAU); ctx.stroke(); for (let i = 0; i < 4; i++) { const a = e.a + i * Math.PI / 2; ctx.fillStyle = ra(P[0], q); diamond(ctx, x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5, a, R * 0.5 * q + 4, 2.4 * s); }
    } },
  // hào quang chiêu bổ trợ theo chiêu đã dùng (Thần Tốc Lôi Thể: điện; Bát Môn: hơi xanh; Cự Nhân: hơi nóng)
  skAura(ctx, f, x, y, s) { const id = this.fsk && this.fsk.get(f.id), I = skInfo(id); if (!I || !(f.fx.aura || f.fx.titan)) return false; const A = I.anime, T = this.time, P = I.P;
    if (A === 'godspeed') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#bfe0ff', x, y - 80 * s, 80 * s, 0.35); const r = srandF((T * 24) | 0); ctx.beginPath(); for (let i = 0; i < 5; i++) { const y0 = y - r() * 150 * s, x0 = x + (r() - 0.5) * 70 * s; jag(ctx, r, x0, y0, x0 + (r() - 0.5) * 60 * s, y0 - (20 + r() * 40) * s, 4, 10 * s); } ctx.strokeStyle = 'rgba(160,210,255,0.8)'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); return true; }
    if (A === 'gates') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#7cf29a', x, y - 80 * s, 90 * s, 0.35); for (let i = 0; i < 6; i++) { const ph = (T * 1.6 + i / 6) % 1; tongue(ctx, P, x + Math.sin(i * 2.3) * 30 * s, y - ph * 40 * s, -Math.PI / 2 + Math.sin(T * 8 + i) * 0.2, (90 + (i % 3) * 30) * s * (1 - ph * 0.5), 0.45 * (1 - ph)); } ctx.restore();
      if (Math.random() < 0.4) this.sp('smoke', f.x + (Math.random() - 0.5) * 40, f.y - Math.random() * 140, 0, -80, 0.6, '#c8ffd8', 10, 0); return true; }
    return false; }
});

// ==================== Đợt 6: đòn chân, tầm đòn cao / giữa / thấp, ném, lăn dậy ====================
// Màu tầm đòn (dùng chung cho nhãn sai thế thủ và ánh báo trước của đòn): thấp = lam lạnh, bổ từ trên = hổ phách.
const LV_C = { low: '#8fd4ff', oh: '#ffbe5c' };
Object.assign(Scene.prototype, {
  // sự kiện mới của lõi; trả về true = đã xử lý xong (bỏ qua xử lý chung)
  cbEvent(e, b) { const R = Math.random, q = this.quality, F = (id) => (b && id != null ? b.f.find((f) => f.id === id) : null);
    switch (e.k) {
      case 'swing': { const f = F(e.f), M = f && f.mv; if (!M || f.beast) return false;
        // ánh báo trước rất ngắn: đòn thấp loé sát đất trước mũi chân, đòn bổ từ trên loé trên đầu – đọc được mà không ồn
        if ((M.lvl === 'low' || M.oh) && !M.nohit) { const L = Math.max(0.1, Math.min(0.2, (M.a0 || 0.1) + 0.03)); this.fx.push({ t: 'tele', f: f.id, mv: M, lo: M.lvl === 'low', life: L, l0: L }); }
        // đạp chân trụ: bụi bật ngược ra sau khi tung cước
        if (e.kick && f.ground) { const dust = this.dustC(), n = M.id === 'slide' ? (q ? 5 : 2) : q ? 2 : 1; for (let i = 0; i < n; i++) this.sp('fdust', f.x - f.face * (6 + R() * 8) * f.sc, f.y - 1, -f.face * (50 + R() * 110), -2 - R() * 12, 0.35 + R() * 0.2, dust, 4 + R() * 3, 0); }
        return false; }
      case 'lvlhit': { const lo = e.lvl === 'low', c = lo ? LV_C.low : LV_C.oh, d = F(e.f), dir = d ? -d.face : 1;
        this.fx.push({ t: 'lvlm', x: e.x, y: e.y, lo, d: dir, life: 0.3, l0: 0.3, c });
        this.texts.push({ s: lo ? 'ĐÒN THẤP!' : 'ĐÒN TRÊN!', en: lo ? 'LOW!' : 'OVERHEAD!', x: e.x - dir * 8, y: lo ? e.y - 22 : e.y - 34, life: 0.8, l0: 0.8, c, sz: 13, lv: lo ? 'low' : 'oh', d: dir });
        this.kick(0, lo ? 1 : 2); return true; }
      case 'duck': { // đòn cao lướt qua đầu người đang cúi: luồng gió quét ngang ngay trên đầu
        const d = F(e.f); let a = null; if (b && d) for (const f of b.f) if (f.team !== d.team && f.st === 'atk' && f.mv && Math.abs(f.x - d.x) < 260) { a = f; break; }
        const dir = a ? a.face : d ? -d.face : 1; this.fx.push({ t: 'duckS', x: e.x, y: e.y - 18 * (d ? d.sc : 1), d: dir, life: 0.26, l0: 0.26 });
        for (let i = 0; i < (q ? 3 : 1); i++) this.sp('mote', e.x - dir * 20, e.y - 14 - R() * 16, dir * (240 + R() * 200), -R() * 30, 0.22, '#f4eee2', 1.2, 0); return true; }
      case 'throw': { const o = F(e.o), f = F(e.f); if (!o) return true; const y = o.y - 92 * o.sc, x = (f ? (f.x + o.x) / 2 : o.x);
        // túm áo: chớp nhỏ ấm ở ngực + vải bụi bật ra (không tia lửa – thịt chạm thịt)
        this.fx.push({ t: 'impact', x, y, life: 0.09, l0: 0.09, s: 0.6, a: (R() - 0.5) * 0.6, c: '#ffe6c8' });
        for (let i = 0; i < (q ? 3 : 1); i++) this.sp('dust', x + (R() - 0.5) * 16, y + (R() - 0.5) * 20, (R() - 0.5) * 80, -20 - R() * 40, 0.4, '#e8dccb', 5 + R() * 4, 0); return true; }
      case 'grabmiss': { const f = F(e.f), d = f ? f.face : 1, s = f ? f.sc : 1; this.fx.push({ t: 'grab0', x: e.x + d * 46 * s, y: e.y - 96 * s, d, life: 0.22, l0: 0.22 }); return true; }
      case 'wakeroll': { const dust = this.dustC(), d = e.d || 1; for (let i = 0; i < (q ? 6 : 3); i++) this.sp('fdust', e.x - d * R() * 20, e.y - 1, -d * (60 + R() * 180), -4 - R() * 20, 0.45 + R() * 0.25, dust, 6 + R() * 6, 0);
        this.sp('dust', e.x, e.y - 8, -d * 40, -14, 0.5, dust, 10, 0); return true; }
      case 'quickrise': { const dust = this.dustC(), f = F(e.f), s = f ? f.sc : 1; // bật dậy: dậm gót, bụi toả hai bên + vòng bụi thấp
        for (let i = 0; i < (q ? 8 : 4); i++) { const sd = i % 2 ? -1 : 1; this.sp('fdust', e.x + sd * (6 + R() * 14) * s, e.y - 1, sd * (110 + R() * 220), -4 - R() * 22, 0.45 + R() * 0.25, dust, 6 + R() * 6, 0); }
        this.fx.push({ t: 'gring', x: e.x, y: e.y, life: 0.32, l0: 0.32, r: 70 * s }); this.kick(0, 1.6); return true; }
    }
    return false; },
  // trúng đòn chân: không tia lửa kim loại – thịch thân (vòng dồn lực), bụi vải bật ra, chân trụ bật bụi; mạnh theo sát thương
  legImpact(e, b) { const R = Math.random, q = this.quality, d = e.dir || 1, pw = Math.max(0.65, Math.min(1.45, 0.6 + (e.dmg || 10) / 70)) * (e.big ? 1.25 : 1);
    this.fx.push({ t: 'impact', x: e.x, y: e.y, life: e.big ? 0.12 : 0.085, l0: e.big ? 0.12 : 0.085, s: 0.85 * pw, a: (d > 0 ? -0.2 : Math.PI + 0.2) + (R() - 0.5) * 0.4, c: '#ffeedd', blunt: 1 });
    this.fx.push({ t: 'bthud', x: e.x, y: e.y, d, life: 0.22 + pw * 0.06, l0: 0.22 + pw * 0.06, r: 30 * pw });
    for (let i = 0; i < Math.round((q ? 4 : 2) * pw); i++) { const a = (d > 0 ? 0 : Math.PI) + (R() - 0.5) * 1.6, s = 80 + R() * 200 * pw; this.sp('dust', e.x + d * 6, e.y + (R() - 0.5) * 20, Math.cos(a) * s, Math.sin(a) * s - 20, 0.3 + R() * 0.2, '#efe4d4', 4 + R() * 4 * pw, 0); }
    for (let i = 0; i < (q ? 3 : 1); i++) { const a = (d > 0 ? -0.25 : Math.PI + 0.25) + (R() - 0.5) * 1.2, s = 300 + R() * 300; this.sp('spark', e.x, e.y, Math.cos(a) * s, Math.sin(a) * s, 0.08 + R() * 0.06, '#fff4e4', 1, 0); }
    const a = b && b.f.find((f) => f.id === e.by); if (a && a.ground && !a.beast) { const dust = this.dustC(); for (let i = 0; i < Math.round((q ? 3 : 1) * pw); i++) this.sp('fdust', a.x - a.face * (4 + R() * 10) * a.sc, a.y - 1, -a.face * (60 + R() * 150 * pw), -3 - R() * 14, 0.4 + R() * 0.2, dust, 4 + R() * 4, 0); }
    this.kick(d * (e.big ? 5 : 2.5) * pw, e.big ? 1.5 : 0); if (e.big) { this.cam.z *= 1.02; this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.22, l0: 0.22, r: 70, c: '#fff0dc' }); } },
  // phần thêm theo kiểu đòn: quét ngã (bụi sát đất), hất tung (vệt bay lên)
  hitExtra(e, b) { if (!b || e.by == null) return; const a = b.f.find((f) => f.id === e.by), M = a && a.mv; if (!M) return; const R = Math.random, q = this.quality, d = e.dir || 1;
    const t = b.f.find((f) => f.id === e.f), tx = t ? t.x : e.x;
    if (M.down && M.lvl === 'low') { const dust = this.dustC(); for (let i = 0; i < (q ? 7 : 3); i++) this.sp('fdust', tx - d * 10 + (R() - 0.5) * 20, -1, d * (80 + R() * 260), -6 - R() * 26, 0.5 + R() * 0.3, dust, 6 + R() * 7, 0);
      this.sp('dust', tx, -10, d * 60, -20, 0.6, dust, 12, 0); this.fx.push({ t: 'gring', x: tx, y: 0, life: 0.36, l0: 0.36, r: 64 }); }
    if (M.launch) { this.fx.push({ t: 'rstreak', x: tx, y: e.y + 30, life: 0.32, l0: 0.32, s: t ? t.sc : 1 }); if (a.ground || M.rise) for (let i = 0; i < (q ? 3 : 1); i++) this.sp('fdust', a.x + (R() - 0.5) * 20, -1, (R() - 0.5) * 220, -4 - R() * 20, 0.4, this.dustC(), 5 + R() * 4, 0); } },
  // đỡ thấp: tia lửa toé sát ống chân, bụi dưới chân người đỡ
  lowBlock(x, y, dir) { const R = Math.random, dust = this.dustC(); for (let i = 0; i < (this.quality ? 3 : 1); i++) this.sp('fdust', x + (R() - 0.5) * 16, -1, -dir * (40 + R() * 120), -3 - R() * 12, 0.35 + R() * 0.2, dust, 4 + R() * 4, 0); },
  // vệt cước: bám đúng bàn chân đá (khớp chân từ pose.js), dải khí mờ thon dần – không phải dải neon
  footTrail(ctx, f, v, sx, s, z, dt, WX, WY) { const M = f.mv, kt = v.kt || (v.kt = []);
    if (f.st === 'atk' && M && M.leg && !f.dead && f.t > M.a0 * 0.5 && f.t < M.a1 + 0.04) {
      if (v.ktMv !== M) { v.ktMv = M; kt.length = 0; }
      const ax = PJ[16], ay = PJ[17], bx = PJ[20], by = PJ[21], front = ax - ay >= bx - by; let jx = front ? ax : bx, jy = front ? ay : by;
      const p = v.dp || v.p, rot = p ? p[12] || 0 : 0; if (rot) { const cy = PJ[1], r = rot * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), yy = jy - cy; const nx = jx * c - yy * sn, ny = jx * sn + yy * c; jx = nx; jy = ny + cy; }
      const lift = Math.max(PJ[17], PJ[21]); if (f.ground && lift > 0) jy -= lift; const k = 1 / z, ox = ((v.lunge || 0) - (v.sv || 0) * 0.7) * f.sc * f.face;
      kt.push(f.x + jx * sx * k + ox, f.y - (v.hop || 0) * s * k + jy * s * k, 0.12); if (kt.length > 36) kt.splice(0, 3);
      // trượt chân: gót miết đất, bụi cuộn theo
      if (M.id === 'slide' && f.ground) { v.fg = (v.fg || 0) - dt; if (v.fg <= 0) { const R = Math.random; v.fg = this.quality ? 0.03 : 0.06; this.sp('fdust', f.x + f.face * 30 * f.sc, f.y - 1, f.face * (40 + R() * 90) + (f.vx || 0) * 0.3, -4 - R() * 18, 0.4 + R() * 0.25, this.dustC(), 5 + R() * 5, 0); } }
      // cước bay: bóng mờ nhạt nối đuôi (tốc độ)
      if (M.id === 'flyKick' && this.quality) { v.fg = (v.fg || 0) - dt; if (v.fg <= 0) { v.fg = 0.045; this.fx.push({ t: 'after', x: f.x, y: f.y, f: f.id, face: f.face, life: 0.16, l0: 0.16, c: '#efe6d8', a: 0.2 }); } }
    }
    let w = 0; for (let i = 0; i < kt.length; i += 3) { kt[i + 2] -= dt; if (kt[i + 2] > 0) { kt[w++] = kt[i]; kt[w++] = kt[i + 1]; kt[w++] = kt[i + 2]; } } kt.length = w;
    const n = w / 3; if (n < 2) return; const big = M && (M.big || M.hv), W0 = (big ? 13 : 9) * Math.max(0.7, z) * f.sc;
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 1; i < n; i++) { const u = i / (n - 1), a = Math.min(1, kt[i * 3 + 2] / 0.12), x0 = WX(kt[i * 3 - 3]), y0 = WY(kt[i * 3 - 2]), x1 = WX(kt[i * 3]), y1 = WY(kt[i * 3 + 1]);
      ctx.strokeStyle = ra('#f6efe4', 0.3 * a * u); ctx.lineWidth = W0 * (0.3 + u * 0.9); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (u > 0.55) { ctx.strokeStyle = ra('#ffffff', 0.3 * a * u); ctx.lineWidth = Math.max(1, W0 * 0.22); ctx.stroke(); } }
    ctx.restore(); },
  // nhãn sai thế thủ: chữ nhỏ nghiêng trên tấm nền tối xiên, vạch màu theo tầm (thấp lam / trên hổ phách)
  drawLv(ctx, t, s, x, y, zs) { const el = (t.l0 || 0.8) - t.life, a = Math.min(1, t.life * 5) * Math.min(1, el * 20), pop = 1 + Math.max(0, 0.07 - el) * 2.4, sz = Math.round(t.sz * zs * pop);
    y -= Math.min(1, el * 6) * 8; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.font = 'italic 800 ' + sz + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const tw = ctx.measureText(s).width, ph = sz * 1.35;
    ctx.fillStyle = 'rgba(10,8,16,0.62)'; ctx.fillRect(-tw / 2 - 7, -ph / 2, tw + 14, ph); ctx.fillStyle = t.c; ctx.fillRect(-tw / 2 - 7, t.lv === 'low' ? ph / 2 - 2 : -ph / 2, tw + 14, 2); ctx.fillRect(-tw / 2 - 7, -ph / 2, 2.5, ph);
    ctx.fillStyle = t.c; ctx.fillText(s, 1, 1); ctx.restore(); },
  // hình vẽ các hiệu ứng mới; trả về true nếu đã vẽ
  cbFx(ctx, e, WX, WY, z, u, q, b) {
    switch (e.t) {
      case 'tele': { const f = b && b.f.find((g) => g.id === e.f); if (!f || f.mv !== e.mv || f.st !== 'atk' || f.t > (e.mv.a0 || 0.1) + 0.02) { e.life = 0; return true; }
        const s = f.sc, x = WX(f.x + f.face * (e.lo ? 34 : 16) * s), y = WY(f.y - (e.lo ? 10 : f.hh + 12) * s), k = Math.sin(Math.min(1, u * 1.15) * Math.PI), R = 15 * z * (0.6 + k * 0.5);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * 0.55; ctx.drawImage(glowS(e.lo ? LV_C.low : LV_C.oh), x - R * 1.6, y - R * 1.6, R * 3.2, R * 3.2);
        ctx.globalAlpha = k * 0.95; ctx.fillStyle = '#fffaf0'; diamond(ctx, x, y, 0, R * (e.lo ? 1.25 : 0.8), 1.3 * z); diamond(ctx, x, y, Math.PI / 2, R * (e.lo ? 0.55 : 0.95), 1.2 * z); return true; }
      case 'lvlm': { // vạch sáng ngắn: thấp = cắt ngang sát ống chân; trên = bổ dọc xuống đỉnh đầu
        ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), g = easeO(Math.min(1, u * 3)), L = 34 * z * g; ctx.globalAlpha = q * 0.6;
        if (e.lo) { ctx.drawImage(glowS(e.c), x - L * 1.4, y - 10 * z, L * 2.8, 20 * z); ctx.globalAlpha = q; ctx.fillStyle = '#ffffff'; diamond(ctx, x, y, 0, L, 1.6 * z * q + 0.4); ctx.fillStyle = e.c; diamond(ctx, x, y + 3 * z, 0, L * 0.7, 1 * z); }
        else { ctx.drawImage(glowS(e.c), x - 10 * z, y - L * 1.4, 20 * z, L * 2.8); ctx.globalAlpha = q; ctx.fillStyle = '#ffffff'; diamond(ctx, x, y, Math.PI / 2, L, 1.6 * z * q + 0.4); ctx.fillStyle = e.c; diamond(ctx, x + 3 * z, y, Math.PI / 2, L * 0.7, 1 * z); }
        return true; }
      case 'bthud': { // thịch thân: hai vành cong mở về phía bị đánh, dồn lực ra sau lưng
        const x = WX(e.x), y = WY(e.y), d = e.d || 1, g = easeO(u), R = e.r * z; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let k = 0; k < 2; k++) { const rr = R * (0.35 + g * (0.9 - k * 0.25)), cx = x + d * (g * 18 + k * 6) * z; ctx.strokeStyle = ra('#fff2e0', q * (0.55 - k * 0.2)); ctx.lineWidth = (3 - k) * q * z + 0.6; ctx.beginPath(); ctx.ellipse(cx, y, rr * 0.42, rr, 0, d > 0 ? -1.25 : Math.PI - 1.25, d > 0 ? 1.25 : Math.PI + 1.25); ctx.stroke(); }
        return true; }
      case 'rstreak': { // hất tung: vệt khí vút thẳng lên quanh người bị hất
        const x = WX(e.x), y = WY(e.y), s = e.s * z, g = easeO(u); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let k = 0; k < 5; k++) { const ox = (k - 2) * 13 * s + (k % 2 ? 4 : -3) * s, y0 = y - g * (120 + k * 17 % 40) * s, L = (40 + (k * 23) % 30) * s * (1 - u * 0.5); ctx.strokeStyle = ra(k === 2 ? '#ffffff' : '#f2ead8', q * (k === 2 ? 0.6 : 0.35)); ctx.lineWidth = (k === 2 ? 2.2 : 1.4) * Math.max(0.8, z); ctx.beginPath(); ctx.moveTo(x + ox, y0 + L); ctx.lineTo(x + ox, y0); ctx.stroke(); }
        return true; }
      case 'duckS': { // gió quét qua đầu: ba nét cong mảnh lướt ngang
        const x = WX(e.x), y = WY(e.y), d = e.d, g = easeO(u); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) { const cx = x + d * (g * 70 - 30) * z, cy = y - k * 7 * z, L = (46 - k * 10) * z; ctx.strokeStyle = ra('#f8f2e8', q * (0.5 - k * 0.12)); ctx.lineWidth = (1.8 - k * 0.4) * Math.max(0.8, z); ctx.beginPath(); ctx.moveTo(cx - d * L, cy + 4 * z); ctx.quadraticCurveTo(cx - d * L * 0.3, cy - 5 * z, cx + d * L * 0.2, cy - 2 * z); ctx.stroke(); }
        return true; }
      case 'grab0': { // túm hụt: bàn tay chụp vào khoảng không – vòng khí nhỏ khép lại
        const x = WX(e.x), y = WY(e.y), r = 22 * z * (1 - easeO(u) * 0.5); ctx.strokeStyle = ra('#e8e2d6', q * 0.5); ctx.lineWidth = 1.6; ctx.beginPath(); const a0 = e.d > 0 ? 0 : Math.PI; ctx.arc(x, y, r, a0 - 2.2, a0 + 2.2); ctx.stroke(); return true; }
    }
    return false; }
});

Object.assign(FX_BG, { dim: 1, rune: 1, pillarB: 1 });
export { TW };
