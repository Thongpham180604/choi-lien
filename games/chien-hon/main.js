// Chiến Hồn – vòng lặp chính, các chế độ đấu, HUD.
import { Battle, fighter, rng, hitbox, hurtbox, GUN_MUL } from './logic.js';
import { WEAPONS, SKILLS, SKILL, WEAPON, MAPS, MAP, CAMPAIGN, DIFF, COLORS, BEASTS, REGIONS } from './data.js';
import { Scene } from './scene.js';
import './skxfx.js'; // đợt 24: hình vẽ chiêu/vũ khí cơ chế mới
import { vfxIdle } from './vfx.js';
import { rgba, LOOKS, drawHuman, drawBeast, visOf, stepPose } from './paint.js';
import { J as PJ, solve as pSolve } from './pose.js';
import { Input, Touch, bindTouch, touchLayout } from './input.js';
import { sfx, music, impact, swingSfx, castSfx, musicMode, musicHint, moveSfx, foley } from './audio.js';
import { qAdd, mAdd, rankFoe, rankResult, tierOf, TIERS } from './quests.js';
import { matchEnd } from './progression.js';
import { S, persist, addGold, validLoad, playerSpec, grant, owns, campReward, campIndex, campTotal, campKey, campRecord, chapStars, CHEST_AT } from './state.js';
import * as RU from './rules.js';
import { MUI } from './modeui.js';
import * as XP from './exp.js'; // Viễn Chinh
import { drop as gearDrop, SETS as GSETS, itemLook } from './gear.js'; // trang bị rơi
import { closeOv as gearClose } from './gearui.js';
import { UI, drawFoot, drawTouchGlyph, mvName } from './ui.js';
import { Online } from './online.js'; // chơi online 1–1 (mỗi người một máy)
import { decay as netDecay } from './netsync.js';
import { iconCanvas, iconOfSkill, deEmoji, svgIcon, drawIcon } from './icons.js';
import { P3 } from './k3d/ui/p3.js'; // [w35-menu] menu 3D: trang chủ / xem trước / ảnh nhỏ (nạp lười)
import { HUD } from './k3d/ui/hud.js'; // [w33-ui] HUD trận bằng DOM kiểu bộ 3D (thanh xiên, combo, vòng hồi chiêu, lớp hình nút cảm ứng)
// Phiêu lưu (adv.js + advart.js ~130 KB) và Hướng dẫn (~32 KB) không cần cho menu → nạp sau (import động), tải sẵn lúc rảnh sau khi menu hiện
// → trang chủ phải tải/biên dịch ít mã hơn trước khi bấm được. Chạy offline bình thường: service worker đã lưu mọi file của game.
let Tut = null, Adventure = null;
const LAZY = { adv: () => import('./adv.js').then((m) => { Adventure = m.Adventure; }), tut: () => import('./tutorial.js').then((m) => { Tut = m.Tut; }) };
const lazyP = {}; let lazyTok = 0; // bấm liên tục khi đang tải: chỉ lần bấm cuối được vào
function lazy(k) { return lazyP[k] || (lazyP[k] = LAZY[k]().catch((e) => { lazyP[k] = null; throw e; })); }

const Hub = window.Hub; Hub.textInput = true;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let VW = 960, VH = 540, SC = 1, DPR = 1, resK = 1, drawn = false;
const scene = new Scene();
// ---------- đồ họa 3D (k3d/): Three.js + khung xương + đấu trường nạp lười ở trận đầu tiên; bản 2D (scene.js) giữ làm dự phòng ----------
// Cài đặt "Đồ họa: 3D / 2D cổ điển" = S.opt.r3d ('auto' | '3d' | '2d'). Tự động: 3D khi có WebGL2 và máy không quá yếu.
const V3 = { mod: null, view: null, p: null, fail: false, cv: null, hold: false, shown: false, t0: 0, ms: 0, err: null };
const veryWeak = () => !IOS && ((navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2);
let gl2C = null; const gl2 = () => { if (gl2C == null) { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); gl2C = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { gl2C = false; } } return gl2C; };
const r3dMode = () => S.opt.r3d || 'auto';
function want3() { if (V3.fail) return false; const m = r3dMode(); if (m === '2d') return false; if (!gl2()) return false; return m === '3d' || !veryWeak(); }
const on3 = () => !!(V3.view && G && G.kind !== 'demo' && want3());
function load3() { if (V3.view) return Promise.resolve(V3.view); if (V3.p) return V3.p; V3.t0 = performance.now();
  V3.p = Promise.all([import('./k3d/render3d/view3d.js').then((m) => m.loadParts().then(() => m)), loadR3()]).then(([m]) => { V3.mod = m; const c = V3.cv = document.createElement('canvas'); c.id = 'gl3'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;z-index:0'; cv.parentElement.insertBefore(c, cv); cv.style.position = 'relative'; cv.style.zIndex = '1';
    const b = G && G.b ? G.b : new Battle({ map: 'temple', rand: Math.random });
    V3.view = m.createView3D(c, b, { vis: scene.vis, wopts: wopts3, q: S.opt.q3 || 'auto', look: S.opt.look3 || 'vohiep', dev: { weak: weakDev(), ios: IOS, phone: PHONE }, sfx, map: b.map && b.map.id, kind: G && G.kind, intro: true });
    size3(); return V3.view.prep(); }).then(() => { if (!V3.view) return null; V3.ms = Math.round(performance.now() - V3.t0);
    // (đợt 36) bộ đệm HDR không dựng được / shader lỗi ngay lúc dựng → không để màn đen: về 2D
    if (V3.view.fbErr || V3.view.shaderErr) throw new Error('3D: ' + (V3.view.fbErr ? 'framebuffer ' + V3.view.fbErr : V3.view.shaderErr));
    return V3.view; })
    .catch((e) => { console.warn('[chien-hon] 3D tắt, dùng 2D', e); V3.err = String(e && e.message || e); V3.fail = true; V3.p = null; if (V3.view) { try { V3.view.dispose(); } catch (er) { /* */ } } if (V3.cv) { V3.cv.remove(); V3.cv = null; } V3.view = null; return null; });
  return V3.p; }
// (đợt 36) mất ngữ cảnh WebGL quá 4 s (máy thu hồi GPU, hết bộ nhớ) → bỏ 3D giữa trận, vẽ tiếp bằng 2D (trận không dừng). Lần mở game sau thử 3D lại.
function drop3(why) { console.warn('[chien-hon] 3D → 2D', why); V3.err = why; V3.fail = true; const v = V3.view; V3.view = null; V3.p = null; V3.shown = false; if (V3.cv) { V3.cv.style.display = 'none'; V3.cv.remove(); V3.cv = null; } try { if (v) v.dispose(); } catch (e) { /* */ } scene.view = null; drawn = false; if (G && G.b && scene.map) scene.setMap(scene.mapId, SC); }
// độ hiếm / hệ / rèn của vũ khí cho hình 3D (cùng nguồn với hào quang bản 2D: scene.gvis)
const wItem = (w) => { const G0 = S.gear; if (!w || !G0 || !G0.eq || !Array.isArray(G0.inv)) return null; const it = G0.inv.find((x) => x.u === G0.eq.wpn); return it && (it.b === w.id || it.b === w.base) ? it : null; };
function wopts3(f, w) { try { const g = scene.gvis(f, visOf(scene.vis, f)), o = { r: g.wr | 0, el: (w && w.el) || null }; const it = f.ctrl === 'human' && f.team === 0 ? wItem(w) : null; if (it) { o.vis = itemLook(it); o.r = it.r | 0; o.aw = it.aw || 0; o.ench = it.en || null; } return o; } catch (e) { return undefined; } }
function size3() { if (!V3.view) return; const box = cv.parentElement; V3.view.resize(box.clientWidth || 1, box.clientHeight || 1, window.devicePixelRatio || 1); }
// vào trận mà 3D chưa nạp: giữ trận (không chạy logic), vẽ màn chờ ngắn, nạp xong thì chạy tiếp từ đầu hiệp
function need3() { if (!want3() || V3.view || !G || G.kind === 'demo') return; V3.hold = true; load3().then(() => { V3.hold = false; last = 0; acc = 0; if (G && G.b && !V3.view) { G.b._r3n = 0; } }); }
// luật đánh 3D (k3d/core/rules3.js: thể lực, lách ngang, gạt đòn, luôn nhìn đối thủ – bật/tắt từng luật): nạp cùng mã 3D, hoặc riêng khi người chơi bật luật ở bản 2D
let R3M = null; const loadR3 = () => (R3M ? Promise.resolve(R3M) : import('./k3d/core/rules3.js').then((m) => (R3M = m)));
const rulesFor = (k, o, r3d) => (R3M ? R3M.rulesFor(k, o, r3d) : { st: false, side: false, par: o.par3 !== 0, face: false });
const ruleForced = () => S.opt.st3 === 1 || S.opt.side3 === 1 || S.opt.face3 === 1 || S.opt.par3 === 0;
// luật cho trận vừa tạo (mặc định theo chế độ, cài đặt S.opt.st3/side3/par3/face3 ghi đè). Mô-đun chưa nạp → thử lại ở bước logic sau
function rules3(b) { if (!b || b._r3 || b._r3n || !G || G.kind === 'demo') return b; if (!R3M) { if (want3() || ruleForced()) loadR3().catch(() => {}); else b._r3n = 1; return b; } const R = rulesFor(G.kind, S.opt, want3()); Input.side3 = !!R.side; if (R.st || R.side || !R.par || R.face) R3M.install3(b, R); else b._r3n = 1; return b; }
// đồ họa: tự động (gợi ý thiết bị → bậc khởi đầu, tụt khung → hạ dần, dư sức → nâng thận trọng) / cao / thấp; S.opt.quality giữ 0|1 cho mã cũ
const gfxMode = () => S.opt.gfx || (S.opt.quality === 0 ? 'low' : 'auto');
// (đợt 20) Safari iOS/iPadOS báo số nhân bị kẹp (2–4) để chống lấy dấu vân tay → trước đây mọi iPhone/iPad bị coi là máy yếu: vào trận ở bậc
// thấp nhất (tắt hiệu ứng, ~1,1× điểm ảnh → mờ) rồi mới nâng dần. Máy Apple chạy được trò này đều đủ mạnh → khởi đầu như điện thoại thường.
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const weakDev = () => !IOS && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3);
const PHONE = !!Hub.isTouch && Math.min(screen.width || 1e4, screen.height || 1e4) <= 600;
// thang chất lượng: [hiệu ứng 0|1, hệ số độ phân giải]. Tự động đi hết thang; Cao chỉ hạ độ phân giải; Thấp luôn tắt hiệu ứng
const LADDER = { auto: [[1, 1], [1, 0.85], [1, 0.72], [0, 0.72], [0, 0.6], [0, 0.5]], high: [[1, 1], [1, 0.85], [1, 0.72], [1, 0.6]], low: [[0, 1], [0, 0.85], [0, 0.72], [0, 0.6], [0, 0.5]] };
const ladder = () => LADDER[gfxMode()] || LADDER.auto;
// bậc khởi đầu: đã học từ lần chơi trước (S.opt.gfxLv) hoặc đoán theo máy (yếu → tắt hiệu ứng, điện thoại → bớt 15% điểm ảnh)
function startLv() { const L = ladder(), m = gfxMode(); if (m !== 'auto') return 0; const sv = S.opt.gfxLv; if (sv != null && sv >= 0) return Math.min(L.length - 1, Math.max(0, sv - 1)); return weakDev() ? 3 : PHONE ? 1 : 0; }
let qLv = 0;
function gfxQ() { const L = ladder(); return L[Math.min(qLv, L.length - 1)][0]; }
if (!S.opt.gfx) S.opt.gfx = S.opt.quality === 0 ? 'low' : 'auto';
qLv = startLv(); resK = ladder()[qLv][1];
scene.quality = S.opt.quality = gfxQ();

// nút cảm ứng theo cài đặt: phóng to/thu nhỏ quanh góc màn hình (S.opt.tbSz), độ đậm vẽ ở drawTouch (S.opt.tbA)
// co giãn quanh góc AN TOÀN (đã trừ tai thỏ/thanh home) → nút nhỏ lại không lấn vào vùng tai thỏ
// [w28] cỡ nút dùng chung toàn cổng game (Cài đặt nhanh của Hub / menu ☰ → "Cỡ nút", Core ctlK, biến CSS --ctl-k); cài đặt cũ tbSz của game được chuyển sang một lần
export function ctlK() { const C = window.Core || window.HubCore; let v = C && C.settings ? +C.settings().ctlK : 1; if (!(v >= 0.6 && v <= 1.6)) v = 1; return v; }
export function setCtlK(v) { v = Math.max(0.8, Math.min(1.4, Math.round(+v * 100) / 100)); const C = window.Core || window.HubCore; if (C && C.setSettings) C.setSettings({ ctlK: v }); try { document.documentElement.style.setProperty('--ctl-k', String(v)); } catch (e) { /* */ } layoutTouch(G && G.kind === 'duo' ? 2 : 1); }
if (S.opt.tbSz) { const C = window.Core || window.HubCore; if (S.opt.tbSz !== 1 && ctlK() === 1 && C && C.setSettings) { C.setSettings({ ctlK: Math.max(0.8, Math.min(1.4, S.opt.tbSz)) }); document.documentElement.style.setProperty('--ctl-k', String(ctlK())); } delete S.opt.tbSz; }
function layoutTouch(sides) { touchLayout(VW, VH, sides); let k = ctlK(); if (k === 1) return; const sa = Touch.safe, oy = VH - sa.b;
  // 2 người: phóng to không được làm hai cụm nút lấn qua giữa màn (nút người này chồng nút người kia)
  if (sides === 2 && k > 1) { let ext = 0; for (const b of Touch.btns) if (b.side === 0) ext = Math.max(ext, b.x - sa.l + b.r); if (ext > 0) k = Math.max(1, Math.min(k, ((VW - sa.l - sa.r) / 2 - 6) / ext)); if (k === 1) return; }
  for (const b of Touch.btns) { const ox = sides === 1 || b.side === 1 ? VW - sa.r : sa.l; b.x = ox + (b.x - ox) * k; b.y = oy + (b.y - oy) * k; b.r *= k; } }
