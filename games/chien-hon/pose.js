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
  hit:      P([-16, 20, 22, 118, -14, 66, 20, -10, -26, -46, 7, 78, 0]),   // trúng đòn: đầu giật ngửa, vai bị đẩy ra sau, tay trước bật lên che mặt, tay sau buông giữ thăng bằng, gối chùng    // trúng đòn: đầu giật ngửa, vai bật ra sau, tay rời thế thủ
  kneel:    P([24, -4, 50, 70, 22, 74, 86, -6, -24, -98, 20, 110, 0]),     // quỳ một gối chống dậy
  tuck:     P([12, 2, 54, 132, 30, 116, 104, -6, 56, -36, 0, 128, 0]),     // đỉnh cú nhảy: co gối
  stagger:  P([-22, 24, 40, 138, -34, 24, 24, -6, -26, -44, 8, 76, 0]),    // loạng choạng: ngả ra sau, tay trước co lên che, tay sau dang lấy thăng bằng    // loạng choạng: ngả ra sau, tay vung lấy thăng bằng, chân trước nhấc
  hitGut:   P([28, -16, 12, 120, 4, 112, 30, -12, -22, -40, 10, 66, 0]),   // trúng bụng: gập người, tay ôm bụng
  hitLow:   P([22, -8, 66, 124, -30, 18, -2, -50, -16, -32, 14, 92, 0]),  // bị quét/chém thấp: chân trước bị hất ra sau, gối khuỵu, thân chúi tới, tay dang giữ thăng bằng
  hitBack:  P([20, -18, -8, 64, -26, 40, 36, -4, -24, -42, 8, 60, 0]),     // trúng sau lưng: bị đẩy chúi tới, đầu gập, tay văng ra sau    // trúng bụng: gập người, tay ôm bụng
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
  // thế thủ riêng: dao găm cầm ngược (lưỡi nằm dọc cẳng tay), đại kiếm hai tay dựng đứng trước vai, roi thả lỏng, quạt che mặt, côn nhị khúc gác vai, súng dài áp vai ngắm
  guardDagger:P([10, -4, 40, 136, 30, 150, 24, -6, -22, -34, 7, -40, 0]),
  guardGreat:P([6, -2, 26, 150, 16, 142, 28, -6, -24, -38, 8, 168, 0]),
  guardWhip:P([8, -2, 30, 118, 24, 150, 24, -6, -22, -34, 5, 40, 0]),
  guardFan: P([6, -4, 40, 156, -24, 34, 24, -6, -22, -34, 6, 172, 0]),
  guardNun: P([10, -4, 34, 168, 26, 150, 24, -6, -22, -34, 6, 228, 0]),
  guardRifle:P([6, 8, -10, 140, 50, 100, 22, -6, -20, -32, 4, 90, 0]),
  shootRifle:P([4, 10, -12, 138, 52, 98, 22, -6, -20, -32, 4, 90, 0]),
  // gạt đỡ hoàn hảo: cổ tay hất vũ khí đối thủ lệch lên-ra ngoài, vai mở, chân trước nhích tới sẵn phản đòn
  parry:    P([4, 0, 82, 196, 58, 150, 34, -6, -30, -44, 10, 214, 0]),
  // phá thủ: lực đòn bật tung hai tay ra, ngửa người, chân trước nhấc → rồi gục, tay buông, thở dốc
  guardBreak:P([-24, 24, 112, 150, -40, -18, 22, 8, -36, -60, 4, 204, 0]),
  dazed:    P([18, 20, 28, 56, 18, 50, 30, -8, -26, -44, 14, 36, 0]),
  // đập tường: lưng dán vào tường, tay văng ra sau, đầu giật ngửa
  wallSplat:P([-30, 30, 140, 168, -150, -110, 20, 14, 8, 2, 0, 206, 0]),
  // nhảy qua đầu đối thủ: co gối sát ngực (lộn người theo quỹ đạo)
  jumpOver: P([30, 10, 64, 150, 40, 140, 118, 0, 100, -20, 0, 130, 0]),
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
    smash: T3([-22, -8, 166, 206, 158, 200, 18, -8, -24, -36, 2, 244, 0], [32, 10, 70, 76, 62, 72, 62, 4, -42, -48, 24, 48, 0], [38, 12, 50, 58, 44, 54, 64, 6, -44, -50, 26, 36, 0]),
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
// dao găm (cầm ngược): đâm bổ kiểu cán dao trên nắm tay, rạch ngược bằng mu tay, đâm thấp vào bụng – nhanh, gọn, sát người
STYLE.dagger = {
  slashDown: T3([-6, -6, 150, 190, 40, 140, 22, -8, -24, -36, 6, 28, 0], [22, 6, 80, 82, 10, 120, 50, 0, -38, -44, 14, 62, 0], [28, 8, 50, 52, 0, 110, 54, 2, -40, -46, 16, 18, 0]),
  slashUp: T3([6, 0, 30, 150, 40, 150, 24, -8, -24, -36, 7, -64, 0], [18, -2, 96, 110, -10, 60, 46, -2, -36, -44, 12, 24, 0], [24, -4, 110, 140, -20, 50, 48, -2, -38, -46, 13, 64, 0]),
  thrust: T3([-4, 0, -10, 100, 40, 150, 22, -8, -24, -36, 8, -30, 0], [24, -4, 72, 84, 10, 140, 54, 0, -40, -46, 16, 44, 0], [26, -4, 76, 88, 6, 140, 56, 2, -42, -48, 17, 50, 0]),
  uppercut: T3([24, 6, 4, 50, 32, 150, 46, -14, -26, -52, 22, -30, 0], [-4, -10, 108, 156, 22, 150, 28, -4, -22, -36, -2, 96, 0], [-8, -12, 118, 168, 18, 146, 26, -4, -20, -34, -4, 120, 0])
};
// đại kiếm / kiếm cưa: hai tay, đà rất dài, hông xoay hết cỡ, khuỵu gối khi chém hết lực
STYLE.great = {
  slashDown: T3([-14, -6, 160, 214, 150, 200, 20, -8, -24, -38, 6, 244, 0], [26, 6, 84, 92, 76, 86, 56, 2, -40, -46, 18, 64, 0], [34, 10, 48, 54, 42, 48, 60, 4, -42, -48, 22, 14, 0]),
  slashUp: T3([24, 6, -10, 30, -14, 26, 46, -14, -26, -52, 18, -44, 0], [0, -6, 110, 130, 100, 124, 40, -6, -32, -44, 6, 136, 0], [-8, -10, 134, 160, 124, 154, 38, -6, -30, -42, 4, 168, 0]),
  thrust: T3([-8, 0, 6, 86, -10, 70, 22, -8, -24, -38, 8, 92, 0], [20, -2, 80, 88, 56, 86, 54, 2, -40, -46, 16, 90, 0], [22, -2, 82, 88, 58, 86, 56, 2, -42, -48, 17, 90, 0]),
  smash: STYLE.heavy.smash
};
// roi / liềm xích: vung tay qua vai cho roi duỗi ra sau → quất bật cổ tay, đầu roi nổ phía trước; xích xoay trên đầu
STYLE.whip = {
  lash: T3([-14, -6, 160, 214, 40, 130, 18, -8, -24, -36, 5, 250, 0], [18, 2, 90, 88, -10, 50, 46, -2, -34, -44, 10, 92, 0], [22, 4, 64, 62, -20, 40, 48, 0, -36, -46, 11, 66, 0]),
  uppercut: T3([20, 4, -20, 10, 30, 140, 42, -12, -26, -50, 14, -40, 0], [-4, -8, 120, 140, 10, 120, 30, -4, -24, -36, 2, 150, 0], [-8, -10, 140, 160, 10, 120, 28, -4, -22, -34, 0, 170, 0]),
  spin: T3([-6, -4, 150, 170, 30, 140, 22, -8, -26, -40, 8, -60, 0], [18, 2, 116, 126, -10, 60, 50, 0, -38, -44, 14, 100, 0], [22, 2, 100, 110, -20, 50, 52, 0, -40, -46, 15, 60, 0])
};
// quạt chiến: lướt như múa – tay quạt vẽ vòng cung, tay sau dang ra giữ thăng bằng, xoay người theo nhát quạt
STYLE.fan = {
  slashDown: T3([-10, -4, 150, 200, -30, 20, 20, -8, -24, -36, 6, 220, 0], [20, 2, 92, 96, -40, 0, 48, 0, -36, -42, 12, 92, 0], [26, 4, 60, 64, -44, -10, 52, 0, -38, -44, 13, 40, 0]),
  slashUp: T3([14, 4, 10, 60, -20, 30, 40, -12, -26, -50, 12, -20, 0], [2, -6, 110, 140, -40, 10, 38, -6, -30, -42, 6, 140, 0], [-4, -8, 130, 165, -44, 0, 36, -6, -30, -42, 4, 170, 0]),
  spin: T3([-6, -2, 40, 110, -40, 10, 22, -8, -26, -40, 8, -60, 0], [18, 2, 96, 100, -50, -10, 50, 0, -38, -44, 14, 96, 0], [22, 2, 80, 84, -50, -10, 52, 0, -40, -46, 15, 40, 0]),
  uppercut: T3([20, 6, 0, 40, -20, 30, 44, -14, -26, -52, 18, -30, 0], [-2, -8, 116, 150, -40, 10, 30, -4, -24, -36, 2, 150, 0], [-6, -10, 136, 170, -44, 0, 28, -4, -22, -34, 0, 172, 0])
};
// côn nhị khúc: quất từ vai xuống rồi bắt côn dưới nách; hất lên rồi bắt qua vai (vòng số 8)
STYLE.nun = {
  slashDown: T3([-10, -4, 160, 220, 30, 140, 20, -8, -24, -36, 6, 250, 0], [20, 2, 92, 90, 10, 130, 46, -2, -36, -42, 12, 92, 0], [24, 4, 30, 140, 20, 140, 46, -2, -36, -44, 12, -140, 0]),
  slashUp: T3([14, 4, 0, 40, 30, 150, 40, -12, -26, -50, 12, -30, 0], [2, -6, 120, 150, 20, 140, 38, -6, -30, -42, 6, 140, 0], [-4, -8, 150, 200, 20, 140, 36, -6, -30, -42, 4, 240, 0]),
  spin: T3([-6, -2, 60, 160, 20, 140, 22, -8, -26, -40, 8, 200, 0], [18, 2, 96, 100, 0, 120, 50, 0, -38, -44, 14, 92, 0], [22, 2, 40, 140, 10, 130, 52, 0, -40, -46, 15, -130, 0]),
  uppercut: T3([24, 8, 8, 58, 34, 152, 48, -14, -26, -54, 22, -20, 0], [-4, -10, 112, 168, 24, 152, 28, -4, -22, -36, -2, 160, 0], [-8, -12, 120, 174, 20, 150, 26, -4, -20, -34, -4, 236, 0])
};
// đao phay: một tay, giơ cao qua vai, bổ chặt dồn cả vai xuống
STYLE.cleaver = {
  slashDown: T3([-14, -6, 160, 230, 50, 120, 18, -8, -22, -34, 6, 250, 0], [26, 6, 86, 86, -14, 40, 54, 2, -40, -46, 16, 70, 0], [32, 8, 46, 50, -30, 20, 58, 4, -42, -48, 18, 14, 0])
};
STYLE.twin = STYLE.claw; STYLE.gaunt = STYLE.fist; STYLE.tonfa = STYLE.fist;
// ======================= đợt 8: dựng lại thế thủ & đòn theo võ thật (IK) =======================
// Thay vì gõ tay từng góc khớp, mỗi tư thế khai báo VỊ TRÍ bàn tay (so với khớp hông, x tới trước, y hướng lên), góc vũ khí,
// vị trí bàn chân và độ hạ hông → IK hai đoạn suy ra góc vai/khuỷu/đùi/gối. Nhờ vậy tay luôn tới đúng chỗ (chuôi trước rốn,
// tay trên đầu, duỗi hết tầm…), chân luôn chạm đất, và các khung nối nhau đúng chiều vung.
// Tham chiếu: kiếm đạo (chūdan, jōdan, hassō, kesa-giri chéo xuống, kiri-age hất lên, tsuki đâm), kiếm Âu (langort / pflug, chém bổ chéo một tay),
// thương/côn (đâm bằng hông, tay sau đẩy cán), quyền anh/kickboxing (jab, cross xoay hông, móc), vũ khí nặng (vác vai, dồn toàn thân, khuỵu đỡ lực).
const NA = (a, h) => a - 360 * Math.round((a - h) / 360);
const cl1 = (x) => (x < -1 ? -1 : x > 1 ? 1 : x);
// IK tay: vai (sx,sy) → bàn tay (tx,ty) toạ độ màn hình (y xuống); flip: khuỷu phía còn lại. Trả [góc cánh tay, góc cẳng tay] (độ tuyệt đối)
function armIK(sx, sy, tx, ty, flip, h) {
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 1; const dc = Math.min(56.6, Math.max(6, d)); dx *= dc / d; dy *= dc / d; d = dc;
  const base = Math.atan2(dx, dy) / R, al = Math.acos(cl1((900 + d * d - 729) / (60 * d))) / R;
  // khuỷu chỉ gập một chiều (cẳng tay xoay về phía trước-trên so với cánh tay): chọn nghiệm có góc gập dương
  const bend = (u) => { const ex = sx + Math.sin(u * R) * 30, ey = sy + Math.cos(u * R) * 30, fo = Math.atan2(sx + dx - ex, sy + dy - ey) / R; return NA(fo - u, 0); };
  let u = bend(base + al) >= bend(base - al) ? base + al : base - al; if (flip) u = u === base + al ? base - al : base + al;
  const ex = sx + Math.sin(u * R) * 30, ey = sy + Math.cos(u * R) * 30, fo = Math.atan2(sx + dx - ex, sy + dy - ey) / R;
  const U = NA(u, h == null ? 90 : h); return [U, NA(fo, U)];
}
// IK chân (gối gập về trước): bàn chân (x, y) so với khớp hông, y xuống
function legA(x, y) { const d = Math.min(79.2, Math.hypot(x, y)), al = Math.atan2(x, y) / R, be = Math.acos(d / 80) / R; return [al + be, al - be]; }
// B(o): l nghiêng thân · h đầu · f/b: bàn tay trước/sau [x, y] so với hông (y lên) · b: 'two' = tay sau ôm cán phía sau tay trước (o.go: khoảng cách)
// w góc vũ khí ('rev' = dao cầm ngược: lưỡi nằm dọc cẳng tay) · ft/bt: bàn chân trước/sau (x so với hông) · hd hạ hông · fy/by nhấc bàn chân · fe/be lật khuỷu
function B(o) {
  const p = new Float32Array(N), l = o.l || 0, hd = o.hd == null ? 6 : o.hd, H = 80 - hd;
  p[0] = l; p[1] = o.h || 0; p[10] = hd; p[12] = o.r || 0;
  const sl = Math.sin(l * R) * LEN.torso, cy = Math.cos(l * R) * LEN.torso, hipY = -H; // toạ độ màn hình, gót ở y=0
  const nX = sl, nY = hipY - cy, sfX = nX + 2, sfY = nY + 4, sbX = nX - 3, sbY = nY + 3;
  const F = o.f || [30, 30]; const fa = armIK(sfX, sfY, F[0], hipY - F[1], o.fe, o.fh); p[2] = fa[0]; p[3] = fa[1];
  let w = o.w == null ? 120 : o.w; if (w === 'rev') w = fa[1] - 168 + (o.wr || 0); p[11] = w;
  let Bk = o.b || [10, 24]; if (Bk === 'two') { const g = o.go == null ? 15 : o.go; Bk = [F[0] - Math.sin(w * R) * g, F[1] + Math.cos(w * R) * g]; }
  const ba = armIK(sbX, sbY, Bk[0], hipY - Bk[1], o.be, o.bh); p[4] = ba[0]; p[5] = ba[1];
  if (o.lg) { p[6] = o.lg[0]; p[7] = o.lg[1]; p[8] = o.lg[2]; p[9] = o.lg[3]; }
  else { const a = legA((o.ft == null ? 26 : o.ft) - 3, H - (o.fy || 0)), b = legA((o.bt == null ? -32 : o.bt) + 3, H - (o.by || 0)); p[6] = a[0]; p[7] = a[1]; p[8] = b[0]; p[9] = b[1]; }
  return p;
}
const B3 = (a, b, c) => [B(a), B(b), B(c)];
const two = (o) => ({ ...o, b: 'two' });
// ---------------- thế thủ ----------------
// kiếm một tay (langort/ochs thấp): chuôi trước ngực, mũi chĩa mặt đối thủ, tay sau khép trước bụng – không dựng kiếm trước mặt
POSE.guard = B({ l: 8, h: -2, f: [44, 31], b: [17, 33], w: 112, ft: 26, bt: -32, hd: 7 });
// đao hai tay chūdan: chuôi cách rốn một nắm tay, mũi ngang cổ họng đối thủ
POSE.guardKatana = B(two({ l: 6, h: -2, f: [42, 22], w: 124, ft: 27, bt: -33, hd: 8, go: 17 }));
// đại kiếm (pflug thấp): chuôi trước hông, lưỡi chếch lên – sức nặng dồn xuống chân
POSE.guardGreat = B(two({ l: 8, h: -2, f: [34, 20], w: 136, ft: 29, bt: -35, hd: 10, go: 22 }));
// vũ khí nặng: vác cán trên vai, đầu búa sau gáy (nghỉ tay giữa các đòn – nhìn rõ sức nặng)
POSE.guardHeavy = B(two({ l: 6, h: -2, f: [25, 38], w: 236, ft: 28, bt: -34, hd: 9, go: 25 }));
// rìu/chuỳ cán ngắn: vác vai một tay (tay giữ đuôi cán trước ngực), tay kia thả lỏng trước bụng
POSE.guardHeavy1 = B({ l: 6, h: -2, f: [23, 44], b: [12, 9], w: 246, ft: 28, bt: -34, hd: 9 });
// cán dài: tay trước giữ cán trước hông, mũi chĩa ngực đối thủ, chuôi tì hông sau
POSE.guardPole = B(two({ l: 6, h: -2, f: [38, 22], w: 97, ft: 28, bt: -36, hd: 8, go: 50 }));
// lưỡi hái (đợt 24): cán chếch lên trước, tay trước ngang ngực, lưỡi ở trên rủ ra trước – sẵn kéo lưỡi về (không chĩa cán như giáo)
POSE.guardScythe = B(two({ l: 6, h: -2, f: [34, 34], w: 130, ft: 28, bt: -36, hd: 8, go: 46 }));
// côn/gậy dài cầm giữa: hai tay cách hơn vai, gậy chéo trước người, đầu trước chếch lên
POSE.guardStaff = B(two({ l: 6, h: -2, f: [34, 30], w: 116, ft: 28, bt: -36, hd: 8, go: 52 }));
// khiên: khiên đẩy trước ngực, kiếm đặt trên mép khiên chĩa tới
POSE.guardShield = B({ l: 8, h: -2, f: [24, 34], b: [36, 34], w: 112, ft: 26, bt: -32, hd: 8 });
// tay không (kickboxing): tay trước ngang mắt hơi đưa ra, tay sau áp cằm, khuỷu khép che sườn, cằm cúi
POSE.guardFist = B({ l: 10, h: -6, f: [32, 58], b: [22, 54], w: 120, ft: 25, bt: -31, hd: 8 });
// dao găm cầm ngược: tay trước đưa ngang vai, lưỡi nằm dọc cẳng tay; tay sau che ngực
POSE.guardDagger = B({ l: 12, h: -4, f: [32, 46], b: [18, 36], w: 'rev', ft: 26, bt: -32, hd: 9 });
// roi: tay cầm thả thấp trước hông, roi buông xuống đất
POSE.guardWhip = B({ l: 6, h: -2, f: [26, 14], b: [12, 26], w: 36, ft: 26, bt: -32, hd: 6 });
// quạt chiến: quạt mở chéo trước ngực, tay sau thả sau lưng
POSE.guardFan = B({ l: 6, h: -4, f: [32, 40], b: [-14, 10], w: 134, ft: 25, bt: -31, hd: 6 });
// kiếm liễu (fencing): đứng nghiêng, tay kiếm duỗi gần thẳng, mũi ngang mắt; tay sau giơ cong sau đầu giữ thăng bằng
STYLE.rapier.guard = B({ l: 2, h: -4, f: [44, 42], b: [-20, 50], w: 98, ft: 32, bt: -32, hd: 10 });
// ---------------- mang vũ khí ngoài trận / đi dò (đợt 13): như người thật đi đường ----------------
// kiếm/đao một tay buông thấp cạnh đùi, mũi chúc trước; đao Nhật cầm một tay hạ mũi; đại kiếm gác vai (sống lưỡi tì vai); búa/rìu vác vai một tay;
// giáo/côn dựng gần thẳng đứng cạnh người, tay nắm ngang ngực; dao găm cầm ngược áp cẳng tay; tay rảnh buông thõng (đung đưa theo bước ở gaitArms)
export const CARRYP = {
  one: B({ l: 2, h: 0, f: [9, -2], b: [0, -5], w: 46, ft: 26, bt: -32, hd: 6 }),
  katana: B({ l: 2, h: 0, f: [10, -1], b: [0, -5], w: 58, ft: 26, bt: -32, hd: 6 }),
  dagger: B({ l: 2, h: 0, f: [8, -1], b: [0, -5], w: 'rev', ft: 26, bt: -32, hd: 6 }),
  great: B({ l: 2, h: 0, f: [22, 42], b: [0, -5], w: 240, ft: 26, bt: -32, hd: 6 }),
  heavy: B({ l: 3, h: 0, f: [23, 44], b: [0, -5], w: 246, ft: 26, bt: -32, hd: 6 }),
  pole: B({ l: 2, h: 0, f: [15, 27], b: [0, -5], w: 172, ft: 26, bt: -32, hd: 6 }),
  shield: B({ l: 2, h: 0, f: [9, -2], b: [12, 8], w: 46, ft: 26, bt: -32, hd: 6 }),
  twin: B({ l: 2, h: 0, f: [9, -2], b: [4, -4], w: 40, ft: 26, bt: -32, hd: 6 }),
  limp: B({ l: 2, h: 0, f: [9, -1], b: [0, -5], w: 14, ft: 26, bt: -32, hd: 6 })
};
// ---------------- kiếm một tay (mặc định) ----------------
// chém bổ chéo: kiếm vòng qua vai sau, ngả người → bước dồn, hông xoay, lưỡi đi chéo từ vai đối thủ xuống → kết thúc thấp trước hông, tay sau rút về hông
POSE.slashDown = B3({ l: -8, h: -4, f: [-4, 74], b: [24, 32], w: 230, ft: 24, bt: -30, hd: 5 },
  { l: 20, h: 4, f: [70, 44], b: [-24, 22], w: 100, ft: 44, bt: -38, hd: 15 },
  { l: 28, h: 6, f: [48, 8], b: [-32, 16], w: 26, ft: 46, bt: -40, hd: 17 });
