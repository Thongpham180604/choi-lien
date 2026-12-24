// Thủ Giường – chế độ chơi: đấu nhanh, chiến dịch 12 màn, bài bắc cầu, sân tập, thử thách ngày
import { B, THEMES, woolOf } from './data.js';
import { G } from './world.js';
import { rngOf, hash3 } from './math.js';

export const CAMPAIGN = [
  { id: 'c1', vi: 'Bài học đầu tiên', en: 'First lesson', d: ['Nhặt sắt, mua len, bắc cầu sang đảo kia và phá giường bù nhìn.', 'Grab iron, buy wool, bridge across and break the dummy bed.'], tut: true, theme: 0, par: 150 },
  { id: 'c2', vi: 'Đối thủ đầu tiên', en: 'First rival', d: ['Đấu tay đôi với máy dễ. Phá giường rồi hạ gục nó!', 'Duel an easy bot. Break its bed, then finish it!'], teams: 2, size: 1, diff: 0, theme: 0, par: 360 },
  { id: 'c3', vi: 'Giữ giường 4 phút', en: 'Hold for 4 minutes', d: ['Hai kẻ địch sẽ lao tới. Giữ giường đứng vững 4 phút.', 'Two raiders are coming. Keep your bed standing for 4 minutes.'], teams: 2, size: 1, esize: 2, diff: 1, theme: 0, survive: 240, kit: [['wool', 48], ['plank', 32], ['sw1', 1]], res: [20, 8, 2, 0], eRole: 'rush', par: 240 },
  { id: 'c4', vi: 'Phá giường thần tốc', en: 'Speed raid', d: ['Phá giường địch trong vòng 3 phút.', 'Break the enemy bed within 3 minutes.'], teams: 2, size: 1, esize: 2, diff: 0, theme: 1, bedIn: 180, kit: [['wool', 64], ['sw1', 1], ['pick1', 1], ['shears', 1]], eRole: 'defend', par: 90 },
  { id: 'c5', vi: 'Mưa cầu lửa', en: 'Fireball rain', d: ['Bắt đầu với 5 cầu lửa. Hất văng đối thủ khỏi cầu!', 'Start with 5 fireballs. Blast foes off their bridges!'], teams: 2, size: 1, diff: 1, theme: 6, kit: [['fireball', 5], ['wool', 32]], par: 420 },
  { id: 'c6', vi: 'Đỉnh băng giá', en: 'Frozen peaks', d: ['Bốn đội trên đỉnh băng. Trụ lại cuối cùng.', 'Four teams on the frozen peaks. Be the last one standing.'], teams: 4, size: 1, diff: 1, theme: 2, par: 600 },
  { id: 'c7', vi: 'Cung thủ', en: 'Sharpshooter', d: ['Bắt đầu với cung và 32 mũi tên. Đánh bại máy khó.', 'Start with a bow and 32 arrows. Beat a hard bot.'], teams: 2, size: 1, diff: 2, theme: 4, kit: [['bow', 1], ['arrow', 32], ['wool', 32]], par: 420 },
  { id: 'c8', vi: 'Pháo đài hắc ngọc', en: 'Darkstone fortress', d: ['Giường địch được bọc hắc ngọc và kính. Dùng thuốc nổ và cuốc!', 'The enemy bed is wrapped in darkstone and glass. Use crates and pickaxes!'], teams: 2, size: 1, esize: 2, diff: 1, theme: 3, fortress: true, kit: [['pick2', 1], ['tnt', 3], ['wool', 48], ['sw2', 1]], par: 480 },
  { id: 'c9', vi: 'Song kiếm', en: 'Twin blades', d: ['Bạn và đồng đội máy đấu 3 đội đôi.', 'You and a bot partner versus three duo teams.'], teams: 4, size: 2, diff: 1, theme: 5, par: 720 },
  { id: 'c10', vi: 'Đêm núi lửa', en: 'Ember night', d: ['Bốn đội máy khó trong đêm núi lửa.', 'Four hard teams on a volcanic night.'], teams: 4, size: 1, diff: 2, theme: 3, par: 720 },
  { id: 'c11', vi: 'Kẻ săn giường', en: 'Bed hunter', d: ['Phá cả 3 giường địch trước khi hết 8 phút.', 'Break all 3 enemy beds within 8 minutes.'], teams: 4, size: 1, diff: 1, theme: 7, bedsAll: 480, kit: [['wool', 32]], par: 360 },
  { id: 'c12', vi: 'Trận chung kết', en: 'Grand final', d: ['Tám đội Điên cuồng trên vòng đảo. Chỉ một kẻ sống sót.', 'Eight insane teams on the island ring. Only one survives.'], teams: 8, size: 1, diff: 3, theme: 4, par: 900 },
];
export const COURSES = [
  { id: 'b1', vi: 'Cầu thẳng 20', en: 'Straight 20', len: 20, dy: 0, dz: 0, medal: [14, 20, 30] },
  { id: 'b2', vi: 'Cầu dài 40', en: 'Long 40', len: 40, dy: 0, dz: 0, medal: [26, 36, 50] },
  { id: 'b3', vi: 'Cầu chéo', en: 'Diagonal', len: 22, dy: 0, dz: 16, medal: [22, 30, 42] },
  { id: 'b4', vi: 'Leo dốc', en: 'Uphill', len: 18, dy: 8, dz: 0, medal: [20, 28, 40] },
  { id: 'b5', vi: 'Xuống dốc', en: 'Downhill', len: 22, dy: -8, dz: 0, medal: [16, 24, 34] },
  { id: 'b6', vi: 'Cầu dưới làn đạn', en: 'Under fire', len: 30, dy: 0, dz: 0, fire: true, medal: [24, 34, 48] },
  // [map] bài khó hơn
  { id: 'b7', vi: 'Cầu siêu dài 60', en: 'Mega bridge 60', len: 60, dy: 0, dz: 0, medal: [40, 54, 72] },
  { id: 'b8', vi: 'Leo chéo', en: 'Diagonal climb', len: 18, dy: 7, dz: -14, medal: [26, 36, 50] },
  { id: 'b9', vi: 'Lao dốc chéo dưới làn đạn', en: 'Diving under fire', len: 26, dy: -9, dz: 12, fire: true, medal: [24, 34, 48] },
];
// ---------- dựng bản đồ luyện tập ----------
function pad(w, x0, z0, r, y, top = B.GRASS, side = B.DIRT) { for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) { w.set(x0 + x, y, z0 + z, top); w.set(x0 + x, y - 1, z0 + z, side); if (Math.abs(x) < r && Math.abs(z) < r) w.set(x0 + x, y - 2, z0 + z, B.STONE); } }
export function courseBuilder(c) {
  return (w) => {
    const y = G, sx = 12, sz = 40; pad(w, sx, sz, 3, y);
    const ex = sx + 3 + c.len + 3, ez = sz + c.dz, ey = y + c.dy; pad(w, ex, ez, 3, ey, B.GOLDB, B.STONE);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) w.set(ex + i, ey, ez + j, B.LAMP);
    // cột cờ
    for (let k = 1; k < 5; k++) w.set(ex + 3, ey + k, ez + 3, B.LOG); w.set(ex + 3, ey + 5, ez + 3, B.WOOL3);
    const info = { teams: [], order: [0], course: c, goal: [ex, ey, ez], start: [sx + 0.5, y + 1, sz + 0.5] };
    info.teams[0] = { c: [sx, y, sz], spawn: [sx + 0.5, y + 1, sz + 0.5, -Math.PI / 2], gen: [sx, y, sz], shop: [sx - 2, y + 1, sz - 2], upg: [sx - 2, y + 1, sz + 2] };
    if (c.fire) { for (let k = 0; k < 3; k++) { const tx = sx + 8 + k * 9, tz = sz + 9; for (let h = -2; h <= 3; h++) w.set(tx, y + h, tz, B.BRICK); w.set(tx, y + 4, tz, B.MAGMA); } info.turrets = [0, 1, 2].map((k) => [sx + 8 + k * 9 + 0.5, y + 5, sz + 9 + 0.5]); }
    return info;
  };
}
// [map] đấu tập 1v1 với máy: sân tròn phẳng có vật che (cột, tường thấp, bệ cao 2 tầng), không giường, hồi sinh nhanh
export function duelArenaBuilder(theme) {
  return (w) => {
    const th = THEMES[theme] || THEMES[0], cx = 48, cz = 48, y = G, R = 15;
    for (let z = -R - 1; z <= R; z++) for (let x = -R - 1; x <= R; x++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d > R + 0.3) continue; w.set(cx + x, y, cz + z, d > R - 1.2 ? (th.path || B.PATH) : th.top); const dep = Math.round(5 * (1 - d / (R + 1))) + 2; for (let k = 1; k <= dep; k++) w.set(cx + x, y - k, cz + z, k < 3 ? th.mid : th.deep); }
    const col = th.pillar || B.BRICK;
    for (const [x, z] of [[-6, -6], [5, 5], [-6, 5], [5, -6]]) for (let k = 1; k <= 3; k++) { w.set(cx + x, y + k, cz + z, col); w.set(cx + x + (x < 0 ? 1 : -1), y + k, cz + z, k < 3 ? col : 0); }
    for (const sg of [1, -1]) for (let k = -2; k <= 1; k++) w.set(cx + k, y + 1, cz + (sg > 0 ? 8 : -9), B.BRICK); // tường thấp
    for (let z = -2; z <= 1; z++) for (let x = -2; x <= 1; x++) { w.set(cx + x, y + 1, cz + z, B.ROCK); if (x > -2 && x < 1 && z > -2 && z < 1) w.set(cx + x, y + 2, cz + z, B.LAMP); } // bệ giữa
    for (const [x, z] of [[-R + 2, 0], [R - 3, 0]]) w.set(cx + x, y + 1, cz + z, B.LANTERN);
    const info = { teams: [], order: [0, 1], arena: true, duel: true };
    info.teams[0] = { c: [cx, y, cz], spawn: [cx - 11.5, y + 1, cz + 0.5, -Math.PI / 2], gen: [cx - 11, y, cz], shop: [cx - 13.5, y + 1, cz - 2.5], upg: [-50, -50, -50] };
    info.teams[1] = { c: [cx, y, cz], spawn: [cx + 11.5, y + 1, cz + 0.5, Math.PI / 2], gen: [cx + 11, y, cz], shop: [-50, -50, -50], upg: [-50, -50, -50] };
    return info;
  };
}
// sân tập: đảo lớn + bù nhìn
export function arenaBuilder(theme) {
  return (w) => {
    const th = THEMES[theme]; const cx = 40, cz = 40, y = G;
    for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) { const d = Math.hypot(x, z); if (d > 12.5) continue; w.set(cx + x, y, cz + z, th.top); const dep = Math.round(6 * (1 - d / 13)) + 1; for (let k = 1; k <= dep; k++) w.set(cx + x, y - k, cz + z, k < 3 ? th.mid : th.deep); }
    // bệ cửa hàng
    w.set(cx - 8, y, cz - 8, B.BRICK); w.set(cx - 8, y, cz + 8, B.BRICK);
    // đảo bù nhìn bên cạnh (để thử hất văng)
    for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) { w.set(cx + 22 + x, y, cz + z, B.STONE); }
    const info = { teams: [], order: [0, 1], arena: true };
    info.teams[0] = { c: [cx, y, cz], spawn: [cx - 6.5, y + 1, cz + 0.5, -Math.PI / 2], gen: [cx - 10, y, cz], shop: [cx - 7.5, y + 1, cz - 7.5], upg: [cx - 7.5, y + 1, cz + 8.5] };
    info.teams[1] = { c: [cx + 22, y, cz], spawn: [cx + 22.5, y + 1, cz + 0.5, Math.PI / 2], gen: [cx + 22, y, cz], shop: [0, 0, 0], upg: [0, 0, 0], dummies: [[cx + 4.5, y + 1, cz - 3.5], [cx + 4.5, y + 1, cz + 3.5], [cx + 8.5, y + 1, cz + 0.5], [cx + 22.5, y + 1, cz + 0.5]] };
    // giường bù nhìn để tập phá (bọc len)
    const bx = cx + 8, bz = cz + 8; w.set(bx, y + 1, bz, B.BED); w.set(bx + 1, y + 1, bz, B.BED); info.teams[1].bed = [bx, y + 1, bz, bx + 1, y + 1, bz];
    for (const [ax, ay, az] of [[-1, 1, 0], [2, 1, 0], [0, 2, 0], [1, 2, 0], [0, 1, -1], [1, 1, -1], [0, 1, 1], [1, 1, 1]]) w.set(bx + ax, y + ay, bz + az, B.WOOLW, 1);
    return info;
  };
}
// bài hướng dẫn: đảo nhà + đảo bù nhìn có giường
export function tutorialBuilder() {
  return (w) => {
    const y = G; const hx = 30, hz = 40, ex = 52, ez = 40;
    for (const [cx, cz, r] of [[hx, hz, 6], [ex, ez, 5]]) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, z); if (d > r + 0.4) continue; w.set(cx + x, y, cz + z, B.GRASS); const dep = Math.round(5 * (1 - d / (r + 1))) + 1; for (let k = 1; k <= dep; k++) w.set(cx + x, y - k, cz + z, k < 3 ? B.DIRT : B.STONE); }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.set(hx - 4 + dx, y, hz + dz, dx || dz ? B.PAD : B.IRONB);
    w.set(hx - 1, y, hz - 4, B.BRICK);
    w.set(ex + 1, y + 1, ez, B.BED); w.set(ex + 2, y + 1, ez, B.BED);
    const info = { teams: [], order: [0, 1], tutorial: true };
    info.teams[0] = { c: [hx, y, hz], spawn: [hx - 1.5, y + 1, hz + 0.5, -Math.PI / 2], gen: [hx - 4, y + 1, hz], shop: [hx - 0.5, y + 1, hz - 3.5], upg: [-50, -50, -50], bed: null };
    info.teams[1] = { c: [ex, y, ez], spawn: [ex + 3.5, y + 1, ez + 2.5, Math.PI / 2], gen: [ex, y + 1, ez + 3], shop: [-50, -50, -50], upg: [-50, -50, -50], bed: [ex + 1, y + 1, ez, ex + 2, y + 1, ez] };
    return info;
  };
}
// thử thách ngày: chọn bản đồ + biến thể theo hạt giống
export const MODS = [
  { id: 'gens3', vi: 'Máy tạo ×3', en: 'Generators ×3', cfg: { genRate: 3 } },
  { id: 'archer', vi: 'Thế giới cung thủ', en: 'Archer world', kit: [['bow', 1], ['arrow', 48]] },
  { id: 'boom', vi: 'Pháo hoa', en: 'Fireworks', kit: [['fireball', 6], ['tnt', 2]] },
  { id: 'rich', vi: 'Khởi đầu giàu có', en: 'Rich start', res: [64, 24, 6, 4] },
  { id: 'swift', vi: 'Thần tốc', en: 'Swift', cfg: { phaseMul: 2 }, kit: [['speed', 2]] },
  { id: 'hooks', vi: 'Người nhện', en: 'Grapplers', kit: [['hook', 1], ['wool', 32]] },
];
export function dailyCfg(seed) {
  const r = rngOf(seed); const theme = (r() * THEMES.length) | 0, mod = MODS[(r() * MODS.length) | 0]; const tr = r(), teams = tr < 0.4 ? 2 : tr < 0.85 ? 4 : 8, diff = 1 + ((r() * 2) | 0);
  return { theme, mod, teams, diff, size: 1, seed: (r() * 1e6) | 0 };
}

