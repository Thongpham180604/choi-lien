// Phân Loại Thần Tốc – đồ vật rơi xuống bàn xoay, vuốt/chạm để đẩy vào đúng thùng. Luật thay đổi liên tục: theo màu, hình, số chẵn lẻ, loại rác, màu mực…
import { Hub, T, stage, run, particles, sfx, tone, noise, shake, hitstop, flash, ease, clamp, lerp, rand, irand, pick, shuffle, TAU, fmt, star, career, levels, levelGrid, resultCard, icons, shade, difficulty } from './ak.js';
import { net2p } from './net2p.js';
// [w25] 🌐 Online: mỗi người một máy, cùng hạt giống (cùng chuỗi đồ vật + cùng lúc đổi luật). Mỗi máy tự chạy bàn của mình (vuốt là bay ngay),
// gửi điểm ~4 lần/giây cho máy kia; hết 60 giây chủ phòng so điểm. Không tính kỷ lục.
const NET = net2p({
  title: () => T('Phân Loại Thần Tốc · Online', 'Sort Rush · Online'), rate: 4, chip: 'bl',
  onEnter() { tab = 'duel'; toMenu(); },
  onStart(g) { start('duel', 0, g); },
  onResult(r) { netResult(r); },
  onExit() { if (G && G.online) toMenu(); },
  decide: (a, b) => (a.v === b.v ? -1 : a.v > b.v ? 0 : 1)
});