// chém hất (kiri-age): lưỡi hạ sau hông sau, khom gối → bung hông, lưỡi đi chéo lên qua thân → dừng cao trước mặt
POSE.slashUp = B3({ l: 16, h: 2, f: [-4, 4], b: [22, 30], w: -40, ft: 30, bt: -34, hd: 14 },
  { l: 4, h: -4, f: [58, 40], b: [-24, 24], w: 118, ft: 38, bt: -36, hd: 9 },
  { l: -2, h: -8, f: [44, 70], b: [-30, 28], w: 146, ft: 38, bt: -36, hd: 7 });
// đâm: rút chuôi về sát hông, trọng tâm dồn chân sau → bước lunge, duỗi thẳng tay, vai đổ theo
POSE.thrust = B3({ l: -4, h: 0, f: [4, 30], b: [18, 34], w: 92, ft: 24, bt: -28, hd: 7 },
  { l: 22, h: -2, f: [86, 46], b: [-34, 26], w: 90, ft: 48, bt: -44, hd: 20 },
  { l: 25, h: -2, f: [90, 45], b: [-38, 24], w: 90, ft: 49, bt: -45, hd: 21 });
// chém ngang toàn thân: lưỡi vòng ra sau ngang vai, vặn người → quét qua trước ngang ngực → đi tiếp
POSE.spin = B3({ l: -6, h: -2, f: [-16, 46], b: [24, 36], w: 258, ft: 26, bt: -34, hd: 8 },
  { l: 18, h: 2, f: [66, 44], b: [-28, 24], w: 94, ft: 44, bt: -38, hd: 14 },
  { l: 22, h: 2, f: [44, 34], b: [-34, 20], w: 58, ft: 46, bt: -40, hd: 15 });
// bổ nặng một tay: giơ kiếm cao sau đầu, ưỡn lưng → bước dài, bổ thẳng xuống bằng cả vai, gối trước khuỵu đón lực
POSE.smash = B3({ l: -14, h: -6, f: [-8, 80], b: [26, 40], w: 214, ft: 22, bt: -30, hd: 4 },
  { l: 26, h: 6, f: [66, 36], b: [-28, 16], w: 96, ft: 48, bt: -42, hd: 19 },
  { l: 34, h: 8, f: [46, 0], b: [-32, 12], w: 22, ft: 50, bt: -44, hd: 21 });
// ---------------- đao hai tay (kenjutsu) ----------------
STYLE.katana = {
  // kesa-giri: từ jōdan (đao trên đầu) → chéo xuống qua vai đối thủ → kết thúc gedan (mũi thấp trước gối)
  slashDown: B3(two({ l: -6, h: -4, f: [4, 80], w: 212, ft: 24, bt: -32, hd: 6 }), two({ l: 22, h: 4, f: [62, 40], w: 102, ft: 46, bt: -38, hd: 16 }), two({ l: 28, h: 6, f: [44, 6], w: 30, ft: 48, bt: -40, hd: 18 })),
  // kiri-age: từ waki-gamae (đao hạ sau hông, mũi chĩa ra sau) → hất chéo lên
  slashUp: B3(two({ l: 18, h: 2, f: [-2, 6], w: -38, ft: 30, bt: -34, hd: 15 }), two({ l: 2, h: -4, f: [54, 42], w: 122, ft: 38, bt: -36, hd: 9 }), two({ l: -4, h: -8, f: [40, 68], w: 146, ft: 38, bt: -36, hd: 7 })),
  // morote-zuki: hai tay đẩy chuôi thẳng tới bằng hông, bước dài
  thrust: B3(two({ l: -4, h: 0, f: [16, 24], w: 96, ft: 25, bt: -30, hd: 8 }), two({ l: 20, h: -2, f: [68, 40], w: 90, ft: 48, bt: -44, hd: 20 }), two({ l: 22, h: -2, f: [72, 40], w: 90, ft: 49, bt: -45, hd: 21 })),
  // dō-giri / yoko: kéo đao ngang ra sau vai → chém ngang ngang bụng → đi tiếp
  spin: B3(two({ l: -4, h: -2, f: [-8, 44], w: 250, ft: 26, bt: -34, hd: 8 }), two({ l: 18, h: 2, f: [62, 34], w: 96, ft: 44, bt: -38, hd: 14 }), two({ l: 22, h: 2, f: [46, 26], w: 58, ft: 46, bt: -40, hd: 15 })),
  // gyaku kesa mạnh (đòn nặng): ngồi thấp, đao sau hông → bung cả người chém ngược lên quá đầu
  uppercut: B3(two({ l: 24, h: 6, f: [-6, -2], w: -40, ft: 34, bt: -36, hd: 20 }), two({ l: -4, h: -8, f: [52, 56], w: 140, ft: 30, bt: -32, hd: 4 }), two({ l: -8, h: -10, f: [40, 78], w: 152, ft: 28, bt: -30, hd: 2 }))
};
// ---------------- đại kiếm ----------------
STYLE.great = {
  slashDown: B3(two({ l: -14, h: -6, f: [-12, 62], w: 252, ft: 24, bt: -32, hd: 7 }), two({ l: 26, h: 6, f: [58, 36], w: 104, ft: 50, bt: -42, hd: 20 }), two({ l: 34, h: 10, f: [40, 0], w: 26, ft: 52, bt: -44, hd: 22 })),
  slashUp: B3(two({ l: 24, h: 6, f: [-8, -2], w: -46, ft: 34, bt: -36, hd: 20 }), two({ l: 0, h: -6, f: [52, 42], w: 126, ft: 38, bt: -36, hd: 9 }), two({ l: -8, h: -10, f: [36, 70], w: 150, ft: 36, bt: -34, hd: 5 })),
  thrust: B3(two({ l: -6, h: 0, f: [8, 22], w: 94, ft: 26, bt: -32, hd: 9 }), two({ l: 20, h: -2, f: [62, 38], w: 90, ft: 48, bt: -44, hd: 20 }), two({ l: 22, h: -2, f: [66, 38], w: 90, ft: 49, bt: -45, hd: 21 }))
};
// ---------------- vũ khí nặng (búa, rìu, chùy, gậy, mỏ neo): dồn toàn thân ----------------
STYLE.heavy = {
  // bổ thẳng: nhấc khỏi vai lên quá đầu, ưỡn lưng, gót sau nhón → nện xuống, khuỵu gối trước, thân gập theo → đầu búa chạm đất, gượng giữ
  smash: B3(two({ l: -22, h: -10, f: [-10, 86], w: 294, ft: 22, bt: -30, hd: 3, by: 4, go: 22 }), two({ l: 32, h: 10, f: [58, 20], w: 72, ft: 52, bt: -42, hd: 22 }), two({ l: 40, h: 12, f: [44, -6], w: 34, ft: 54, bt: -44, hd: 24 })),
  // phạt chéo: kéo đầu búa từ vai ra sau, xoay vai → vung chéo xuống qua thân đối thủ → đà kéo đầu búa xuống trước hông
  slashDown: B3(two({ l: -14, h: -4, f: [-14, 56], w: 252, ft: 24, bt: -32, hd: 6 }), two({ l: 22, h: 4, f: [58, 30], w: 98, ft: 48, bt: -40, hd: 16 }), two({ l: 32, h: 8, f: [36, -2], w: 26, ft: 50, bt: -42, hd: 19 })),
  // hất ngược: thả đầu búa ra sau hông, khom gối → bung hông, vung chéo lên trước ngực
  slashUp: B3(two({ l: 26, h: 6, f: [-10, -6], w: -38, ft: 32, bt: -36, hd: 20 }), two({ l: -2, h: -6, f: [52, 40], w: 128, ft: 38, bt: -36, hd: 9 }), two({ l: -10, h: -8, f: [38, 66], w: 144, ft: 36, bt: -34, hd: 6 }))
};
STYLE.great.smash = STYLE.heavy.smash;
// ---------------- cán dài (giáo, côn, đinh ba, đao cán dài, lưỡi hái) ----------------
STYLE.pole = {
  // đâm: kéo cán về hông sau, trọng tâm lùi → chân sau đạp, hông xoay, tay sau đẩy cán trượt qua tay trước
  thrust: B3(two({ l: -6, h: 0, f: [6, 18], w: 94, ft: 26, bt: -30, hd: 8, go: 30 }), two({ l: 22, h: -2, f: [60, 30], w: 90, ft: 50, bt: -46, hd: 21, go: 22 }), two({ l: 24, h: -2, f: [64, 30], w: 90, ft: 51, bt: -47, hd: 22, go: 22 })),
  // bổ cán: hai tay đưa cán lên trên đầu → bổ xuống vai đối thủ, cán dừng chéo trước người (không cắm đất)
  slashDown: B3(two({ l: -10, h: -6, f: [8, 76], w: 222, ft: 24, bt: -32, hd: 6, go: 24 }), two({ l: 22, h: 4, f: [56, 34], w: 100, ft: 46, bt: -40, hd: 17, go: 24 }), two({ l: 28, h: 6, f: [42, 10], w: 52, ft: 48, bt: -42, hd: 19, go: 24 })),
  // quay cán hai tay: đảo cán ra sau (mũi sau lưng) → lật qua đầu quét xuống trước → đi tiếp chéo xuống
  spin: B3(two({ l: -6, h: -2, f: [14, 34], w: -74, ft: 26, bt: -34, hd: 8, go: 26 }), two({ l: 18, h: 2, f: [52, 38], w: -262, ft: 44, bt: -38, hd: 14, go: 26 }), two({ l: 22, h: 2, f: [42, 28], w: -294, ft: 46, bt: -40, hd: 15, go: 26 })),
  // hất cán: ngồi thấp, mũi sau hông → bật lên, cán vạch chéo lên
  uppercut: B3(two({ l: 24, h: 6, f: [4, 0], w: -30, ft: 34, bt: -36, hd: 20, go: 26 }), two({ l: -4, h: -8, f: [48, 52], w: 146, ft: 30, bt: -32, hd: 4, go: 26 }), two({ l: -8, h: -10, f: [40, 66], w: 150, ft: 28, bt: -30, hd: 2, go: 26 })),
  smash: B3(two({ l: -16, h: -6, f: [4, 80], w: 224, ft: 22, bt: -30, hd: 4, go: 24 }), two({ l: 30, h: 8, f: [54, 22], w: 80, ft: 50, bt: -42, hd: 21, go: 24 }), two({ l: 34, h: 10, f: [42, 2], w: 50, ft: 52, bt: -44, hd: 22, go: 24 }))
};
// ---------------- kiếm liễu: lunge kiếm thuật – chân trước bước xa, chân sau duỗi thẳng, tay sau hất ra sau ----------------
STYLE.rapier.thrust = B3({ l: 0, h: -2, f: [30, 40], b: [-20, 50], w: 96, ft: 30, bt: -30, hd: 10 },
  { l: 14, h: -2, f: [94, 46], b: [-40, 18], w: 90, ft: 56, bt: -50, hd: 24 },
  { l: 15, h: -2, f: [96, 46], b: [-42, 16], w: 90, ft: 57, bt: -51, hd: 25 });