// ---------- canvas thích ứng mọi màn hình ----------
// DPR trần: hiệu ứng đủ → tối đa 2; nhẹ → 1.5 (điện thoại) / 1.25; thêm trần tổng điểm ảnh để máy tính bảng/màn 4K không vẽ 6–15 triệu px mỗi khung
let boxW = 0, boxH = 0;
function resize(rebake) {
  const box = cv.parentElement, w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  const asp = w / h; if (asp >= 1.5) { VH = 540; VW = Math.round(Math.min(1500, 540 * asp)); } else if (asp >= 1) { VW = 960; VH = Math.round(960 / asp); } else { VW = 560; VH = Math.round(Math.min(1300, 560 / asp)); }
  const q = scene.quality, d = window.devicePixelRatio || 1, base = Math.min(d, q ? 2 : PHONE ? 1.5 : 1.25, Math.sqrt((q ? 3.6e6 : 1.8e6) / (w * h)));
  DPR = Math.min(base, Math.max(0.6, base * resK));
  const cw = Math.max(1, Math.round(w * DPR)), ch = Math.max(1, Math.round(h * DPR));
  if (boxW !== w || boxH !== h) { cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  const grown = cv.width !== cw || cv.height !== ch; if (grown) { cv.width = cw; cv.height = ch; drawn = false; }
  SC = cv.width / VW;
  // chỉ vẽ lại phông khi khung hình đổi kích thước/xoay (không vẽ lại khi bộ điều chỉnh chất lượng đổi bậc → không khựng 0.3–2 s)
  if (scene.map && (rebake !== false && (boxW !== w || boxH !== h || rebake === true))) scene.setMap(scene.mapId, SC);
  if (boxW !== w || boxH !== h) snapCam = true; // xoay/đổi cỡ: camera nhảy thẳng tới khung mới (không trượt dần từ khung cũ → hết dải cũ ở mép)
  boxW = w; boxH = h;
  layoutTouch(G && G.kind === 'duo' ? 2 : 1); size3();
  // đổi cỡ canvas xoá trắng nó; ResizeObserver chạy sau rAF nên phải vẽ lại ngay, không thì khung này hiện canvas trống/lệch
  if (grown && G && G.b && boot <= 0) render(Hub.paused ? 1 : acc / STEP, 0);
}
let snapCam = false;
// toạ độ chạm → đơn vị logic của canvas; khi game đang xoay 90° (orient.js) đổi toạ độ màn hình về khung game trước
const ORI = window.ChOrient || { rot: false, toLocal: (x, y) => [x, y], rect: (e) => e.getBoundingClientRect(), get w() { return innerWidth; }, get h() { return innerHeight; }, onChange() {} };
const toLogical = (cx, cy) => { const r = ORI.rect(cv), p = ORI.toLocal(cx, cy); return [(p[0] - r.left) / r.width * VW, (p[1] - r.top) / r.height * VH]; };
toLogical.vw = () => VW;
// ngược lại (cho kiểm thử): toạ độ logic → clientX/Y
const cliXY = (x, y) => { const r = ORI.rect(cv), lx = r.left + x / VW * r.width, ly = r.top + y / VH * r.height; return ORI.rot ? [ORI.sw - ly, lx] : [lx, ly]; };
new ResizeObserver(() => resize()).observe(cv.parentElement); window.addEventListener('resize', () => resize());

// ---------- trạng thái trận ----------
let G = null; // { kind, b, p1, p2, phase, phaseT, ... }
// [w28] game tự vẽ nút ☰ (trong trận) và có thanh điều hướng riêng (Cài đặt / Thoát) ở menu → không cần nút ☰ chung của Hub
Hub.menuBtn = false;
let rotHold = false, rotCheck = null; // gợi ý xoay ngang đang che trận → giữ trận
const NAMES1 = ['Hắc', 'Bạch', 'Lôi', 'Phong', 'Hỏa', 'Băng', 'Kim', 'Thiết', 'Ảnh', 'Long', 'Hổ', 'Ưng', 'Vân', 'Nguyệt', 'Tinh', 'Huyết', 'Sơn', 'Thủy'];
const NAMES2 = ['Khách', 'Sát', 'Kiếm', 'Quyền', 'Đao', 'Lang', 'Vương', 'Hiệp', 'Tử', 'Ảnh', 'Thương', 'Phủ'];
const pick = (a, r) => a[Math.floor((r || Math.random)() * a.length)];
export const DLV = [2, 4, 6, 8, 10];
// mỗi bậc khó: máy khôn hơn (DLV) và đánh đau/trâu hơn một chút, để Tập sự thật dễ còn Huyền thoại thật khó
const DMUL = [0.7, 0.88, 1, 1.12, 1.25], HMUL = [0.85, 0.95, 1, 1.1, 1.2];
function randomFoe(lv, hp, extra) {
  const w = pick(WEAPONS).id, n = 1 + Math.floor(Math.random() * 3), s = []; while (s.length < n) { const k = pick(SKILLS).id; if (!s.includes(k)) s.push(k); }
  return { w, s, lv, hp: hp || 1, col: pick(COLORS), name: pick(NAMES1) + ' ' + pick(NAMES2), ...extra };
}
// ---------- chế độ Đấu trùm (tự do): 8 trùm vùng đất + các trùm chiến dịch ----------
const BGEAR = [['h0', 'b1', 'f1'], ['h1', 'b1', 'f1'], ['h2', 'b2', 'f2'], ['h3', 'b3', 'f3'], ['h4', 'b4', 'f3'], ['h5', 'b5', 'f5'], ['h6', 'b6', 'f5'], ['h7', 'b7', 'f7']];
function bossList() {
  const L = REGIONS.map((R, i) => ({ id: 'r' + i, vi: R.boss[3], en: R.boss[4], w: R.boss[1], s: R.boss[2], map: R.map, col: MAP[R.map].sky[2], where: [R.vi, R.en], i }));
  CAMPAIGN.forEach((ch, ci) => ch.fights.forEach((e, fi) => { if (e.boss && !L.some((b) => b.vi === e.name)) L.push({ id: 'c' + ci + '-' + fi, vi: e.name, en: e.en, w: e.w, s: e.s, map: ch.map, col: e.col, where: [ch.vi, ch.en], e }); }));
  return L;
}
function bossSpec(B, d) {
  const lvUp = d - 2, name = T(B.vi, B.en);
  if (B.e) { const e = B.e, lv = Math.max(1, Math.min(10, e.lv + lvUp)); return { w: e.w, s: e.s, lv, hp: e.hp * HMUL[d], sc: e.sc || 1.15, col: e.col, name, boss: true, slv: Object.fromEntries(e.s.map((k) => [k, Math.min(5, 1 + Math.floor(lv / 3))])), dmgMul: (0.85 + lv * 0.035) * DMUL[d] }; }
  const i = B.i, lv = Math.max(1, Math.min(10, 3 + i + lvUp));
  return { w: B.w, s: B.s, lv, hp: (2.2 + i * 0.32) * HMUL[d], dmgMul: (0.5 + i * 0.075) * DMUL[d], sc: 1.2, boss: true, col: B.col, name, slv: Object.fromEntries(B.s.map((k) => [k, Math.min(5, 1 + Math.floor((i + Math.max(0, lvUp)) / 2))])),
    look: { skin: '#e8b98f', hair: ['topknot', 'long', 'swept', 'braid'][i % 4], hairC: ['#2a2420', '#3a2a22', '#1e1a2a', '#5a4a3a'][i % 4], outfit: B.col, pants: '#1a1626' }, gear: BGEAR[Math.min(i, BGEAR.length - 1)] };
}
function mkFighter(spec, team, x, face, ctrl) { const f = fighter({ ...spec, team, x, face, ctrl: ctrl || 'ai' }); return f; }

export const API = {
  bossList, bossSpec: (B, d) => bossSpec(B, d), randomFoe: (lv, hp, x) => randomFoe(lv, hp, x),
  get S() { return S; }, T, scene,
  start(kind, cfg) { lazyTok++; const need = kind === 'adv' && !Adventure ? 'adv' : kind === 'tut' && !Tut ? 'tut' : null; if (!need) { startMode(kind, cfg || {}); return; }
    const tok = ++lazyTok; return lazy(need).then(() => { if (tok === lazyTok) startMode(kind, cfg || {}); }, (e) => { console.warn('lazy load', need, e); Hub.toast && Hub.toast(T('Không tải được – thử lại', 'Could not load – try again')); }); },
  menu() { toMenu(); },
  resize, sc: () => SC, vw: () => vwOv || VW, vh: () => VH,
  setQuality(q) { S.opt.gfx = q ? 'high' : 'low'; API.setGfx(S.opt.gfx); },
  setGfx(m) { S.opt.gfx = m; S.opt.gfxLv = null; qLv = startLv(); resK = ladder()[qLv][1]; const q = gfxQ(); S.opt.quality = q; scene.quality = q; QC.reset(); persist(); resize(false); scene.mapId = null; if (scene.map) scene.setMap(scene.map.id, SC); },
  gfxLevel: () => ({ lv: qLv, q: scene.quality, resK, dpr: DPR, hz: QC.hz() }),
  portrait: (f, P, flip) => portrait(f, P, flip),
  gfxMode, touchRelayout() { layoutTouch(G && G.kind === 'duo' ? 2 : 1); },
  ctlK: () => ctlK(), setCtlK: (v) => setCtlK(v),
  // (perf) dựng trước phông bản đồ trong luồng phụ (gọi khi người chơi đang xem màn chọn chương/trùm/vùng) → vào trận không khựng; Promise(true = sẵn)
  prebake: (id) => (MAP[id] ? scene.prebake(id, SC) : Promise.resolve(false)),
  wopts3: (f, w) => wopts3(f, w) // (w35) xem trước 3D của menu: vũ khí rèn / độ hiếm sáng như trong trận
};

function newBattle(map, opt) { const b = new Battle({ map, rand: Math.random, ...opt }); scene.reset(); scene.setMap(map, SC); rules3(b); return b; }
function startMode(kind, cfg) {
  { const bt = document.querySelector('.app > .boot'); if (bt) bt.remove(); } // khung chờ lúc mở game (CSS chỉ ẩn khi menu hiện) – vào trận rồi thì bỏ hẳn, không che trận trên máy tính
  UI.hide(); MUI.closeOv(); XP.closeOv(); gearClose(); hudReset(); if (Tut) Tut.close(); Input.active = true; Touch.on = Hub.isTouch || Touch.on;
  G = { kind, cfg, round: 1, wins: [0, 0], phase: 'intro', phaseT: 0, wave: 0, stats: { dealt: 0, taken: 0, combo: 0, parries: 0, kills: 0 }, t0: performance.now() };
  layoutTouch(kind === 'duo' ? 2 : 1); if (rotCheck) setTimeout(rotCheck, 0); // hiện gợi ý xoay ngay khi vào trận (không đợi nhịp 250 ms)
  if (kind !== 'adv') need3(); else if (want3() && !V3.view) { V3.hold = true; load3().then(() => { V3.hold = false; last = 0; acc = 0; }); }
  if (kind === 'adv') { G.adv = new Adventure(API, scene); G.adv.enter(cfg.region != null ? cfg.region : (S.adv && S.adv.region) || 0); G.b = G.adv.b; G.p1 = G.adv.p; G.phase = 'fight'; music(true, { bpm: 112, key: 1, map: G.b.map && G.b.map.id }); Hub.started(); return; }
  if (kind === 'lab') { setupLab(); music(false); Hub.started(); return; }
  if (kind === 'tut') { setupTut(); music(false); Hub.started(); return; }
  need3(); setupRound(); music(true, { bpm: kind === 'surv' ? 140 : 132, key: Math.floor(Math.random() * 3), map: G.b.map && G.b.map.id, boss: !!(G.foe && G.foe.boss) }); Hub.started(); S.stats.played++;
  if (kind === 'rank') { S.rankLive = 1; persist(true); } else persist(); // trận xếp hạng đang dở: đóng/tải lại trang giữa trận vẫn tính thua (xem rankForfeit lúc khởi động)
}
function setupRound() {
  const k = G.kind, c = G.cfg; let map = c.map || S.opt.map; G.phase = 'intro'; G.phaseT = 0; hudReset(); G.ms = null;
  const own = k === 'camp' || k === 'rank' || !!c.chal || k === 'exp'; const L1 = own ? validLoad(S.loadP, true) : validLoad(S.load, false);
  const p1spec = playerSpec(L1, { progress: true, gear: own, name: S.name || T('Bạn', 'You') });
  // đấu trường đúng của trận (chiến dịch / trùm / thử thách) phải có từ lúc tạo trận: bề rộng sân, mối nguy và ảnh nền đều theo bản đồ này
  const CF = k === 'camp' ? RU.campFight(c.ch, c.fi, c.alt) : null, BOSS = k === 'boss' ? bossList().find((x) => x.id === (c.tower ? c.tower.list[c.tower.floor] : c.boss)) || bossList()[0] : null;
  if (CF) map = CF.map; else if (BOSS) map = BOSS.map; else if (c.chal) map = c.chal.map; else if (k === 'exp') map = XP.mapFor(c, API);
  if (k === 'net') { // online: chủ phòng = đội 0 bên trái, khách = đội 1 bên phải; mỗi máy điều khiển võ sĩ của mình (G.p1), đối thủ là G.foe
    G.b = newBattle(c.map); const A = G.b.add(mkFighter({ ...c.specs[0], id: 'n0', train: {} }, 0, -260, 1, 'human')), B = G.b.add(mkFighter({ ...c.specs[1], id: 'n1', train: {} }, 1, 260, -1, 'human'));
    G.p1 = c.me ? B : A; G.foe = c.me ? A : B; Online.round(G); return;
  }
  if (k === 'duo') {
    G.b = newBattle(map); const L2 = validLoad(S.load2, false);
    G.p1 = G.b.add(mkFighter({ ...playerSpec(L1, { progress: false, name: 'P1' }), train: {} }, 0, -260, 1, 'human'));
    G.p2 = G.b.add(mkFighter({ ...playerSpec(L2, { progress: false, name: 'P2' }), train: {} }, 1, 260, -1, 'human'));
    return;
  }
  if (k === 'surv') { G.b = newBattle(map, { noEnd: true }); G.p1 = G.b.add(mkFighter(p1spec, 0, -200, 1, 'human')); G.wave = 0; G.surv = { mods: [], boons: [], pick: 0 }; nextWave(); G.phase = 'fight'; G.phaseT = 0; return; }
  G.b = newBattle(map);
  G.p1 = G.b.add(mkFighter(p1spec, 0, -260, 1, 'human'));
  const env = { mk: (spec, team, x, face, ctrl) => G.b.add(mkFighter(spec, team, x, face, ctrl)) };
  if (k === 'camp') {
    const spec = RU.foeSpec(CF.e); if (CF.rule.mirror) { spec.w = L1.w; spec.s = L1.s.slice(); spec.slv = Object.fromEntries(L1.s.map((x) => [x, Math.min(5, 1 + Math.floor(CF.e.lv / 3))])); }
    if (c.nm) RU.nmSpec(spec, c.ch); // Ác Mộng: đối thủ mạnh hơn (rules.js)
    G.foe = G.b.add(mkFighter(spec, 1, 260, -1));
    if (c.assist && !c.nm) RU.assist(G.p1); // Trợ lực sau nhiều lần thua (modeui.js)
    RU.setup(G, c.nm ? RU.nmRule(CF.rule, c.ch, c.fi) : CF.rule, env, { obj: CF.obj }); MUI.intro(G, CF);
  } else if (k === 'boss') {
    const d = c.diff != null ? c.diff : S.opt.diff;
    G.foe = G.b.add(mkFighter(bossSpec(BOSS, d), 1, 260, -1)); G.foe.en = 60;
    if (c.tower) { const tw = c.tower; RU.applyBoons(G.p1, tw.boons); if (tw.hp != null) G.p1.hp = Math.max(1, Math.round(G.p1.maxHp * tw.hp)); RU.setup(G, {}, env, { obj: [] });
      G.b.emit({ k: 'text', s: 'THÁP TRÙM · TẦNG ' + (tw.floor + 1) + '/' + tw.list.length, en: 'BOSS TOWER · FLOOR ' + (tw.floor + 1) + '/' + tw.list.length, x: 0, y: -300, c: '#e8dcc0', screen: 1 }); }
  } else if (k === 'exp') { if (!XP.setupFight(G, env, c, API)) { G.foe = G.b.add(mkFighter(randomFoe(3, 1), 1, 260, -1)); }
  } else if (k === 'squad') {
    const d = c.diff != null ? c.diff : S.opt.diff, n = c.n || S.opt.squadN, lv = DLV[d];
    RU.squadSetup(G, { ...env, randFoe: (l) => randomFoe(l, 1) }, n, lv, d, HMUL, DMUL);
    G.b.squad = true;
  } else if (k === 'rank') {
    const t = c.tier != null ? c.tier : tierOf(), R = rankFoe(t);
    if (!G.foeSpec) G.foeSpec = { ...randomFoe(R.lv, 1), name: pick(NAMES1) + ' ' + pick(NAMES2) };
    G.foe = G.b.add(mkFighter({ ...G.foeSpec, lv: R.lv, hp: (G.foeSpec.hp || 1) * R.hp, dmgMul: (G.foeSpec.dmgMul || 1) * R.dmg, slv: Object.fromEntries(G.foeSpec.s.map((s) => [s, 1 + Math.floor(t / 1.5)])) }, 1, 260, -1));
  } else if (c.chal) {
    // thử thách ngày/tuần: đối thủ + luật + mục tiêu cố định theo ngày (rules.chalSpec)
    const C = c.chal, spec = RU.foeSpec(C.foe); if (C.rule.mirror) { spec.w = L1.w; spec.s = L1.s.slice(); }
    G.foe = G.b.add(mkFighter(spec, 1, 260, -1)); RU.setup(G, C.rule, env, { obj: C.obj }); MUI.intro(G, null, C);
  } else {
    const d = c.diff != null ? c.diff : S.opt.diff, lv = DLV[d];
    const spec = c.foe ? { ...c.foe, lv, name: c.foe.name || pick(NAMES1) + ' ' + pick(NAMES2) } : randomFoe(lv, 1);
    if (!G.foeSpec) G.foeSpec = spec; G.foe = G.b.add(mkFighter({ ...G.foeSpec, hp: (G.foeSpec.hp || 1) * HMUL[d], dmgMul: (G.foeSpec.dmgMul || 1) * DMUL[d], slv: Object.fromEntries(G.foeSpec.s.map((s) => [s, 1 + Math.floor(d / 2)])) }, 1, 260, -1));
  }
}
// ---------- phòng tập ----------
const LAB = { n: 1, beh: 'post', inf: true, nocd: true, map: null, hb: false };
const BEH = [['post', 'Mộc nhân', 'Wooden dummy'], ['stand', 'Đứng yên', 'Stand'], ['block', 'Đỡ đòn', 'Block'], ['walk', 'Đi lại', 'Walk'], ['fight', 'Đánh trả', 'Fight back']];
function setupLab() {
  const map = LAB.map || 'dojo'; G.b = newBattle(map, { noEnd: true, mode: 'sandbox' }); G.phase = 'fight'; G.phaseT = 0; G.lab = { log: [], combo: 0, last: 0, lastT: -9, best: 0 };
  labPlayer(-220); labDummies(); labBar(true);
}
function labPlayer(x) { const b = G.b; if (G.p1) b.f.splice(b.f.indexOf(G.p1), 1); const L1 = validLoad(S.load, false); G.p1 = b.add(mkFighter({ ...playerSpec(L1, { progress: false, name: S.name || T('Bạn', 'You') }), train: {} }, 0, x, 1, 'human')); }
// hình nộm: 'post' = mộc nhân cọc gỗ (không đi, không ngã, rung lắc khi trúng – paint.js drawPost); còn lại = bạn tập võ phục chàm (đứng yên / đỡ / đi lại / đánh trả)
function labDummies() { const b = G.b; for (const f of b.f) if (f.team !== 0) scene.vis.delete && scene.vis.delete(f.id); b.f = b.f.filter((f) => f.team === 0 && !(f.clone && f.own !== G.p1.id)); const n = LAB.beh === 'post' ? Math.min(LAB.n, 3) : LAB.n, gap = LAB.beh === 'post' ? 170 : 150;
  for (let i = 0; i < n; i++) { const post = LAB.beh === 'post', fight = LAB.beh === 'fight';
    const d = b.add(mkFighter({ w: fight ? 'sword' : 'fist', s: fight ? ['fire'] : [], lv: 4, hp: post ? 300 : 30, name: (post ? T('Mộc nhân ', 'Dummy ') : T('Bạn tập ', 'Partner ')) + (i + 1), col: post ? '#c49a4c' : '#5a6a8a',
      look: { skin: '#d8b07a', hair: 'short', hairC: '#2e2420', outfit: '#3c4a66', pants: '#2a3044' }, dmgMul: 0.4 }, 1, 160 + i * gap, -1, fight ? 'ai' : 'none')); d.dummy = true; d.home = d.x; if (post) { d.post = true; d.calm = true; } } }
// mộc nhân cắm cọc: giữ nguyên chỗ sau mỗi bước vật lý (không bị đẩy lùi, hất tung, quật ngã)
function labPin() { for (const d of G.b.f) { if (!d.post) continue; d.x = d.home; d.y = 0; d.vx = d.vy = 0; d.ground = true; d.dead = false; if (d.hp < d.maxHp * 0.6) d.hp = d.maxHp;
  if (d.st === 'down' || d.st === 'air' || d.st === 'getup' || d.st === 'dead') { d.st = 'idle'; d.t = 0; d.stun = 0; } } }
function labStep(dt) {
  const b = G.b, p = G.p1, L = G.lab; if (!p) return;
  if (LAB.inf) p.en = 100; if (LAB.nocd) for (const k in p.cd) p.cd[k] = 0; if (p.dead || p.hp < p.maxHp * 0.25) { p.dead = false; p.hp = p.maxHp; if (p.st === 'dead') p.st = 'idle'; }
  for (const d of b.f) { if (!d.dummy) continue;
    if (d.dead) { d.deadT = (d.deadT || 0) + dt; if (d.deadT > 1.4) { b.emit({ k: 'poof', x: d.x, y: d.y - 40, c: '#c9b48a' }); d.dead = false; d.hp = d.maxHp; d.st = 'idle'; d.t = 0; d.x = d.home; d.y = 0; d.vx = d.vy = 0; d.deadT = 0; d.fx.burn = d.fx.slow = d.fx.root = 0; d.inv = 0.4; d.face = Math.sign(p.x - d.x) || -1; scene.vis.delete && scene.vis.delete(d.id); b.emit({ k: 'poof', x: d.x, y: -60, c: '#c9b48a' }); } continue; }
    if (d.post) continue;
    if (b.t - L.lastT > 2.5 && d.hp < d.maxHp) d.hp = d.maxHp;
    if (d.ctrl === 'none') { const inp = d.in; inp.atk = inp.hvy = inp.jump = false; inp.s.fill(false); inp.block = LAB.beh === 'block'; inp.mx = 0;
      if (LAB.beh === 'walk') { d.wt = (d.wt || 0) + dt; inp.mx = Math.sin(d.wt * 0.9 + d.home) > 0 ? 0.6 : -0.6; }
      else if (Math.abs(d.x - d.home) > 40 && d.st === 'idle' && b.t - L.lastT > 2.2) inp.mx = Math.sign(d.home - d.x) * 0.45; // bạn tập về chỗ cũ khi đã ngừng đánh
      if (LAB.beh === 'block' || LAB.beh === 'stand') d.face = Math.sign(p.x - d.x) || -1; } }
  L.log = L.log.filter((h) => b.t - h[0] < 3);
}
function labHit(e) { const L = G.lab, b = G.b; if (!L || e.team !== 1) return; if (b.t - L.lastT > 2) L.combo = 0; L.combo += e.dmg; L.last = e.dmg; L.lastT = b.t; L.log.push([b.t, e.dmg]); L.best = Math.max(L.best, L.combo); }
// phòng tập: hộp va chạm (logic.js hitbox/hurtbox) vẽ đè lên thế giới + số khung của đòn vừa ra (khởi · trúng · thu, 60 khung/giây)
const HBC = { hurt: 'rgba(120,196,255,', hit: 'rgba(255,92,64,', pre: 'rgba(255,190,90,' };
function labBoxes() { const v = scene.view, b = G.b, L = G.lab; if (!v) return; const z = v.z, X = (x) => (x - v.x) * z + v.cx, Y = (y) => (y - v.y) * z + v.gy;
  ctx.save(); ctx.lineWidth = 1.5;
  for (const f of b.f) { if (f.dead) continue; const h = hurtbox(f); ctx.fillStyle = HBC.hurt + '0.1)'; ctx.strokeStyle = HBC.hurt + '0.85)'; ctx.fillRect(X(h.x0), Y(h.y0), (h.x1 - h.x0) * z, (h.y1 - h.y0) * z); ctx.strokeRect(X(h.x0) + 0.5, Y(h.y0) + 0.5, (h.x1 - h.x0) * z - 1, (h.y1 - h.y0) * z - 1);
    const m = f.st === 'atk' && f.mv; if (!m || !m.hb) continue; const hb = hitbox(f, m), on = f.t >= m.a0 && f.t <= m.a1, pre = f.t < m.a0; if (!on && !pre) continue;
    const x = X(hb.x0), y = Y(hb.y0), w = (hb.x1 - hb.x0) * z, hh = (hb.y1 - hb.y0) * z;
    if (on) { ctx.fillStyle = HBC.hit + '0.32)'; ctx.fillRect(x, y, w, hh); ctx.strokeStyle = HBC.hit + '0.95)'; ctx.setLineDash([]); } else { ctx.strokeStyle = HBC.pre + '0.6)'; ctx.setLineDash([5, 4]); }
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, hh - 1); ctx.setLineDash([]);
    if (f === G.p1 && L) L.mv = { id: m.id, s: Math.round(m.a0 * 60), a: Math.max(1, Math.round((m.a1 - m.a0) * 60)), r: Math.round((m.dur - m.a1) * 60), c: Math.round(m.can * 60), lvl: m.oh ? 'oh' : m.lvl || 'mid' }; }
  // chú giải + số khung (góc dưới giữa, trên thanh công cụ)
  const sa = Touch.safe, narrow = VW < 700, y0 = sa.t + (VH > VW ? 196 : Touch.on ? 84 : 34), lx = VW / 2;
  const key = [[HBC.hurt, T('THÂN', 'HURT')], [HBC.hit, T('ĐÒN TRÚNG', 'ACTIVE')], [HBC.pre, T('KHỞI ĐÒN', 'STARTUP')]];
  ctx.font = '800 9px system-ui, sans-serif'; ls(1.6); let tw = 0; for (const k of key) tw += ctx.measureText(k[1]).width + 30; let kx = lx - tw / 2;
  ctx.fillStyle = 'rgba(10,9,8,0.62)'; ctx.fillRect(kx - 12, y0 - 14, tw + 14, L && L.mv ? 44 : 22);
  ctx.textAlign = 'left'; for (const k of key) { ctx.fillStyle = k[0] + '0.85)'; ctx.fillRect(kx, y0 - 7, 10, 8); ctx.fillStyle = HC.mut; ctx.fillText(k[1], kx + 15, y0 + 1); kx += ctx.measureText(k[1]).width + 30; } ls(0);
  if (L && L.mv) { const M = L.mv, LV = { high: T('cao', 'high'), mid: T('giữa', 'mid'), low: T('thấp', 'low'), oh: T('bổ', 'overhead') }[M.lvl] || '';
    const tx = mvName(M.id) + ' · ' + LV + '   ' + T('khởi ', 'startup ') + M.s + ' · ' + T('trúng ', 'active ') + M.a + ' · ' + T('thu ', 'recovery ') + M.r + ' · ' + T('nối từ ', 'cancel ') + M.c + T(' khung', 'f');
    ctx.font = '600 ' + (narrow ? 10 : 11) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = HC.ink; ctx.fillText(tx, lx, y0 + 21, tw + 6); }
  ctx.restore(); }
function labHUD() { const L = G.lab; if (!L) return; if (LAB.hb) labBoxes(); const b = G.b, sum = L.log.reduce((a, h) => a + h[1], 0), span = L.log.length ? Math.max(1, b.t - L.log[0][0]) : 1;
  // bảng số liệu phòng tập: 3 cột (đòn vừa rồi · chuỗi · DPS), nhãn in hoa nhỏ, số kiểu serif; chuỗi đang chạy thì vạch than hồng sáng lên
  const narrow = VW < 700, sa = Touch.safe, cw = narrow ? 72 : 92, w = cw * 3, h = narrow ? 46 : 54, x = narrow ? 14 + sa.l : VW - 18 - sa.r - w, y = (narrow ? (VH > VW ? 104 : 86) : 22) + sa.t, live = b.t - L.lastT < 2;
  const cols = [[T('ĐÒN CUỐI', 'LAST HIT'), Math.round(L.last)], [T('CHUỖI', 'CHAIN'), Math.round(L.combo), T('cao nhất ', 'best ') + Math.round(L.best)], ['DPS', Math.round(sum / span)]];
  ctx.save(); if (HK !== 1) { const ax = x + w; ctx.translate(ax, y); ctx.scale(HK, HK); ctx.translate(-ax, -y); } // điện thoại: bảng số phóng quanh góc phải trên
  ctx.fillStyle = 'rgba(10,9,8,0.62)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(236,230,218,0.14)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = live ? HC.acc : 'rgba(236,230,218,0.18)'; ctx.fillRect(x, y + h - 2, w, 2);
  for (let i = 0; i < 3; i++) { const cx = x + i * cw, c = cols[i]; if (i) { ctx.fillStyle = 'rgba(236,230,218,0.1)'; ctx.fillRect(cx, y + 9, 1, h - 18); }
    capsText(c[0], cx + 12, y + (narrow ? 15 : 17), narrow ? 8 : 9, 1.6, HC.dim, 'left');
    ctx.font = '400 ' + (narrow ? 18 : 22) + 'px ' + SERIF; ctx.textAlign = 'left'; ctx.fillStyle = i === 1 && live ? '#f0d9c8' : HC.ink; ctx.fillText(String(c[1]), cx + 11, y + (narrow ? 37 : 44));
    if (c[2] && !narrow) { const nw = ctx.measureText(String(c[1])).width; ctx.font = '600 9px system-ui, sans-serif'; ctx.fillStyle = HC.dim; ctx.fillText(c[2], cx + 15 + nw, y + 44); } }
  ctx.restore(); }
let labEl = null;
function labBar(on) {
  if (!labEl) { labEl = document.createElement('div'); labEl.className = 'labbar'; document.getElementById('app').appendChild(labEl);
    labEl.addEventListener('click', (e) => { const bt = e.target.closest('button'); if (!bt || !G || G.kind !== 'lab') return; const a = bt.dataset.l; e.stopPropagation(); sfx('ui');
      if (a === 'gear') { G.labPaused = true; Input.active = false; labBar(false); UI.loadout({ back: () => { UI.hide(); Input.active = true; G.labPaused = false; labPlayer(G.p1 ? G.p1.x : -220); labBar(true); } }); return; }
      if (a === 'beh') { const i = BEH.findIndex((x) => x[0] === LAB.beh); LAB.beh = BEH[(i + 1) % BEH.length][0]; labDummies(); }
      if (a === 'n') { LAB.n = LAB.n % 3 + 1; labDummies(); }
      if (a === 'inf') LAB.inf = !LAB.inf; if (a === 'cd') LAB.nocd = !LAB.nocd; if (a === 'hb') LAB.hb = !LAB.hb;
      if (a === 'map') { const i = MAPS.findIndex((m) => m.id === (LAB.map || G.b.map.id)); LAB.map = MAPS[(i + 1) % MAPS.length].id; G.p1 = null; setupLab(); return; }
      if (a === 'reset') { G.p1 = null; setupLab(); return; }
      if (a === 'quit') { labBar(false); toMenu(); return; }
      if (a === 'tog') { labEl.classList.toggle('open'); labBar(true); return; }
      labBar(true); }); }
  labEl.hidden = !on; if (!on) return; const b = BEH.find((x) => x[0] === LAB.beh), mp = MAP[LAB.map || (G.b && G.b.map && G.b.map.id)] || (G.b && G.b.map), I = svgIcon;
  labEl.classList.toggle('tch', !!Touch.on);
  // thanh công cụ phòng tập: biểu tượng vẽ + nhãn chữ in hoa nhỏ; công tắc có chấm trạng thái (than hồng = bật)
  const it = (k, ic, lbl, val, cls) => `<button data-l="${k}" class="li ${cls || ''}" title="${lbl}" aria-label="${lbl}${val ? ': ' + val : ''}">${I(ic)}<span class="ll">${lbl}</span>${val != null ? `<em class="lv2">${val}</em>` : ''}</button>`;
  const sw = (k, ic, lbl, on2) => `<button data-l="${k}" class="li sw2 ${on2 ? 'on' : ''}" role="switch" aria-checked="${on2}">${I(ic)}<span class="ll">${lbl}</span><i class="pip" aria-hidden="true"></i></button>`;
  labEl.innerHTML = `<button data-l="tog" class="ltog" aria-expanded="${labEl.classList.contains('open')}">${I('flask')}<span>${T('Phòng tập', 'Training')}</span>${I('down', 'chv')}</button><div class="lbody" role="toolbar" aria-label="${T('Phòng tập', 'Training')}">`
    + it('gear', 'bag', T('Trang bị', 'Loadout')) + '<i class="lsep"></i>'
    + it('beh', 'target', T('Hình nộm', 'Dummy'), T(b[1], b[2])) + it('n', 'people', T('Số lượng', 'Count'), '×' + LAB.n) + '<i class="lsep"></i>'
    + sw('inf', 'bolt', T('Khí vô hạn', 'Infinite ki'), LAB.inf) + sw('cd', 'clock', T('Không hồi chiêu', 'No cooldown'), LAB.nocd) + sw('hb', 'target', T('Hộp va chạm', 'Hitboxes'), LAB.hb) + '<i class="lsep"></i>'
    + it('map', 'map', T('Sàn', 'Stage'), mp ? esc(T(mp.vi, mp.en || mp.vi)) : '') + it('reset', 'refresh', T('Làm lại', 'Reset'), null, 'ico') + it('quit', 'exit', T('Thoát', 'Quit'), null, 'quit') + '</div>';
}
// ---------- hướng dẫn (tutorial.js): sân tập riêng, bài học tự nhận biết thành công ----------
function setupTut() { G.b = newBattle(LAB.map || 'dojo', { noEnd: true, mode: 'sandbox' }); G.phase = 'fight'; G.phaseT = 0; Tut.start(G, { mk: mkFighter, scene, menu: toMenu, start: API.start, vw: () => VW }); }
const sandbox = () => G.kind === 'lab' || G.kind === 'tut';
// Sinh tồn: mỗi đợt một biến thể (rules.SURV_MODS), trước đợt 6/11/16… dừng lại chọn 1 trong 3 phúc lành
function nextWave() {
  const b = G.b, S2 = G.surv || (G.surv = { mods: [], boons: [], pick: 0 });
  if (RU.survMilestone(G.wave + 1) && S2.pick < G.wave + 1) { S2.pick = G.wave + 1; G.ms = G.ms || { pickOnly: 1, obj: [], ev: {}, rule: {}, lastHit: {}, done: {} }; // đủ trường cho rules.event (thiếu lastHit → mọi đòn trúng sau đợt 5 ném lỗi, sinh tồn đứng hình)
    const G0 = G; G.ms.pick = { opts: RU.boonOffer(Math.random, S2.boons), done: (id) => { if (G !== G0) return; S2.boons.push(id); RU.applyBoons(G.p1, [id]); G.ms.pick = null; sfx('round'); nextWave(); } }; MUI.boon(G); return; }
  G.wave++; const w = G.wave, W = RU.survWave(G, { mk: (spec, team, x, face, ctrl) => b.add(mkFighter(spec, team, x, face, ctrl)), randFoe: (lv) => randomFoe(lv, 1), randW: () => pick(WEAPONS).id });
  if (W.mod) S2.mods.push(W.mod.id); G.survMod = W.mod;
  scene.texts.push({ s: T('ĐỢT ', 'WAVE ') + w, x: 0, y: 0, life: 1.6, c: '#e8dcc0', sz: 40, screen: 1 }); sfx('round');
  if (W.mod) b.emit({ k: 'text', s: W.mod.t[0].toUpperCase() + ' · ' + W.mod.d[0], en: W.mod.t[1].toUpperCase() + ' · ' + W.mod.d[1], x: 0, y: -250, c: '#c8b893', screen: 1 });
  if (w > 1) G.p1.hp = Math.min(G.p1.maxHp, G.p1.hp + G.p1.maxHp * 0.25);
  if (S2.boons.includes('fury')) G.p1.rage = Math.max(G.p1.rage, 60);
}

