// Chiến Hồn – vòng lặp chính, các chế độ đấu, HUD.
import { Battle, fighter, rng } from './logic.js';
import { WEAPONS, SKILLS, SKILL, WEAPON, MAPS, MAP, CAMPAIGN, DIFF, COLORS, BEASTS, REGIONS } from './data.js';
import { Scene } from './scene.js';
import { rgba, LOOKS, drawHuman, visOf } from './paint.js';
import { Input, Touch, bindTouch, touchLayout } from './input.js';
import { sfx, music } from './audio.js';
import { qAdd, mAdd, rankFoe, rankResult, tierOf, TIERS } from './quests.js';
import { S, persist, addGold, validLoad, playerSpec, grant, owns, campReward, campIndex, campTotal } from './state.js';
import { UI } from './ui.js';
import { Adventure } from './adv.js';

const Hub = window.Hub; Hub.textInput = true;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let VW = 960, VH = 540, SC = 1, DPR = 1, resK = 1, slowN = 0;
const scene = new Scene();
scene.quality = S.opt.quality;

// ---------- canvas thích ứng mọi màn hình ----------
function resize() {
  const box = cv.parentElement, w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  const asp = w / h; if (asp >= 1.5) { VH = 540; VW = Math.round(Math.min(1500, 540 * asp)); } else if (asp >= 1) { VW = 960; VH = Math.round(960 / asp); } else { VW = 560; VH = Math.round(Math.min(1300, 560 / asp)); }
  DPR = Math.min(window.devicePixelRatio || 1, S.opt.quality ? 2 : 1.25) ; DPR = Math.max(1, DPR * resK);
  cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR); SC = cv.width / VW;
  if (scene.map) scene.setMap(scene.mapId, SC);
  touchLayout(VW, VH, G && G.kind === 'duo' ? 2 : 1);
}
const toLogical = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) / r.width * VW, (cy - r.top) / r.height * VH]; };
toLogical.vw = () => VW;
new ResizeObserver(resize).observe(cv.parentElement); window.addEventListener('resize', resize);

// ---------- trạng thái trận ----------
let G = null; // { kind, b, p1, p2, phase, phaseT, ... }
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
    look: { skin: '#e8b98f', hair: ['mohawk', 'long', 'swept', 'spiky'][i % 4], hairC: ['#ffffff', '#e8536f', '#1e1a2a', '#f2d16a'][i % 4], outfit: B.col, pants: '#1a1626' }, gear: BGEAR[i] };
}
function mkFighter(spec, team, x, face, ctrl) { const f = fighter({ ...spec, team, x, face, ctrl: ctrl || 'ai' }); return f; }

export const API = {
  bossList,
  get S() { return S; }, T, scene,
  start(kind, cfg) { startMode(kind, cfg || {}); },
  menu() { toMenu(); },
  resize, sc: () => SC, vw: () => VW, vh: () => VH,
  setQuality(q) { S.opt.quality = q; scene.quality = q; persist(); resize(); scene.mapId = null; if (scene.map) scene.setMap(scene.map.id, SC); }
};

function newBattle(map, opt) { const b = new Battle({ map, rand: Math.random, ...opt }); scene.reset(); scene.setMap(map, SC); return b; }
function startMode(kind, cfg) {
  UI.hide(); Input.active = true; Touch.on = Hub.isTouch || Touch.on;
  G = { kind, cfg, round: 1, wins: [0, 0], phase: 'intro', phaseT: 0, wave: 0, stats: { dealt: 0, taken: 0, combo: 0, parries: 0, kills: 0 }, t0: performance.now() };
  touchLayout(VW, VH, kind === 'duo' ? 2 : 1);
  if (kind === 'adv') { G.adv = new Adventure(API, scene); G.adv.enter(cfg.region != null ? cfg.region : (S.adv && S.adv.region) || 0); G.b = G.adv.b; G.p1 = G.adv.p; G.phase = 'fight'; music(true, { bpm: 112, key: 1 }); Hub.started(); return; }
  if (kind === 'lab') { setupLab(); music(false); Hub.started(); return; }
  setupRound(); music(true, { bpm: kind === 'surv' ? 140 : 132, key: Math.floor(Math.random() * 3) }); Hub.started(); S.stats.played++; persist();
}
function setupRound() {
  const k = G.kind, c = G.cfg, map = c.map || S.opt.map; G.phase = 'intro'; G.phaseT = 0;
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
  const x = VW - 148, y = 30; ctx.font = '700 ' + (VW < 700 ? 12 : 14) + 'px system-ui'; ctx.textAlign = 'center'; const w = 260, h = 58; ctx.fillStyle = 'rgba(20,14,40,0.55)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - 16, w, h, 10) : ctx.rect(x - w / 2, y - 16, w, h); ctx.fill();
  ctx.fillStyle = '#ffe08a'; lines.forEach((s, i) => ctx.fillText(s, x, y + i * 17)); }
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
function nextWave() {
  const b = G.b; G.wave++; const w = G.wave, lv = Math.min(10, 1 + Math.floor(w / 2)), n = Math.min(4, 1 + Math.floor((w - 1) / 3));
  for (let i = 0; i < n; i++) { const side = i % 2 ? -1 : 1, x = Math.max(-b.W + 80, Math.min(b.W - 80, G.p1.x + side * (420 + i * 60)));
    if (w % 5 === 0 && i === 0) b.add(mkFighter({ ...randomFoe(Math.min(10, lv + 2), 1.4 + w * 0.05, { sc: 1.18, boss: true }), name: T('Trùm đợt ', 'Wave boss ') + w }, 1, x, -side));
    else if (Math.random() < 0.3) { const sp = pick(Object.keys(BEASTS)); b.add(mkFighter({ beast: sp, lv, hp: 0.8 + w * 0.08, dmgMul: 0.6 + w * 0.04, col: undefined, name: BEASTS[sp].vi }, 1, x, -side)); }
    else b.add(mkFighter(randomFoe(lv, 0.4 + w * 0.04, { dmgMul: 0.6 + w * 0.03 }), 1, x, -side)); }
  scene.texts.push({ s: T('ĐỢT ', 'WAVE ') + w, x: 0, y: 0, life: 1.6, c: '#ffd34e', sz: 40, screen: 1 }); sfx('round');
  if (w > 1) G.p1.hp = Math.min(G.p1.maxHp, G.p1.hp + G.p1.maxHp * 0.25);
}