// ---------------- dao găm cầm ngược: đâm bổ kiểu cán trên nắm tay, rạch bằng sống tay, đâm thấp vào bụng ----------------
STYLE.dagger = {
  slashDown: B3({ l: -4, h: -6, f: [10, 74], b: [24, 36], w: 'rev', ft: 24, bt: -30, hd: 6 }, { l: 22, h: 6, f: [56, 40], b: [10, 28], w: 26, ft: 46, bt: -38, hd: 15 }, { l: 28, h: 8, f: [42, 14], b: [6, 24], w: 4, ft: 48, bt: -40, hd: 17 }),
  slashUp: B3({ l: 10, h: 0, f: [14, 24], b: [22, 40], w: 'rev', ft: 26, bt: -32, hd: 9 }, { l: 18, h: -2, f: [54, 48], b: [-6, 26], w: 'rev', wr: 30, ft: 44, bt: -36, hd: 13 }, { l: 22, h: -4, f: [40, 66], b: [-10, 24], w: 'rev', wr: 30, ft: 46, bt: -38, hd: 14 }),
  thrust: B3({ l: -4, h: 0, f: [4, 22], b: [22, 40], w: 'rev', ft: 24, bt: -30, hd: 8 }, { l: 24, h: -4, f: [58, 28], b: [8, 34], w: 60, ft: 48, bt: -40, hd: 17 }, { l: 26, h: -4, f: [60, 26], b: [6, 34], w: 56, ft: 49, bt: -41, hd: 18 }),
  uppercut: B3({ l: 24, h: 6, f: [6, 0], b: [20, 36], w: 'rev', ft: 32, bt: -36, hd: 20 }, { l: -4, h: -10, f: [46, 62], b: [12, 36], w: 96, ft: 30, bt: -32, hd: 4 }, { l: -8, h: -12, f: [36, 76], b: [10, 36], w: 120, ft: 28, bt: -30, hd: 2 })
};
// ---------------- móng / song đao / katar: hai tay luân phiên, người vặn theo tay ra đòn ----------------
STYLE.claw = {
  slashDown: B3({ l: -6, h: -2, f: [0, 72], b: [24, 36], w: 206, ft: 24, bt: -30, hd: 6 }, { l: 20, h: 2, f: [60, 38], b: [12, 30], w: 96, ft: 44, bt: -36, hd: 13 }, { l: 26, h: 4, f: [42, 8], b: [8, 28], w: 34, ft: 46, bt: -38, hd: 15 }),
  slashUp: B3({ l: 10, h: 0, f: [28, 40], b: [-14, 6], w: 120, ft: 26, bt: -32, hd: 10 }, { l: 22, h: 2, f: [18, 30], b: [54, 42], w: 120, ft: 44, bt: -36, hd: 13 }, { l: 28, h: 4, f: [16, 28], b: [40, 64], w: 120, ft: 46, bt: -38, hd: 15 }),
  thrust: B3({ l: -6, h: 0, f: [4, 32], b: [22, 36], w: 92, ft: 24, bt: -30, hd: 8 }, { l: 22, h: -2, f: [70, 44], b: [12, 30], w: 90, ft: 46, bt: -40, hd: 16 }, { l: 24, h: -2, f: [72, 44], b: [10, 30], w: 90, ft: 47, bt: -41, hd: 17 })
};
STYLE.twin = STYLE.claw;
// ---------------- kiếm + khiên: khiên luôn chắn trước ngực khi chém ----------------
STYLE.shield = {
  slashDown: B3({ l: -8, h: -4, f: [-4, 74], b: [38, 40], w: 232, ft: 24, bt: -30, hd: 5 }, { l: 22, h: 4, f: [66, 42], b: [32, 32], w: 100, ft: 44, bt: -38, hd: 15 }, { l: 28, h: 6, f: [48, 10], b: [30, 30], w: 28, ft: 46, bt: -40, hd: 17 }),
  slashUp: B3({ l: 14, h: 2, f: [-2, 4], b: [36, 34], w: -40, ft: 30, bt: -34, hd: 13 }, { l: 4, h: -4, f: [58, 40], b: [32, 34], w: 118, ft: 38, bt: -36, hd: 9 }, { l: -2, h: -8, f: [40, 74], b: [30, 36], w: 158, ft: 38, bt: -36, hd: 7 }),
  thrust: B3({ l: -4, h: 0, f: [2, 34], b: [38, 36], w: 92, ft: 24, bt: -30, hd: 7 }, { l: 20, h: -2, f: [84, 46], b: [34, 32], w: 90, ft: 46, bt: -42, hd: 18 }, { l: 22, h: -2, f: [86, 46], b: [32, 32], w: 90, ft: 47, bt: -43, hd: 19 }),
  kick: STYLE.shield.kick
};
// ---------------- roi: vung qua vai cho dây duỗi ra sau → quất bật cổ tay, đầu roi nổ phía trước ----------------
STYLE.whip.lash = B3({ l: -14, h: -6, f: [-6, 78], b: [18, 30], w: 250, ft: 22, bt: -30, hd: 5 }, { l: 18, h: 2, f: [60, 40], b: [-12, 22], w: 92, ft: 44, bt: -36, hd: 12 }, { l: 22, h: 4, f: [46, 22], b: [-14, 20], w: 64, ft: 46, bt: -38, hd: 13 });
// ---------------- đao phay: một tay, giơ cao qua vai, chặt dồn cả vai xuống ----------------
STYLE.cleaver.slashDown = B3({ l: -14, h: -6, f: [-8, 78], b: [24, 34], w: 226, ft: 22, bt: -30, hd: 5 }, { l: 26, h: 6, f: [64, 36], b: [-8, 18], w: 94, ft: 46, bt: -40, hd: 17 }, { l: 32, h: 8, f: [46, 2], b: [-12, 14], w: 22, ft: 48, bt: -42, hd: 19 });
// ---------------- tay không: cross xoay hông dồn gót sau, jab gọn trở về cằm ----------------
STYLE.fist.punch = B3({ l: 6, h: -6, f: [28, 56], b: [22, 54], w: 120, ft: 25, bt: -31, hd: 8 }, { l: 18, h: -4, f: [86, 56], b: [22, 56], w: 95, ft: 32, bt: -34, hd: 10 }, { l: 20, h: -4, f: [88, 56], b: [22, 56], w: 95, ft: 33, bt: -35, hd: 10 });
STYLE.fist.punch2 = B3({ l: 4, h: -6, f: [30, 58], b: [14, 50], w: 120, ft: 25, bt: -31, hd: 8 }, { l: 26, h: -6, f: [26, 60], b: [86, 54], w: 120, ft: 34, bt: -44, hd: 12, by: 3 }, { l: 28, h: -6, f: [24, 60], b: [88, 54], w: 120, ft: 35, bt: -45, hd: 12, by: 3 });
// đợt 14: jab bật ra – thu về cằm nhanh như lúc ra (theo đà = đã rút nửa đường, không treo tay ngoài); cross: gót sau xoay nhón, hông lật hết, tay trước kéo về che cằm
STYLE.fist.punch[2] = B({ l: 14, h: -5, f: [66, 57], b: [22, 55], w: 108, ft: 31, bt: -33, hd: 9 });
STYLE.fist.punch2[2] = B({ l: 22, h: -6, f: [24, 60], b: [68, 56], w: 120, ft: 34, bt: -43, hd: 11, by: 3 });
// móc ngược: hạ gối, vai trước chùng, nắm tay rơi xuống ngang sườn → đạp đất, hông bung, nắm tay đi lên dưới cằm đối thủ (khuỷu gập ~90°, không vươn thẳng lên trời) → gót sau nhón, nắm tay tới ngang mắt rồi thu
STYLE.fist.uppercut = B3({ l: 22, h: 6, f: [18, 26], b: [22, 52], w: 120, ft: 30, bt: -34, hd: 18 },
  { l: 0, h: -8, f: [44, 62], b: [18, 56], w: 120, ft: 31, bt: -33, hd: 4, by: 4 },
  { l: -4, h: -10, f: [36, 74], b: [16, 58], w: 120, ft: 30, bt: -32, hd: 2, by: 5 });
// đá thẳng (chuỗi tay không): co gối cao lên ngực → bật cẳng, ngả vai vừa phải (không ngửa người) → cẳng chân bắt đầu co về
STYLE.fist.kick = T3([-6, 0, 44, 156, 24, 150, 104, -14, -14, -26, 4, 120, 0], [-14, 4, 58, 154, 4, 124, 100, 96, -10, -20, -4, 120, 0], [-12, 3, 54, 154, 10, 130, 98, 64, -10, -22, -3, 120, 0]);
// ---------------- thế đỡ theo nhóm: chắn chéo, không dựng thẳng lưỡi trước mặt ----------------
export const BLOCK = {
  one: B({ l: -4, h: 4, f: [34, 58], b: [14, 40], w: 130, ft: 28, bt: -36, hd: 11 }),
  two: B(two({ l: -4, h: 4, f: [30, 52], w: 126, ft: 28, bt: -36, hd: 11, go: 18 })),
  heavy: B(two({ l: -2, h: 4, f: [32, 50], w: 128, ft: 28, bt: -36, hd: 12, go: 30 })),
  pole: B(two({ l: -4, h: 4, f: [34, 48], w: 132, ft: 28, bt: -36, hd: 11, go: 34 })),
  fist: B({ l: 4, h: 6, f: [24, 70], b: [18, 66], w: 120, ft: 26, bt: -34, hd: 11 }),
  shield: B({ l: 2, h: 4, f: [14, 36], b: [36, 46], w: 126, ft: 28, bt: -36, hd: 12 }),
  dagger: B({ l: 4, h: 4, f: [30, 62], b: [18, 50], w: 'rev', ft: 28, bt: -36, hd: 11 })
};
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
// 14 dạng chiêu (gen.js FORMS): mỗi dạng một thế võ riêng – [gom lực, xuất chiêu]
Object.assign(CAST, {
  // Cầu: một tay kéo cầu khí về sát tai, tay kia chĩa ngắm → đẩy chưởng một tay, tay ngắm rút về hông
  orb1: T2([-8, 2, -40, 120, 70, 92, 34, -8, -30, -46, 14, 120, 0], [20, -4, 90, 92, -30, 40, 54, 0, -44, -54, 16, 92, 0]),
  // Liên Hoàn Đạn: thủ quyền, tay trước thu về hông → hai tay luân phiên đâm chưởng (kênh)
  barrage: T2([2, 0, -24, 64, 82, 90, 30, -6, -30, -42, 12, 90, 0], [14, -2, 90, 92, -24, 64, 44, -4, -40, -50, 14, 92, 0]),
  // Phi Luân: ôm đĩa sát vai sau, vặn hông → quăng ngang như ném đĩa, tay sau vung ngược giữ thăng bằng
  disc: T2([-12, 4, 10, 168, -50, 10, 30, -8, -28, -44, 14, 160, 0], [22, -2, 94, 98, -56, -10, 50, -2, -42, -52, 14, 96, 0]),
  // Nguyệt Trảm: thủ đao giơ cao sau gáy → chém chéo xuống, bước dài, vầng trăng bay theo cạnh tay
  crescent: T2([-14, -6, 156, 214, 40, 120, 20, -8, -26, -40, 8, 220, 0], [28, 6, 62, 62, -36, 10, 58, 2, -44, -52, 20, 50, 0]),
  // Thần Chưởng: tấn mã thấp, hai tay ôm khí ở hông sau → đẩy song chưởng thẳng
  cannon: T2([-6, 4, -34, 60, -40, 54, 44, -14, -36, -52, 24, 60, 0], [12, -4, 88, 90, 84, 92, 56, -4, -50, -60, 22, 90, 0]),
  // Xung Kích: thu người như vận động viên chạy nước rút → vai trước húc tới
  rush: T2([26, 6, -30, 40, -50, 20, 64, -24, -40, -70, 30, 60, 0], [36, -10, 70, 100, -40, 10, 62, -6, -50, -60, 14, 90, 0]),
  // Thiên Trụ: tay chỉ thẳng lên trời gọi sấm → bổ tay xuống chỉ vào đối thủ, khuỵu gối
  pillar: T2([-4, -14, 176, 178, 40, 150, 24, -6, -24, -36, 4, 176, 0], [16, 0, 100, 100, 30, 140, 44, -6, -36, -50, 22, 96, 0]),
  // Bộc Phá: co người ôm ngực, gồng → bung toàn thân, hai tay dang rộng
  burst: T2([26, 12, 30, 168, 40, 176, 48, -14, -30, -54, 24, 140, 0], [-12, -16, 136, 150, 226, 240, 30, -6, -36, -46, 4, 150, 0]),
  // Toàn Phong: hai tay cuộn thấp ra sau → xoáy vòng lên trước, nhón gót
  cyclone: T2([-6, 2, -50, 10, -64, -10, 32, -8, -28, -44, 14, 20, 0], [10, -10, 140, 176, 70, 130, 30, -6, -26, -38, 2, 170, 0]),
  // Thần Tiễn: thế giương cung, tay sau kéo dây sát má → buông dây, tay sau bật ra sau
  arrow: T2([0, 2, 92, 92, -70, 90, 26, -6, -26, -40, 6, 90, 0], [4, 0, 94, 94, -100, -60, 28, -6, -28, -42, 6, 90, 0]),
  // Liệt Đạn: hai tay nâng khối năng lượng ra sau đầu → ném hai tay về trước
  blast: T2([-16, -6, 168, 216, 160, 206, 22, -8, -26, -40, 6, 210, 0], [26, 4, 84, 86, 78, 82, 56, 0, -44, -52, 18, 84, 0]),
  // Thiên Cầu: dang hai tay lên trời, nhón gót đón quả cầu → giáng xuống, khuỵu gối trước
  star: T2([-8, -22, 140, 160, 214, 226, 18, -6, -18, -28, -2, 170, 0], [30, 10, 74, 74, 66, 66, 70, 10, -44, -56, 30, 60, 0])
});
const CAST_BY_FORM = { cau: 'orb1', lien: 'barrage', luan: 'disc', tram: 'crescent', chuong: 'cannon', xung: 'rush', tru: 'pillar', vu: 'rain', bao: 'burst', loc: 'cyclone', long: 'dragon', tien: 'arrow', liet: 'blast', thien: 'star' };
// độ vặn hông-vai khi tung chiêu theo dạng (âm = xoay ra sau lúc gom lực, dương = bung về trước lúc xuất)
export const CAST_TW = { disc: 1.2, crescent: 1, orb1: 0.9, blast: 0.7, cyclone: 0.9, barrage: 0.5, rush: 0.4, cannon: 0.5, throw: 0.9, star: 0.4, pillar: 0.5 };
const CAST_BY_ID = { quake: 'stomp', push: 'palms', haki: 'roar', flare: 'roar', wall: 'stomp', ice: 'ground', gravity: 'press', sand: 'press', freeze: 'sky', grimoire: 'sky', ball: 'throwUp', meteor: 'throwUp', breath: 'palms', windcut: 'throw', getsu: 'throw', sword3: 'throw', chain: 'throw' };
const CAST_BY_T = { beam: 'beam', dash: 'orb', meteor: 'throwUp', proj: 'throw', wave: 'palms', dragon: 'dragon', strike: 'sky', rain: 'rain', line: 'ground', wall: 'stomp', well: 'press', blink: 'crouch', omni: 'omni', fist: 'bigFist', gatling: 'bigFist', clone: 'seal', counter: 'counter', buff: 'buff' };
export function castKey(sk) { return !sk ? 'palms' : CAST_BY_ID[sk.base || sk.id] || CAST_BY_FORM[sk.form] || CAST_BY_T[sk.t] || 'palms'; }
export function castPose(sk) { return CAST[castKey(sk)]; }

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