const esc = (x) => String(x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
function starToast() { scene.texts.push({ s: T('THÔNG THẠO +1 ★', 'MASTERY +1 ★'), x: 0, y: 0, life: 1.6, c: '#e8dcc0', sz: 30, screen: 1 }); sfx('round'); }
function toMenu() {
  Online.leave(true); labBar(false); MUI.closeOv(); XP.closeOv(); gearClose(); if (Tut) Tut.close(); musicMode('menu'); Input.active = false; G = null; HUD.end(); demo(); UI.home();
}
// ---------- xếp hạng: bỏ trận = thua ----------
const rankLive = () => !!G && G.kind === 'rank' && G.phase !== 'end';
// áp thua cho trận xếp hạng đang dở (Về menu, nút Back, thoát game, chơi lại). Không có vàng an ủi.
function rankForfeit() {
  if (!rankLive()) return null; G.phase = 'end'; collect(); S.stats.losses++; S.rankLive = 0;
  const r = rankResult(false); matchEnd({ kind: 'rank', win: false, hp: 0, tier: G.cfg.tier }); persist(true);
  Hub.toast && Hub.toast('🏳 ' + T('Bỏ trận xếp hạng: tính thua', 'Ranked match abandoned: counted as a loss') + (r && r.d ? ' (' + r.d + ' ' + T('điểm', 'pts') + ')' : ''), 3500);
  return r;
}
// trận minh hoạ sau menu: cảnh nền điện ảnh có chủ đích – hai võ sĩ trang bị đầy đủ tập đối luyện (đánh – đỡ – gạt – lùi),
// không ai ngã/chết, không số sát thương; bản đồ chọn sẵn đẹp, máy quay trôi chậm
const DEMO_SETS = [
  { map: 'temple', a: { w: 'katana', gear: ['b2', 'f1'], look: { skin: '#c99a74', hair: 'topknot', hairC: '#1e1a1a', outfitC: '#3a4058', pantsC: '#22212a', scarf: '#9e1f2a', belt: '#1c1a20', beard: 'stubble' } },
    c: { w: 'spear', gear: ['h1', 'b1', 'f0'], look: { skin: '#b07a56', hair: 'tied', hairC: '#2a2220', outfitC: '#a08a68', pantsC: '#4a3f33', scarf: null, belt: '#3a2a1e', beard: 'mustache' } } },
  { map: 'shrine', a: { w: 'sword', gear: ['b5', 'f5'], look: { skin: '#d0a27c', hair: 'ponytail', hairC: '#2a2420', outfitC: '#2a2830', pantsC: '#18171c', scarf: '#5a1a24', belt: '#3a3440' } },
    c: { w: 'great', gear: ['h6', 'b4', 'f3'], look: { skin: '#a8724e', hair: 'shaved', hairC: '#1a1816', outfitC: '#8a2a1e', pantsC: '#2a1c18', belt: '#1a1210', beard: 'full' } } },
  { map: 'sakura', a: { w: 'rapier', gear: ['b6', 'f1'], look: { skin: '#e0b08c', hair: 'long', hairC: '#3a2a20', outfitC: '#4a2a68', pantsC: '#1e1828', scarf: '#d8b45a', belt: '#2a1a10' } },
    c: { w: 'halberd', gear: ['h0', 'b3', 'f3'], look: { skin: '#c08a64', hair: 'braid', hairC: '#3a3430', outfitC: '#3a6a52', pantsC: '#22302a', belt: '#1a2620', beard: 'goatee' } } },
  { map: 'bamboo', a: { w: 'twin', gear: ['h2', 'b2', 'f1'], look: { skin: '#c99a74', hair: 'short', hairC: '#1e1a1a', outfitC: '#2a2830', pantsC: '#18171c', scarf: '#5a1a24', belt: '#3a3440' } },
    c: { w: 'katana', gear: ['b0', 'f0'], look: { skin: '#b88660', hair: 'bun', hairC: '#4a3a30', outfitC: '#d4d2cc', pantsC: '#3a3d48', scarf: '#3a5a8a', belt: '#2a2c34', beard: 'chin' } } }
];
let demoN = Math.floor(Math.random() * DEMO_SETS.length);
function demo() {
  const D = DEMO_SETS[demoN++ % DEMO_SETS.length], b = newBattle(MAP[D.map] ? D.map : pick(MAPS).id, { noEnd: true });
  const mk = (o, team, x, face, nm) => { const f = b.add(mkFighter({ ...o, s: [], lv: 8, hp: 1, col: o.look.outfitC || o.look.outfit || '#3a4058', name: nm }, team, x, face, 'demo')); f.en = 0; return f; };
  // (đợt 40) võ sĩ bên trái của cảnh nền mang ngoại hình của người chơi (thẻ Ngoại hình) → đổi ngoại hình là thấy ngay ở trang chủ
  const PL = S.load && S.load.look, A0 = PL && typeof PL === 'object' ? { ...D.a, look: { ...PL, outfit: S.load.col } } : D.a;
  const a = mk(A0, 0, -150, 1, 'Demo A'), c = mk(D.c, 1, 150, -1, 'Demo B');
  G = { kind: 'demo', b, phase: 'fight', phaseT: 0, dm: { att: Math.random() < 0.5 ? a : c, ph: 'feel', t: 1.2, n: 0, hits: 0, parry: false, cx: 0, cz: 0, ct: 0 }, set: D };
}
// biên đạo đối luyện: 'feel' (dò khoảng cách, nhích chân) → 'in' (người công áp sát) → 'atk' (1–3 nhát, người thủ đỡ / gạt đúng lúc) → 'out' (cả hai lùi bước) → đổi vai
function demoDrive(dt) {
  const b = G.b, D = G.dm, [p, q] = b.f, R = Math.random; if (!p || !q) return;
  // ngoại hình người chơi đổi (thẻ Ngoại hình) khi cảnh nền đang chạy → võ sĩ trái đổi theo (đối tượng look mới → thân 3D dựng lại)
  if ((G.lkT = (G.lkT || 0) - dt) <= 0) { G.lkT = 0.5; const PL = S.load && S.load.look; if (PL && typeof PL === 'object') { const k = JSON.stringify(PL) + S.load.col; if (G.lkK && k !== G.lkK) p.look = { ...PL, outfit: S.load.col }; G.lkK = k; } }
  for (const f of b.f) { f.hp = f.maxHp; f.guard = 100; f.rage = 0; f.en = 0; const i = f.in; i.mx = 0; i.block = false; i.crouch = false; const o = f === p ? q : p; if (f.st === 'idle' || f.st === 'run' || f.st === 'block') f.face = Math.sign(o.x - f.x) || f.face; }
  const A = D.att, B = A === p ? q : p, dist = Math.abs(A.x - B.x), dir = Math.sign(B.x - A.x) || 1, reach = Math.max(70, A.w.reach * A.sc);
  D.t -= dt;
  if (D.ph === 'feel') { // hai bên giữ thế, nhích chân, giữ khoảng ~ tầm vũ khí dài hơn + 100 (|mx| < 0.2: bước lùi không quay lưng; xa quá thì lướt lùi một bước)
    const want = Math.max(A.w.reach, B.w.reach) + 100; for (const f of b.f) { const o = f === p ? q : p, d = Math.abs(o.x - f.x), s = Math.sign(o.x - f.x) || f.face;
      if (d < want - 70 && f.stepCd <= 0 && (f === p ? 1 : 0) === (Math.floor(b.t * 1.7) & 1)) f.in.step = -s; else if (d < want - 20) f.in.mx = -s * 0.19; else if (d > want + 40) f.in.mx = s * 0.5; else if (Math.sin(b.t * 1.3 + (f === p ? 0 : 2)) > 0.75) f.in.mx = s * 0.19; }
    if (D.t <= 0) { // chọn người công: người đứng xa tâm sàn hơn (đẩy người thủ về giữa, cảnh không trôi ra mép)
      const far = Math.abs(p.x) > Math.abs(q.x) + 40 ? p : Math.abs(q.x) > Math.abs(p.x) + 40 ? q : B; D.att = far; D.ph = 'in'; D.t = 2.2; D.n = 1 + Math.floor(R() * 3); D.hits = 0; D.parry = R() < 0.35; D.pT = 0; }
  } else if (D.ph === 'in') {
    if (dist > reach * 0.95 + 20) { if (D.t > 1.6 && dist > reach + 120 && A.stepCd <= 0) A.in.step = dir; else A.in.mx = dir * 0.85; } else { D.ph = 'atk'; D.t = 2.4; D.next = 0; }
    if (D.t <= 0) { D.ph = 'out'; D.t = 0.9; }
    B.in.block = !D.parry && dist < reach + 90;
  } else if (D.ph === 'atk') {
    D.next -= dt; if (D.next <= 0 && D.hits < D.n && (A.st === 'idle' || A.st === 'run' || (A.st === 'atk' && A.mv && A.t >= (A.mv.can || A.mv.a1)))) { A.in.atk = true; D.hits++; D.next = 0.34 + R() * 0.18; }
    if (dist > reach * 0.95 + 24 && A.st !== 'atk') A.in.mx = dir * 0.7;
    // người thủ: giữ đỡ; lượt gạt thì chỉ giơ thủ ngay trước khung trúng (đỡ hoàn hảo → người công khựng)
    if (D.parry) { const m = A.mv; B.in.block = B.st === 'block' || (A.st === 'atk' && m && A.t >= m.a0 - 0.1); } else B.in.block = true;
    if ((D.hits >= D.n && A.st !== 'atk') || D.t <= 0 || A.st === 'hit') { D.ph = 'out'; D.t = 0.7 + R() * 0.4; D.back = 0; }
  } else if (D.ph === 'out') { // tách ra: cả hai lùi một bước lướt, giữ thế
    B.in.block = D.t > 0.5; if (!D.back) { D.back = 1; for (const f of b.f) if (f.stepCd <= 0 && f.st !== 'hit') { const o = f === p ? q : p; f.in.step = -Math.sign(o.x - f.x) || -1; } }
    if (D.t <= 0) { D.ph = 'feel'; D.t = 1.1 + R() * 1.4; D.att = R() < 0.7 ? B : A; }
  }
  // an toàn: không bao giờ để ngã / bay người (ngoài ý muốn của biên đạo)
  for (const f of b.f) { if (f.st === 'down' || (f.st === 'hit' && !f.ground)) { f.air = false; f.st = 'idle'; f.t = 0; f.vy = Math.max(0, f.vy); }
    if (Math.abs(f.x) > b.W - 60) f.x = Math.sign(f.x) * (b.W - 60); }
}

// ---------- cập nhật ----------
function update(dt) {
  if (!G) return; const b = G.b;
  if (V3.hold) { Input.endFrame(); return; } // đang nạp 3D: giữ trận
  if (b && !b._r3 && !b._r3n && G.kind !== 'demo') rules3(b); // trận do adv.js / tutorial.js tạo
  if (rotHold && G.kind !== 'demo' && G.kind !== 'net') { Input.endFrame(); return; } // gợi ý xoay ngang đang che màn hình: giữ nguyên trận (cả màn VS) tới khi xoay/đóng gợi ý
  if (G.kind !== 'demo') foley(b, G.phase === 'intro' ? 0 : dt); // foley: bước chân theo nền, vải, rút vũ khí đầu hiệp (audio.js)
  if (G.phase === 'intro') { G.phaseT += dt; if (G.phaseT > introLen()) { G.phase = 'fight'; G.phaseT = 0; } const ir = G.phase === 'intro' && G.kind !== 'adv' ? introLen() - G.phaseT : 0; for (const f of b.f) f.intro = ir; Input.endFrame(); return; } // f.intro: vào sàn + trình vũ khí (paint.js introPose)
  if (G.kind !== 'demo') {
    if (G.kind === 'duo') { Input.apply(G.p1, 'p1', 0); Input.apply(G.p2, 'p2', 1); }
    else if (G.p1 && !G.p1.dead) Input.apply(G.p1, 'solo', 0);
  }
  if (G.kind === 'net') { if (G.netHold) { Input.endFrame(); return; } if (G.net) G.net.pre(); } // mất kết nối: giữ nguyên trận · máy chủ: phím của khách; máy khách: gửi phím của mình
  { const aim = S.opt.aim || 'auto', mouseOn = G.kind !== 'duo' && G.kind !== 'demo' && (aim === 'mouse' || (aim === 'auto' && mouseL && mouseT > touchT)), lk = !mouseOn && aim !== 'free';
    for (let i = 0; i < 2; i++) { const f = i ? G.p2 : G.p1; if (f) { f.lockOn = lk && G.kind !== 'demo'; f.mouseAim = false; } }
    if (G.kind === 'net') { G.p1.lockOn = G.foe.lockOn = true; } // online: cả hai máy phải tính hướng đòn giống nhau
    else if (mouseOn && G.p1) { G.p1.mouseAim = true; G.p1.mouseX = scene.toWorld(mouseL[0], mouseL[1])[0]; } }
  if (G.p1 && G.p1.lockOn && Input.key('Tab')) cycleTarget(G.p1, b);
  if (!sandbox() && G.kind !== 'duo' && G.kind !== 'net' && G.kind !== 'demo' && G.p1 && (G.qT = (G.qT || 0) - dt) <= 0) { G.qT = 0.5; const p = G.p1; if (G.qp !== p) { G.qp = p; G.qc = p.casts || 0; G.qd = p.dealt; }
    if ((p.casts || 0) > G.qc) { qAdd('skill', p.casts - G.qc); G.qc = p.casts; } if (p.dealt - G.qd >= 50) { qAdd('dealt', Math.round(p.dealt - G.qd)); G.qd = p.dealt; } if (p.maxCombo >= 5) qAdd('combo', p.maxCombo); }
  if (G.kind === 'adv') { if (G.adv.paused) { Input.endFrame(); return; } G.adv.preStep(dt); }
  if (G.kind === 'lab') { if (G.labPaused) { Input.endFrame(); return; } labStep(dt); }
  if (G.kind === 'tut') Tut.pre(dt);
  if (G.ms && RU.pre(G, dt, G.env || (G.env = { mk: (spec, team, x, face, ctrl) => G.b.add(mkFighter(spec, team, x, face, ctrl)) }))) { Input.endFrame(); return; } // luật trận (rules.js) · true = đang chọn phúc lành
  if (G.kind === 'demo') demoDrive(dt);
  for (const f of b.f) { f.px = f.x; f.py = f.y; }
  if (b.squad) squadThrottle(b);
  b.step(dt);
  if (G.kind === 'lab') labPin();
  if (G.net) { G.net.post(true); for (const f of b.f) netDecay(f, dt); } // online: gom sự kiện/ảnh chụp (chủ) · bỏ thứ trận bóng tự sinh, ghi lịch sử dự đoán (khách)
  for (let i = 0; i < b.ev.length; i++) { try { onEvent(b.ev[i]); } catch (err) { fault('event ' + b.ev[i].k, err); } } b.ev.length = 0; // một sự kiện lỗi không được chặn các sự kiện sau / làm hàng đợi phình mãi
  if (G.kind === 'tut') Tut.post(dt);
  if (G.kind !== 'demo' && !sandbox()) musicHint(G.p1, b); // nhạc: trùm/pha 2/máu thấp/đổi vùng
  if (G.kind === 'adv') G.adv.postStep(dt);
  Input.endFrame();
  if (G.kind === 'demo') { scene.nums.length = 0; scene.texts.length = 0; return; }
  if (G.kind === 'surv') { if (G.p1.dead) { if ((G.phaseT += dt) > 2.2 && G.phase !== 'end') endMatch(false); } else if (!b.f.some((f) => f.team === 1 && f.main && !f.dead)) { G.phaseT += dt; if (G.phaseT > 1.6) { G.phaseT = 0; S.best.surv = Math.max(S.best.surv, G.wave); b.f = b.f.filter((f) => f.team === 0 || !f.dead); nextWave(); } } return; }
  if (G.kind === 'adv' || sandbox()) return;
  if (b.over && G.phase === 'fight') { G.phase = 'ko'; G.phaseT = 0; sfx('ko'); if (G.kind === 'net') Online.ko(G); }
  if (G.phase === 'ko') { G.phaseT += dt; if (G.phaseT > 2.4 && !(G.kind === 'net' && !G.host)) endRound(b.winner); } // online: máy khách chờ máy chủ báo hiệp mới
}
// đội máy: chỉ 2 kẻ gần nhất được áp sát, số còn lại vờn quanh
const SQF = []; let sqP = null; const sqCmp = (a, c) => Math.abs(a.x - sqP.x) - Math.abs(c.x - sqP.x);
function squadThrottle(b) {
  const p = sqP = G.p1, foes = SQF; foes.length = 0; for (const f of b.f) if (f.team === 1 && !f.dead) foes.push(f); foes.sort(sqCmp);
  for (let i = 0; i < foes.length; i++) { const f = foes[i]; f.hold = i >= 2; if (f.hold && f.ctrl === 'ai' && f.st !== 'atk' && f.st !== 'cast' && f.st !== 'chan') { const d = Math.abs(f.x - p.x); f.ai.t = Math.max(f.ai.t, 0.05); f.in.mx = d < 300 ? -Math.sign(p.x - f.x) : d > 420 ? Math.sign(p.x - f.x) : 0; f.in.atk = false; } }
}
function onEvent(e) {
  scene.event(e, G.b);
  if (V3.view && (on3() || (G.kind === 'demo' && V3.shown))) V3.view.event(e);
  if (G.kind === 'demo') return; // trận minh hoạ sau menu: im lặng
  if (e.k === 'sfx') { sfx(e.s); return; }
  audioEvent(e); hudEvent(e);
  if (e.k === 'hit' && G.p1) { if (e.f === G.p1.id) Hub.vibrate && Hub.vibrate(e.big ? 35 : 15); }
  if (e.k === 'hit' && G.kind === 'lab') labHit(e);
  if (G.kind === 'tut') Tut.event(e);
  if (G.ms && !G.ms.pickOnly) RU.event(G, e);
  if (e.k === 'hit' && G.kind === 'adv') G.adv.onHit(e);
  const QK = !sandbox() && G.kind !== 'duo' && G.kind !== 'net';
  if (e.k === 'parry' && G.p1 && (e.f == null || e.f === G.p1.id)) { G.stats.parries++; S.stats.parries++; if (QK) qAdd('parry'); }
  if (e.k === 'pdodge' && G.p1 && e.f === G.p1.id) { S.stats.pdodges = (S.stats.pdodges || 0) + 1; if (QK) qAdd('pdodge'); }
  if (e.k === 'rage' && G.p1 && e.f === G.p1.id && QK) qAdd('rage');
  if (e.k === 'die') { if (G.p1 && e.by === G.p1.id) { G.stats.kills++; S.stats.kills++; if (QK) { qAdd('kill'); if (G.kind === 'adv') { if (!e.main || e.beast) qAdd('mob'); if (e.boss) qAdd('boss'); if (mAdd(G.p1.w.id, e.boss ? 2 : 0.1)) starToast(); } } } if (G.kind === 'adv') G.adv.onDie(e); }
  if (e.k === 'ko') {}
}
// âm thanh theo ngữ cảnh: trúng đòn theo loại vũ khí, vung theo vũ khí, chiêu theo hệ, ngã xuống đất
function audioEvent(e) {
  const W = typeof e.w === 'string' ? WEAPON[e.w] : null;
  if (moveSfx(e, G.b, W && W.g)) return; // đòn đặc biệt, túm/quật, phá thủ, bổ nhào, đổi pha trùm (audio.js)
  if (e.k === 'hit') { if (W) impact(W.g, e.big, e.dmg); }
  else if (e.k === 'swing') { if (W) swingSfx(W.g, e.heavy); }
  else if (e.k === 'cast') { if (SKILL[e.id]) castSfx(SKILL[e.id].g); }
  else if (e.k === 'die' || (e.k === 'land' && e.big)) sfx('fall');
  else if (e.k === 'pdodge') sfx('pdodge');
  else if (e.k === 'counter') sfx('counter');
}
function endRound(winner) {
  const need = G.kind === 'camp' || G.kind === 'squad' || G.kind === 'boss' || G.kind === 'exp' ? 1 : G.kind === 'rank' || G.kind === 'net' ? 2 : (G.cfg.rounds || S.opt.rounds) === 1 ? 1 : Math.ceil((G.cfg.rounds || S.opt.rounds) / 2);
  if (winner === 0) G.wins[0]++; else if (winner === 1) G.wins[1]++;
  collect();
  if (G.wins[0] >= need || G.wins[1] >= need) { if (G.kind === 'net') Online.end(G); endMatch(G.wins[0] >= need); return; }
  G.round++; setupRound(); sfx('round'); if (G.kind === 'net') Online.next(G);
}
function collect() { const p = G.p1; if (!p) return; G.stats.dealt += p.dealt; G.stats.taken += p.taken; G.stats.combo = Math.max(G.stats.combo, p.maxCombo); S.stats.maxCombo = Math.max(S.stats.maxCombo, p.maxCombo); }
function endMatch(win) {
  if (G.phase === 'end') return; G.phase = 'end'; Input.active = false;
  const k = G.kind, st = G.stats, c = G.cfg, res = { kind: k, win, stats: st, gold: 0, lines: [] }; st.time = Math.round((performance.now() - (G.t0 || performance.now())) / 1000);
  if (k === 'net') { collect(); musicMode(win ? 'win' : 'lose'); Hub.sound.play(win ? 'win' : 'lose'); const G0 = G; setTimeout(() => { if (G === G0) Online.result(G0, win); }, 900); return; }
  // Tháp Trùm: thắng tầng giữa → không ra màn kết quả, chọn phúc lành rồi lên tầng tiếp (máu mang theo)
  if (k === 'boss' && c.tower && win && c.tower.floor + 1 < c.tower.list.length) { collect(); S.stats.wins++; S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); qAdd('win'); persist();
    const tw = { ...c.tower, floor: c.tower.floor + 1, hp: Math.min(1, G.p1.hp / G.p1.maxHp + 0.35) }; S.best.tower = Math.max(S.best.tower || 0, tw.floor); musicMode('win'); Hub.sound.play('win');
    const G0 = G; setTimeout(() => { if (G === G0) MUI.towerStep(tw, (next) => { if (G === G0) startMode('boss', { ...c, tower: next }); }); }, 900); return; }
  // Viễn Chinh: thắng giữa lượt → về bản đồ lượt (không màn kết quả); thua / phá đảo → màn kết quả của lượt
  let XR = null;
  if (k === 'exp') { collect(); XR = XP.fightEnd(G, win); if (win) { S.stats.wins++; qAdd('win'); if (G.foe && G.foe.boss) { S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); } } else S.stats.losses++;
    if (XR.cont) { persist(); musicMode('win'); Hub.sound.play(win ? 'win' : 'lose'); const G0 = G; setTimeout(() => { if (G !== G0) return; G = null; Input.active = false; musicMode('menu'); demo(); XP.afterWin(XR); }, 1100); return; } }
  musicMode(win || k === 'duo' ? 'win' : 'lose');
  if (k === 'exp') { const r = XR.res || {}; res.win = !!r.win; res.title = r.title; res.gold = r.gold || 0; res.lines = r.lines || []; res.loot = r.loot; res.best = r.best; Hub.saveScore && Hub.saveScore(r.best || 0, 'exp'); }
  else if (k === 'surv') { collect(); const w = G.wave - 1, S2 = G.surv || { mods: [], boons: [] }; res.win = true; res.title = T('Trụ được ', 'Survived ') + w + T(' đợt', ' waves'); res.gold = RU.survGold(w); if (w > S.best.surv) { S.best.surv = w; res.lines.push(T('Kỷ lục mới!', 'New record!')); } res.best = S.best.surv; Hub.saveScore(w, 'surv'); if (w >= 10) Hub.unlock('surv10');
    if (S2.boons.length) res.lines.push(T('Phúc lành: ', 'Boons: ') + S2.boons.map((id) => T(...RU.BOON[id].t)).join(' · '));
    const nm = (Math.floor(w / 5) + 1) * 5; res.lines.push(T('Mốc tiếp: đợt ', 'Next milestone: wave ') + nm + ' (+' + (RU.survGold(nm) - RU.survGold(w)) + T(' vàng', ' gold') + ')'); }
  else if (k === 'duo') { res.title = win ? T('P1 THẮNG!', 'P1 WINS!') : T('P2 THẮNG!', 'P2 WINS!'); res.score = G.wins.join(' – '); }
  else {
    if (win) S.stats.wins++; else S.stats.losses++;
    const hpPct = G.p1.hp / G.p1.maxHp;
    if (k === 'camp' && c.nm) { const key = campKey(c.ch, c.fi), CH = CAMPAIGN[c.ch], E = CH.fights[c.fi], J = RU.judge(G, win), prevS = (S.camp.ns && S.camp.ns[key]) || 0, R = campRecord(key, win, J, true);
      res.stars = R.stars; res.obj = J.map((r, i) => ({ txt: r.txt, ok: r.ok, isNew: R.newObj[i] })); res.camp = { ch: c.ch, fi: c.fi, nm: 1 }; res.title = win ? T('ÁC MỘNG · CHIẾN THẮNG!', 'NIGHTMARE · VICTORY!') : T('ÁC MỘNG · THẤT BẠI', 'NIGHTMARE · DEFEAT');
      if (win) { res.gold = prevS ? 60 + c.ch * 15 : 180 + c.ch * 70 + (E.boss ? 300 + c.ch * 90 : 0); res.gold += R.newObj.filter(Boolean).length * (50 + c.ch * 15);
        res.loot = [gearDrop({ t: Math.min(9, c.ch + 4), luck: 0.7 + R.stars * 0.1 + (E.boss ? 0.6 : 0), min: prevS ? 1 : E.boss ? 3 : 2, set: GSETS[c.ch % GSETS.length].id })];
        if (E.boss) { S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); } if (E.final && !prevS) Hub.unlock('nightmare'); } }
    else if (k === 'camp') { const key = campKey(c.ch, c.fi), CH = CAMPAIGN[c.ch], E = CH.fights[c.fi], J = RU.judge(G, win), prevS = S.camp.stars[key] || 0, cs0 = chapStars(c.ch), R = campRecord(key, win, J);
      res.stars = R.stars; res.obj = J.map((r, i) => ({ txt: r.txt, ok: r.ok, isNew: R.newObj[i] })); res.camp = { ch: c.ch, fi: c.fi };
      if (win) { res.gold = prevS ? 20 + c.ch * 5 : 80 + c.ch * 45 + (E.boss ? 150 + c.ch * 60 : 0); res.gold += R.newObj.filter(Boolean).length * (30 + c.ch * 10); // mục tiêu mới đạt: thưởng thêm
        // phần thưởng lần đầu: đã có sẵn (mua ở Phiêu lưu) → đổi thành 50% giá bằng vàng và báo rõ, không hiện "Mở khoá" suông
        if (!prevS) { const rw = campReward(campIndex(CAMPAIGN, c.ch, c.fi), campTotal(CAMPAIGN)); if (rw) { if (owns(rw.k, rw.id)) { const g = Math.round((rw.it.price || 0) * 0.5); res.gold += g; res.dupe = { ...rw, gold: g }; } else { grant(rw.k, rw.id); res.unlock = rw; } } }
        // trùm chiến dịch cũng tính vào chỉ số/nhiệm vụ/thành tựu "hạ trùm"
        if (E.boss) { S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); if (!prevS && CH.story) res.story = { t: T(...CH.t), s: T(...CH.story.outro), next: CAMPAIGN[c.ch + 1] ? T(CAMPAIGN[c.ch + 1].vi, CAMPAIGN[c.ch + 1].en) : null }; }
        if (E.final) Hub.unlock('champion'); if (c.fi === CH.fights.length - 1) Hub.unlock('ch' + (c.ch + 1));
        if (!prevS || Math.random() < 0.55 + 0.1 * R.stars) res.loot = [gearDrop({ t: c.ch, luck: 0.12 + R.stars * 0.06 + (prevS ? 0 : 0.25) + (E.boss ? 0.5 : 0), min: prevS ? 0 : E.boss ? 2 : 1, set: GSETS[c.ch % GSETS.length].id })];
        const cs1 = chapStars(c.ch), ch = CHEST_AT.findIndex((n) => cs0 < n && cs1 >= n); if (ch >= 0) res.lines.push(T('Mở được rương ', 'Chest unlocked at ') + CHEST_AT[ch] + T('★ – nhận ở bản đồ chiến dịch', '★ – claim it on the campaign map')); }
      const total = Object.values(S.camp.stars).reduce((a, b) => a + b, 0); if (total >= 90) Hub.unlock('allstars'); }
    else if (k === 'squad') { if (win) { const n = c.n || S.opt.squadN, d = c.diff ?? S.opt.diff; res.gold = 40 * n * (1 + d * 0.5); if (G.squadComp && n >= 3) { res.gold *= 1.15; res.lines.push(T('Hạ đội trưởng ', 'Captain defeated: ') + T(G.squadComp.cap[0], G.squadComp.cap[1]) + ' · +15%'); } if (n >= 5 && d >= 3) Hub.unlock('squad5'); } if (G.squadComp) res.lines.unshift(T(...G.squadComp.t)); }
    else if (k === 'boss') { const d = c.diff ?? S.opt.diff; if (c.tower) { const fl = c.tower.floor + (win ? 1 : 0); S.best.tower = Math.max(S.best.tower || 0, fl); res.gold = RU.towerGold(fl, d); res.title = win ? T('CHINH PHỤC THÁP!', 'TOWER CLEARED!') : T('DỪNG Ở TẦNG ', 'FELL ON FLOOR ') + (c.tower.floor + 1); if (win) res.loot = [gearDrop({ t: 5 + d, luck: 0.5 + d * 0.2, min: 2 })];
        res.lines.push(T('Tầng đã vượt: ', 'Floors cleared: ') + fl + '/' + c.tower.list.length + T(' · Kỷ lục ', ' · Best ') + S.best.tower); if (c.tower.boons.length) res.lines.push(T('Phúc lành: ', 'Boons: ') + c.tower.boons.map((id) => T(...RU.BOON[id].t)).join(' · '));
        if (win) { S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); } }
      else if (win) { res.gold = 60 + d * 45; S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); } }
    else if (k === 'rank') { S.rankLive = 0; const r = rankResult(win); res.gold = r.gold; res.rank = r; if (win && Math.random() < 0.4) res.loot = [gearDrop({ t: Math.min(9, 1 + r.tier), luck: 0.1 * r.tier })]; res.score = G.wins.join(' – '); if (win) qAdd('rank'); if (r.tier >= 6) Hub.unlock('legend');
      const nt = TIERS[r.tier + 1]; res.lines.push(nt ? T('Còn ', '') + (nt.at - r.pts) + T(' điểm tới ', ' pts to ') + T(nt.vi, nt.en) + T(' (thưởng lên hạng ', ' (promotion bonus ') + (200 + (r.tier + 1) * 100) + T(' vàng)', ' gold)') : T('Bậc cao nhất – giữ vững tới cuối mùa', 'Top tier – hold it until the season ends')); }
    else if (c.chal && c.chal.kind === 'tw') MUI.twResult(G, win, res); // Tháp Thiên Tầng (modeui.js)
    else if (c.chal) { const C = c.chal, J = RU.judge(G, win), rec = S.chal[C.kind] && S.chal[C.kind].key === C.key ? S.chal[C.kind] : (S.chal[C.kind] = { key: C.key, won: 0, bits: 0 });
      res.obj = J.map((r, i) => ({ txt: r.txt, ok: r.ok, isNew: r.ok && !(rec.bits & (1 << i)) })); res.chal = C.kind;
      if (win) { if (!rec.won) { rec.won = 1; res.gold += C.gold; res.loot = [gearDrop({ t: Math.min(9, (C.prog || 0) + (C.kind === 'w' ? 2 : 0)), luck: C.kind === 'w' ? 0.9 : 0.4, min: C.kind === 'w' ? 2 : 1 })]; res.lines.push(T('Phần thưởng thử thách ', 'Challenge reward ') + (C.kind === 'd' ? T('ngày', '(daily)') : T('tuần', '(weekly)'))); } J.forEach((r, i) => { if (r.ok && !(rec.bits & (1 << i))) { rec.bits |= 1 << i; res.gold += C.og; } }); }
      res.stars = win ? 1 + [0, 1].filter((i) => rec.bits & (1 << i)).length : 0; }
    else { if (win) { res.gold = 30 + (c.diff ?? S.opt.diff) * 30; if ((c.diff ?? S.opt.diff) >= 4) Hub.unlock('legend'); } res.score = G.wins.join(' – '); }
    if (!res.title) res.title = win ? T('CHIẾN THẮNG!', 'VICTORY!') : T('THẤT BẠI', 'DEFEAT');
    if (G.ms && G.ms.timeout) res.lines.unshift(T('Hết giờ – phân định theo máu còn lại', 'Time out – decided on remaining health'));
    if (res.loot) for (const it of res.loot) if (it && it.r >= 3) qAdd('gearE');
    if (win) { qAdd('win'); if (hpPct >= 0.75) qAdd('flaw'); const L1 = k === 'camp' || k === 'rank' || c.chal ? S.loadP : S.load; res.star = mAdd(L1.w, 1); }
    if (win && hpPct >= 0.999) Hub.unlock('flawless');
  }
  if (st.combo >= 15) Hub.unlock('combo15'); if (st.parries >= 5) Hub.unlock('parry5');
  // tiến trình dài hạn (progression.js): chỉ số, nhiệm vụ tuần, thành tựu, danh hiệu
  res.prog = matchEnd({ kind: k, win: res.win, hp: G.p1 ? G.p1.hp / G.p1.maxHp : 0, diff: c.diff ?? S.opt.diff, wave: (G.wave || 1) - 1, tier: c.tier });
  res.gold = Math.round(res.gold); if (res.gold) addGold(res.gold); persist(true);
  if (res.prog && res.prog.ach && res.prog.ach.length) setTimeout(() => sfx('achieve'), 1500); // tiếng mở thành tựu sau nhạc hiệu
  if (win && k !== 'duo') Hub.sound.play('win'); else if (!win) Hub.sound.play('lose');
  const G0 = G; setTimeout(() => { if (G === G0) UI.result(res); }, 400); // đã rời trận (Back/Menu) trong 0,4 s → không bật màn kết quả đè lên menu
}
API.retry = () => { const k = G && G.kind; let c = G && G.cfg; if (k === 'camp' && c && !c.nm) c = { ...c, assist: MUI.campAssist(c.ch, c.fi) }; G.foeSpec = null; startMode(k, c); };
// trận tiếp: mở màn chuẩn bị (luật, mục tiêu, chọn lối đi) thay vì ném thẳng vào trận
API.next = () => { const c = G.cfg; if (c.nm) { const fi = c.fi + 1; G = null; Input.active = false; musicMode('menu'); demo(); if (fi >= CAMPAIGN[c.ch].fights.length) UI.home(), MUI.campMap(c.ch, 1); else MUI.brief(c.ch, fi, 1); return; } let fi = c.fi + 1, ch = c.ch; if (fi >= CAMPAIGN[ch].fights.length) { fi = 0; ch++; } if (ch >= CAMPAIGN.length) { toMenu(); return; } G = null; Input.active = false; musicMode('menu'); demo(); MUI.brief(ch, fi); };
API.pause = () => Hub.pause();
// đồ họa 3D / 2D cổ điển + luật đánh 3D (giao diện Cài đặt gọi)
API.r3d = () => ({ mode: r3dMode(), on: on3(), can: gl2(), loaded: !!V3.view, fail: V3.fail, q: S.opt.q3 || 'auto', look: S.opt.look3 || 'vohiep', stats: V3.view ? V3.view.stats() : null, rules: G && G.b && G.b.r3 ? { ...G.b.r3 } : rulesFor(G ? G.kind : 'duel', S.opt, want3()) });
API.setR3d = (m) => { S.opt.r3d = m === '3d' || m === '2d' ? m : 'auto'; if (m !== '2d') V3.fail = false; persist(); if (want3() && G && G.kind !== 'demo' && !V3.view) need3(); };
API.setQ3 = (q) => { S.opt.q3 = q; persist(); if (V3.view) V3.view.setQuality(q || 'auto'); };
API.has3D = () => gl2() && !V3.fail;
API.setRender3D = (on) => API.setR3d(on ? '3d' : '2d');
API.r3dInfo = () => { const s = V3.view ? V3.view.stats() : null; return s ? { fps: s.fps, calls: s.calls, tris: s.tris, q: s.q } : null; };
API.setRules3 = () => { for (const k of ['st3', 'side3', 'par3', 'face3']) API.setRule3(k, S.opt[k] == null ? 'auto' : S.opt[k]); };
API.setLook3 = (id) => { S.opt.look3 = id; persist(); if (V3.view) V3.view.setLook(id); };
API.setRule3 = (k, v) => { if (!['st3', 'side3', 'par3', 'face3'].includes(k)) return; if (v == null || v === 'auto') delete S.opt[k]; else S.opt[k] = v ? 1 : 0; persist(); if (G && G.b && G.kind !== 'demo') { const R = rulesFor(G.kind, S.opt, want3()); Input.side3 = !!R.side; if (G.b._r3 && R3M) R3M.update3(G.b, R); else { G.b._r3n = 0; rules3(G.b); } } };
API.load3 = () => load3();
API.online = () => Online.open();
API.set = (g) => { G = g; };
API.toMenu = () => toMenu();
API.setupRound = () => setupRound();
API.endMatch = (w) => endMatch(w);
API.current = () => G;