function starToast() { scene.texts.push({ s: T('THÔNG THẠO +1 ★', 'MASTERY +1 ★'), x: 0, y: 0, life: 1.6, c: '#ffd34e', sz: 30, screen: 1 }); sfx('round'); }
function toMenu() {
  labBar(false); music(false); Input.active = false; G = null; demo(); UI.home();
}
// trận minh hoạ chạy sau menu
function demo() {
  const map = pick(MAPS).id, b = newBattle(map, { noEnd: true }); const a = b.add(mkFighter(randomFoe(6, 9), 0, -200, 1)), c = b.add(mkFighter(randomFoe(6, 9), 1, 200, -1));
  a.en = c.en = 100; G = { kind: 'demo', b, phase: 'fight', phaseT: 0 };
}

// ---------- cập nhật ----------
function update(dt) {
  if (!G) return; const b = G.b;
  if (G.phase === 'intro') { G.phaseT += dt; if (G.phaseT > 1.5) { G.phase = 'fight'; G.phaseT = 0; } Input.endFrame(); return; }
  if (G.kind !== 'demo') {
    if (G.kind === 'duo') { Input.apply(G.p1, 'p1', 0); Input.apply(G.p2, 'p2', 1); }
    else if (G.p1 && !G.p1.dead) Input.apply(G.p1, 'solo', 0);
  }
  { const aim = S.opt.aim || 'auto', mouseOn = G.kind !== 'duo' && G.kind !== 'demo' && (aim === 'mouse' || (aim === 'auto' && mouseL && mouseT > touchT)), lk = !mouseOn && aim !== 'free';
    for (const f of [G.p1, G.p2]) if (f) { f.lockOn = lk && G.kind !== 'demo'; f.mouseAim = false; }
    if (mouseOn && G.p1) { G.p1.mouseAim = true; G.p1.mouseX = scene.toWorld(mouseL[0], mouseL[1])[0]; } }
  if (G.p1 && G.p1.lockOn && Input.key('Tab')) cycleTarget(G.p1, b);
  if (G.kind !== 'lab' && G.kind !== 'duo' && G.kind !== 'demo' && G.p1 && (G.qT = (G.qT || 0) - dt) <= 0) { G.qT = 0.5; const p = G.p1; if (G.qp !== p) { G.qp = p; G.qc = p.casts || 0; G.qd = p.dealt; }
    if ((p.casts || 0) > G.qc) { qAdd('skill', p.casts - G.qc); G.qc = p.casts; } if (p.dealt - G.qd >= 50) { qAdd('dealt', Math.round(p.dealt - G.qd)); G.qd = p.dealt; } if (p.maxCombo >= 5) qAdd('combo', p.maxCombo); }
  if (G.kind === 'adv') { if (G.adv.paused) { Input.endFrame(); return; } G.adv.preStep(dt); }
  if (G.kind === 'lab') { if (G.labPaused) { Input.endFrame(); return; } labStep(dt); }
  for (const f of b.f) { f.px = f.x; f.py = f.y; }
  if (b.squad) squadThrottle(b);
  b.step(dt);
  for (const e of b.ev) onEvent(e); b.ev.length = 0;
  if (G.kind === 'adv') G.adv.postStep(dt);
  Input.endFrame();
  if (G.kind === 'demo') { for (const f of b.f) if (f.dead && f.deadT > 2) { f.dead = false; f.hp = f.maxHp; f.st = 'idle'; f.x = -f.face * 200; f.y = 0; f.vx = f.vy = 0; } return; }
  if (G.kind === 'surv') { if (G.p1.dead) { if ((G.phaseT += dt) > 2.2 && G.phase !== 'end') endMatch(false); } else if (!b.f.some((f) => f.team === 1 && f.main && !f.dead)) { G.phaseT += dt; if (G.phaseT > 1.6) { G.phaseT = 0; S.best.surv = Math.max(S.best.surv, G.wave); b.f = b.f.filter((f) => f.team === 0 || !f.dead); nextWave(); } } return; }
  if (G.kind === 'adv' || G.kind === 'lab') return;
  if (b.over && G.phase === 'fight') { G.phase = 'ko'; G.phaseT = 0; sfx('ko'); }
  if (G.phase === 'ko') { G.phaseT += dt; if (G.phaseT > 2.4) endRound(b.winner); }
}
// đội máy: chỉ 2 kẻ gần nhất được áp sát, số còn lại vờn quanh
function squadThrottle(b) {
  const p = G.p1; const foes = b.f.filter((f) => f.team === 1 && !f.dead).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x));
  foes.forEach((f, i) => { f.hold = i >= 2; if (f.hold && f.ctrl === 'ai' && f.st !== 'atk' && f.st !== 'cast' && f.st !== 'chan') { const d = Math.abs(f.x - p.x); f.ai.t = Math.max(f.ai.t, 0.05); f.in.mx = d < 300 ? -Math.sign(p.x - f.x) : d > 420 ? Math.sign(p.x - f.x) : 0; f.in.atk = false; } });
}
function onEvent(e) {
  scene.event(e, G.b);
  if (e.k === 'sfx') { sfx(e.s); return; }
  if (G.kind === 'demo') return;
  if (e.k === 'hit' && G.p1) { if (e.f === G.p1.id) Hub.vibrate && Hub.vibrate(e.big ? 35 : 15); }
  if (e.k === 'hit' && G.kind === 'lab') labHit(e);
  const QK = G.kind !== 'lab' && G.kind !== 'duo';
  if (e.k === 'parry' && G.p1) { G.stats.parries++; S.stats.parries++; if (QK) qAdd('parry'); }
  if (e.k === 'pdodge' && G.p1 && e.f === G.p1.id) { S.stats.pdodges = (S.stats.pdodges || 0) + 1; if (QK) qAdd('pdodge'); }
  if (e.k === 'rage' && G.p1 && e.f === G.p1.id && QK) qAdd('rage');
  if (e.k === 'die') { if (G.p1 && e.by === G.p1.id) { G.stats.kills++; S.stats.kills++; if (QK) { qAdd('kill'); if (G.kind === 'adv') { if (!e.main || e.beast) qAdd('mob'); if (e.boss) qAdd('boss'); if (mAdd(G.p1.w.id, e.boss ? 2 : 0.1)) starToast(); } } } if (G.kind === 'adv') G.adv.onDie(e); }
  if (e.k === 'ko') {}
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
  if (G.phase === 'end') return; G.phase = 'end'; music(false); Input.active = false;
  const k = G.kind, st = G.stats, res = { kind: k, win, stats: st, gold: 0, lines: [] };
  if (k === 'surv') { collect(); const w = G.wave - 1; res.win = true; res.title = T('Trụ được ', 'Survived ') + w + T(' đợt', ' waves'); res.gold = w * 25; if (w > S.best.surv) S.best.surv = w; res.best = S.best.surv; Hub.saveScore(w, 'surv'); if (w >= 10) Hub.unlock('surv10'); }
  else if (k === 'duo') { res.title = win ? T('P1 THẮNG!', 'P1 WINS!') : T('P2 THẮNG!', 'P2 WINS!'); res.score = G.wins.join(' – '); }
  else {
    if (win) S.stats.wins++; else S.stats.losses++;
    const hpPct = G.p1.hp / G.p1.maxHp;
    if (k === 'camp') { const key = G.cfg.ch + '-' + G.cfg.fi, stars = win ? (hpPct >= 0.75 ? 3 : hpPct >= 0.4 ? 2 : 1) : 0, prev = S.camp.stars[key] || 0; res.stars = stars;
      if (win) { res.gold = prev ? 20 + G.cfg.ch * 5 : 80 + G.cfg.ch * 45 + (CAMPAIGN[G.cfg.ch].fights[G.cfg.fi].boss ? 150 + G.cfg.ch * 60 : 0); S.camp.stars[key] = Math.max(prev, stars); if (!prev) { const rw = campReward(campIndex(CAMPAIGN, G.cfg.ch, G.cfg.fi), campTotal(CAMPAIGN)); if (rw) { if (!owns(rw.k, rw.id)) grant(rw.k, rw.id); res.unlock = rw; } } if (CAMPAIGN[G.cfg.ch].fights[G.cfg.fi].final) Hub.unlock('champion'); if (G.cfg.fi === 4) Hub.unlock('ch' + (G.cfg.ch + 1)); }
      const total = Object.values(S.camp.stars).reduce((a, b) => a + b, 0); if (total >= 90) Hub.unlock('allstars'); }
    else if (k === 'squad') { if (win) { res.gold = 40 * (G.cfg.n || S.opt.squadN) * (1 + (G.cfg.diff ?? S.opt.diff) * 0.5); if ((G.cfg.n || S.opt.squadN) >= 5 && (G.cfg.diff ?? S.opt.diff) >= 3) Hub.unlock('squad5'); } }
    else if (k === 'boss') { if (win) { res.gold = 60 + (G.cfg.diff ?? S.opt.diff) * 45; S.stats.bosses = (S.stats.bosses || 0) + 1; qAdd('boss'); } }
    else if (k === 'rank') { const r = rankResult(win); res.gold = r.gold; res.rank = r; res.score = G.wins.join(' – '); if (win) qAdd('rank'); if (r.tier >= 6) Hub.unlock('legend'); }
    else { if (win) { res.gold = 30 + (G.cfg.diff ?? S.opt.diff) * 30; if ((G.cfg.diff ?? S.opt.diff) >= 4) Hub.unlock('legend'); } res.score = G.wins.join(' – '); }
    res.title = win ? T('CHIẾN THẮNG!', 'VICTORY!') : T('THẤT BẠI', 'DEFEAT');
    if (win) { qAdd('win'); if (hpPct >= 0.75) qAdd('flaw'); const L1 = k === 'camp' || k === 'rank' ? S.loadP : S.load; res.star = mAdd(L1.w, 1); }
    if (win && hpPct >= 0.999) Hub.unlock('flawless');
  }
  if (st.combo >= 15) Hub.unlock('combo15'); if (st.parries >= 5) Hub.unlock('parry5');
  res.gold = Math.round(res.gold); if (res.gold) addGold(res.gold); persist(true);
  if (win && k !== 'duo') Hub.sound.play('win'); else if (!win) Hub.sound.play('lose');
  setTimeout(() => UI.result(res), 400);
}
API.retry = () => { const k = G && G.kind, c = G && G.cfg; G.foeSpec = null; startMode(k, c); };
API.next = () => { const c = G.cfg; let fi = c.fi + 1, ch = c.ch; if (fi >= 5) { fi = 0; ch++; } if (ch >= CAMPAIGN.length) { toMenu(); return; } startMode('camp', { ch, fi }); };
API.pause = () => Hub.pause();
API.current = () => G;

