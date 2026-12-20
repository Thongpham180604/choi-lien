// Đồng Cỏ Bươm Bướm – 30 loài (bịa, không phải loài có thật) & luật điểm.
// shape: 0 đuôi nhạn, 1 cánh tròn, 2 cánh dài, 3 bướm đêm; pat: spots | bands | eyes | veins | glow
const S = (vi, en, m, rar, shape, c1, c2, c3, pat, size, speed, skit) => ({ vi, en, m, rar, shape, c1, c2, c3, pat, size, speed, skit });
export const SPECIES = [
  // Đồng hoa xuân
  S('Bướm Cải Trắng', 'Snow Petal', 0, 1, 1, '#ffffff', '#f2f2e6', '#3a3a3a', 'spots', 1, 1, 0.1),
  S('Bướm Vàng Chanh', 'Lemon Drop', 0, 1, 1, '#fff27a', '#ffd23f', '#6a5a10', 'veins', 1, 1.1, 0.15),
  S('Bướm Cam Hoàng Hôn', 'Sunset Flicker', 0, 1, 2, '#ffb347', '#ff7a1a', '#2a1a10', 'bands', 1.05, 1.2, 0.2),
  S('Bướm Hồng Phấn', 'Blush Wing', 0, 2, 1, '#ffd0e0', '#ff8fb5', '#7a2a4a', 'spots', 0.95, 1.1, 0.3),
  S('Bướm Mắt Công Nhỏ', 'Little Peacock', 0, 2, 1, '#e8603a', '#b8302a', '#1a1010', 'eyes', 1.05, 1.15, 0.35),
  S('Bướm Lam Ngọc', 'Sky Gem', 0, 2, 1, '#9ad9ff', '#3a8ae0', '#1a2a4a', 'veins', 0.85, 1.3, 0.45),
  S('Phượng Xanh Lá', 'Fern Swallowtail', 0, 3, 0, '#c8f08a', '#3a9a4a', '#10301a', 'bands', 1.3, 1.25, 0.5),
  S('Bướm Cầu Vồng', 'Prism Queen', 0, 4, 0, '#ff8ad8', '#8a7aff', '#2a1a4a', 'glow', 1.4, 1.4, 0.65),
  // Bờ suối mùa hè
  S('Bướm Chuồn Nước', 'Brook Skipper', 1, 1, 2, '#c9e8f0', '#6ab0c8', '#1a3a4a', 'veins', 0.9, 1.4, 0.2),
  S('Bướm Đốm Nâu', 'Pebble Spot', 1, 1, 1, '#d9b07a', '#8a5a2a', '#2a1a0a', 'spots', 1, 1.05, 0.15),
  S('Bướm Lửa Đỏ', 'Ember Wing', 1, 1, 2, '#ff6a4a', '#c8201a', '#1a0a0a', 'bands', 1, 1.3, 0.25),
  S('Bướm Lá Khô', 'Leaf Mimic', 1, 2, 2, '#c8a870', '#8a6a3a', '#4a3a1a', 'veins', 1.15, 0.9, 0.55),
  S('Bướm Kính', 'Glasswing', 1, 2, 2, 'rgba(230,245,255,.55)', 'rgba(180,210,230,.45)', '#3a2a1a', 'veins', 1, 1.2, 0.4),
  S('Phượng Đuôi Vàng', 'Gold Tail', 1, 3, 0, '#ffe066', '#1a1a1a', '#000000', 'bands', 1.35, 1.3, 0.5),
  S('Bướm Thiên Thanh', 'Azure Dancer', 1, 3, 1, '#7ad0ff', '#1a5ad0', '#0a1a3a', 'eyes', 1.1, 1.5, 0.6),
  S('Bướm Thủy Tinh Lam', 'Tide Sovereign', 1, 4, 0, '#4ae0ff', '#1a3aa0', '#06102a', 'glow', 1.45, 1.55, 0.7),
  // Rừng mùa thu
  S('Bướm Lá Phong', 'Maple Flutter', 2, 1, 1, '#ff8a3a', '#c84a1a', '#3a1a0a', 'veins', 1, 1.05, 0.2),
  S('Bướm Hạt Dẻ', 'Chestnut', 2, 1, 1, '#a86a3a', '#6a3a1a', '#1a0a00', 'spots', 1.05, 1, 0.2),
  S('Bướm Vàng Nghệ', 'Turmeric', 2, 2, 2, '#ffc23a', '#c87a0a', '#2a1a00', 'bands', 1, 1.2, 0.35),
  S('Bướm Mắt Cú', 'Owl Eye', 2, 2, 1, '#b8a080', '#6a5a4a', '#1a1a1a', 'eyes', 1.3, 0.95, 0.45),
  S('Bướm Tím Mận', 'Plum Velvet', 2, 3, 1, '#c86ad8', '#5a1a7a', '#1a0a2a', 'spots', 1.1, 1.3, 0.55),
  S('Phượng Đỏ Thẫm', 'Crimson Swallowtail', 2, 3, 0, '#ff5a6a', '#2a0a14', '#000000', 'bands', 1.4, 1.35, 0.6),
  S('Bướm Vàng Kim', 'Gilded Monarch', 2, 4, 0, '#ffe9a0', '#d0a020', '#3a2a00', 'glow', 1.5, 1.45, 0.7),
  // Vườn đêm
  S('Ngài Trăng Non', 'Moonmoth', 3, 1, 3, '#d8f0c0', '#8ac08a', '#3a5a3a', 'eyes', 1.2, 0.9, 0.15),
  S('Ngài Bụi Bạc', 'Silver Dust', 3, 1, 3, '#d0d0d8', '#8a8a9a', '#3a3a4a', 'veins', 1, 1, 0.2),
  S('Ngài Hồng Đêm', 'Rose Moth', 3, 2, 3, '#ffa0c8', '#c8507a', '#4a1a2a', 'bands', 1.05, 1.1, 0.35),
  S('Ngài Mắt Lửa', 'Fire-eye Moth', 3, 2, 3, '#e8b870', '#8a5a2a', '#2a1a0a', 'eyes', 1.3, 1, 0.4),
  S('Ngài Lân Tinh', 'Glow Moth', 3, 3, 3, '#a0ffd8', '#2a8a7a', '#0a2a2a', 'glow', 1.1, 1.3, 0.55),
  S('Bướm Sao Băng', 'Starfall', 3, 3, 2, '#e0e8ff', '#4a5ac8', '#0a0a2a', 'spots', 1.05, 1.55, 0.6),
  S('Ngài Ánh Trăng', 'Lunar Empress', 3, 4, 0, '#f0f8ff', '#9ab8ff', '#1a2a5a', 'glow', 1.55, 1.4, 0.72)
];
export const MEADOWS = [
  { vi: 'Đồng hoa xuân', en: 'Spring meadow', need: 0 },
  { vi: 'Bờ suối mùa hè', en: 'Summer brook', need: 5 },
  { vi: 'Rừng mùa thu', en: 'Autumn woods', need: 11 },
  { vi: 'Vườn đêm', en: 'Night garden', need: 17 }
];
export const POINTS = [0, 10, 25, 60, 150], RWEIGHT = [0, 60, 28, 10, 2.2];
export function pickSpecies(m, r = Math.random) {
  const list = SPECIES.map((s, i) => [s, i]).filter(([s]) => s.m === m); let tot = 0; for (const [s] of list) tot += RWEIGHT[s.rar];
  let x = r() * tot; for (const [s, i] of list) { x -= RWEIGHT[s.rar]; if (x <= 0) return i; } return list[0][1];
}
// lưới có bắt được không: khoảng cách tới tâm lưới < bán kính lưới + nửa sải cánh
export const caught = (dx, dy, netR, size) => dx * dx + dy * dy <= (netR + 10 * size) ** 2;
// bướm nhát có bị giật mình không
export const spooked = (dist, netSpeed, skit) => dist < 70 + skit * 90 && netSpeed > 520 - skit * 380;
