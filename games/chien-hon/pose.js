// Chiến Hồn – hệ khung xương và tư thế (độ). Hướng: 0 = thẳng xuống, 90 = phía trước, 180 = lên trên.
// Mỗi tư thế: [nghiêng thân, đầu, tayTrướcTrên, tayTrướcDưới(tuyệt đối), tayS.Trên, tayS.Dưới, đùiTrước, cẳngTrước(tuyệt đối), đùiSau, cẳngSau, hạ hông, góc vũ khí, xoay cả người]
const R = Math.PI / 180;
export const N = 13;
const P = (a) => Float32Array.from(a);
export const POSE = {
  guard:    P([6, 0, 30, 145, 15, 125, 22, -6, -22, -34, 5, 120, 0]),
  guardFist:P([8, 0, 35, 150, 20, 140, 22, -6, -22, -34, 6, 120, 0]),
  guardGun: P([4, 0, 72, 92, 45, 100, 18, -4, -20, -30, 3, 90, 0]),
  guardPole:P([6, 0, 45, 105, 15, 95, 24, -6, -24, -34, 6, 108, 0]),
  guardShield:P([6, 0, 30, 140, 60, 150, 22, -6, -22, -34, 6, 115, 0]),
  block:    P([-4, 8, 60, 175, 50, 170, 30, -4, -30, -40, 12, 178, 0]),
  hit:      P([-24, 26, -20, 20, -40, -10, 12, -10, -30, -40, 4, 40, 0]),
  air:      P([6, 0, 55, 145, -30, 40, 70, -20, 15, -55, 0, 130, 0]),
  fall:     P([0, -6, 110, 150, -60, -20, 30, 0, -15, -30, 0, 140, 0]),
  cast:     P([6, -4, 82, 92, 76, 92, 30, -4, -30, -40, 10, 100, 0]),
  chan:     P([14, -2, 88, 90, 85, 90, 38, -4, -34, -44, 14, 95, 0]),
  dashsk:   P([36, -10, 90, 90, -40, 10, 60, -20, -50, -60, 10, 90, 0]),
  raise:    P([2, -10, 160, 170, 150, 165, 22, -6, -22, -34, 6, 170, 0]),
  win:      P([0, -12, 165, 175, 20, 125, 14, -4, -14, -20, 0, 170, 0]),
  down:     P([0, 0, 30, 60, -30, 10, 4, 0, -4, 0, 0, 80, -90]),
  roll:     P([40, 0, 90, 160, 70, 160, 100, -60, 90, -70, 26, 120, 0]),
  backstep: P([-18, 4, 40, 150, 10, 120, 50, -30, -40, -70, 6, 120, 0]),
  // đòn đánh: [khởi, ra đòn]
  punch:    [P([0, 0, 15, 140, 40, 150, 24, -4, -26, -36, 8, 120, 0]), P([20, -4, 88, 90, 5, 110, 40, -2, -40, -48, 10, 95, 0])],
  punch2:   [P([4, 0, 40, 150, 10, 130, 24, -4, -26, -36, 8, 120, 0]), P([22, -4, 20, 150, 88, 90, 40, -2, -40, -48, 10, 120, 0])],
  kick:     [P([-6, 0, 50, 150, 10, 120, 80, -60, -16, -24, 4, 120, 0]), P([-18, 4, 60, 150, -10, 100, 100, 92, -14, -22, -6, 120, 0])],
  slashDown:[P([-8, -6, 165, 175, 40, 130, 24, -6, -24, -36, 6, 205, 0]), P([24, 4, 62, 70, 10, 100, 42, -2, -40, -50, 16, 55, 0])],
  slashUp:  [P([18, 4, 30, 40, 20, 120, 34, -4, -30, -40, 14, 15, 0]), P([-6, -8, 150, 165, 50, 140, 24, -6, -24, -36, 4, 165, 0])],
  thrust:   [P([-6, 0, 20, 120, 40, 140, 20, -6, -28, -38, 10, 92, 0]), P([26, -2, 90, 90, 10, 100, 46, 0, -46, -56, 16, 90, 0])],
  spin:     [P([10, 0, -30, -60, 60, 140, 30, -6, -30, -40, 12, -80, 0]), P([10, 0, 100, 100, 40, 120, 30, -6, -30, -40, 12, 280, 0])],
  lash:     [P([-10, -4, 170, 190, 40, 130, 24, -6, -24, -36, 6, 200, 0]), P([16, 2, 85, 90, 10, 110, 36, -4, -32, -44, 10, 90, 0])],
  uppercut: [P([20, 6, 10, 60, 50, 140, 40, -30, -30, -50, 22, 30, 0]), P([-6, -14, 168, 172, 20, 110, 30, 0, -10, -30, -6, 172, 0])],
  smash:    [P([-14, -8, 195, 200, 170, 190, 26, -6, -24, -36, 4, 215, 0]), P([28, 8, 70, 70, 60, 70, 44, -2, -42, -54, 22, 65, 0])],
  airSlash: [P([-6, -6, 155, 170, 40, 130, 60, -30, 10, -50, 0, 175, 0]), P([22, 4, 40, 40, -10, 80, 50, -20, 5, -45, 0, 25, 0])],
  dive:     [P([20, 10, 30, 0, -20, 40, 70, -40, 40, -60, 0, 0, 0]), P([30, 10, 25, -5, -20, 40, 60, -30, 30, -50, 0, -5, 0])],
  bite:     [P([0, 0, 30, 145, 15, 125, 22, -6, -22, -34, 5, 120, 0]), P([20, 0, 60, 100, 40, 110, 40, -2, -40, -48, 10, 95, 0])],
  slam:     [P([-14, -8, 195, 200, 170, 190, 26, -6, -24, -36, 4, 215, 0]), P([28, 8, 70, 70, 60, 70, 44, -2, -42, -54, 22, 65, 0])],
  shoot:    P([0, 0, 92, 92, 70, 95, 18, -4, -22, -32, 3, 92, 0]),
  bowAim:   P([0, 0, 90, 90, 90, 150, 18, -4, -22, -32, 3, 90, 0]),
  throwW:   [P([-8, 0, 170, 190, 40, 120, 22, -6, -22, -34, 6, 200, 0]), P([14, 0, 80, 70, 10, 110, 36, -4, -30, -40, 8, 80, 0])]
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
export const LEN = { thigh: 36, shin: 36, torso: 48, neck: 15, up: 27, fore: 25 };
export function solve(p) {
  const hipX = 0, hipY = -72 + p[10];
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