// ---------- vẽ ----------
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0;
// tự hạ độ phân giải khi máy không theo kịp (giữ khung hình mượt thay vì giật)
function autoRes(f) {
  if (document.hidden || !G || G.kind === 'demo' || Hub.paused) { slowN = 0; return; }
  if (f < 48) slowN++; else slowN = Math.max(0, slowN - 1);
  if (slowN >= 4 && DPR > 1.01) { resK = Math.max(0.4, resK - 0.15); slowN = 0; resize(); }
}
function render(alpha) {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; fpsN++; fpsT += dt; if (fpsT > 0.5) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; autoRes(fps); }
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  if (!G) { ctx.fillStyle = '#120e28'; ctx.fillRect(0, 0, VW, VH); return; }
  const b = G.b, paused = Hub.paused;
  for (const f of b.f) { if (f.px != null && !paused) { f.rx = f.px + (f.x - f.px) * alpha; f.ry = f.py + (f.y - f.py) * alpha; } else { f.rx = f.x; f.ry = f.y; } }
  const focus = G.kind === 'adv' ? G.adv.focus() : G.kind === 'demo' ? null : b.f.filter((f) => f.main && !f.dead && (f.team === 0 || Math.abs(f.x - G.p1.x) < 900));
  if (!paused) scene.frame(b, focus, VW, VH, dt, G.kind === 'adv');
  scene.draw(ctx, b, VW, VH, paused ? 0 : dt, { lt: G.p1 && G.p1.lockOn && G.kind !== 'duo' ? G.p1.lt : null, en: Hub.lang() === 'en', scale: SC, bars: G.kind === 'demo' ? 0 : G.kind === 'squad' || G.kind === 'surv' || G.kind === 'adv' ? 1 : 0, names: G.kind === 'adv', under: G.kind === 'adv' ? G.adv.under : null, over: G.kind === 'adv' ? G.adv.over : null });
  if (G.kind === 'demo') { ctx.fillStyle = 'rgba(12,8,30,0.35)'; ctx.fillRect(0, 0, VW, VH); return; }
  drawHUD(dt); if (G.kind === 'lab') labHUD();
  if (S.opt.fps) { ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui'; ctx.textAlign = 'left'; ctx.fillText(fps + ' FPS', 8, VH - 8); }
}

