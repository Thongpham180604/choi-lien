// Các màn thử thách của Hộp Cát Diệu Kỳ. Lưới cố định 120×180.
import { E, set } from './sim.js';
export const GW = 120, GH = 180;
const { SAND, WATER, STONE, WOOD, FIRE, LAVA, ICE, PLANT, SEED, OIL, ACID, POWDER, GLASS, CLOUD, SNOW } = E;
export function rect(W, x, y, w, h, t) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(W, i, j, t); }
export function cup(W, x, y, w, h, t = GLASS) { rect(W, x, y, 2, h, t); rect(W, x + w - 2, y, 2, h, t); rect(W, x, y + h - 2, w, 2, t); }
function ground(W, t = STONE, h = 6) { rect(W, 0, GH - h, GW, h, t); }
function hill(W, cx, w, hh, t = SAND) { for (let i = -w; i <= w; i++) { const hgt = Math.round(hh * (1 - (i / w) ** 2)); rect(W, cx + i, GH - 6 - hgt, 1, hgt, t); } }

// goal: { k:'zone', t, z:[x0,y0,x1,y1], n } | { k:'none', t } (hết loại t) | { k:'make', t, n } (có ít nhất n ô loại t) | { k:'all', list:[...] }
export const LEVELS = [
  { vi: 'Rót đầy cốc', en: 'Fill the cup', tools: { [WATER]: 1400 }, goal: { k: 'zone', t: WATER, z: [44, 132, 76, 172], n: 650 },
    hvi: 'Vẽ nước phía trên cốc thủy tinh.', hen: 'Paint water above the glass cup.', build(W) { ground(W); cup(W, 42, 130, 36, 44); } },
  { vi: 'Thiêu rụi khúc gỗ', en: 'Burn the logs', tools: { [FIRE]: 160 }, goal: { k: 'none', t: WOOD },
    hvi: 'Gỗ cháy chậm – lửa lan sang gỗ kề bên.', hen: 'Wood burns slowly – fire spreads to touching wood.', build(W) { ground(W); rect(W, 20, 150, 80, 6, WOOD); rect(W, 30, 130, 8, 20, WOOD); rect(W, 82, 130, 8, 20, WOOD); rect(W, 30, 124, 60, 6, WOOD); } },
  { vi: 'Cây vươn tới sao', en: 'Grow to the star', tools: { [WATER]: 2200 }, unlock: SEED, goal: { k: 'zone', t: PLANT, z: [54, 36, 66, 50], n: 8 },
    hvi: 'Cây xanh hút nước để lớn. Cho cây một dòng nước dẫn lên cao.', hen: 'Plants drink water to grow. Give the plant a column of water to climb.', build(W) { ground(W); cup(W, 52, 40, 16, 136, STONE); rect(W, 54, 168, 12, 6, PLANT); } },
  { vi: 'Băng tan', en: 'Melt the ice', tools: { [FIRE]: 200, [LAVA]: 500 }, unlock: ICE, goal: { k: 'none', t: ICE },
    hvi: 'Lửa thường bay vụt lên – dung nham nóng chảy mới làm tan băng tận gốc (và nguội thành đá).', hen: 'Plain fire flies straight up – molten lava melts ice for good (and cools into stone).', build(W) { ground(W); rect(W, 30, 150, 60, 24, WOOD); rect(W, 40, 132, 40, 18, ICE); } },
  { vi: 'Nước gặp dung nham', en: 'Lava meets water', tools: { [WATER]: 1400 }, unlock: LAVA, goal: { k: 'zone', t: STONE, z: [12, 124, 108, 136], n: 88 },
    hvi: 'Dung nham gặp nước nguội thành đá. Phủ kín mặt hồ dung nham bằng đá.', hen: 'Lava touching water cools into stone. Seal the whole lava surface with stone.', build(W) { ground(W); cup(W, 10, 110, 100, 64, STONE); rect(W, 12, 130, 96, 42, LAVA); } },
  { vi: 'Lò thủy tinh', en: 'Glass furnace', tools: { [SAND]: 1000 }, goal: { k: 'make', t: GLASS, n: 70 },
    hvi: 'Cát nằm cạnh dung nham sẽ nung thành thủy tinh.', hen: 'Sand resting next to lava fuses into glass.', build(W) { ground(W); cup(W, 20, 120, 80, 54, STONE); rect(W, 22, 150, 76, 22, LAVA); } },
  { vi: 'Vườn hoa', en: 'Flower garden', tools: { [SEED]: 120, [WATER]: 900 }, unlock: OIL, goal: { k: 'make', t: E.FLOWER, n: 45 },
    hvi: 'Hạt giống rơi xuống đất, có nước gần bên (4 ô) sẽ nảy mầm và nở hoa.', hen: 'Seeds that land with water within 4 cells sprout and bloom.', build(W) { ground(W); hill(W, 60, 50, 14, SAND); } },
  { vi: 'Dầu nổi', en: 'Oil floats', tools: { [OIL]: 1000 }, goal: { k: 'zone', t: OIL, z: [30, 96, 90, 118], n: 500 },
    hvi: 'Dầu nhẹ hơn nước nên nổi lên trên.', hen: 'Oil is lighter than water, so it floats on top.', build(W) { ground(W); cup(W, 28, 90, 64, 86, GLASS); rect(W, 30, 118, 60, 56, WATER); } },
  { vi: 'Biển lửa dầu', en: 'Sea of fire', tools: { [FIRE]: 12 }, unlock: ACID, goal: { k: 'all', list: [{ k: 'none', t: OIL }, { k: 'none', t: WOOD }] },
    hvi: 'Chỉ có 12 ô lửa – dầu cháy cực nhanh, hãy để nó dẫn lửa tới gỗ.', hen: 'Only 12 fire cells – oil burns fast, let it carry the flame to the wood.', build(W) { ground(W); rect(W, 0, 168, 120, 6, OIL); rect(W, 8, 140, 6, 28, WOOD); rect(W, 56, 136, 8, 32, WOOD); rect(W, 104, 140, 8, 28, WOOD); } },
  { vi: 'Axit mở đường', en: 'Acid gate', tools: { [ACID]: 260 }, unlock: POWDER, goal: { k: 'zone', t: WATER, z: [76, 140, 114, 174], n: 450 },
    hvi: 'Axit ăn mòn gỗ (và đá, rất chậm) nhưng không hòa vào nước. Thả axit lên gờ đá để khoét tường gỗ.', hen: 'Acid eats wood (and stone, very slowly) but not water. Drop acid on the stone ledge to bore through the wooden wall.', build(W) { ground(W); rect(W, 4, 80, 4, 94, STONE); rect(W, 60, 80, 6, 94, WOOD); rect(W, 8, 100, 52, 74, WATER); rect(W, 66, 120, 8, 3, STONE); cup(W, 74, 138, 42, 38); rect(W, 66, 168, 8, 6, STONE); } },
  { vi: 'Pháo đài gỗ', en: 'Wooden fort', tools: { [POWDER]: 150, [FIRE]: 6 }, unlock: CLOUD, goal: { k: 'none', t: WOOD },
    hvi: 'Thuốc nổ bùng lên khi gặp lửa và phá tan mọi thứ quanh nó.', hen: 'Powder explodes when lit and blasts everything around it.', build(W) { ground(W); rect(W, 30, 110, 60, 4, WOOD); rect(W, 30, 110, 4, 64, WOOD); rect(W, 86, 110, 4, 64, WOOD); rect(W, 30, 140, 60, 4, WOOD); rect(W, 40, 96, 40, 14, WOOD); } },
  { vi: 'Gọi mưa', en: 'Call the rain', tools: { [CLOUD]: 260 }, unlock: SNOW, goal: { k: 'zone', t: WATER, z: [20, 150, 100, 174], n: 900 },
    hvi: 'Mây tạo mưa liên tục. Đặt mây phía trên ao.', hen: 'Clouds rain constantly. Place clouds above the pond.', build(W) { ground(W); cup(W, 18, 148, 84, 28, STONE); } },
  { vi: 'Đồi tuyết', en: 'Snow hill', tools: { [SNOW]: 1800 }, goal: { k: 'zone', t: SNOW, z: [40, 120, 80, 150], n: 350 },
    hvi: 'Tuyết rơi chậm và chất thành đống – nhưng tan gần lửa.', hen: 'Snow drifts down slowly and piles up – but melts near fire.', build(W) { ground(W); rect(W, 36, 150, 48, 24, STONE); rect(W, 0, 168, 20, 6, LAVA); rect(W, 100, 168, 20, 6, LAVA); } },
  { vi: 'Đóng băng hồ', en: 'Freeze the lake', tools: { [ICE]: 40 }, goal: { k: 'none', t: WATER },
    hvi: 'Băng làm nước kề bên đóng băng dần. Kiên nhẫn nhé!', hen: 'Ice slowly freezes touching water. Be patient!', build(W) { ground(W); cup(W, 10, 140, 100, 36, STONE); rect(W, 12, 150, 96, 24, WATER); } },
  { vi: 'Hơi nước bay cao', en: 'Steam rises', tools: { [WATER]: 1600 }, goal: { k: 'zone', t: E.STEAM, z: [0, 0, 120, 80], n: 200 },
    hvi: 'Nước đổ lên dung nham sẽ bốc hơi và bay lên.', hen: 'Water poured onto lava boils into rising steam.', build(W) { ground(W); cup(W, 20, 140, 80, 36, STONE); rect(W, 22, 150, 76, 24, LAVA); } },
  { vi: 'Cầu qua dung nham', en: 'Lava bridge', tools: { [WATER]: 260, [SAND]: 600 }, goal: { k: 'zone', t: STONE, z: [36, 118, 84, 134], n: 46 },
    hvi: 'Chỉ có ít nước: rải đều để mặt dung nham thành cầu đá liền một dải.', hen: 'Little water: spread it evenly so the lava surface becomes one stone bridge.', build(W) { ground(W); rect(W, 0, 120, 36, 54, STONE); rect(W, 84, 120, 36, 54, STONE); rect(W, 36, 124, 48, 50, LAVA); } },
  { vi: 'Hạt giống trên đảo', en: 'Island seeds', tools: { [SEED]: 60, [WATER]: 500, [STONE]: 300 }, goal: { k: 'make', t: E.FLOWER, n: 40 },
    hvi: 'Đảo nhỏ giữa hồ dung nham. Nước rơi vào dung nham sẽ bốc hơi!', hen: 'A small island in a lava lake. Water falling into lava boils away!', build(W) { ground(W); rect(W, 0, 140, 120, 34, LAVA); rect(W, 44, 132, 32, 42, STONE); rect(W, 46, 128, 28, 4, SAND); } },
  { vi: 'Phá băng bằng axit', en: 'Acid on ice', tools: { [ACID]: 220, [FIRE]: 120 }, goal: { k: 'all', list: [{ k: 'none', t: ICE }, { k: 'none', t: WOOD }] },
    hvi: 'Axit ăn cả băng lẫn gỗ; lửa cũng giúp được phần nào.', hen: 'Acid eats both ice and wood; fire helps too.', build(W) { ground(W); rect(W, 20, 130, 30, 44, ICE); rect(W, 70, 130, 30, 44, WOOD); } },
  { vi: 'Nhà máy thủy tinh', en: 'Glass works', tools: { [SAND]: 2000, [LAVA]: 900 }, goal: { k: 'make', t: GLASS, n: 120 },
    hvi: 'Tự tạo dung nham và cát – càng nhiều mặt tiếp xúc càng nhanh.', hen: 'Make your own lava and sand – more contact means faster glass.', build(W) { ground(W); cup(W, 10, 100, 100, 76, STONE); } },
  { vi: 'Bậc thầy giả kim', en: 'Master alchemist', tools: { [SEED]: 80, [WATER]: 1500, [SAND]: 1200, [LAVA]: 400 }, goal: { k: 'all', list: [{ k: 'make', t: E.FLOWER, n: 40 }, { k: 'make', t: GLASS, n: 60 }] },
    hvi: 'Nở 40 ô hoa và nung 60 ô thủy tinh trong cùng một thế giới.', hen: 'Bloom 40 flower cells and fire 60 glass cells in the same world.', build(W) { ground(W); rect(W, 60, 120, 4, 54, STONE); } }
];
export const START_TOOLS = [SAND, WATER, STONE, WOOD, FIRE, PLANT, GLASS];
