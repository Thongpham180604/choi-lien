// Đấu Bài Phiêu Lưu – xây bộ bài theo kiểu rogue: mỗi lượt có 3 năng lượng để đánh lá tấn công, phòng thủ, kỹ năng; đọc ý định của quái; chọn đường trên bản đồ (đánh, tinh anh, nghỉ, cửa hàng, sự kiện), nhặt cổ vật, hạ 3 trùm. Thắng mở độ khó cao hơn và thêm lá bài mới.
import { idle, Hub, T, text, panel, bong, irand, pick, shuffle, baked, vignette, glow, shadow } from './idle.js';
const BG = baked(360, 600, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#221a3d'); g.addColorStop(0.55, '#33275a'); g.addColorStop(1, '#3f2d5e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 70; i++) { c.globalAlpha = 0.15 + rnd() * 0.5; c.fillStyle = rnd() < 0.3 ? '#f2c14e' : '#d6cff0'; c.beginPath(); c.arc(rnd() * W, rnd() * H * 0.7, 0.5 + rnd() * 1.2, 0, 7); c.fill(); } c.globalAlpha = 1;
  for (let i = 0; i < 4; i++) { const x = rnd() * W, y = rnd() * H, r = 80 + rnd() * 90, gg = c.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, i % 2 ? 'rgba(161,123,232,.14)' : 'rgba(232,83,111,.10)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gg; c.fillRect(0, 0, W, H); } vignette(c, W, H, 0.45, '10,6,26'); });
const STAGE = baked(360, 140, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(120,96,190,0)'); g.addColorStop(0.5, 'rgba(120,96,190,.22)'); g.addColorStop(1, 'rgba(40,28,80,.0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(214,207,240,.18)'; c.lineWidth = 1; for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(W / 2 + i * 14, 40); c.lineTo(W / 2 + i * 60, H); c.stroke(); } for (let k = 0; k < 5; k++) { const y = 40 + k * k * 5; c.globalAlpha = 0.6 - k * 0.1; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.globalAlpha = 1; });
const W = 360, H = 600;
const v = (u, a, b) => (u ? b : a);
// thẻ: [vi, en, chi phí, loại a/s/p, độ hiếm 0-2, mô tả(u) -> [vi,en], hiệu ứng(g, u, tg), exhaust, mở khóa sau n trận thắng]
const C = {
  hit: ['Đánh', 'Strike', 1, 'a', 0, (u) => [`Gây ${v(u, 6, 9)} sát thương`, `Deal ${v(u, 6, 9)} damage`], (g, u, t) => atk(g, t, v(u, 6, 9))],
  guard: ['Đỡ', 'Defend', 1, 's', 0, (u) => [`Nhận ${v(u, 5, 8)} khiên`, `Gain ${v(u, 5, 8)} block`], (g, u) => blk(g, v(u, 5, 8))],
  bounce: ['Bông Nảy', 'Bounce', 1, 'a', 0, (u) => [`${v(u, 8, 11)} sát thương, Sơ hở 1`, `${v(u, 8, 11)} damage, Vulnerable 1`], (g, u, t) => { atk(g, t, v(u, 8, 11)); stat(t, 'vuln', 1); }],
  heavy: ['Chém Mạnh', 'Heavy Slash', 2, 'a', 0, (u) => [`Gây ${v(u, 14, 19)} sát thương`, `Deal ${v(u, 14, 19)} damage`], (g, u, t) => atk(g, t, v(u, 14, 19))],
  twin: ['Đòn Kép', 'Twin Strike', 1, 'a', 0, (u) => [`${v(u, 4, 6)} sát thương ×2`, `${v(u, 4, 6)} damage ×2`], (g, u, t) => { atk(g, t, v(u, 4, 6)); atk(g, t, v(u, 4, 6)); }],
  sweep: ['Quét Ngang', 'Sweep', 1, 'a', 0, (u) => [`${v(u, 8, 11)} sát thương mọi quái`, `${v(u, 8, 11)} damage to ALL`], (g, u) => g.cb.en.filter(al).forEach((e) => atk(g, e, v(u, 8, 11)))],
  cloud: ['Khiên Mây', 'Cloud Shield', 1, 's', 0, (u) => [`Nhận ${v(u, 8, 11)} khiên`, `Gain ${v(u, 8, 11)} block`], (g, u) => blk(g, v(u, 8, 11))],
  riposte: ['Phản Đòn', 'Riposte', 1, 'a', 0, (u) => [`${v(u, 5, 7)} khiên, ${v(u, 5, 7)} sát thương`, `${v(u, 5, 7)} block, ${v(u, 5, 7)} damage`], (g, u, t) => { blk(g, v(u, 5, 7)); atk(g, t, v(u, 5, 7)); }],
  breath: ['Hít Thở', 'Breathe', 1, 's', 0, (u) => [`Rút ${v(u, 2, 3)} lá`, `Draw ${v(u, 2, 3)} cards`], (g, u) => draw(g, v(u, 2, 3))],
  focus: ['Tập Trung', 'Focus', 0, 's', 1, (u) => [`+${v(u, 1, 2)} năng lượng. Loại bỏ`, `+${v(u, 1, 2)} energy. Exhaust`], (g, u) => (g.cb.e += v(u, 1, 2)), 1],
  gale: ['Gió Lốc', 'Gale', 2, 'a', 1, (u) => [`${v(u, 5, 7)} sát thương ×3`, `${v(u, 5, 7)} damage ×3`], (g, u, t) => { for (let i = 0; i < 3; i++) atk(g, t, v(u, 5, 7)); }],
  hail: ['Mưa Đá', 'Hailstorm', 2, 'a', 1, (u) => [`${v(u, 6, 8)} sát thương mọi quái ×2`, `${v(u, 6, 8)} damage to ALL ×2`], (g, u) => { for (let i = 0; i < 2; i++) g.cb.en.filter(al).forEach((e) => atk(g, e, v(u, 6, 8))); }],
  poison: ['Kim Độc', 'Poison Dart', 1, 's', 0, (u) => [`Độc ${v(u, 5, 7)}`, `Apply ${v(u, 5, 7)} Poison`], (g, u, t) => stat(t, 'poi', v(u, 5, 7))],
  cloudtox: ['Mây Độc', 'Toxic Cloud', 2, 's', 1, (u) => [`Độc ${v(u, 4, 6)} mọi quái`, `${v(u, 4, 6)} Poison to ALL`], (g, u) => g.cb.en.filter(al).forEach((e) => stat(e, 'poi', v(u, 4, 6)))],
  catalyst: ['Xúc Tác', 'Catalyst', 1, 's', 2, (u) => [`Nhân ${v(u, 2, 3)} lần độc trên mục tiêu`, `Multiply Poison ×${v(u, 2, 3)}`], (g, u, t) => (t.s.poi = (t.s.poi || 0) * v(u, 2, 3)), 1],
  slam: ['Nắm Đấm Đá', 'Body Slam', 1, 'a', 1, (u) => [`Sát thương bằng khiên${u ? ' +4' : ''}`, `Damage equal to block${u ? ' +4' : ''}`], (g, u, t) => atk(g, t, g.cb.b + v(u, 0, 4))],
  steel: ['Thép Hóa', 'Steel Skin', 2, 's', 0, (u) => [`Nhận ${v(u, 15, 20)} khiên`, `Gain ${v(u, 15, 20)} block`], (g, u) => blk(g, v(u, 15, 20))],
  rage: ['Nộ Khí', 'Rage', 1, 'p', 1, (u) => [`+${v(u, 2, 3)} sức mạnh`, `+${v(u, 2, 3)} Strength`], (g, u) => stat(g.cb.p, 'str', v(u, 2, 3))],
  thorn: ['Gai Nhọn', 'Thorns', 1, 'p', 1, (u) => [`Bị đánh: phản ${v(u, 3, 5)}`, `When hit, deal ${v(u, 3, 5)} back`], (g, u) => stat(g.cb.p, 'thorn', v(u, 3, 5))],
  armor: ['Giáp Tự Động', 'Auto Armor', 2, 'p', 1, (u) => [`Đầu lượt nhận ${v(u, 4, 6)} khiên`, `Gain ${v(u, 4, 6)} block each turn`], (g, u) => stat(g.cb.p, 'auto', v(u, 4, 6))],
  weaken: ['Làm Yếu', 'Enfeeble', 1, 's', 0, (u) => [`Yếu ${v(u, 2, 3)} (gây ít 25%)`, `Weak ${v(u, 2, 3)} (25% less dmg)`], (g, u, t) => stat(t, 'weak', v(u, 2, 3))],
  expose: ['Lộ Sơ Hở', 'Expose', 1, 's', 0, (u) => [`Sơ hở ${v(u, 2, 3)} (nhận thêm 50%)`, `Vulnerable ${v(u, 2, 3)} (+50% dmg)`], (g, u, t) => stat(t, 'vuln', v(u, 2, 3))],
  frost: ['Băng Giá', 'Frostbite', 1, 'a', 0, (u) => [`${v(u, 5, 7)} sát thương, Yếu ${v(u, 1, 2)}`, `${v(u, 5, 7)} damage, Weak ${v(u, 1, 2)}`], (g, u, t) => { atk(g, t, v(u, 5, 7)); stat(t, 'weak', v(u, 1, 2)); }],
  leech: ['Hút Sinh Lực', 'Leech', 2, 'a', 1, (u) => [`${v(u, 10, 14)} sát thương, hồi ${v(u, 3, 5)} máu`, `${v(u, 10, 14)} damage, heal ${v(u, 3, 5)}`], (g, u, t) => { atk(g, t, v(u, 10, 14)); heal(g, v(u, 3, 5)); }],
  finisher: ['Cú Chót', 'Finisher', 1, 'a', 1, (u) => [`${v(u, 7, 9)}, gấp đôi nếu Sơ hở`, `${v(u, 7, 9)}, doubled if Vulnerable`], (g, u, t) => atk(g, t, v(u, 7, 9) * ((t.s.vuln || 0) > 0 ? 2 : 1))],
  nova: ['Siêu Tân Tinh', 'Supernova', 3, 'a', 2, (u) => [`${v(u, 30, 40)} sát thương mọi quái. Loại bỏ`, `${v(u, 30, 40)} to ALL. Exhaust`], (g, u) => g.cb.en.filter(al).forEach((e) => atk(g, e, v(u, 30, 40))), 1],
  spark: ['Tia Lửa', 'Spark', 0, 'a', 0, (u) => [`Gây ${v(u, 4, 6)} sát thương`, `Deal ${v(u, 4, 6)} damage`], (g, u, t) => atk(g, t, v(u, 4, 6))],
  quick: ['Nhanh Tay', 'Quick Draw', 0, 's', 1, (u) => [`Rút 1 lá${u ? ', +1 khiên 3' : ''}`, `Draw 1${u ? ', 3 block' : ''}`], (g, u) => { draw(g, 1); if (u) blk(g, 3); }],
  wall: ['Tường Kép', 'Double Wall', 2, 's', 1, (u) => [`${v(u, 12, 16)} khiên, rút 1 lá`, `${v(u, 12, 16)} block, draw 1`], (g, u) => { blk(g, v(u, 12, 16)); draw(g, 1); }],
  sun: ['Năng Lượng Mặt Trời', 'Solar Power', 2, 'p', 2, (u) => [`+1 năng lượng mỗi lượt${u ? '' : ''}`, '+1 energy each turn'], (g) => stat(g.cb.p, 'enp', 1)],
  reckless: ['Liều Lĩnh', 'Reckless', 1, 'a', 1, (u) => [`${v(u, 18, 24)} sát thương, mất 4 máu`, `${v(u, 18, 24)} damage, lose 4 HP`], (g, u, t) => { atk(g, t, v(u, 18, 24)); g.hp = Math.max(1, g.hp - 4); }],
  mend: ['Băng Bó', 'Mend', 1, 's', 1, (u) => [`Hồi ${v(u, 7, 10)} máu. Loại bỏ`, `Heal ${v(u, 7, 10)}. Exhaust`], (g, u) => heal(g, v(u, 7, 10)), 1],
  venom: ['Nọc Lan', 'Spreading Venom', 1, 'p', 2, (u) => [`Mọi lần gây độc +${v(u, 1, 2)}`, `Poison you apply +${v(u, 1, 2)}`], (g, u) => stat(g.cb.p, 'ven', v(u, 1, 2))],
  barrier: ['Màn Chắn', 'Barrier', 2, 'p', 2, (u) => [`Khiên không mất đầu lượt${u ? ', +6 khiên' : ''}`, `Block is kept between turns${u ? ', +6' : ''}`], (g, u) => { stat(g.cb.p, 'keep', 1); if (u) blk(g, 6); }],
};
const STARTER = ['hit', 'hit', 'hit', 'hit', 'hit', 'guard', 'guard', 'guard', 'guard', 'bounce'];
const UNLOCK = ['heavy', 'twin', 'sweep', 'cloud', 'riposte', 'breath', 'poison', 'steel', 'weaken', 'expose', 'frost', 'spark', 'slam', 'focus', 'gale', 'leech', 'rage', 'thorn', 'wall', 'quick', 'hail', 'cloudtox', 'finisher', 'armor', 'reckless', 'mend', 'catalyst', 'nova', 'sun', 'venom', 'barrier'];
// quái: [emoji, vi, en, máu, chiêu]
const A = (n, k = 1) => ({ k: 'a', v: n, n: k }), B = (n) => ({ k: 'b', v: n }), S = (n) => ({ k: 's', v: n }), WK = (n) => ({ k: 'w', v: n }), VU = (n) => ({ k: 'vu', v: n }), PO = (n) => ({ k: 'p', v: n }), AB = (a, b) => ({ k: 'ab', v: a, b }), HE = (n) => ({ k: 'h', v: n });
const MON = [
  [['🐌', 'Ốc Sên', 'Snail', 13, [A(5), B(6), A(6)]], ['🐸', 'Ếch Cáu', 'Grumpy Frog', 18, [A(7), WK(1), A(8)]], ['🦀', 'Cua Đá', 'Rock Crab', 20, [B(8), A(9), AB(5, 5)]], ['🐗', 'Heo Rừng', 'Boar', 24, [A(10), S(2), A(6, 2)]], ['🐀', 'Chuột Cống', 'Rat', 9, [A(4), A(3, 2)]]],
  [['🦂', 'Bọ Cạp', 'Scorpion', 34, [PO(3), A(9), A(5, 2)]], ['🦅', 'Đại Bàng', 'Eagle', 30, [A(4, 3), B(10), A(12)]], ['🐍', 'Rắn Lục', 'Viper', 32, [WK(2), A(11), PO(4)]], ['👺', 'Yêu Tinh', 'Goblin', 40, [S(3), A(10), AB(8, 8)]], ['🦇', 'Dơi Hang', 'Cave Bat', 18, [A(3, 3), HE(6)]]],
  [['👻', 'Bóng Ma', 'Phantom', 48, [VU(2), A(14), A(6, 3)]], ['🗿', 'Người Đá', 'Golem', 62, [B(16), A(18), S(3)]], ['💀', 'Hiệp Sĩ Xương', 'Bone Knight', 54, [A(12), AB(10, 10), A(5, 4)]], ['🧛', 'Ma Cà Rồng', 'Vampire', 50, [A(13), HE(10), WK(2)]], ['🕷️', 'Nhện Độc', 'Venom Spider', 34, [PO(5), A(8, 2)]]]];
const ELITE = [['🦍', 'Khỉ Đột', 'Great Ape', 60, [A(14), S(3), A(8, 2)]], ['🦏', 'Tê Giác Sắt', 'Iron Rhino', 105, [B(14), A(22), VU(2), A(11, 2)]], ['🐉', 'Rồng Bóng', 'Shadow Drake', 160, [A(16), PO(6), A(7, 4), S(4)]]];
const BOSS = [['🐲', 'Rồng Con', 'Young Dragon', 95, [A(12), B(14), A(6, 3), S(3), A(20)]], ['🐙', 'Bạch Tuộc Chúa', 'Kraken', 190, [A(7, 4), WK(2), AB(15, 15), PO(6), A(26)]], ['😈', 'Vua Bóng Tối', 'Shadow King', 300, [VU(2), A(10, 4), B(25), S(4), A(32), HE(20)]]];
// cổ vật: [emoji, vi, en, mô tả vi, en]
const REL = { heart: ['❤️', 'Tim Bông', 'Bông Heart', '+10 máu tối đa', '+10 max HP'], shell: ['🐚', 'Vỏ Sò', 'Seashell', 'Đầu trận +8 khiên', 'Start combat with 8 block'], bell: ['🔔', 'Chuông Sáng', 'Morning Bell', 'Lượt đầu +1 năng lượng', '+1 energy on turn 1'],
  herb: ['🌿', 'Lá Thuốc', 'Healing Herb', 'Hết trận hồi 6 máu', 'Heal 6 after combat'], bomb: ['💣', 'Pháo Hoa', 'Firecracker', 'Đầu trận gây 5 cho mọi quái', 'Deal 5 to ALL at combat start'], glove: ['🥊', 'Găng Đấm', 'Boxing Glove', 'Đầu trận +1 sức mạnh', 'Start combat with 1 Strength'],
  book: ['📘', 'Sách Cũ', 'Old Tome', 'Lượt đầu rút thêm 2 lá', 'Draw 2 extra on turn 1'], coin: ['🪙', 'Đồng Xu May', 'Lucky Coin', 'Vàng nhận +30%', '+30% gold'], fang: ['🦷', 'Răng Độc', 'Venom Fang', 'Gây độc +1', 'Poison +1'],
  mirror: ['🪞', 'Gương', 'Mirror', 'Phản 2 khi bị đánh', 'Thorns 2'], lamp: ['🏮', 'Đèn Lồng', 'Lantern', 'Mỗi lượt 1/3 cơ hội +1 năng lượng', '1/3 chance +1 energy each turn'], star: ['🌟', 'Sao Băng', 'Shooting Star', 'Phần thưởng hay ra lá nâng cấp', 'Card rewards are often upgraded'] };
const ASC = (a) => 1 + a * 0.06;
const al = (e) => e.hp > 0;
let G = null; // tham chiếu nhanh trong hiệu ứng
function stat(o, k, n) { if (k === 'poi' && o !== G.cb.p) n += (G.cb.p.s.ven || 0) + (G.rel.includes('fang') ? 1 : 0); o.s[k] = (o.s[k] || 0) + n; }
function blk(g, n) { g.cb.b += n; }
function heal(g, n) { g.hp = Math.min(g.mhp, g.hp + n); }
function draw(g, n) { const c = g.cb; for (let i = 0; i < n; i++) { if (!c.draw.length) { if (!c.disc.length) return; c.draw = shuffle(c.disc); c.disc = []; } if (c.hand.length >= 10) { c.disc.push(c.draw.pop()); continue; } c.hand.push(c.draw.pop()); } }
function atk(g, t, base) { if (!t || t.hp <= 0) { t = g.cb.en.find(al); if (!t) return; } const p = g.cb.p; let d = (base + (p.s.str || 0)) * ((p.s.weak || 0) > 0 ? 0.75 : 1) * ((t.s.vuln || 0) > 0 ? 1.5 : 1); d = Math.max(0, Math.floor(d)); const ab = Math.min(t.b, d); t.b -= ab; t.hp -= d - ab; t.fl = 0.2; t.lastD = d - ab;
  g._fx.push([t, '-' + (d - ab), '#fff']); if (t.hp <= 0) { t.hp = 0; g._fx.push([t, '💥', '#fff']); } }
function newMap(g) { const fl = []; for (let i = 0; i < 9; i++) { const n = i === 0 ? 1 : irand(2, 3), opts = []; for (let k = 0; k < n; k++) { let o = i === 0 ? 'f' : pick(['f', 'f', 'f', 'e', 'r', 's', 'q', i >= 3 ? 'E' : 'f', i >= 5 ? 'E' : 'q']); if (i === 8) o = 'r'; if (!opts.includes(o)) opts.push(o); } fl.push(opts); } fl.push(['B']); g.map = fl; g.fl = 0; }
function newRun(st) { const g = { hp: 80, mhp: 80, gold: 99, deck: STARTER.map((id) => ({ id, u: 0 })), rel: [], act: 0, asc: st.asc, scr: null, _fx: [] }; newMap(g); g.scr = 'map'; st.g = g; st.runs++; }
function pool(st) { return ['heavy', 'twin', 'sweep', 'cloud', 'riposte', 'breath', 'poison', 'steel', 'weaken', 'expose', 'frost', 'spark'].concat(UNLOCK.slice(12, 12 + st.unl)); }
function makeEnemy(def, g, mul) { const m = ASC(g.asc) * mul * [1, 0.9, 0.85][g.act], dm = ASC(g.asc) * Math.sqrt(mul) * [0.9, 0.8, 0.75][g.act]; return { e: def[0], n: [def[1], def[2]], hp: Math.round(def[3] * m), mhp: Math.round(def[3] * m), pat: def[4], i: irand(0, def[4].length - 1), b: 0, s: {}, m: dm }; }
function startCombat(st, kind) { const g = st.g, a = g.act; let en = [];
  if (kind === 'B') en = [makeEnemy(BOSS[a], g, 1)]; else if (kind === 'E') en = [makeEnemy(ELITE[a], g, 1)];
  else { const pool = MON[a], early = g.fl < 3; if (!early && Math.random() < 0.45) en = [makeEnemy(pick(pool), g, 0.75), makeEnemy(pick(pool), g, 0.75)]; else en = [makeEnemy(pick(pool), g, early ? 0.85 : 1.05)]; if (Math.random() < 0.15 && g.fl > 4) en.push(makeEnemy(pool[4], g, 0.8)); }
  const p = { s: {} }; if (g.rel.includes('glove')) p.s.str = 1; if (g.rel.includes('mirror')) p.s.thorn = 2;
  g.cb = { en, kind, p, b: g.rel.includes('shell') ? 8 : 0, e: 0, hand: [], draw: shuffle(g.deck.map((c) => ({ ...c }))), disc: [], exh: [], turn: 0, tg: 0 };
  if (g.rel.includes('bomb')) en.forEach((e) => { e.hp -= 5; }); en.forEach(intent); g.scr = 'fight'; startTurn(g); }
function intent(e) { e.it = e.pat[e.i % e.pat.length]; e.i++; }
function startTurn(g) { const c = g.cb, p = c.p; c.turn++; if (!p.s.keep) c.b = c.turn === 1 ? c.b : 0; if (p.s.auto) c.b += p.s.auto;
  c.e = 3 + (p.s.enp || 0) + (c.turn === 1 && g.rel.includes('bell') ? 1 : 0) + (g.rel.includes('lamp') && Math.random() < 1 / 3 ? 1 : 0);
  if (p.s.poi) { g.hp -= p.s.poi; p.s.poi--; if (g.hp <= 0) return lose(g); }
  draw(g, 5 + (c.turn === 1 && g.rel.includes('book') ? 2 : 0)); }
function playCard(st, idx, api) { const g = st.g, c = g.cb, card = c && c.hand[idx], d = card && C[card.id]; if (!d) return; if (d[2] > c.e) { api.toast(T('Không đủ năng lượng', 'Not enough energy')); return Hub.sound.play('error'); }
  c.e -= d[2]; c.hand.splice(idx, 1); G = g; const tg = c.en[c.tg] && c.en[c.tg].hp > 0 ? c.en[c.tg] : c.en.find(al); d[6](g, card.u, tg);
  if (d[7] || d[3] === 'p') c.exh.push(card); else c.disc.push(card); Hub.sound.play(d[3] === 'a' ? 'hit' : d[3] === 'p' ? 'unlock' : 'pop'); st.plays++;
  if (!c.en.some(al)) win(st, api); }
function endTurn(st, api) { const g = st.g, c = g.cb; if (g.scr !== 'fight') return; c.disc.push(...c.hand); c.hand = []; const p = c.p; G = g;
  for (const e of c.en) { if (e.hp <= 0) continue; e.b = 0; if (e.s.poi) { e.hp -= e.s.poi; g._fx.push([e, '☠️' + e.s.poi, '#7fe07a']); e.s.poi--; if (e.hp <= 0) { e.hp = 0; continue; } }
    const it = e.it, str = e.s.str || 0, dm = (n) => Math.max(0, Math.floor((n * e.m + str) * ((e.s.weak || 0) > 0 ? 0.75 : 1) * ((p.s.vuln || 0) > 0 ? 1.5 : 1)));
    const hitP = (n) => { const d = dm(n), ab = Math.min(c.b, d); c.b -= ab; g.hp -= d - ab; g._fx.push([null, '-' + (d - ab), '#e8536f']); if (p.s.thorn) { e.hp -= p.s.thorn; if (e.hp <= 0) e.hp = 0; } };
    if (it.k === 'a') for (let i = 0; i < it.n && e.hp > 0; i++) hitP(it.v); if (it.k === 'ab') { hitP(it.v); e.b += Math.round(it.b * e.m); }
    if (it.k === 'b') e.b += Math.round(it.v * e.m); if (it.k === 's') e.s.str = str + it.v; if (it.k === 'w') p.s.weak = (p.s.weak || 0) + it.v; if (it.k === 'vu') p.s.vuln = (p.s.vuln || 0) + it.v; if (it.k === 'p') p.s.poi = (p.s.poi || 0) + it.v; if (it.k === 'h') e.hp = Math.min(e.mhp, e.hp + Math.round(it.v * e.m));
    for (const k of ['weak', 'vuln']) if (e.s[k]) e.s[k]--; intent(e); if (g.hp <= 0) return lose(g, st); }
  for (const k of ['weak', 'vuln']) if (p.s[k]) p.s[k]--;
  Hub.sound.tone(200, 0.06, 'sawtooth', 0.05); if (!c.en.some(al)) return win(st, api); startTurn(g); if (g.hp <= 0) lose(g, st); }
function win(st, api) { const g = st.g, c = g.cb, kind = c.kind; if (g.rel.includes('herb')) heal(g, 6); let gold = kind === 'B' ? 100 : kind === 'E' ? 45 : irand(15, 25); if (g.rel.includes('coin')) gold = Math.round(gold * 1.3); g.gold += gold; st.kills += c.en.length; Hub.sound.play('win');
  const pl = pool(st), up = g.rel.includes('star') ? 0.5 : 0.15; const cards = shuffle(pl.filter((id) => kind !== 'f' || C[id][4] < 2).slice()).slice(0, 3).map((id) => ({ id, u: Math.random() < up ? 1 : 0 }));
  g.rew = { gold, cards, rel: kind !== 'f' ? pick(Object.keys(REL).filter((r) => !g.rel.includes(r))) : null }; g.scr = 'reward'; g.cb = null;
  if (kind === 'B') { Hub.unlock('act' + (g.act + 1)); } }
function lose(g, st) { g.hp = 0; g.scr = 'dead'; Hub.sound.play('lose'); }
function afterReward(st) { const g = st.g; if (g.map[g.fl] && g.map[g.fl][0] === 'B') { if (g.act >= 2) { g.scr = 'victory'; st.wins++; if (g.asc >= st.asc) { st.asc = g.asc + 1; } st.unl = Math.min(UNLOCK.length - 12, st.unl + 4); Hub.unlock('win'); if (g.asc >= 5) Hub.unlock('asc5'); if (g.asc >= 10) Hub.unlock('asc10'); return; } g.act++; heal(g, g.mhp); newMap(g); g.scr = 'map'; return; } g.fl++; g.scr = 'map'; }
const EV = [
  ['⛲', 'Suối Trong', 'Clear Spring', 'Uống nước mát, hồi 25% máu tối đa.', 'Drink cool water: heal 25% max HP.', [['Uống', 'Drink', (g) => heal(g, Math.round(g.mhp * 0.25))], ['Đi tiếp', 'Leave', () => {}]]],
  ['📦', 'Rương Cũ', 'Old Chest', 'Một chiếc rương phủ rêu… có thể có bẫy.', 'A mossy chest… it might be trapped.', [['Mở (-6 máu, +80 vàng)', 'Open (-6 HP, +80 gold)', (g) => { g.hp = Math.max(1, g.hp - 6); g.gold += 80; }], ['Bỏ qua', 'Skip', () => {}]]],
  ['🧙', 'Ông Lão', 'Old Sage', 'Ông lão đề nghị rèn giũa một lá bài cho bạn.', 'A sage offers to improve one of your cards.', [['Nâng cấp ngẫu nhiên', 'Upgrade a random card', (g) => { const c = shuffle(g.deck.filter((x) => !x.u))[0]; if (c) c.u = 1; }], ['Từ chối', 'Decline', () => {}]]],
  ['🎪', 'Gánh Xiếc', 'Circus', 'Trả 50 vàng để học một tuyệt chiêu hiếm.', 'Pay 50 gold to learn a rare trick.', [['Trả 50 vàng', 'Pay 50 gold', (g, st) => { if (g.gold < 50) return; g.gold -= 50; const rp = pool(st).filter((id) => C[id][4] >= 1); g.deck.push({ id: pick(rp.length ? rp : pool(st)), u: rp.length ? 0 : 1 }); }], ['Đi tiếp', 'Leave', () => {}]]],
  ['🍄', 'Nấm Lạ', 'Strange Mushroom', 'Ăn thử? +6 máu tối đa nhưng bị lẫn một lá Tia Lửa.', 'Eat it? +6 max HP but you learn Spark.', [['Ăn', 'Eat', (g) => { g.mhp += 6; g.hp += 6; g.deck.push({ id: 'spark', u: 0 }); }], ['Thôi', 'No', () => {}]]]];
// [w20] màn hình ngang: hai bên khung bài là mặt bàn phiêu lưu (vẽ sẵn theo bề rộng, mỗi khung chỉ 1 lệnh drawImage)
let SIDE = null;
function sideBg(ctx, FW, H, OX) { const sc = Math.min(2, ctx.getTransform().a || 1); if (!SIDE || SIDE.w !== FW || SIDE.sc !== sc) { const c = document.createElement('canvas'); c.width = Math.ceil(FW * sc); c.height = Math.ceil(H * sc); const x = c.getContext('2d'); x.scale(sc, sc);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1430'); g.addColorStop(0.6, '#261d45'); g.addColorStop(1, '#2e2250'); x.fillStyle = g; x.fillRect(0, 0, FW, H);
    let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < FW / 4; i++) { x.globalAlpha = 0.12 + rnd() * 0.45; x.fillStyle = rnd() < 0.3 ? '#f2c14e' : '#d6cff0'; x.beginPath(); x.arc(rnd() * FW, rnd() * H * 0.8, 0.5 + rnd() * 1.1, 0, 7); x.fill(); } x.globalAlpha = 1;
    for (const [cx, cy, r, col] of [[OX * 0.45, H * 0.3, 160, 'rgba(161,123,232,.16)'], [FW - OX * 0.45, H * 0.62, 170, 'rgba(232,83,111,.12)'], [OX * 0.6, H * 0.85, 120, 'rgba(242,193,78,.10)'], [FW - OX * 0.6, H * 0.18, 120, 'rgba(90,216,208,.08)']]) { const gg = x.createRadialGradient(cx, cy, 0, cx, cy, r); gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(0, 0, FW, H); }
    const card = (cx, cy, a, col) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.roundRect(-30, -40, 64, 88, 9); x.fill(); x.fillStyle = col; x.beginPath(); x.roundRect(-32, -44, 64, 88, 9); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.beginPath(); x.roundRect(-26, -38, 52, 76, 6); x.stroke(); x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(0, -18); x.lineTo(14, 0); x.lineTo(0, 18); x.lineTo(-14, 0); x.closePath(); x.fill(); x.restore(); };
    if (OX > 90) { const cols = ['#6c58bf', '#e8536f', '#3fb47a', '#f2a93c', '#4a8fe0']; for (let k = 0; k < 5; k++) { card(OX * 0.5 - 50 + k * 22, H * 0.72 - Math.abs(k - 2) * 6, (k - 2) * 0.16, cols[k]); card(FW - OX * 0.5 - 40 + k * 20, H * 0.32 - Math.abs(k - 2) * 6, (k - 2) * 0.14, cols[4 - k]); } }
    const v1 = x.createLinearGradient(0, 0, OX, 0); v1.addColorStop(0, 'rgba(8,5,20,.55)'); v1.addColorStop(1, 'rgba(8,5,20,0)'); x.fillStyle = v1; x.fillRect(0, 0, OX, H); const v2 = x.createLinearGradient(FW - OX, 0, FW, 0); v2.addColorStop(0, 'rgba(8,5,20,0)'); v2.addColorStop(1, 'rgba(8,5,20,.55)'); x.fillStyle = v2; x.fillRect(FW - OX, 0, OX, H);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(OX - 3, 0, 3, H); x.fillRect(FW - OX, 0, 3, H);
    SIDE = { c, w: FW, sc }; }
  ctx.drawImage(SIDE.c, 0, 0, FW, H); }
idle({
  W, H, version: 1, center: 1100, side: sideBg,
  init: () => ({ g: null, asc: 0, unl: 0, runs: 0, wins: 0, kills: 0, plays: 0, best: 0 }),
  tick() {}, score: (st) => st.wins * 100 + st.best,
  click(id, st, ui, api) { const g = st.g; G = g;
    if (id === 'new') { newRun(st); Hub.started(); Hub.sound.play('level'); return; }
    if (id === 'ascdn') { st.selAsc = Math.max(0, (st.selAsc ?? st.asc) - 1); return; } if (id === 'ascup') { st.selAsc = Math.min(st.asc, (st.selAsc ?? st.asc) + 1); return; }
    if (!g) return;
    if (id.startsWith('node')) { const o = g.map[g.fl][+id.slice(4)]; if (o === 'f' || o === 'E' || o === 'B') startCombat(st, o); if (o === 'r') g.scr = 'rest'; if (o === 's') { g.shop = shuffle(pool(st).slice()).slice(0, 5).map((cid) => ({ id: cid, u: 0, p: [45, 75, 140][C[cid][4]] + irand(-8, 8), sold: 0 })); g.rm = 0; g.scr = 'shop'; } if (o === 'q') { g.ev = irand(0, EV.length - 1); g.scr = 'event'; } if (o === 'e') { startCombat(st, 'f'); } Hub.sound.play('click'); return; }
    if (id.startsWith('card')) return playCard(st, +id.slice(4), api);
    if (id.startsWith('tg')) { g.cb.tg = +id.slice(2); Hub.sound.play('click'); return; }
    if (id === 'end') return endTurn(st, api);
    if (id.startsWith('take')) { const c = g.rew.cards[+id.slice(4)]; if (!c) return; g.deck.push(c); g.rew.cards = []; Hub.sound.play('bonus'); if (g.deck.length >= 30) Hub.unlock('deck30'); return; }
    if (id === 'relic') { if (g.rew.rel) { g.rel.push(g.rew.rel); if (g.rew.rel === 'heart') { g.mhp += 10; g.hp += 10; } g.rew.rel = null; Hub.sound.play('unlock'); if (g.rel.length >= 6) Hub.unlock('relics'); } return; }
    if (id === 'next') { afterReward(st); if (g.fl + g.act * 10 > st.best) st.best = g.fl + g.act * 10; api.save(); return; }
    if (id === 'rheal') { heal(g, Math.round(g.mhp * 0.3)); g.fl++; g.scr = 'map'; Hub.sound.play('bonus'); return; }
    if (id === 'rup') { g.pickUp = 1; g.scr = 'deck'; return; }
    if (id.startsWith('dk')) { const c = g.deck[+id.slice(2)]; if (!c) return; if (g.pickUp === 1 && !c.u) { c.u = 1; g.pickUp = 0; g.fl++; g.scr = 'map'; Hub.sound.play('unlock'); } else if (g.pickUp === 2) { g.deck.splice(+id.slice(2), 1); g.pickUp = 0; g.rm = 1; g.scr = 'shop'; Hub.sound.play('pop'); } return; }
    if (id === 'dpp') { ui.dp = Math.max(0, (ui.dp || 0) - 1); return; } if (id === 'dpn') { ui.dp = (ui.dp || 0) + 1; return; }
    if (id === 'deck') { g.prev = g.scr; g.pickUp = 0; g.scr = 'deck'; return; } if (id === 'back') { g.scr = g.pickUp === 2 ? 'shop' : g.pickUp === 1 ? 'rest' : g.prev || 'map'; g.pickUp = 0; return; }
    if (id.startsWith('buy')) { const s = g.shop && g.shop[+id.slice(3)]; if (!s) return; if (s.sold || g.gold < s.p) return Hub.sound.play('error'); g.gold -= s.p; s.sold = 1; g.deck.push({ id: s.id, u: 0 }); Hub.sound.play('coin'); return; }
    if (id === 'remove') { const cost = 75; if (g.rm || g.gold < cost || g.deck.length <= 5) return Hub.sound.play('error'); g.gold -= cost; g.pickUp = 2; g.scr = 'deck'; return; }
    if (id === 'leave') { g.fl++; g.scr = 'map'; return; }
    if (id.startsWith('ev')) { EV[g.ev][5][+id.slice(2)][2](g, st); g.fl++; g.scr = 'map'; Hub.sound.play('click'); return; }
    if (id === 'home') { st.g = null; st.selAsc = st.asc; return; }
  },
  key(c, st, ui, api) { const g = st.g; if (!g) { if (c === 'Enter') this.click('new', st, ui, api); return; } if (g.scr === 'fight') { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].indexOf(c); if (i >= 0 && i < g.cb.hand.length) playCard(st, i, api); if (c === 'KeyE' || c === 'Enter') endTurn(st, api); if (c === 'Tab' || c === 'KeyT') { const al2 = g.cb.en.map((e, k) => (e.hp > 0 ? k : -1)).filter((k) => k >= 0); g.cb.tg = al2[(al2.indexOf(g.cb.tg) + 1) % al2.length]; } } },
  frame(dt, st, ui, api) { const g = st.g; if (!g) return; while (g._fx && g._fx.length) { const [t, s, col] = g._fx.shift(); let x = W / 2, y = 280; if (t && g.cb) { const k = g.cb.en.indexOf(t), n = g.cb.en.length; x = W / 2 + (k - (n - 1) / 2) * (W / n); y = 120; } api.P.text(x, y, s, col); if (t) api.P.burst(x, y + 10, '#f29c3c', 4, 80); else ui.hurt = 0.25; }
    if (g.cb) for (const e of g.cb.en) if (e.fl) e.fl = Math.max(0, e.fl - dt); if (ui.hurt) ui.hurt = Math.max(0, ui.hurt - dt); },
  draw(ctx, st, ui, api) { if (st.g && st.g.deck && st.g.deck.some((c) => !c)) st.g.deck = st.g.deck.filter(Boolean); // dọn bản lưu hỏng do chạm đúp
    const g = st.g; BG(ctx); if (g && !g._fx) g._fx = [];
    if (!g) { glow(ctx, W / 2, 105, 110, '#a17be8', 0.45); for (let i = -2; i <= 2; i++) { ctx.save(); ctx.translate(W / 2 + i * 22, 150); ctx.rotate(i * 0.16 + Math.sin(ui.t * 1.5 + i) * 0.02); const cc = ['#e8536f', '#4a8fe0', '#a17be8', '#3fb47a', '#f2c14e'][i + 2]; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(-22, -78, 44, 66, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-22, -82, 44, 66, 7); ctx.fill(); ctx.fillStyle = cc; ctx.beginPath(); ctx.roundRect(-19, -79, 38, 22, 5); ctx.fill(); ctx.fillStyle = cc; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(0, -38, 10, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.restore(); } bong(ctx, W / 2 + 70, 120, 22); text(ctx, T('Đấu Bài Phiêu Lưu', 'Card Quest'), W / 2, 180, 24, '#fff', 'center', 900);
      text(ctx, T('Thắng: ', 'Wins: ') + st.wins + '  ·  ' + T('Lượt chơi: ', 'Runs: ') + st.runs, W / 2, 212, 13, '#d6cff0', 'center', 800); text(ctx, T('Lá bài đã mở: ', 'Cards unlocked: ') + (12 + st.unl) + '/' + UNLOCK.length, W / 2, 236, 13, '#d6cff0', 'center', 800);
      const sa = st.selAsc ?? st.asc; text(ctx, T('Độ khó', 'Difficulty'), W / 2, 288, 13, '#b8afd8', 'center', 800); api.btn('ascdn', W / 2 - 110, 300, 50, 44, '−', { bg: '#4a3d70', size: 20 }); api.btn('ascup', W / 2 + 60, 300, 50, 44, '+', { bg: '#4a3d70', size: 20 }); text(ctx, sa ? '🔥 ' + sa : T('Thường', 'Normal'), W / 2, 330, 20, '#f2c14e', 'center', 900);
      text(ctx, sa ? T('Quái mạnh hơn ', 'Monsters +') + sa * 6 + '%' : T('Thắng để mở độ khó cao hơn', 'Win to unlock higher difficulty'), W / 2, 362, 11, '#b8afd8', 'center', 700);
      api.btn('new', W / 2 - 100, 390, 200, 52, T('⚔️ Bắt đầu', '⚔️ Start run'), { bg: '#e8536f', size: 16 }); text(ctx, T('3 màn · mỗi màn 10 tầng · trùm cuối mỗi màn', '3 acts · 10 floors each · a boss at the end of each'), W / 2, 470, 11, '#8a83a8', 'center', 700);
      if (st.selAsc == null) st.selAsc = st.asc; return; }
    // đầu trang
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(6, 9, W - 12, 44, 12); ctx.fill(); panel(ctx, 6, 6, W - 12, 44, 12, '#3a2f5c'); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(8, 8, W - 16, 18, [10, 10, 3, 3]); ctx.fill(); text(ctx, '❤️ ' + g.hp + '/' + g.mhp, 16, 33, 14, '#fff', 'left', 900); text(ctx, '🪙 ' + g.gold, 112, 33, 14, '#f2c14e', 'left', 900); text(ctx, T('Màn ', 'Act ') + (g.act + 1) + ' · ' + T('Tầng ', 'Fl ') + (g.fl + 1), 180, 33, 12, '#d6cff0', 'left', 800);
    api.btn('deck', W - 66, 10, 56, 36, '🂠 ' + g.deck.length, { bg: '#5a4a85', size: 12 }); if (g.asc) text(ctx, '🔥' + g.asc, 270, 33, 11, '#f29c3c', 'left', 900);
    g.rel.forEach((r, i) => text(ctx, REL[r][0], 18 + i * 22, 66, 15, '#000', 'center', 400));
    if (g.scr === 'map') { text(ctx, T('Chọn đường đi', 'Choose your path'), W / 2, 96, 16, '#fff', 'center', 900); const NM = { f: ['⚔️', 'Đánh quái', 'Fight'], E: ['💀', 'Tinh anh', 'Elite'], r: ['🔥', 'Nghỉ ngơi', 'Rest'], s: ['🛒', 'Cửa hàng', 'Shop'], q: ['❓', 'Sự kiện', 'Event'], B: ['👑', 'TRÙM', 'BOSS'], e: ['⚔️', 'Đánh quái', 'Fight'] };
      for (let i = Math.min(g.map.length - 1, g.fl + 4); i >= g.fl; i--) { const y = 140 + (g.fl + 4 - i) * 0 + (i - g.fl) * -0, yy = 470 - (i - g.fl) * 86, opts = g.map[i];
        opts.forEach((o, k) => { const w = 100, x = W / 2 + (k - (opts.length - 1) / 2) * 112 - w / 2; if (i === g.fl) api.btn('node' + k, x, yy, w, 64, NM[o][0] + '\n' + T(NM[o][1], NM[o][2]), { bg: o === 'B' ? '#e8536f' : o === 'E' ? '#a33b5b' : '#7b68c8', size: 18 }); else { panel(ctx, x, yy, w, 64, 14, 'rgba(255,255,255,.08)'); text(ctx, NM[o][0], x + w / 2, yy + 40, 22, '#000', 'center', 400); } });
        if (i > g.fl) { ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(W / 2, yy + 66); ctx.lineTo(W / 2, yy + 84); ctx.stroke(); ctx.setLineDash([]); } }
      glow(ctx, 40, 540, 30, '#f2c14e', 0.35); bong(ctx, 40, 540, 16); text(ctx, T('Bạn đang ở đây', 'You are here'), 64, 545, 11, '#b8afd8', 'left', 700); }
    if (g.scr === 'fight') drawFight(ctx, st, g, ui, api);
    if (g.scr === 'reward') { text(ctx, T('Chiến thắng! 🎉', 'Victory! 🎉'), W / 2, 104, 20, '#fff', 'center', 900); text(ctx, '+🪙 ' + g.rew.gold, W / 2, 130, 14, '#f2c14e', 'center', 900);
      if (g.rew.rel) { const r = REL[g.rew.rel]; api.btn('relic', 30, 146, W - 60, 56, r[0] + ' ' + T(r[1], r[2]) + T(' – nhận cổ vật', ' – take relic') + '\n' + T(r[3], r[4]), { bg: '#a17be8', size: 13 }); }
      if (g.rew.cards.length) { text(ctx, T('Chọn 1 lá bài thêm vào bộ', 'Add one card to your deck'), W / 2, 232, 13, '#d6cff0', 'center', 800); g.rew.cards.forEach((c, k) => drawCard(ctx, api, 'take' + k, c, 22 + k * 108, 246, 100, 150, true)); }
      api.btn('next', W / 2 - 80, 470, 160, 46, g.rew.cards.length ? T('Bỏ qua', 'Skip') : T('Tiếp tục', 'Continue'), { bg: '#3fb47a' }); }
    if (g.scr === 'rest') { text(ctx, '🔥', W / 2, 170, 54, '#000', 'center', 400); bong(ctx, W / 2 - 60, 176, 20); text(ctx, T('Lửa trại', 'Campfire'), W / 2, 222, 18, '#fff', 'center', 900);
      api.btn('rheal', 40, 260, W - 80, 52, T('😴 Nghỉ: hồi ', '😴 Rest: heal ') + Math.round(g.mhp * 0.3) + T(' máu', ' HP'), { bg: '#3fb47a', size: 14 }); api.btn('rup', 40, 324, W - 80, 52, T('🔨 Rèn: nâng cấp 1 lá', '🔨 Smith: upgrade a card'), { bg: '#7b68c8', size: 14 }); }
    if (g.scr === 'shop') { text(ctx, T('🛒 Cửa hàng', '🛒 Shop'), W / 2, 98, 18, '#fff', 'center', 900); g.shop.forEach((s, k) => { const x = 12 + (k % 3) * 114, y = 112 + Math.floor(k / 3) * 176; if (s.sold) { panel(ctx, x, y, 106, 150, 12, 'rgba(255,255,255,.06)'); text(ctx, T('Đã bán', 'Sold'), x + 53, y + 80, 12, '#8a83a8', 'center', 800); return; } drawCard(ctx, api, 'buy' + k, s, x, y, 106, 150, true); text(ctx, '🪙 ' + s.p, x + 53, y + 166, 12.5, g.gold >= s.p ? '#f2c14e' : '#8a83a8', 'center', 900); });
      api.btn('remove', 12 + 2 * 114, 288, 106, 150, T('✂️\nBỏ 1 lá\n🪙 75', '✂️\nRemove a card\n🪙 75'), { bg: g.rm ? '#4a4560' : '#5a4a85', size: 13, disabled: !!g.rm }); api.btn('leave', W / 2 - 70, 500, 140, 44, T('Rời đi', 'Leave'), { bg: '#3fb47a' }); }
    if (g.scr === 'event') { const e = EV[g.ev]; text(ctx, e[0], W / 2, 170, 56, '#000', 'center', 400); text(ctx, T(e[1], e[2]), W / 2, 222, 19, '#fff', 'center', 900); text(ctx, T(e[3], e[4]), W / 2, 252, 12, '#d6cff0', 'center', 700); e[5].forEach((o, k) => api.btn('ev' + k, 30, 290 + k * 62, W - 60, 52, T(o[0], o[1]), { bg: k ? '#5a4a85' : '#7b68c8', size: 13.5 })); }
    if (g.scr === 'deck') { text(ctx, g.pickUp === 1 ? T('Chọn lá để nâng cấp', 'Pick a card to upgrade') : g.pickUp === 2 ? T('Chọn lá để bỏ', 'Pick a card to remove') : T('Bộ bài', 'Your deck'), W / 2, 96, 15, '#fff', 'center', 900);
      const pages = Math.ceil(g.deck.length / 20); ui.dp = Math.min(ui.dp || 0, pages - 1); g.deck.forEach((c, k) => { if (Math.floor(k / 20) !== ui.dp) return; const j = k % 20; drawCard(ctx, api, 'dk' + k, c, 8 + (j % 5) * 70, 108 + Math.floor(j / 5) * 96, 66, 92, !g.pickUp || !(g.pickUp === 1 && c.u)); });
      if (pages > 1) { api.btn('dpp', 10, H - 50, 60, 40, '◀', { bg: '#5a4a85' }); api.btn('dpn', W - 70, H - 50, 60, 40, '▶', { bg: '#5a4a85' }); }
      api.btn('back', W / 2 - 60, H - 50, 120, 40, T('Quay lại', 'Back'), { bg: '#5a4a85' }); }
    if (g.scr === 'dead' || g.scr === 'victory') { const vic = g.scr === 'victory'; ctx.fillStyle = 'rgba(15,10,30,.6)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 160, W - 60, 260, 20, '#fff'); text(ctx, vic ? '🏆' : '💫', W / 2, 220, 48, '#000', 'center', 400);
      text(ctx, vic ? T('Phá đảo! Bông là nhà vô địch', 'You beat the game!') : T('Hành trình kết thúc', 'Your journey ends'), W / 2, 270, 17, '#352d5c', 'center', 900); text(ctx, T('Màn ', 'Act ') + (g.act + 1) + ' · ' + T('Tầng ', 'Floor ') + (g.fl + 1) + (g.asc ? ' · 🔥' + g.asc : ''), W / 2, 296, 12.5, '#655e85', 'center', 800);
      if (vic) text(ctx, T('Mở độ khó 🔥', 'Unlocked difficulty 🔥') + st.asc + T(' và 4 lá bài mới', ' and 4 new cards'), W / 2, 322, 12, '#3fb47a', 'center', 800);
      api.btn('home', W / 2 - 80, 350, 160, 46, T('Về sảnh', 'Main menu'), { bg: '#6c58bf' }); }
  }
});
function drawCard(ctx, api, id, c, x, y, w, h, on) { const d = C[c.id], col = d[3] === 'a' ? '#e8536f' : d[3] === 's' ? '#4a8fe0' : '#a17be8';
  api.btn(id, x, y, w, h, '', { bg: '#fbf8ff', r: 12, disabled: on === false }); if (on === false) ctx.globalAlpha = 0.5; const hg = ctx.createLinearGradient(x, y, x, y + h * 0.3); hg.addColorStop(0, col); hg.addColorStop(1, d[3] === 'a' ? '#b83a55' : d[3] === 's' ? '#2f68b0' : '#7552c0'); ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h * 0.3, [10, 10, 4, 4]); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + 6, y + 5, w - 12, 2); ctx.strokeStyle = d[4] === 2 ? '#f2c14e' : d[4] === 1 ? '#8fb8ff' : 'rgba(53,45,92,.18)'; ctx.lineWidth = d[4] ? 2 : 1; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 12); ctx.stroke(); ctx.fillStyle = col; ctx.globalAlpha *= 0.12; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.5, big0(w) ? 18 : 13, 0, 7); ctx.fill(); ctx.globalAlpha = on === false ? 0.5 : 1;
  const big = w > 80; text(ctx, T(d[0], d[1]) + (c.u ? '+' : ''), x + w / 2, y + h * 0.2, big ? 12 : 9.5, '#fff', 'center', 900);
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 10, y + 10, big ? 11 : 9, 0, 7); ctx.fill(); text(ctx, String(d[2]), x + 10, y + (big ? 14.5 : 13.5), big ? 13 : 11, '#f2c14e', 'center', 900);
  text(ctx, d[3] === 'a' ? '⚔️' : d[3] === 's' ? '🛡️' : '✨', x + w / 2, y + h * 0.52, big ? 22 : 15, '#000', 'center', 400);
  const desc = T(...d[5](c.u)), words = desc.split(' '), lines = []; let ln = ''; ctx.font = '700 ' + (big ? 10 : 8.2) + 'px sans-serif'; for (const wd of words) { if (ctx.measureText(ln + ' ' + wd).width > w - 10 && ln) { lines.push(ln); ln = wd; } else ln = ln ? ln + ' ' + wd : wd; } lines.push(ln);
  lines.slice(0, 4).forEach((l, i) => text(ctx, l, x + w / 2, y + h * 0.68 + i * (big ? 12 : 9.5), big ? 10 : 8.2, '#352d5c', 'center', 700)); if (c.u) { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 12); ctx.stroke(); } ctx.globalAlpha = 1; }
