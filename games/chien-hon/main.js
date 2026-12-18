// Chiến Hồn – vòng lặp chính, các chế độ đấu, HUD.
import { Battle, fighter, rng } from './logic.js';
import { WEAPONS, SKILLS, SKILL, WEAPON, MAPS, MAP, CAMPAIGN, DIFF, COLORS, BEASTS, REGIONS } from './data.js';
import { Scene } from './scene.js';
import { rgba, LOOKS, drawHuman, visOf } from './paint.js';
import { Input, Touch, bindTouch, touchLayout } from './input.js';
import { sfx, music, impact, swingSfx, castSfx, musicMode, musicHint, moveSfx } from './audio.js';
import { qAdd, mAdd, rankFoe, rankResult, tierOf, TIERS } from './quests.js';
import { matchEnd } from './progression.js';
import { S, persist, addGold, validLoad, playerSpec, grant, owns, campReward, campIndex, campTotal } from './state.js';
import { UI, drawFoot } from './ui.js';
import { Tut } from './tutorial.js';
import { Adventure } from './adv.js';

const Hub = window.Hub; Hub.textInput = true;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let VW = 960, VH = 540, SC = 1, DPR = 1, resK = 1, drawn = false;
const scene = new Scene();
// đồ họa: tự động (gợi ý thiết bị → bậc khởi đầu, tụt khung → hạ dần, dư sức → nâng thận trọng) / cao / thấp; S.opt.quality giữ 0|1 cho mã cũ
const gfxMode = () => S.opt.gfx || (S.opt.quality === 0 ? 'low' : 'auto');
const weakDev = () => (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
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
function layoutTouch(sides) { touchLayout(VW, VH, sides); const k = S.opt.tbSz || 1; if (k === 1) return; const sa = Touch.safe, oy = VH - sa.b;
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
  layoutTouch(G && G.kind === 'duo' ? 2 : 1);
  // đổi cỡ canvas xoá trắng nó; ResizeObserver chạy sau rAF nên phải vẽ lại ngay, không thì khung này hiện canvas trống/lệch
  if (grown && G && G.b && boot <= 0) render(Hub.paused ? 1 : acc / STEP, 0);
}
let snapCam = false;
const toLogical = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) / r.width * VW, (cy - r.top) / r.height * VH]; };
toLogical.vw = () => VW;
new ResizeObserver(() => resize()).observe(cv.parentElement); window.addEventListener('resize', () => resize());

// ---------- trạng thái trận ----------
let G = null; // { kind, b, p1, p2, phase, phaseT, ... }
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
    look: { skin: '#e8b98f', hair: ['mohawk', 'long', 'swept', 'spiky'][i % 4], hairC: ['#ffffff', '#e8536f', '#1e1a2a', '#f2d16a'][i % 4], outfit: B.col, pants: '#1a1626' }, gear: BGEAR[Math.min(i, BGEAR.length - 1)] };
}
function mkFighter(spec, team, x, face, ctrl) { const f = fighter({ ...spec, team, x, face, ctrl: ctrl || 'ai' }); return f; }

export const API = {
  bossList,
  get S() { return S; }, T, scene,
  start(kind, cfg) { startMode(kind, cfg || {}); },
  menu() { toMenu(); },
  resize, sc: () => SC, vw: () => VW, vh: () => VH,
  setQuality(q) { S.opt.gfx = q ? 'high' : 'low'; API.setGfx(S.opt.gfx); },
  setGfx(m) { S.opt.gfx = m; S.opt.gfxLv = null; qLv = startLv(); resK = ladder()[qLv][1]; const q = gfxQ(); S.opt.quality = q; scene.quality = q; QC.reset(); persist(); resize(false); scene.mapId = null; if (scene.map) scene.setMap(scene.map.id, SC); },
  gfxLevel: () => ({ lv: qLv, q: scene.quality, resK, dpr: DPR, hz: QC.hz() }),
  gfxMode, touchRelayout() { layoutTouch(G && G.kind === 'duo' ? 2 : 1); }
};

function newBattle(map, opt) { const b = new Battle({ map, rand: Math.random, ...opt }); scene.reset(); scene.setMap(map, SC); return b; }
function startMode(kind, cfg) {
  UI.hide(); hudReset(); Tut.close(); Input.active = true; Touch.on = Hub.isTouch || Touch.on;
  G = { kind, cfg, round: 1, wins: [0, 0], phase: 'intro', phaseT: 0, wave: 0, stats: { dealt: 0, taken: 0, combo: 0, parries: 0, kills: 0 }, t0: performance.now() };
  layoutTouch(kind === 'duo' ? 2 : 1); if (rotCheck) setTimeout(rotCheck, 0); // hiện gợi ý xoay ngay khi vào trận (không đợi nhịp 250 ms)
  if (kind === 'adv') { G.adv = new Adventure(API, scene); G.adv.enter(cfg.region != null ? cfg.region : (S.adv && S.adv.region) || 0); G.b = G.adv.b; G.p1 = G.adv.p; G.phase = 'fight'; music(true, { bpm: 112, key: 1, map: G.b.map && G.b.map.id }); Hub.started(); return; }
  if (kind === 'lab') { setupLab(); music(false); Hub.started(); return; }
  if (kind === 'tut') { setupTut(); music(false); Hub.started(); return; }
  setupRound(); music(true, { bpm: kind === 'surv' ? 140 : 132, key: Math.floor(Math.random() * 3), map: G.b.map && G.b.map.id, boss: !!(G.foe && G.foe.boss) }); Hub.started(); S.stats.played++;
  if (kind === 'rank') { S.rankLive = 1; persist(true); } else persist(); // trận xếp hạng đang dở: đóng/tải lại trang giữa trận vẫn tính thua (xem rankForfeit lúc khởi động)
}
function setupRound() {
  const k = G.kind, c = G.cfg, map = c.map || S.opt.map; G.phase = 'intro'; G.phaseT = 0; hudReset();
  const own = k === 'camp' || k === 'rank'; const L1 = own ? validLoad(S.loadP, true) : validLoad(S.load, false);
  const p1spec = playerSpec(L1, { progress: true, name: S.name || T('Bạn', 'You') });
  if (k === 'duo') {
    G.b = newBattle(map); const L2 = validLoad(S.load2, false);
    G.p1 = G.b.add(mkFighter({ ...playerSpec(L1, { progress: false, name: 'P1' }), train: {} }, 0, -260, 1, 'human'));
    G.p2 = G.b.add(mkFighter({ ...playerSpec(L2, { progress: false, name: 'P2' }), train: {} }, 1, 260, -1, 'human'));
    return;
  }
  if (k === 'surv') { G.b = newBattle(map, { noEnd: true }); G.p1 = G.b.add(mkFighter(p1spec, 0, -200, 1, 'human')); G.wave = 0; nextWave(); G.phase = 'fight'; G.phaseT = 0; return; }
  G.b = newBattle(map);
  G.p1 = G.b.add(mkFighter(p1spec, 0, -260, 1, 'human'));
  if (k === 'camp') {
    const ch = CAMPAIGN[c.ch], e = ch.fights[c.fi];
    G.b.map = MAP[ch.map]; G.foe = G.b.add(mkFighter({ w: e.w, s: e.s, lv: e.lv, hp: e.hp, sc: e.sc || 1, col: e.col, name: T(e.name, e.en), boss: !!e.boss, slv: Object.fromEntries(e.s.map((s) => [s, Math.min(5, 1 + Math.floor(e.lv / 3))])), dmgMul: 0.85 + e.lv * 0.035 }, 1, 260, -1));
  } else if (k === 'boss') {
    const d = c.diff != null ? c.diff : S.opt.diff, B = bossList().find((x) => x.id === c.boss) || bossList()[0];
    G.b.map = MAP[B.map]; G.foe = G.b.add(mkFighter(bossSpec(B, d), 1, 260, -1)); G.foe.en = 60;
  } else if (k === 'squad') {
    const d = c.diff != null ? c.diff : S.opt.diff, n = c.n || S.opt.squadN, lv = DLV[d];
    for (let i = 0; i < n; i++) G.b.add(mkFighter(randomFoe(Math.max(1, lv - 1), 0.42 * HMUL[d], { dmgMul: 0.7 * DMUL[d] }), 1, 160 + i * 110, -1));
    G.b.squad = true;
  } else if (k === 'rank') {
    const t = c.tier != null ? c.tier : tierOf(), R = rankFoe(t);
    if (!G.foeSpec) G.foeSpec = { ...randomFoe(R.lv, 1), name: pick(NAMES1) + ' ' + pick(NAMES2) };
    G.foe = G.b.add(mkFighter({ ...G.foeSpec, lv: R.lv, hp: (G.foeSpec.hp || 1) * R.hp, dmgMul: (G.foeSpec.dmgMul || 1) * R.dmg, slv: Object.fromEntries(G.foeSpec.s.map((s) => [s, 1 + Math.floor(t / 1.5)])) }, 1, 260, -1));
  } else {
    const d = c.diff != null ? c.diff : S.opt.diff, lv = DLV[d];
    const spec = c.foe ? { ...c.foe, lv, name: c.foe.name || pick(NAMES1) + ' ' + pick(NAMES2) } : randomFoe(lv, 1);
    if (!G.foeSpec) G.foeSpec = spec; G.foe = G.b.add(mkFighter({ ...G.foeSpec, hp: (G.foeSpec.hp || 1) * HMUL[d], dmgMul: (G.foeSpec.dmgMul || 1) * DMUL[d], slv: Object.fromEntries(G.foeSpec.s.map((s) => [s, 1 + Math.floor(d / 2)])) }, 1, 260, -1));
  }
}
// ---------- phòng tập ----------
const LAB = { n: 1, beh: 'stand', inf: true, nocd: true, map: null };
const BEH = [['stand', 'Đứng yên', 'Stand'], ['block', 'Đỡ đòn', 'Block'], ['walk', 'Đi lại', 'Walk'], ['fight', 'Đánh trả', 'Fight back']];
function setupLab() {
  const map = LAB.map || S.opt.map; G.b = newBattle(map, { noEnd: true, mode: 'sandbox' }); G.phase = 'fight'; G.phaseT = 0; G.lab = { log: [], combo: 0, last: 0, lastT: -9, best: 0 };
  labPlayer(-220); labDummies(); labBar(true);
}
function labPlayer(x) { const b = G.b; if (G.p1) b.f.splice(b.f.indexOf(G.p1), 1); const L1 = validLoad(S.load, false); G.p1 = b.add(mkFighter({ ...playerSpec(L1, { progress: false, name: S.name || T('Bạn', 'You') }), train: {} }, 0, x, 1, 'human')); }
function labDummies() { const b = G.b; b.f = b.f.filter((f) => f.team === 0); for (let i = 0; i < LAB.n; i++) { const d = b.add(mkFighter({ w: LAB.beh === 'fight' ? 'sword' : 'fist', s: LAB.beh === 'fight' ? ['fire'] : [], lv: 4, hp: 30, name: T('Hình nộm ', 'Dummy ') + (i + 1), col: '#c9a46a', look: { skin: '#d8b07a', hair: 'short', hairC: '#6b4f3a', outfit: '#c9a46a', pants: '#6b4f3a' }, dmgMul: 0.4 }, 1, 160 + i * 150, -1, LAB.beh === 'fight' ? 'ai' : 'none')); d.dummy = true; d.home = d.x; } }
function labStep(dt) {
  const b = G.b, p = G.p1, L = G.lab; if (!p) return;
  if (LAB.inf) p.en = 100; if (LAB.nocd) for (const k in p.cd) p.cd[k] = 0; if (p.dead || p.hp < p.maxHp * 0.25) { p.dead = false; p.hp = p.maxHp; if (p.st === 'dead') p.st = 'idle'; }
  for (const d of b.f) { if (!d.dummy) continue;
    if (d.dead) { d.deadT = (d.deadT || 0) + dt; if (d.deadT > 1.2) { d.dead = false; d.hp = d.maxHp; d.st = 'idle'; d.x = d.home; d.y = 0; d.vx = d.vy = 0; d.deadT = 0; d.fx.burn = d.fx.slow = d.fx.root = 0; } continue; }
    if (b.t - L.lastT > 2.5 && d.hp < d.maxHp) d.hp = d.maxHp;
    if (d.ctrl === 'none') { const inp = d.in; inp.atk = inp.hvy = inp.jump = false; inp.s.fill(false); inp.block = LAB.beh === 'block'; inp.mx = 0;
      if (LAB.beh === 'walk') { d.wt = (d.wt || 0) + dt; inp.mx = Math.sin(d.wt * 0.9 + d.home) > 0 ? 0.6 : -0.6; }
      else if (Math.abs(d.x - d.home) > 30 && d.st !== 'hit' && d.st !== 'down' && b.t - L.lastT > 1.5) inp.mx = Math.sign(d.home - d.x) * 0.5;
      if (LAB.beh === 'block' || LAB.beh === 'stand') d.face = Math.sign(p.x - d.x) || -1; } }
  L.log = L.log.filter((h) => b.t - h[0] < 3);
}
function labHit(e) { const L = G.lab, b = G.b; if (!L || e.team !== 1) return; if (b.t - L.lastT > 2) L.combo = 0; L.combo += e.dmg; L.last = e.dmg; L.lastT = b.t; L.log.push([b.t, e.dmg]); L.best = Math.max(L.best, L.combo); }
function labHUD() { const L = G.lab; if (!L) return; const b = G.b, sum = L.log.reduce((a, h) => a + h[1], 0), span = L.log.length ? Math.max(1, b.t - L.log[0][0]) : 1;
  const lines = [T('Đòn vừa rồi: ', 'Last hit: ') + Math.round(L.last), T('Chuỗi: ', 'Chain: ') + Math.round(L.combo) + '  (' + T('cao nhất ', 'best ') + Math.round(L.best) + ')', 'DPS: ' + Math.round(sum / span)];
  const narrow = VW < 700, sa = Touch.safe, w = narrow ? 200 : 236, h = 64, x = narrow ? 14 + sa.l : VW - 14 - sa.r - w, y = (narrow ? (VH > VW ? 104 : 92) : 64) + sa.t;
  ctx.save(); ctx.fillStyle = 'rgba(8,6,16,0.72)'; slant(x, y, w, h, 10, !narrow); ctx.fill(); ctx.fillStyle = '#d9b25a'; ctx.fillRect(narrow ? x : x + w - 3, y, 3, h);
  ctx.font = '700 ' + (narrow ? 11 : 12) + 'px system-ui'; ctx.textAlign = 'left'; lines.forEach((s, i) => { ctx.fillStyle = i ? 'rgba(244,239,230,0.85)' : '#f3d58c'; ctx.fillText(s, x + 16, y + 19 + i * 17); }); ctx.restore(); }