const S = stage({ base: 420 }), ctx = S.ctx, P = particles(600);
const SHIFTS = 30, L = levels(SHIFTS, 'shifts');
const COL = [{ c: '#ef476f', vi: 'ĐỎ', en: 'RED' }, { c: '#1e90d6', vi: 'XANH', en: 'BLUE' }, { c: '#ffc43d', vi: 'VÀNG', en: 'YELLOW' }, { c: '#1fbf7a', vi: 'LỤC', en: 'GREEN' }];
const SHP = [{ id: 'c', vi: 'Tròn', en: 'Circle' }, { id: 's', vi: 'Vuông', en: 'Square' }, { id: 't', vi: 'Tam giác', en: 'Triangle' }, { id: 'p', vi: 'Sao', en: 'Star' }];
const TR = [{ vi: 'Nhựa', en: 'Plastic', c: '#2f80ed' }, { vi: 'Kim loại', en: 'Metal', c: '#f2a93b' }, { vi: 'Giấy', en: 'Paper', c: '#27ae60' }, { vi: 'Hữu cơ', en: 'Organic', c: '#8d5b3a' }];
const DIRS = ['left', 'right', 'down', 'up'], DV = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const FAMS = {
  color: { vi: 'Theo MÀU', en: 'By COLOUR', max: 4 },
  shape: { vi: 'Theo HÌNH', en: 'By SHAPE', max: 4 },
  num: { vi: 'Theo SỐ', en: 'By NUMBER', max: 3 },
  trash: { vi: 'Phân loại RÁC', en: 'RECYCLING', max: 4 },
  ink: { vi: 'Theo MÀU MỰC (không phải chữ!)', en: 'By INK colour (not the word!)', max: 4 }
};
const DF = difficulty();
function plan(i) {
  const fams = ['color']; if (i >= 3) fams.push('shape'); if (i >= 6) fams.push('num'); if (i >= 13) fams.push('trash'); if (i >= 20) fams.push('ink');
  const bins = i < 10 ? 2 : i < 16 ? 3 : i < 22 ? (i % 2 ? 4 : 3) : 4;
  const rush = i % 5 === 4;
  return { need: 20 + i, fams, bins, win: Math.max(0.95, 2.5 - i * 0.05) / (rush ? 1.2 : 1), change: Math.max(6, 14 - Math.floor(i / 3)) - (rush ? 2 : 0), bomb: i >= 8 ? 0.06 : 0, gold: 0.04, rush, theme: Math.floor(i / 6) % 5 };
}
const THEMES = [
  ['Xưởng xanh', 'Teal plant', 1, '#163a40', '#2a6f78'], ['Xưởng cam', 'Orange plant', 3, '#3d2418', '#b85c2c'], ['Ca đêm', 'Night shift', 5, '#141832', '#3b4aa0'],
  ['Xưởng kẹo', 'Candy factory', 8, '#3a1834', '#c04a9a'], ['Xưởng vàng', 'Golden plant', 12, '#2d2714', '#b0902c']
];
const CAR = career({
  missions: [
    { id: 's', stat: 'sorted', n: [40, 80, 140, 220], vi: 'Phân loại đúng {n} món', en: 'Sort {n} items correctly' },
    { id: 'c', stat: 'combo', n: [15, 25, 40, 60], vi: 'Chuỗi đúng {n} món liền', en: 'Reach a {n} combo' },
    { id: 'f', stat: 'fast', n: [10, 20, 35, 50], vi: '{n} lần phân loại "Nhanh!"', en: '{n} "Quick!" sorts' },
    { id: 'b', stat: 'bomb', n: [2, 4, 7, 10], vi: 'Để yên {n} quả bom tự tắt', en: 'Leave {n} bombs alone' },
    { id: 'r', stat: 'rules', n: [3, 5, 8, 12], vi: 'Vượt qua {n} lần đổi luật', en: 'Survive {n} rule changes' }
  ],
  unlocks: THEMES.slice(1).map((t) => ({ lv: t[2], vi: t[0], en: t[1] }))
});
let skin = Hub.get('skin', 0); if (!THEMES[skin] || !CAR.has(THEMES[skin][2])) skin = 0;
let scene = 'menu', tab = Hub.get('tab', 'camp'), sel = Math.min(Hub.get('sel', 0), L.reach()), G = null, res = null, resT = 0;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rpick = (r, a) => a[Math.floor(r() * a.length)];
function rshuffle(r, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- Luật ----------
function makeRule(r, fams, bins, prev) {
  let fam = rpick(r, fams.filter((f) => FAMS[f].max >= Math.min(bins, 3) && (fams.length === 1 || !prev || f !== prev.fam || r() < 0.35)));
  if (!fam) fam = fams[0];
  const nb = Math.min(bins, FAMS[fam].max);
  let cats = rshuffle(r, [0, 1, 2, 3]).slice(0, nb), variant = 0;
  if (fam === 'num') { variant = nb === 3 ? 2 : r() < 0.5 ? 0 : 1; cats = rshuffle(r, nb === 3 ? [0, 1, 2] : [0, 1]); }
  const dirs = nb === 2 ? ['left', 'right'] : nb === 3 ? rshuffle(r, ['left', 'right', 'down']) : rshuffle(r, ['left', 'right', 'down', 'up']);
  if (nb === 2 && r() < 0.5) dirs.reverse();
  return { fam, cats, dirs, variant, nb };
}
function numCat(n, v) { return v === 0 ? n % 2 : v === 1 ? (n >= 5 ? 1 : 0) : n <= 3 ? 0 : n <= 6 ? 1 : 2; }
function catLabel(rule, c) {
  if (rule.fam === 'color' || rule.fam === 'ink') return T(COL[c].vi, COL[c].en);
  if (rule.fam === 'shape') return T(SHP[c].vi, SHP[c].en);
  if (rule.fam === 'trash') return T(TR[c].vi, TR[c].en);
  if (rule.variant === 0) return c ? T('Lẻ', 'Odd') : T('Chẵn', 'Even');
  if (rule.variant === 1) return c ? '5 – 9' : '1 – 4';
  return ['1 – 3', '4 – 6', '7 – 9'][c];
}
function catColor(rule, c) { return rule.fam === 'color' || rule.fam === 'ink' ? COL[c].c : rule.fam === 'trash' ? TR[c].c : rule.fam === 'shape' ? '#6c7a89' : ['#7b61ff', '#ff7b54', '#2ec4b6'][c]; }
function genItem(r, rule, pl) {
  if (pl.bomb && r() < pl.bomb) return { cat: -2, kind: 'bomb' };
  if (r() < pl.gold) return { cat: -1, kind: 'gold' };
  const cat = rpick(r, rule.cats), it = { cat, kind: rule.fam };
  if (rule.fam === 'color') { it.col = cat; it.shp = Math.floor(r() * 4); }
  else if (rule.fam === 'shape') { it.shp = cat; it.col = Math.floor(r() * 4); }
  else if (rule.fam === 'num') { let n; do n = 1 + Math.floor(r() * 9); while (numCat(n, rule.variant) !== cat); it.n = n; it.col = Math.floor(r() * 4); }
  else if (rule.fam === 'trash') { it.v = Math.floor(r() * 2); }
  else if (rule.fam === 'ink') { it.col = cat; let w; do w = Math.floor(r() * 4); while (w === cat); it.word = w; }
  return it;
}

// ---------- Vẽ đồ vật ----------
function shapePath(id, s) {
  ctx.beginPath();
  if (id === 0) ctx.arc(0, 0, s, 0, TAU);
  else if (id === 1) ctx.roundRect(-s * 0.88, -s * 0.88, s * 1.76, s * 1.76, s * 0.25);
  else if (id === 2) { ctx.moveTo(0, -s * 1.05); ctx.lineTo(s * 1.0, s * 0.75); ctx.lineTo(-s * 1.0, s * 0.75); ctx.closePath(); }
  else { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? s * 0.48 : s * 1.08; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }
}
function gem(id, col, s) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  const g = ctx.createLinearGradient(0, -s, 0, s); g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.2));
  shapePath(id, s); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  shapePath(id, s); ctx.strokeStyle = shade(col, -0.45); ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); shapePath(id, s); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(-s * 0.25, -s * 0.45, s * 0.5, s * 0.22, -0.5, 0, TAU); ctx.fill(); ctx.restore();
}
function trashIcon(c, v, s) {
  ctx.save(); ctx.lineJoin = 'round';
  if (c === 0) { // nhựa: chai / cốc
    if (!v) { const g = ctx.createLinearGradient(-s * 0.4, 0, s * 0.4, 0); g.addColorStop(0, 'rgba(120,200,255,.95)'); g.addColorStop(0.5, 'rgba(210,240,255,.95)'); g.addColorStop(1, 'rgba(90,170,240,.95)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.95); ctx.lineTo(s * 0.18, -s * 0.95); ctx.lineTo(s * 0.18, -s * 0.7); ctx.quadraticCurveTo(s * 0.45, -s * 0.55, s * 0.42, -s * 0.2); ctx.lineTo(s * 0.42, s * 0.9); ctx.quadraticCurveTo(0, s * 1.02, -s * 0.42, s * 0.9); ctx.lineTo(-s * 0.42, -s * 0.2); ctx.quadraticCurveTo(-s * 0.45, -s * 0.55, -s * 0.18, -s * 0.7); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#2f6fb5'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#1e5aa8'; ctx.fillRect(-s * 0.22, -s * 1.1, s * 0.44, s * 0.2); ctx.fillStyle = '#e9f5ff'; ctx.fillRect(-s * 0.42, -s * 0.05, s * 0.84, s * 0.35); ctx.fillStyle = '#2f80ed'; ctx.fillRect(-s * 0.42, s * 0.05, s * 0.84, s * 0.12); }
    else { ctx.fillStyle = '#f4f8fb'; ctx.beginPath(); ctx.moveTo(-s * 0.6, -s * 0.7); ctx.lineTo(s * 0.6, -s * 0.7); ctx.lineTo(s * 0.42, s * 0.9); ctx.lineTo(-s * 0.42, s * 0.9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#9fb4c6'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ef476f'; ctx.fillRect(-s * 0.55, -s * 0.2, s * 1.1, s * 0.22); ctx.fillStyle = '#ddd'; ctx.fillRect(-s * 0.66, -s * 0.84, s * 1.32, s * 0.16); ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.84); ctx.lineTo(s * 0.3, -s * 1.25); ctx.stroke(); }
  } else if (c === 1) { // kim loại: lon / hộp
    if (!v) { const g = ctx.createLinearGradient(-s * 0.5, 0, s * 0.5, 0); g.addColorStop(0, '#9aa4ad'); g.addColorStop(0.45, '#f1f4f6'); g.addColorStop(1, '#7c8790'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-s * 0.48, -s * 0.85, s * 0.96, s * 1.7, s * 0.12); ctx.fill(); ctx.fillStyle = '#e63946'; ctx.fillRect(-s * 0.48, -s * 0.4, s * 0.96, s * 0.8); ctx.fillStyle = '#fff'; ctx.font = '900 ' + s * 0.42 + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('~', 0, 0); ctx.strokeStyle = '#5c6670'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-s * 0.48, -s * 0.85, s * 0.96, s * 1.7, s * 0.12); ctx.stroke(); }
    else { ctx.fillStyle = '#c0c7ce'; ctx.beginPath(); ctx.ellipse(0, s * 0.25, s * 0.75, s * 0.55, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e7ebee'; ctx.beginPath(); ctx.ellipse(0, -s * 0.05, s * 0.75, s * 0.32, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7c8790'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ffc43d'; ctx.fillRect(-s * 0.75, s * 0.18, s * 1.5, s * 0.3); }
  } else if (c === 2) { // giấy: báo / hộp giấy
    if (!v) { ctx.fillStyle = '#f3efe4'; ctx.save(); ctx.rotate(-0.12); ctx.fillRect(-s * 0.75, -s * 0.85, s * 1.5, s * 1.7); ctx.strokeStyle = '#b9b2a0'; ctx.lineWidth = 2; ctx.strokeRect(-s * 0.75, -s * 0.85, s * 1.5, s * 1.7); ctx.fillStyle = '#333'; ctx.fillRect(-s * 0.6, -s * 0.7, s * 1.2, s * 0.22); ctx.fillStyle = '#999'; for (let k = 0; k < 5; k++) ctx.fillRect(-s * 0.6, -s * 0.3 + k * s * 0.22, k === 2 ? s * 0.7 : s * 1.2, s * 0.08); ctx.fillStyle = '#c9c1aa'; ctx.fillRect(s * 0.15, -s * 0.3, s * 0.45, s * 0.5); ctx.restore(); }
    else { ctx.fillStyle = '#c69c6d'; ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.35); ctx.lineTo(0, -s * 0.75); ctx.lineTo(s * 0.8, -s * 0.35); ctx.lineTo(s * 0.8, s * 0.75); ctx.lineTo(-s * 0.8, s * 0.75); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#a97c50'; ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.35); ctx.lineTo(0, 0.05 * s); ctx.lineTo(s * 0.8, -s * 0.35); ctx.lineTo(0, -s * 0.75); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7a5532'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0.05 * s); ctx.lineTo(0, s * 0.75); ctx.stroke(); ctx.fillStyle = '#e8d3b0'; ctx.fillRect(-s * 0.5, s * 0.3, s * 0.35, s * 0.2); }
  } else { // hữu cơ: lõi táo / vỏ chuối
    if (!v) { ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.6); ctx.quadraticCurveTo(-s * 0.1, 0, -s * 0.45, s * 0.6); ctx.lineTo(s * 0.45, s * 0.6); ctx.quadraticCurveTo(s * 0.1, 0, s * 0.45, -s * 0.6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.ellipse(0, -s * 0.68, s * 0.55, s * 0.22, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, s * 0.68, s * 0.55, s * 0.22, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.ellipse(-s * 0.08, -s * 0.05, s * 0.07, s * 0.12, 0.3, 0, TAU); ctx.ellipse(s * 0.1, s * 0.12, s * 0.07, s * 0.12, -0.3, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -s * 0.88); ctx.lineTo(s * 0.08, -s * 1.1); ctx.stroke(); }
    else { ctx.strokeStyle = '#f2c230'; ctx.lineWidth = s * 0.28; ctx.lineCap = 'round'; for (const a of [-0.9, 0, 0.9]) { ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.quadraticCurveTo(Math.sin(a) * s * 0.9, s * 0.1, Math.sin(a) * s * 0.75, s * 0.85); ctx.stroke(); } ctx.fillStyle = '#8a6a1a'; ctx.beginPath(); ctx.roundRect(-s * 0.12, -s * 0.6, s * 0.24, s * 0.45, 4); ctx.fill(); ctx.fillStyle = 'rgba(90,60,20,.5)'; ctx.beginPath(); ctx.arc(s * 0.4, s * 0.5, 4, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
function drawItem(it, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (it.kind === 'color' || it.kind === 'shape') gem(it.shp, COL[it.col].c, s);
  else if (it.kind === 'num') { S.rr(-s, -s, s * 2, s * 2, s * 0.3, '#fbfaf5'); S.rr(-s, -s, s * 2, s * 2, s * 0.3, null, '#c9c2b0', 3); S.text(String(it.n), 0, 2, { size: s * 1.3, color: shade(COL[it.col].c, -0.15) }); }
  else if (it.kind === 'trash') trashIcon(it.cat, it.v, s);
  else if (it.kind === 'ink') { S.rr(-s * 1.25, -s * 0.7, s * 2.5, s * 1.4, s * 0.25, '#fbfaf5'); S.rr(-s * 1.25, -s * 0.7, s * 2.5, s * 1.4, s * 0.25, null, '#c9c2b0', 3); S.text(T(COL[it.word].vi, COL[it.word].en), 0, 2, { size: s * 0.62, color: COL[it.col].c, maxW: s * 2.3, weight: 900 }); }
  else if (it.kind === 'gold') { ctx.save(); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 20; star(ctx, 0, 0, s * 1.05, '#ffd166', '#b9790d'); ctx.restore(); }
  else if (it.kind === 'bomb') {
    ctx.fillStyle = '#23262e'; ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.85, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.2, s * 0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#555'; ctx.fillRect(-s * 0.2, -s * 0.95, s * 0.4, s * 0.25); ctx.strokeStyle = '#a07040'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -s * 0.95); ctx.quadraticCurveTo(s * 0.3, -s * 1.3, s * 0.5, -s * 1.15); ctx.stroke();
    ctx.fillStyle = Math.floor(S.t * 12) % 2 ? '#ffd166' : '#ff6b35'; ctx.beginPath(); ctx.arc(s * 0.52, -s * 1.15, s * 0.14, 0, TAU); ctx.fill();
    S.text('!', 0, s * 0.12, { size: s * 0.8, color: '#ff4d4d' });
  }
  ctx.restore();
}
function binIcon(rule, c, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  if (rule.fam === 'color' || rule.fam === 'ink') { ctx.fillStyle = COL[c].c; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2; ctx.stroke(); }
  else if (rule.fam === 'shape') { shapePath(c, s * 0.9); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.stroke(); }
  else if (rule.fam === 'trash') { trashIcon(c, 0, s * 0.9); }
  else S.text(catLabel(rule, c), 0, 0, { size: s * 0.9, color: '#fff', stroke: 'rgba(0,0,0,.35)' });
  ctx.restore();
}

// ---------- Người chơi ----------
function newPlayer(i, seed, pl, rule) {
  const p = { i, r: rng(seed), pl, rule, item: null, it: 0, win: pl.win, score: 0, combo: 0, best: 0, sorted: 0, lives: 3, stun: 0, fly: [], bump: {}, bad: 0, arrive: 0, ruleFlash: 0, since: 0 };
  nextItem(p); return p;
}
function nextItem(p) { p.item = genItem(p.r, p.rule, p.pl); p.it = 0; p.arrive = 1; p.win = itemWindow(p); }
function itemWindow(p) { if (G && G.mode === 'endless') return Math.max(0.8 * G.D.time, (2.4 - p.sorted * 0.012 * G.D.ramp) * G.D.time); if (G && G.mode === 'duel') return 2.2; return p.pl.win; }
function setRule(p, rule) { p.rule = rule; p.ruleFlash = 1.6; p.since = 0; if (p.item && p.item.cat >= 0) { p.item = genItem(p.r, rule, p.pl); p.it = 0; p.arrive = 0.6; } }
function start(mode, lv = 0, net = null) {
  CAR.begin(); P.clear();
  const pl = mode === 'camp' ? plan(lv) : mode === 'duel' ? Object.assign(plan(9), { bins: 2, fams: ['color', 'shape', 'num', 'trash'], bomb: 0.05 }) : Object.assign(plan(0), { fams: ['color'], bins: 2, bomb: 0 });
  // độ khó (w21): mỗi món trôi nhanh hơn (ít thời gian quyết định), luật đổi thường xuyên hơn, nhiều bom hơn, ít mạng hơn
  const D = mode === 'duel' ? { time: 1, n: 1, life: 0, ramp: 1, sc: 1, xp: 1 } : DF.d, di = mode === 'duel' ? 1 : DF.i;
  if (mode !== 'duel') { pl.win *= D.time; pl.change = Math.max(4, Math.round(pl.change * (di >= 2 ? 0.75 : di === 0 ? 1.3 : 1))); pl.bomb = Math.min(0.15, (pl.bomb || (di >= 2 && mode === 'camp' && lv >= 3 ? 0.04 : 0)) * D.n); }
  const seed = net ? net.seed : (Math.random() * 1e9) | 0, rr = rng(seed ^ 0x5a5a);
  G = { mode, lv, pl, rr, D, di, t: 0, intro: net ? 2.5 : 1.5, over: false, ps: [], dt: 60, changes: 0, nextChange: mode === 'duel' ? 12 : 0, online: !!net };
  const rule = makeRule(rr, pl.fams, pl.bins, null);
  const n = mode === 'duel' && !net ? 2 : 1; for (let i = 0; i < n; i++) G.ps.push(newPlayer(i, seed + 7, pl, rule));
  for (const p of G.ps) { p.ruleFlash = 1.6; p.lives = p.lives0 = 3 + D.life; }
  scene = 'play'; res = null; S.nav = false; Hub.started();
}
function changeRule() {
  G.changes++; CAR.add('rules');
  if (G.mode === 'endless') { const n = G.ps[0].sorted; G.pl.fams = ['color', 'shape', 'num', 'trash', 'ink'].slice(0, Math.min(5, 1 + Math.floor(n / 20))); G.pl.bins = n < 40 ? 2 : n < 90 ? 3 : 4; G.pl.bomb = n > 30 ? 0.06 : 0; }
  const rule = makeRule(G.rr, G.pl.fams, G.pl.bins, G.ps[0].rule);
  for (const p of G.ps) setRule(p, rule);
  tone(660, 0.12, 'square', 0.1); tone(880, 0.16, 'square', 0.1, null, 0.12); tone(1100, 0.2, 'square', 0.08, null, 0.24);
}
// ---------- Bố cục ----------
function lanes() {
  if (!G || G.ps.length === 1) return [{ x: 0, y: 0, w: S.W, h: S.H, rot: 0 }];
  if (S.W > S.H) return [{ x: 0, y: 0, w: S.W / 2, h: S.H, rot: 0 }, { x: S.W / 2, y: 0, w: S.W / 2, h: S.H, rot: 0 }];
  return [{ x: 0, y: S.H / 2, w: S.W, h: S.H / 2, rot: 0 }, { x: 0, y: 0, w: S.W, h: S.H / 2, rot: 1 }];
}
function geo(ln) {
  const top = G && G.ps.length > 1 ? 50 : 92, h = ln.h - top - 10;
  const cx = ln.w / 2, cy = top + h / 2 + 4;
  const bs = clamp(Math.min(ln.w * 0.24, h * 0.25), 62, 112);
  const dx = Math.min(ln.w / 2 - bs / 2 - 10, Math.max(bs * 1.35, ln.w * 0.33)), dy = Math.min(h / 2 - bs * 0.76, bs * 1.55);
  return { cx, cy, bs, dx, dy, is: clamp(bs * 0.36, 22, 38) };
}
function binPos(g, d) { const v = DV[d]; return { x: g.cx + v[0] * g.dx, y: g.cy + v[1] * g.dy }; }

// ---------- Phân loại ----------
function sortItem(pi, dir) {
  if (scene !== 'play' || !G || G.over || G.intro > 0) return;
  const p = G.ps[pi]; if (!p || p.lives <= 0 || p.stun > 0 || !p.item || p.arrive > 0.35) return;
  if (!p.rule.dirs.includes(dir) && p.item.cat >= 0) { // hướng không có thùng → chọn thùng gần nhất? bỏ qua
    tone(300, 0.05, 'square', 0.06); return;
  }
  const it = p.item, ln = lanes()[pi], g = geo(ln);
  const target = binPos(g, dir);
  p.fly.push({ it, x0: g.cx, y0: g.cy, x1: target.x, y1: target.y, t: 0, rot: rand(-3, 3) });
  const fast = p.it < p.win * 0.4;
  let ok;
  if (it.kind === 'bomb') ok = false;
  else if (it.kind === 'gold') ok = true;
  else ok = p.rule.dirs[p.rule.cats.indexOf(it.cat)] === dir;
  const sx = ln.x + (ln.rot ? ln.w - target.x : target.x), sy = ln.y + (ln.rot ? ln.h - target.y : target.y);
  if (ok) {
    p.combo++; p.best = Math.max(p.best, p.combo); p.sorted++;
    const pts = (it.kind === 'gold' ? 50 : 10) * (1 + Math.floor(p.combo / 10)) + (fast ? 5 : 0);
    p.score += Math.round(pts * G.D.sc); p.bump[dir] = 1;
    CAR.add('sorted'); CAR.max('combo', p.combo); if (fast) CAR.add('fast');
    if (p.combo >= 50) Hub.unlock('combo50');
    P.burst(sx, sy, [catColor(p.rule, Math.max(0, it.cat)), '#fff'], 10, 160, { g: 200, life: 0.5 });
    P.text(sx, sy - 40, (fast ? T('Nhanh! ', 'Quick! ') : '') + '+' + pts, fast ? '#ffd166' : '#fff', fast ? 17 : 15);
    sfx.good(Math.min(12, Math.floor(p.combo / 3))); if (it.kind === 'gold') sfx.coin();
    if (G.mode === 'endless' && p.sorted % 12 === 0) changeRule();
    if (G.mode === 'camp') { p.since++; if (p.sorted >= G.pl.need) { win(); nextItem(p); return; } if (p.since >= G.pl.change) { nextItem(p); changeRule(); return; } }
  } else {
    if (it.kind === 'bomb') { boomAt(sx, sy); }
    wrong(p, sx, sy, it.kind === 'bomb' ? T('Bom nổ!', 'Bomb!') : T('Sai thùng!', 'Wrong bin!'));
  }
  nextItem(p);
}
function boomAt(x, y) { sfx.boom(); P.burst(x, y, ['#ffd166', '#ff6b35', '#333'], 30, 300, { g: 100, life: 0.8, r: 5 }); flash(S, '#ffb347', 0.5); hitstop(S, 0.06); }
function wrong(p, x, y, msg) {
  p.combo = 0; p.bad = 1; sfx.bad(); shake(S, 0.4); Hub.vibrate(40);
  P.text(x, y - 40, msg, '#ff6b6b', 17);
  if (G.mode === 'duel') { p.stun = 0.9; return; }
  p.lives--; if (p.lives <= 0) lose();
}
function win() { if (G.over) return; G.over = true; sfx.win(); const p = G.ps[0]; for (let k = 0; k < 3; k++) P.burst(rand(S.W * 0.2, S.W * 0.8), rand(S.H * 0.2, S.H * 0.5), ['#ffd166', '#ef476f', '#1e90d6', '#1fbf7a', '#fff'], 20, 300, { g: 400, life: 1.1, shape: 's' }); finish(true, p); }
function lose() { if (G.over) return; G.over = true; finish(false, G.ps[0]); }
function finish(won, p) {
  const g0 = G;
  setTimeout(() => {
    if (G !== g0) return;
    if (!G) return;
    const cl = CAR.end(G.mode === 'duel' ? 20 : p.sorted * 1.2 * G.D.xp);
    if (G.mode === 'camp') {
      const stars = won ? clamp(3 - (p.lives0 - p.lives), 1, 3) : 0;
      if (won) { L.set(G.lv, stars, p.score, G.di); Hub.unlock('first'); if (G.pl.rush) Hub.unlock('rush'); if (G.lv >= 20) Hub.unlock('ink'); if (L.get(SHIFTS - 1) > 0) Hub.unlock('all'); Hub.saveScore(L.total(), { mode: 'camp' }); }
      res = { won, stars, title: won ? T('Hết ca – tuyệt vời!', 'Shift complete!') : T('Dây chuyền dừng!', 'Line stopped!'), sub: T('Ca ', 'Shift ') + (G.lv + 1) + ' · ' + p.sorted + '/' + G.pl.need + T(' món', ' items'), score: fmt(p.score), lines: [T('Chuỗi dài nhất: ', 'Best combo: ') + p.best + ' · ' + T('Đổi luật: ', 'Rule changes: ') + G.changes].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2b3a4a', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Lại', 'Retry'), color: '#3d5a73', icon: icons.retry, def: !won || G.lv >= SHIFTS - 1, on: () => start('camp', G.lv) }];
      if (won && G.lv < SHIFTS - 1) res.buttons.push({ id: 'r-next', label: T('Ca tiếp', 'Next'), color: '#ff7b54', icon: icons.next, def: true, on: () => { sel = G.lv + 1; Hub.set('sel', sel); start('camp', sel); } });
    } else if (G.mode === 'endless') {
      const prev = Hub.best('endless') || 0, rec = p.score > prev; Hub.saveScore(p.score, { mode: 'endless' }); if (p.sorted >= 150) Hub.unlock('endless150');
      res = { won: rec, title: rec ? T('Kỷ lục mới!', 'New record!') : T('Dây chuyền dừng!', 'Line stopped!'), sub: p.sorted + T(' món · Kỷ lục: ', ' items · Best: ') + fmt(Math.max(prev, p.score)), score: fmt(p.score), lines: [T('Chuỗi dài nhất: ', 'Best combo: ') + p.best].concat(cl.slice(0, 2)) };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2b3a4a', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Chơi lại', 'Play again'), color: '#ff7b54', icon: icons.retry, def: true, on: () => start('endless') }];
    } else {
      Hub.unlock('duel'); const a = G.ps[0].score, b = G.ps[1].score, w = a === b ? -1 : a > b ? 0 : 1;
      res = { won: true, title: w < 0 ? T('Hoà!', 'Draw!') : T('Người ' + (w + 1) + ' thắng!', 'Player ' + (w + 1) + ' wins!'), sub: T('60 giây phân loại', '60-second sort-off'), score: a + ' – ' + b, lines: [] };
      res.buttons = [{ id: 'r-menu', label: 'Menu', color: '#2b3a4a', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#ff7b54', icon: icons.retry, def: true, on: () => start('duel') }];
    }
    resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (res.won ? sfx.win : sfx.lose)();
  }, 900);
}
function toMenu() { scene = 'menu'; G = null; S.nav = true; S.focusId = null; }

// ---------- Cập nhật ----------
function update(dt) {
  P.update(dt);
  if (scene === 'result') resT += dt;
  if (scene !== 'play' || !G) return;
  for (const p of G.ps) { for (const f of p.fly) f.t += dt * 4.5; p.fly = p.fly.filter((f) => f.t < 1.15); for (const k in p.bump) p.bump[k] = Math.max(0, p.bump[k] - dt * 4); p.bad = Math.max(0, p.bad - dt * 2.5); p.ruleFlash = Math.max(0, p.ruleFlash - dt); p.arrive = Math.max(0, p.arrive - dt * 6); }
  if (G.intro > 0) { G.intro -= dt; return; }
  if (G.over) return;
  G.t += dt;
  if (G.mode === 'duel') { G.dt -= dt; if (G.t >= G.nextChange) { G.nextChange += 12; changeRule(); } if (G.dt <= 0) { G.dt = 0; G.over = true; if (G.online) { const p = G.ps[0]; NET.state({ v: p.score, s: p.sorted }, true); NET.fin({ v: p.score, s: p.sorted, b: p.best }); tone(880, 0.2, 'square', 0.1); return; } sfx.win(); finish(true, G.ps[0]); return; } }
  if (G.online) NET.state({ v: G.ps[0].score, s: G.ps[0].sorted });
  G.ps.forEach((p, pi) => {
    p.stun = Math.max(0, p.stun - dt);
    if (!p.item || p.arrive > 0 || p.stun > 0) return;
    if (p.ruleFlash > 0.9) return; // cho người chơi đọc luật mới
    p.it += dt;
    if (p.it >= p.win) {
      const ln = lanes()[pi], g = geo(ln), sx = ln.x + g.cx, sy = ln.y + (ln.rot ? ln.h - g.cy : g.cy);
      if (p.item.kind === 'bomb') { P.text(sx, sy - 50, T('Bom tự tắt +20', 'Bomb fizzled +20'), '#9dffb6', 16); p.score += 20; CAR.add('bomb'); sfx.pop(); nextItem(p); }
      else if (p.item.kind === 'gold') { nextItem(p); }
      else { wrong(p, sx, sy, T('Quá chậm!', 'Too slow!')); if (!G.over) nextItem(p); }
    }
  });
  if (G.autoplay) bot(dt);
}
function bot(dt) {
  G.ps.forEach((p, i) => {
    p.bt = (p.bt || 0) - dt; if (p.bt > 0 || !p.item || p.arrive > 0.3 || p.ruleFlash > 0.9) return; p.bt = 0.28 + i * 0.1;
    if (p.item.kind === 'bomb') return;
    const d = p.item.kind === 'gold' ? p.rule.dirs[0] : p.rule.dirs[p.rule.cats.indexOf(p.item.cat)];
    sortItem(i, Math.random() < 0.04 ? pick(p.rule.dirs) : d);
  });
}

// ---------- Vẽ ----------
function factoryBg(w, h, th) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, shade(th[3], 0.25)); g.addColorStop(1, th[3]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 2; for (let x = 0; x < w; x += 46) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 23; x < w; x += 46) for (let y = 20; y < h; y += 60) { ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill(); }
  // vạch cảnh báo
  ctx.save(); ctx.beginPath(); ctx.rect(0, h - 12, w, 12); ctx.clip(); for (let x = -20; x < w + 20; x += 24) { ctx.fillStyle = '#ffc43d'; ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 12, h - 12); ctx.lineTo(x + 24, h - 12); ctx.lineTo(x + 12, h); ctx.fill(); } ctx.restore();
}
function drawBin(p, g, d, c) {
  const b = binPos(g, d), s = g.bs, bump = p.bump[d] || 0, col = catColor(p.rule, c);
  ctx.save(); ctx.translate(b.x, b.y + bump * 4); ctx.scale(1 + bump * 0.06, 1 - bump * 0.04);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, s * 0.52, s * 0.5, s * 0.1, 0, 0, TAU); ctx.fill();
  const gg = ctx.createLinearGradient(-s / 2, 0, s / 2, 0); gg.addColorStop(0, shade(col, -0.25)); gg.addColorStop(0.5, shade(col, 0.12)); gg.addColorStop(1, shade(col, -0.3));
  ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(-s * 0.46, -s * 0.36); ctx.lineTo(s * 0.46, -s * 0.36); ctx.lineTo(s * 0.38, s * 0.5); ctx.lineTo(-s * 0.38, s * 0.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; for (const xx of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(s * xx, -s * 0.3); ctx.lineTo(s * xx * 0.85, s * 0.46); ctx.stroke(); }
  S.rr(-s * 0.52, -s * 0.48, s * 1.04, s * 0.16, 6, shade(col, -0.4));
  // nhãn
  S.rr(-s * 0.34, -s * 0.24, s * 0.68, s * 0.5, 10, 'rgba(255,255,255,.92)');
  if (p.rule.fam === 'num') S.text(catLabel(p.rule, c), 0, s * 0.01, { size: s * 0.2, color: '#222', maxW: s * 0.6 });
  else binIcon(p.rule, c, 0, s * 0.01, s * 0.17);
  ctx.restore();
  S.text(catLabel(p.rule, c), b.x, b.y + s * 0.66, { size: Math.max(11, s * 0.15), color: '#fff', stroke: 'rgba(0,0,0,.55)', maxW: s * 1.3 });
  // mũi tên hướng
  const v = DV[d]; ctx.save(); ctx.translate(g.cx + v[0] * g.dx * 0.48, g.cy + v[1] * g.dy * 0.48); ctx.rotate(Math.atan2(v[1], v[0])); ctx.fillStyle = 'rgba(255,255,255,' + (0.18 + bump * 0.5) + ')'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -9); ctx.lineTo(-6, 9); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawLane(p, ln) {
  const th = THEMES[skin], g = geo(ln);
  ctx.save(); ctx.translate(ln.x, ln.y); if (ln.rot) { ctx.translate(ln.w, ln.h); ctx.rotate(Math.PI); }
  ctx.beginPath(); ctx.rect(0, 0, ln.w, ln.h); ctx.clip();
  factoryBg(ln.w, ln.h, th);
  ctx.translate(S.fx.sx, S.fx.sy);
  // máng trượt
  const chx = g.cx - g.dx * 0.62, chy = g.cy - g.dy * 0.98;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(chx - 26, chy - 30); ctx.lineTo(chx + 26, chy - 30); ctx.lineTo(g.cx + 20, g.cy - 30); ctx.lineTo(g.cx - 30, g.cy - 20); ctx.closePath(); ctx.fill();
  S.rr(chx - 30, chy - 44, 60, 28, 8, '#4a5560'); S.rr(chx - 24, chy - 38, 48, 16, 5, '#1d2329');
  // bàn xoay
  const rr = Math.min(g.dx, g.dy) * 0.52;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(g.cx, g.cy + 8, rr * 1.04, rr * 0.98, 0, 0, TAU); ctx.fill();
  const tg = ctx.createRadialGradient(g.cx - rr * 0.3, g.cy - rr * 0.4, 4, g.cx, g.cy, rr); tg.addColorStop(0, '#d9dee3'); tg.addColorStop(1, '#7b8691'); ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(g.cx, g.cy, rr, 0, TAU); ctx.fill();
  ctx.strokeStyle = th[4]; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(g.cx, g.cy, rr - 3, 0, TAU); ctx.stroke();
  ctx.save(); ctx.translate(g.cx, g.cy); ctx.rotate(G.t * 0.6); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 2; for (let k = 0; k < 8; k++) { ctx.rotate(TAU / 8); ctx.beginPath(); ctx.moveTo(rr * 0.25, 0); ctx.lineTo(rr * 0.82, 0); ctx.stroke(); } ctx.restore();
  // vòng thời gian
  if (p.item && G.intro <= 0) { const f = clamp(1 - p.it / p.win, 0, 1); ctx.strokeStyle = f < 0.3 ? '#ff4d4d' : p.item.kind === 'bomb' ? '#9dffb6' : '#ffd166'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(g.cx, g.cy, rr + 8, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke(); }
  p.rule.dirs.forEach((d, k) => drawBin(p, g, d, p.rule.cats[k]));
  // đồ vật đang tới
  if (p.item) { const a = ease.out ? ease.out(1 - p.arrive) : 1 - p.arrive, x = lerp(chx, g.cx, a), y = lerp(chy - 30, g.cy, a); const wob = p.item.kind === 'bomb' ? Math.sin(S.t * 30) * 0.05 : 0; drawItem(p.item, x, y + Math.sin(S.t * 4) * 2, g.is * (0.6 + 0.4 * a), wob); }
  for (const f of p.fly) { const t = Math.min(1, f.t), x = lerp(f.x0, f.x1, ease.out(t)), y = lerp(f.y0, f.y1, ease.out(t)) - Math.sin(t * Math.PI) * 26; ctx.globalAlpha = f.t > 1 ? Math.max(0, 1 - (f.t - 1) * 6) : 1; drawItem(f.it, x, y, g.is * (1 - t * 0.45), f.rot * t); ctx.globalAlpha = 1; }
  if (p.bad > 0) { ctx.fillStyle = 'rgba(255,60,60,' + p.bad * 0.22 + ')'; ctx.fillRect(-20, -20, ln.w + 40, ln.h + 40); }
  if (p.stun > 0) S.text(T('Choáng!', 'Stunned!'), g.cx, g.cy - rr - 22, { size: 16, color: '#ff8a8a', stroke: 'rgba(0,0,0,.6)' });
  // luật
  const rl = FAMS[p.rule.fam], top = G.ps.length > 1 ? 30 : 66, by = G.ps.length > 1 ? g.cy - rr - 58 : 64;
  if (p.ruleFlash > 0) { const k = Math.min(1, p.ruleFlash * 2); ctx.globalAlpha = k; const bw = Math.min(300, ln.w - 150); S.rr(ln.w / 2 - bw / 2, by, bw, 40, 12, 'rgba(255,196,61,.95)'); S.text((G.changes ? T('ĐỔI LUẬT: ', 'NEW RULE: ') : '') + T(rl.vi, rl.en), ln.w / 2, by + 20, { size: 15, color: '#2b1d00', maxW: bw - 12 }); ctx.globalAlpha = 1; }
  else S.text(T(rl.vi, rl.en), ln.w / 2, top + 10, { size: 12.5, color: 'rgba(255,255,255,.75)', maxW: ln.w - 140 });
  if (G.ps.length > 1) {
    const pc = p.i ? '#4dabf7' : '#ff7b54'; S.rr(10, 8, 120, 32, 10, 'rgba(0,0,0,.45)'); S.text((p.i ? 'P2 ' : 'P1 ') + fmt(p.score), 70, 24, { size: 16, color: pc });
    S.text(Math.ceil(G.dt) + 's', ln.w - 40, 24, { size: 16, color: G.dt < 10 ? '#ff8a8a' : '#fff' });
  }
  ctx.restore();
}
function hud() {
  const p = G.ps[0];
  S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#2b3a4a', icon: icons.home, focus: false, on: toMenu });
  S.panel(66, 12, S.W - 78, 44, { r: 14, fill: 'rgba(0,0,0,.45)', blur: 0, oy: 0 });
  for (let k = 0; k < (p.lives0 || 3); k++) S.text('♥', 88 + k * 22, 34, { size: 19, color: k < p.lives ? '#ff4d6d' : 'rgba(255,255,255,.15)' });
  if (G.mode === 'camp') { const bw = Math.min(160, S.W - 300), bx = S.W / 2 - bw / 2 + 20; S.rr(bx, 28, bw, 10, 5, 'rgba(255,255,255,.15)'); S.rr(bx, 28, Math.max(10, bw * Math.min(1, p.sorted / G.pl.need)), 10, 5, '#1fbf7a'); S.text(p.sorted + '/' + G.pl.need, bx + bw / 2, 20, { size: 10.5, color: 'rgba(255,255,255,.8)' }); }
  else S.text(p.sorted + T(' món', ' items'), S.W / 2 + 10, 34, { size: 14, color: '#fff' });
  S.text(fmt(p.score), S.W - 26, 34, { size: 19, align: 'right', color: '#ffd166' });
  if (p.combo >= 5) S.text('×' + (1 + Math.floor(p.combo / 10)) + ' · ' + p.combo, S.W - 26, 72, { size: 13, align: 'right', color: '#9dffb6', stroke: 'rgba(0,0,0,.5)' });
}
function render() {
  if (scene === 'menu') return menu();
  if (!G) return;
  const ls = lanes(); G.ps.forEach((p, i) => drawLane(p, ls[i]));
  if (G.ps.length > 1) { ctx.fillStyle = '#0a0d12'; if (S.W > S.H) ctx.fillRect(S.W / 2 - 2, 0, 4, S.H); else ctx.fillRect(0, S.H / 2 - 2, S.W, 4); }
  P.draw(ctx);
  if (scene === 'play') { if (G.online) netHud(); else if (G.ps.length === 1) hud(); else S.btn({ id: 'home', x: S.W / 2 - 22, y: S.W > S.H ? S.H - 56 : S.H / 2 - 22, w: 44, h: 44, r: 12, color: '#2b3a4a', icon: icons.home, focus: false, on: toMenu }); }
  if (G.intro > 0) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, S.W, S.H);
    if (G.online) S.text(T('Bạn', 'You') + '  vs  ' + NET.foeName + '  ·  ' + Math.max(1, Math.ceil(G.intro - 0.5)), S.W / 2, S.H * 0.32, { size: 18, color: '#ffd166', stroke: 'rgba(0,0,0,.5)', maxW: S.W - 30 });
    S.text(G.mode === 'camp' ? T('Ca ', 'Shift ') + (G.lv + 1) + (G.pl.rush ? T(' · GIỜ CAO ĐIỂM', ' · RUSH HOUR') : '') : G.mode === 'duel' ? T('Thi phân loại 60 giây', '60-second sort-off') : T('Dây chuyền vô tận', 'Endless line'), S.W / 2, S.H * 0.42, { size: 26, color: '#fff', stroke: '#000', maxW: S.W - 30 });
    S.text(G.ps.length > 1 ? (Hub.isTouch ? T('Vuốt hoặc chạm về phía thùng đúng', 'Swipe or tap toward the right bin') : 'P1: A / D  ·  P2: ← / →') : Hub.isTouch ? T('Vuốt hoặc chạm về phía thùng đúng', 'Swipe or tap toward the right bin') : T('Phím mũi tên / WASD đẩy vào thùng', 'Arrow keys / WASD push into a bin'), S.W / 2, S.H * 0.42 + 34, { size: 14, color: '#ffd166', maxW: S.W - 30 });
  }
  if (scene === 'result' && res) resultCard(S, res, resT);
}
function menu() {
  const wide = S.W > S.H * 1.15, th = THEMES[skin];
  factoryBg(S.W, S.H, th);
  const col = wide ? Math.min(380, S.W * 0.46) : Math.min(400, S.W - 24), lx = wide ? S.W * 0.27 - col / 2 + 10 : S.W / 2 - col / 2, rx = wide ? S.W * 0.73 - col / 2 - 10 : lx, lcx = wide ? S.W * 0.27 : S.W / 2;
  if (wide) {
    // minh hoạ: các món đồ xoay quanh
    const items = [{ kind: 'color', shp: 0, col: 0 }, { kind: 'shape', shp: 3, col: 2 }, { kind: 'num', n: 7, col: 1 }, { kind: 'trash', cat: 0, v: 0 }, { kind: 'trash', cat: 3, v: 1 }, { kind: 'gold' }];
    const cy = 178, orb = (front) => items.forEach((it, k) => { const a = S.t * 0.7 + (k * TAU) / items.length; if ((Math.sin(a) > 0) !== front) return; drawItem(it, lcx + Math.cos(a) * 110, cy + Math.sin(a) * 40, front ? 22 : 18, Math.sin(S.t + k) * 0.2); });
    orb(false);
    const tg = ctx.createRadialGradient(lcx - 20, cy - 20, 4, lcx, cy, 60); tg.addColorStop(0, '#d9dee3'); tg.addColorStop(1, '#7b8691'); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(lcx, cy + 8, 58, 28, 0, 0, TAU); ctx.fill(); ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(lcx, cy, 56, 26, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = th[4]; ctx.lineWidth = 4; ctx.stroke();
    orb(true);
  }
  S.text(T('PHÂN LOẠI', 'SORT'), lcx, wide ? 46 : 42, { size: wide ? 44 : 36, color: '#fff', stroke: '#ff7b54', sw: 9 });
  S.text(T('THẦN TỐC', 'RUSH'), lcx, wide ? 86 : 78, { size: wide ? 26 : 22, color: '#ffd166', stroke: '#1b2430', sw: 6 });
  let y = wide ? 26 : 104;
  const tabs = [['camp', 'Ca làm', 'Shifts'], ['endless', 'Vô tận', 'Endless'], ['duel', '2 người', '2 players']], tw = (col - 12) / 3;
  tabs.forEach(([id, vi, en], k) => S.btn({ id: 't-' + id, x: rx + k * (tw + 6), y, w: tw, h: 40, r: 12, label: T(vi, en), size: 14, color: tab === id ? '#ff7b54' : '#2b3a4a', on: () => { tab = id; Hub.set('tab', id); } }));
  y += 54; const bottom = S.H - 16;
  if (tab === 'camp') {
    const pl = plan(sel);
    S.text(T('Ca ', 'Shift ') + (sel + 1) + ' / ' + SHIFTS + '  ·  ★ ' + L.total() + '/' + SHIFTS * 3, rx + col / 2, y + 6, { size: 14, color: '#fff' }); y += 20;
    const avail = bottom - y - 66 - 64 - (wide ? 0 : 150);
    y += levelGrid(S, L, rx, y, col, Math.max(80, avail), sel, (i) => { sel = i; Hub.set('sel', i); }, { cols: 6, rows: 5, boss: (i) => i % 5 === 4, color: '#3d5a73', bossColor: '#ff7b54' }) + 6;
    S.panel(rx, y, col, 54, { r: 14, fill: 'rgba(5,10,15,.85)', blur: 8, oy: 2 });
    const nw = { 3: T('Mới: phân loại theo HÌNH', 'New: sort by SHAPE'), 6: T('Mới: phân loại theo SỐ', 'New: sort by NUMBER'), 8: T('Mới: BOM – đừng chạm, để nó tự tắt!', 'New: BOMBS – leave them alone!'), 10: T('Mới: 3 thùng', 'New: 3 bins'), 13: T('Mới: phân loại RÁC', 'New: RECYCLING'), 16: T('Mới: 4 thùng', 'New: 4 bins'), 20: T('Mới: MÀU MỰC – đừng đọc chữ!', 'New: INK colour – ignore the word!') }[sel];
    S.text(pl.need + T(' món · ', ' items · ') + pl.bins + T(' thùng · đổi luật mỗi ', ' bins · rule change every ') + pl.change + (pl.rush ? T(' · Giờ cao điểm', ' · Rush hour') : ''), rx + col / 2, y + 18, { size: 12.5, color: '#fff', maxW: col - 20 });
    S.text(nw ? '✦ ' + nw : T('Sai thùng hoặc quá chậm mất 1 tim', 'Wrong bin or too slow costs a heart'), rx + col / 2, y + 38, { size: 11.5, color: nw ? '#ffd166' : 'rgba(255,255,255,.7)', maxW: col - 20, weight: 700 });
    y += 64;
    if (!wide) CAR.draw(S, rx, y, col, { acc: '#ff7b54' });
    DF.btn(S, rx + col * 0.28 + 6, bottom - 54, col * 0.26, 52);
    S.btn({ id: 'skin', x: rx, y: bottom - 54, w: col * 0.28, h: 52, r: 16, label: T('Xưởng', 'Plant'), sub: T(th[0], th[1]), color: th[4], size: 14, on: cycleSkin });
    S.btn({ id: 'go', x: rx + col * 0.54 + 12, y: bottom - 54, w: col * 0.46 - 12, h: 52, r: 16, label: T('Vào ca!', 'Start shift!'), sub: T('Ca ', 'Shift ') + (sel + 1), color: '#ff7b54', def: true, icon: icons.play, on: () => start('camp', sel) });
  } else if (tab === 'endless') {
    S.panel(rx, y, col, 120, { fill: 'rgba(5,10,15,.85)' });
    S.text(T('Dây chuyền chạy mãi, ngày càng nhanh,', 'The line never stops – faster and faster,'), rx + col / 2, y + 24, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('luật đổi mỗi 12 món, thêm thùng dần.', 'new rule every 12 items, more bins later.'), rx + col / 2, y + 44, { size: 12.5, color: '#fff', maxW: col - 20, weight: 700 });
    S.text(T('Kỷ lục: ', 'Best: ') + fmt(Hub.best('endless') || 0), rx + col / 2, y + 84, { size: 19, color: '#ffd166' });
    if (!wide) CAR.draw(S, rx, y + 134, col, { acc: '#ff7b54' });
    DF.btn(S, rx, bottom - 54, col * 0.36, 52);
    S.btn({ id: 'go', x: rx + col * 0.36 + 10, y: bottom - 54, w: col * 0.64 - 10, h: 52, r: 16, label: T('Bắt đầu', 'Start'), color: '#ff7b54', def: true, icon: icons.play, on: () => start('endless') });
  } else {
    S.panel(rx, y, col, 150, { fill: 'rgba(5,10,15,.85)' });
    const ls = [T('Mỗi người một bàn xoay, 2 thùng.', 'Each player gets a table with 2 bins.'), Hub.isTouch ? T('Vuốt/chạm trong nửa màn hình của mình.', 'Swipe/tap inside your half.') : T('Người 1: A / D · Người 2: ← / →', 'P1: A / D · P2: ← / →'), T('Sai thùng bị choáng; luật đổi mỗi 12 giây.', 'Wrong bin stuns you; rules change every 12 s.'), T('60 giây – ai nhiều điểm hơn thắng!', '60 seconds – most points wins!')];
    ls.forEach((l, k) => S.text(l, rx + col / 2, y + 28 + k * 30, { size: 14, color: k === 3 ? '#ffd166' : '#fff', maxW: col - 20, weight: 700 }));
    if (NET.supported) { const hw = (col - 10) / 2; S.btn({ id: 'go', x: rx, y: bottom - 54, w: hw, h: 52, r: 16, label: T('Thi đấu!', 'Sort-off!'), sub: T('cùng máy', 'same device'), color: '#ff7b54', def: true, icon: icons.play, on: () => start('duel') }); S.btn({ id: 'online', x: rx + hw + 10, y: bottom - 54, w: hw, h: 52, r: 16, label: '🌐 Online', sub: T('mỗi người một máy', 'one device each'), color: '#3d6fd6', on: netOpen }); }
    else S.btn({ id: 'go', x: rx, y: bottom - 54, w: col, h: 52, r: 16, label: T('Thi đấu!', 'Sort-off!'), color: '#ff7b54', def: true, icon: icons.play, on: () => start('duel') });
  }
  if (wide) CAR.draw(S, lx, S.H - 152, col, { acc: '#ff7b54' });
}
function cycleSkin() { const own = THEMES.map((a, k) => k).filter((k) => CAR.has(THEMES[k][2])); skin = own[(own.indexOf(skin) + 1) % own.length]; Hub.set('skin', skin); if (own.length < 2) Hub.toast(T('Lên cấp 3 để mở xưởng mới', 'Reach level 3 for a new plant')); }

// ---------- Điều khiển ----------
const ptr = new Map();
function laneAt(x, y) { const ls = lanes(); for (let i = 0; i < ls.length; i++) { const l = ls[i]; if (x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.h) return i; } return 0; }
function dirFrom(p, dx, dy) {
  // chọn thùng có hướng gần nhất với vector (dx, dy)
  let best = null, bd = -2; const m = Math.hypot(dx, dy) || 1;
  for (const d of p.rule.dirs) { const v = DV[d], dot = (v[0] * dx + v[1] * dy) / m; if (dot > bd) { bd = dot; best = d; } }
  return best;
}
S.handlers.down = (x, y, id) => { if (scene !== 'play' || !G) return; ptr.set(id, { x, y, lane: laneAt(x, y), done: false }); };
S.handlers.move = (x, y, id) => {
  const q = ptr.get(id); if (!q || q.done || !G) return; const dx = x - q.x, dy = y - q.y;
  if (Math.hypot(dx, dy) > 34) { q.done = true; const ln = lanes()[q.lane], s = ln.rot ? -1 : 1; sortItem(q.lane, dirFrom(G.ps[q.lane], dx * s, dy * s)); }
};
S.handlers.up = (x, y, id) => {
  const q = ptr.get(id); ptr.delete(id); if (!q || q.done || !G || scene !== 'play') return;
  const ln = lanes()[q.lane], g = geo(ln), s = ln.rot ? -1 : 1;
  const lx = (x - ln.x - (ln.rot ? ln.w - g.cx : g.cx)) * s, ly = (y - ln.y - (ln.rot ? ln.h - g.cy : g.cy)) * s;
  if (Math.hypot(lx, ly) < 24) return;
  sortItem(q.lane, dirFrom(G.ps[q.lane], lx / g.dx, ly / g.dy));
};
const K1 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
S.handlers.key = (c) => {
  if (scene !== 'play' || !G) return;
  if (G.mode === 'duel' && !G.online) { if (c === 'KeyA') sortItem(0, 'left'); else if (c === 'KeyD') sortItem(0, 'right'); else if (c === 'ArrowLeft') sortItem(1, 'left'); else if (c === 'ArrowRight') sortItem(1, 'right'); return; }
  if (K1[c]) sortItem(0, K1[c]);
};
S.handlers.pad = (a) => { if (G && (G.mode !== 'duel' || G.online) && DV[a]) sortItem(0, a); };
Hub.on('restart', () => { if (G && G.online) { if (scene === 'result') netAgain(); else Hub.toast(T('Đang đấu online – không chơi lại giữa chừng được', 'Online match in progress'), 1500); return; } return G ? start(G.mode, G.lv) : start(tab, sel); });
Hub.onBack(() => { if (scene === 'result') { toMenu(); return true; } });
run(S, update, render);
// ---------- [w25] Online ----------
function netOpen() { if (NET.active) NET.ready(); else NET.open(); }
function netAgain() { if (NET.active) { res = null; scene = 'menu'; G = null; S.nav = true; NET.ready(); } else { toMenu(); netOpen(); } }
function netLeave() { NET.leave(true); toMenu(); }
function netResult(r) {
  if (!G || !G.online) return;
  G.over = true;
  const me = r.mine || { v: G.ps[0].score, s: G.ps[0].sorted }, foe = r.theirs || NET.peer.last || { v: 0, s: 0 };
  Hub.unlock('duel');
  res = { won: r.win, title: r.forfeit ? T('Đối thủ bỏ cuộc – bạn thắng!', 'Rival left – you win!') : r.win ? T('Bạn thắng!', 'You win!') : r.tie ? T('Hoà!', 'Draw!') : T('Bạn thua!', 'You lose!'), sub: '🌐 ' + T('Bạn', 'You') + ' – ' + NET.foeName, score: fmt(me.v) + ' – ' + fmt(foe.v || 0),
    lines: [me.s + ' – ' + (foe.s || 0) + T(' món', ' items') + ' · ' + T('Tỉ số ', 'Tally ') + r.wins[0] + ' – ' + r.wins[1]] };
  res.buttons = NET.active ? [{ id: 'r-menu', label: T('Rời phòng', 'Leave'), color: '#2b3a4a', icon: icons.home, on: netLeave }, { id: 'r-retry', label: T('Đấu lại', 'Rematch'), color: '#ff7b54', icon: icons.retry, def: true, on: netAgain }]
    : [{ id: 'r-menu', label: 'Menu', color: '#2b3a4a', icon: icons.home, on: toMenu }, { id: 'r-retry', label: T('Phòng mới', 'New room'), color: '#3d6fd6', icon: icons.retry, def: true, on: netAgain }];
  resT = 0; scene = 'result'; S.nav = true; S.focusId = null; (r.win ? sfx.win : sfx.lose)();
}
function netHud() {
  const p = G.ps[0], s = NET.peer.last;
  S.btn({ id: 'home', x: 12, y: 12, w: 44, h: 44, r: 12, color: '#2b3a4a', icon: icons.home, focus: false, on: netLeave });
  S.panel(66, 12, S.W - 78, 44, { r: 14, fill: 'rgba(0,0,0,.45)', blur: 0, oy: 0 });
  S.text(Math.ceil(G.dt) + 's', 100, 34, { size: 18, color: G.dt < 10 ? '#ff8a8a' : '#fff' });
  S.text(T('Bạn ', 'You ') + fmt(p.score), S.W / 2 + 10, 34, { size: 16, color: '#ffd166', maxW: (S.W - 200) / 2 });
  S.text(NET.foeName.slice(0, 10) + ' ' + fmt(s ? s.v : 0), S.W - 26, 34, { size: 15, align: 'right', color: '#8fd0ff', maxW: (S.W - 200) / 2 });
  if (p.combo >= 5) S.text('×' + (1 + Math.floor(p.combo / 10)) + ' · ' + p.combo, S.W - 26, 72, { size: 13, align: 'right', color: '#9dffb6', stroke: 'rgba(0,0,0,.5)' });
  if (G.over && !res) S.text(T('Hết giờ! Chờ kết quả…', 'Time! Waiting for result…'), S.W / 2, S.H * 0.5, { size: 20, color: '#fff', stroke: 'rgba(0,0,0,.6)', sw: 6 });
}
window.__t = { get scene() { return scene; }, get G() { return G; }, get res() { return res; }, net: NET, start, sortItem, toMenu, L, plan, makeRule, genItem, rng };
if (window.__t) window.__t.DF = DF;