// ---------- vòng lặp khung hình + điều chỉnh chất lượng ----------
// Logic chạy bước cố định 120 Hz; vẽ theo nhịp màn hình (60/90/120/144 Hz) với nội suy vị trí.
// Khử rung nhịp: khung dài gần đúng bội số bước (120 Hz → 1 bước, 60 Hz → 2 bước) được khớp vào bội số đó, phần lệch dồn lại
// và trả dần → không còn xen kẽ 0/2 bước mỗi khung trên màn 120 Hz. Tối đa 12 bước/khung (máy quá chậm → chậm lại chứ không xoắn ốc).
const STEP = 1 / 120, MAXSTEP = 12;
let demoEma = 1 / 60, demoN2 = 0, demoSlow = false, demoSkipped = false;
let rawDt = 0, last = 0, acc = 0, drift = 0, fps = 0, fpsN = 0, fpsT = 0, rdt = 0, odd = false, boot = 12, idle = false;
const nowT = () => { const t = document.timeline && document.timeline.currentTime; return typeof t === 'number' ? t : performance.now(); };
// Bộ điều chỉnh chất lượng: đo khoảng cách khung (gồm cả thời gian GPU/raster) và thời gian JS mỗi khung theo cửa sổ 0.5 s.
// Hạ bậc khi 2 cửa sổ liền (≈1 s) chậm hơn ngân sách; nâng bậc khi 8 cửa sổ liền (≈4 s) đạt nhịp màn hình và JS dùng < 45% ngân sách;
// nâng xong mà lại phải hạ trong 5 s → khoá nâng với thời gian chờ gấp đôi (8 s → tối đa 2 phút) để không dao động.
const QC = (() => {
  const iv = new Float32Array(256), srt = new Float32Array(256), pb = new Float32Array(16); let pn = 0; let n = 0, wT = 0, work = 0, slow = 0, good = 0, hold = 0, vs = 1 / 60, upT = -1e9, back = 12, block = 0, t = 0, noChase = false, from = null;
  const api = {
    reset() { n = 0; wT = 0; work = 0; slow = 0; good = 0; hold = 1.5; from = null; },
    hz: () => Math.round(1 / vs),
    // khung không vẽ (lúc khởi động, đang tạm dừng, khung bỏ của trận minh hoạ) rất rẻ → khoảng cách khung = đúng nhịp màn hình.
    // Nhờ vậy màn 120 Hz vẫn nhận ra được dù trận nặng chỉ chạy 60 fps (đo lúc đang vẽ thì không phân biệt được).
    probe(raw) { if (raw > 0.004 && raw < 0.04) { pb[pn++ & 15] = raw; if (pn >= 6) { const a = Array.from(pb.subarray(0, Math.min(pn, 16))).sort((x, y) => x - y), m = a[a.length >> 1]; if (m < vs * 0.97 || m > vs * 1.03) vs = Math.max(1 / 165, m); } } },
    // raw: khoảng cách khung (s); js: thời gian JS khung này (s); live: đang trong trận thật (không tạm dừng/menu)
    frame(raw, js, live) {
      t += raw; if (raw > 0.25) { hold = Math.max(hold, 0.6); return; } // khựng lớn (nạp bản đồ, GC, tab ẩn) không tính
      if (n < 256) iv[n++] = raw; wT += raw; work += js;
      if (wT < 0.5) return;
      // ước lượng nhịp màn hình: phân vị 25% khoảng cách khung
      const a = srt.subarray(0, n); a.set(iv.subarray(0, n)); a.sort(); const p25 = a[n >> 2], jsAvg = work / n;
      // khung đang vẽ chỉ có thể cho thấy màn nhanh hơn ước lượng; màn chậm đi (120 → 60 Hz tiết kiệm pin) nhận qua probe()
      if (p25 < vs * 0.97) vs = Math.max(1 / 165, p25);
      let sum = 0; for (let i = 0; i < n; i++) sum += Math.min(iv[i], vs * 3); const avg = sum / n; n = 0; wT = 0; work = 0;
      if (hold > 0) { hold -= 0.5; return; }
      if (!live || __dsqFix()) { slow = good = 0; return; }
      // màn > 75 Hz: chỉ hạ độ phân giải (tối đa 2 bậc) để đuổi nhịp màn hình; nếu hạ mà không nhanh hơn ≥ 13% → trả lại bậc cũ, thôi đuổi
      // (giữ ảnh nét ở 60 fps còn hơn mờ mà vẫn 60). Dưới ~52 fps mới tắt hiệu ứng / hạ tiếp.
      const L = ladder(), hi = vs < 1 / 75, chase = hi && !noChase && qLv < 2, budget = hi && !chase ? 1 / 52 : vs * 1.25, goal = hi && !chase ? 1 / 60 : vs;
      if (from) { const f = from; from = null; if (avg > f.avg * 0.87) { noChase = true; setLv(f.lv); hold = 1; return; } }
      // (đợt 30) phản ứng nhanh: chậm nặng (> 1,6 × ngân sách) hạ ngay sau 1 cửa sổ (0,5 s); rất nặng (> 2,2 ×, vd. 25 fps trên màn 60 Hz) hạ 2 bậc một lần
      if (avg > budget) { good = 0; const sev = avg > budget * 1.6 && !chase; if ((++slow >= 2 || sev) && qLv < L.length - 1) { if (t - upT < 5) { back = Math.min(120, back * 2); block = t + back; } if (chase && avg < 1 / 52) from = { lv: qLv, avg }; setLv(qLv + (sev && avg > budget * 2.2 ? 2 : 1)); slow = 0; hold = sev ? 0.5 : 1; } return; }
      slow = 0;
      if (avg <= goal * 1.08 && jsAvg < goal * 0.45 && qLv > 0 && t > block) { if (++good >= 8) { setLv(qLv - 1); upT = t; good = 0; hold = 1; } } else good = 0;
    }
  };
  return api;
})();
const __dsqFix = () => !!(window.__dsq && window.__dsq.fixQ);
let lvSaveT = 0;
function setLv(lv) {
  const L = ladder(); qLv = Math.max(0, Math.min(L.length - 1, lv)); const [q, k] = L[qLv];
  resK = k; if (scene.quality !== q) { scene.quality = q; S.opt.quality = q; } // không vẽ lại phông: bản đồ sau sẽ nạp theo bậc mới
  resize(false);
  if (gfxMode() === 'auto') { S.opt.gfxLv = qLv; const n = performance.now(); if (n - lvSaveT > 5000) { lvSaveT = n; persist(); } }
}
function tick() {
  frameNo++; const now = nowT(); const raw = last ? Math.max(0, (now - last) / 1000) : STEP; last = now; rawDt = raw;
  if (document.hidden) return; // tab ẩn: không vẽ, không chạy logic
  const paused = Hub.paused && !(G && G.kind === 'net'), t0 = performance.now(); // online: bảng tạm dừng chỉ là menu – trận vẫn chạy (đối thủ vẫn đang đánh)
  if (!paused) {
    let d = Math.min(raw, MAXSTEP * STEP); const k = Math.round(d / STEP);
    if (k >= 1 && Math.abs(d - k * STEP) < 0.0007 * k) { drift += d - k * STEP; d = k * STEP; if (Math.abs(drift) > STEP * 0.5) { d += drift; drift = 0; } }
    acc += d; let s = 0; try { while (acc >= STEP && s < MAXSTEP) { update(STEP); acc -= STEP; s++; } } catch (err) { fault('update', err); acc = 0; } if (s >= MAXSTEP) acc = 0;
    if (PF) { PF.up += performance.now() - t0; PF.steps += s; }
  } else { acc = 0; drift = 0; if (G && G.kind !== 'demo' && $('ui').hidden && Input.padStart()) Hub.resume(); }
  // tạm dừng: khung đã vẽ giữ nguyên dưới lớp phủ → không vẽ lại mỗi khung (đỡ pin/GPU)
  // trận minh hoạ sau menu trên màn > 75 Hz: vẽ 1 khung / 2 (60 fps là đủ, đỡ nóng máy)
  // máy yếu không giữ nổi 50 fps cho cảnh minh hoạ (bộ chỉnh chất lượng không chạy ở menu): vẽ đều 1 khung / 2 thay vì giật lúc nhanh lúc chậm
  if (G && G.kind === 'demo' && !paused) { if (!demoSkipped) demoEma += (Math.min(0.1, raw) - demoEma) * 0.05; if (!demoSlow) { demoN2 = demoEma > 1 / 48 ? demoN2 + 1 : 0; if (demoN2 > 90) demoSlow = true; } } else { demoEma = 1 / 60; demoN2 = 0; demoSlow = false; }
  // hết trận, màn kết quả / trang bị đang phủ trận: trận phía sau chỉ còn chuyển động nền → vẽ ~12 khung/giây như màn phụ của cảnh minh hoạ (đỡ pin/nóng máy)
  const demoSkip = G && (G.kind === 'demo' ? demoThrottle(raw) || ((QC.hz() > 75 || demoSlow) && (odd = !odd)) : G.phase === 'end' && !uiEl.hidden && !paused && demoThrottle(raw)); demoSkipped = !!demoSkip && G.kind === 'demo';
  rdt += Math.min(0.05, raw);
  // 12 khung đầu chỉ đo nhịp màn hình (trang vừa hiện, chưa cần vẽ); đo khi khung trước cũng không vẽ thì mới đúng nhịp thật
  let skip = boot > 0; if (skip) boot--;
  const t1 = PF ? performance.now() : 0;
  if (!skip && !(paused && drawn) && !demoSkip && !document.documentElement.classList.contains('mcover')) { try { render(paused ? 1 : acc / STEP, Math.min(0.05, rdt)); } catch (err) { fault('render', err); if (ctx.reset) ctx.reset(); else cv.width = cv.width; } rdt = 0; drawn = paused; } else skip = true; // lỗi vẽ: xoá ngăn xếp save() dở dang của khung lỗi
  if (PF) { if (!skip) { PF.rn += performance.now() - t1; PF.draws++; } PF.frames++; }
  if (skip && idle) QC.probe(raw); idle = skip;
  if (!paused) drawn = false;
  fpsN++; fpsT += raw; if (fpsT > 0.5) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; }
  QC.frame(raw, (performance.now() - t0) / 1000, !paused && !!G && G.kind !== 'demo' && G.phase !== 'end' && !!$('ui').hidden && !on3()); // 3D: gov.js lo (không hai bộ cùng hạ)
  if ((preT += raw) > 0.7) { preT = 0; preLoop(); }
}
// (perf) dựng trước phông trong luồng phụ: ở menu → bản đồ trận đang chọn (bấm Đấu là vào ngay); hết trận → bản đồ cảnh minh hoạ kế tiếp (về menu không khựng)
let preT = 0;
// đo hiệu năng (chỉ khi công cụ kiểm thử đặt __dsq.pf = {}): ms logic / ms vẽ cộng dồn
let PF = null;
// lỗi bất ngờ trong vòng lặp: ghi một lần mỗi loại (kiểm thử vẫn bắt được) nhưng game chạy tiếp thay vì đứng hình
const FAULTS = new Set();
// lỗi lặp lại liên tục (> 90 khung liền) thì không nuốt nữa: ném ra để Hub hiện hộp "game gặp lỗi / tải lại" thay vì màn hình đứng im
let frameNo = 0, faultLast = -9, faultRun = 0;
function fault(where, err) { if (faultLast !== frameNo) { faultRun = faultLast === frameNo - 1 ? faultRun + 1 : 1; faultLast = frameNo; if (faultRun > 90) { faultRun = 0; throw err; } }
  const k = where + ':' + (err && err.message); if (FAULTS.has(k) || FAULTS.size > 20) return; FAULTS.add(k); console.error('[chien-hon] ' + where, err); }
function preLoop() { if (!G || document.hidden) return;
  if (G.kind === 'demo') { const m = S.opt.map; if (m && MAP[m]) scene.prebake(m, SC); return; }
  if (G.phase === 'end' && G.kind !== 'adv') { const m = demoMap(); if (m) scene.prebake(m, SC);
    // trận đã xong mà người chơi đã rời màn kết quả về trang chủ / bản đồ chiến dịch (không qua API.menu) → thay trận đứng hình phía sau bằng cảnh minh hoạ
    const sc = uiEl.dataset.scr; if (!uiEl.hidden && (sc === 'home' || sc === 'camp') && !Hub.paused) { G = null; Input.active = false; demo(); if (sc === 'home') musicMode('menu'); } } }
// tuỳ chọn hiệu ứng: tắt số sát thương, giảm/tăng độ rung (chỉ co giãn phần rung mới phát sinh)
let shPrev = 0, kPrev = 0;
function fxPrefs() { if (S.opt.nums === 0) scene.nums.length = 0; if (S.opt.flash === 0) { if (scene.flash > 0.03) scene.flash = 0.03; scene.bolt = 0; } const k = S.opt.shake == null ? 1 : S.opt.shake; if (k === 1) return;
  if (scene.shake > shPrev) scene.shake = shPrev + (scene.shake - shPrev) * k;
  const kk = Math.hypot(scene.kx, scene.ky); if (kk > kPrev + 0.01) { const m = (kPrev + (kk - kPrev) * k) / kk; scene.kx *= m; scene.ky *= m; } }
const FOCUS = [], DOPT = { lt: null, en: false, scale: 1, bars: 0, names: false, under: null, over: null };
function render(alpha, dt) {
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  if (!G) { ctx.fillStyle = '#0b0a09'; ctx.fillRect(0, 0, VW, VH); return; }
  if (V3.hold && G.kind !== 'demo') { drawLoad3(dt); return; }
  if (G.kind === 'demo' && V3.view) { const h3 = P3.home(V3, G.b, Hub.paused ? 1 : alpha, Hub.paused ? 0 : dt); if (h3) { if (h3 === 1) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); } if (HUD.on) HUD.end(); return; } }
  if (V3.view && V3.view.dead) drop3('context');
  if (on3()) { render3(alpha, dt); return; }
  if (V3.shown) { V3.cv.style.display = 'none'; V3.shown = false; }
  const b = G.b, paused = Hub.paused;
  for (const f of b.f) { if (f.px != null && !paused) { f.rx = f.px + (f.x - f.px) * alpha; f.ry = f.py + (f.y - f.py) * alpha; } else { f.rx = f.x; f.ry = f.y; } if (f.nox || f.noy) { f.rx += f.nox || 0; f.ry += f.noy || 0; } } // online: độ lệch sau ảnh chụp trượt dần
  let focus = null; // mảng/đối tượng dùng lại mỗi khung (không tạo rác cho GC)
  if (G.kind === 'adv') focus = G.adv.focus(); else if (G.kind !== 'demo') { focus = FOCUS; focus.length = 0; for (const f of b.f) if (f.main && !f.dead && (f.team === 0 || Math.abs(f.x - G.p1.x) < 900)) focus.push(f); }
  if (!paused || snapCam) scene.frame(b, focus, VW, VH, paused ? 0 : dt, G.kind === 'adv');
  if (snapCam) { snapCam = false; const c = scene.cam; c.x = c.tx; c.y = c.ty; c.z = c.tz; }
  if (G.kind === 'demo') demoCam(dt, paused);
  fxPrefs();
  const o = DOPT, adv = G.kind === 'adv'; o.lt = G.p1 && G.p1.lockOn && G.kind !== 'duo' ? G.p1.lt : null; o.en = Hub.lang() === 'en'; o.scale = SC; o.bars = G.kind === 'demo' ? 0 : G.kind === 'squad' || G.kind === 'surv' || adv ? 1 : 0; o.names = adv; o.under = adv ? G.adv.under : null; o.over = adv ? G.adv.over : null;
  scene.draw(ctx, b, VW, VH, paused ? 0 : dt, o);
  shPrev = scene.shake; kPrev = Math.hypot(scene.kx, scene.ky);
  if (G.kind === 'demo') { if (HUD.on) HUD.end(); demoPost(); return; }
  const th = PF ? performance.now() : 0; drawHUD(dt); if (G.kind === 'lab') labHUD(); if (PF) PF.hud = (PF.hud || 0) + performance.now() - th;
  if (S.opt.fps && !HUD.on) { ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui'; ctx.textAlign = 'left'; ctx.fillText(fps + ' FPS', 8 + Touch.safe.l, VH - 8 - Touch.safe.b); }
}

