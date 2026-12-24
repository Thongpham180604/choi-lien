// Chiến Hồn – giao diện DOM: menu, trang bị, phụ lục, thiết lập trận, chiến dịch, kết quả, cửa hàng.
import { ELEMS, WEAPONS, SKILLS, ARMORS, WGROUP, SGROUP, SLOTS, MAPS, MAP, DIFF, CAMPAIGN, REGIONS, BEASTS, COLORS, WEAPON, SKILL, ARMOR, TRAIN, trainCost, skillUpCost, SKILL_MAX, gearStats, MOVES, weaponClass, moveSet, ASETS, ASET, asetBonus, asetCounts, PASSIVES } from './data.js';
import { S, persist, owns, addGold, grant, skLv, wLv, WMAX, wUpCost, validLoad, campReward, campIndex, campTotal, wCos } from './state.js';
import { drawWeapon, drawHuman, drawBeast, stepPose, visOf, rgba, LOOKS } from './paint.js';
import { fighter, GUN_MUL } from './logic.js';
import { KEYHELP, Touch } from './input.js';
import { daily, qText, qInfo, qReady, qClaim, claimStreak, streakGold, mStars, mPts, mNext, mStarTxt, TIERS, tierOf, rankPts } from './quests.js';
import { sfx } from './audio.js';
import { modesInit, modeHome, modeRes, campSub } from './modeui.js';
import { gearInit, lootHTML, gearBadge, gearName } from './gearui.js'; // Bảo khố: trang bị rơi, rèn, phân giải – gearui.js / gear.js
import { expInit, expSub } from './exp.js'; // Viễn Chinh (roguelike) – exp.js // màn chế độ (chiến dịch, thử thách, tháp trùm, xếp hạng) – modeui.js
import { progUI, progReady, trackText, TITLE_DB } from './progression.js';
import { svgIcon, deEmoji, iconOfSkill, drawIcon } from './icons.js';
import { P3 } from './k3d/ui/p3.js'; // (đợt 35) hình 3D ở menu: xem trước nhân vật, ảnh nhỏ vũ khí, chân dung – nạp lười, lỗi → 2D
const skI = (s, cls) => svgIcon(iconOfSkill(s), cls);

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const L = (o) => (Hub.lang() === 'en' ? o.en || o.vi : o.vi);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = document.getElementById('ui');
let API = null, onClose = null;
const regionName = (r) => L(REGIONS[r] || REGIONS[0]);

// ---------- ảnh thu nhỏ vũ khí ----------
const thumbs = new Map();
// ảnh nhỏ sắc nét trên màn 3x (iPhone): vẽ ở 3× thay vì 2×
const THK = (window.devicePixelRatio || 1) > 2.2 ? 3 : 2;
// ảnh vũ khí vẽ khi cuộn tới (danh sách có hàng trăm món)
// (đợt 29) không vẽ dồn trong một khung hình: xếp hàng, mỗi khung chỉ vẽ trong ~6 ms (ảnh đã có trong bộ nhớ thì gắn ngay) → cuộn nhanh không khựng
const thQ = []; let thRAF = 0;
function thPump() { thRAF = 0; const t0 = performance.now();
  while (thQ.length && performance.now() - t0 < 6) { const im = thQ.shift(); if (!im.isConnected || !im.dataset.th) continue; im.src = (im.dataset.tw && th3.get(im.dataset.tw)) || thumbOf(im.dataset.th); im.removeAttribute('data-th'); im.classList.add('in'); }
  if (thQ.length) thRAF = requestAnimationFrame(thPump); }
function thWant(im) { const k = im.dataset.th; if (!k) return; const u = thumbs.get(k); if (u) { im.src = u; im.removeAttribute('data-th'); return; } thQ.push(im); if (!thRAF) thRAF = requestAnimationFrame(thPump); }
const thIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { thIO.unobserve(e.target); thWant(e.target); th3Want(e.target); } }, { rootMargin: '400px' }) : null;
function hydrateThumbs(el) { for (const im of el.querySelectorAll('img[data-th], img[data-tw]')) { if (!im.dataset.th && (th3.has(im.dataset.tw) || !P3.ok())) continue; if (thIO) thIO.observe(im); else if (im.dataset.th) { im.src = thumbOf(im.dataset.th); im.removeAttribute('data-th'); } } }
// (đợt 35) ảnh nhỏ 3D của vũ khí: cùng mô hình với trận, vẽ lúc rảnh trong khung 3D dùng chung, lưu IndexedDB (lần sau mở là có ngay). Chưa có → ảnh 2D.
const th3 = new Map(), th3P = new Set(), NO3 = new Set(['none', 'gaunt', 'claw', 'katar', 'tonfa']); // găng/vuốt/tay không: ảnh 2D vẽ cả bàn tay rõ hơn
function th3Want(im) { const id = im.dataset.tw; if (!id || th3.has(id) || th3P.has(id) || !P3.ok() || !WEAPON[id] || NO3.has((WEAPON[id].draw || {}).t) || (S.opt && S.opt.icon3 === 0)) return; th3P.add(id);
  P3.m.icon('w', id).then((u) => { th3P.delete(id); if (!u) return; th3.set(id, u); for (const x of document.querySelectorAll('img[data-tw="' + id + '"]')) { x.removeAttribute('data-th'); x.src = u; x.classList.add('in', 'th3'); } }); }
P3.when(() => { if (thIO) for (const im of document.querySelectorAll('#ui img[data-tw]')) { if (th3.has(im.dataset.tw)) continue; thIO.unobserve(im); thIO.observe(im); } });
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('img[data-th]')) hydrateThumbs(n.parentNode || n); else if (n.querySelector && n.querySelector('img[data-th]')) hydrateThumbs(n); } }).observe(document.documentElement, { childList: true, subtree: true });
const thumbOf = (k) => (k.startsWith('s:') ? skillThumb(k.slice(2)) : weaponThumb(k));
// màu chiêu dịu lại theo tông điện ảnh (pha 35% xám ấm, bớt rực neon)
const muteC = (h) => { const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16), k = 0.35, m = [154, 146, 134]; return '#' + [r, g, b].map((v, i) => Math.round(v + (m[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
// ảnh hiệu ứng chiêu: vẽ một lần theo kiểu chiêu (luồng, cầu, sóng, sét, rồng…) và màu của chiêu
function skillThumb(id) {
  const key = 's:' + id; if (thumbs.has(key)) return thumbs.get(key);
  const s = SKILL[id], c = document.createElement('canvas'); c.width = 84 * THK; c.height = 42 * THK; const x = c.getContext('2d'); x.scale(THK, THK);
  const col = muteC(s.c && s.c.length === 7 ? s.c : '#9fe3ff'), g = x.createRadialGradient(42, 21, 1, 42, 21, 46); g.addColorStop(0, rgba(col, 0.3)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 84, 42);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
  const line = (pts, w) => { for (const [lw, a, cc] of [[w * 3, 0.13, col], [w * 1.6, 0.42, col], [w * 0.55, 0.85, '#f4efe6']]) { x.strokeStyle = rgba(cc, a); x.lineWidth = lw; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke(); } };
  const orb = (px, py, r) => { const q = x.createRadialGradient(px, py, 0, px, py, r * 2.3); q.addColorStop(0, '#f4efe6'); q.addColorStop(0.3, rgba(col, 0.85)); q.addColorStop(1, rgba(col, 0)); x.fillStyle = q; x.beginPath(); x.arc(px, py, r * 2.3, 0, 7); x.fill(); };
  const ring = (px, py, r, a) => { x.strokeStyle = rgba(col, a); x.lineWidth = 2; x.beginPath(); x.arc(px, py, r, 0, 7); x.stroke(); };
  switch (s.t) {
    case 'beam': case 'line': line([[10, 21], [82, 21]], s.p && s.p.w > 80 ? 7 : 4.5); orb(11, 21, 6); break;
    case 'gatling': for (let i = 0; i < 6; i++) line([[12 + i * 11, 12 + (i % 3) * 9], [19 + i * 11, 12 + (i % 3) * 9]], 1.8); orb(8, 21, 4); break;
    case 'proj': line([[10, 21], [46, 21]], 2.2); orb(56, 21, 7); break;
    case 'omni': for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line([[42 + Math.cos(a) * 8, 21 + Math.sin(a) * 8], [42 + Math.cos(a) * 19, 21 + Math.sin(a) * 17]], 1.8); } orb(42, 21, 4); break;
    case 'meteor': line([[72, 0], [44, 30]], 3.5); orb(42, 32, 6.5); break;
    case 'rain': for (let i = 0; i < 7; i++) line([[12 + i * 10, 2 + (i % 3) * 5], [8 + i * 10, 16 + (i % 3) * 7]], 1.5); break;
    case 'strike': line([[46, 0], [38, 13], [48, 21], [40, 38]], 2.6); orb(40, 38, 4); break;
    case 'wave': for (let i = 0; i < 4; i++) { x.strokeStyle = rgba(col, 0.9 - i * 0.2); x.lineWidth = 3.2 - i * 0.6; x.beginPath(); x.arc(18, 21, 10 + i * 11, -0.9, 0.9); x.stroke(); } break;
    case 'dragon': line([[6, 30], [20, 14], [34, 28], [48, 13], [62, 25], [76, 16]], 3.4); orb(77, 16, 4.5); break;
    case 'dash': case 'blink': for (let i = 0; i < 4; i++) line([[8 + i * 5, 9 + i * 8], [50 + i * 5, 9 + i * 8]], 1.3); orb(66, 21, 5); break;
    case 'wall': x.fillStyle = rgba(col, 0.55); x.fillRect(36, 3, 12, 36); line([[42, 4], [42, 38]], 2); break;
    case 'well': for (let i = 0; i < 3; i++) { x.strokeStyle = rgba(col, 0.85 - i * 0.2); x.lineWidth = 2; x.beginPath(); x.ellipse(42, 21, 9 + i * 9, 4 + i * 4.5, 0, 0, 7); x.stroke(); } orb(42, 21, 4); break;
    case 'fist': orb(54, 21, 8); for (let i = 0; i < 3; i++) line([[14, 13 + i * 8], [36, 13 + i * 8]], 1.3); break;
    case 'clone': x.globalAlpha = 0.5; orb(30, 21, 6); x.globalAlpha = 1; orb(50, 21, 6); break;
    default: ring(42, 21, 16, 0.9); ring(42, 21, 10, 0.5); orb(42, 21, 5);
  }
  x.globalCompositeOperation = 'source-over'; drawIcon(x, iconOfSkill(s), 3, 3, 12, 'rgba(255,255,255,0.9)', 1.8);
  const url = c.toDataURL(); thumbs.set(key, url); return url;
}
// ảnh nhỏ cho vũ khí không có hình (tay không, ám khí): vẽ tay, không dùng emoji (đồng bộ tông trầm)
function thumbNone(x, w) {
  const p = w.fire && w.fire.p, L = (c, a) => { x.strokeStyle = c; x.lineWidth = a; };
  x.save(); x.translate(42, 22); x.lineJoin = 'round'; x.lineCap = 'round';
  if (p === 'star') { x.rotate(0.3); x.fillStyle = '#8f949a'; L('#2a2826', 1.2); x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 4 : 14; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#1a1816'; x.beginPath(); x.arc(0, 0, 2.4, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-10, -1); x.lineTo(-3, -1); x.stroke(); }
  else if (p === 'bomb') { const g = x.createRadialGradient(-4, -3, 1, 0, 2, 13); g.addColorStop(0, '#5a5650'); g.addColorStop(1, '#1c1a18'); x.fillStyle = g; x.beginPath(); x.arc(0, 2, 12, 0, 7); x.fill(); L('#6a4a2a', 2); x.beginPath(); x.moveTo(6, -8); x.quadraticCurveTo(10, -16, 16, -14); x.stroke(); x.fillStyle = '#d8945a'; x.beginPath(); x.arc(16, -14, 1.8, 0, 7); x.fill(); }
  else if (p === 'boomerang') { x.rotate(-0.4); x.fillStyle = '#7a5a3a'; L('#2a1e14', 1.2); x.beginPath(); x.moveTo(-18, 6); x.quadraticCurveTo(0, -16, 18, 6); x.quadraticCurveTo(0, -6, -18, 6); x.fill(); x.stroke(); }
  else if ((w.base || w.id) === 'fist' || !p) { // nắm tay quấn băng vải: mu bàn tay, 4 đốt, ngón cái, cổ tay quấn
    x.fillStyle = '#4a3a2e'; x.fillRect(-26, -5, 14, 14); L('rgba(200,184,152,0.55)', 1); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-25 + i * 3.4, -5); x.lineTo(-22 + i * 3.4, 9); x.stroke(); }
    const g = x.createLinearGradient(0, -12, 0, 12); g.addColorStop(0, '#c99a74'); g.addColorStop(1, '#8a6246'); x.fillStyle = g; L('#2a1c14', 1.3);
    x.beginPath(); x.moveTo(-13, -8); x.quadraticCurveTo(-4, -12, 8, -11); x.quadraticCurveTo(16, -10, 16, -2); x.lineTo(16, 7); x.quadraticCurveTo(15, 13, 6, 13); x.lineTo(-8, 12); x.quadraticCurveTo(-14, 10, -13, 2); x.closePath(); x.fill(); x.stroke();
    L('rgba(42,28,20,0.7)', 1); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(1 + i * 5, -10); x.quadraticCurveTo(3 + i * 5, -2, 1 + i * 5, 12); x.stroke(); }
    x.fillStyle = '#b4886a'; L('#2a1c14', 1); x.beginPath(); x.moveTo(-6, 3); x.quadraticCurveTo(4, 1, 10, 5); x.quadraticCurveTo(6, 9, -4, 8); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = 'rgba(214,196,160,0.85)'; x.fillRect(-12, -6, 7, 17); L('rgba(90,74,54,0.8)', 0.8); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-12, -2 + i * 5); x.lineTo(-5, -4 + i * 5); x.stroke(); } }
  else { x.rotate(-0.5); x.fillStyle = '#9aa0a6'; L('#2a2826', 1); x.beginPath(); x.moveTo(-4, -2); x.lineTo(18, 0); x.lineTo(-4, 2); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#3a2a1e'; x.fillRect(-14, -2.2, 10, 4.4); }
  x.restore();
}
// ảnh nhỏ quái thú: vẽ bằng drawBeast (thay emoji)
function beastThumb(k) {
  const key = 'b:' + k; if (thumbs.has(key)) return thumbs.get(key);
  const c = document.createElement('canvas'); c.width = 84 * THK; c.height = 42 * THK; const x = c.getContext('2d'); x.scale(THK, THK);
  try { const f = fighter({ beast: k, name: 'bt' + k, s: [] }); f.ground = true; const v = visOf(new Map(), f); const B = BEASTS[k] || {}, sc = 0.5 / Math.max(0.6, B.sc || 1);
    x.translate(42, B.fly ? 30 : 40); x.scale(sc, sc); drawBeast(x, f, v, 0.4, {}); } catch (e) { /* bỏ qua */ }
  const url = c.toDataURL(); thumbs.set(key, url); return url;
}
// ảnh nhỏ vũ khí cận chiến đeo tay (găng, vuốt, katar, tonfa): vẽ tay kiểu kim loại/da thật, màu theo món (thay hình tròn hoạt hình cũ)
function thumbHand(x, d) {
  const c = d.c && d.c.length === 7 ? d.c : '#8a93a8', met = (y0, y1, k) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shadeT(c, 0.45 * k)); g.addColorStop(0.45, c); g.addColorStop(1, shadeT(c, -0.55)); return g; };
  const ink = 'rgba(14,12,10,0.85)'; x.save(); x.translate(42, 22); x.lineJoin = 'round'; x.lineCap = 'round'; x.lineWidth = 1;
  // cổ tay quấn da (chung cho cả bốn loại)
  const cuff = (cx, w, h) => { const g = x.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#5a4636'); g.addColorStop(1, '#2a1f17'); x.fillStyle = g; x.strokeStyle = ink; x.beginPath(); x.rect(cx - w / 2, -h / 2, w, h); x.fill(); x.stroke(); x.strokeStyle = 'rgba(214,196,160,0.35)'; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(cx - w / 2 + i * w / 4 - 1.5, -h / 2); x.lineTo(cx - w / 2 + i * w / 4 + 1.5, h / 2); x.stroke(); } };
  if (d.t === 'gaunt') { // găng sắt: ống bao cổ tay loe + mu bàn tay ghép lá thép + 4 đốt tán đinh
    x.fillStyle = met(-12, 12, 1); x.strokeStyle = ink;
    x.beginPath(); x.moveTo(-26, -9); x.lineTo(-8, -7); x.lineTo(-8, 8); x.lineTo(-26, 11); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(-9, -10); x.quadraticCurveTo(4, -14, 15, -11); x.quadraticCurveTo(24, -9, 24, 0); x.quadraticCurveTo(24, 10, 14, 12); x.lineTo(-9, 11); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = 'rgba(14,12,10,0.55)'; for (const px of [-3, 4, 11]) { x.beginPath(); x.moveTo(px, -12); x.quadraticCurveTo(px + 3, 0, px, 11.5); x.stroke(); }
    x.fillStyle = shadeT(c, 0.6); for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(20.5, -7 + i * 4.8, 1.1, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.moveTo(-6, -9); x.quadraticCurveTo(5, -12.5, 15, -10); x.stroke();
  } else if (d.t === 'claw') { // vuốt hổ: bao tay da + 3 lưỡi cong dài
    cuff(-16, 20, 16); x.fillStyle = '#3a2e24'; x.strokeStyle = ink; x.beginPath(); x.rect(-6, -9, 12, 18); x.fill(); x.stroke();
    for (const [o, k] of [[-6, 1], [0, 1.08], [6, 0.94]]) { const g = x.createLinearGradient(0, o - 3, 0, o + 3); g.addColorStop(0, '#f2f4f6'); g.addColorStop(1, shadeT(c, -0.35)); x.fillStyle = g;
      x.beginPath(); x.moveTo(5, o - 2); x.quadraticCurveTo(22 * k, o - 4.5, 36 * k, o - 0.5 + (o * 0.25)); x.quadraticCurveTo(22 * k, o + 0.5, 5, o + 2); x.closePath(); x.fill(); x.stroke(); }
  } else if (d.t === 'katar') { // katar: chuôi chữ H (2 thanh dọc tay + 2 thanh ngang nắm) + lưỡi tam giác rộng có gân giữa
    x.strokeStyle = ink; x.fillStyle = met(-10, 10, 0.6);
    x.fillRect(-24, -10, 18, 3); x.strokeRect(-24, -10, 18, 3); x.fillRect(-24, 7, 18, 3); x.strokeRect(-24, 7, 18, 3);
    x.fillStyle = '#4a3a2c'; for (const px of [-19, -13]) { x.fillRect(px, -7, 3, 14); x.strokeRect(px, -7, 3, 14); }
    x.fillStyle = met(-11, 11, 0.8); x.fillRect(-7, -11, 4, 22); x.strokeRect(-7, -11, 4, 22);
    const g = x.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.5, '#c9ced4'); g.addColorStop(1, '#7a8088'); x.fillStyle = g;
    x.beginPath(); x.moveTo(-3, -7); x.lineTo(36, 0); x.lineTo(-3, 7); x.closePath(); x.fill(); x.stroke(); x.strokeStyle = 'rgba(40,40,44,0.5)'; x.beginPath(); x.moveTo(-3, 0); x.lineTo(30, 0); x.stroke();
  } else { // tonfa: gậy gỗ dài + chuôi ngang gần một đầu, vân gỗ
    const g = x.createLinearGradient(0, -4, 0, 4); g.addColorStop(0, shadeT(c, 0.35)); g.addColorStop(0.5, c); g.addColorStop(1, shadeT(c, -0.5)); x.fillStyle = g; x.strokeStyle = ink;
    x.beginPath(); x.moveTo(-34, -3.5); x.lineTo(32, -3.5); x.quadraticCurveTo(36, 0, 32, 3.5); x.lineTo(-34, 3.5); x.quadraticCurveTo(-37, 0, -34, -3.5); x.fill(); x.stroke();
    x.fillStyle = g; x.beginPath(); x.rect(-22, 3, 6, 13); x.fill(); x.stroke(); x.beginPath(); x.ellipse(-19, 17, 4, 2, 0, 0, 7); x.fill(); x.stroke();
    x.strokeStyle = 'rgba(20,12,8,0.3)'; x.beginPath(); x.moveTo(-28, -1); x.lineTo(20, -1.5); x.moveTo(-10, 1.2); x.lineTo(26, 1); x.stroke(); }
  x.restore(); }
const shadeT = (hex, k) => { let r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16); if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; };
// vẽ vũ khí lên tấm lớn, tìm khung bao thật (điểm ảnh khác trong suốt) rồi thu vừa khung ảnh nhỏ → món dài không bé tí, đầu búa/rìu không bị cắt
let thBig = null;
export function weaponThumb(id) {
  if (!WEAPON[id]) id = 'fist';
  if (thumbs.has(id)) return thumbs.get(id);
  const w = WEAPON[id], c = document.createElement('canvas'); c.width = 84 * THK; c.height = 42 * THK; const x = c.getContext('2d'); x.scale(THK, THK);
  const f = { st: 'idle', spin: 0, w, fx: {}, vx: 0 }, d = w.draw || {};
  if (d.glow) { const g = x.createRadialGradient(42, 21, 2, 42, 21, 40); g.addColorStop(0, d.glow + '55'); g.addColorStop(1, d.glow + '00'); x.fillStyle = g; x.fillRect(0, 0, 84, 42); }
  if (d.t === 'none') thumbNone(x, w);
  else if (['gaunt', 'claw', 'katar', 'tonfa'].includes(d.t)) thumbHand(x, d);
  else {
    const S2 = 360; if (!thBig) { thBig = document.createElement('canvas'); thBig.width = thBig.height = S2; } const bx = thBig.getContext('2d', { willReadFrequently: true });
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, S2, S2);
    const gun = (!!w.fire || d.t === 'gun') && d.t !== 'bow', ang = d.t === 'bow' ? 160 : gun ? 90 : 118, len = d.len || 40, k = Math.min(1.8, 250 / (len + 40));
    bx.translate(gun ? 66 : 82, gun ? S2 / 2 : S2 - 82); bx.scale(k, k);
    try { drawWeapon(bx, w, 0, 0, ang, f, d.t === 'whip', 0.3); } catch (e) { /* bỏ qua */ }
    bx.setTransform(1, 0, 0, 1, 0, 0);
    let x0 = S2, y0 = S2, x1 = -1, y1 = -1; const a = bx.getImageData(0, 0, S2, S2).data;
    for (let yy = 0; yy < S2; yy += 2) { const row = yy * S2 * 4; for (let xx = 0; xx < S2; xx += 2) if (a[row + xx * 4 + 3] > 16) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
    if (x1 >= x0) { x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(S2, x1 + 4); y1 = Math.min(S2, y1 + 4);
      const bw = x1 - x0, bh = y1 - y0, pad = 4, fit = Math.min((84 - pad * 2) / bw, (42 - pad * 2) / bh), dw = bw * fit, dh = bh * fit;
      // bóng đổ mềm dưới món đồ (đặt trên "nền tối"), rồi món đồ
      x.save(); x.globalAlpha = 0.5; x.filter = 'blur(1.5px) brightness(0)'; x.drawImage(thBig, x0, y0, bw, bh, (84 - dw) / 2 + 1, (42 - dh) / 2 + 1.8, dw, dh); x.restore();
      x.drawImage(thBig, x0, y0, bw, bh, (84 - dw) / 2, (42 - dh) / 2, dw, dh); } }
  const url = c.toDataURL(); thumbs.set(id, url); return url;
}
function icon(kind, it) {
  if (kind === 'w') { const u = th3.get(it.id) || thumbs.get(it.id); return u ? '<img class="th" alt="" data-tw="' + it.id + '" src="' + u + '">' : '<img class="th" alt="" data-tw="' + it.id + '" data-th="' + it.id + '" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">'; }
  if (kind === 's') return thumbs.has('s:' + it.id) ? '<img class="th" alt="" src="' + thumbs.get('s:' + it.id) + '">' : '<img class="th" alt="" data-th="s:' + it.id + '" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">';
  return '<span class="ic" style="--c:' + it.look.c + '">' + svgIcon(GI[it.slot] || 'shield') + '</span>';
}
// (w30) giáp mới có cả chí mạng / hút máu / khí đầu trận (khí đầu là điểm, không phải %)
const STL = { hp: ['Máu', 'HP'], def: ['Giáp', 'Def'], spd: ['Tốc', 'Spd'], jump: ['Nhảy', 'Jump'], en: ['Hồi khí', 'Ki regen'], dmg: ['Công', 'Atk'], cr: ['Chí mạng', 'Crit'], ls: ['Hút máu', 'Lifesteal'], ki: ['Khí đầu', 'Start ki'] };
const stU = (k) => (k === 'ki' ? '' : '%');
const stOne = (k, v) => (STL[k] ? T(STL[k][0], STL[k][1]) : k) + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + stU(k);
const statTxt = (st) => Object.entries(st).filter(([, v]) => v).map(([k, v]) => stOne(k, v)).join(' · ');
function wStats(w) { if (w.fire) { const F = w.fire; return T('Sát thương', 'Damage') + ' ' + Math.round(F.dmg * F.n * GUN_MUL) + ' · ' + T('Tốc bắn', 'Rate') + ' ' + (1 / F.rate).toFixed(1) + '/s · ' + (F.reload ? T('Băng đạn ', 'Mag ') + F.mag : T('Không cần nạp', 'No reload')); }
  return T('Sát thương', 'Damage') + ' ' + Math.round(w.dmg * 100) + ' · ' + T('Tầm', 'Reach') + ' ' + w.reach + ' · ' + T('Tốc độ', 'Speed') + ' ' + Math.round(w.spd * 100) + (w.block ? ' · ' + T('Đỡ +', 'Block +') + Math.round(w.block * 100) + '%' : ''); }
// (đợt 29) không còn hiện dòng "ý tưởng từ…": mọi tên/hình là của riêng game. Giữ hàm (adv.js còn gọi) nhưng luôn rỗng.
const inspTxt = (s) => s.insp ? '<br><span class="insp">' + T('Ý tưởng từ: ', 'Inspired by: ') + esc(s.insp) + '</span>' : '';
function sStats(s) { const P = s.p; const parts = []; if (P.dmg) parts.push(T('Sát thương ', 'Damage ') + sNum(s).dmg); parts.push(T('Khí ', 'Ki ') + s.cost); parts.push(T('Hồi ', 'CD ') + s.cd + 's'); parts.push(T('Vận ', 'Cast ') + s.cast + 's'); return parts.join(' · '); }