// ---------- HUD ----------
const lag = new Map();
// thanh vát chéo kiểu game đối kháng: khung kim loại, vạch chia, phần máu vừa mất nhạt dần
const shCache = new Map();
function shadeHex(hex, k) { const key = hex + k; let v = shCache.get(key); if (v) return v; let c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16); if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; shCache.set(key, v); return v; }
function slant(x, y, w, h, sk, flip) { ctx.beginPath(); if (w <= 0) { ctx.rect(x, y, 0, 0); return; } if (!flip) { ctx.moveTo(x + sk, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - sk, y + h); ctx.lineTo(x, y + h); } else { ctx.moveTo(x, y); ctx.lineTo(x + w - sk, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + sk, y + h); } ctx.closePath(); }
function bar(x, y, w, h, v, max, col, back, f, flip, seg) {
  const k = Math.max(0, Math.min(1, v / max)); let L = lag.get(f ? f.id + col : col); if (L == null || L < k) L = k; L += (k - L) * 0.04; lag.set(f ? f.id + col : col, L);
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
function panel(f, x, y, w, flip, label) {
  ctx.save(); const r = f.hp / f.maxHp, hpC = r < 0.25 ? '#e8303f' : r < 0.5 ? '#f29a3a' : '#e9c54a';
  // chân dung trong khung lục giác
  const px = flip ? x + w - 30 : x + 30, py = y + 30, hex = (R) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(px + Math.cos(a) * R, py + Math.sin(a) * R); } ctx.closePath(); };
  hex(31); ctx.fillStyle = '#0b0912'; ctx.fill(); ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 2; ctx.stroke();
  hex(27); const pg = ctx.createLinearGradient(0, py - 27, 0, py + 27); pg.addColorStop(0, shadeHex(f.col || '#888888', -0.2)); pg.addColorStop(1, '#120e1c'); ctx.fillStyle = pg; ctx.fill();
  ctx.save(); hex(27); ctx.clip(); ctx.translate(px - (flip ? -6 : 6), py + 114); ctx.scale(flip ? -0.95 : 0.95, 0.95); if (!f.beast) drawHuman(ctx, f, visOf(scene.vis, f), scene.time, { noWeapon: true }); ctx.restore();
  hex(27); ctx.strokeStyle = f.col || '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  const bx = flip ? x : x + 68, bw = w - 70;
  // tên: chữ in hoa nghiêng, có nền vát
  const nm = ((label || f.name || '') + (f.boss ? ' ♛' : '')).toUpperCase(); ctx.font = 'italic 900 14px system-ui, sans-serif'; const tw = Math.min(bw * 0.7, ctx.measureText(nm).width + 26);
  ctx.fillStyle = 'rgba(6,5,12,0.75)'; slant(flip ? bx + bw - tw : bx, y, tw, 17, 8, flip); ctx.fill(); ctx.fillStyle = '#d9b25a'; ctx.fillRect(flip ? bx + bw - 3 : bx, y, 3, 17);
  ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = '#f4efe6'; ctx.fillText(nm, flip ? bx + bw - 12 : bx + 12, y + 13);
  if (f.ctrl === 'ai' && f.lv) { ctx.font = '800 10px system-ui'; ctx.fillStyle = '#d9b25a'; ctx.textAlign = flip ? 'right' : 'left'; ctx.fillText('LV ' + f.lv, flip ? bx + bw - tw - 8 : bx + tw + 8, y + 13); }
  bar(bx, y + 21, bw, 15, f.hp, f.maxHp, hpC, null, f, flip, 10);
  ctx.font = 'italic 800 11px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.textAlign = flip ? 'left' : 'right'; ctx.fillText(Math.ceil(f.hp) + '', flip ? bx + 14 : bx + bw - 14, y + 33);
  // khí (xanh) chia 4 nấc, thủ (vàng nhạt) ngắn
  bar(flip ? bx + bw * 0.3 : bx, y + 41, bw * 0.7, 7, f.en, 100, '#3fb8ff', null, null, flip, 4);
  bar(flip ? bx : bx + bw * 0.74, y + 41, bw * 0.26, 7, f.guard, 100, '#cfc6a8', null, null, flip, 0);
  if (!f.beast) { const rg = f.fx.rage > 0, full = f.rage >= 100, segs = 4, gw = (bw * 0.7 - (segs - 1) * 4) / segs, v = rg ? f.fx.rage / 8 : f.rage / 100;
    for (let i = 0; i < segs; i++) { const sx = flip ? bx + bw - (i + 1) * gw - i * 4 : bx + i * (gw + 4), fill = Math.max(0, Math.min(1, v * segs - i));
      ctx.fillStyle = 'rgba(6,5,12,0.82)'; slant(sx - 1, y + 52, gw + 2, 7, 5, flip); ctx.fill();
      if (fill > 0) { ctx.fillStyle = rg ? '#ff8a2a' : full ? (Math.sin(scene.time * 9) > 0 ? '#ff2a3a' : '#ff9aa0') : '#b8222f'; const fw = gw * fill; slant(flip ? sx + gw - fw : sx, y + 53, fw, 5, 4, flip); ctx.fill(); } }
    if (full && !rg && f.ctrl !== 'ai') { ctx.font = 'italic 900 10px system-ui'; ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = '#ff6a6a'; ctx.fillText(T('NỘ HỒN SẴN SÀNG', 'SOUL RAGE READY') + (Touch.on ? ' 🔥' : (G && G.kind === 'duo' ? '' : ' [V]')), flip ? bx + bw - bw * 0.72 - 6 : bx + bw * 0.72 + 6, y + 59); } }
  if (f.w.kind === 'gun' && f.w.fire.reload) { ctx.font = 'italic 800 11px system-ui'; ctx.textAlign = flip ? 'right' : 'left'; ctx.fillStyle = f.reload > 0 ? '#e9c54a' : '#f4efe6'; ctx.fillText(f.reload > 0 ? T('NẠP ĐẠN…', 'RELOADING…') : '▮ ' + f.ammo + '/' + f.w.fire.mag, flip ? bx + bw : bx, y + 74); }
  ctx.restore();
}
function oct(x, y, sz, c) { ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + sz - c, y); ctx.lineTo(x + sz, y + c); ctx.lineTo(x + sz, y + sz - c); ctx.lineTo(x + sz - c, y + sz); ctx.lineTo(x + c, y + sz); ctx.lineTo(x, y + sz - c); ctx.lineTo(x, y + c); ctx.closePath(); }
function skillBar(f, x, y, keys, small) {
  const n = f.skills.length, sz = small ? 42 : 52, gap = 8, c = sz * 0.2;
  for (let i = 0; i < n; i++) { const id = f.skills[i], s = SKILL[id], cx = x + i * (sz + gap), cd = Math.max(0, f.cd[id] || 0), full = s.cd * (1 - 0.06 * ((f.slv[id] || 1) - 1)), okE = f.en >= s.cost, rdy = cd <= 0 && okE, sc = s.c.length === 7 ? s.c : '#ffffff';
    oct(cx - 2, y - 2, sz + 4, c + 1); ctx.fillStyle = 'rgba(6,5,12,0.85)'; ctx.fill(); ctx.strokeStyle = rdy ? '#d9b25a' : 'rgba(217,178,90,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
    oct(cx, y, sz, c); const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, rdy ? rgba(sc, 0.45) : 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(10,8,18,0.9)'); ctx.fillStyle = g; ctx.fill(); if (rdy) { ctx.strokeStyle = sc; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.font = (small ? 20 : 24) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = rdy ? '#fff' : 'rgba(255,255,255,0.32)'; ctx.fillText(s.icon, cx + sz / 2, y + sz / 2 + 8);
    if (cd > 0) { ctx.save(); oct(cx, y, sz, c); ctx.clip(); ctx.fillStyle = 'rgba(6,5,12,0.62)'; ctx.beginPath(); ctx.moveTo(cx + sz / 2, y + sz / 2); ctx.arc(cx + sz / 2, y + sz / 2, sz, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (cd / full)); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.font = 'italic 900 ' + (small ? 13 : 15) + 'px system-ui'; ctx.fillStyle = '#f4efe6'; ctx.fillText(cd < 1 ? cd.toFixed(1) : Math.ceil(cd) + '', cx + sz / 2, y + sz / 2 + 5); }
    ctx.font = '800 10px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = okE ? '#7fd0ff' : '#ff7a7a'; ctx.fillText(s.cost, cx + sz - 6, y + sz - 4);
    if (keys) { ctx.textAlign = 'left'; ctx.fillStyle = '#d9b25a'; ctx.fillText(keys[i], cx + 6, y + 12); } }
}
function drawHUD(dt) {
  const k = G.kind, b = G.b, p1 = G.p1, touch = Touch.on;
  ctx.save();
  if (k === 'adv') G.adv.hud(ctx, VW, VH, { panel, bar, rr, skillBar, touch });
  else if (k === 'lab') panel(p1, 14, 12, Math.min(380, VW * 0.4), false);
  else if (k === 'squad' || k === 'surv') {
    panel(p1, 14, 12, Math.min(380, VW * 0.4), false);
    const foes = b.f.filter((f) => f.team === 1 && f.main && !f.dead); ctx.textAlign = 'right'; ctx.font = '800 16px system-ui'; ctx.fillStyle = '#fff';
    ctx.fillText((k === 'surv' ? T('Đợt ', 'Wave ') + G.wave + ' · ' : '') + T('Còn ', 'Left ') + foes.length, VW - 16, 26);
    foes.slice(0, 5).forEach((f, i) => { ctx.font = '700 12px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(f.name, VW - 16, 46 + i * 24); bar(VW - 176, 50 + i * 24, 160, 6, f.hp, f.maxHp, '#ff5a6a', null, f); });
  } else {
    const w = Math.min(400, VW * 0.42); panel(p1, 14, 12, w, false, k === 'duo' ? 'P1' : null); const foe = k === 'duo' ? G.p2 : G.foe; if (foe) panel(foe, VW - 14 - w, 12, w, true, k === 'duo' ? 'P2' : null);
    // số hiệp thắng
    const need = k === 'camp' || k === 'boss' ? 1 : k === 'rank' ? 2 : Math.ceil((G.cfg.rounds || S.opt.rounds) / 2);
    if (need > 1) for (let t = 0; t < 2; t++) for (let i = 0; i < need; i++) { const x = t ? VW / 2 + 28 + i * 18 : VW / 2 - 28 - i * 18; ctx.fillStyle = i < G.wins[t] ? '#e9c54a' : 'rgba(6,5,12,0.7)'; ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, 17); ctx.lineTo(x + 6, 24); ctx.lineTo(x, 31); ctx.lineTo(x - 6, 24); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.textAlign = 'center'; ctx.font = 'italic 900 13px system-ui'; ctx.fillStyle = '#f4efe6'; ctx.fillText(k === 'camp' ? CAMPAIGN[G.cfg.ch].fights[G.cfg.fi][Hub.lang() === 'en' ? 'en' : 'name'] : T('Hiệp ', 'Round ') + G.round, VW / 2, 50);
  }
  // combo
  for (const f of [p1, k === 'duo' ? G.p2 : null]) { if (!f) continue; const foe = b.f.find((o) => o.team !== f.team && o.combo >= 2 && o.lastBy && (o.lastBy === f || o.lastBy.team === f.team)); if (foe) { const x = f === p1 ? 30 : VW - 30; ctx.textAlign = f === p1 ? 'left' : 'right'; ctx.font = '900 34px system-ui'; ctx.strokeStyle = 'rgba(10,6,24,0.85)'; ctx.lineWidth = 6; ctx.fillStyle = '#ffd34e'; const s = foe.combo + ' HIT'; ctx.strokeText(s, x, 120); ctx.fillText(s, x, 120); ctx.font = '800 13px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(foe.combo >= 10 ? T('KHỦNG KHIẾP!', 'BRUTAL!') : foe.combo >= 6 ? T('TUYỆT VỜI!', 'GREAT!') : T('COMBO', 'COMBO'), x, 138); } }
  // thanh chiêu
  if (!touch && p1 && p1.skills.length) { if (k === 'duo') { skillBar(p1, 16, VH - 56, ['1', '2', '3', '4'], true); skillBar(G.p2, VW - 16 - G.p2.skills.length * 48, VH - 56, ['K', 'L', ';', "'"], true); } else skillBar(p1, VW / 2 - (p1.skills.length * 58 - 8) / 2, VH - 64, ['Q', 'E', 'R', 'F']); }
  if (touch) drawTouch();
  // chữ lớn giữa màn
  if (G.phase === 'intro' && k !== 'surv') { const t = G.phaseT, s = t < 0.9 ? (k === 'camp' ? T('TRẬN ĐẤU', 'FIGHT') + '' : T('HIỆP ', 'ROUND ') + G.round) : T('ĐÁNH!', 'FIGHT!'); big(s, t < 0.9 ? '#fff' : '#ffd34e', 1 + Math.max(0, 0.2 - (t % 0.9)) * 2); }
  if (G.phase === 'ko') big(b.winner === -1 ? T('HÒA', 'DRAW') : 'K.O.', '#ff5a6a', 1 + Math.max(0, 0.3 - G.phaseT) * 2);
  // nút menu (cảm ứng)
  if (touch) { const [px, py] = pausePos(); ctx.fillStyle = 'rgba(10,6,24,0.6)'; ctx.beginPath(); ctx.arc(px, py, 18, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(px - 7, py - 6, 4, 12); ctx.fillRect(px + 3, py - 6, 4, 12); }
  ctx.restore();
}
function big(s, c, sc) { ctx.save(); ctx.translate(VW / 2, VH * 0.38); ctx.scale(sc, sc); ctx.textAlign = 'center'; ctx.font = '900 72px system-ui, sans-serif'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,6,24,0.9)'; ctx.strokeText(s, 0, 0); ctx.fillStyle = c; ctx.fillText(s, 0, 0); ctx.restore(); }
function pausePos() { return VH > VW ? [34, VH - 34] : [VW / 2, VH - 26]; }
function drawTouch() {
  const fs = [G.p1, G.kind === 'duo' ? G.p2 : null];
  for (const st of Touch.sticks) { if (st.id == null) continue; ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(st.ox, st.oy, 70, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(st.x, st.y, 30, 0, 7); ctx.fill(); }
  if (Touch.sticks[0].id == null && Touch.sides === 1) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(T('Chạm & kéo để di chuyển', 'Touch & drag to move'), VW * (VH > VW ? 0.28 : 0.2), VH - (VH > VW ? 90 : 30)); }
  for (const bt of Touch.btns) { const f = fs[bt.side]; if (!f) continue; const held = Touch.held.has(bt.side + bt.id); let label = bt.label, col = 'rgba(20,17,32,0.42)', cdK = 0;
    if (bt.id[0] === 's') { const id = f.skills[+bt.id[1]]; if (!id) continue; const s = SKILL[id]; label = s.icon; const cd = Math.max(0, f.cd[id] || 0); cdK = cd / (s.cd * (1 - 0.06 * ((f.slv[id] || 1) - 1))); col = cd <= 0 && f.en >= s.cost ? rgba(s.c.length === 7 ? s.c : '#ffffff', 0.35) : 'rgba(255,255,255,0.08)'; }
    if (bt.id === 'atk') col = 'rgba(168,30,48,0.55)';
    if (bt.id === 'rage') { if (f.rage < 100 || f.fx.rage > 0) { col = 'rgba(255,255,255,0.06)'; cdK = f.fx.rage > 0 ? 0 : 1 - f.rage / 100; } else col = 'rgba(255,70,70,' + (0.45 + Math.sin(performance.now() / 150) * 0.2).toFixed(2) + ')'; }
    ctx.fillStyle = held ? 'rgba(224,180,90,0.45)' : col; ctx.strokeStyle = 'rgba(224,180,90,0.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, 7); ctx.fill(); ctx.stroke();
    if (cdK > 0) { ctx.fillStyle = 'rgba(10,6,24,0.55)'; ctx.beginPath(); ctx.moveTo(bt.x, bt.y); ctx.arc(bt.x, bt.y, bt.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdK); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = (bt.r * 0.8 | 0) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, bt.x, bt.y + bt.r * 0.28); }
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

Hub.on('restart', () => { if (G && G.kind !== 'demo' && G.kind !== 'adv') API.retry(); });
Hub.on('exit', () => { if (G && G.kind === 'adv') persist(true); });
Hub.on('pause', () => { music(false); if (!G || G.kind === 'demo') return; setTimeout(() => { const row = document.querySelector('.hub-ov .hub-row'); if (!row || row.querySelector('.dsq-menu')) return; const bt = document.createElement('button'); bt.className = 'hub-btn dsq-menu'; bt.textContent = T('Về menu', 'Main menu'); bt.onclick = () => { Hub.resume(); if (G && G.kind === 'adv') persist(true); toMenu(); }; row.appendChild(bt); if (G && G.kind === 'adv') { const r = row.querySelector('[data-a="restart"]'); if (r) r.remove(); } }, 0); });
Hub.on('resume', () => { if (G && G.kind !== 'demo' && G.phase !== 'end') music(true, { bpm: 132 }); });

// ---------- khởi động ----------
resize(); demo(); UI.init(API); UI.home();
Hub.loop(update, render, 120).start();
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
  $('rotok').onclick = () => { dismissed = true; rot.hidden = true; };
  const checkRot = () => { const portrait = innerHeight > innerWidth * 1.1; rot.hidden = dismissed || !Hub.isTouch || !portrait || !G || G.kind === 'demo' || !$('ui').hidden; };
  setInterval(() => { checkRot(); $('app').classList.toggle('fight', !!G && G.kind !== 'demo' && $('ui').hidden && Touch.on); }, 250); addEventListener('resize', checkRot);
})();
// nút quay lại của trình duyệt: lùi một bước trong game (màn phụ → màn trước, trận đang dừng → menu game), ở màn chính mới thoát
if (Hub.onBack) Hub.onBack(() => {
  const ui = document.getElementById('ui');
  if (ui && !ui.hidden) { if (ui.querySelector('.scr.home')) return false; const b = ui.querySelector('.hd .back') || ui.querySelector('[data-a="rmenu"]') || ui.querySelector('[data-a="camp"]'); if (b) { b.click(); return true; } return false; }
  if (!G || G.kind === 'demo') return false;
  if (G.kind === 'lab' || Hub.paused || G.phase === 'end') { if (Hub.paused) Hub.resume(); if (G.kind === 'adv') persist(true); toMenu(); return true; }
  return undefined; // đang đánh: Hub tự tạm dừng
});
