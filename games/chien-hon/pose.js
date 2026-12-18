// Chiến Hồn – hệ khung xương và tư thế (độ). Hướng: 0 = thẳng xuống, 90 = phía trước, 180 = lên trên.
// Mỗi tư thế: [nghiêng thân, đầu, tayTrướcTrên, tayTrướcDưới(tuyệt đối), tayS.Trên, tayS.Dưới, đùiTrước, cẳngTrước(tuyệt đối), đùiSau, cẳngSau, hạ hông, góc vũ khí, xoay cả người]
const R = Math.PI / 180;
export const N = 13;
const P = (a) => Float32Array.from(a);
export const POSE = {
  // ---- thế thủ theo nhóm vũ khí: đứng nghiêng, gối chùng, trọng tâm giữa hai chân, gót sau nhón ----
  guard:    P([8, -2, 28, 128, 22, 128, 24, -6, -22, -34, 5, 136, 0]),     // kiếm một tay: chuôi trước bụng, mũi chĩa ngang mắt đối thủ, tay sau che ngực
  guardFist:P([10, -4, 40, 158, 26, 160, 24, -6, -22, -34, 6, 120, 0]),    // tay không: hai nắm tay che cằm, khuỷu khép
  guardGun: P([4, 2, 70, 96, 50, 104, 20, -6, -20, -32, 3, 92, 0]),        // súng: hai tay ôm súng ngang ngực, nòng chĩa thẳng
  guardKatana:P([6, -2, 42, 112, 30, 120, 28, -6, -24, -38, 7, 132, 0]),   // đao hai tay (chūdan): chuôi trước rốn, mũi chĩa cổ họng
  guardHeavy:P([4, -2, 20, 160, 8, 148, 28, -6, -24, -36, 7, 206, 0]),     // vũ khí nặng: vác chéo vai, đầu búa sau gáy
  guardPole:P([8, -2, 46, 100, 12, 92, 26, -6, -24, -36, 6, 100, 0]),      // cán dài: hai tay giữ ngang hông, mũi hơi chếch lên
  guardShield:P([8, -2, 30, 126, 62, 128, 24, -6, -22, -34, 6, 128, 0]),   // khiên: tay sau đẩy khiên ra trước ngực, kiếm thủ sau khiên
  block:    P([-6, 6, 64, 168, 56, 158, 30, -6, -26, -40, 12, 172, 0]),    // đỡ: lùi vai, hạ trọng tâm, vũ khí dựng chắn trước mặt
  hit:      P([-26, 26, 34, 92, -34, 16, 16, -14, -28, -48, 4, 78, 0]),    // trúng đòn: đầu giật ngửa, vai bật ra sau, tay rời thế thủ
  kneel:    P([24, -4, 50, 70, 22, 74, 86, -6, -24, -98, 20, 110, 0]),     // quỳ một gối chống dậy
  tuck:     P([12, 2, 54, 132, 30, 116, 104, -6, 56, -36, 0, 128, 0]),     // đỉnh cú nhảy: co gối
  stagger:  P([-26, 22, 64, 112, -46, -10, 38, 6, -30, -56, 6, 76, 0]),    // loạng choạng: ngả ra sau, tay vung lấy thăng bằng, chân trước nhấc
  hitGut:   P([30, -20, 24, 100, 16, 92, 30, -12, -22, -40, 8, 66, 0]),    // trúng bụng: gập người, tay ôm bụng
  air:      P([6, 0, 52, 136, 10, 96, 64, -10, -6, -52, 0, 128, 0]),       // bật nhảy: chân trước co, chân sau duỗi đẩy
  fall:     P([2, -6, 70, 140, -20, 50, 34, 4, -12, -26, 0, 132, 0]),      // rơi: duỗi chân đón đất, tay dang giữ thăng bằng
  cast:     P([6, -4, 82, 92, 76, 92, 30, -4, -30, -40, 10, 100, 0]),
  chan:     P([14, -2, 88, 90, 85, 90, 38, -4, -34, -44, 14, 95, 0]),
  dashsk:   P([34, -12, 88, 90, -36, 4, 58, -10, -44, -56, 10, 90, 0]),
  raise:    P([2, -10, 160, 170, 150, 165, 22, -6, -22, -34, 6, 170, 0]),
  win:      P([0, -12, 165, 175, 20, 125, 14, -4, -14, -20, 0, 170, 0]),
  down:     P([0, 6, 40, 70, -20, 10, 8, 0, -4, -6, 0, 160, -90]),
  roll:     P([40, 0, 90, 160, 70, 160, 100, -40, 90, -50, 26, 120, 0]),
  backstep: P([-16, 4, 40, 140, 18, 128, 40, -4, -36, -64, 6, 124, 0]),
  // ---- đòn đánh mặc định (kiếm một tay, dao, đại kiếm…): [lấy đà, ra đòn, theo đà] ----
  // chém bổ chéo: giơ kiếm qua vai sau, ngả người lấy đà → bước dồn, xoay hông, chém chéo xuống → lưỡi kiếm đi tiếp xuống dưới hông
  slashDown:[P([-10, -4, 148, 226, 52, 120, 18, -8, -22, -34, 6, 252, 0]), P([22, 4, 90, 96, -14, 40, 52, 0, -38, -44, 14, 66, 0]), P([28, 6, 52, 58, -30, 20, 56, 2, -40, -46, 16, 16, 0])],
  // chém hất ngược: hạ kiếm ra sau hông, khom gối → bung người lên, lưỡi đi từ dưới lên chéo trước → dừng cao trước mặt
  slashUp:  [P([16, 4, -14, 24, 46, 130, 42, -12, -26, -50, 14, -46, 0]), P([4, -6, 108, 128, -20, 30, 40, -6, -32, -44, 6, 128, 0]), P([0, -8, 122, 144, -30, 20, 38, -6, -32, -44, 4, 152, 0])],
  // đâm: rút chuôi về hông, mũi kiếm vẫn chĩa trước → lao người, duỗi thẳng tay
  thrust:   [P([-6, 0, -8, 84, 46, 128, 20, -8, -22, -36, 8, 92, 0]), P([22, -2, 88, 90, -30, 6, 56, 2, -40, -46, 16, 90, 0]), P([26, -2, 90, 91, -36, 0, 58, 2, -42, -48, 17, 90, 0])],
  // chém quét vòng: vặn người ra sau, vũ khí vòng qua đầu quét ngang trước mặt
  spin:     [P([-8, -2, 150, 200, 40, 120, 22, -8, -26, -40, 8, 250, 0]), P([20, 2, 92, 100, -20, 40, 50, 0, -38, -44, 14, 92, 0]), P([24, 2, 70, 84, -30, 20, 52, 0, -40, -46, 15, 40, 0])],
  // quất roi/xích: vung tay qua vai → quất thẳng tới, cổ tay bẻ theo
  lash:     [P([-12, -4, 160, 200, 50, 120, 20, -8, -24, -36, 6, 220, 0]), P([16, 2, 86, 92, -10, 50, 44, -2, -34, -44, 10, 92, 0]), P([20, 2, 70, 76, -20, 40, 46, 0, -36, -46, 11, 60, 0])],
  // móc ngược: khom gối hạ vai, bung chân đẩy người lên, nắm đấm/lưỡi đi lên trước cằm
  uppercut: [P([24, 6, 6, 56, 32, 150, 46, -14, -26, -52, 22, 36, 0]), P([-4, -10, 112, 166, 20, 150, 28, -4, -22, -36, -2, 160, 0]), P([-8, -12, 120, 172, 16, 146, 26, -4, -20, -34, -4, 172, 0])],
  // bổ hai tay (búa/rìu): vươn cao qua đầu, ưỡn lưng → gập người, khuỵu gối, nện xuống đất
  smash:    [P([-18, -8, 168, 204, 160, 200, 20, -8, -24, -36, 4, 236, 0]), P([30, 8, 74, 80, 66, 76, 60, 4, -42, -48, 22, 52, 0]), P([36, 10, 50, 56, 44, 52, 62, 6, -44, -50, 24, 24, 0])],
  airSlash: [P([-8, -6, 160, 200, 40, 120, 60, -30, 10, -50, 0, 230, 0]), P([22, 4, 72, 80, -10, 60, 50, -20, 5, -45, 0, 40, 0]), P([26, 6, 50, 56, -16, 50, 50, -20, 5, -45, 0, 14, 0])],
  dive:     [P([20, 10, 30, 30, -20, 40, 70, -40, 40, -60, 0, 0, 0]), P([30, 10, 25, 25, -20, 40, 60, -30, 30, -50, 0, -5, 0])],
  bite:     [P([0, 0, 30, 145, 15, 125, 22, -6, -22, -34, 5, 120, 0]), P([20, 0, 60, 100, 40, 110, 40, -2, -40, -48, 10, 95, 0])],
  slam:     [P([-18, -8, 168, 204, 160, 200, 20, -8, -24, -36, 4, 236, 0]), P([30, 8, 74, 80, 66, 76, 60, 4, -42, -48, 22, 52, 0]), P([36, 10, 50, 56, 44, 52, 62, 6, -44, -50, 24, 24, 0])],
  // quét chân: hạ thấp người, chân trước duỗi sát đất quét ngang
  sweep:    [P([26, 4, 44, 150, 24, 140, 64, -30, -30, -84, 26, 110, 0]), P([32, -4, 60, 90, 30, 110, 84, 80, 14, -96, 30, 72, 0]), P([34, -4, 56, 86, 28, 106, 86, 82, 16, -98, 30, 64, 0])],
  // súng: hai tay duỗi gần thẳng, nòng ngang tầm mắt; cung: tay trước đẩy cung, tay sau kéo dây về má, khuỷu ra sau
  shoot:    P([2, 2, 82, 94, 62, 100, 20, -6, -20, -32, 3, 92, 0]),
  bowAim:   P([0, 0, 92, 92, -72, 90, 20, -6, -20, -32, 3, 90, 0]),
  throwW:   [P([-10, 0, 160, 210, 50, 120, 20, -8, -22, -34, 6, 210, 0]), P([16, 0, 80, 84, -10, 40, 40, -2, -32, -42, 8, 84, 0])],
  // đánh khi đứng (đấm, đá) dùng chung với tay không
  punch:    [P([-2, -2, 30, 162, 22, 158, 26, -6, -24, -36, 8, 120, 0]), P([18, -2, 88, 90, 18, 160, 42, -2, -36, -44, 10, 95, 0]), P([20, -2, 90, 91, 16, 160, 44, -2, -36, -44, 10, 95, 0])],
  punch2:   [P([2, -2, 44, 160, 10, 150, 26, -6, -24, -36, 8, 120, 0]), P([24, -4, 30, 160, 86, 90, 42, -2, -40, -50, 12, 120, 0]), P([26, -4, 26, 160, 88, 90, 44, -2, -42, -52, 12, 120, 0])],
  kick:     [P([-8, 0, 44, 156, 20, 140, 96, -6, -16, -26, 4, 120, 0]), P([-22, 6, 56, 150, -10, 100, 100, 96, -12, -20, -6, 120, 0]), P([-18, 4, 52, 152, -4, 110, 96, 84, -12, -22, -4, 120, 0])]
};
// Tư thế cũng dùng cho đòn bash/saw/rapid
POSE.bash = POSE.punch; POSE.saw = POSE.thrust; POSE.rapid = POSE.thrust;