// ---------- vẽ trận bằng 3D: lớp WebGL (#gl3) dưới, canvas 2D trong suốt ở trên chỉ còn HUD, số sát thương, chữ, dấu khoá mục tiêu ----------
const V2 = { z: 1, gy: 0, cx: 0, x: 0, y: 0 }, SCR3 = { x: 0, y: 0 }; let vwOv = 0; const setVwOv = (w) => { vwOv = w; };
function arenaKey() { const b = G.b, m = (b.map && b.map.id) || 'temple'; if (G.kind === 'adv' && G.adv) return 'adv:' + (G.adv.ri | 0) + ':' + m; if (G.kind === 'boss' && G.cfg && G.cfg.tower) return 'tower:' + G.cfg.tower.floor + ':' + m; if (G.kind === 'boss') return 'boss:' + (G.cfg.boss || '') + ':' + m; if (G.kind === 'lab') return 'lab'; if (G.kind === 'tut') return 'tutorial'; return m; }
function render3(alpha, dt) {
  const b = G.b, paused = Hub.paused && G.kind !== 'net', v = V3.view;
  if (!V3.shown) { V3.cv.style.display = 'block'; V3.shown = true; size3(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(SC, 0, 0, SC, 0, 0);
  for (const f of b.f) { if (f.px != null && !paused) { f.rx = f.px + (f.x - f.px) * alpha; f.ry = f.py + (f.y - f.py) * alpha; } else { f.rx = f.x; f.ry = f.y; } if (f.nox || f.noy) { f.rx += f.nox || 0; f.ry += f.noy || 0; } }
  let focus = null; if (G.kind === 'adv') focus = G.adv.focus(); else { focus = FOCUS; focus.length = 0; for (const f of b.f) if (f.main && !f.dead && (f.team === 0 || !G.p1 || Math.abs(f.x - G.p1.x) < 900)) focus.push(f); }
  if (v.b !== b) v.setBattle(b, (b.map && b.map.id) || 'temple', { kind: G.kind, arena: arenaKey(), intro: G.kind !== 'adv' && !sandbox() });
  const P = v.pref; P.shake = S.opt.shake == null ? 1 : S.opt.shake; P.flash = S.opt.flash !== 0; P.blood = S.opt.blood !== 0;
  // cảm ứng: cụm nút bên phải (đấu đôi: hai bên) che võ sĩ → khung máy quay nới thêm phía có nút, võ sĩ dồn vào vùng trống
  const pad = Touch.on && G.kind !== 'adv' ? (VW / VH > 1.8 ? 0.42 : 0.26) : 0, R3O = render3.o || (render3.o = {}); R3O.focus = focus; R3O.p1 = G.p1; R3O.paused = paused; R3O.padR = pad; R3O.padL = G.kind === 'duo' ? pad : 0; R3O.freeR = pad ? (VW / VH > 1.8 ? 0.36 : 0.3) : 0; R3O.freeL = G.kind === 'duo' ? R3O.freeR : 0;
  // bộ điều chỉnh 3D (gov.js) chỉ đo lúc đang đánh thật; nhịp màn từ QC (đo lúc rảnh); khoảng cách khung thật gồm cả GPU
  R3O.live = !paused && G.kind !== 'demo' && G.phase !== 'end' && uiEl.hidden && !__dsqFix(); R3O.vs = 1 / QC.hz(); R3O.raw = rawDt;
  v.render(alpha, dt, R3O);
  const k = VW / Math.max(1, boxW || cv.parentElement.clientWidth || VW); if (v.view2d(k, V2)) scene.view = V2;
  const d2 = paused ? 0 : dt; scene.time += d2; scene._dt = d2; scene._b = b; scene._vw = VW; scene._vh = VH; scene.parts.length = 0; scene.fx.length = 0; // hạt/hiệu ứng 2D không vẽ ở chế độ 3D
  const z = V2.z, WX = (x) => (x - V2.x) * z + V2.cx, WY = (y) => V2.gy + (y - V2.y) * z, o = DOPT, adv = G.kind === 'adv';
  o.lt = G.p1 && G.p1.lockOn && G.kind !== 'duo' ? G.p1.lt : null; o.en = Hub.lang() === 'en'; o.scale = SC; o.under = adv ? G.adv.under : null; o.over = adv ? G.adv.over : null;
  v.setBackdrop(o.under, setVwOv); // phông Phiêu lưu: dán vào không gian 3D sau đường đấu (không che võ sĩ)
  if (G.kind === 'squad' || G.kind === 'surv' || adv) tags3(b, k);
  if (o.lt && !o.lt.dead) scene.drawLock(ctx, o.lt, WX, WY, z, scene.time);
  scene.drawNums(ctx, WX, WY, z, d2, o);
  if (o.over) o.over(ctx, WX, WY, z);
  const th = PF ? performance.now() : 0; drawHUD(dt); if (G.kind === 'lab') labHUD(); if (PF) PF.hud = (PF.hud || 0) + performance.now() - th;
  if (S.opt.fps && !HUD.on) { const st = v.stats(); ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui'; ctx.textAlign = 'left'; ctx.fillText(fps + ' FPS · 3D ' + st.q + ' ' + Math.round(st.scale * 100) + '% · ' + st.calls + ' lượt vẽ · ' + Math.round(st.tris / 1000) + 'k tam giác', 8 + Touch.safe.l, VH - 8 - Touch.safe.b); }
}
// thanh máu nhỏ trên đầu địch (đội / sinh tồn / phiêu lưu) – vị trí chiếu từ khung xương 3D
function tags3(b, k) { const v = V3.view; for (const f of b.f) { if (f.team === 0 || f.dead || !f.main || f.vanish || f.gone) continue; const h = (f.hh || 150) * (f.sc || 1) + 22, s = v.toScreen(f.rx != null ? f.rx : f.x, (f.ry != null ? f.ry : f.y) - h, f.z || 0, SCR3); if (!s) continue;
  const x = s.x * k, y = s.y * k, w = f.boss ? 70 : 46, r = Math.max(0, f.hp / f.maxHp); ctx.fillStyle = 'rgba(8,7,6,0.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); ctx.fillStyle = r < 0.3 ? HC.hpLo : f.elite || f.boss ? '#e0b45a' : '#d8cfc0'; ctx.fillRect(x - w / 2, y, w * r, 4);
  if (f.st3 != null && G.b.r3 && G.b.r3.st && !f.beast) { ctx.fillStyle = f.tired ? HC.accL : 'rgba(140,200,150,0.85)'; ctx.fillRect(x - w / 2, y + 5, w * Math.max(0, f.st3) / 100, 2); } } }
// màn chờ nạp 3D (lần vào trận đầu tiên; thường < 1 s khi đã có trong bộ nhớ đệm)
function drawLoad3(dt) { ctx.setTransform(SC, 0, 0, SC, 0, 0); ctx.fillStyle = '#0d0a09'; ctx.fillRect(0, 0, VW, VH); const t = (V3.lt = (V3.lt || 0) + (dt || 0.016)), cx = VW / 2, cy = VH / 2;
  ctx.textAlign = 'center'; ctx.fillStyle = '#ece6da'; ctx.font = '700 22px Georgia, serif'; ctx.fillText(T('Đang dựng sàn đấu 3D…', 'Building the 3D arena…'), cx, cy - 8);
  ctx.fillStyle = 'rgba(236,230,218,0.16)'; ctx.fillRect(cx - 120, cy + 12, 240, 3); const u = (t * 0.7) % 1; ctx.fillStyle = '#c9573b'; ctx.fillRect(cx - 120 + Math.max(0, u - 0.3) * 240, cy + 12, Math.min(0.3, u) * 240, 3); }
// máy quay cảnh nền: khung cố định hơi rộng, trôi ngang + "thở" zoom rất chậm; cặp võ sĩ đặt lệch sang phải khi trình đơn chiếm bên trái
let demoSide = 0.5, demoSideT = 0, demoBand = null;
function demoCam(dt, paused) {
  const c = scene.cam, D = G.dm, b = G.b, [p, q] = b.f; if (!p || !q) return;
  if ((demoSideT -= dt) <= 0) { demoSideT = 0.5; const m = document.querySelector('#ui:not([hidden]) .home .hmenu') || document.querySelector('#ui:not([hidden]) .home'); let side = 0.5;
    { const br = document.querySelector('#ui:not([hidden]) .home .hbrand .gold') || document.querySelector('#ui:not([hidden]) .home .hbrand'), k = VW / Math.max(1, ORI.w); if (br && m && VH > VW) { const a = ORI.rect(br).bottom * k, bt = ORI.rect(m).top * k; demoBand = bt - a > 60 ? [a, bt] : null; } else demoBand = null; }
    if (m && VW > VH * 1.2) { const r = ORI.rect(m), k = VW / Math.max(1, ORI.w), right = (r.right) * k; if (right < VW * 0.72) side = Math.min(0.74, (right + VW) / 2 / VW + 0.02); } demoSide = side; }
  const mid = ((p.rx ?? p.x) + (q.rx ?? q.x)) / 2, land = VW >= VH, T = scene.time;
  // cỡ người ≈ 52% chiều cao màn (khung "điện ảnh" rộng hơn trận đấu một chút), màn dọc thì bé hơn
  const H = (p.hh || 150) * (p.sc || 1) + 14, zt = Math.max(0.3, Math.min(2.1, (land ? 0.44 : demoBand ? (demoBand[1] - demoBand[0]) * 0.8 / VH : 0.17) * VH / H)) * (1 + Math.sin(T * 0.11) * 0.035);
  const span = Math.abs((p.rx ?? p.x) - (q.rx ?? q.x)) / 2 + 115, halfW = Math.min(demoSide, 1 - demoSide) * VW - 12; let zf = Math.min(zt, Math.max(0.3, halfW * 1.2 / span));
  if (!D.ct) { D.cx = mid; D.cz = zf; D.ct = 1; }
  const k = paused ? 0 : 1 - Math.exp(-dt * 0.9); D.cx += (mid - D.cx) * k; D.cz += (zf - D.cz) * (paused ? 0 : 1 - Math.exp(-dt * (zf < D.cz ? 1.6 : 0.5)));
  const cf = scene.cf || 0.5, z = D.cz; c.z = z; c.x = D.cx - (demoSide - cf) * VW / z + Math.sin(T * 0.07) * 26; c.tz = z; c.tx = c.x;
  if (!land) { const gyT = demoBand ? (demoBand[1] - 6) / VH : 0.565; c.y = (scene.gyF(VW, VH) - gyT) * VH / z; c.ty = c.y; } // màn dọc: đặt cặp võ sĩ vào khoảng trống dưới tên game
}
// màn phụ (phụ lục, trang bị, cài đặt…) phủ kín gần hết cảnh nền → chỉ vẽ cảnh nền ~12 khung/giây (đỡ CPU/pin, mắt không thấy khác)
let demoAcc = 0; const uiEl = $('ui');
// trang chủ trên điện thoại / máy yếu: cảnh nền 30 khung/giây (nhịp "phim", đỡ nóng máy); máy tính giữ 60
function demoThrottle(raw) { const sub = !uiEl.hidden && uiEl.dataset.scr && uiEl.dataset.scr !== 'home', iv = sub ? 1 / 12 : (PHONE || weakDev() || qLv > 1) ? 1 / 31 : 0;
  if (!iv) { demoAcc = 0; return false; } demoAcc += raw; if (demoAcc < iv) return true; demoAcc = Math.min(iv, demoAcc - iv); return false; }
// hậu kỳ cảnh nền: tối nhẹ + vignette + hạt phim (ảnh đệm sẵn, đổi vị trí hạt ~12 lần/giây)
let dvigC = null, dvigK = '', grainC = null, grainT = 0, grainX = 0, grainY = 0;
function demoPost() {
  ctx.fillStyle = 'rgba(8,7,6,0.16)'; ctx.fillRect(0, 0, VW, VH);
  const key = VW + 'x' + VH; if (dvigK !== key) { dvigK = key; dvigC = document.createElement('canvas'); dvigC.width = 256; dvigC.height = Math.max(64, Math.round(256 * VH / VW)); const g = dvigC.getContext('2d'), w = dvigC.width, h = dvigC.height;
    const rg = g.createRadialGradient(w * 0.6, h * 0.48, Math.min(w, h) * 0.18, w * 0.55, h * 0.5, Math.hypot(w, h) * 0.62); rg.addColorStop(0, 'rgba(6,5,4,0)'); rg.addColorStop(0.6, 'rgba(6,5,4,0.18)'); rg.addColorStop(1, 'rgba(6,5,4,0.72)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, 'rgba(6,5,4,0.35)'); lg.addColorStop(0.18, 'rgba(6,5,4,0)'); lg.addColorStop(0.82, 'rgba(6,5,4,0)'); lg.addColorStop(1, 'rgba(6,5,4,0.5)'); g.fillStyle = lg; g.fillRect(0, 0, w, h); }
  ctx.drawImage(dvigC, 0, 0, VW, VH);
  if (!grainC) { grainC = document.createElement('canvas'); grainC.width = grainC.height = 160; const g = grainC.getContext('2d'), id = g.createImageData(160, 160), d = id.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } g.putImageData(id, 0, 0); grainC._p = ctx.createPattern(grainC, 'repeat'); }
  if ((grainT -= 1 / 60) <= 0) { grainT = 1 / 12; grainX = Math.random() * 160 | 0; grainY = Math.random() * 160 | 0; }
  if (grainC._p && scene.quality) { ctx.save(); ctx.globalAlpha = 0.045; ctx.globalCompositeOperation = 'overlay'; ctx.translate(-grainX, -grainY); ctx.fillStyle = grainC._p; ctx.fillRect(grainX, grainY, VW, VH); ctx.restore(); }
}

// ---------- HUD ----------
// HUD phiêu lưu (adv.js) dùng chung bộ vẽ; ô chiêu luôn dời về góc dưới trái (không che võ sĩ giữa màn)
const SQF2 = [], ADVH = { panel, bar, rr, skillBar: (f, x, y, keys, small) => skillBar(f, 18, y + 6, keys, small), touch: false };
let lagG = {};
// ---------- HUD điện ảnh (đợt 7): tấm kính tối, viền chỉ mảnh, thanh mảnh, chữ in hoa giãn rộng, một màu nhấn (đỏ than hồng) ----------
// bảng màu HUD: ngà (máu), thép xám xanh (khí), đá (thủ), than hồng (nhấn/nguy hiểm)
const HC = { ink: '#ece6da', mut: 'rgba(236,230,218,0.62)', dim: 'rgba(236,230,218,0.38)', hair: 'rgba(236,230,218,0.26)', plate: 'rgba(10,9,8,0.55)', hp: '#e9e2d3', hpLo: '#c9573b', lag: 'rgba(201,87,59,0.85)', en: '#8eaec2', gd: '#b8ad96', acc: '#c9573b', accL: '#e08a6e' };
const SERIF = '"Noto Serif", "Source Serif 4", Georgia, "Times New Roman", serif';
const HAS_LS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
const ls = (px) => { if (HAS_LS) ctx.letterSpacing = px + 'px'; };
const shCache = new Map();
function shadeHex(hex, k) { const key = hex + k; let v = shCache.get(key); if (v) return v; let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16); if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; shCache.set(key, v); return v; }
// màu bão hoà (từ dữ liệu / adv.js) → dịu đi 45% về xám cùng độ sáng: mọi thanh cùng một tông
const muCache = new Map();
function mute(hex) { let v = muCache.get(hex); if (v) return v; let c = String(hex).replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; if (!/^[0-9a-f]{6}$/i.test(c)) { muCache.set(hex, hex); return hex; }
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16), l = r * 0.3 + g * 0.55 + b * 0.15, k = 0.45; v = 'rgb(' + ((r + (l - r) * k) * 0.95 | 0) + ',' + ((g + (l - g) * k) * 0.95 | 0) + ',' + ((b + (l - b) * k) * 0.95 | 0) + ')'; muCache.set(hex, v); return v; }
// giữ cho phòng tập / tệp khác: khung chữ nhật đơn giản (không còn vát chéo)
function slant(x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, Math.max(0, w), h); }
// thanh mảnh: nền tối, viền chỉ, phần vừa mất hiện màu than hồng rồi rút dần
function bar(x, y, w, h, v, max, col, back, f, flip, seg) {
  const k = Math.max(0, Math.min(1, v / max)), lg = f ? (f._lag || (f._lag = {})) : lagG; let L = lg[col]; if (L == null || L < k) L = k; L += (k - L) * 0.035; lg[col] = L;
  ctx.fillStyle = back || 'rgba(8,7,6,0.74)'; ctx.fillRect(x, y, w, h);
  const lw = w * L, kw = w * k; if (lw > kw + 0.5) { ctx.fillStyle = HC.lag; ctx.fillRect(flip ? x + w - lw : x, y, lw - kw, h);
    // (đợt 26) vừa trúng đòn: phần máu vừa mất loé trắng rồi tắt dần (phản hồi đòn đánh kiểu game đối kháng)
    if (h >= 6) { const fk = col + '#', pk = col + '<', now = performance.now(); if (lg[pk] != null && k < lg[pk] - 0.003) lg[fk] = now; const ft = lg[fk] ? (now - lg[fk]) / 260 : 1; if (ft < 1) { ctx.fillStyle = 'rgba(255,248,236,' + (0.85 * (1 - ft)).toFixed(3) + ')'; ctx.fillRect(flip ? x + w - lw : x, y, lw - kw, h); } } }
  if (h >= 6) lg[col + '<'] = k;
  ctx.fillStyle = col.charCodeAt(0) === 35 && col !== HC.hp && col !== HC.hpLo && col !== HC.en && col !== HC.gd ? mute(col) : col; ctx.fillRect(flip ? x + w - kw : x, y, kw, h);
  if (h >= 6) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(flip ? x + w - kw : x, y, kw, 1); ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(flip ? x + w - kw : x, y + h * 0.62, kw, h * 0.38); }
  const n = seg || 0; if (n > 1) { ctx.fillStyle = 'rgba(4,4,3,0.55)'; for (let i = 1; i < n; i++) ctx.fillRect(x + (w * i) / n - 0.5, y, 1, h); }
  ctx.strokeStyle = HC.hair; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}
