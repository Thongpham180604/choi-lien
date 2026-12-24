// Chiến Hồn 3D – ba môn phái của giai đoạn 1. Chỉ số vũ khí và chiêu lấy nguyên từ data.js của bản 2D.
export const CLASSES = [
  { id: 'kiem', w: 'sword', name: 'Kiếm', title: 'Kiếm Khách Hoàng Hôn', s: ['windcut', 'blink', 'shield', 'omni'],
    trait: 'Cân bằng, nối đòn nhanh', tip: 'Lách ngang rồi chém trả. Nối ba nhát kiếm trước khi tung chiêu.', stat: [3, 4, 3] },
  { id: 'thuong', w: 'spear', name: 'Thương', title: 'Thương Tướng Trấn Ải', s: ['spear13', 'ice', 'shield', 'dragon'],
    trait: 'Tầm xa, giữ khoảng cách', tip: 'Đâm từ xa bằng mũi thương. Bị áp sát thì lùi lại và dùng đòn nặng.', stat: [2, 3, 5] },
  { id: 'bua', w: 'hammer', name: 'Búa', title: 'Lực Sĩ Khai Sơn', s: ['quake', 'skyfall', 'ironbody', 'meteor'],
    trait: 'Chậm mà nặng, phá thủ', tip: 'Giữ đòn nặng để tụ lực. Một nhát trúng đáng giá ba nhát kiếm.', stat: [5, 1, 3] }
];
export const CLASS = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
// Độ khó dùng đúng thang cấp AI của lõi cũ (1–9)
export const LEVELS = [{ name: 'Tập sự', lv: 1 }, { name: 'Võ sinh', lv: 3 }, { name: 'Cao thủ', lv: 5 }, { name: 'Đại sư', lv: 7 }, { name: 'Huyền thoại', lv: 9 }];
// Hệ số cân bằng riêng cho sàn 3D (đo bằng simulate3, xem tests/chien-hon-3d.test.js)
export const BAL3 = { kiem: { dmg: 0.79, hp: 0.95 }, thuong: { dmg: 1.05, hp: 1.05 }, bua: { dmg: 1.17, hp: 1.14 } };