export const tmp = new Float32Array(N), tmp2 = new Float32Array(N);
export function lerpP(out, a, b, u) { for (let i = 0; i < N; i++) out[i] = a[i] + (b[i] - a[i]) * u; return out; }
export function copyP(out, a) { out.set(a); return out; }
const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const easeOut = (u) => (u < 0 ? 0 : u > 1 ? 1 : 1 - (1 - u) * (1 - u) * (1 - u));
export { ease, easeOut };

// Tính điểm khớp từ tư thế (toạ độ cục bộ, nhân vật nhìn sang phải, gót chân ở (0,0)).
// J: [hipX, hipY, neckX, neckY, headX, headY, fElbX, fElbY, fHandX, fHandY, bElbX, bElbY, bHandX, bHandY, fKneeX, fKneeY, fFootX, fFootY, bKneeX, bKneeY, bFootX, bFootY, shFX, shFY, shBX, shBY]
export const J = new Float32Array(26);
const dx = (a) => Math.sin(a * R), dy = (a) => Math.cos(a * R);
export const LEN = { thigh: 40, shin: 40, torso: 53, neck: 13, up: 30, fore: 27 };
export function solve(p) {
  const hipX = 0, hipY = -80 + p[10];
  const lean = 180 - p[0];
  const nX = hipX + dx(lean) * LEN.torso, nY = hipY + dy(lean) * LEN.torso;
  const hX = nX + dx(lean - p[1]) * LEN.neck, hY = nY + dy(lean - p[1]) * LEN.neck;
  const sfX = nX + 2, sfY = nY + 4, sbX = nX - 3, sbY = nY + 3;
  const feX = sfX + dx(p[2]) * LEN.up, feY = sfY + dy(p[2]) * LEN.up, fhX = feX + dx(p[3]) * LEN.fore, fhY = feY + dy(p[3]) * LEN.fore;
  const beX = sbX + dx(p[4]) * LEN.up, beY = sbY + dy(p[4]) * LEN.up, bhX = beX + dx(p[5]) * LEN.fore, bhY = beY + dy(p[5]) * LEN.fore;
  const fkX = hipX + 3 + dx(p[6]) * LEN.thigh, fkY = hipY + dy(p[6]) * LEN.thigh, ffX = fkX + dx(p[7]) * LEN.shin, ffY = fkY + dy(p[7]) * LEN.shin;
  const bkX = hipX - 3 + dx(p[8]) * LEN.thigh, bkY = hipY + dy(p[8]) * LEN.thigh, bfX = bkX + dx(p[9]) * LEN.shin, bfY = bkY + dy(p[9]) * LEN.shin;
  J[0] = hipX; J[1] = hipY; J[2] = nX; J[3] = nY; J[4] = hX; J[5] = hY; J[6] = feX; J[7] = feY; J[8] = fhX; J[9] = fhY; J[10] = beX; J[11] = beY; J[12] = bhX; J[13] = bhY;
  J[14] = fkX; J[15] = fkY; J[16] = ffX; J[17] = ffY; J[18] = bkX; J[19] = bkY; J[20] = bfX; J[21] = bfY; J[22] = sfX; J[23] = sfY; J[24] = sbX; J[25] = sbY;
  // giữ chân chạm đất: nâng/hạ cả người để bàn chân thấp nhất ở y=0 khi đứng đất
  return Math.max(ffY, bfY);
}
export function weaponDir(p) { return p[11] * R; }