// ---------- [map] luật chơi (chọn ở Đấu nhanh / phòng online; chỉ số trong RULES đi qua mạng) ----------
// cfg: gộp vào cấu hình Game · kit/res: đồ/tài nguyên khởi đầu của mọi người · luật có logic riêng chạy ở máy giữ trận (offline / chủ phòng)
export const RULES = [
  { id: 'classic', ic: '🛏', vi: 'Cổ điển', en: 'Classic', d: ['Bảo vệ giường, phá giường địch, đội cuối cùng thắng.', 'Guard your bed, break theirs, last team standing wins.'] },
  { id: 'rush', ic: '⚡', vi: 'Tốc chiến', en: 'Rush', d: ['Máy tạo nhanh ×2.5, mốc thời gian nhanh gấp đôi, khởi đầu có len và cuốc.', 'Generators ×2.5, phases twice as fast, start with wool and a pickaxe.'], cfg: { genRate: 2.5, phaseMul: 2 }, kit: [['wool', 24], ['pick0', 1]], res: [16, 4, 0, 0] },
  { id: 'lucky', ic: '🎁', vi: 'Quà may mắn', en: 'Lucky drops', d: ['Mỗi 25 giây quà ngẫu nhiên rơi xuống máy phát mỗi đội; đảo giữa rơi đồ hiếm.', 'Every 25 s a random gift drops on each team generator; rare loot falls mid.'], lucky: { every: 25, mid: 50 } },
  { id: 'koth', ic: '👑', vi: 'Chiếm đảo giữa', en: 'King of the isle', d: ['Đứng một mình trên đỉnh đảo giữa để ghi điểm. Đủ 180 điểm là thắng (vẫn có giường).', 'Hold the top of the middle island alone to score. 180 points wins (beds still count).'], koth: { goal: 180, r: 6, gem: 20 } },
];
export const ruleOf = (i) => RULES[i | 0] || RULES[0];
// đồ may mắn: [id, số lượng, trọng số] theo 3 bậc (thường / hiếm / quý)
export const LOOT = [
  [['wool', 16, 6], ['plank', 8, 3], ['arrow', 8, 3], ['fireball', 1, 4], ['snowball', 4, 3], ['heal', 1, 3], ['apple', 1, 3], ['speed', 1, 2], ['iron', 12, 4], ['gold', 4, 3], ['bridge', 1, 2], ['sticky', 2, 2]],
  [['sw2', 1, 2], ['bow2', 1, 2], ['xbow', 1, 1], ['katana', 1, 1], ['spear', 1, 1], ['hammer', 1, 1], ['shield2', 1, 1], ['tnt', 1, 2], ['hook', 1, 1], ['tower', 1, 1], ['pad', 1, 1], ['jump', 1, 1], ['invis', 1, 1], ['strength', 1, 1], ['regen', 1, 1], ['crys', 2, 2], ['javelin', 2, 1], ['bomb', 2, 1], ['smoke', 1, 1], ['web', 2, 1]],
  [['sw3', 1, 2], ['scythe', 1, 1], ['tribow', 1, 1], ['sniper', 1, 1], ['trident', 1, 1], ['capple', 1, 2], ['golem', 1, 1], ['turret', 1, 1], ['resist', 1, 1], ['gem', 2, 2], ['obs', 8, 1], ['cluster', 1, 1]],
];
export function rollLoot(r, rare = 0) {
  const t = r(); const tier = Math.min(2, (t < 0.1 ? 2 : t < 0.4 ? 1 : 0) + rare); const L = LOOT[tier];
  let s = 0; for (const e of L) s += e[2]; let k = r() * s; for (const e of L) { k -= e[2]; if (k <= 0) return { id: e[0], n: e[1], tier }; } return { id: L[0][0], n: L[0][1], tier };
}
// gọi trên mọi máy khi dựng trận (khách cần biết luật để vẽ HUD); g.rs.pub = phần gửi qua mạng
export function ruleInit(g, idx) {
  const R = ruleOf(idx); g.rs = { i: RULES.indexOf(R), t: 0, lt: 0, mt: 0, pub: { i: RULES.indexOf(R) } };
  if (R.koth) { g.rs.pub.sc = new Array(g.teams.length).fill(0); g.rs.pub.h = -1; g.rs.pub.c = 0; g.rs.acc = 0; g.rs.gemAt = new Array(g.teams.length).fill(0); }
  return g.rs;
}
// một nhịp luật (chỉ máy giữ trận: offline hoặc chủ phòng online)
export function ruleStep(g, dt) {
  const rs = g.rs; if (!rs || g.over) return; const R = RULES[rs.i]; if (!R) return; rs.t += dt;
  if (R.lucky) {
    const L = R.lucky;
    if (rs.t - rs.lt >= L.every) { rs.lt = rs.t; let n = 0;
      for (const T of g.teams) { if (!T || !T.alive) continue; const tg = g.map.teams[T.id]; if (!tg || !tg.gen) continue; const it = rollLoot(g.rnd); g.spawnDrop(it.id, tg.gen[0] + 0.5, tg.gen[1] + 3.5, tg.gen[2] + 0.5, it.n); n++; }
      if (n) g.fx.announce(['🎁 Quà may mắn!', '🎁 Lucky drop!'], null, '#ff7ad9'); }
    if (rs.t - rs.mt >= L.mid) { rs.mt = rs.t; for (const gm of g.map.gems || []) { const it = rollLoot(g.rnd, 1); g.spawnDrop(it.id, gm[0] + 0.5, gm[1] + 4, gm[2] + 0.5, it.n); } g.fx.announce(['✨ Quà hiếm ở đảo giữa!', '✨ Rare loot mid!'], null, '#ffd24a'); }
  }
  if (R.koth) {
    const K = R.koth, P = rs.pub, c = g.map.center || [64, 29, 64]; rs.acc += dt; if (rs.acc < 0.25) return; const st = rs.acc; rs.acc = 0;
    const inZ = new Set(); for (const p of g.players) { if (!p.alive || p.dummy) continue; if (Math.hypot(p.x - c[0], p.z - c[2]) <= K.r && p.y >= c[1] - 1 && p.y <= c[1] + 9) inZ.add(p.team); }
    const h = inZ.size === 1 ? [...inZ][0] : -1; P.c = inZ.size > 1 ? 1 : 0;
    if (h !== P.h) { P.h = h; if (h >= 0) g.fx.announce(['👑 Có đội đang chiếm đảo giữa!', '👑 A team is taking the isle!'], null, '#ffd24a'); }
    if (h >= 0) {
      const before = P.sc[h]; P.sc[h] = Math.min(K.goal, P.sc[h] + st); const now = Math.floor(P.sc[h]);
      if (Math.floor(before / K.gem) !== Math.floor(P.sc[h] / K.gem)) { const tg = g.map.teams[h]; if (tg && tg.gen) g.spawnDrop('gem', tg.gen[0] + 0.5, tg.gen[1] + 2, tg.gen[2] + 0.5, 1); }
      if (Math.floor(before) < K.goal - 30 && now >= K.goal - 30) g.fx.announce(['⏳ Sắp chiếm xong đảo giữa!', '⏳ The isle is almost taken!'], null, '#ff5a5a');
      if (P.sc[h] >= K.goal) g.finish(h);
    }
  }
}
