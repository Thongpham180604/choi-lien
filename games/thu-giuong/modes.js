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
