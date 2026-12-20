// Đại Chiến Súng Ống – 8 đấu trường một màn hình (32×18 ô). Mỗi đấu trường mô tả bằng các khối.
export const TS = 20, AW = 32, AH = 18;
export const E = 0, SOLID = 1, PLAT = 2, LAVA = 3;
export const ARENAS = [
  { n: 'Sân Thượng Đêm', e: 'Night Rooftop', sky: ['#0f1530', '#3a2a5a'], tile: '#3a3f5c', top: '#8a90b8', deco: 'city',
    floor: [[0, 12], [19, 31]], plats: [[4, 10, 12], [21, 27, 12], [11, 20, 9], [2, 7, 6], [24, 29, 6], [13, 18, 4]], spawn: [[3, 15], [28, 15]] },
  { n: 'Nhà Kho Cảng', e: 'Dock Warehouse', sky: ['#1e1a14', '#4a3a28'], tile: '#5a4632', top: '#b08a5a', deco: 'crates',
    floor: [[0, 31]], solid: [[7, 8, 14, 15], [23, 24, 14, 15], [15, 16, 12, 15]], plats: [[2, 9, 11], [22, 29, 11], [11, 20, 7], [0, 4, 6], [27, 31, 6]], pads: [[4, 15], [27, 15]], spawn: [[2, 15], [29, 15]] },
  { n: 'Miệng Núi Lửa', e: 'Volcano Rim', sky: ['#2a0c08', '#6a2010'], tile: '#4a2a22', top: '#c86a3a', deco: 'lava',
    floor: [[0, 10], [21, 31]], lava: [[11, 20, 16]], plats: [[9, 13, 12], [18, 22, 12], [13, 18, 8], [3, 8, 8], [23, 28, 8], [0, 3, 4], [28, 31, 4]], pads: [[6, 15], [25, 15]], spawn: [[2, 15], [29, 15]] },
  { n: 'Phòng Thí Nghiệm', e: 'Portal Lab', sky: ['#0a1a1e', '#14363c'], tile: '#2c4a50', top: '#5ae0c8', deco: 'lab',
    floor: [[0, 31]], solid: [[15, 16, 7, 15]], plats: [[2, 8, 11], [23, 29, 11], [9, 22, 5], [0, 5, 6], [26, 31, 6]], portals: [[1, 15, 30, 5], [30, 15, 1, 5]], spawn: [[5, 15], [26, 15]] },
  { n: 'Rừng Tre Gió', e: 'Windy Bamboo', sky: ['#1a3a2a', '#7ab08a'], tile: '#3a5a3a', top: '#8ad06a', deco: 'bamboo',
    floor: [[0, 7], [11, 20], [24, 31]], plats: [[6, 11, 12], [20, 25, 12], [1, 5, 9], [26, 30, 9], [10, 14, 7], [17, 21, 7], [13, 18, 4]], spawn: [[3, 15], [28, 15]], wind: true },
  { n: 'Nóc Tàu Tốc Hành', e: 'Express Train', sky: ['#3a5a8a', '#f0b070'], tile: '#5a3a3a', top: '#c85a4a', deco: 'train',
    floor: [], solid: [[1, 9, 13, 14], [11, 20, 13, 14], [22, 30, 13, 14], [4, 6, 11, 12], [25, 27, 11, 12]], plats: [[8, 12, 9], [19, 23, 9], [13, 18, 6]], spawn: [[3, 12], [28, 12]], scroll: true },
  { n: 'Đấu Trường Băng', e: 'Ice Coliseum', sky: ['#1a2a4a', '#8ab0d8'], tile: '#4a6a90', top: '#e0f4ff', deco: 'ice',
    floor: [[0, 31]], solid: [[0, 1, 9, 15], [30, 31, 9, 15]], plats: [[4, 10, 12], [21, 27, 12], [11, 20, 9], [5, 9, 6], [22, 26, 6], [14, 17, 3]], pads: [[15, 15], [16, 15]], spawn: [[4, 15], [27, 15]], ice: true },
  { n: 'Phi Thuyền Mặt Trăng', e: 'Moon Station', sky: ['#05040f', '#1a1440'], tile: '#3a3a52', top: '#b0a6ff', deco: 'space',
    floor: [[3, 12], [19, 28]], plats: [[0, 4, 11], [27, 31, 11], [12, 19, 11], [6, 11, 7], [20, 25, 7], [13, 18, 3]], pads: [[15, 15], [16, 15]], spawn: [[5, 15], [26, 15]], lowg: true }
];
export function build(i) {
  const A = ARENAS[i], g = new Uint8Array(AW * AH);
  const set = (x, y, v) => { if (x >= 0 && x < AW && y >= 0 && y < AH) g[y * AW + x] = v; };
  for (const [a, b] of A.floor) for (let x = a; x <= b; x++) for (let y = 16; y < AH; y++) set(x, y, SOLID);
  for (const [a, b, y0, y1] of A.solid || []) for (let x = a; x <= b; x++) for (let y = y0; y <= y1; y++) set(x, y, SOLID);
  for (const [a, b, y] of A.plats || []) for (let x = a; x <= b; x++) if (!g[y * AW + x]) set(x, y, PLAT);
  for (const [a, b, y] of A.lava || []) for (let x = a; x <= b; x++) { set(x, y, LAVA); set(x, y + 1, LAVA); }
  return { A, g };
}
