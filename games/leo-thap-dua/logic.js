// Đua Leo Tháp – mô phỏng thuần: hai người đua leo tháp, dung nham dâng dần từ dưới. Toạ độ: x 0..TW trong lòng tháp, y âm là đi lên.
export const TW = 1000, PR = 26, ROW = 140;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const ARENAS = [
  { id: 'castle', vi: 'Tháp Lâu Đài', en: 'Castle Tower', need: 0, rows: 70, lava: 1, mix: { n: 8, crumble: 1, move: 1, spring: 1 }, tip: ['Tháp đá cổ, 70 tầng', 'An old stone tower, 70 floors'] },
  { id: 'jungle', vi: 'Tháp Rừng Rậm', en: 'Jungle Spire', need: 2, rows: 85, lava: 1.1, mix: { n: 6, crumble: 2, move: 2, spring: 2, vine: 1 }, tip: ['Bục lắc lư, lò xo nảy', 'Swaying ledges, springs'] },
  { id: 'ice', vi: 'Tháp Băng', en: 'Ice Spire', need: 5, rows: 85, lava: 1.15, mix: { n: 4, ice: 4, crumble: 1, move: 1, spring: 1 }, tip: ['Bục băng trơn trượt', 'Slippery ice ledges'] },
  { id: 'clock', vi: 'Tháp Đồng Hồ', en: 'Clock Tower', need: 9, rows: 95, lava: 1.2, mix: { n: 4, move: 4, crumble: 2, spring: 1 }, gears: true, tip: ['Bánh răng quay, bục chạy', 'Spinning gears, moving ledges'] },
  { id: 'storm', vi: 'Tháp Bão', en: 'Storm Spire', need: 14, rows: 100, lava: 1.3, mix: { n: 5, crumble: 3, move: 2, spring: 1, ice: 1 }, wind: true, tip: ['Gió đẩy ngang', 'Crosswinds push you'] },
  { id: 'star', vi: 'Tháp Sao Trời', en: 'Star Spire', need: 20, rows: 110, lava: 1.4, mix: { n: 4, crumble: 3, move: 3, spring: 2, ice: 1 }, tip: ['Lên tới vũ trụ!', 'Climb into space!'] }
];
export const ITEMS = ['rocket', 'feather', 'zap', 'glove'];

function genTower(a, rnd) {
  const P = [{ x: 0, y: 0, w: TW, k: 'floor', id: 0 }], items = [];
  const bag = []; for (const [k, n] of Object.entries(a.mix)) for (let i = 0; i < n; i++) bag.push(k === 'n' ? 'normal' : k);
  let lastX = TW / 2;
  for (let r = 1; r <= a.rows; r++) {
    const y = -r * ROW, n = r % 7 === 0 ? 1 : rnd() < 0.45 ? 2 : 1;
    const used = [];
    for (let k = 0; k < n; k++) {
      const w = r % 7 === 0 ? 260 : 150 + rnd() * 170;
      let x = k === 0 ? clamp(lastX + (rnd() - 0.5) * 560, 20, TW - w - 20) : (used[0].x > TW / 2 ? 40 + rnd() * 120 : TW - w - 40 - rnd() * 120);
      x = clamp(x, 20, TW - w - 20);
      const kind = r < 3 ? 'normal' : bag[Math.floor(rnd() * bag.length)];
      const p = { x, y, w, k: kind, id: P.length, ox: x, ph: rnd() * 6, crumble: 0 };
      P.push(p); used.push(p);
      if (r > 3 && rnd() < 0.09) items.push({ x: x + w / 2, y: y - 60, k: ITEMS[Math.floor(rnd() * ITEMS.length)], t: 0 });
    }
    lastX = used[0].x + used[0].w / 2;
  }
  const top = -(a.rows + 1) * ROW;
  P.push({ x: TW / 2 - 180, y: top, w: 360, k: 'goal', id: P.length });
  return { P, items, top };
}
function mk(i) { return { i, x: i === 0 ? TW * 0.3 : TW * 0.7, y: -PR, vx: 0, vy: 0, ground: null, face: i === 0 ? 1 : -1, jumps: 0, feather: 0, rocket: 0, glove: 0, stun: 0, punch: 0, pcd: 0, wall: 0, coyote: 0, buf: 0, dead: false, best: 0, squash: 0, run: 0 }; }
export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0], rnd = rng((match.seed || 11) + match.round * 97);
  const T = genTower(a, rnd);
  return { a, t: 0, rnd, P: T.P, items: match.cfg.opt && match.cfg.opt.items === 0 ? [] : T.items, top: T.top, lava: 420, lavaV: 0, cam: -600, p: [mk(0), mk(1)], result: -1, wind: 0, windT: 4, winBy: '' };
}
export const G = 2600, JV = 1130, SPD = 470;
function platX(S, p) { return p.k === 'move' ? p.ox + Math.sin(S.t * 1.2 + p.ph) * 120 : p.x; }