let labEl = null;
function labBar(on) {
  if (!labEl) { labEl = document.createElement('div'); labEl.className = 'labbar'; document.getElementById('app').appendChild(labEl);
    labEl.addEventListener('click', (e) => { const bt = e.target.closest('button'); if (!bt || !G || G.kind !== 'lab') return; const a = bt.dataset.l; e.stopPropagation(); sfx('ui');
      if (a === 'gear') { G.labPaused = true; Input.active = false; labBar(false); UI.loadout({ back: () => { UI.hide(); Input.active = true; G.labPaused = false; labPlayer(G.p1 ? G.p1.x : -220); labBar(true); } }); return; }
      if (a === 'beh') { const i = BEH.findIndex((x) => x[0] === LAB.beh); LAB.beh = BEH[(i + 1) % BEH.length][0]; labDummies(); }
      if (a === 'n') { LAB.n = LAB.n % 3 + 1; labDummies(); }
      if (a === 'inf') LAB.inf = !LAB.inf; if (a === 'cd') LAB.nocd = !LAB.nocd;
      if (a === 'map') { const i = MAPS.findIndex((m) => m.id === (LAB.map || G.b.map.id)); LAB.map = MAPS[(i + 1) % MAPS.length].id; G.p1 = null; setupLab(); return; }
      if (a === 'reset') { G.p1 = null; setupLab(); return; }
      if (a === 'quit') { labBar(false); toMenu(); return; }
      if (a === 'tog') { labEl.classList.toggle('open'); return; }
      labBar(true); }); }
  labEl.hidden = !on; if (!on) return; const b = BEH.find((x) => x[0] === LAB.beh);
  labEl.innerHTML = `<button data-l="tog" class="ltog">🧪 ${T('Phòng tập', 'Lab')} ▾</button><div class="lbody"><button data-l="gear">🎒 ${T('Đổi vũ khí & chiêu', 'Weapon & skills')}</button><button data-l="beh">🎯 ${T(b[1], b[2])}</button><button data-l="n">👥 ×${LAB.n}</button><button data-l="inf" class="${LAB.inf ? 'on' : ''}">⚡ ${T('Khí vô hạn', 'Infinite ki')}</button><button data-l="cd" class="${LAB.nocd ? 'on' : ''}">⏱ ${T('Không hồi chiêu', 'No cooldown')}</button><button data-l="map">🗺</button><button data-l="reset">↺</button><button data-l="quit">✕ ${T('Thoát', 'Quit')}</button></div>`;
}
// ---------- hướng dẫn (tutorial.js): sân tập riêng, bài học tự nhận biết thành công ----------
function setupTut() { G.b = newBattle(LAB.map || 'temple', { noEnd: true, mode: 'sandbox' }); G.phase = 'fight'; G.phaseT = 0; Tut.start(G, { mk: mkFighter, scene, menu: toMenu, start: API.start, vw: () => VW }); }
const sandbox = () => G.kind === 'lab' || G.kind === 'tut';
function nextWave() {
  const b = G.b; G.wave++; const w = G.wave, lv = Math.min(10, 1 + Math.floor(w / 2)), n = Math.min(4, 1 + Math.floor((w - 1) / 3));
  for (let i = 0; i < n; i++) { const side = i % 2 ? -1 : 1, x = Math.max(-b.W + 80, Math.min(b.W - 80, G.p1.x + side * (420 + i * 60)));
    if (w % 5 === 0 && i === 0) b.add(mkFighter({ ...randomFoe(Math.min(10, lv + 2), 1.4 + w * 0.05, { sc: 1.18, boss: true }), name: T('Trùm đợt ', 'Wave boss ') + w }, 1, x, -side));
    else if (Math.random() < 0.3) { const sp = pick(Object.keys(BEASTS)); b.add(mkFighter({ beast: sp, lv, hp: 0.8 + w * 0.08, dmgMul: 0.6 + w * 0.04, col: undefined, name: BEASTS[sp].vi }, 1, x, -side)); }
    else b.add(mkFighter(randomFoe(lv, 0.4 + w * 0.04, { dmgMul: 0.6 + w * 0.03 }), 1, x, -side)); }
  scene.texts.push({ s: T('ĐỢT ', 'WAVE ') + w, x: 0, y: 0, life: 1.6, c: '#ffd34e', sz: 40, screen: 1 }); sfx('round');
  if (w > 1) G.p1.hp = Math.min(G.p1.maxHp, G.p1.hp + G.p1.maxHp * 0.25);
}