// ---------- đòn đặc biệt (đợt 3): mỗi đòn một chuỗi khung riêng ----------
// khung: u = phần của thời lượng đòn (khớp a0/a1 trong data.js), p = tư thế, e = nhịp ('e' mượt, 'o' bung nhanh rồi chậm, 'l' đều),
// L = dồn người tới (px), tw = vặn hông-vai, hop = nhấc người (px); g: 1 = về thế thủ của vũ khí. wp: 'rel' giữ góc cầm như thế thủ, 'fore' lưỡi dọc cẳng tay
const KF = (u, a, o) => ({ u, p: P(a), L: 0, tw: 0, hop: 0, e: 'e', ...(o || {}) });
const KG = (u, o) => ({ u: u || 1, g: 1, L: 0, tw: 0, hop: 0, e: 'e', ...(o || {}) });
// đổi tay sau cho một chuỗi khung (biến thể một tay / tay khiên…)
const arms = (K, fn) => K.map((k) => (k.g ? k : { ...k, p: fn(Float32Array.from(k.p), k) }));
const TRK = {
  // túm (tay không): khom thấp, hai tay mở → lao tới vươn hai tay túm cổ áo → giữ, kéo về
  grab: { d: [KF(0.09, [14, -2, 40, 120, 34, 118, 34, -10, -28, -46, 14, 120, 0], { L: -4, tw: -0.5 }),
    KF(0.179, [26, -6, 86, 98, 80, 96, 56, 0, -42, -50, 16, 100, 0], { L: 16, tw: 0.6, e: 'o' }),
    KF(0.304, [28, -6, 80, 106, 74, 104, 58, 0, -44, -52, 17, 100, 0], { L: 16, tw: 0.6 }),
    KF(0.6, [22, -4, 62, 128, 56, 124, 50, -2, -38, -48, 14, 110, 0], { L: 8, tw: 0.3 }), KG(1)] },
  // ôm gáy (clinch) → kéo đầu xuống, lên gối tay sau (khớp nhát 0.12 s) → hạ chân, khoá người chuẩn bị quật
  grabT: { d: [KF(0.14, [18, -8, 70, 150, 64, 146, 46, -4, -34, -48, 14, 120, 0], { L: 18, tw: 0.2, e: 'o' }),
    KF(0.333, [4, -12, 50, 104, 46, 100, 10, -6, 108, -2, 2, 120, 0], { L: 22, tw: 0.5, e: 'o' }),
    KF(0.5, [6, -10, 52, 108, 48, 104, 12, -6, 96, -6, 2, 120, 0], { L: 22, tw: 0.45 }),
    KF(0.83, [22, -6, 50, 130, 44, 126, 40, -4, -34, -50, 16, 120, 0], { L: 14, tw: -0.4 }),
    KF(1, [24, -6, 48, 130, 44, 128, 42, -4, -36, -52, 18, 120, 0], { L: 12, tw: -0.6 })] },
  // quật ngã: hạ hông, vặn người nạp → quật cả hai tay chéo xuống trước (khớp lúc đối thủ chạm đất 0.18 s)
  throw: { d: [KF(0.18, [24, -4, 44, 124, 56, 140, 50, -6, -30, -52, 22, 0, 0], { L: 6, tw: -0.8, wp: 'rel' }),
    KF(0.4, [44, 8, 30, 50, 20, 40, 62, 0, -42, -58, 26, 0, 0], { L: 14, tw: 1, e: 'o', wp: 'rel' }),
    KF(0.7, [46, 10, 28, 46, 18, 36, 62, 2, -44, -60, 27, 0, 0], { L: 14, tw: 1, wp: 'rel' }), KG(1, { wp: 'rel' })] },
  // đâm thốc (dao găm cầm ngược): giật lùi ngửa người, dao giấu sau hông → khom, nén → bật tới đâm thốc lên, thân duỗi một đường
  backstab: { d: [KF(0.2, [-16, 6, 14, 110, 40, 130, 34, -2, -30, -58, 10, -40, 0], { L: -8, tw: -0.8, e: 'o' }),
    KF(0.3, [10, 0, -6, 90, 38, 128, 40, -10, -32, -60, 18, -36, 0], { L: -6, tw: -0.9 }),
    KF(0.4375, [30, -6, 80, 84, 4, 130, 62, 4, -46, -56, 20, 50, 0], { L: 20, tw: 1, e: 'o' }),
    KF(0.5625, [32, -6, 82, 88, 0, 126, 64, 6, -48, -58, 21, 54, 0], { L: 22, tw: 1 }),
    KF(0.72, [28, -4, 76, 96, 10, 130, 60, 4, -44, -56, 19, 46, 0], { L: 18, tw: 0.8 }), KG(1)] },
  // giáo: nhảy lùi nửa bước kéo cán về hông → trượt cán đâm thẳng hết tầm, hai tay duỗi
  poke: { d: [KF(0.2, [-10, 2, 10, 84, -24, 58, 40, 6, -36, -58, 4, 96, 0], { L: -10, tw: -0.6, hop: 10, e: 'o' }),
    KF(0.34, [24, -4, 90, 92, 66, 90, 64, 6, -48, -58, 20, 90, 0], { L: 22, tw: 0.9, e: 'o' }),
    KF(0.5, [28, -4, 92, 92, 74, 90, 66, 8, -50, -60, 21, 90, 0], { L: 24, tw: 1 }),
    KF(0.7, [22, -2, 80, 90, 50, 84, 60, 4, -46, -56, 18, 92, 0], { L: 18, tw: 0.7 }), KG(1)] },
  // lao bổ phá thủ (vũ khí nặng): vừa chạy vừa vác lên → nhún nhảy, ưỡn lưng hết cỡ → nện thẳng xuống, khuỵu sâu, giữ sức nặng
  crush: { d: [KF(0.16, [6, -6, 150, 200, 140, 194, 44, -14, -30, -62, 8, 228, 0], { L: 2, tw: -0.3 }),
    KF(0.36, [-20, -12, 166, 216, 158, 210, 74, 6, -20, -50, 4, 284, 0], { L: 0, tw: -0.7, hop: 12 }),
    KF(0.4625, [38, 10, 68, 72, 60, 66, 66, 6, -46, -58, 28, 44, 0], { L: 18, tw: 1, e: 'o' }),
    KF(0.5625, [42, 12, 50, 56, 44, 52, 68, 8, -48, -60, 30, 26, 0], { L: 20, tw: 1 }),
    KF(0.7, [40, 10, 52, 58, 46, 54, 66, 6, -46, -58, 28, 28, 0], { L: 18, tw: 0.8 }), KG(1)] },
  // húc khiên: co vai giấu sau khiên, hạ thấp → bung cả thân, tay khiên đấm thẳng, kiếm kéo về sau
  shBash: { d: [KF(0.16, B({ l: 10, h: 2, f: [4, 26], b: [16, 40], w: 150, ft: 24, bt: -36, hd: 18 }), { L: -6, tw: -0.8 }),
    KF(0.288, B({ l: 32, h: -6, f: [-6, 28], b: [58, 30], w: 140, ft: 56, bt: -48, hd: 22 }), { L: 22, tw: 1, e: 'o' }),
    KF(0.442, B({ l: 34, h: -6, f: [-8, 28], b: [59, 30], w: 140, ft: 58, bt: -50, hd: 23 }), { L: 24, tw: 1 }),
    KF(0.65, B({ l: 22, h: -2, f: [10, 30], b: [46, 32], w: 136, ft: 46, bt: -40, hd: 16 }), { L: 16, tw: 0.6 }), KG(1)] },
  // bạt đao: ngồi thấp tay đặt chuôi, đao trong vỏ bên hông → rút chém ngang lướt qua → đứng lặng theo đà → vẩy máu, tra đao
  iai: { d: [KF(0.03, [22, -10, 30, 100, 44, 96, 70, -14, -40, -82, 26, -84, 0], { L: -4, tw: -0.9 }), // (đợt 37) thế gồng đã đặt chuôi sẵn → rút đao ngay: nhát rút dài ~3 khung thay vì 1
    KF(0.106, [18, -6, 96, 100, -30, -10, 66, 6, -52, -62, 22, 96, 0], { L: 26, tw: 1, e: 'o' }),
    KF(0.227, [14, -8, 118, 132, -44, -20, 68, 8, -54, -64, 22, 136, 0], { L: 28, tw: 1.1, e: 'o' }),
    KF(0.7, [14, -8, 120, 134, -46, -22, 68, 8, -54, -64, 23, 138, 0], { L: 28, tw: 1.1, trem: 1 }),
    KF(0.84, [10, -4, 64, 66, 10, 90, 56, 4, -44, -56, 16, 40, 0], { L: 18, tw: 0.4, e: 'o' }), KG(1)] },
  // bổ nhào: trên không giơ cao qua đầu, co gối → nện thẳng xuống theo đà rơi, chân duỗi đón đất
  plunge: { d: [KF(0.1, [-14, -8, 166, 206, 158, 200, 92, 6, 40, -30, 0, 244, 0]),
    KF(0.167, [34, 8, 56, 60, 50, 54, 44, -6, -18, -40, 0, 16, 0], { e: 'o' }),
    KF(1, [36, 10, 54, 58, 48, 52, 40, -8, -20, -44, 0, 10, 0])] },
  // chạm đất sau bổ nhào: khuỵu sâu, đầu búa cắm đất, thở dốc → gượng đứng dậy
  plungeRec: { d: [KF(0.12, [40, 10, 50, 54, 44, 50, 80, -4, -38, -100, 34, 28, 0], { L: 10, e: 'o' }),
    KF(0.55, [38, 8, 52, 56, 46, 52, 78, -4, -36, -96, 32, 30, 0], { L: 10 }), KG(1)] },
  // bổ trên không: ưỡn người, vũ khí ra sau gáy, co gối → gập người bổ chéo xuống (đập kẻ đang bay xuống đất)
  airHvy: { d: [KF(0.2, [-20, -8, 168, 222, 40, 120, 84, -20, 14, -54, 0, 254, 0], { tw: -0.6 }),
    KF(0.283, [40, 10, 66, 66, -30, 20, 50, -30, -14, -66, 0, 24, 0], { tw: 1, e: 'o' }),
    KF(0.5, [44, 12, 52, 54, -36, 14, 46, -34, -16, -68, 0, 6, 0], { tw: 1 }),
    KF(1, [30, 6, 60, 70, -16, 40, 52, -20, -8, -56, 0, 24, 0], { tw: 0.4 })] }
};
// biến thể theo cách cầm
TRK.backstab.claw = TRK.backstab.d.map((k) => ({ ...k, wp: 'fore' }));
TRK.poke.rapier = arms(TRK.poke.d, (p, k) => { p[4] = k.u < 0.3 ? 150 : 140; p[5] = p[4] + 50; if (k.u < 0.3) { p[2] = 30; p[3] = 96; } return p; });
TRK.crush.cleaver = arms(TRK.crush.d, (p, k) => { if (k.u < 0.4) { p[4] = 40; p[5] = 110; } else { p[4] = -20; p[5] = 30; } return p; });
TRK.shBash.fan = arms(TRK.shBash.d, (p, k) => { if (k.u < 0.2) { p[2] = 30; p[3] = 150; p[11] = 190; } else { p[2] = 88; p[3] = 92; p[11] = 92; } p[4] = -36; p[5] = 6; return p; });
const AH2 = arms(TRK.airHvy.d, (p, k) => { if (k.u < 0.25) { p[4] = 160; p[5] = 214; } else if (k.u < 0.4) { p[4] = 60; p[5] = 64; } else { p[4] = p[2] - 6; p[5] = p[3] - 4; } return p; });
TRK.airHvy.katana = TRK.airHvy.pole = TRK.airHvy.great = TRK.airHvy.heavy = AH2;
TRK.airHvy.fist = AH2.map((k) => ({ ...k, wp: 'rel' })); TRK.airHvy.dagger = TRK.airHvy.d.map((k) => ({ ...k, wp: 'pick' })); TRK.airHvy.claw = TRK.airHvy.d.map((k) => ({ ...k, wp: 'fore' }));
TRK.throw.d.forEach((k) => (k.wp = 'rel'));