// ---------- bộ đòn riêng theo nhóm vũ khí: [lấy đà, ra đòn, theo đà] ----------
const T3 = (a, b, c) => [P(a), P(b), P(c)];
export const STYLE = {
  // tay không: jab tay trước nhanh gọn, cross tay sau xoay hông dồn gót sau, đá tống thẳng, móc ngược, đấm bổ (đòn nặng găng sắt)
  fist: {
    punch: T3([-2, -2, 28, 164, 24, 160, 26, -6, -24, -36, 8, 120, 0], [20, -2, 88, 90, 20, 160, 44, -2, -38, -46, 11, 95, 0], [22, -2, 90, 92, 18, 160, 46, -2, -38, -46, 11, 95, 0]),
    punch2: T3([2, -2, 48, 160, 6, 150, 26, -6, -24, -38, 8, 120, 0], [26, -4, 34, 162, 86, 90, 44, -2, -42, -54, 12, 120, 0], [28, -4, 30, 162, 88, 92, 46, -2, -44, -56, 12, 120, 0]),
    kick: T3([-8, 0, 44, 156, 24, 150, 98, -8, -16, -28, 4, 120, 0], [-24, 6, 60, 152, 0, 120, 102, 98, -12, -22, -6, 120, 0], [-20, 4, 56, 152, 4, 124, 98, 86, -12, -24, -4, 120, 0]),
    uppercut: T3([24, 8, 8, 58, 34, 152, 48, -14, -26, -54, 22, 30, 0], [-4, -10, 112, 168, 24, 152, 28, -4, -22, -36, -2, 160, 0], [-8, -12, 120, 174, 20, 150, 26, -4, -20, -34, -4, 170, 0]),
    // đá bay khi nhảy: co gối rồi đạp thẳng chéo xuống
    airSlash: T3([-6, 0, 44, 156, 24, 150, 96, -16, 10, -50, 0, 120, 0], [-16, 4, 56, 152, 10, 130, 78, 72, 0, -60, 0, 120, 0], [-14, 4, 54, 152, 14, 134, 74, 64, 0, -60, 0, 120, 0]),
    smash: T3([-12, -2, 118, 206, 40, 150, 18, -8, -24, -38, 6, 200, 0], [28, 6, 78, 82, -16, 60, 54, 0, -40, -46, 16, 80, 0], [34, 8, 54, 60, -24, 50, 56, 2, -42, -48, 17, 50, 0])
  },
  // vũ khí nặng (búa, rìu, chùy, gậy, mỏ neo): cầm hai tay, lấy đà dài, toàn thân dồn theo
  heavy: {
    // bổ thẳng: nâng cao qua đầu, ưỡn lưng → nện xuống, khuỵu gối trước → đầu búa nằm đất
    smash: T3([-22, -8, 166, 206, 158, 200, 18, -8, -24, -36, 2, 244, 0], [32, 10, 70, 76, 62, 72, 62, 4, -42, -48, 24, 48, 0], [40, 12, 46, 50, 40, 46, 64, 6, -44, -50, 26, 14, 0]),
    // phạt chéo: kéo búa ra sau vai, xoay vai → chém chéo xuống qua thân đối thủ → đi tiếp xuống hông trước
    slashDown: T3([-14, -4, 36, 176, 20, 166, 18, -8, -24, -38, 6, 226, 0], [20, 2, 86, 96, 70, 92, 50, 0, -38, -44, 14, 96, 0], [30, 6, 46, 54, 36, 50, 54, 2, -40, -46, 16, 22, 0]),
    // hất ngược: thả đầu búa xuống sau hông, khom gối → bung hông, vung chéo lên trước ngực
    slashUp: T3([26, 6, -10, 30, -6, 24, 44, -12, -26, -52, 20, -34, 0], [-2, -6, 104, 124, 96, 118, 40, -6, -32, -44, 6, 128, 0], [-8, -8, 126, 150, 118, 146, 38, -6, -30, -42, 4, 158, 0])
  },
  // cán dài: hai tay giữ cán, đâm bằng cả thân, bổ bằng hai vai
  pole: {
    thrust: T3([-10, 0, 8, 84, -20, 60, 20, -8, -24, -38, 8, 94, 0], [22, -2, 86, 90, 54, 90, 58, 2, -42, -48, 18, 90, 0], [26, -2, 88, 90, 60, 90, 60, 4, -44, -50, 19, 90, 0]),
    slashDown: T3([-12, -6, 160, 196, 140, 186, 18, -8, -24, -36, 6, 232, 0], [24, 4, 76, 82, 64, 72, 54, 0, -40, -46, 18, 52, 0], [30, 6, 54, 58, 44, 50, 58, 2, -42, -48, 20, 22, 0]),
    // quét vòng: cán xoay một vòng trước người (gậy), chân giữ vững
    spin: T3([-8, -2, 40, 110, 20, 90, 22, -8, -26, -40, 8, -70, 0], [18, 2, 84, 96, 60, 90, 50, 0, -38, -44, 14, 200, 0], [22, 2, 80, 92, 56, 86, 52, 0, -40, -46, 15, 270, 0]),
    uppercut: T3([24, 6, 10, 50, -10, 40, 46, -14, -26, -52, 22, -20, 0], [-4, -8, 120, 140, 100, 130, 30, -4, -24, -38, 2, 150, 0], [-8, -10, 132, 156, 112, 146, 28, -4, -22, -36, 0, 168, 0])
  },
  // kiếm liễu: thế đấu kiếm, tay sau giơ cao sau lưng, đâm bằng bước lunge dài
  rapier: {
    thrust: T3([-4, 0, 40, 96, 150, 200, 22, -8, -26, -40, 8, 96, 0], [16, -2, 90, 90, 140, 190, 68, 8, -44, -50, 20, 90, 0], [18, -2, 91, 90, 138, 188, 70, 10, -46, -52, 21, 90, 0])
  },
  // đao hai tay: giơ đao lên đầu (jōdan) → chém dọc thẳng xuống bằng hai tay → kéo lưỡi qua; hất lên từ thế hạ
  katana: {
    slashDown: T3([-8, -6, 150, 196, 140, 190, 22, -8, -24, -38, 8, 236, 0], [22, 2, 88, 96, 80, 92, 52, 0, -38, -44, 16, 70, 0], [28, 4, 58, 64, 52, 60, 56, 2, -40, -46, 18, 24, 0]),
    slashUp: T3([18, 4, -4, 34, -10, 30, 42, -12, -26, -50, 16, -40, 0], [0, -6, 110, 134, 100, 128, 40, -6, -30, -42, 6, 142, 0], [-6, -8, 132, 158, 122, 152, 38, -6, -30, -42, 4, 168, 0]),
    thrust: T3([-6, 0, 10, 86, -10, 70, 22, -8, -24, -38, 8, 94, 0], [22, -2, 86, 90, 60, 88, 56, 2, -40, -46, 16, 90, 0], [26, -2, 88, 90, 64, 90, 58, 2, -42, -48, 17, 90, 0]),
    spin: T3([-6, -2, 40, 100, 30, 90, 22, -8, -26, -40, 8, -60, 0], [18, 2, 92, 100, 84, 96, 50, 0, -38, -44, 14, 100, 0], [24, 4, 70, 80, 64, 76, 54, 2, -40, -46, 16, 40, 0]),
    uppercut: T3([24, 6, -6, 30, -12, 26, 46, -14, -26, -52, 22, -30, 0], [-4, -10, 124, 150, 114, 144, 30, -4, -22, -36, 0, 158, 0], [-8, -12, 136, 166, 126, 160, 28, -4, -20, -34, -2, 174, 0])
  },
  // móng/song đao/katar: hai tay luân phiên cào chéo, người vặn theo tay ra đòn
  claw: {
    slashDown: T3([-6, -2, 150, 196, 30, 140, 22, -8, -24, -36, 6, 190, 0], [20, 2, 78, 84, 10, 120, 46, 0, -36, -42, 12, 80, 0], [26, 4, 50, 56, 0, 110, 48, 0, -38, -44, 13, 50, 0]),
    slashUp: T3([10, 0, 30, 140, 150, 196, 22, -8, -24, -36, 6, 120, 0], [22, 2, 20, 130, 80, 86, 46, 0, -38, -44, 12, 120, 0], [28, 4, 16, 126, 56, 62, 48, 0, -40, -46, 13, 120, 0]),
    thrust: T3([-6, 0, -6, 86, 40, 150, 22, -8, -24, -36, 8, 92, 0], [22, -2, 88, 90, 20, 150, 52, 0, -38, -44, 14, 90, 0], [24, -2, 90, 91, 18, 150, 54, 0, -40, -46, 15, 90, 0])
  },
  // kiếm + khiên: tay khiên luôn chắn trước ngực khi chém; húc khiên bằng cả vai
  shield: {
    slashDown: T3([-8, -4, 148, 226, 58, 120, 18, -8, -22, -34, 6, 252, 0], [22, 4, 90, 96, 50, 110, 52, 0, -38, -44, 14, 66, 0], [28, 6, 52, 58, 46, 104, 56, 2, -40, -46, 16, 16, 0]),
    slashUp: T3([14, 4, -14, 24, 60, 124, 40, -12, -26, -50, 14, -46, 0], [4, -6, 108, 128, 56, 116, 40, -6, -32, -44, 6, 128, 0], [0, -8, 122, 144, 54, 114, 38, -6, -32, -44, 4, 152, 0]),
    kick: T3([-8, 0, 30, 130, 20, 80, 22, -8, -26, -40, 10, 120, 0], [24, 0, 30, 130, 86, 92, 52, 0, -40, -46, 14, 120, 0], [28, 0, 30, 130, 88, 92, 54, 2, -42, -48, 15, 120, 0])
  }
};
STYLE.twin = STYLE.claw; STYLE.gaunt = STYLE.fist; STYLE.tonfa = STYLE.fist;
// theo đà mặc định: đi quá điểm ra đòn một chút theo cùng hướng
const followCache = new Map();
export function follow(pair) { if (pair.length > 2) return pair[2]; let f = followCache.get(pair); if (!f) { f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = pair[1][i] + (pair[1][i] - pair[0][i]) * (i === 12 ? 0 : 0.18); followCache.set(pair, f); } return f; }