const esc = (x) => String(x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
function starToast() { scene.texts.push({ s: T('THÔNG THẠO +1 ★', 'MASTERY +1 ★'), x: 0, y: 0, life: 1.6, c: '#ffd34e', sz: 30, screen: 1 }); sfx('round'); }
function toMenu() {
  labBar(false); Tut.close(); musicMode('menu'); Input.active = false; G = null; demo(); UI.home();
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
// trận minh hoạ chạy sau menu
function demo() {
  const map = pick(MAPS).id, b = newBattle(map, { noEnd: true }); const a = b.add(mkFighter(randomFoe(6, 9), 0, -200, 1)), c = b.add(mkFighter(randomFoe(6, 9), 1, 200, -1));
  a.en = c.en = 100; G = { kind: 'demo', b, phase: 'fight', phaseT: 0 };
}

// ---------- cập nhật ----------
function update(dt) {
  if (!G) return; const b = G.b;
  if (rotHold && G.kind !== 'demo') { Input.endFrame(); return; } // gợi ý xoay ngang đang che màn hình: giữ nguyên trận (cả màn VS) tới khi xoay/đóng gợi ý
  if (G.phase === 'intro') { G.phaseT += dt; if (G.phaseT > introLen()) { G.phase = 'fight'; G.phaseT = 0; } Input.endFrame(); return; }
  if (G.kind !== 'demo') {
    if (G.kind === 'duo') { Input.apply(G.p1, 'p1', 0); Input.apply(G.p2, 'p2', 1); }
    else if (G.p1 && !G.p1.dead) Input.apply(G.p1, 'solo', 0);
  }
  { const aim = S.opt.aim || 'auto', mouseOn = G.kind !== 'duo' && G.kind !== 'demo' && (aim === 'mouse' || (aim === 'auto' && mouseL && mouseT > touchT)), lk = !mouseOn && aim !== 'free';
    for (let i = 0; i < 2; i++) { const f = i ? G.p2 : G.p1; if (f) { f.lockOn = lk && G.kind !== 'demo'; f.mouseAim = false; } }
    if (mouseOn && G.p1) { G.p1.mouseAim = true; G.p1.mouseX = scene.toWorld(mouseL[0], mouseL[1])[0]; } }
  if (G.p1 && G.p1.lockOn && Input.key('Tab')) cycleTarget(G.p1, b);
  if (!sandbox() && G.kind !== 'duo' && G.kind !== 'demo' && G.p1 && (G.qT = (G.qT || 0) - dt) <= 0) { G.qT = 0.5; const p = G.p1; if (G.qp !== p) { G.qp = p; G.qc = p.casts || 0; G.qd = p.dealt; }
    if ((p.casts || 0) > G.qc) { qAdd('skill', p.casts - G.qc); G.qc = p.casts; } if (p.dealt - G.qd >= 50) { qAdd('dealt', Math.round(p.dealt - G.qd)); G.qd = p.dealt; } if (p.maxCombo >= 5) qAdd('combo', p.maxCombo); }
  if (G.kind === 'adv') { if (G.adv.paused) { Input.endFrame(); return; } G.adv.preStep(dt); }
  if (G.kind === 'lab') { if (G.labPaused) { Input.endFrame(); return; } labStep(dt); }
  if (G.kind === 'tut') Tut.pre(dt);
  for (const f of b.f) { f.px = f.x; f.py = f.y; }
  if (b.squad) squadThrottle(b);
  b.step(dt);
  for (const e of b.ev) onEvent(e); b.ev.length = 0;
  if (G.kind === 'tut') Tut.post(dt);
  if (G.kind !== 'demo' && !sandbox()) musicHint(G.p1, b); // nhạc: trùm/pha 2/máu thấp/đổi vùng
  if (G.kind === 'adv') G.adv.postStep(dt);
  Input.endFrame();
  if (G.kind === 'demo') { for (const f of b.f) if (f.dead && f.deadT > 2) { f.dead = false; f.hp = f.maxHp; f.st = 'idle'; f.x = -f.face * 200; f.y = 0; f.vx = f.vy = 0; } return; }
  if (G.kind === 'surv') { if (G.p1.dead) { if ((G.phaseT += dt) > 2.2 && G.phase !== 'end') endMatch(false); } else if (!b.f.some((f) => f.team === 1 && f.main && !f.dead)) { G.phaseT += dt; if (G.phaseT > 1.6) { G.phaseT = 0; S.best.surv = Math.max(S.best.surv, G.wave); b.f = b.f.filter((f) => f.team === 0 || !f.dead); nextWave(); } } return; }
  if (G.kind === 'adv' || sandbox()) return;
  if (b.over && G.phase === 'fight') { G.phase = 'ko'; G.phaseT = 0; sfx('ko'); }
  if (G.phase === 'ko') { G.phaseT += dt; if (G.phaseT > 2.4) endRound(b.winner); }
}
// đội máy: chỉ 2 kẻ gần nhất được áp sát, số còn lại vờn quanh
const SQF = [];
function squadThrottle(b) {
  const p = G.p1, foes = SQF; foes.length = 0; for (const f of b.f) if (f.team === 1 && !f.dead) foes.push(f); foes.sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x));
  foes.forEach((f, i) => { f.hold = i >= 2; if (f.hold && f.ctrl === 'ai' && f.st !== 'atk' && f.st !== 'cast' && f.st !== 'chan') { const d = Math.abs(f.x - p.x); f.ai.t = Math.max(f.ai.t, 0.05); f.in.mx = d < 300 ? -Math.sign(p.x - f.x) : d > 420 ? Math.sign(p.x - f.x) : 0; f.in.atk = false; } });
}
function onEvent(e) {
  scene.event(e, G.b);
  if (G.kind === 'demo') return; // trận minh hoạ sau menu: im lặng
  if (e.k === 'sfx') { sfx(e.s); return; }
  audioEvent(e); hudEvent(e);
  if (e.k === 'hit' && G.p1) { if (e.f === G.p1.id) Hub.vibrate && Hub.vibrate(e.big ? 35 : 15); }
  if (e.k === 'hit' && G.kind === 'lab') labHit(e);
  if (G.kind === 'tut') Tut.event(e);
  if (e.k === 'hit' && G.kind === 'adv') G.adv.onHit(e);
  const QK = !sandbox() && G.kind !== 'duo';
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
  const need = G.kind === 'camp' || G.kind === 'squad' || G.kind === 'boss' ? 1 : G.kind === 'rank' ? 2 : (G.cfg.rounds || S.opt.rounds) === 1 ? 1 : Math.ceil((G.cfg.rounds || S.opt.rounds) / 2);
  if (winner === 0) G.wins[0]++; else if (winner === 1) G.wins[1]++;
  collect();
  if (G.wins[0] >= need || G.wins[1] >= need) { endMatch(G.wins[0] >= need); return; }
  G.round++; setupRound(); sfx('round');
}
function collect() { const p = G.p1; if (!p) return; G.stats.dealt += p.dealt; G.stats.taken += p.taken; G.stats.combo = Math.max(G.stats.combo, p.maxCombo); S.stats.maxCombo = Math.max(S.stats.maxCombo, p.maxCombo); }
function endMatch(win) {
  if (G.phase === 'end') return; G.phase = 'end'; musicMode(win || G.kind === 'duo' ? 'win' : 'lose'); Input.active = false;
  const k = G.kind, st = G.stats, res = { kind: k, win, stats: st, gold: 0, lines: [] };
  if (k === 'surv') { collect(); const w = G.wave - 1; res.win = true; res.title = T('Trụ được ', 'Survived ') + w + T(' đợt', ' waves'); res.gold = w * 25; if (w > S.best.surv) S.best.surv = w; res.best = S.best.surv; Hub.saveScore(w, 'surv'); if (w >= 10) Hub.unlock('surv10'); }
  else if (k === 'duo') { res.title = win ? T('P1 THẮNG!', 'P1 WINS!') : T('P2 THẮNG!', 'P2 WINS!'); res.score = G.wins.join(' – '); }
  else {
    if (win) S.stats.wins++; else S.stats.losses++;
    const hpPct = G.p1.hp / G.p1.maxHp;
    if (k === 'camp') { const key = G.cfg.ch + '-' + G.cfg.fi, stars = win ? (hpPct >= 0.75 ? 3 : hpPct >= 0.4 ? 2 : 1) : 0, prev = S.camp.stars[key] || 0; res.stars = stars;
      if (win) { res.gold = prev ? 20 + G.cfg.ch * 5 : 80 + G.cfg.ch * 45 + (CAMPAIGN[G.cfg.ch].fights[G.cfg.fi].boss ? 150 + G.cfg.ch * 60 : 0); S.camp.stars[key] = Math.max(prev, stars);
        // phần thưởng lần đầu: đã có sẵn (mua ở Phiêu lưu) → đổi thành 50% giá bằng vàng và báo rõ, không hiện "Mở khoá" suông
        if (!prev) { const rw = campReward(campIndex(CAMPAIGN, G.cfg.ch, G.cfg.fi), campTotal(CAMPAIGN)); if (rw) { if (owns(rw.k, rw.id)) { const g = Math.round((rw.it.price || 0) * 0.5); res.gold += g; res.dupe = { ...rw, gold: g }; setTimeout(() => Hub.toast && Hub.toast('🎁 ' + T('Đã có ', 'Already owned: ') + esc(T(rw.it.vi || rw.it.name || rw.id, rw.it.en || rw.it.vi || rw.id)) + ' → +' + g + ' ' + T('vàng', 'gold'), 3800), 900); } else { grant(rw.k, rw.id); res.unlock = rw; } } }
        // trùm chiến dịch cũng tính vào chỉ số/nhiệm vụ/thành tựu "hạ trùm"
        if (CAMPAIGN[G.cfg.ch].fights[G.cfg.fi].boss) { S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); }
        if (CAMPAIGN[G.cfg.ch].fights[G.cfg.fi].final) Hub.unlock('champion'); if (G.cfg.fi === 4) Hub.unlock('ch' + (G.cfg.ch + 1)); }
      const total = Object.values(S.camp.stars).reduce((a, b) => a + b, 0); if (total >= 90) Hub.unlock('allstars'); }
    else if (k === 'squad') { if (win) { res.gold = 40 * (G.cfg.n || S.opt.squadN) * (1 + (G.cfg.diff ?? S.opt.diff) * 0.5); if ((G.cfg.n || S.opt.squadN) >= 5 && (G.cfg.diff ?? S.opt.diff) >= 3) Hub.unlock('squad5'); } }
    else if (k === 'boss') { if (win) { res.gold = 60 + (G.cfg.diff ?? S.opt.diff) * 45; S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); } }
    else if (k === 'rank') { S.rankLive = 0; const r = rankResult(win); res.gold = r.gold; res.rank = r; res.score = G.wins.join(' – '); if (win) qAdd('rank'); if (r.tier >= 6) Hub.unlock('legend'); }
    else { if (win) { res.gold = 30 + (G.cfg.diff ?? S.opt.diff) * 30; if ((G.cfg.diff ?? S.opt.diff) >= 4) Hub.unlock('legend'); } res.score = G.wins.join(' – '); }
    res.title = win ? T('CHIẾN THẮNG!', 'VICTORY!') : T('THẤT BẠI', 'DEFEAT');
    if (win) { qAdd('win'); if (hpPct >= 0.75) qAdd('flaw'); const L1 = k === 'camp' || k === 'rank' ? S.loadP : S.load; res.star = mAdd(L1.w, 1); }
    if (win && hpPct >= 0.999) Hub.unlock('flawless');
  }
  if (st.combo >= 15) Hub.unlock('combo15'); if (st.parries >= 5) Hub.unlock('parry5');
  // tiến trình dài hạn (progression.js): chỉ số, nhiệm vụ tuần, thành tựu, danh hiệu
  res.prog = matchEnd({ kind: k, win: res.win, hp: G.p1 ? G.p1.hp / G.p1.maxHp : 0, diff: G.cfg.diff ?? S.opt.diff, wave: (G.wave || 1) - 1, tier: G.cfg.tier });
  res.gold = Math.round(res.gold); if (res.gold) addGold(res.gold); persist(true);
  if (res.prog && res.prog.ach && res.prog.ach.length) setTimeout(() => sfx('achieve'), 1500); // tiếng mở thành tựu sau nhạc hiệu
  if (win && k !== 'duo') Hub.sound.play('win'); else if (!win) Hub.sound.play('lose');
  setTimeout(() => UI.result(res), 400);
}
API.retry = () => { const k = G && G.kind, c = G && G.cfg; G.foeSpec = null; startMode(k, c); };
API.next = () => { const c = G.cfg; let fi = c.fi + 1, ch = c.ch; if (fi >= 5) { fi = 0; ch++; } if (ch >= CAMPAIGN.length) { toMenu(); return; } startMode('camp', { ch, fi }); };
API.pause = () => Hub.pause();
API.current = () => G;