// ---------- khung màn hình ----------
// khung chờ (index.html .boot) chỉ để che lúc tải: menu thật hiện lần đầu thì gỡ hẳn (trước đây CSS chỉ ẩn khi .ui hiện / .app.fight → trận trên máy tính bị che)
let bootEl = document.querySelector('.boot');
function show(html, cls) { stopPreview(); if (bootEl) { bootEl.remove(); bootEl = null; } root.innerHTML = '<div class="scr ' + (cls || '') + '">' + deEmoji(html) + '</div>'; root.dataset.scr = String(cls || '').split(' ')[0]; root.hidden = false; root.scrollTop = 0; const s = root.firstChild; s.addEventListener('click', clickHandler); motion(s); return s; }
// (w36) chuyển động số: vàng ở tiêu đề/trang chủ chạy từ số cũ tới số mới (mua/nhận thưởng thấy rõ), phần thưởng vàng ở màn kết quả đếm lên
let goldShown = null; const fmtN = (n) => Math.round(n).toLocaleString();
function tick(el, from, to, ms, delay = 0) { const tn = [...el.childNodes].reverse().find((n) => n.nodeType === 3 && /\d/.test(n.nodeValue)); if (!tn || from === to) return; const pre = tn.nodeValue.match(/^[^\d]*/)[0];
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { tn.nodeValue = pre + fmtN(to); return; } tn.nodeValue = pre + fmtN(from); let t0 = 0; el.classList.add('tick');
  const st = (now) => { if (!el.isConnected) return; if (!t0) t0 = now + delay; const u = Math.max(0, Math.min(1, (now - t0) / ms)), e = 1 - Math.pow(1 - u, 3); tn.nodeValue = pre + fmtN(from + (to - from) * e); if (u < 1) requestAnimationFrame(st); else el.classList.remove('tick'); }; requestAnimationFrame(st); }
function motion(s) { try {
  const g = S.gold | 0; if (goldShown != null && goldShown !== g) for (const el of s.querySelectorAll('.hd .gold, .gold.big')) tick(el, goldShown, g, Math.min(1100, 380 + Math.abs(g - goldShown) * 0.6)); goldShown = g;
  for (const el of s.querySelectorAll('.reward.gold b')) { const v = +String(el.textContent).replace(/[^\d]/g, ''); if (v > 0) tick(el, 0, v, 900, 380); }
} catch (e) { /* trang trí – không bao giờ chặn màn hình */ } }
const handlers = {};
function clickHandler(e) { const a = e.target.closest('[data-a]'); if (!a) return; const h = handlers[a.dataset.a]; if (h) { sfx('ui'); h(a.dataset.v, a, e); } }
function hdr(title, back) { const i = title.indexOf(' · '), h = i > 0 ? title.slice(0, i) + '<small>' + title.slice(i + 3) + '</small>' : title;
  return '<header class="hd"><button class="back" data-a="' + (back || 'home') + '" aria-label="' + T('Quay lại', 'Back') + '"><i></i></button><h2>' + h + '</h2><span class="gold">' + coin() + S.gold.toLocaleString() + '</span></header>'; }
const coin = () => '<i class="coin" aria-hidden="true"></i>';
// biểu tượng nét mảnh (SVG nội tuyến, theo màu chữ) – thay emoji ở giao diện chính
const GLY = {
  tower: 'M7 21V8l5-5 5 5v13z M10 21v-4h4v4 M10 11h4 M4 21h16',
  map: 'M3 6.5l5.5-2 7 2.5 5.5-2v13l-5.5 2-7-2.5-5.5 2z M8.5 4.5v13 M15.5 7v13',
  scroll: 'M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V4z M6 4a2 2 0 0 0-2 2v1h2 M9.5 9h6 M9.5 12.5h6 M9.5 16h4',
  rank: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
  duel: 'M4 4l10 10 M4 4v3.5 M4 4h3.5 M12.5 15.5l3 3 M15.5 15.5l-3 3 M20 4L10 14 M20 4v3.5 M20 4h-3.5 M11.5 15.5l-3 3 M8.5 15.5l3 3',
  squad: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3.5 20c.6-3.4 2.8-5.5 5.5-5.5s4.9 2.1 5.5 5.5 M16 5.4a3 3 0 0 1 0 5.2 M17.5 14.8c1.7.7 2.8 2.5 3.2 5.2',
  flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.8-8.8 2 1.5 2.4 3.6 2.3 5 1-.8 1.8-2.4 1.9-4 2.8 2.3 5 5 5 7.9 0 3.6-2.6 6.1-6.5 6.1z M12 21c-1.6 0-2.7-1.1-2.7-2.6 0-1.7 1.6-2.6 2.7-4.4 1.1 1.8 2.7 2.7 2.7 4.4 0 1.5-1.1 2.6-2.7 2.6z',
  crown: 'M4 18h16 M4.5 15.5L3 7l5 4 4-6 4 6 5-4-1.5 8.5z',
  lab: 'M12 3v4 M12 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6z M12 13v8 M7 21h10 M5 10h4 M15 10h4',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9 M12 3c-2.6 2.6-3.8 5.6-3.8 9s1.2 6.4 3.8 9',
  duo: 'M7.5 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M16.5 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M3 19c.5-3 2.2-5 4.5-5s4 2 4.5 5 M12 19c.5-3 2.2-5 4.5-5s4 2 4.5 5',
  lesson: 'M3 7.5L12 4l9 3.5-9 3.5z M6.5 9v5c1.6 1.4 3.5 2 5.5 2s3.9-.6 5.5-2V9 M21 7.5v5',
  quests: 'M5 4h14v17H5z M8.5 3v3 M15.5 3v3 M8.5 11l2 2 4-4 M8.5 17h7',
  prog: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M9 13.2L7.5 21l4.5-2.5 4.5 2.5-1.5-7.8',
  load: 'M9 3l3 2.5L15 3l5 3-2 4.5-2-1V21H8V9.5l-2 1L4 6z',
  book: 'M4 5c2.8-1 5.5-1 8 1 2.5-2 5.2-2 8-1v14c-2.8-1-5.5-1-8 1-2.5-2-5.2-2-8-1z M12 6v14',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M12 2.8v2.6 M12 18.6v2.6 M2.8 12h2.6 M18.6 12h2.6 M5.5 5.5l1.8 1.8 M16.7 16.7l1.8 1.8 M5.5 18.5l1.8-1.8 M16.7 7.3l1.8-1.8',
  exit: 'M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h10',
  edit: 'M4 20l1-4.5L16 4.5 19.5 8 8.5 19z M14 7l3 3',
  dice: 'M4.5 4.5h15v15h-15z M9 9h.01 M15 15h.01 M15 9h.01 M9 15h.01 M12 12h.01',
  tool: 'M14.5 4.5a4 4 0 0 0-5 5L4 15v5h5l5.5-5.5a4 4 0 0 0 5-5L17 12l-5-5z',
  play: 'M7 4.5v15L19 12z',
  shield: 'M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z',
  sword: 'M18.5 3.5H21v2.5L9.5 17.5 6.5 14.5z M4 20l3-3 M6 13l5 5 M3.5 15.5l5 5',
  lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  retry: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3 M4 4v4.5h4.5',
  home: 'M4 11l8-6.5 8 6.5 M6 9.5V20h12V9.5 M10 20v-5.5h4V20',
  pad: 'M7 9h10a4 4 0 0 1 3.9 4.9l-.9 3.6a2 2 0 0 1-3.4.8L14.5 16h-5l-2.1 2.3a2 2 0 0 1-3.4-.8l-.9-3.6A4 4 0 0 1 7 9z M8 11.5v3 M6.5 13h3 M15.5 12h.01 M17.5 14h.01',
  sliders: 'M4 7h9 M17 7h3 M15 5v4 M4 17h3 M11 17h9 M9 15v4 M4 12h5 M13 12h7 M11 10v4',
  gift: 'M4 9h16v4H4z M5.5 13h13v7h-13z M12 9v11 M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9z M12 9c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z'
};
const gl = (k, cls) => '<svg class="gl' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + GLY[k] + '"/></svg>';
// độ hiếm theo vùng đất bán món đồ: vùng càng sâu càng hiếm
const RAR = [['c', 'Thường', 'Common'], ['r', 'Hiếm', 'Rare'], ['e', 'Sử thi', 'Epic'], ['l', 'Huyền thoại', 'Legendary']];
function rar(it) { return !it || !it.price ? RAR[0] : RAR[Math.min(3, (it.r || 0) >> 1)]; }
function tint(kind, it) { const e = it && it.el && ELEMS.find((x) => x.id === it.el); return e ? e.c : kind === 's' ? it.c : kind === 'a' ? (it.look && it.look.c) : ''; }
function cardAttr(kind, it) { const R = rar(it), c = tint(kind, it); return ' c2 r-' + R[0] + (c ? '" style="--ec:' + c : ''); }
const rarTag = (it) => { const R = rar(it); return '<i class="rt r-' + R[0] + '">' + T(R[1], R[2]) + '</i>'; };

export const UI = {
  init(api) { API = api; },
  hide() { root.hidden = true; root.innerHTML = ''; stopPreview(); },
  home() { home(); },
  result(r) { result(r); },
  shop(o) { shop(o); },
  loadout(o) { loadout(o || {}); },
  pauseExtra() {},
  pause(ov, info) { pauseMenu(ov, info); }
};

// ---------- trang chủ ----------
function home() {
  P3.idle(2500); // (đợt 35) nạp sẵn mã 3D của menu lúc rảnh → Trang bị / ảnh nhỏ / chân dung 3D có ngay
  const st = Object.values(S.camp.stars).reduce((a, b) => a + b, 0), adv = S.adv, tk = TIERS[tierOf()];
  const md = (a, g, t, sub, x) => `<button class="mode${x ? ' ' + x : ''}" data-a="${a}"><i class="mi" aria-hidden="true">${gl(g)}</i><span class="mt"><b>${t}</b><small>${sub}</small></span></button>`;
  const sb = (a, g, t, on, badge) => `<button class="btn hs ${on ? 'primary' : ''}" data-a="${a}">${gl(g)}<span>${t}</span>${badge ? ' <span class="badge">' + badge + '</span>' : ''}</button>`;
  show(`<div class="hbrand"><div class="kicker">${T('Võ đài huyền thoại', 'Legendary arena')}</div><h1>CHIẾN HỒN</h1><div class="sub">${WEAPONS.length} ${T('vũ khí', 'weapons')} · ${SKILLS.length} ${T('chiêu thức', 'skills')} · ${ARMORS.length} ${T('món giáp', 'armors')} · ${MAPS.length} ${T('đấu trường', 'arenas')}</div>
  <div class="gold big">${coin()}${S.gold.toLocaleString()}</div></div>
  <div class="hmenu">${tutCall()}${modeHome()}
  <div class="modes">
    ${md('adv', 'map', T('Phiêu lưu', 'Adventure'), adv ? T('Cấp ', 'Level ') + adv.lv + ' · ' + esc(regionName(adv.region)) : T('Đi qua ' + REGIONS.length + ' vùng đất, săn quái, mua đồ ở từng cửa hàng, hạ trùm', 'Travel ' + REGIONS.length + ' lands, hunt monsters, shop in each town, defeat bosses'), 'hero')}
    ${md('exp', 'tower', T('Viễn chinh', 'Expedition'), expSub() + ' · ' + T('15 tầng, di vật, trang bị', '15 floors, relics, gear'), 'hero xh')}
    ${md('online', 'globe', T('Online', 'Online'), T('Đấu với bạn bè · mỗi người một máy · tạo phòng, gửi mã hoặc link mời', 'Fight a friend · one device each · create a room, share the code or link'), 'onl half')}
    ${md('camp', 'scroll', T('Chiến dịch', 'Campaign'), campSub())}
    ${md('rank', 'rank', T('Xếp hạng', 'Ranked'), `<span style="color:${tk.c}">${esc(L(tk))}</span> · ${rankPts()} ${T('điểm', 'pts')}`)}
    ${md('tower', 'tower', T('Tháp Thiên Tầng', 'Endless Tower'), T('Leo tầng ', 'Climb floor ') + (((S.tw && S.tw.fl) || 0) + 1) + ' · ' + T('kỷ lục ', 'best ') + ((S.tw && S.tw.fl) || 0))}
    ${md('solo', 'duel', T('Đấu đơn', 'Duel'), T('1 đấu 1 với máy', '1 vs CPU'))}
    ${md('squad', 'squad', T('Một chọi đội', '1 vs Squad'), T('Hạ cả nhóm máy', 'Beat a whole squad'))}
    ${md('surv', 'flame', T('Sinh tồn', 'Survival'), T('Kỷ lục: ', 'Best: ') + S.best.surv + ' ' + T('đợt', 'waves'))}
    ${md('bossm', 'crown', T('Đấu trùm', 'Boss Rush'), T('Chọn trùm bất kỳ, đồ mở hết', 'Pick any boss, all gear'))}
    ${md('lab', 'lab', T('Phòng tập', 'Training room'), T('Thử mọi vũ khí, chiêu trên hình nộm', 'Try any weapon and skill on dummies'))}
    ${md('duo', 'duo', T('2 người', '2 Players'), T('Chung một máy', 'Same device'))}
  </div>
  <nav class="row hsec" aria-label="${T('Khác', 'More')}">
    ${sb('tut', 'lesson', T('Hướng dẫn', 'Tutorial') + (tutLeft() ? '' : ' ✓'), tutLeft() && S.stats.played < 8)}
    ${sb('quests', 'quests', T('Nhiệm vụ', 'Quests'), qReady(), qReady())}
    ${sb('prog', 'prog', T('Tiến trình', 'Progress'), progReady(), progReady())}
    ${sb('gear', 'gift', T('Bảo khố', 'Armory'), gearBadge() > 0, gearBadge())}
    ${sb('load', 'load', T('Trang bị', 'Loadout'))}
    ${sb('cat', 'book', T('Phụ lục', 'Catalog'))}
    ${sb('opts', 'gear', T('Cài đặt', 'Settings'))}
    ${window.parent !== window ? sb('quit', 'exit', T('Thoát', 'Exit')) : ''}
  </nav></div>`, 'home');
  // vẽ sẵn ảnh xem trước đấu trường khi menu rảnh (luồng phụ, máy ≥ 4 nhân) → mở Đấu đơn / Đấu trùm là có ảnh ngay
  if (!mtPre && !mtOff && (navigator.hardwareConcurrency || 4) >= 4) { mtPre = 1; setTimeout(() => { const go = () => { mapThumb(S.opt.map || MAPS[0].id); for (const m of MAPS) mapThumb(m.id); }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 }); else go(); }, 6000); }
}
let mtPre = 0;
// hướng dẫn: gợi ý ở lần đầu mở game (chưa từng vào / chưa bấm "Để sau"); S.tut = { done: {id: 1}, seen, paid } (tutorial.js)
const tutS = () => (S.tut && typeof S.tut === 'object' ? S.tut : null);
function tutLeft() { const t = tutS(); return !(t && t.paid); }
function tutCall() { const t = tutS(); if ((t && t.seen) || S.stats.played > 2) return '';
  return `<div class="tutcall" role="note"><i aria-hidden="true">${gl('lesson')}</i><span><b>${T('Mới đến võ đài?', 'New to the arena?')}</b><small>${T('Học từng đòn với hình nộm trong vài phút – hoàn thành nhận ', 'Learn every move on a training dummy in a few minutes – finish it for ')}${coin()}${TUT_GOLD}</small></span><button class="btn primary" data-a="tut">${T('Học ngay', 'Start')}</button><button class="btn" data-a="tutno">${T('Để sau', 'Later')}</button></div>`; }
export const TUT_GOLD = 300;
handlers.tut = () => API.start('tut', {});
handlers.tutno = () => { S.tut = { done: {}, ...(tutS() || {}), seen: 1 }; persist(); home(); };
handlers.quit = () => { if (window.Hub && Hub.exit) Hub.exit(); };
handlers.home = () => { sfx('ui'); home(); };
handlers.adv = () => API.start('adv', {});
handlers.lab = () => API.start('lab', {});
handlers.rank = () => { const t = tierOf(), R = S.rank || { w: 0, l: 0, best: 0 };
  show(hdr(T('Võ đài xếp hạng', 'Ranked arena')) + `<p class="note">${T('Đấu 1–1, thắng 2 hiệp. Dùng bộ trang bị Chiến dịch (đồ đã sở hữu). Thắng +25 điểm (chuỗi thắng cộng thêm), thua bị trừ nhưng không rớt bậc. Bậc càng cao đối thủ càng mạnh, thưởng càng lớn.', 'First to 2 rounds. Uses your Campaign loadout (owned gear). Win +25 pts (win streaks add more); losses cost points but never drop your tier. Higher tiers bring tougher foes and bigger rewards.')}</p>
  <div class="tiers">${TIERS.map((x, i) => `<div class="tier ${i === t ? 'on' : ''} ${i < t ? 'done' : ''}" style="--c:${x.c}"><b>${esc(L(x))}</b><small>${x.at} ${T('điểm', 'pts')}</small></div>`).join('')}</div>
  <p class="note">${T('Điểm hiện tại', 'Points')}: <b>${rankPts()}</b> · ${T('Cao nhất', 'Best')}: ${R.best || 0} · ${T('Thắng/thua', 'W/L')}: ${R.w || 0}/${R.l || 0}</p>
  <div class="row"><button class="btn primary" data-a="rankgo">${T('Tìm đối thủ', 'Find opponent')}</button><button class="btn" data-a="rankload">${gl('load')}${T('Trang bị', 'Loadout')}</button></div>`, 'setup'); };
handlers.rankload = () => loadout({ prog: true, back: () => handlers.rank() });
handlers.rankgo = () => API.start('rank', { tier: tierOf() });
function quests() { const D = daily(), en = Hub.lang() === 'en';
  const rows = D.q.map((q, i) => { const I = qInfo(q.id), ok = q.p >= I.n; return `<div class="quest ${q.c ? 'done' : ''}"><div class="qt"><b>${esc(qText(q, en ? 'en' : 'vi'))}</b><small>${Math.floor(q.p).toLocaleString()} / ${I.n.toLocaleString()} · ${coin()}${I.g}</small><i style="width:${Math.min(100, q.p / I.n * 100)}%"></i></div>${q.c ? '<span class="qok">✓</span>' : `<button class="btn ${ok ? 'primary' : ''}" data-a="qclaim" data-v="${i}" ${ok ? '' : 'disabled'}>${T('Nhận', 'Claim')}</button>`}</div>`; }).join('');
  show(hdr(T('Nhiệm vụ hôm nay', 'Today’s quests')) + `
  <div class="quest streak"><div class="qt"><b>${T('Chuỗi ngày chơi', 'Daily streak')}: ${D.streak} ${T('ngày', 'days')}</b><small>${T('Vào chơi mỗi ngày để thưởng tăng dần (tối đa ngày 7)', 'Play every day for growing rewards (max on day 7)')} · ${coin()}${streakGold(D.streak)}</small></div>${D.bonus ? '<span class="qok">✓</span>' : '<button class="btn primary" data-a="qstreak">' + T('Nhận', 'Claim') + '</button>'}</div>
  ${rows}<div class="row"><button class="btn" data-a="prog" data-v="week">${gl('scroll')}${T('Nhiệm vụ tuần', 'Weekly quests')}</button></div><p class="note">${T('Xong cả 3 nhiệm vụ được thưởng thêm 💰150. Nhiệm vụ mới mỗi ngày (Phòng tập và chế độ 2 người không tính).', 'Finish all 3 for a bonus 💰150. New quests every day (Training room and 2-player do not count).')}</p>`, 'setup'); }
handlers.quests = () => quests();
// màn Tiến trình (progression.js): thành tựu, nhiệm vụ tuần, mùa giải, thông thạo, danh hiệu
handlers.prog = (v) => progUI({ show, hdr, esc, coin, sfx, back: 'home' }, v);
handlers.qclaim = (v) => { const g = qClaim(+v); if (g) { sfx('buy'); } quests(); };
handlers.qstreak = () => { if (claimStreak()) sfx('buy'); quests(); };
handlers.camp = () => campaign();
handlers.solo = () => setup('solo');
handlers.bossm = () => setup('boss');
handlers.bpick = (v) => { S.opt.boss = v; persist(); setup('boss', true); };
handlers.squad = () => setup('squad');
handlers.surv = () => setup('surv');
handlers.duo = () => setup('duo');
handlers.online = () => API.online && API.online();
handlers.load = () => loadout({});
handlers.cat = () => catalog('w');
handlers.opts = () => options();

// ---------- ảnh xem trước đấu trường (vẽ thật từ bg.js trong luồng phụ, nhớ trong phiên) ----------
// Worker + OffscreenCanvas: bản đồ nặng (đền/anh đào/võ đường) tốn 1–3 s vẽ thủ tục → không chặn luồng chính; máy không hỗ trợ giữ thẻ dải màu cũ.
const MTH = new Map(), MTQ = []; let mtW = null, mtCur = null, mtOff = !(typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && OffscreenCanvas.prototype && 'convertToBlob' in OffscreenCanvas.prototype), mtIdleT = 0;
const MT_W = 400, MT_H = 200;
function mapThumb(id, front) { if (MTH.has(id)) return MTH.get(id); if (mtOff) return ''; const i = MTQ.indexOf(id); if (i >= 0) MTQ.splice(i, 1); if (id !== mtCur) { if (front) MTQ.unshift(id); else MTQ.push(id); } mtPump(); return ''; }
let mtWait = 0;
function mtPump() { if (mtCur || !MTQ.length || mtOff) return;
  // đang đánh (menu ẩn): không vẽ thêm để luồng phụ không giành CPU với trận đấu; quay lại menu thì làm tiếp
  if (root.hidden) { if (!mtWait) mtWait = setTimeout(() => { mtWait = 0; mtPump(); }, 2500); return; } clearTimeout(mtIdleT);
  if (!mtW) { try { mtW = new Worker(new URL('./thumbw.js', import.meta.url), { type: 'module' }); } catch (e) { mtOff = true; return; }
    mtW.onmessage = (e) => { const d = e.data || {}; const u = d.blob ? URL.createObjectURL(d.blob) : ''; MTH.set(d.id, u); mtCur = null; if (u) mtPaint(d.id, u); mtPump(); };
    mtW.onerror = () => { mtOff = true; mtCur = null; try { mtW.terminate(); } catch (e) { /* */ } mtW = null; }; }
  mtCur = MTQ.shift(); mtW.postMessage({ id: mtCur, m: MAP[mtCur], w: MT_W, h: MT_H });
  // hàng đợi xong → nghỉ 8 s rồi giải phóng luồng phụ (bộ nhớ ảnh lớp nền), lần sau tạo lại
  mtIdleT = setTimeout(function idle() { if (mtCur || MTQ.length) { mtIdleT = setTimeout(idle, 8000); return; } if (mtW) { mtW.terminate(); mtW = null; } }, 8000); }
function mtPaint(id, u) { for (const el of root.querySelectorAll('[data-mth="' + id + '"]')) { if (el.querySelector(':scope > img.mth')) continue; el.insertAdjacentHTML('afterbegin', '<img class="mth in" alt="" src="' + u + '">'); } }
const mthImg = (id) => { const u = MTH.get(id); return u ? '<img class="mth" alt="" src="' + u + '">' : ''; };
const HZN = { ice: ['Băng trơn', 'Ice'], lava: ['Dung nham', 'Lava'], storm: ['Sấm sét', 'Storm'], wind: ['Gió', 'Wind'], void: ['Hư không', 'Void'] };
const HZD = { ice: ['Sàn băng trơn: lướt xa, khó dừng, cẩn thận khi lùi.', 'Slick ice: long slides and slow stops; mind your footing.'], lava: ['Mạch dung nham phun lên dưới chân sau tia cảnh báo: gây bỏng, không đỡ được.', 'Lava geysers erupt under fighters after a warning: unblockable, burns.'],
  storm: ['Sét đánh xuống chỗ đứng sau tia báo trước: không đỡ được, né ngay.', 'Lightning strikes where you stand after a warning: unblockable, move away.'], wind: ['Gió giật đổi chiều vài giây một lần, đẩy cả hai võ sĩ.', 'Gusts change direction every few seconds and push both fighters.'], void: ['Trọng lực yếu: nhảy cao và rơi chậm hơn.', 'Low gravity: higher jumps, slower falls.'] };
// thẻ thông tin đấu trường đang chọn (ảnh lớn + mối nguy + bệ đứng + bề rộng)
function arenaHero(m) { const pl = (m.plats || []).length, wide = m.w >= 980 ? T('Sân rộng', 'Wide arena') : m.w <= 890 ? T('Sân hẹp', 'Tight arena') : T('Sân vừa', 'Mid-size arena');
  const tags = [wide, pl ? pl + ' ' + T('bệ đứng', pl > 1 ? 'platforms' : 'platform') : T('Không bệ', 'No platforms'), m.hz ? T(...HZN[m.hz]) : T('Không mối nguy', 'No hazard')];
  return `<div class="ahero" data-mth="${m.id}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}">${mthImg(m.id)}<div class="ah-t"><small>${T('Đấu trường', 'Arena')}</small><b>${esc(L(m))}</b><span class="ah-tags">${tags.map((t) => '<i>' + esc(t) + '</i>').join('')}</span>${m.hz ? '<p>' + esc(T(...HZD[m.hz])) + '</p>' : ''}</div></div>`; }