// ---------- động tác tung chiêu: [gom lực, xuất chiêu] theo loại chiêu ----------
const T2 = (a, b) => [P(a), P(b)];
export const CAST = {
  beam: T2([-4, 4, -24, 70, -30, 66, 40, -10, -30, -44, 20, 60, 0], [14, -6, 90, 90, 88, 92, 50, 0, -50, -60, 18, 90, 0]),
  orb: T2([14, -4, -30, 30, 60, 150, 40, -10, -40, -50, 14, 30, 0], [36, -10, 90, 90, -40, 10, 60, -20, -50, -60, 10, 90, 0]),
  throwUp: T2([2, -10, 160, 170, 150, 165, 22, -6, -22, -34, 6, 170, 0], [24, 6, 56, 60, 50, 56, 40, -4, -40, -50, 20, 60, 0]),
  throw: T2([-12, 0, 140, 210, 80, 100, 26, -8, -26, -40, 6, 210, 0], [18, -4, 82, 86, -20, 20, 46, -2, -38, -46, 10, 84, 0]),
  stomp: T2([4, -4, 60, 120, 20, 120, 100, 10, -20, -30, -4, 120, 0], [12, 8, 30, 34, 20, 26, 42, -10, -42, -52, 32, 60, 0]),
  palms: T2([-6, 0, 40, 150, 30, 150, 26, -6, -28, -38, 10, 120, 0], [14, 0, 92, 100, 88, 100, 46, -2, -44, -54, 12, 95, 0]),
  roar: T2([12, 10, 60, 200, 70, 190, 30, -6, -30, -40, 16, 140, 0], [-10, -16, 120, 135, -115, -110, 34, -6, -34, -44, 8, 130, 0]),
  sky: T2([0, -12, 172, 176, 20, 120, 24, -6, -24, -36, 4, 176, 0], [10, -2, 95, 92, 20, 120, 32, -4, -30, -40, 8, 92, 0]),
  rain: T2([4, 6, 40, 150, 40, 150, 30, -6, -30, -40, 16, 130, 0], [-6, -18, 150, 156, 195, 210, 26, -6, -26, -38, 4, 150, 0]),
  dragon: T2([20, 4, -20, 40, -40, 30, 44, -20, -40, -60, 24, 20, 0], [-4, -12, 124, 130, 114, 122, 30, -6, -30, -40, 6, 125, 0]),
  ground: T2([20, 0, 60, 100, 20, 110, 60, -40, -30, -60, 26, 60, 0], [38, 4, 26, 30, 20, 100, 82, -60, -20, -70, 40, 10, 0]),
  press: T2([4, -6, 160, 170, 150, 165, 26, -6, -26, -36, 8, 170, 0], [6, -6, 110, 118, 108, 114, 30, -6, -30, -40, 16, 112, 0]),
  omni: T2([16, 10, 40, 160, 40, 160, 30, -6, -30, -40, 18, 140, 0], [-8, -14, 120, 130, -110, -104, 32, -6, -32, -42, 6, 120, 0]),
  bigFist: T2([-16, 4, -60, -20, 60, 150, 30, -6, -42, -52, 14, -40, 0], [30, -4, 92, 90, -30, 0, 56, 0, -52, -62, 18, 90, 0]),
  seal: T2([4, 4, 40, 150, 50, 160, 22, -6, -22, -34, 6, 120, 0], [6, 10, 30, 165, 40, 170, 26, -6, -26, -36, 10, 140, 0]),
  counter: T2([0, 0, 40, 150, 30, 130, 26, -6, -26, -36, 10, 130, 0], [-2, 0, 72, 155, 40, 120, 32, -6, -32, -42, 14, 150, 0]),
  buff: T2([16, 10, 20, 120, 10, 120, 34, -10, -34, -44, 20, 110, 0], [-2, -10, 14, 70, -8, 60, 40, -6, -34, -40, 14, 60, 0]),
  crouch: T2([30, 6, 20, 120, 10, 120, 70, -50, -40, -70, 34, 100, 0], [10, 0, 30, 140, 15, 125, 30, -6, -30, -40, 10, 120, 0])
};
const CAST_BY_ID = { quake: 'stomp', push: 'palms', haki: 'roar', flare: 'roar', wall: 'stomp', ice: 'ground', gravity: 'press', sand: 'press', freeze: 'sky', grimoire: 'sky', ball: 'throwUp', meteor: 'throwUp', breath: 'palms', windcut: 'throw', getsu: 'throw', sword3: 'throw', chain: 'throw' };
const CAST_BY_T = { beam: 'beam', dash: 'orb', meteor: 'throwUp', proj: 'throw', wave: 'palms', dragon: 'dragon', strike: 'sky', rain: 'rain', line: 'ground', wall: 'stomp', well: 'press', blink: 'crouch', omni: 'omni', fist: 'bigFist', gatling: 'bigFist', clone: 'seal', counter: 'counter', buff: 'buff' };
export function castPose(sk) { if (!sk) return CAST.palms; return CAST[CAST_BY_ID[sk.base || sk.id] || CAST_BY_T[sk.t] || 'palms']; }