// ---------- vòng lặp khung hình + điều chỉnh chất lượng ----------
// Logic chạy bước cố định 120 Hz; vẽ theo nhịp màn hình (60/90/120/144 Hz) với nội suy vị trí.
// Khử rung nhịp: khung dài gần đúng bội số bước (120 Hz → 1 bước, 60 Hz → 2 bước) được khớp vào bội số đó, phần lệch dồn lại
// và trả dần → không còn xen kẽ 0/2 bước mỗi khung trên màn 120 Hz. Tối đa 12 bước/khung (máy quá chậm → chậm lại chứ không xoắn ốc).
const STEP = 1 / 120, MAXSTEP = 12;
let last = 0, acc = 0, drift = 0, fps = 0, fpsN = 0, fpsT = 0, rdt = 0, odd = false, boot = 12, idle = false;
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
      if (avg > budget) { good = 0; if (++slow >= 2 && qLv < L.length - 1) { if (t - upT < 5) { back = Math.min(120, back * 2); block = t + back; } if (chase && avg < 1 / 52) from = { lv: qLv, avg }; setLv(qLv + 1); slow = 0; hold = 1; } return; }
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
  const now = nowT(); const raw = last ? Math.max(0, (now - last) / 1000) : STEP; last = now;
  if (document.hidden) return; // tab ẩn: không vẽ, không chạy logic
  const paused = Hub.paused, t0 = performance.now();
  if (!paused) {
    let d = Math.min(raw, MAXSTEP * STEP); const k = Math.round(d / STEP);
    if (k >= 1 && Math.abs(d - k * STEP) < 0.0007 * k) { drift += d - k * STEP; d = k * STEP; if (Math.abs(drift) > STEP * 0.5) { d += drift; drift = 0; } }
    acc += d; let s = 0; while (acc >= STEP && s < MAXSTEP) { update(STEP); acc -= STEP; s++; } if (s >= MAXSTEP) acc = 0;
  } else { acc = 0; drift = 0; }
  // tạm dừng: khung đã vẽ giữ nguyên dưới lớp phủ → không vẽ lại mỗi khung (đỡ pin/GPU)
  // trận minh hoạ sau menu trên màn > 75 Hz: vẽ 1 khung / 2 (60 fps là đủ, đỡ nóng máy)
  const demoSkip = G && G.kind === 'demo' && QC.hz() > 75 && (odd = !odd);
  rdt += Math.min(0.05, raw);
  // 12 khung đầu chỉ đo nhịp màn hình (trang vừa hiện, chưa cần vẽ); đo khi khung trước cũng không vẽ thì mới đúng nhịp thật
  let skip = boot > 0; if (skip) boot--;
  if (!skip && !(paused && drawn) && !demoSkip) { render(paused ? 1 : acc / STEP, Math.min(0.05, rdt)); rdt = 0; drawn = paused; } else skip = true;
  if (skip && idle) QC.probe(raw); idle = skip;
  if (!paused) drawn = false;
  fpsN++; fpsT += raw; if (fpsT > 0.5) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; }
  QC.frame(raw, (performance.now() - t0) / 1000, !paused && !!G && G.kind !== 'demo' && G.phase !== 'end' && !!$('ui').hidden);
}
// tuỳ chọn hiệu ứng: tắt số sát thương, giảm/tăng độ rung (chỉ co giãn phần rung mới phát sinh)
let shPrev = 0, kPrev = 0;
function fxPrefs() { if (S.opt.nums === 0) scene.nums.length = 0; const k = S.opt.shake == null ? 1 : S.opt.shake; if (k === 1) return;
  if (scene.shake > shPrev) scene.shake = shPrev + (scene.shake - shPrev) * k;
  const kk = Math.hypot(scene.kx, scene.ky); if (kk > kPrev + 0.01) { const m = (kPrev + (kk - kPrev) * k) / kk; scene.kx *= m; scene.ky *= m; } }