let setupKind = 'solo', foeCfg = null;
function setup(kind, keepY) {
  setupKind = kind; const o = S.opt, y = keepY ? root.scrollTop : 0; if (!MAP[o.map]) o.map = MAPS[0].id;
  const maps = MAPS.map((m) => `<button class="mapc ${o.map === m.id ? 'on' : ''}" data-a="map" data-v="${m.id}" data-mth="${m.id}" aria-pressed="${o.map === m.id}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}">${mthImg(m.id)}<span>${L(m)}</span>${m.hz ? '<i class="hz">' + T(...(HZN[m.hz] || ['', ''])) + '</i>' : ''}</button>`).join('');
  const diff = DIFF.map((d, i) => `<button class="chip ${o.diff === i ? 'on' : ''}" data-a="diff" data-v="${i}" aria-pressed="${o.diff === i}">${Hub.lang() === 'en' ? d[1] : d[0]}</button>`).join('');
  const title = { boss: T('Đấu trùm', 'Boss Rush'), solo: T('Đấu đơn', 'Duel'), squad: T('Một chọi đội', '1 vs Squad'), surv: T('Sinh tồn', 'Survival'), duo: T('2 người', '2 Players') }[kind];
  let extra = '', grid = '';
  if (kind === 'solo' || kind === 'duo') extra += `<h3>${T('Số hiệp', 'Rounds')}</h3><div class="chips segc">${[1, 3, 5].map((n) => `<button class="chip ${o.rounds === n ? 'on' : ''}" data-a="rounds" data-v="${n}" aria-pressed="${o.rounds === n}">${n === 1 ? T('1 hiệp', '1 round') : T('Thắng ', 'Best of ') + n}</button>`).join('')}</div>`;
  if (kind === 'squad') extra += `<h3>${T('Số kẻ địch', 'Enemies')}</h3><div class="chips segc">${[2, 3, 4, 5].map((n) => `<button class="chip ${o.squadN === n ? 'on' : ''}" data-a="sqn" data-v="${n}" aria-pressed="${o.squadN === n}">${n}</button>`).join('')}</div>`;
  if (kind === 'solo') extra += `<h3>${T('Đối thủ', 'Opponent')}</h3><div class="chips segc"><button class="chip ${!foeCfg ? 'on' : ''}" data-a="foe" data-v="rand">${T('Ngẫu nhiên', 'Random')}</button><button class="chip ${foeCfg ? 'on' : ''}" data-a="foe" data-v="pick">${T('Tự chọn đồ cho máy', 'Pick CPU gear')}</button></div>${foeCfg ? '<p class="note">' + L(WEAPON[foeCfg.w]) + ' + ' + foeCfg.s.map((s) => L(SKILL[s])).join(', ') + '</p>' : ''}`;
  let heroMap = MAP[o.map];
  if (kind === 'boss') { const BL = API.bossList(); if (!BL.some((b) => b.id === o.boss)) o.boss = BL[0].id; heroMap = MAP[(BL.find((b) => b.id === o.boss) || BL[0]).map] || heroMap;
    grid = `<h3>${T('Chọn trùm', 'Pick a boss')}</h3><div class="maps">${BL.map((b) => { const m = MAP[b.map]; return `<button class="mapc boss ${o.boss === b.id ? 'on' : ''}" data-a="bpick" data-v="${b.id}" data-mth="${m.id}" aria-pressed="${o.boss === b.id}" style="--a:${m.sky[0]};--b:${m.sky[2]};--g:${m.ground}">${mthImg(m.id)}<span>${esc(T(b.vi, b.en))}<small>${esc(L(WEAPON[b.w]))} · ${b.s.map((k) => SKILL[k].icon).join('')}</small></span></button>`; }).join('')}</div>`; }
  else grid = '<h3>' + T('Đấu trường', 'Arena') + '</h3><div class="maps">' + maps + '</div>';
  const sc = show(hdr(title) + `<div class="setup2"><div class="s-main">${grid}</div><aside class="s-side">${arenaHero(heroMap)}<div class="loadrow">${loadChip(S.load, 'P1')}${kind === 'duo' ? loadChip(S.load2, 'P2') : ''}</div>${kind !== 'duo' ? '<h3>' + T('Độ khó', 'Difficulty') + '</h3><div class="chips segc">' + diff + '</div>' : ''}${extra}
  <div class="row gorow"><button class="btn primary big" data-a="go">${T('VÀO TRẬN', 'FIGHT')}</button></div>
  <p class="note">${T('Chế độ tự do: mở khoá toàn bộ vũ khí, chiêu và giáp. Cấp nâng cấp chiêu và rèn vũ khí bạn đã có vẫn được tính.', 'Free mode: every weapon, skill and armor is unlocked. Your skill and weapon upgrades still apply.')}${kind === 'duo' ? '<br>' + keyLine('p1') + '<br>' + keyLine('p2') : ''}</p></aside></div>`, 'setup' + (keepY ? ' noan' : ''));
  if (keepY) root.scrollTop = y;
  // ảnh xem trước: bản đang chọn trước, rồi lần lượt theo thứ tự hiển thị
  mapThumb(heroMap.id, true); for (const el of sc.querySelectorAll('[data-mth]')) mapThumb(el.dataset.mth);
}
function loadChip(Ld, who) { return `<button class="loadc" data-a="loadfor" data-v="${who}"><img alt="" src="${weaponThumb(Ld.w)}"><span><b>${who} · ${esc(L(WEAPON[Ld.w]))}</b><small>${Ld.s.map((s) => skI(SKILL[s], 'ii') + ' ' + esc(L(SKILL[s]))).join(' · ') || T('Không chiêu', 'No skills')}</small></span><em>${gl('edit')}</em></button>`; }
function keyLine(who) { const k = (who === 'solo' && Hub.lang() === 'en' && KEYHELP.soloEn) || KEYHELP[who]; return `<b>${who.toUpperCase()}</b>: ${T('đi', 'move')} ${k.move} · ${T('nhảy', 'jump')} ${k.jump} · ${T('đỡ', 'block')} ${k.block} · ${T('ngồi', 'crouch')} ${k.crouch} · ${T('đánh', 'atk')} ${k.atk} · ${T('đá', 'kick')} ${k.kick} · ${T('đòn nặng', 'heavy')} ${k.hvy} · ${T('lướt', 'dodge')} ${k.dodge} · ${T('chiêu', 'skills')} ${k.skills} · ${T('nộ hồn', 'rage')} ${k.rage}`; }
handlers.map = (v) => { S.opt.map = v; persist(); setup(setupKind, true); };
handlers.diff = (v) => { S.opt.diff = +v; persist(); setup(setupKind, true); };
handlers.rounds = (v) => { S.opt.rounds = +v; persist(); setup(setupKind, true); };
handlers.sqn = (v) => { S.opt.squadN = +v; persist(); setup(setupKind, true); };
handlers.foe = (v) => { if (v === 'rand') { foeCfg = null; setup(setupKind); } else loadout({ foe: true }); };
handlers.loadfor = (v) => loadout({ who: v === 'P2' ? 2 : 1, back: () => setup(setupKind) });
handlers.go = () => API.start(setupKind, { map: S.opt.map, diff: S.opt.diff, rounds: S.opt.rounds, n: S.opt.squadN, foe: setupKind === 'solo' ? foeCfg : null, boss: S.opt.boss });

// ---------- chiến dịch ----------
function campaign() {
  let unlocked = true, html = '';
  CAMPAIGN.forEach((ch, ci) => {
    const nodes = ch.fights.map((e, fi) => { const key = ci + '-' + fi, st = S.camp.stars[key] || 0, open = unlocked; if (!st) unlocked = false;
      const rw = campReward(campIndex(CAMPAIGN, ci, fi), campTotal(CAMPAIGN)), rwTxt = rw ? `<i class="rw ${st ? 'got' : ''}">${st ? '✓' : gl('gift')} ${esc(L(rw.it))}</i>` : '';
      return `<button class="node ${e.boss ? 'boss' : ''} ${open ? '' : 'lock'}" ${open ? 'data-a="cfight" data-v="' + key + '"' : 'disabled'}><span class="nm">${open ? esc(L({ vi: e.name, en: e.en })) : gl('lock')}</span><span class="st">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span><small>${open ? L(WEAPON[e.w]) + (e.s.length ? ' + ' + e.s.map((s) => SKILL[s].icon).join('') : '') : ''}</small>${rwTxt}</button>`; }).join('');
    html += `<section class="chap" data-mth="${ch.map}" style="--a:${MAP[ch.map].sky[0]};--b:${MAP[ch.map].sky[2]}">${mthImg(ch.map)}<h3>${L(ch)}</h3><div class="nodes">${nodes}</div></section>`;
  });
  const Lo = validLoad(S.loadP, true), warn = Lo.w !== S.loadP.w || Lo.s.length !== S.loadP.s.length;
  show(hdr(T('Chiến dịch', 'Campaign')) + `<p class="note">${T('Mỗi trận thắng lần đầu mở khoá 1 món mới (vũ khí, chiêu hoặc giáp) dùng được cả ở Phiêu lưu. Chiến dịch dùng đồ bạn đã có. Thắng càng ít mất máu càng nhiều sao.', 'Each first win unlocks a new item (weapon, skill or armor), usable in Adventure too. The campaign uses gear you own. Lose less health for more stars.')}${warn ? '<br><b class="warn">' + T('Một số đồ trong bộ trang bị chưa sở hữu, sẽ được thay bằng đồ có sẵn.', 'Some loadout items are not owned yet and will be replaced.') + '</b>' : ''}</p>
  <div class="loadrow">${loadChip(Lo, T('Bộ đồ', 'Loadout')).replace('data-a="loadfor"', 'data-a="loadprog"')}</div>${html}`, 'camp');
  for (const ch of CAMPAIGN) mapThumb(ch.map);
}
handlers.loadprog = () => loadout({ prog: true, back: () => campaign() });
handlers.cfight = (v) => { const [ch, fi] = v.split('-').map(Number); API.start('camp', { ch, fi }); };

// ---------- trang bị ----------
const elOk = (it, sel) => sel === 'all' || (sel === 'base' ? !it.el && !it.base : sel === 'var' ? !!it.base && !it.el : it.el === sel);
const gkey = (kind, it) => kind === 'w' ? (it.base || it.id) : it.base || (it.form ? 'f:' + it.form : it.id);
function groupsOf(kind, list) { const m = new Map(); for (const it of list) { const k = gkey(kind, it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return m; }
function groupList(kind, key) { return (kind === 'w' ? WEAPONS : SKILLS).filter((it) => gkey(kind, it) === key); }
function groupName(kind, arr) { const a = arr[0]; return a.form && !a.base ? L({ vi: a.fvi, en: a.fen }) : L(arr.find((x) => !x.el && !x.base) || a); }
function vdots(arr) { const els = arr.filter((x) => x.el), vs = arr.filter((x) => x.base && !x.el); return '<span class="vdots">' + els.map((x) => `<i style="--ec:${(ELEMS.find((e) => e.id === x.el) || {}).c}"></i>`).join('') + (vs.length ? `<i class="vx">${vs.length}</i>` : '') + ' <b>' + arr.length + ' ' + T('bản ▸', 'versions ▸') + '</b></span>'; }
function chipsEl(cur, act, kind) { return '<div class="chips filt el scroll">' + [['all', T('Mọi hệ', 'All elements')], ['base', T('Gốc', 'Base')], ...(kind === 's' ? [['var', T('Cực Hạn / Thần Tốc', 'Max / Swift')]] : []), ...ELEMS.map((e) => [e.id, Hub.lang() === 'en' ? e.se : e.vi, e.c])].map(([k, l, c]) => `<button class="chip ${cur === k ? 'on' : ''}" data-a="${act}" data-v="${k}"${c ? ` style="--ec:${c}"` : ''}>${c ? '<i class="dot"></i>' : ''}${l}</button>`).join('') + '</div>'; }
// ---------- chỉ số, so sánh với đồ đang dùng, tìm kiếm / lọc / sắp xếp ----------
const fold = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
function wNum(w) { if (w.fire) { const F = w.fire; return { dmg: Math.round(F.dmg * F.n * GUN_MUL), rate: Math.round(10 / F.rate) / 10, mag: F.reload ? F.mag : 0 }; } return { dmg: Math.round(w.dmg * 100), reach: w.reach, spd: Math.round(w.spd * 100) }; }
function sNum(sk) { const P = sk.p; return { dmg: P.dmg ? Math.round(P.dmg * (P.n || 1) * (sk.t === 'beam' ? P.dur / 0.085 : sk.t === 'gatling' ? P.dur / P.every : 1)) : 0, cost: sk.cost, cd: sk.cd }; }
const SLBL = { dmg: ['Công', 'Dmg'], reach: ['Tầm', 'Reach'], spd: ['Tốc', 'Spd'], rate: ['Tốc bắn', 'Rate'], mag: ['Đạn', 'Mag'], cost: ['Khí', 'Ki'], cd: ['Hồi', 'CD'], hp: ['Máu', 'HP'], def: ['Giáp', 'Def'], jump: ['Nhảy', 'Jump'], en: ['Hồi khí', 'Ki regen'], cr: ['Chí mạng', 'Crit'], ls: ['Hút máu', 'Lifesteal'], ki: ['Khí đầu', 'Start ki'] };
const sl = (k) => (SLBL[k] ? T(SLBL[k][0], SLBL[k][1]) : k);
let RNG = null;
function ranges() { if (RNG) return RNG; RNG = { m: {}, g: {} }; for (const w of WEAPONS) { const n = wNum(w), R = RNG[w.fire ? 'g' : 'm']; for (const k in n) { const r = R[k] || (R[k] = [1e9, -1e9]); r[0] = Math.min(r[0], n[k]); r[1] = Math.max(r[1], n[k]); } } return RNG; }
// thanh chỉ số vũ khí (so với toàn bộ kho vũ khí cùng loại)
function statBars(w) { const n = wNum(w), R = ranges()[w.fire ? 'g' : 'm'], keys = w.fire ? ['dmg', 'rate', 'mag'] : ['dmg', 'reach', 'spd'];
  return '<div class="sbars">' + keys.filter((k) => !(k === 'mag' && !n.mag)).map((k) => { const r = R[k], u = r[1] > r[0] ? (n[k] - r[0]) / (r[1] - r[0]) : 1; return `<div class="sb"><span>${sl(k)}</span><i><b style="width:${Math.round(12 + 88 * u)}%"></b></i><em>${n[k]}</em></div>`; }).join('') + '</div>'; }
// đồ đang dùng để so sánh: vũ khí đang cầm / chiêu cùng nhóm đang mang / giáp cùng ô
function refOf(kind, it, Ld) { if (!Ld) return null; if (kind === 'w') return WEAPON[Ld.w] || null; if (kind === 's') { const id = (Ld.s || []).find((k) => SKILL[k] && SKILL[k].g === it.g); return id ? SKILL[id] : null; } const g = (Ld.gear || []).find((k) => ARMOR[k] && ARMOR[k].slot === it.slot); return g ? ARMOR[g] : null; }
function cmpHTML(kind, it, ref) {
  if (!ref) return ''; if (ref.id === it.id) return '<span class="cmpr eq">' + T('Đang dùng', 'Equipped') + '</span>';
  let a, b, keys, low = {};
  if (kind === 'w') { if (!!it.fire !== !!ref.fire) return ''; a = wNum(it); b = wNum(ref); keys = it.fire ? ['dmg', 'rate', 'mag'] : ['dmg', 'reach', 'spd']; }
  else if (kind === 's') { a = sNum(it); b = sNum(ref); keys = ['dmg', 'cost', 'cd']; low = { cost: 1, cd: 1 }; }
  else { a = it.st; b = ref.st; keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]; }
  const out = keys.map((k) => { const d = Math.round(((a[k] || 0) - (b[k] || 0)) * 10) / 10; if (!d) return ''; const good = low[k] ? d < 0 : d > 0; return `<i class="${good ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${sl(k)} ${d > 0 ? '+' : ''}${d}${kind === 'a' ? stU(k) : ''}</i>`; }).join('');
  return '<span class="cmpr">' + (out || '<i class="eq">' + T('Ngang bằng', 'Same stats') + '</i>') + '</span>'; }
// (đợt 29) thanh chỉ số nhỏ trên thẻ: vạch đầy = món này, vạch mảnh = món đang dùng, số chênh lệch xanh/đỏ → so sánh trong nháy mắt
let SRNG = null;
function sRanges() { if (SRNG) return SRNG; SRNG = {}; for (const k of SKILLS) { const n = sNum(k); for (const q in n) { const r = SRNG[q] || (SRNG[q] = [1e9, -1e9]); r[0] = Math.min(r[0], n[q]); r[1] = Math.max(r[1], n[q]); } } return SRNG; }
function miniBars(kind, it, ref) {
  let n, R, keys, low = {}, b = null;
  if (kind === 'w') { n = wNum(it); R = ranges()[it.fire ? 'g' : 'm']; keys = it.fire ? ['dmg', 'rate', 'mag'] : ['dmg', 'reach', 'spd']; if (ref && ref.id !== it.id && !!ref.fire === !!it.fire) b = wNum(ref); }
  else if (kind === 's') { n = sNum(it); R = sRanges(); keys = n.dmg ? ['dmg', 'cost', 'cd'] : ['cost', 'cd']; low = { cost: 1, cd: 1 }; if (ref && ref.id !== it.id) b = sNum(ref); }
  else return '';
  const u = (k, v) => { const r = R[k]; if (!r) return 50; const f = r[1] > r[0] ? (v - r[0]) / (r[1] - r[0]) : 1; return Math.round(8 + 92 * Math.max(0, Math.min(1, f))); };
  return '<span class="mb">' + keys.filter((k) => !(k === 'mag' && !n.mag)).map((k) => { const v = n[k], d = b ? Math.round((v - (b[k] || 0)) * 10) / 10 : 0, good = low[k] ? d < 0 : d > 0;
    return `<i class="${low[k] ? 'lw' : ''}"><span>${sl(k)}</span><s><b style="width:${u(k, v)}%"></b>${b ? `<u style="left:${u(k, b[k] || 0)}%"></u>` : ''}</s><em>${v}${k === 'cd' ? 's' : ''}${d ? `<sup class="${good ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}</sup>` : ''}</em></i>`; }).join('') + '</span>'; }
// mô tả trên thẻ (không lặp lại chỉ số đã có ở thanh)
function cardDesc(kind, it) { if (kind === 'a') { const X = it.set && ASET[it.set]; return '<span class="ast">' + Object.entries(it.st).filter(([, v]) => v).map(([k, v]) => `<i class="${v > 0 ? 'up' : 'dn'}">${sl(k)} ${v > 0 ? '+' : ''}${v}${stU(k)}</i>`).join('') + '</span>' + (X ? `<small class="asetn${X.myth ? ' myth' : ''}" style="--sc:${X.c2}">${T('Bộ ', 'Set: ')}${esc(L(X))}</small>` : ''); }
  const d = it.d ? esc(L({ vi: it.d, en: it.de })) : ''; const ins = it.insp ? '<small class="insp">' + T('Ý tưởng từ: ', 'Inspired by: ') + esc(it.insp) + '</small>' : ''; if (kind === 's') return (d ? '<small class="dsc">' + d + '</small>' : '') + ins;
  const F = it.fire; return '<small class="dsc">' + (F ? (F.reload ? '' : T('Không cần nạp đạn. ', 'No reload. ')) : '') + d + '</small>' + ins; }
// khung thẻ dùng chung (Trang bị, Phụ lục, chọn bản): ảnh + độ hiếm + tên ở hàng đầu, mô tả và thanh chỉ số rộng hết thẻ bên dưới
function cardBody(kind, it, o) { o = o || {};
  return `<span class="cv">${icon(kind, it)}</span><span class="ch"><span class="cm">${o.noRar ? '' : rarTag(it)}${o.tag || ''}</span><b>${esc(o.name || L(it))}</b>${o.sub || ''}</span><span class="cd">${o.desc != null ? o.desc : cardDesc(kind, it)}${kind === 'a' ? '' : miniBars(kind, it, o.ref)}${o.cmp || ''}${o.extra || ''}</span>`; }
// (đợt 29) danh sách dài vẽ từng trang 36 thẻ; tới gần cuối tự nạp thêm (IntersectionObserver) → mở màn nhanh, cuộn mượt
const PG = 36;
const FS = { lo: { q: '', sort: 'def', el: 'all', own: 0, n: PG }, cat: { q: '', sort: 'def', el: 'all', own: 0, n: PG } };
const SORTS = { w: [['def', 'Mặc định', 'Default'], ['dmg', 'Sát thương cao', 'Highest damage'], ['reach', 'Tầm xa nhất', 'Longest reach'], ['spd', 'Nhanh nhất', 'Fastest'], ['rar', 'Hiếm nhất', 'Rarest'], ['name', 'Tên A→Z', 'Name A→Z']],
  s: [['def', 'Mặc định', 'Default'], ['dmg', 'Sát thương cao', 'Highest damage'], ['cost', 'Ít khí nhất', 'Lowest ki'], ['cd', 'Hồi nhanh nhất', 'Shortest cooldown'], ['rar', 'Hiếm nhất', 'Rarest'], ['name', 'Tên A→Z', 'Name A→Z']] };
const fzC = new WeakMap();
const fz = (it) => { let v = fzC.get(it); if (v == null) { const e = it.el && ELEMS.find((x) => x.id === it.el); v = fold([it.vi, it.en, it.insp, it.fvi, it.fen, e && e.vi, e && e.en, e && e.wv].join(' ')); fzC.set(it, v); } return v; };
function sortVal(kind, k, it) { if (k === 'rar') return (it.r || 0) * 1e5 + (it.price || 0); if (kind === 'w') { const n = wNum(it); return k === 'spd' ? (n.spd || n.rate * 30) : k === 'reach' ? (n.reach || 0) : n.dmg; } const n = sNum(it); return k === 'cost' ? -n.cost : k === 'cd' ? -n.cd : n.dmg; }
function filtered(kind, list, F) { let out = list.filter((it) => elOk(it, F.el) && (!F.own || owns(kind, it.id))); const q = fold(F.q.trim());
  if (q) { const qs = q.split(/\s+/); out = out.filter((it) => { const h = fz(it); return qs.every((w) => h.includes(w)); }); }
  if (F.sort === 'name') out = out.slice().sort((a, b) => L(a).localeCompare(L(b), Hub.lang() === 'en' ? 'en' : 'vi')); else if (F.sort !== 'def') out = out.slice().sort((a, b) => sortVal(kind, F.sort, b) - sortVal(kind, F.sort, a));
  return { flat: !!q || F.sort !== 'def', list: out }; }
function toolbar(ctx, kind) { const F = FS[ctx], nm = kind === 'w' ? T('vũ khí', 'weapons') : T('chiêu', 'skills');
  return `<div class="tools"><label class="srch"><span aria-hidden="true">⌕</span><input type="search" data-f="q" value="${esc(F.q)}" placeholder="${T('Tìm ', 'Search ') + nm}…" aria-label="${T('Tìm ', 'Search ') + nm}" autocomplete="off" enterkeyhint="search"></label>
  <label class="sel"><select data-f="sort" aria-label="${T('Sắp xếp', 'Sort')}">${SORTS[kind].map(([k, vi, en]) => `<option value="${k}" ${F.sort === k ? 'selected' : ''}>${T(vi, en)}</option>`).join('')}</select></label>
  <button class="chip tog ${F.own ? 'on' : ''}" data-a="fown" data-v="${ctx}" aria-pressed="${!!F.own}">✓ ${T('Đã có', 'Owned')}</button></div>` + chipsEl(F.el, ctx === 'lo' ? 'lel' : 'cel', kind); }
function moreBtn(ctx, n) { return n > 0 ? `<button class="btn more" data-a="fmore" data-v="${ctx}">${T('Xem thêm', 'Show more')} (${n})</button>` : ''; }
const emptyRes = () => '<p class="note empty">' + T('Không tìm thấy món nào. Thử bỏ bớt bộ lọc.', 'Nothing found. Try removing some filters.') + '</p>';
// gõ tìm / đổi cách sắp xếp: chỉ vẽ lại lưới, giữ nguyên ô nhập
function bindTools(scr, ctx, regrid) { let tm = 0; const q = scr.querySelector('.tools input[data-f="q"]'), so = scr.querySelector('.tools select[data-f="sort"]');
  if (q) q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { FS[ctx].q = q.value; FS[ctx].n = PG; regrid(); }, 140); });
  if (so) so.addEventListener('change', () => { FS[ctx].sort = so.value; FS[ctx].n = PG; regrid(); }); }
// lọc / chọn nhóm: chỉ đổi chip đang bật + vẽ lại lưới (không dựng lại cả màn → bấm chip phản hồi tức thì)
function chipOn(a) { const box = a && a.closest('.chips'); if (!box) return false; for (const c of box.querySelectorAll('.chip')) { const on = c === a; c.classList.toggle('on', on); if (c.hasAttribute('aria-pressed')) c.setAttribute('aria-pressed', on); } return true; }
function regrid(ctx, a) { const g = root.querySelector('#fgrid'); if (!g || (a && !a.isConnected)) return ctx === 'lo' ? renderLoad(true) : catalog(null, root.scrollTop); setGrid(g, ctx === 'lo' ? loGrid() : catGrid()); }
handlers.lel = (v, a) => { FS.lo.el = v; FS.lo.n = PG; chipOn(a); regrid('lo', a); };
handlers.cel = (v, a) => { FS.cat.el = v; FS.cat.n = PG; chipOn(a); regrid('cat', a); };
handlers.fown = (v, a) => { FS[v].own = FS[v].own ? 0 : 1; FS[v].n = PG; if (a) { a.classList.toggle('on', !!FS[v].own); a.setAttribute('aria-pressed', !!FS[v].own); } regrid(v, a); };
handlers.fmore = (v) => { const g = root.querySelector('#fgrid'); if (!g) return; const a = v === 'lo' ? loItems() : catItems(), n0 = FS[v].n; FS[v].n += PG * 2; const mb = g.querySelector(':scope > .more'); if (mb) mb.remove();
  g.insertAdjacentHTML('beforeend', deEmoji(a.slice(n0, FS[v].n).map((f) => f()).join('') + moreBtn(v, a.length - FS[v].n))); watchMore(g); };
// nút "Xem thêm" lọt vào gần khung nhìn → tự bấm (vẫn giữ nút để bấm tay / dùng tay cầm)
const moreIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { moreIO.unobserve(e.target); if (e.target.isConnected) handlers.fmore(e.target.dataset.v); } }, { rootMargin: '0px 0px 900px 0px' }) : null;
function setGrid(g, html) { g.innerHTML = deEmoji(html); watchMore(g); }
function watchMore(g) { const b = g && g.querySelector(':scope > .more'); if (b && moreIO) moreIO.observe(b); }
function pageOut(ctx, a) { if (!a.length) return emptyRes(); const F = FS[ctx]; return a.slice(0, F.n).map((f) => f()).join('') + moreBtn(ctx, a.length - F.n); }
let loSlot = 'all';
let LO = null, loTab = 'w', loGroup = 'all', loWho = 1, loFoe = false, loBack = null, loProg = false;
function loadout(o) {
  loWho = o.who || 1; loFoe = !!o.foe; loProg = !!o.prog && !loFoe; loBack = o.back || null; LO = loFoe ? JSON.parse(JSON.stringify(foeCfg || { w: 'katana', s: ['fire', 'blink'], gear: [], col: '#5ad8ff', look: { skin: '#e8b98f', hair: 'short', hairC: '#3a2a20' } })) : (loWho === 2 ? S.load2 : loProg ? S.loadP : S.load);
  LO.look = LO.look || { skin: '#f3d2b5', hair: 'topknot', hairC: '#1e1a2a' }; LO.gear = LO.gear || [];
  renderLoad();
}
const GI = { head: 'helm', body: 'gi', hands: 'glove', feet: 'boot', back: 'cape', charm: 'beads' };
// (w30) bộ giáp: mặc nhiều món cùng bộ (ô khác nhau) → thưởng ở 2 / 3 / 5 món, đủ 5 món mở nội tại (data.js ASETS / asetBonus)
function asetLine() { const B = asetBonus(LO.gear); if (!B.on.length) return '';
  return '<div class="pvset">' + B.on.map((o) => { const X = ASET[o.id], P = X.pas && PASSIVES[X.pas], full = o.n >= 5; return `<span class="pvs${X.myth ? ' myth' : ''}" style="--sc:${X.c2}"><b>${esc(L(X))}</b> ${o.n}/${Math.min(5, X.p.length)}${full && P ? ` · <i style="color:${P.c}">${esc(L(P))}</i>` : ''}</span>`; }).join('') + '</div>'; }