// ---------- đòn chân (phím ĐÁ) & bộ đòn theo hướng (đợt 6) ----------
// KK: khung đứng đất – tự hạ/nâng hông để bàn chân trụ chạm đất (không lơ lửng, không lún); air: 1 = khung trên không (giữ nguyên)
// sp = phần vòng xoay quanh trục dọc (0.5 = quay lưng về đối thủ, 1 = hết một vòng) – chỉ cho đòn xoay người thật (đá xoay hậu, gót xoay)
// tay trong khung đòn chân là tay của võ tay không; paint.js thay tay cầm vũ khí theo nhóm (vũ khí hai tay ôm sát người, tay sau giữ thăng bằng)
const KK = (u, a, o) => { const k = KF(u, a, o); if (!(o && o.air)) k.p[10] -= solve(k.p); return k; };
Object.assign(TRK, {
  // đá tống trước (chân trước): dồn trọng tâm về chân sau → co gối cao → bật cẳng chân, mu/đế bàn chân chạm đúng lúc trúng → co lại → đặt chân
  fKick: { d: [KK(0.13, [2, 0, 40, 156, 26, 158, 52, -12, -12, -22, 0, 120, 0], { L: -2, tw: -0.25 }),
    KK(0.25, [-8, 2, 44, 158, 22, 150, 104, 4, -8, -18, 0, 120, 0], { L: 0, tw: -0.1 }),
    KK(0.324, [-16, 6, 48, 156, -4, 92, 92, 95, -6, -14, 0, 120, 0], { L: 8, tw: 0.35, e: 'o' }),
    KK(0.53, [-15, 5, 48, 156, -2, 96, 90, 92, -6, -14, 0, 120, 0], { L: 8, tw: 0.3 }),
    KK(0.7, [-6, 2, 44, 158, 18, 140, 98, -6, -10, -20, 0, 120, 0], { L: 4, tw: 0 }), KG(1)] },
  // đá vòng cầu (chân sau): xoay gót chân trụ, hông lật → gối chân sau vòng lên ngang → bật duỗi, mu bàn chân quét ngang đầu → thu về thế
  rhKick: { d: [KK(0.12, [6, 0, 40, 158, 30, 160, 14, -2, -30, -56, 0, 120, 0], { L: 0, tw: -0.45 }),
    KK(0.26, [-8, 2, 42, 160, 10, 120, 8, -2, 104, -18, 0, 120, 0], { L: 4, tw: 0.55 }),
    KK(0.333, [-28, 10, 44, 160, -40, 14, 6, -2, 120, 120, 0, 120, 0], { L: 10, tw: 1.1, e: 'o' }),
    KK(0.524, [-27, 9, 44, 160, -38, 18, 6, -2, 116, 116, 0, 120, 0], { L: 10, tw: 1.05 }),
    KK(0.72, [-8, 2, 42, 160, 14, 130, 10, -2, 46, -40, 0, 120, 0], { L: 6, tw: 0.4 }), KG(1)] },
  // đạp thẳng (teep): co gối sát ngực → đẩy hông tới, đế bàn chân đạp thẳng như đẩy cửa → co lại
  pushKick: { d: [KK(0.12, [0, 0, 40, 158, 26, 158, 44, -10, -14, -24, 0, 120, 0], { L: -3, tw: -0.2 }),
    KK(0.24, [-6, 2, 42, 160, 22, 156, 114, 14, -8, -16, 0, 120, 0], { L: -2, tw: -0.1 }),
    KK(0.304, [-24, 6, 46, 158, 10, 130, 89, 89, -14, -14, 0, 120, 0], { L: 16, tw: 0.2, e: 'o' }),
    KK(0.46, [-22, 6, 46, 158, 12, 132, 88, 88, -14, -14, 0, 120, 0], { L: 16, tw: 0.2 }),
    KK(0.64, [-6, 2, 42, 158, 22, 150, 100, 2, -10, -18, 0, 120, 0], { L: 8, tw: 0 }), KG(1)] },
  // đá xoay hậu: xoay gót chân trước quay lưng về đối thủ, mắt nhìn qua vai → gót chân sau đạp thẳng ra sau trúng thân → xoay tiếp về thế
  spinKick: { d: [KK(0.14, [10, 4, 40, 158, 30, 160, 16, -2, -30, -60, 0, 120, 0], { L: 0, sp: 0.26 }),
    KK(0.27, [24, 8, 40, 150, 34, 150, 14, -2, 50, -40, 0, 120, 0], { L: 2, sp: 0.5 }),
    KK(0.36, [46, 16, 30, 120, 40, 110, 12, 0, -108, -112, 0, 120, 0], { L: 8, sp: 0.5, e: 'o' }),
    KK(0.52, [44, 15, 30, 122, 40, 112, 12, 0, -104, -110, 0, 120, 0], { L: 8, sp: 0.52 }),
    KK(0.72, [16, 6, 40, 150, 30, 150, 16, -2, 40, -50, 0, 120, 0], { L: 4, sp: 0.86 }), KG(1, { sp: 1 })] },
  // kết chuỗi – gót xoay bổ: xoay trọn một vòng lấy đà, chân trước vung thẳng lên quá đầu → gót bổ xuống ngực/vai → đạp đất dồn tới
  heelFin: { d: [KK(0.1, [6, 2, 40, 158, 30, 160, 18, -4, -26, -50, 0, 120, 0], { L: 0, sp: 0.3 }),
    KK(0.22, [-6, 4, 44, 160, 10, 120, 120, 70, -6, -14, 0, 120, 0], { L: 2, sp: 0.78 }),
    KK(0.29, [-22, 8, 48, 160, -20, 60, 162, 164, -6, -12, 0, 120, 0], { L: 6, sp: 1 }),
    KK(0.321, [-12, 4, 46, 160, -10, 80, 126, 128, -6, -12, 0, 120, 0], { L: 10, sp: 1, e: 'o' }),
    KK(0.482, [6, -2, 42, 160, 10, 110, 94, 96, -8, -14, 0, 120, 0], { L: 14, sp: 1 }),
    KK(0.64, [18, -4, 40, 158, 22, 150, 40, -4, -30, -46, 0, 120, 0], { L: 18, sp: 1 }), KG(1, { sp: 1, L: 0 })] },
  // quét thấp: sụp người trên chân sau, tay sau chống đất → chân trước duỗi quét sát mắt cá → thu về thế ngồi → đứng
  lowKick: { d: [KK(0.14, [24, -4, 44, 150, 30, 120, 64, -20, 70, -40, 0, 120, 0], { L: 0, tw: -0.4 }),
    KK(0.25, [30, -6, 46, 146, 40, 60, 74, 10, 82, -50, 0, 120, 0], { L: 0, tw: -0.6 }),
    KK(0.308, [34, -8, 50, 140, 20, 20, 75, 75, 84, -46, 0, 120, 0], { L: 6, tw: 0.6, e: 'o' }),
    KK(0.462, [34, -8, 50, 140, 18, 18, 71, 71, 84, -46, 0, 120, 0], { L: 8, tw: 0.8 }),
    KK(0.66, [22, -4, 44, 150, 30, 100, 76, -16, 72, -44, 0, 120, 0], { L: 4, tw: 0.2 }), KG(1)] },
  // đá móc lên (chống trên không): nhún → bật người, chân trước vung thẳng từ dưới lên quá đầu theo cung trăng khuyết, chân sau co → co gối rơi
  riseKick: { d: [KF(0.06, [12, 0, 40, 158, 28, 156, 50, -10, 20, -60, 0, 120, 0], { tw: -0.2 }),
    KF(0.164, [-14, 6, 46, 158, 0, 100, 128, 128, 56, -40, 0, 120, 0], { tw: 0.3, e: 'o' }),
    KF(0.364, [-22, 10, 48, 160, -10, 80, 164, 166, 62, -30, 0, 120, 0], { tw: 0.2 }),
    KF(0.58, [0, 2, 46, 156, 14, 120, 84, 10, 52, -40, 0, 120, 0], { tw: 0 }),
    KF(1, [6, 0, 46, 152, 14, 110, 64, -10, -6, -52, 0, 120, 0])] },
  // đá bay chéo: co hai gối trên không → đạp thẳng chéo xuống, chân sau gập dưới thân, ngả vai → giữ → co về rơi
  flyKick: { d: [KF(0.1, [0, 0, 44, 158, 26, 150, 108, 8, 70, -40, 0, 120, 0]),
    KF(0.2, [-16, 8, 48, 158, -10, 80, 62, 64, 100, -20, 0, 120, 0], { L: 6, tw: 0.3, e: 'o' }),
    KF(0.65, [-14, 7, 48, 158, -6, 86, 60, 62, 98, -22, 0, 120, 0], { L: 6, tw: 0.3 }),
    KF(0.85, [0, 0, 46, 156, 14, 120, 80, 10, 50, -40, 0, 120, 0], { L: 2 }),
    KF(1, [2, -6, 60, 146, -10, 60, 34, 4, -12, -26, 0, 120, 0])] },
  // trượt chân: hạ người lao thấp, ngả lưng, chân trước duỗi trượt sát đất, chân sau gập dưới mông, tay sau chống đất → ngồi dậy
  slide: { d: [KK(0.08, [10, -2, 44, 150, 30, 120, 66, 20, 30, -64, 0, 120, 0], { L: 0 }),
    KF(0.167, [-36, 12, 60, 150, -40, -20, 86, 86, 60, -98, 60, 120, 0], { L: 8, e: 'o' }),
    KF(0.533, [-34, 12, 60, 150, -38, -18, 86, 86, 60, -98, 60, 120, 0], { L: 8 }),
    KK(0.76, [14, -2, 44, 152, 30, 110, 74, -24, 76, -70, 0, 120, 0], { L: 4 }), KG(1)] }
});
// ---- đòn vũ khí theo hướng: khung cho kiếm một tay ('d'); biến thể theo cách cầm sinh ở dưới ----
Object.assign(TRK, {
  // chém bổ bước tới: giơ kiếm qua đầu, bước dài chân trước → bổ thẳng xuống bằng cả vai và hông, gối trước khuỵu đón lực → kéo lưỡi qua
  stepCut: { d: [KK(0.18, [-8, -4, 150, 210, 50, 120, 30, -10, -22, -34, 0, 240, 0], { L: -4, tw: -0.6 }),
    KK(0.3, [-12, -6, 166, 220, 40, 130, 60, 4, -30, -50, 0, 252, 0], { L: 10, tw: -0.7 }),
    KK(0.38, [20, 2, 112, 120, -10, 46, 58, 0, -40, -48, 0, 112, 0], { L: 24, tw: 1, e: 'o' }),
    KK(0.54, [30, 6, 62, 66, -26, 24, 60, 2, -42, -50, 0, 40, 0], { L: 26, tw: 1 }),
    KK(0.72, [24, 4, 54, 60, -10, 60, 54, 0, -38, -46, 0, 30, 0], { L: 20, tw: 0.6 }), KG(1)] },
  // bổ toạc (vũ khí nặng): hạ vũ khí ra sau, nâng hết tầm qua đầu kèm bước dồn → nện chéo xuống, khuỵu sâu, giữ sức nặng
  cleave: { d: [KK(0.2, [-6, -4, 120, 190, 110, 184, 28, -8, -24, -38, 0, 220, 0], { L: -6, tw: -0.4 }),
    KK(0.31, [-20, -10, 164, 212, 156, 206, 62, 6, -26, -50, 0, 274, 0], { L: 8, tw: -0.7 }),
    KK(0.419, [34, 10, 72, 78, 64, 72, 64, 4, -44, -52, 0, 50, 0], { L: 22, tw: 1, e: 'o' }),
    KK(0.527, [40, 12, 50, 56, 44, 52, 66, 6, -46, -54, 0, 28, 0], { L: 25, tw: 1 }),
    KK(0.74, [36, 10, 52, 58, 46, 54, 62, 4, -44, -52, 0, 30, 0], { L: 24, tw: 0.7 }), KG(1)] },
  // chỏ: bước dồn, vặn hông, khuỷu trước thúc ngang mặt, nắm tay sát cằm
  elbow: { d: [KK(0.15, [6, -2, 40, 160, 26, 160, 40, -8, -26, -40, 0, 120, 0], { L: -2, tw: -0.5 }),
    KK(0.294, [26, -6, 96, 244, 30, 170, 58, 2, -40, -50, 0, 120, 0], { L: 22, tw: 1, e: 'o' }),
    KK(0.47, [28, -6, 98, 246, 28, 170, 60, 4, -42, -52, 0, 120, 0], { L: 24, tw: 1 }),
    KK(0.7, [18, -4, 60, 190, 26, 164, 50, 0, -34, -46, 0, 120, 0], { L: 14, tw: 0.4 }), KG(1)] },
  // đấm xoay lưng: lùi chân, xoay trọn một vòng, mu nắm tay quất ngang thái dương
  backFist: { d: [KK(0.08, [4, 0, 40, 160, 26, 160, 30, -6, -24, -40, 0, 120, 0], { sp: 0.1 }),
    KK(0.22, [10, 2, 20, 150, 30, 120, 22, -6, -28, -44, 0, 120, 0], { sp: 0.7, L: -6 }),
    KK(0.3, [6, -4, 94, 96, -20, 40, 30, -6, -30, -46, 0, 120, 0], { sp: 1, L: -4, e: 'o' }),
    KK(0.475, [4, -4, 96, 100, -24, 36, 30, -6, -30, -46, 0, 120, 0], { sp: 1, L: -4 }),
    KK(0.7, [4, -2, 60, 150, 10, 120, 26, -6, -26, -42, 0, 120, 0], { sp: 1 }), KG(1, { sp: 1 })] },
  // đấm lao: hạ người như chạy nước rút → tay sau phóng thẳng, vai đổ theo, chân sau đạp dài
  dashPunch: { d: [KK(0.15, [20, -4, 40, 160, 20, 150, 60, -10, -30, -60, 0, 120, 0], { L: 0, tw: -0.6 }),
    KK(0.326, [30, -6, 30, 160, 90, 92, 64, 4, -48, -58, 0, 120, 0], { L: 24, tw: 1, e: 'o' }),
    KK(0.5, [30, -6, 28, 160, 90, 92, 64, 4, -48, -58, 0, 120, 0], { L: 26, tw: 1 }),
    KK(0.72, [18, -4, 40, 160, 40, 150, 50, 0, -36, -48, 0, 120, 0], { L: 14, tw: 0.3 }), KG(1)] },
  // chém ống quyển: sụp gối, lưỡi kéo từ sau hông quét ngang sát đất → giữ thấp → đứng dậy
  lowSlash: { d: [KK(0.14, [22, -4, 10, 40, 40, 130, 74, -10, 24, -80, 0, -62, 0], { L: -2, tw: -0.6 }),
    KK(0.286, [32, -6, 44, 54, -20, 30, 80, -10, 22, -80, 0, 84, 0], { L: 10, tw: 1, e: 'o' }),
    KK(0.452, [34, -6, 56, 64, -26, 24, 80, -10, 22, -80, 0, 100, 0], { L: 12, tw: 1 }),
    KK(0.68, [26, -4, 50, 100, 10, 110, 76, -12, 22, -80, 0, 110, 0], { L: 8, tw: 0.4 }), KG(1)] },
  // đấm thấp: ngồi tấn, nắm tay trước thúc chéo xuống gối đối thủ
  lowJab: { d: [KK(0.12, [20, -4, 40, 150, 30, 150, 76, -12, 22, -80, 0, 120, 0], { tw: -0.4 }),
    KK(0.267, [34, -8, 52, 56, 30, 160, 80, -10, 22, -80, 0, 120, 0], { L: 0, tw: 1, e: 'o' }),
    KK(0.467, [34, -8, 52, 56, 30, 160, 80, -10, 22, -80, 0, 120, 0], { L: 0, tw: 1 }),
    KK(0.7, [24, -4, 44, 150, 28, 156, 76, -12, 22, -80, 0, 120, 0], { L: 4 }), KG(1)] },
  // đâm thấp (giáo): ngồi thấp, kéo cán về hông → trượt cán đâm chéo xuống chân
  lowThrust: { d: [KK(0.15, [18, -2, 20, 70, -10, 60, 74, -12, 22, -80, 0, 80, 0], { L: -6, tw: -0.6 }),
    KK(0.326, [30, -4, 70, 74, 52, 72, 84, -4, 22, -84, 0, 74, 0], { L: 20, tw: 1, e: 'o' }),
    KK(0.478, [30, -4, 72, 76, 56, 74, 84, -4, 22, -84, 0, 74, 0], { L: 22, tw: 1 }),
    KK(0.7, [22, -2, 50, 80, 30, 70, 76, -10, 22, -80, 0, 84, 0], { L: 12, tw: 0.5 }), KG(1)] },
  // gặt thấp (vũ khí nặng): sụp sâu, đầu vũ khí kéo sát đất sau lưng → quét vòng ngang mắt cá ra trước
  reap: { d: [KK(0.2, [16, -2, -10, 30, -20, 24, 60, -14, 14, -80, 0, -70, 0], { L: -6, tw: -0.8 }),
    KK(0.371, [36, -6, 56, 62, 50, 58, 82, -8, 20, -84, 0, 62, 0], { L: 16, tw: 1, e: 'o' }),
    KK(0.5, [36, -6, 76, 84, 68, 80, 82, -8, 20, -84, 0, 98, 0], { L: 18, tw: 1.1 }),
    KK(0.75, [30, -4, 60, 80, 52, 74, 76, -12, 20, -82, 0, 90, 0], { L: 12, tw: 0.6 }), KG(1)] },
  // roi bổ: vung roi qua đầu cho dây duỗi ra sau → bổ thẳng từ trên cao xuống, nổ đầu roi trước mặt
  crack: { d: [KK(0.22, [-14, -8, 168, 214, 40, 130, 24, -8, -24, -36, 0, 250, 0], { L: -4, tw: -0.7 }),
    KK(0.32, [-16, -8, 176, 200, 40, 130, 28, -8, -26, -40, 0, 200, 0], { L: -2, tw: -0.5 }),
    KK(0.393, [20, 2, 110, 110, -10, 50, 48, -2, -36, -46, 0, 110, 0], { L: 12, tw: 1, e: 'o' }),
    KK(0.518, [24, 4, 80, 80, -20, 40, 50, 0, -38, -48, 0, 70, 0], { L: 14, tw: 1 }),
    KK(0.72, [16, 2, 60, 70, -10, 60, 44, -2, -32, -44, 0, 60, 0], { L: 8, tw: 0.5 }), KG(1)] },
  // quất thấp: ngồi xuống, roi quất quét sát mắt cá
  lowLash: { d: [KK(0.2, [16, -2, 150, 200, 30, 130, 74, -12, 22, -80, 0, 220, 0], { tw: -0.6 }),
    KK(0.348, [34, -4, 66, 64, -20, 30, 82, -8, 22, -84, 0, 60, 0], { L: 10, tw: 1, e: 'o' }),
    KK(0.522, [36, -4, 54, 54, -24, 26, 82, -8, 22, -84, 0, 50, 0], { L: 12, tw: 1 }),
    KK(0.72, [24, -2, 50, 70, 10, 100, 76, -12, 22, -80, 0, 60, 0], { L: 6, tw: 0.4 }), KG(1)] },
  // chém hất chống trên không: nhún, lưỡi hạ sau hông → bật người, lưỡi vạch thẳng từ dưới lên quá đầu → co gối rơi
  rise: { d: [KF(0.07, [20, 4, -10, 20, 40, 130, 50, -10, 20, -60, 0, -40, 0], { tw: -0.5 }),
    KF(0.143, [0, -6, 110, 130, -10, 60, 70, -6, 30, -50, 0, 130, 0], { tw: 0.8, e: 'o' }),
    KF(0.357, [-10, -12, 160, 176, -20, 40, 64, -10, 20, -60, 0, 176, 0], { tw: 0.6 }),
    KF(0.6, [0, -4, 120, 150, 10, 100, 70, 0, 30, -40, 0, 150, 0]),
    KF(1, [6, 0, 52, 136, 10, 96, 64, -10, -6, -52, 0, 128, 0])] },
  // chém lùi: chân sau lùi một bước dài, người ngả ra, lưỡi hất chéo lên trước mặt chặn kẻ lao vào
  backSlash: { d: [KK(0.12, [4, 0, 20, 60, 40, 130, 30, -6, -26, -46, 0, 30, 0], { L: 0, tw: -0.5 }),
    KK(0.273, [-8, -6, 96, 112, -20, 30, 36, -4, -40, -56, 0, 108, 0], { L: -6, tw: 0.8, e: 'o' }),
    KK(0.455, [-14, -8, 124, 144, -30, 20, 36, -4, -42, -58, 0, 154, 0], { L: -8, tw: 0.8 }),
    KK(0.68, [-6, -4, 80, 140, 10, 110, 30, -6, -32, -48, 0, 150, 0], { L: -4, tw: 0.3 }), KG(1)] },
  // đâm lao (đang chạy): thế lunge dài kiểu kiếm thuật – chân trước bước xa, chân sau duỗi thẳng, tay đâm hết tầm
  lungeAtk: { d: [KK(0.16, [-4, 0, -8, 84, 46, 128, 30, -8, -24, -40, 0, 92, 0], { L: -4, tw: -0.6 }),
    KK(0.327, [26, -4, 90, 90, -40, -10, 72, 10, -50, -56, 0, 90, 0], { L: 26, tw: 1, e: 'o' }),
    KK(0.481, [28, -4, 92, 91, -44, -14, 74, 12, -52, -58, 0, 90, 0], { L: 28, tw: 1 }),
    KK(0.7, [20, -2, 80, 90, -10, 60, 62, 6, -44, -54, 0, 92, 0], { L: 20, tw: 0.6 }), KG(1)] },
  // túm hụt: vươn hai tay chộp → khép tay vào khoảng không, mất đà chúi tới → gượng lại
  grabMiss: { d: [KK(0.12, [20, -4, 70, 110, 64, 106, 50, -4, -36, -50, 0, 120, 0], { L: 10, tw: 0.2, e: 'o', wp: 'rel' }),
    KK(0.24, [28, -6, 86, 96, 80, 94, 58, 2, -42, -54, 0, 120, 0], { L: 18, tw: 0.4, wp: 'rel' }),
    KK(0.42, [32, 0, 50, 48, 44, 42, 62, 4, -44, -56, 0, 120, 0], { L: 22, tw: 0.2, wp: 'rel' }),
    KK(0.75, [18, 4, 40, 120, 30, 110, 50, 0, -34, -48, 0, 120, 0], { L: 12, wp: 'rel' }), KG(1, { wp: 'rel' })] }
});
// quật ngã (ném sát người): vươn hai tay ôm cổ-vai (clinch) → kéo sát, xoay hông nạp → quật chéo xuống trước (đối thủ chạm đất lúc 0.18 s) → theo đà
TRK.throw.d = [KK(0.1, [18, -4, 72, 110, 66, 104, 46, -4, -32, -46, 0, 0, 0], { L: 10, tw: 0.1, e: 'o', wp: 'rel' }),
  KK(0.22, [10, -8, 50, 128, 44, 124, 40, -6, -30, -50, 0, 0, 0], { L: 12, tw: -0.7, wp: 'rel' }),
  KK(0.4, [44, 8, 30, 50, 20, 40, 62, 0, -42, -58, 0, 0, 0], { L: 16, tw: 1, e: 'o', wp: 'rel' }),
  KK(0.7, [46, 10, 28, 46, 18, 36, 62, 2, -44, -60, 0, 0, 0], { L: 16, tw: 1, wp: 'rel' }), KG(1, { wp: 'rel' })];
