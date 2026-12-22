// Quyền Anh Robot – mô phỏng thuần: hai robot đấm bốc trên võ đài nhìn ngang.
export const HPMAX = 120, WW = 1600, WH = 900, FLOOR = 700, LEFT = 230, RIGHT = 1370, BODY = 70, TIME = 60;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
let LANG = 'vi'; export function setLang(l) { LANG = l === 'en' ? 'en' : 'vi'; }
const L = (vi, en) => (LANG === 'en' ? en : vi);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ARENAS = [
  { id: 'garage', vi: 'Gara Cũ', en: 'Old Garage', need: 0, tip: ['Võ đài cơ bản', 'The basic ring'] },
  { id: 'neon', vi: 'Võ Đài Neon', en: 'Neon Ring', need: 2, cheer: true, tip: ['Khán giả cổ vũ: chuỗi đòn nạp siêu nhanh hơn', 'The crowd cheers: combos charge your super faster'] },
  { id: 'ice', vi: 'Sàn Băng', en: 'Ice Ring', need: 5, ice: true, tip: ['Trượt chân khi lùi tiến', 'Slippery footwork'] },
  { id: 'shock', vi: 'Dây Điện', en: 'Live Ropes', need: 9, shock: true, tip: ['Chạm dây đài bị giật điện', 'The ropes are electrified'] },
  { id: 'storm', vi: 'Sấm Sét', en: 'Thunder Dome', need: 14, storm: true, tip: ['Sét đánh xuống võ đài – nhìn vạch báo!', 'Lightning strikes the ring – watch the warning marks!'] },
  { id: 'belt', vi: 'Băng Chuyền', en: 'Conveyor Ring', need: 20, belt: true, tip: ['Sàn đài trôi đổi chiều', 'The ring floor shifts direction'] }
];
// đòn: thời gian chuẩn bị, ra đòn, thu về, tầm, sát thương, thể lực
export const MOVES = {
  jab: { wind: 0.09, act: 0.07, rec: 0.17, reach: 250, dmg: 5, sta: 9, stun: 0.24, push: 120 },
  hook: { wind: 0.26, act: 0.09, rec: 0.32, reach: 235, dmg: 12, sta: 20, stun: 0.45, push: 260 },
  super: { wind: 0.36, act: 0.12, rec: 0.45, reach: 300, dmg: 24, sta: 0, stun: 0.8, push: 520 }
};
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0];
  const mk = (i) => ({ i, x: i ? 1000 : 600, vx: 0, hp: HPMAX, sta: 100, sup: 0, mv: null, ph: 0, pt: 0, hit: false, stun: 0, guard: false, dodge: 0, dcd: 0, flash: 0, combo: 0, lastHit: -9, ko: 0, walk: 0, shock: 0, blockT: 0 });
  return { a, p: [mk(0), mk(1)], t: 0, time: TIME, res: -1, rnd: rng((match.seed || 11) + match.round * 17), bolts: [], boltT: 3, beltV: 0, beltT: 0, koT: 0 };
}
function startMove(p, k, fx) { const M = MOVES[k]; if (k !== 'super' && p.sta < M.sta * 0.5) { fx.text(p.x, 360, L('Hết sức!', 'Gassed!'), '#ff9a9a', 26); return; } p.mv = k; p.mid = (p.mid || 0) + 1; p.ph = 1; p.pt = M.wind; p.hit = false; p.sta = Math.max(0, p.sta - M.sta); if (k === 'super') { p.sup = 0; fx.sound('zap'); fx.flash('#ffd166', 0.2); } else fx.sound('whoosh'); }
export function step(S, inp, dt, fx) {
  S.t += dt; const a = S.a, live = S.res === -1;
  if (live) S.time = Math.max(0, S.time - dt);
  if (a.belt) { S.beltT -= dt; if (S.beltT <= 0) { S.beltT = 4 + S.rnd() * 2; S.beltTo = (S.rnd() < 0.5 ? -1 : 1) * 160; } S.beltV += ((S.beltTo || 0) - S.beltV) * Math.min(1, dt * 1.5); }
  for (const p of S.p) {
    const I = inp[p.i] || {}, o = S.p[1 - p.i], f = p.i ? -1 : 1; // f: hướng mặt
    p.stun = Math.max(0, p.stun - dt); p.dodge = Math.max(0, p.dodge - dt); p.dcd = Math.max(0, p.dcd - dt); p.flash = Math.max(0, p.flash - dt * 4); p.shock = Math.max(0, p.shock - dt); p.blockT = Math.max(0, p.blockT - dt);
    if (p.ko) { p.ko += dt; continue; }
    const free = live && p.stun <= 0 && !p.mv;
    p.guard = free && (I.y || 0) > 0.5;
    if (!p.mv && p.stun <= 0) p.sta = Math.min(100, p.sta + dt * (p.guard ? 12 : 24));
    // né lùi: lên
    if (free && (I.y || 0) < -0.6 && p.dcd <= 0 && !p.prevUp) { p.dodge = 0.3; p.dcd = 0.85; p.vx = -f * 700; fx.sound('jump'); }
    p.prevUp = (I.y || 0) < -0.6;
    if (free && I.ap) startMove(p, 'jab', fx);
    else if (free && I.bp) startMove(p, p.sup >= 100 ? 'super' : 'hook', fx);
    // di chuyển
    let want = free && !p.guard ? clamp(I.x || 0, -1, 1) * 330 : 0;
    if (p.mv) want = 0;
    const k = a.ice ? 2.2 : 12;
    if (p.dodge <= 0 && p.stun <= 0) p.vx += (want - p.vx) * Math.min(1, k * dt); else p.vx *= Math.exp(-5 * dt);
    p.x += (p.vx + (a.belt ? S.beltV : 0)) * dt;
    if (Math.abs(p.vx) > 30) p.walk += dt * Math.abs(p.vx) / 40;
    // đòn đánh
    if (p.mv) {
      const M = MOVES[p.mv]; p.pt -= dt;
      if (p.ph === 1 && p.pt <= 0) { p.ph = 2; p.pt = M.act; p.x += f * (p.mv === 'super' ? 60 : 18); }
      else if (p.ph === 2) {
        if (!p.hit && Math.abs(o.x - p.x) <= M.reach && !o.ko) { p.hit = true; land(S, p, o, M, fx); }
        if (p.pt <= 0) { p.ph = 3; p.pt = M.rec; }
      } else if (p.ph === 3 && p.pt <= 0) { p.mv = null; p.ph = 0; }
    }
  }
  // giữ khoảng cách & mép đài
  const [A, B] = S.p; const gap = B.x - A.x;
  if (gap < BODY * 2) { const e = (BODY * 2 - gap) / 2; A.x -= e; B.x += e; }
  for (const p of S.p) {
    if (p.x < LEFT || p.x > RIGHT) {
      p.x = clamp(p.x, LEFT, RIGHT); p.vx = 0;
      if (a.shock && p.shock <= 0 && live && !p.ko) { p.shock = 0.8; p.hp = Math.max(0, p.hp - 4); p.stun = Math.max(p.stun, 0.3); p.vx = (p.x < 800 ? 1 : -1) * 600; p.flash = 1; fx.sound('zap'); fx.burst(p.x, 480, ['#7cd5ff', '#fff'], 14, 320, { size: 5 }); fx.stat('shock' + p.i); checkKO(S, p, fx); }
    }
  }
  if (A.x > B.x - BODY * 2) { const m = (A.x + B.x) / 2; A.x = m - BODY; B.x = m + BODY; }
  // sấm sét
  if (a.storm && live) {
    S.boltT -= dt; if (S.boltT <= 0) { S.boltT = 2.2 + S.rnd() * 1.8; const tgt = S.p[Math.floor(S.rnd() * 2)]; S.bolts.push({ x: clamp(tgt.x + (S.rnd() - 0.5) * 160, LEFT, RIGHT), t: 1.0, hit: false }); fx.sound('tick'); }
    for (let k = S.bolts.length - 1; k >= 0; k--) { const b = S.bolts[k]; b.t -= dt; if (b.t <= 0 && !b.hit) { b.hit = true; fx.sound('big'); fx.shake(10); fx.flash('#e8f4ff', 0.35); fx.burst(b.x, FLOOR, ['#fff', '#9fd8ff', '#ffd166'], 24, 520, { size: 6 }); for (const p of S.p) if (Math.abs(p.x - b.x) < 90 && !p.ko && p.dodge <= 0) { p.hp = Math.max(0, p.hp - 10); p.stun = 0.6; p.flash = 1; p.vx = (p.x < b.x ? -1 : 1) * 500; fx.stat('zapped' + p.i); checkKO(S, p, fx); } } if (b.t < -0.3) S.bolts.splice(k, 1); }
  }
  if (live && S.res === -1 && S.time <= 0) { const d = A.hp - B.hp; S.res = Math.abs(d) < 0.5 ? 2 : d > 0 ? 0 : 1; S.by = 'time'; fx.sound('score'); }
}
function land(S, p, o, M, fx) {
  const f = p.i ? -1 : 1, mx = (p.x + o.x) / 2, hy = p.mv === 'jab' ? 430 : 450;
  if (o.dodge > 0) { fx.text(o.x, 330, L('Né!', 'Dodge!'), '#9fe8ff', 26); fx.stat('dodged' + o.i); return; }
  const counter = o.mv && o.ph === 1;
  if (o.guard && !counter) {
    const chip = p.mv === 'super' ? 9 : p.mv === 'hook' ? 2 : 0.5;
    o.hp = Math.max(0, o.hp - chip); o.sta = Math.max(0, o.sta - (p.mv === 'hook' ? 22 : p.mv === 'super' ? 40 : 8)); o.vx = f * M.push * 0.7; o.blockT = 0.2;
    p.sup = Math.min(100, p.sup + 4); o.sup = Math.min(100, o.sup + 3);
    fx.sound('bounce'); fx.burst(mx, hy, '#cfe8ff', 6, 200, { size: 4 }); fx.stat('blocks' + o.i);
    if (o.sta <= 0) { o.guard = false; o.stun = 0.7; fx.text(o.x, 330, L('Vỡ thủ!', 'Guard break!'), '#ffd166', 30); fx.sound('hit'); }
    checkKO(S, o, fx); return;
  }
  const dmg = M.dmg * (counter ? 1.5 : 1);
  o.hp = Math.max(0, o.hp - dmg); o.stun = M.stun; o.vx = f * M.push; o.flash = 1;
  if (counter) { o.mv = null; o.ph = 0; fx.text(o.x, 320, L('PHẢN ĐÒN!', 'COUNTER!'), '#ffd166', 34); fx.stat('counter' + p.i); }
  if (S.t - p.lastHit < 1.2) p.combo++; else p.combo = 1; p.lastHit = S.t; fx.statMax('combo' + p.i, p.combo);
  p.sup = Math.min(100, p.sup + (p.mv === 'super' ? 0 : 9 + (S.a.cheer ? p.combo * 3 : 0)));
  fx.sound(p.mv === 'jab' ? 'hit' : 'big'); fx.shake(p.mv === 'jab' ? 4 : p.mv === 'hook' ? 9 : 16); fx.vib(p.mv === 'jab' ? 20 : 50);
  fx.burst(mx + f * 20, hy, p.mv === 'super' ? ['#ffd166', '#ff6b3d', '#fff'] : ['#fff', '#ffd166', '#9fd8ff'], p.mv === 'jab' ? 8 : 16, p.mv === 'jab' ? 260 : 420, { shape: 'star', size: p.mv === 'jab' ? 5 : 8 });
  if (p.mv !== 'jab') fx.ring(mx, hy, '#fff', p.mv === 'super' ? 130 : 80, 0.3, 7);
  if (p.combo >= 3) fx.text(p.x, 300, p.combo + ' HIT', '#ff9fc4', 28);
  if (p.mv === 'super') { fx.slow(0.3, 0.5); fx.stat('super' + p.i); }
  fx.stat('hits' + p.i);
  checkKO(S, o, fx);
}
function checkKO(S, o, fx) {
  if (o.hp > 0 || S.res !== -1) return;
  o.ko = 0.01; o.vx = (o.i ? 1 : -1) * 500; S.res = 1 - o.i; S.by = 'ko';
  fx.sound('big'); fx.shake(20); fx.flash('#ffffff', 0.5); fx.slow(0.25, 1.2); fx.text(o.x, 280, 'K.O.!', '#ff5a5f', 64); fx.stat('ko' + (1 - o.i));
}
export function result(S) { return S.res; }