const FOCUS = [], DOPT = { lt: null, en: false, scale: 1, bars: 0, names: false, under: null, over: null };
function render(alpha, dt) {
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  if (!G) { ctx.fillStyle = '#120e28'; ctx.fillRect(0, 0, VW, VH); return; }
  const b = G.b, paused = Hub.paused;
  for (const f of b.f) { if (f.px != null && !paused) { f.rx = f.px + (f.x - f.px) * alpha; f.ry = f.py + (f.y - f.py) * alpha; } else { f.rx = f.x; f.ry = f.y; } }
  let focus = null; // mảng/đối tượng dùng lại mỗi khung (không tạo rác cho GC)
  if (G.kind === 'adv') focus = G.adv.focus(); else if (G.kind !== 'demo') { focus = FOCUS; focus.length = 0; for (const f of b.f) if (f.main && !f.dead && (f.team === 0 || Math.abs(f.x - G.p1.x) < 900)) focus.push(f); }
  if (!paused || snapCam) scene.frame(b, focus, VW, VH, paused ? 0 : dt, G.kind === 'adv');
  if (snapCam) { snapCam = false; const c = scene.cam; c.x = c.tx; c.y = c.ty; c.z = c.tz; }
  fxPrefs();
  const o = DOPT, adv = G.kind === 'adv'; o.lt = G.p1 && G.p1.lockOn && G.kind !== 'duo' ? G.p1.lt : null; o.en = Hub.lang() === 'en'; o.scale = SC; o.bars = G.kind === 'demo' ? 0 : G.kind === 'squad' || G.kind === 'surv' || adv ? 1 : 0; o.names = adv; o.under = adv ? G.adv.under : null; o.over = adv ? G.adv.over : null;
  scene.draw(ctx, b, VW, VH, paused ? 0 : dt, o);
  shPrev = scene.shake; kPrev = Math.hypot(scene.kx, scene.ky);
  if (G.kind === 'demo') { ctx.fillStyle = 'rgba(12,8,30,0.35)'; ctx.fillRect(0, 0, VW, VH); return; }
  drawHUD(dt); if (G.kind === 'lab') labHUD();
  if (S.opt.fps) { ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui'; ctx.textAlign = 'left'; ctx.fillText(fps + ' FPS', 8 + Touch.safe.l, VH - 8 - Touch.safe.b); }
}

// ---------- HUD ----------
const SQF2 = [], ADVH = { panel, bar, rr, skillBar, touch: false };
let lagG = {};
// thanh vát chéo kiểu game đối kháng: khung kim loại, vạch chia, phần máu vừa mất nhạt dần
const shCache = new Map();
function shadeHex(hex, k) { const key = hex + k; let v = shCache.get(key); if (v) return v; let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16); if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; shCache.set(key, v); return v; }
function slant(x, y, w, h, sk, flip) { ctx.beginPath(); if (w <= 0) { ctx.rect(x, y, 0, 0); return; } if (!flip) { ctx.moveTo(x + sk, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - sk, y + h); ctx.lineTo(x, y + h); } else { ctx.moveTo(x, y); ctx.lineTo(x + w - sk, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + sk, y + h); } ctx.closePath(); }
function bar(x, y, w, h, v, max, col, back, f, flip, seg) {
  // phần máu vừa mất (nhạt dần): lưu trên chính võ sĩ theo màu thanh (không ghép chuỗi khoá, không phình Map theo số võ sĩ từng xuất hiện)
  const k = Math.max(0, Math.min(1, v / max)), lg = f ? (f._lag || (f._lag = {})) : lagG; let L = lg[col]; if (L == null || L < k) L = k; L += (k - L) * 0.04; lg[col] = L;
  const sk = Math.min(h * 0.9, 12);
  ctx.fillStyle = 'rgba(6,5,12,0.82)'; slant(x - 3, y - 3, w + 6, h + 6, sk + 2, flip); ctx.fill(); ctx.strokeStyle = 'rgba(217,178,90,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = back || 'rgba(255,255,255,0.06)'; slant(x, y, w, h, sk, flip); ctx.fill();
  ctx.save(); slant(x, y, w, h, sk, flip); ctx.clip();
  const lw = w * L; ctx.fillStyle = 'rgba(255,236,200,0.75)'; ctx.fillRect(flip ? x + w - lw : x, y, lw, h);
  const kw = w * k, g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, shadeHex(col, 0.35)); g.addColorStop(0.45, col); g.addColorStop(1, shadeHex(col, -0.45)); ctx.fillStyle = g; ctx.fillRect(flip ? x + w - kw : x, y, kw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(flip ? x + w - kw : x, y + 1, kw, Math.max(1, h * 0.28));
  const n = seg || (h >= 10 ? 10 : 0); if (n) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 1; i < n; i++) { const sx = x + (w * i) / n; ctx.fillRect(sx, y, 1.5, h); } }
  ctx.restore();
}
function rr(x, y, w, h, r) { ctx.beginPath(); r = Math.min(r, w / 2, h / 2); if (w <= 0) { ctx.rect(x, y, 0, 0); return; } ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// ô khí/nộ/thủ gọn khi màn dọc hẹp
function panel(f, x, y, w, flip, label) {
  ctx.save(); const r = f.hp / f.maxHp, hpC = r < 0.25 ? '#e8303f' : r < 0.5 ? '#f29a3a' : '#e9c54a', narrow = w < 300, P = narrow ? 24 : 30;
  // chân dung trong khung lục giác
  const px = flip ? x + w - P : x + P, py = y + P, hex = (R) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(px + Math.cos(a) * R, py + Math.sin(a) * R); } ctx.closePath(); };
  hex(P + 1); ctx.fillStyle = '#0b0912'; ctx.fill(); ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 2; ctx.stroke();
  hex(P - 3); const pg = ctx.createLinearGradient(0, py - P, 0, py + P); pg.addColorStop(0, shadeHex(f.col || '#888888', -0.2)); pg.addColorStop(1, '#120e1c'); ctx.fillStyle = pg; ctx.fill();
  ctx.save(); hex(P - 3); ctx.clip(); const ps = P / 31; ctx.translate(px - (flip ? -6 : 6) * ps, py + 114 * ps); ctx.scale((flip ? -0.95 : 0.95) * ps, 0.95 * ps); if (!f.beast) drawHuman(ctx, f, visOf(scene.vis, f), scene.time, { noWeapon: true }); ctx.restore();
  // chân dung nháy đỏ khi vừa trúng đòn
  const hf = f.st === 'hit' ? 0.35 : 0; if (hf) { hex(P - 3); ctx.fillStyle = 'rgba(232,48,63,' + hf + ')'; ctx.fill(); }
  hex(P - 3); ctx.strokeStyle = f.col || '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  const bx = flip ? x : x + P * 2 + 8, bw = w - P * 2 - 10;
  // tên: chữ in hoa nghiêng, có nền vát
  const fs = narrow ? 11 : 14, nh = narrow ? 14 : 17;
  // tên + danh hiệu: danh hiệu tô màu theo độ hiếm (f.look.ttlC), co lại bằng dấu … khi chật
  const ttl = f.look && f.look.ttl ? (' · ' + f.look.ttl).toUpperCase() : '';
  let nm = ((label || f.name || '') + ttl + (f.boss ? ' ♛' : '')).toUpperCase(); ctx.font = 'italic 900 ' + fs + 'px system-ui, sans-serif';
  const lvS = f.ctrl === 'ai' && f.lv ? 'LV ' + f.lv : '', lvW = lvS ? (narrow ? 30 : 38) : 0, maxT = bw - lvW - 8;
  while (nm.length > 3 && ctx.measureText(nm).width + 22 > maxT) nm = nm.slice(0, -2) + '…';
  const tw = Math.min(maxT, ctx.measureText(nm).width + 22);
  ctx.fillStyle = 'rgba(6,5,12,0.75)'; slant(flip ? bx + bw - tw : bx, y, tw, nh, 8, flip); ctx.fill(); ctx.fillStyle = '#d9b25a'; ctx.fillRect(flip ? bx + bw - 3 : bx, y, 3, nh);
  ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = '#f4efe6'; const tx = flip ? bx + bw - 10 : bx + 10, nu = (label || f.name || '').toUpperCase(), ti = ttl && nm.length > nu.length + 2 && nm.startsWith(nu) ? nu.length : -1;
  if (ti > 0 && f.look.ttlC) { const a = nm.slice(0, ti), bt = nm.slice(ti), wa = ctx.measureText(a).width, wb = ctx.measureText(bt).width; ctx.textAlign = 'left'; const x0 = flip ? tx - wa - wb : tx;
    ctx.fillText(a, x0, y + nh - 4); ctx.fillStyle = f.look.ttlC; ctx.fillText(bt, x0 + wa, y + nh - 4); ctx.textAlign = flip ? 'right' : 'left'; }
  else ctx.fillText(nm, tx, y + nh - 4);
  if (lvS) { ctx.font = '800 ' + (narrow ? 9 : 10) + 'px system-ui'; ctx.fillStyle = '#d9b25a'; ctx.fillText(lvS, flip ? bx + bw - tw - 6 : bx + tw + 6, y + nh - 4); }
  const hy = y + nh + 4, hh = narrow ? 12 : 15;
  bar(bx, hy, bw, hh, f.hp, f.maxHp, hpC, null, f, flip, 10);
  ctx.font = 'italic 800 ' + (narrow ? 9 : 11) + 'px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.textAlign = flip ? 'left' : 'right'; ctx.fillText(Math.ceil(f.hp) + '', flip ? bx + 14 : bx + bw - 14, hy + hh - 3);
  // khí (xanh) chia 4 nấc, thủ (vàng nhạt) ngắn
  const ey = hy + hh + 5, eh = narrow ? 5 : 7;
  bar(flip ? bx + bw * 0.3 : bx, ey, bw * 0.7, eh, f.en, 100, '#3fb8ff', null, f, flip, 4);
  bar(flip ? bx : bx + bw * 0.74, ey, bw * 0.26, eh, f.guard, 100, '#cfc6a8', null, f, flip, 0);
  if (!f.beast) { const rg = f.fx.rage > 0, full = f.rage >= 100, segs = 4, gw = (bw * 0.7 - (segs - 1) * 4) / segs, v = rg ? f.fx.rage / 8 : f.rage / 100, ry = ey + eh + 4, rh = narrow ? 5 : 7;
    const pulse = 0.5 + 0.5 * Math.sin(scene.time * 8);
    if ((full || rg) && !narrow) { ctx.save(); ctx.shadowColor = rg ? '#ff8a2a' : '#ff2a3a'; ctx.shadowBlur = 8 + pulse * 8; }
    for (let i = 0; i < segs; i++) { const sx = flip ? bx + bw - (i + 1) * gw - i * 4 : bx + i * (gw + 4), fill = Math.max(0, Math.min(1, v * segs - i));
      ctx.fillStyle = 'rgba(6,5,12,0.82)'; slant(sx - 1, ry - 1, gw + 2, rh + 2, 5, flip); ctx.fill();
      if (fill > 0) { ctx.fillStyle = rg ? '#ff8a2a' : full ? (pulse > 0.5 ? '#ff3a48' : '#ff8a90') : '#b8222f'; const fw = gw * fill; slant(flip ? sx + gw - fw : sx, ry, fw, rh, 4, flip); ctx.fill(); } }
    if ((full || rg) && !narrow) ctx.restore();
    if (full && !rg && f.ctrl !== 'ai' && !narrow) { ctx.font = 'italic 900 10px system-ui'; ctx.textAlign = flip ? 'right' : 'left'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,16,0.85)'; const rt = T('NỘ HỒN', 'SOUL RAGE') + (Touch.on ? '' : (G && G.kind === 'duo' ? '' : ' [V]')), rx = flip ? bx + bw - bw * 0.72 - 6 : bx + bw * 0.72 + 6; ctx.strokeText(rt, rx, ry + rh + 1); ctx.fillStyle = 'rgb(255,' + (110 + pulse * 90 | 0) + ',' + (100 + pulse * 60 | 0) + ')'; ctx.fillText(rt, rx, ry + rh + 1); } }
  if (f.w.kind === 'gun' && f.w.fire.reload) { const ay = ey + eh + (narrow ? 22 : 26); ctx.font = 'italic 800 ' + (narrow ? 10 : 11) + 'px system-ui'; ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = f.reload > 0 ? '#e9c54a' : '#f4efe6'; ctx.fillText(f.reload > 0 ? T('NẠP ĐẠN…', 'RELOADING…') : '▮ ' + f.ammo + '/' + f.w.fire.mag, flip ? bx + bw : bx, ay); }
  ctx.restore();
}
function oct(x, y, sz, c) { ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + sz - c, y); ctx.lineTo(x + sz, y + c); ctx.lineTo(x + sz, y + sz - c); ctx.lineTo(x + sz - c, y + sz); ctx.lineTo(x + c, y + sz); ctx.lineTo(x, y + sz - c); ctx.lineTo(x, y + c); ctx.closePath(); }
// lúc chiêu vừa hồi xong: lóe sáng viền một nhịp
const cdPrev = new Set(); // võ sĩ đang giữ trạng thái lóe hồi chiêu (xoá ở hudReset)
function readyFlash(f, id, cd) { const m = f._cdp || (f._cdp = {}); let p = m[id]; if (!p) { p = m[id] = { cd, fl: 0 }; cdPrev.add(f); } let fl = p.fl; if (p.cd > 0 && cd <= 0) fl = 1; fl = Math.max(0, fl - 0.05); p.cd = cd; p.fl = fl; return fl; }
function skillBar(f, x, y, keys, small) {
  const n = f.skills.length, sz = small ? 42 : 52, gap = 8, c = sz * 0.2;
  for (let i = 0; i < n; i++) { const id = f.skills[i], s = SKILL[id], cx = x + i * (sz + gap), cd = Math.max(0, f.cd[id] || 0), full = s.cd * (1 - 0.06 * ((f.slv[id] || 1) - 1)), okE = f.en >= s.cost, rdy = cd <= 0 && okE, sc = s.c.length === 7 ? s.c : '#ffffff', fl = readyFlash(f, id, cd);
    oct(cx - 2, y - 2, sz + 4, c + 1); ctx.fillStyle = 'rgba(6,5,12,0.85)'; ctx.fill(); ctx.strokeStyle = rdy ? '#d9b25a' : 'rgba(217,178,90,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
    oct(cx, y, sz, c); const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, rdy ? rgba(sc, 0.45) : 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(10,8,18,0.9)'); ctx.fillStyle = g; ctx.fill(); if (rdy) { ctx.strokeStyle = sc; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.font = (small ? 20 : 24) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = rdy ? '#fff' : 'rgba(255,255,255,0.32)'; ctx.fillText(s.icon, cx + sz / 2, y + sz / 2 + 8);
    if (cd > 0) { const a1 = -Math.PI / 2 + Math.PI * 2 * (cd / full); ctx.save(); oct(cx, y, sz, c); ctx.clip(); ctx.fillStyle = 'rgba(6,5,12,0.62)'; ctx.beginPath(); ctx.moveTo(cx + sz / 2, y + sz / 2); ctx.arc(cx + sz / 2, y + sz / 2, sz, -Math.PI / 2, a1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(224,180,90,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + sz / 2, y + sz / 2); ctx.lineTo(cx + sz / 2 + Math.cos(a1) * sz, y + sz / 2 + Math.sin(a1) * sz); ctx.stroke(); ctx.restore();
      ctx.font = 'italic 900 ' + (small ? 13 : 15) + 'px system-ui'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,5,12,0.9)'; const ct = cd < 1 ? cd.toFixed(1) : Math.ceil(cd) + ''; ctx.strokeText(ct, cx + sz / 2, y + sz / 2 + 5); ctx.fillStyle = '#f4efe6'; ctx.fillText(ct, cx + sz / 2, y + sz / 2 + 5); }
    if (fl > 0) { oct(cx - 2 - fl * 4, y - 2 - fl * 4, sz + 4 + fl * 8, c + 2); ctx.strokeStyle = 'rgba(255,240,200,' + fl.toFixed(2) + ')'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.font = '800 10px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = okE ? '#7fd0ff' : '#ff7a7a'; ctx.fillText(s.cost, cx + sz - 6, y + sz - 4);
    if (keys) { ctx.textAlign = 'left'; ctx.fillStyle = '#d9b25a'; ctx.fillText(keys[i], cx + 6, y + 12); } }
}
// ---------- combo & băng rôn (phản đòn, né / đỡ hoàn hảo, nộ hồn) ----------
const HFX = { combo: [{ n: 0, t: 9, pop: 0, best: 0 }, { n: 0, t: 9, pop: 0, best: 0 }], ban: [] };
function hudReset() { for (const c of HFX.combo) { c.n = 0; c.t = 9; c.pop = 0; } HFX.ban.length = 0; for (const f of cdPrev) f._cdp = null; cdPrev.clear(); lagG = {}; }
function banner(side, vi, en, c) { HFX.ban = HFX.ban.filter((b) => b.side !== side); HFX.ban.push({ side, s: T(vi, en), c, t: 0 }); }
function hudEvent(e) {
  if (!G || !G.p1) return; const p1 = G.p1, p2 = G.kind === 'duo' ? G.p2 : null, side = (id) => (id === p1.id ? 0 : p2 && id === p2.id ? 1 : -1);
  if (e.k === 'counter') { for (const [f, s] of [[p1, 0], [p2, 1]]) if (f && (f.counters || 0) > (f._hc || 0)) { f._hc = f.counters; banner(s, 'PHẢN ĐÒN', 'COUNTER', '#ffb04a'); } }
  else if (e.k === 'parry') { for (const [f, s] of [[p1, 0], [p2, 1]]) if (f && (f.parries || 0) > (f._hp || 0)) { f._hp = f.parries; banner(s, 'ĐỠ HOÀN HẢO', 'PERFECT PARRY', '#f4efe6'); } }
  else if (e.k === 'pdodge') { const s = side(e.f); if (s >= 0) banner(s, 'NÉ HOÀN HẢO', 'PERFECT DODGE', '#9fe3ff'); }
  else if (e.k === 'rage') { const s = side(e.f); if (s >= 0) banner(s, 'NỘ HỒN', 'SOUL RAGE', '#ff4a5a'); }
}
function comboHUD(dt, b) {
  const p1 = G.p1, fs = [p1, G.kind === 'duo' ? G.p2 : null], narrow = VW < 700;
  fs.forEach((f, si) => { const C = HFX.combo[si]; if (!f) return; const foe = b.f.find((o) => o.team !== f.team && o.combo >= 2 && o.lastBy && (o.lastBy === f || o.lastBy.team === f.team)), n = foe ? foe.combo : 0;
    if (n > C.n) { C.pop = 1; C.t = 0; C.best = Math.max(C.best, n); } if (n >= 2) { C.n = n; C.t = 0; } else C.t += dt; if (n < 2 && C.t > 0.7) C.n = 0; C.pop = Math.max(0, C.pop - dt * 6);
    if (C.n < 2) return; const right = si === 1, x = right ? VW - 22 - Touch.safe.r : 22 + Touch.safe.l, y = (narrow ? (VH > VW ? 150 : 118) : 128) + Touch.safe.t, a = n >= 2 ? 1 : Math.max(0, 1 - C.t / 0.7), s = 1 + C.pop * 0.35, hot = C.n >= 10 ? '#ff5a3a' : C.n >= 6 ? '#ffb04a' : '#ffd34e';
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.transform(1, 0, -0.18, 1, 0, 0); ctx.scale(s, s); ctx.textAlign = right ? 'right' : 'left';
    const big = narrow ? 34 : 44; ctx.font = '900 ' + big + 'px system-ui, sans-serif'; const ns = C.n + '', nw = ctx.measureText(ns).width;
    ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(8,6,16,0.92)'; ctx.strokeText(ns, 0, 0); const g = ctx.createLinearGradient(0, -big * 0.8, 0, 0); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, hot); ctx.fillStyle = g; ctx.fillText(ns, 0, 0);
    ctx.font = 'italic 900 ' + (narrow ? 13 : 16) + 'px system-ui'; const hx = right ? -nw - 6 : nw + 6; ctx.lineWidth = 4; ctx.strokeText('HIT', hx, -3); ctx.fillStyle = '#f4efe6'; ctx.fillText('HIT', hx, -3);
    const lbl = C.n >= 15 ? T('VÔ SONG!', 'UNSTOPPABLE!') : C.n >= 10 ? T('KHỦNG KHIẾP!', 'BRUTAL!') : C.n >= 6 ? T('TUYỆT VỜI!', 'GREAT!') : '';
    if (lbl) { ctx.font = 'italic 900 ' + (narrow ? 10 : 12) + 'px system-ui'; ctx.lineWidth = 3; ctx.strokeText(lbl, 0, narrow ? 15 : 18); ctx.fillStyle = hot; ctx.fillText(lbl, 0, narrow ? 15 : 18); }
    ctx.restore(); });
  // băng rôn cạnh combo: trượt vào, giữ, mờ đi
  HFX.ban = HFX.ban.filter((B) => (B.t += dt) < 1.3);
  for (const B of HFX.ban) { const right = B.side === 1, k = Math.min(1, B.t / 0.12), out = B.t > 1 ? (B.t - 1) / 0.3 : 0, y = (narrow ? (VH > VW ? 182 : 148) : 160) + Touch.safe.t, h = narrow ? 20 : 24;
    ctx.save(); ctx.globalAlpha = (1 - out); ctx.font = 'italic 900 ' + (narrow ? 12 : 14) + 'px system-ui, sans-serif'; const tw = ctx.measureText(B.s).width + 34, x0 = right ? VW - 14 - Touch.safe.r - tw + (1 - k) * 60 : 14 + Touch.safe.l - (1 - k) * 60;
    ctx.fillStyle = 'rgba(8,6,16,0.82)'; slant(x0, y, tw, h, 10, right); ctx.fill(); ctx.fillStyle = B.c; ctx.fillRect(right ? x0 + tw - 4 : x0, y, 4, h);
    if (B.t < 0.2) { ctx.fillStyle = 'rgba(255,255,255,' + (0.5 * (1 - B.t / 0.2)).toFixed(2) + ')'; slant(x0, y, tw, h, 10, right); ctx.fill(); }
    ctx.textAlign = right ? 'right' : 'left'; ctx.fillStyle = B.c; ctx.fillText(B.s, right ? x0 + tw - 14 : x0 + 14, y + h * 0.7); ctx.restore(); }
}
// viền đỏ khi sắp hết máu
let vigC = null, vigK = '';
function lowHP(f) { if (!f || f.dead || f.hp / f.maxHp >= 0.25) return; const k = VW + 'x' + VH; if (vigK !== k) { vigK = k; vigC = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.hypot(VW, VH) / 2); vigC.addColorStop(0, 'rgba(200,20,40,0)'); vigC.addColorStop(0.55, 'rgba(200,20,40,0.12)'); vigC.addColorStop(1, 'rgba(200,20,40,0.6)'); }
  ctx.save(); ctx.globalAlpha = 0.45 + 0.35 * Math.sin(scene.time * 5); ctx.fillStyle = vigC; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
function drawHUD(dt) {
  ADVH.touch = Touch.on; const k = G.kind, b = G.b, p1 = G.p1, touch = Touch.on, narrow = VW < 700, sa = Touch.safe, L = 14 + sa.l, R = 14 + sa.r, TP = 12 + sa.t; // lề an toàn: tai thỏ/Dynamic Island/thanh home
  ctx.save();
  if (k !== 'duo') lowHP(p1);
  if (G.phase === 'ko') { const t = G.phaseT, lb = Math.min(1, t / 0.35) * (1 - Math.max(0, (t - 2.1) / 0.3)) * VH * 0.07; ctx.fillStyle = 'rgba(4,3,8,0.9)'; ctx.fillRect(0, 0, VW, lb); ctx.fillRect(0, VH - lb, VW, lb); }
  if (k === 'adv') { ctx.save(); ctx.translate(sa.l, sa.t); G.adv.hud(ctx, VW - sa.l - sa.r, VH - sa.t - sa.b, ADVH); ctx.restore(); } // HUD phiêu lưu vẽ trong khung an toàn
  else if (k === 'lab' || k === 'tut') panel(p1, L, TP, Math.min(380, VW * 0.4), false);
  else if (k === 'squad' || k === 'surv') {
    panel(p1, L, TP, Math.min(380, narrow ? VW * 0.5 : VW * 0.4), false);
    const foes = SQF2; foes.length = 0; for (const f of b.f) if (f.team === 1 && f.main && !f.dead) foes.push(f); const lw = narrow ? 130 : 170, x = VW - R - lw;
    ctx.font = 'italic 900 ' + (narrow ? 12 : 14) + 'px system-ui'; const head = ((k === 'surv' ? T('ĐỢT ', 'WAVE ') + G.wave + ' · ' : '') + T('CÒN ', 'LEFT ') + foes.length), hw = ctx.measureText(head).width + 26;
    ctx.fillStyle = 'rgba(6,5,12,0.78)'; slant(VW - R - hw, TP, hw, 20, 8, true); ctx.fill(); ctx.fillStyle = '#d9b25a'; ctx.fillRect(VW - R - 3, TP, 3, 20); ctx.textAlign = 'right'; ctx.fillStyle = '#f4efe6'; ctx.fillText(head, VW - R - 12, TP + 15);
    for (let i = 0, n = Math.min(foes.length, narrow ? 3 : 5); i < n; i++) { const f = foes[i], y = TP + 30 + i * 24; ctx.font = '800 ' + (narrow ? 10 : 11) + 'px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = f.boss ? '#e9c54a' : 'rgba(244,239,230,0.9)'; ctx.fillText((f.name || '').toUpperCase(), VW - R - 2, y + 8); bar(x, y + 12, lw, 5, f.hp, f.maxHp, '#e8303f', null, f, true, 0); }
  } else {
    const w = narrow ? (VW - L - R - 14) / 2 : Math.min(400, (VW - sa.l - sa.r) * 0.42); panel(p1, L, TP, w, false, k === 'duo' ? 'P1' : null); const foe = k === 'duo' ? G.p2 : G.foe; if (foe) panel(foe, VW - R - w, TP, w, true, k === 'duo' ? 'P2' : null);
    // số hiệp thắng + tên hiệp: giữa trên (màn dọc: xuống dưới thanh máu)
    const need = k === 'camp' || k === 'boss' ? 1 : k === 'rank' ? 2 : Math.ceil((G.cfg.rounds || S.opt.rounds) / 2), cy = (narrow ? 92 : 24) + sa.t;
    if (need > 1) for (let t = 0; t < 2; t++) for (let i = 0; i < need; i++) { const x = t ? VW / 2 + 20 + i * 16 : VW / 2 - 20 - i * 16; ctx.fillStyle = i < G.wins[t] ? '#e9c54a' : 'rgba(6,5,12,0.7)'; ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, cy - 6); ctx.lineTo(x + 5, cy); ctx.lineTo(x, cy + 6); ctx.lineTo(x - 5, cy); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    const rl = (k === 'camp' ? CAMPAIGN[G.cfg.ch].fights[G.cfg.fi][Hub.lang() === 'en' ? 'en' : 'name'] : T('HIỆP ', 'ROUND ') + G.round).toUpperCase();
    ctx.textAlign = 'center'; ctx.font = 'italic 900 ' + (narrow ? 11 : 12) + 'px system-ui'; const rw = Math.min(narrow ? VW * 0.5 : 180, ctx.measureText(rl).width + 26), ry = cy + (need > 1 ? 12 : -6);
    ctx.fillStyle = 'rgba(6,5,12,0.72)'; slant(VW / 2 - rw / 2, ry, rw, 18, 6, false); ctx.fill(); ctx.fillStyle = '#e0b45a'; ctx.fillText(rl, VW / 2, ry + 13, rw - 14);
  }
  comboHUD(dt, b);
  // thanh chiêu
  if (!touch && p1 && p1.skills.length) { if (k === 'duo') { skillBar(p1, L + 2, VH - 56 - sa.b, ['1', '2', '3', '4'], true); skillBar(G.p2, VW - R - 2 - G.p2.skills.length * 50, VH - 56 - sa.b, ['K', 'L', ';', "'"], true); } else skillBar(p1, VW / 2 - (p1.skills.length * 60 - 8) / 2, VH - 64 - sa.b, ['Q', 'E', 'R', 'F']); }
  if (touch) drawTouch();
  // chữ lớn giữa màn
  if (G.phase === 'intro' && k !== 'surv') { const vs = vsOn(), t = G.phaseT - (vs ? VS_T : 0);
    if (vs && G.phaseT < VS_T + 0.25) vsSplash(G.phaseT);
    if (t >= 0) { const s = t < 0.9 ? (k === 'camp' ? T('TRẬN ĐẤU', 'FIGHT') + '' : T('HIỆP ', 'ROUND ') + G.round) : T('ĐÁNH!', 'FIGHT!'); big(s, t < 0.9 ? '#fff' : '#ffd34e', 1 + Math.max(0, 0.2 - (t % 0.9)) * 2, t < 0.9 ? t / 0.9 : (t - 0.9) / 0.6); } }
  if (G.phase === 'ko') koHUD(b);
  // nút menu (cảm ứng)
  if (touch) { const [px, py] = pausePos(); ctx.fillStyle = 'rgba(8,6,16,0.6)'; ctx.strokeStyle = 'rgba(224,180,90,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(px, py, 18, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f4efe6'; ctx.fillRect(px - 6, py - 6, 4, 12); ctx.fillRect(px + 2, py - 6, 4, 12); }
  ctx.restore();
}
// ---------- màn VS trước trận: chân dung, tên, danh hiệu, đấu trường ----------
const VS_T = 1.9;
function vsOn() { return G && G.round === 1 && (G.foe || G.p2) && (G.kind === 'solo' || G.kind === 'camp' || G.kind === 'boss' || G.kind === 'rank' || G.kind === 'duo'); }
function introLen() { return vsOn() ? VS_T + 1.5 : 1.5; }
function vsTitle(f, me) { const k = G.kind, c = G.cfg || {}, wn = f.w ? T(f.w.vi, f.w.en || f.w.vi) : '';
  if (k === 'duo') return [me ? T('Người chơi 1', 'Player 1') : T('Người chơi 2', 'Player 2'), wn];
  if (me) return [k === 'rank' ? T(TIERS[tierOf()].vi, TIERS[tierOf()].en || TIERS[tierOf()].vi) : T('Võ sĩ', 'Fighter'), wn];
  if (k === 'camp') { const ch = CAMPAIGN[c.ch]; return [(f.boss ? T('Trùm · ', 'Boss · ') : '') + T(ch.vi, ch.en), wn]; }
  if (k === 'boss') return [T('Trùm', 'Boss') + ' · LV ' + f.lv, wn];
  if (k === 'rank') { const t = c.tier != null ? c.tier : tierOf(); return [T('Đối thủ ', 'Rival · ') + T(TIERS[t].vi, TIERS[t].en || TIERS[t].vi) , wn]; }
  const d = DIFF[c.diff != null ? c.diff : S.opt.diff] || DIFF[2]; return [T(d[0], d[1]) + ' · LV ' + f.lv, wn]; }
function fitText(s, max) { if (ctx.measureText(s).width <= max) return s; while (s.length > 2 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
function vsSplash(t) {
  const A = G.p1, B = G.kind === 'duo' ? G.p2 : G.foe; if (!A || !B) return;
  const ease = (u) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3), inK = ease(t / 0.38), outK = ease((t - VS_T + 0.3) / 0.3), a = 1 - outK, tall = VH > VW * 1.1, cx = VW / 2, sk = tall ? 40 : 70;
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,4,12,0.82)'; ctx.fillRect(0, 0, VW, VH);
  const side = (f, me) => { const dir = me ? -1 : 1, off = (1 - inK) * VW * 0.6 * dir - outK * VW * 0.2 * dir;
    ctx.save(); ctx.translate(off, 0); ctx.beginPath();
    if (me) { ctx.moveTo(0, 0); ctx.lineTo(cx + sk - 4, 0); ctx.lineTo(cx - sk - 4, VH); ctx.lineTo(0, VH); } else { ctx.moveTo(VW, 0); ctx.lineTo(cx + sk + 4, 0); ctx.lineTo(cx - sk + 4, VH); ctx.lineTo(VW, VH); }
    ctx.closePath(); const col = f.col || '#888888', g = ctx.createLinearGradient(me ? 0 : VW, 0, cx, 0); g.addColorStop(0, shadeHex(col, -0.55)); g.addColorStop(1, shadeHex(col, -0.82)); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // vệt sáng chéo + chân dung lớn
    ctx.globalAlpha = a * 0.12; ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const x0 = (me ? 0.05 : 0.55) * VW + i * VW * 0.09 + ((scene.time * 60) % (VW * 0.09)); ctx.fillRect(x0, 0, 2, VH); } ctx.globalAlpha = a;
    const fx = me ? VW * 0.26 : VW * 0.74, fy = tall ? VH * 0.63 : VH * 0.94, fs = (tall ? VH * 0.36 : VH * 0.66) / ((f.hh || 150) * (f.sc || 1) * 1.15) * (f.sc || 1);
    ctx.translate(fx, fy); ctx.scale(fs * (me ? 1 : -1), fs); if (!f.beast) drawHuman(ctx, f, visOf(scene.vis, f), scene.time, {}); ctx.restore();
    ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 2; ctx.beginPath(); if (me) { ctx.moveTo(cx + sk - 4, 0); ctx.lineTo(cx - sk - 4, VH); } else { ctx.moveTo(cx + sk + 4, 0); ctx.lineTo(cx - sk + 4, VH); } ctx.stroke();
    // tên + danh hiệu
    const [ti, wn] = vsTitle(f, me), nfs = tall ? 30 : VW < 1000 ? 36 : 46, ny = tall ? VH * 0.71 : VH * 0.74, nx = me ? (tall ? 18 : VW * 0.06) : VW - (tall ? 18 : VW * 0.06), mw = tall ? VW * 0.46 : VW * 0.36;
    ctx.textAlign = me ? 'left' : 'right'; ctx.lineJoin = 'round'; const raw = ((f.name || '') + (f.boss ? ' ♛' : '')).toUpperCase(); let fz = nfs; ctx.font = 'italic 900 ' + fz + 'px system-ui, sans-serif'; const nw = ctx.measureText(raw).width; if (nw > mw) { fz = Math.max(nfs * 0.6, nfs * mw / nw) | 0; ctx.font = 'italic 900 ' + fz + 'px system-ui, sans-serif'; } const nm = fitText(raw, mw);
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(6,4,12,0.9)'; ctx.strokeText(nm, nx, ny); ctx.fillStyle = '#f4efe6'; ctx.fillText(nm, nx, ny);
    ctx.font = '800 ' + (tall ? 12 : 14) + 'px system-ui, sans-serif'; const tl = fitText(ti.toUpperCase(), mw); ctx.fillStyle = '#e9c54a'; ctx.strokeText(tl, nx, ny + 24); ctx.fillText(tl, nx, ny + 24);
    ctx.font = '600 ' + (tall ? 12 : 13) + 'px system-ui, sans-serif'; ctx.fillStyle = 'rgba(244,239,230,0.85)'; const wl = fitText(wn, mw); ctx.strokeText(wl, nx, ny + 44); ctx.fillText(wl, nx, ny + 44);
    ctx.fillStyle = col; ctx.fillRect(me ? nx : nx - 64, ny + 54, 64, 3);
    ctx.restore(); };
  side(A, true); side(B, false);
  // chữ VS đập xuống giữa
  const u = Math.max(0, Math.min(1, (t - 0.3) / 0.22)), vsS = (tall ? 70 : 110) * (1 + (1 - u) * 1.6), vy = tall ? VH * 0.44 : VH * 0.45;
  if (u > 0) { ctx.save(); ctx.globalAlpha = a * u; ctx.translate(cx, vy); ctx.transform(1, 0, -0.16, 1, 0, 0); ctx.textAlign = 'center'; ctx.font = '900 ' + vsS + 'px system-ui, sans-serif'; ctx.lineJoin = 'round';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(6,4,12,0.95)'; ctx.strokeText('VS', 0, vsS * 0.35); const g = ctx.createLinearGradient(0, -vsS * 0.5, 0, vsS * 0.4); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.55, '#e9c54a'); g.addColorStop(1, '#9a3a20'); ctx.fillStyle = g; ctx.fillText('VS', 0, vsS * 0.35); ctx.restore();
    if (t - 0.52 < 0.18 && t > 0.52) { ctx.globalAlpha = a * (1 - (t - 0.52) / 0.18) * 0.5; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = a; } }
  // tên đấu trường
  const m = G.b.map; if (m) { const s = (T('ĐẤU TRƯỜNG', 'ARENA') + ' · ' + T(m.vi, m.en || m.vi)).toUpperCase(); ctx.font = 'italic 900 ' + (tall ? 13 : 15) + 'px system-ui, sans-serif'; const w = Math.min(VW - 40, ctx.measureText(s).width + 48), y = (tall ? VH * 0.1 : 16) + Touch.safe.t;
    ctx.globalAlpha = a * inK; ctx.fillStyle = 'rgba(6,5,12,0.85)'; slant(cx - w / 2, y, w, 28, 10, false); ctx.fill(); ctx.strokeStyle = 'rgba(217,178,90,0.7)'; ctx.lineWidth = 1; ctx.stroke(); ctx.textAlign = 'center'; ctx.fillStyle = '#e0b45a'; ctx.fillText(fitText(s, w - 30), cx, y + 19);
    ctx.font = '600 11px system-ui'; ctx.fillStyle = 'rgba(244,239,230,0.6)'; ctx.fillText(T('Chạm để bỏ qua', 'Tap to skip'), cx, y + 44); }
  ctx.restore();
}
// K.O.: chớp trắng, dải điện ảnh trên dưới, tên người thắng hiệp
function koHUD(b) { const t = G.phaseT;
  if (t < 0.16) { ctx.save(); ctx.globalAlpha = (1 - t / 0.16) * 0.55; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
  let sub = ''; if (b.winner !== -1 && t > 0.75) { const w = b.winner === 0 ? G.p1 : (G.kind === 'duo' ? G.p2 : b.f.find((f) => f.team === 1 && f.main)); if (w) { sub = (w === G.p1 && G.kind !== 'duo' ? T('BẠN THẮNG HIỆP', 'YOU WIN THE ROUND') : (w.name || '') + ' ' + T('THẮNG HIỆP', 'WINS THE ROUND')).toUpperCase(); if (w.hp >= w.maxHp * 0.999) sub = T('HOÀN HẢO! ', 'PERFECT! ') + sub; } }
  big(b.winner === -1 ? T('HÒA', 'DRAW') : 'K.O.', '#ff5a6a', 1 + Math.max(0, 0.3 - t) * 2, t / 2.4, sub, Math.min(1, (t - 0.75) / 0.2)); }
cv.addEventListener('pointerdown', (e) => { if (G && G.phase === 'intro' && vsOn() && G.phaseT < VS_T - 0.3) { G.phaseT = VS_T - 0.3; e.stopImmediatePropagation(); } }, true);
window.addEventListener('keydown', (e) => { if (G && G.phase === 'intro' && vsOn() && G.phaseT < VS_T - 0.3 && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) G.phaseT = VS_T - 0.3; });
// chữ lớn: dải băng chéo tối, viền vàng, chữ nghiêng
function big(s, c, sc, life, sub, subA) { const narrow = VW < 700, fsz = narrow ? 52 : 72, y = VH * 0.38, a = life > 0.85 ? Math.max(0, 1 - (life - 0.85) / 0.15) : 1, open = Math.min(1, (life || 0) * 8);
  ctx.save(); ctx.globalAlpha = a; const bt = fsz * 0.875 * open, bb = fsz * (sub ? 0.375 + 0.5 * (subA || 0) : 0.375) * open; ctx.fillStyle = 'rgba(8,6,16,0.62)'; ctx.beginPath(); ctx.moveTo(0, y - bt + 10); ctx.lineTo(VW, y - bt - 10); ctx.lineTo(VW, y + bb - 10); ctx.lineTo(0, y + bb + 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(224,180,90,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, y - bt + 10); ctx.lineTo(VW, y - bt - 10); ctx.moveTo(0, y + bb + 10); ctx.lineTo(VW, y + bb - 10); ctx.stroke();
  ctx.translate(VW / 2, y); ctx.scale(sc, sc); ctx.transform(1, 0, -0.15, 1, 0, 0); ctx.textAlign = 'center'; ctx.font = '900 ' + fsz + 'px system-ui, sans-serif'; ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(8,6,16,0.95)'; ctx.strokeText(s, 0, 0);
  const g = ctx.createLinearGradient(0, -fsz * 0.8, 0, 0); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, c); ctx.fillStyle = g; ctx.fillText(s, 0, 0);
  if (sub && subA > 0) { ctx.globalAlpha = a * subA; ctx.font = 'italic 900 ' + (narrow ? 15 : 20) + 'px system-ui, sans-serif'; ctx.lineWidth = 5; const sy = fsz * 0.62; ctx.strokeText(sub, 0, sy, VW / sc - 40); ctx.fillStyle = '#e9c54a'; ctx.fillText(sub, 0, sy, VW / sc - 40); }
  ctx.restore(); }
// nút tạm dừng: tránh tai thỏ và vùng vuốt thanh home (Touch.safe theo đơn vị logic); mảng dùng lại, không tạo rác mỗi khung
const PP = [0, 0];
function pausePos() { const sa = Touch.safe; if (VH > VW) { PP[0] = 34 + sa.l; PP[1] = VH - 34 - sa.b; } else { PP[0] = VW / 2; PP[1] = VH - 26 - sa.b; } return PP; }
// nút cảm ứng: đĩa kính tối, viền vàng; chiêu có vòng hồi chiêu chạy quanh viền
function drawTouch() {
  const fs = [G.p1, G.kind === 'duo' ? G.p2 : null], now = performance.now(), tA = S.opt.tbA || 1; ctx.save(); ctx.globalAlpha = tA;
  for (const st of Touch.sticks) { if (st.id == null) continue; ctx.fillStyle = 'rgba(8,6,16,0.25)'; ctx.strokeStyle = 'rgba(224,180,90,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(st.ox, st.oy, 70, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(244,239,230,0.45)'; ctx.beginPath(); ctx.arc(st.x, st.y, 28, 0, 7); ctx.fill(); }
  if (Touch.sticks[0].id != null) G.moved = true;
  if (Touch.sticks[0].id == null && Touch.sides === 1 && !G.moved) { ctx.fillStyle = 'rgba(244,239,230,0.32)'; ctx.font = '600 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(T('Chạm & kéo để di chuyển', 'Touch & drag to move'), VW * (VH > VW ? 0.28 : 0.2), VH - (VH > VW ? 90 : 30)); }
  const hl = G.kind === 'tut' ? Tut.hl() : null; // hướng dẫn: nút cần bấm nháy vòng vàng
  for (const bt of Touch.btns) { const f = fs[bt.side]; if (!f) continue; const held = Touch.held.has(bt.side + bt.id); let label = bt.label, fill = 'rgba(12,10,22,0.38)', ring = 'rgba(224,180,90,0.5)', cdK = 0, rdy = true, glow = null;
    if (bt.id[0] === 's') { const id = f.skills[+bt.id[1]]; if (!id) continue; const s = SKILL[id], sc = s.c.length === 7 ? s.c : '#ffffff'; label = s.icon; const cd = Math.max(0, f.cd[id] || 0); cdK = cd / (s.cd * (1 - 0.06 * ((f.slv[id] || 1) - 1))); rdy = cd <= 0 && f.en >= s.cost; fill = rdy ? rgba(sc, 0.3) : 'rgba(12,10,22,0.42)'; ring = rdy ? rgba(sc, 0.85) : 'rgba(224,180,90,0.25)'; }
    if (bt.id === 'atk') { fill = 'rgba(150,24,40,0.55)'; ring = 'rgba(224,180,90,0.75)'; }
    if (bt.id === 'kick') { fill = 'rgba(150,62,24,0.52)'; ring = 'rgba(224,180,90,0.75)'; } // ĐÁ: cùng họ màu với ĐÁNH (đỏ cam), biểu tượng bàn chân vẽ tay
    if (bt.id === 'rage') { if (f.rage < 100 || f.fx.rage > 0) { fill = 'rgba(12,10,22,0.38)'; ring = 'rgba(255,80,90,0.35)'; cdK = f.fx.rage > 0 ? 0 : 1 - f.rage / 100; rdy = f.fx.rage > 0; } else { const p = 0.5 + 0.5 * Math.sin(now / 150); fill = 'rgba(220,40,55,' + (0.45 + p * 0.25).toFixed(2) + ')'; ring = '#ffb0a0'; glow = '#ff3a4a'; } }
    const r = bt.r * (held ? 0.93 : 1);
    if (glow) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 16; }
    ctx.fillStyle = held ? 'rgba(224,180,90,0.42)' : fill; ctx.beginPath(); ctx.arc(bt.x, bt.y, r, 0, 7); ctx.fill(); if (glow) ctx.restore();
    ctx.strokeStyle = ring; ctx.lineWidth = 1.6; ctx.stroke();
    if (cdK > 0) { ctx.fillStyle = 'rgba(6,5,12,0.5)'; ctx.beginPath(); ctx.moveTo(bt.x, bt.y); ctx.arc(bt.x, bt.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdK); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e0b45a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bt.x, bt.y, r - 1.5, -Math.PI / 2 + Math.PI * 2 * cdK, Math.PI * 1.5); ctx.stroke(); }
    ctx.globalAlpha = (rdy || bt.id[0] !== 's' ? 1 : 0.5) * Math.max(0.6, tA); if (bt.id === 'kick') drawFoot(ctx, bt.x + r * 0.04, bt.y + r * 0.02, r * 0.56, '#fff'); else { ctx.fillStyle = '#fff'; ctx.font = (r * 0.78 | 0) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, bt.x, bt.y + r * 0.28); } ctx.globalAlpha = tA;
    if (hl && bt.side === 0 && hl.includes(bt.id)) { const k = (now % 1000) / 1000; ctx.strokeStyle = 'rgba(255,211,78,' + (0.95 - k * 0.8).toFixed(2) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bt.x, bt.y, r + 4 + k * 12, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffd34e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bt.x, bt.y, r + 2, 0, 7); ctx.stroke(); } }
  ctx.restore();
}
// chạm nút tạm dừng
cv.addEventListener('pointerdown', (e) => { if (!G || G.kind === 'demo' || !Touch.on) return; const [x, y] = toLogical(e.clientX, e.clientY); const [px, py] = pausePos(); if (Math.hypot(x - px, y - py) < 26) { e.stopImmediatePropagation(); Hub.pause(); } });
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