function asetPanel() { const C = asetCounts(LO.gear), worn = ASETS.filter((X) => C[X.id]), rest = ASETS.filter((X) => !C[X.id]);
  const row = (X) => { const n = C[X.id] || 0, P = X.pas && PASSIVES[X.pas], pcs = X.p.map((id) => ARMOR[id]).filter(Boolean);
    const tiers = X.b.map(([k, b]) => `<li class="${n >= k ? 'on' : ''}"><em>${k} ${T('món', 'pcs')}</em>${statTxt(b)}</li>`).join('') + (P ? `<li class="pas ${n >= 5 ? 'on' : ''}"><em>5 ${T('món', 'pcs')}</em><b style="color:${P.c}">${esc(L(P))}</b> – ${esc(Hub.lang() === 'en' ? P.de : P.d)}</li>` : '');
    const dots = pcs.map((a) => `<i class="${LO.gear.includes(a.id) ? 'on' : ''}" title="${esc(L(a))}">${svgIcon(GI[a.slot] || 'shield')}</i>`).join('');
    return `<details class="aset${n ? ' worn' : ''}${X.myth ? ' myth' : ''}" style="--sc:${X.c2};--sc1:${X.c}"${n ? ' open' : ''}><summary><b>${esc(L(X))}</b>${X.myth ? '<small class="mythk">' + T('Thần thoại', 'Mythic') + '</small>' : ''}<span class="asd">${dots}</span><span class="asn">${n}/${pcs.length}</span></summary><ul>${tiers}</ul></details>`; };
  return `<section class="asets"><h3>${T('Bộ giáp', 'Armor sets')}</h3>${worn.map(row).join('')}${rest.length ? `<details class="asmore"><summary>${T('Mọi bộ giáp', 'All armor sets')} (${rest.length})</summary>${rest.map(row).join('')}</details>` : ''}</section>`; }
// bảng nhân vật: hình động + vũ khí, chỉ số, 4 ô chiêu, 4 ô giáp
function heroPanel() {
  const w = WEAPON[LO.w], R = rar(w), nm = loFoe ? T('Máy', 'CPU') : loWho === 2 ? 'P2' : (S.name || T('Bạn', 'You'));
  const sks = [0, 1, 2, 3].map((i) => { const id = LO.s[i], k = id && SKILL[id]; return k ? `<span class="mini" style="--c:${k.c}" title="${esc(L(k))}" role="img" aria-label="${esc(L(k))}">${skI(k)}</span>` : '<span class="mini empty" aria-hidden="true"></span>'; }).join('');
  const gear = SLOTS.map(([sl, vi, en]) => { const g = LO.gear.find((k) => ARMOR[k] && ARMOR[k].slot === sl); return g ? `<span class="mini gear" style="--c:${ARMOR[g].look.c}" title="${esc(L(ARMOR[g]))}" role="img" aria-label="${esc(L(ARMOR[g]))}">${svgIcon(GI[sl])}</span>` : `<span class="mini empty" title="${T(vi, en)}" aria-hidden="true">${svgIcon(GI[sl])}</span>`; }).join('');
  const gs = gearStats(LO.gear), gt = statTxt(Object.fromEntries(Object.entries(gs).filter(([, v]) => v)));
  return `<div class="pv"><div class="pvc"><canvas id="pv" role="img" aria-label="${T('Xem trước nhân vật', 'Character preview')}"></canvas><span class="pvst" id="pvst">${T('Thế thủ', 'Guard')}</span></div>
  <div class="pvinfo"><div class="pvn"><small>${loFoe ? T('Đối thủ', 'Opponent') : T('Võ sĩ', 'Fighter')}</small><b>${esc(nm)}</b></div>
  <div class="pvw"><img alt="" src="${weaponThumb(LO.w)}"><span><i class="rt r-${R[0]}">${T(R[1], R[2])}</i><b>${esc(L(w))}</b></span></div>${statBars(w)}
  <div class="pvrow"><span class="pvl">${T('Chiêu', 'Skills')}</span>${sks}</div>${loFoe ? '' : `<div class="pvrow"><span class="pvl">${T('Giáp', 'Armor')}</span>${gear}</div><small class="pvgs">${gt || T('Chưa mặc giáp', 'No armor')}</small>${asetLine()}`}</div>
  ${loFoe ? '<button class="btn primary" data-a="foedone">' + T('Xong', 'Done') + '</button>' : ''}</div>`; }
function loItems() { const kind = loTab, F = FS.lo, base = (kind === 'w' ? WEAPONS : SKILLS).filter((it) => loGroup === 'all' || it.g === loGroup), R = filtered(kind, base, F);
  if (!R.flat) return gcards(kind, R.list);
  return R.list.map((it) => () => card(kind, it, kind === 'w' ? LO.w === it.id : LO.s.includes(it.id))); }
function loGrid() { return pageOut('lo', loItems()); }
const slotsHTML = () => `<div class="slots">${[0, 1, 2, 3].map((i) => { const id = LO.s[i]; return id ? `<button class="slot on" data-a="unsk" data-v="${id}" style="--c:${SKILL[id].c}"><span>${skI(SKILL[id])}</span><small>${esc(L(SKILL[id]))}</small><i>✕</i></button>` : '<div class="slot empty">' + (i + 1) + '</div>'; }).join('')}</div>`;
// vị trí cuộn của mọi khung cuộn trong màn (gốc + các cột cuộn riêng trên điện thoại) → dựng lại màn không nhảy về đầu
function scrollState() { const a = [[null, root.scrollTop]]; const s = root.firstChild; if (s) for (const el of s.querySelectorAll('.lo > .pv, .lom, .s-main, .s-side')) a.push([[...el.classList].join('.'), el.scrollTop]); return a; }
function scrollRestore(a) { for (const [k, y] of a) { if (!k) { root.scrollTop = y; continue; } const el = root.querySelector('.' + k); if (el) el.scrollTop = y; } }
function renderLoad(keepY) {
  const tabs = [['w', T('Vũ khí', 'Weapon')], ['s', T('Chiêu (4)', 'Skills (4)')], ['a', T('Giáp', 'Armor')], ['l', T('Ngoại hình', 'Look')]].filter((t) => !(loFoe && (t[0] === 'a')));
  let body = '';
  if (loTab === 'w') { body = chipsGroups(WGROUP) + toolbar('lo', 'w') + '<div class="grid" id="fgrid">' + loGrid() + '</div>'; }
  else if (loTab === 's') { body = slotsHTML() + chipsGroups(SGROUP) + toolbar('lo', 's') + '<div class="grid" id="fgrid">' + loGrid() + '</div>'; }
  else if (loTab === 'a') { const gs = gearStats(LO.gear); body = `<p class="note">${loProg ? T('Chiến dịch & Phiêu lưu: chỉ mặc được giáp đã có. Mỗi ô một món.', 'Campaign & Adventure: owned armor only. One per slot.') : T('Chế độ tự do: mặc thử mọi món giáp. Mỗi ô một món.', 'Free modes: try any armor. One per slot.')}<br><b>${statTxt(Object.fromEntries(Object.entries(gs).filter(([, v]) => v))) || T('Chưa mặc giáp', 'No armor')}</b></p>` + asetPanel() + '<div class="chips filt scroll">' + [['all', T('Tất cả', 'All')], ...SLOTS.map(([sl, vi, en]) => [sl, T(vi, en)])].map(([k, l]) => `<button class="chip ${loSlot === k ? 'on' : ''}" data-a="lslot" data-v="${k}" aria-pressed="${loSlot === k}">${l}</button>`).join('') + '</div>'
    + SLOTS.filter(([sl]) => loSlot === 'all' || loSlot === sl).map(([sl, vi, en]) => '<h3>' + (Hub.lang() === 'en' ? en : vi) + '</h3><div class="grid">' + ARMORS.filter((a) => a.slot === sl).map((a) => card('a', a, LO.gear.includes(a.id))).join('') + '</div>').join(''); }
  else body = '<div class="lookw"><div class="lookf"><div class="lkface"><canvas id="pvface" role="img" aria-label="' + T('Cận cảnh khuôn mặt', 'Face close-up') + '"></canvas></div><p class="lksum" id="lksum">' + lookSum() + '</p></div><div id="lookp">' + lookBody() + '</div></div>';
  const title = loFoe ? T('Đồ cho máy', 'CPU gear') : loProg ? T('Trang bị · Chiến dịch & Phiêu lưu', 'Loadout · Campaign & Adventure') : T('Trang bị · Chế độ tự do', 'Loadout · Free modes') + (loWho === 2 ? ' · P2' : S.opt && setupKind === 'duo' ? ' · P1' : '');
  const ys = keepY ? scrollState() : null, s = show(hdr(title, 'lback') + `<div class="lo">${heroPanel()}
  <div class="lom"><nav class="tabs">${tabs.map(([k, l]) => `<button class="${loTab === k ? 'on' : ''}" data-a="ltab" data-v="${k}" aria-pressed="${loTab === k}">${l}</button>`).join('')}</nav>${body}</div></div>`, 'load' + (keepY ? ' noan' : ''));
  if (ys) scrollRestore(ys);
  loPV = startPreview(s.querySelector('#pv')); hoverTry(s); loFace = s.querySelector('#pvface') ? facePreview(s.querySelector('#pvface')) : null; bindTools(s, 'lo', () => { const g = s.querySelector('#fgrid'); if (g) setGrid(g, loGrid()); }); watchMore(s.querySelector('#fgrid'));
}
function chipsGroups(G) { return '<div class="chips filt scroll"><button class="chip ' + (loGroup === 'all' ? 'on' : '') + '" data-a="lgrp" data-v="all">' + T('Tất cả', 'All') + '</button>' + G.map(([k, vi, en]) => `<button class="chip ${loGroup === k ? 'on' : ''}" data-a="lgrp" data-v="${k}">${Hub.lang() === 'en' ? en : vi}</button>`).join('') + '</div>'; }
// danh sách gom nhóm: mỗi loại 1 thẻ, bấm vào mới hiện các bản hệ / Cực Hạn / Thần Tốc
function gcards(kind, list) { const h = []; for (const [k, arr] of groupsOf(kind, list)) { h.push(() => { const sel = kind === 'w' ? arr.find((x) => x.id === LO.w) : arr.find((x) => LO.s.includes(x.id));
    if (arr.length === 1) return card(kind, arr[0], kind === 'w' ? LO.w === arr[0].id : LO.s.includes(arr[0].id));
    const rep = sel || arr.find((x) => !x.el && !x.base) || arr[0]; return card(kind, rep, !!sel, { a: 'vgrp', v: kind + '|' + k, name: sel ? L(sel) : groupName(kind, arr), extra: vdots(arr) }); }); }
  return h; }
let vgKey = null;
function variants() { const [kind, key] = vgKey.split('|'), arr = groupList(kind, key);
  show(hdr(groupName(kind, arr) + ' · ' + T('chọn bản', 'pick a version'), 'vback') + '<p class="note">' + T('Mỗi hệ có hiệu ứng riêng khi đánh trúng. Bấm để chọn.', 'Each element adds its own on-hit effect. Tap to choose.') + '</p><div class="grid">' + arr.map((it) => card(kind, it, kind === 'w' ? LO.w === it.id : LO.s.includes(it.id))).join('') + '</div>', 'load'); }
handlers.vgrp = (v) => { vgKey = v; variants(); };
handlers.vback = () => renderLoad();
function card(kind, it, on, grp) {
  const own = owns(kind, it.id), lvl = kind === 's' && own ? skLv(it.id) : kind === 'w' && own ? wLv(it.id) : 0;
  // chế độ tự do: mở hết, không hiện giá; Chiến dịch/Phiêu lưu: chỉ đồ đã sở hữu
  const lock = loProg && !own;
  const tag = (on ? '<em class="eqd">' + T('Đang dùng', 'Equipped') + '</em>' : '') + (own ? (lvl ? '<em class="lv">' + (kind === 's' ? 'Lv ' + lvl : '+' + lvl) + '</em>' : loProg ? '<em class="own">✓ ' + T('Đã có', 'Owned') + '</em>' : '') : loProg ? '<em class="buy">' + coin() + it.price + ' · ' + esc(regionName(it.r)) + '</em>' : '');
  const cs = kind === 'w' && mPts(it.id) ? wCos(it.id) : null, mst = kind === 'w' && mPts(it.id) ? '<span class="mstl">' + (cs ? '<i class="trl" style="--c1:' + cs.c1 + ';--c2:' + cs.c2 + '" title="' + T('Vệt chém thông thạo', 'Mastery trail') + '"></i>' : '') + '<span class="mst" title="' + T('Thông thạo', 'Mastery') + '">' + mStarTxt(it.id) + '</span></span>' : '';
  const ref = refOf(kind, it, LO), cmp = kind === 'a' ? cmpHTML(kind, it, ref) : '';
  if (grp) return `<button class="card grp ${on ? 'on' : ''}${cardAttr(kind, it)}" data-a="${grp.a}" data-v="${grp.v}"${kind === 'w' ? ' data-pw="' + it.id + '"' : ''} aria-pressed="${!!on}">${cardBody(kind, it, { name: grp.name, tag: on ? '<em class="eqd">' + T('Đang dùng', 'Equipped') + '</em>' : '', ref, extra: mst + grp.extra })}</button>`;
  return `<button class="card ${on ? 'on' : ''} ${lock ? 'lock' : ''}${cardAttr(kind, it)}" data-a="pick${kind}" data-v="${it.id}"${kind === 'w' ? ' data-pw="' + it.id + '"' : ''} aria-pressed="${!!on}" ${lock ? 'aria-disabled="true"' : ''}>${cardBody(kind, it, { tag, ref, cmp, extra: mst })}</button>`;
}
handlers.ltab = (v) => { loTab = v; loGroup = 'all'; FS.lo.el = 'all'; FS.lo.q = ''; FS.lo.sort = 'def'; FS.lo.n = PG; renderLoad(); };
handlers.lslot = (v) => { loSlot = v; renderLoad(true); };
handlers.lgrp = (v, a) => { loGroup = v; FS.lo.n = PG; chipOn(a); regrid('lo', a); };
// chọn món: chỉ vẽ lại bảng nhân vật + các thẻ đang hiện (giữ thanh tìm/lọc, vị trí cuộn, không dựng lại cả màn)
function refreshLoad() { const s = root.firstChild, pv = s && s.querySelector('.lo > .pv'), g = s && s.querySelector('#fgrid');
  if (!pv || !g || !(loTab === 'w' || loTab === 's')) return renderLoad(true);
  const ys = scrollState(), tmp = document.createElement('div'); tmp.innerHTML = deEmoji(heroPanel()); const np = tmp.firstElementChild;
  const oc = pv.querySelector('#pv'), nc = np.querySelector('#pv'); if (oc && nc) nc.replaceWith(oc); // giữ nguyên khung vẽ (không chớp)
  pv.replaceWith(np); if (loPV) PV.delete(loPV); loPV = startPreview(np.querySelector('#pv'));
  if (loTab === 's') { const sl = s.querySelector('.lom > .slots'); if (sl) sl.outerHTML = deEmoji(slotsHTML()); }
  setGrid(g, loGrid()); scrollRestore(ys); }
handlers.pickw = (v) => { if (loProg && !owns('w', v)) return needBuy(WEAPON[v]); LO.w = v; save(); refreshLoad(); };
handlers.picks = (v) => { if (loProg && !owns('s', v) && !LO.s.includes(v)) return needBuy(SKILL[v]); const i = LO.s.indexOf(v); if (i >= 0) LO.s.splice(i, 1); else { if (LO.s.length >= 4) LO.s.shift(); LO.s.push(v); } save(); refreshLoad(); };
handlers.unsk = (v) => { LO.s = LO.s.filter((s) => s !== v); save(); refreshLoad(); };
function needBuy(it) { Hub.toast(T('Chưa có: mua ở ', 'Not owned: buy in ') + regionName(it.r) + T(' (Phiêu lưu) hoặc thắng trận Chiến dịch có 🎁', ' (Adventure) or win a Campaign fight with 🎁')); sfx('err'); }
handlers.picka = (v) => { if (loProg && !owns('a', v)) return needBuy(ARMOR[v]); const sl = ARMOR[v].slot; if (LO.gear.includes(v)) LO.gear = LO.gear.filter((g) => g !== v); else LO.gear = LO.gear.filter((g) => ARMOR[g].slot !== sl).concat(v); save(); renderLoad(true); };
// ---------- ngoại hình: mỗi lựa chọn đổi ngay trên hình xem trước (không dựng lại màn, hoạt ảnh không bị ngắt) ----------
let loPV = null, loFace = null;
const NM = (tbl, k) => { const n = tbl[k == null ? 'none' : k]; return n ? T(n[0], n[1]) : String(k); };
const lkChip = (act, v, on, label) => `<button class="chip ${on ? 'on' : ''}" data-a="${act}" data-v="${v == null ? 'none' : v}" aria-pressed="${!!on}">${esc(label)}</button>`;
const lkSw = (act, c, on, label) => `<button class="sw ${on ? 'on' : ''}" style="--c:${c}" data-a="${act}" data-v="${c}" aria-pressed="${!!on}" aria-label="${esc(label || c)}"></button>`;
function lookBody() { const lk = LO.look, fit = lk.fit && LOOKS.OUTFITS.find((o) => o.id === lk.fit);
  const fits = '<button class="fit ' + (!fit ? 'on' : '') + '" data-a="lfit" data-v="none" aria-pressed="' + !fit + '"><span class="fsw"><i style="--c:' + LO.col + '"></i><i style="--c:#2a2638"></i><i style="--c:#9e1f2a"></i><i style="--c:#1c1a20"></i></span><b>' + T('Theo màu áo', 'Custom colour') + '</b></button>' +
    LOOKS.OUTFITS.map((o) => '<button class="fit ' + (fit === o ? 'on' : '') + '" data-a="lfit" data-v="' + o.id + '" aria-pressed="' + (fit === o) + '"><span class="fsw"><i style="--c:' + o.outfitC + '"></i><i style="--c:' + o.pantsC + '"></i><i style="--c:' + o.scarf + '"></i><i style="--c:' + o.belt + '"></i></span><b>' + esc(L(o)) + '</b></button>').join('');
  const mk = lk.mark == null ? null : lk.mark, bd = lk.beard == null ? null : lk.beard;
  return `<h3>${T('Bộ trang phục', 'Outfit set')}</h3><div class="fits">${fits}</div>
    <h3>${fit ? T('Màu nhấn · hào quang', 'Accent · aura colour') : T('Màu áo', 'Outfit colour')}</h3><div class="chips">${COLORS.map((c) => lkSw('col', c, LO.col === c)).join('')}</div>
    <h3>${T('Kiểu tóc', 'Hair')}</h3><div class="chips lkc">${LOOKS.HAIRS_ALL.map((h) => lkChip('hair', h, (lk.hair || 'topknot') === h, NM(LOOKS.HAIR_NAMES, h))).join('')}</div>
    <h3>${T('Màu tóc', 'Hair colour')}</h3><div class="chips">${LOOKS.HAIRC.map((c) => lkSw('hairc', c, lk.hairC === c)).join('')}</div>
    <h3>${T('Râu', 'Beard')}</h3><div class="chips lkc">${LOOKS.BEARDS.map((b) => lkChip('beard', b, bd === b, NM(LOOKS.BEARD_NAMES, b))).join('')}</div>
    <h3>${T('Dấu trên mặt', 'Face mark')}</h3><div class="chips lkc">${LOOKS.MARKS.map((m) => lkChip('mark', m, mk === m, NM(LOOKS.MARK_NAMES, m))).join('')}</div>
    <h3>${T('Màu mắt', 'Eyes')}</h3><div class="chips">${LOOKS.EYES.map((c) => lkSw('eye', c, (lk.eye || LOOKS.EYES[0]) === c)).join('')}</div>
    <h3>${T('Màu da', 'Skin')}</h3><div class="chips">${LOOKS.SKINS.map((c) => lkSw('skin', c, lk.skin === c)).join('')}</div>`; }
function lookSum() { const lk = LO.look, fit = lk.fit && LOOKS.OUTFITS.find((o) => o.id === lk.fit), b = lk.beard == null ? null : lk.beard, m = lk.mark == null ? null : lk.mark;
  return '<b>' + esc(fit ? L(fit) : T('Theo màu áo', 'Custom colour')) + '</b><span>' + esc(NM(LOOKS.HAIR_NAMES, lk.hair || 'topkky')) + (b ? ' · ' + esc(NM(LOOKS.BEARD_NAMES, b)) : '') + (m ? ' · ' + esc(NM(LOOKS.MARK_NAMES, m)) : '') + '</span>'; }
function lookSet(fn) { fn(LO.look); save(); const sp = pvSpec(LO);
  for (const P of [loPV, loFace]) if (P && P.f) { P.f.look = sp.look; P.f.col = LO.col; if (RM) P.step(0.016); }
  const el = root.querySelector('#lookp'), sm = root.querySelector('#lksum'); if (sm) sm.innerHTML = lookSum(); if (el) el.innerHTML = lookBody(); else renderLoad(true); }
const nv = (v) => (v === 'none' ? null : v);
handlers.hair = (v) => lookSet((k) => { k.hair = v; });
handlers.hairc = (v) => lookSet((k) => { k.hairC = v; });
handlers.skin = (v) => lookSet((k) => { k.skin = v; });
handlers.eye = (v) => lookSet((k) => { k.eye = v; });
handlers.beard = (v) => lookSet((k) => { k.beard = nv(v); });
handlers.mark = (v) => lookSet((k) => { k.mark = nv(v); });
// bộ trang phục: áo / quần / khăn / đai; "Theo màu áo" bỏ bộ → áo lấy màu chủ đạo
handlers.lfit = (v) => lookSet((k) => { const o = LOOKS.OUTFITS.find((x) => x.id === v); if (!o) { for (const q of ['fit', 'outfitC', 'pantsC', 'scarf', 'belt']) delete k[q]; return; } k.fit = o.id; k.outfitC = o.outfitC; k.pantsC = o.pantsC; k.scarf = o.scarf; k.belt = o.belt; });
handlers.col = (v) => { LO.col = v; if (loTab === 'l') lookSet(() => {}); else { save(); renderLoad(true); } };
handlers.foedone = () => { foeCfg = LO; setup('solo'); };
handlers.lback = () => { if (loFoe) { foeCfg = LO; setup('solo'); } else if (loBack) loBack(); else if (API.current() && API.current().kind === 'adv') { UI.hide(); API.current().adv.resumeFromMenu(); } else home(); };
function save() { if (!loFoe) persist(); }
// ---------- xem trước nhân vật động: thế thủ → liên hoàn → đòn nặng → đỡ → chiêu, lặp lại ----------
const PV = new Set(); let pvRAF = 0, pvLast = 0;
const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
// (đợt 29) hình xem trước khuất khỏi khung nhìn → ngừng vẽ; đang cuộn → vẽ nửa nhịp (nhường khung hình cho cuộn mượt)
const pvIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) e.target._off = !e.isIntersecting; }) : null;
let pvAcc = 0;
function pvLoop(now) { const dt = Math.min(0.05, Math.max(0.001, (now - pvLast) / 1000)); pvLast = now; pvAcc += dt;
  // (w30) đang cuộn: đứng hình hẳn (trước: vẽ nửa nhịp – vẫn ~40% thời gian khung trên máy yếu); thả tay 160 ms là chạy tiếp
  const skip = menuScrolling; if (!skip) { const d = Math.min(0.08, pvAcc); pvAcc = 0;
    for (const p of PV) { if (!p.c.isConnected) { PV.delete(p); if (pvIO) pvIO.unobserve(p.c); if (p.ro) p.ro.disconnect(); continue; } if (!p.c._io && pvIO) { p.c._io = 1; pvIO.observe(p.c); } if (!document.hidden && !p.c._off) p.step(d); } }
  pvRAF = PV.size ? requestAnimationFrame(pvLoop) : 0; }
function stopPreview() { for (const p of PV) if (p.ro) p.ro.disconnect(); PV.clear(); cancelAnimationFrame(pvRAF); pvRAF = 0; }
// thời gian đòn giống hệt logic.startMove (vũ khí nặng ra đòn chậm, nhẹ nối đòn nhanh)
function mvOf(f, id, chained) { const base = MOVES[id] || MOVES.jab, wt = f.w.wt || 0, fol = chained && wt < 0.25 ? 1 - (0.25 - wt) * 0.4 : 1, k = fol / (f.w.spd || 1), a1 = base.a[1] * k;
  const m = { id, ...base, a0: base.a[0] * k, a1, dur: a1 + (base.dur * k - a1) * (1 + Math.max(0, wt - 0.3) * 0.35) }; m.can = m.a1 + (m.dur - m.a1) * Math.min(0.95, 0.5 + wt * 0.45); return m; }
