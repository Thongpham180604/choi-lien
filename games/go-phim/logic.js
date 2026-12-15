// Gõ Phím Nhanh – danh sách từ và luật tính điểm (thuần, kiểm thử được).
export function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
}
const split = (s) => s.normalize('NFC').trim().split(/\s*,\s*/);
// Tiếng Việt: từ 1 âm tiết (dễ) và 2 âm tiết (khó hơn). Từ ngữ gần gũi, phù hợp mọi lứa tuổi.
export const WORDS = {
  vi: [
    split('mèo, chó, gà, cá, hoa, lá, cây, nhà, mưa, nắng, gió, mây, trăng, sao, biển, sông, núi, đường, xe, tàu, bánh, kẹo, sữa, trà, cơm, phở, bún, xôi, chè, cam, chuối, dừa, xoài, ổi, bút, sách, vở, bàn, ghế, áo, mũ, giày, đèn, cửa, ba, mẹ, anh, chị, em, sân, vui, buồn, cười, hát, nhạc, chạy, nhảy, bơi, đọc, viết, vẽ, ngủ, ăn, uống, đi, hỏi, xanh, đỏ, vàng, tím, hồng, bạc, lửa, nâu, to, nhỏ, cao, thấp, nhanh, chậm, mới, cũ, nóng, lạnh, ấm, mát, sáng, tối, gần, xa, thỏ, voi, hổ, gấu, khỉ, rùa, ong, bướm, chim, vịt'),
    split('con mèo, con chó, bông hoa, cái cây, ngôi nhà, cơn mưa, ánh nắng, đám mây, mặt trăng, ngôi sao, bờ biển, dòng sông, ngọn núi, con đường, xe đạp, tàu hỏa, máy bay, bánh mì, kẹo ngọt, sữa chua, trà sữa, cơm tấm, bánh xèo, gỏi cuốn, nước mía, quả cam, quả chuối, trái dừa, cây bút, quyển sách, cái bàn, cái ghế, áo dài, nón lá, đôi giày, bóng đèn, gia đình, bạn bè, thầy cô, trường học, lớp học, sân chơi, công viên, vườn hoa, mùa xuân, mùa hè, mùa thu, mùa đông, ngày mai, hôm nay, buổi sáng, buổi tối, vui vẻ, hạnh phúc, chăm chỉ, dễ thương, thông minh, can đảm, kiên nhẫn, sáng tạo, âm nhạc, bóng đá, cầu lông, bơi lội, du lịch, cắm trại, nấu ăn, trồng cây, đọc sách, viết thư, vẽ tranh, ca hát, Việt Nam, Hà Nội, Sài Gòn, Đà Nẵng, Huế, Hội An, Sa Pa, Phú Quốc, Hạ Long, Cần Thơ, bánh chưng, áo len, khăn quàng, cầu vồng, sấm sét, gió mùa, hoa sen, hoa mai, hoa đào, cá vàng, chuồn chuồn, đom đóm, con kiến, ốc sên, máy tính, điện thoại, bàn phím, màn hình, trò chơi')
  ],
  en: [
    split('cat, dog, sun, moon, star, tree, leaf, rain, wind, snow, sea, sky, road, car, bus, ship, cake, milk, tea, rice, egg, apple, lemon, pear, book, pen, desk, chair, hat, shoe, lamp, door, home, mom, dad, friend, happy, smile, jump, run, swim, read, draw, sing, play, sleep, eat, walk, blue, red, green, pink, gold, black, white, big, small, tall, fast, slow, new, old, warm, cold, light, dark, near, far, bird, fish, frog, bee, duck, lion, bear, fox, wolf, owl, goat, cow, pig, kite, ball, game, song, gift, cloud, river, hill, lake, rose, mint, bread, honey, juice, toy, boat, train'),
    split('rainbow, sunshine, butterfly, elephant, giraffe, penguin, dolphin, kangaroo, squirrel, umbrella, keyboard, computer, notebook, backpack, sandwich, pancake, cupcake, popcorn, strawberry, pineapple, watermelon, mountain, waterfall, volcano, island, forest, desert, garden, kitchen, library, birthday, holiday, weekend, morning, evening, tomorrow, yesterday, friendly, curious, gentle, brave, clever, patient, creative, wonderful, beautiful, adventure, journey, treasure, mystery, festival, lantern, dragon, rocket, planet, galaxy, comet, astronaut, picnic, camping, painting, dancing, swimming, reading, cooking, football, badminton, basketball, music, guitar, piano, violin, trumpet, chocolate, vanilla, cinnamon, blanket, pillow, window, ladder, bicycle, scooter, airplane, harbor, bridge, castle, puzzle, marble, crayon, sticker, balloon, snowman, sunflower, firefly, ladybug, octopus, turtle, rabbit, hamster')
  ]
};
// Mức: từ 1 → 20. Tốc độ rơi (phần chiều cao/giây) và giãn cách xuất hiện.
export function levelFor(cleared) { return Math.min(20, 1 + Math.floor(cleared / 8)); }
export function fallTime(level) { return Math.max(4.2, 11 - level * 0.45); } // giây để rơi hết chiều cao
export function spawnGap(level) { return Math.max(0.85, 2.6 - level * 0.11); }
export function longShare(level) { return Math.min(0.75, 0.08 + level * 0.06); }
export function pickWord(lang, level, rand, avoid = []) {
  const [short, long] = WORDS[lang === 'mix' ? (rand() < 0.5 ? 'vi' : 'en') : lang];
  const pool = rand() < longShare(level) ? long : short;
  const bad = new Set(avoid.map((w) => norm(w)[0]));
  // tránh trùng chữ cái đầu với từ đang rơi để gõ không bị nhầm
  for (let t = 0; t < 12; t++) { const w = pool[Math.floor(rand() * pool.length)]; if (!bad.has(norm(w)[0]) && !avoid.includes(w)) return w; }
  return pool[Math.floor(rand() * pool.length)];
}
// Tìm từ khớp: ưu tiên từ thấp nhất (gần chạm đáy) trong các từ trùng khớp
export function findExact(typed, words) {
  const t = norm(typed); if (!t) return -1;
  let best = -1;
  words.forEach((w, i) => { if (norm(w.text) === t && (best < 0 || w.y > words[best].y)) best = i; });
  return best;
}
export function findPrefix(typed, words) {
  const t = norm(typed); if (!t) return -1;
  let best = -1;
  words.forEach((w, i) => { if (norm(w.text).startsWith(t) && (best < 0 || w.y > words[best].y)) best = i; });
  return best;
}
export function points(word, combo, level) { return Math.round(norm(word).replace(/ /g, '').length * 10 * (1 + Math.min(combo, 20) * 0.1) * (1 + (level - 1) * 0.05)); }
// Tốc độ gõ (từ/phút chuẩn = 5 ký tự)
export function wpm(chars, secs) { return secs > 0 ? Math.round(chars / 5 / (secs / 60)) : 0; }