Hub.on('restart', () => { if (G && G.kind === 'tut') { Tut.restart(); return; } if (G && G.kind !== 'demo' && G.kind !== 'adv') { rankForfeit(); API.retry(); } });
Hub.on('exit', () => { if (G && G.kind === 'adv') persist(true); rankForfeit(); });
Hub.on('pause', () => { music(false); if (!G || G.kind === 'demo') return; setTimeout(() => { const row = document.querySelector('.hub-ov .hub-row'); if (!row || row.querySelector('.dsq-menu')) return; const bt = document.createElement('button'); bt.className = 'hub-btn dsq-menu'; bt.textContent = T('Về menu', 'Main menu');
  const rk = rankLive(); let arm = 0;
  bt.onclick = () => {
    // xếp hạng: bấm lần đầu chỉ hỏi lại; lần hai (trong 4 s) mới bỏ trận và tính thua
    if (rk && rankLive() && Date.now() - arm > 4000) { arm = Date.now(); bt.textContent = T('Bấm lần nữa: bỏ trận = THUA', 'Tap again: forfeit = LOSS'); bt.classList.add('dsq-arm'); for (const [k, v] of [['background', '#8a1f2b'], ['border-color', '#e8536f'], ['color', '#fff']]) bt.style.setProperty(k, v, 'important'); return; }
    Hub.resume(); if (G && G.kind === 'adv') persist(true); rankForfeit(); toMenu(); };
  row.appendChild(bt);
  if (G && (G.kind === 'adv' || rk)) { const r = row.querySelector('[data-a="restart"]'); if (r) r.remove(); } // xếp hạng: không cho "chơi lại" để né đối thủ
  if (rk) { const w = document.createElement('p'); w.className = 'dsq-warn'; w.setAttribute('role', 'note'); w.style.cssText = 'margin:2px 0 10px;color:#ffb0a0;font-weight:700;font-size:.9rem'; w.textContent = '⚠ ' + T('Trận xếp hạng: thoát sẽ tính thua', 'Ranked match: leaving counts as a loss'); row.parentNode.insertBefore(w, row); } }, 0); });