// ---- đợt 9: dựng lại bằng IK (vị trí bàn tay) – tay sau tự do luôn có việc: che ngực khi lấy đà, dang ra sau giữ thăng bằng khi chém (không co cụt sau hông) ----
// chém bổ bước tới: kiếm vòng qua vai sau, tay sau đưa ra trước như ngắm/che → chân trước bước dài, bổ xuống bằng cả vai-hông, tay sau quét ra sau đối trọng
TRK.stepCut.d = [KK(0.18, B({ l: -6, h: -4, f: [-4, 78], b: [24, 40], w: 232, ft: 26, bt: -32, hd: 7 }), { L: -4, tw: -0.6 }),
  KK(0.3, B({ l: -12, h: -6, f: [-12, 78], b: [30, 46], w: 248, ft: 42, bt: -30, hd: 9, fy: 5 }), { L: 10, tw: -0.75 }),
  KK(0.38, B({ l: 22, h: 4, f: [64, 52], b: [-24, 30], w: 104, ft: 50, bt: -40, hd: 17 }), { L: 22, tw: 1, e: 'o' }),
  KK(0.54, B({ l: 30, h: 6, f: [52, 14], b: [-34, 20], w: 34, ft: 52, bt: -42, hd: 20 }), { L: 24, tw: 1 }),
  KK(0.72, B({ l: 22, h: 4, f: [44, 20], b: [-18, 22], w: 44, ft: 48, bt: -40, hd: 16 }), { L: 18, tw: 0.6 }), KG(1)];
// chém lùi: lưỡi hạ trước hông, chân sau lùi một bước dài, người ngả ra → lưỡi hất chéo lên chặn mặt kẻ lao vào, tay sau dang ra sau
TRK.backSlash.d = [KK(0.12, B({ l: 8, h: 0, f: [8, 14], b: [18, 30], w: -62, ft: 26, bt: -34, hd: 11 }), { L: 0, tw: -0.5 }),
  KK(0.273, B({ l: -6, h: -6, f: [58, 50], b: [-26, 30], w: 102, ft: 20, bt: -44, hd: 10 }), { L: -8, tw: 0.8, e: 'o' }),
  KK(0.455, B({ l: -12, h: -8, f: [44, 72], b: [-34, 36], w: 142, ft: 16, bt: -46, hd: 8 }), { L: -10, tw: 0.8 }),
  KK(0.68, B({ l: -2, h: -4, f: [40, 36], b: [-12, 24], w: 122, ft: 22, bt: -40, hd: 8 }), { L: -6, tw: 0.3 }), KG(1)];
// chém ống quyển: tay sau chống lên đùi lấy đà rồi dang ra sau giữ thăng bằng khi quét (không giơ nắm tay trước mặt)
{ const A = [[20, 62], [-24, -4], [-30, -10], [2, 52]]; TRK.lowSlash.d = TRK.lowSlash.d.map((k, i) => (k.g || !A[i] ? k : { ...k, p: Float32Array.from(k.p, (x, j) => (j === 4 ? A[i][0] : j === 5 ? A[i][1] : x)) })); }
// biến thể theo cách cầm: hai tay (đao, đại kiếm, nặng, cán dài) – tay sau ôm cán sát tay trước; dao găm cầm ngược; móng dọc cẳng tay; khiên chắn trước ngực; tay không giữ góc vũ khí theo cẳng tay
const twoH = (K) => arms(K, (p) => { p[4] = p[2] - 6; p[5] = p[3] - 4; return p; });
const shArm = (K) => arms(K, (p) => { p[4] = 60; p[5] = 126; return p; });
for (const id of ['stepCut', 'backSlash', 'lowSlash', 'rise', 'lungeAtk']) { const K = TRK[id].d, T2h = twoH(K);
  Object.assign(TRK[id], { katana: T2h, great: T2h, heavy: T2h, pole: T2h, dagger: K.map((k) => ({ ...k, wp: 'pick' })), claw: K.map((k) => ({ ...k, wp: 'fore' })), shield: shArm(K) }); }
TRK.cleave.d = twoH(TRK.cleave.d); TRK.reap.d = twoH(TRK.reap.d); TRK.lowThrust.d = twoH(TRK.lowThrust.d);
TRK.lowThrust.rapier = arms(TRK.lowThrust.d, (p) => { p[4] = 150; p[5] = 196; return p; });
for (const id of ['elbow', 'backFist', 'dashPunch', 'lowJab']) TRK[id].d = TRK[id].d.map((k) => ({ ...k, wp: 'rel' }));
TRK.lungeAtk.fist = TRK.dashPunch.d;
// vũ khí ngắn (dao, móng): lao ngắn hơn, đâm sát người
TRK.lungeAtk.dagger = TRK.lungeAtk.dagger.map((k) => ({ ...k, L: k.L * 0.45 })); TRK.lungeAtk.claw = TRK.lungeAtk.claw.map((k) => ({ ...k, L: k.L * 0.45 }));
// húc khiên (khiên/quạt, phím đánh + tới): co vai sau khiên → hạ thấp, đẩy khiên thẳng vào bụng đối thủ bằng cả thân
TRK.bash = { shield: [KK(0.15, B({ l: 4, h: 0, f: [6, 30], b: [20, 42], w: 132, ft: 22, bt: -30, hd: 14 }), { L: -6, tw: -0.7 }),
  KK(0.3, B({ l: 30, h: -6, f: [2, 30], b: [56, 18], w: 140, ft: 52, bt: -44, hd: 20 }), { L: 20, tw: 1, e: 'o' }),
  KK(0.5, B({ l: 32, h: -6, f: [0, 30], b: [57, 18], w: 140, ft: 54, bt: -46, hd: 21 }), { L: 22, tw: 1 }),
  KK(0.72, B({ l: 18, h: -2, f: [16, 32], b: [44, 28], w: 130, ft: 44, bt: -38, hd: 14 }), { L: 13, tw: 0.5 }), KG(1)] };
TRK.bash.fan = arms(TRK.bash.shield, (p, k) => { if (k.u < 0.2) { p[2] = 30; p[3] = 150; p[11] = 170; } else { p[2] = 80; p[3] = 80; p[11] = 80; } p[4] = -30; p[5] = 10; return p; });
const LEGS = ['fKick', 'rhKick', 'pushKick', 'spinKick', 'heelFin', 'lowKick', 'riseKick', 'flyKick', 'slide'];
export { LEGS };
export { TRK };
export function track(id, style) { const t = TRK[id]; return t ? t[style] || t.d : null; }
// bước lướt thấp (nhấn đúp hướng): tới – hạ trọng tâm, đổ người, chân sau đạp dài; lùi – ngả nhẹ, chân trước duỗi trượt theo
POSE.stepF = P([22, -6, 0, 0, 0, 0, 58, -10, -42, -74, 20, 0, 0]);
POSE.stepB = P([-8, 2, 0, 0, 0, 0, 44, 12, -18, -56, 14, 0, 0]);
// chạm đất mạnh: khuỵu sâu đỡ lực rơi
POSE.landC = P([16, -2, 0, 0, 0, 0, 62, -30, -16, -70, 26, 0, 0]);
// vũ khí nặng đang chạy: không đâm búa như giáo – kéo đầu búa ra sau ngang vai, lao tới vung ngang toàn thân, đà kéo người xoay theo
TRK.lungeAtk.heavy = [KK(0.16, B(two({ l: -6, h: -2, f: [-14, 40], w: 262, ft: 24, bt: -34, hd: 8 })), { L: -4, tw: -0.8 }),
  KK(0.327, B(two({ l: 22, h: 4, f: [58, 32], w: 96, ft: 50, bt: -42, hd: 20 })), { L: 26, tw: 1, e: 'o' }),
  KK(0.481, B(two({ l: 28, h: 6, f: [40, 16], w: 50, ft: 52, bt: -44, hd: 21 })), { L: 28, tw: 1.1 }),
  KK(0.72, B(two({ l: 18, h: 2, f: [30, 22], w: 74, ft: 44, bt: -40, hd: 16 })), { L: 18, tw: 0.5 }), KG(1)];
// thế thủ phụ: đứng lâu thì đổi thế như võ sĩ thật đang dò đòn (kiếm hạ thấp, đao gedan, đại kiếm vác vai vom Tag, búa hạ đầu xuống đất, giáo hạ mũi, quyền hạ tay trước)
export const GUARD2 = {
  one: B({ l: 6, h: 0, f: [30, 14], b: [10, 24], w: 72, ft: 28, bt: -34, hd: 9 }),
  katana: B(two({ l: 6, h: 0, f: [28, 12], w: 76, ft: 28, bt: -34, hd: 10, go: 13 })),
  great: B(two({ l: 2, h: -2, f: [12, 44], w: 214, ft: 28, bt: -34, hd: 9, go: 14 })),
  heavy: B(two({ l: 12, h: 2, f: [24, 6], w: 56, ft: 30, bt: -36, hd: 11, go: 14 })),
  pole: B(two({ l: 8, h: 0, f: [28, 10], w: 78, ft: 30, bt: -36, hd: 10, go: 30 })),
  fist: B({ l: 12, h: -8, f: [24, 34], b: [22, 54], w: 120, ft: 26, bt: -32, hd: 9 })
};