export function step(S, inp, dt, fx) {
  S.t += dt; const live = S.result === -1, A = S.a;
  // dung nham
  if (live && S.t > 2.5) { S.lavaV = Math.min(150, (38 + S.t * 1.7) * A.lava); S.lava -= S.lavaV * dt; }
  const lead = Math.min(S.p[0].y, S.p[1].y);
  S.lava = Math.min(S.lava, lead + 1350); // tụt lại quá xa: dung nham dâng vọt
  for (const p of S.P) { if (p.k === 'move') { const nx = platX(S, p); p.vx = (nx - p.x) / Math.max(dt, 1e-4); p.x = nx; } if (p.crumble > 0) { p.crumble += dt; if (p.crumble > 0.55) p.gone = true; if (p.crumble > 3.2) { p.crumble = 0; p.gone = false; } } }
  if (A.wind) { S.windT -= dt; if (S.windT <= 0) { S.windT = 5 + S.rnd() * 3; S.windDir = S.rnd() < 0.5 ? -1 : 1; S.gust = 2.2; } if (S.gust > 0) { S.gust -= dt; S.wind = S.windDir * 420 * Math.min(1, S.gust); } else S.wind = 0; }
  for (const p of S.p) {
    const I = inp[p.i] || {};
    if (p.dead) { p.vy += G * 0.3 * dt; p.y += p.vy * dt; continue; }
    for (const k of ['feather', 'rocket', 'glove', 'stun', 'punch', 'pcd']) p[k] = Math.max(0, p[k] - dt);
    p.squash = Math.max(0, p.squash - dt * 5);
    let ix = p.stun > 0 || !live ? 0 : I.x || 0; if (Math.abs(ix) < 0.2) ix = 0;
    const ice = p.ground && p.ground.k === 'ice';
    const acc = p.ground ? (ice ? 1400 : 5200) : 2600;
    p.vx += (ix * SPD - p.vx) * Math.min(1, acc / SPD * dt);
    if (ix) p.face = Math.sign(ix);
    p.vx += S.wind * dt;
    // nhảy (có đệm nhấn trước & thời gian "coyote")
    p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt); p.buf = Math.max(0, p.buf - dt);
    const jumpPress = (I.ap || (I.y < -0.6 && !p._up)) && live && p.stun <= 0; p._up = I.y < -0.6;
    if (jumpPress) p.buf = 0.12;
    if (p.buf > 0) {
      if (p.ground || p.coyote > 0) { p.vy = -JV; p.ground = null; p.coyote = 0; p.buf = 0; p.jumps = 1; fx.sound('jump'); p.squash = 0.6; }
      else if (p.wall && p.vy > -200) { p.vy = -JV * 0.95; p.vx = -p.wall * 520; p.face = -p.wall; p.buf = 0; fx.sound('jump'); fx.burst(p.x + p.wall * PR, p.y, '#fff', 5, 150, { size: 4 }); fx.stat('wj' + p.i); }
      else if (p.feather > 0 && p.jumps < 2) { p.vy = -JV * 0.9; p.jumps = 2; p.buf = 0; fx.sound('jump'); fx.burst(p.x, p.y + PR, '#fff', 8, 200, { size: 5 }); }
    }
    if (!I.a && !(I.y < -0.6) && p.vy < -400 && !p.rocket && !p.spring) p.vy += G * 0.9 * dt; // thả nút sớm = nhảy thấp
    // đấm
    if (I.bp && p.pcd <= 0 && live && p.stun <= 0) {
      p.punch = 0.18; p.pcd = 0.9; fx.sound('whoosh');
      const o = S.p[1 - p.i];
      if (!o.dead && Math.abs(o.x - p.x) < 110 && Math.abs(o.y - p.y) < 70) {
        const pw = p.glove > 0 ? 1.8 : 1;
        o.vx = Math.sign(o.x - p.x || p.face) * 700 * pw; o.vy = Math.min(o.vy, -200) + (p.glove > 0 ? 0 : 0); o.stun = 0.45 * pw; o.ground = null;
        fx.sound('hit'); fx.shake(8); fx.burst((o.x + p.x) / 2, o.y, ['#fff', '#ffd166'], 10, 300, { shape: 'star', size: 7 }); fx.text(o.x, o.y - 50, LANG === 'en' ? 'POW!' : 'BỐP!', '#ffd166', 34); fx.stat('punch' + p.i);
      }
    }
    // tên lửa
    if (p.rocket > 0) { p.vy = -1350; fx.burst(p.x, p.y + PR, ['#ffb347', '#ff6b3d', '#ffe08a'], 2, 200, { dir: Math.PI / 2, spread: 0.6, size: 6, life: 0.4 }); }
    else p.vy += G * dt;
    p.vy = Math.min(p.vy, 1500);
    const oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
    // tường tháp
    p.wall = 0;
    if (p.x < PR) { p.x = PR; if (p.vx < 0) p.vx = 0; if (!p.ground && ix < 0) p.wall = -1; }
    if (p.x > TW - PR) { p.x = TW - PR; if (p.vx > 0) p.vx = 0; if (!p.ground && ix > 0) p.wall = 1; }
    if (p.wall && p.vy > 160) p.vy = 160; // trượt tường chậm
    // bục (một chiều, chỉ đứng từ trên)
    const g0 = p.ground; p.ground = null;
    if (p.vy >= 0) for (const q of S.P) {
      if (q.gone) continue;
      if (p.x < q.x - PR * 0.6 || p.x > q.x + q.w + PR * 0.6) continue;
      if (oy + PR <= q.y + 6 && p.y + PR >= q.y) {
        p.y = q.y - PR; p.ground = q; p.jumps = 0; p.spring = false;
        if (p.vy > 600) { p.squash = 1; fx.sound('bounce'); }
        p.vy = 0;
        if (q.k === 'spring') { p.vy = -1750; p.ground = null; p.spring = true; fx.sound('power'); q.boing = 0.3; fx.stat('spring' + p.i); }
        if (q.k === 'crumble' && !q.crumble) { q.crumble = 0.001; fx.sound('tick'); }
        if (q.k === 'move') p.x += (q.vx || 0) * dt;
        if (q.k === 'goal' && live) { S.result = p.i; S.winBy = 'top'; fx.sound('score'); fx.flash('#ffd166', 0.3); fx.burst(p.x, p.y, ['#ffd166', '#fff', '#7cf2c8'], 40, 600, { shape: 'star', size: 9, life: 1 }); }
        break;
      }
    }
    if (p.ground && !g0) { /* chạm đất */ }
    if (p.ground) p.run += Math.abs(p.vx) * dt / 30;
    p.best = Math.max(p.best, -p.y);
    // vật phẩm
    for (let k = S.items.length - 1; k >= 0; k--) {
      const it = S.items[k];
      if (Math.hypot(p.x - it.x, p.y - it.y) < PR + 30) {
        S.items.splice(k, 1); fx.sound('power'); fx.ring(it.x, it.y, '#fff', 70, 0.4, 6); fx.stat('items' + p.i);
        if (it.k === 'rocket') p.rocket = 1.1; else if (it.k === 'feather') p.feather = 10; else if (it.k === 'glove') p.glove = 10;
        else { const o = S.p[1 - p.i]; o.stun = 1.2; o.vx = 0; fx.flash('#fff59a', 0.25); fx.sound('zap'); }
        fx.text(it.x, it.y - 40, LBL[it.k][LANG === 'en' ? 1 : 0], '#fff', 30);
      }
    }
    // dung nham
    if (live && p.y + PR > S.lava) { p.dead = true; p.vy = -900; fx.sound('big'); fx.shake(14); fx.burst(p.x, S.lava, ['#ff6b3d', '#ffd166', '#ff3d3d'], 30, 500, { g: 900, size: 8 }); fx.slow(0.3, 0.9); }
  }
  // va chạm nhẹ giữa hai người (đẩy nhau)
  const [a, b] = S.p;
  if (!a.dead && !b.dead) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < PR * 2 && d > 0) { const o = (PR * 2 - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * o; b.x += nx * o; if (Math.abs(ny) > 0.7) { const top = ny > 0 ? a : b, bot = ny > 0 ? b : a; if (top.vy > 0) { top.vy = -650; bot.vy = Math.max(bot.vy, 200); bot.stun = Math.max(bot.stun, 0.25); fx.sound('bounce'); fx.stat('stomp' + top.i); } } } }
  // máy quay: theo người dẫn đầu, chỉ đi lên
  const want = Math.min(a.dead ? 1e9 : a.y, b.dead ? 1e9 : b.y);
  if (want < 1e8) S.cam = Math.min(S.cam, want - 260);
  if (S.result === -1) {
    if (a.dead || b.dead) { S.result = a.dead && b.dead ? 2 : a.dead ? 1 : 0; S.winBy = 'lava'; }
  }
}
let LANG = 'vi'; export function setLang(l) { LANG = l; }
const LBL = { rocket: ['Tên lửa!', 'Rocket!'], feather: ['Lông vũ: nhảy đôi!', 'Feather: double jump!'], zap: ['Sét làm choáng!', 'Zap!'], glove: ['Găng đấm!', 'Power glove!'] };
export function result(S) { return S.result; }