const pvSpec = (L) => ({ w: L.w, gear: L.gear || [], col: L.col, look: { ...(L.look || {}), outfit: L.col, pants: '#2a2638' }, s: (L.s || []).slice() });
// (đợt 35) xem trước 3D: cùng thân/giáp/vũ khí/hiệu ứng chiêu với trận (k3d/render3d/preview3d.js). Chưa nạp xong → hình 2D trước, nạp xong thay tại chỗ
// (cùng khung vẽ, cùng đối tượng P mà ui.js giữ trong PV / loPV). Máy chọn 2D / không có WebGL2 / lỗi 3D → hình 2D như cũ.
function preview(c, spec, o) {
  if (!c) return null; o = o || {}; const o3 = RM && !o.still ? { ...o, still: true } : o;
  const mk3 = (m) => { try { m.config({ look: (S.opt && S.opt.look3) || 'vohiep', wopts: (API && API.wopts3) || null }); /* API.wopts3 (main.js): độ hiếm/hệ/rèn vũ khí như trong trận */ if (c._p3) c._p3.dispose(); const Q = c._p3 = m.preview(c, spec, o3); return Q; } catch (e) { console.warn('[p3] preview', e); return null; } };
  if (P3.ok()) { const Q = mk3(P3.m); if (Q && !Q.fail && o3.still) return Q; if (Q && !Q.fail) { const P = { c, f: Q.f, ro: Q.ro, q: Q, step(dt) { if (P.q.fail) { P.q.dispose(); P.q = null; Object.assign(P, preview2d(c, spec, o, true)); return; } P.q.step(dt); } }; PV.add(P); if (!pvRAF) { pvLast = performance.now(); pvRAF = requestAnimationFrame(pvLoop); } return P; } }
  const P = preview2d(c, spec, o);
  if (P && P3.can() && !o.still && !RM) { P3.load(); P3.when((m) => { if (!c.isConnected || !PV.has(P)) return; const Q = mk3(m); if (!Q) return; const s2 = P.step; P.q = Q; P.f = Q.f; P.step = (dt) => { if (Q.fail) { P.step = s2; return; } Q.step(dt); }; }); }
  return P;
}
// o: { skill: id (chỉ diễn chiêu), weaponOnly, onLbl(text), still }
function preview2d(c, spec, o, raw) {
  if (!c) return null; o = o || {}; const x = c.getContext('2d');
  const f = fighter({ w: spec.w, gear: spec.gear, col: spec.col, look: spec.look, name: 'pv', s: spec.s }); f.ground = true;
  const v = visOf(new Map(), f); v.seed = 1.3;
  const W = f.w, gun = W.kind === 'gun', sk = spec.s || [], el = W.el && ELEMS.find((e) => e.id === W.el);
  let steps = [], si = -1, cur = null, pt = 0, t = 0, ci = 0, kSkill = 0, fx = [], lbl = '', cw = 0, ch = 0;
  const build = () => { const S2 = [];
    if (o.skill) { S2.push({ k: 'idle', d: 0.6, l: T('Thế thủ', 'Guard') }, { k: 'cast', id: o.skill, l: L(SKILL[o.skill]) }, { k: 'idle', d: 0.8, l: T('Thế thủ', 'Guard') }); return S2; }
    S2.push({ k: 'idle', d: 1.3, l: T('Thế thủ', 'Guard') });
    S2.push(gun ? { k: 'shoot', n: 3, l: T('Bắn', 'Fire') } : { k: 'combo', l: T('Liên hoàn', 'Combo') });
    S2.push({ k: 'idle', d: 0.45 }, { k: 'atk', id: W.heavy || 'smash', l: T('Đòn nặng', 'Heavy') }, { k: 'idle', d: 0.4 }, { k: 'block', d: 1.25, l: T('Đỡ đòn', 'Block') });
    if (!o.weaponOnly && sk.length) { const id = sk[kSkill++ % sk.length]; if (SKILL[id]) S2.push({ k: 'idle', d: 0.35 }, { k: 'cast', id, l: L(SKILL[id]) }); }
    return S2; };
  const next = () => { si++; if (si >= steps.length) { steps = build(); si = 0; } cur = steps[si]; pt = 0; ci = 0; f.t = 0; f.mv = null;
    if (cur.k === 'atk') { f.mv = mvOf(f, cur.id, false); f.st = 'atk'; }
    else if (cur.k === 'combo') { f.mv = mvOf(f, W.chain[0], false); f.st = 'atk'; }
    else if (cur.k === 'shoot') f.st = 'shoot';
    else if (cur.k === 'cast') { const S0 = SKILL[cur.id]; f.st = 'cast'; f.skillId = cur.id; f.castT = Math.max(0.3, Math.min(0.75, S0.cast || 0.4)); cur.d = f.castT + 0.6; cur.fired = false; }
    else f.st = cur.k;
    if (cur.l && cur.l !== lbl) { lbl = cur.l; o.onLbl && o.onLbl(lbl); } };
  // (w30) cỡ khung đọc qua ResizeObserver (đọc clientWidth mỗi khung hình ép trình duyệt tính lại bố cục khi DOM vừa đổi – ảnh nhỏ đang nạp, cuộn…)
  let rw = 0, rh = 0, ro = null; if ('ResizeObserver' in window) { ro = new ResizeObserver((es) => { const r = es[es.length - 1].contentRect; rw = Math.round(r.width); rh = Math.round(r.height); }); ro.observe(c); }
  const fit = () => { const dpr = Math.min(2, window.devicePixelRatio || 1); if (!ro || !rw) { rw = c.clientWidth; rh = c.clientHeight; } const w = rw || 240, h = rh || 280; if (w !== cw || h !== ch) { cw = w; ch = h; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } return dpr; };
  const draw = () => { const dpr = fit(), s = Math.min(ch / 235, cw / 190), bx = cw * (gun ? 0.38 : 0.4), by = ch * 0.87;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, cw, ch);
    // bệ đứng: vòng sáng theo hệ vũ khí
    const gc = el ? el.c : '#d8ccb4', g = x.createRadialGradient(bx, by, 4, bx, by, 90 * s); g.addColorStop(0, rgba(gc, el ? 0.22 : 0.16)); g.addColorStop(1, rgba(gc, 0)); x.fillStyle = g; x.beginPath(); x.ellipse(bx, by, 96 * s, 20 * s, 0, 0, 7); x.fill();
    x.strokeStyle = rgba(gc, 0.22); x.lineWidth = 1; x.beginPath(); x.ellipse(bx, by, 62 * s, 11 * s, 0, 0, 7); x.stroke();
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(bx, by, 44 * s, 7 * s, 0, 0, 7); x.fill();
    x.save(); x.translate(bx, by); x.scale(s, s);
    // hiệu ứng chiêu: vòng tụ khí rồi bung ra phía trước
    for (const e of fx) { const u = e.t / e.l; x.globalAlpha = Math.max(0, 1 - u); x.strokeStyle = e.c; x.fillStyle = e.c;
      if (e.k === 'ring') { x.lineWidth = 4 * (1 - u) + 1; x.beginPath(); x.arc(e.x, e.y, 10 + u * e.r, 0, 7); x.stroke(); }
      else if (e.k === 'beam') { const len = Math.min(1, u * 4) * 260; x.globalAlpha = (1 - u) * 0.8; x.fillRect(e.x, e.y - 9 * (1 - u * 0.6), len, 18 * (1 - u * 0.6)); x.globalAlpha = 1 - u; x.fillStyle = '#fff'; x.fillRect(e.x, e.y - 3, len, 6); }
      else if (e.k === 'orb') { const px = e.x + u * 230; x.beginPath(); x.arc(px, e.y, 11, 0, 7); x.fill(); x.globalAlpha *= 0.35; x.beginPath(); x.arc(px - 16, e.y, 8, 0, 7); x.fill(); }
      else if (e.k === 'flash') { x.globalAlpha = (1 - u) * 0.9; x.beginPath(); x.arc(e.x, e.y, 6 + u * 10, 0, 7); x.fill(); } }
    x.globalAlpha = 1; drawHuman(x, f, v, t, {}); x.restore(); };
  const P = { c, f, ro,
    step(dt) { t += dt; pt += dt; if (!cur) next(); const k = cur.k;
      if (k === 'idle' && pt >= cur.d) next();
      else if (k === 'block') { f.t += dt; if ((pt > 0.4 && pt - dt <= 0.4) || (pt > 0.85 && pt - dt <= 0.85)) v.bk = 0.14; if (pt >= cur.d) next(); }
      else if (k === 'atk') { f.t += dt; if (f.t >= f.mv.dur) { f.st = 'idle'; next(); } }
      else if (k === 'combo') { f.t += dt; const m = f.mv, n = Math.min(3, W.chain.length || 1); if (ci < n - 1 && f.t >= m.can) { ci++; f.mv = mvOf(f, W.chain[ci % W.chain.length], true); f.t = 0; } else if (f.t >= m.dur) { f.st = 'idle'; next(); } }
      else if (k === 'shoot') { f.t += dt; const r = Math.max(0.18, (W.fire && W.fire.rate) || 0.3); if (f.t >= r) { ci++; f.t = 0; if (ci >= cur.n) { f.st = 'idle'; next(); } else fx.push({ k: 'flash', x: 62, y: -104, r: 0, l: 0.12, t: 0, c: '#ffe7a0' }); } else if (ci === 0 && pt - dt <= 0) fx.push({ k: 'flash', x: 62, y: -104, r: 0, l: 0.12, t: 0, c: '#ffe7a0' }); }
      else if (k === 'cast') { f.t += dt; const S0 = SKILL[cur.id], c0 = S0.c && S0.c.length === 7 ? S0.c : '#9fe3ff';
        if (pt - dt <= 0) fx.push({ k: 'ring', x: 18, y: -96, r: 40, l: f.castT, t: 0, c: c0 });
        if (!cur.fired && f.t >= f.castT) { cur.fired = true; const tt = S0.t; fx.push({ k: 'ring', x: 24, y: -96, r: 120, l: 0.5, t: 0, c: c0 });
          if (tt === 'beam' || tt === 'line' || tt === 'gatling' || tt === 'dragon') fx.push({ k: 'beam', x: 40, y: -100, l: 0.6, t: 0, c: c0 });
          else if (tt === 'proj' || tt === 'meteor' || tt === 'omni' || tt === 'rain') fx.push({ k: 'orb', x: 44, y: -100, l: 0.55, t: 0, c: c0 }); }
        if (pt >= cur.d) { f.st = 'idle'; f.skillId = null; next(); } }
      for (const e of fx) e.t += dt; if (fx.length) fx = fx.filter((e) => e.t < e.l);
      stepPose(f, v, dt); draw(); } };
  if (o.still || RM) { P.step(0.016); for (let i = 0; i < 30; i++) stepPose(f, v, 0.016); draw(); return P; }
  if (!raw) { PV.add(P); if (!pvRAF) { pvLast = performance.now(); pvRAF = requestAnimationFrame(pvLoop); } } return P;
}
// cận cảnh khuôn mặt cho thẻ Ngoại hình: thở, chớp mắt; vẽ lại ở ~30 khung/giây là đủ
function facePreview(c) {
  const f = fighter({ w: 'sword', gear: [], col: LO.col, look: pvSpec(LO).look, name: 'pvface', s: [] }); f.ground = true;
  const v = visOf(new Map(), f); v.seed = 2.1; const x = c.getContext('2d'); let t = 0, acc = 1, cw = 0, ch = 0;
  const draw = () => { const dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth || 160, h = c.clientHeight || 160; if (w !== cw || h !== ch) { cw = w; ch = h; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, cw, ch); const g = x.createRadialGradient(cw * 0.5, ch * 0.42, 6, cw * 0.5, ch * 0.5, cw * 0.62); g.addColorStop(0, rgba(LO.col, 0.12)); g.addColorStop(1, rgba(LO.col, 0)); x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    const s = Math.min(cw, ch) / 84; x.save(); x.translate(cw * 0.5 - 4 * s, ch * 0.4 + 138 * s); x.scale(s, s); drawHuman(x, f, v, t, { noWeapon: true }); x.restore(); };
  const P = { c, f, step(dt) { t += dt; acc += dt; stepPose(f, v, dt); if (acc >= 1 / 30) { acc = 0; draw(); } } };
  for (let i = 0; i < 30; i++) stepPose(f, v, 0.016); draw();
  if (!RM) { PV.add(P); if (!pvRAF) { pvLast = performance.now(); pvRAF = requestAnimationFrame(pvLoop); } } else P.step = (dt) => { stepPose(f, v, dt); draw(); };
  return P;
}
// máy tính: rê chuột lên thẻ vũ khí → hình xem trước cầm thử vũ khí đó (không cần bấm chọn); rời lưới thì trở lại đồ đang dùng
function hoverTry(s) { if (loTab !== 'w' || loFoe) return; const c = s.querySelector('#pv'), box = s.querySelector('.lom'), pc = c && c.closest('.pvc'); if (!c || !box) return;
  let cur = null, tm = 0; const lb = s.querySelector('#pvst');
  const set = (id) => { if (id === LO.w) id = null; if (id === cur) return; cur = id; clearTimeout(tm); tm = setTimeout(() => { if (!c.isConnected) return; if (loPV) PV.delete(loPV); const sp = pvSpec(LO); if (id && WEAPON[id]) sp.w = id; loPV = preview(c, sp, { onLbl: (t) => { if (lb) lb.textContent = t; } });
    if (pc) { pc.classList.toggle('try', !!id); pc.dataset.try = id && WEAPON[id] ? T('Cầm thử', 'Trying') + ': ' + L(WEAPON[id]) : ''; } }, id ? 140 : 260); };
  box.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-pw]'); if (b && e.pointerType === 'mouse') set(b.dataset.pw); });
  box.addEventListener('pointerleave', () => set(null)); }
function startPreview(c) { const lb = root.querySelector('#pvst'); return preview(c, loFoe ? { ...pvSpec(LO), team: 1 } : pvSpec(LO), { weaponOnly: loFoe, onLbl: (s) => { if (lb) lb.textContent = s; } }); }

// ---------- phụ lục ----------
let catTab = 'w', catGroup = 'all';
function catalog(tab, keepY) {
  catTab = tab || catTab; const tabs = [['w', T('Vũ khí', 'Weapons') + ' (' + WEAPONS.length + ')'], ['s', T('Chiêu thức', 'Skills') + ' (' + SKILLS.length + ')'], ['a', T('Giáp', 'Armor') + ' (' + ARMORS.length + ')'], ['m', T('Quái & trùm', 'Monsters & bosses')], ['k', T('Cách chơi', 'How to play')]];
  let body = '';
  const G = catTab === 'w' ? WGROUP : catTab === 's' ? SGROUP : null;
  if (G) body += '<div class="chips filt scroll"><button class="chip ' + (catGroup === 'all' ? 'on' : '') + '" data-a="cgrp" data-v="all">' + T('Tất cả', 'All') + '</button>' + G.map(([k, vi, en]) => `<button class="chip ${catGroup === k ? 'on' : ''}" data-a="cgrp" data-v="${k}">${Hub.lang() === 'en' ? en : vi}</button>`).join('') + '</div>';
  if (G) body += toolbar('cat', catTab) + '<p class="note cmpnote">' + T('Bấm vào món để xem hoạt ảnh và so sánh với đồ đang dùng (bộ đồ chế độ tự do).', 'Tap an item to watch it in action and compare it with your gear (free-mode loadout).') + '</p><div class="grid wide" id="fgrid">' + catGrid() + '</div>';
  else if (catTab === 'a') body += SLOTS.map(([sl, vi, en]) => '<h3>' + (Hub.lang() === 'en' ? en : vi) + '</h3><div class="grid wide">' + ARMORS.filter((a) => a.slot === sl).map((a) => entry('a', a)).join('') + '</div>').join('');
  else if (catTab === 'm') body += '<h3>' + T('Quái thú', 'Monsters') + '</h3><div class="grid wide">' + Object.entries(BEASTS).map(([k, b]) => `<div class="card r-c"><span class="cv"><img class="th" alt="" src="${beastThumb(k)}"></span><span class="ct"><b>${esc(L(b))}</b><small>${T('Máu', 'HP')} ×${b.hp} · ${T('Tốc', 'Speed')} ×${b.sp}${b.fly ? ' · ' + T('Bay', 'Flies') : ''}${b.cast ? ' · ' + T('Bắn cầu khí', 'Casts orbs') : ''}${k === 'golem' ? ' · ' + T('Không bị khựng bởi đòn nhẹ', 'Shrugs off light hits') : ''}</small></span></div>`).join('') + '</div><h3>' + T('Trùm các vùng', 'Region bosses') + '</h3><div class="grid wide">' + REGIONS.map((r, i) => `<div class="card r-l" style="--ec:${MAP[r.map].sky[2]}"><span class="cv"><img class="th" alt="" src="${weaponThumb(r.boss[1])}"></span><span class="ct"><b>${esc(Hub.lang() === 'en' ? r.boss[4] : r.boss[3])}</b><small>${regionName(i)} · ${L(WEAPON[r.boss[1]])} + ${r.boss[2].map((s) => skI(SKILL[s], 'ii') + ' ' + esc(L(SKILL[s]))).join(', ')}</small></span></div>`).join('') + '</div>';
  else body += howto();
  const sc = show(hdr(T('Phụ lục', 'Catalog')) + `<nav class="tabs">${tabs.map(([k, l]) => `<button class="${catTab === k ? 'on' : ''}" data-a="ctab" data-v="${k}" aria-pressed="${catTab === k}">${l}</button>`).join('')}</nav>` + body, 'cat' + (keepY ? ' noan' : ''));
  if (keepY) root.scrollTop = keepY; bindTools(sc, 'cat', () => { const g = sc.querySelector('#fgrid'); if (g) setGrid(g, catGrid()); }); watchMore(sc.querySelector('#fgrid'));
}
function catItems() { const kind = catTab, F = FS.cat, base = (kind === 'w' ? WEAPONS : SKILLS).filter((it) => catGroup === 'all' || it.g === catGroup), R = filtered(kind, base, F);
  if (!R.flat) return gentries(kind, R.list);
  return R.list.map((it) => () => entry(kind, it)); }
function catGrid() { return pageOut('cat', catItems()); }
function gentries(kind, list) { const h = []; for (const [k, arr] of groupsOf(kind, list)) { if (arr.length === 1) { h.push(() => entry(kind, arr[0])); continue; } const r0 = arr.find((x) => !x.el && !x.base) || arr[0];
    h.push(() => `<button class="card grp${cardAttr(kind, r0)}" data-a="cvgrp" data-v="${kind}|${k}">${cardBody(kind, r0, { name: groupName(kind, arr), ref: refOf(kind, r0, S.load), extra: vdots(arr) })}</button>`); }
  return h; }
let cvKey = null;
handlers.cvgrp = (v) => { cvKey = v; const [kind, key] = v.split('|'), arr = groupList(kind, key); show(hdr(groupName(kind, arr), 'cvback') + '<div class="grid wide">' + arr.map((it) => entry(kind, it)).join('') + '</div>', 'cat'); };
handlers.cvback = () => catalog();
function entry(kind, it) { const own = owns(kind, it.id); const where = it.price ? T('Bán ở ', 'Sold in ') + esc(regionName(it.r)) + ' · ' + coin() + it.price : T('Có sẵn', 'Starter');
  const ref = refOf(kind, it, S.load), eq = ref && ref.id === it.id;
  const tag = (eq ? '<em class="eqd">' + T('Đang dùng', 'Equipped') + '</em>' : '') + (own ? '<em class="own">✓ ' + T('Đã có', 'Owned') + (kind === 's' ? ' Lv' + skLv(it.id) : kind === 'w' && wLv(it.id) ? ' +' + wLv(it.id) : '') + '</em>' : '');
  return `<button class="card${eq ? ' on' : ''}${cardAttr(kind, it)}" data-a="cinfo" data-v="${kind}|${it.id}">${cardBody(kind, it, { tag, ref, cmp: kind === 'a' ? cmpHTML(kind, it, ref) : '', extra: '<small class="where">' + where + '</small>' })}</button>`; }
handlers.ctab = (v) => { catTab = v; catGroup = 'all'; FS.cat.el = 'all'; FS.cat.q = ''; FS.cat.sort = 'def'; FS.cat.n = PG; catalog(); };
handlers.cgrp = (v, a) => { catGroup = v; FS.cat.n = PG; chipOn(a); regrid('cat', a); };
// ---------- thẻ chi tiết: hoạt ảnh vũ khí / chiêu / giáp, chỉ số, so sánh, trang bị nhanh ----------
const itemOf = (kind, id) => (kind === 'w' ? WEAPON : kind === 's' ? SKILL : ARMOR)[id];
function sheet(kind, id) {
  const it = itemOf(kind, id); if (!it) return; closeSheet(); const scr = root.firstChild, Ld = S.load, ref = refOf(kind, it, Ld), own = owns(kind, it.id), R = rar(it);
  const spec = pvSpec(Ld); if (kind === 'w') spec.w = id; else if (kind === 'a') spec.gear = spec.gear.filter((g) => ARMOR[g] && ARMOR[g].slot !== it.slot).concat(id);
  const eq = kind === 'w' ? Ld.w === id : kind === 's' ? Ld.s.includes(id) : Ld.gear.includes(id);
  const desc = kind === 'w' ? statBars(it) + '<p>' + wStats(it) + '</p>' + (it.d ? '<p>' + esc(L({ vi: it.d, en: it.de })) + '</p>' : '') + wSpecial(it) + '<details class="dirw" open><summary>' + T('Đòn theo hướng', 'Directional moves') + '</summary>' + dirList(it) + '</details>' : kind === 's' ? '<p>' + esc(L({ vi: it.d, en: it.de })) + '</p><p class="st">' + sStats(it) + '</p>' : '<p class="st">' + statTxt(it.st) + '</p>';
  const where = it.price ? T('Bán ở ', 'Sold in ') + esc(regionName(it.r)) + ' · ' + coin() + it.price : T('Có sẵn từ đầu', 'Starter item');
  const cmp = ref && ref.id !== id ? '<div class="cmpb"><small>' + T('So với ', 'Vs ') + '<b>' + esc(L(ref)) + '</b> (' + T('đang dùng', 'equipped') + ')</small>' + cmpHTML(kind, it, ref) + '</div>' : '';
  const el = document.createElement('div'); el.className = 'sheetbg'; el.innerHTML = deEmoji(`<div class="sheet r-${R[0]}" role="dialog" aria-modal="true" aria-label="${esc(L(it))}" style="${tint(kind, it) ? '--ec:' + tint(kind, it) : ''}">
  <div class="shd"><span><i class="rt r-${R[0]}">${T(R[1], R[2])}</i><b>${esc(L(it))}</b></span><button class="back x" data-a="xsheet" aria-label="${T('Đóng', 'Close')}"><i></i></button></div>
  <div class="sbody"><div class="pvc"><canvas id="pvs" role="img" aria-label="${T('Hoạt ảnh', 'Animation')}"></canvas><span class="pvst" id="pvsl"></span></div>
  <div class="sinfo">${desc}${inspTxt(it).replace('<br>', '')}${cmp}<p class="where">${where}${own ? ' · <b class="okc">' + T('Đã có', 'Owned') + '</b>' : ''}<br>${T('Nút Trang bị áp dụng cho bộ đồ chế độ tự do.', 'Equip applies to your free-mode loadout.')}</p></div></div>
  <div class="row"><button class="btn ${eq ? '' : 'primary'}" data-a="sequipf" data-v="${kind}|${id}" ${eq ? 'disabled' : ''}>${eq ? '✓ ' + T('Đang dùng', 'Equipped') : T('Trang bị', 'Equip')}</button><button class="btn" data-a="xsheet">${T('Đóng', 'Close')}</button></div></div>`);
  el.addEventListener('click', (e) => { if (e.target === el) closeSheet(); }); scr.appendChild(el);
  const lb = el.querySelector('#pvsl'); preview(el.querySelector('#pvs'), spec, { skill: kind === 's' ? id : null, weaponOnly: kind !== 's', onLbl: (x) => { lb.textContent = x; } });
  const x = el.querySelector('[data-a="xsheet"]'); x && x.focus({ preventScroll: true });
}
function closeSheet() { const o = root.querySelector('.sheetbg'); if (o) o.remove(); }
handlers.cinfo = (v) => { const [k, id] = v.split('|'); sheet(k, id); };
handlers.xsheet = () => closeSheet();
handlers.sequipf = (v) => { const [k, id] = v.split('|'), Ld = S.load;
  if (k === 'w') Ld.w = id; else if (k === 's') { if (!Ld.s.includes(id)) { if (Ld.s.length >= 4) Ld.s.shift(); Ld.s.push(id); } } else Ld.gear = (Ld.gear || []).filter((g) => ARMOR[g] && ARMOR[g].slot !== ARMOR[id].slot).concat(id);
  persist(); sfx('buy'); Hub.toast(T('Đã trang bị: ', 'Equipped: ') + L(itemOf(k, id))); const y = root.scrollTop; closeSheet(); const g = root.querySelector('#fgrid'); if (g) setGrid(g, catGrid()); else if (root.querySelector('[data-a="cvback"]') && cvKey) { handlers.cvgrp(cvKey); root.scrollTop = y; } else catalog(null, y); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.querySelector('.sheetbg')) { e.stopPropagation(); closeSheet(); } }, true);
// ---------- đòn riêng theo nhóm vũ khí (data.weaponClass + MOVES[id].sp) ----------
const WSP = {
  fist: { n: ['Túm quật', 'Grab & throw'], k: ['Tới + đòn nặng, sát đối thủ', 'Forward + heavy, up close'], d: ['Túm cổ áo, thúc gối rồi quật ngã. Không đỡ được, nhưng thua đòn đang vung tới.', 'Seize the collar, knee, then throw. Unblockable, but loses to a strike already swinging.'] },
  dagger: { n: ['Đâm thốc', 'Backstep stab'], k: ['Lùi + đòn nặng', 'Back + heavy'], d: ['Giật lùi né đòn rồi bật tới đâm thốc.', 'Hop back out of reach, then spring in with a stab.'] },
  spear: { n: ['Đâm giữ khoảng cách', 'Spacing thrust'], k: ['Lùi + đòn nặng', 'Back + heavy'], d: ['Lùi nửa bước rồi đâm thẳng tay, tầm với rất xa.', 'Step half a pace back and thrust at full extension – huge reach.'] },
  heavy: { n: ['Bổ phá thủ', 'Guard crusher'], k: ['Chạy tới + đòn nặng', 'Run forward + heavy'], d: ['Lao tới bổ thẳng: phá thủ cực mạnh, một phần sát thương xuyên qua thế đỡ.', 'Charge in with an overhead blow: wrecks guard, part of the damage goes through a block.'] },
  shield: { n: ['Húc khiên', 'Shield bash'], k: ['Đang đỡ + đòn nặng', 'Block + heavy'], d: ['Đầu đòn gạt được đòn cận chiến như đỡ hoàn hảo, rồi húc phá thủ.', 'Its opening deflects melee hits like a parry, then bashes through guard.'] },
  katana: { n: ['Bạt đao', 'Quick draw'], k: ['Giữ đòn nặng đủ lực rồi thả', 'Hold heavy to full charge, release'], d: ['Lướt xuyên qua đối thủ, cực nhanh, không đỡ được; thu đao rất lâu.', 'Dash straight through the foe – blinding and unblockable, but a long recovery.'] }
};
const spMove = (c) => Object.keys(MOVES).find((id) => MOVES[id].sp === c) || null;
function wSpecial(w) { const c = weaponClass(w), X = c && WSP[c]; if (!X) return '';
  const m = MOVES[spMove(c)], dm = m && m.dmg ? ' · ' + T('Sát thương ×', 'Damage ×') + m.dmg : '';
  return '<div class="wsp"><b>' + T('Đòn riêng: ', 'Special: ') + esc(T(X.n[0], X.n[1])) + '</b> — <kbd>' + esc(T(X.k[0], X.k[1])) + '</kbd><small>' + esc(T(X.d[0], X.d[1])) + dm + '</small></div>'; }
// ---------- bộ đòn theo hướng: tên đòn, tầm đòn – sinh từ MOVESET/moveSet (data.js) nên luôn khớp với logic ----------
export const MVN = { chain: ['Chuỗi vũ khí', 'Weapon chain'], stepCut: ['Bổ bước tới', 'Step-in chop'], backSlash: ['Chém lùi', 'Retreating slash'], lowSlash: ['Chém ống chân', 'Shin cut'], rise: ['Chém hất', 'Rising cut'], air: ['Chém trên không', 'Air slash'],
  lungeAtk: ['Lao đâm', 'Lunge'], elbow: ['Thúc chỏ', 'Elbow'], backFist: ['Đấm xoay', 'Spinning backfist'], lowJab: ['Đấm thấp', 'Low jab'], uppercut: ['Đấm móc', 'Uppercut'], dashPunch: ['Lao đấm', 'Dash punch'], cleave: ['Bổ phá', 'Cleave'],
  reap: ['Quét liềm', 'Reaping sweep'], lowThrust: ['Đâm thấp', 'Low thrust'], bash: ['Húc', 'Bash'], crack: ['Quất bổ', 'Overhead crack'], lowLash: ['Quất chân', 'Low lash'], fKick: ['Đá thẳng', 'Front kick'], rhKick: ['Đá vòng cầu', 'Roundhouse'],
  spinKick: ['Đá xoay hậu', 'Spinning back kick'], pushKick: ['Đạp đẩy', 'Push kick'], lowKick: ['Đá quét', 'Sweep kick'], riseKick: ['Đá móc lên', 'Rising kick'], flyKick: ['Phi cước', 'Flying kick'], slide: ['Xoạc trượt', 'Sliding kick'], heelFin: ['Gót xoay kết', 'Spinning heel finisher'], throw: ['Vật ngã', 'Throw'], fire: ['Bắn', 'Fire'] };