function rr(x, y, w, h, r) { ctx.beginPath(); r = Math.min(r, w / 2, h / 2); if (w <= 0) { ctx.rect(x, y, 0, 0); return; } ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// chân dung HUD: tượng bán thân (đầu + vai) vẽ một lần vào ảnh đệm theo từng võ sĩ, đặt đầu theo khớp thật (pose.js J) nên đúng với mọi tỉ lệ thân / thế thủ
const PORT = new WeakMap(), PORTV = new Map();
function portrait(f, P, flip) {
  const px = Math.max(1, Math.round(P * SC)); let e = PORT.get(f);
  // đường nhanh mỗi khung: cùng cỡ/hướng và cùng đối tượng ngoại hình/giáp/tên → khỏi dựng chuỗi khoá (đỡ cấp phát 2–6 lần mỗi khung)
  if (e && e.px === px && e.fl === flip && e.lk === f.look && e.gr === f.gear && e.nm === f.name && e.col === f.col) return e.c;
  const key = px + '|' + (flip ? 1 : 0) + '|' + f.name + '|' + (f.gear || []).join(',') + '|' + (f.look ? (f.look.hair || '') + (f.look.hairC || '') + (f.look.skin || '') + (f.look.outfitC || f.look.outfit || '') + (f.look.head || '') + (f.look.beard || '') : '') + '|' + f.col;
  if (e && e.k === key) { e.px = px; e.fl = flip; e.lk = f.look; e.gr = f.gear; e.nm = f.name; e.col = f.col; return e.c; }
  const c = e ? e.c : document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, px, px); x.scale(px / P, px / P);
  // nền: tối, ngả theo màu áo + quầng sáng sau đầu (ánh viền), đáy tối dần
  const g0 = x.createLinearGradient(0, 0, 0, P); g0.addColorStop(0, shadeHex(f.col || '#888888', -0.66)); g0.addColorStop(1, '#0a0908'); x.fillStyle = g0; x.fillRect(0, 0, P, P);
  const g1 = x.createRadialGradient(P * (flip ? 0.38 : 0.62), P * 0.36, 1, P * 0.5, P * 0.42, P * 0.62); g1.addColorStop(0, 'rgba(236,222,200,0.2)'); g1.addColorStop(1, 'rgba(236,222,200,0)'); x.fillStyle = g1; x.fillRect(0, 0, P, P);
  const q = Object.assign({}, f, { st: 'idle', t: 0, mv: null, vx: 0, vy: 0, ground: true, dead: false, air: false, crouch: false, stun: 0, fx: {}, skillId: null, dash: 0, lockOn: false, face: 1 });
  try {
    if (f.beast) { PORTV.clear(); const v = visOf(PORTV, q); x.save(); const s = P / 70; x.translate(P * 0.5, P * 0.98); x.scale(flip ? -s : s, s); drawBeast(x, q, v, 0.6, {}); x.restore(); }
    else {
      PORTV.clear(); const v = visOf(PORTV, q); v.seed = 2.1; for (let i = 0; i < 40; i++) stepPose(q, v, 1 / 60);
      for (const pp of [v.p, v.dp]) if (pp) { pp[0] = 5; pp[1] = -3; pp[2] = 12; pp[3] = 24; pp[4] = -8; pp[5] = 6; } // tượng bán thân: tay buông, thân thẳng (không che ngực)
      const foot = pSolve(v.dp || v.p), lift = Math.min(0, -foot), hx = PJ[4], hy = PJ[5] + lift, nx = PJ[2];
      // khung: đỉnh đầu ~16% từ trên, cằm ~58%, thấy vai + ngực trên; mặt hướng vào giữa màn
      const s = P / 56, cx = P * 0.5 + (flip ? 1 : -1) * P * 0.05;
      x.save(); x.translate(cx, P * 0.47); x.scale(flip ? -s : s, s); x.translate(-(hx * 0.7 + nx * 0.3), -hy); drawHuman(x, q, v, 0.6, { noWeapon: true }); x.restore();
    }
  } catch (err) { /* chân dung hỏng không được làm hỏng HUD */ }
  // viền trong + tối dần mép dưới để nối với tấm kính HUD
  const g2 = x.createLinearGradient(0, P * 0.62, 0, P); g2.addColorStop(0, 'rgba(10,9,8,0)'); g2.addColorStop(1, 'rgba(10,9,8,0.55)'); x.fillStyle = g2; x.fillRect(0, 0, P, P);
  PORT.set(f, { k: key, c, px, fl: flip, lk: f.look, gr: f.gear, nm: f.name, col: f.col }); return c;
}
// bảng võ sĩ: chân dung vuông nhỏ, tên in hoa giãn chữ, máu mảnh màu ngà, khí + thủ là chỉ mảnh bên dưới, nộ là 4 vạch
// điện thoại: HUD phóng theo kích thước THẬT (1 đơn vị logic ≈ 0,6–0,75 px CSS trên điện thoại ngang → chữ 12 thành 8 px) – HK = đơn vị logic / px CSS, tối đa 1,7.
// Máy tính: HK = 1, không đổi gì.
let HK = 1;
function hudK() { return ORI.phone ? Math.min(1.7, Math.max(1, VH / Math.max(1, boxH || VH))) : 1; }
function panelK(f, x, y, w, flip, label) { if (HK === 1) { panel(f, x, y, w, flip, label); return; } ctx.save(); ctx.translate(x, y); ctx.scale(HK, HK); panel(f, 0, 0, w / HK, flip, label); ctx.restore(); }
function panel(f, x, y, w, flip, label) {
  ctx.save(); const r = f.hp / f.maxHp, narrow = w < 300 && HK === 1, P = narrow ? 34 : 42, hpC = r < 0.3 ? HC.hpLo : HC.hp;
  // chân dung
  const px = flip ? x + w - P : x; ctx.drawImage(portrait(f, P, flip), px, y, P, P);
  if (f.st === 'hit') { ctx.fillStyle = 'rgba(201,87,59,0.3)'; ctx.fillRect(px, y, P, P); }
  if (f.dead) { ctx.fillStyle = 'rgba(8,7,6,0.62)'; ctx.fillRect(px, y, P, P); }
  ctx.strokeStyle = HC.hair; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, y + 0.5, P - 1, P - 1);
  if (f.boss) { const cs = narrow ? 11 : 13; ctx.fillStyle = 'rgba(8,7,6,0.8)'; ctx.fillRect(px + P - cs - 3, y + P - cs - 3, cs + 3, cs + 3); drawIcon(ctx, 'crown', px + P - cs - 1.5, y + P - cs - 1.5, cs, HC.accL, 2); }
  const bx = flip ? x : x + P + 10, bw = w - P - 10;
  // tên + danh hiệu (màu theo độ hiếm f.look.ttlC), cấp độ máy, số máu ở đầu kia
  const fs = narrow ? 10 : 12, ty = y + fs - 1, ttl = f.look && f.look.ttl ? ' · ' + f.look.ttl.toUpperCase() : '', nu = (label || f.name || '').toUpperCase();
  ctx.font = '800 ' + fs + 'px system-ui, sans-serif'; ls(narrow ? 1.5 : 2.4);
  const hpS = Math.ceil(f.hp) + '', lvS = f.ctrl === 'ai' && f.lv ? 'LV ' + f.lv : '', sideW = (narrow ? 26 : 34) + (lvS ? (narrow ? 34 : 44) : 0), maxT = bw - sideW;
  let nm = nu + ttl; while (nm.length > 3 && ctx.measureText(nm).width > maxT) nm = nm.slice(0, -2) + '…';
  ctx.textAlign = flip ? 'right' : 'left'; const tx = flip ? bx + bw : bx;
  if (ttl && f.look.ttlC && nm.length > nu.length) { const a = nm.slice(0, nu.length), bt = nm.slice(nu.length), wa = ctx.measureText(a).width, wb = ctx.measureText(bt).width; ctx.textAlign = 'left'; const x0 = flip ? tx - wa - wb : tx; ctx.fillStyle = HC.ink; ctx.fillText(a, x0, ty); ctx.fillStyle = mute(f.look.ttlC); ctx.fillText(bt, x0 + wa, ty); }
  else { ctx.fillStyle = HC.ink; ctx.fillText(nm, tx, ty); }
  ctx.font = '700 ' + (narrow ? 9 : 10) + 'px system-ui, sans-serif'; ls(1); ctx.textAlign = flip ? 'left' : 'right'; ctx.fillStyle = HC.mut; const ex = flip ? bx : bx + bw; ctx.fillText(hpS, ex, ty);
  if (lvS) { const hw = ctx.measureText(hpS).width + 10; ctx.fillStyle = HC.dim; ctx.fillText(lvS, flip ? ex + hw : ex - hw, ty); }
  ls(0);
  // máu
  const hy = y + fs + 6, hh = narrow ? 7 : 9; bar(bx, hy, bw, hh, f.hp, f.maxHp, hpC, null, f, flip, 0);
  // khí (4 nấc) + thủ
  // (3D) thể lực: vạch mảnh ngay dưới máu; hụt hơi → nhấp nháy than hồng + chữ HỤT HƠI
  const stOn = f.st3 != null && !f.beast && G && G.b && G.b.r3 && G.b.r3.st, sh3 = narrow ? 3 : 4; if (stOn) { const sy = hy + hh + 3, tk = f.tired ? 0.55 + 0.45 * Math.sin(scene.time * 14) : 1; ctx.globalAlpha = tk; bar(bx, sy, bw, sh3, Math.max(0, f.st3), 100, f.tired ? HC.accL : f.st3 < 28 ? '#d8b86a' : '#9cc8a0', null, f, flip, 0); ctx.globalAlpha = 1;
    if (f.tired && !narrow) { ctx.font = '800 9px system-ui, sans-serif'; ls(2); ctx.textAlign = flip ? 'left' : 'right'; ctx.fillStyle = HC.accL; ctx.fillText(T('HỤT HƠI', 'WINDED'), flip ? bx : bx + bw, sy + sh3 + 9); ls(0); } }
  const ey = hy + hh + 5 + (stOn ? sh3 + 3 : 0), eh = narrow ? 3 : 4, ew = bw * 0.66, gw = bw * 0.3;
  bar(flip ? bx + bw - ew : bx, ey, ew, eh, f.en, 100, HC.en, null, f, flip, 4);
  bar(flip ? bx : bx + bw - gw, ey, gw, eh, f.guard, 100, HC.gd, null, f, flip, 0);
  // nộ: 4 vạch ngắn; đầy → than hồng nhịp thở (không đổ bóng mờ)
  if (!f.beast) { const rg = f.fx.rage > 0, full = f.rage >= 100, segs = 4, gap = 3, sw = (ew * 0.6 - (segs - 1) * gap) / segs, v = rg ? f.fx.rage / 8 : f.rage / 100, ry = ey + eh + 5, rh = 3, pulse = 0.5 + 0.5 * Math.sin(scene.time * 6);
    for (let i = 0; i < segs; i++) { const sx = flip ? bx + bw - (i + 1) * sw - i * gap : bx + i * (sw + gap), fill = Math.max(0, Math.min(1, v * segs - i));
      ctx.fillStyle = 'rgba(236,230,218,0.12)'; ctx.fillRect(sx, ry, sw, rh);
      if (fill > 0) { ctx.fillStyle = rg ? HC.accL : full ? 'rgba(224,138,110,' + (0.6 + 0.4 * pulse).toFixed(2) + ')' : 'rgba(201,87,59,0.85)'; const fw = sw * fill; ctx.fillRect(flip ? sx + sw - fw : sx, ry, fw, rh); } }
    if ((full || rg) && f.ctrl !== 'ai' && !narrow) { ctx.font = '800 9px system-ui, sans-serif'; ls(2); ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = rg ? HC.accL : 'rgba(224,138,110,' + (0.55 + 0.45 * pulse).toFixed(2) + ')'; const rt = (rg ? T('NỘ HỒN', 'SOUL RAGE') : T('NỘ HỒN SẴN SÀNG', 'SOUL RAGE READY')) + (rg || Touch.on || (G && G.kind === 'duo') ? '' : '  [V]'), rx = flip ? bx + bw - ew * 0.6 - 10 : bx + ew * 0.6 + 10; ctx.fillText(rt, rx, ry + 3); ls(0); } }
  if (f.w.kind === 'gun' && f.w.fire.reload) { const ay = ey + eh + (narrow ? 20 : 24); ctx.font = '700 ' + (narrow ? 9 : 10) + 'px system-ui, sans-serif'; ls(1.5); ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = f.reload > 0 ? HC.accL : HC.mut; ctx.fillText(f.reload > 0 ? T('NẠP ĐẠN…', 'RELOADING…') : T('ĐẠN ', 'AMMO ') + f.ammo + ' / ' + f.w.fire.mag, flip ? bx + bw : bx, ay); ls(0); }
  ctx.restore();
}
// biểu tượng chiêu đơn sắc: emoji/kí hiệu vẽ 1 lần ra canvas phụ rồi đổi thành màu ngà theo độ sáng (không lọc mỗi khung)
// biểu tượng chiêu vẽ tay (icons.js) đệm sẵn theo cỡ điểm ảnh thật
const SKGC = new Map(); // chiêu → (cỡ px → ảnh): khỏi dựng chuỗi khoá iconCanvas mỗi khung cho từng ô chiêu / nút chạm
const skGlyph = (s, px) => { const d = Math.max(16, Math.ceil(px * SC)); let m = SKGC.get(s); if (!m) { if (SKGC.size > 64) SKGC.clear(); SKGC.set(s, m = new Map()); } let c = m.get(d); if (!c) { if (m.size > 6) m.clear(); m.set(d, c = iconCanvas(iconOfSkill(s), d, '#ece6da', 1.7)); } return c; };
// lúc chiêu vừa hồi xong: lóe sáng viền một nhịp
const cdPrev = new Set(); // võ sĩ đang giữ trạng thái lóe hồi chiêu (xoá ở hudReset)
function readyFlash(f, id, cd) { const m = f._cdp || (f._cdp = {}); let p = m[id]; if (!p) { p = m[id] = { cd, fl: 0 }; cdPrev.add(f); } let fl = p.fl; if (p.cd > 0 && cd <= 0) fl = 1; fl = Math.max(0, fl - 0.05); p.cd = cd; p.fl = fl; return fl; }
// ô chiêu: vuông nhỏ, kính tối, viền chỉ; sẵn sàng → viền ngà sáng; hồi chiêu → màn tối quét + số giây
function skillBar(f, x, y, keys, small) {
  const n = f.skills.length, sz = small ? 38 : 44, gap = 6;
  for (let i = 0; i < n; i++) { const id = f.skills[i], s = SKILL[id], cx = x + i * (sz + gap), cd = Math.max(0, f.cd[id] || 0), full = s.cd * (1 - 0.06 * ((f.slv[id] || 1) - 1)), okE = f.en >= s.cost, rdy = cd <= 0 && okE, fl = readyFlash(f, id, cd);
    ctx.fillStyle = rdy ? 'rgba(16,14,12,0.66)' : 'rgba(8,7,6,0.6)'; ctx.fillRect(cx, y, sz, sz);
    ctx.globalAlpha = rdy ? 0.95 : 0.35; const gs = sz * 0.56; ctx.drawImage(skGlyph(s, gs), cx + (sz - gs) / 2, y + (sz - gs) / 2 - 1, gs, gs); ctx.globalAlpha = 1;
    if (cd > 0) { const a1 = -Math.PI / 2 + Math.PI * 2 * (cd / full); ctx.save(); ctx.beginPath(); ctx.rect(cx, y, sz, sz); ctx.clip(); ctx.fillStyle = 'rgba(4,4,3,0.6)'; ctx.beginPath(); ctx.moveTo(cx + sz / 2, y + sz / 2); ctx.arc(cx + sz / 2, y + sz / 2, sz, -Math.PI / 2, a1); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.font = '700 ' + (small ? 12 : 13) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = HC.ink; ctx.fillText(cd < 1 ? cd.toFixed(1) : Math.ceil(cd) + '', cx + sz / 2, y + sz / 2 + 5); }
    ctx.strokeStyle = rdy ? 'rgba(236,230,218,0.55)' : HC.hair; ctx.lineWidth = 1; ctx.strokeRect(cx + 0.5, y + 0.5, sz - 1, sz - 1);
    if (rdy) { ctx.fillStyle = HC.acc; ctx.fillRect(cx + 1, y + sz - 2, sz - 2, 1.5); }
    if (fl > 0) { ctx.strokeStyle = 'rgba(236,230,218,' + fl.toFixed(2) + ')'; ctx.strokeRect(cx - 2.5 - fl * 3, y - 2.5 - fl * 3, sz + 5 + fl * 6, sz + 5 + fl * 6); }
    ctx.font = '700 9px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = okE ? HC.mut : HC.accL; ctx.fillText(s.cost, cx + sz - 4, y + sz - 5);
    if (keys) { ctx.textAlign = 'left'; ctx.fillStyle = HC.dim; ctx.fillText(keys[i], cx + 4, y + 11); } }
}
// ---------- combo & dòng chú thích (phản đòn, né / đỡ hoàn hảo, nộ hồn) ----------
const HFX = { combo: [{ n: 0, t: 9, pop: 0, best: 0 }, { n: 0, t: 9, pop: 0, best: 0 }], ban: [] };
function hudReset() { if (G && G.kind !== 'demo') { HUD.mount(document.getElementById('app')); HUD.begin(G); } else HUD.end(); for (const c of HFX.combo) { c.n = 0; c.t = 9; c.pop = 0; } HFX.ban.length = 0; for (const f of cdPrev) f._cdp = null; cdPrev.clear(); lagG = {}; }
function banner(side, vi, en, c) { HFX.ban = HFX.ban.filter((b) => b.side !== side); HFX.ban.push({ side, s: T(vi, en), c, t: 0 }); }
function hudEvent(e) {
  HUD.event(e, G);
  if (!G || !G.p1) return; const p1 = G.p1, p2 = G.kind === 'duo' ? G.p2 : null, side = (id) => (id === p1.id ? 0 : p2 && id === p2.id ? 1 : -1);
  if (e.k === 'counter') { for (const [f, s] of [[p1, 0], [p2, 1]]) if (f && (f.counters || 0) > (f._hc || 0)) { f._hc = f.counters; banner(s, 'PHẢN ĐÒN', 'COUNTER', HC.accL); } }
  else if (e.k === 'parry') { for (const [f, s] of [[p1, 0], [p2, 1]]) if (f && (f.parries || 0) > (f._hp || 0)) { f._hp = f.parries; banner(s, 'ĐỠ HOÀN HẢO', 'PERFECT PARRY', HC.ink); } }
  else if (e.k === 'pdodge') { const s = side(e.f); if (s >= 0) banner(s, 'NÉ HOÀN HẢO', 'PERFECT DODGE', HC.ink); }
  else if (e.k === 'rage') { const s = side(e.f); if (s >= 0) banner(s, 'NỘ HỒN', 'SOUL RAGE', HC.accL); }
}
const TFS2 = [null, null];
function comboHUD(dt, b) {
  TFS2[0] = G.p1; TFS2[1] = G.kind === 'duo' ? G.p2 : null;
  const p1 = G.p1, fs = TFS2, narrow = VW < 700, sa = Touch.safe, y0 = (narrow ? (VH > VW ? 150 : 104) : 98) * HK + sa.t;
  for (let si = 0; si < 2; si++) { const f = fs[si], C = HFX.combo[si]; if (!f) continue; let foe = null; for (const o of b.f) if (o.team !== f.team && o.combo >= 2 && o.lastBy && (o.lastBy === f || o.lastBy.team === f.team)) { foe = o; break; } const n = foe ? foe.combo : 0;
    if (n > C.n) { C.pop = 1; C.t = 0; C.best = Math.max(C.best, n); } if (n >= 2) { C.n = n; C.t = 0; } else C.t += dt; if (n < 2 && C.t > 0.7) C.n = 0; C.pop = Math.max(0, C.pop - dt * 5);
    if (C.n < 2) continue; const right = si === 1, x = right ? VW - 18 - sa.r : 18 + sa.l, a = n >= 2 ? 1 : Math.max(0, 1 - C.t / 0.7), s = 1 + C.pop * 0.12, hot = C.n >= 10;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y0 + (narrow ? 30 : 36) * HK); ctx.scale(s * HK, s * HK); ctx.textAlign = right ? 'right' : 'left';
    const big = narrow ? 30 : 38; ctx.font = '400 ' + big + 'px ' + SERIF; const ns = C.n + '', nw = ctx.measureText(ns).width;
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,4,3,0.55)'; ctx.strokeText(ns, 0, 0); ctx.fillStyle = hot ? HC.accL : HC.ink; ctx.fillText(ns, 0, 0);
    ctx.font = '800 ' + (narrow ? 9 : 10) + 'px system-ui, sans-serif'; ls(3); const hx = right ? -nw - 8 : nw + 8; ctx.fillStyle = HC.mut; ctx.fillText(T('ĐÒN', 'HITS'), hx, -4);
    const lbl = C.n >= 15 ? T('VÔ SONG', 'UNSTOPPABLE') : C.n >= 10 ? T('KHỦNG KHIẾP', 'BRUTAL') : C.n >= 6 ? T('TUYỆT VỜI', 'GREAT') : '';
    if (lbl) { ctx.fillStyle = hot ? HC.accL : HC.mut; ctx.fillText(lbl, 0, narrow ? 14 : 16); } ls(0);
    ctx.restore(); }
  // dòng chú thích: gạch chỉ + chữ in hoa giãn, trượt nhẹ vào rồi mờ đi
  { const A = HFX.ban; let j = 0; for (let i = 0; i < A.length; i++) if ((A[i].t += dt) < 1.3) A[j++] = A[i]; A.length = j; } // lọc tại chỗ (không cấp mảng mới mỗi khung)
  for (const B of HFX.ban) { const right = B.side === 1, k = Math.min(1, B.t / 0.15), out = B.t > 1 ? (B.t - 1) / 0.3 : 0, y = y0 + (narrow ? 56 : 66) * HK, dx = (1 - k) * 18 * (right ? 1 : -1);
    ctx.save(); ctx.globalAlpha = (1 - out) * k; ctx.font = '800 ' + Math.round((narrow ? 10 : 11) * HK) + 'px system-ui, sans-serif'; ls(3); const tw = ctx.measureText(B.s).width, x0 = right ? VW - 18 - sa.r + dx : 18 + sa.l + dx;
    ctx.fillStyle = B.c; ctx.fillRect(right ? x0 - 22 : x0, y - 4, 16, 1); ctx.textAlign = right ? 'right' : 'left'; ctx.fillText(B.s, right ? x0 - 30 : x0 + 30, y); ls(0);
    if (B.t < 0.25) { ctx.globalAlpha = 0.5 * (1 - B.t / 0.25); ctx.fillRect(right ? x0 - 30 - tw : x0 + 30, y + 5, tw, 1); } ctx.restore(); }
}
// sắp hết máu: viền tối ấm thở chậm (không nháy đỏ chói)
let vigC = null, vigK = '';
function lowHP(f) { if (!f || f.dead || f.hp / f.maxHp >= 0.25) return; const k = VW + 'x' + VH; if (vigK !== k) { vigK = k; vigC = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.hypot(VW, VH) / 2); vigC.addColorStop(0, 'rgba(60,10,4,0)'); vigC.addColorStop(0.6, 'rgba(60,10,4,0.12)'); vigC.addColorStop(1, 'rgba(70,12,6,0.55)'); }
  ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(scene.time * 3); ctx.fillStyle = vigC; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
// chữ in hoa giãn rộng căn giữa (dùng cho tên hiệp, đấu trường…)
function capsText(s, x, y, px, sp, col, align) { ctx.font = '800 ' + px + 'px system-ui, sans-serif'; ls(sp); ctx.textAlign = align || 'center'; ctx.fillStyle = col; ctx.fillText(s, x + (HAS_LS && (align || 'center') === 'center' ? sp / 2 : 0), y); ls(0); }
// dải tối mờ phía trên: chữ/thanh HUD luôn đọc được trên trời sáng (gradient dựng sẵn theo cỡ màn)
let scrG = null, scrK = '';
function topScrim(sa) { const br = Math.round((scene.bright || 0) * 4) / 4, h = Math.min(130, VH * 0.2) * (1 + br * 0.25) + sa.t, key = VW + 'x' + h + 'b' + br; if (scrK !== key) { scrK = key; scrG = ctx.createLinearGradient(0, 0, 0, h); scrG.addColorStop(0, 'rgba(6,5,4,' + (0.62 + br * 0.18).toFixed(2) + ')'); scrG.addColorStop(0.55, 'rgba(6,5,4,' + (0.28 + br * 0.2).toFixed(2) + ')'); scrG.addColorStop(1, 'rgba(6,5,4,0)'); } ctx.fillStyle = scrG; ctx.fillRect(0, 0, VW, h); }
function drawHUD(dt) {
  HK = hudK(); ADVH.touch = Touch.on; const k = G.kind, b = G.b, p1 = G.p1, touch = Touch.on, narrow = VW < 700, sa = Touch.safe, ML = menuL(), L = 18 + sa.l, R = 18 + sa.r, TP = 14 + sa.t; // lề an toàn: tai thỏ/Dynamic Island/thanh home
  if (!HUD.on) { HUD.mount(document.getElementById('app')); HUD.begin(G); } // phiêu lưu / phòng tập / hướng dẫn không qua setupRound
  const H3 = HUD.on, H3o = H3 ? h3Opts(k, touch, ML) : null;
  ctx.save();
  if (k !== 'duo') lowHP(p1);
  topScrim(sa);
  if (G.phase === 'ko') { const t = G.phaseT, lb = Math.min(1, t / 0.35) * (1 - Math.max(0, (t - 2.1) / 0.3)) * VH * 0.09; ctx.fillStyle = 'rgba(4,4,3,0.94)'; ctx.fillRect(0, 0, VW, lb); ctx.fillRect(0, VH - lb, VW, lb); }
  if (k === 'adv') { ctx.save(); ctx.translate(sa.l + ML, sa.t); if (HK !== 1) ctx.scale(HK, HK); G.adv.hud(ctx, (VW - sa.l - sa.r - ML) / HK, (VH - sa.t - sa.b) / HK, ADVH); ctx.restore(); } // điện thoại: cả HUD phiêu lưu phóng theo HK // HUD phiêu lưu vẽ trong khung an toàn
  else if (H3) { H3o.need = h3Need(k); H3o.label = k === 'lab' || k === 'tut' || k === 'squad' || k === 'surv' ? '' : h3Label(k); }
  else if (k === 'lab' || k === 'tut') panelK(p1, L + ML, TP, Math.min(360 * HK, VW * (HK > 1 ? 0.27 : 0.38)), false);
  else if (k === 'squad' || k === 'surv') {
    panelK(p1, L + ML, TP, Math.min(360 * HK, narrow ? VW * 0.5 : VW * 0.38), false);
    const foes = SQF2; foes.length = 0; for (const f of b.f) if (f.team === 1 && f.main && !f.dead) foes.push(f); const lw = narrow ? 130 : 170;
    let RX = VW - R, TY = TP; if (HK !== 1) { ctx.save(); ctx.translate(RX, TY); ctx.scale(HK, HK); RX = 0; TY = 0; } const x = RX - lw;
    const head = ((k === 'surv' ? T('ĐỢT ', 'WAVE ') + G.wave + '   ·   ' : '') + T('CÒN ', 'LEFT ') + foes.length); capsText(head, RX, TY + 10, narrow ? 10 : 11, 2.5, HC.ink, 'right');
    ctx.fillStyle = HC.acc; ctx.fillRect(RX - 24, TY + 16, 24, 1);
    for (let i = 0, n = Math.min(foes.length, narrow || HK !== 1 ? 3 : 5); i < n; i++) { const f = foes[i], y = TY + 28 + i * 24; capsText((f.name || '').toUpperCase(), RX, y + 8, narrow ? 9 : 10, 1.5, f.boss ? HC.accL : HC.mut, 'right'); bar(x, y + 13, lw, 3, f.hp, f.maxHp, HC.hp, null, f, true, 0); }
    if (HK !== 1) ctx.restore();
  } else {
    const w = Math.min(narrow ? (VW - L - R - 16) / 2 : Math.min(420 * (HK > 1 ? 1.15 : 1), (VW - sa.l - sa.r) * 0.4), ML ? VW / 2 - Math.max(L + ML, R) - 58 * HK : 1e9); panelK(p1, L + ML, TP, w, false, k === 'duo' ? 'P1' : null); const foe = k === 'duo' ? G.p2 : G.foe; if (foe) panelK(foe, VW - R - w, TP, w, true, k === 'duo' ? 'P2' : null);
    if (HK !== 1) { ctx.save(); ctx.translate(VW / 2, sa.t); ctx.scale(HK, HK); ctx.translate(-VW / 2, -sa.t); } // số hiệp phóng theo HK quanh giữa trên
    // số hiệp thắng + tên hiệp: giữa trên (màn dọc: xuống dưới thanh máu)
    const need = k === 'camp' || k === 'boss' || k === 'exp' ? 1 : k === 'rank' || k === 'net' ? 2 : Math.ceil((G.cfg.rounds || S.opt.rounds) / 2), cy = (narrow ? 84 : 20) + sa.t;
    const rl = (k === 'camp' ? (G.cfg.nm ? T('ÁC MỘNG ', 'NIGHTMARE ') : T('CHƯƠNG ', 'CH. ')) + (G.cfg.ch + 1) + ' · ' + (G.cfg.fi + 1) + '/' + CAMPAIGN[G.cfg.ch].fights.length : k === 'exp' && XP.XS().run ? T('VIỄN CHINH · TẦNG ', 'EXPEDITION · FLOOR ') + (XP.XS().run.fl + 1) + '/' + XP.FLOORS : G.cfg.chal && G.cfg.chal.kind === 'tw' ? T('THÁP · TẦNG ', 'TOWER · FLOOR ') + G.cfg.chal.n : k === 'boss' && G.cfg.tower ? T('THÁP TRÙM · TẦNG ', 'BOSS TOWER · FLOOR ') + (G.cfg.tower.floor + 1) + '/' + G.cfg.tower.list.length : T('HIỆP ', 'ROUND ') + G.round).toUpperCase(); // chiến dịch: tên đối thủ đã có ở bảng phải → giữa ghi chương · trận
    ctx.font = '800 10px system-ui, sans-serif'; ls(3); let rs = rl, mw = (narrow ? VW * 0.5 : Math.max(120, VW - 2 * (L + ML + w) - 40)) / HK; while (rs.length > 4 && ctx.measureText(rs).width > mw) rs = rs.slice(0, -2) + '…'; ls(0);
    capsText(rs, VW / 2, cy + 4, 10, 3, 'rgba(236,230,218,0.8)');
    if (need > 1) for (let t = 0; t < 2; t++) for (let i = 0; i < need; i++) { const x = VW / 2 + (t ? 1 : -1) * (12 + i * 12), yy = cy + 16; ctx.beginPath(); ctx.arc(x, yy, 3, 0, 7); if (i < G.wins[t]) { ctx.fillStyle = HC.ink; ctx.fill(); } else { ctx.fillStyle = 'rgba(6,5,4,0.45)'; ctx.fill(); ctx.strokeStyle = 'rgba(236,230,218,0.5)'; ctx.lineWidth = 1; ctx.stroke(); } }
    else { ctx.fillStyle = HC.hair; ctx.fillRect(VW / 2 - 14, cy + 12, 28, 1); }
    if (HK !== 1) ctx.restore();
  }
  if (!H3) comboHUD(dt, b);
  if (k === 'net') Online.hud(ctx, VW, VH, sa, HK, capsText);
  RU.hud(ctx, G, VW, VH, sa); // giờ, mục tiêu sao, đối thủ phụ, biến thể đợt (rules.js)
  // thanh chiêu: góc dưới trái (không che võ sĩ ở giữa màn)
  if (!H3 && !touch && k !== 'adv' && p1 && p1.skills.length) { if (k === 'duo') { skillBar(p1, L, VH - 52 - sa.b, ['1', '2', '3', '4'], true); skillBar(G.p2, VW - R - G.p2.skills.length * 44 + 6, VH - 52 - sa.b, ['K', 'L', ';', "'"], true); } else skillBar(p1, L, VH - 58 - sa.b, ['Q', 'E', 'R', 'F']); }
  if (touch && !H3) drawTouch();
  // chữ lớn giữa màn
  if (G.phase === 'intro' && k !== 'surv') { const vs = vsOn(), t = G.phaseT - (vs ? VS_T : 0);
    if (vs && G.phaseT < VS_T + 0.25) vsSplash(G.phaseT);
    if (t >= 0) { const s = t < 0.9 ? (k === 'camp' ? T('TRẬN ĐẤU', 'FIGHT') + '' : T('HIỆP ', 'ROUND ') + G.round) : T('ĐÁNH', 'FIGHT'); if (H3) H3o.big = { s, hot: t >= 0.9, life: t < 0.9 ? t / 0.9 : (t - 0.9) / 0.6 }; else big(s, t < 0.9 ? HC.ink : HC.accL, 1 + Math.max(0, 0.2 - (t % 0.9)) * 0.4, t < 0.9 ? t / 0.9 : (t - 0.9) / 0.6); } }
  if (G.phase === 'ko') { if (H3) h3KO(b, H3o); else koHUD(b); }
  // nút menu ☰ (mọi thiết bị: chạm hoặc bấm chuột; bàn phím: Esc)
  if (!(G.phase === 'intro' && vsOn() && G.phaseT < VS_T)) { if (H3) H3o.menu = pausePos(); else drawMenuBtn(); }
  ctx.restore();
  if (H3) HUD.frame(G, dt, H3o);
}
// [w33-ui] tham số cho HUD DOM (k3d/ui/hud.js): px CSS / đơn vị logic, cảm ứng, nhãn hiệp, chữ lớn, K.O.
const H3O = {};
function h3Opts(k, touch, ML) { const o = H3O, q = boxW && VW ? boxW / VW : 1; o.k = q; o.touch = touch; o.Touch = Touch; o.alpha = S.opt.tbA || 1; o.hl = k === 'tut' && Tut ? Tut.hl() : null; o.kind = k;
  o.portrait = (f, flip) => portrait(f, 62 / q, flip); o.keys = KEYS4; o.fps = S.opt.fps ? (on3() ? fps3() : fps) : null; o.big = null; o.ko = -1; o.menu = null; o.label = ''; o.need = 0; o.ml = ML * q; return o; }