Hub.on('resume', () => { if (G && G.kind !== 'demo' && G.phase !== 'end') music(true, { bpm: 132 }); else if (!G || G.kind === 'demo') musicMode('menu'); });

// ---------- khởi động ----------
resize(); demo();
// trận xếp hạng bị bỏ dở lần trước (đóng tab / tải lại giữa trận): tính thua một lần
if (S.rankLive) { S.rankLive = 0; S.stats.losses++; const r = rankResult(false); matchEnd({ kind: 'rank', win: false, hp: 0 }); persist(true); setTimeout(() => Hub.toast && Hub.toast('🏳 ' + T('Trận xếp hạng bỏ dở lần trước đã tính thua', 'Your unfinished ranked match counted as a loss') + (r && r.d ? ' (' + r.d + ')' : ''), 4000), 800); }
UI.init(API); UI.home(); musicMode('menu');
// Hub.loop chỉ dùng để nhận nhịp rAF + đọc tay cầm; bước logic do tick() tự quản (hz = 1 → update rỗng 1 lần/giây)
Hub.loop(() => {}, tick, 1).start();
document.addEventListener('visibilitychange', () => { last = 0; acc = 0; drawn = false; QC.reset(); });
window.__dsq = { get G() { return G; }, API, S, scene, setFps(v) { S.opt.fps = v; } };

// ---------- toàn màn hình + gợi ý xoay ngang ----------
(function () {
  const fsb = $('fs'), rot = $('rot'), d = document;
  const fsEl = () => d.fullscreenElement || d.webkitFullscreenElement;
  const sync = () => { const on = !!fsEl(); fsb.textContent = on ? '🗗' : '⛶'; const l = on ? T('Thu nhỏ', 'Exit fullscreen') : T('Toàn màn hình', 'Fullscreen'); fsb.title = l; fsb.setAttribute('aria-label', l); setTimeout(resize, 60); };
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
  const texts = () => { const l = Hub.lang(); if (l === lang) return; lang = l; rp.textContent = T('Xoay ngang điện thoại để chơi đã nhất', 'Rotate your phone to landscape for the best experience'); rb.textContent = T('Vẫn chơi dọc', 'Keep portrait'); cv.setAttribute('aria-label', T('Đấu trường', 'Arena')); };
  const checkRot = () => { texts(); const portrait = innerHeight > innerWidth * 1.1; rot.hidden = dismissed || !Hub.isTouch || !portrait || !G || G.kind === 'demo' || !$('ui').hidden; rotHold = !rot.hidden && !!G && G.kind !== 'demo'; };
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