// =====================================================================================================================
// ---------- TUNG CHIÊU NHƯ VÕ THẬT (đợt 12): mỗi chiêu một thế tay riêng, vũ khí được cất/giữ tự nhiên ----------
// need: 'two' cần cả hai tay (vũ khí cất vào bao ở hông / đeo sau lưng; găng/vuốt đeo tay thì giữ nguyên)
//       'one' một tay tung chiêu (C), tay kia (S) giữ vũ khí hạ thấp nếu là vũ khí một tay/hai tay; khiên, song kiếm: cất vũ khí, tay trước tung
//       'keep' không cần tay trống (dậm chân, gồng khí, lao người) · 'wpn' chiêu bằng chính vũ khí (vung kiếm phóng trăng khí…), tay không thì chém bằng sống bàn tay
// Mỗi thế: W gom lực (giữ, run tay) → R xuất chiêu (bung nhanh tR giây, kết thúc đúng lúc chiêu bắn ra). Tay: [hình bàn tay, hướng ngón (độ, 0 xuống, 90 trước, 180 lên), phía lòng bàn tay ±1]
// Hình bàn tay: palm xoè · cup khum · claw móng vuốt căng · knife sống bàn tay · fist nắm · point chỉ một ngón · two hai ngón · seal kết ấn (thẳng, khép) · grip nắm cổ tay kia
// org: điểm phát chiêu: mid giữa hai lòng bàn tay · C tay tung chiêu · mouth miệng · eye mắt · up trên hai tay giơ cao · W lưỡi vũ khí
// Toạ độ đích tay so với khớp hông (y lên), như B(): đứng thẳng vai ở ~(2, 49), tay vươn tối đa 57, đầu ~(0, 66)
const CK = (o, sh, ex) => ({ p: B(o), o, sh: sh || [['palm', null, 1], ['palm', null, 1]], tw: 0, L: 0, ...(ex || {}) });
const CW = (need, org, W, R, o) => ({ need, org, W, R, tR: 0.08, chan: 'hold', hold: 1, ...(o || {}) });
// đợt 14: thế tấn rộng & thấp hơn (gồng chiêu là dồn trọng lượng xuống chân: bàn chân mở rộng hơn thế thủ, gối khuỵu, hông hạ)
const KN = { ft: 36, bt: -44, hd: 20 }, LUN = { ft: 48, bt: -52, hd: 22 }, LOW = { ft: 42, bt: -50, hd: 30 }, TALL = { ft: 26, bt: -34, hd: 8 };
const KNEEL = [86, -4, -12, -96]; // quỳ một gối: đùi trước nằm ngang, gối sau chạm đất
export const CS = {
  // Thần chưởng: khum hai bàn tay ôm khối khí ở hông sau (tay trên úp, tay dưới ngửa), vặn hông ra sau → đẩy song chưởng: hai cổ tay áp nhau, mười ngón xoè trên-dưới
  kame: CW('two', 'mid', CK({ l: -10, h: 6, f: [-20, 6], b: [-18, 15], ...KN }, [['cup', -90, 1], ['cup', -90, -1]], { tw: -0.75, L: -5 }),
    CK({ l: 14, h: -4, f: [70, 38], b: [69, 44], ...LUN }, [['palm', 130, 1], ['palm', 50, -1]], { tw: 0.45, L: 10 }), { tR: 0.09 }),
  // chưởng tím: hai lòng bàn tay úp ra ngoài cạnh vai sau
  galick: CW('two', 'mid', CK({ l: -12, h: 2, f: [-12, 48], b: [-14, 55], ...KN }, [['palm', 180, 1], ['palm', 180, 1]], { tw: -0.8, L: -5 }),
    CK({ l: 14, h: -4, f: [70, 42], b: [69, 48], ...LUN }, [['palm', 130, 1], ['palm', 50, -1]], { tw: 0.45, L: 10 }), { tR: 0.09 }),
  // tối thượng pháo: dang thẳng hai tay sang hai bên (tụ khí hai đầu tay) → đập hai bàn tay vào nhau phía trước ngang mặt
  flash: CW('two', 'mid', CK({ l: -6, h: -6, f: [44, 54], b: [-44, 52], ...KN }, [['palm', 120, 1], ['palm', -120, -1]], { tw: -0.2 }),
    CK({ l: 12, h: -6, f: [70, 50], b: [69, 56], ...LUN }, [['palm', 130, 1], ['palm', 50, -1]], { tw: 0.4, L: 8 }), { tR: 0.1 }),
  // hư thức: hai tay mở hai bên nâng hai khối (đỏ/xanh) → tay trước chỉ thẳng, tay sau rút về hông
  purple: CW('two', 'C', CK({ l: 2, h: -4, f: [34, 36], b: [-26, 34], ...KN }, [['claw', 150, 1], ['claw', -150, -1]], { tw: -0.3 }),
    CK({ l: 10, h: -2, f: [72, 46], b: [-6, 10], ...LUN }, [['two', 90, 1], ['fist', null, 1]], { tw: 0.5, L: 6 }), { tR: 0.09 }),
  // linh hoàn chỉ: duỗi tay ngắm bằng ngón trỏ, tay kia nắm cổ tay giữ – giật nòng khi bắn
  gun: CW('two', 'C', CK({ l: 4, h: -2, f: [68, 46], b: [56, 41], ...KN }, [['point', 90, 1], ['grip', null, 1]], { tw: 0.2, join: [-12, 4] }),
    CK({ l: -4, h: 2, f: [64, 54], b: [52, 48], ...KN }, [['point', 96, 1], ['grip', null, 1]], { tw: 0.1, L: -6, join: [-12, 4] }), { tR: 0.05 }),
  // chỉ một ngón (búng phản thức, lục trượng): giơ ngón trỏ cạnh vai → chỉ thẳng vào đối thủ
  gun1: CW('one', 'C', CK({ l: -2, h: -2, f: [8, 52], b: [18, 30], ...KN }, [['point', 180, 1], ['fist', null, 1]], { tw: -0.3 }),
    CK({ l: 8, h: -2, f: [72, 46], b: [6, 22], ...KN }, [['point', 90, 1], ['fist', null, 1]], { tw: 0.4, L: 5 }), { tR: 0.06 }),
  // ma quang: hai ngón áp trán dồn khí → phóng thẳng tay
  makanko: CW('one', 'C', CK({ l: -4, h: -4, f: [12, 66], b: [-2, 18], ...KN }, [['two', 160, 1], ['fist', null, 1]], { tw: -0.25 }),
    CK({ l: 10, h: -4, f: [72, 48], b: [-4, 16], ...LUN }, [['two', 90, 1], ['fist', null, 1]], { tw: 0.5, L: 8 }), { tR: 0.08 }),
  // gầm: hít sâu ngửa đầu, hai tay khum trước miệng → chồm tới gầm, hai tay bật dạt ra hai bên
  breath: CW('two', 'mouth', CK({ l: -12, h: -14, f: [18, 58], b: [16, 63], ...KN }, [['cup', 150, -1], ['cup', 150, 1]], { tw: -0.2 }),
    CK({ l: 18, h: 12, f: [30, 22], b: [-30, 24], ...LUN }, [['palm', 120, 1], ['palm', -120, -1]], { tw: 0.3, L: 6 }), { tR: 0.08 }),
  // hỏa độn: kết ấn hổ trước ngực → đưa vòng tay lên miệng thổi lửa
  katon: CW('two', 'mouth', CK({ l: 0, h: 2, f: [24, 42], b: [23, 45], ...KN }, [['seal', 175, 1], ['seal', 175, -1]], { tw: -0.1, join: [-1, -3] }),
    CK({ l: 14, h: 10, f: [16, 60], b: [-10, 22], ...LUN }, [['cup', 120, -1], ['fist', null, 1]], { tw: 0.3, L: 6 }), { tR: 0.08 }),
  // cầu xoáy: tay tung chiêu ngửa trước ngực nâng quả cầu, tay kia úp phía trên vờn nắn → lao tới ấn thẳng quả cầu vào đối thủ
  spiral: CW('two', 'C', CK({ l: 8, h: 0, f: [32, 28], b: [32, 45], ...KN }, [['claw', 90, -1], ['claw', 90, 1]], { tw: 0.1 }),
    CK({ l: 30, h: -10, f: [74, 36], b: [-24, 30], ...LUN }, [['claw', 90, -1], ['palm', -110, -1]], { tw: 0.7, L: 12 }), { tR: 0.07, chan: 'dash' }),
  spiralBig: CW('two', 'C', CK({ l: 4, h: -4, f: [34, 24], b: [30, 58], ...KN }, [['claw', 90, -1], ['claw', 90, 1]], { tw: 0.1 }),
    CK({ l: 30, h: -10, f: [74, 38], b: [-24, 30], ...LUN }, [['claw', 90, -1], ['palm', -110, -1]], { tw: 0.7, L: 12 }), { tR: 0.08, chan: 'dash' }),
  // lôi thủ: hạ thấp người như chạy nước rút, tay tung chiêu thõng xuống bên hông toé sét, tay kia nắm cổ tay → lao đâm thẳng tay
  chidori: CW('two', 'C', CK({ l: 26, h: -10, f: [10, -14], b: [6, -4], ...LOW }, [['claw', 10, 1], ['grip', null, 1]], { tw: -0.2, join: [-4, -11] }),
    CK({ l: 34, h: -12, f: [78, 28], b: [-24, 20], ...LUN }, [['knife', 92, 1], ['palm', -110, -1]], { tw: 0.8, L: 14 }), { tR: 0.07, chan: 'dash' }),
  // quyền phóng: kéo nắm đấm về hông (khuỷu ra sau), tay kia vươn trước ngắm → đấm thẳng, tay kia giật về hông
  chamber: CW('one', 'C', CK({ l: -6, h: 0, f: [-8, 16], b: [34, 40], ...KN }, [['fist', null, 1], ['palm', 160, 1]], { tw: -0.85, L: -4 }),
    CK({ l: 18, h: -4, f: [74, 42], b: [-6, 14], ...LUN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.75, L: 12 }), { tR: 0.07 }),
  chamberDash: CW('one', 'C', CK({ l: 18, h: -8, f: [-10, 12], b: [30, 34], ...LOW }, [['fist', null, 1], ['palm', 160, 1]], { tw: -0.9, L: -6 }),
    CK({ l: 26, h: -8, f: [76, 36], b: [-8, 14], ...LUN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.8, L: 12 }), { tR: 0.07, chan: 'dash' }),
  // chưởng một tay: kéo lòng bàn tay về cạnh tai → đẩy thẳng chưởng
  palm1: CW('one', 'C', CK({ l: -6, h: 0, f: [2, 50], b: [30, 36], ...KN }, [['palm', 175, 1], ['palm', 150, 1]], { tw: -0.7, L: -3 }),
    CK({ l: 14, h: -4, f: [72, 46], b: [-6, 18], ...LUN }, [['palm', 120, 1], ['fist', null, 1]], { tw: 0.6, L: 10 }), { tR: 0.07 }),
  // liên hoàn chưởng: hai bàn tay thu trước ngực → luân phiên đâm chưởng (kênh)
  barrage: CW('two', 'C', CK({ l: 4, h: 0, f: [14, 38], b: [10, 36], ...KN }, [['palm', 170, 1], ['palm', 170, 1]], { tw: -0.4 }),
    CK({ l: 12, h: -2, f: [72, 42], b: [12, 34], ...LUN }, [['palm', 120, 1], ['palm', 170, 1]], { tw: 0.4, L: 6 }), { tR: 0.06, chan: 'barrage' }),
  // cung linh khí: tay trước đẩy cánh cung, tay sau kéo dây sát má → buông dây, tay sau bật ra sau
  bow: CW('two', 'S', CK({ l: 0, h: 2, f: [-4, 56], b: [68, 48], ...KN }, [['fist', null, 1], ['fist', 180, 1]], { tw: -0.2 }),
    CK({ l: 2, h: 2, f: [-16, 52], b: [68, 48], ...KN }, [['palm', -100, 1], ['fist', 180, 1]], { tw: -0.1, L: -2 }), { tR: 0.05 }),
  // đĩa khí: giơ cao tay ngửa nâng đĩa trên đầu → vung tay ném xuống trước
  discUp: CW('one', 'C', CK({ l: -6, h: -8, f: [6, 96], b: [24, 30], ...KN }, [['palm', 180, -1], ['fist', null, 1]], { tw: -0.4 }),
    CK({ l: 20, h: 2, f: [70, 38], b: [-12, 22], ...LUN }, [['palm', 100, 1], ['fist', null, 1]], { tw: 0.7, L: 10 }), { tR: 0.07 }),
  // phi luân: ôm đĩa sát vai sau, vặn hông → quăng ngang, tay kia vung ngược giữ thăng bằng
  discSide: CW('one', 'C', CK({ l: -10, h: 2, f: [-16, 44], b: [26, 30], ...KN }, [['palm', -90, -1], ['fist', null, 1]], { tw: -1 }),
    CK({ l: 20, h: -2, f: [72, 42], b: [-24, 26], ...LUN }, [['palm', 92, -1], ['palm', -110, -1]], { tw: 0.9, L: 10 }), { tR: 0.07 }),
  // ném hai tay: nâng khối năng lượng qua đầu → ném hai tay xuống trước
  throw2: CW('two', 'up', CK({ l: -12, h: -14, f: [12, 98], b: [4, 100], ...TALL }, [['palm', 180, -1], ['palm', 180, 1]], { tw: -0.2 }),
    CK({ l: 26, h: 4, f: [52, 26], b: [50, 30], ...LUN }, [['palm', 110, 1], ['palm', 100, -1]], { tw: 0.5, L: 10 }), { tR: 0.1 }),
  // gọi sấm: tay chỉ thẳng lên trời → bổ tay xuống chỉ vào đối thủ
  sky: CW('one', 'C', CK({ l: -4, h: -14, f: [6, 104], b: [22, 32], ...KN }, [['point', 180, 1], ['fist', null, 1]], { tw: -0.2 }),
    CK({ l: 14, h: 0, f: [70, 40], b: [-6, 18], ...LUN }, [['point', 105, 1], ['fist', null, 1]], { tw: 0.5, L: 6 }), { tR: 0.08 }),
  // gọi mưa: dang hai tay lên trời → quét hai tay xuống chỉ về đối thủ
  sky2: CW('two', 'up', CK({ l: -8, h: -18, f: [26, 96], b: [-18, 96], ...TALL }, [['palm', 160, -1], ['palm', -160, 1]], { tw: 0 }),
    CK({ l: 16, h: 0, f: [54, 32], b: [46, 22], ...LUN }, [['palm', 110, 1], ['palm', 100, 1]], { tw: 0.4, L: 6 }), { tR: 0.1 }),
  // đập đất: giơ bàn tay cạnh đầu → quỳ một gối, đập lòng bàn tay xuống đất
  slam: CW('one', 'C', CK({ l: 2, h: -2, f: [6, 64], b: [20, 30], ...KN }, [['palm', 175, 1], ['fist', null, 1]], { tw: -0.4 }),
    CK({ l: 58, h: -26, f: [46, -38], b: [-10, 8], lg: KNEEL, hd: 0 }, [['palm', 92, 1], ['fist', null, 1]], { tw: 0.2, L: 4 }), { tR: 0.08 }),
  slam2: CW('two', 'C', CK({ l: -4, h: -6, f: [10, 66], b: [6, 70], ...KN }, [['palm', 175, 1], ['palm', 175, 1]], { tw: -0.2 }),
    CK({ l: 58, h: -26, f: [46, -38], b: [40, -36], lg: KNEEL, hd: 0 }, [['palm', 92, 1], ['palm', 88, 1]], { tw: 0, L: 4 }), { tR: 0.08 }),
  // dậm đất: nhấc cao gối, hai nắm tay siết bên hông → dậm mạnh, hạ trọng tâm
  stomp: CW('keep', 'C', CK({ l: 2, h: -4, f: [18, 22], b: [-10, 20], ft: 30, bt: -30, hd: 2, fy: 40 }, [['fist', null, 1], ['fist', null, 1]], { tw: -0.2 }),
    CK({ l: 16, h: 6, f: [30, 6], b: [-16, 8], ft: 44, bt: -44, hd: 28 }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.2 }), { tR: 0.07 }),
  // siết: vươn tay mở rộng về phía đối thủ → nắm chặt lại kéo về
  grasp: CW('one', 'C', CK({ l: 8, h: -4, f: [68, 48], b: [10, 26], ...KN }, [['claw', 95, 1], ['fist', null, 1]], { tw: 0.3 }),
    CK({ l: 0, h: 0, f: [44, 46], b: [6, 22], ...KN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.1, L: -4 }), { tR: 0.07 }),
  // ấn: giơ lòng bàn tay lên cao → ấn mạnh xuống
  press: CW('one', 'C', CK({ l: -4, h: -8, f: [24, 88], b: [16, 28], ...KN }, [['palm', 180, -1], ['fist', null, 1]], { tw: -0.2 }),
    CK({ l: 18, h: 0, f: [62, 24], b: [0, 20], ...LUN }, [['palm', 90, 1], ['fist', null, 1]], { tw: 0.4, L: 4 }), { tR: 0.07 }),
  // ấn hai ngón: dựng hai ngón trước ngực → hất về trước
  seal1: CW('one', 'C', CK({ l: 0, h: -2, f: [24, 46], b: [10, 24], ...KN }, [['two', 178, 1], ['fist', null, 1]], { tw: -0.1 }),
    CK({ l: 10, h: -2, f: [66, 46], b: [4, 22], ...KN }, [['two', 100, 1], ['fist', null, 1]], { tw: 0.4, L: 4 }), { tR: 0.06 }),
  // nhãn thuật: hai ngón đặt cạnh mắt → hất tay về phía đối thủ, mắt nhìn trừng
  eye: CW('one', 'eye', CK({ l: -2, h: -4, f: [14, 64], b: [10, 26], ...KN }, [['two', 170, 1], ['fist', null, 1]], { tw: -0.1 }),
    CK({ l: 10, h: 6, f: [66, 52], b: [4, 22], ...KN }, [['palm', 100, 1], ['fist', null, 1]], { tw: 0.3, L: 3 }), { tR: 0.07 }),
  // kết ấn: hai bàn tay áp nhau dựng trước ngực (đổi ấn liên tục) → đẩy chưởng tay trước
  seal: CW('two', 'C', CK({ l: 2, h: 2, f: [24, 42], b: [23, 45], ...KN }, [['seal', 175, 1], ['seal', 175, -1]], { tw: -0.1, join: [-1, -3] }),
    CK({ l: 14, h: -4, f: [72, 44], b: [-4, 16], ...LUN }, [['palm', 120, 1], ['fist', null, 1]], { tw: 0.5, L: 8 }), { tR: 0.07, seals: 1 }),
  // ấn chữ thập (phân thân): hai ngón hai tay bắt chéo trước ngực
  cross: CW('two', 'C', CK({ l: 2, h: 0, f: [22, 42], b: [24, 44], ...KN }, [['two', 150, 1], ['two', -150, -1]], { tw: 0, join: [2, -2] }),
    CK({ l: 0, h: -6, f: [24, 44], b: [26, 46], ...KN }, [['two', 160, 1], ['two', -160, -1]], { tw: 0, join: [2, -2] }), { tR: 0.06 }),
  // nâng: hai lòng bàn tay ngửa thấp trước hông → nâng mạnh lên (đất trồi)
  lift: CW('two', 'C', CK({ l: 18, h: 0, f: [30, 2], b: [24, 4], ...LOW }, [['palm', 92, -1], ['palm', 92, -1]], { tw: -0.1 }),
    CK({ l: -4, h: -10, f: [44, 60], b: [36, 62], ...TALL }, [['palm', 150, -1], ['palm', 150, -1]], { tw: 0.2 }), { tR: 0.09 }),
  // quạt gió: vung hai tay thấp ra sau → quét vòng lên trước
  sweep: CW('two', 'C', CK({ l: -6, h: 2, f: [-30, 8], b: [-26, 14], ...KN }, [['palm', -120, 1], ['palm', -120, 1]], { tw: -0.9 }),
    CK({ l: 8, h: -8, f: [48, 62], b: [40, 58], ...LUN }, [['palm', 140, 1], ['palm', 140, 1]], { tw: 0.8, L: 6 }), { tR: 0.08 }),
  // chém bằng sống bàn tay: giơ tay cao qua vai → bổ chéo xuống
  chop: CW('one', 'C', CK({ l: -8, h: -4, f: [-6, 86], b: [24, 30], ...KN }, [['knife', 200, 1], ['fist', null, 1]], { tw: -0.8 }),
    CK({ l: 22, h: 4, f: [48, 16], b: [-8, 16], ...LUN }, [['knife', 60, 1], ['fist', null, 1]], { tw: 0.8, L: 10 }), { tR: 0.07 }),
  // co người – bung: co người ôm ngực, gồng → bung toàn thân, hai tay dang rộng
  repel: CW('two', 'mid', CK({ l: 24, h: 10, f: [16, 40], b: [14, 42], ...LOW }, [['fist', null, 1], ['fist', null, 1]], { tw: 0, join: [0, -3] }),
    CK({ l: -12, h: -14, f: [42, 56], b: [-42, 54], ...TALL }, [['palm', 120, 1], ['palm', -120, -1]], { tw: 0 }), { tR: 0.07 }),
  // lóa quang: hai bàn tay xoè đặt trước trán → loé sáng, ngửa đầu
  flare: CW('two', 'eye', CK({ l: 4, h: 4, f: [18, 60], b: [16, 64], ...KN }, [['palm', 170, 1], ['palm', 170, -1]], { tw: 0 }),
    CK({ l: -10, h: -14, f: [22, 68], b: [20, 72], ...TALL }, [['palm', 175, 1], ['palm', 175, -1]], { tw: 0 }), { tR: 0.05 }),
  // thời gian ngưng: tay che ngang mặt → dang rộng hai tay
  spread: CW('two', 'mid', CK({ l: 4, h: 4, f: [22, 58], b: [10, 34], ...KN }, [['palm', 160, 1], ['fist', null, 1]], { tw: -0.4 }),
    CK({ l: -10, h: -12, f: [44, 58], b: [-44, 56], ...TALL }, [['palm', 120, 1], ['palm', -120, -1]], { tw: 0.1 }), { tR: 0.08 }),
  // kết giới: bắt chéo cẳng tay trước ngực → dang ra, lòng bàn tay hướng ngoài
  ward: CW('two', 'mid', CK({ l: 6, h: 4, f: [18, 46], b: [20, 44], ...KN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0 }),
    CK({ l: -2, h: -4, f: [44, 50], b: [-36, 46], ...KN }, [['palm', 150, 1], ['palm', -150, -1]], { tw: 0.1 }), { tR: 0.06 }),
  // hồi nguyên: chắp tay trước ngực, cúi đầu → mở nhẹ hai tay
  pray: CW('two', 'mid', CK({ l: 4, h: 12, f: [22, 40], b: [21, 43], ...TALL }, [['seal', 178, 1], ['seal', 178, -1]], { tw: 0, join: [-1, -3] }),
    CK({ l: -4, h: -8, f: [36, 34], b: [-26, 32], ...TALL }, [['palm', 140, -1], ['palm', -140, 1]], { tw: 0 }), { tR: 0.1 }),
  // bộc phát khí: khom người, hai nắm tay siết cạnh hông, run → bung ngực, ngửa đầu hét
  powerup: CW('keep', 'mid', CK({ l: 24, h: 16, f: [14, 6], b: [-8, 8], ...LOW }, [['fist', null, 1], ['fist', null, 1]], { tw: 0 }),
    CK({ l: -12, h: -20, f: [20, 14], b: [-20, 16], ft: 40, bt: -46, hd: 24 }, [['fist', null, 1], ['fist', null, 1]], { tw: 0 }), { tR: 0.1, hold: 2 }),
  // uy áp: đứng thẳng, ưỡn ngực, mắt trừng – không cần tay
  will: CW('keep', 'eye', CK({ l: 6, h: 6, f: [20, 18], b: [-12, 16], ...KN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0 }),
    CK({ l: -8, h: -10, f: [22, 12], b: [-18, 14], ft: 34, bt: -40, hd: 14 }, [['fist', null, 1], ['fist', null, 1]], { tw: 0 }), { tR: 0.08 }),
  // thế thân / bản năng: thả lỏng một nhịp, tay kết ấn nhanh
  calm: CW('keep', 'C', CK({ l: 2, h: 2, f: [22, 40], b: [8, 24], ...KN }, [['two', 178, 1], ['fist', null, 1]], { tw: 0 }),
    CK({ l: 0, h: 0, f: [22, 42], b: [8, 24], ...KN }, [['two', 178, 1], ['fist', null, 1]], { tw: 0 }), { tR: 0.04 }),
  // húc tới: chụm hai cẳng tay chắn trước mặt, hạ thấp → lao vai trước
  rushS: CW('keep', 'C', CK({ l: 26, h: -8, f: [24, 34], b: [22, 38], ...LOW }, [['fist', null, 1], ['fist', null, 1]], { tw: -0.3 }),
    CK({ l: 34, h: -10, f: [30, 36], b: [26, 40], ...LUN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.4, L: 10 }), { tR: 0.06, chan: 'dash' }),
  // cước lốc: khom thấp lấy đà → bật xoay người tung cước
  rushK: CW('keep', 'C', CK({ l: 24, h: -6, f: [14, 30], b: [-12, 26], ...LOW }, [['fist', null, 1], ['fist', null, 1]], { tw: -0.6 }),
    CK({ l: 20, h: -6, f: [20, 34], b: [-16, 30], ...LUN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.4, L: 8 }), { tR: 0.05, chan: 'dash' }),
  // liên quyền: hai nắm đấm thu trước ngực → luân phiên đấm như súng máy (kênh)
  gatling: CW('two', 'C', CK({ l: 8, h: -2, f: [12, 38], b: [8, 40], ...KN }, [['fist', null, 1], ['fist', null, 1]], { tw: -0.5 }),
    CK({ l: 18, h: -4, f: [56, 40], b: [10, 38], ...LUN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.4, L: 6 }), { tR: 0.05, chan: 'gatling' }),
  // thuấn bộ: khom người dồn lực chân (vũ khí giữ trong tay)
  dashK: CW('keep', 'C', CK({ l: 26, h: -6, f: [20, 26], b: [-8, 24], ...LOW }, [['fist', null, 1], ['fist', null, 1]], { tw: -0.3 }),
    CK({ l: 30, h: -8, f: [26, 28], b: [-12, 24], ...LUN }, [['fist', null, 1], ['fist', null, 1]], { tw: 0.3, L: 8 }), { tR: 0.04 }),
  // ---- chiêu bằng vũ khí: khung lấy từ bộ đòn của chính vũ khí (chém bổ, xoay, hất, đâm…); tay không chém bằng sống bàn tay ----
  wslash: CW('wpn', 'W', null, null, { mv: 'slashDown', tR: 0.08 }),
  wspin: CW('wpn', 'W', null, null, { mv: 'spin', tR: 0.09 }),
  wup: CW('wpn', 'W', null, null, { mv: 'slashUp', tR: 0.08 }),
  wthrust: CW('wpn', 'W', null, null, { mv: 'thrust', tR: 0.05 }),
  wdash: CW('wpn', 'W', null, null, { mv: 'thrust', tR: 0.06, chan: 'dash', crouch: 1 }),
  // dựng vũ khí trước mặt (lưỡi hướng lên) → chỉ mũi về đối thủ
  present: CW('wpn', 'W', null, null, { mv: 'present', tR: 0.08 }),
  // giơ vũ khí lên cao (mũi chúc xuống) → cắm phập xuống đất trước mặt
  plant: CW('wpn', 'W', null, null, { mv: 'plant', tR: 0.08 })
};
// khung riêng cho 'present' / 'plant' (kiếm một tay; vũ khí hai tay dùng twoGrip khi vẽ)
const WK = { present: [B({ l: 0, h: -2, f: [22, 40], b: [10, 24], w: 180, ...KN }), B({ l: 14, h: -2, f: [54, 40], b: [-4, 18], w: 96, ...LUN })],
  plant: [B({ l: -6, h: -10, f: [14, 82], b: [8, 84], w: 0, ...TALL }), B({ l: 34, h: 6, f: [40, 10], b: [36, 14], w: 2, ...LOW })] };