const KEYS4 = ['Q', 'E', 'R', 'F'];
const fps3 = () => { const st = V3.view.stats(); return fps + ' FPS · 3D ' + st.q + ' · ' + st.calls + ' lượt vẽ · ' + Math.round(st.tris / 1000) + 'k ▲'; };
function h3Need(k) { return k === 'camp' || k === 'boss' || k === 'exp' ? 1 : k === 'rank' || k === 'net' ? 2 : Math.ceil((G.cfg.rounds || S.opt.rounds) / 2); }
function h3Label(k) { return k === 'camp' ? (G.cfg.nm ? T('Ác Mộng ', 'Nightmare ') : T('Chương ', 'Ch. ')) + (G.cfg.ch + 1) + ' · ' + (G.cfg.fi + 1) + '/' + CAMPAIGN[G.cfg.ch].fights.length : k === 'exp' && XP.XS().run ? T('Viễn Chinh · Tầng ', 'Expedition · Floor ') + (XP.XS().run.fl + 1) + '/' + XP.FLOORS : G.cfg.chal && G.cfg.chal.kind === 'tw' ? T('Tháp · Tầng ', 'Tower · Floor ') + G.cfg.chal.n : k === 'boss' && G.cfg.tower ? T('Tháp Trùm · Tầng ', 'Boss Tower · Floor ') + (G.cfg.tower.floor + 1) + '/' + G.cfg.tower.list.length : T('Hiệp ', 'Round ') + G.round; }
function h3KO(b, o) { const t = G.phaseT; o.ko = t; let sub = '', w = null; if (b.winner !== -1) { w = G.kind === 'net' ? (G.p1.team === b.winner ? G.p1 : G.foe) : b.winner === 0 ? G.p1 : (G.kind === 'duo' ? G.p2 : b.f.find((f) => f.team === 1 && f.main && !f.dead) || b.f.find((f) => f.team === 1 && f.main)); }
  if (w) { sub = w === G.p1 && G.kind !== 'duo' ? T('Bạn thắng hiệp', 'You win the round') : (w.name || '') + ' ' + T('thắng hiệp', 'wins the round'); if (w.hp >= w.maxHp * 0.999) sub = T('Hoàn hảo · ', 'Perfect · ') + sub; }
  o.big = { s: b.winner === -1 ? T('HÒA', 'DRAW') : 'K.O.', hot: true, life: t / 2.4, sub, subA: Math.min(1, (t - 0.75) / 0.2) }; }
// ---------- màn VS trước trận: hai võ sĩ trong bóng tối, tên chữ có chân, chỉ mảnh ở giữa ----------
const VS_T = 1.9;
function vsOn() { return G && G.round === 1 && (G.foe || G.p2) && (G.kind === 'solo' || G.kind === 'exp' || G.kind === 'camp' || G.kind === 'boss' || G.kind === 'rank' || G.kind === 'duo' || G.kind === 'net'); }
function introLen() { return vsOn() ? VS_T + 1.5 : 1.5; }
function vsTitle(f, me) { const k = G.kind, c = G.cfg || {}, wn = f.w ? T(f.w.vi, f.w.en || f.w.vi) : '';
  if (k === 'duo') return [me ? T('Người chơi 1', 'Player 1') : T('Người chơi 2', 'Player 2'), wn];
  if (k === 'net') return [me ? T('Bạn', 'You') : T('Đối thủ online', 'Online rival'), wn];
  if (me) return [k === 'rank' ? T(TIERS[tierOf()].vi, TIERS[tierOf()].en || TIERS[tierOf()].vi) : T('Võ sĩ', 'Fighter'), wn];
  if (k === 'camp') { const ch = CAMPAIGN[c.ch]; return [(f.boss ? T('Trùm · ', 'Boss · ') : '') + T(ch.vi, ch.en), wn]; }
  if (k === 'boss') return [T('Trùm', 'Boss') + ' · LV ' + f.lv, wn];
  if (k === 'rank') { const t = c.tier != null ? c.tier : tierOf(); return [T('Đối thủ ', 'Rival · ') + T(TIERS[t].vi, TIERS[t].en || TIERS[t].vi) , wn]; }
  const d = DIFF[c.diff != null ? c.diff : S.opt.diff] || DIFF[2]; return [T(d[0], d[1]) + ' · LV ' + f.lv, wn]; }
// so sánh chỉ số hai võ sĩ (cột giữa màn VS): thanh bên trái của người chơi mọc sang trái, đối thủ mọc sang phải; bên mạnh hơn sáng hơn
function vsStats(f) { const w = f.w || {}, F = w.fire; return [f.maxHp || 0, Math.round((F ? F.dmg * F.n * GUN_MUL : (w.dmg || 1)) * 100 * (f.atkMul || 1)), Math.round(100 / (f.defMul || 1)), Math.round(F ? 100 / Math.max(0.05, F.rate) / 4 : (w.spd || 1) * 100)]; }
function vsTape(A, B, cx, y0, u) { if (u <= 0) return; const a = vsStats(A), b = vsStats(B), L = [T('MÁU', 'HP'), T('CÔNG', 'ATK'), T('THỦ', 'DEF'), T('TỐC', 'SPD')], bw = Math.min(150, VW * 0.12), rh = VH < 420 ? 17 : 21, pw = bw * 2 + 136;
  ctx.save(); ctx.globalAlpha *= u; ctx.fillStyle = 'rgba(9,8,7,0.78)'; ctx.fillRect(cx - pw / 2, y0 - rh * 0.8, pw, rh * 4 + rh * 0.5); ctx.strokeStyle = 'rgba(236,230,218,0.1)'; ctx.lineWidth = 1; ctx.strokeRect(cx - pw / 2 + 0.5, y0 - rh * 0.8 + 0.5, pw - 1, rh * 4 + rh * 0.5 - 1);
  for (let i = 0; i < 4; i++) { const y = y0 + i * rh, m = Math.max(a[i], b[i], 1), ka = a[i] / m * u, kb = b[i] / m * u, win = a[i] === b[i] ? 0 : a[i] > b[i] ? -1 : 1;
    capsText(L[i], cx, y + 3, 8, 2, HC.mut);
    ctx.fillStyle = 'rgba(236,230,218,0.1)'; ctx.fillRect(cx - 30 - bw, y - 1, bw, 3); ctx.fillRect(cx + 30, y - 1, bw, 3);
    ctx.fillStyle = win < 0 ? HC.accL : 'rgba(236,230,218,0.55)'; ctx.fillRect(cx - 30 - bw * ka, y - 1, bw * ka, 3);
    ctx.fillStyle = win > 0 ? HC.accL : 'rgba(236,230,218,0.55)'; ctx.fillRect(cx + 30, y - 1, bw * kb, 3);
    ctx.font = '700 9px system-ui, sans-serif'; ctx.fillStyle = HC.dim; ctx.textAlign = 'right'; ctx.fillText(String(a[i]), cx - 34 - bw, y + 3); ctx.textAlign = 'left'; ctx.fillText(String(b[i]), cx + 34 + bw, y + 3); }
  ctx.restore(); }