// AI: chọn bục phía trên trong tầm nhảy, chạy tới mép rồi nhảy; đấm khi đối thủ ở sát
const RE = [0.3, 0.18, 0.1, 0.05], JERR = [70, 40, 18, 6], PUN = [0.15, 0.35, 0.6, 0.85];
const gap = (a, b) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
export function ai(S, i, diff, dt) {
  const me = S.p[i], op = S.p[1 - i], M = me.mem || (me.mem = { t: 0, tgt: null, e: 0, hold: 0 });
  M.t -= dt; let a = false, b = false, x = 0;
  if (me.dead) return {};
  if (M.t <= 0 || (M.tgt && (M.tgt.gone || M.tgt === me.ground))) {
    M.t = RE[diff]; M.e = (S.rnd() - 0.5) * 2 * JERR[diff];
    if (!me.ground) { // trên không: chọn bục rơi xuống được, càng cao càng tốt
      const apex = me.vy < 0 ? me.y - me.vy * me.vy / (2 * G) : me.y;
      let best = null, bv = -1e9;
      for (const q of S.P) {
        if (q.gone || q.y < apex + PR + 10 || q.y > me.y + 500) continue;
        const cx = Math.max(q.x + 20, Math.min(q.x + q.w - 20, me.x)), dx = Math.abs(cx - me.x), tFall = Math.sqrt(Math.max(0, 2 * (q.y - apex) / G)) + (me.vy < 0 ? -me.vy / G : 0);
        if (dx > tFall * SPD + 40) continue;
        let v = -q.y - dx * 0.4 + (q.k === 'spring' ? 80 : 0) - (q.k === 'crumble' ? 30 : 0);
        if (q.k !== 'goal' && q.k !== 'floor' && !S.P.some((r) => r !== q && !r.gone && q.y - r.y >= 50 && q.y - r.y <= 235 && gap(q, r) < 330)) v -= 500;
        if (v > bv) { bv = v; best = q; }
      }
      if (best) M.tgt = best;
    } else {
      let best = null, bv = -1e9;
      for (const q of S.P) {
        if (q.gone || q === me.ground) continue;
        const dy = me.y + PR - q.y; if (dy < 50 || dy > 235 || (me.ground && q.k !== 'goal' && gap(me.ground, q) > 330)) continue;
        const cx = Math.max(q.x + 20, Math.min(q.x + q.w - 20, me.x)), dx = Math.abs(cx - me.x);
        let v = dy * 1.2 - dx * 0.9;
        if (q.k !== 'goal' && !S.P.some((r) => r !== q && !r.gone && q.y - r.y >= 50 && q.y - r.y <= 235 && gap(q, r) < 330)) v -= 500; // ngõ cụt
        if (q.k === 'spring') v += 160; if (q.k === 'crumble') v -= 40; if (q.k === 'goal') v += 999;
        if (v > bv) { bv = v; best = q; }
      }
      if (best !== M.tgt && S.rnd() < [0.3, 0.14, 0.04, 0][diff]) M.pause = [0.7, 0.4, 0.2, 0][diff];
      M.tgt = best;
    }
  }
  if (M.pause > 0) { M.pause -= dt; if (me.ground) return { x: 0, y: 0, a: false, b: false }; }
  const q = M.tgt;
  if (q) {
    const cx = Math.max(q.x + 30, Math.min(q.x + q.w - 30, me.x)) + M.e * 0.3;
    const dx = cx - me.x;
    if (me.ground && me.ground.k === 'ice') { x = Math.max(-1, Math.min(1, (dx * 3.2 - me.vx * 0.6) / SPD)); if (Math.abs(x) < 0.25) x = 0; }
    else x = Math.abs(dx) > 16 ? Math.sign(dx) : 0;
    const dy = me.y + PR - q.y;
    // nhảy khi đủ gần theo phương ngang (thời gian bay lên ~ JV/G)
    const reach = 220 + (dy < 160 ? 140 : 40);
    if (me.ground && Math.abs(dx) < reach + M.e) a = true;
    if (!me.ground && me.vy < 0) M.hold = 0.3;
  } else if (me.ground) { // chưa có bục trong tầm: đứng dưới bục gần nhất phía trên mà chờ (đừng tự nhảy xuống)
    let best = null, bd = 1e9; for (const q of S.P) { if (q.gone || q.y >= me.y) continue; const d = Math.abs(q.x + q.w / 2 - me.x) + (me.y - q.y) * 0.5; if (d < bd) { bd = d; best = q; } }
    if (best && gap(me.ground, best) < 330 && me.y + PR - best.y <= 235) { const cx = Math.max(best.x + 20, Math.min(best.x + best.w - 20, me.x)); x = Math.abs(cx - me.x) > 10 ? Math.sign(cx - me.x) : 0; }
    else x = me.x < TW / 2 ? 1 : -1; // ngõ cụt: nhảy xuống về phía giữa tháp
  }
  // vật phẩm gần
  for (const it of S.items) if (Math.abs(it.y - me.y) < 90 && Math.abs(it.x - me.x) < 260) x = Math.sign(it.x - me.x) || x;
  // đấm
  if (Math.abs(op.x - me.x) < 100 && Math.abs(op.y - me.y) < 60 && me.pcd <= 0 && S.rnd() < PUN[diff] * dt * 8) b = true;
  M.hold = Math.max(0, M.hold - dt);
  let A = a || M.hold > 0;
  if (me.ground && M.prevA) A = false; // nhả nút một nhịp để lần nhảy sau được tính là nhấn mới
  M.prevA = A;
  return { x, y: 0, a: A, b };
}