const big0 = (w) => w > 80;
function stIcons(ctx, s, x, y) { const M = { str: '💪', weak: '🥀', vuln: '🎯', poi: '☠️', thorn: '🌵', auto: '🛡️', enp: '☀️', ven: '🐍', keep: '🧱' }; let i = 0; for (const [k, n] of Object.entries(s)) { if (!n || !M[k]) continue; text(ctx, M[k] + n, x + i * 30, y, 10.5, '#fff', 'left', 800); i++; } }
function drawFight(ctx, st, g, ui, api) { const c = g.cb, n = c.en.length; ctx.save(); ctx.translate(0, 110); STAGE(ctx); ctx.restore(); if (ui.hurt) { ctx.fillStyle = 'rgba(232,83,111,' + (ui.hurt * 1.2).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  c.en.forEach((e, k) => { const x = W / 2 + (k - (n - 1) / 2) * (W / n), y = 150; if (e.hp <= 0) { text(ctx, '💨', x, y, 26, '#000', 'center', 400); return; }
    if (n > 1) api.btn('tg' + k, x - 52, 80, 104, 170, '', { bg: c.tg === k ? 'rgba(242,193,78,.18)' : 'rgba(255,255,255,.04)', r: 14 });
    const bob = Math.sin(ui.t * 2.2 + k * 1.7) * 3; shadow(ctx, x, y + 34, n > 2 ? 26 : 32, 7, 0.35); if (e.fl) glow(ctx, x, y, 60, '#ff5a6e', Math.min(1, e.fl * 4)); else if (e.it.k === 'a' || e.it.k === 'ab') glow(ctx, x, y, 52, '#e8536f', 0.18 + Math.sin(ui.t * 3) * 0.06);
    ctx.save(); ctx.translate(x + (e.fl ? Math.sin(e.fl * 80) * 4 : 0), y + bob); if (e.fl) { ctx.scale(1 + e.fl * 0.4, 1 - e.fl * 0.3); } text(ctx, e.e, 0, 18, n > 2 ? 44 : 54, '#000', 'center', 400); ctx.restore();
    const it = e.it, desc = it.k === 'a' ? '🗡️ ' + Math.max(0, Math.floor((it.v * e.m + (e.s.str || 0)) * ((e.s.weak || 0) > 0 ? 0.75 : 1) * ((c.p.s.vuln || 0) > 0 ? 1.5 : 1))) + (it.n > 1 ? '×' + it.n : '') : it.k === 'ab' ? '🗡️🛡️' : it.k === 'b' ? '🛡️' : it.k === 's' ? '💪' : it.k === 'h' ? '💚' : it.k === 'p' ? '☠️' : '🌀';
    panel(ctx, x - 34, 86, 68, 22, 11, 'rgba(0,0,0,.35)'); text(ctx, desc, x, 102, 12, '#fff', 'center', 900);
    text(ctx, T(e.n[0], e.n[1]), x, 196, 11, '#d6cff0', 'center', 800); panel(ctx, x - 44, 204, 88, 10, 5, '#4a3d70'); panel(ctx, x - 44, 204, Math.max(10, 88 * e.hp / e.mhp), 10, 5, '#e8536f'); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x - 41, 205.5, Math.max(4, 88 * e.hp / e.mhp - 6), 2.5); if (e.b) { ctx.strokeStyle = '#7fb6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - 45, 203, 90, 12, 6); ctx.stroke(); } text(ctx, e.hp + (e.b ? '  🛡️' + e.b : ''), x, 228, 11, '#fff', 'center', 900); stIcons(ctx, e.s, x - 44, 244); });
  // người chơi
  const py = 268; bong(ctx, 40, py + 18, 20, { c: ui.hurt ? '#ffd0d8' : '#fff' }); panel(ctx, 70, py + 6, 150, 12, 6, '#4a3d70'); panel(ctx, 70, py + 6, Math.max(12, 150 * g.hp / g.mhp), 12, 6, '#3fb47a'); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(73, py + 7.5, Math.max(4, 150 * g.hp / g.mhp - 6), 3); if (c.b) { ctx.strokeStyle = '#7fb6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(69, py + 5, 152, 14, 7); ctx.stroke(); } text(ctx, g.hp + '/' + g.mhp + (c.b ? '   🛡️ ' + c.b : ''), 145, py + 16, 9.5, '#fff', 'center', 900); stIcons(ctx, c.p.s, 70, py + 34);
  glow(ctx, W - 96, py + 18, 40, '#f2c14e', c.e ? 0.5 + Math.sin(ui.t * 4) * 0.12 : 0.1); { const eg = ctx.createRadialGradient(W - 102, py + 11, 3, W - 96, py + 18, 23); eg.addColorStop(0, '#fff3c4'); eg.addColorStop(0.5, '#f2c14e'); eg.addColorStop(1, '#c98a1e'); ctx.fillStyle = c.e ? eg : '#8a7a50'; } ctx.beginPath(); ctx.arc(W - 96, py + 18, 22, 0, 7); ctx.fill(); text(ctx, String(c.e), W - 96, py + 25, 20, '#352d5c', 'center', 900); text(ctx, '⚡', W - 70, py + 10, 12, '#000', 'center', 400);
  api.btn('end', W - 66, py - 2, 58, 44, T('Hết\nlượt', 'End\nturn'), { bg: '#e8536f', size: 12 });
  text(ctx, T('Rút ', 'Draw ') + c.draw.length + '  ·  ' + T('Bỏ ', 'Discard ') + c.disc.length, 70, py + 56, 10, '#8a83a8', 'left', 700);
  // tay bài
  const nH = c.hand.length, cw = 66, gap = Math.min(cw + 4, (W - 12 - cw) / Math.max(1, nH - 1)); const rows = nH > 5 ? 2 : 1;
  c.hand.forEach((cd, k) => { const r = rows === 2 && k >= Math.ceil(nH / 2) ? 1 : 0, inRow = rows === 2 ? (r ? nH - Math.ceil(nH / 2) : Math.ceil(nH / 2)) : nH, kk = r ? k - Math.ceil(nH / 2) : k, g2 = Math.min(cw + 4, (W - 12 - cw) / Math.max(1, inRow - 1)), x0 = (W - (g2 * (inRow - 1) + cw)) / 2;
    drawCard(ctx, api, 'card' + k, cd, x0 + kk * g2, 352 + r * 118 + (rows === 1 ? 50 : 0), cw, 112, C[cd.id][2] <= c.e); });
  if (!nH) text(ctx, T('Hết bài – bấm Hết lượt', 'No cards – end your turn'), W / 2, 460, 13, '#b8afd8', 'center', 800); }