// ---------- biến thể đòn đánh (chỉ hình ảnh, không đổi khung giờ trúng đòn) ----------
// mỗi biến thể: tri = [khởi, ra đòn, theo đà], rot = độ lộn cả người, tw = số vòng xoay ngang, hop = nhảy lên (px), g = nhóm: 'hand' | 'wpn' | 'all'\n// đòn vũ khí không có biến thể: mỗi nhóm vũ khí giữ bộ đòn riêng (STYLE) cho nhất quán, không nhào lộn/xoay vòng kiểu hoạt hình
const V = (g, a, b, c, o) => ({ g, tri: T3(a, b, c), rot: 0, tw: 0, hop: 0, ...(o || {}) });
export const VARS = {
  // tay không: móc ngang (khuỷu nâng, vặn hông), đấm thấp vào bụng
  punch: [
    V('hand', [0, -2, 40, 160, 24, 160, 26, -6, -24, -36, 8, 120, 0], [16, -4, 86, 150, 22, 158, 40, -4, -34, -44, 10, 110, 0], [20, -4, 82, 140, 20, 158, 42, -4, -36, -46, 10, 110, 0]),
    V('hand', [8, -2, 30, 150, 24, 160, 34, -10, -26, -46, 14, 120, 0], [32, -8, 72, 78, 22, 156, 52, -6, -36, -52, 18, 95, 0], [34, -8, 74, 80, 20, 156, 54, -6, -38, -54, 18, 95, 0])
  ],
  // tay sau: đấm bổ chéo từ trên xuống
  punch2: [
    V('hand', [-6, -2, 44, 160, 104, 204, 24, -6, -24, -38, 8, 120, 0], [26, -2, 30, 160, 96, 104, 46, -2, -42, -54, 12, 120, 0], [30, -2, 26, 160, 86, 92, 48, -2, -44, -56, 12, 120, 0])
  ],
  // đá: vòng cầu tầm giữa, đá quét thấp vào đùi
  kick: [
    V('hand', [-4, 0, 44, 156, 24, 150, 90, 20, -18, -30, 4, 120, 0], [-28, 8, 64, 150, 10, 110, 96, 94, -14, -24, -6, 120, 0], [-22, 6, 58, 150, 14, 116, 90, 80, -14, -26, -4, 120, 0]),
    V('hand', [-2, 0, 44, 156, 24, 150, 56, -20, -20, -32, 6, 120, 0], [-12, 4, 56, 152, 10, 120, 68, 56, -18, -30, 4, 120, 0], [-10, 2, 52, 152, 14, 124, 64, 46, -18, -30, 4, 120, 0])
  ]
};
VARS.bite = [];
// chọn biến thể cho một đòn: ~40% giữ đòn gốc, còn lại lấy ngẫu nhiên biến thể hợp nhóm vũ khí
export function pickVar(pose, hand, rnd) {
  // phong cách chân thực: bỏ các biến thể nhào lộn/xoay vòng kiểu hoạt hình (trừ đòn xoay vốn là chiêu xoay người)
  const L = (VARS[pose] || []).filter((x) => (x.g === 'all' || (hand ? x.g === 'hand' : x.g === 'wpn')) && !x.rot && (!x.tw || pose === 'spin') && x.hop <= 30);
  if (!L.length || rnd < 0.4) return null;
  return L[Math.floor((rnd - 0.4) / 0.6 * L.length) % L.length];
}