export const mvName = (id) => { const n = MVN[id]; return n ? T(n[0], n[1]) : id; };
const LVN = { high: ['Cao', 'High'], mid: ['Giữa', 'Mid'], low: ['Thấp', 'Low'], oh: ['Bổ', 'Overhead'] };
// nhãn tầm đòn (+ cờ ngã / hất) của một đòn
export function lvlTag(id) { const m = MOVES[id]; if (!m) return ''; const k = m.oh ? 'oh' : m.lvl || 'mid', x = m.down ? T(' · ngã', ' · KD') : m.launch ? T(' · hất', ' · launch') : '';
  return '<i class="lv lv-' + k + '">' + T(LVN[k][0], LVN[k][1]) + x + '</i>'; }
// các hướng, theo thứ tự ưu tiên của pickMove; phím bổ trợ cho từng hướng
export const DIRS = ['n', 'fwd', 'back', 'down', 'up', 'air', 'run'];
export const DIRN = { n: ['Đứng yên', 'Neutral'], fwd: ['Tới', 'Forward'], back: ['Lùi', 'Back'], down: ['Xuống / ngồi', 'Down / crouch'], up: ['Lên', 'Up'], air: ['Trên không', 'In the air'], run: ['Đang chạy tới', 'Running in'], fin: ['Kết chuỗi', 'Finisher'] };
const DIRK = { n: ['', ''], fwd: ['hướng về đối thủ +', 'toward foe +'], back: ['hướng ra xa +', 'away from foe +'], down: ['S / Z +', 'S / Z +'], up: ['W +', 'W +'], air: ['nhảy rồi', 'jump, then'], run: ['chạy ≥0,3 giây hoặc lướt tới +', 'run ≥0.3 s or step-dash in +'], fin: ['≥2 nhát vũ khí rồi', '≥2 weapon hits, then'] };
const mvCell = (id) => id ? '<span class="mvn">' + esc(mvName(id)) + ' ' + lvlTag(id) + '</span>' : '<span class="mvn none">—</span>';
// danh sách đòn theo hướng của MỘT vũ khí (thẻ chi tiết + bài hướng dẫn)
export function dirList(w, keys) {
  const M = moveSet(w), gun = w && w.kind === 'gun', rows = [];
  for (const d of DIRS.concat(M.kick.fin ? ['fin'] : [])) {
    const a = gun ? (d === 'n' ? 'fire' : null) : d === 'n' ? 'chain' : d === 'fin' ? null : M.atk[d], k = d === 'n' ? M.kick.n.map((x) => mvName(x)).join(' → ') : M.kick[d];
    rows.push('<li><b class="dn">' + T(DIRN[d][0], DIRN[d][1]) + (keys && DIRK[d][0] ? ' <kbd>' + T(DIRK[d][0], DIRK[d][1]) + '</kbd>' : '') + '</b><span class="mv2"><span class="ma">⚔ ' + (d === 'n' ? '<span class="mvn">' + esc(gun ? mvName('fire') : (w && w.chain ? w.chain.length + ' ' + T('nhát', 'hits') : mvName('chain'))) + '</span>' : mvCell(a)) + '</span><span class="mk">' + footSvg() + ' ' + (d === 'n' ? '<span class="mvn">' + esc(k) + '</span>' : mvCell(k)) + '</span></span></li>');
  }
  return '<ul class="dirl">' + rows.join('') + '</ul>';
}
// bàn chân (biểu tượng phím ĐÁ) – dùng chung cho HTML (svg) và canvas (Path2D)
export const FOOT_D = 'M-.42-.92L-.06-.92L.02-.2Q.3-.04.6.06Q.9.16.86.4Q.82.56.56.56L-.5.56Q-.74.54-.72.24L-.5-.2Z';
const footSvg = () => '<svg class="foot" viewBox="-1 -1 2 2" aria-hidden="true"><path d="' + FOOT_D + '"/></svg>';
let FOOTP = null;
// biểu tượng nét mảnh cho nút cảm ứng (dùng ở main.js drawTouch và bản xem trước trong Cài đặt) – không emoji
export function drawTouchGlyph(c, id, x, y, r, col) { c.save(); c.translate(x, y); c.strokeStyle = col || '#ece6da'; c.lineWidth = Math.max(1.4, r * 0.075); c.lineCap = 'round'; c.lineJoin = 'round'; const u = r * 0.42; c.beginPath();
  if (id === 'atk') { c.moveTo(-u * 0.55, u * 0.55); c.lineTo(u, -u); c.moveTo(-u * 0.95, u * 0.15); c.lineTo(-u * 0.15, u * 0.95); c.moveTo(-u * 0.6, u * 0.6); c.lineTo(-u, u); }
  else if (id === 'hvy') { c.moveTo(-u * 0.85, u * 0.95); c.lineTo(u * 0.25, -u * 0.15); c.stroke(); c.beginPath(); c.moveTo(-u * 0.05, -u * 0.75); c.lineTo(u * 0.45, -u * 1.05); c.lineTo(u * 1.05, -u * 0.05); c.lineTo(u * 0.75, u * 0.45); c.closePath(); }
  else if (id === 'jump') { c.moveTo(-u * 0.7, u * 0.1); c.lineTo(0, -u * 0.6); c.lineTo(u * 0.7, u * 0.1); c.moveTo(0, -u * 0.6); c.lineTo(0, u * 0.8); c.moveTo(-u * 0.8, -u * 0.95); c.lineTo(u * 0.8, -u * 0.95); }
  else if (id === 'dodge') { c.moveTo(-u, u * 0.5); c.quadraticCurveTo(-u * 0.1, -u * 0.6, u * 0.9, -u * 0.2); c.moveTo(u * 0.4, -u * 0.6); c.lineTo(u * 0.9, -u * 0.2); c.lineTo(u * 0.45, u * 0.2); c.moveTo(-u * 0.9, u * 0.95); c.lineTo(-u * 0.2, u * 0.95); }
  else if (id === 'block') { c.moveTo(0, -u); c.lineTo(u * 0.82, -u * 0.62); c.lineTo(u * 0.82, 0); c.quadraticCurveTo(u * 0.75, u * 0.75, 0, u); c.quadraticCurveTo(-u * 0.75, u * 0.75, -u * 0.82, 0); c.lineTo(-u * 0.82, -u * 0.62); c.closePath(); }
  else if (id === 'rage') { c.moveTo(0, u); c.bezierCurveTo(-u, u, -u * 0.9, 0, -u * 0.2, -u); c.bezierCurveTo(-u * 0.15, -u * 0.3, u * 0.3, -u * 0.3, u * 0.35, -u * 0.6); c.bezierCurveTo(u, -u * 0.1, u * 0.9, u, 0, u); }
  c.stroke(); c.restore(); }
export function drawFoot(c, x, y, r, col) { if (!FOOTP && typeof Path2D !== 'undefined') FOOTP = new Path2D(FOOT_D); if (!FOOTP) return; c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = col || '#fff'; c.fill(FOOTP);
  c.lineWidth = 0.09; c.lineCap = 'round'; c.strokeStyle = col || '#fff'; c.globalAlpha *= 0.7; c.beginPath(); c.moveTo(-0.95, -0.42); c.lineTo(-0.68, -0.42); c.moveTo(-1.02, -0.08); c.lineTo(-0.8, -0.08); c.stroke(); c.restore(); }
// bảng chung: mặc định cho mọi vũ khí + khác biệt theo nhóm (lấy thẳng từ MOVESET)
function dirTable() {
  const D = moveSet(null), CLS = { fist: ['Tay không / găng / côn', 'Fists / gauntlets / tonfa'], dagger: ['Dao găm / vuốt', 'Daggers / claws'], katana: ['Kiếm / đao', 'Swords / katana'], spear: ['Giáo / trượng / liềm', 'Spears / staves / scythes'], heavy: ['Vũ khí nặng', 'Heavy weapons'], shield: ['Khiên / quạt', 'Shields / fans'], whip: ['Roi / xích', 'Whips / chains'], gun: ['Súng', 'Guns'] };
  const diffs = Object.keys(CLS).map((c) => { const proto = { fist: 'fist', dagger: 'dagger', katana: 'katana', spear: 'spear', heavy: 'great', shield: 'sshield', whip: 'whip', gun: null }[c];
    const M = c === 'gun' ? moveSet({ kind: 'gun' }) : moveSet(WEAPON[proto] || { tpl: proto }), out = [];
    if (c === 'gun') out.push(T('⚔ = bắn', '⚔ = fire'));
    else for (const d of DIRS) if (d !== 'n' && M.atk[d] !== D.atk[d]) out.push(T(DIRN[d][0], DIRN[d][1]).toLowerCase() + ' ⚔ ' + esc(mvName(M.atk[d])));
    const kn = M.kick.n.join(), dn = D.kick.n.join(); if (kn !== dn) out.push(T('đá liên hoàn', 'kick chain') + ' ' + M.kick.n.map((x) => esc(mvName(x))).join(' → '));
    if (!M.kick.fin) out.push(T('không có đòn kết', 'no finisher'));
    if (M.kspd !== 1 || M.kdmg !== 1) out.push(T('đá', 'kicks') + ' ' + (M.kspd !== 1 ? T('tốc ×', 'speed ×') + M.kspd + ' ' : '') + (M.kdmg !== 1 ? T('lực ×', 'power ×') + M.kdmg : ''));
    return out.length ? '<li><b>' + T(CLS[c][0], CLS[c][1]) + '</b>: ' + out.join(' · ') + '</li>' : ''; }).join('');
  return '<h3>' + T('Đòn theo hướng', 'Directional moves') + '</h3><p class="hsub">' + T('Hướng tính theo đối thủ (không cần quay người). ⚔ = phím đánh, ', 'Directions are relative to your opponent (no need to turn around). ⚔ = attack button, ') + footSvg() + T(' = phím đá.', ' = kick button.') + '</p>'
    + dirList(null, true) + '<h3>' + T('Khác biệt theo nhóm vũ khí', 'Per weapon class') + '</h3><ul class="spl">' + diffs + '</ul>';
}
function howto() {
  const k = Hub.lang() === 'en' ? KEYHELP.soloEn : KEYHELP.solo, P = KEYHELP.pad;
  return `<div class="howto"><h3>${T('Điều khiển', 'Controls')}</h3><ul>
  <li>⌨️ ${T('Di chuyển', 'Move')}: <b>${k.move}</b> · ${T('Nhảy (2 lần)', 'Jump (double)')}: <b>${k.jump}</b> · ${T('Đỡ', 'Block')}: <b>${k.block}</b> · ${T('Ngồi', 'Crouch')}: <b>${k.crouch}</b></li>
  <li>${T('Đánh (vũ khí)', 'Attack (weapon)')}: <b>${k.atk}</b> · ${T('Đá', 'Kick')}: <b>${k.kick}</b> · ${T('Đòn nặng (giữ để tụ lực)', 'Heavy (hold to charge)')}: <b>${k.hvy}</b> · ${T('Lướt né', 'Dodge')}: <b>${k.dodge}</b> · ${T('Chiêu', 'Skills')}: <b>${k.skills}</b> · ${T('Nộ Hồn', 'Soul Rage')}: <b>${k.rage}</b></li>
  <li>📱 ${T('Điện thoại: kéo nửa trái để đi (kéo xuống = ngồi, kéo lên + đánh/đá = đòn hất), nút bên phải: ⚔ đánh, 🦶 đá, 💥 đòn nặng, 🛡 đỡ, ➶ lướt, ⤒ nhảy, 4 chiêu và 🔥 Nộ Hồn.', 'Phone: drag the left half to move (drag down = crouch, drag up + attack/kick = launcher); right-hand buttons: ⚔ attack, 🦶 kick, 💥 heavy, 🛡 block, ➶ dodge, ⤒ jump, 4 skills and 🔥 Soul Rage.')}</li>
  <li>🎮 ${T('Tay cầm', 'Gamepad')}: ${P.atk} ${T('đánh', 'attack')}, ${P.kick} ${T('đá', 'kick')}, ${P.hvy} ${T('đòn nặng', 'heavy')}, ${P.jump} ${T('nhảy', 'jump')}, ${P.dodge} ${T('lướt', 'dodge')}, ${P.block} ${T('đỡ', 'block')}, ${T('cần ↓ ngồi, cần ↑ + đánh/đá = đòn hất', 'stick ↓ crouch, stick ↑ + attack/kick = launcher')}, ${T('View / RT / LT / R3 chiêu 1–4', 'View / RT / LT / R3 skills 1–4')}, ${P.rage} ${T('nộ hồn', 'rage')}.</li>
  <li>${T('Nhấn đúp hướng: <b>bước lướt</b>', 'Double-tap a direction: <b>step-dash</b>')} · ${T('Trên không + đòn nặng: <b>bổ xuống</b> (vũ khí nặng: bổ nhào; giữ xuống: lao xuống)', 'In the air + heavy: <b>air slash</b> (heavy weapons: plunge; hold down: dive)')}</li></ul>
  <h3>${T('Tầm đòn: cao · giữa · thấp · bổ', 'Hit levels: high · mid · low · overhead')}</h3><ul class="lvls">
  <li>${lvlTag('rhKick')} <span>${T('Ngồi xuống là <b>lách qua</b> hẳn. Đứng đỡ hay ngồi đỡ đều chặn được.', 'Crouch to <b>duck under</b> it completely. Any guard blocks it.')}</span></li>
  <li>${lvlTag('fKick')} <span>${T('Trúng cả người đang ngồi. Đứng đỡ hay ngồi đỡ đều chặn được.', 'Hits crouchers. Blocked by standing or crouching guard.')}</span></li>
  <li>${lvlTag('lowSlash')} <span>${T('Chỉ <b>ngồi đỡ</b> (giữ đỡ + ngồi) mới chặn được; đứng đỡ vẫn trúng.', 'Only a <b>crouching guard</b> (block + crouch) stops it; a standing guard gets hit.')}</span></li>
  <li>${lvlTag('stepCut')} <span>${T('Đòn bổ từ trên: chỉ <b>đứng đỡ</b> mới chặn được; ngồi đỡ vẫn trúng.', 'Comes from above: only a <b>standing guard</b> stops it; a crouching guard gets hit.')}</span></li>
  <li class="wide">${T('Đỡ hoàn hảo cũng phải đúng tầm. Chiêu, đạn và vụ nổ không có tầm: đỡ kiểu nào cũng được.', 'Perfect parries need the right height too. Skills, projectiles and explosions have no level: any guard works.')}</li></ul>
  ${dirTable()}
  <h3>${T('Đòn riêng theo vũ khí (phím đòn nặng)', 'Weapon-class specials (heavy button)')}</h3><ul class="spl">${['fist', 'dagger', 'spear', 'heavy', 'shield', 'katana'].map((c) => { const X = WSP[c], g = { fist: ['Tay không', 'Unarmed'], dagger: ['Dao găm', 'Dagger'], spear: ['Giáo', 'Spear'], heavy: ['Vũ khí nặng', 'Heavy weapon'], shield: ['Khiên', 'Shield'], katana: ['Đao / kiếm', 'Sword / katana'] }[c];
    return '<li><b>' + T(g[0], g[1]) + '</b>: ' + T(X.k[0], X.k[1]).toLowerCase() + ' = <b>' + T(X.n[0], X.n[1]).toLowerCase() + '</b></li>'; }).join('')}</ul>
  <h3>${T('Mẹo chiến đấu', 'Combat tips')}</h3><ul>
  <li>${T('Đỡ đúng lúc đòn sắp trúng (0,16 giây đầu) sẽ <b>đỡ hoàn hảo</b>: đối thủ bị choáng, bạn được thêm khí.', 'Block right as a hit lands (first 0.16 s) for a <b>perfect parry</b>: the attacker is stunned and you gain ki.')}</li>
  <li>${T('<b>Đánh, đánh, đá</b>: sau ít nhất 2 nhát vũ khí, bấm đá để tung <b>đòn kết</b> hất văng đối thủ.', '<b>Attack, attack, kick</b>: after at least 2 weapon hits, press kick for a <b>finisher</b> that sends the foe flying.')}</li>
  <li>${T('<b>Vật ngã</b>: đi sát vào đối thủ rồi bấm đánh (vừa đi tới vừa đánh). Không đỡ được, nhưng hụt nếu đối thủ đang vung đòn, nhảy hay lướt.', '<b>Throw</b>: walk right up to the foe and press attack while moving in. Unblockable, but it whiffs if they are swinging, airborne or dodging.')}</li>
  <li>${T('<b>Bị quật ngã</b>: bấm lướt để <b>lăn dậy</b> (bất tử ngắn), hoặc bấm nhảy để <b>bật dậy</b> ngay.', '<b>Knocked down</b>: press dodge to <b>roll</b> up (brief i-frames) or jump to <b>quick-rise</b>.')}</li>
  <li>${T('Mỗi vũ khí có nhịp đánh riêng: bấm nhanh không đánh nhanh hơn, vũ khí nặng ra đòn chậm nhưng đau.', 'Each weapon has its own rhythm: mashing does not attack faster; heavy weapons are slow but hit hard.')}</li>
  <li>${T('<b>Phản đòn</b>: đánh trúng lúc đối thủ đang vung đòn gây thêm 30% sát thương và choáng lâu hơn.', '<b>Counter hit</b>: striking a foe mid-swing deals 30% more damage and stuns longer.')}</li>
  <li>${T('<b>Tụ lực</b>: giữ đòn nặng (K / chuột phải / 💥) để gồng, đầy lực thì đòn mạnh gần gấp đôi và xuyên đỡ.', '<b>Charge</b>: hold heavy (K / right mouse / 💥) to wind up; a full charge nearly doubles damage and breaks guard.')}</li>
  <li>${T('<b>Huỷ đòn</b>: vừa đánh trúng thì bấm kỹ năng để tung chiêu ngay, nối combo liền mạch. Combo càng dài sát thương mỗi đòn càng giảm nhẹ.', '<b>Cancel</b>: press a skill right after a hit lands to fire it instantly. Long combos deal slightly less per hit.')}</li>
  <li>${T('Lướt né đúng lúc đòn sắp trúng sẽ <b>né hoàn hảo</b>: thời gian chậm lại, đòn của bạn mạnh hơn 40% trong 2,5 giây và lướt hồi ngay.', 'Dodge right as a hit lands for a <b>perfect dodge</b>: time slows, your hits deal 40% more for 2.5 s and dodge recharges at once.')}</li>
  <li>${T('Thanh <b>nộ</b> (đỏ) đầy dần khi đánh và bị đánh. Đầy thì bấm V / 🔥 để <b>Nộ Hồn</b> 8 giây: sát thương +30%, nhanh hơn, không bị khựng bởi đòn nhẹ.', 'The <b>rage</b> bar (red) fills as you hit and get hit. When full press V / 🔥 for 8 s of <b>Soul Rage</b>: +30% damage, faster, shrugs off light hits.')}</li>
  <li>${T('Giữ đỡ quá lâu sẽ cạn thanh thủ (vàng) và bị phá thủ. Đòn nặng phá thủ nhanh hơn.', 'Blocking too long drains the guard bar (gold) and breaks your guard. Heavy attacks break guards faster.')}</li>
  <li>${T('Chiêu tốn khí (xanh) và có thời gian hồi. Khí tăng dần, tăng nhanh khi đánh trúng hoặc bị đánh.', 'Skills cost ki (blue) and have cooldowns. Ki regenerates, faster when you hit or get hit.')}</li>
  <li>${T('Vũ khí nặng chậm nhưng không bị khựng giữa đòn đập; súng mạnh ở xa nhưng phải nạp đạn.', 'Heavy weapons are slow but keep swinging through light hits; guns rule at range but must reload.')}</li>
  <li>${T('Trùm không bị khựng bởi đòn nhẹ khi đang ra chiêu: hãy né rồi phản đòn.', 'Bosses shrug off light hits while attacking: dodge, then punish.')}</li></ul>
  <div class="row"><button class="btn primary" data-a="tut">🎓 ${T('Học từng bước (Hướng dẫn)', 'Learn step by step (Tutorial)')}</button></div></div>`;
}