function fitText(s, max) { if (ctx.measureText(s).width <= max) return s; while (s.length > 2 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
function vsSplash(t) {
  const A = G.p1, B = G.kind === 'duo' ? G.p2 : G.foe; if (!A || !B) return;
  const ease = (u) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3), inK = ease(t / 0.5), outK = ease((t - VS_T + 0.3) / 0.3), a = 1 - outK, tall = VH > VW * 1.1, cx = VW / 2;
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(7,6,5,0.95)'; ctx.fillRect(0, 0, VW, VH);
  const side = (f, me) => { const dir = me ? -1 : 1, off = (1 - inK) * VW * 0.06 * dir;
    ctx.save(); ctx.beginPath(); if (tall) ctx.rect(0, me ? 0 : VH / 2, VW, VH / 2); else ctx.rect(me ? 0 : cx, 0, cx, VH); ctx.clip();
    const fx = tall ? (me ? VW * 0.3 : VW * 0.7) : me ? VW * 0.27 : VW * 0.73, fy = tall ? (me ? VH * 0.47 : VH * 0.97) : VH * 0.98, col = f.col || '#888888';
    // quầng sáng mờ màu áo phía sau + ánh viền
    const gr = ctx.createRadialGradient(fx, fy - VH * 0.35, 10, fx, fy - VH * 0.35, (tall ? VW * 0.6 : VH * 0.7)); gr.addColorStop(0, rgba(col.length === 7 ? col : '#888888', 0.16)); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
    const fs = (tall ? VH * 0.34 : VH * 0.72) / ((f.hh || 150) * (f.sc || 1) * 1.15) * (f.sc || 1);
    ctx.globalAlpha = a * Math.min(1, inK * 1.4); ctx.save(); ctx.translate(fx + off, fy); ctx.scale(fs * (me ? 1 : -1), fs); { const fh = (f.hh || 150) * (f.sc || 1) * fs * 1.32, fw = fh * 0.8, fc = !f.beast && P3.ok() ? P3.m.figureLater(f, fw * SC, fh * SC, !me) : null; if (fc) { ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighten'; ctx.drawImage(fc, fx + off - fw / 2, fy - fh * 0.92, fw, fh); } else if (!f.beast) drawHuman(ctx, f, visOf(scene.vis, f), scene.time, {}); } ctx.restore();
    // chân nhân vật chìm vào bóng tối
    const gb = ctx.createLinearGradient(0, fy - VH * (tall ? 0.12 : 0.3), 0, fy); gb.addColorStop(0, 'rgba(7,6,5,0)'); gb.addColorStop(1, 'rgba(7,6,5,0.92)'); ctx.fillStyle = gb; ctx.fillRect(0, fy - VH * (tall ? 0.12 : 0.3), VW, VH * (tall ? 0.12 : 0.3));
    ctx.restore();
    // tên + danh hiệu + vũ khí
    const [ti, wn] = vsTitle(f, me), nfs = tall ? 26 : VW < 1000 ? 30 : 36, ny = tall ? (me ? VH * 0.42 : VH * 0.92) : VH * 0.8, nx = me ? (tall ? 22 : VW * 0.06) : VW - (tall ? 22 : VW * 0.06), mw = tall ? VW * 0.6 : VW * 0.34, al = me ? 'left' : 'right';
    ctx.globalAlpha = a * inK; ctx.textAlign = al; const raw = (f.name || '').toUpperCase(); let fz = nfs; ctx.font = '400 ' + fz + 'px ' + SERIF; ls(fz * 0.14);
    const nw = ctx.measureText(raw).width; if (nw > mw) { fz = Math.max(nfs * 0.6, nfs * mw / nw) | 0; ctx.font = '400 ' + fz + 'px ' + SERIF; ls(fz * 0.14); }
    const nm = fitText(raw, mw); ctx.fillStyle = HC.ink; ctx.fillText(nm, nx, ny); ls(0);
    ctx.fillStyle = me ? HC.acc : HC.hair; ctx.fillRect(me ? nx : nx - 40, ny + 12, 40, 1);
    ctx.font = '800 ' + (tall ? 9 : 10) + 'px system-ui, sans-serif'; ls(3); ctx.fillStyle = me ? HC.accL : HC.mut; const tiS = fitText(ti.toUpperCase(), mw - (f.boss ? 18 : 0)); ctx.fillText(tiS, me || !f.boss ? nx : nx, ny + 30); ls(0);
    if (f.boss) { const tw = ctx.measureText(tiS).width + 3 * tiS.length, cx2 = me ? nx + tw + 6 : nx - tw - 20; drawIcon(ctx, 'crown', cx2, ny + 19, 14, HC.accL, 1.8); }
    ctx.font = '400 ' + (tall ? 12 : 13) + 'px system-ui, sans-serif'; ctx.fillStyle = HC.mut; ctx.fillText(fitText(wn, mw), nx, ny + 48);
    ctx.globalAlpha = a; };
  side(A, true); side(B, false);
  // giữa: chỉ mảnh + chữ VS có chân
  const u = ease((t - 0.25) / 0.35), vy = tall ? VH * 0.5 : VH * 0.46;
  if (u > 0) { ctx.save(); ctx.globalAlpha = a * u; ctx.strokeStyle = HC.hair; ctx.lineWidth = 1; ctx.beginPath();
    if (tall) { const hw = VW * 0.4 * u; ctx.moveTo(cx - hw, vy); ctx.lineTo(cx - 34, vy); ctx.moveTo(cx + 34, vy); ctx.lineTo(cx + hw, vy); } else { const hh = VH * 0.3 * u; ctx.moveTo(cx, vy - hh); ctx.lineTo(cx, vy - 40); ctx.moveTo(cx, vy + 30); ctx.lineTo(cx, vy + hh); }
    ctx.stroke();
    // đĩa tối sau chữ VS: vũ khí hai bên đâm qua giữa không làm nhoè chữ
    { const r = tall ? 30 : 40; ctx.save(); ctx.translate(cx, vy); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(9,8,7,0.92)'; ctx.fillRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56); ctx.strokeStyle = 'rgba(236,230,218,0.22)'; ctx.strokeRect(-r * 0.78 + 0.5, -r * 0.78 + 0.5, r * 1.56 - 1, r * 1.56 - 1); ctx.strokeStyle = HC.acc; ctx.globalAlpha *= 0.6; ctx.strokeRect(-r * 0.92, -r * 0.92, r * 1.84, r * 1.84); ctx.restore(); }
    ctx.font = '400 ' + (tall ? 26 : 34) + 'px ' + SERIF; ls(3); ctx.textAlign = 'center'; ctx.fillStyle = HC.ink; ctx.fillText('VS', cx + (HAS_LS ? 1.5 : 0), vy + (tall ? 9 : 12)); ls(0);
    if (!tall && VH > 300) vsTape(A, B, cx, vy + (VH < 420 ? 62 : 78), ease((t - 0.45) / 0.5)); ctx.restore(); }
  // tên đấu trường + gợi ý bỏ qua
  const m = G.b.map; if (m) { const s = (T('ĐẤU TRƯỜNG', 'ARENA') + '  ·  ' + T(m.vi, m.en || m.vi)).toUpperCase(), y = (tall ? 30 : 34) + Touch.safe.t; ctx.globalAlpha = a * inK;
    ctx.font = '800 10px system-ui, sans-serif'; ls(3.5); const s2 = fitText(s, VW - 80), tw = ctx.measureText(s2).width; ls(0); capsText(s2, cx, y, 10, 3.5, HC.mut);
    ctx.fillStyle = HC.hair; ctx.fillRect(cx - tw / 2 - 40, y - 4, 26, 1); ctx.fillRect(cx + tw / 2 + 14, y - 4, 26, 1);
    capsText(Touch.on ? T('CHẠM ĐỂ BỎ QUA', 'TAP TO SKIP') : T('NHẤP CHUỘT HOẶC ENTER ĐỂ BỎ QUA', 'CLICK OR PRESS ENTER TO SKIP'), cx, VH - 22 - Touch.safe.b - (Touch.on && !tall ? 46 : 0), 9, 3, HC.dim); }
  ctx.restore();
}
// K.O.: chớp sáng ngắn, dải điện ảnh trên dưới, tên người thắng hiệp
// K.O.: chữ lớn đặt vào vùng trống bên cạnh người thắng (không che đầu/thân võ sĩ đang ăn mừng); hết chỗ ngang thì lên trên đầu, thu nhỏ vừa khe
const KOP = { x: 0, y: 0, k: 1, on: false };
function koSpot(w, s, sub, fsz) { const v = scene.view, sa = Touch.safe, P = KOP; let tx = VW / 2, ty = VH * 0.4, tk = 1;
  if (w && v) { ctx.font = '400 ' + fsz + 'px ' + SERIF; ls(fsz * 0.18); let need = ctx.measureText(s).width; ls(0); if (sub) { ctx.font = '800 12px system-ui, sans-serif'; ls(3.5); need = Math.max(need, ctx.measureText(sub).width); ls(0); } need += 48;
    const wx = w.rx != null ? w.rx : w.x, wy = w.ry != null ? w.ry : w.y, z = v.z, sx = (wx - v.x) * z + v.cx, head = (wy - (w.hh || 150) * (w.sc || 1) - v.y) * z + v.gy, half = 92 * (w.sc || 1) * z;
    const x0 = sx - half, x1 = sx + half, lw = x0 - 16 - (sa.l + 12), rw = VW - sa.r - 12 - (x1 + 16), hudB = Math.min(130, VH * 0.2) + sa.t;
    if (Math.max(lw, rw) >= need * 0.62) { const L = lw >= rw, a = L ? sa.l + 12 : x1 + 16, bnd = L ? x0 - 16 : VW - sa.r - 12; tk = Math.min(1, (bnd - a) / need); tx = Math.max(a + need * tk / 2, Math.min(bnd - need * tk / 2, L ? (a + bnd) / 2 + (bnd - a) * 0.12 : (a + bnd) / 2 - (bnd - a) * 0.12));
      ty = Math.max(hudB + fsz * tk, Math.min(VH * 0.42, head + fsz * 0.8)); }
    else { const room = head - 14 - hudB; if (room > fsz * 0.9) { tk = Math.min(1, room / (fsz * 1.5)); ty = head - 14 - fsz * 0.5 * tk; } } }
  if (!P.on) { P.x = tx; P.y = ty; P.k = tk; P.on = true; } else { const e = Math.min(1, scene._dt ? scene._dt * 7 : 0.12); P.x += (tx - P.x) * e; P.y += (ty - P.y) * e; P.k += (tk - P.k) * e; }
  return P; }
function koHUD(b) { const t = G.phaseT;
  if (t < 0.12) { ctx.save(); ctx.globalAlpha = (1 - t / 0.12) * 0.35; ctx.fillStyle = '#f4efe6'; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
  let sub = '', w = null; if (b.winner !== -1) { w = G.kind === 'net' ? (G.p1.team === b.winner ? G.p1 : G.foe) : b.winner === 0 ? G.p1 : (G.kind === 'duo' ? G.p2 : b.f.find((f) => f.team === 1 && f.main && !f.dead) || b.f.find((f) => f.team === 1 && f.main)); }
  if (w && t > 0.75) { sub = (w === G.p1 && G.kind !== 'duo' ? T('BẠN THẮNG HIỆP', 'YOU WIN THE ROUND') : (w.name || '') + ' ' + T('THẮNG HIỆP', 'WINS THE ROUND')).toUpperCase(); if (w.hp >= w.maxHp * 0.999) sub = T('HOÀN HẢO  ·  ', 'PERFECT  ·  ') + sub; }
  if (t < 0.02) KOP.on = false;
  const s = b.winner === -1 ? T('HÒA', 'DRAW') : 'K.O.', P = koSpot(w, s, sub || (w ? 'XXXXXXXXXXXXXXXXXXXX' : ''), VW < 700 ? 44 : 60);
  big(s, HC.accL, 1 + Math.max(0, 0.3 - t) * 0.5, t / 2.4, sub, Math.min(1, (t - 0.75) / 0.2), P); }
cv.addEventListener('pointerdown', (e) => { if (G && G.phase === 'intro' && G.kind !== 'net' && vsOn() && G.phaseT < VS_T - 0.3) { G.phaseT = VS_T - 0.3; e.stopImmediatePropagation(); } }, true);
window.addEventListener('keydown', (e) => { if (G && G.phase === 'intro' && G.kind !== 'net' && vsOn() && G.phaseT < VS_T - 0.3 && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) G.phaseT = VS_T - 0.3; });
// chữ lớn: dải tối mềm ngang màn, hai chỉ mảnh mờ hai đầu, chữ có chân giãn rộng
let bigG = null, bigK = '';
function big(s, c, sc, life, sub, subA, P) { const narrow = VW < 700, fsz = narrow ? 44 : 60, a = life > 0.85 ? Math.max(0, 1 - (life - 0.85) / 0.15) : 1, open = Math.min(1, (life || 0) * 6);
  const cx = P ? P.x : VW / 2, y = P ? P.y : VH * 0.4, k = P ? P.k : 1, full = !P || (Math.abs(cx - VW / 2) < 2 && k > 0.99);
  const key = VW + 'x' + VH; if (bigK !== key) { bigK = key; bigG = ctx.createLinearGradient(0, 0, VW, 0); bigG.addColorStop(0, 'rgba(6,5,4,0)'); bigG.addColorStop(0.25, 'rgba(6,5,4,0.66)'); bigG.addColorStop(0.75, 'rgba(6,5,4,0.66)'); bigG.addColorStop(1, 'rgba(6,5,4,0)'); }
  // dải nền: toàn bề ngang khi chữ ở giữa; dải ngắn mờ hai đầu quanh chữ khi chữ lệch sang vùng trống
  let bx = 0, bw = VW, G2 = bigG; if (!full) { bw = Math.min(VW, (fsz * 4.2 + 220) * k + 160); bx = cx - bw / 2; G2 = ctx.createLinearGradient(bx, 0, bx + bw, 0); G2.addColorStop(0, 'rgba(6,5,4,0)'); G2.addColorStop(0.3, 'rgba(6,5,4,0.62)'); G2.addColorStop(0.7, 'rgba(6,5,4,0.62)'); G2.addColorStop(1, 'rgba(6,5,4,0)'); }
  ctx.save(); ctx.globalAlpha = a; const bt = fsz * 0.95 * open * k, bb = fsz * (sub ? 0.45 + 0.45 * (subA || 0) : 0.45) * open * k; ctx.fillStyle = G2; ctx.fillRect(bx, y - bt, bw, bt + bb); ctx.globalAlpha = a * 0.45; ctx.fillRect(bx, y - bt - 6, bw, 6); ctx.fillRect(bx, y + bb, bw, 6); ctx.globalAlpha = a * 0.2; ctx.fillRect(bx, y - bt - 14, bw, 8); ctx.fillRect(bx, y + bb + 6, bw, 8);
  ctx.globalAlpha = a * 0.9; const hw = (full ? VW * 0.3 : bw * 0.3) * open; ctx.fillStyle = 'rgba(236,230,218,0.3)'; ctx.fillRect(cx - hw, y - bt - 14, hw * 2, 1); ctx.fillRect(cx - hw, y + bb + 14, hw * 2, 1); ctx.globalAlpha = a;
  ctx.translate(cx, y); ctx.scale(sc * k, sc * k); ctx.textAlign = 'center'; ctx.font = '400 ' + fsz + 'px ' + SERIF; ls(fsz * 0.18); ctx.fillStyle = c; ctx.fillText(s, HAS_LS ? fsz * 0.09 : 0, -fsz * 0.12); ls(0);
  if (sub && subA > 0) { ctx.globalAlpha = a * subA; ctx.font = '800 ' + (narrow ? 10 : 12) + 'px system-ui, sans-serif'; ls(3.5); const sy = fsz * 0.5; ctx.fillStyle = HC.ink; ctx.fillText(sub, 0, sy, (full ? VW : bw) / (sc * k) - 40); ls(0); }
  ctx.restore(); }
// nút tạm dừng: tránh tai thỏ và vùng vuốt thanh home (Touch.safe theo đơn vị logic); mảng dùng lại, không tạo rác mỗi khung
const PP = [0, 0];
// màn dọc: góc trên trái dưới thanh máu – góc dưới trái là chỗ ngón cái đặt cần di chuyển (chạm nhầm = dừng trận)
// [w28] màn ngang: nút menu ☰ ở góc trên trái (như các game đối kháng trên điện thoại), bảng máu người chơi lùi sang phải nhường chỗ (menuL)
function pausePos() { const sa = Touch.safe; if (VH > VW) { PP[0] = 34 + sa.l; PP[1] = 118 + sa.t; } else { PP[0] = 18 + sa.l + 22 * HK; PP[1] = 14 + sa.t + 21 * HK; } return PP; }
const menuL = () => (VH > VW ? 0 : 54 * HK);
// nút ☰: đĩa tối mờ + vòng chỉ mảnh + ba vạch ngang (vẽ theo HK – đường kính ≈ 44 px CSS trên điện thoại)
function drawMenuBtn() { const [px, py] = pausePos(), q = HK; ctx.fillStyle = 'rgba(10,9,8,0.55)'; ctx.strokeStyle = HC.hair; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, 22 * q, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = HC.ink; for (let i = -1; i <= 1; i++) ctx.fillRect(px - 8 * q, py + i * 5.5 * q - 1 * q, 16 * q, 2 * q); }
// nút cảm ứng vẽ sẵn thành ảnh theo (kiểu, màu, bán kính, độ nét màn hình): mỗi khung chỉ còn 2 drawImage/nút thay vì 4–5 đường tròn khử răng cưa + biểu tượng nhiều nét
// (11 nút × 120 Hz trên điện thoại). Trông y hệt bản vẽ trực tiếp; cache tự xoá khi đổi cỡ / bậc chất lượng.
const BTC = new Map(); let btcSC = 0;
function btnCv(key, rad, draw) { if (btcSC !== SC || BTC.size > 160) { BTC.clear(); btcSC = SC; } let c = BTC.get(key); if (c) return c;
  const h = rad + 3, n = Math.max(8, Math.ceil(h * 2 * SC)); c = document.createElement('canvas'); c.width = c.height = n; c.h = h; const x = c.getContext('2d'); const k = n / (h * 2); x.setTransform(k, 0, 0, k, n / 2, n / 2); draw(x); BTC.set(key, c); return c; }
function btnDisc(atk, fill, ring, held, r) {
  return btnCv('d' + (atk ? 1 : 0) + fill + ring + (held ? 1 : 0) + r.toFixed(2), r, (x) => {
    x.fillStyle = fill; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
    // viền tối ngoài (nổi trên nền sáng), viền chỉ ngà, cung sáng mép trên (kính), nút ĐÁNH thêm vòng trong
    x.strokeStyle = 'rgba(6,5,4,0.38)'; x.lineWidth = 2.4; x.beginPath(); x.arc(0, 0, r + 1.6, 0, 7); x.stroke();
    x.strokeStyle = ring; x.lineWidth = atk ? 1.6 : 1.1; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke();
    if (!held) { x.strokeStyle = 'rgba(255,248,236,0.1)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, r - 3, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
    if (atk) { x.strokeStyle = 'rgba(224,138,110,0.28)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, r - 7, 0, 7); x.stroke(); } }); }
function btnGlyph(id, r) { return btnCv('g' + id + r.toFixed(2), r, (x) => { if (id === 'kick') drawFoot(x, r * 0.04, r * 0.02, r * 0.5, HC.ink); else drawTouchGlyph(x, id, 0, 0, r, HC.ink); }); }
// nút cảm ứng: đĩa kính tối trong suốt, viền chỉ ngà; ĐÁNH viền than hồng; chiêu có cung hồi chiêu mảnh chạy quanh viền
const TFS = [null, null];
function drawTouch() {
  const fs = TFS; TFS[0] = G.p1; TFS[1] = G.kind === 'duo' ? G.p2 : null; const now = performance.now(), tA = S.opt.tbA || 1; ctx.save(); ctx.globalAlpha = tA;
  for (const st of Touch.sticks) { if (st.id == null) continue; ctx.fillStyle = 'rgba(10,9,8,0.22)'; ctx.strokeStyle = HC.hair; ctx.lineWidth = 1; const sr = Touch.stickR || 70; ctx.beginPath(); ctx.arc(st.ox, st.oy, sr, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(236,230,218,0.3)'; ctx.beginPath(); ctx.arc(st.x, st.y, sr * 0.4, 0, 7); ctx.fill(); }
  if (Touch.sticks[0].id != null) G.moved = true;
  if (Touch.sticks[0].id == null && Touch.sides === 1 && !G.moved) capsText(T('CHẠM & KÉO ĐỂ DI CHUYỂN', 'TOUCH & DRAG TO MOVE'), VW * (VH > VW ? 0.3 : 0.2), VH - (VH > VW ? 90 : 30) - Touch.safe.b, Math.round(9 * HK), 2.5, HK > 1 ? HC.mut : HC.dim);
  const hl = G.kind === 'tut' ? Tut.hl() : null; // hướng dẫn: nút cần bấm nháy vòng sáng
  for (const bt of Touch.btns) { const f = fs[bt.side]; if (!f) continue; const held = Touch.held.has(bt.key || (bt.key = bt.side + bt.id)); let fill = 'rgba(10,9,8,0.32)', ring = 'rgba(236,230,218,0.34)', cdK = 0, rdy = true, sk = null;
    if (bt.id[0] === 's') { const id = f.skills[+bt.id[1]]; if (!id) continue; sk = SKILL[id]; const cd = Math.max(0, f.cd[id] || 0); cdK = cd / (sk.cd * (1 - 0.06 * ((f.slv[id] || 1) - 1))); rdy = cd <= 0 && f.en >= sk.cost; ring = rdy ? 'rgba(236,230,218,0.5)' : 'rgba(236,230,218,0.16)'; }
    if (bt.id === 'atk') { fill = 'rgba(120,40,24,0.34)'; ring = 'rgba(224,138,110,0.75)'; }
    if (bt.id === 'kick') { fill = 'rgba(10,9,8,0.38)'; ring = 'rgba(236,230,218,0.55)'; }
    if (bt.id === 'rage') { if (f.rage < 100 || f.fx.rage > 0) { ring = 'rgba(224,138,110,0.28)'; cdK = f.fx.rage > 0 ? 0 : 1 - f.rage / 100; rdy = f.fx.rage > 0; } else { const p = 0.5 + 0.5 * Math.sin(now / 220); fill = 'rgba(150,52,32,' + (0.35 + Math.round(p * 6) / 6 * 0.25).toFixed(3) + ')'; ring = HC.accL; } }
    const r = bt.r * (held ? 0.94 : 1);
    { const fl = held ? 'rgba(236,230,218,0.22)' : fill; let sp = bt.spD; // ảnh đĩa nhớ ngay trên nút: trạng thái không đổi → không dựng khoá chuỗi, không cấp phát
      if (!sp || bt.spF !== fl || bt.spR !== ring || bt.spH !== held || bt.spRad !== r || bt.spSC !== SC) { sp = bt.spD = btnDisc(bt.id === 'atk', fl, ring, held, r); bt.spF = fl; bt.spR = ring; bt.spH = held; bt.spRad = r; bt.spSC = SC; }
      const h = sp.h; ctx.drawImage(sp, bt.x - h, bt.y - h, h * 2, h * 2); }
    if (cdK > 0) { ctx.fillStyle = 'rgba(4,4,3,0.42)'; ctx.beginPath(); ctx.moveTo(bt.x, bt.y); ctx.arc(bt.x, bt.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdK); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = bt.id === 'rage' ? HC.accL : 'rgba(236,230,218,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bt.x, bt.y, r - 1, -Math.PI / 2 + Math.PI * 2 * cdK, Math.PI * 1.5); ctx.stroke(); }
    ctx.globalAlpha = (rdy || !sk ? 0.95 : 0.4) * Math.max(0.6, tA);
    if (sk) { const gs = r * 1.05; const g2 = gs * 0.82; ctx.drawImage(skGlyph(sk, g2), bt.x - g2 / 2, bt.y - g2 / 2, g2, g2); }
    // điện thoại: số giây hồi chiêu ngay trên nút (dễ đọc hơn cung mảnh) · thiếu khí: chấm đỏ góc dưới
    if (sk && HK > 1) { const cd = Math.max(0, f.cd[f.skills[+bt.id[1]]] || 0); ctx.globalAlpha = Math.max(0.85, tA);
      if (cd > 0) { ctx.font = '800 ' + Math.round(r * 0.62) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,4,3,0.7)'; const cs = cd < 1 ? cd.toFixed(1) : Math.ceil(cd) + ''; ctx.strokeText(cs, bt.x, bt.y + r * 0.22); ctx.fillStyle = HC.ink; ctx.fillText(cs, bt.x, bt.y + r * 0.22); }
      else if (f.en < sk.cost) { ctx.fillStyle = HC.accL; ctx.beginPath(); ctx.arc(bt.x + r * 0.68, bt.y + r * 0.68, Math.max(3, r * 0.14), 0, 7); ctx.fill(); } }
    else { let sp = bt.spG; if (!sp || bt.spGr !== r || bt.spGSC !== SC) { sp = bt.spG = btnGlyph(bt.id, r); bt.spGr = r; bt.spGSC = SC; } const h = sp.h; ctx.drawImage(sp, bt.x - h, bt.y - h, h * 2, h * 2); }
    ctx.globalAlpha = tA;
    if (hl && bt.side === 0 && hl.includes(bt.id)) { const k = (now % 1100) / 1100; ctx.strokeStyle = 'rgba(224,138,110,' + (0.9 - k * 0.85).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bt.x, bt.y, r + 4 + k * 12, 0, 7); ctx.stroke(); ctx.strokeStyle = HC.accL; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bt.x, bt.y, r + 2, 0, 7); ctx.stroke(); } }
  ctx.restore();
}
// chạm nút tạm dừng
cv.addEventListener('pointerdown', (e) => { if (!G || G.kind === 'demo' || Hub.paused) return; const [x, y] = toLogical(e.clientX, e.clientY); const [px, py] = pausePos(); if (Math.hypot(x - px, y - py) < 34 * HK) { e.stopImmediatePropagation(); e.preventDefault(); if (Hub.menu) Hub.menu(); else Hub.pause(); } });
// chuột: nhân vật quay theo con trỏ
let mouseL = null, mouseT = 0, touchT = 0;
cv.addEventListener('mousemove', (e) => { if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; mouseL = toLogical(e.clientX, e.clientY); mouseT = performance.now(); });
cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.pointerType === 'pen') touchT = performance.now(); }, true);
// khoá mục tiêu: bấm/chạm vào kẻ địch để chọn; Tab đổi mục tiêu
function cycleTarget(p, b) { const L = b.f.filter((o) => o.team !== p.team && !o.dead && Math.abs(o.x - p.x) < 1100).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x)); if (!L.length) return; const i = L.indexOf(p.lt); p.target = L[(i + 1) % L.length]; }
cv.addEventListener('pointerdown', (e) => { if (!G || G.kind === 'demo' || !G.b || !G.p1 || !G.p1.lockOn) return; const [sx, sy] = toLogical(e.clientX, e.clientY), [wx, wy] = scene.toWorld(sx, sy); let best = null, bd = 1e9;
  for (const o of G.b.f) { if (o.team === G.p1.team || o.dead) continue; const dx = Math.abs(o.x - wx), top = o.y - (o.hh || 150) * o.sc - 30; if (dx < 70 * o.sc && wy > top && wy < o.y + 30 && dx < bd) { bd = dx; best = o; } }
  if (best) G.p1.target = best; }, true);
bindTouch(cv, toLogical, () => G && G.kind !== 'demo' && G.phase !== 'end');

Hub.on('restart', () => { if (G && G.kind === 'tut') { Tut.restart(); return; } if (G && G.kind !== 'demo' && G.kind !== 'adv' && G.kind !== 'exp' && G.kind !== 'net') { rankForfeit(); API.retry(); } });
Hub.on('exit', () => { Online.leave(true); if (G && G.kind === 'adv') persist(true); rankForfeit(); if (G && G.kind === 'exp' && G.phase !== 'end') XP.forfeit(); });
// tạm dừng: Hub dựng lớp phủ (.hub-ov) ngay sau sự kiện → thay nội dung bằng bảng tạm dừng đầy đủ của game (ui.js pauseMenu)
let pzTip = Math.floor(Math.random() * 8);
const MODE_N = { solo: ['Đấu đơn', 'Duel'], camp: ['Chiến dịch', 'Campaign'], rank: ['Xếp hạng', 'Ranked'], squad: ['Một chọi đội', '1 vs Squad'], surv: ['Sinh tồn', 'Survival'], boss: ['Đấu trùm', 'Boss Rush'], duo: ['2 người', '2 Players'], net: ['Online', 'Online'], lab: ['Phòng tập', 'Training room'], tut: ['Hướng dẫn', 'Tutorial'], adv: ['Phiêu lưu', 'Adventure'], exp: ['Viễn chinh', 'Expedition'] };
function pauseInfo() { const k = G.kind, c = G.cfg || {}, m = scene.map, sub = [];
  if (G.round && (k === 'solo' || k === 'camp' || k === 'rank' || k === 'boss' || k === 'duo')) sub.push(T('Hiệp ', 'Round ') + G.round);
  if (k === 'surv' && G.wave) sub.push(T('Đợt ', 'Wave ') + G.wave);
  if (m && k !== 'adv') sub.push(T(m.vi, m.en || m.vi));
  if (c.diff != null && DIFF[c.diff] && (k === 'solo' || k === 'squad' || k === 'surv' || k === 'boss')) sub.push(T(DIFF[c.diff][0], DIFF[c.diff][1]));
  const p = G.p1, st = p && !sandbox() ? { dealt: (G.stats ? G.stats.dealt : 0) + (p.dealt || 0), taken: (G.stats ? G.stats.taken : 0) + (p.taken || 0), combo: Math.max(G.stats ? G.stats.combo : 0, p.maxCombo || 0) } : null;
  const rk = rankLive(), n = MODE_N[k] || ['', ''];
  return { kind: k, title: T(n[0], n[1]), sub: sub.join(' · '), f: p, stats: st, rk, retry: k !== 'adv' && k !== 'exp' && k !== 'net' && !rk, inFrame: window.parent !== window, tip: pzTip++,
    onMenu: () => { Hub.resume(); if (G && G.kind === 'net') { Online.leave(); return; } if (G && G.kind === 'adv') persist(true); rankForfeit(); const ex = G && G.kind === 'exp' && G.phase !== 'end'; if (ex) XP.forfeit(); toMenu(); if (ex) UI.hide(), XP.screen(); } }; }
Hub.on('pause', () => { music(false); if (!G || G.kind === 'demo') return; setTimeout(() => { const ov = [...document.querySelectorAll('.hub-ov')].pop(); if (!ov || ov.classList.contains('dsq-pause') || !ov.querySelector('[data-a="resume"]') || !Hub.paused) return; UI.pause(ov, pauseInfo()); }, 0); });
// tiếp tục: phòng tập / hướng dẫn vốn tắt nhạc → không bật nhạc trận
Hub.on('resume', () => { if (G && G.kind !== 'demo' && G.phase !== 'end') { if (!sandbox()) music(true, { bpm: 132 }); } else if (!G || G.kind === 'demo') musicMode('menu'); });

// ---------- khởi động ----------
// menu hiện TRƯỚC: vẽ phông trận minh hoạ (bakeMap) tốn 0,5–2 s trên điện thoại → để sau khung hình đầu tiên của menu,
// người chơi thấy menu ngay thay vì màn đen. Nếu đã vào trận trước khi kịp dựng (G có rồi) thì bỏ qua.
resize();
// đợi người chơi ngừng chạm/bấm ~1 s rồi mới dựng (đang bấm vào trận ngay thì khỏi dựng phông thừa, menu không bị khựng giữa lúc bấm);
// cảnh minh hoạ hiện dần (độ mờ canvas do trình tổng hợp làm, không tốn vẽ)
let demoBootT = 0, demoBootN = 0;
// (perf) phông cảnh minh hoạ dựng sẵn trong luồng phụ ngay từ đầu (song song với menu) → lúc hiện cảnh chỉ việc lấy, menu không khựng; tối đa chờ 4 s rồi dựng như cũ
const demoMap = () => { const D = DEMO_SETS[demoN % DEMO_SETS.length]; return MAP[D.map] ? D.map : null; };
const demoPre = demoMap() ? scene.prebake(demoMap(), SC) : Promise.resolve(false);
let demoWait = false;
const bootDemo = () => { removeEventListener('pointerdown', armDemo, true); removeEventListener('keydown', armDemo, true); if (G || demoWait) return;
  if (demoPre && !demoPre.done) { demoWait = true; let fired = false; const go = () => { if (fired) return; fired = true; demoPre.done = true; demoWait = false; bootDemo(); }; demoPre.then(go); setTimeout(go, 4000); return; }
  cv.style.opacity = '0'; demo(); resize(); requestAnimationFrame(() => requestAnimationFrame(() => { cv.style.transition = 'opacity .6s ease-out'; cv.style.opacity = '1'; setTimeout(() => { cv.style.transition = ''; }, 700); })); };
const armDemo = () => { clearTimeout(demoBootT); demoBootT = setTimeout(bootDemo, ++demoBootN > 6 ? 0 : 1000); };
// trận xếp hạng bị bỏ dở lần trước (đóng tab / tải lại giữa trận): tính thua một lần
if (S.rankLive) { S.rankLive = 0; S.stats.losses++; const r = rankResult(false); matchEnd({ kind: 'rank', win: false, hp: 0 }); persist(true); setTimeout(() => Hub.toast && Hub.toast('🏳 ' + T('Trận xếp hạng bỏ dở lần trước đã tính thua', 'Your unfinished ranked match counted as a loss') + (r && r.d ? ' (' + r.d + ')' : ''), 4000), 800); }
{ const t0 = Hub.toast; if (t0 && !t0._de) { Hub.toast = (h, ms) => t0(deEmoji(h), ms); Hub.toast._de = 1; } }
UI.init(API); MUI.setApi(API); XP.expApi(API); Online.init(API); UI.home(); musicMode('menu');
// Hub.loop chỉ dùng để nhận nhịp rAF + đọc tay cầm; bước logic do tick() tự quản (hz = 1 → update rỗng 1 lần/giây)
Hub.loop(() => {}, tick, 1).start();
// (đợt 43) chân dung 3D trên HUD dựng bằng một View3D ẩn thứ hai – đang đánh online thì hoãn (xem preview3d.js portraitLater)
P3.when((m) => { try { m.config({ busy: () => !!(G && G.kind === 'net' && G.phase === 'fight' && on3()) }); } catch (e) { /* */ } });
addEventListener('pointerdown', armDemo, true); addEventListener('keydown', armDemo, true);
requestAnimationFrame(() => requestAnimationFrame(() => { demoBootT = setTimeout(bootDemo, 250); }));
// tải sẵn mô-đun nạp sau khi máy rảnh (bấm vào Phiêu lưu / Hướng dẫn là vào ngay)
// tải tệp ngay (ưu tiên thấp, chưa biên dịch) để service worker lưu lại: mở game vài giây rồi mất mạng vẫn vào được Phiêu lưu / Hướng dẫn
requestAnimationFrame(() => { for (const f of ['adv.js', 'advart.js', 'tutorial.js']) fetch(f, { priority: 'low' }).catch(() => {}); });
setTimeout(() => { const go = () => { lazy('tut').catch(() => {}); lazy('adv').catch(() => {}); vfxIdle(); }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else go(); }, 2500);
document.addEventListener('visibilitychange', () => { last = 0; acc = 0; drawn = false; QC.reset(); if (V3.view && V3.view.gov) V3.view.gov.reset(2); });
// (3D) tải sẵn mã 3D lúc menu rảnh (chưa tạo ngữ cảnh WebGL) → bấm Đấu là vào nhanh; máy chọn 2D hoặc không có WebGL2 thì bỏ qua
// SW (src/sw.js): {type:'WARM_ALL', only:'k3d/'} tải trước riêng thư mục 3D theo mã băm (đã có thì không tải lại) – cho cả khi mở game không qua màn chờ cổng
setTimeout(() => { if (!want3()) return; try { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c && !(navigator.connection && navigator.connection.saveData)) c.postMessage({ type: 'WARM_ALL', slug: 'chien-hon', only: 'k3d/' }); } catch (e) { /* */ } }, 1500);
setTimeout(() => { if (ruleForced()) loadR3().catch(() => {}); if (!want3() || V3.p || V3.view) return; const go = () => { if (V3.p || V3.view) return; if (P3.can()) { P3.load(); load3(); } else import('./k3d/render3d/view3d.js').then((m) => m.loadParts()).catch(() => {}); }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 }); else go(); }, 1600);
// online: tab ẩn thì requestAnimationFrame ngừng → trận của chủ phòng sẽ đứng cho cả hai. Đồng hồ trong Worker không bị trình duyệt
// hãm như setTimeout ở tab ẩn → chạy tiếp logic (không vẽ) ~30 lần/giây cho đến khi tab hiện lại hoặc hết trận.
let bgW = null, bgLast = 0;
function netBg() {
  if (!document.hidden || !G || G.kind !== 'net' || !G.net) { bgStop(); return; }
  const now = performance.now(), raw = bgLast ? Math.max(0, (now - bgLast) / 1000) : STEP; bgLast = now;
  acc += Math.min(raw, MAXSTEP * STEP); let s = 0;
  try { while (acc >= STEP && s < MAXSTEP) { update(STEP); acc -= STEP; s++; } } catch (err) { fault('update', err); acc = 0; }
  if (s >= MAXSTEP) acc = 0;
  // không vẽ thì không ai dọn hiệu ứng/số sát thương → giữ mảng gọn
  if (scene.nums.length > 40) scene.nums.length = 40; if (scene.fx.length > 60) scene.fx.length = 60; if (scene.parts.length > 300) scene.parts.length = 300; if (scene.texts.length > 8) scene.texts.length = 8;
}
function bgStop() { if (bgW) { bgW.terminate(); bgW = null; } bgLast = 0; }
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { bgStop(); return; }
  if (!G || G.kind !== 'net' || !G.net || bgW || typeof Worker === 'undefined') return;
  try { const u = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},33)'], { type: 'text/javascript' })); bgW = new Worker(u); URL.revokeObjectURL(u); bgW.onmessage = netBg; } catch (e) { bgW = null; }
});
window.__dsq = { get G() { return G; }, API, S, scene, setFps(v) { S.opt.fps = v; }, run(sec) { const n = Math.round(sec / STEP); for (let i = 0; i < n && G; i++) update(STEP); }, // đo đồng bộ (công cụ kiểm thử): n khung logic+vẽ liền nhau, trả ms/khung của từng phần (lấy min nhiều lô để bớt nhiễu máy)
  bench(n) { const r = { up: 0, rn: 0, hud: 0 }; for (let i = 0; i < n && G; i++) { let t = performance.now(); update(STEP); update(STEP); r.up += performance.now() - t; t = performance.now(); render(0, 1 / 60); r.rn += performance.now() - t; } ctx.getImageData(0, 0, 1, 1); for (const k in r) r[k] /= n; return r; },
  // kiểm thử: toạ độ màn hình (CSS px) của nút cảm ứng · bộ đồng bộ online
  btnXY(id) { const b = Touch.btns.find((x) => x.id === id && x.side === 0); return b ? cliXY(b.x, b.y) : null; },
  cliXY: (x, y) => cliXY(x, y), // toạ độ logic → toạ độ chạm (clientX/Y), kể cả khi trang đang xoay 90°
  get net() { return G && G.net; }, online: Online,
  v3: { get view() { return V3.view; }, get on() { return on3(); }, get hold() { return V3.hold; }, get ms() { return V3.ms; }, get err() { return V3.err; }, load: () => load3(), stats: () => (V3.view ? V3.view.stats() : null),
    draw(n, dt) { for (let i = 0; i < (n || 1); i++) { update(STEP); update(STEP); render(1, dt || 1 / 60); } }, snap() { if (V3.view) { V3.view.cam.mode = 'fight'; V3.view.cam.snap = 1; } } },
  get pf() { return PF; }, set pf(v) { PF = v && Object.assign(v, { up: 0, rn: 0, steps: 0, draws: 0, frames: 0 }); } };

// ---------- toàn màn hình + gợi ý xoay ngang ----------
(function () {
  const fsb = $('fs'), rot = $('rot'), d = document;
  const fsEl = () => d.fullscreenElement || d.webkitFullscreenElement;
  const sync = () => { const on = !!fsEl(); fsb.innerHTML = svgIcon(on ? 'fsOff' : 'fsOn'); const l = on ? T('Thu nhỏ', 'Exit fullscreen') : T('Toàn màn hình', 'Fullscreen'); fsb.title = l; fsb.setAttribute('aria-label', l); setTimeout(resize, 60); };
  fsb.onclick = () => {
    try {
      if (fsEl()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const el = d.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* */ } }).catch(() => window.parent !== window && window.parent.postMessage({ hub: 1, type: 'fs' }, location.origin)); }
    } catch (e) { /* */ }
  };
  d.addEventListener('fullscreenchange', sync); d.addEventListener('webkitfullscreenchange', sync); sync();
  let dismissed = false;
  // gợi ý xoay ngang: khi đang hiện thì GIỮ trận (rotHold – cả màn VS lẫn giao tranh đứng yên), xoay ngang hoặc bấm "Vẫn chơi dọc" là chạy tiếp
  const rp = rot.querySelector('p'), rb = $('rotok'); let lang = '';
  const texts = () => { const l = Hub.lang(); if (l === lang) return; lang = l; { const ic = rot.querySelector('div'); if (ic) ic.innerHTML = svgIcon('rotate'); } rp.textContent = T('Xoay ngang điện thoại để chơi đã nhất', 'Rotate your phone to landscape for the best experience'); rb.textContent = T('Vẫn chơi dọc', 'Keep portrait'); cv.setAttribute('aria-label', T('Đấu trường', 'Arena')); };
  const checkRot = () => { texts(); const portrait = ORI.h > ORI.w * 1.1; /* đang tự xoay ngang (orient.js): khung game đã ngang → không gợi ý */ rot.hidden = dismissed || !Hub.isTouch || !portrait || !G || G.kind === 'demo' || !$('ui').hidden; rotHold = !rot.hidden && !!G && G.kind !== 'demo'; };
  $('rotok').onclick = () => { dismissed = true; rot.hidden = true; rotHold = false; };
  setInterval(() => { checkRot(); $('app').classList.toggle('fight', !!G && G.kind !== 'demo' && $('ui').hidden && Touch.on); }, 250); addEventListener('resize', checkRot); rotCheck = checkRot; checkRot();
})();
// nút quay lại của trình duyệt: lùi một bước trong game (màn phụ → màn trước, trận đang dừng → menu game), ở màn chính mới thoát
if (Hub.onBack) Hub.onBack(() => {
  const ui = document.getElementById('ui');
  if (ui && !ui.hidden) { if (ui.querySelector('.scr.home')) return false; const b = ui.querySelector('.sheet [data-a="xsheet"]') || ui.querySelector('.hd .back') || ui.querySelector('[data-a="rmenu"]') || ui.querySelector('[data-a="camp"]'); if (b) { b.click(); return true; } return false; }
  if (!G || G.kind === 'demo') return false;
  if (sandbox() || Hub.paused || G.phase === 'end') { if (Hub.paused) Hub.resume(); if (G.kind === 'adv') persist(true); rankForfeit(); toMenu(); return true; } // Back khi đang dừng trận xếp hạng (đã thấy cảnh báo) = bỏ trận, tính thua
  return undefined; // đang đánh: Hub tự tạm dừng
});
