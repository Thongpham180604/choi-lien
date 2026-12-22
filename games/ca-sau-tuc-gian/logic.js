// Cá Sấu Tức Giận – luật chơi thuần (không DOM): màn chơi, máy trạng thái hàm cá sấu, hình học miệng, tính điểm.
// Dùng chung cho main.js và tests/ca-sau-tuc-gian.test.js.

export function rng32(seed) {
  let a = seed >>> 0 || 1;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const between = (r, rng) => lerp(r[0], r[1], rng());

// ---------- Đồ ăn & vật nguy hiểm ----------
export const FOODS = ['steak', 'drum', 'fish', 'sausage'];
export const ITEMS = {
  steak: { food: true, pts: 10, vi: 'Bít tết', en: 'Steak' },
  drum: { food: true, pts: 10, vi: 'Đùi gà', en: 'Drumstick' },
  fish: { food: true, pts: 10, vi: 'Cá', en: 'Fish' },
  sausage: { food: true, pts: 10, vi: 'Xúc xích', en: 'Sausage' },
  gold: { food: true, pts: 50, gold: true, vi: 'Thịt vàng', en: 'Golden meat' },
  pepper: { food: false, pts: 0, vi: 'Ớt hiểm', en: 'Hot pepper' },
  bomb: { food: false, pts: 0, vi: 'Bom', en: 'Bomb' }
};
export const BOMB_FUSE = 3.4;

// ---------- Loại cá sấu ----------
// a: cá sấu lớn · b: cá sấu con (miệng nhỏ, nhịp nhanh, điểm x2) · k: vua cá sấu (to, hay giả vờ, điểm x3)
export const KINDS = {
  a: { size: 1, win: 1, warn: 1, rest: 1, mult: 1, coins: 1 },
  b: { size: 0.66, win: 0.72, warn: 0.85, rest: 0.75, mult: 2, coins: 2 },
  k: { size: 1.22, win: 0.9, warn: 0.85, rest: 1.05, mult: 3, coins: 3 }
};

// ---------- Chiến dịch 24 màn, 4 vùng ----------
export const ZONES = [
  { id: 'swamp', vi: 'Đầm lầy', en: 'The Swamp' },
  { id: 'river', vi: 'Sông hoàng hôn', en: 'Sunset River' },
  { id: 'zoo', vi: 'Hồ vườn thú', en: 'Zoo Pool' },
  { id: 'night', vi: 'Đầm đêm', en: 'Night Bayou' }
];
const CROCS = [
  'a', 'a', 'a', 'a', 'a', 'ab', 'aa', 'Pa', 'aa', 'Ha', 'Pb', 'k',
  'aba', 'Pab', 'bHb', 'PHa', 'abP', 'HPH', 'HH', 'HbH', 'PHP', 'bHb', 'HPH', 'HkH'
];
const TARGET = [5, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 12, 15, 16, 17, 17, 18, 18, 16, 18, 19, 20, 21, 22];
export const INTRO = {
  1: ['basic', 'Kéo bàn tay đưa miếng thịt vào miệng cá sấu khi nó đang há, rồi rút tay ra thật nhanh!', 'Drag the hand to put the meat in the open mouth, then pull your hand out fast!'],
  3: ['gold', 'Thịt vàng lấp lánh: +50 điểm và nhiều xu!', 'Shiny golden meat: +50 points and lots of coins!'],
  4: ['fake', 'Coi chừng giả vờ! Hàm giật nhưng mắt vẫn mở to là chưa cắn thật. Mắt nheo lại + gầm gừ = sắp đớp!', 'Fake-outs! A jaw twitch with wide eyes is a bluff. Narrowed eyes + growl = real snap!'],
  5: ['pepper', 'Ớt hiểm: đừng cho ăn! Kéo vào thùng để vứt.', 'Hot peppers: do not feed! Drag them into the bin.'],
  6: ['baby', 'Cá sấu con: miệng nhỏ, đớp nhanh, điểm gấp đôi.', 'Baby crocs: tiny mouths, quick snaps, double points.'],
  7: ['two', 'Hai con cùng đói! Phục vụ con nào đang há.', 'Two hungry crocs! Serve whichever is open.'],
  8: ['picky', 'Cá sấu kén ăn chỉ ăn món trong bong bóng. Sai món là nó nhổ ra và nổi giận!', 'Picky crocs only eat the food in their bubble. Wrong food gets spat out!'],
  9: ['bomb', 'Bom! Vứt vào thùng trước khi ngòi cháy hết.', 'Bombs! Bin them before the fuse runs out.'],
  10: ['hidden', 'Cá sấu ranh mãnh ẩn đồng hồ – hãy nhìn mắt nó.', 'Sneaky crocs hide their timer – watch their eyes.'],
  12: ['king', 'Vua cá sấu! To, khôn và rất hay giả vờ. Điểm x3.', 'The Croc King! Big, cunning, loves to bluff. x3 points.'],
  19: ['night', 'Đầm đêm: ít ánh sáng, cá sấu nào cũng ranh mãnh.', 'Night bayou: low light, every croc is sneaky.']
};
export const LEVELS = CROCS.length;

export function levelCfg(n) {
  const i = clamp(n, 1, LEVELS) - 1, d = i / (LEVELS - 1);
  const spec = CROCS[i];
  const crocs = spec.split('').map((ch) => ({ kind: ch === 'b' ? 'b' : ch === 'k' ? 'k' : 'a', picky: ch === 'P', hidden: ch === 'H' || (i >= 18 && ch !== 'b') }));
  const nC = crocs.length;
  const target = TARGET[i];
  const per = nC === 1 ? 3.7 : nC === 2 ? 2.4 : 1.9;
  const slack = 1.55 - d * 0.2 + (crocs.some((c) => c.picky) ? 0.12 : 0);
  return {
    n: i + 1, zone: Math.floor(i / 6), crocs, target,
    time: Math.round(target * per * slack / 5) * 5,
    win: [2.9 - 1.5 * d, 3.5 - 1.7 * d],
    warn: 0.95 - 0.5 * d,
    rest: [0.9 - 0.35 * d, 1.6 - 0.5 * d],
    gulp: 1.0 - 0.5 * d,
    fake: i >= 3 ? 0.22 + 0.33 * d : 0,
    gold: i >= 2 ? 0.1 : 0,
    pepper: i >= 4 ? 0.08 + 0.06 * d : 0,
    bomb: i >= 8 ? 0.07 + 0.06 * d : 0,
    strikes: 3
  };
}

// w21: độ khó (Dễ / Thường / Khó / Ác mộng) – áp lên cấu hình màn hoặc vô tận (không dùng cho 2 người)
export const DIFF = [
  { vi: 'Dễ', en: 'Easy', win: 1.3, warn: 1.35, fake: -0.12, life: 1, time: 1.25, drain: 0.75 },
  { vi: 'Thường', en: 'Normal', win: 1, warn: 1, fake: 0, life: 0, time: 1, drain: 1 },
  { vi: 'Khó', en: 'Hard', win: 0.8, warn: 0.75, fake: 0.08, life: 0, time: 0.88, drain: 1.25 },
  { vi: 'Ác mộng', en: 'Nightmare', win: 0.65, warn: 0.58, fake: 0.16, life: -1, time: 0.78, drain: 1.5 }
];
export function applyDiff(cfg, di) {
  const D = DIFF[clamp(di | 0, 0, 3)]; if (!cfg || D === DIFF[1]) return cfg;
  const o = Object.assign({}, cfg);
  if (o.win) o.win = o.win.map((v) => Math.max(0.6, v * D.win));
  if (o.warn != null) o.warn = Math.max(0.18, o.warn * D.warn);
  if (o.gulp != null) o.gulp = Math.max(0.3, o.gulp * D.warn);
  if (o.rest) o.rest = o.rest.map((v) => Math.max(0.2, v * D.win));
  if (o.fake != null) o.fake = clamp(o.fake + (o.fake > 0 || D.fake > 0 ? D.fake : 0), 0, 0.75);
  if (o.time) o.time = Math.round(o.time * D.time / 5) * 5;
  if (o.drain != null) o.drain *= D.drain;
  o.strikes = Math.max(1, (o.strikes || 3) + D.life); o.di = di;
  return o;
}
// Vô tận: độ khó tăng theo số lần cho ăn; kiên nhẫn của bầy cá sấu cạn dần, cho ăn để nạp lại.
export function endlessCfg(feeds) {
  const d = clamp(feeds / 90, 0, 1.25);
  const spec = feeds < 10 ? 'a' : feeds < 25 ? 'ab' : feeds < 45 ? 'Pab' : feeds < 70 ? 'HPb' : 'HkH';
  const crocs = spec.split('').map((ch) => ({ kind: ch === 'b' ? 'b' : ch === 'k' ? 'k' : 'a', picky: ch === 'P', hidden: ch === 'H' }));
  return {
    crocs, zone: Math.min(3, Math.floor(feeds / 25)),
    win: [2.6 - 1.3 * d, 3.2 - 1.5 * d], warn: 0.85 - 0.42 * d, rest: [0.8 - 0.3 * d, 1.4 - 0.4 * d], gulp: 0.95 - 0.45 * d,
    fake: feeds >= 6 ? 0.2 + 0.35 * d : 0, gold: 0.1, pepper: feeds >= 8 ? 0.1 + 0.05 * d : 0, bomb: feeds >= 18 ? 0.08 + 0.05 * d : 0,
    drain: 3.6 + 5 * d, strikes: 3
  };
}
export const PATIENCE = 100;
export const feedPatience = (feeds) => 24 - 13 * clamp(feeds / 90, 0, 1);

// Đối đầu 2 người: đua cho ăn 15 miếng; ai bị cắn hoặc 3 lỗi là thua.
export const DUEL_TARGET = 15;
export function duelCfg(feeds) {
  const d = clamp(feeds / DUEL_TARGET, 0, 1);
  return {
    crocs: [{ kind: 'a', picky: false, hidden: false }], zone: 1,
    win: [2.4 - 1.0 * d, 3.0 - 1.1 * d], warn: 0.8 - 0.3 * d, rest: [0.8, 1.3], gulp: 0.9 - 0.35 * d,
    fake: 0.25 + 0.25 * d, gold: 0.08, pepper: feeds >= 3 ? 0.1 : 0, bomb: feeds >= 6 ? 0.08 : 0, strikes: 3
  };
}

// Món kế tiếp đưa vào tay. Kén ăn: tăng khả năng ra đúng món được đòi.
export function rollItem(cfg, rng, wants) {
  const r = rng();
  if (r < cfg.bomb) return 'bomb';
  if (r < cfg.bomb + cfg.pepper) return 'pepper';
  if (r < cfg.bomb + cfg.pepper + cfg.gold) return 'gold';
  if (wants && wants.length && rng() < 0.55) return wants[Math.floor(rng() * wants.length)];
  return FOODS[Math.floor(rng() * FOODS.length)];
}

// ---------- Cá sấu ----------
export function newCroc(spec, rng, delay) {
  return {
    kind: spec.kind, picky: !!spec.picky, hidden: !!spec.hidden,
    want: spec.picky ? FOODS[Math.floor(rng() * 3)] : null,
    phase: 'rest', t: 0, dur: delay != null ? delay : 0.6 + rng() * 0.8, o: 0,
    win: 2, warn: 0.8, flinchAt: -1, flinched: false, fl: 0,
    fed: null, fedFrac: 0, fedWarn: false, gulpLeft: 0, handIn: false, outT: 0,
    feeds: 0, soot: 0, fire: 0, mood: 0, rise: 1
  };
}
// thời gian còn lại trước khi đớp (để vẽ đồng hồ): 0..1, -1 nếu không há
export function timeLeft(c) {
  if (c.phase === 'opening') return 1;
  if (c.phase === 'open') return 1 - (c.t / (c.dur + c.warn)) ;
  if (c.phase === 'warn') return Math.max(0, (c.warn - c.t) / (c.win + c.warn));
  return -1;
}
// Bước máy trạng thái. cfg: tham số màn. Trả về mảng sự kiện.
export function stepCroc(c, dt, cfg, rng) {
  const K = KINDS[c.kind], ev = [];
  c.t += dt;
  if (c.soot > 0) c.soot = Math.max(0, c.soot - dt);
  if (c.fire > 0) c.fire = Math.max(0, c.fire - dt);
  if (c.handIn) c.outT = 0; else c.outT += dt;
  const fedReady = () => c.fed && ((c.outT >= 0.06 && !c.handIn) || (c.gulpLeft -= dt) <= 0);
  switch (c.phase) {
    case 'rest':
      c.o = Math.max(0, c.o - dt * 4);
      if (c.t >= c.dur) {
        c.phase = 'opening'; c.t = 0; c.dur = c.kind === 'b' ? 0.22 : 0.32;
        c.win = between(cfg.win, rng) * K.win; c.warn = cfg.warn * K.warn;
        c.flinched = false; c.fl = 0;
        const fk = cfg.fake * (c.kind === 'k' ? 1.6 : 1);
        c.flinchAt = rng() < fk ? c.win * (0.25 + rng() * 0.45) : -1;
        c.fed = null; c.fedWarn = false;
        ev.push('open');
      }
      break;
    case 'opening': {
      const k = clamp(c.t / c.dur, 0, 1);
      c.o = 1 + 0.12 * Math.sin(k * Math.PI) - Math.pow(1 - k, 3);
      if (c.t >= c.dur) { c.phase = 'open'; c.t = 0; c.dur = c.win; c.o = 1; }
      break;
    }
    case 'open':
      if (c.fl > 0) {
        c.fl = Math.max(0, c.fl - dt);
        c.o = 1 - 0.5 * Math.sin(Math.PI * (1 - c.fl / 0.32));
      } else c.o = 1;
      if (c.flinchAt >= 0 && !c.flinched && !c.fed && c.t >= c.flinchAt) { c.flinched = true; c.fl = 0.32; ev.push('flinch'); }
      if (fedReady()) { snap(c, ev); break; }
      if (c.t >= c.dur) { c.phase = 'warn'; c.t = 0; c.fl = 0; c.o = 1; ev.push('warn'); }
      break;
    case 'warn':
      c.o = 0.97 + 0.03 * Math.sin(c.t * 60);
      if (fedReady()) { snap(c, ev); break; }
      if (c.t >= c.warn) snap(c, ev);
      break;
    case 'snap': {
      const k = clamp(c.t / c.dur, 0, 1);
      c.o = c.o0 * (1 - k * k);
      if (c.t >= c.dur) {
        c.o = 0; c.t = 0;
        if (c.fed) { c.phase = 'chew'; c.dur = c.fed === 'bomb' ? 1.3 : c.fed === 'pepper' ? 1.5 : 1.0; ev.push('chomp'); }
        else { c.phase = 'miss'; c.dur = 0.85; ev.push('miss'); }
      }
      break;
    }
    case 'chew':
      c.o = c.fed === 'pepper' && c.t > 0.35 && c.t < 1.3 ? 0.55 : 0.13 * Math.abs(Math.sin(c.t * 13));
      if (c.fed === 'pepper' && c.t > 0.35 && c.fire <= 0 && c.t < 0.4) { c.fire = 1.0; ev.push('fire'); }
      if (c.fed === 'bomb' && c.t >= 0.55 && !c.boomed) { c.boomed = true; c.soot = 5; ev.push('boom'); }
      if (c.t >= c.dur) {
        ev.push(c.fed === 'bomb' || c.fed === 'pepper' ? 'cough' : 'gulp');
        c.feeds++; c.fed = null; c.boomed = false;
        toRest(c, cfg, rng);
        if (c.picky) c.want = FOODS[Math.floor(rng() * 3)];
      }
      break;
    case 'miss':
      c.o = 0;
      if (c.t >= c.dur) toRest(c, cfg, rng);
      break;
    case 'spit':
      c.o = 0.55 + 0.2 * Math.sin(c.t * 40);
      if (c.t >= c.dur) { c.phase = 'warn'; c.t = c.warn - 0.12; c.o = 1; ev.push('warn'); }
      break;
  }
  return ev;
}
function snap(c, ev) { c.phase = 'snap'; c.t = 0; c.dur = c.kind === 'k' ? 0.1 : 0.075; c.o0 = Math.max(0.3, c.o); ev.push('snap'); }
function toRest(c, cfg, rng) { const K = KINDS[c.kind]; c.phase = 'rest'; c.t = 0; c.dur = between(cfg.rest, rng) * K.rest; }

// Đặt đồ ăn vào miệng: trả về 'fed' | 'spit' | null. frac: đã há được bao lâu (0..1) → thưởng gan dạ.
export function place(c, item, cfg) {
  if (c.fed || (c.phase !== 'open' && c.phase !== 'warn') || c.o < 0.55) return null;
  if (c.picky && ITEMS[item].food && !ITEMS[item].gold && item !== c.want) {
    c.phase = 'spit'; c.t = 0; c.dur = 0.3; c.mood = 1;
    return 'spit';
  }
  c.fed = item;
  c.fedWarn = c.phase === 'warn';
  c.fedFrac = c.phase === 'warn' ? 1 : clamp(c.t / c.dur, 0, 1);
  c.gulpLeft = c.phase === 'warn' ? Math.min(c.warn - c.t + 0.02, cfg.gulp) : Math.min(cfg.gulp, c.dur - c.t + c.warn);
  return 'fed';
}

// ---------- Hình học miệng (nhìn chính diện) ----------
// Toạ độ theo pixel màn hình: tâm bản lề (x, y), tỉ lệ s (đã gồm cỡ loài), độ há o.
export const HEAD_W = 250, UP = 108, DN = 46, DROOP = 9;
export function rimUp(c, u, o) { const w = Math.pow(Math.max(0, 1 - u * u), 0.72); return c.y + c.s * (DROOP * (1 - u * u) - o * UP * w); }
export function rimDn(c, u, o) { const w = Math.pow(Math.max(0, 1 - u * u), 0.72); return c.y + c.s * (DROOP * (1 - u * u) + o * DN * w); }
// điểm (px, py) có nằm giữa hai hàm không (margin: nới thêm, px màn hình)
export function inMouth(c, px, py, o, margin) {
  const oo = o == null ? c.o : o, m = margin || 0, hw = HEAD_W * c.s / 2;
  if (oo < 0.04) return false;
  const u = (px - c.x) / hw;
  if (u <= -1 || u >= 1) return false;
  return py > rimUp(c, u, oo) - m && py < rimDn(c, u, oo) + m * 0.4;
}
// vùng sâu để đặt đồ ăn: giữa miệng, đủ há
export function inFeedZone(c, px, py) {
  if (c.o < 0.55) return false;
  const hw = HEAD_W * c.s / 2, u = (px - c.x) / hw;
  if (Math.abs(u) > 0.42) return false;
  return py > rimUp(c, u, c.o) + 8 * c.s && py < c.y + c.s * 18;
}

// ---------- Điểm ----------
export function feedPoints(c, item, combo) {
  const K = KINDS[c.kind], it = ITEMS[item];
  const base = it.pts * K.mult;
  const daring = c.fedWarn ? 30 : Math.round(18 * c.fedFrac * c.fedFrac);
  const mult = 1 + 0.1 * Math.min(combo, 20);
  return { pts: Math.round((base + daring) * mult), daring, close: c.fedWarn, coins: (it.gold ? 10 : 1) * K.coins };
}
// Sao màn: 1 qua màn · 2 không lỗi · 3 không lỗi + đủ số lần gan dạ
export function starsFor(cleared, strikes, daringN, target) {
  if (!cleared) return 0;
  let s = 1;
  if (strikes === 0) s++;
  if (strikes === 0 && daringN >= Math.ceil(target / 3)) s++;
  return s;
}
export const DARING_FRAC = 0.6;

// ---------- Cửa hàng ----------
export const GLOVES = [
  { id: 'bare', cost: 0, armor: 0, coin: 1, vi: 'Tay trần', en: 'Bare hand' },
  { id: 'garden', cost: 150, armor: 0, coin: 1.25, vi: 'Găng làm vườn', en: 'Garden glove', perk: ['+25% xu', '+25% coins'] },
  { id: 'mitt', cost: 400, armor: 1, coin: 1, vi: 'Găng nhà bếp', en: 'Oven mitt', perk: ['Đỡ 1 lần cắn', 'Blocks 1 bite'] },
  { id: 'robot', cost: 750, armor: 1, coin: 1.25, vi: 'Tay máy', en: 'Robo hand', perk: ['Đỡ 1 cắn, +25% xu', 'Blocks 1 bite, +25% coins'] },
  { id: 'knight', cost: 1300, armor: 2, coin: 1, vi: 'Găng hiệp sĩ', en: 'Knight gauntlet', perk: ['Đỡ 2 lần cắn', 'Blocks 2 bites'] },
  { id: 'gold', cost: 2200, armor: 1, coin: 2, vi: 'Găng vàng', en: 'Golden glove', perk: ['Đỡ 1 cắn, x2 xu', 'Blocks 1 bite, x2 coins'] }
];
export const SKINS = [
  { id: 'green', cost: 0, vi: 'Xanh đầm lầy', en: 'Swamp green', c: ['#5aa04a', '#3c7a33', '#d9e7a2', '#2f5f2a', '#f2d24a'] },
  { id: 'olive', cost: 200, vi: 'Rêu già', en: 'Old moss', c: ['#8a9a45', '#66742f', '#e8e0a8', '#4b5522', '#ffb347'] },
  { id: 'blue', cost: 450, vi: 'Lam nửa đêm', en: 'Midnight blue', c: ['#3f7fae', '#2b5d85', '#bfe0ef', '#1f4566', '#9fffe0'] },
  { id: 'pink', cost: 700, vi: 'Kẹo hồng', en: 'Candy pink', c: ['#ec7fb0', '#c75b90', '#ffe0ef', '#9c4373', '#7af0ff'] },
  { id: 'albino', cost: 1000, vi: 'Bạch tạng', en: 'Albino', c: ['#efe7da', '#cfc2ae', '#fffaf0', '#b2a58f', '#ff5a6a'] },
  { id: 'lava', cost: 1600, vi: 'Dung nham', en: 'Lava', c: ['#3a2f33', '#231c20', '#ff9a3d', '#ff6a1a', '#ffe14d'] },
  { id: 'gold', cost: 2600, vi: 'Hoàng kim', en: 'Royal gold', c: ['#e8b93a', '#b98a1f', '#fff1b8', '#8f6512', '#5af0a0'] }
];