// ---------- cài đặt ----------
const seg = (act, cur, opts) => '<div class="seg" role="radiogroup">' + opts.map(([v, l, sub]) => `<button role="radio" aria-checked="${cur === v}" class="${cur === v ? 'on' : ''}" data-a="${act}" data-v="${v}"><b>${l}</b>${sub ? '<small>' + sub + '</small>' : ''}</button>`).join('') + '</div>';
const tgl = (act, on, l, sub) => `<button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" data-a="${act}"><span><b>${l}</b>${sub ? '<small>' + sub + '</small>' : ''}</span><i aria-hidden="true"></i></button>`;
const rng = (key, l, min, max, step, val, fmt) => `<label class="rng"><span><b>${l}</b><output data-o="${key}">${fmt(val)}</output></span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-o="${key}" aria-label="${l}"></label>`;
const pct = (v) => Math.round(v * 100) + '%';
function options(keepY) {
  const C = window.Core || window.HubCore, cs = C && C.settings ? C.settings() : { music: 0.4, sfx: 0.8 };
  const o = S.opt, gm = API.gfxMode ? API.gfxMode() : (o.quality ? 'high' : 'low'), y = keepY ? root.scrollTop : 0;
  const sc = show(hdr(T('Cài đặt', 'Settings')) + `<div class="opts2">
  ${gfx3Sec(false)}
  <section class="og"><h3>${T('Hình ảnh & trợ năng', 'Display & accessibility')}</h3>${r3dOn() ? '' : '<p class="note">' + T('Chất lượng bản 2D', '2D quality') + '</p>'}${seg('gfx', gm, [['auto', T('Tự động', 'Auto'), T('Theo sức máy', 'Adapts to device')], ['high', T('Cao', 'High'), T('Đầy đủ hiệu ứng', 'All effects')], ['low', T('Thấp', 'Low'), T('Mượt cho máy yếu', 'Smooth on low-end')]])}
  ${tgl('nums', o.nums !== 0, T('Số sát thương', 'Damage numbers'), T('Hiện số khi đánh trúng', 'Pop-up numbers on hit'))}
  ${rng('shake', T('Rung màn hình', 'Screen shake'), 0, 1.5, 0.1, o.shake == null ? 1 : o.shake, (v) => (+v ? pct(+v) : T('Tắt', 'Off')))}
  ${tgl('flash', o.flash !== 0, T('Chớp sáng màn hình', 'Screen flashes'), T('Tắt nếu nhạy cảm với ánh chớp (sét, đòn mạnh)', 'Turn off if sensitive to flashing (lightning, big hits)'))}
</section>
  <section class="og"><h3>${T('Âm thanh & ngôn ngữ', 'Audio & language')}</h3>${seg('lang', Hub.lang() === 'en' ? 'en' : 'vi', [['vi', 'Tiếng Việt'], ['en', 'English']])}
  ${rng('music', T('Nhạc', 'Music'), 0, 1, 0.05, cs.music ?? 0.4, pct)}${rng('sfx', T('Hiệu ứng âm thanh', 'Sound effects'), 0, 1, 0.05, cs.sfx ?? 0.8, pct)}
  ${tgl('vib', cs.vibrate !== false, T('Rung máy', 'Vibration'), T('Rung nhẹ khi trúng đòn mạnh (điện thoại)', 'Haptics on heavy hits (phones)'))}</section>

  <section class="og"><h3>${T('Nút cảm ứng', 'Touch buttons')}</h3>
  <div class="tpv"><canvas id="tpv" role="img" aria-label="${T('Xem trước nút cảm ứng', 'Touch button preview')}"></canvas></div>
  ${rng('tbSz', T('Cỡ nút', 'Button size'), 0.8, 1.4, 0.05, API.ctlK ? API.ctlK() : 1, pct)}
  ${rng('tbA', T('Độ đậm', 'Opacity'), 0.3, 1, 0.05, o.tbA || 1, pct)}
  <button class="btn" data-a="treset">↺ ${T('Mặc định', 'Reset')}</button>${ORI && ORI.phone ? tgl('arot', ORI.on, T('Tự xoay ngang', 'Auto landscape'), T('Cầm máy dọc vẫn chơi ngang: game tự xoay, không cần xoay máy', 'Hold the phone upright and still play in landscape: the game rotates itself')) : ''}</section>
  <section class="og wide"><h3>${T('Điều khiển', 'Controls')}</h3><div class="chips"><button class="chip ${!S.opt.aim || S.opt.aim === 'auto' ? 'on' : ''}" data-a="aim" data-v="auto">${T('Tự động (chuột trên máy tính, khoá mục tiêu trên điện thoại)', 'Auto (mouse on PC, target lock on touch)')}</button><button class="chip ${S.opt.aim === 'mouse' ? 'on' : ''}" data-a="aim" data-v="mouse">${T('Theo chuột', 'Follow mouse')}</button><button class="chip ${S.opt.aim === 'lock' ? 'on' : ''}" data-a="aim" data-v="lock">${T('Khoá mục tiêu', 'Target lock')}</button><button class="chip ${S.opt.aim === 'free' ? 'on' : ''}" data-a="aim" data-v="free">${T('Tự chọn hướng', 'Manual facing')}</button></div><p class="note">${T('Theo chuột: nhân vật luôn nhìn về phía con trỏ, đánh và chiêu bay theo hướng đó. Khoá mục tiêu: bấm hoặc chạm vào kẻ địch để chọn (Tab để đổi), đánh và chiêu tự quay về phía nó.', 'Follow mouse: your fighter always faces the cursor. Target lock: click or tap an enemy (Tab cycles); attacks and skills turn toward it.')}</p></section>
  <section class="og wide"><h3>${T('Tên của bạn', 'Your name')}</h3><input id="nm" maxlength="14" value="${esc(S.name || '')}" placeholder="${T('Bạn', 'You')}" aria-label="${T('Tên của bạn', 'Your name')}"></section></div>
  <details class="howto2"><summary>${T('Hướng dẫn & mẹo chiến đấu', 'How to play & combat tips')}</summary>${howto()}</details>
  <h3>${T('Thống kê', 'Stats')}</h3><p class="note">${T('Trận đã chơi', 'Matches')}: ${S.stats.played} · ${T('Thắng', 'Wins')}: ${S.stats.wins} · ${T('Hạ gục', 'KOs')}: ${S.stats.kills} · ${T('Đỡ hoàn hảo', 'Parries')}: ${S.stats.parries} · ${T('Combo cao nhất', 'Best combo')}: ${S.stats.maxCombo}</p>
  <h3>${T('Dữ liệu', 'Data')}</h3><button class="btn danger" data-a="wipe">${T('Xoá toàn bộ tiến trình', 'Erase all progress')}</button>`, 'opts' + (keepY ? ' noan' : ''));
  if (keepY) root.scrollTop = y;
  const nm = sc.querySelector('#nm'); nm.addEventListener('change', () => { S.name = nm.value.trim().slice(0, 14); persist(); });
  const cv = sc.querySelector('#tpv'), draw = () => touchPreview(cv);
  for (const r of sc.querySelectorAll('input[type=range][data-o]')) { const out = sc.querySelector('output[data-o="' + r.dataset.o + '"]'), k = r.dataset.o, f = k === 'shake' ? (v) => (+v ? pct(+v) : T('Tắt', 'Off')) : pct, fillP = () => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); fillP();
    if (k === 'music' || k === 'sfx') { r.addEventListener('input', () => { fillP(); out.textContent = pct(r.value); if (C && C.setSettings) C.setSettings({ [k]: Math.round(+r.value * 100) / 100 }); }); r.addEventListener('change', () => { if (k === 'sfx') sfx('ui'); }); continue; }
    r.addEventListener('input', () => { fillP(); out.textContent = f(r.value); if (k === 'tbSz') { if (API.setCtlK) API.setCtlK(+r.value); draw(); return; } S.opt[k] = Math.round(+r.value * 100) / 100; if (k !== 'shake') { API.touchRelayout && API.touchRelayout(); draw(); } });
    r.addEventListener('change', () => { persist(); if (k === 'shake' && API.scene) API.scene.shake = Math.max(API.scene.shake, 9 * S.opt.shake); }); }
  draw(); addEventListener('resize', draw, { once: true });
}
// xem trước cụm nút cảm ứng góc phải đúng như trong trận (lấy từ bố cục thật)
function touchPreview(c) { if (!c || !c.isConnected) return; const dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth || 300, h = c.clientHeight || 170; c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d');
  API.touchRelayout && API.touchRelayout(); const VW = API.vw(), VH = API.vh(), bs = Touch.btns.filter((b) => b.side === 0 || Touch.sides === 1); if (!bs.length) return;
  let mx = 1e9, my = 1e9; for (const b of bs) { mx = Math.min(mx, b.x - b.r); my = Math.min(my, b.y - b.r); } const sz = API.ctlK ? API.ctlK() : 1, rw = (VW - mx) / sz * 1.3 + 16, rh = (VH - my) / sz * 1.3 + 16, k = Math.min(w / rw, h / rh), ox = VW - w / k, oy = VH - h / k, A = S.opt.tbA || 1;
  x.setTransform(dpr, 0, 0, dpr, 0, 0); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a2420'); g.addColorStop(0.7, '#4a3a30'); g.addColorStop(0.7, '#1c1815'); g.addColorStop(1, '#100e0c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.globalAlpha = A; for (const b of bs) { const px = (b.x - ox) * k, py = (b.y - oy) * k, r = b.r * k; if (px + r < 0 || py + r < 0) continue;
    x.fillStyle = b.id === 'atk' ? 'rgba(120,40,24,0.4)' : 'rgba(10,9,8,0.4)'; x.strokeStyle = b.id === 'atk' ? 'rgba(224,138,110,0.8)' : 'rgba(236,230,218,0.45)'; x.lineWidth = 1; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.stroke();
    if (b.id === 'kick') { drawFoot(x, px + r * 0.04, py + r * 0.02, r * 0.5, '#ece6da'); continue; }
    if (b.id[0] === 's') { x.fillStyle = '#ece6da'; x.font = '700 ' + (r * 0.7 | 0) + 'px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(String(+b.id[1] + 1), px, py + r * 0.25); } else drawTouchGlyph(x, b.id, px, py, r); }
  x.globalAlpha = 1; }
// [w33] đồ họa 3D (mặc định khi máy có WebGL2) hay 2D cổ điển + bậc chất lượng 3D + hiện FPS. core (main.js) đọc S.opt.r3d / S.opt.q3.
const Q3 = [['auto', 'Tự động', 'Auto', 'Theo sức máy', 'Adapts'], ['thap', 'Thấp', 'Low', 'Máy yếu', 'Low-end'], ['vua', 'Vừa', 'Medium', 'Cân bằng', 'Balanced'], ['cao', 'Cao', 'High', 'Bóng đổ nét', 'Sharp shadows'], ['sieu', 'Siêu', 'Ultra', 'Máy mạnh', 'High-end']];
const has3D = () => (API.r3d ? !!API.r3d().can : API.has3D ? API.has3D() : (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })());
const r3dV = () => { const v = S.opt.r3d; return v === '3d' || v === 1 ? '3d' : v === '2d' || v === 0 ? '2d' : 'auto'; }; // core: S.opt.r3d = 'auto'|'3d'|'2d'
const r3dOn = () => has3D() && r3dV() !== '2d';
const setR3d = (v) => { if (API.setR3d) API.setR3d(v); else { S.opt.r3d = v; persist(); } };
// luật đánh của bộ 3D (core: S.opt.st3 'auto'|1|0, side3 / par3 / face3 1|0)
const R3 = [['st3', 'Thể lực', 'Stamina', 'Đánh, né, đỡ đều tốn sức; cạn là hụt hơi', 'Attacks, dodges and blocks cost stamina'], ['side3', 'Lách ngang', 'Sidestep', 'Bước sang bên tránh đòn thẳng và đạn', 'Step aside to dodge straight hits and bullets'], ['par3', 'Gạt đòn', 'Parry', 'Đỡ đúng lúc làm đối thủ choáng', 'Well-timed block stuns the attacker'], ['face3', 'Luôn nhìn đối thủ', 'Always face foe', 'Tự quay mặt về phía đối thủ', 'Auto-turn toward your opponent']];
const R3K = { st3: 'st', side3: 'side', par3: 'par', face3: 'face' };
const r3On = (k) => { const v = S.opt[k]; if (v === 0 || v === 1) return !!v; const R = API.r3d && API.r3d().rules; return R ? !!R[R3K[k]] : k !== 'st3'; }; // chưa chọn = "tự động" theo chế độ (core rulesFor)
const setRule = (k, on) => { if (API.setRule3) API.setRule3(k, on); else { S.opt[k] = on ? 1 : 0; persist(); } };
const LOOK3 = [['vohiep', 'Võ hiệp hoàng hôn', 'Dusk wuxia', 'Nắng chiều, màu ấm', 'Warm sunset light'], ['muc', 'Thủy mặc', 'Ink wash', 'Nét mực, giấy dó', 'Brush ink on paper']];
function gfx3Sec(pz) { const ok = has3D(), on = r3dOn(), q = S.opt.q3 || 'auto', a = pz ? 'data-p=' : 'data-a=';
  const sg = (act, cur, opts) => seg(act, cur, opts).replace(/data-a=/g, a);
  return `<section class="og gfx3"><h3>${T('Đồ họa', 'Graphics')}</h3>${sg(pz ? 'pr3d' : 'r3d', ok ? r3dV() : '2d', [['auto', T('Tự động', 'Auto'), ok ? T('3D nếu máy chạy mượt', '3D when smooth') : T('Máy chưa có WebGL2', 'No WebGL2')], ['3d', T('Đồ họa 3D', '3D graphics'), T('Võ đài 3D, ánh sáng thật', '3D arena, real lighting')], ['2d', T('2D cổ điển', 'Classic 2D'), T('Nhẹ nhất, như bản gốc', 'Lightest, the original look')]])}
  ${on ? sg(pz ? 'pq3' : 'q3', q, Q3.map(([id, vi, en, dv, de]) => [id, T(vi, en), pz ? '' : T(dv, de)])) : ''}
  ${on ? sg(pz ? 'plk3' : 'lk3', S.opt.look3 || 'vohiep', LOOK3.map(([id, vi, en, dv, de]) => [id, T(vi, en), pz ? '' : T(dv, de)])) : ''}
  ${on ? R3.map(([k, vi, en, dv, de]) => tgl((pz ? 'pr3_' : 'r3_') + k, r3On(k), T(vi, en) + (S.opt[k] == null ? ' <em class="auto">' + T('tự động', 'auto') + '</em>' : ''), pz ? '' : T(dv, de)).replace(/data-a=/g, a)).join('') + (pz ? '' : '<button class="btn" data-a="r3auto">↺ ' + T('Luật theo chế độ (mặc định)', 'Rules by mode (default)') + '</button>') : ''}
  ${pz ? '' : tgl('fps', !!S.opt.fps, T('Hiện FPS', 'Show FPS'), on ? T('Số khung hình / giây, lượt vẽ và bậc chất lượng 3D', 'Frame rate, draw calls and 3D quality tier') : T('Đo tốc độ khung hình', 'Frame-rate counter'))}</section>`; }
handlers.r3d = (v) => { if (v !== '2d' && !has3D()) { Hub.toast(T('Máy này chưa hỗ trợ đồ họa 3D (WebGL2)', 'This device has no 3D support (WebGL2)')); sfx('err'); return; } setR3d(v); options(true); };
for (const [k] of R3) handlers['r3_' + k] = () => { setRule(k, !r3On(k)); options(true); };
handlers.r3auto = () => { for (const [k] of R3) { if (API.setRule3) API.setRule3(k, 'auto'); else delete S.opt[k]; } persist(); options(true); };
handlers.lk3 = (v) => { S.opt.look3 = v; persist(); if (API.setLook3) API.setLook3(v); options(true); };
handlers.q3 = (v) => { if (API.setQ3) API.setQ3(v); else { S.opt.q3 = v; persist(); } options(true); };
handlers.gfx = (v) => { if (API.setGfx) API.setGfx(v); else API.setQuality(v === 'low' ? 0 : 1); options(true); };
handlers.nums = () => { S.opt.nums = S.opt.nums === 0 ? 1 : 0; persist(); options(true); };
handlers.treset = () => { S.opt.tbA = 1; persist(); if (API.setCtlK) API.setCtlK(1); API.touchRelayout && API.touchRelayout(); options(true); };
handlers.aim = (v) => { S.opt.aim = v; persist(); options(true); };
const ORI = window.ChOrient;
handlers.arot = () => { if (ORI) ORI.on = !ORI.on; options(true); };
handlers.fps = () => { S.opt.fps = !S.opt.fps; persist(); options(true); };
handlers.flash = () => { S.opt.flash = S.opt.flash === 0 ? 1 : 0; persist(); options(true); };
handlers.vib = () => { const C = window.Core || window.HubCore; if (C && C.setSettings) C.setSettings({ vibrate: !(C.settings().vibrate !== false) }); options(true); };
handlers.lang = (v) => { const C = window.Core || window.HubCore; if (C && C.setSettings) C.setSettings({ lang: v }); options(true); };
let wipeArm = 0;
handlers.wipe = (v, el) => { if (Date.now() - wipeArm > 4000) { wipeArm = Date.now(); el.textContent = T('Bấm lần nữa để xoá vĩnh viễn', 'Tap again to erase permanently'); return; } Hub.set('save', null); location.reload(); };

// ---------- tạm dừng (lớp phủ trong trận) ----------
// Thay thẻ tạm dừng mặc định của Hub bằng bảng đầy đủ: tiếp tục / đấu lại / về menu bên trái, bên phải các thẻ Bộ đòn · Chiêu · Điều khiển · Cài đặt nhanh.
// Nút của Hub giữ data-a="resume|restart|exit" để Hub tự xử lý (bàn phím Esc, tay cầm A vẫn tiếp tục như cũ); nút riêng dùng data-p và chặn nổi bọt.
let pzTab = 'moves';
const TIPS = [['Đỡ đúng lúc đòn sắp trúng để đỡ hoàn hảo: kẻ địch choáng, bạn được thêm khí.', 'Block right as a hit lands for a perfect parry: the attacker is stunned and you gain ki.'],
  ['Đòn thấp chỉ chặn được khi ngồi đỡ; đòn bổ chỉ chặn được khi đứng đỡ.', 'Lows need a crouching guard; overheads need a standing guard.'],
  ['Đánh, đánh, đá: sau 2 nhát vũ khí bấm đá để tung đòn kết hất văng.', 'Attack, attack, kick: after two weapon hits, kick for a launching finisher.'],
  ['Lướt né đúng lúc đòn sắp trúng: thời gian chậm lại, đòn của bạn mạnh hơn 40%.', 'Dodge right as a hit lands: time slows and your hits deal 40% more.'],
  ['Đánh trúng lúc đối thủ đang vung đòn là phản đòn: thêm 30% sát thương.', 'Hitting a foe mid-swing is a counter hit: 30% more damage.'],
  ['Bị quật ngã: bấm lướt để lăn dậy, bấm nhảy để bật dậy ngay.', 'Knocked down: dodge to roll up, jump to quick-rise.'],
  ['Vừa đánh trúng thì bấm chiêu để huỷ đòn, nối combo liền mạch.', 'Press a skill right after a hit lands to cancel into it.'],
  ['Giữ đòn nặng để tụ lực: đầy lực thì phá thủ và mạnh gần gấp đôi.', 'Hold heavy to charge: a full charge breaks guard and nearly doubles damage.']];
function pzSettings() { const o = S.opt, gm = API.gfxMode ? API.gfxMode() : (o.quality ? 'high' : 'low'), C = window.Core || window.HubCore, cs = C && C.settings ? C.settings() : { music: 0.4, sfx: 0.8 };
  const r = (k, l, min, max, st, v, f) => `<label class="rng"><span><b>${l}</b><output data-po="${k}">${f(v)}</output></span><input type="range" min="${min}" max="${max}" step="${st}" value="${v}" data-po="${k}" aria-label="${l}"></label>`;
  return `<div class="pz-set">${gfx3Sec(true)}${Touch.on || (window.Hub && Hub.isTouch) ? r('ctlK', T('Cỡ nút cảm ứng', 'Touch button size'), 0.8, 1.4, 0.05, API.ctlK ? API.ctlK() : 1, pct) : ''}${seg('pgfx', gm, [['auto', T('Tự động', 'Auto')], ['high', T('Cao', 'High')], ['low', T('Thấp', 'Low')]]).replace(/data-a=/g, 'data-p=')}
  ${r('music', T('Nhạc', 'Music'), 0, 1, 0.05, cs.music ?? 0.4, pct)}${r('sfx', T('Hiệu ứng âm thanh', 'Sound effects'), 0, 1, 0.05, cs.sfx ?? 0.8, pct)}
  ${r('shake', T('Rung màn hình', 'Screen shake'), 0, 1.5, 0.1, o.shake == null ? 1 : o.shake, (v) => (+v ? pct(+v) : T('Tắt', 'Off')))}
  ${tgl('pnums', o.nums !== 0, T('Số sát thương', 'Damage numbers')).replace('data-a=', 'data-p=')}${tgl('pflash', o.flash !== 0, T('Chớp sáng màn hình', 'Screen flashes'), T('Tắt nếu nhạy cảm với ánh chớp', 'Turn off if sensitive to flashing')).replace('data-a=', 'data-p=')}
  ${navigator.vibrate ? tgl('pvib', cs.vibrate !== false, T('Rung máy', 'Vibration')).replace('data-a=', 'data-p=') : ''}${tgl('pfps', !!o.fps, T('Hiện FPS', 'Show FPS')).replace('data-a=', 'data-p=')}${ORI && ORI.phone ? tgl('parot', ORI.on, T('Tự xoay ngang', 'Auto landscape'), T('Cầm máy dọc vẫn chơi ngang', 'Play landscape while holding the phone upright')).replace('data-a=', 'data-p=') : ''}</div>`; }
function pzSkills(f) { const ids = (f && f.skills || []).filter((id) => SKILL[id]); if (!ids.length) return '<p class="note">' + T('Bộ đồ này không mang chiêu.', 'This loadout has no skills.') + '</p>';
  const keys = (Hub.lang() === 'en' ? KEYHELP.soloEn : KEYHELP.solo).skills.split(' ').filter((k) => /^[A-Z]$/.test(k));
  return '<ul class="pz-sk">' + ids.map((id, i) => { const k = SKILL[id], lv = f.slv && f.slv[id] || 1; return `<li style="--c:${k.c || '#ece6da'}"><span class="pz-si">${skI(k)}</span><span class="pz-st"><b>${esc(L(k))}${lv > 1 ? ' <em>Lv ' + lv + '</em>' : ''}</b><small>${esc(L({ vi: k.d, en: k.de }))}</small></span><span class="pz-sm"><kbd>${Touch.on ? i + 1 : (keys[i] || i + 1)}</kbd><small>${k.cost} ${T('khí', 'ki')} · ${k.cd}s</small></span></li>`; }).join('') + '</ul>'; }
function pzControls() { const k = Hub.lang() === 'en' ? KEYHELP.soloEn : KEYHELP.solo, P = KEYHELP.pad;
  const row = (l, a, b) => `<tr><th>${l}</th><td>${esc(a)}</td><td>${esc(b)}</td></tr>`;
  // [w28] cách chơi: đoạn cơ bản về chiến đấu (game.json help, đoạn 2) trước bảng phím
  const M = (window.Hub && Hub.meta) || {}, h = String((Hub.lang() === 'en' && M.help_en) || M.help || '').split(/\n\s*\n/)[1] || '';
  return `${h ? '<p class="note pz-how">' + esc(h.trim()) + '</p>' : ''}<table class="pz-keys"><thead><tr><th></th><th>${T('Bàn phím', 'Keyboard')}</th><th>${T('Tay cầm', 'Gamepad')}</th></tr></thead><tbody>
  ${row(T('Di chuyển', 'Move'), k.move, P.move)}${row(T('Nhảy', 'Jump'), k.jump, P.jump)}${row(T('Đỡ', 'Block'), k.block, P.block)}${row(T('Ngồi', 'Crouch'), k.crouch, P.crouch)}
  ${row(T('Đánh', 'Attack'), k.atk, P.atk)}${row(T('Đá', 'Kick'), k.kick, P.kick)}${row(T('Đòn nặng', 'Heavy'), k.hvy, P.hvy)}${row(T('Lướt né', 'Dodge'), k.dodge, P.dodge)}${row(T('Chiêu 1–4', 'Skills 1–4'), k.skills, P.skills)}${row(T('Nộ Hồn', 'Soul Rage'), k.rage, P.rage)}</tbody></table>
  ${Touch.on ? '<p class="note">' + T('Cảm ứng: kéo nửa trái để đi (kéo xuống = ngồi, kéo lên + đánh/đá = đòn hất); nút bên phải: đánh, đá, đòn nặng, đỡ, lướt, nhảy, 4 chiêu và Nộ Hồn.', 'Touch: drag the left half to move (down = crouch, up + attack/kick = launcher); right-hand buttons: attack, kick, heavy, block, dodge, jump, 4 skills and Soul Rage.') + '</p>' : ''}`; }
function pzBody(info) { const f = info.f, w = f && f.w ? (WEAPON[f.w.id] || f.w) : null;
  if (pzTab === 'skills') return pzSkills(f);
  if (pzTab === 'keys') return pzControls();
  if (pzTab === 'set') return pzSettings();
  return w ? `<div class="pz-w"><img alt="" src="${weaponThumb(w.id)}"><span><small>${T('Vũ khí', 'Weapon')}</small><b>${esc(L(w))}</b></span></div>${wSpecial(w)}${dirList(w, !Touch.on)}` : ''; }
function pzRender(ov, info) {
  const tabs = [['moves', T('Bộ đòn', 'Move list'), 'sword'], ['skills', T('Chiêu', 'Skills'), 'flame'], ['keys', T('Cách chơi', 'How to play'), 'pad'], ['set', T('Cài đặt', 'Settings'), 'sliders']];
  const tip = TIPS[info.tip % TIPS.length], st = info.stats;
  ov.innerHTML = deEmoji(`<div class="pz" role="dialog" aria-modal="true" aria-label="${T('Tạm dừng', 'Paused')}"><div class="pz-l">
    <div class="pz-k"><i class="pz-pi" aria-hidden="true"></i>${T('Tạm dừng', 'Paused')}</div><h2>${esc(info.title)}</h2>${info.sub ? '<p class="pz-sub">' + esc(info.sub) + '</p>' : ''}
    ${st ? '<div class="pz-stats"><div><b>' + Math.round(st.dealt) + '</b><small>' + T('Gây ra', 'Dealt') + '</small></div><div><b>' + Math.round(st.taken) + '</b><small>' + T('Nhận', 'Taken') + '</small></div><div><b>' + (st.combo || 0) + '</b><small>' + T('Combo', 'Combo') + '</small></div></div>' : ''}
    <nav class="pz-menu"><button class="pz-b pri" data-a="resume">${gl('play')}<span>${T('Tiếp tục', 'Resume')}</span><kbd>Esc</kbd></button>
    ${info.retry ? '<button class="pz-b" data-a="restart">' + gl('retry') + '<span>' + (info.kind === 'tut' ? T('Làm lại bài', 'Restart lesson') : T('Đấu lại', 'Restart')) + '</span></button>' : ''}
    <button class="pz-b dsq-menu" data-p="menu">${gl('home')}<span>${T('Về menu', 'Main menu')}</span></button>
    ${info.inFrame ? '<button class="pz-b" data-a="exit">' + gl('exit') + '<span>' + T('Thoát game', 'Exit game') + '</span></button>' : ''}</nav>
    ${info.rk ? '<p class="dsq-warn pz-warn" role="note">' + svgIcon('warn', 'ie') + ' ' + T('Trận xếp hạng: thoát sẽ tính thua', 'Ranked match: leaving counts as a loss') + '</p>' : ''}
    <p class="pz-tip"><b>${T('Mẹo', 'Tip')}</b> ${esc(T(tip[0], tip[1]))}</p></div>
    <div class="pz-r"><nav class="pz-tabs" role="tablist">${tabs.map(([k, l, g]) => `<button role="tab" aria-selected="${pzTab === k}" class="${pzTab === k ? 'on' : ''}" data-p="tab" data-v="${k}">${gl(g)}<span>${l}</span></button>`).join('')}</nav>
    <div class="pz-body" role="tabpanel">${pzBody(info)}</div></div></div>`);
  for (const r of ov.querySelectorAll('input[type=range][data-po]')) { const k = r.dataset.po, out = ov.querySelector('output[data-po="' + k + '"]'), fmt = k === 'shake' ? (v) => (+v ? pct(+v) : T('Tắt', 'Off')) : pct, fillP = () => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); fillP();
    r.addEventListener('input', () => { fillP(); out.textContent = fmt(r.value); const v = Math.round(+r.value * 100) / 100; if (k === 'shake') S.opt.shake = v; else if (k === 'ctlK') { if (API.setCtlK) API.setCtlK(v); } else { const C = window.Core || window.HubCore; if (C && C.setSettings) C.setSettings({ [k]: v }); } });
    r.addEventListener('change', () => { persist(); if (k === 'sfx') sfx('ui'); }); }
}
function pauseMenu(ov, info) {
  ov.classList.add('dsq-pause'); pzRender(ov, info);
  ov.addEventListener('click', (e) => { const a = e.target.closest('[data-p]'); if (!a || !ov.contains(a)) return; e.stopPropagation(); const p = a.dataset.p, o = S.opt; sfx('ui');
    if (p === 'menu') { if (info.rk && Date.now() - (info.arm || 0) > 4000) { info.arm = Date.now(); a.classList.add('dsq-arm'); a.querySelector('span').textContent = T('Bấm lần nữa: bỏ trận = THUA', 'Tap again: forfeit = LOSS'); return; } info.onMenu(); return; }
    if (p === 'tab') pzTab = a.dataset.v;
    else if (p === 'pgfx') { if (API.setGfx) API.setGfx(a.dataset.v); }
    else if (p === 'pr3d') { const v = a.dataset.v; if (v !== '2d' && !has3D()) { Hub.toast(T('Máy này chưa hỗ trợ đồ họa 3D (WebGL2)', 'This device has no 3D support (WebGL2)')); return; } setR3d(v); }
    else if (p.startsWith('pr3_')) { const k = p.slice(4); setRule(k, !r3On(k)); }
    else if (p === 'pq3') { if (API.setQ3) API.setQ3(a.dataset.v); }
    else if (p === 'plk3') { o.look3 = a.dataset.v; if (API.setLook3) API.setLook3(a.dataset.v); }
    else if (p === 'pnums') o.nums = o.nums === 0 ? 1 : 0;
    else if (p === 'pflash') o.flash = o.flash === 0 ? 1 : 0;
    else if (p === 'pfps') o.fps = !o.fps;
    else if (p === 'parot' && ORI) ORI.on = !ORI.on;
    else if (p === 'pvib') { const C = window.Core || window.HubCore; if (C && C.setSettings) C.setSettings({ vibrate: !(C.settings().vibrate !== false) }); }
    persist(); const y = ov.querySelector('.pz-body') ? ov.querySelector('.pz-body').scrollTop : 0; pzRender(ov, info); const nb = ov.querySelector('.pz-body'); if (nb && p !== 'tab') nb.scrollTop = y;
    const f = ov.querySelector(p === 'tab' ? '.pz-tabs .on' : '[data-p="' + p + '"]'); if (f) try { f.focus({ preventScroll: true, focusVisible: e.detail === 0 }); if (e.detail !== 0) f.blur(); } catch (err) { /* */ } }, true);
  const b = ov.querySelector('.pz-b.pri'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* */ }
}