// AI: giữ tầm đấm, phòng thủ khi thấy đòn nặng, phạt đòn khi đối thủ hở
const RE = [0.4, 0.26, 0.15, 0.08], BLOCK = [0.15, 0.4, 0.68, 0.88], AGG = [0.4, 0.55, 0.7, 0.8], PUN = [0.1, 0.35, 0.7, 0.95];
export function ai(S, i, diff, dt) {
  const p = S.p[i], o = S.p[1 - i], f = i ? -1 : 1, M = p.mem || (p.mem = { t: 0, x: 0, y: 0, a: false, b: false, hold: 0 });
  M.t -= dt; M.hold -= dt;
  const d = Math.abs(o.x - p.x);
  // phản xạ phòng thủ (mỗi đòn chỉ quyết định một lần)
  if (o.mv && o.ph === 1 && M.seen !== o.mid && d < MOVES[o.mv].reach + 30) {
    M.seen = o.mid;
    if (!p.mv && S.rnd() < BLOCK[diff] * (o.mv === 'jab' ? 0.6 : 1)) { const dodge = o.mv !== 'jab' && p.dcd <= 0 && S.rnd() < 0.35 + diff * 0.1; M.x = 0; M.y = dodge ? -1 : 1; M.a = M.b = false; M.hold = dodge ? 0.1 : MOVES[o.mv].wind + MOVES[o.mv].act + 0.05; M.t = M.hold; }
  }
  if (M.t <= 0 && M.hold <= 0) {
    M.t = RE[diff] * (0.7 + S.rnd() * 0.6); M.a = M.b = false; M.y = 0;
    const want = 210 + (p.sta < 30 ? 90 : 0);
    M.x = clamp((d - want) / 60, -1, 1) * f;
    if (!p.mv && p.stun <= 0) {
      const open = o.mv && o.ph === 3 || o.stun > 0.1;
      if (p.sup >= 100 && d < MOVES.super.reach - 10 && (open || S.rnd() < 0.3)) M.b = true;
      else if (open && d < MOVES.hook.reach && S.rnd() < PUN[diff]) M.b = true;
      else if (d < MOVES.jab.reach - 10 && S.rnd() < AGG[diff] && p.sta > 25) { if (S.rnd() < 0.68) M.a = true; else M.b = true; }
      else if (p.sta < 25 && S.rnd() < 0.5) { M.y = 1; M.x = 0; }
    }
  }
  const r = { x: M.x, y: M.y, a: M.a, b: M.b };
  if (M.a || M.b) { M.a = M.b = false; } // nhấn một lần
  return r;
}