// chiêu → thế tung (theo id gốc, rồi theo dạng chiêu sinh tự động, rồi theo loại)
const CS_ID = { beam: 'kame', orb: 'spiral', bigorb: 'spiralBig', ball: 'throw2', disc: 'discUp', ki: 'barrage', flare: 'flare', fire: 'katon', firefist: 'chamber', dragon: 'katon', breath: 'breath',
  blackfire: 'eye', thunder: 'sky', raikiri: 'chidori', storm: 'sky2', tornado: 'sweep', windcut: 'chop', sword3: 'wspin', ice: 'slam', water: 'seal', freeze: 'slam', grimoire: 'lift', sand: 'grasp',
  wall: 'slam2', quake: 'stomp', chain: 'seal', gravity: 'press', push: 'repel', anti: 'wslash', getsu: 'wslash', blades: 'sky', blink: 'dashK', omni: 'wdash', fist: 'chamber', gatling: 'gatling',
  rush: 'rushK', haki: 'will', clone: 'cross', sub: 'calm', shield: 'ward', heal: 'pray', aura: 'powerup', gold: 'powerup', titan: 'powerup', meteor: 'sky2', starfall: 'sky2', omega: 'flash',
  kurotsuki: 'wslash', sakura: 'present', icedrag: 'wup', cero: 'gun', kidobolt: 'palm1', sixrods: 'gun1', coffin2: 'grasp', spear13: 'wthrust', flamek: 'plant', quincy: 'bow', blackflash: 'dashK',
  purple: 'purple', red: 'gun1', blue: 'seal1', dismantle: 'chop', fuga: 'bow', waterbr: 'wdash', sunbr: 'wdash', thunderbr: 'wdash', flamebr: 'wdash', serious: 'chamber', rock: 'chamberDash',
  godspeed: 'powerup', smash: 'chamber', halfhalf: 'slam', explode: 'palm1', ora: 'gatling', timestop: 'spread', titanshift: 'powerup', gates: 'powerup', kamui: 'eye', asura: 'wdash', instinct: 'calm',
  galick: 'galick', makanko: 'makanko', laxus: 'breath', spiritgun: 'gun' };
const CS_FORM = { cau: 'palm1', lien: 'barrage', luan: 'discSide', tram: 'wslash', chuong: 'kame', xung: 'rushS', tru: 'sky', vu: 'sky2', bao: 'repel', loc: 'sweep', long: 'seal', tien: 'bow', liet: 'throw2', thien: 'throw2' };
const CS_T = { beam: 'kame', dash: 'spiral', meteor: 'throw2', proj: 'palm1', wave: 'repel', dragon: 'seal', strike: 'sky', rain: 'sky2', line: 'slam', wall: 'slam2', well: 'press', blink: 'dashK', omni: 'wdash', fist: 'chamber', gatling: 'gatling', clone: 'cross', counter: 'calm', buff: 'powerup' };
export function castStyleId(sk) { return !sk ? 'palm1' : CS_ID[sk.base || sk.id] || CS_FORM[sk.form] || CS_T[sk.t] || 'palm1'; }
export function castStyle(sk) { return CS[castStyleId(sk)]; }
// ---- vũ khí khi tung chiêu ----
// cất vũ khí: 'hip' giắt/tra bao bên hông · 'back' đeo chéo sau lưng · null (vũ khí đeo tay / phi tiêu: không cần cất)
export function stowOf(w) { if (!w) return null; const d = w.draw || {}, t = d.t || 'none';
  if (t === 'none' || t === 'gaunt' || t === 'claw') return null;
  if (w.kind === 'gun') return t === 'bow' || t === 'xbow' || d.tube || d.wide || d.barrels || d.tank || d.scope || (d.len || 30) >= 36 ? 'back' : 'hip';
  if (w.g === 'heavy' || t === 'pole' || t === 'bat' || t === 'pan' || t === 'saw' || t === 'cleaver' || (t === 'blade' && (d.len || 0) >= 96) || (t === 'saber' && d.twin)) return 'back';
  return 'hip'; }
// tay tung chiêu với thế một tay: 'F' tay trước (tay không, khiên, song kiếm – cất vũ khí) · 'B' tay sau (tay trước vẫn cầm vũ khí, hạ thấp)
export function castSide(w, cs) { if (!cs || cs.need !== 'one' || !w) return 'F'; const d = w.draw || {}; if (w.g === 'hand' || (d.t || 'none') === 'none' || d.shield || d.twin) return 'F'; return 'B'; }
// vũ khí phải cất khi tung chiêu? (thế hai tay, hoặc thế một tay mà tay trước phải tung)
export function castStow(w, cs) { if (!cs || !w) return null; if (cs.need === 'two' || (cs.need === 'wpn' && w.kind === 'gun')) return stowOf(w); if (cs.need === 'one' && castSide(w, cs) === 'F') return stowOf(w); return null; }
// thời gian rút lại vũ khí sau chiêu (giây) – không đánh bằng vũ khí trong lúc này (đỡ, né, chạy, chiêu khác vẫn được)
export function castRegrip(w, sk) { const m = castStow(w, castStyle(sk)); return m === 'back' ? 0.18 : m === 'hip' ? 0.12 : 0; }
// thời lượng các pha: g gom (tay về thế), tR bung (kết thúc đúng lúc chiêu bắn ra) – phần còn lại là giữ, dồn khí
export function castPhases(cs, T) { const tR = Math.min(cs.tR, T * 0.45), g = Math.max(0.035, Math.min(0.16, (T - tR) * 0.55)); return [g, tR]; }
// thế hai biến thể (tay trước / tay sau tung): dựng sẵn bằng B(); tay sau tung = đổi đích hai tay
const CSV = new Map();
function swapK(k) { const o = k.o; return { ...k, p: B({ ...o, f: o.b, b: o.f, fe: o.be, be: o.fe }), sh: [k.sh[1], k.sh[0]], join: k.join ? [-k.join[0], -k.join[1]] : null }; }
export function castKeys(id, side) { const key = id + side; let r = CSV.get(key); if (r) return r; const cs = CS[id]; if (!cs || !cs.W) return null;
  r = side === 'B' && cs.need === 'one' ? { W: swapK(cs.W), R: swapK(cs.R) } : { W: cs.W, R: cs.R }; CSV.set(key, r); return r; }
export { WK as CAST_WK, KNEEL as CAST_KNEEL };
// điểm phát chiêu lúc xuất (toạ độ so với gót chân, y âm là lên; nhân vật nhìn sang phải) – lõi trận đấu dùng để đặt đạn/chưởng đúng ở tay
const ORG = new Map(), ORG0 = [40, -88];
export function castOrigin(sk, w) { const cs = castStyle(sk); if (!cs || !cs.R || cs.need === 'keep' || cs.org === 'W') return ORG0;
  const side = castSide(w, cs), key = castStyleId(sk) + side; let o = ORG.get(key); if (o) return o;
  const K = castKeys(castStyleId(sk), side).R, foot = solve(K.p), cF = side === 'F', hx = cF ? J[8] : J[12], hy = cF ? J[9] : J[13], ex = cF ? J[6] : J[10], ey = cF ? J[7] : J[11];
  const fl = Math.hypot(hx - ex, hy - ey) || 1, ux = (hx - ex) / fl, uy = (hy - ey) / fl;
  if (cs.org === 'mid') o = [(J[8] + J[12]) / 2 + 7, (J[9] + J[13]) / 2 - foot];
  else if (cs.org === 'mouth') o = [J[4] + 10, J[5] + 4 - foot];
  else if (cs.org === 'eye') o = [J[4] + 9, J[5] - 2 - foot];
  else if (cs.org === 'S') o = [cF ? J[12] : J[8], (cF ? J[13] : J[9]) - foot];
  else o = [hx + ux * 9, hy + uy * 9 - foot];
  o = [Math.round(o[0] * 10) / 10, Math.round(o[1] * 10) / 10]; ORG.set(key, o); return o; }
// đặt một cánh tay của tư thế p để bàn tay tới (x, y) so với hông (y lên) – IK hai đoạn, khuỷu gập đúng chiều. side 0 tay trước, 1 tay sau
export function armTo(p, side, x, y) { solve(p); const sx = side ? J[24] : J[22], sy = side ? J[25] : J[23], a = armIK(sx, sy, x, J[1] - y, false, null), i = side ? 4 : 2; p[i] = a[0]; p[i + 1] = a[1]; }
// ---- đợt 26 (chA): khung chạm của đòn hất lên (móc ngược / chém hất) ----
// Trước đây khung "ra đòn" là điểm CUỐI vòng hất (lưỡi dựng đứng trên đầu) – lúc tính trúng (a0) và suốt khựng hình, lưỡi đã vượt quá đầu đối thủ
// trông như đánh trượt mà vẫn mất máu. Nay khung chạm nằm giữa vòng hất (lưỡi đang cắt chéo lên qua thân đối thủ), phần còn lại thành theo đà lên cao.
// Khung chạm đặt theo góc lưỡi: lưỡi chếch lên ~28° qua phía trước (118°), giới hạn 60–90% vòng hất (mỗi phong cách có vòng riêng).
export const CONTACT_W = { uppercut: 118 };
for (const S of [POSE, ...Object.values(STYLE)]) for (const k in CONTACT_W) { const t = S && S[k]; if (!Array.isArray(t) || t.length < 3 || t._cu || S === STYLE.dagger) continue; // dao găm cầm ngược: lưỡi dọc cẳng tay, đòn hất vốn là thốc cán – giữ nguyên
  const cw = S === STYLE.whip ? 96 : CONTACT_W[k]; // roi/xích mềm: dây võng cong lên – góc tay thấp hơn để đầu roi quất qua thân chứ không vắt qua đầu
  const a = t[0], b = t[1], dw = b[11] - a[11], u = Math.abs(dw) < 1 ? 0.75 : Math.min(0.9, Math.max(0.5, (cw - a[11]) / dw)), c = new Float32Array(N); for (let i = 0; i < N; i++) c[i] = a[i] + (b[i] - a[i]) * u; c[12] = b[12]; t[1] = c; t._cu = 1; }
// ---- đợt 24 (chB): thế tung của chiêu cơ chế mới (xdata.js) – khối thêm vào, không đổi thế cũ ----
import { XS_CS, XS_CAST } from './xdata.js';
Object.assign(CS_ID, XS_CS); Object.assign(CAST_BY_ID, XS_CAST);