// ---------- kết quả ----------
function result(r) {
  const s = r.stats || {}; const stars = r.stars != null ? '<div class="stars" aria-label="' + r.stars + '/3">' + [0, 1, 2].map((i) => '<i class="' + (i < r.stars ? 'on' : '') + '" style="--d:' + (0.25 + i * 0.15) + 's">★</i>').join('') + '</div>' : '';
  const stat = (v, l) => '<div><b data-n="' + (+v || 0) + '">' + (RM ? v : 0) + '</b><small>' + l + '</small></div>';
  // đánh giá trận: theo tỉ lệ sát thương gây ra / nhận, cộng điểm đỡ hoàn hảo và combo (chỉ để tham khảo, không ảnh hưởng thưởng)
  const dl = s.dealt || 0, tk = s.taken || 0, sc = r.win ? dl / Math.max(1, dl + tk) + Math.min(0.12, (s.parries || 0) * 0.03) + Math.min(0.08, (s.combo || 0) * 0.006) : 0;
  const grade = r.kind === 'duo' || !(dl + tk) ? '' : !r.win ? 'D' : sc >= 0.9 ? 'S' : sc >= 0.75 ? 'A' : sc >= 0.6 ? 'B' : 'C';
  const tm = s.time ? Math.floor(s.time / 60) + ':' + String(s.time % 60).padStart(2, '0') : '';
  const meta = [tm && T('Thời gian ', 'Time ') + tm, s.kills > 1 && T('Hạ ', 'KOs ') + s.kills].filter(Boolean).join(' · ');
  const rw = [];
  if (r.gold) rw.push('<div class="reward gold">' + coin() + '<b>+' + r.gold.toLocaleString() + '</b></div>');
  if (r.unlock) rw.push('<div class="reward unlock r-' + rar(r.unlock.it)[0] + '"><span class="cv">' + icon(r.unlock.k, r.unlock.it) + '</span><span><small>' + T('Mở khoá', 'Unlocked') + '</small><b>' + esc(L(r.unlock.it)) + '</b></span></div>');
  // phần thưởng chiến dịch đã có sẵn → đổi ra vàng (main.js: res.dupe = { k, id, it, gold })
  if (r.dupe && r.dupe.it) rw.push('<div class="reward unlock dupe r-' + rar(r.dupe.it)[0] + '"><span class="cv">' + icon(r.dupe.k, r.dupe.it) + '</span><span><small>' + T('Đã có', 'Already owned') + '</small><b>' + esc(L(r.dupe.it)) + ' → +' + (r.dupe.gold || 0).toLocaleString() + ' ' + coin() + '</b></span></div>');
  if (r.rank) rw.push('<div class="reward rk" style="--c:' + TIERS[r.rank.tier].c + '"><span><small>' + esc(L(TIERS[r.rank.tier])) + (r.rank.up ? ' · ' + T('LÊN HẠNG!', 'PROMOTED!') : '') + '</small><b>' + r.rank.pts + ' ' + T('điểm', 'pts') + ' (' + (r.rank.d >= 0 ? '+' : '') + r.rank.d + ')</b></span></div>');
  // thành tựu vừa mở trong trận (progression.matchEnd → r.prog.ach): mỗi cái một ô thưởng
  const ach = (r.prog && Array.isArray(r.prog.ach) ? r.prog.ach : []).filter((a) => a && a.tr), lg = Hub.lang() === 'en' ? 'en' : 'vi', QC = ['#bdb8ae', '#8eaec2', '#a596c0', '#cdb27a'];
  for (const a of ach.slice(0, 4)) { const tt = a.title && TITLE_DB[a.title], tc = tt ? tt.c || QC[tt.q || 0] : '';
    rw.push('<div class="reward ach"><span class="aic" aria-hidden="true">' + (a.tr.ic || '🏅') + '</span><span><small>' + T('Thành tựu', 'Achievement') + ' · ' + ['I', 'II', 'III', 'IV', 'V'][a.i] + (a.gold ? ' · ' + coin() + '+' + a.gold.toLocaleString() : '') + '</small><b>' + esc(trackText(a.tr, a.i, lg)) + '</b>' + (tt ? '<small>' + T('Danh hiệu ', 'Title ') + '<em style="--c2:' + tc + '">«' + esc(L(tt)) + '»</em></small>' : '') + '</span></div>'); }
  if (ach.length > 4) rw.push('<div class="reward ach"><span class="aic" aria-hidden="true">🏅</span><span><small>' + T('Thành tựu', 'Achievements') + '</small><b>+' + (ach.length - 4) + ' ' + T('nữa', 'more') + '</b></span></div>');
  if (r.loot && r.loot.length) rw.push(lootHTML(r.loot)); // trang bị rơi (gear.js)
  if (r.star) rw.push('<div class="reward"><span><small>' + T('Thông thạo', 'Mastery') + '</small><b>★ +1</b></span></div>');
  const rs = show(`<div class="res ${r.win ? 'win' : 'lose'}">${r.win && r.kind !== 'duo' ? '<canvas class="rpv" role="img" aria-label="' + T('Võ sĩ của bạn', 'Your fighter') + '"></canvas>' : ''}<div class="kicker">${r.win ? T('Kết quả trận đấu', 'Match result') : T('Hãy thử lại', 'Try again')}</div><h1>${esc(r.title)}</h1>${r.score ? '<div class="score">' + r.score + '</div>' : ''}${stars}${modeRes(r)}
  <div class="stats">${stat(Math.round(s.dealt || 0), T('Sát thương gây ra', 'Damage dealt'))}${stat(Math.round(s.taken || 0), T('Sát thương nhận', 'Damage taken'))}${stat(s.combo || 0, T('Combo cao nhất', 'Best combo'))}${stat(s.parries || 0, T('Đỡ hoàn hảo', 'Parries'))}${r.kind === 'surv' || r.kind === 'squad' ? stat(s.kills || 0, T('Hạ gục', 'KOs')) : ''}</div>
  ${rw.length ? '<div class="rewards">' + rw.join('') + '</div>' : ''}${r.best != null ? '<p class="note">' + T('Kỷ lục: ', 'Best: ') + r.best + '</p>' : ''}
  <div class="row">${r.tw ? (r.win ? '<button class="btn primary" data-a="twgo" data-v="' + r.tw.next + '">' + T('Tầng tiếp ▶', 'Next floor ▶') + '</button><button class="btn" data-a="rretry">' + T('Đấu lại', 'Rematch') + '</button>' : '<button class="btn primary" data-a="rretry">' + T('Đấu lại', 'Rematch') + '</button><button class="btn" data-a="gear" data-v="camp">' + gl('gift') + T('Bảo khố', 'Armory') + '</button>') + '<button class="btn" data-a="tower">' + T('Tháp', 'Tower') + '</button><button class="btn" data-a="rmenu">Menu</button>' : r.kind === 'exp' ? '<button class="btn primary" data-a="exp">' + T('Viễn chinh mới', 'New expedition') + '</button><button class="btn" data-a="gear" data-v="exp">' + gl('gift') + T('Bảo khố', 'Armory') + '</button><button class="btn" data-a="rmenu">Menu</button>' : `${r.kind === 'camp' && r.win ? '<button class="btn primary" data-a="rnext">' + T('Trận tiếp ▶', 'Next ▶') + '</button>' : ''}<button class="btn ${r.kind === 'camp' && r.win ? '' : 'primary'}" data-a="rretry">${T('Đấu lại', 'Rematch')}</button>${r.kind === 'camp' || r.kind === 'rank' ? '<button class="btn" data-a="gear" data-v="' + (r.kind === 'camp' ? 'camp' : 'rank') + '">' + gl('gift') + T('Bảo khố', 'Armory') + '</button>' : ['solo', 'squad', 'surv', 'boss'].includes(r.kind) && !r.chal ? '<button class="btn" data-a="rgear" data-v="' + r.kind + '">' + gl('load') + T('Đổi trang bị', 'Change gear') + '</button>' : ''}${r.chal ? '<button class="btn" data-a="chal">' + T('Thử thách', 'Challenges') + '</button>' : ''}<button class="btn" data-a="${r.kind === 'camp' ? 'camp' : 'rmenu'}">${r.kind === 'camp' ? T('Bản đồ chiến dịch', 'Campaign map') : 'Menu'}</button>`}</div>
  ${!r.win && r.kind !== 'duo' ? (() => { const tp = TIPS[Math.floor(Math.random() * TIPS.length)]; return '<p class="rtip"><b>' + T('Mẹo', 'Tip') + '</b> ' + esc(T(tp[0], tp[1])) + '</p>'; })() : ''}</div>`, 'result');
  if (grade) { const h = rs.querySelector('.res h1'); if (h) h.insertAdjacentHTML('afterend', '<div class="grade g-' + grade + '" title="' + T('Đánh giá', 'Rating') + '"><small>' + T('Đánh giá', 'Rating') + '</small><b>' + grade + '</b></div>'); }
  if (meta) { const st = rs.querySelector('.stats'); if (st) st.insertAdjacentHTML('afterend', '<p class="rmeta">' + meta + '</p>'); }
  // số liệu đếm lên (0 → giá trị) trong ~0.7 giây
  if (!RM) { const els = [...rs.querySelectorAll('.stats b[data-n]')], t0 = performance.now(); const tick = (now) => { const u = Math.min(1, (now - t0 - 250) / 700), e = u <= 0 ? 0 : 1 - Math.pow(1 - u, 3); for (const el of els) el.textContent = Math.round(+el.dataset.n * e); if (u < 1 && el0.isConnected) requestAnimationFrame(tick); }; const el0 = rs; requestAnimationFrame(tick); }
  const rc = rs.querySelector('.rpv'); if (rc) preview(rc, pvSpec(r.kind === 'camp' || r.kind === 'rank' ? validLoad(S.loadP, true) : S.load), { weaponOnly: true });
}
handlers.rnext = () => API.next();
handlers.rretry = () => API.retry();
handlers.rmenu = () => API.menu();
// thua/thắng xong đổi đồ ngay (ít bước): xong quay lại màn thiết lập của chế độ đó để vào trận tiếp
handlers.rgear = (v) => { if (v === 'camp') loadout({ prog: true, back: () => campaign() }); else { setupKind = v; loadout({ who: 1, back: () => setup(v) }); } };

// ---------- cửa hàng (phiêu lưu) ----------
let shopO = null;
function shop(o) {
  shopO = o; const items = o.items().map((it, i) => { const k = it.it ? (WEAPON[it.it.id] === it.it ? 'w' : 's') : ''; return `<div class="card shopi ${it.done ? 'on' : ''}${it.it ? cardAttr(k, it.it) : ' r-c'}"><span class="cv">${it.icon}</span><span class="ct">${it.it ? '<span class="cm">' + rarTag(it.it) + '</span>' : ''}<b>${esc(it.name)}</b><small>${it.desc}</small>${it.it && k && !it.done ? cmpHTML(k, it.it, refOf(k, it.it, S.loadP)) : ''}</span><button class="btn ${it.can && !it.done ? 'primary' : ''}" data-a="sbuy" data-v="${i}" ${it.done ? 'disabled' : ''}>${String(it.label).replace('💰 ', coin())}</button></div>`; }).join('');
  show(hdr(o.title, 'sclose') + `<p class="note">${o.note || ''}</p><div class="grid wide">${items || '<p class="note">' + T('Đã mua hết.', 'Sold out.') + '</p>'}</div><div class="row"><button class="btn" data-a="sclose">${esc(o.leave || T('Rời cửa hàng', 'Leave shop'))}</button>${o.equip ? '<button class="btn" data-a="sequip">' + gl('load') + T('Thay trang bị', 'Change loadout') + '</button>' : ''}</div>`, 'shop');
}
handlers.sbuy = (v) => { const it = shopO.items()[+v]; if (it && it.open) { sfx('ui'); it.open(); return; } if (!it || it.done) return; if (!it.can) { sfx('err'); Hub.toast(it.why || T('Không đủ vàng', 'Not enough gold')); return; } it.buy(); sfx('buy'); persist(); shop(shopO); };
handlers.sclose = () => { const o = shopO; shopO = null; UI.hide(); o && o.close && o.close(); };
handlers.sequip = () => { const o = shopO; loadout({ prog: true, back: () => shop(o) }); };
// gom hàng trong cửa hàng: nhiều bản của cùng một loại → 1 dòng, bấm vào mở danh sách con
function gshop(kind, build, parent) { const list = build(), out = [], seen = new Set();
  for (const x of list) { if (!x.it) { out.push(x); continue; } const k = gkey(kind, x.it); if (seen.has(k)) continue; seen.add(k); const rows = list.filter((y) => y.it && gkey(kind, y.it) === k); if (rows.length === 1) { out.push(x); continue; }
    const nOwn = rows.filter((y) => y.done).length, nm = groupName(kind, groupList(kind, k));
    out.push({ icon: x.icon, it: x.it, name: nm + ' · ' + rows.length + T(' bản', ' versions'), desc: (kind === 'w' ? wStats(x.it) : kind === 's' ? sStats(x.it) : '') + '<br>' + vdots(rows.map((y) => y.it)) + '<br>' + T('Đã có ', 'Owned ') + nOwn + '/' + rows.length, label: T('Xem ▸', 'View ▸'), can: true, open: () => { const P = parent(); shop({ title: P.title + ' · ' + nm, note: P.note, items: () => build().filter((y) => y.it && gkey(kind, y.it) === k), close: () => shop(P) }); } }); }
  return out; }
export { esc, icon, regionName, wStats, sStats, statTxt, inspTxt, gshop };
modesInit({ show, hdr, esc, coin, gl, L, loadChip, handlers, setup, loadout, weaponThumb, mthImg, mapThumb });
const XCTX = { show, hdr, esc, coin, gl, L, loadChip, handlers, setup, loadout, weaponThumb, validLoad, result: (r) => result(r), gearName, mthImg, mapThumb };
export const UIC = XCTX; gearInit(XCTX); expInit(XCTX); // UIC: online.js (màn phòng chơi online) dùng chung bộ dựng màn; // modeui.js thay màn Chiến dịch / Đấu trùm / Xếp hạng, thêm Thử thách

// ---------- điều hướng menu bằng phím mũi tên / tay cầm (W14) ----------
// Mũi tên: chuyển tiêu điểm theo không gian (phần tử gần nhất theo hướng); Enter/Space/A: bấm; Esc/Backspace/B: lùi một màn; Q/E, [ ], LB/RB: đổi thẻ (tab).
const navScope = () => { const pz = document.querySelector('.hub-ov.dsq-pause'); if (pz && pz.isConnected && getComputedStyle(pz).display !== 'none') return pz; if (root.hidden || !root.firstChild) return null; return root.querySelector('.sheetbg') || root; };
const navVis = (e) => { if (e.disabled || e.closest('[hidden],[inert]')) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight + 400; };
function navItems(sc) { return [...sc.querySelectorAll('button, input:not([type=hidden]), select, [tabindex="0"], a[href]')].filter(navVis); }
function navScroll(e) { // cuộn khung chứa (không dùng scrollIntoView: trên iPhone trong iframe nó kéo cả trang)
  const hc = e.closest('.chips.scroll, .tabs, .modes, .labbar .lbody'); if (hc && hc.scrollWidth > hc.clientWidth) { const a = hc.getBoundingClientRect(), r = e.getBoundingClientRect(); if (r.left < a.left + 24) hc.scrollLeft -= a.left + 40 - r.left; else if (r.right > a.right - 24) hc.scrollLeft += r.right - a.right + 40; }
  let sc = e.parentElement; while (sc && sc !== document.body) { const cs = getComputedStyle(sc); if (/(auto|scroll)/.test(cs.overflowY) && sc.scrollHeight > sc.clientHeight + 2) break; sc = sc.parentElement; }
  if (!sc || sc === document.body) return; const a = sc.getBoundingClientRect(), r = e.getBoundingClientRect(), hd = sc.querySelector(':scope > .scr > .hd'), top = a.top + (hd ? hd.offsetHeight : 0) + 8, bot = a.bottom - 70;
  if (r.top < top) sc.scrollTop -= top - r.top; else if (r.bottom > bot) sc.scrollTop += Math.min(r.top - top, r.bottom - bot); }
function navFocus(e, sc) { (sc.classList.contains('hub-ov') ? sc : root).classList.add('kbnav'); try { e.focus({ preventScroll: true, focusVisible: true }); } catch (err) { e.focus(); } navScroll(e); }
function navMove(dx, dy) {
  const sc = navScope(); if (!sc) return false; const items = navItems(sc); if (!items.length) return false; const cur = document.activeElement;
  if (!items.includes(cur) || !(sc.classList.contains('kbnav') || root.classList.contains('kbnav'))) { navFocus(items.find((e) => e.classList.contains('primary') || e.classList.contains('pri')) || items.find((e) => !e.classList.contains('back')) || items[0], sc); return true; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
  for (const e of items) { if (e === cur || e.contains(cur) || cur.contains(e)) continue; const r = e.getBoundingClientRect();
    const main = dx ? (dx > 0 ? r.left - a.right + a.width * 0.5 : a.left - r.right + a.width * 0.5) : (dy > 0 ? r.top - a.bottom + a.height * 0.5 : a.top - r.bottom + a.height * 0.5); if (main <= 0) continue;
    const ov = dx ? Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top) : Math.min(r.right, a.right) - Math.max(r.left, a.left), cross = dx ? Math.abs(r.top + r.height / 2 - ay) : Math.abs(r.left + r.width / 2 - ax);
    const s = main + (ov > 0 ? 0 : cross * 2 + 40); if (s < bs) { bs = s; best = e; } }
  if (best) navFocus(best, sc); return !!best; }
function navBack() { const sc = navScope(); if (!sc) return false;
  if (sc.classList.contains('hub-ov')) { const r = sc.querySelector('[data-a="resume"], .pz-b.pri'); if (r) { r.click(); return true; } return false; }
  const b = sc.querySelector('[data-a="xsheet"], [data-a="sclose"].back, .hd .back'); if (sc.classList.contains('sheetbg')) { closeSheet(); return true; } if (b) { b.click(); return true; } return false; }
function navTab(d) { const sc = navScope(); if (!sc) return false; const tb = sc.querySelector('.tabs, .pz-tabs'); if (!tb) return false; const bs = [...tb.querySelectorAll('button')].filter(navVis), i = bs.findIndex((b) => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true'); const n = bs[(Math.max(0, i) + d + bs.length) % bs.length]; if (!n || n === bs[i]) return false; n.click(); return true; }
let navHintEl = null, navHintT = 0;
function navHint(pad) { if (!navHintEl) { navHintEl = document.createElement('div'); navHintEl.className = 'navhint'; navHintEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(navHintEl); }
  navHintEl.innerHTML = pad ? `<span><b>A</b>${T('Chọn', 'Select')}</span><span><b>B</b>${T('Lùi', 'Back')}</span><span><b>LB RB</b>${T('Đổi thẻ', 'Tabs')}</span>` : `<span><b>↵</b>${T('Chọn', 'Select')}</span><span><b>Esc</b>${T('Lùi', 'Back')}</span><span><b>Q E</b>${T('Đổi thẻ', 'Tabs')}</span>`;
  navHintEl.classList.add('on'); clearTimeout(navHintT); navHintT = setTimeout(() => navHintEl.classList.remove('on'), 2600); }
const NAVK = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => { const sc = navScope(); if (!sc || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target, typing = t && (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
  const d = NAVK[e.key];
  if (d) { if (typing && d[0]) return; if (t && t.type === 'range' && d[0]) return; if (navMove(d[0], d[1])) { e.preventDefault(); e.stopPropagation(); if (!sc.classList.contains('hub-ov')) navHint(false); } return; }
  if (typing) return;
  if ((e.key === 'Enter' || e.key === ' ') && t && t.tagName === 'BUTTON' && sc.contains(t)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) t.click(); return; }
  if ((e.key === 'Escape' || e.key === 'Backspace') && sc !== root.querySelector('.sheetbg') && !sc.classList.contains('hub-ov') && root.querySelector('.hd .back')) { e.preventDefault(); e.stopPropagation(); root.querySelector('.hd .back').click(); return; }
  if (!sc.classList.contains('hub-ov') && (e.code === 'KeyQ' || e.code === 'BracketLeft' || e.code === 'KeyE' || e.code === 'BracketRight')) { if (navTab(e.code === 'KeyQ' || e.code === 'BracketLeft' ? -1 : 1)) { e.preventDefault(); e.stopPropagation(); } }
}, true);
addEventListener('pointerdown', () => { root.classList.remove('kbnav'); const pz = document.querySelector('.hub-ov.kbnav'); if (pz) pz.classList.remove('kbnav'); }, true);
// tay cầm: chỉ thăm dò khi đã có tay cầm và đang ở menu / bảng tạm dừng (không tốn gì khi chơi bằng chạm)
let padOn = 0, padRAF = 0; const padHeld = {}, padRep = {};
addEventListener('gamepadconnected', () => { padOn++; if (!padRAF) padRAF = requestAnimationFrame(padPoll); });
addEventListener('gamepaddisconnected', () => { padOn = Math.max(0, padOn - 1); });
function padPoll(now) { padRAF = 0; if (!padOn) return; padRAF = requestAnimationFrame(padPoll); const sc = navScope(); if (!sc) { for (const k in padHeld) padHeld[k] = 1; return; }
  const gs = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const x of gs) if (x && x.connected !== false) { g = x; break; } if (!g) return;
  const B = (i) => !!(g.buttons[i] && g.buttons[i].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  const st = { u: B(12) || ay < -0.55, d: B(13) || ay > 0.55, l: B(14) || ax < -0.55, r: B(15) || ax > 0.55, a: B(0), b: B(1), lb: B(4), rb: B(5), st: B(9) };
  for (const k in st) { const on = st[k], was = padHeld[k]; if (!on) { padHeld[k] = 0; continue; } if (was === 1) continue; // 1 = giữ từ trước khi vào menu → bỏ qua đến khi nhả
    const first = !was; if (!first && now < padRep[k]) continue; padHeld[k] = 2; padRep[k] = now + (first ? 380 : 110);
    if (k === 'u' || k === 'd' || k === 'l' || k === 'r') { if (navMove(k === 'l' ? -1 : k === 'r' ? 1 : 0, k === 'u' ? -1 : k === 'd' ? 1 : 0) && !sc.classList.contains('hub-ov')) navHint(true); }
    else if (!first) continue; else if (k === 'a') { const e = document.activeElement; if (e && sc.contains(e) && e !== sc) e.click(); else navMove(0, 1); }
    else if (k === 'b') navBack(); else if (k === 'lb' || k === 'rb') navTab(k === 'lb' ? -1 : 1);
    else if (k === 'st' && sc.classList.contains('hub-ov')) navBack(); } }
// thanh lọc một dòng: lăn chuột dọc → cuộn ngang; mép mờ theo vị trí cuộn
root.addEventListener('wheel', (e) => { const c = e.target.closest && e.target.closest('.chips.scroll'); if (!c || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || c.scrollWidth <= c.clientWidth + 2) return; const m = c.scrollWidth - c.clientWidth; if ((e.deltaY < 0 && c.scrollLeft <= 0) || (e.deltaY > 0 && c.scrollLeft >= m - 1)) return; e.preventDefault(); c.style.scrollBehavior = 'auto'; c.scrollLeft += e.deltaY; c.style.scrollBehavior = ''; }, { passive: false });
function edgeMask(c) { const m = c.scrollWidth - c.clientWidth; c.classList.toggle('sn', m <= 2); c.classList.toggle('sl', m > 2 && c.scrollLeft > 4 && c.scrollLeft < m - 4); c.classList.toggle('se', m > 2 && c.scrollLeft >= m - 4); }
root.addEventListener('scroll', (e) => { const c = e.target; if (c.classList && c.classList.contains('chips') && c.classList.contains('scroll')) edgeMask(c); }, true);
new MutationObserver(() => { for (const c of root.querySelectorAll('.chips.filt.scroll')) { edgeMask(c); const on = c.querySelector('.chip.on'); if (on && on.offsetLeft + on.offsetWidth > c.clientWidth && !c.dataset.sc) { c.dataset.sc = 1; c.style.scrollBehavior = 'auto'; c.scrollLeft = on.offsetLeft - 40; c.style.scrollBehavior = ''; edgeMask(c); } } }).observe(root, { childList: true });

// ---------- (đợt 29) nút ↑ lên đầu cho mọi danh sách dài ----------
// Theo dõi sự kiện cuộn của mọi khung cuộn DỌC trong menu (#ui, cột cuộn riêng, bảng chi tiết, lớp phủ chế độ). Cuộn quá ~1 màn → hiện nút tròn ở góc
// dưới phải CỦA CHÍNH KHUNG ĐÓ (tính theo toạ độ khung game, đúng cả khi máy dọc và game tự xoay 90°), chừa vùng an toàn và hàng nút dính đáy (VÀO TRẬN…).
const topBtn = document.createElement('button'); topBtn.type = 'button'; topBtn.className = 'totop'; topBtn.hidden = true;
topBtn.setAttribute('aria-label', T('Lên đầu danh sách', 'Back to top')); topBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5 M5.5 11.5L12 5l6.5 6.5"/></svg>';
document.body.appendChild(topBtn);
let topEl = null, topRAF = 0, scrollIdle = 0; export let menuScrolling = false;
const inMenu = (el) => el && el.nodeType === 1 && (el === root || root.contains(el) || !!el.closest('.mo-ov, .hub-ov'));
const vScroll = (el) => el.scrollHeight > el.clientHeight + 40 && (el === root || /(auto|scroll)/.test(getComputedStyle(el).overflowY));
function placeTop(el) { const O = window.ChOrient, R = O && O.rect ? O.rect(el) : el.getBoundingClientRect(), W = O ? O.w : innerWidth, H = O ? O.h : innerHeight;
  let b = Math.max(0, H - R.bottom); const sticky = el.querySelector(':scope > .gorow, :scope .setup2 .gorow, :scope > .row.stick'); if (sticky && sticky.offsetHeight) b += sticky.offsetHeight;
  topBtn.style.setProperty('--tt-r', Math.max(0, W - R.right) + 'px'); topBtn.style.setProperty('--tt-b', b + 'px');
  topBtn.classList.toggle('ov', !!el.closest('.sheetbg, .mo-ov')); topBtn.classList.toggle('hov', !!el.closest('.hub-ov')); }
// (w30) chỉ đặt lại vị trí nút khi nút vừa hiện / đổi khung cuộn – trước đây mỗi khung hình lúc cuộn đều đo khung + đổi biến CSS (ép tính lại bố cục)
let topAt = null, topOn = false;
function topCheck() { topRAF = 0; const el = topEl; if (!el || !el.isConnected || root.hidden && !el.closest('.mo-ov, .hub-ov')) { topBtn.classList.remove('on'); topBtn.hidden = true; topEl = topAt = null; topOn = false; return; }
  const on = el.scrollTop > el.clientHeight * 0.9; if (on === topOn && topAt === el) return; topOn = on;
  if (on) { if (topAt !== el || topBtn.hidden) { placeTop(el); topAt = el; } if (topBtn.hidden) { topBtn.hidden = false; void topBtn.offsetWidth; } }
  topBtn.classList.toggle('on', on); if (!on) topBtn.hidden = true; }
document.addEventListener('scroll', (e) => { const el = e.target; if (!inMenu(el)) return;
  if (!menuScrolling) P3.busy(true); menuScrolling = true; clearTimeout(scrollIdle); scrollIdle = setTimeout(() => { menuScrolling = false; P3.busy(false); }, 160);
  if (el !== topEl) { if (el.scrollTop < 8 || !vScroll(el)) return; topEl = el; }
  if (!topRAF) topRAF = requestAnimationFrame(topCheck); }, { capture: true, passive: true });
topBtn.addEventListener('click', () => { const el = topEl; if (!el) return; sfx('ui'); const reduce = RM2(); try { el.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { el.scrollTop = 0; }
  topBtn.classList.remove('on'); topOn = false; setTimeout(() => { topBtn.hidden = true; }, 200); });
const RM2 = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
// màn mới / đóng menu → ẩn nút
new MutationObserver(() => { if (topEl && !topEl.isConnected) { topEl = topAt = null; topOn = false; topBtn.hidden = true; topBtn.classList.remove('on'); } else if (root.hidden && topEl === root) { topBtn.hidden = true; topBtn.classList.remove('on'); } }).observe(root, { childList: true, attributes: true, attributeFilter: ['hidden'] });
if (window.ChOrient) ChOrient.onChange(() => { if (topEl && !topBtn.hidden) placeTop(topEl); });
addEventListener('resize', () => { topAt = null; });
// (đợt 29) màn phụ che kín cảnh nền → html.mcover (ui2.css ẩn khung vẽ trận mẫu). main.js nên bỏ qua render() khi có lớp này (xem NOTES chui).
const COVER_OFF = new Set(['home', 'dlg', 'result']);
function coverSync() { document.documentElement.classList.toggle('mcover', !root.hidden && !COVER_OFF.has(root.dataset.scr || '')); }
new MutationObserver(coverSync).observe(root, { attributes: true, attributeFilter: ['hidden', 'data-scr'] }); coverSync();
