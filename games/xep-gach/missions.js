// Xếp Gạch Rơi – Nhiệm vụ (dữ liệu thuần, không dùng DOM). Bàn đặt sẵn viết từ dưới lên: '#' ô kín, '.' trống.
// goal: các chỉ số cần đạt (đều phải đủ); limit: số khối tối đa; queue: hàng khối cố định (không có → túi 7 ngẫu nhiên).
const WELL = ['###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###'];
export const MISSIONS = [
  { id: 'm1', vi: 'Khởi động', en: 'Warm-up', dvi: 'Xóa 4 hàng trong 14 khối.', den: 'Clear 4 rows within 14 pieces.', goal: { lines: 4 }, limit: 14 },
  { id: 'm2', vi: 'Hai hàng một lúc', en: 'Doubles', dvi: 'Xóa 2 hàng cùng lúc 2 lần trong 30 khối.', den: 'Clear 2 rows at once twice within 30 pieces.', goal: { double: 2 }, limit: 30 },
  { id: 'm3', vi: 'Giếng thẳng', en: 'The well', dvi: 'Có sẵn giếng – thả thanh dài xóa 4 hàng một lúc.', den: 'A well is ready – drop the long bar for 4 rows at once.',
    board: ['#########.', '#########.', '#########.', '#########.'], queue: ['O', 'T', 'I'], goal: { quad: 1 }, limit: 3 },
  { id: 'm4', vi: 'Bốn hàng tự xây', en: 'Build a quad', dvi: 'Tự xây và xóa 4 hàng một lúc trong 32 khối.', den: 'Build and clear 4 rows at once within 32 pieces.', goal: { quad: 1 }, limit: 32 },
  { id: 'm5', vi: 'Xoáy chữ T – đơn', en: 'T-spin single', dvi: 'Xoay khối T vào khe dưới mái che để xóa 1 hàng (T-spin).', den: 'Rotate the T under the overhang to clear 1 row (T-spin).',
    board: ['####.####.', '###...####', '###..#####'], queue: ['T'], goal: { tss: 1 }, limit: 1, noHold: true },
  { id: 'm6', vi: 'Xoáy chữ T – đôi', en: 'T-spin double', dvi: 'Xoay T vào khe để xóa 2 hàng cùng lúc.', den: 'Spin the T into the slot to clear 2 rows.',
    board: ['####.#####', '###...####', '###..#####'], queue: ['T'], goal: { tsd: 1 }, limit: 1, noHold: true },
  { id: 'm7', vi: 'Khe bên phải', en: 'Right-hand slot', dvi: 'Khe T-spin mở về bên phải. Xóa 2 hàng bằng xoáy T.', den: 'The slot opens to the right. T-spin double.',
    board: ['######.###', '#####...##', '######..##'], queue: ['T'], goal: { tsd: 1 }, limit: 1, noHold: true },
  { id: 'm8', vi: 'Xoáy chữ T – ba', en: 'T-spin triple', dvi: 'Đặt T lên gờ rồi xoay để nó trượt sâu xuống khe đứng: xóa 3 hàng.', den: 'Rest the T on the ledge, then rotate so it slides deep into the vertical slot: 3 rows.',
    board: ['####.#####', '####..####', '####.#####', '####......', '#####.....'], queue: ['T'], goal: { tst: 1 }, limit: 1, noHold: true },
  { id: 'm9', vi: 'Sạch bàn', en: 'All clear', dvi: 'Lấp kín khoảng trống 4×4 để xóa sạch toàn bộ bàn.', den: 'Fill the 4×4 gap to wipe the whole board clean.',
    board: ['######....', '######....', '######....', '######....'], queue: ['L', 'J', 'O', 'I'], goal: { pc: 1 }, limit: 4, maxRow: 4 },
  { id: 'm10', vi: 'Chuỗi liên hoàn', en: 'Combo well', dvi: 'Trong giếng rộng 4 ô, xóa hàng liên tiếp 5 lần (chuỗi 4).', den: 'In a 4-wide well, clear rows 5 pieces in a row (combo 4).',
    board: ['###...####'].concat(WELL), goal: { combo: 4 }, limit: 24 },
  { id: 'm11', vi: 'Đào hầm', en: 'Dig down', dvi: 'Đào xuyên 8 hàng rác trong 30 khối.', den: 'Dig through 8 garbage rows within 30 pieces.', cheese: 9, goal: { dig: 8 }, limit: 30 },
  { id: 'm12', vi: 'Hai cú xoáy', en: 'Two spins', dvi: 'Làm 2 cú xoáy T có xóa hàng trong 70 khối.', den: 'Land 2 line-clearing T-spins within 70 pieces.', goal: { tspin: 2 }, limit: 70 },
  { id: 'm13', vi: 'Nối tiếp khó', en: 'Back-to-back', dvi: 'Hai lần xóa khó liên tiếp (4 hàng hoặc xoáy T) không xen hàng thường.', den: 'Two difficult clears in a row (quad or T-spin) with no plain clear between.', goal: { b2b: 1 }, limit: 70 },
  { id: 'm14', vi: 'Tiết kiệm', en: 'Efficiency', dvi: 'Xóa 20 hàng chỉ với 56 khối.', den: 'Clear 20 rows with only 56 pieces.', goal: { lines: 20 }, limit: 56 },
  { id: 'm15', vi: 'Ba lần bốn', en: 'Triple quad', dvi: 'Xóa 4 hàng một lúc 3 lần trong 90 khối.', den: 'Clear 4 rows at once 3 times within 90 pieces.', goal: { quad: 3 }, limit: 90 },
  { id: 'm16', vi: 'Tốc độ cao', en: 'High speed', dvi: 'Xóa 15 hàng ở cấp 13 (khối rơi rất nhanh).', den: 'Clear 15 rows at level 13 (very fast fall).', level: 13, goal: { lines: 15 }, limit: 60 },
  { id: 'm17', vi: 'Xoáy đôi kép', en: 'Double double', dvi: 'Làm 2 cú xoáy T xóa 2 hàng trong 110 khối.', den: 'Land 2 T-spin doubles within 110 pieces.', goal: { tsd: 2 }, limit: 110 },
  { id: 'm18', vi: 'Hầm sâu', en: 'Deep dig', dvi: 'Đào 15 hàng rác lộn xộn trong 55 khối.', den: 'Dig 15 messy garbage rows within 55 pieces.', cheese: 16, goal: { dig: 15 }, limit: 55 },
  { id: 'm19', vi: 'Chuỗi dài', en: 'Long combo', dvi: 'Chuỗi xóa hàng 7 lần liên tiếp trong giếng.', den: 'A 7-combo in the well.', board: ['###...####'].concat(WELL, WELL.slice(0, 2)), goal: { combo: 7 }, limit: 30 },
  { id: 'm20', vi: 'Tốc độ tối đa', en: 'Max gravity', dvi: 'Xóa 10 hàng khi khối rơi ngay xuống đáy (20G).', den: 'Clear 10 rows at instant gravity (20G).', level: 20, goal: { lines: 10 }, limit: 40 },
  { id: 'm21', vi: 'Xoáy ba thật sự', en: 'Real triple', dvi: 'Tự dựng và làm một cú xoáy T ba hàng trong 140 khối.', den: 'Build and land a T-spin triple within 140 pieces.', goal: { tst: 1 }, limit: 140 },
  { id: 'm22', vi: 'Bậc thầy', en: 'Master', dvi: 'Xóa 40 hàng có ít nhất 3 cú xoáy T và 2 lần 4 hàng, trong 120 khối.', den: 'Clear 40 rows with at least 3 T-spins and 2 quads, within 120 pieces.', goal: { lines: 40, tspin: 3, quad: 2 }, limit: 120 }
];
const STAT = { lines: (g) => g.lines, combo: (g) => g.maxCombo, b2b: (g) => g.maxB2b };
export function goalVal(g, k) { return STAT[k] ? STAT[k](g) : g.st[k] || 0; }
export function goalMet(goal, g) { for (const k in goal) if (goalVal(g, k) < goal[k]) return false; return true; }
// cấu hình Game cho một nhiệm vụ
export function missionCfg(m, seed) {
  const c = { kind: 'mission', mission: m.id, startLevel: m.level || 1, fixedLevel: true, hold: !m.noHold, seed, lockDelay: 0.5 };
  if (m.board) c.board = m.board;
  if (m.queue) c.queue = m.queue;
  if (m.cheese) c.cheese = m.cheese;
  if (m.level >= 20) c.lockDelay = 0.5;
  if (!m.queue && !m.level) c.startLevel = 1;
  c.check = (g) => goalMet(m.goal, g) ? 'win' : g.pieces >= m.limit ? 'fail' : null;
  return c;
}
