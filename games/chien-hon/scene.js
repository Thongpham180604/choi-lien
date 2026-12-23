// Chiến Hồn – bối cảnh, camera, đạn/chiêu, hiệu ứng.
import { drawIcon } from './icons.js';
import { ambThunder } from './audio.js';
import { ragWanted, ragStart, ragStep, flinch, ragHand } from './rag.js';
import { MAP, SKILL, WEAPON, ARMOR } from './data.js';
import { visRar } from './gear.js';
import * as PNT from './paint.js';
const TURN_T = 0.13;
const ZN = 1.8; // zoom danh nghĩa: phông nền được bố cục cho mức zoom này
import { drawHuman, drawBeast, drawPost, postStep, drawWeapon, visOf, stepPose, rgba, shade } from './paint.js';
import { J as PJ, solve as pSolve } from './pose.js';
import { TW, LH, VIS, GTW, GTH, bakeMap, blitLayer, lightOf, platSprite } from './bg.js';
import { bloomS, smokeS, flameS, fireBallS, crystS, rockS, spireS, streakS, beamS, ringS, bubS, grainS, boltDraw, toneC, vfxFrame, vfxWarm, vfxWarmSk, slabS, ghostBladeS, beamTurbS, beamFilS, rippleS, beamCapS, scorchS, emberLineS, starS, dropS, vfxQueue, vfxPump, massS, prepBeam, prepMass } from './vfx.js';
// (đợt 30) mảng hằng cho vòng lặp vẽ mỗi khung – không tạo mảng mới mỗi lần
const LA0_scene = [16, 20], LA1_scene = [-1, 1], LA2_scene = [0.1, 0.9];
function lerpC(a, b, t) { const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

const OUT = '#14101f';
const TAU = Math.PI * 2;
const PXY = [0, 0];
function srand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// phông nền đấu trường (6 lớp thị sai vẽ sẵn, vật thể động) – xem bg.js
// ---------- ảnh mẫu vẽ sẵn (quầng sáng, khói, vết nứt) – mỗi khung chỉ drawImage, không gradient/shadowBlur ----------
const SPR = new Map();
// màu bất kỳ (rgb(), tên màu) → #rrggbb để rgba() hiểu được
let _hx = null; const HEXC = new Map();
function hexOf(c) { if (typeof c !== 'string') return '#ffffff'; if (/^#[0-9a-f]{6}$/i.test(c) || /^#[0-9a-f]{3}$/i.test(c)) return c; let v = HEXC.get(c); if (v) return v; if (!_hx) _hx = document.createElement('canvas').getContext('2d'); _hx.fillStyle = '#ffffff'; _hx.fillStyle = c; v = /^#[0-9a-f]{6}$/i.test(_hx.fillStyle) ? _hx.fillStyle : '#ffffff'; HEXC.set(c, v); return v; }
function spr(key, w, h, fn) { let c = SPR.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); SPR.set(key, c); } return c; }
const glowS = (c0) => { const col = hexOf(c0); return spr('g' + col, 64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.18, rgba(col, 0.62)); g.addColorStop(0.5, rgba(col, 0.16)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); };
const puffS = (c0, v) => smokeS(hexOf(c0), v || 0);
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
const WG0 = { blade: -0.5, saw: -0.5, cleaver: -0.45, saber: -0.6, pole: 0.5, bat: -0.2, pan: 0.2, whip: -0.3, fan: -0.2, chain: 0 }; // (đợt 29) đầu quầng sáng lưỡi, tính theo đoạn trong→mũi
const RAR_C = ['#b9b2a4', '#86c47e', '#6ea9ea', '#b784ef', '#efb84e']; // màu độ hiếm (gear.js RARS)
const EL_C = { fire: '#ff9a4a', ice: '#cff2ff', bolt: '#f6ee9a', wind: '#e0fff2', earth: '#d0b07a', dark: '#a67af0', light: '#fff2b8', venom: '#8af2a0', blood: '#ff5a72', water: '#8ad0ff' };
function elOfSkill(s) { if (!s) return null; if (s.el) return EL_ID[s.el] || null; if (s.id === 'water' || s.c === '#5ab8ff') return 'water'; return EL_G[s.g] || null; }
let COL_EL = null;
function elOfCol(c) { if (!COL_EL) { COL_EL = new Map(); for (const id in SKILL) { const s = SKILL[id], el = elOfSkill(s); if (el && s.c && !COL_EL.has(s.c)) COL_EL.set(s.c, el); } } return COL_EL.get(c) || null; }
// kiểu đòn: lưỡi sắc (vệt chém mảnh), cùn (sóng nén), nặng (nứt đất, bụi), súng
const EDGE = { blade: 1, saber: 1, claw: 1, katar: 1, cleaver: 1, saw: 1, fan: 1 }, EDGE_TIP = { spear: 1, trident: 1, glaive: 1, scythe: 1, sickle: 1, axe: 1 };
// chất liệu chỗ trúng: thép (giáp tấm/xích/mũ sắt) toé lửa; vải/da/thịt chỉ bụi vải + rung; đá (golem) vụn đá; hồn ma không bụi
const MAT_B = { plate: 'metal', regalia: 'metal', mail: 'metal', leather: 'leather' };
function matOf(f) { if (!f) return 'cloth'; if (f.beast) return f.beast === 'golem' ? 'stone' : f.beast === 'spirit' ? 'ether' : 'fur';
  let bt = null; for (const id of f.gear || []) { const a = ARMOR[id]; if (a && a.slot === 'body' && a.look) bt = a.look.t; }
  if (!bt && PNT.extOf) { const e = PNT.extOf(f); bt = e && e.body; } return MAT_B[bt] || 'cloth'; }
function hitKind(W) { if (!W) return 0; if (W.kind === 'gun') return { gun: 1 }; const d = W.draw || {}, heavy = W.g === 'heavy' || W.wt >= 0.85, edge = !!(EDGE[d.t] || EDGE_TIP[d.tip] || d.t === 'whip'); return { heavy, edge, blunt: !edge }; }
const isWarm = (c) => { if (!c || c[0] !== '#' || c.length < 7) return true; const R = parseInt(c.slice(1, 3), 16), B = parseInt(c.slice(5, 7), 16); return R > 190 && B < 130; };
// tia lửa "thép nóng": màu ấm/trắng (không phải tia mang màu hệ) – nhớ theo màu
const HOTC = new Map(); const hotC = (c) => { let v = HOTC.get(c); if (v === undefined) { v = typeof c === 'string' && (isWarm(c) || (/^#ff[ef]/i.test(c) && c.length === 7 && !/^#ffffff$/i.test(c))); HOTC.set(c, v); } return v; };
const SPK_C = ['#fff2c8', '#ffbe55', '#f2782a', '#a8381a'], SPK_A = [1, 0.9, 0.62, 0.32], SPK_W = [1.1, 0.9, 0.72, 0.6];
const FX_BG = { stuck: 1, gring: 1, circle: 1, shock: 1, after: 1, spike: 1, hand: 1, coffin: 1, sand: 1, geyser: 1, log: 1, crack: 1, scorch: 1 };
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
// phản chiếu trên nền ướt: dải tối mềm ở giữa + viền sáng lạnh hai bên, nhạt dần xuống dưới
// mép bản đồ: dải ngang 64×1, trong suốt ở mép trong → tối dần ra ngoài (vẽ một lần)
// tia nắng: dải dọc 32×256 – giữa sáng, hai mép mềm; đầu mờ dần từ mặt trời, đuôi tan trước khi chạm đất (vẽ một lần, tô màu theo cảnh)
function shaftSpr() { const c = document.createElement('canvas'); c.width = 32; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 256);
  x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.25, 'rgba(0,0,0,0.9)'); v.addColorStop(0.7, 'rgba(0,0,0,0.6)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, 32, 256); return c; }
function tintSpr(src, col) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }
function edgeSpr() { const c = document.createElement('canvas'); c.width = 64; c.height = 1; const x = c.getContext('2d'), g = x.createLinearGradient(64, 0, 0, 0); g.addColorStop(0, 'rgba(8,6,14,0)'); g.addColorStop(0.35, 'rgba(8,6,14,0.3)'); g.addColorStop(1, 'rgba(8,6,14,0.7)'); x.fillStyle = g; x.fillRect(0, 0, 64, 1); return c; }
function reflSpr() { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(8,8,14,0.55)'); g.addColorStop(0.5, 'rgba(8,8,14,0.2)'); g.addColorStop(1, 'rgba(8,8,14,0)'); x.fillStyle = g;
  x.beginPath(); x.moveTo(6, 0); x.lineTo(26, 0); x.lineTo(22, 64); x.lineTo(10, 64); x.closePath(); x.fill(); const g2 = x.createLinearGradient(0, 0, 0, 64); g2.addColorStop(0, 'rgba(200,214,240,0.22)'); g2.addColorStop(1, 'rgba(200,214,240,0)'); x.fillStyle = g2; x.fillRect(4, 0, 2, 54); x.fillRect(26, 0, 2, 54); return c; }
// bảng chỉnh màu theo bản đồ: [màu bóng (tối, cho viền + nửa dưới), màu sáng (nửa trên), cường độ lớp soft-light]
const GRADE = { temple: ['#14202c', '#f2c49a', 0.3], bamboo: ['#102018', '#e8e2bc', 0.28], roof: ['#0a0e1e', '#d8c49c', 0.32], snow: ['#16202e', '#eef2f6', 0.22], volcano: ['#1e0806', '#ffb070', 0.3],
  storm: ['#10161e', '#c4ccd4', 0.3], sakura: ['#1c1420', '#f4d8c8', 0.26], void: ['#0c0818', '#c8b4ec', 0.3], desert: ['#24160c', '#ffd8a0', 0.28], cavern: ['#081216', '#b4dce4', 0.3], shrine: ['#121620', '#e4d0b0', 0.28], field: ['#141c16', '#f2dcb0', 0.26], dojo: ['#1a1410', '#f0d8b4', 0.26] };
// ---------- (perf) bộ nhớ đệm phông đã dựng + dựng trong luồng phụ ----------
// Khoá id|bs|q (cùng tham số → cùng ảnh, bakeMap tất định theo id). Giữ theo LRU, trần tổng điểm ảnh (máy ít RAM giữ ít hơn); không bao giờ bỏ phông đang dùng.
// Luồng phụ (bgw.js) chạy đúng bakeMap trên OffscreenCanvas rồi chuyển ImageBitmap về; trình duyệt không hỗ trợ → setMap dựng đồng bộ như cũ.
const BK = new Map(), BKW = new Map(); let BKcur = null, bkW = null, bkDead = false;
const BK_BUD = (() => { const dm = typeof navigator !== 'undefined' && navigator.deviceMemory, b = !dm ? 10e6 : dm <= 2 ? 6e6 : dm <= 4 ? 10e6 : 16e6; // điện thoại/máy tính bảng: ~2 phông (đang dùng + 1 dựng sẵn)
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? Math.min(b, 8e6) : b; })();
const bkKey = (id, bs, q) => id + '|' + bs + '|' + (q ? 1 : 0);
const bkPx = (B) => { let n = B.fore ? B.fore.width * B.fore.height : 0; for (const l of B.layers) n += l.c.width * l.c.height; return n; };
function bkFree(B) { for (const c of [...B.layers.map((l) => l.c), B.fore, B.gtile]) if (c) { if (c.close) c.close(); else c.width = c.height = 0; } }
function bkPut(key, B) { BK.delete(key); BK.set(key, B); let tot = 0; for (const v of BK.values()) tot += v._px || (v._px = bkPx(v));
  for (const [k, v] of BK) { if (tot <= BK_BUD || BK.size <= 1) break; if (k === key || k === BKcur) continue; BK.delete(k); tot -= v._px; bkFree(v); } }
function bkWorker() { if (bkW || bkDead) return bkW; try { if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') throw 0;
    bkW = new Worker(new URL('./bgw.js', import.meta.url), { type: 'module' });
    bkW.onmessage = (e) => { const d = e.data; if (d.hello) { // bộ lọc mờ (filter) phải có ở cả hai luồng, nếu không ảnh tiền cảnh sẽ khác → thôi dùng luồng phụ
        const f0 = typeof document.createElement('canvas').getContext('2d').filter; if (d.filt !== f0) bkKill(); return; }
      const w = BKW.get(d.key); BKW.delete(d.key); if (d.err || !d.B) { if (d.err) console.warn('bake worker', d.err); bkKill(); w && w.res(false); return; }
      if (!BK.has(d.key)) bkPut(d.key, d.B); else bkFree(d.B); w && w.res(true); };
    bkW.onerror = (e) => { e.preventDefault && e.preventDefault(); bkKill(); };
  } catch (e) { bkDead = true; bkW = null; } return bkW; }
function bkKill() { bkDead = true; if (bkW) bkW.terminate(); bkW = null; for (const w of BKW.values()) w.res(false); BKW.clear(); }
function bkPre(id, m, bs, q) { const key = bkKey(id, bs, q); if (BK.has(key)) return Promise.resolve(true); const w0 = BKW.get(key); if (w0) return w0.p;
  const W = bkWorker(); if (!W) return Promise.resolve(false); let res; const p = new Promise((r) => { res = r; }); BKW.set(key, { p, res });
  W.postMessage({ key, id, m, bs, q }); return p; }
export class Scene {
  constructor() { this.layers = null; this.mapId = null; this.cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 }; this.shake = 0; this.kx = 0; this.ky = 0; this.fx = []; this.parts = []; this.pool = []; this.nums = []; this.vis = new Map(); this.time = 0; this.flash = 0; this.flashC = '#fff'; this.amb = []; this.bolt = 0; this.koT = 0; this.texts = []; this.quality = 1; this._dt = 0.016; this.pad = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; }
  setMap(id, s) {
    const m = MAP[id] || MAP.temple; this.map = m; const bs = Math.max(0.75, Math.min(1.5, s * (this.quality ? 0.85 : 0.55)));
    if (this.mapId === id && this.bgScale === bs) return; this.mapId = id; this.bgScale = bs;
    const key = bkKey(id, bs, this.quality); let B = BK.get(key); if (B) { BK.delete(key); BK.set(key, B); } else { B = bakeMap(id, m, bs, this.quality); bkPut(key, B); } BKcur = key; B.V = VIS[id] || VIS.temple; this.layers = B.layers; this.bgProps = B.props; this.bgMists = B.mists; this.V = B.V; this.skyTop = B.skyTop; this.amb = []; this.vis.clear();
    // vẽ sẵn ảnh bệ đứng ngay khi nạp (tránh khựng khung đầu tiên)
    { const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, kb = Math.max(1, Math.min(2.6, Math.round(dpr * 1.25 * 4) / 4)), C = this.platC = new Map(); C.id = id; for (const [, py, pw] of m.plats || []) { const H = Math.max(20, Math.round(-py)); C.set((pw * 1000 + H) * 16 + kb * 4, platSprite(id, pw, H, kb)); } }
    this.light = lightOf(id); this.fore = B.fore; this.gtile = B.gtile; this.skyG = null; this.gG = null; this.gapG = null; this.fogG = null;
    { const L = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; let a = 0; for (const c of m.sky) a += L(c); this.bright = Math.max(0, Math.min(1, (a / m.sky.length - 0.35) / 0.45)); }
    for (const p of B.props) if (p.k === 'lamp' || p.k === 'fire') glowS(p.c);
    // vẽ sẵn các ảnh mẫu hay dùng ngay khi nạp bản đồ để trận đấu không bị khựng lần đầu
    for (const c of ['#ffe6b8', '#fff4dc', '#ffc070', '#ffe2a8', '#ffe0a0', '#ff9038', '#b03814', '#ffb04a', '#ff6a2a', '#ffc870', '#d8ecff', '#e0f4ff', '#140a06']) glowS(c);
    // (perf) khói/bụi/vết nứt/lửa: xếp vào hàng việc vẽ dần ≤ 4 ms mỗi khung (warmRun) thay vì chặn luồng chính lúc nạp bản đồ; cần sớm hơn thì tự vẽ như trước
    { const Q = this._wq || (this._wq = []), dc = this.dustC(); for (const c of [dc, '#3a3034', '#c8c0c8', '#3a3036', '#d8ccb8', '#b8a890']) for (let v = 0; v < 4; v++) Q.push(() => puffS(c, v)); for (let i = 0; i < 3; i++) Q.push(() => crackS(i)); Q.push(() => vfxWarm(hexOf(dc)));  for (const c of ['#ffe8c0', '#ffd8a0', '#d8ecff', '#ffd890', '#ffb860', '#ffe6b8']) vfxQueue(() => starS(c)); vfxQueue(() => dropS()); }
    fogS(this.V.mist); for (const c of ['#ffffff', '#ff8a3a', '#ffe0a8', '#f4ffd8', '#b49aff', ...Object.values(this.V.ambC || {})]) softS(c);
  }
  // (perf) dựng trước phông một bản đồ trong luồng phụ (OffscreenCanvas) → setMap sau đó lấy ngay, luồng chính không khựng; trả về Promise (true = đã sẵn)
  prebake(id, s) { const bs = Math.max(0.75, Math.min(1.5, s * (this.quality ? 0.85 : 0.55))); return bkPre(id, MAP[id] || MAP.temple, bs, this.quality); }
  bakeInfo() { return { keys: [...BK.keys()], pending: [...BKW.keys()], worker: !!bkW, dead: bkDead, cur: BKcur, budget: BK_BUD }; }
  reset() { this.fx.length = 0; this.parts.length = 0; this.nums.length = 0; this.texts.length = 0; this.vis.clear(); this.koT = 0; this.flash = 0; this.kx = this.ky = 0; this.zpA = 0; this.cv = null; this.lastHit = null; }
  // hạt dùng lại từ bể (đỡ rác bộ nhớ trên điện thoại); mọi hạt cùng một khuôn trường
  sp(t, x, y, vx, vy, life, c, r, g) { const p = this.pool.pop() || {}; p.t = t; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.l0 = life; p.c = c; p.r = r || 3; p.g = g || 0; p.rot = Math.random() * TAU; p.vr = 0; this.parts.push(p); return p; }
  // camera giật theo hướng đòn (có kiềm chế), cộng dồn rồi tắt dần
  punch(x, y, a) { if (this.zpA > 0.001) { const t = this.zpT, cur = this.zpA * (t < 0.035 ? t / 0.035 : Math.exp(-(t - 0.035) * 6.5)); if (cur >= a) return; } this.zpA = Math.min(0.14, a); this.zpT = 0; this.zpX = x; this.zpY = y; }
  kick(dx, dy) { this.kx = Math.max(-14, Math.min(14, this.kx + dx)); this.ky = Math.max(-10, Math.min(10, this.ky + (dy || 0))); }
  // ---------- camera ----------
  // Khung hình kiểu phim võ thuật: người đấu chiếm ~58% chiều cao màn ngang (điện thoại ngang cũng vậy), đường đất ~15% từ đáy.
  // Zoom động: gần nhau → cận, xa nhau → lùi (luôn đủ chỗ cho cả hai + tầm vũ khí); lùi nhanh, tiến chậm (không bao giờ cắt người).
  // Bám dọc khi nhảy/đứng bệ: ưu tiên lia lên, chỉ lùi zoom một phần. Rung tay rất nhẹ khi đứng yên (tắt khi rung tắt).
  // Có nút cảm ứng: chừa dải đáy/phải cho nút, đặt đường đất cao hơn một chút để không che chân.
  gyF(vw, vh) { return vh > vw ? 0.62 : this.pad ? 0.83 : 0.855; }
  frame(b, focus, vw, vh, dt, adv) {
    const c = this.cam; let x0 = 1e9, x1 = -1e9, yHead = 0, yLow = -1e9, H = 0, n = 0;
    if (this._wb !== b || (b.f.length !== this._wn)) { this._wb = b; this._wn = b.f.length; this.warmSk(b); } this.warmRun();
    let list = focus && focus.length ? focus : b.f.filter((f) => f.main && !f.dead);
    // K.O.: người gục vẫn ở trong khung (cú kết liễu + cái ngã là khoảnh khắc chính), sau đó máy quay dồn về người thắng
    const ko = this.koT > 0 && !adv, kel = ko ? 2.4 - this.koT : 0; if (this.koT > 0 && dt > 0) this.koT -= dt;
    if (ko) { const L2 = this._koL || (this._koL = []); L2.length = 0; for (const f of b.f) if (f.main && (!f.dead || kel < 1.25)) L2.push(f); if (L2.length) list = L2; }
    for (const f of list) { const vr = f.dead ? this.vis.get(f.id) : null, rg = vr && vr.rag, fx = rg ? rg.P[0] : f.rx != null ? f.rx : f.x, fy = Math.min(0, rg ? Math.min(0, rg.P[1]) : f.ry != null ? f.ry : f.y), h = (f.dead ? 60 : (f.hh || 150) * (f.sc || 1)) + 14; n++;
      x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); yHead = Math.min(yHead, fy - h); yLow = Math.max(yLow, fy); H = Math.max(H, f.dead ? 0 : h); }
    if (n && H <= 0) H = 164;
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
    // K.O.: đẩy máy nhẹ vào (≈ +10%) quanh cú kết liễu, rồi trôi về người thắng (tư thế thắng ở giữa khung)
    if (ko) { const w = b.f.find((f) => f.main && !f.dead && f.team === b.winner), u = Math.max(0, Math.min(1, (kel - 1.1) / 0.9)), e = u * u * (3 - 2 * u);
      c.tz = Math.min(zMax, c.tz * (1 + 0.1 * Math.min(1, kel / 0.8) + 0.12 * e));
      if (w && e > 0) { const wx = w.rx != null ? w.rx : w.x; c.tx += (wx - c.tx) * e; } }
    // mở màn: toàn cảnh rộng hơi lệch về phía người chơi rồi đẩy máy chậm vào khung đánh (dolly-in), chỉ khi trận chưa chạy
    if (!adv && b.t === 0 && dt > 0) { if (this._ib !== b) { this._ib = b; this.iT = 0; } this.iT += dt; } else if (b.t > 0) this.iT = 9;
    if (!adv && this.iT < 3.4 && this._ib === b) { const u = Math.max(0, Math.min(1, (this.iT - 0.5) / 3)), e = u * u * (3 - 2 * u); c.tz *= 0.72 + 0.28 * e; c.tx += (1 - e) * -110; c.ty += (1 - e) * -26; if (this.iT < 0.05) { c.x = c.tx; c.z = c.tz; c.y = c.ty; this.cv = null; } }
    if (ko || this.iT < 3.4) { const hl2 = vw * cf / c.tz, hr2 = vw * (1 - cf) / c.tz; if (hl2 + hr2 <= 2 * b.W + 120) c.tx = Math.max(-b.W + hl2 - 60, Math.min(b.W - hr2 + 60, c.tx)); }
    // làm mượt: lò xo tắt dần tới hạn (vận tốc liên tục: máy quay bắt đầu/dừng êm, không giật khi mục tiêu đổi đột ngột)
    // lùi nhanh (không cắt người khi văng xa), tiến chậm; trục dọc lên nhanh xuống êm
    const V = this.cv || (this.cv = { x: 0, y: 0, z: 0 }); if (!(dt > 0)) { V.x = V.y = V.z = 0; }
    const sd = (cur, tgt, vel, w) => { const x = w * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), ch = cur - tgt, tmp = (V[vel] + w * ch) * dt; V[vel] = (V[vel] - w * tmp) * ex; return tgt + (ch + tmp) * ex; };
    if (dt > 0) { c.x = sd(c.x, c.tx, 'x', 9); c.y = sd(c.y, c.ty, 'y', c.ty < c.y ? 10 : 6); c.z = sd(c.z, c.tz, 'z', c.tz < c.z ? 8.5 : 3.2); }
    // lệch tức thời còn cắt người (văng quá nhanh) → kéo zoom ngay về mức an toàn
    if (dt > 0) { const L = vw * (pl ? cf - 0.03 : cf), R = vw * (pl ? 0.72 - cf : 1 - cf), m = mX * 0.55; if (x0 - m < c.x - L / c.z || x1 + m > c.x + R / c.z) c.z = Math.max(zMin, Math.min(c.z, L / Math.max(c.x - x0 + m, 1), R / Math.max(x1 + m - c.x, 1))); }
    // rung tay rất nhẹ (máy quay cầm tay): biên độ vài điểm ảnh, tần số thấp
    const T = this.time; this.hand = this.handOn === false ? 0 : 1; c.hx = Math.sin(T * 0.53) * 1.4 + Math.sin(T * 1.27 + 1.1) * 0.6; c.hy = Math.sin(T * 0.71 + 0.4) * 1.0 + Math.sin(T * 1.9) * 0.35;
  }
  // ---------- va chạm: lóe sáng, tia lửa, vệt chém, nứt đất, hiệu ứng hệ ----------
  impact(x, y, d, big, W, el, c, team) {
    const q = this.quality, K = hitKind(W), heavy = K && K.heavy, edge = K && K.edge, gun = K && K.gun, ec = el ? (el === 'ki' ? c : EL_C[el]) : null, R = Math.random;
    const base = d > 0 ? -0.32 : Math.PI + 0.32, dk = this._dmg > 0 ? Math.max(0.75, Math.min(1.6, 0.62 + this._dmg / 42)) : 1; // tia/chớp theo sát thương: nhát nhẹ gọn, nhát nặng loé to & toé xa
    this.fx.push({ t: 'impact', x, y, life: (big ? 0.15 : 0.1) * (0.85 + dk * 0.15), l0: (big ? 0.15 : 0.1) * (0.85 + dk * 0.15), s: (big ? 1.4 : 1) * (heavy ? 1.2 : gun ? 0.6 : 1) * dk, a: base + (R() - 0.5) * 0.5, c: ec || '#ffe6b8' });
    if (dk > 1.25 && !gun) this.fx.push({ t: 'flare', x, y, life: 0.12 + (dk - 1.25) * 0.15, l0: 0.12 + (dk - 1.25) * 0.15, r: 34 * dk, a: base + (R() - 0.5) * 0.4, c: ec || '#ffd8a0' });
    if (edge || (!K && big && !this._skHit)) this.fx.push({ t: 'cut', x, y, a: (d > 0 ? -0.6 : 0.6) + (R() - 0.5) * 0.7 + (R() < 0.3 ? Math.PI / 2 * (R() < 0.5 ? 1 : -1) * 0.6 : 0), d, life: big ? 0.24 : 0.16, l0: big ? 0.24 : 0.16, s: (big ? 1.35 : 1) * (heavy ? 1.25 : 1), c: ec || '#ffffff', heavy });
    // tia lửa theo chất liệu: thép trên thép toé nhiều tia nóng; lưỡi vào vải/thịt chỉ vài tia lạnh rất ngắn (không phải pháo hoa),
    // thay bằng bụi vải bung theo hướng đòn + hơi bụi; đá vỡ vụn; gỗ (vũ khí cán gỗ vào vải) không tia lửa
    const mat = this._mat || 'cloth', hard = mat === 'metal' || mat === 'stone', soft = !hard && mat !== 'ether';
    const ns = Math.round((gun ? 4 : hard ? (edge ? 10 : 6) : edge ? 3 : 1) * (big ? 1.6 : 1) * (q ? 1 : 0.5) * dk);
    for (let i = 0; i < ns; i++) { const a = base + (R() - 0.5) * (edge ? 1.4 : 2.2), s = ((edge ? 380 : 260) + R() * (big ? 720 : 480) * (hard ? 1 : 0.6)) * (0.8 + dk * 0.2); this.sp('spark', x, y, Math.cos(a) * s, Math.sin(a) * s, (hard ? 0.14 + R() * 0.26 : 0.06 + R() * 0.08), hard ? (i % 3 ? (ec || '#ffc070') : '#fff4dc') : (ec || '#f4ecdc'), 1, 1500); }
    if (soft && !gun) { // bụi vải/hơi bụi: hạt mịn văng theo hướng đòn, chậm dần; cùn → bung tròn hơn
      const dc = mat === 'fur' ? '#b8a890' : '#d8ccb8', nd = Math.round((edge ? 4 : 6) * (big ? 1.5 : 1) * (heavy ? 1.3 : 1) * (q ? 1 : 0.5) * dk);
      for (let i = 0; i < nd; i++) { const a = base + (R() - 0.5) * (edge ? 0.9 : 2.0), sp = (edge ? 220 : 170) + R() * (big ? 320 : 200); this.sp('fdust', x + (R() - 0.5) * 10, y + (R() - 0.5) * 16, Math.cos(a) * sp, Math.sin(a) * sp - 10, 0.18 + R() * 0.16, dc, (edge ? 2 : 2.8) + R() * 2.4 * (big ? 1.3 : 1), 0); }
      if (q) for (let i = 0; i < (edge ? 4 : 2) * (big ? 2 : 1); i++) { const a = base + (R() - 0.5) * 1.1, sp = 240 + R() * 380; this.sp('fiber', x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, 0.22 + R() * 0.18, mat === 'leather' ? '#6a5242' : '#d4c8b2', 0.8 + R() * 0.6, 900); } }
    if (mat === 'stone') for (let i = 0; i < (q ? 6 : 3); i++) { const a = base + (R() - 0.5) * 2, sp = 200 + R() * 360, p = this.sp('rock', x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, 0.6, '#6a625a', 2 + R() * 3, 1500); p.vr = (R() - 0.5) * 20; }
    if (!edge && !gun) this.fx.push({ t: 'shock2', x, y, d, life: big ? 0.22 : 0.16, l0: big ? 0.22 : 0.16, r: (big ? 46 : 32) * (heavy ? 1.2 : 1) });
    if (heavy) { const dust = this.dustC(); if (big) { this.fx.push({ t: 'crack', x, v: (R() * 3) | 0, life: 1.8, l0: 1.8, s: 0.75 + R() * 0.3 }); for (let i = 0; i < (q ? 5 : 3); i++) { const p = this.sp('rock', x + (R() - 0.5) * 40, -2, (R() - 0.5) * 380, -220 - R() * 380, 0.8, shade(this.map ? this.map.ground : '#5a4a4a', 0.25), 2 + R() * 3.5, 1600); p.vr = (R() - 0.5) * 20; } }
      for (let i = 0; i < (big ? (q ? 6 : 3) : 2); i++) { const s = (R() < 0.5 ? -1 : 1) * (60 + R() * 260); this.sp('dust', x + (R() - 0.5) * 40, -4, s, -20 - R() * 50, 0.6 + R() * 0.4, dust, 9 + R() * 10, 0); } }
    if (el && q) this.elBurst(x, y, el, big ? 7 : 4, d, ec);
    else if (el) this.elBurst(x, y, el, 2, d, ec);
    this.kick(d * (heavy ? (big ? 9 : 4) : big ? 5 : 2), heavy && big ? 3 : 0);
    // rung theo sức nặng: nhát nhẹ gần như không rung, vũ khí nặng/đòn to rung rõ; cùn nặng có vành khí méo lan ra
    this.shake = Math.max(this.shake, (heavy ? (big ? 6 : 3.5) : big ? 2.2 : 0.7) * (0.7 + dk * 0.3)); if (heavy && !gun) this.fx.push({ t: 'dring', x, y, life: 0.32, l0: 0.32, r: big ? 150 : 110 });
    if (heavy && big && !gun) { this.flash = Math.max(this.flash, 0.03); this.flashC = '#fff0dc'; }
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
        this._mat = matOf(tf); if (thr) this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.1, l0: 0.1, s: 0.9, a: (R() - 0.5) * 0.4, c: '#ffe6c8', blunt: 1 }); else if (e.leg) this.legImpact(e, b); else { this._skHit = !!e.sk; this._dmg = e.dmg || 0; this.impact(e.x, e.y, e.dir || 1, e.big, W, el, e.c, e.team); this._skHit = false; this._dmg = 0; } this.hitExtra(e, b); this.wxHit(e.x, e.y, e.dir || 1, pw, tf);
        // thông thạo 3★+: tia lửa mang màu vệt chém của người chơi
        if (b && e.by != null && e.w && !e.sk && !e.leg && !thr) { const A = b.f.find((f) => f.id === e.by), cs = A && A.look && A.look.cos; if (cs && cs.spark) this.cosSpark(e.x, e.y, e.dir || 1, e.big, cs); else { const gv = A && this.vis.get(A.id), g = gv && gv.gv; if (g && g.wr >= 3) this.rarHit(e, g); } }
        this.addNum(e, tf, crit);
        // ánh sáng trúng đòn: chớp sáng/nhạt màu rất ngắn, mạnh theo lực đánh (không phải khối trắng)
        const vv = this.vis.get(e.f); if (vv) { vv.fl0 = vv.flash = e.big || hv ? 0.1 : 0.065; vv.flK = Math.min(1, 0.3 + pw * 0.18);
          // khựng đòn: thân người trúng rung ngang tần số cao trong lúc lõi đứng hình (nặng → biên độ lớn, lâu hơn)
          vv.hsA = (hv ? 3.4 : K && K.edge ? 1.6 : 2.2) * (e.big ? 1.35 : 1) * (e.sk ? 0.8 : 1); vv.hsD = e.dir || 1; vv.hsT = 0; }
        this.lastHit = { x: e.x, y: e.y };
        if ((e.big || hv) && !e.sk) this.punch(e.x, e.y, Math.min(0.06, 0.016 + 0.011 * pw)); break; }
      case 'block': { if (e.c === '#ffd9a0' && e.force === 0.8) break; // va kiếm: 'clash' vẽ riêng
        let bf = null, bd = 1e9; const fk = 0.6 + Math.min(1, e.force || 0.5) * 0.7; if (b) { for (const f of b.f) { const d = Math.abs(f.x - e.x); if (f.st === 'block' && d < bd) { bd = d; bf = f; } } if (bf && !bf.beast) visOf(this.vis, bf).bk = 0.14; }
        // va kiếm: chớp lạnh + chùm tia lửa nóng bắn ngược về phía kẻ tấn công
        const dir = bf ? bf.face : 1, lo = !!(bf && bf.crouch), ey = lo ? bf.y - 30 * bf.sc : e.y; if (lo) this.lowBlock(e.x, ey, dir); this.fx.push({ t: 'impact', x: e.x, y: ey, life: 0.07, l0: 0.07, s: 0.7, a: (dir > 0 ? -0.9 : Math.PI + 0.9), c: '#ffe8c8' }); this.fx.push({ t: 'shield', x: e.x, y: ey, life: 0.18, l0: 0.18, c: e.c, d: dir, lo });
        this.fx.push({ t: 'dring', x: e.x, y: ey, life: 0.22, l0: 0.22, r: 54 + fk * 30 });
        // tia lửa đỡ đòn: bắn ngược về phía kẻ tấn công, toả theo mặt lưỡi; vài tia rất nhanh + vài hạt xỉ rơi
        for (let i = 0; i < Math.round(((q ? 12 : 6) - (lo ? 3 : 0)) * fk); i++) { const fast = i % 4 === 0, a = (dir > 0 ? (lo ? -0.3 : -0.55) : Math.PI + (lo ? 0.3 : 0.55)) + (R() - 0.5) * (lo ? 1.1 : fast ? 0.8 : 1.7), s = (fast ? 900 + R() * 500 : 240 + R() * 560) * (0.7 + fk * 0.3); this.sp('spark', e.x, ey, Math.cos(a) * s, Math.sin(a) * s, fast ? 0.07 + R() * 0.05 : 0.16 + R() * 0.3, i % 2 ? '#ffc070' : '#fff6e0', 1, 1600); }
        if (q) for (let i = 0; i < 2; i++) { const a = -Math.PI / 2 + dir * (0.3 + R() * 0.8), v = 140 + R() * 200; this.sp('spark', e.x, ey, Math.cos(a) * v, Math.sin(a) * v, 0.5 + R() * 0.3, '#ffb060', 1, 1500); }
        // người đỡ bị đẩy lùi: bụi bị gót chân cày lên phía sau
        if (bf && bf.ground !== false) { const n = Math.round((q ? 4 : 2) * fk); for (let i = 0; i < n; i++) this.sp('fdust', bf.x - dir * (6 + R() * 16) * bf.sc, bf.y - 1, -dir * (60 + R() * 150) * fk, -4 - R() * 14, 0.35 + R() * 0.2, this.dustC(), 4 + R() * 4, 0); }
        this.kick(-dir * 2); this.shake = Math.max(this.shake, 0.8 + fk);
        // bổ vỡ (vũ khí nặng) đập vào thủ: mảnh thủ văng
        if (bf && b) { const at = b.f.find((f) => f.team !== bf.team && f.st === 'atk' && f.mv && f.mv.id === 'crush' && Math.abs(f.x - bf.x) < 300); if (at) { for (let i = 0; i < (q ? 6 : 3); i++) { const a = (dir > 0 ? -0.5 : Math.PI + 0.5) + (R() - 0.5) * 1.8, v2 = 200 + R() * 380, p = this.sp('shard', e.x, e.y, Math.cos(a) * v2, Math.sin(a) * v2 - 100, 0.5 + R() * 0.3, R() < 0.5 ? '#cfeaff' : '#ffe6a8', 2.5 + R() * 3, 1500); p.vr = (R() - 0.5) * 24; } this.shake = Math.max(this.shake, 6); } }
        break; }
      case 'clash': this.clashFx(e, b); break;
      case 'whiff': { // chém hụt: một vệt khí bị xé rất mờ ở cuối đường vung + vài hạt bụi trôi – đọc được nhưng không ồn
        const f = b && b.f.find((g) => g.id === e.f), d = f ? f.face : 1; this.fx.push({ t: 'whiffS', x: e.x, y: e.y, d, life: 0.32, l0: 0.32, s: f ? f.sc : 1 });
        for (let i = 0; i < (q ? 3 : 1); i++) this.sp('mote', e.x + d * R() * 20, e.y + (R() - 0.5) * 40, d * (60 + R() * 90), -10 - R() * 30, 0.4 + R() * 0.2, '#efe8dc', 1.1, 0); break; }
      case 'punish': { // trừng phạt: loé hổ phách gắt + vành dồn lực + tia nóng toé xa (nặng hơn trúng thường) – thưởng thị giác cho việc đọc đòn
        this.fx.push({ t: 'flare', x: e.x, y: e.y, life: 0.2, l0: 0.2, r: 70, a: (R() - 0.5) * 0.5, c: '#ffb860' }); this.fx.push({ t: 'clashW', x: e.x, y: e.y, life: 0.28, l0: 0.28, r: 120 });
        this.fx.push({ t: 'pline', x: e.x, y: e.y, life: 0.22, l0: 0.22, seed: R() * 99 });
        for (let i = 0; i < (q ? 10 : 5); i++) { const a = R() * TAU, v = 300 + R() * 560; this.sp('spark', e.x, e.y, Math.cos(a) * v, Math.sin(a) * v - 80, 0.18 + R() * 0.24, i % 2 ? '#ffd8a0' : '#fff4e0', 1, 1500); }
        this.punch(e.x, e.y, 0.045); this.shake = Math.max(this.shake, 4); break; }
      case 'feint': { // nhử đòn: thế đánh thu lại – một vòng khí rất mờ co vào tay cầm vũ khí, bụi nhỏ dưới chân (gợi ý đọc được cho người tinh mắt)
        const f = b && b.f.find((g) => g.id === e.f); if (!f) break; this.fx.push({ t: 'feintS', f: f.id, x: f.x + f.face * 30 * f.sc, y: f.y - 104 * f.sc, life: 0.3, l0: 0.3 });
        if (f.ground) for (let i = 0; i < (q ? 3 : 1); i++) this.sp('fdust', f.x + f.face * (8 + R() * 10) * f.sc, f.y - 1, f.face * (30 + R() * 60), -3 - R() * 8, 0.35, this.dustC(), 4 + R() * 3, 0); break; }
      case 'counter': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.3, l0: 0.3, r: 80, c: '#e8b884' }); this.shake = Math.max(this.shake, 4); this.punch(e.x, e.y, 0.05);
        // người chơi phản đòn → băng rôn HUD đã báo, bỏ chữ nổi trong thế giới
        if (b && b.f.some((f) => hudOwn(f) && (f.counters || 0) > (f._hc || 0))) this.dropText('PHẢN ĐÒN!'); break;
      case 'cancel': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.25, l0: 0.25, r: 60, c: e.c || '#fff' }); break;
      case 'chg': this.sp('ember', e.x + (R() - 0.5) * 80, e.y + (R() - 0.5) * 90, 0, -60, 0.35, '#e8b884', 1.4, 0); break;
      case 'chgfull': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.4, l0: 0.4, r: 110, c: '#e8b884' }); this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.2, l0: 0.2, s: 1.1, a: 0, c: '#f0c898' }); this.texts.push({ s: 'TỤ LỰC ĐẦY!', en: 'FULL CHARGE!', x: e.x, y: e.y - 90, life: 0.8, c: '#e8d8bc', sz: 18 }); break;
      case 'slam': { this.shake = Math.max(this.shake, 9); this.groundHit(e.x, 1.1, '#e0b45a'); // quật ngã: thân đập đất – chớp va chạm sát đất, vòng bụi toả rộng, đá vụn
        this.fx.push({ t: 'impact', x: e.x, y: -24, life: 0.2, l0: 0.2, s: 1.7, a: (R() - 0.5) * 0.4, c: '#ffe6b8' }); this.fx.push({ t: 'gring', x: e.x, y: 0, life: 0.5, l0: 0.5, r: 170 });
        for (let i = 0; i < (q ? 8 : 4); i++) { const sd = i % 2 ? 1 : -1; this.sp('dust', e.x + sd * R() * 30, -6, sd * (160 + R() * 360), -20 - R() * 60, 0.7 + R() * 0.4, this.dustC(), 12 + R() * 12, 0); }
        this.kick(0, 6); break; }
      case 'pdodge': if (b && hudOwn(b.f.find((f) => f.id === e.f))) this.dropText('NÉ HOÀN HẢO!'); this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: 150, c: '#9fe3ff' }); this.flash = 0.08; this.flashC = '#9fe3ff'; break;
      case 'rage': if (b && hudOwn(b.f.find((f) => f.id === e.f))) this.dropText('NỘ HỒN!'); this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.6, l0: 0.6, r: 220, c: '#c4502e' }); for (let i = 0; i < (q ? 14 : 7); i++) { const a = R() * TAU; this.sp('ember', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 50, Math.cos(a) * 200, Math.sin(a) * 140 - 90, 0.8, i % 2 ? '#c4502e' : '#e8945a', 1.3, -40); } this.flash = 0.07; this.flashC = '#8a2a1a'; break;
      case 'parry': { const pf = b && b.f.find((q2) => q2.id === e.f); if (pf && pf.st === 'atk' && pf.mv && pf.mv.id === 'shBash') { // húc khiên gạt đòn: vòng khiên kim loại đập ra phía trước
          this.fx.push({ t: 'shring', x: e.x, y: e.y, d: pf.face, life: 0.42, l0: 0.42 }); for (let i = 0; i < (q ? 10 : 5); i++) { const a = (pf.face > 0 ? 0 : Math.PI) + (R() - 0.5) * 2, v2 = 260 + R() * 520; this.sp('spark', e.x, e.y, Math.cos(a) * v2, Math.sin(a) * v2, 0.2 + R() * 0.2, i % 2 ? '#ffe2a0' : '#fff6e0', 1, 1500); } this.kick(pf.face * 3); }
        this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.35, l0: 0.35, r: 90, c: '#fff' }); this.fx.push({ t: 'impact', x: e.x, y: e.y, life: 0.22, l0: 0.22, s: 1.9, a: -0.25, c: '#e0f4ff' });
        { const pf2 = b && b.f.find((q2) => q2.id === e.f), fc = pf2 ? pf2.face : 1; this.fx.push({ t: 'flare', x: e.x, y: e.y, life: 0.26, l0: 0.26, r: 80, a: fc * -0.5, c: '#d8ecff' }); this.fx.push({ t: 'defl', x: e.x, y: e.y, d: fc, life: 0.24, l0: 0.24 }); }
        for (let i = 0; i < (q ? 16 : 8); i++) { const a = R() * TAU, s = 300 + R() * 600; this.sp('spark', e.x, e.y, Math.cos(a) * s, Math.sin(a) * s, 0.2 + R() * 0.25, i % 2 ? '#fff6e0' : '#ffc070', 1, 1400); }
        this.punch(e.x, e.y, 0.035); if (!(b && b.f.some((f) => hudOwn(f) && (f.parries || 0) > (f._hp || 0)))) this.texts.push({ s: 'ĐỠ HOÀN HẢO!', en: 'PARRY!', x: e.x, y: e.y - 70, life: 0.9, l0: 0.9, c: '#e4e8ec', sz: 17 }); this.flash = 0.05; this.flashC = '#fff'; break; }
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
          this.fx.push({ t: 'gring', x: e.x, y: e.y, life: 0.42, l0: 0.42, r: 95 }); this.kick(0, 3); this.shake = Math.max(this.shake, 3);
          // thân đổ xuống sàn: váy bụi thấp dọc theo cả chiều dài người (bụi bị ép bung ra hai bên, lơ lửng lâu), vài mảnh vụn nảy lên
          const dc = this.dustC(); for (let i = 0; i < (q ? 10 : 4); i++) { const ox = (R() - 0.5) * 110, sd = ox < 0 ? -1 : 1; this.sp('fdust', e.x + ox, e.y - 1, sd * (40 + R() * 160) + ox * 0.6, -6 - R() * 26, 0.7 + R() * 0.5, dc, 6 + R() * 7, 0); }
          if (q) { for (let i = 0; i < 3; i++) this.sp('dust', e.x + (R() - 0.5) * 70, e.y - 8, (R() - 0.5) * 90, -18 - R() * 22, 1 + R() * 0.5, dc, 12 + R() * 8, 0);
            for (let i = 0; i < 5; i++) { const p = this.sp('rock', e.x + (R() - 0.5) * 80, -2, (R() - 0.5) * 220, -120 - R() * 200, 0.6, shade(this.map ? this.map.ground : '#5a4a4a', 0.2), 1.2 + R() * 1.6, 1600); p.vr = (R() - 0.5) * 20; } } }
        else if (e.soft) { // tiếp đất nặng (khựng chân): váy bụi rộng hai bên + vòng bụi thấp
          for (let i = 0; i < (q ? 7 : 3); i++) { const sd = i % 2 ? -1 : 1; this.sp('fdust', e.x + sd * (8 + R() * 14), e.y - 1, sd * (90 + R() * 200), -4 - R() * 22, 0.5 + R() * 0.25, this.dustC(), 7 + R() * 6, 0); }
          this.fx.push({ t: 'gring', x: e.x, y: e.y, life: 0.34, l0: 0.34, r: 64 }); this.kick(0, 1.5); }
        else { const sf = b && b.f.find((f) => f.stepT > 0.1 && f.ground && Math.abs(f.x - e.x) < 70);
          if (sf) { const d = sf.stepDir || sf.face; for (let i = 0; i < (q ? 5 : 2); i++) this.sp('fdust', e.x - d * (4 + R() * 12), e.y - 1, -d * (60 + R() * 160), -3 - R() * 16, 0.38 + R() * 0.2, this.dustC(), 5 + R() * 5, 0); this.sp('dust', e.x - d * 14, e.y - 6, -d * 70, -12, 0.45, this.dustC(), 7, 0); }
          else for (let i = 0; i < (q ? 4 : 2); i++) { const sd = i % 2 ? -1 : 1; this.sp('fdust', e.x + sd * (6 + R() * 10), e.y - 1, sd * (50 + R() * 110), -R() * 18, 0.4 + R() * 0.2, this.dustC(), 5 + R() * 4, 0); } } break;
      case 'jump': for (let i = 0; i < 4; i++) this.sp('dust', e.x, e.y - 2, (R() - 0.5) * 200, -R() * 40, 0.35, this.dustC(), 5 + R() * 6, 0); break;
      case 'jump2': this.fx.push({ t: 'ring2', x: e.x, y: e.y + 30, life: 0.25, l0: 0.25, r: 34, c: e.c }); break;
      case 'shock': if (e.big) { this.plungeShock(e); break; } this.fx.push({ t: 'shock', x: e.x, y: e.y, life: 0.4, l0: 0.4, r: 150, c: e.c }); this.groundHit(e.x, 1, null); break;
      case 'dash': this.fx.push({ t: 'speed', x: e.x, y: e.y, d: e.d, life: 0.22, l0: 0.22, c: e.c }); for (let i = 0; i < (q ? 6 : 3); i++) this.sp(i % 2 ? 'fdust' : 'dust', e.x - e.d * (6 + R() * 14), e.y + 68, -e.d * (80 + R() * 180), -R() * (i % 2 ? 14 : 30), 0.3 + R() * 0.25, this.dustC(), 5 + R() * 5, 0); break;
      case 'cast': this.fx.push({ t: 'circle', x: e.x, f: e.f, life: Math.max(0.35, e.t + 0.2), l0: Math.max(0.35, e.t + 0.2), c: e.c }); break;
      case 'aura': this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.5, l0: 0.5, r: 160, c: e.gold ? '#e0a45c' : e.c }); for (let i = 0; i < (q ? 12 : 6); i++) { const a = R() * TAU; this.sp('ember', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 50, Math.cos(a) * 160, Math.sin(a) * 120 - 80, 0.7, e.gold ? '#e0a45c' : '#e07a4a', 1.3, -40); } if (e.gold) { this.flash = 0.08; this.flashC = '#e8b884'; } break;
      case 'poof': for (let i = 0; i < 9; i++) this.sp('smoke', e.x + (R() - 0.5) * 40, e.y + (R() - 0.5) * 60, (R() - 0.5) * 120, -30 - R() * 60, 0.5, '#e8e4f0', 14 + R() * 12, 0); break;
      case 'after': this.fx.push({ t: 'after', x: e.x, y: e.y, f: e.f, face: e.face, life: 0.34, l0: 0.34, c: e.c });
        for (let i = 0; i < (q ? 5 : 2); i++) this.sp('smoke', e.x + (R() - 0.5) * 30, e.y - 20 - R() * 110, -(e.face || 1) * (40 + R() * 80), -10 - R() * 30, 0.45 + R() * 0.25, '#3a3036', 10 + R() * 10, 0);
        this.fx.push({ t: 'speed', x: e.x, y: e.y - 80, d: e.face || 1, life: 0.2, l0: 0.2 }); break;
      case 'spike': this.fx.push({ t: 'spike', x: e.x, life: 0.7, l0: 0.7, c: e.c }); for (let i = 0; i < (q ? 5 : 2); i++) { const p = this.sp('shard', e.x + (R() - 0.5) * 20, -10, (R() - 0.5) * 300, -200 - R() * 300, 0.5, '#e8f8ff', 3 + R() * 3, 1400); p.vr = (R() - 0.5) * 20; } this.sp('smoke', e.x, -10, 0, -30, 0.6, '#e0f4ff', 18, 0); break;
      case 'bolt': { this.fx.push({ t: 'bolt', x: e.x, life: 0.32, l0: 0.32, c: e.c || '#f2e14e', seed: R() * 1000 }); this.fx.push({ t: 'scorch', x: e.x, life: 1.6, l0: 1.6, s: 0.6 }); this.flash = Math.max(this.flash, 0.06); this.flashC = '#fffbe0'; this.bolt = 0.15;
        for (let i = 0; i < (q ? 10 : 5); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.6, s = 300 + R() * 600; this.sp('spark', e.x, -4, Math.cos(a) * s, Math.sin(a) * s, 0.15 + R() * 0.2, i % 2 ? '#ffffff' : '#f6ee9a', 1, 1600); } break; }
      case 'hand': this.fx.push({ t: 'hand', x: e.x, life: 0.9, l0: 0.9, c: e.c }); this.groundHit(e.x, 0.8, null); break;
      case 'coffin': this.fx.push({ t: 'coffin', x: e.x, life: 2.2, l0: 2.2, c: e.c, w: e.w }); for (let i = 0; i < 4; i++) this.sp('smoke', e.x + (R() - 0.5) * 60, -20 - R() * 80, (R() - 0.5) * 60, -20, 0.8, '#e6f8ff', 22, 0); break;
      case 'sand': this.fx.push({ t: 'sand', x: e.x, life: 1.4, l0: 1.4, c: e.c }); for (let i = 0; i < 6; i++) this.sp('dust', e.x + (R() - 0.5) * 80, -4, (R() - 0.5) * 200, -40 - R() * 80, 0.8, '#d8b88a', 14, 0); break;
      case 'blackfire': this.fx.push({ t: 'blackfire', x: e.x, life: 1.2, l0: 1.2, c: e.c }); for (let i = 0; i < 6; i++) this.sp('wisp', e.x + (R() - 0.5) * 60, -R() * 60, (R() - 0.5) * 40, -60 - R() * 80, 0.8, '#140a20', 18, 0); break;
      case 'crush': this.fx.push({ t: 'ring', x: e.x, y: -70, life: 0.3, l0: 0.3, r: 80, c: e.c }); this.fx.push({ t: 'impact', x: e.x, y: -70, life: 0.14, l0: 0.14, s: 1.4, a: 0, c: '#ffe6b8' }); break;
      case 'wave': this.fx.push({ t: 'wave', x: e.x, y: e.y, r: e.r, kind: e.kind, life: 0.55, l0: 0.55, c: e.c }); if (e.kind === 'flash') { this.flash = 0.3; this.flashC = '#fffbe0'; }
        if (e.kind === 'quake') { this.groundHit(e.x, 1.6, null); { const dc = this.dustC(); this.fx.push({ t: 'crack', x: e.x, v: (R() * 3) | 0, life: 2, l0: 2, s: 1.1 }); this.fx.push({ t: 'dring', x: e.x, y: -6, life: 0.45, l0: 0.45, r: Math.min(420, e.r * 0.8), fl: 0.16 });
            // sóng đất: tường bụi sát mặt sàn chạy ra hai phía
            for (let i = 0; i < (q ? 16 : 7); i++) { const sd = i % 2 ? 1 : -1; this.sp('dust', e.x + sd * R() * 40, -8 - R() * 10, sd * (420 + R() * 520), -10 - R() * 40, 0.7 + R() * 0.4, dc, 12 + R() * 12, 0); } } for (let i = 0; i < (q ? 20 : 10); i++) { const p = this.sp('rock', e.x + (R() - 0.5) * e.r * 2, 0, (R() - 0.5) * 100, -200 - R() * 400, 0.8, '#8a6a4a', 3 + R() * 4, 1400); p.vr = (R() - 0.5) * 16; } } break;
      case 'slashfx': this.fx.push({ t: 'cut', x: e.x, y: e.y, a: (R() - 0.5) * 1.2, d: e.d || 1, life: e.big ? 0.3 : 0.2, l0: e.big ? 0.3 : 0.2, s: e.big ? 2.2 : 1.6, c: e.c || '#fff' }); break;
      case 'log': this.fx.push({ t: 'log', x: e.x, y: e.y, life: 1, l0: 1, c: e.c }); break;
      case 'rise': this.fx.push({ t: 'ring2', x: e.x, y: -10, life: 0.3, l0: 0.3, r: 60, c: e.c }); this.groundHit(e.x, 0.6, null); for (let i = 0; i < 8; i++) { const p = this.sp('rock', e.x + (R() - 0.5) * 50, 0, (R() - 0.5) * 200, -200 - R() * 300, 0.6, '#8a6a4a', 3 + R() * 4, 1400); p.vr = (R() - 0.5) * 16; } break;
      case 'crumble': for (let i = 0; i < 12; i++) { const p = this.sp('rock', e.x + (R() - 0.5) * 40, -R() * 180, (R() - 0.5) * 200, -R() * 200, 0.7, '#8a6a4a', 4 + R() * 5, 1400); p.vr = (R() - 0.5) * 12; } for (let i = 0; i < 4; i++) this.sp('dust', e.x + (R() - 0.5) * 40, -R() * 100, (R() - 0.5) * 80, -10, 0.7, '#b89a7a', 16, 0); break;
      case 'geyser': this.fx.push({ t: 'geyser', x: e.x, life: 0.7, l0: 0.7, c: '#ff7a3a' }); for (let i = 0; i < (q ? 12 : 6); i++) this.sp('ember', e.x + (R() - 0.5) * 30, -10, (R() - 0.5) * 200, -400 - R() * 400, 0.8, R() < 0.5 ? '#ffb04a' : '#ff6a2a', 2.5, 900); this.fx.push({ t: 'scorch', x: e.x, life: 1.6, l0: 1.6, s: 0.5 }); break;
      case 'zap': this.fx.push({ t: 'zap', pts: e.pts, life: 0.14, l0: 0.14, c: e.c, seed: R() * 100 }); break;
      case 'muzzle': this.muzzle(e); break;
      case 'pop': for (let i = 0; i < 5; i++) this.sp('spark', e.x, e.y, (R() - 0.5) * 300, (R() - 0.5) * 300, 0.15, e.c || '#fff', 1, 0); break;
      case 'clink': this.fx.push({ t: 'impact', x: e.x, y: -10, life: 0.07, l0: 0.07, s: 0.6, a: -0.3, c: '#e0eeff' }); this.fx.push({ t: 'stuck', x: e.x, a: (R() - 0.5) * 0.35, life: 0.9, l0: 0.9 }); this.sp('fdust', e.x, -2, (R() - 0.5) * 120, -10, 0.4, this.dustC(), 7, 0); for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.4, s = 200 + R() * 300; this.sp('spark', e.x, -10, Math.cos(a) * s, Math.sin(a) * s, 0.2, '#fff', 1, 1500); } break;
      case 'ward': this.fx.push({ t: 'hex', x: e.x, y: e.y, life: 0.25, l0: 0.25, c: e.c }); break;
      case 'armor': this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.15, l0: 0.15, r: 40, c: '#ffb04a' }); break;
      case 'swing': if (e.mv === 'iai' && b) { const f = b.f.find((q2) => q2.id === e.f); if (f && !f.beast) { const v = visOf(this.vis, f), cs = f.look && f.look.cos; v.iai = { x0: f.x, ag: 0, c: cs ? cs.c1 : '#e8f4ff', c2: cs ? cs.c2 : '#9fc4ff' };
          this.fx.push({ t: 'impact', x: f.x + f.face * 18, y: f.y - 96 * f.sc, life: 0.12, l0: 0.12, s: 0.9, a: f.face > 0 ? 0 : Math.PI, c: '#e8f4ff' }); } } break;
      case 'gbreak': this.guardShatter(e, b); this.punch(e.x, e.y || -90, 0.05); break;
      case 'die': if (e.main || e.boss) { this.flash = 0.1; this.flashC = '#fff'; } break;
      case 'ko': this.koT = 2.4; { const L = this.lastHit; if (L) this.punch(L.x, L.y, 0.085); } this.koFl = 1; break;
    }
  }
  // số sát thương gộp theo mục tiêu: đòn liên tiếp (≤0,45 s) cộng dồn vào một con số, nảy nhẹ mỗi lần cộng
  addNum(e, tf, crit) { const v = Math.round(e.dmg || 0); if (!(v > 0)) return; const T = this.time, id = e.f;
    const c = crit ? '#f0bf86' : e.team === 0 ? '#d99470' : '#ece4d2';
    for (const n of this.nums) if (n.tid === id && id != null && n.life > 0 && T - n.tl < 0.45) { n.v += v; n.tl = T; n.life = n.l0 = crit || n.crit ? 1.1 : 0.95; n.pop = 1; n.hits++; if (crit) { n.crit = 1; n.c = c; } if (e.big) n.big = 1; return; }
    const hy = tf ? tf.y - ((tf.hh || 150) * (tf.sc || 1) + 16) : e.y - 40; this.nums.push({ tid: id, x: tf ? tf.x : e.x, y: hy, v, life: crit ? 1.1 : 0.95, l0: crit ? 1.1 : 0.95, big: e.big, crit, c, tl: T, pop: 1, hits: 1, rise: 0 }); }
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
    this.fx.push({ t: 'flare', x: e.x + face * 16, y: e.y, life: 0.24, l0: 0.24, r: 74, a: 0.4, c: '#ffd890' }); this.flash = Math.max(this.flash, 0.05); this.flashC = '#ffe8c0';
    if (d0 && d0.ground) for (let i = 0; i < (q ? 6 : 3); i++) this.sp('fdust', d0.x - face * R() * 14, -1, -face * (90 + R() * 220), -4 - R() * 20, 0.5 + R() * 0.3, this.dustC(), 6 + R() * 6, 0);
    const cr = !!(d0 && b.f.some((f) => f.team !== d0.team && f.st === 'atk' && f.mv && f.mv.id === 'crush' && Math.abs(f.x - d0.x) < 320)), k = cr ? 1.35 : 1;
    this.fx.push({ t: 'gshat', x: e.x + face * 18, y: e.y, d: face, life: 0.5, l0: 0.5, s: k, seed: R() * 99, c: cr ? '#ffd890' : '#bfe6ff' });
    this.fx.push({ t: 'ring2', x: e.x + face * 18, y: e.y, life: 0.26, l0: 0.26, r: 54 * k, c: '#e8c8a0' });
    const n = Math.round((q ? 8 : 4) * k); for (let i = 0; i < n; i++) { const a = (face > 0 ? Math.PI : 0) + (R() - 0.5) * 1.4, v2 = 160 + R() * 300 * k; this.sp(i % 2 ? 'fiber' : 'fdust', e.x - face * 10, e.y + (R() - 0.5) * 50, Math.cos(a) * v2, Math.sin(a) * v2 - 60, 0.3 + R() * 0.25, i % 2 ? '#d4c8b2' : '#e8dccb', i % 2 ? 0.9 : 4 + R() * 4, i % 2 ? 900 : 0); }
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
    this.time += dt; this._dt = dt; vfxFrame(this.time);
    // (đợt 29) bậc "siêu" bên trong bậc hiệu ứng: chi tiết thêm (quầng sau thân, vệt sáng lưỡi dày hơn) chỉ bật khi khung hình dư sức (≥ ~52 fps đều); tụt → tắt ngay, chờ 8 s mới bật lại
    { const e = this._fe = (this._fe || 1 / 60) + (Math.min(0.1, dt) - (this._fe || 1 / 60)) * 0.08; if (e > 1 / 50) this._ulT = this.time + 8; this.ultra = !!this.quality && e < 1 / 52 && this.time > (this._ulT || 0); } vfxPump(this.koT > 0 ? 1 : 2.5); this._vw = vw; this._vh = vh; const T = this.time, c = this.cam, m = this.map || MAP.temple;
    // rung: nhiễu mượt (tổng sin lệch pha) thay vì giật ngẫu nhiên từng khung + cú giật có hướng tắt dần
    const sh = this.shake > 0.2 ? Math.min(10, this.shake) : 0; this.shake *= Math.pow(0.0008, dt); const kd = Math.pow(0.0004, dt); this.kx *= kd; this.ky *= kd;
    // kiềm chế rung: biên độ theo cỡ màn (điện thoại 390 px không rung bằng điểm ảnh của màn 720 px), trần 10
    const shk = Math.max(0.55, Math.min(1, vh / 720)), shx = ((sh ? sh * (Math.sin(T * 53.1) * 0.6 + Math.sin(T * 91.7 + 1.3) * 0.4) * 0.8 : 0) + this.kx) * shk, shy = ((sh ? sh * (Math.sin(T * 61.3 + 0.7) * 0.6 + Math.sin(T * 79.1 + 2.1) * 0.4) * 0.7 : 0) + this.ky) * shk;
    // cú đẩy zoom (đòn nặng/phản đòn/K.O.): phóng nhẹ quanh điểm va chạm, lên trong ~35 ms rồi nhả êm – không lắc, không gây chóng mặt
    let zp = 0; if (this.zpA > 0.001) { this.zpT += dt; const t = this.zpT; zp = this.zpA * (t < 0.035 ? t / 0.035 : Math.exp(-(t - 0.035) * 6.5)); if (t > 0.035 && zp < 0.001) this.zpA = 0; }
    const z = c.z * (1 + zp), gy = vh * this.gyF(vw, vh), cx = vw * (this.cf || 0.5), hx = this.hand ? c.hx || 0 : 0, hy = this.hand ? c.hy || 0 : 0, pk = zp ? (1 - 1 / (1 + zp)) * 0.65 : 0;
    const camX = c.x + ((this.zpX || 0) - c.x) * pk, camY = c.y + ((this.zpY || 0) - c.y) * pk * 0.5;
    const WX = (x) => (x - camX) * z + cx + shx + hx, WY = (y) => gy + (y - camY) * z + shy + hy;
    this.view = { z, gy: gy + hy, cx: cx + hx, x: camX, y: camY };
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
    // (đợt 26) tia nắng thể tích: vài luồng sáng mềm từ mặt trời của cảnh chéo xuống sàn đấu, thở chậm (ảnh dải vẽ sẵn, cộng sáng; chỉ máy tính)
    if (this.quality && !this.pad && !this.noShaft && this.V && this.V.sun && this._sunP) this.drawShafts(ctx, vw, gl, z);
    // bệ
    this._gy = gl; for (const [px, py, pw] of b.plats) this.drawPlat(ctx, WX(px - pw / 2), WY(py), pw * z, z);
    // vạch cảnh báo
    for (const mk of b.marks) this.drawMark(ctx, mk, WX, WY, z);
    // tường đất
    for (const w of b.walls) this.drawWall(ctx, w, WX, WY, z);
    if (opt && opt.under) opt.under(ctx, WX, WY, z);
    // bóng đổ: quầng mềm + bóng tiếp đất đậm sát chân + (ban ngày) bóng dài ngả theo hướng nắng. Ảnh vẽ sẵn, mỗi người 2–3 drawImage
    // bóng đổ theo ánh sáng bản đồ: màu bóng = màu môi trường (trời/đất) tối đi, không phải tím cố định → bóng tuyết xanh lạnh, bóng hoàng hôn nâu tím, sân gỗ nâu ấm
    if (!this.shSpr || this.shK !== this.mapId) { const L0 = this.light || {}, a0 = hexOf(L0.amb || '#3a3a4a'), g0 = hexOf(this.map ? this.map.ground : '#303030'), col = lerpC(lerpC(a0, g0, 0.45), '#000000', 0.78), cr = parseInt(col.slice(1, 3), 16) + ',' + parseInt(col.slice(3, 5), 16) + ',' + parseInt(col.slice(5, 7), 16);
      this.shK = this.mapId; const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(64, 16, 2, 64, 16, 64); g.addColorStop(0, 'rgba(' + cr + ',0.66)'); g.addColorStop(0.35, 'rgba(' + cr + ',0.44)'); g.addColorStop(1, 'rgba(' + cr + ',0)'); x.setTransform(1, 0, 0, 0.25, 0, 12); x.fillStyle = g; x.fillRect(0, -48, 128, 128); this.shSpr = c;
      // bóng tiếp đất (che khuất môi trường) cho từng bàn chân: lõi đậm nhỏ, mép mềm
      const c3 = document.createElement('canvas'); c3.width = 64; c3.height = 16; const x3 = c3.getContext('2d'), g3 = x3.createRadialGradient(32, 8, 1, 32, 8, 32); g3.addColorStop(0, 'rgba(' + cr + ',0.92)'); g3.addColorStop(0.4, 'rgba(' + cr + ',0.55)'); g3.addColorStop(1, 'rgba(' + cr + ',0)'); x3.setTransform(1, 0, 0, 0.25, 0, 6); x3.fillStyle = g3; x3.fillRect(0, -24, 64, 64); this.shFoot = c3;
      this.shL = [1, -1].map((dr) => { const c2 = document.createElement('canvas'); c2.width = 128; c2.height = 16; const x2 = c2.getContext('2d'), g2 = x2.createLinearGradient(dr > 0 ? 0 : 128, 0, dr > 0 ? 128 : 0, 0); g2.addColorStop(0, 'rgba(' + cr + ',0.55)'); g2.addColorStop(0.5, 'rgba(' + cr + ',0.22)'); g2.addColorStop(1, 'rgba(' + cr + ',0)'); x2.fillStyle = g2; x2.beginPath(); x2.ellipse(64, 8, 63, 7, 0, 0, TAU); x2.fill(); return c2; }); }
    const ld = LDIR[this.mapId] || 0, gY = WY(0), wet = this.quality && this.V ? this.V.wet || 0 : 0, vhh = vh;
    for (const f of b.f) { if (f.dead && f.deadT > 2.5 && !f.main) continue; const vv = this.vis.get(f.id), rg = vv && vv.rag, hgt = Math.max(0, -(f.ry != null ? f.ry : f.y)), s = Math.max(0.3, 1 - hgt / 500), big = f.beast === 'golem' ? 1.4 : 1, flat = f.st === 'down' || f.dead ? 1.5 : 1;
      const fx0 = WX(rg ? rg.P[0] : f.rx != null ? f.rx : f.x), w = 46 * f.sc * z * s * big * flat, h = 11 * z * s;
      ctx.globalAlpha = Math.min(1, 0.5 + s * 0.5) * 0.78; ctx.drawImage(this.shSpr, fx0 - w, gY + 2 - h, w * 2, h * 2);
      // bóng tiếp đất từng bàn chân (theo khớp chân thật của tư thế): nhấc chân lên → bóng nhạt & loang ra
      let feet = 0; if (vv && !rg && !f.beast && !f.post && vv.p && hgt < 30 && f.st !== 'down' && !f.dead && Math.abs((vv.dp || vv.p)[12] || 0) < 25) { const pp = vv.dp || vv.p, fl = pSolve(pp), fc = (vv.face != null ? vv.face : f.face) || 1, ox = ((vv.lunge || 0) - (vv.sv || 0) * 0.7) * f.sc;
        for (const k of LA0_scene) { const lift = Math.max(0, fl - PJ[k + 1]) * f.sc + hgt, a = Math.max(0, 1 - lift / 26); if (a <= 0.02) continue; const px = WX((f.rx != null ? f.rx : f.x) + ox * fc + PJ[k] * f.sc * fc + fc * 4 * f.sc), fw = (15 + lift * 0.35) * f.sc * z, fh = 3.8 * z * (1 + lift * 0.02);
          ctx.globalAlpha = a * a; ctx.drawImage(this.shFoot, px - fw, gY + 1 - fh, fw * 2, fh * 2); feet++; } }
      if (!feet && s > 0.55) { const cw = w * 0.5, ch = h * 0.5; ctx.globalAlpha = (s - 0.55) * 1.6; ctx.drawImage(this.shSpr, fx0 - cw, gY + 1 - ch, cw * 2, ch * 2); }
      // mặt đất ướt: phản chiếu mờ của người đứng trên đó – vệt sáng/tối kéo dọc xuống dưới chân (ảnh vẽ sẵn, 1 drawImage)
      if (wet && hgt < 60) { const rw = 20 * f.sc * z * big, rh = Math.min(vhh - gY, 70 * f.sc * z); if (rh > 2) { ctx.globalAlpha = 0.5 * wet * s; ctx.drawImage(this.reflS || (this.reflS = reflSpr()), fx0 - rw, gY + 1, rw * 2, rh); } }
      if (ld) { const L = 120 * f.sc * z * Math.abs(ld) * big * (flat > 1 ? 0.6 : 1) * s, th = 10 * z * s, img = this.shL[ld > 0 ? 0 : 1]; ctx.globalAlpha = 0.5 * Math.abs(ld) * s * s; ctx.drawImage(img, ld > 0 ? fx0 - 8 * z : fx0 + 8 * z - L, gY + 1 - th * 0.5, L, th); } }
    ctx.globalAlpha = 1;
    // (đợt 26) nền ướt: bóng phản chiếu thật của võ sĩ (lật dọc quanh mặt đất, nén phối cảnh, mờ) – dùng tư thế khung trước, không bước trạng thái
    if (wet && !this.noRefl && !this.pad) this.drawRefl(ctx, b, WX, WY, z, gY, vw, vh, wet);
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
    if (opt && opt.lt && !opt.lt.dead) this.drawLock(ctx, opt.lt, WX, WY, z, T);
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
    // chỉnh màu điện ảnh theo bản đồ: tách tông (sáng ấm/tối lạnh tuỳ cảnh) bằng một lớp 'soft-light' dọc + viền tối mang màu bóng của cảnh.
    // K.O.: cả khung nhạt màu dần trong lúc chậm (khoảnh khắc lặng), rồi hồi màu
    this.grade(ctx, vw, vh, dt);
    // viền tối nhẹ
    if (this.quality) { // ảnh viền tối vẽ sẵn ở độ phân giải thấp rồi phóng to: rẻ hơn tô gradient toàn màn hình mỗi khung
      const k = vw / vh; if (!this.vig || this.vigK !== k || this.vigM !== this.mapId) { this.vigM = this.mapId; const h = 90, w = Math.round(h * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createRadialGradient(w / 2, h * 0.55, h * 0.45, w / 2, h * 0.55, h * 1.05); g.addColorStop(0, 'rgba(0,0,0,0)'); const GD = GRADE[this.mapId] || GRADE.temple;
        // tách tông nhẹ gộp vào cùng ảnh viền (không thêm lượt hoà trộn toàn màn): trên ngả màu sáng của cảnh, dưới chìm về màu bóng
        const t = x.createLinearGradient(0, 0, 0, h); t.addColorStop(0, rgba(GD[1], 0.07 * GD[2] / 0.3)); t.addColorStop(0.45, rgba(GD[1], 0)); t.addColorStop(0.78, rgba(GD[0], 0)); t.addColorStop(1, rgba(GD[0], 0.3 * GD[2] / 0.3)); x.fillStyle = t; x.fillRect(0, 0, w, h);
        g.addColorStop(1, rgba(GD[0], 0.42)); x.fillStyle = g; x.fillRect(0, 0, w, h); this.vig = c; this.vigK = k; }
      ctx.drawImage(this.vig, 0, 0, vw, vh); }
  }
  drawShafts(ctx, vw, gl, z) { const P = this._sunP, V = this.V, T = this.time, col = V.key || '#fff0d0', day = V.day != null ? V.day : 0.5;
    const dy = gl - P.y; if (dy < vw * 0.22) return; /* mặt trời sát chân trời: bỏ (các luồng chồng nhau thành một vầng sáng) */ const k0 = Math.min(1, 0.55 + day * 0.6), Lb = Math.hypot(dy, vw * 0.5) * 1.15;
    const C = this.shaftC || (this.shaftC = {}); let img = C[col]; if (!img) img = C[col] = tintSpr(this.shaftS || (this.shaftS = shaftSpr()), col);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const M = ctx.getTransform();
    for (let i = 0; i < 5; i++) { const toX = P.x + (i - 2) * vw * 0.3 + (P.x < vw / 2 ? 1 : -1) * vw * 0.18 + Math.sin(T * 0.07 + i * 2.1) * 60 * z, a = Math.atan2(gl - P.y, toX - P.x) - Math.PI / 2, br = 0.5 + 0.5 * Math.sin(T * (0.23 + i * 0.05) + i * 1.7), w = (34 + (i % 3) * 26) * z;
      ctx.globalAlpha = (this.shA || (0.06 + 0.07 * br)) * k0; ctx.setTransform(M); ctx.translate(P.x, P.y); ctx.rotate(a); ctx.drawImage(img, -w / 2, Lb * 0.12, w, Lb * 0.95); }
    ctx.restore(); }
  drawRefl(ctx, b, WX, WY, z, gY, vw, vh, wet) {
    const O = this._rflO || (this._rflO = { flash: 0, rim: null, light: null, noWeapon: false, refl: 1 }); O.light = this.light; O.rim = this.map && this.map.fog;
    for (const f of b.f) { if (f.beast || f.post || (f.dead && f.deadT > 2.5 && !f.main)) continue; const v = this.vis.get(f.id); if (!v || !v.p || v.face == null || v.rag || v.pivY != null) continue;
      const hgt = Math.max(0, -(f.ry != null ? f.ry : f.y)); if (hgt > 160) continue; const s = f.sc * z * (f.fx.titan ? 1.12 : 1), x = WX(f.rx != null ? f.rx : f.x) + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face, y = WY(f.ry != null ? f.ry : f.y) - (v.hop || 0) * s;
      ctx.globalAlpha = (f.clone ? 0.14 : 0.26) * wet * (1 - hgt / 180); ctx.save(); ctx.translate(x, gY + (gY - y) * 0.8); ctx.scale(s * v.face, -s * 0.8); O.noWeapon = !!v.wdrop;
      try { drawHuman(ctx, f, v, this.time, O); } catch (err) { this.noRefl = 1; } ctx.restore(); }
    ctx.globalAlpha = 1; }
  // dấu khoá mục tiêu: không còn vòng elip phẳng – hai cung ngoặc mảnh màu ngà nằm trên mặt đất (theo phối cảnh) quanh chân mục tiêu,
  // ánh than hồng rất nhẹ ở tâm, mũi tên nhỏ hai nét trên đầu. Hiện dần khi vừa khoá, thở nhẹ; không che người.
  drawLock(ctx, f, WX, WY, z, T) { const x = WX(f.rx != null ? f.rx : f.x), yb = WY(0), hy = WY(f.ry != null ? f.ry : f.y), k = Math.min(1.2, Math.max(0.75, z)), id = f.id;
    if (this._lkId !== id) { this._lkId = id; this._lkT = 0; } this._lkT = Math.min(1, (this._lkT || 0) + (this._dt || 0.016) * 5); const ap = this._lkT, e = 1 - Math.pow(1 - ap, 3), br = 0.85 + 0.15 * Math.sin(T * 2.4);
    const rx = (40 + 10 * (1 - e)) * f.sc * z, ry = 8.5 * z * (1 + 0.25 * (1 - e)); ctx.save(); ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 * e * br; ctx.drawImage(bloomS('#d88a5e'), x - rx * 0.9, yb - ry * 1.4, rx * 1.8, ry * 2.8); ctx.globalCompositeOperation = 'source-over';
    for (const sd of LA1_scene) { const a0 = sd < 0 ? Math.PI : 0; ctx.globalAlpha = 0.55 * e; ctx.strokeStyle = 'rgba(12,8,6,0.55)'; ctx.lineWidth = Math.max(2, 2.6 * z); ctx.beginPath(); ctx.ellipse(x, yb + 1.5 * z, rx, ry, 0, a0 - 0.42, a0 + 0.42); ctx.stroke();
      ctx.globalAlpha = 0.7 * e * br; ctx.strokeStyle = '#ece2cf'; ctx.lineWidth = Math.max(1, 1.25 * z); ctx.beginPath(); ctx.ellipse(x, yb + 1 * z, rx, ry, 0, a0 - 0.4, a0 + 0.4); ctx.stroke(); }
    const top = hy - ((f.hh || 150) * f.sc + 20) * z - Math.sin(T * 2.2) * 1.5 * z - (1 - e) * 8 * z, cw = 5.5 * k, chh = 3.6 * k;
    ctx.globalAlpha = 0.85 * e; ctx.strokeStyle = 'rgba(12,8,6,0.6)'; ctx.lineWidth = 3 * k; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x - cw, top); ctx.lineTo(x, top + chh); ctx.lineTo(x + cw, top); ctx.stroke();
    ctx.strokeStyle = '#ece2cf'; ctx.lineWidth = 1.4 * k; ctx.stroke(); ctx.globalAlpha = 0.5 * e; ctx.strokeStyle = '#d88a5e'; ctx.beginPath(); ctx.moveTo(x - cw * 0.6, top - 3.4 * k); ctx.lineTo(x, top - 3.4 * k + chh * 0.6); ctx.lineTo(x + cw * 0.6, top - 3.4 * k); ctx.stroke(); ctx.restore(); }
  grade(ctx, vw, vh, dt) { const GD = GRADE[this.mapId] || GRADE.temple;
    // K.O.: rút màu ~55% trong 0,25 s đầu, giữ lúc chậm, trả màu dần ở cuối
    if (this.koT > 0) { const el = 2.4 - this.koT, k = Math.min(1, el / 0.25) * Math.min(1, Math.max(0, (this.koT - 0.2) / 0.9)); if (k > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.55 * k; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, vw, vh); ctx.restore(); } } }
  // phông nền: lớp vẽ sẵn trượt theo thị sai; sau mỗi lớp vẽ vật thể động thuộc lớp đó (rẻ: vài path/drawImage)
  drawBg(ctx, vw, vh, gy, z, shy, dt) {
    const c = this.cam, m = this.map || MAP.temple, T = this.time, q = this.quality, Ls = this.layers, lamps = this._lamps || (this._lamps = []); lamps.length = 0;
    if (!Ls) { ctx.fillStyle = m.sky[0]; ctx.fillRect(0, 0, vw, vh); return; }
    if (!this.propsL || this.propsK !== this.bgProps) { this.propsK = this.bgProps; this.propsL = Ls.map((_, i) => this.bgProps.filter((p) => p.L === i)); this.mistL = Ls.map((_, i) => this.bgMists.filter((p) => p.L === i)); }
    const zr = z / ZN; for (let i = 0; i < Ls.length; i++) { const L = Ls[i], s = Math.max(0.3, (1 + (zr - 1) * L.zk) * (1 + (ZN - 1) * L.zk * 0.3)), w = TW * s, h = (LH - L.y0) * s, base = gy - c.y * z * L.yk + shy * 0.5, top = base - h;
      const ox = ((vw / 2 - w / 2 - c.x * z * L.par) % w + w) % w - w;
      if (i === 0) { const sn = this._sunP || (this._sunP = { x: 0, y: 0, s: 1 }), V0 = this.V; if (V0 && V0.sun) { let sx = ox + V0.sun[0] * s; while (sx < vw / 2 - w / 2) sx += w; sn.x = sx; sn.y = top + (V0.sun[1] - (L.y0 || 0)) * s; sn.s = s; } }
      if (i === 0 && top > 0) { ctx.fillStyle = this.skyTop; ctx.fillRect(0, 0, vw, top + 1); }
      for (let x = ox; x < vw; x += w) blitLayer(ctx, L, x, top, w + 1, h);
      if (i === 0 && this._gl > base + 1) { ctx.fillStyle = this.gapG || (this.gapG = rgba(lerpC(hexOf(m.fog), hexOf(m.ground), 0.55), 1)); ctx.fillRect(0, base - 1, vw, this._gl - base + 2); }
      if (i === 0 && q && this.V && this.V.birds) this.drawBirds(ctx, vw, top, h, c, z, L, T, dt);
      if (i === 0) { if (this.bolt > 0) { this.bolt -= dt; ctx.fillStyle = ra('#e6ebff', this.bolt * 3 * (this.boltK || 1)); ctx.fillRect(0, 0, vw, vh); }
        // tia chớp thật trên nền trời (sau núi xa, trước tầng giữa): nhánh rẽ, loé 2 nhịp, mây quanh đó sáng bừng; sấm (audio) trễ theo khoảng cách
        if (m.hz === 'storm' && Math.random() < dt * 0.25) { const R = Math.random, d = R(); this.bolt = 0.12; this.boltK = 0.35 + (1 - d) * 0.65; this.bf = { x: vw * (0.08 + R() * 0.84), y0: top + h * 0.04, y1: base - h * (0.18 + d * 0.3), sd: (R() * 1e6) | 0, t: 0.26, d }; ambThunder(d); }
        const bf = this.bf; if (bf && bf.t > 0) { bf.t -= dt; const u = bf.t, on = u > 0.17 || (u < 0.12 && u > 0.04) ? 1 : 0.25, a = on * (0.55 + (1 - bf.d) * 0.45);
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#b8c8ff', bf.x, (bf.y0 + bf.y1) / 2, (bf.y1 - bf.y0) * 0.9, a * 0.5); ctx.globalCompositeOperation = 'source-over';
          if (q) boltDraw(ctx, srandF(bf.sd), bf.x, bf.y0, bf.x + (srandF(bf.sd + 1)() - 0.5) * vw * 0.12, bf.y1, Math.max(1, 1.8 * (1.2 - bf.d)), '#a8b8ff', a, 6); } }
      if (q) for (const M of this.mistL[i]) { const S = fogS(this.V.mist), hh = M.h * s * 1.6, my = base - (LH - M.y) * s - hh / 2; ctx.globalAlpha = M.a * 0.85;
        for (let k = 0; k < 2; k++) { const ww = vw * (0.8 + k * 0.2), span = vw + ww, xx = ((T * M.sp * (1 + k * 0.35) - c.x * z * L.par + k * 431) % span + span) % span - ww; ctx.drawImage(S, xx, my + k * hh * 0.12, ww, hh); } ctx.globalAlpha = 1; }
      const PL = this.propsL[i]; if (PL.length) for (let x = ox; x < vw; x += w) for (const p of PL) { const sx = x + p.x * s; if (sx < -140 || sx > vw + 140) continue; this.drawProp(ctx, p, sx, base - (LH - p.y) * s, s, T, q, i, lamps); } }
  }
  // đàn chim xa bay ngang bầu trời theo chu kỳ (vài nét cánh vỗ, thị sai theo lớp trời) – sự sống nền rất rẻ: ≤ 9 nét mỗi khung
  drawBirds(ctx, vw, top, h, c, z, L, T, dt) { let F = this._fl; if (!F || F.k !== this.mapId) { F = this._fl = { k: this.mapId, t: 4 + Math.random() * 6, on: 0, b: [] }; }
    if (!F.on) { F.t -= dt; if (F.t > 0) return; const R = Math.random, d = R() < 0.5 ? 1 : -1, n = 4 + Math.floor(R() * 6), y0 = top + h * (0.16 + R() * 0.2); F.on = 1; F.d = d; F.x = d > 0 ? -60 : vw + 60; F.y = y0; F.sp = 26 + R() * 18; F.b.length = 0;
      for (let k = 0; k < n; k++) F.b.push({ dx: -d * (k * (12 + R() * 8)), dy: (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (4 + R() * 3) + (R() - 0.5) * 3, s: 0.8 + R() * 0.5, ph: R() * 6, f: 7 + R() * 3 }); }
    F.x += F.d * F.sp * dt; F.y += Math.sin(T * 0.4) * 2 * dt; const sc = Math.max(0.7, Math.min(1.3, z)), col = this.V.birdC || 'rgba(34,30,32,0.55)';
    ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); let vis = 0;
    for (const b of F.b) { const bx = F.x + b.dx * sc, by = F.y + b.dy * sc + Math.sin(T * 0.9 + b.ph) * 2; if (bx < -20 || bx > vw + 20) continue; vis++; const w = 4.2 * b.s * sc, fl = Math.sin(T * b.f + b.ph), up = fl * w * 0.55;
      ctx.moveTo(bx - w, by - up); ctx.quadraticCurveTo(bx - w * 0.4, by - w * 0.25 - up * 0.3, bx, by); ctx.quadraticCurveTo(bx + w * 0.4, by - w * 0.25 - up * 0.3, bx + w, by - up); }
    ctx.stroke(); if (!vis && (F.d > 0 ? F.x > vw + 200 : F.x < -200)) { F.on = 0; F.t = 12 + Math.random() * 18; } }
  drawProp(ctx, p, sx, sy, s, T, q, li, lamps) {
    const ph = p.ph != null ? p.ph : (p.ph = (p.x * 0.37) % 6.28);
    switch (p.k) {
      case 'lamp': { if (!q && !p.blink) break; const f = p.blink ? 0.15 + 0.85 * Math.pow(Math.max(0, Math.sin(T * 2.2 + ph)), 6) : p.slow ? 0.82 + 0.18 * Math.sin(T * 1.3 + ph) : 0.8 + 0.11 * Math.sin(T * 9.1 + ph) + 0.09 * Math.sin(T * 23.7 + ph * 2), r = p.r * s * (0.95 + f * 0.08);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, p.a * f); ctx.drawImage(glowS(p.c), sx - r, sy - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        if (li >= 2 && lamps.length < 140) lamps.push(sx, sy, r, p.c, p.a * f); break; }
      case 'fire': { if (!q) break; const w = p.w * s, h = p.h * s, wb = Math.sin(T * 11 + ph) * w * 0.25, hk = 0.85 + 0.15 * Math.sin(T * 17 + ph * 3); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) { const kw = k ? 0.5 : 1; ctx.fillStyle = k ? '#ffe8a0' : p.c; ctx.globalAlpha = k ? 0.9 : 0.75; ctx.beginPath(); ctx.moveTo(sx - w / 2 * kw, sy); ctx.quadraticCurveTo(sx - w * 0.45 * kw + wb, sy - h * 0.5 * kw, sx + wb * 1.4, sy - h * hk * (k ? 0.6 : 1)); ctx.quadraticCurveTo(sx + w * 0.45 * kw + wb, sy - h * 0.45 * kw, sx + w / 2 * kw, sy); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; break; }
      case 'ban': { const w = p.w * s, h = p.h * s, n = q ? 5 : 3, A = h * 0.13 * (0.55 + (this.gust || 0.5) * 0.7), pts = this._bp || (this._bp = []); pts.length = 0;
        for (let k = 0; k <= n; k++) { const v = k / n, o = (Math.sin(T * 1.7 + ph + v * 2.4) + 0.4 * Math.sin(T * 3.1 + ph * 2 + v * 4)) * v * A; pts.push(o); }
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(sx, sy); for (let k = 1; k <= n; k++) ctx.lineTo(sx + pts[k], sy + h * k / n); ctx.lineTo(sx + w * 0.5 + pts[n] * 0.9, sy + h * 0.9); ctx.lineTo(sx + w + pts[n], sy + h); for (let k = n - 1; k >= 0; k--) ctx.lineTo(sx + w + pts[k] * 1.05, sy + h * k / n); ctx.closePath(); ctx.fill();
        if (p.c2) { ctx.fillStyle = p.c2; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(sx + w * 0.62, sy); for (let k = 1; k <= n; k++) ctx.lineTo(sx + w * 0.62 + pts[k] * 1.02 + Math.sin(T * 2 + ph + k) * w * 0.05, sy + h * k / n); for (let k = n; k >= 0; k--) ctx.lineTo(sx + w + pts[k] * 1.05, sy + h * k / n); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx, sy, w, Math.max(1, 3 * s)); }
        // cờ dọc có chữ mực: vài nét cọ theo cột giữa, lượn theo nếp vải
        if (p.ink) { ctx.strokeStyle = p.ink; ctx.globalAlpha = 0.8; ctx.lineCap = 'round'; const sd = (p.x | 0) % 3;
          for (let k = 0; k < 3; k++) { const j = Math.min(n, Math.round((0.2 + k * 0.27) * n)), ox = sx + pts[j] * 1.02 + w * 0.5, yy = sy + h * (0.13 + k * 0.27), gw = w * 0.34, gh = h * 0.16, t = (k + sd) % 3; ctx.lineWidth = Math.max(1, gw * 0.2); ctx.beginPath();
            if (t === 0) { ctx.moveTo(ox - gw * 0.5, yy + gh * 0.12); ctx.lineTo(ox + gw * 0.5, yy + gh * 0.05); ctx.moveTo(ox, yy - gh * 0.05); ctx.quadraticCurveTo(ox - gw * 0.05, yy + gh * 0.6, ox - gw * 0.45, yy + gh); ctx.moveTo(ox + gw * 0.05, yy + gh * 0.45); ctx.lineTo(ox + gw * 0.45, yy + gh * 0.95); }
            else if (t === 1) { ctx.moveTo(ox - gw * 0.35, yy); ctx.lineTo(ox - gw * 0.35, yy + gh); ctx.moveTo(ox - gw * 0.35, yy + gh * 0.05); ctx.lineTo(ox + gw * 0.4, yy + gh * 0.05); ctx.lineTo(ox + gw * 0.35, yy + gh * 0.95); ctx.moveTo(ox - gw * 0.3, yy + gh * 0.5); ctx.lineTo(ox + gw * 0.3, yy + gh * 0.5); }
            else { ctx.moveTo(ox - gw * 0.2, yy); ctx.lineTo(ox + gw * 0.1, yy + gh * 0.18); ctx.moveTo(ox - gw * 0.5, yy + gh * 0.4); ctx.lineTo(ox + gw * 0.5, yy + gh * 0.35); ctx.moveTo(ox + gw * 0.1, yy + gh * 0.4); ctx.quadraticCurveTo(ox, yy + gh * 0.8, ox - gw * 0.4, yy + gh); ctx.moveTo(ox + gw * 0.15, yy + gh * 0.7); ctx.lineTo(ox + gw * 0.4, yy + gh); }
            ctx.stroke(); }
          ctx.globalAlpha = 1; } break; }
      case 'flag': { const w = p.w * s, h = p.h * s, n = q ? 6 : 3, fa = h * 0.28 * (0.6 + (this.gust || 0.5) * 0.6); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let k = 1; k <= n; k++) { const u = k / n; ctx.lineTo(sx + w * u, sy + Math.sin(T * 3.2 + ph - u * 3.4) * u * fa + u * h * 0.08); }
        for (let k = n; k >= 0; k--) { const u = k / n, yy = sy + h * (1 - u * 0.25) + Math.sin(T * 3.2 + ph - u * 3.4) * u * fa; ctx.lineTo(sx + w * u - (k === n ? w * 0.12 : 0), yy - (k === n ? h * 0.3 : 0)); }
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
    // (đợt 26) mép bản đồ: màn sương tối mềm dày dần ra ngoài (ảnh dải vẽ sẵn) thay cho khối tối cắt thẳng + vạch trắng
    const L = WX(-b.W), Rr = WX(b.W); if (L > 0 || Rr < vw) { const E = this.edgeS || (this.edgeS = edgeSpr()), ew = 56 * z, ec = rgba(V.top || '#0a0618', 0.62);
      if (L > 0) { ctx.drawImage(E, L - ew, 0, ew + 1, vh); if (L - ew > 0) { ctx.fillStyle = 'rgba(8,6,14,0.6)'; ctx.fillRect(0, 0, L - ew, vh); } }
      if (Rr < vw) { ctx.save(); ctx.translate(Rr, 0); ctx.scale(-1, 1); ctx.drawImage(E, -ew, 0, ew + 1, vh); ctx.restore(); if (Rr + ew < vw) { ctx.fillStyle = 'rgba(8,6,14,0.6)'; ctx.fillRect(Rr + ew, 0, vw - Rr - ew, vh); } }
      ctx.fillStyle = ec; if (L > 0) ctx.fillRect(L - 1, gy, 2, vh - gy); if (Rr < vw) ctx.fillRect(Rr - 1, gy, 2, vh - gy); }
  }
  // sương mỏng trôi ngang sát đất: 3 dải ảnh vẽ sẵn, thị sai theo camera
  drawMist(ctx, vw, gy, z, front) {
    const V = this.V || VIS.temple, a = V.mistA, S = fogS(V.mist), T = this.time, c = this.cam;
    ctx.globalAlpha = a; for (let i = 0; i < 3; i++) { const w = vw * (0.55 + i * 0.12), h = (34 + i * 10) * z, sp = 0.5 + i * 0.15, span = vw + w; let x = ((T * (8 + i * 5) - c.x * z * sp + i * 377) % span + span) % span - w; ctx.drawImage(S, x, gy - h * 0.62, w, h); }
    ctx.globalAlpha = 1;
  }
  // bệ đứng: vật liệu thật theo bản đồ (gỗ có giàn chống xuống đất, đá có trụ, pha lê/đá trôi lơ lửng, sắt treo xích), không viền đen
  drawPlat(ctx, x, y, w, z) {
    // ảnh bệ vẽ sẵn một lần theo bản đồ (bg.js platSprite: tre buộc thừng, chòi gỗ phủ tuyết, xà đá sa thạch, lưới sắt treo xích, trụ đá hang, đảo đá trôi…)
    const id = this.mapId, pw = Math.round(w / z), H = Math.max(20, Math.round((this._gy - y) / z)), dpr = this._vw ? ctx.canvas.width / this._vw : 1, kb = Math.max(1, Math.min(2.6, Math.round(dpr * 1.25 * 4) / 4)), key = (pw * 1000 + H) * 16 + kb * 4; // khoá số: không tạo chuỗi mỗi khung
    let C = this.platC; if (!C || C.id !== id) C = this.platC = new Map(), C.id = id; let S = C.get(key); if (!S) { if (C.size > 12) { C.clear(); C.id = id; } S = platSprite(id, pw, H, kb); C.set(key, S); }
    const T = this.time, ox = x - S.ox * z, oy = y - S.oy * z, sw = S.w * z;
    // bóng mềm của bệ trên mặt đất (bệ trôi: bóng nhạt & loang hơn)
    if (this.shSpr && id !== 'void') { ctx.globalAlpha = id === 'volcano' ? 0.3 : 0.5; ctx.drawImage(this.shSpr, x - w * 0.12, this._gy - 7 * z, w * 1.24, 16 * z); ctx.globalAlpha = 1; }
    else if (this.shSpr) { ctx.globalAlpha = 0.22; ctx.drawImage(this.shSpr, x - w * 0.2, this._gy - 9 * z, w * 1.4, 18 * z); ctx.globalAlpha = 1; }
    if (id === 'volcano') { // xích treo: mắt xích (nét đứt dày tối + nét đứt mảnh sáng lệch nửa nhịp) lên tới mép trên màn hình
      ctx.lineCap = 'butt'; for (const u of LA2_scene) { const cx = x + w * u, y0 = y - 18 * z; if (y0 <= 0) continue; ctx.setLineDash([7 * z, 3 * z]); ctx.strokeStyle = '#1a1312'; ctx.lineWidth = 3.4 * z; ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx + (u - 0.5) * 24 * z, 0); ctx.stroke();
        ctx.setLineDash([2.5 * z, 7.5 * z]); ctx.lineDashOffset = -6 * z; ctx.strokeStyle = 'rgba(255,150,90,0.35)'; ctx.lineWidth = 1.2 * z; ctx.beginPath(); ctx.moveTo(cx + 0.8 * z, y0); ctx.lineTo(cx + 0.8 * z + (u - 0.5) * 24 * z, 0); ctx.stroke(); }
      ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    const Lp = S.L; blitLayer(ctx, Lp, ox, oy + Lp.y0 * z, sw, Lp.c.height / Lp.s * z);
    if (S.G && this.quality) { const a = id === 'volcano' ? 0.7 + 0.2 * Math.sin(T * 2.1 + x * 0.01) + 0.1 * Math.sin(T * 13 + x) : id === 'roof' ? 0.82 + 0.1 * Math.sin(T * 9.1) + 0.08 * Math.sin(T * 23.7) : id === 'void' ? 0.55 + 0.4 * Math.sin(T * 1.6 + x * 0.003) : 0.6 + 0.3 * Math.sin(T * 1.2 + x * 0.004);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, a)); const Gp = S.G; blitLayer(ctx, Gp, ox, oy + Gp.y0 * z, sw, Gp.c.height / Gp.s * z); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  }
  // vạch cảnh báo dưới đất: nền tối để đọc được trên mọi bản đồ (kể cả tuyết/sa mạc sáng), vành màu đậm + viền tối,
  // lõi lấp đầy dần theo thời gian còn lại, nhịp nhấp nháy nhanh dần; dấu riêng cho chiêu trùm (nhảy đập / vòng nổ / ngắm bắn)
  drawMark(ctx, mk, WX, WY, z) {
    if (mk._t0 == null || mk.t > mk._t0) mk._t0 = Math.max(0.05, mk.t);
    if (mk.c && (mk.k === 'bolt' || mk.k === 'meteor') && this.ckI(mk.c)) this.skMark(ctx, mk, WX, WY, z); // [skf] tụ lực của chiêu giáng từ trời
    const a = Math.max(0, Math.min(1, 1 - mk.t / 1.2)), p = Math.max(0, Math.min(1, 1 - mk.t / mk._t0)), x = WX(mk.x), y = WY(0) + 2 * z, w = (mk.w || 80) * z, hw = w / 2, eh = Math.max(7, Math.min(22, hw * 0.16)) * Math.max(0.7, z);
    const c = mk.k === 'lava' ? '#ff7a3a' : mk.c || (mk.k === 'storm' || mk.k === 'bolt' ? '#f2e14e' : '#ff5a6a'), boss = mk.k === 'leap' || mk.k === 'nova' || mk.k === 'aim';
    const blink = 0.75 + 0.25 * Math.sin(this.time * (10 + p * 22));
    // cảnh báo vùng: đất tối lại + ánh âm ỉ lớn dần từ tâm, viền vành mềm (đọc rõ nhưng không phải mảng phẳng)
    const hc = hexOf(c); ctx.globalAlpha = 0.35 + a * 0.2; ctx.drawImage(bloomS('#08040e'), x - hw * 1.25, y - eh * 1.6, hw * 2.5, eh * 3.2);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (0.25 + p * 0.45) * blink; ctx.drawImage(bloomS(hc), x - hw * (0.4 + p * 0.7), y - eh * (0.5 + p * 0.8), hw * (0.8 + p * 1.4), eh * (1 + p * 1.6));
    ctx.globalAlpha = (0.45 + a * 0.35) * blink; ctx.drawImage(ringS(hc), x - hw * 1.05, y - eh * 1.1, hw * 2.1, eh * 2.2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.strokeStyle = ra(c, 0.6);
    if (boss) { ctx.strokeStyle = ra('#ffffff', 0.5 + p * 0.45); ctx.lineWidth = Math.max(1.5, 2 * z); ctx.beginPath(); ctx.ellipse(x, y, hw * Math.max(0.04, 1 - p), eh * Math.max(0.04, 1 - p), 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(10,6,18,0.7)'; const tri = (tx, ty, dx2, dy2, sz) => { ctx.beginPath(); ctx.moveTo(tx + dx2 * sz, ty + dy2 * sz); ctx.lineTo(tx - dy2 * sz * 0.7, ty + dx2 * sz * 0.7); ctx.lineTo(tx + dy2 * sz * 0.7, ty - dx2 * sz * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); };
      ctx.strokeStyle = ra(c, 0.95); ctx.lineWidth = 1.5; const sz = 11 * Math.max(0.8, z), off = 10 * z * (1 - p);
      if (mk.k === 'leap') { tri(x - hw - 6 * z - off, y, 1, 0, sz); tri(x + hw + 6 * z + off, y, -1, 0, sz); tri(x, y - eh - 14 * z - off, 0, 1, sz); }
      else if (mk.k === 'nova') { for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + this.time * 0.8, ex = Math.cos(an), ey = Math.sin(an); ctx.strokeStyle = ra(c, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + ex * hw * 0.86, y + ey * eh * 0.86); ctx.lineTo(x + ex * (hw + 9 * z), y + ey * (eh + 9 * z * eh / hw)); ctx.stroke(); } }
      else { const H = Math.min(y, 340 * z); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 + p * 0.2; rimg(ctx, beamS(hexOf(c)), x, y, -Math.PI / 2, H, hw, 0, 0.5); ctx.restore(); ctx.strokeStyle = ra(c, 0.6 + p * 0.4); ctx.lineWidth = Math.max(1, 1.6 * z); ctx.beginPath(); ctx.moveTo(x, y - H); ctx.lineTo(x, y); ctx.moveTo(x - hw - 8 * z, y); ctx.lineTo(x - hw * 0.4, y); ctx.moveTo(x + hw * 0.4, y); ctx.lineTo(x + hw + 8 * z, y); ctx.stroke(); } }
    if (mk.k === 'bolt' || mk.k === 'storm' || mk.k === 'meteor') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.06 + p * 0.14; rimg(ctx, beamS(hexOf(c)), x, y, -Math.PI / 2, y, w * 0.8, 0, 0.5); ctx.restore(); }
  }
  drawWall(ctx, w, WX, WY, z) { // phiến đất nén trồi lên từ lòng đất (ảnh vẽ sẵn), sứt mẻ & nứt dần theo máu, rung khi bị đánh
    if (w._t0 == null) { w._t0 = w.t; w._hp = w.hp; w._v = (Math.abs(w.x) * 7 | 0) % 2; }
    const age = w._t0 - w.t, rise = Math.min(1, age / 0.2), er = 1 - Math.pow(1 - rise, 3), dt = this._dt || 0;
    if (w.hp < w._hp) { w._j = 0.16; w._hp = w.hp; } w._j = Math.max(0, (w._j || 0) - dt);
    const jx = w._j > 0 ? Math.sin(this.time * 90) * 2 * z * (w._j / 0.16) : 0, H = (w.h || 190) * 1.06 * z, ww = 62 * z, x = WX(w.x) + jx, y = WY(0) + 2 * z, vis = H * er, img = slabS(lerpC(hexOf(w.c && isWarm(w.c) ? w.c : '#8a6a44'), '#5a5048', 0.5), w._v);
    if (vis > 1) { const sh = img.height * (vis / H); ctx.drawImage(img, 0, 0, img.width, sh, x - ww / 2, y - vis, ww, vis);
      // bóng đổ chân + vệt đất ẩm quanh chân
      ctx.globalAlpha = 0.55; ctx.drawImage(glowS('#140a06'), x - ww, y - 6 * z, ww * 2, 12 * z); ctx.globalAlpha = 1;
      const dmg = 1 - w.hp / w.max; if (dmg > 0.25) { const r = srandF(w._v * 31 + 7); ctx.strokeStyle = 'rgba(14,8,4,0.75)'; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); const n = dmg > 0.6 ? 3 : dmg > 0.4 ? 2 : 1;
        for (let k = 0; k < n; k++) { let px = x + (r() - 0.5) * ww * 0.5, py = y - vis * (0.35 + r() * 0.5); ctx.moveTo(px, py); for (let s2 = 0; s2 < 4; s2++) { px += (r() - 0.5) * 12 * z; py += (8 + r() * 14) * z; ctx.lineTo(px, py); } } ctx.stroke(); } }
    // đang trồi: đất vụn bắn hai bên chân, bụi dâng
    if (rise < 1 && Math.random() < dt * 60) { const R = Math.random, sd = R() < 0.5 ? -1 : 1; const p = this.sp('rock', w.x + sd * 20, -4, sd * (80 + R() * 200), -150 - R() * 250, 0.6, '#6a5240', 2 + R() * 3, 1500); p.vr = (R() - 0.5) * 20; this.sp('dust', w.x + sd * 18, -6, sd * (40 + R() * 80), -30 - R() * 40, 0.7, this.dustC(), 12 + R() * 10, 0); }
  }
  drawFighter(ctx, f, WX, WY, z, dt, opt) {
    const v = visOf(this.vis, f); if (f.dead && f.deadT > 2.5 && !f.main) return;
    if (f.post) { const n0 = v.poN || 0; postStep(f, v, dt); if ((v.poN || 0) !== n0) for (let i = 0; i < (this.quality ? 7 : 3); i++) { const R = Math.random; const p = this.sp('rock', f.x + (R() - 0.5) * 24, f.y - 70 - R() * 60, (R() - 0.5) * 260 - (f.hitDir || 0) * -120, -120 - R() * 200, 0.5 + R() * 0.4, R() < 0.5 ? '#d6b56a' : '#b08a42', 1.2 + R() * 1.4, 900); if (p) p.vr = (R() - 0.5) * 24; } }
    else if (!f.beast) { stepPose(f, v, this._b && this._b.slow > 0 ? dt * 0.3 : dt);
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
    if (!f.beast && !f.dead && !f.post) this.gearAura(ctx, f, v, x, y, s);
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
    let hj = 0; if (v.hsA > 0.05) { const B = this._b; if (B && B.hitstop > 0 && v.hsT < 0.3) { v.hsT += dt; hj = v.hsA * (((this.time * 60) | 0) & 1 ? 1 : -0.6) * v.hsD * Math.min(1, z); } else v.hsA = 0; }
    ctx.save(); ctx.translate(x + hj + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face, y - (v.hop || 0) * s); ctx.scale(s * fx, s);
    if (f.clone) ctx.globalAlpha = 0.72; if (f.inv > 0 && f.st === 'dodge') ctx.globalAlpha = 0.6;
    if (f.fx.slow) ctx.filter = 'none';
    let tip = null;
    if (f.beast) drawBeast(ctx, f, v, this.time, { flash: fk, light: this.light });
    else if (f.post) drawPost(ctx, f, v, this.time, { flash: fk });
    else tip = drawHuman(ctx, f, v, this.time, { flash: fk, rim: this.map && this.map.fog, light: this.light, noWeapon: !!v.wdrop });
    ctx.restore(); ctx.globalAlpha = 1;
    // tay / điểm phát chiêu (toạ độ thế giới) – chiêu tụ khí và phóng ra đúng từ bàn tay (paint.js đặt v.hl theo thế tung chiêu)
    if (!f.beast && v.hl) { const k = 1 / z, H = v.hw || (v.hw = new Float32Array(6)), bx = (f.rx != null ? f.rx : f.x) + (hj + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face) * k, by = (f.ry != null ? f.ry : f.y) - (v.hop || 0) * s * k;
      for (let i = 0; i < 6; i += 2) { H[i] = bx + v.hl[i] * s * fx * k; H[i + 1] = by + v.hl[i + 1] * s * k; } v.hwT = this.time; }
    if (!f.beast && !f.post) this.footTrail(ctx, f, v, fx * s, s, z, dt, WX, WY);
    // lưu vệt chém đầu vũ khí (toạ độ thế giới)
    const atk = f.st === 'atk' && f.mv && !f.mv.dive && f.t > f.mv.a0 * 0.6 && f.t < f.mv.a1 + 0.06, cos = f.look && f.look.cos;
    if (tip && atk && f.w.kind !== 'gun' && !f.mv.leg) { const sx = fx * s, k = 1 / z, hy = -(v.hop || 0) * s * k, ox = ((v.lunge || 0) - (v.sv || 0) * 0.7) * f.sc * f.face;
      // kiểu vệt: 0 chém (dải mảnh bám đúng đường đầu lưỡi), 1 đâm (vệt thẳng), 2 vũ khí cùn (chỉ nhoè mờ)
      if (v.trMv !== f.mv) { v.trMv = f.mv; v.trail.length = 0; const K = hitKind(f.w) || {}; v.trM = f.mv.pose === 'thrust' ? 1 : K.blunt ? 2 : 0; v.trL = (K.heavy ? 0.14 : 0.11) * (cos ? cos.len || 1 : 1); }
      v.trail.push([f.x + (tip[0] * sx) * k + ox, f.y + hy + tip[1] * s * k, f.x + (tip[2] * sx) * k + ox, f.y + hy + tip[3] * s * k, v.trL || 0.11]); if (v.trail.length > (cos ? 18 : 14)) v.trail.shift(); }
    // thông thạo vũ khí (chỉ người chơi): lưỡi toả sáng (ảnh vẽ sẵn) + hạt sáng quanh vũ khí
    if (cos && tip && !f.dead && f.w.kind !== 'gun' && (cos.glow || cos.aura)) this.cosBlade(ctx, f, v, cos, tip, x + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face, y - (v.hop || 0) * s, fx * s, s, z, dt);
    if (tip && !f.dead && f.w.kind !== 'gun') this.gearFx(ctx, f, v, tip, x + ((v.lunge || 0) - (v.sv || 0) * 0.7) * s * f.face, y - (v.hop || 0) * s, fx * s, s, z, dt);
    for (const t of v.trail) t[4] -= dt; while (v.trail.length && v.trail[0][4] <= 0) v.trail.shift();
    // trạng thái
    if (f.fx.shield) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 + Math.sin(this.time * 6) * 0.06; const rw = 44 * s, rh = f.hh * 0.6 * s; ctx.drawImage(ringS('#bfe8d8'), x - rw, y - f.hh * 0.55 * s - rh, rw * 2, rh * 2); ctx.restore(); }
    if (f.fx.burn && Math.random() < dt * 30) { const dk = f.fx.burnDps > 20; this.sp(dk ? 'wisp' : 'ember', f.x + (Math.random() - 0.5) * 30, f.y - Math.random() * f.hh * f.sc, (Math.random() - 0.5) * 30, -120, 0.5, dk ? '#2a1a40' : Math.random() < 0.5 ? '#ff7a3a' : '#ffb04a', dk ? 8 : 1.6 + Math.random() * 1.4, dk ? 0 : -60); }
    if (f.fx.heal && Math.random() < dt * 14) this.sp('plus', f.x + (Math.random() - 0.5) * 40, f.y - Math.random() * 120, 0, -70, 0.7, '#7cf29a', 4, 0);
    if (f.fx.root) { ctx.save(); ctx.globalAlpha = 0.6; for (let k = -1; k <= 1; k++) ctx.drawImage(puffS('#1a1028', k + 1), x + k * 14 * z - 16 * z, y - 18 * z, 32 * z, 22 * z); ctx.restore(); }
    if (f.fx.slow) { ctx.save(); ctx.globalAlpha = 0.45; ctx.drawImage(puffS('#dcecf6', 3), x - 36 * s, y - 26 * s, 72 * s, 32 * s); ctx.restore(); if (Math.random() < dt * 10) this.sp('mote', f.x + (Math.random() - 0.5) * 40 * f.sc, f.y - Math.random() * f.hh * f.sc, 0, -20, 0.6, '#e4f4ff', 1.2, 0); }
    if (f.fx.sub) { drawIcon(ctx, 'log', x - 8 * z, y - (f.hh + 38) * s, 16 * z, '#e8dcc0', 1.6); }
    // thanh máu nhỏ trên đầu (quái, đồng đội, máy phụ)
    if (opt && opt.bars && !f.dead && (f.beast || !f.main || opt.bars === 'all') && f.hp < f.maxHp) { const bw = 50 * z, bx = x - bw / 2, by = y - (f.hh * f.sc + 18) * z; ctx.fillStyle = 'rgba(10,8,6,0.6)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 4); ctx.fillStyle = f.team === 0 ? 'rgba(236,226,206,0.9)' : '#b5492c'; ctx.fillRect(bx, by, bw * f.hp / f.maxHp, 2); ctx.fillStyle = 'rgba(236,226,206,0.25)'; ctx.fillRect(bx - 1, by - 2, bw + 2, 1); }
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
      ctx.fillStyle = f.boss ? '#e2bf94' : '#ece4d8'; ctx.strokeText(f.lvTag, x, y); ctx.fillText(f.lvTag, x, y); } }
  drawAura(ctx, f, x, y, s) {
    if (this.skAura(ctx, f, x, y, s)) return;
    // khí thế: không mảng màu phẳng – hơi nóng toả mờ quanh thân, than hồng bốc lên, bụi dưới chân bị đẩy ra. Vàng = than hồng ấm; nộ = than đỏ sẫm
    const T = this.time, fid = +String(f.id).replace(/\D/g, '') || 0, gold = f.fx.gold, titan = f.fx.titan, c = gold ? '#e0a45c' : titan ? '#9a86c8' : '#c4502e', h = (f.hh || 150) * s, pul = 0.85 + Math.sin(T * 3.1 + fid) * 0.15;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (gold ? 0.16 : 0.13) * pul; ctx.drawImage(bloomS(c), x - h * 0.42, y - h * 1.08, h * 0.84, h * 1.15);
    ctx.globalAlpha = 0.18 * pul; ctx.drawImage(bloomS(c), x - h * 0.5, y - h * 0.07, h, h * 0.14);
    if (gold) { // hoá thân vàng: quầng sáng ấm ôm sát thân + các sợi khí vàng mảnh bốc thẳng lên quanh người (cộng sáng vừa phải) – đọc rõ, không thành khối phẳng
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.85 * pul; ctx.drawImage(aurS(), x - h * 0.6, y - h * 1.2, h * 1.2, h * 1.32); ctx.globalAlpha = 0.3 * pul; ctx.drawImage(bloomS('#f4d090'), x - h * 0.5, y - h * 0.1, h, h * 0.2);
      const n = this.quality ? 14 : 7; for (let i = 0; i < n; i++) { const ph = (T * 1.25 + i * 0.618 + fid * 0.13) % 1, k = ((i * 7) % 11) / 11, side = (k - 0.5) * 0.62, px = x + side * h * (1 - ph * 0.3), py = y - h * (0.02 + ph * 1.0), L = h * (0.24 + k * 0.2);
        ctx.globalAlpha = Math.sin(ph * Math.PI) * pul; rimg(ctx, rayS(i % 3 ? '#e8a440' : '#fff0d0'), px, py, -Math.PI / 2, L, Math.max(3, h * 0.04), 1, 0.5); } }
    ctx.restore();
    if (Math.random() < this._dt * (gold ? 26 : 18)) { const R = Math.random; this.sp('ember', f.x + (R() - 0.5) * 46 * f.sc, f.y - R() * (f.hh || 150) * f.sc * 0.9, (R() - 0.5) * 30, -70 - R() * 90, 0.6 + R() * 0.5, R() < 0.5 ? c : gold ? '#f2c890' : '#e07a4a', 1 + R() * 0.8, -30); }
    if (Math.random() < this._dt * 4 && f.ground !== false) this.sp('fdust', f.x + (Math.random() - 0.5) * 40, -1, (Math.random() - 0.5) * 120, -6, 0.6, this.dustC(), 6, 0);
  }
  drawTrail(ctx, v, WX, WY, f) {
    // vệt vũ khí bám sát đường đi thật của đầu lưỡi (nội suy Catmull-Rom qua các mẫu từng khung), sống rất ngắn, mảnh
    const t = v.trail, n = t.length, W = f.w, d = W.draw || {}; if (n < 2) return;
    const heavy = W.g === 'heavy' || W.wt >= 0.85, el = W.el ? EL_ID[W.el] : null, mode = v.trM || 0, L0 = v.trL || 0.11;
    // màu vệt thông thạo (người chơi): c1 lõi sáng ở đầu vệt → c2 ở đuôi; trạng thái nộ/kim thân vẫn được ưu tiên
    const gv = v.gv, cos = !f.fx.gold && !f.fx.rage && ((f.look && f.look.cos) || (gv && gv.wr >= 3 && !gv.el ? (gv.tc || (gv.tc = { c1: '#fff8ea', c2: gv.rc, len: 1.15 })) : null)), CP = cos ? cosPal(cos.c1, cos.c2) : null;
    const c = cos ? cos.c2 : d.t === 'saber' ? d.c : f.fx.gold ? '#ffd34e' : f.fx.rage ? '#ff6a5a' : el ? EL_C[el] : d.glow || (heavy ? '#d8d0c4' : '#dde6f4'), edgeC = cos ? cos.c1 : '#ffffff';
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (mode === 1) { // đâm: một vệt thẳng thon dần từ điểm bắt đầu tới mũi, không vẽ cung
      const a = t[0], l = t[n - 1], k = Math.max(0, l[4] / L0), x0 = WX(a[0]), y0 = WY(a[1]), x1 = WX(l[0]), y1 = WY(l[1]), dx = x1 - x0, dy = y1 - y0, ln = Math.hypot(dx, dy);
      if (ln > 6 && k > 0.02) { const nx = -dy / ln, ny = dx / ln, wd = (heavy ? 3.2 : 2.2) * Math.max(0.7, this.cam.z);
        ctx.fillStyle = ra(c, 0.34 * k); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 + nx * wd, y1 + ny * wd); ctx.lineTo(x1 + dx / ln * 3, y1 + dy / ln * 3); ctx.lineTo(x1 - nx * wd, y1 - ny * wd); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = ra(edgeC, 0.7 * k); ctx.lineWidth = cos ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(x0 + dx * (cos ? 0.2 : 0.45), y0 + dy * (cos ? 0.2 : 0.45)); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.restore(); return; }
    const O = this._tO || (this._tO = []), I = this._tI || (this._tI = []), M = this._tM || (this._tM = []), A = this._tA || (this._tA = []), V = this._tV || (this._tV = []); O.length = I.length = M.length = A.length = V.length = 0;
    const bw = mode === 2 ? 0.6 : heavy ? 0.42 : 0.3; // bề rộng dải = phần lưỡi gần mũi (mảnh), không phải cả thân kiếm
    const cr = (p0, p1, p2, p3, u) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); };
    const push = (ox, oy, ix, iy, al, kv) => { O.push(WX(ox), WY(oy)); I.push(WX(ox + (ix - ox) * bw), WY(oy + (iy - oy) * bw)); M.push(WX(ox + (ix - ox) * bw * 0.38), WY(oy + (iy - oy) * bw * 0.38)); A.push(al); V.push(kv); };
    // nhoè theo vận tốc: đoạn lưỡi đi nhanh mới để lại vệt (đầu/cuối cú vung chậm → mờ hẳn)
    const vk = (p, q2) => { const dtS = Math.max(0.004, q2[4] - p[4] + 0.0001), sp = Math.hypot(q2[0] - p[0], q2[1] - p[1]) / dtS; return Math.max(0, Math.min(1, (sp - (heavy ? 260 : 360)) / (heavy ? 900 : 1100))); };
    for (let i = 0; i < n - 1; i++) { const a = t[Math.max(0, i - 1)], b2 = t[i], c2 = t[i + 1], e = t[Math.min(n - 1, i + 2)], kv = vk(b2, c2);
      const ns = Math.max(3, Math.min(10, Math.ceil(Math.hypot(c2[0] - b2[0], c2[1] - b2[1]) * this.cam.z / 14)));
      for (let s = 0; s < ns; s++) { const u = s / ns; push(cr(a[0], b2[0], c2[0], e[0], u), cr(a[1], b2[1], c2[1], e[1], u), cr(a[2], b2[2], c2[2], e[2], u), cr(a[3], b2[3], c2[3], e[3], u), b2[4] + (c2[4] - b2[4]) * u, kv); } }
    const l = t[n - 1]; push(l[0], l[1], l[2], l[3], l[4], n > 1 ? vk(t[n - 2], l) : 0);
    const m = A.length, sm = (mode === 2 ? 0.26 : heavy ? 0.3 : 0.36) * (cos ? 1.5 : 1);
    // vũ khí cùn: nhoè chuyển động của khối đầu kim loại (vẽ chồng thường, màu thép tối) – thấy được cả trên nền sáng, không phát sáng
    if (mode === 2 && !cos && !f.fx.gold && !f.fx.rage) ctx.globalCompositeOperation = 'source-over';
    const cB = mode === 2 && !cos && !f.fx.gold && !f.fx.rage && !el ? '#7c7a78' : c;
    // hai lớp: dải mép dày đặc (sát lưỡi) + dải trong mờ loãng dần về phía cán → mép mềm, không phải băng phẳng
    // (perf đợt 20) gộp các đoạn liền nhau cùng nấc màu/độ mờ thành MỘT dải (trước: 2 lệnh fill mỗi đoạn ≈ 80 lệnh/vệt → nay ~10–16)
    const GA = this._tG || (this._tG = new Float32Array(512)); let g0 = -1, gA = 0, gC = null;
    const run = (i1) => { if (g0 < 0) return; const a = gA / (i1 - g0 + 1); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = gC; band(O, M, g0, i1); ctx.globalAlpha = Math.min(1, a * 0.38); band(M, I, g0, i1); g0 = -1; };
    const band = (P1, P2, i0, i1) => { ctx.beginPath(); ctx.moveTo(P1[i0 * 2 - 2], P1[i0 * 2 - 1]); for (let j = i0; j <= i1; j++) ctx.lineTo(P1[j * 2], P1[j * 2 + 1]); for (let j = i1; j >= i0 - 1; j--) ctx.lineTo(P2[j * 2], P2[j * 2 + 1]); ctx.closePath(); ctx.fill(); };
    for (let i = 1; i < m && i < 512; i++) { const k0 = Math.max(0, A[i] / L0), k = k0 * k0, u = i / (m - 1), al = sm * (cos ? u : u * u) * k * (0.25 + 0.75 * V[i]); GA[i] = al;
      if (al < 0.012) { run(i - 1); continue; }
      const col = CP ? CP[Math.min(7, (u * u * 8) | 0)] : cB;
      // nấc mới khi đổi màu, khi độ mờ lệch > 22% so với đầu nấc, hoặc nấc đã dài 6 đoạn
      if (g0 >= 0 && (col !== gC || Math.abs(al - GA[g0]) > GA[g0] * 0.22 || i - g0 >= 6)) run(i - 1);
      if (g0 < 0) { g0 = i; gA = 0; gC = col; } gA += al; }
    run(Math.min(m, 512) - 1); ctx.globalAlpha = 1;
    // mép lưỡi: một nét sáng mảnh chạy đúng theo đường mũi vũ khí (vũ khí cùn không có)
    if (mode !== 2) { ctx.strokeStyle = edgeC; const e0 = Math.max(1, m - (cos ? 20 : 14)); for (let i = e0; i < m; i += 3) { const i1 = Math.min(m - 1, i + 2), u = (i - e0 + 2) / (m - e0), k = Math.max(0, A[i1] / L0); ctx.globalAlpha = Math.min(1, u * k * 0.9 * (0.3 + 0.7 * V[i1])); if (ctx.globalAlpha < 0.01) continue; ctx.lineWidth = (0.6 + u * 1.3) * (cos ? 1.25 : 1); ctx.beginPath(); ctx.moveTo(O[i * 2 - 2], O[i * 2 - 1]); for (let j = i; j <= i1; j++) ctx.lineTo(O[j * 2], O[j * 2 + 1]); ctx.stroke(); } }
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
  // (đợt 29) độ hiếm + hệ của vũ khí / giáp → hào quang (tính một lần mỗi khi đổi vũ khí/giáp; dữ liệu: look.wr/look.ar, kho đồ của người chơi, trùm/cấp đối thủ)
  gvis(f, v) { const W = f.w, gs = f.gear || [], n = gs.length; let g = v.gv; if (g && g.w === W.id && g.n === n) return g;
    const L = f.look || {}; let wr = L.wr, ar = L.ar;
    if (wr == null && f.ctrl === 'human' && f.team === 0) { const r = visRar(W.id, gs); if (r) { wr = r.wr; ar = r.ar; } }
    if (wr == null && f.ctrl !== 'human') { const lv = f.lv || 0; wr = f.boss ? 4 : lv >= 9 ? 3 : lv >= 6 ? 2 : 0; ar = f.boss ? 3 : lv >= 10 ? 3 : 0; }
    const el = W.el ? EL_ID[W.el] : null; wr = wr | 0; ar = ar | 0;
    return (v.gv = { w: W.id, n, wr, ar, el, ec: el ? EL_C[el] : null, rc: RAR_C[wr], ac: RAR_C[ar], sd: Math.random() * 9 }); }
  // trúng đòn bằng vũ khí Sử thi/Huyền thoại: tia lửa màu độ hiếm + vòng sóng mảnh + chớp sáng (ảnh vẽ sẵn)
  rarHit(e, g) { const R = Math.random, d = e.dir || 1, n = (this.quality ? 6 : 3) + (g.wr >= 4 ? 3 : 0);
    for (let i = 0; i < n; i++) { const a = (d > 0 ? 0 : Math.PI) + (R() - 0.5) * 1.6, v = 300 + R() * 520; this.sp('spark', e.x, e.y, Math.cos(a) * v, Math.sin(a) * v - 80, 0.16 + R() * 0.18, R() < 0.5 ? g.rc : '#fff6e0', 1, 700); }
    if (this.quality) this.fx.push({ t: 'ring', x: e.x, y: e.y, life: 0.22, l0: 0.22, r: g.wr >= 4 ? 70 : 52, c: g.rc }); }
  // giáp hiếm (Sử thi/Huyền thoại): quầng sáng màu độ hiếm sát mặt đất dưới chân + vầng mờ sau lưng; Huyền thoại: hạt phù văn bốc lên chậm
  gearAura(ctx, f, v, x, y, s) { const g = this.gvis(f, v); if (g.ar < 3 || !this.quality) return;
    const T = this.time, h = (f.hh || 150) * s, pul = 0.75 + 0.25 * Math.sin(T * 1.9 + g.sd), c = g.ac, leg = g.ar >= 4;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (leg ? 0.3 : 0.22) * pul; ctx.drawImage(bloomS(c), x - h * 0.42, y - h * 0.06, h * 0.84, h * 0.12);
    if (this.ultra) { ctx.globalAlpha = (leg ? 0.075 : 0.05) * pul; ctx.drawImage(bloomS(c), x - h * 0.36, y - h * 1.02, h * 0.72, h * 1.04); }
    ctx.restore();
    if (Math.random() < this._dt * (leg ? 7 : 3)) { const R = Math.random; this.sp('mote', f.x + (R() - 0.5) * 50 * f.sc, f.y - R() * 30, (R() - 0.5) * 16, -40 - R() * 40, 0.9 + R() * 0.6, R() < 0.6 ? c : '#fff6e0', 1.1 + R(), -12); } }
  // vũ khí: lưỡi phủ quầng theo hệ (lửa/băng/lôi…) hoặc theo độ hiếm (Sử thi tím, Huyền thoại vàng), vệt loé sáng chạy dọc lưỡi (Hiếm trở lên),
  // hạt của hệ bay ra từ lưỡi, hồ quang nhỏ (lôi), sao lấp lánh ở mũi (Huyền thoại). Ảnh vẽ sẵn + drawImage, không gradient/shadowBlur mỗi khung.
  gearFx(ctx, f, v, tip, X0, Y0, sx, s, z, dt) {
    const g = this.gvis(f, v), wr = g.wr, el = g.el; if (wr < 2 && !el) return;
    const tx = X0 + tip[0] * sx, ty = Y0 + tip[1] * s, bx = X0 + tip[2] * sx, by = Y0 + tip[3] * s, dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy); if (L < 4) return;
    const T = this.time, R = Math.random, atk = f.st === 'atk' ? 1 : 0, pul = 0.8 + 0.2 * Math.sin(T * 2.6 + g.sd), a = Math.atan2(dy, dx), q = this.quality;
    // điểm trong (tip[2..3]) nằm ở ~35% lưỡi kiếm / giữa cán giáo: lưỡi kiếm sáng tới sát chắn tay, vũ khí cán chỉ sáng phần đầu
    const t0 = WG0[(f.w.draw || {}).t] ?? 0, gl = 1.08 - t0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gc = el ? g.ec : wr >= 3 ? g.rc : null;
    if (gc) { const th = Math.max(8, 15 * s) * (wr >= 4 || el ? 1.2 : 1); ctx.translate(bx, by); ctx.rotate(a); // lớp nhuộm thường (đọc được cả trên nền sáng, nơi cộng sáng gần như không thấy) + lớp cộng sáng + chỉ sáng dọc sống lưỡi
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(0.5, (0.2 + Math.max(0, wr - 3) * 0.08 + atk * 0.1) * pul); ctx.drawImage(bladeGlowS(gc), L * t0, -th * 0.75, L * gl, th * 1.5);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.8, ((el ? 0.32 : 0.3) + Math.max(0, wr - 3) * 0.14 + atk * 0.14) * pul); ctx.drawImage(bladeGlowS(gc), L * t0, -th / 2, L * gl, th);
      if (this.ultra || wr >= 4) { ctx.globalAlpha = 0.4 * pul; ctx.strokeStyle = gc; ctx.lineWidth = Math.max(0.8, 1.1 * s); ctx.beginPath(); ctx.moveTo(L * Math.max(t0, -0.45), 0); ctx.lineTo(L * 0.98, 0); ctx.stroke(); }
      if (wr >= 3 && el) { ctx.globalAlpha = 0.18 * pul; ctx.drawImage(bladeGlowS(g.rc), L * t0, -th * 0.9, L * gl, th * 1.8); }
      ctx.rotate(-a); ctx.translate(-bx, -by); }
    // loé sáng chạy dọc lưỡi (chu kỳ ~2.6 s; khi vung thì chạy nhanh hơn)
    if (wr >= 2) { const per = atk ? 0.9 : 2.6, ph = ((T + g.sd) / per) % 1, w0 = 0.32;
      if (ph < w0) { const u = ph / w0, k = Math.sin(u * Math.PI), px = bx + dx * (t0 + u * (1.02 - t0)), py = by + dy * (t0 + u * (1.02 - t0)), r = Math.max(5, 10 * s) * (0.6 + 0.6 * k) * (wr >= 4 ? 1.3 : 1);
        ctx.globalAlpha = 0.85 * k; ctx.drawImage(starS('#fffaf0'), px - r, py - r, r * 2, r * 2); ctx.globalAlpha = 0.35 * k; ctx.drawImage(glowS(g.rc), px - r * 1.2, py - r * 1.2, r * 2.4, r * 2.4); } }
    if (wr >= 4) { const r = Math.max(5, 9 * s) * (0.8 + 0.3 * Math.sin(T * 5.3 + g.sd)); ctx.globalAlpha = 0.55 * pul; ctx.drawImage(glowS(g.rc), tx - r, ty - r, r * 2, r * 2); ctx.globalAlpha = 0.6; rimg(ctx, starS('#fff2c8'), tx, ty, T * 0.8, r * 1.5, r * 1.5, 0.5, 0.5); }
    // hồ quang nhỏ bò dọc lưỡi (hệ lôi)
    if (el === 'bolt' && q && (((T * 14) | 0) + (g.sd * 7 | 0)) % 3 === 0) { const rr = srandF(((T * 14) | 0) * 7 + 3), u0 = rr() * 0.6, u1 = u0 + 0.25 + rr() * 0.2, o = (rr() - 0.5) * 10 * s, nx = -dy / L, ny = dx / L;
      boltDraw(ctx, rr, bx + dx * u0 + nx * o, by + dy * u0 + ny * o, bx + dx * u1 - nx * o, by + dy * u1 - ny * o, Math.max(0.7, 1 * z), g.ec, 0.8, 3); }
    ctx.restore(); ctx.globalAlpha = 1;
    if (!q) return; const sh = this.view; if (!sh) return;
    // hạt của hệ / hạt sáng độ hiếm sinh ra trên lưỡi (toạ độ thế giới)
    if (el && R() < dt * (atk ? 40 : 18)) { const u = Math.max(0, t0) + R() * (1.02 - Math.max(0, t0)), px = bx + dx * u, py = by + dy * u; this.trailEl({ x: (px - sh.cx) / sh.z + sh.x, y: (py - sh.gy) / sh.z + sh.y, r: 7, vx: 0, vy: 0 }, el, g.ec); }
    if (wr >= 4 && R() < dt * (atk ? 20 : 8)) { const u = 0.2 + R() * 0.85, px = bx + dx * u + (R() - 0.5) * 8 * s, py = by + dy * u + (R() - 0.5) * 8 * s; this.sp('mote', (px - sh.cx) / sh.z + sh.x, (py - sh.gy) / sh.z + sh.y, (R() - 0.5) * 30, -25 - R() * 40, 0.5 + R() * 0.5, R() < 0.6 ? g.rc : '#fff6dc', 1.1 + R(), -20); }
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
    const q2 = this.projXY(p), x = WX(q2 ? q2[0] : p.x), y = WY(q2 ? q2[1] : p.y), c = p.c || '#fff', k = p.k; ctx.save();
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
      case 'fireball': case 'flamefist': { // cầu lửa có thể tích: lõi lửa cuộn (ảnh nhiễu) + lưỡi lửa liếm ngược hướng bay + khói sẫm bốc sau đuôi; quầng vừa phải
        const r = p.r * z, d = Math.sign(p.vx) || 1, FP = PAL.fire; ctx.globalCompositeOperation = 'lighter'; halo(x - d * r * 0.5, y, r * 2.3, '#ff6a2a', 0.32);
        ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 5; i++) { const f = Math.sin(T * 26 + i * 1.9), aa = (d > 0 ? Math.PI : 0) + (i - 2) * 0.24, L = r * (2.7 + f * 0.45 - Math.abs(i - 2) * 0.4); ctx.globalAlpha = 0.9; rimg(ctx, flameS(FP[1], i % 2 ? FP[2] : '#c8401a'), x + Math.cos(aa) * r * 0.25, y + Math.sin(aa) * r * 0.25, aa + Math.PI / 2, L * 0.6, L, 0.5, 50 / 64); }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95; rimg(ctx, fireBallS(0, (T * 14) | 0), x, y, T * 7, r * 2.2, r * 2.2, 0.5, 0.5); ctx.globalAlpha = 1; disc(r * 0.34, '#fff6d8', 0.85);
        if (k === 'flamefist') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,200,120,0.9)'; ctx.strokeStyle = '#7a2a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x + d * r * 0.3, y, r * 0.45, r * 0.38, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
        if (Math.random() < this._dt * (this.quality ? 16 : 6)) this.sp('smoke', p.x - d * p.r * 1.2, p.y + (Math.random() - 0.5) * p.r * 0.6, -d * 30, -50, 0.55, '#3a3034', p.r * 0.75, 0);
        if (Math.random() < this._dt * 14) this.sp('fire', p.x - d * p.r * 0.9, p.y + (Math.random() - 0.5) * p.r * 0.6, -d * 40, -50, 0.18, 'F', p.r * 0.42, -40);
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
      case 'fist': case 'gatling': { const d = p.face || 1, L = (p.len || 0) * z; ctx.translate(x, y); ctx.scale(d, 1); ctx.globalCompositeOperation = 'lighter';
        // quyền phong: không vẽ tay dài – chỉ luồng khí nén bị đấm xuyên (vệt nhoè, sóng khí ở đầu quyền, bụi bị thổi)
        if (k === 'fist') { ctx.globalAlpha = 0.35; ctx.drawImage(beamS('#f2e8dc'), 0, -16 * z, L, 32 * z); for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.3; rimg(ctx, rayS('#fff4e6'), L, (i - 2) * 9 * z, 0, Math.min(L, 140 * z), 3 * z, 1, 0.5); }
          const ph = (this.time * 6) % 1, rw = 34 * z * (0.6 + ph); ctx.globalAlpha = 0.5 * (1 - ph); ctx.drawImage(ringS('#f4ece0'), L - rw * 0.35, -rw, rw * 0.7, rw * 2); ctx.globalAlpha = 0.5; ctx.drawImage(bloomS('#ffe8d0'), L - 22 * z, -22 * z, 44 * z, 44 * z); }
        else { const r0 = srandF(((this.time * 30) | 0) + 11); for (let i = 0; i < 9; i++) { const px = 30 * z + r0() * L, py = (r0() - 0.5) * 70 * z; ctx.globalAlpha = 0.35; rimg(ctx, rayS('#f4e8da'), px, py, Math.atan2(py * 0.7, px), Math.min(px, 90 * z), 9 * z, 1, 0.5); ctx.globalAlpha = 0.45; ctx.drawImage(bloomS('#f6dcc0'), px - 9 * z, py - 9 * z, 18 * z, 18 * z); } }
        ctx.globalAlpha = 1; break; }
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
      case 'sword': { // kiếm hồn rơi: lưỡi thép lạnh (ảnh vẽ sẵn), vệt rơi mờ phía trên, quầng lạnh mỏng – mũi chỉ xuống
        const Ls = 118 * z, Ws = Ls * 0.2, ty = y + 34 * z; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4; rimg(ctx, rayS('#cfe0ff'), x, ty - Ls * 0.8, Math.PI / 2, 150 * z, 10 * z, 1, 0.5); ctx.globalAlpha = 0.22; ctx.drawImage(bloomS('#cfe0ff'), x - Ws * 1.6, ty - Ls * 0.95, Ws * 3.2, Ls * 1.1);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.95; ctx.drawImage(ghostBladeS('#dfe6f2'), x - Ws / 2, ty - Ls, Ws, Ls); ctx.globalAlpha = 1; break; }
      case 'rock': { const L = Math.hypot(p.vx || 0, p.vy || 1) || 1, ux = (p.vx || 0) / L, uy = (p.vy || 1) / L, sv = ((p.x * 7) | 0) & 3; ctx.globalCompositeOperation = 'lighter'; for (let i = 4; i >= 1; i--) glow(ctx, i > 2 ? '#8a5a3a' : '#e09050', x - ux * i * 14 * z, y - uy * i * 14 * z, (30 - i * 4) * z, 0.16 - i * 0.025); glow(ctx, '#f0a060', x + ux * 10 * z, y + uy * 10 * z, 26 * z, 0.35);
        ctx.globalCompositeOperation = 'source-over'; for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.28 / i; rimg(ctx, puffS('#4a4240', (sv + i) & 3), x - ux * i * 22 * z, y - uy * i * 22 * z, T + i, (26 + i * 8) * z, (20 + i * 6) * z, 0.5, 0.5); } ctx.globalAlpha = 1; rimg(ctx, rockS(sv % 3, '#6a5a58'), x, y, T * 4 + sv, 52 * z, 52 * z, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(bloomS('#e08a48'), x + ux * 12 * z - 14 * z, y + uy * 12 * z - 14 * z, 28 * z, 28 * z); ctx.globalAlpha = 1; break; }
      case 'meteor': case 'spirit': { const r = p.r * z, L = Math.hypot(p.vx || 0, p.vy || 1) || 1, ux = (p.vx || 0) / L, uy = (p.vy || 1) / L; ctx.globalCompositeOperation = 'lighter'; const tc = p.tint ? c : k === 'spirit' ? '#9fe3ff' : '#ff7a3a';
        for (let i = 5; i >= 1; i--) halo(x - ux * r * i * 1.1, y - uy * r * i * 1.1, r * (2.2 - i * 0.25), tc, 0.32 - i * 0.04);
        halo(x, y, r * 2.4, tc, 0.55);
        if (k === 'meteor') { ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS(2, '#4a3030'), x, y, T * 3, r * 2.3, r * 2.3, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#e0803a', x + ux * r * 0.5, y + uy * r * 0.5, r, 0.55);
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
    this.ltFlush(ctx, b, WX, WY, z, layer); // [skf] ánh sáng chiêu (sàn trước người, thân sau người)
    const L = this.fx; let w = 0; if (L.length > 160) L.splice(0, L.length - 160);
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (layer === 1) e.life -= dt; if (e.life <= 0) continue; L[w++] = e;
      const u = 1 - e.life / e.l0, q = 1 - u;
      if ((layer === 0) !== (FX_BG[e.t] === 1)) continue;
      ctx.save();
      switch (e.t) {
        case 'ring': case 'ring2': { // sóng khí: vành mềm lổn nhổn, mỏng dần khi lan – không phải nét tròn đều
          ctx.globalCompositeOperation = 'lighter'; const Rr = e.r * z * (0.3 + easeO(u) * 0.9); ctx.globalAlpha = q * q * (e.t === 'ring2' ? 0.5 : 0.42); ctx.drawImage(ringS(hexOf(e.c)), WX(e.x) - Rr, WY(e.y) - Rr * 0.92, Rr * 2, Rr * 1.84); break; }
        case 'shield': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x) - (e.d || 1) * 10 * z, y = WY(e.y), Rr = (e.lo ? 22 : 30) * z * (0.8 + u * 0.5); ctx.globalAlpha = q * 0.32; ctx.drawImage(ringS('#d8e6ff'), x - Rr * 0.6, y - Rr, Rr * 1.2, Rr * 2); break; }
        case 'hex': { ctx.globalCompositeOperation = 'lighter'; const Rr = 58 * z * (0.9 + u * 0.2); ctx.globalAlpha = q * 0.35; ctx.drawImage(ringS(hexOf(e.c)), WX(e.x) - Rr * 0.85, WY(e.y) - Rr, Rr * 1.7, Rr * 2); break; }
        case 'flashG': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q; const R = e.r * z * (0.6 + u * 0.5); ctx.drawImage(glowS(e.c), WX(e.x) - R, WY(e.y) - R, R * 2, R * 2); break; }
        case 'boom': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q; const R = e.r * z * (0.5 + easeO(u)); ctx.drawImage(glowS(e.c), WX(e.x) - R, WY(e.y) - R, R * 2, R * 2); break; }
        case 'shock': { // sóng nén sát đất: vành bụi dẹt toả ra + mép sáng mờ
          const x = WX(e.x), y = WY(0), Rr = e.r * z * easeO(u); ctx.globalAlpha = q * 0.5; ctx.drawImage(ringS(hexOf(this.dustC())), x - Rr, y - Rr * 0.14, Rr * 2, Rr * 0.28); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q * 0.3; ctx.drawImage(ringS(hexOf(e.c || '#fff4dc')), x - Rr, y - Rr * 0.16, Rr * 2, Rr * 0.32); break; }
        case 'gring': { // vòng bụi dưới đất: các cụm bụi nhỏ toả theo elip phối cảnh
          const Rr = e.r * z * (0.25 + easeO(u) * 0.85), x = WX(e.x), y = WY(e.y || 0) + 1 * z, dc = this.dustC(); ctx.globalAlpha = q * 0.55; ctx.drawImage(ringS(hexOf(dc)), x - Rr, y - Rr * 0.13, Rr * 2, Rr * 0.26);
          const n = this.quality ? 10 : 6; for (let k = 0; k < n; k++) { const a = k / n * TAU + e.r, px = x + Math.cos(a) * Rr, py = y + Math.sin(a) * Rr * 0.13, rr = (6 + (k % 3) * 3) * z * (0.6 + u); ctx.globalAlpha = q * 0.42 * (0.6 + 0.4 * Math.sin(a)); ctx.drawImage(puffS(dc, k & 3), px - rr, py - rr * 0.8, rr * 2, rr * 1.6); } break; }
        case 'shock2': { ctx.globalCompositeOperation = 'lighter'; const Rr = e.r * z * (0.3 + easeO(u) * 0.8); ctx.globalAlpha = q * q * 0.32; ctx.drawImage(ringS('#fff4e4'), WX(e.x) + (e.d || 1) * u * 16 * z - Rr * 0.4, WY(e.y) - Rr, Rr * 0.8, Rr * 2); break; }
        case 'crack': { const s = e.s * z, W2 = 300 * s, H2 = 56 * s; ctx.globalAlpha = Math.min(1, e.life / 0.7) * Math.min(1, u * 14); ctx.drawImage(crackS(e.v), WX(e.x) - W2 / 2, WY(0) - H2 / 2 + 3 * z, W2, H2); break; }
        case 'scorch': { const s = e.s * z, W2 = 150 * s, H2 = 22 * s; ctx.globalAlpha = 0.55 * Math.min(1, e.life / 0.8); ctx.drawImage(glowS('#140a06'), WX(e.x) - W2, WY(0) - H2 + 3 * z, W2 * 2, H2 * 2); break; }
        case 'speed': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * 0.35; const d = e.d || 1; for (let k = 0; k < 4; k++) { const yy = WY(e.y) + (k - 1.5) * 15 * z, xx = WX(e.x) - d * k * 9 * z; rimg(ctx, rayS('#f4eee4'), xx, yy, d > 0 ? 0 : Math.PI, 70 * z * q, 3 * z, 1, 0.5); } break; }
        case 'circle': { // vận khí dưới chân: đất sáng nhẹ, bụi bị đẩy toả ra (không vòng phép hình học)
          const f = b.f.find((f2) => f2.id === e.f), x = WX(f ? f.x : e.x), y = WY(f ? f.y : 0), r = 70 * z * Math.min(1, u * 3), k = Math.min(1, e.life / 0.25); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28 * k; ctx.drawImage(bloomS(hexOf(e.c)), x - r * 1.3, y - r * 0.22, r * 2.6, r * 0.44);
          ctx.globalAlpha = 0.22 * k; ctx.drawImage(ringS(hexOf(e.c)), x - r, y - r * 0.12, r * 2, r * 0.24); ctx.globalCompositeOperation = 'source-over';
          if (f && Math.random() < this._dt * 22) { const sd = Math.random() < 0.5 ? -1 : 1; this.sp('fdust', f.x + sd * (10 + Math.random() * 20), -1, sd * (60 + Math.random() * 90), -4 - Math.random() * 10, 0.5, this.dustC(), 5 + Math.random() * 4, 0); } break; }
        case 'stuck': { // kiếm hồn cắm xuống đất: lún nhẹ, rung tắt dần rồi tan thành bụi sáng
          const L = 118 * z, Wb = L * 0.2, x = WX(e.x), y = WY(0) + 3 * z, wob = Math.sin(u * 60) * Math.exp(-u * 9) * 0.06, al = Math.min(1, e.life / 0.35);
          ctx.globalAlpha = al * 0.95; ctx.beginPath(); ctx.rect(x - L, y - L * 2, L * 2, L * 2); ctx.clip(); rimg(ctx, ghostBladeS('#dfe6f2'), x, y + 22 * z, e.a + wob, Wb, L, 0.5, 157 / 160);
          if (e.life < 0.35 && Math.random() < this._dt * 30) this.sp('mote', e.x + (Math.random() - 0.5) * 8, -Math.random() * 90, 0, -40, 0.4, '#dfe6f2', 1.4, 0); break; }
        case 'after': { // bóng lưu ảnh: chụp dáng người đúng khoảnh khắc (không bám theo dáng hiện tại), sắc mực trầm, nhoè theo hướng lướt rồi tan
          const f = b.f.find((f2) => f2.id === e.f); if (!f || f.beast) break;
          if (!e.img) { const R = this.agR || (this.agR = { i: 0, c: [] }), K = 1.5, W2 = 128 * K * 2, H2 = 250 * K; let cv = R.c[R.i]; if (!cv) { cv = R.c[R.i] = document.createElement('canvas'); cv.width = W2; cv.height = H2; } R.i = (R.i + 1) % 14;
            const x2 = cv.getContext('2d'); x2.setTransform(1, 0, 0, 1, 0, 0); x2.clearRect(0, 0, W2, H2); x2.translate(W2 / 2, H2 - 20 * K); x2.scale(K * e.face, K);
            const blink = !e.a, col = blink ? lerpC(hexOf(e.c || '#888888'), '#20232c', 0.78) : lerpC(hexOf(e.c || '#9fc4ff'), '#8a96a8', 0.55); drawHuman(x2, f, visOf(this.vis, f), this.time, { sil: col, noWeapon: true });
            if (blink) { x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalCompositeOperation = 'source-atop'; const g = x2.createLinearGradient(0, 0, W2, 0), dk = e.face > 0; g.addColorStop(dk ? 0 : 1, 'rgba(10,10,14,0)'); g.addColorStop(dk ? 1 : 0, 'rgba(200,190,176,0.35)'); x2.fillStyle = g; x2.fillRect(0, 0, W2, H2); x2.globalCompositeOperation = 'source-over'; }
            e.img = cv; e.K = K; e.sc = f.sc; e.bl = blink ? 1 : 0; }
          const S2 = e.sc * z / e.K, W3 = e.img.width * S2, H3 = e.img.height * S2, x = WX(e.x), y = WY(e.y) + 20 * e.K * S2, a0 = (e.a || 0.5) * (e.bl ? 0.9 : 1);
          if (e.bl) { for (let k = 2; k >= 1; k--) { ctx.globalAlpha = q * q * a0 * 0.22 / k; ctx.drawImage(e.img, x - W3 / 2 - e.face * (10 + 18 * k * u) * z, y - H3, W3, H3); } ctx.globalAlpha = q * q * a0 * 0.75; ctx.drawImage(e.img, x - W3 / 2 - e.face * u * 6 * z, y - H3 * (1 + u * 0.03), W3, H3 * (1 + u * 0.03)); }
          else { ctx.globalAlpha = q * (e.a || 0.5); ctx.drawImage(e.img, x - W3 / 2, y - H3, W3, H3); }
          break; }
        case 'spike': { // gai băng trồi: cụm tinh thể nhiều mặt cắt + sương giá ở chân
          const k = Math.min(1, u * 6) * (1 - Math.max(0, u - 0.7) / 0.3), x = WX(e.x), y = WY(0) + 4 * z, H = 118 * z * k, IC = PAL.ice; for (let j = 0; j < 4; j++) { const ox = (j - 1.5) * 9 * z, h = H * [0.62, 1, 0.78, 0.5][j]; ctx.globalAlpha = 0.95; rimg(ctx, crystS(IC[1], IC[3]), x + ox, y, (j - 1.5) * 0.22, h * 0.36, h, 0.5, 1); }
          ctx.globalAlpha = 0.5 * k; ctx.drawImage(puffS('#e6f4ff', 1), x - 34 * z, y - 22 * z, 68 * z, 30 * z); break; }
        case 'bolt': { // sét đánh xuống: kênh chính mảnh phân nhánh, chớp sáng nền ngắn, loé chạm đất
          ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(0), r = srandF(e.seed + ((this.time * 24) | 0)), k = q * q; boltDraw(ctx, r, x + (r() - 0.5) * 80 * z, -20, x, y, Math.max(1, 1.6 * z), hexOf(e.c), Math.min(1, k * 1.4), 7);
          ctx.globalAlpha = k * 0.7; ctx.drawImage(bloomS(hexOf(e.c)), x - 90 * z, y - 36 * z, 180 * z, 60 * z); ctx.globalAlpha = k; ctx.drawImage(bloomS('#ffffff'), x - 24 * z, y - 18 * z, 48 * z, 26 * z); break; }
        case 'hand': { // trồi đá: cụm cột đá gồ ghề, đất vụn ở chân
          const x = WX(e.x), y = WY(0) + 3 * z, rise = easeO(Math.min(1, u * 5)) * (1 - Math.max(0, u - 0.75) / 0.25), dc = shade(this.map ? this.map.ground : '#6a5a4a', 0.15);
          for (let j = 0; j < 3; j++) { const h = 150 * z * rise * [0.6, 1, 0.75][j]; rimg(ctx, spireS(dc, j), x + (j - 1) * 22 * z, y, (j - 1) * 0.18, h * 0.42, h, 0.5, 1); }
          ctx.globalAlpha = 0.6 * rise; ctx.drawImage(puffS(this.dustC(), 2), x - 50 * z, y - 26 * z, 100 * z, 36 * z); break; }
        case 'coffin': { // quan tài băng: khối tinh thể lớn bao lấy đối thủ
          const x = WX(e.x), y = WY(0) + 4 * z, a = Math.min(1, u * 8) * (1 - Math.max(0, u - 0.85) / 0.15), IC = PAL.ice; ctx.globalAlpha = a;
          for (let j = 0; j < 6; j++) { const h = 180 * z * [0.55, 0.85, 1, 0.92, 0.7, 0.45][j]; rimg(ctx, crystS(IC[1], IC[3]), x + (j - 2.5) * 15 * z, y, (j - 2.5) * 0.12, h * 0.4, h, 0.5, 1); }
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.25; ctx.drawImage(bloomS('#cfefff'), x - 70 * z, y - 170 * z, 140 * z, 180 * z); break; }
        case 'sand': { // cột cát xoáy: các lớp bụi cát cuộn lên
          const x = WX(e.x), y = WY(0), a = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.8) / 0.2); for (let k = 0; k < 9; k++) { const t = k / 8, rr = (40 - t * 12) * z, ox = Math.sin(this.time * 5 + k * 1.3) * 14 * z; ctx.globalAlpha = a * (0.75 - t * 0.35); ctx.drawImage(puffS('#c9a46a', k & 3), x + ox - rr, y - t * 170 * z - rr, rr * 2, rr * 1.6); } break; }
        case 'blackfire': { // hắc hoả: lưỡi lửa tím sẫm cháy âm, khói đen dày
          const x = WX(e.x), y = WY(0) + 2 * z, k = Math.min(1, u * 6) * q; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * q; ctx.drawImage(bloomS('#6a3ad0'), x - 70 * z, y - 120 * z, 140 * z, 140 * z); ctx.globalCompositeOperation = 'source-over';
          for (let j = 0; j < 6; j++) { const L = (90 + (j % 3) * 30) * z * k; ctx.globalAlpha = 0.9; rimg(ctx, flameS('#b48aff', '#2a1040'), x + (j - 2.5) * 12 * z, y, Math.sin(this.time * 9 + j) * 0.12, L * 0.5, L, 0.5, 50 / 64); }
          ctx.globalAlpha = 0.55 * q; ctx.drawImage(puffS('#140a20', 1), x - 50 * z, y - 150 * z, 100 * z, 80 * z); break; }
        case 'wave': { const x = WX(e.x), y = WY(e.y), r = e.r * z * easeO(u);
          if (e.kind === 'quake') { ctx.globalAlpha = q * 0.6; ctx.drawImage(ringS(hexOf(this.dustC())), x - r, WY(0) - r * 0.12, r * 2, r * 0.24); }
          else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q * 0.3; ctx.drawImage(bloomS(hexOf(e.c)), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = q * (e.kind === 'haki' ? 0.55 : 0.45); ctx.drawImage(ringS(hexOf(e.kind === 'haki' ? '#c8a8d8' : e.c)), x - r, y - r, r * 2, r * 2); } break; }
        case 'log': { const x = WX(e.x), y = WY(e.y) - 50 * z + u * u * 50 * z; ctx.translate(x, y); ctx.rotate(u * 2); ctx.globalAlpha = 1 - Math.max(0, u - 0.7) / 0.3; ctx.fillStyle = '#a07444'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-14 * z, -40 * z, 28 * z, 80 * z); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8b07a'; ctx.beginPath(); ctx.ellipse(0, -40 * z, 14 * z, 5 * z, 0, 0, TAU); ctx.fill(); ctx.stroke(); break; }
        case 'geyser': { // mạch nham phun: cột lửa nhiều lưỡi + quầng nóng
          const x = WX(e.x), y = WY(0) + 2 * z, h = 300 * z * Math.min(1, u * 4) * q, FP = PAL.fire; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.drawImage(bloomS('#ff6a2a'), x - 60 * z, y - h - 20 * z, 120 * z, h + 50 * z); ctx.globalCompositeOperation = 'source-over';
          for (let j = 0; j < 5; j++) { const L = h * (0.55 + (j % 2) * 0.35); ctx.globalAlpha = 0.95; rimg(ctx, flameS(FP[1], j % 2 ? FP[2] : '#c8401a'), x + (j - 2) * 9 * z, y, (j - 2) * 0.06 + Math.sin(this.time * 20 + j) * 0.04, L * 0.32, L, 0.5, 50 / 64); } break; }
        case 'zap': { ctx.globalCompositeOperation = 'lighter'; const P = e.pts, r = srandF(e.seed + ((this.time * 30) | 0)); for (let k = 0; k < P.length - 1; k++) boltDraw(ctx, r, WX(P[k][0]), WY(P[k][1]), WX(P[k + 1][0]), WY(P[k + 1][1]), 1.1, hexOf(e.c), q, 4); break; }
        case 'zapS': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), r = srandF(e.seed + ((this.time * 40) | 0)); for (let k = 0; k < 3; k++) { const a = r() * TAU, L = (24 + r() * 26) * z; boltDraw(ctx, r, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 1, hexOf(e.c), q, 3); } break; }
        case 'gust': { const x = WX(e.x), y = WY(e.y), d = e.d || 1; ctx.globalAlpha = q * 0.35; for (let k = 0; k < 3; k++) { const rr = (22 + k * 8) * z * (0.6 + u); ctx.drawImage(puffS(hexOf(e.c), k), x + d * (u * 50 - 10 + k * 8) * z - rr, y + (k - 1) * 12 * z - rr * 0.5, rr * 2, rr); } ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * 0.4; for (let k = 0; k < 3; k++) rimg(ctx, rayS('#f4fff8'), x + d * u * 50 * z, y + (k - 1) * 12 * z, d > 0 ? 0 : Math.PI, 56 * z, 3 * z, 1, 0.5); break; }
        case 'impact': { // loé va chạm: chớp nóng nhỏ + vệt chói ngắn theo hướng lực (không sao hình học)
          ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), Rr = 30 * z * e.s, c = hexOf(e.c); ctx.globalAlpha = q * q * 0.5; ctx.drawImage(bloomS(c), x - Rr * 1.1, y - Rr * 1.1, Rr * 2.2, Rr * 2.2);
          ctx.globalAlpha = q * q * 0.9; ctx.drawImage(bloomS('#fff8ec'), x - Rr * 0.38, y - Rr * 0.38, Rr * 0.76, Rr * 0.76);
          const Lr = Rr * (e.blunt ? 0.9 + u * 0.6 : 1.5 + u * 1.4), th = Rr * (e.blunt ? 0.22 : 0.13) * (0.5 + q); ctx.globalAlpha = q * 0.85; rimg(ctx, rayS('#fff4e0'), x, y, e.a, Lr, th, 1, 0.5); ctx.globalAlpha = q * 0.5; rimg(ctx, rayS(c), x, y, e.a + Math.PI, Lr * 0.55, th * 0.8, 1, 0.5); break; }
        case 'cut': { const L2 = 86 * z * e.s, head = Math.min(1, u * 5), tail = Math.max(0, u * 1.5 - 0.3); if (head - tail < 0.03) break; const sag = L2 * 0.2, wd = (e.heavy ? 11 : 7) * z * e.s;
          ctx.translate(WX(e.x), WY(e.y)); ctx.rotate(e.a); ctx.scale(e.d || 1, 1); ctx.globalCompositeOperation = 'lighter';
          const N = 10, ox = this._cO || (this._cO = []), ix = this._cI || (this._cI = []); ox.length = ix.length = 0;
          for (let j = 0; j <= N; j++) { const s = j / N, t = tail + (head - tail) * s, px = L2 * (2 * t - 1), py = -4 * sag * t * (1 - t), dx = 2 * L2, dy = -4 * sag * (1 - 2 * t), ln = Math.hypot(dx, dy), nx = -dy / ln, ny = dx / ln, th = wd * q * s * (1 - s * 0.35); ox.push(px - nx * th * 0.15, py - ny * th * 0.15); ix.push(px + nx * th, py + ny * th); }
          ctx.fillStyle = ra(e.c, 0.3 * q); ctx.beginPath(); ctx.moveTo(ox[0], ox[1]); for (let j = 1; j <= N; j++) ctx.lineTo(ox[j * 2], ox[j * 2 + 1]); for (let j = N; j >= 0; j--) ctx.lineTo(ix[j * 2], ix[j * 2 + 1]); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = ra('#fff6ea', q * 0.85); ctx.lineWidth = Math.max(0.8, 1.3 * z * q); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ox[0], ox[1]); for (let j = 1; j <= N; j++) ctx.lineTo(ox[j * 2], ox[j * 2 + 1]); ctx.stroke(); break; }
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
          // thế thủ bị phá: không còn mảnh khiên hình học – hai vành áp lực đứt quãng bung ra phía sau người đỡ (lực xuyên qua tay đỡ)
          ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (let k = 0; k < 2; k++) { const R2 = r * (0.7 + sp * (1.1 + k * 0.5)), cx = x - d * (sp * 26 + k * 10) * z; ctx.strokeStyle = ra(k ? e.c : '#fff4e4', q * (0.7 - k * 0.25)); ctx.lineWidth = (3.2 - k * 1.2) * z * q + 0.6;
            for (let sg = 0; sg < 5; sg++) { const a0 = -1.2 + sg * 0.5 + rr() * 0.12, a1 = a0 + 0.3 + rr() * 0.14, A0 = d < 0 ? a0 : Math.PI - a1, A1 = d < 0 ? a1 : Math.PI - a0; ctx.beginPath(); ctx.ellipse(cx, y, R2 * 0.55, R2, 0, A0, A1); ctx.stroke(); } }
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
    let w = 0; const drag = Math.pow(0.05, dt), sdrag = Math.pow(0.4, dt);
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.life -= dt; if (p.life <= 0) { if (pool.length < 600) pool.push(p); continue; } P[w++] = p;
      p.vy += p.g * dt; const t = p.t; if (t === 'dust' || t === 'fdust' || t === 'smoke' || t === 'wisp' || t === 'fire' || t === 'mote') { p.vx *= drag; p.vy *= t === 'mote' ? drag : Math.pow(0.3, dt); } else if (t === 'spark') { p.vx *= sdrag; p.vy *= sdrag; } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > 0 && (t === 'rock' || t === 'shell' || t === 'shard' || (t === 'spark' && p.g > 0))) { p.y = 0; p.vy *= -0.32; p.vx *= 0.55; p.vr *= 0.5; if (t === 'spark') p.life = Math.min(p.life, 0.07 + p.l0 * 0.2); }
      if (t === 'drop' && p.y > 0) p.life = 0; }
    P.length = w;
    // lượt 1: hạt phủ thường (khói, bụi, đá, vỏ đạn, mảnh băng, giọt)
    for (let i = 0; i < w; i++) { const p = P[i], t = p.t, a = p.life / p.l0, x = WX(p.x), y = WY(p.y);
      switch (t) {
        case 'smoke': case 'dust': case 'wisp': { // khối khói xoay chậm, nở ra và mỏng dần
          const R2 = p.r * z * (1.9 - a * 0.9), al = Math.min(1, a * 1.6) * (t === 'wisp' ? 0.7 : t === 'dust' ? 0.62 : 0.55); ctx.globalAlpha = al; rimg(ctx, puffS(p.c, (p.rot * 4) & 3), x, y, p.rot + (1 - a) * 0.6, R2 * 2, R2 * 2, 0.5, 0.5); break; }
        case 'fiber': { const L = Math.hypot(p.vx, p.vy) || 1, k = Math.min(9, L * 0.014) * z; ctx.globalAlpha = Math.min(1, a * 2) * 0.8; ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(0.7, p.r * z * 0.7); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx / L * k, y - p.vy / L * k); ctx.stroke(); break; }
        case 'fdust': { const R2 = p.r * z * (2 - a); if (p.y < -14) { // bụi vải/bụi áo bung giữa không trung: hạt mịn mềm kéo vệt theo hướng bay (không thành cục mây)
            const sp = Math.hypot(p.vx, p.vy), L = R2 * (1.3 + Math.min(2.2, sp * 0.006)); ctx.globalAlpha = Math.min(1, a * 1.6) * 0.42; rimg(ctx, softS(hexOf(p.c)), x, y, Math.atan2(p.vy, p.vx), L * 2, R2 * 1.1, 0.6, 0.5); break; }
          ctx.globalAlpha = Math.min(1, a * 1.5) * 0.55; ctx.drawImage(puffS(p.c, (p.rot * 4) & 3), x - R2 * 1.4, y - R2 * 1.1, R2 * 2.8, R2 * 1.5); break; }
        case 'rock': { ctx.globalAlpha = Math.min(1, a * 3); const r2 = p.r * z * 1.25; rimg(ctx, rockS(((p.l0 * 97) | 0) % 3, hexOf(p.c)), x, y, p.rot, r2 * 2, r2 * 2, 0.5, 0.5); break; }
        case 'shell': { ctx.globalAlpha = Math.min(1, a * 3); const c = Math.cos(p.rot) * 3 * z, s = Math.sin(p.rot) * 3 * z; ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1.4, 2.2 * z); ctx.beginPath(); ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); ctx.stroke(); break; }
        case 'shard': { ctx.globalAlpha = Math.min(1, a * 2.5); const r2 = p.r * z; rimg(ctx, crystS(hexOf(p.c), '#3a6a9a'), x, y, p.rot, r2 * 0.9, r2 * 2.6, 0.5, 0.5); break; }
        case 'drop': { ctx.globalAlpha = Math.min(1, a * 2); ctx.strokeStyle = p.c; ctx.lineWidth = p.r * z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.018 * z, y - p.vy * 0.018 * z); ctx.stroke(); break; }
        case 'plus': ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.fillRect(x - 4 * z, y - 1.2 * z, 8 * z, 2.4 * z); ctx.fillRect(x - 1.2 * z, y - 4 * z, 2.4 * z, 8 * z); break;
      } }
    // tia lửa kim loại: nhiệt độ theo tuổi (trắng-vàng → cam → đỏ sẫm), vẽ chồng thường để vẫn đọc rõ trên nền sáng; gom theo dải màu → 1 nét/dải
    ctx.lineCap = 'round'; const nsp = this.sparkTails(ctx, P, w, WX, WY, z);
    // lượt 2: hạt phát sáng cộng màu (tia lửa, than hồng, lửa, đốm sáng)
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; if (nsp) this.sparkHeads(ctx, P, w, WX, WY, z);
    for (let i = 0; i < w; i++) { const p = P[i], t = p.t, a = p.life / p.l0, x = WX(p.x), y = WY(p.y);
      switch (t) {
        case 'spark': { if (hotC(p.c)) break; // tia mang màu hệ (không phải thép nóng): vệt cộng sáng một màu, nhạt dần
          ctx.globalAlpha = Math.min(1, a * 1.5); ctx.strokeStyle = a > 0.6 ? '#ffffff' : p.c; ctx.lineWidth = Math.max(0.8, 1.1 * z); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.014 * z, y - p.vy * 0.014 * z); ctx.stroke(); break; }
        case 'ember': { const R2 = p.r * z * 2.2; ctx.globalAlpha = Math.min(1, a * 1.4) * (0.65 + Math.sin(p.rot * 7 + p.life * 30) * 0.3); ctx.drawImage(bloomS(hexOf(p.c)), x - R2, y - R2, R2 * 2, R2 * 2); break; }
        case 'fire': { // đốm lửa có kết cấu: nóng → cam → đỏ sẫm, nở và xoay
          const R2 = p.r * z * (1 + (1 - a) * 1.3); ctx.globalAlpha = Math.min(1, a * 1.8) * 0.8; if (p.c === 'F') rimg(ctx, fireBallS(a > 0.72 ? 0 : a > 0.38 ? 1 : 2, (p.rot * 4) & 3), x, y, p.rot + (1 - a), R2 * 2, R2 * 2, 0.5, 0.5); else ctx.drawImage(bloomS(hexOf(p.c)), x - R2, y - R2, R2 * 2, R2 * 2); break; }
        case 'mote': { const R2 = p.r * z * 2.2; ctx.globalAlpha = Math.min(1, a * 2) * 0.85; ctx.drawImage(bloomS(hexOf(p.c)), x - R2, y - R2, R2 * 2, R2 * 2); break; }
      } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  sparkTails(ctx, P, w, WX, WY, z) { let n = 0; const lw = Math.max(0.9, 1.25 * z);
    for (let b = 0; b < 4; b++) { ctx.beginPath(); let m = 0;
      for (let i = 0; i < w; i++) { const p = P[i]; if (p.t !== 'spark' || !hotC(p.c)) continue; const a = p.life / p.l0, bk = a > 0.72 ? 0 : a > 0.46 ? 1 : a > 0.22 ? 2 : 3; if (bk !== b) continue;
        const x = WX(p.x), y = WY(p.y), ex = p.vx * 0.02 * z, ey = p.vy * 0.02 * z; ctx.moveTo(x, y); ctx.lineTo(x - ex, y - ey); m++; }
      if (m) { ctx.globalAlpha = SPK_A[b]; ctx.strokeStyle = SPK_C[b]; ctx.lineWidth = lw * SPK_W[b]; ctx.stroke(); n += m; } }
    ctx.globalAlpha = 1; return n; }
  // đầu tia còn nóng trắng: một nét ngắn cộng sáng + chấm loé nhỏ cho tia mới bắn (chỉ đồ hoạ cao)
  sparkHeads(ctx, P, w, WX, WY, z) { ctx.beginPath(); const q = this.quality, B = q ? bloomS('#ffd890') : null;
    for (let i = 0; i < w; i++) { const p = P[i]; if (p.t !== 'spark' || !hotC(p.c)) continue; const a = p.life / p.l0; if (a < 0.5) continue; const x = WX(p.x), y = WY(p.y); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.006 * z, y - p.vy * 0.006 * z);
      if (B && a > 0.82) { const R = 5 * z; ctx.globalAlpha = (a - 0.82) * 3.2; ctx.drawImage(B, x - R, y - R, R * 2, R * 2); } }
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#fffbea'; ctx.lineWidth = Math.max(1, 1.5 * z); ctx.stroke(); ctx.globalAlpha = 1; }
  // hạt môi trường theo bản đồ: nhiều tầng sâu (xa: nhỏ, mờ, chậm; gần: to, mềm), thị sai theo camera
  drawAmbient(ctx, vw, vh, dt, gy, z) {
    const id = this.mapId, conf = AMB[id]; if (!conf) return; const c = this.cam, T = this.time, R = Math.random, q = this.quality;
    if (!this.amb.length || this.ambK !== id) { this.amb = conf.map(([k, n]) => ({ k, n: Math.round(n * (q ? 1 : 0.35)), a: [] })); this.ambK = id; this.spl = []; this.acx = c.x; }
    const dcx = (c.x - this.acx) * z; this.acx = c.x;
    // gió giật: cường độ lên xuống chậm (0,1–1) → tuyết/cánh hoa/lá/cát lúc lững lờ lúc bị cuốn ngang (cảnh có hơi thở, không trôi đều như máy)
    const gust = this.gust = 0.55 + 0.45 * Math.sin(T * 0.31) * Math.sin(T * 0.17 + 1.3), gk = 0.35 + gust * 1.3;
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
          case 'sand': p.x += (140 + 160 * s) * dt * (0.5 + gust); p.y += Math.sin(T * 2 + p.ph) * 12 * dt; break;
          case 'snow': p.y += (28 + 38 * s) * dt; p.x += (Math.sin(T * 1.3 + p.ph) * 34 * s - 18 * s) * dt * gk - gust * gust * 60 * s * dt; break;
          case 'drip': p.y += (380 + 300 * s) * dt; break;
          default: p.y += (28 + 38 * s) * dt; p.x += (Math.sin(T * 1.3 + p.ph) * 34 * s - 18 * s) * dt * gk;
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
    // vòng gợn trên mặt sàn ướt (đền mưa, mái phố, thung lũng sấm): vòng elip nở theo phối cảnh, gần máy quay to hơn
    if (q && (this.V && this.V.wet || id === 'storm')) { const RP = this.rip || (this.rip = Array.from({ length: 22 }, () => ({ x: 0, d: 0, t: 9 }))), rate = id === 'storm' ? 34 : id === 'roof' ? 12 : 24; if (R() < dt * rate) { const o = RP.find((e) => e.t > 0.55); if (o) { o.x = R() * vw; o.d = R(); o.t = 0; } }
      ctx.strokeStyle = '#c8d4f4'; ctx.lineWidth = 1; for (const r0 of RP) { if (r0.t > 0.55) continue; r0.t += dt; const u = r0.t / 0.55, pd = 0.35 + r0.d * 0.9, yy = gy + (vh - gy) * (0.08 + r0.d * r0.d * 0.85), rx = (2 + u * 13) * pd * z; ctx.globalAlpha = (1 - u) * (1 - u) * 0.32; ctx.beginPath(); ctx.ellipse(r0.x, yy, rx, rx * 0.2, 0, 0, TAU); ctx.stroke(); } }
    // động pha lê: tinh thể nền thỉnh thoảng loé sáng (hình sao 4 cánh mảnh)
    if (q && id === 'cavern') { const GL = this.glint || (this.glint = Array.from({ length: 4 }, () => ({ x: 0, y: 0, t: 9, s: 1 }))); if (R() < dt * 1.6) { const o = GL.find((e) => e.t > 0.7); if (o) { o.x = R() * vw; o.y = gy * (0.3 + R() * 0.62); o.t = 0; o.s = 0.6 + R() * 0.8; } } const S = softS('#c8f8ff'); ctx.globalCompositeOperation = 'lighter'; 
      for (const g0 of GL) { if (g0.t > 0.7) continue; g0.t += dt; const u = g0.t / 0.7, a = Math.sin(u * Math.PI), L = (5 + 9 * g0.s) * a * Math.max(0.7, z); ctx.globalAlpha = a * 0.8; ctx.drawImage(S, g0.x - L * 0.7, g0.y - L * 0.7, L * 1.4, L * 1.4); ctx.fillStyle = '#eaffff'; ctx.fillRect(g0.x - L, g0.y - 0.6, L * 2, 1.2); ctx.fillRect(g0.x - 0.6, g0.y - L * 0.8, 1.2, L * 1.6); }
      ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = 1;
    // bọt mưa bắn trên mặt đất
    if (this.spl && this.spl.length) { ctx.strokeStyle = '#c8d4f4'; ctx.lineWidth = 1; let w = 0; for (const s of this.spl) { s.t -= dt; if (s.t <= 0) continue; this.spl[w++] = s; const u = 1 - s.t / 0.16; ctx.globalAlpha = (1 - u) * 0.5; ctx.beginPath(); ctx.ellipse(s.x, s.y, 2 + u * 7, 1 + u * 1.6, 0, Math.PI, TAU); ctx.stroke(); } this.spl.length = w; }
    ctx.globalAlpha = 1;
  }
  drawNums(ctx, WX, WY, z, dt, opt) {
    // số sát thương trầm: chữ số nhỏ gọn (số đều nét), màu ngà / than hồng, bóng mảnh thay viền dày; gộp theo mục tiêu, không chồng nhau
    const N = this.nums, b = this._b; let w = 0; const zs = Math.max(0.85, Math.min(1.1, z)), L = this._nl || (this._nl = []); L.length = 0;
    for (const n of N) { n.life -= dt; if (n.life <= 0) continue; N[w++] = n;
      if (n.tid != null) { const f = b && b.f.find((g) => g.id === n.tid); if (f && !f.dead) { n.x += ((f.rx != null ? f.rx : f.x) - n.x) * Math.min(1, dt * 12); const hy = f.y - ((f.hh || 150) * (f.sc || 1) + 16); n.y += (hy - n.y) * Math.min(1, dt * 8); } n.rise = Math.min(22, (n.rise || 0) + dt * 26); n.pop = Math.max(0, (n.pop || 0) - dt * 7); }
      else { const u = 1 - n.life / (n.l0 || 0.8); n.y -= 40 * (1 - u) * dt; n.x += (n.vx || 0) * (1 - u) * dt; }
      const s = (n.crit ? 19 : n.big || n.hits > 2 ? 16 : 14) * zs * (1 + (n.pop || 0) * 0.16); L.push(n, WX(n.x), WY(n.y) - (n.rise || 0) * zs, s); }
    N.length = w;
    // tách chồng: số sau đẩy lên trên số trước nếu cùng vùng
    for (let i = 0; i < L.length; i += 4) for (let j = 0; j < i; j += 4) if (Math.abs(L[i + 1] - L[j + 1]) < 30 && Math.abs(L[i + 2] - L[j + 2]) < L[i + 3]) L[i + 2] = L[j + 2] - L[i + 3] * 1.05;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; if ('fontVariantNumeric' in ctx) ctx.fontVariantNumeric = 'tabular-nums'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0.5px';
    for (let i = 0; i < L.length; i += 4) { const n = L[i], x = L[i + 1], y = L[i + 2], s = L[i + 3], a = Math.min(1, n.life / 0.3) * Math.min(1, (n.l0 - n.life) * 18 + 0.3), t = typeof n.v === 'number' ? String(n.v) : n.v;
      ctx.font = (n.crit ? '700 ' : '600 ') + (s | 0) + 'px "Segoe UI", system-ui, sans-serif'; ctx.globalAlpha = a * 0.7; ctx.fillStyle = '#0a0608'; ctx.fillText(t, x + 1, y + 1.2); ctx.globalAlpha = a; ctx.fillStyle = n.tid != null ? n.c : toneC(n.c || '#ece4d2'); ctx.fillText(t, x, y);
      if (n.crit) { ctx.globalAlpha = a * 0.55; ctx.fillRect(x - s * 0.9, y + 3, s * 1.8, 1); } }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const T2 = this.texts; w = 0; const en = opt && opt.en; let si = 0;
    for (const t of T2) { t.life -= dt; if (t.life <= 0) continue; T2[w++] = t; const s = (en && t.en ? t.en : t.s).replace(/\s*!+$/, ''); if (t.big) { this.drawTitle(ctx, t, s, en); continue; }
      if (t.lv) { this.drawLv(ctx, t, s, WX(t.x), WY(t.y), zs); continue; }
      if (!t.screen) { this.drawCall(ctx, t, s, WX(t.x), WY(t.y), zs); continue; }
      // nhãn sự kiện: chữ có chân, chữ hoa nhỏ, giãn chữ, màu trầm; trôi lên rất nhẹ
      const L0 = t.l0 || 1.1, el = L0 - t.life, a = Math.min(1, t.life * 3) * Math.min(1, el * 8) * 0.95, sz = Math.round(Math.min(t.screen ? 24 : 16, t.sz * 0.82) * (t.screen ? 1 : zs));
      ctx.font = '600 ' + sz + 'px Georgia, "Times New Roman", serif'; if ('fontVariantCaps' in ctx) ctx.fontVariantCaps = 'all-small-caps'; if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(sz * 0.16) + 'px';
      const x = t.screen ? ctx.canvas.width / (opt.scale || 1) / 2 : WX(t.x), y = t.screen ? 118 + (si++) * (sz + 16) : WY(t.y) - Math.min(1, el * 3) * 14;
      ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#08050a'; ctx.fillText(s, x + 1, y + 1.5); ctx.globalAlpha = a; ctx.fillStyle = toneC(t.c || '#ece4d2'); ctx.fillText(s, x, y);
      if (t.screen) { const tw = ctx.measureText(s).width * Math.min(1, el * 4); ctx.globalAlpha = a * 0.5; ctx.fillRect(x - tw * 0.4, y + sz * 0.45, tw * 0.8, 1); }
      if ('fontVariantCaps' in ctx) ctx.fontVariantCaps = 'normal'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
    T2.length = w; ctx.globalAlpha = 1;
  }
  // tiêu đề điện ảnh (chuyển pha trùm…): dải tối mờ ngang màn hình, chữ lớn giãn chữ, hai vạch vàng mở rộng, vào/ra mượt
  drawTitle(ctx, t, s, en) {
    // tiêu đề điện ảnh: dải tối mờ, chữ có chân hoa nhỏ giãn rộng màu ngà, hai vạch mảnh mở ra – không loé, không viền dày
    const vw = this._vw || 640, vh = this._vh || 360, L0 = t.l0 || 2.9, el = L0 - t.life, ain = Math.min(1, el / 0.45), aout = Math.min(1, t.life / 0.6), a = ain * aout, e = easeO(ain);
    const port = vh > vw, sz = Math.round(Math.max(20, Math.min(port ? vw * 0.07 : 42, vw * 0.044))), cy = port ? vh * 0.27 : vh * 0.3, cx = vw / 2, col = toneC(t.c || '#ece4d2');
    const band = titleBandS(); ctx.globalAlpha = a * 0.8; ctx.drawImage(band, 0, cy - sz * 1.6, vw, sz * 3);
    ctx.font = '500 ' + sz + 'px Georgia, "Times New Roman", serif'; if ('fontVariantCaps' in ctx) ctx.fontVariantCaps = 'all-small-caps'; const ls = Math.round(sz * 0.22 + (1 - e) * sz * 0.2); if ('letterSpacing' in ctx) ctx.letterSpacing = ls + 'px';
    let tw = ctx.measureText(s).width, k = 1; if (tw > vw * 0.9) { k = vw * 0.9 / tw; tw *= k; }
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#06040a'; ctx.fillText(s, ls / 2 + 1, 2); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillText(s, ls / 2, 0);
    ctx.restore(); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; if ('fontVariantCaps' in ctx) ctx.fontVariantCaps = 'normal'; ctx.textBaseline = 'alphabetic';
    const rw = Math.min(vw * 0.36, tw * 0.42 + sz * 1.6) * e, ry = cy + sz * 0.8; ctx.globalAlpha = a * 0.7; ctx.fillStyle = col; ctx.fillRect(cx - rw, ry, rw * 2, 1); ctx.globalAlpha = a * 0.35; ctx.fillRect(cx - rw * 0.6, cy - sz * 0.85, rw * 1.2, 1);
    const sub = en ? t.suben || t.sub : t.sub; if (sub) { ctx.font = 'italic 400 ' + Math.round(sz * 0.38) + 'px Georgia, "Times New Roman", serif'; ctx.textAlign = 'center'; ctx.globalAlpha = a * 0.85; ctx.fillStyle = '#d8d0c4'; ctx.fillText(sub, cx, ry + sz * 0.62); }
    ctx.globalAlpha = 1;
  }
}
const easeO = (u) => 1 - (1 - u) * (1 - u) * (1 - u);
const CALL_F = (sz) => '700 ' + sz + 'px system-ui, "Segoe UI", Roboto, sans-serif';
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
// thông tin vẽ của một chiêu: hệ (chất liệu), kiểu chiêu, bản Cực Hạn, chiêu gốc (chiêu gốc có hiệu ứng vẽ riêng – data.js s.sig)
function skInfo(id) { if (!id) return null; let o = SKI.get(id); if (o) return o; const s = SKILL[id]; if (!s) return null;
  const base = s.base || id, b0 = SKILL[base] || s, el = elOfSkill(s) || 'ki', c = hexOf(s.c);
  o = { id, el, form: s.form || null, max: /_max$/.test(id), swift: /_swift$/.test(id), base, anime: b0.sig ? base : null, ult: s.g === 'ult' || s.form === 'thien', c, P: s.el && PAL[el] ? PAL[el] : el === 'water' ? PAL.water : colPal(c) };
  o.K = o.max ? 1.35 : o.ult ? 1.2 : 1; SKI.set(id, o); return o; }
// ---- ảnh vẽ sẵn ----
// lửa, băng, đá, vệt, dải chưởng, bọt: ảnh nhiễu vẽ sẵn trong vfx.js. Vệt thon: đầu sáng ở bên phải
const rayS = streakS;

// quầng hoá thân vàng: tắt dần rộng (không lõi gắt) để toả ra ngoài viền người
const aurS = () => spr('aurG', 64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(240,184,96,0.9)'); g.addColorStop(0.45, 'rgba(232,164,72,0.55)'); g.addColorStop(0.75, 'rgba(220,140,60,0.18)'); g.addColorStop(1, 'rgba(220,140,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const petalS = () => spr('petal', 20, 12, (x) => { const g = x.createLinearGradient(0, 0, 20, 0); g.addColorStop(0, '#ffe6f0'); g.addColorStop(1, '#f07aa8'); x.fillStyle = g; x.beginPath(); x.moveTo(1, 6); x.quadraticCurveTo(8, -2, 19, 4); x.lineTo(16, 6); x.lineTo(19, 8); x.quadraticCurveTo(8, 14, 1, 6); x.fill(); });
// đặt ảnh xoay quanh điểm neo (ax, ay theo tỉ lệ ảnh), không save/restore
function rimg(ctx, S, x, y, a, w, h, ax, ay) { ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(S, -w * ax, -h * ay, w, h); ctx.rotate(-a); ctx.translate(-x, -y); }
const glow = (ctx, col, x, y, R, a) => { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(bloomS(hexOf(col)), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1; };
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
      case 'fire': { // cầu lửa: lõi nóng nhỏ, nhiều lưỡi lửa liếm ngược chiều bay, khói sẫm cuốn sau
        glow(ctx, P[2], x + bx * r * 0.4, y + by * r * 0.4, r * 2.6, 0.32); ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.35; rimg(ctx, puffS('#2a2024', (sd * 3 | 0) & 3), x + bx * r * 2.2, y + by * r * 2.2 - r * 0.4, T * 0.7 + sd, r * 2.6, r * 2.6, 0.5, 0.5);
        for (let i = 0; i < 7; i++) { const f = Math.sin(T * 23 + i * 1.9 + sd), a = ba + (i - 3) * 0.24 + f * 0.12, L = r * (2.5 + 0.6 * f - Math.abs(i - 3) * 0.32); ctx.globalAlpha = 0.92; rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#c43c14'), x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.15, a + Math.PI / 2, L * 0.5, L, 0.5, 50 / 64); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x, y, r * 1.25, 0.6); glow(ctx, P[0], x, y, r * 0.55, 0.85); break; }
      case 'ice': { // mũi băng: tinh thể chính chĩa theo hướng bay, chùm gai nhỏ xoè ra sau như sao chổi, sương lạnh kéo dài, loé sáng lạnh ở mặt cắt
        const fa = Math.atan2(uy, ux); glow(ctx, P[2], x, y, r * 2, 0.2); ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.32 - i * 0.08; rimg(ctx, puffS('#e6f4ff', (i + (sd * 3 | 0)) & 3), x + bx * r * (1.3 + i * 1.1), y + by * r * (1.3 + i * 1.1), T * 0.8 + i + sd, r * (2 + i * 0.6), r * (1.4 + i * 0.4), 0.5, 0.5); } ctx.globalAlpha = 1;
        for (let i = 0; i < 5; i++) { const a = ba + (i - 2) * 0.42 + Math.sin(T * 3 + i) * 0.04; cryst(ctx, I, x, y, a, r * (1.5 - Math.abs(i - 2) * 0.25), 0.95); }
        cryst(ctx, I, x + bx * r * 0.5, y + by * r * 0.5, fa, r * 2.5, 1); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffffff', x + ux * r * 0.5, y + uy * r * 0.5, r * 0.6, 0.55); ctx.globalAlpha = 0.6 + Math.sin(T * 17 + sd) * 0.3; rimg(ctx, rayS('#ffffff'), x + ux * r * 1.7, y + uy * r * 1.7, fa + 2.2, r * 0.9, 1.2, 0.5, 0.5); rimg(ctx, rayS('#ffffff'), x + ux * r * 1.7, y + uy * r * 1.7, fa - 0.6, r * 0.9, 1.2, 0.5, 0.5); break; }
      case 'bolt': { // cầu sét: plasma nhỏ, vài tia phân nhánh mảnh nhảy ra, một tia kéo sau
        glow(ctx, P[2], x, y, r * 2.4, 0.35); glow(ctx, P[1], x, y, r * 0.9, 0.7); const rr = srandF(((T * 24) | 0) * 7 + sd * 100);
        for (let i = 0; i < 3; i++) { const a = rr() * TAU, L = r * (1.3 + rr() * 1.2); boltDraw(ctx, rr, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, Math.max(0.8, r * 0.07), P[2], 0.9, 3); }
        { const a = ba + (rr() - 0.5) * 0.6, L = r * (3 + rr() * 2.5); boltDraw(ctx, rr, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, Math.max(0.8, r * 0.08), P[2], 0.8, 4); }
        glow(ctx, '#ffffff', x, y, r * 0.45, 0.9); break; }
      case 'wind': { // khối khí nén: các lớp hơi mờ xoáy + vệt gió mảnh, gần như trong suốt
        ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { const a = T * (9 - i) + i * 1.7 + sd, R2 = r * (1.1 + i * 0.25); ctx.globalAlpha = 0.24 - i * 0.03; rimg(ctx, puffS('#e8f4ee', i), x + bx * r * i * 0.35, y + by * r * i * 0.35, a, R2 * 2, R2 * 1.6, 0.5, 0.5); }
        ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const o = (i - 1.5) * r * 0.45, L = r * (3 + (i % 2) * 1.4); ctx.globalAlpha = 0.4; rimg(ctx, rayS(P[1]), x - uy * o, y + ux * o, Math.atan2(uy, ux), L, r * 0.22, 1, 0.5); }
        ctx.globalAlpha = 1; glow(ctx, '#ffffff', x, y, r * 0.5, 0.35); break; }
      case 'earth': { // tảng đá bị ném: khối có góc cạnh quay chậm, khe nứt hắt ánh hổ phách, mảnh vụn bay theo, vệt bụi dài phía sau
        ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.4 - i * 0.1; rimg(ctx, puffS('#a8906a', (i + (sd * 3 | 0)) & 3), x + bx * r * (1.4 + i * 1.2), y + by * r * (1.4 + i * 1.2) - i * r * 0.2, T * 0.6 + sd + i, r * (2.2 + i * 0.7), r * (1.8 + i * 0.5), 0.5, 0.5); } ctx.globalAlpha = 1;
        const v = (sd * 3 | 0) % 3; for (let i = 0; i < 3; i++) { const o = r * (1.5 + i * 0.9 + ((T * 3 + i * 0.37) % 1) * 0.6), w2 = (i - 1) * r * 0.5; rimg(ctx, rockS((v + i + 1) % 3, '#8a7458'), x + bx * o - by * w2, y + by * o + bx * w2, T * (5 + i) + i, r * (0.55 - i * 0.1), r * (0.55 - i * 0.1), 0.5, 0.5); }
        rimg(ctx, rockS(v, P[2]), x, y, T * 2.4 + sd, r * 2.5, r * 2.5, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x - r * 0.5, y - r * 0.6, r * 0.9, 0.16); break; }
      case 'water': { // khối nước: thân trong suốt cuộn xoáy bên trong, mép khúc xạ sáng, bụi nước & giọt văng kéo sau
        glow(ctx, P[2], x, y, r * 2, 0.22); ctx.globalAlpha = 0.45; rimg(ctx, rayS(P[1]), x, y, Math.atan2(uy, ux), r * 4.2, r * 1.1, 1, 0.5); ctx.globalCompositeOperation = 'source-over'; const wb = Math.sin(T * 14 + sd) * 0.08;
                ctx.globalAlpha = 0.6; rimg(ctx, massS(P[2], P[3], 0), x, y, T * 2.2 + sd, r * 2.3 * (1 + wb), r * 2.2 * (1 - wb), 0.5, 0.5); ctx.globalAlpha = 0.4; rimg(ctx, massS(P[1], P[2], 1), x, y, -T * 3.1 + sd, r * 1.8 * (1 - wb), r * 1.8 * (1 + wb), 0.5, 0.5);
        this.liquid(ctx, x, y, r, T, ux, uy, sd, P[1], '#ffffff'); break; }
      case 'dark': { // hắc khí: lõi đen, khói tím sẫm cuộn, viền loé tím mảnh
        glow(ctx, P[2], x, y, r * 2.4, 0.3); ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 5; i++) { const f = Math.sin(T * 7 + i * 1.7 + sd), a = ba + (i - 2) * 0.5, d0 = r * (0.6 + i * 0.35 + f * 0.15); ctx.globalAlpha = 0.6 - i * 0.07; rimg(ctx, puffS(P[3], i), x + Math.cos(a) * d0, y + Math.sin(a) * d0, T * 2 + i, r * (2 + i * 0.3), r * (2 + i * 0.3), 0.5, 0.5); }
        ctx.globalAlpha = 0.95; ctx.drawImage(bloomS('#06020c'), x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18; ctx.drawImage(ringS(P[1]), x - r * 1.05, y - r * 1.05, r * 2.1, r * 2.1); ctx.globalAlpha = 0.55; for (let i = 0; i < 3; i++) { const a = T * (5 + i * 2) * (i % 2 ? -1 : 1) + i * 2.1 + sd; rimg(ctx, rayS(P[1]), x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, a + Math.PI / 2, r * 1.1, 1.2, 1, 0.5); } ctx.globalAlpha = 1; break; }
      case 'light': { glow(ctx, P[2], x, y, r * 2.8, 0.38); ctx.globalAlpha = 0.45; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + T * 0.6 + sd; rimg(ctx, rayS(P[1]), x, y, a, r * (i % 2 ? 1.8 : 2.6), r * 0.3, 0, 0.5); }
        ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 1.1, 0.65); glow(ctx, '#ffffff', x, y, r * 0.5, 0.8); break; }
      case 'venom': { // độc: khối nhầy xanh sẫm sủi bọt, hơi độc toả sau
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.4; rimg(ctx, puffS(P[2], (sd * 3 | 0) & 3), x + bx * r * 1.6, y + by * r * 1.6, T + sd, r * 2.8, r * 2.4, 0.5, 0.5);
        ctx.globalAlpha = 0.9; rimg(ctx, massS(P[2], P[3], 0), x, y, T * 1.6 + sd, r * 2.2, r * 2.05, 0.5, 0.5); ctx.globalAlpha = 0.5; rimg(ctx, massS(P[1], P[3], 1), x, y, -T * 2.4, r * 1.7, r * 1.8, 0.5, 0.5);
        for (let i = 0; i < 4; i++) { const ph = (T * 1.8 + i * 0.25 + sd) % 1, a = i * 1.7 + sd * 3, R2 = r * (0.2 + ph * 0.35); ctx.globalAlpha = 1 - ph; ctx.drawImage(bubS(P[1]), x + Math.cos(a) * r * 0.8 - R2, y + Math.sin(a) * r * 0.8 - R2 - ph * r * 0.6, R2 * 2, R2 * 2); }
        ctx.globalAlpha = 1; this.liquid(ctx, x, y, r * 0.9, T, ux, uy, sd, P[1], P[0]); break; }
      case 'blood': { // huyết: giọt máu sẫm đặc, đuôi nhỏ giọt
        glow(ctx, P[2], x, y, r * 2.2, 0.28); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.85; rimg(ctx, rayS(P[3]), x, y, Math.atan2(uy, ux), r * 4.5, r * 1.3, 1, 0.5);
        ctx.globalAlpha = 0.95; rimg(ctx, massS(P[2], P[3], 0), x, y, T * 2 + sd, r * 2.3, r * 2.1, 0.5, 0.5); ctx.globalAlpha = 0.4; rimg(ctx, massS(P[1], P[3], 1), x, y, -T * 2.8, r * 1.8, r * 1.7, 0.5, 0.5); ctx.globalAlpha = 1; this.liquid(ctx, x, y, r, T, ux, uy, sd, P[2], P[0]); break; }
      default: { // khí công: lõi sáng ấm vừa phải + đuôi hồn lửa mờ
        glow(ctx, P[2], x, y, r * 2.4, 0.38); for (let i = 0; i < 3; i++) { const f = Math.sin(T * 12 + i * 2 + sd), a = ba + f * 0.25 + (i - 1) * 0.2; ctx.globalAlpha = 0.5; rimg(ctx, flameS(P[1], P[2]), x, y, a + Math.PI / 2, r * 1.2, r * (3 - i * 0.5), 0.5, 50 / 64); }
        ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 1.1, 0.6); glow(ctx, '#ffffff', x, y, r * 0.5, 0.75); }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  },
  // chất lỏng: vệt xoáy sáng bên trong (vân chảy), viền khúc xạ mảnh, đốm loé, giọt văng kéo theo sau (thủ tục, không tạo hạt)
  liquid(ctx, x, y, r, T, ux, uy, sd, c, hl) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; for (let i = 0; i < 2; i++) { const a = T * (7 + i * 3) + i * 3.1 + sd; rimg(ctx, rayS(c), x + Math.cos(a) * r * (0.35 + i * 0.18), y + Math.sin(a) * r * (0.35 + i * 0.18), a + Math.PI / 2, r * (0.9 + i * 0.25), Math.max(1, r * 0.08), 1, 0.5); }
    ctx.globalAlpha = 0.75; rimg(ctx, rayS(hl), x - r * 0.3, y - r * 0.6, -0.55, r * 0.75, Math.max(1, r * 0.11), 0.5, 0.5); glow(ctx, hl, x - r * 0.38, y - r * 0.5, r * 0.32, 0.55);
    ctx.globalCompositeOperation = 'source-over'; const S = hl === '#ffffff' ? dropS() : rayS(c); for (let i = 0; i < 3; i++) { const ph = (T * 3.2 + i * 0.333 + sd) % 1, o = r * (1 + ph * 3), w = ((i * 37) % 10 / 10 - 0.5) * r * (1.2 + ph * 1.6); ctx.globalAlpha = (1 - ph) * 0.85; rimg(ctx, S, x - ux * o - uy * w, y - uy * o + ux * w + ph * ph * r * 1.5, Math.atan2(uy, ux), r * 0.7, r * 0.22, 0.5, 0.5); }
    ctx.globalAlpha = 1; },
  // đầu đạn rơi (mưa chiêu): hình kéo dài theo hướng rơi
  elFall(ctx, x, y, r, I, T, ux, uy, sd) {
    const P = I.P, a = Math.atan2(uy, ux); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.35; rimg(ctx, rayS(P[2]), x, y, a, r * 9, r * 1.2, 1, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; rimg(ctx, rayS(P[1]), x, y, a, r * 7, r * 0.7, 1, 0.5); ctx.globalAlpha = 1;
    switch (I.el) {
      case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, x - ux * r * 2.4, y - uy * r * 2.4, a, r * 3.2, 1); break;
      case 'earth': ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS((sd * 3 | 0) % 3, P[2]), x, y, T * 9 + sd, r * 2.2, r * 2.2, 0.5, 0.5); break;
      case 'bolt': { const rr = srandF(((T * 24) | 0) + sd * 99); boltDraw(ctx, rr, x - ux * r * 9, y - uy * r * 9, x, y, Math.max(0.9, r * 0.1), P[2], 1, 5); glow(ctx, P[1], x, y, r * 1.4, 0.6); break; }
      case 'water': case 'wind': this.elOrb(ctx, x, y, r * 0.8, I, T, ux, uy, sd); break;
      case 'dark': case 'blood': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.9; rimg(ctx, rayS(I.el === 'dark' ? P[3] : P[2]), x, y, a, r * 6, r * 1.1, 1, 0.5); ctx.globalAlpha = 1; this.elOrb(ctx, x, y, r * 0.7, I, T, ux, uy, sd); break;
      case 'light': ctx.globalAlpha = 0.6; rimg(ctx, rayS(P[1]), x, y, a, r * 5, r * 0.5, 1, 0.5); ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 1.8, 0.55); break;
      default: this.elOrb(ctx, x, y, r, I, T, ux, uy, sd);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  },
  // ---------- vẽ đạn của chiêu (trả về true nếu đã vẽ) ----------
  skProj(ctx, p, WX, WY, z, T) {
    const I = skInfo(p.sk); if (!I) return false; const q2 = this.projXY(p), k = p.k, A = I.anime, x = WX(q2 ? q2[0] : p.x), y = WY(q2 ? q2[1] : p.y), sd = p._sd || (p._sd = Math.random() * 10), K = I.K, P = I.P;
    const sp = Math.hypot(p.vx || 0, p.vy || 0), ux = sp > 1 ? p.vx / sp : (p.face || 1), uy = sp > 1 ? p.vy / sp : 0;
    switch (k) {
      case 'kiball': {
        if (A === 'sakura') { this.petals(ctx, x, y, z, T, sd); break; }
        const r = (p.r || 10) * z;
        if (p.fall) { this.elFall(ctx, x, y, r * 1.05 * K, I, T, ux, uy, sd); break; }
        if (A === 'quincy' || I.form === 'tien') { this.arrow(ctx, x, y, r, I, T, ux, uy, sd, z); break; }
        if (I.form === 'lien') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; rimg(ctx, rayS(P[1]), x, y, Math.atan2(uy, ux), r * 6, r * 1.4, 1, 0.5); ctx.globalAlpha = 1; this.elOrb(ctx, x, y, r * 0.85, I, T, ux, uy, sd); break; }
        if (p.boom) { // khối nổ: lõi bất ổn + hai vành quỹ đạo
          const pr = 1 + Math.sin(T * 22 + sd) * 0.12; this.elOrb(ctx, x, y, r * pr * 1.3 * K, I, T, ux, uy, sd); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x, y, r * 2.2 * K * pr, 0.25 + Math.sin(T * 30 + sd) * 0.1);
          ctx.globalCompositeOperation = 'source-over'; if (A === 'spiritgun') this.shockRings(ctx, x, y, r, ux, T, P); break; }
        this.elOrb(ctx, x, y, r * (I.form === 'cau' ? 1.6 : 1.25) * K, I, T, ux, uy, sd); if (A === 'spiritgun') this.shockRings(ctx, x, y, r, ux, T, P); break; }
      case 'disc': this.skDisc(ctx, x, y, p.r * z * K * 1.45, I, T, sd, z, ux); break;
      case 'crescent': case 'antislash': if (A === 'dismantle') { this.cleave(ctx, p, x, y, z, I); break; } this.skCrescent(ctx, p, x, y, z, I, T, sd); break;
      case 'tornado': case 'twister': this.skTornado(ctx, p, x, y, z, I, T, sd); break;
      case 'beam': case 'omega': this.skBeam(ctx, p, x, y, z, I, T); break;
      case 'orb': case 'raikiri': case 'kick': this.skDash(ctx, p, x, y, z, I, T, sd); break;
      case 'spirit': case 'meteor': if (!p.tint && k === 'meteor') { const r = p.r * z, a = Math.atan2(uy, ux), FP = PAL.fire; ctx.globalCompositeOperation = 'lighter';
          for (let i = 6; i >= 1; i--) glow(ctx, i > 3 ? FP[2] : FP[1], x - ux * r * i * 0.9, y - uy * r * i * 0.9, r * (2.4 - i * 0.22), 0.34 - i * 0.03);
          ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 7; i++) { const f = Math.sin(T * 24 + i * 1.7), aa = a + Math.PI + (i - 3) * 0.22, L = r * (3.2 + f * 0.5 - Math.abs(i - 3) * 0.4); ctx.globalAlpha = 0.9; rimg(ctx, flameS(FP[1], i % 2 ? FP[2] : '#d8401a'), x + Math.cos(aa) * r * 0.4, y + Math.sin(aa) * r * 0.4, aa + Math.PI / 2, L * 0.5, L, 0.5, 50 / 64); }
          ctx.globalAlpha = 1; rimg(ctx, rockS(2, '#4a3030'), x, y, T * 3, r * 2.3, r * 2.3, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#e0803a', x + ux * r * 0.45, y + uy * r * 0.45, r * 0.9, 0.55); glow(ctx, FP[1], x + ux * r * 0.75, y + uy * r * 0.75, r * 1.3, 0.5);
          if (Math.random() < this._dt * 40) this.sp('fire', p.x + (Math.random() - 0.5) * p.r, p.y - Math.random() * p.r, -(p.vx || 0) * 0.15, -(p.vy || 0) * 0.15, 0.4, 'F', p.r * 0.9, 0); break; }
        { const r = p.r * z; ctx.globalCompositeOperation = 'lighter';
        for (let i = 6; i >= 1; i--) glow(ctx, P[i > 3 ? 2 : 1], x - ux * r * i * 0.9, y - uy * r * i * 0.9, r * (2.3 - i * 0.22), 0.3 - i * 0.03);
        glow(ctx, P[2], x, y, r * 3.4, 0.45); this.elOrb(ctx, x, y, r * 1.05, I, T, ux, uy, sd);
        
        if (Math.random() < this._dt * 40) this.elSpark(p.x - ux * p.r, p.y - uy * p.r, I, -ux * 120, -uy * 120, p.r * 0.5); break; }
      case 'dragon': case 'water': this.skDragon(ctx, p, WX, WY, z, I, T); break;
      case 'fireball': if (A === 'fuga') { this.arrow(ctx, x, y, p.r * z * 0.8, I, T, ux, uy, sd, z, 1); break; } return false;
      case 'well': this.skWell(ctx, p, x, y, z, I, T); break;
      case 'fist': case 'gatling': { if (!A && !I.max) return false; const d = p.face || 1, L = (k === 'fist' ? p.len : p.len * 0.8) * z, w = (p.w || 80) * z; ctx.globalCompositeOperation = 'lighter';
        if (k === 'gatling') { glow(ctx, P[2], x + d * L * 0.5, y, L * 0.6, 0.45); return false; }
        // áp lực gió phía trước nắm đấm: hình nón, vòng xung kích, đường gió
        const tx = x + d * L; ctx.globalAlpha = 0.3; rimg(ctx, beamS(P[1]), x, y, d > 0 ? 0 : Math.PI, L + w * 0.6, w * 1.2, 0, 0.5); ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) { const ph = (T * 5 + i / 3) % 1, rw = w * (0.5 + ph * 0.9); ctx.globalAlpha = 0.45 * (1 - ph); ctx.drawImage(ringS(P[1]), tx + d * ph * w * 1.4 - rw * 0.3, y - rw, rw * 0.6, rw * 2); } ctx.globalAlpha = 1;
        ctx.globalAlpha = 0.35; for (let i = 0; i < 6; i++) { const oy = (i - 2.5) * w * 0.22, px = x + d * ((T * 2400 * z + i * 97 * z) % Math.max(1, L + w)); rimg(ctx, rayS('#fff4e8'), px, y + oy, d > 0 ? 0 : Math.PI, 70 * z, 3 * z, 1, 0.5); } ctx.globalAlpha = 1;
        if (A === 'smash' || I.el === 'ki') { const rr = srandF(((T * 24) | 0) + 3); for (let i = 0; i < 2; i++) boltDraw(ctx, rr, x + d * L * rr(), y + (rr() - 0.5) * w, x + d * L * rr(), y + (rr() - 0.5) * w, 0.9, P[2], 0.8, 3); }
        if (Math.random() < this._dt * 30) this.sp('dust', p.x + d * p.len * Math.random(), -4, d * 300, -40, 0.6, this.dustC(), 14, 0); return false; }
      default: return false;
    }
    if (I.max && k !== 'dragon' && k !== 'beam' && k !== 'omega' && !p.fall && A !== 'quincy' && A !== 'dismantle') { // Cực Hạn: không vòng hình học – sức nặng thể hiện bằng sóng khí méo phía trước + quầng sâu hơn
      const R = Math.max(26 * z, (p.r || 20) * z * 2.2); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x - ux * R * 0.4, y - uy * R * 0.4, R * 1.8, 0.22); const ph = (T * 3 + sd) % 1; ctx.globalAlpha = 0.4 * (1 - ph); ctx.drawImage(ringS(P[1]), x + ux * R * 0.3 - R * (0.6 + ph * 0.6), y - R * (0.6 + ph * 0.6), R * (1.2 + ph * 1.2), R * (1.2 + ph * 1.2)); ctx.globalAlpha = 1; }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (this.quality && !p.anchor && k !== 'dragon') this.trailEl(p, A === 'sakura' ? null : I.el, P[1]);
    if (k !== 'beam' && k !== 'omega' && (p.r || 16) >= 12) this.skLight(p.x, p.y, Math.max(36, (p.r || 16) * 3) * K, P[2], I.el === 'dark' ? 0.22 : 0.55);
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
    glow(ctx, P[2], x - ux * L * 0.3, y - uy * L * 0.3, L * 0.45, 0.25); ctx.globalAlpha = 0.6; rimg(ctx, rayS(P[1]), x, y, a, L * 1.6, r * 1.3, 1, 0.5); ctx.globalAlpha = 1;
    if (fire) { for (let i = 0; i < 4; i++) tongue(ctx, P, x - ux * L * (0.15 + i * 0.18), y - uy * L * (0.15 + i * 0.18), a + Math.PI + (i % 2 ? 0.35 : -0.35) + Math.sin(T * 30 + i) * 0.1, r * (3 - i * 0.4), 0.8); }
    ctx.globalAlpha = 0.8; rimg(ctx, rayS(P[0]), x, y, a, L * 0.8, Math.max(2, r * 0.45), 1, 0.5); ctx.globalAlpha = 1;
    if (I.el === 'ice') { ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, x + ux * r, y + uy * r, a, r * 3, 1); }
    else if (I.el === 'bolt') { const rr = srandF(((T * 30) | 0) + sd * 50); ctx.beginPath(); jag(ctx, rr, x, y, x - ux * L, y - uy * L, 6, r * 1.4); ctx.strokeStyle = ra(P[1], 0.8); ctx.lineWidth = 1.2; ctx.stroke(); }
    else if (I.el === 'earth') { ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS(1, P[2]), x, y, a, r * 2.4, r * 1.6, 0.4, 0.5); }
    glow(ctx, '#ffffff', x, y, r * 1.1, 0.6); ctx.globalCompositeOperation = 'source-over'; },
  petals(ctx, x, y, z, T, sd) { const S = petalS(); for (let i = 0; i < 5; i++) { const a = T * 4 + i * 1.3 + sd, ox = Math.sin(a) * 18 * z + (i - 2) * 6 * z, oy = -i * 12 * z + Math.cos(a * 1.3) * 6 * z, s = (0.8 + (i % 3) * 0.25) * z;
    ctx.globalAlpha = 0.95; rimg(ctx, S, x + ox, y + oy, a * 1.7, 20 * s, 12 * s * Math.abs(Math.cos(a * 2)) + 2 * z, 0.5, 0.5); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffc0d8', x, y - 20 * z, 30 * z, 0.35); ctx.globalCompositeOperation = 'source-over'; },
  shockRings(ctx, x, y, r, ux, T, P) { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const ph = (T * 4 + i / 3) % 1; const rw = r * (1 + ph * 0.8); ctx.globalAlpha = 0.45 * (1 - ph); ctx.drawImage(ringS(P[1]), x - ux * r * (1 + ph * 4) - rw * 0.5, y - rw, rw, rw * 2); ctx.globalAlpha = 1; } ctx.globalCompositeOperation = 'source-over'; },
  // nhát chém vô hình (Giải Trảm): đường cắt mảnh sắc, gần như không có thân sáng
  cleave(ctx, p, x, y, z, I) { const h = (p.h || 120) * z, d = Math.sign(p.vx) || 1, a = (p._sd % 1 - 0.5) * 1.2; ctx.translate(x, y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ra(I.P[1], 0.18); ctx.lineWidth = 5 * z; ctx.beginPath(); ctx.moveTo(-d * 40 * z, -h / 2); ctx.lineTo(d * 10 * z, h / 2); ctx.stroke(); ctx.strokeStyle = ra('#f4f0ea', 0.7); ctx.lineWidth = 1; ctx.stroke();
    ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-d * 60 * z, -h * 0.3); ctx.lineTo(-d * 20 * z, h * 0.4); ctx.stroke(); ctx.rotate(-a); ctx.translate(-x, -y); },
  skDisc(ctx, x, y, r, I, T, sd, z, ux) { const P = I.P, el = I.el, rot = T * 18 + sd, dd = ux < 0 ? -1 : 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y, r * 2, 0.28);
    // vệt khí bị lưỡi xoay xé phía sau + mặt phẳng lưỡi mờ (đĩa đang quay nhoè) – không chỉ là vòng elip mảnh
    ctx.globalAlpha = 0.38; rimg(ctx, rayS(P[1]), x - dd * r * 0.3, y, dd > 0 ? 0 : Math.PI, r * 4.2, r * 0.62, 1, 0.5); ctx.globalAlpha = 0.6; rimg(ctx, rayS(P[0]), x, y, dd > 0 ? 0 : Math.PI, r * 2.4, r * 0.16, 1, 0.5); ctx.globalAlpha = 1;
    ctx.translate(x, y); ctx.rotate(-0.18 * dd); ctx.scale(1, 0.42); ctx.globalAlpha = 0.32; ctx.drawImage(bloomS(P[2]), -r * 1.15, -r * 1.15, r * 2.3, r * 2.3); ctx.globalAlpha = 0.22; ctx.drawImage(ringS(P[0]), -r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
    // vành quay nhoè chuyển động: hai lưỡi đối xứng, mỗi lưỡi là dải cung mờ dần về phía sau
    ctx.globalAlpha = 0.35; ctx.drawImage(ringS(P[1]), -r * 1.15, -r * 1.15, r * 2.3, r * 2.3); ctx.lineCap = 'round';
    for (let bl = 0; bl < 2; bl++) for (let k = 0; k < 6; k++) { const a0 = rot + bl * Math.PI - k * 0.22; ctx.globalAlpha = 0.55 * (1 - k / 6); ctx.strokeStyle = k < 2 ? P[0] : P[1]; ctx.lineWidth = Math.max(1, (k < 2 ? 2.2 : 3.4) * z); ctx.beginPath(); ctx.arc(0, 0, r, a0 - 0.24, a0); ctx.stroke(); }
    ctx.globalAlpha = 1; const n = 6; if (el === 'earth' || el === 'ice' || el === 'blood' || el === 'dark') ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, cx = Math.cos(a) * r, cy = Math.sin(a) * r;
      if (el === 'fire') tongue(ctx, P, cx, cy, a + Math.PI * 0.75, r * 0.8, 0.8);
      else if (el === 'ice' || el === 'blood') cryst(ctx, I, cx, cy, a + 0.5, r * 0.7, 1);
      else if (el === 'earth') rimg(ctx, rockS(i % 3, P[2]), cx, cy, a, r * 0.55, r * 0.55, 0.5, 0.5);
      else if (el === 'dark') { ctx.globalAlpha = 0.6; ctx.drawImage(puffS(P[3], i & 3), cx - r * 0.45, cy - r * 0.45, r * 0.9, r * 0.9); ctx.globalAlpha = 1; } }
    ctx.globalCompositeOperation = 'lighter'; ctx.scale(1, 1 / 0.42); ctx.rotate(0.18 * dd); ctx.translate(-x, -y);
    if (el === 'bolt') { const rr = srandF(((T * 24) | 0) + sd); for (let i = 0; i < 2; i++) { const a = rr() * TAU; boltDraw(ctx, rr, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.42, x + Math.cos(a + 1.6) * r, y + Math.sin(a + 1.6) * r * 0.42, 0.9, P[2], 0.9, 3); } }
    glow(ctx, '#ffffff', x, y, r * 0.35, 0.5); },
  skCrescent(ctx, p, x, y, z, I, T, sd) { const P = I.P, d = Math.sign(p.vx) || 1, h = (p.h || 120) * z * (I.max ? 1.08 : 1), anti = p.k === 'antislash', el = I.el, heavy = anti || el === 'earth' || el === 'dark' || el === 'blood'; ctx.translate(x, y); ctx.scale(d, 1);
    const cM = anti ? '#5a1420' : P[2], cL = anti ? '#b8404e' : P[1], cC = anti ? '#e8c4c0' : P[0];
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, cM, h * 0.1, 0, h * 0.6, el === 'wind' ? 0.08 : 0.3);
    // sóng khí kéo sau lưỡi
    ctx.globalAlpha = el === 'wind' ? 0.14 : 0.32; rimg(ctx, rayS(cL), 0, -h * 0.22, 0, h * 1.1, h * 0.1, 1, 0.5); rimg(ctx, rayS(cL), 0, h * 0.22, 0, h * 1.1, h * 0.1, 1, 0.5); ctx.globalAlpha = 1;
    // lưỡi trăng: nhiều lượt nét theo đường cong, dày ở giữa, mờ dần ra mép (không mảng phẳng)
    const N = 14, bx = (t) => 2 * (1 - t) * t * h * 0.5 - h * 0.1 * ((1 - t) * (1 - t) + t * t), byy = (t) => -h / 2 + h * t;
    if (heavy) ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
    const pass = (col, wk, al, off) => { ctx.strokeStyle = col; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, m = Math.sin((t0 + t1) / 2 * Math.PI); ctx.globalAlpha = al * (0.25 + 0.75 * m); ctx.lineWidth = Math.max(0.8, h * wk * m); ctx.beginPath(); ctx.moveTo(bx(t0) - off * m, byy(t0)); ctx.lineTo(bx(t1) - off * m, byy(t1)); ctx.stroke(); } };
    if (el === 'wind') { ctx.globalCompositeOperation = 'source-over'; pass('#8a968e', 0.13, 0.2, h * 0.05); pass('#dfe8e2', 0.05, 0.32, h * 0.02); pass('#f4f8f4', 0.014, 0.7, 0); ctx.globalCompositeOperation = 'lighter'; }
    else { pass(heavy ? (anti ? '#1a0810' : P[3]) : cM, 0.16, heavy ? 0.85 : 0.28, h * 0.05); if (heavy) ctx.globalCompositeOperation = 'lighter';
    const wa = el === 'light' ? 0.5 : 1; pass(cL, 0.07, 0.45 * wa, h * 0.02); pass(cC, 0.022, 0.9 * (wa < 1 ? 0.7 : 1), 0); }
    // chất liệu dọc mép ngoài
    for (let i = 1; i < 6; i++) { const t = i / 6, mx = bx(t), my = byy(t), out = Math.atan2(my * 0.6, h * 0.5);
      switch (el) {
        case 'fire': tongue(ctx, P, mx - h * 0.05, my, Math.PI + out * 0.5 - 0.3 * Math.sign(my) + Math.sin(T * 25 + i) * 0.15, h * 0.3, 0.75); break;
        case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, mx, my, out * 0.8, h * (0.16 + (i % 2) * 0.08), 1); ctx.globalCompositeOperation = 'lighter'; break;
        case 'earth': ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS(i % 3, P[2]), mx + h * 0.02, my, i, h * 0.12, h * 0.12, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; break;
        case 'dark': if (i % 2) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.5; ctx.drawImage(puffS(P[3], i & 3), mx - h * 0.35, my - h * 0.12, h * 0.26, h * 0.24); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; } break;
        case 'venom': ctx.globalAlpha = 0.8; ctx.drawImage(bubS(P[1]), mx - h * 0.1 - Math.sin(T * 6 + i) * h * 0.05, my - h * 0.04, h * 0.08, h * 0.08); ctx.globalAlpha = 1; break;
        case 'wind': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.22; ctx.drawImage(puffS('#eef4ee', i & 3), mx - h * 0.3, my - h * 0.08, h * 0.26, h * 0.16); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; break;
        case 'water': if (Math.random() < this._dt * 10) this.sp('drop', p.x - d * h * 0.1 / z, p.y + (my / z), -d * 60, -120, 0.4, P[1], 2, 1200); break;
      } }
    if (el === 'bolt') { const rr = srandF(((T * 24) | 0) + sd * 9); boltDraw(ctx, rr, bx(0.05), byy(0.05), bx(0.5), byy(0.5), 0.9, P[2], 0.9, 4); boltDraw(ctx, rr, bx(0.5), byy(0.5), bx(0.95), byy(0.95), 0.9, P[2], 0.9, 4); }
    if (anti) { ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.45; ctx.drawImage(puffS('#100818', i), -h * (0.3 + i * 0.15), -h * 0.35 + i * h * 0.25, h * 0.3, h * 0.3); } ctx.globalAlpha = 1; }
    ctx.globalAlpha = 1; ctx.scale(d, 1); ctx.translate(-x, -y); },
  skTornado(ctx, p, x, y, z, I, T, sd) { const P = I.P, h = (p.h || 170) * z, w = (p.w || 70) * z, el = I.el;
    const col = el === 'fire' ? '#3a2e30' : el === 'ice' ? '#a8c0d0' : el === 'dark' ? P[3] : el === 'earth' ? hexOf(this.dustC()) : el === 'water' ? '#a8d4ee' : el === 'venom' ? '#5a8a4a' : el === 'blood' ? '#5a1a22' : '#a8aca0';
    this.funnel(ctx, x, y + h / 2, w, h, col, T + sd, el === 'wind' || el === 'ki' || el === 'light' ? 0.42 : 0.55, P);
    // vật bị cuốn theo: lửa, mảnh băng, đá, giọt nước, tia sét…
    for (let i = 0; i < 6; i++) { const u = ((T * 0.7 + i / 6 + sd) % 1), yy = y + h / 2 - u * h, ww = w * (0.22 + u * 0.78) / 2, a = T * 11 + i * 2.3, cx = x + Math.cos(a) * ww, cy = yy + Math.sin(a) * ww * 0.28, back = Math.sin(a) < 0, al = Math.sin(u * Math.PI) * (back ? 0.5 : 1);
      switch (el) {
        case 'fire': ctx.globalCompositeOperation = 'source-over'; tongue(ctx, P, cx, cy, -Math.PI / 2 - Math.cos(a) * 0.6, 30 * z, al * 0.9); break;
        case 'ice': ctx.globalCompositeOperation = 'source-over'; cryst(ctx, I, cx, cy, a * 2, 16 * z, al); break;
        case 'earth': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al; rimg(ctx, rockS(i % 3, P[2]), cx, cy, a * 3, 12 * z, 12 * z, 0.5, 0.5); ctx.globalAlpha = 1; break;
        case 'water': case 'venom': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al * 0.8; ctx.drawImage(bubS(P[1]), cx - 5 * z, cy - 5 * z, 10 * z, 10 * z); ctx.globalAlpha = 1; break;
        case 'bolt': if (i < 2) { ctx.globalCompositeOperation = 'lighter'; const rr = srandF(((T * 24) | 0) + i * 7); boltDraw(ctx, rr, cx, cy, x + (rr() - 0.5) * w, cy - 30 * z, 0.9, P[2], al, 3); } break;
        default: ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al * 0.6; rimg(ctx, rockS(i % 3, '#6a5a48'), cx, cy, a * 3, 5 * z, 5 * z, 0.5, 0.5); ctx.globalAlpha = 1;
      } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (Math.random() < this._dt * 14) this.sp('fdust', p.x + (Math.random() - 0.5) * (p.w || 70), -2, (Math.random() - 0.5) * 160, -10, 0.5, this.dustC(), 9, 0); },
  // phễu lốc có thể tích: các cụm hơi/bụi xếp theo đường xoắn, phía sau mờ, phía trước đậm; vài vệt gió mảnh quét ngang
  funnel(ctx, x, yb, w, h, col, T, al, P) { const n = this.quality ? 20 : 12; ctx.globalCompositeOperation = 'source-over';
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const u = i / (n - 1), yy = yb - u * h, ww = w * (0.22 + u * 0.78) / 2, a = T * (13 - u * 5) + i * 1.9, front = Math.sin(a) > 0; if ((pass === 1) !== front) continue;
      const cx = x + Math.cos(a) * ww * 0.5 + Math.sin(T * 3 + u * 4) * 6 * u, R2 = ww * (1.25 + u * 0.3); ctx.globalAlpha = Math.min(1, al * 1.4 * (front ? 1 : 0.6) * (0.6 + u * 0.4) * Math.min(1, (1 - u) * 5)); rimg(ctx, puffS(col, i & 3), cx, yy, a * 0.3, R2 * 2, R2 * 1.1, 0.5, 0.5); }
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const u = ((T * 1.3 + i * 0.2) % 1), yy = yb - u * h, ww = w * (0.22 + u * 0.78) / 2, a = T * 14 + i * 1.6; ctx.globalAlpha = 0.25 * Math.sin(u * Math.PI); rimg(ctx, rayS(P ? P[1] : '#ffffff'), x + Math.cos(a) * ww * 0.6, yy, Math.sin(a) > 0 ? 0 : Math.PI, ww * 1.6, 2.4, 0.5, 0.5); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; },
  skBeam(ctx, p, x, y, z, I, T) { const P = I.P, A = I.anime, el = I.el, d = p.face || 1, fade = Math.min(1, p.life * 5), L = p.len * z, omega = p.k === 'omega', w = (p.w > 56 ? 56 + (p.w - 56) * 0.4 : p.w) * z * (0.9 + Math.sin(T * 37) * 0.05) * (I.max ? 1.08 : 1);
    if (A === 'spear13') { // lưỡi thép vươn dài: thép mảnh có sống sáng/mép tối, ánh loé chạy dọc lưỡi, khí bị xẻ mờ quanh mũi (không viền đen dày)
      ctx.translate(x, y); ctx.scale(d, 1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 * fade; ctx.drawImage(beamS('#c8d8ff'), 0, -w * 0.9, L, w * 1.8); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade; const t2 = 2.6 * z;
      ctx.fillStyle = '#aab2be'; ctx.beginPath(); ctx.moveTo(0, -t2); ctx.lineTo(L - 18 * z, -t2); ctx.lineTo(L, 0); ctx.lineTo(L - 18 * z, t2); ctx.lineTo(0, t2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef2f8'; ctx.fillRect(0, -t2, L - 18 * z, t2 * 0.7); ctx.fillStyle = 'rgba(30,34,44,0.6)'; ctx.fillRect(0, t2 * 0.45, L - 18 * z, t2 * 0.55);
      ctx.globalCompositeOperation = 'lighter'; const gx = ((T * 1.6) % 1) * L; ctx.globalAlpha = 0.8 * fade; rimg(ctx, rayS('#ffffff'), gx, -t2 * 0.4, 0, 90 * z, 3 * z, 1, 0.5); glow(ctx, '#e8f0ff', L - 4 * z, 0, 16 * z, 0.6 * fade); ctx.globalAlpha = 1; ctx.scale(d, 1); ctx.translate(-x, -y); return; }
    const c1 = A === 'cero' ? '#c8203a' : P[2], c2 = A === 'cero' ? '#ff8a9a' : P[1], dark = (el === 'dark' && A !== 'purple') || A === 'cero', q = this.quality, hq = q && !this.pad, bm = dark ? 0 : Math.max(0, Math.min(1, ((this.bright || 0) - 0.2) / 0.6)); // điện thoại: bỏ các lớp phụ (vỏ rối thứ hai, quầng ngoài, gợn khí nóng) để giữ tốc độ khung
    // điểm chạm: người đầu tiên của phe kia nằm trên đường chưởng → bắn toé ở đó, phần xuyên qua sau lưng nhạt đi
    let hitL = -1; { const B = this._b; if (B) for (const f of B.f) { if (f.dead || f.team === p.team) continue; const dx = (f.x - p.x) * d; if (dx > 0 && dx < p.len + 20 && Math.abs(f.y - 85 * f.sc - p.y) < 90 + p.w * 0.5) { const l = Math.max(0, dx - 16 * f.sc) * z; if (hitL < 0 || l < hitL) hitL = l; } } }
    // ánh chưởng đổ xuống đất (màu luồng hắt lên mặt sân) – trước khi lật trục
    { const gyR = (this._gl || y + 90 * z) - y; if (this.quality && !this.pad && gyR > 0 && gyR < 260 * z) { ctx.globalCompositeOperation = 'lighter'; const k = Math.max(0, 1 - gyR / (260 * z)); const sp2 = Math.min(L, hitL >= 0 ? hitL + w * 1.5 : L), hw = w * (0.9 + (1 - k)); ctx.globalAlpha = 0.34 * k * fade; ctx.drawImage(bloomS(c1), x + d * sp2 * 0.5 - sp2 * 0.62, y + gyR - hw * 0.5, sp2 * 1.24, hw); ctx.globalAlpha = 1; } }
    ctx.translate(x, y); ctx.scale(d, 1);
    // nền sáng: cộng sáng thuần sẽ cháy trắng → lót một dải không khí sẫm màu theo hệ phía sau luồng (chiều sâu, lõi giữ được sắc màu)
    if (!dark && (this.bright || 0) > 0.15) { ctx.globalAlpha = Math.min(0.6, 0.9 * this.bright) * fade; ctx.drawImage(beamS(lerpC(hexOf(c1), '#0c0a12', 0.55)), 0, -w * 1.25, L, w * 2.5); }
    ctx.globalCompositeOperation = 'lighter';
    const tw = (h) => h * 4, til = (S, y0, h, sc, x0, x1, al) => { if (x1 <= x0 + 1 || al <= 0.01) return; const W = tw(h); let o = -(((sc % W) + W) % W); ctx.globalAlpha = Math.min(1, al);
        for (let px = o; px < x1; px += W) { const a0 = Math.max(px, x0), a1 = Math.min(px + W, x1); if (a1 <= a0) continue; const s0 = (a0 - px) / W * 256, s1 = (a1 - px) / W * 256; ctx.drawImage(S, s0, 0, Math.max(0.5, s1 - s0), S.height, a0, y0, a1 - a0, h); } };
    const cap = Math.min(L, w * 1.2), seg = (x0, x1, am) => { // các lớp thân luồng trong đoạn [x0, x1]
      const k = am * fade, tA = T * 620 * z, tB = T * 1500 * z;
      if (dark) { ctx.globalCompositeOperation = 'source-over'; til(beamTurbS(A === 'cero' ? '#2a0410' : P[3], 0), -w * 1.1, w * 2.2, tA * 0.7, x0, x1, 0.8 * k); ctx.globalCompositeOperation = 'lighter';
        til(beamTurbS(c1, 1), -w * 1.35, w * 2.7, tA, x0, x1, 0.5 * k); til(beamFilS(c2, 0), -w * 0.9, w * 1.8, tB, x0, x1, 0.75 * k); return; }
      if (bm > 0) { ctx.globalCompositeOperation = 'source-over'; til(beamTurbS(c1, 0), -w * 1.2, w * 2.4, tA, x0, x1, 0.85 * bm * k); ctx.globalCompositeOperation = 'lighter'; } // nền sáng: thân luồng vẽ chồng thường (giữ sắc màu), chỉ lõi cộng sáng
      const nb = 1 - bm * 0.6; til(beamTurbS(c1, 0), -w * 1.35, w * 2.7, tA, x0, x1, (hq ? 0.55 : 0.66) * k * nb); if (hq) til(beamTurbS(c1, 1), -w * 1.05, w * 2.1, -tA * 0.6 + 300, x0, x1, 0.35 * k * nb);
      til(beamFilS(c2, 0), -w * 0.7, w * 1.4, tB, x0, x1, 0.85 * k * (1 - bm * 0.35)); if (hq) til(beamFilS(P[0], 1), -w * 0.5, w * 1.0, tB * 1.3 + 90, x0, x1, 0.35 * k);
      ctx.globalAlpha = 0.4 * k; ctx.drawImage(beamS(P[0]), x0, -w * 0.2, x1 - x0, w * 0.4); ctx.globalAlpha = 0.5 * k; ctx.drawImage(beamS('#ffffff'), x0, -w * 0.07, x1 - x0, w * 0.14); };
    // quầng ngoài rộng mờ (có đầu thon) → các lớp thân; đoạn sau điểm chạm nhạt 45%
    if (hq) { ctx.globalAlpha = 0.16 * fade * (1 - bm * 0.7); ctx.drawImage(beamCapS(c1, 5.5), 0, -w * 1.7, cap, w * 3.4); if (L > cap) ctx.drawImage(beamS(c1), cap, -w * 1.7, L - cap, w * 3.4); }
    ctx.globalAlpha = 0.5 * fade; ctx.drawImage(beamCapS(dark ? (A === 'cero' ? '#3a0410' : P[3]) : c2, 9), 0, -w * 0.8, cap, w * 1.6);
    const xs = w * 0.1, xr = Math.min(L, w * 1.3), xh = hitL >= 0 && hitL < L ? Math.max(xr, hitL) : L; const ns = hq ? 4 : 2; for (let i = 0; i < ns; i++) seg(xs + (xr - xs) * i / ns, xs + (xr - xs) * (i + 1) / ns, (i + 0.5) / ns); seg(xr, xh, 1); if (xh < L) seg(xh, L, 0.45);
    // méo khí nóng: gợn sáng/tối rất nhạt trên & dưới luồng, trôi chậm (vẽ chồng thường)
    if (hq) { ctx.globalCompositeOperation = 'source-over'; const R = rippleS(), xe = hitL >= 0 ? Math.min(L, hitL + w) : L; const x0 = w * 0.6, x1 = Math.max(x0 + 1, xe), rp = Math.min(w * 2, (x1 - x0) * 0.3); for (let i = 0; i < 6; i++) { const a0 = i < 3 ? x0 + rp * i / 3 : x1 - rp * (6 - i) / 3, a1 = i < 3 ? x0 + rp * (i + 1) / 3 : x1 - rp * (5 - i) / 3, am = 0.12 * fade * (i < 3 ? (i + 0.5) / 3 : (5.5 - i) / 3); til(R, -w * 1.6, w * 0.6, T * 260 * z, a0, a1, am); til(R, w * 1.0, w * 0.6, T * 260 * z + 140, a0, a1, am); } til(R, -w * 1.6, w * 0.6, T * 260 * z, x0 + rp, x1 - rp, 0.12 * fade); til(R, w * 1.0, w * 0.6, T * 260 * z + 140, x0 + rp, x1 - rp, 0.12 * fade); ctx.globalCompositeOperation = 'lighter'; }
    // vành áp suất chạy dọc luồng (sóng khí bị đẩy đi)
    { const xe = hitL >= 0 ? hitL : L; for (let i = 0; i < 3; i++) { const ph = (T * 2.4 + i / 3) % 1, px = cap * 0.5 + ph * (xe - cap * 0.5), rw = w * (0.95 + ph * 0.3); ctx.globalAlpha = 0.26 * Math.sin(ph * Math.PI) * fade; ctx.drawImage(ringS(c2), px - rw * 0.14, -rw, rw * 0.28, rw * 2); } }
    ctx.globalAlpha = 1;
    const sp = 40 * z, n = Math.min(18, Math.ceil(L / sp)), sh = (T * 900 * z) % sp, mat = A === 'galick' || A === 'laxus' ? 'bolt' : el;
    if (A === 'purple') { for (let s2 = 0; s2 < 2; s2++) { ctx.globalAlpha = 0.5 * fade; for (let i = 0; i < n; i++) { const px = i * sp + sh, py = Math.sin(px / (50 * z) - T * 26 + s2 * Math.PI) * w * 0.6; if (px > L) break; ctx.drawImage(bloomS(s2 ? '#5a8aff' : '#ff4a4a'), px - w * 0.4, py - w * 0.4, w * 0.8, w * 0.8); } } ctx.globalAlpha = 1; }
    else for (let i = 0; i < n; i++) { const px = i * sp + sh, f = Math.sin(T * 30 + i * 1.3), sy = i % 2 ? -1 : 1; if (px > L) break; const tf = Math.min(1, px / (60 * z));
      switch (mat) {
        case 'fire': if (i % 2 && !q) break; tongue(ctx, P, px, sy * w * 0.22, Math.PI + sy * (0.32 + f * 0.12), w * (1.0 + f * 0.3) * tf, 0.5 * fade); break; // lưỡi lửa bám mép luồng, liếm ngược chiều chảy (cộng sáng để hoà vào thân)
        case 'ice': ctx.globalCompositeOperation = 'source-over'; { const s3 = (i * 37 % 10) / 10; cryst(ctx, I, px, sy * w * 0.28, (sy < 0 ? -Math.PI / 2 - 0.5 + s3 : Math.PI / 2 + 0.4 - s3 * 0.8), w * (0.5 + s3 * 0.5) * tf, fade); } ctx.globalCompositeOperation = 'lighter'; break;
        case 'bolt': break;
        case 'earth': ctx.globalCompositeOperation = 'source-over'; rimg(ctx, rockS(i % 3, P[2]), (i * sp + sh * 2) % Math.max(1, L), ((i * 53) % 9 - 4) / 4 * w * 0.45, T * 8 + i, w * 0.45, w * 0.45, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; break;
        case 'dark': case 'venom': case 'blood': case 'water': case 'wind': { if (i % 3 && !(mat === 'dark' && i % 3 === 1)) break; const hh = ((i * 7919) % 13) / 13, pp = ((px / Math.max(1, L)) * 1.3 + hh * 0.4) % 1; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (mat === 'dark' ? 0.34 : 0.17) * fade * Math.sin(Math.min(1, pp) * Math.PI); rimg(ctx, puffS(mat === 'dark' ? P[3] : mat === 'water' ? '#b8dcf0' : mat === 'wind' ? '#e8efe8' : P[2], i & 3), px, sy * w * (0.45 + hh * 0.5), T * 0.8 + i, w * (0.9 + hh * 0.6), w * (0.55 + hh * 0.3), 0.5, 0.5); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; break; } // khói/độc/máu: cuộn lẻ tẻ ở mép, không thành chuỗi hạt đều
        default: break;
      } }
    if (mat === 'bolt') { const rr = srandF(((T * 24) | 0) * 3 + 1); for (let i = 0; i < 2; i++) boltDraw(ctx, rr, 0, (rr() - 0.5) * w * 0.4, L, (rr() - 0.5) * w * 0.4, Math.max(1, 1.4 * z), c1, 0.9 * fade, 7); }
    // miệng chưởng: khối năng lượng nén ở tay (che chân luồng), tia toả ngắn chập chờn, vành áp suất bật ra
    ctx.globalCompositeOperation = 'lighter'; const fl = 0.85 + Math.sin(T * 47) * 0.1 + Math.sin(T * 83) * 0.05;
    glow(ctx, c1, w * 0.2, 0, w * 1.5 * fl, (dark ? 0.34 : 0.46) * fade); glow(ctx, c2, w * 0.1, 0, w * 1.1 * fl, 0.6 * fade); glow(ctx, '#ffffff', w * 0.12, 0, w * 0.55 * fl, 0.7 * fade);
    { const rr = srandF(((T * 20) | 0) + 7); ctx.globalAlpha = 0.55 * fade; for (let i = 0; i < 5; i++) { const a = (rr() - 0.5) * 2.4, l = w * (1 + rr() * 1.4); rimg(ctx, rayS(c2), w * 0.3, 0, a, l, Math.max(1.5, w * 0.07), 0, 0.5); } }
    { const ph = (T * 3.2) % 1, rw = w * (0.7 + ph * 1.1); ctx.globalAlpha = 0.45 * (1 - ph) * fade; ctx.drawImage(ringS(c2), w * 0.4 + ph * w * 0.8 - rw * 0.3, -rw, rw * 0.6, rw * 2); }
    // điểm chạm: nổ toé liên tục – quầng, lõi trắng, vệt bắn ngược & lệch ra hai bên, vành loang
    const hx0 = hitL >= 0 && hitL < L ? hitL : L;
    if (hx0 < L || hitL >= 0) { const rr = srandF(((T * 24) | 0) * 5 + 3), R = w * (omega ? 1.5 : 1.2) * fl;
      glow(ctx, c1, hx0, 0, R * 1.6, 0.5 * fade); glow(ctx, c2, hx0, 0, R * 1.1, 0.5 * fade); glow(ctx, '#ffffff', hx0, 0, R * 0.45, 0.55 * fade);
      ctx.globalAlpha = 0.7 * fade; for (let i = 0; i < 7; i++) { const sg = i % 2 ? 1 : -1, a = Math.PI + sg * (0.3 + rr() * 0.9), l = Math.min(R, 80 * z) * (0.45 + rr() * 0.75); rimg(ctx, rayS(i < 3 ? '#ffffff' : c2), hx0, (rr() - 0.5) * w * 0.4, a, l, Math.max(1.4, w * (0.05 + rr() * 0.05)), 0, 0.5); }
      for (let i = 0; i < 2; i++) { const ph = (T * 5 + i / 2) % 1, rw = R * (0.5 + ph * 1.2); ctx.globalAlpha = 0.4 * (1 - ph) * fade; ctx.drawImage(ringS(c2), hx0 - rw * 0.25, -rw, rw * 0.5, rw * 2); } }
    ctx.globalAlpha = 1;
    if (omega) { const R = w * (0.9 + Math.sin(T * 20) * 0.06); glow(ctx, c1, hx0, 0, R * 2, 0.45 * fade); ctx.globalAlpha = 0.5 * fade; ctx.drawImage(ringS(c2), hx0 - R * 0.8, -R * 0.8, R * 1.6, R * 1.6); ctx.globalAlpha = 1; }
    ctx.scale(d, 1); ctx.translate(-x, -y);
    // vật lý quanh luồng: tia/hạt ở điểm chạm, đất dưới luồng bị áp suất thổi bụi, sỏi vụn bật lên; vệt cháy sém kéo dài theo luồng
    const R0 = Math.random, ex = p.x + d * (hx0 / z), dt = this._dt;
    if (p.len > 40 && R0() < dt * (omega ? 50 : 30)) { this.elSpark(ex, p.y + (R0() - 0.5) * p.w, I, -d * (60 + R0() * 160), -80 - R0() * 120, p.w * 0.3); if (R0() < 0.6) this.sp('mote', ex, p.y + (R0() - 0.5) * p.w, -d * (80 + R0() * 260), (R0() - 0.5) * 360, 0.3, c2, 1.6, 600); }
    const gh = -p.y; if (gh < 200 && p.len > 60) { const k = 1 - gh / 200, dust = this.dustC();
      if (R0() < dt * (hq ? 40 : 16) * k) this.sp('fdust', p.x + d * R0() * Math.min(p.len, hx0 / z), -1, d * (120 + R0() * 260), -6 - R0() * 30, 0.5 + R0() * 0.3, dust, 6 + R0() * 8, 0);
      if (q && R0() < dt * 16 * k && hitL >= 0) { const pk = this.sp('rock', ex - d * R0() * 30, -2, -d * (40 + R0() * 120) + (R0() - 0.5) * 80, -160 - R0() * 260, 0.7, shade(this.map ? this.map.ground : '#5a4a4a', 0.25), 1.6 + R0() * 2.4, 1400); pk.vr = (R0() - 0.5) * 18; }
      if (R0() < dt * 10 * k) this.sp('fdust', p.x - d * 10, -1, -d * (60 + R0() * 120), -4 - R0() * 12, 0.45, dust, 6 + R0() * 5, 0);
      let S = p._scr; if (!S || S.life <= 0) { S = p._scr = { t: 'bscorch', x0: p.x, x1: p.x, life: 2.6, l0: 2.6, k, c: el === 'ice' ? '' : c1, sd: R0() < 0.5 ? 0 : 1 }; this.fx.push(S); }
      S.x0 = p.x; S.x1 = ex; S.k = Math.max(S.k, k); S.life = S.l0 = 2.6; S.hot = 1; }
    this.skLight(p.x + d * 20, p.y, 80 + p.w, c1, (dark ? 0.35 : 0.75) * fade); this.skLight(ex, p.y, 100 + p.w, c2, (dark ? 0.3 : 0.85) * fade); },
  skDash(ctx, p, x, y, z, I, T, sd) { const P = I.P, A = I.anime, d = Math.sign(p.vx || (p.owner && p.owner.face) || 1), r = p.r * z * (p.k === 'kick' ? 1.3 : 1), el = I.el; ctx.globalCompositeOperation = 'lighter';
    // vệt tốc độ phía sau
    ctx.globalAlpha = 0.7; for (let i = 0; i < 5; i++) { const o = (i - 2) * r * 0.42; rimg(ctx, rayS(P[1]), x - d * r * 0.3, y + o, d > 0 ? 0 : Math.PI, r * (3.5 + (i % 2) * 1.5), r * 0.3, 1, 0.5); } ctx.globalAlpha = 1;
    if (A === 'thunderbr' || p.k === 'raikiri') { const rr = srandF(((T * 24) | 0) + sd * 13); for (let i = 0; i < 3; i++) boltDraw(ctx, rr, x + d * r, y + (rr() - 0.5) * r, x - d * r * 7, y + (rr() - 0.5) * r * 2.5, 1.2, P[2], 0.9, 5); glow(ctx, P[1], x, y, r * 2.2, 0.45); glow(ctx, '#ffffff', x + d * r * 0.4, y, r * 0.7, 0.7); return; }
    if (A === 'waterbr') { glow(ctx, P[2], x, y, r * 2.2, 0.3); ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { const a = T * 12 + i * 1.05, R2 = r * (1 + (i % 3) * 0.3); ctx.globalAlpha = 0.5; rimg(ctx, puffS('#7ab4dc', i & 3), x + Math.cos(a) * r * 1.1 - d * i * r * 0.15, y + Math.sin(a) * r * 0.9, a, R2 * 1.6, R2 * 1.1, 0.5, 0.5); } ctx.globalAlpha = 0.8; for (let i = 0; i < 4; i++) { const a = T * 14 + i * 1.6, B = 4 * z; ctx.drawImage(bubS(P[1]), x + Math.cos(a) * r * 1.5 - B, y + Math.sin(a) * r * 1.15 - B, B * 2, B * 2); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
      if (Math.random() < this._dt * 40) this.sp('drop', p.x - d * 20, p.y + (Math.random() - 0.5) * 60, -d * 150, -200, 0.5, '#bfe8ff', 2.4, 1300); return; }
    if (A === 'rock') { glow(ctx, '#ffd34e', x + d * r * 0.4, y, r * 2.6, 0.9); glow(ctx, '#ffffff', x + d * r * 0.5, y, r, 1); for (let i = 0; i < 3; i++) { const ph = (T * 5 + i / 3) % 1, rw = r * (1.2 + ph * 1.2); ctx.globalAlpha = 0.5 * (1 - ph); ctx.drawImage(ringS('#ffe2a0'), x + d * r * 0.5 - rw, y - rw, rw * 2, rw * 2); } ctx.globalAlpha = 1; return; }
    if (p.k === 'kick') { glow(ctx, P[2], x, y, r * 1.8, 0.4); ctx.globalAlpha = 0.45; ctx.drawImage(ringS(P[1]), x - r, y - r * 0.5, r * 2, r); ctx.globalAlpha = 1; if (el !== 'ki') this.elOrb(ctx, x + d * r * 0.4, y, r * 0.35, I, T, d, 0, sd); return; }
    // khối cầu bọc thân (Xung Kích) + vòng lửa mặt trời cho chiêu múa kiếm lửa
    const ro = r * (p.big ? 1.25 : 1.0), ox = x + d * ro * 0.75; // khối năng lượng dồn ở nắm tay dẫn đầu (không trùm kín thân); thân chỉ có quầng mờ
    glow(ctx, P[2], x - d * r * 0.4, y + r * 0.2, r * 2.6, 0.22); this.elOrb(ctx, ox, y, ro, I, T, d, 0, sd); ctx.globalCompositeOperation = 'lighter'; { const ph = (T * 6) % 1; ctx.globalAlpha = 0.32 * (1 - ph * 0.5); ctx.drawImage(ringS(P[1]), ox + d * ro * (0.75 + ph * 0.2) - ro * 0.4, y - ro * 1.45, ro * 0.8, ro * 2.9); } ctx.globalAlpha = 1; // sóng nén phía trước (không vòng tròn quanh khối)
    if (p.big && !(A === 'sunbr' || A === 'flamebr' || el === 'fire')) { ctx.globalAlpha = 0.5; for (let i = 0; i < 8; i++) { const a = T * 9 + i / 8 * TAU, rr = ro * (0.95 + (i % 3) * 0.12); rimg(ctx, rayS(P[1]), ox + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92, a + Math.PI / 2, ro * 1.1, ro * 0.12, 1, 0.5); } for (let i = 0; i < 2; i++) { const ph = (T * 3 + i / 2) % 1, rw = ro * (1.1 + ph * 0.5); ctx.globalAlpha = 0.35 * (1 - ph); ctx.drawImage(ringS(P[1]), ox - rw, y - rw, rw * 2, rw * 2); } ctx.globalAlpha = 1; }
    if (A === 'sunbr' || A === 'flamebr' || (p.big && el === 'fire')) { ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 10; i++) { const f = Math.sin(T * 23 + i * 1.9), sp = (i / 9 - 0.5), a = (d > 0 ? 0 : Math.PI) + sp * 2.6, L = ro * (2.4 - Math.abs(sp) * 1.6 + f * 0.35), back = (d > 0 ? Math.PI : 0) + sp * 0.9 + f * 0.1; ctx.globalAlpha = 0.85; rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#c43c14'), ox + Math.cos(a) * ro * 0.7, y + Math.sin(a) * ro * 0.7, back + Math.PI / 2, L * 0.45, L, 0.5, 50 / 64); } /* lửa bọc nắm đấm quét ra sau như sao chổi */ ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; }
        if (Math.random() < this._dt * 30) this.elSpark(p.x - d * p.r, p.y + (Math.random() - 0.5) * p.r, I, -d * 200, -40, p.r * 0.5); },
  skDragon(ctx, p, WX, WY, z, I, T) { const s = p.seg, n = s.length >> 1; if (n < 4) return; const P = I.P, el = I.el, d = Math.sign(p.vx) || 1;
    // thân rồng = dòng chất liệu thật (lửa cuộn, băng, đá, khói…) uốn theo đường bay, thon về đuôi; đầu là khối đặc nhất
    const X = this._dX || (this._dX = []), Y = this._dY || (this._dY = []); X.length = Y.length = 0; for (let i = 0; i < n; i++) { X.push(WX(s[i * 2])); Y.push(WY(s[i * 2 + 1])); } X.push(WX(p.x)); Y.push(WY(p.y));
    const m = X.length, Wd = (i) => (5 + (i / (m - 1)) * 20) * z * I.K, dc = hexOf(this.dustC());
    ctx.globalCompositeOperation = 'lighter'; for (let i = 2; i < m; i += 3) glow(ctx, P[2], X[i], Y[i], Wd(i) * 2.4, el === 'dark' || el === 'earth' ? 0.12 : 0.22);
    let acc = 0, k = 0;
    for (let i = 1; i < m; i++) { const dx = X[i] - X[i - 1], dy = Y[i] - Y[i - 1], L = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx); acc += L;
      const step = Math.max(4, Wd(i) * 0.7); while (acc >= step) { acc -= step; k++; const t = 1 - acc / L, x = X[i - 1] + dx * t, y = Y[i - 1] + dy * t, w = Wd(i), u = i / (m - 1), wob = Math.sin(T * 9 + k * 0.7) * w * 0.25, px = x - Math.sin(a) * wob, py = y + Math.cos(a) * wob;
        switch (el) {
          case 'fire': ctx.globalCompositeOperation = 'source-over'; if (k % 3 === 0) { ctx.globalAlpha = 0.3 * (1 - u * 0.5); ctx.drawImage(puffS('#2e2426', k & 3), px - w * 1.6, py - w * 2.2, w * 3.2, w * 2.6); }
            ctx.globalAlpha = 0.85; rimg(ctx, fireBallS(u > 0.7 ? 0 : u > 0.35 ? 1 : 2, k), px, py, k + T * 3, w * 2.4, w * 2.4, 0.5, 0.5); if (k % 2) { ctx.globalAlpha = 0.8; rimg(ctx, flameS(P[1], P[2]), px, py, -Math.PI / 2 - d * 0.6 + Math.sin(T * 14 + k) * 0.3, w * 1, w * 2.2, 0.5, 50 / 64); } break;
          case 'ice': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.45; ctx.drawImage(puffS('#dcecf6', k & 3), px - w * 1.3, py - w, w * 2.6, w * 2); if (k % 2) cryst(ctx, I, px, py, a - Math.PI / 2 * (k % 4 === 1 ? 1 : -1) + Math.sin(k) * 0.4 - Math.PI, w * 2, 0.95); break;
          case 'earth': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; rimg(ctx, rockS(k % 3, P[2]), px, py, k + T * 2, w * 1.9, w * 1.9, 0.5, 0.5); if (k % 4 === 0) { ctx.globalAlpha = 0.4; ctx.drawImage(puffS(dc, k & 3), px - w * 1.5, py - w, w * 3, w * 2); } break;
          case 'water': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.6; rimg(ctx, puffS('#7ab4dc', k & 3), px, py, k, w * 2.4, w * 2, 0.5, 0.5); ctx.globalAlpha = 0.7; ctx.drawImage(bubS(P[1]), px - w * 0.9, py - w * 0.9, w * 1.8, w * 1.8); break;
          case 'dark': case 'venom': case 'blood': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.75; rimg(ctx, puffS(el === 'venom' ? P[2] : P[3], k & 3), px, py, k + T, w * 2.6, w * 2.2, 0.5, 0.5); if (el === 'blood' && k % 3 === 0) cryst(ctx, I, px, py, a - Math.PI / 2, w * 1.6, 0.9); break;
          case 'wind': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.4; rimg(ctx, puffS('#c8d2ca', k & 3), px, py, k + T, w * 2.6, w * 1.8, 0.5, 0.5); break;
          default: ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(bloomS(P[1]), px - w * 1.2, py - w * 1.2, w * 2.4, w * 2.4);
        } } }
    ctx.globalAlpha = 1; if (el === 'bolt') { ctx.globalCompositeOperation = 'lighter'; const rr = srandF(((T * 24) | 0) + 5); for (let i = 3; i < m - 1; i += 4) boltDraw(ctx, rr, X[i - 3], Y[i - 3], X[i], Y[i], 1, P[2], 0.9, 3); }
    const hx = X[m - 1], hy = Y[m - 1], ax = X[m - 1] - X[m - 3], ay = Y[m - 1] - Y[m - 3], al = Math.hypot(ax, ay) || 1; this.elOrb(ctx, hx, hy, Wd(m - 1) * 1.15, I, T, ax / al, ay / al, p._sd || 1);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (Math.random() < this._dt * 30) this.elSpark(p.x - d * 30, p.y + (Math.random() - 0.5) * 30, I, -d * 80, -60, 14); },
  skWell(ctx, p, x, y, z, I, T) { const P = I.P, A = I.anime, r = 70 * z * (1 + Math.sin(T * 10) * 0.05) * (I.max ? 1.25 : 1); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y, r * 1.5, 0.55);
    ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { const a0 = -T * (A === 'kamui' ? 5 : 8) + i * TAU / 6; for (let j = 0; j < 6; j++) { const t = j / 6, R = r * (1.3 - t * 1.05), a = a0 + t * 3.2; ctx.globalAlpha = 0.28 * (0.4 + t); rimg(ctx, puffS(i % 2 ? P[3] : P[2], (i + j) & 3), x + Math.cos(a) * R, y + Math.sin(a) * R * 0.9, a, r * (0.5 - t * 0.25), r * (0.32 - t * 0.15), 0.5, 0.5); } } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.95; ctx.drawImage(bloomS('#06020e'), x - r * 0.55, y - r * 0.55, r * 1.1, r * 1.1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(ringS(P[0]), x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8); ctx.globalAlpha = 1; glow(ctx, P[1], x, y, r * 0.5, 0.35);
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
        this.skAfter(e.x, Math.min(-10, e.y), I, 1.6, 1); if (I.el === 'earth' || I.el === 'water' || I.max) this.groundHit(e.x, I.max ? 1.3 : 0.9, null); if (I.max || I.ult) { this.flash = 0.08; this.flashC = I.P[1]; } return true; }
      case 'boom': { const I = this.ckI(e.c); if (I && I.el !== 'fire' && I.el !== 'ki') { this.fx.push({ t: 'skhit', x: e.x, y: e.y, I, s: Math.max(1.2, (e.r || 90) / 70), life: 0.45, l0: 0.45, a: R() * TAU }); } return false; }
      case 'spike': { const I = this.ckI(e.c); if (I && I.anime === 'halfhalf') { this._hh = (this._hh || 0) + 1; if (this._hh % 2) { this.fx.push({ t: 'pillar', x: e.x, w: 46, I: skInfo('hoa_tru'), life: 0.6, l0: 0.6, small: 1 }); for (let i = 0; i < 4; i++) this.sp('ember', e.x + (R() - 0.5) * 30, -20, (R() - 0.5) * 120, -300 - R() * 200, 0.6, '#ffb04a', 2, 300); return true; } } return false; }
      case 'pop': { const I = this.ckI(e.c); if (!I) return false; this.fx.push({ t: 'skhit', x: e.x, y: Math.min(e.y, -6), I, s: 0.75 * I.K, life: 0.3, l0: 0.3, a: R() * TAU, d: 1 }); for (let i = 0; i < (q ? 4 : 2); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.2, v = 150 + R() * 250; this.elSpark(e.x, Math.min(e.y, -6), I, Math.cos(a) * v, Math.sin(a) * v, 8); } return true; }
      case 'slashfx': { const I = this.ckI(e.c); if (I && I.anime === 'asura') { for (let k = -1; k <= 1; k++) this.fx.push({ t: 'cut', x: e.x, y: e.y + k * 22, a: (R() - 0.5) * 0.6 + k * 0.35, d: e.d || 1, life: 0.3, l0: 0.3, s: e.big ? 2.2 : 1.7, c: k ? '#9ad89a' : '#ffffff' }); return true; } return false; }
      case 'hit': { if (!e.sk) return false; const I = skInfo(e.sk); if (!I) return false; const tk = this.hT.get(e.sk) || -9; if (this.time - tk < 0.07) return false; this.hT.set(e.sk, this.time);
        const s = (e.big ? 1.25 : 0.85) * I.K; this.fx.push({ t: 'skhit', x: e.x, y: e.y, I, s, life: 0.36 * Math.min(1.4, s), l0: 0.36 * Math.min(1.4, s), a: R() * TAU, d: e.dir || 1 });
        { const D = this._dbT || (this._dbT = new Map()); if (this.time - (D.get(e.sk) || -9) > 0.16) { D.set(e.sk, this.time); this.skDebris(e.x, e.y, I, s, e.dir || 1); } } this.skAfter(e.x, e.y, I, s); // mảnh vỡ: chưởng/liên hoàn trúng liên tục thì thưa lại
        if (I.anime === 'blackflash') { this.fx.push({ t: 'bflash', x: e.x, y: e.y, life: 0.35, l0: 0.35, seed: R() * 99 }); this.flash = 0.06; this.flashC = '#ff2a4a'; this.shake = Math.max(this.shake, 8); }
        if (I.max && e.big) { this.fx.push({ t: 'ring2', x: e.x, y: e.y, life: 0.35, l0: 0.35, r: 120, c: I.P[1] }); this.kick((e.dir || 1) * 4, 2); }
        return false; }
    }
    return false; },
  // điểm phát chiêu của đấu sĩ (thế giới) nếu vừa vẽ xong (paint → drawFighter)
  handW(f) { const v = this.vis.get(f.id); return v && v.hw && this.time - v.hwT < 0.1 ? v.hw : null; },
  // đạn/chưởng của chiêu: chưởng neo vào tay bám đúng bàn tay; đạn vừa phóng lệch từ lõi về tay rồi trôi về đường bay thật trong ~0,1 s
  projXY(p) { const o = p.owner; if (!o || !p.sk) return null; const hw = this.handW(o); if (!hw) return null;
    if (p.anchor) { PXY[0] = hw[4]; PXY[1] = hw[5]; return PXY; }
    if (p._hx == null) { if (p.ox == null || (p.life0 && p.life < p.life0 - 0.05)) { p._hx = 0; p._hy = 0; } else { p._hx = hw[4] - (o.x + o.face * p.ox * o.sc); p._hy = hw[5] - (o.y + p.oy * o.sc); if (Math.abs(p._hx) > 60 || Math.abs(p._hy) > 60) p._hx = p._hy = 0; } p._ht = this.time; }
    const k = 1 - Math.min(1, (this.time - p._ht) / 0.1); if (k <= 0 || (!p._hx && !p._hy)) return null; PXY[0] = p.x + p._hx * k; PXY[1] = p.y + p._hy * k; return PXY; },
  ckI(c) { const id = this.ck && this.ck.get(hexOf(c)); return id ? skInfo(id) : null; },
  pillar(x, w, I) { const R = Math.random, P = I.P; this.fx.push({ t: 'pillar', x, w, I, life: 0.9 * (I.max ? 1.2 : 1), l0: 0.9 * (I.max ? 1.2 : 1) }); this.fx.push({ t: 'pillarB', x, w, I, life: 1.4, l0: 1.4 });
    this.flash = Math.max(this.flash, 0.05); this.flashC = P[1]; this.kick(0, 4);
    for (let i = 0; i < (this.quality ? 12 : 6); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.4, s = 250 + R() * 500; this.elSpark(x + (R() - 0.5) * w * 0.5, -8, I, Math.cos(a) * s, Math.sin(a) * s, 14); }
    if (I.el === 'earth' || I.el === 'ice' || I.el === 'blood') this.groundHit(x, 0.9, null);
    if (I.el !== 'light' && I.el !== 'wind') this.fx.push({ t: 'scorch', x, life: 1.6, l0: 1.6, s: 0.55 }); this.skAfter(x, -10, I, 1.5, 1); this.skDebris(x, -20, I, 1.2, 0); },
  // ---------- ánh sáng chiêu: đèn điểm (thế giới) đổ xuống sàn + hắt lên thân người gần đó. Gom trong khung trước, vẽ ở khung này (2 drawImage/đèn) ----------
  skLight(x, y, r, c, a) { const L = this._ltC || (this._ltC = []); if (a < 0.08) return; if (L.length < (this.quality ? 40 : 20)) { L.push(x, y, r, c, a); return; } let m = 4; for (let i = 9; i < L.length; i += 5) if (L[i] < L[m]) m = i; if (L[m] < a) { L[m - 4] = x; L[m - 3] = y; L[m - 2] = r; L[m - 1] = c; L[m] = a; } }, // tối đa 8 đèn (thấp: 4), thay đèn yếu nhất
  ltFlush(ctx, b, WX, WY, z, layer) {
    if (layer === 0) { const t = this._ltD || []; this._ltD = this._ltC || []; this._ltC = t; t.length = 0; }
    const L = this._ltD; if (!L || !L.length || (layer && !this.quality)) return; const br = this.bright || 0, gy = WY(0); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < L.length; i += 5) { const x = L[i], y = L[i + 1], r = L[i + 2], S = bloomS(L[i + 3]), a = L[i + 4] * (1 - br * 0.5);
      if (layer === 0) { const h = Math.max(0, -y), k = a * Math.max(0, 1 - h / (r * 2.4)); if (k < 0.02) continue; const R = r * z * (1.2 + h / r * 0.6), X = WX(x);
        ctx.globalAlpha = Math.min(0.8, k * 0.6); ctx.drawImage(S, X - R, gy - R * 0.14, R * 2, R * 0.28); continue; }
      if (a < 0.2) continue; for (const f of b.f) { if (f.dead || f.beast) continue; const fx = f.rx != null ? f.rx : f.x, fy = (f.ry != null ? f.ry : f.y) - 80 * f.sc, dx = x - fx, dy = y - fy, d = Math.hypot(dx, dy), R = r * 2.2 + 40; if (d > R) continue;
        const k = a * Math.pow(1 - d / R, 1.5) * 0.45, o = Math.min(d, 24 * f.sc) / (d || 1), w = 34 * f.sc * z, h = 96 * f.sc * z; if (k < 0.04) continue;
        ctx.globalAlpha = Math.min(0.6, k); ctx.drawImage(S, WX(fx + dx * o) - w, WY(fy + dy * o * 0.5) - h, w * 2, h * 2); } }
    ctx.restore(); },
  // ---------- tụ khí ở tay: vệt/hạt chất liệu bị hút vào, lõi xoáy lớn dần, tia lách tách (sét), sàn & thân sáng theo ----------
  chgDraw(ctx, e, f, I, x, y, hx, hy, k, B, z) { const P = I.P, el = I.el, T = this.time, q = this.quality, sd = (e.x * 0.37) % 7, ke = k * k * (3 - 2 * k), R0 = (7 + ke * 19) * z * B, gl = this._gl || y + 100 * z, dk = el === 'dark';
    this.skLight(hx, hy, (40 + 90 * ke) * B, P[2], dk ? 0.25 : 0.3 + 0.55 * ke);
    const N = Math.round((q ? 7 : 4) * (B > 1 ? 1.4 : 1)), D = (58 + 46 * (1 - ke)) * z * B, spin = el === 'wind' ? 2.6 : el === 'water' || dk ? 1.3 : el === 'venom' ? 0.8 : 0.35;
    for (let i = 0; i < N; i++) { const ph = (T * (1.5 + ke * 1.8) + i * 0.618) % 1, a0 = i * 2.399 + sd, a = a0 + ph * spin, dd = R0 * 0.5 + D * Math.pow(1 - ph, 1.6), px = x + Math.cos(a) * dd, py = y + Math.sin(a) * dd * 0.8, al = Math.sin(ph * Math.PI) * (0.35 + 0.65 * ke), dir = Math.atan2(y - py, x - px), Ls = (8 + 24 * ke) * z * (1.2 - ph * 0.6) * (1 + spin * 0.2);
      switch (el) {
        case 'earth': { // sỏi đá bị nhấc từ mặt đất bay lên tay
          const sx = x + Math.cos(a0) * D * 0.9 * (1 - ph), sy = gl + (y - gl) * (1 - (1 - ph) * (1 - ph)), r = (3 + (i % 3) * 1.6) * z * B; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, al * 1.8); rimg(ctx, rockS(i % 3, P[2]), sx, sy, T * 5 + i, r * 2, r * 2, 0.5, 0.5);
          if (i % 3 === 0) { ctx.globalAlpha = al * 0.35; ctx.drawImage(puffS(hexOf(this.dustC()), i & 3), sx - r * 3, gl - r * 2.4, r * 6, r * 3); } break; }
        case 'ice': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, al * 1.5); rimg(ctx, crystS(P[1], P[3]), px, py, dir + Math.PI / 2, 4 * z * B, (7 + 7 * ke) * z * B, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.5; rimg(ctx, rayS(P[1]), px, py, dir, Ls, 1.4 * z, 1, 0.5); break;
        case 'dark': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al * 0.55; rimg(ctx, puffS(P[3], i & 3), px, py, a, Ls * 1.3, Ls * 0.7, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.5; rimg(ctx, rayS(P[1]), px, py, dir, Ls * 1.2, 1.3 * z, 1, 0.5); break;
        case 'blood': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, al * 1.4); rimg(ctx, rayS(P[2]), px, py, dir, Ls, 2.4 * z, 1, 0.5); break;
        case 'venom': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al; { const r = (2.5 + (i % 3)) * z * B; ctx.drawImage(bubS(P[1]), px - r, py - r, r * 2, r * 2); } if (i % 2) { ctx.globalAlpha = al * 0.3; rimg(ctx, puffS(P[2], i & 3), px, py, a, Ls * 1.4, Ls, 0.5, 0.5); } break;
        case 'water': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.8; rimg(ctx, rayS(P[1]), px, py, dir + 0.5, Ls * 1.3, 2 * z, 1, 0.5); if (i % 2) { const r = 2.6 * z * B; ctx.globalAlpha = al; ctx.drawImage(bubS(P[1]), px - r, py - r, r * 2, r * 2); } break;
        case 'wind': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al * 0.25; rimg(ctx, puffS('#e8efe8', i & 3), px, py, a, Ls * 1.6, Ls * 0.6, 0.5, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.55; rimg(ctx, rayS(P[1]), px, py, dir + 1.1, Ls * 2.2, 1.2 * z, 1, 0.5); break;
        case 'light': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.6; rimg(ctx, rayS(P[1]), x, y, a0 + T * 0.4, R0 * (1.6 + ke * 2.2) * (0.6 + (i % 3) * 0.25), (1.2 + ke * 1.8) * z, 0, 0.5); ctx.globalAlpha = al; glow(ctx, P[1], px, py, 4 * z * B, al); break;
        case 'fire': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.7; rimg(ctx, rayS(P[1]), px, py, dir, Ls, 1.6 * z, 1, 0.5); glow(ctx, i % 2 ? P[1] : P[2], px, py, 3.5 * z * B, al); if (i % 3 === 0) tongue(ctx, P, x + Math.cos(a0) * R0 * 0.5, y + R0 * 0.2, -Math.PI / 2 + Math.sin(T * 9 + i) * 0.35, R0 * (1.4 + ke), 0.55 * al + 0.2); break;
        default: ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.75; rimg(ctx, rayS(P[1]), px, py, dir, Ls, 1.6 * z, 1, 0.5); ctx.globalAlpha = al; glow(ctx, P[1], px, py, 3 * z * B, al * 0.8);
      } }
    // lõi xoáy: quầng màu hệ + 3 vệt quay quanh tâm (ngược chiều nhau) + quả cầu chất liệu + tâm trắng chập chờn khi gần đầy
    ctx.globalCompositeOperation = 'lighter'; const fl = 1 + Math.sin(T * 41) * 0.05 * ke + Math.sin(T * 67) * 0.04; glow(ctx, P[2], x, y, R0 * 2.3 * fl, (dk ? 0.22 : 0.26) + 0.32 * ke);
    ctx.globalAlpha = 0.35 + 0.45 * ke; for (let j = 0; j < 2; j++) { const sg = j === 1 ? -1 : 1, a = T * (11 + j * 4) * sg + j * 2.1, rr = R0 * (0.55 + 0.18 * j), tx = x + Math.cos(a) * rr, ty = y + Math.sin(a) * rr * 0.75; rimg(ctx, rayS(dk ? P[1] : P[0]), tx, ty, a + sg * Math.PI / 2, R0 * (1.1 + 0.4 * j), Math.max(1, R0 * 0.1), 1, 0.5); }
    ctx.globalAlpha = 1; this.elOrb(ctx, x, y, R0 * 0.48, I, T, f.face || 1, 0, sd); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, P[1], x, y, R0 * 1.15 * fl, 0.4 + 0.3 * ke); if (!dk) glow(ctx, '#ffffff', x, y, R0 * 0.42 * fl, 0.35 + 0.55 * ke);
    if (el === 'bolt' || (el === 'ki' && ke > 0.5) || I.anime === 'raikiri') { const rr = srandF(((T * 26) | 0) * 13 + (e.f | 0) * 7), n = 2 + Math.round(ke * 3); // điện lách tách: tia ngắn phân nhánh đổi hình 26 lần/giây, gần đầy thì có tia đánh xuống đất
      for (let i = 0; i < n; i++) { const a = rr() * TAU, L = R0 * (0.9 + rr() * 1.5); boltDraw(ctx, rr, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, Math.max(0.7, 0.9 * z), P[2], 0.5 + 0.4 * ke, 3); }
      if (ke > 0.55 && rr() < 0.5) { const gx = x + (rr() - 0.5) * 80 * z; boltDraw(ctx, rr, x, y, gx, gl, Math.max(0.9, 1.3 * z), P[2], ke, 5); glow(ctx, P[1], gx, gl, 16 * z, 0.6); } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // hạt thật (rơi theo vật lý) bổ sung: thưa – phần hội tụ chính đã vẽ thủ tục ở trên
    if (Math.random() < this._dt * (e.big ? 24 : 12)) { const a = Math.random() * TAU, d0 = (60 + Math.random() * 50) * B, px = hx + Math.cos(a) * d0, py = hy + Math.sin(a) * d0;
      if (el === 'fire') this.sp('ember', hx + (Math.random() - 0.5) * 20, hy, (Math.random() - 0.5) * 60, -90 - Math.random() * 80, 0.6, P[1], 1.3, -40);
      else if (el === 'ice') this.sp('fdust', hx, hy + 10, (Math.random() - 0.5) * 50, 30, 0.6, '#e6f4ff', 5, 0);
      else if (el === 'dark') this.sp('wisp', px, py, (hx - px) * 2.6, (hy - py) * 2.6, 0.35, P[3], 7, 0);
      else if (el !== 'earth') this.sp('mote', px, py, (hx - px) * 2.7, (hy - py) * 2.7, 0.36, P[1], 1.4, 0); } },
  // báo trước chiêu giáng (Thiên Trụ/Thiên Cầu): sợi sáng mảnh từ trời dày & sáng dần, đất dưới chân hắt sáng, bụi bị hút xoáy vào tâm, chất liệu hệ tụ lại
  skMark(ctx, mk, WX, WY, z) { const I = this.ckI(mk.c), P = I.P, el = I.el, p = Math.max(0, Math.min(1, 1 - mk.t / mk._t0)), x = WX(mk.x), gy = WY(0), T = this.time, w = Math.min(160, mk.w || 80) * z, H = Math.max(60, gy + 20), q = this.quality, R = Math.random, dt = this._dt, met = mk.k === 'meteor';
    this.skLight(mk.x, -20, 50 + 90 * p, P[2], 0.15 + 0.6 * p * p); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!met) { ctx.globalAlpha = 0.06 + 0.26 * p * p; rimg(ctx, beamS(P[1]), x, gy, -Math.PI / 2, H, w * (0.25 + 0.4 * p), 0, 0.5); ctx.globalAlpha = 0.12 + 0.5 * p * p; rimg(ctx, rayS(P[0]), x, gy - H, Math.PI / 2, H * (0.4 + 0.6 * p), (1.5 + 3 * p) * z, 1, 0.5); }
    glow(ctx, P[2], x, gy, w * (0.6 + 0.6 * p), 0.15 + 0.35 * p);
    if ((el === 'bolt' || el === 'light' || el === 'ki') && q && !met) { const rr = srandF(((T * 20) | 0) * 7 + (mk.x | 0)); if (rr() < 0.25 + p * 0.5) { const yy = gy - H * (0.6 + rr() * 0.35); boltDraw(ctx, rr, x + (rr() - 0.5) * w, yy, x + (rr() - 0.5) * w * 2, yy + 60 * z * rr(), 0.9, P[2], 0.5 + p * 0.4, 4); } }
    ctx.globalCompositeOperation = 'source-over'; const dc = el === 'ice' ? '#e6f4ff' : el === 'dark' ? P[3] : el === 'venom' ? P[2] : hexOf(this.dustC());
    for (let i = 0; i < (q ? 6 : 3); i++) { const ph = (T * 0.9 + i / 6) % 1, an = i * 1.05 + T * (el === 'wind' ? 3 : 1.2), rad = w * (1.6 - ph * 1.2), r2 = (10 + ph * 8) * z; ctx.globalAlpha = Math.sin(ph * Math.PI) * (0.18 + 0.3 * p); rimg(ctx, puffS(dc, i & 3), x + Math.cos(an) * rad, gy - 4 * z + Math.sin(an) * rad * 0.1, an, r2 * 2.4, r2 * 1.2, 0.5, 0.5); }
    ctx.restore();
    if (R() < dt * (6 + 30 * p) * (q ? 1 : 0.5)) { const ox = mk.x + (R() - 0.5) * (mk.w || 80) * 1.4;
      switch (el) { case 'fire': this.sp('ember', ox, -2, (R() - 0.5) * 30, -120 - R() * 160, 0.8, P[1], 1.3, -20); break; case 'earth': { const r2 = this.sp('rock', ox, -2, (R() - 0.5) * 40, -120 - R() * 200 * p, 0.6, P[2], 1.5 + R() * 2, 1200); r2.vr = 8; break; }
        case 'ice': this.sp('shard', ox, -2, (R() - 0.5) * 30, -60 - R() * 80, 0.5, '#e6f8ff', 2, 300); break; case 'water': case 'venom': this.sp('drop', ox, -2, (R() - 0.5) * 60, -160 - R() * 160, 0.5, P[1], 1.4, 1300); break;
        case 'dark': this.sp('wisp', ox, -6, 0, -50, 0.8, P[3], 9, -10); break; default: this.sp('mote', ox, -4, (mk.x - ox) * 0.8, -80 - R() * 120, 0.7, P[1], 1.4, -40); } } },
  // ---------- mảnh vỡ theo hệ khi chiêu trúng (hạt vật lý dùng pool chung, số lượng theo chất lượng đồ hoạ) ----------
  skDebris(x, y, I, s, d) { const R = Math.random, P = I.P, q = this.quality, n = Math.round((q ? 7 : 3) * Math.min(1.6, s)), b0 = d > 0 ? 0 : d < 0 ? Math.PI : -Math.PI / 2, spr = d ? 2.2 : 3;
    if (this.parts.length > (q ? 330 : 140)) return;
    for (let i = 0; i < n; i++) { const a = b0 + (R() - 0.5) * spr, v = (160 + R() * 380) * (0.7 + s * 0.3), vx = Math.cos(a) * v, vy = Math.sin(a) * v - 120;
      switch (I.el) {
        case 'fire': this.sp('ember', x, y, vx * 0.8, vy - 80, 0.5 + R() * 0.5, i % 2 ? P[1] : '#ffd890', 1.3 + R(), 500); if (i < 2) this.sp('fire', x, y, vx * 0.3, vy * 0.3 - 30, 0.3 + R() * 0.2, 'F', 10 * s, -60); break;
        case 'ice': { const sh = this.sp('shard', x, y, vx, vy - 60, 0.7 + R() * 0.4, i % 2 ? '#e6f8ff' : P[1], 2.5 + R() * 2.5, 1300); sh.vr = (R() - 0.5) * 30; if (i < 1) this.sp('fdust', x, y, vx * 0.2, -20, 0.8, '#e6f4ff', 10 * s, 0); break; }
        case 'bolt': this.sp('spark', x, y, vx * 1.6, vy * 1.6, 0.12 + R() * 0.1, P[1], 1, 0); break;
        case 'earth': { const r2 = this.sp('rock', x, y, vx * 0.8, vy - 100, 0.9 + R() * 0.5, i % 2 ? P[2] : '#6a5a48', 2 + R() * 3.5 * s, 1500); r2.vr = (R() - 0.5) * 20; if (i < 2) this.sp('dust', x, y, vx * 0.25, -30 - R() * 40, 0.9, hexOf(this.dustC()), 11 * s, 0); break; }
        case 'water': this.sp('drop', x, y, vx * 0.8, vy - 160, 0.6 + R() * 0.3, i % 3 ? P[1] : '#ffffff', 1.6 + R() * 1.6, 1400); if (i < 1) this.sp('fdust', x, y, vx * 0.2, -30, 0.7, '#d8ecf8', 10 * s, 0); break;
        case 'wind': { const t = a + Math.PI / 2; this.sp('fdust', x + Math.cos(a) * 20, y + Math.sin(a) * 20, Math.cos(t) * 260 + vx * 0.3, Math.sin(t) * 160 - 60, 0.6 + R() * 0.3, '#e2ebe4', 8 + R() * 6, 0); break; }
        case 'dark': if (i < 4) this.sp('wisp', x, y, vx * 0.35, vy * 0.25 - 30, 0.6 + R() * 0.3, i % 2 ? P[3] : '#1a0e26', 7 + R() * 6 * s, -30); if (i % 3 === 0) this.sp('spark', x, y, vx, vy, 0.12, P[1], 1, 0); break;
        case 'light': this.sp('mote', x, y, vx * 0.6, vy * 0.6 - 60, 0.6 + R() * 0.5, i % 2 ? P[1] : '#ffffff', 1.6 + R(), -120); break;
        case 'venom': if (i === 1) this.sp('wisp', x, y, vx * 0.25, -40, 0.8, P[2], 9 * s, -10); else this.sp('mote', x, y, vx * 0.4, vy * 0.4, 0.4, P[1], 1.4, 300); break;
        case 'blood': if (i < 2) this.sp('wisp', x, y, vx * 0.15, -20, 0.8, P[3], 12 * s, 0); break;
        default: this.sp('mote', x, y, vx * 0.6, vy * 0.6, 0.45, P[1], 1.8, 200); if (i % 2) this.sp('spark', x, y, vx, vy, 0.12, P[1], 1, 0);
      } } },
  // dư âm sau va chạm: khói/hơi lạnh/bụi lắng/khí độc… bốc lên rồi tan (1,4–2,4 s). Mỗi hệ tối đa 1 lần / 0,3 s
  skAfter(x, y, I, s, gnd) { const T = this._aftT || (this._aftT = {}); if (this.time - (T[I.el] || -9) < 0.5) return; T[I.el] = this.time; let n = 0; for (const e of this.fx) if (e.t === 'aft') n++; if (n >= (this.quality ? 3 : 1)) return;
    const L = { fire: 2.2, ice: 2, bolt: 1.4, earth: 1.8, water: 1.8, wind: 1.4, dark: 2.2, light: 1.6, venom: 2.4, blood: 1.6 }[I.el] || 1.4; this.fx.push({ t: 'aft', x, y, I, s: Math.min(1.8, s), life: L, l0: L, g: gnd || 0, sd: Math.random() * 10 });
    if (I.el === 'fire' || I.el === 'bolt' || I.el === 'dark') this.fx.push({ t: 'scorch', x, life: 2.4, l0: 2.4, s: 0.28 * Math.min(1.6, s) }); },
  drawAft(ctx, e, WX, WY, z, u) { const I = e.I, P = I.P, el = I.el, T = this.time, s = e.s * z, x = WX(e.x), gy = WY(0), y = Math.min(WY(e.y), gy - 8 * z), a = Math.min(1, u * 6) * Math.pow(1 - u, 1.3), t = u * e.l0, sd = e.sd, R = Math.random, dt = this._dt;
    ctx.globalCompositeOperation = 'source-over';
    switch (el) {
      case 'fire': case 'dark': case 'bolt': { // cột khói bốc lên, xoắn nhẹ, nở dần; lửa: đáy còn hắt đỏ + than hồng bay lên
        const c = el === 'dark' ? P[3] : el === 'bolt' ? '#6a6a72' : '#2e2628', n = el === 'bolt' ? 2 : 3;
        for (let i = 0; i < n; i++) { const h = (t * 38 + i * 20) * z, w = Math.sin(T * 1.3 + i * 1.7 + sd) * 10 * z * (1 + u * 2), r2 = (13 + i * 5 + t * 9) * s; ctx.globalAlpha = a * (el === 'dark' ? 0.55 : 0.4) * (1 - i * 0.16); rimg(ctx, puffS(c, (i + (sd | 0)) & 3), x + w, y - h, sd + i + t * 0.5, r2 * 2, r2 * 1.7, 0.5, 0.5); }
        if (el === 'fire') { ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y + 6 * z, 34 * s, Math.pow(1 - u, 3) * 0.5); if (R() < dt * 10 * (1 - u)) this.sp('ember', e.x + (R() - 0.5) * 30, e.y, (R() - 0.5) * 40, -60 - R() * 60, 0.9, P[1], 1.2, -30); }
        else if (el === 'bolt' && u < 0.45 && this.quality) { ctx.globalCompositeOperation = 'lighter'; const rr = srandF(((T * 18) | 0) + sd * 9); if (rr() < 0.6) { const a2 = rr() * TAU, L = (14 + rr() * 26) * s; boltDraw(ctx, rr, x, y, x + Math.cos(a2) * L, y + Math.sin(a2) * L * 0.6, 0.8, P[2], (1 - u / 0.45) * 0.8, 3); } }
        else if (el === 'dark' && R() < dt * 6 * (1 - u)) this.sp('wisp', e.x + (R() - 0.5) * 40, e.y, (R() - 0.5) * 20, -50, 0.8, P[3], 8, -20);
        break; }
      case 'ice': case 'water': case 'venom': case 'blood': case 'earth': { // hơi lạnh / hơi nước / khí độc / sương máu / bụi lắng: lớp mây thấp loang ngang sát đất
        const c = el === 'ice' ? '#e6f4ff' : el === 'water' ? '#d8ecf8' : el === 'venom' ? P[2] : el === 'blood' ? P[3] : hexOf(this.dustC()), al = el === 'earth' ? 0.5 : el === 'venom' ? 0.34 : 0.3, base = e.g ? gy - 10 * z : (y + gy) * 0.5;
        for (let i = 0; i < 3; i++) { const sg = i % 2 ? 1 : -1, ox = sg * (8 + t * (30 + i * 12)) * z, r2 = (15 + t * 8 + i * 4) * s, rise = el === 'earth' ? -t * 4 * z : (t * 10 + i * 4) * z; ctx.globalAlpha = a * al * (1 - i * 0.12); rimg(ctx, puffS(c, (i + (sd | 0)) & 3), x + ox, base - rise, sd + i * 1.3 + t * 0.3 * sg, r2 * 2.2, r2 * 1.2, 0.5, 0.5); }
        if (el === 'ice' && this.quality) { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const ph = (t * 1.3 + i * 0.29 + sd) % 1, tw = Math.sin(ph * Math.PI); ctx.globalAlpha = a * tw * 0.8; const gx = x + ((i * 37 + sd * 13) % 60 - 30) * s * 0.8, gyy = base - ((i * 23) % 30) * z, r2 = 5 * z * tw + 1; rimg(ctx, starS('#d8ecff'), gx, gyy, 0.3, r2 * 2, r2 * 2, 0.5, 0.5); } }
        if (el === 'venom' && this.quality) for (let i = 0; i < 3; i++) { const ph = (t * 1.1 + i * 0.33 + sd) % 1, r2 = (2 + ph * 4) * z; ctx.globalAlpha = a * (1 - ph) * 0.8; ctx.drawImage(bubS(P[1]), x + ((i * 29 + sd * 7) % 50 - 25) * z - r2, gy - 4 * z - ph * 18 * z - r2, r2 * 2, r2 * 2); }
        break; }
      case 'wind': { // lốc bụi nhỏ xoáy tại chỗ rồi tan
        for (let i = 0; i < 4; i++) { const an = T * 7 + i * 1.57 + sd, rad = (34 - 18 * u) * s * (0.6 + i * 0.12), h = (8 + i * 11 + t * 26) * z; ctx.globalAlpha = a * 0.32; rimg(ctx, puffS('#e2ebe4', i & 3), x + Math.cos(an) * rad, gy - h, an, 24 * s, 12 * s, 0.5, 0.5); } break; }
      case 'light': { // đốm sáng bay lên + vệt sáng dọc mờ, tắt dần
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[2], x, y, 50 * s, Math.pow(1 - u, 2) * 0.3); ctx.globalAlpha = a * 0.25; rimg(ctx, rayS(P[1]), x, y + 10 * z, -Math.PI / 2, 130 * s * (0.6 + u * 0.4), 10 * s, 0, 0.5);
        for (let i = 0; i < 7; i++) { const ph = (t * 0.6 + i * 0.143 + sd) % 1; glow(ctx, P[1], x + Math.sin(i * 2.3 + T + sd) * 26 * s, y - ph * 90 * z, 4 * z, a * Math.sin(ph * Math.PI)); } break; }
      default: ctx.globalAlpha = a * 0.3; rimg(ctx, puffS('#6a6670', (sd | 0) & 3), x, y - t * 30 * z, sd, 40 * s, 34 * s, 0.5, 0.5);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; },
  // ---------- vẽ hiệu ứng chiêu (gọi từ drawFx) ----------
  skFx(ctx, e, WX, WY, z, u, q, b) {
    switch (e.t) {
      case 'bscorch': { // vệt cháy sém dưới luồng chưởng: than sậm loang + than hồng âm ỉ nguội dần
        const xa = WX(Math.min(e.x0, e.x1)), xb = WX(Math.max(e.x0, e.x1)), gy = WY(0), W2 = xb - xa, a = Math.min(1, e.life / 1.2) * (0.35 + e.k * 0.45); if (W2 < 4) break; e.hot = Math.max(0, (e.hot || 0) - this._dt * 0.8);
        ctx.globalAlpha = a; ctx.drawImage(scorchS(e.sd), xa - 20 * z, gy - 6 * z, W2 + 40 * z, 16 * z);
        if (e.c && e.hot > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.hot * e.k * 0.9; ctx.drawImage(emberLineS(e.c), xa, gy - 3 * z, W2, 8 * z); }
        break; }
      case 'dim': { const k = Math.min(1, u * 6) * Math.min(1, (e.life) / 0.35); ctx.fillStyle = ra('#06020e', e.k * k); ctx.fillRect(-100, -100, 6000, 4000); break; }
      case 'rune': { // tụ lực tối thượng: đất dưới chân sáng âm ỉ, đá vụn bị nhấc lên, bụi xoáy (không vòng phép)
        const f = b.f.find((f2) => f2.id === e.f), x = WX(f ? f.x : e.x), y = WY(f ? f.y : 0), P = e.I.P, R = 130 * z * easeO(Math.min(1, u * 3)), a = Math.min(1, (e.life) / 0.3); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.32 * a; ctx.drawImage(bloomS(P[2]), x - R * 1.2, y - R * 0.16, R * 2.4, R * 0.32); ctx.globalAlpha = 0.2 * a; ctx.drawImage(ringS(P[1]), x - R, y - R * 0.12, R * 2, R * 0.24);
        ctx.globalAlpha = 0.14 * a; ctx.drawImage(bloomS(P[1]), x - R * 0.5, y - R * 1.5, R, R * 1.6); ctx.globalCompositeOperation = 'source-over';
        if (f && Math.random() < this._dt * 26) { const R2 = Math.random, rk = this.sp('rock', f.x + (R2() - 0.5) * 160, -2, (R2() - 0.5) * 40, -160 - R2() * 160, 0.9, shade(this.map ? this.map.ground : '#5a4a4a', 0.25), 1.5 + R2() * 2.5, 180); rk.vr = (R2() - 0.5) * 6; }
        if (f && Math.random() < this._dt * 18) { const sd = Math.random() < 0.5 ? -1 : 1; this.sp('fdust', f.x + sd * (20 + Math.random() * 50), -1, sd * (40 + Math.random() * 80), -6, 0.7, this.dustC(), 7 + Math.random() * 6, 0); } break; }
      case 'chg': { const f = b.f.find((f2) => f2.id === e.f); if (!f || f.dead) { e.life = 0; break; } const I = e.I, P = I.P, sc = f.sc, hw = this.handW(f), hx = hw ? hw[4] : f.x + f.face * 30 * sc, hy = hw ? hw[5] : f.y - 96 * sc, k = Math.min(1, u * 1.15), B = e.big ? 1.5 : 1, CK = this.chgK || (this.chgK = new Map());
        if (f.st !== 'cast') { // xả chiêu: chớp trắng rất ngắn ở tay, vệt loé ngang, sóng khí nhỏ, sàn loé theo
          e.life = 0; CK.set(f.id, 0); (this.relT || (this.relT = new Map())).set(f.id, this.time); this.fx.push({ t: 'rel', x: hx, y: hy, I, B, d: f.face || 1, life: 0.17, l0: 0.17 });
          if (e.big) { this.shake = Math.max(this.shake, 6); this.flash = Math.max(this.flash, 0.04); this.flashC = P[1]; } break; }
        CK.set(f.id, k); this.chgDraw(ctx, e, f, I, WX(hx), WY(hy), hx, hy, k, B, z); break; }
      case 'rel': { const P = e.I.P, x = WX(e.x), y = WY(e.y), k = 1 - u, B = e.B, dk = e.I.el === 'dark'; this.skLight(e.x, e.y, 170 * B, P[1], k * 1.1); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, P[2], x, y, 95 * z * B * (0.7 + u * 0.6), k * 0.55); glow(ctx, dk ? P[1] : '#ffffff', x, y, 34 * z * B * (0.8 + u), k * k);
        ctx.globalAlpha = k * 0.85; const L = 150 * z * B * (0.6 + u * 0.8), h = 7 * z * B * k + 1; rimg(ctx, rayS(P[0]), x, y, 0, L, h, 1, 0.5); rimg(ctx, rayS(P[0]), x, y, Math.PI, L, h, 1, 0.5); ctx.globalAlpha = k * 0.4; rimg(ctx, rayS(P[1]), x, y, Math.PI / 2, L * 0.35, h * 0.8, 1, 0.5); rimg(ctx, rayS(P[1]), x, y, -Math.PI / 2, L * 0.35, h * 0.8, 1, 0.5);
        ctx.globalAlpha = k; rimg(ctx, starS(hexOf(P[1])), x, y, e.d * 0.2, 70 * z * B, 70 * z * B, 0.5, 0.5); break; }
      case 'pillarB': { const x = WX(e.x), y = WY(0), P = e.I.P, W = e.w * z, k = Math.min(1, e.life / 0.8); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4 * k; ctx.drawImage(bloomS(P[2]), x - W * 1.4, y - W * 0.2, W * 2.8, W * 0.4); ctx.globalAlpha = 1; break; }
      case 'pillar': this.drawPillar(ctx, e, WX, WY, z, u, q); break;
      case 'nova': this.drawNova(ctx, e, WX, WY, z, u, q); break;
      case 'skhit': this.drawSkHit(ctx, e, WX, WY, z, u, q); break;
      case 'aft': this.drawAft(ctx, e, WX, WY, z, u); break;
      case 'rods': { const x = WX(e.x), P = e.I.P; ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const t0 = i * 0.03, k = Math.max(0, Math.min(1, (u * e.l0 - t0) / 0.12)), a = (i % 2 ? -1 : 1) * (0.25 + (i >> 1) * 0.22), yy = WY(-55 - (i >> 1) * 22), L = 70 * z, off = (1 - k) * 260 * z, fa = Math.min(1, e.life / 0.3);
          const cx = x + Math.cos(a) * (i % 2 ? 1 : -1) * (20 * z + off), cy = yy - Math.sin(Math.abs(a)) * off * 0.3; ctx.globalAlpha = fa * 0.55; rimg(ctx, beamS(P[2]), cx, cy, a, L * 2, 8 * z, 0.5, 0.5); ctx.globalAlpha = fa * 0.7; rimg(ctx, rayS(P[0]), cx, cy, a, L * 1.6, 2.4 * z, 0.5, 0.5); ctx.globalAlpha = 1; } glow(ctx, P[1], x, WY(-80), 60 * z, Math.min(1, e.life / 0.3) * 0.3); break; }
      case 'casket': { // quan tài đen: cột khói đặc trồi lên bọc mục tiêu, mép loé tím mảnh, mũi gai đen đâm xuyên
        const x = WX(e.x), y = WY(0) + 2 * z, W = e.w * z * 0.9, H = 210 * z, up = easeO(Math.min(1, u * 4)), out = Math.max(0, (u - 0.75) / 0.25), h = H * up, k = 1 - out;
        for (let i = 0; i < 9; i++) { const t = i / 8, R2 = W * (0.62 + (i % 3) * 0.08); ctx.globalAlpha = 0.85 * k; rimg(ctx, puffS('#0a0612', i & 3), x + Math.sin(i * 2.1 + this.time * 2) * W * 0.1, y - t * h, i + this.time * 0.4, R2 * 1.6, R2 * 1.2, 0.5, 0.5); }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * k; rimg(ctx, beamS('#7a4ad0'), x - W * 0.48, y, -Math.PI / 2, h, 10 * z, 0, 0.5); rimg(ctx, beamS('#7a4ad0'), x + W * 0.48, y, -Math.PI / 2, h, 10 * z, 0, 0.5);
        if (u > 0.45) { const rr = srandF(7 + ((u * 20) | 0)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k; for (let i = 0; i < 5; i++) rimg(ctx, rayS('#1a1024'), x + (rr() - 0.5) * W, y - rr() * h, rr() * TAU, (50 + rr() * 40) * z, 6 * z, 0.5, 0.5); } break; }
      case 'tstop': { // ngưng thời gian: màu rút khỏi khung, một gợn sóng mềm lan ra (không vẽ mặt đồng hồ)
        const x = WX(e.x), y = WY(e.y), ph = u * e.l0, k = Math.min(1, e.life / 0.4), R = Math.min(1, ph / 0.35) * e.r * z * 1.5;
        if (ph > 0.2) { ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = ra('#808080', Math.min(1, (ph - 0.2) * 3) * 0.85 * k); ctx.fillRect(-100, -100, 6000, 4000); }
        if (ph < 0.6 && R > 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * (1 - ph / 0.6); ctx.drawImage(ringS('#e8e0d0'), x - R, y - R, R * 2, R * 2); } break; }
      case 'bflash': { ctx.globalCompositeOperation = 'lighter'; const x = WX(e.x), y = WY(e.y), r = srandF(e.seed + ((u * 24) | 0)); for (let i = 0; i < 5; i++) { const a = r() * TAU, L = (60 + r() * 70) * z; boltDraw(ctx, r, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 1.3, '#b8203a', q, 4); } ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = q * 0.6; ctx.drawImage(bloomS('#0a0206'), x - 40 * z, y - 40 * z, 80 * z, 80 * z); break; }
    } },
  drawPillar(ctx, e, WX, WY, z, u, q) { const I = e.I, P = I.P, el = I.el, x = WX(e.x), y = WY(0) + 3 * z, W = e.w * z * (I.max ? 1.3 : 1), H = (e.small ? 150 : 380) * z * (I.max ? 1.2 : 1), rise = easeO(Math.min(1, u * 5)), T = this.time, fo = Math.min(1, e.life / 0.35), dc = hexOf(this.dustC());
    // khoảnh khắc giáng: một luồng sáng hẹp từ trời, chạm đất thì loé + bụi nén
    ctx.globalCompositeOperation = 'lighter'; if (!e.small && u < 0.3) { const k = 1 - u / 0.3; ctx.globalAlpha = k * 0.75; rimg(ctx, beamS(P[1]), x, y - 600 * z, Math.PI / 2, 620 * z, W * 0.55 * (0.5 + k * 0.5), 0, 0.5); ctx.globalAlpha = 1; glow(ctx, '#ffffff', x, y - 8 * z, W * 0.8 * k, k * 0.8); }
    glow(ctx, P[2], x, y - H * 0.3 * rise, Math.max(W, H * 0.35), 0.22 * fo);
    // bụi nén toả ra ở chân (mọi hệ)
    ctx.globalCompositeOperation = 'source-over'; { const R2 = W * (0.8 + u * 1.6); ctx.globalAlpha = 0.5 * fo * (1 - u * 0.6); for (let k = -1; k <= 1; k += 2) ctx.drawImage(puffS(dc, k > 0 ? 1 : 2), x + k * R2 * 0.55 - R2 * 0.5, y - R2 * 0.42, R2, R2 * 0.5); }
    switch (el) {
      case 'fire': for (let i = 0; i < 11; i++) { const ox = (i - 5) / 5 * W * 0.45, f = Math.sin(T * 21 + i * 2.1), h = H * rise * (0.4 + (1 - Math.abs(i - 5) / 5) * 0.6) * (0.85 + f * 0.15) * fo; ctx.globalAlpha = 0.92; rimg(ctx, flameS(P[1], i % 2 ? P[2] : '#c43c14'), x + ox, y + 4 * z, ox / W * 0.4 + f * 0.05, h * 0.42, h, 0.5, 50 / 64); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x, y - 30 * z, W * 0.7, 0.5 * fo);
        // (đợt 26) lõi nóng phát sáng: lưỡi lửa hẹp cộng sáng bên trong → lửa rực như cháy thật, không còn mảng phẳng
        if (this.quality) for (let i = 0; i < 5; i++) { const ox = (i - 2) / 2 * W * 0.22, f = Math.sin(T * 27 + i * 2.7), h = H * rise * (0.5 + (1 - Math.abs(i - 2) / 2) * 0.35) * (0.85 + f * 0.15) * fo; ctx.globalAlpha = 0.42 * fo; rimg(ctx, flameS('#ffe6b0', P[1]), x + ox, y + 2 * z, ox / W * 0.3 + f * 0.06, h * 0.26, h * 0.82, 0.5, 50 / 64); }
        ctx.globalAlpha = 1;
        if (Math.random() < this._dt * 30) this.sp('smoke', e.x + (Math.random() - 0.5) * e.w * 0.5, -H * 0.8 / z * rise, (Math.random() - 0.5) * 40, -60, 1.2, '#2e2426', 22, 0);
        if (Math.random() < this._dt * 30) this.sp('ember', e.x + (Math.random() - 0.5) * e.w, -20 - Math.random() * 120, (Math.random() - 0.5) * 120, -200 - Math.random() * 200, 0.8, '#ffb04a', 1.4, -60); break;
      case 'ice': for (let i = 0; i < 9; i++) { const t = (i - 4) / 4, h = H * 0.6 * rise * (1 - Math.abs(t) * 0.55) * (0.8 + ((i * 7) % 5) * 0.06); ctx.globalAlpha = fo; rimg(ctx, crystS(P[1], P[3]), x + t * W * 0.45, y + 6 * z, t * 0.5, h * 0.36, h, 0.5, 1); }
        ctx.globalAlpha = 0.6 * fo; ctx.drawImage(puffS('#e6f4ff', 0), x - W * 0.9, y - W * 0.5, W * 1.8, W * 0.6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#e8f8ff', x, y - H * 0.25 * rise, W * 0.6, 0.3 * fo);
        if (Math.random() < this._dt * 20) this.sp('smoke', e.x + (Math.random() - 0.5) * e.w, -20, (Math.random() - 0.5) * 80, -20, 0.9, '#e6f4ff', 18, 0); break;
      case 'wind': this.funnel(ctx, x, y, W * 1.3, H * rise, '#dfe8e2', T * 1.4, 0.38 * fo, P); break;
      case 'earth': { const sh = 1 - Math.max(0, u - 0.7) / 0.3, cc = P[2]; ctx.globalAlpha = sh; for (let k = 0; k < 4; k++) { const hh = H * 0.62 * rise * [0.55, 1, 0.78, 0.45][k]; rimg(ctx, spireS(cc, k % 3), x + (k - 1.5) * W * 0.26, y + 2 * z, (k - 1.5) * 0.16, hh * 0.42, hh, 0.5, 1); } ctx.globalAlpha = 1; break; }
      case 'water': { const h = H * rise * fo, ww = W * 0.5 * (1 + Math.sin(T * 20) * 0.05); ctx.globalAlpha = 0.6; rimg(ctx, beamS(P[2]), x, y, -Math.PI / 2, h, ww * 1.4, 0, 0.5); for (let i = 0; i < 8; i++) { const t = ((T * 1.6 + i / 8) % 1), R2 = ww * (0.6 + t * 0.6); ctx.globalAlpha = 0.45 * (1 - t * 0.5); rimg(ctx, puffS('#c4e4f6', i & 3), x + Math.sin(i * 2 + T * 6) * ww * 0.2, y - t * h, T + i, R2 * 2, R2 * 1.4, 0.5, 0.5); }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; rimg(ctx, beamS(P[1]), x, y, -Math.PI / 2, h, ww * 0.6, 0, 0.5); ctx.globalAlpha = 1; glow(ctx, P[1], x, y - h, ww * 0.9, 0.5 * fo);
        if (Math.random() < this._dt * 50) this.sp('drop', e.x + (Math.random() - 0.5) * e.w * 0.5, -h / z, (Math.random() - 0.5) * 400, -100 - Math.random() * 200, 0.7, P[1], 2.2, 1400); break; }
      case 'dark': { const h = H * rise; for (let i = 0; i < 10; i++) { const t = ((T * 0.8 + i / 10) % 1), R2 = W * (0.55 + t * 0.5); ctx.globalAlpha = 0.6 * fo * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.9 + 0.2); rimg(ctx, puffS(P[3], i & 3), x + Math.sin(i * 2.4 + T * 3) * W * 0.18, y - t * h, T * 0.5 + i, R2 * 2, R2 * 1.5, 0.5, 0.5); }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * fo; rimg(ctx, beamS(P[2]), x, y, -Math.PI / 2, h, W * 0.7, 0, 0.5); ctx.globalAlpha = 1;
        if (Math.random() < this._dt * 30) this.sp('wisp', e.x + (Math.random() - 0.5) * e.w * 0.6, -Math.random() * h / z, (Math.random() - 0.5) * 40, -80, 0.7, P[3], 16, 0); break; }
      case 'light': { const h = H * 1.4 * rise; ctx.globalAlpha = fo * 0.7; rimg(ctx, beamS(P[1]), x, y, -Math.PI / 2, h, W * 1.1, 0, 0.5); ctx.globalAlpha = fo * 0.35; for (let i = 0; i < 5; i++) rimg(ctx, rayS(P[1]), x, y - 4 * z, -Math.PI / 2 + (i - 2) * 0.35, W * (1.2 + (i % 2) * 0.6) * rise, W * 0.12, 0, 0.5); ctx.globalAlpha = 1; glow(ctx, P[1], x, y - 10 * z, W * 0.8, 0.6 * fo);
        if (Math.random() < this._dt * 30) this.sp('mote', e.x + (Math.random() - 0.5) * e.w, -10, 0, -200 - Math.random() * 200, 0.7, P[1], 1.6, 0); break; }
      case 'venom': { const h = H * 0.8 * rise * fo; for (let i = 0; i < 9; i++) { const t = ((T * 0.9 + i / 9) % 1), R2 = W * (0.5 + t * 0.6); ctx.globalAlpha = 0.5 * (1 - t * 0.7); rimg(ctx, puffS(i % 2 ? P[2] : P[3], i & 3), x + Math.sin(i * 2.4 + T * 3) * W * 0.2, y - t * h, T + i, R2 * 2, R2 * 1.5, 0.5, 0.5); }
        for (let i = 0; i < 6; i++) { const ph = (T * 1.4 + i / 6) % 1, R2 = (5 + (i % 3) * 4) * z * (0.6 + ph); ctx.globalAlpha = (1 - ph) * fo * 0.8; ctx.drawImage(bubS(P[1]), x + Math.sin(i * 2.4 + T * 3) * W * 0.3 - R2, y - ph * h - R2, R2 * 2, R2 * 2); } ctx.globalAlpha = 1; break; }
      case 'blood': for (let i = 0; i < 7; i++) { const t = (i - 3) / 3, h = H * 0.55 * rise * (1 - Math.abs(t) * 0.45); ctx.globalAlpha = fo; rimg(ctx, crystS(P[2], P[3]), x + t * W * 0.42, y + 6 * z, t * 0.55, h * 0.3, h, 0.5, 1); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, P[1], x, y - 30 * z, W * 0.6, 0.35 * fo); break;
      default: { const h = H * rise; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fo * 0.7; rimg(ctx, beamS(P[2]), x, y, -Math.PI / 2, h, W * 0.9, 0, 0.5); ctx.globalAlpha = 1; for (let i = 0; i < 3; i++) { const ph = (T * 2 + i / 3) % 1; glow(ctx, P[1], x + Math.sin(T * 6 + i * 2) * W * 0.25, y - ph * h, 10 * z, (1 - ph) * fo * 0.7); } }
    } },
  drawNova(ctx, e, WX, WY, z, u, q) { const I = e.I, P = I.P, el = I.el, x = WX(e.x), y = WY(e.y), R = e.r * z * easeO(u) * (I.max ? 1.05 : 1), T = this.time, sd = e.x, gy = WY(0), dc = hexOf(this.dustC());
    // bộc phá: chớp lõi ngắn, sóng khí mềm lan ra (méo, mỏng dần), vòng bụi sát đất
    ctx.globalCompositeOperation = 'lighter'; if (u < 0.25) glow(ctx, P[1], x, y, e.r * z * 0.5, (1 - u / 0.25) * 0.7);
    glow(ctx, e.red ? '#c83a3a' : P[2], x, y, R * 0.9, q * 0.25); ctx.globalAlpha = q * q * 0.55; ctx.drawImage(ringS(e.red ? '#ff8a8a' : P[1]), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = q * 0.3; ctx.drawImage(ringS(e.red ? '#ff5a5a' : P[2]), x - R * 0.82, y - R * 0.82, R * 1.64, R * 1.64);
    ctx.globalCompositeOperation = 'source-over'; { const Rg = e.r * z * easeO(Math.min(1, u * 1.3)); ctx.globalAlpha = q * 0.6; ctx.drawImage(ringS(dc), x - Rg, gy - Rg * 0.12, Rg * 2, Rg * 0.24); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, rr = (16 + (k % 3) * 6) * z * (0.6 + u); ctx.globalAlpha = q * 0.45; ctx.drawImage(puffS(dc, k & 3), x + Math.cos(a) * Rg - rr, gy + Math.sin(a) * Rg * 0.12 - rr * 0.9, rr * 2, rr * 1.3); } }
    ctx.globalAlpha = 1; if (e.red) return; const n = el === 'fire' ? (this.quality ? 18 : 12) : 10;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (sd % 1) * 3, cx = x + Math.cos(a) * R * 0.92, cy = y + Math.sin(a) * R * 0.92;
      switch (el) {
        case 'fire': { // mặt lửa cuộn: cụm cầu lửa nở ra theo sóng, nguội dần thành khói
          const B = (18 + (i % 3) * 7) * z * (0.6 + u * 0.9) * I.K; ctx.globalAlpha = q * 0.5; rimg(ctx, puffS('#2e2426', i & 3), cx - Math.cos(a) * B * 0.5, cy - Math.sin(a) * B * 0.5 - B * 0.3, a, B * 2.2, B * 2, 0.5, 0.5);
          ctx.globalAlpha = Math.min(1, q * 1.4) * 0.8; rimg(ctx, fireBallS(u < 0.3 ? 0 : u < 0.6 ? 1 : 2, i), cx, cy, a + T, B * 2, B * 2, 0.5, 0.5); ctx.globalAlpha = 1; break; }
        case 'ice': cryst(ctx, I, x + Math.cos(a) * R * 0.75, y + Math.sin(a) * R * 0.75, a, (34 + (i % 2) * 22) * z * Math.min(1, q * 2), Math.min(1, q * 2)); break;
        case 'light': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * 0.4; rimg(ctx, rayS(P[1]), x, y, a, R * (1 + (i % 2) * 0.3), 7 * z, 0, 0.5); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; break;
        case 'dark': case 'venom': case 'wind': case 'water': { const c2 = el === 'dark' ? P[3] : el === 'venom' ? P[2] : el === 'water' ? '#b8dcf0' : '#e2ebe4', rr = (el === 'dark' ? 20 + (i % 3) * 8 : 30 + (i % 3) * 10) * z;
          if (el === 'dark') { ctx.globalAlpha = Math.min(1, q * 1.6) * 0.85; rimg(ctx, rayS('#0c0614'), x + Math.cos(a) * R * 1.05, y + Math.sin(a) * R * 1.05, a + Math.sin(T * 4 + i) * 0.35, R * 0.75, (7 + (i % 3) * 3) * z, 1, 0.5); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * 0.5; rimg(ctx, rayS(P[1]), x + Math.cos(a) * R * 1.02, y + Math.sin(a) * R * 1.02, a + Math.sin(T * 4 + i) * 0.35, R * 0.55, 1.5 * z, 1, 0.5); ctx.globalCompositeOperation = 'source-over'; } // hắc khí: xúc tu khói đen vươn ra, mép loé tím
          ctx.globalAlpha = q * (el === 'dark' ? 0.5 : 0.4); rimg(ctx, puffS(c2, i & 3), cx, cy, a + u * 2, rr * 2, rr * 1.4, 0.5, 0.5); ctx.globalAlpha = 1;
          if (el === 'water' && i % 2) { ctx.globalAlpha = q * 0.8; ctx.drawImage(bubS(P[1]), cx - 6 * z, cy - 6 * z, 12 * z, 12 * z); ctx.globalAlpha = 1; } break; }
        case 'blood': ctx.globalAlpha = Math.min(1, q * 2); rimg(ctx, crystS(P[2], P[3]), x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7, a + Math.PI / 2, 14 * z, 46 * z, 0.5, 1); ctx.globalAlpha = 1; break;
        case 'earth': if (i % 2) { ctx.globalAlpha = Math.min(1, q * 2); rimg(ctx, rockS(i % 3, P[2]), cx, cy, a + u * 4, 24 * z, 24 * z, 0.5, 0.5); ctx.globalAlpha = 1; } break;
      } }
    if (el === 'earth' || el === 'fire' || el === 'ice') { const Rg = e.r * z * easeO(Math.min(1, u * 1.3));
      for (let sd2 = -1; sd2 <= 1; sd2 += 2) for (let k = 0; k < 3; k++) { const gx = x + sd2 * Rg * (0.45 + k * 0.25), h = (78 - k * 16) * z * Math.min(1, q * 2) * I.K;
        if (el === 'earth') rimg(ctx, spireS(P[2], k), gx, gy + 3 * z, sd2 * 0.25, h * 0.45, h, 0.5, 1);
        else if (el === 'ice') rimg(ctx, crystS(P[1], P[3]), gx, gy + 4 * z, sd2 * 0.3, h * 0.36, h, 0.5, 1);
        else { ctx.globalAlpha = Math.min(1, q * 1.6) * 0.9; rimg(ctx, flameS(P[1], P[2]), gx, gy + 2, Math.sin(T * 18 + k) * 0.1, h * 0.5, h * 1.1, 0.5, 50 / 64); ctx.globalAlpha = 1; } } }
    if (el === 'bolt') { ctx.globalCompositeOperation = 'lighter'; const r = srandF(((T * 24) | 0) + 3); for (let i = 0; i < 6; i++) { const a = r() * TAU; boltDraw(ctx, r, x, y, x + Math.cos(a) * R, y + Math.sin(a) * R, 1.1, P[2], q, 4); } }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; },
  drawSkHit(ctx, e, WX, WY, z, u, q) { const I = e.I, P = I.P, el = I.el, x = WX(e.x), y = WY(e.y), s = e.s * z, R = 52 * s * (0.4 + easeO(u) * 0.8); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, P[2], x, y, R * 1.1, q * 0.38); glow(ctx, el === 'dark' ? P[1] : '#fff8ec', x, y, 14 * s * q, q * 0.6); this.skLight(e.x, e.y, 110 * e.s, P[1], q * q * (el === 'dark' ? 0.4 : 1));
    if (u < 0.45 && e.s > 0.95) { const k2 = 1 - u / 0.45, Rw = s * (24 + 80 * easeO(u / 0.45)); ctx.globalAlpha = k2 * k2 * 0.45; ctx.drawImage(ringS(P[1]), x - Rw, y - Rw * 0.9, Rw * 2, Rw * 1.8); ctx.globalAlpha = 1; } // sóng xung kích mảnh lan nhanh
    switch (el) {
      case 'fire': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { const a = e.a + i / 6 * TAU; tongue(ctx, P, x + Math.cos(a) * R * 0.25, y + Math.sin(a) * R * 0.25, a, R * 0.8 * q + 8 * s, 0.85 * q); } ctx.globalAlpha = q * 0.5; ctx.drawImage(puffS('#2e2426', 1), x - R * 0.7, y - R * 1.1, R * 1.4, R * 1.2); break;
      case 'ice': ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { const a = e.a + i * 1.7; cryst(ctx, I, x + Math.cos(a) * 8 * s, y + Math.sin(a) * 8 * s, a, (i % 2 ? 12 : 20) * s * Math.min(1, u * 6), Math.min(1, q * 2.5)); } ctx.globalAlpha = q * 0.55; ctx.drawImage(puffS('#e6f4ff', 2), x - R, y - R * 0.7, R * 2, R * 1.4); break;
      case 'bolt': { const r = srandF(e.a * 100 + ((u * 24) | 0)); for (let i = 0, n = e.s > 0.95 ? 6 : 3; i < n; i++) { const a = r() * TAU, L = R * (0.9 + r() * 1.1); boltDraw(ctx, r, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, i < 2 ? 1.5 : 0.9, P[2], q, i < 2 ? 5 : 3); } if (u < 0.3) { const gy = WY(0); if (gy - y < 260 * z) boltDraw(ctx, r, x, y, x + (r() - 0.5) * 60 * z, gy, 1.2, P[2], 1 - u / 0.3, 5); } glow(ctx, '#ffffff', x, y, 22 * s * q, q * 0.7); break; }
      case 'wind': case 'earth': case 'water': case 'dark': case 'venom': { const c2 = el === 'earth' ? hexOf(this.dustC()) : el === 'water' ? '#b8dcf0' : el === 'dark' ? P[3] : el === 'venom' ? P[2] : '#e2ebe4'; ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 5; i++) { const a = e.a + i / 5 * TAU, rr = R * (0.4 + u * 0.7), B = R * (0.5 + (i % 2) * 0.2); ctx.globalAlpha = q * (el === 'dark' ? 0.7 : 0.5); rimg(ctx, puffS(c2, i & 3), x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8, a, B * 2, B * 1.5, 0.5, 0.5); }
        if ((el === 'water' || el === 'venom') && !e.sp) { e.sp = 1; const R0 = Math.random; for (let i = 0; i < (this.quality ? 9 : 4); i++) { const a = e.a + (R0() - 0.5) * 2.4 - Math.PI / 2 * 0.3, v = 160 + R0() * 380; this.sp('drop', e.x, e.y, Math.cos(a) * v, Math.sin(a) * v - 120, 0.45 + R0() * 0.3, P[1], 1.6 + R0() * 1.8, 1300); } }
        if (el === 'dark') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * 0.4; ctx.drawImage(ringS(P[1]), x - R * 0.6, y - R * 0.6, R * 1.2, R * 1.2); } break; }
      case 'light': ctx.globalAlpha = q * 0.45; for (let i = 0; i < 6; i++) rimg(ctx, rayS(P[1]), x, y, e.a + i * Math.PI / 3, R * (i % 2 ? 0.9 : 1.4), 5 * s, 0, 0.5); break;
      case 'blood': { // huyết: màn sương máu sẫm + tia máu bắn theo hướng đòn rồi rơi (không còn ngôi sao gai đỏ)
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = q * 0.55; rimg(ctx, puffS(P[3], 2), x + Math.cos(e.a) * R * 0.3, y, e.a, R * 1.5, R * 1.1, 0.5, 0.5); ctx.globalAlpha = q * 0.35; rimg(ctx, puffS(P[2], 1), x, y, -e.a, R, R * 0.8, 0.5, 0.5);
        ctx.globalAlpha = Math.min(1, q * 2); for (let i = 0; i < 4; i++) rimg(ctx, rayS(P[2]), x, y, e.a + (i - 1.5) * 0.35, R * (0.6 + i % 2 * 0.4) * Math.min(1, u * 5), 3.2 * s, 0, 0.5);
        if (!e.sp) { e.sp = 1; const R0 = Math.random; for (let i = 0; i < (this.quality ? 10 : 5); i++) { const a = e.a + (R0() - 0.5) * 1.6, v = 140 + R0() * 360; this.sp('drop', e.x, e.y, Math.cos(a) * v, Math.sin(a) * v - 100, 0.5 + R0() * 0.3, i % 2 ? P[2] : P[3], 1.6 + R0() * 2, 1500); } } break; }
      default: ctx.globalAlpha = q * 0.4; ctx.drawImage(ringS(P[1]), x - R * 0.8, y - R * 0.8, R * 1.6, R * 1.6); ctx.globalAlpha = q * 0.45; for (let i = 0; i < 4; i++) rimg(ctx, rayS(P[0]), x, y, e.a + i * Math.PI / 2, R * 0.9, 4 * s, 0, 0.5);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; },
  // hào quang chiêu bổ trợ theo chiêu đã dùng (Thần Tốc Lôi Thể: điện; Bát Môn: hơi xanh; Cự Nhân: hơi nóng)
  // vẽ sẵn ảnh hiệu ứng của mọi chiêu đấu sĩ đang mang (đầu trận / khi có người mới vào) → lần tung chiêu đầu không khựng
  warmSk(b) { const W = this._warmed || (this._warmed = new Set()), ids = []; for (const f of b.f) for (const id of f.skills || []) if (id && !W.has(id)) { W.add(id); ids.push(id); } if (!ids.length) return; const Q = this._wq || (this._wq = []); Q.push(() => vfxWarmSk(ids));
    for (const id of ids) { const I = skInfo(id); if (!I) continue; const P = I.P; Q.push(() => { bloomS(P[1]); bloomS(P[2]); }, () => ringS(P[1]), () => rayS(P[1]), () => rayS(P[0]), () => starS(hexOf(P[1])));
      Q.push(() => { switch (I.el) { case 'fire': for (let v = 0; v < 4; v++) flameS(P[0], P[2]); for (let v = 0; v < 4; v++) flameS(P[1], P[2]); for (let v = 0; v < 4; v++) flameS(P[1], '#c43c14'); break; case 'ice': for (let v = 0; v < 3; v++) crystS(P[1], P[3]); break; case 'dark': for (let v = 0; v < 4; v++) puffS(P[3], v); break;
        case 'earth': for (let v = 0; v < 3; v++) rockS(v, P[2]); break; case 'water': case 'venom': bubS(P[1]); break; default: for (let v = 0; v < 4; v++) flameS(P[1], P[2]); } });
      // ảnh nặng của chiêu mới (dải chưởng có cấu trúc, khối chất lỏng): xếp hàng vẽ dần theo lát thời gian trong lúc mở màn → lần tung đầu không khựng
      const S = SKILL[id], k = S && S.p && S.p.k, A = I.anime, c1 = A === 'cero' ? '#c8203a' : P[2], c2 = A === 'cero' ? '#ff8a9a' : P[1];
      if (k === 'beam') { prepBeam(c1, c2, P[0], I.el === 'dark' || A === 'cero' ? (A === 'cero' ? '#2a0410' : P[3]) : null); vfxQueue(() => beamCapS(c1, 5.5)); vfxQueue(() => beamCapS(I.el === 'dark' || A === 'cero' ? (A === 'cero' ? '#3a0410' : P[3]) : c2, 9)); vfxQueue(() => rippleS()); vfxQueue(() => scorchS(0)); vfxQueue(() => scorchS(1)); vfxQueue(() => emberLineS(c1));
      }
      if (I.el === 'water' || I.el === 'venom' || I.el === 'blood') prepMass(P[2], P[3], P[1], I.el === 'water' ? P[2] : P[3]); } },
  warmRun() { const Q = this._wq; if (!Q || !Q.length) return; const t = performance.now(); do Q.shift()(); while (Q.length && performance.now() - t < 4); },
  skAura(ctx, f, x, y, s) { const id = this.fsk && this.fsk.get(f.id), I = skInfo(id); if (!I || !(f.fx.aura || f.fx.titan)) return false; const A = I.anime, T = this.time, P = I.P;
    if (A === 'godspeed') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#bfe0ff', x, y - 80 * s, 70 * s, 0.22); const r = srandF((T * 20) | 0); for (let i = 0; i < 3; i++) { const y0 = y - r() * 150 * s, x0 = x + (r() - 0.5) * 70 * s; boltDraw(ctx, r, x0, y0, x0 + (r() - 0.5) * 60 * s, y0 - (20 + r() * 40) * s, 0.9, '#9ac0ff', 0.85, 3); } ctx.restore(); return true; }
    if (A === 'gates') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#7cf29a', x, y - 80 * s, 90 * s, 0.35); for (let i = 0; i < 6; i++) { const ph = (T * 1.6 + i / 6) % 1; tongue(ctx, P, x + Math.sin(i * 2.3) * 30 * s, y - ph * 40 * s, -Math.PI / 2 + Math.sin(T * 8 + i) * 0.2, (90 + (i % 3) * 30) * s * (1 - ph * 0.5), 0.45 * (1 - ph)); } ctx.restore();
      if (Math.random() < 0.4) this.sp('smoke', f.x + (Math.random() - 0.5) * 40, f.y - Math.random() * 140, 0, -80, 0.6, '#c8ffd8', 10, 0); return true; }
    return false; }
});

// ==================== Đợt 6: đòn chân, tầm đòn cao / giữa / thấp, ném, lăn dậy ====================
// Màu tầm đòn (dùng chung cho nhãn sai thế thủ và ánh báo trước của đòn): thấp = lam lạnh, bổ từ trên = hổ phách.
const LV_C = { low: '#8fd4ff', oh: '#ffbe5c' };
Object.assign(Scene.prototype, {
  // sự kiện mới của lõi; trả về true = đã xử lý xong (bỏ qua xử lý chung)
  // va kiếm: hai lưỡi đập nhau – loé sao chói ở điểm chạm, vệt chéo hai lưỡi, sóng khí dẹt lan ngang, hai chùm tia thép nóng
  // bắn về hai phía (bên thua bị gạt văng: tia lệch hẳn về phía người đó), vài than hồng rơi chậm
  clashFx(e, b) { const R = Math.random, q = this.quality, A = b && b.f.find((f) => f.id === e.a), B = b && b.f.find((f) => f.id === e.b), x = e.x, y = e.y, w = !!e.win;
    // thép chạm thép: loé ngắn gọn (2–3 khung), hai lưỡi bắt chéo, vành khí méo rất mờ; chùm tia nóng bắn theo hướng trượt của hai lưỡi
    this.fx.push({ t: 'flare', x, y, life: 0.15, l0: 0.15, r: w ? 78 : 64, a: (R() - 0.5) * 0.5, c: '#ffe2b0' }); this.fx.push({ t: 'xcross', x, y, life: 0.13, l0: 0.13, a: (R() - 0.5) * 0.3 });
    this.fx.push({ t: 'dring', x, y, life: 0.3, l0: 0.3, r: w ? 120 : 100 }); this.fx.push({ t: 'impact', x, y, life: 0.08, l0: 0.08, s: 1.15, a: -Math.PI / 2, c: '#fff2dc' });
    const lo = w ? (e.win === e.a ? B : A) : null;
    for (const F of [A, B]) { if (!F) continue; const dir = Math.sign(F.x - x) || 1, n = Math.round((q ? 14 : 7) * (lo ? (F === lo ? 1.5 : 0.5) : 1));
      for (let i = 0; i < n; i++) { const fast = i % 4 === 0, a = (dir > 0 ? -0.42 : Math.PI + 0.42) + (R() - 0.5) * (fast ? 0.6 : 1.4), v = fast ? 900 + R() * 600 : 300 + R() * 520; this.sp('spark', x, y, Math.cos(a) * v, Math.sin(a) * v - 60, fast ? 0.07 + R() * 0.05 : 0.2 + R() * 0.3, i % 3 ? '#ffc070' : '#fff6e0', 1, 1700); } }
    // xỉ thép: vài hạt nặng rơi xuống, nảy trên sàn rồi tắt
    for (let i = 0; i < (q ? 5 : 2); i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.2, v = 160 + R() * 260; this.sp('spark', x, y, Math.cos(a) * v, Math.sin(a) * v, 0.55 + R() * 0.35, '#ffb060', 1, 1500); }
    for (let i = 0; i < (q ? 4 : 2); i++) this.sp('ember', x + (R() - 0.5) * 10, y, (R() - 0.5) * 160, -60 - R() * 120, 0.5 + R() * 0.4, R() < 0.5 ? '#ffb060' : '#ffe0a0', 1.1, 420);
    this.punch(x, y, w ? 0.045 : 0.035); this.shake = Math.max(this.shake, w ? 3.5 : 2.5); this.flash = Math.max(this.flash, 0.03); this.flashC = '#fff0d8'; },
  // thời tiết chạm đòn: mưa → nước trên áo bắn tung thành tia + hơi sương; tuyết → bụi tuyết bung trắng + hạt tuyết văng
  wxHit(x, y, d, pw, tf) { if (!this.quality) return; let W = this._wxk; if (!W || W.m !== this.mapId) { const V = VIS[this.mapId] || {}, am = (V.amb || []).map((a) => a[0]); W = this._wxk = { m: this.mapId, rain: am.includes('rain') || am.includes('drizzle') || (V.wet || 0) > 0.3, snow: am.includes('snow') || this.mapId === 'snow' }; }
    if (!W.rain && !W.snow) return; const R = Math.random, k = Math.min(1.6, 0.6 + pw * 0.35);
    if (W.rain) { for (let i = 0; i < Math.round(7 * k); i++) { const a = (d > 0 ? -0.5 : Math.PI + 0.5) + (R() - 0.5) * 1.8, v = 180 + R() * 420; this.sp('drop', x + (R() - 0.5) * 14, y + (R() - 0.5) * 30, Math.cos(a) * v, Math.sin(a) * v - 80, 0.4 + R() * 0.3, i % 3 ? '#cfdcec' : '#eef4fa', 1 + R() * 1.2, 1500); }
      this.sp('smoke', x + d * 8, y, d * 60, -20, 0.5, '#c8d2de', 12 + 8 * k, 0);
      if (tf && tf.ground) for (let i = 0; i < 4; i++) this.sp('drop', tf.x + (R() - 0.5) * 40, -2, (R() - 0.5) * 160 + d * 60, -140 - R() * 160, 0.35, '#d8e4f0', 1, 1500); }
    if (W.snow) { for (let i = 0; i < 2; i++) this.sp('smoke', x + d * (6 + i * 10), y + (R() - 0.5) * 20, d * (50 + R() * 60), -20 - R() * 20, 0.6 + R() * 0.3, '#f4f8fc', 12 + 10 * k, 0);
      for (let i = 0; i < Math.round(6 * k); i++) { const a = (d > 0 ? -0.6 : Math.PI + 0.6) + (R() - 0.5) * 2, v = 80 + R() * 220; this.sp('mote', x, y + (R() - 0.5) * 30, Math.cos(a) * v, Math.sin(a) * v - 40, 0.7 + R() * 0.5, '#ffffff', 1.4 + R(), 260); }
      if (tf && tf.ground) for (let i = 0; i < 3; i++) this.sp('fdust', tf.x + (R() - 0.5) * 30, -1, (R() - 0.5) * 200, -6 - R() * 20, 0.6, '#f0f4f8', 8 + R() * 6, 0); } },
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
    ctx.font = CALL_F(sz); if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(sz * 0.12) + 'px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const tw = ctx.measureText(s).width, ph = sz * 1.35;
    ctx.fillStyle = 'rgba(10,8,16,0.62)'; ctx.fillRect(-tw / 2 - 7, -ph / 2, tw + 14, ph); ctx.fillStyle = t.c; ctx.fillRect(-tw / 2 - 7, t.lv === 'low' ? ph / 2 - 2 : -ph / 2, tw + 14, 2); ctx.fillRect(-tw / 2 - 7, -ph / 2, 2.5, ph);
    ctx.fillStyle = t.c; ctx.fillText(s, 1, 1); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore(); },
  // nhãn giao tranh thống nhất (va kiếm, trừng phạt, nhử đòn, đỡ hoàn hảo, phá thủ, phản đòn…): cùng họ chữ/độ đậm/giãn chữ với HUD,
  // tấm nền tối xiên mảnh, vạch màu nhận diện bên trái + gạch chân mở dần; bật nhẹ khi vào, trôi lên rất ít, mờ khi ra
  drawCall(ctx, t, s, x, y, zs) { const L0 = t.l0 || 1.1, el = L0 - t.life, a = Math.min(1, t.life * 4) * Math.min(1, el * 14), pop = 1 + Math.max(0, 0.08 - el) * 2.2, sz = Math.max(12, Math.round(Math.min(17, t.sz * 0.86) * zs * pop)), c = toneC(t.c || '#ece4d2');
    y -= Math.min(1, el * 4) * 12; const sl = (1 - Math.min(1, el * 9)) * 10; ctx.save(); ctx.globalAlpha = a; ctx.translate(x - sl, y); ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.font = CALL_F(sz); if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(sz * 0.14) + 'px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const tw = ctx.measureText(s).width, ph = sz * 1.5, pw = tw + 18;
    ctx.fillStyle = 'rgba(10,8,14,0.6)'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); ctx.fillStyle = c; ctx.fillRect(-pw / 2, -ph / 2, 2.5, ph); ctx.globalAlpha = a * 0.7; ctx.fillRect(-pw / 2, ph / 2 - 1, pw * Math.min(1, el * 5), 1);
    ctx.globalAlpha = a; ctx.fillStyle = '#f2ece2'; ctx.fillText(s, 2, 1); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore(); },
  // hình vẽ các hiệu ứng mới; trả về true nếu đã vẽ
  cbFx(ctx, e, WX, WY, z, u, q, b) {
    switch (e.t) {
      case 'flare': { // sao loé 4 cánh (ảnh vẽ sẵn) bật to rồi co nhanh + quầng
        const x = WX(e.x), y = WY(e.y), g = u < 0.18 ? u / 0.18 : 1, R = e.r * z * (0.55 + g * 0.45) * (1 - Math.max(0, u - 0.18) * 0.55); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.pow(q, 1.4) * 0.55; ctx.drawImage(bloomS(hexOf(e.c)), x - R * 0.9, y - R * 0.9, R * 1.8, R * 1.8); ctx.globalAlpha = Math.pow(q, 1.2); rimg(ctx, starS(hexOf(e.c)), x, y, e.a || 0, R * 2, R * 2, 0.5, 0.5); return true; }
      case 'xcross': { // hai lưỡi bắt chéo: hai vệt sáng mảnh cắt nhau, kéo dài rồi tắt
        const x = WX(e.x), y = WY(e.y), L = 96 * z * (0.5 + easeO(u) * 0.6); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q * 0.75;
        for (const sg of LA1_scene) rimg(ctx, beamS('#fff0d8'), x, y, e.a + sg * 0.62, L, 5 * z * q + 1, 0.5, 0.5); return true; }
      case 'clashW': { // sóng khí dẹt lan ngang mặt đất-ngực: vành elip mỏng
        const x = WX(e.x), y = WY(e.y), R = e.r * z * (0.25 + easeO(u) * 0.95); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * q * 0.5; ctx.drawImage(ringS('#fff0dc'), x - R, y - R * 0.38, R * 2, R * 0.76);
        ctx.globalAlpha = q * q * 0.22; ctx.drawImage(ringS('#ffd8a0'), x - R * 0.6, y - R * 0.6, R * 1.2, R * 1.2); return true; }
      case 'dring': { // vành khí bị nén (giả khúc xạ): cặp vành sáng/tối lệch nhau rất mỏng, nở nhanh rồi tan – gợi méo không khí, không phải vòng màu
        const x = WX(e.x), y = WY(e.y), g = easeO(u), R = e.r * z * (0.22 + g * 0.85), k = q * q; if (k < 0.02) return true;
        const fl = e.fl || 0.86; ctx.globalAlpha = k * 0.24; ctx.drawImage(ringS('#2a2018'), x - R * 0.93, y - R * fl * 0.93, R * 1.86, R * fl * 1.86);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * 0.24; ctx.drawImage(ringS('#fff4e6'), x - R, y - R * fl, R * 2, R * fl * 2); return true; }
      case 'whiffS': { // vệt khí bị xé (chém hụt): cung mảnh, mờ, mở về hướng vung
        const x = WX(e.x), y = WY(e.y), d = e.d || 1, r = 52 * z * e.s * (0.85 + easeO(u) * 0.35); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let k = 0; k < 2; k++) { ctx.strokeStyle = ra('#f4eee2', q * (0.26 - k * 0.1)); ctx.lineWidth = (2.2 - k) * Math.max(0.8, z) * q + 0.4; ctx.beginPath(); const a0 = d > 0 ? -1.1 : Math.PI - 0.5, a1 = d > 0 ? 0.5 : Math.PI + 1.1; ctx.arc(x - d * (34 + k * 8) * z, y + k * 6 * z, r - k * 10 * z, a0 + u * 0.4 * d, a1 + u * 0.4 * d); ctx.stroke(); }
        return true; }
      case 'feintS': { const f = b && b.f.find((g) => g.id === e.f), x = WX(f ? f.x + f.face * 30 * f.sc : e.x), y = WY(f ? f.y - 104 * f.sc : e.y), R = 44 * z * (1.3 - easeO(u) * 0.95), k = Math.sin(u * Math.PI);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * 0.4; ctx.drawImage(ringS('#e8e2d4'), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = k * 0.25; ctx.drawImage(bloomS('#e8dcc8'), x - R * 0.4, y - R * 0.4, R * 0.8, R * 0.8); return true; }
      case 'pline': { // nét dồn lực toả tròn (trừng phạt): ngắn, mảnh, chỉ vài khung
        const x = WX(e.x), y = WY(e.y), r = srandF(e.seed | 0), g = easeO(u); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q * 0.5;
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r() * 0.5, r0 = (34 + g * 40) * z, L = (40 + r() * 50) * z * (1 - u * 0.5); rimg(ctx, rayS('#ffe8c8'), x + Math.cos(a) * r0, y + Math.sin(a) * r0, a, L, 2.2 * z, 0, 0.5); } return true; }
      case 'defl': { // gạt đòn: cung sáng quét lệch lên – lưỡi đối phương bị hất văng
        const x = WX(e.x), y = WY(e.y), d = e.d || 1, g = easeO(Math.min(1, u * 1.6)), r = 48 * z; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const a0 = d > 0 ? 0.6 : Math.PI - 0.6, sw = -d * 1.9 * g; ctx.strokeStyle = ra('#e8f4ff', q * 0.85); ctx.lineWidth = 3 * z * q + 0.6; ctx.beginPath(); ctx.arc(x, y, r, Math.min(a0, a0 + sw), Math.max(a0, a0 + sw)); ctx.stroke();
        ctx.strokeStyle = ra('#ffffff', q); ctx.lineWidth = 1.2 * z; ctx.stroke(); return true; }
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

Object.assign(FX_BG, { dim: 1, rune: 1, pillarB: 1, bscorch: 1 });
export { TW };
