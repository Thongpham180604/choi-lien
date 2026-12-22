// Nối Thú – 36 gương mặt thú cưng vẽ bằng canvas (hình tự vẽ, không dùng emoji/ảnh ngoài).
// drawPet(ctx, k, u): vẽ con thú loại k tại gốc toạ độ, u ≈ nửa bề rộng mặt. Gọi một lần cho mỗi ô rồi lưu vào ảnh đệm.
export const NAMES = [
  ['Mèo', 'Cat'], ['Cún', 'Puppy'], ['Gấu trúc', 'Panda'], ['Cáo', 'Fox'], ['Ếch', 'Frog'], ['Heo', 'Piglet'], ['Thỏ', 'Bunny'], ['Gấu', 'Bear'], ['Gấu túi', 'Koala'],
  ['Hổ', 'Tiger'], ['Sư tử', 'Lion'], ['Bò sữa', 'Cow'], ['Gà con', 'Chick'], ['Cánh cụt', 'Penguin'], ['Cú', 'Owl'], ['Chuột', 'Mouse'], ['Kỳ lân', 'Unicorn'], ['Ong', 'Bee'],
  ['Rùa', 'Turtle'], ['Bạch tuộc', 'Octopus'], ['Khỉ', 'Monkey'], ['Gấu mèo', 'Raccoon'], ['Hamster', 'Hamster'], ['Cừu', 'Sheep'], ['Nai', 'Deer'], ['Voi', 'Elephant'], ['Vịt', 'Duck'],
  ['Hải cẩu', 'Seal'], ['Nhím', 'Hedgehog'], ['Rồng', 'Dragon'], ['Kỳ giông', 'Axolotl'], ['Cua', 'Crab'], ['Cá', 'Fish'], ['Hươu cao cổ', 'Giraffe'], ['Ngựa vằn', 'Zebra'], ['Hà mã', 'Hippo']
];
// nền ô: 12 màu pastel, xoay vòng sao cho hai loại cạnh nhau khác màu
export const TILE_BG = ['#ffe1e7', '#ffead2', '#fff2bd', '#e2f6cf', '#d3f3e8', '#d6ecff', '#e1e3ff', '#eedfff', '#ffdcf1', '#f2e7d4', '#dcf1f0', '#fde0cf'];
export const tileBg = (k) => TILE_BG[(k * 5) % 12];
const INK = '#2a2140';

function C(o, x, y, r, f) { o.fillStyle = f; o.beginPath(); o.arc(x, y, r, 0, 6.2832); o.fill(); }
function E(o, x, y, rx, ry, f, rot = 0) { o.fillStyle = f; o.beginPath(); o.ellipse(x, y, rx, ry, rot, 0, 6.2832); o.fill(); }
function poly(o, pts, f) { o.fillStyle = f; o.beginPath(); pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); o.fill(); }
function shade(o, x, y, r, c, ry) { // khối đầu có sáng tối (nguồn sáng trên-trái)
  const g = o.createRadialGradient(x - r * 0.35, y - (ry || r) * 0.45, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, mix(c, '#ffffff', 0.35)); g.addColorStop(0.6, c); g.addColorStop(1, mix(c, '#000000', 0.18));
  E(o, x, y, r, ry || r, g);
}
export function mix(a, b, t) { const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function eyes(o, u, y, dx, kind = 'dot', r = 0.11) {
  for (const s of [-1, 1]) {
    const x = s * dx * u;
    if (kind === 'happy') { o.strokeStyle = INK; o.lineWidth = u * 0.07; o.lineCap = 'round'; o.beginPath(); o.arc(x, y * u + u * 0.04, r * u, Math.PI * 1.15, Math.PI * 1.85); o.stroke(); continue; }
    if (kind === 'big') { C(o, x, y * u, r * 1.6 * u, '#fff'); C(o, x + u * 0.02, y * u + u * 0.02, r * u, INK); C(o, x - r * 0.3 * u, y * u - r * 0.4 * u, r * 0.38 * u, '#fff'); continue; }
    E(o, x, y * u, r * u, r * 1.22 * u, INK); C(o, x - r * 0.35 * u, y * u - r * 0.45 * u, r * 0.38 * u, '#fff');
  }
}
function blush(o, u, y, dx, c = 'rgba(255,120,150,.45)') { E(o, -dx * u, y * u, 0.13 * u, 0.08 * u, c); E(o, dx * u, y * u, 0.13 * u, 0.08 * u, c); }
function smile(o, u, y, w = 0.12, kind = 'u') {
  o.strokeStyle = INK; o.lineWidth = u * 0.055; o.lineCap = 'round'; o.lineJoin = 'round'; o.beginPath();
  if (kind === 'w') { o.moveTo(-w * 2 * u, y * u); o.quadraticCurveTo(-w * u, y * u + w * 1.4 * u, 0, y * u); o.quadraticCurveTo(w * u, y * u + w * 1.4 * u, w * 2 * u, y * u); }
  else o.arc(0, y * u - w * 0.6 * u, w * u, Math.PI * 0.2, Math.PI * 0.8);
  o.stroke();
}
function nose(o, u, y, w, c = INK) { o.fillStyle = c; o.beginPath(); o.moveTo(-w * u, y * u - w * 0.4 * u); o.quadraticCurveTo(0, y * u - w * 0.9 * u, w * u, y * u - w * 0.4 * u); o.quadraticCurveTo(w * 0.4 * u, y * u + w * 0.7 * u, 0, y * u + w * 0.6 * u); o.quadraticCurveTo(-w * 0.4 * u, y * u + w * 0.7 * u, -w * u, y * u - w * 0.4 * u); o.fill(); C(o, -w * 0.3 * u, y * u - w * 0.3 * u, w * 0.22 * u, 'rgba(255,255,255,.55)'); }
function whisk(o, u, y, c = 'rgba(42,33,64,.55)') { o.strokeStyle = c; o.lineWidth = u * 0.03; o.lineCap = 'round'; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { o.beginPath(); o.moveTo(s * 0.3 * u, y * u + k * 0.05 * u); o.lineTo(s * 0.72 * u, y * u + k * 0.11 * u - 0.02 * u); o.stroke(); } }
function triEar(o, u, x, y, w, h, c, inner, tilt = 0) {
  for (const s of [-1, 1]) {
    const bx = s * x * u, by = y * u;
    poly(o, [[bx - w * u, by], [bx + s * tilt * u, by - h * u], [bx + w * u, by]], c);
    if (inner) poly(o, [[bx - w * 0.55 * u, by - 0.02 * u], [bx + s * tilt * u, by - h * 0.7 * u], [bx + w * 0.55 * u, by - 0.02 * u]], inner);
  }
}
function roundEar(o, u, x, y, r, c, inner) { for (const s of [-1, 1]) { C(o, s * x * u, y * u, r * u, c); if (inner) C(o, s * x * u, y * u, r * 0.55 * u, inner); } }

const PETS = [
  // 0 mèo
  (o, u) => { triEar(o, u, 0.48, -0.32, 0.24, 0.5, '#f39a3a', '#ffc2c8', 0.04); shade(o, 0, 0.08 * u, 0.78 * u, '#f6a548', 0.7 * u);
    o.fillStyle = '#d9761f'; for (const k of [-1, 0, 1]) { o.beginPath(); o.ellipse(k * 0.14 * u, -0.48 * u, 0.045 * u, 0.13 * u, 0, 0, 6.3); o.fill(); }
    E(o, 0, 0.32 * u, 0.36 * u, 0.24 * u, '#fff3e2'); eyes(o, u, 0.02, 0.3); nose(o, u, 0.22, 0.07, '#f07a8c'); smile(o, u, 0.34, 0.07, 'w'); whisk(o, u, 0.3); },
  // 1 cún
  (o, u) => { shade(o, 0, 0.05 * u, 0.74 * u, '#f3dcae'); E(o, 0.22 * u, -0.08 * u, 0.2 * u, 0.22 * u, '#c98d55');
    for (const s of [-1, 1]) E(o, s * 0.7 * u, 0.0 * u, 0.2 * u, 0.42 * u, '#9a6234', s * 0.35);
    E(o, 0, 0.36 * u, 0.32 * u, 0.24 * u, '#fffaf0'); eyes(o, u, -0.06, 0.28); nose(o, u, 0.24, 0.11); smile(o, u, 0.42, 0.08, 'w'); E(o, 0, 0.52 * u, 0.07 * u, 0.08 * u, '#f0707f'); },
  // 2 gấu trúc
  (o, u) => { roundEar(o, u, 0.52, -0.52, 0.2, '#2d2a35'); shade(o, 0, 0.06 * u, 0.78 * u, '#fbfbfd', 0.7 * u);
    E(o, -0.28 * u, 0.0, 0.17 * u, 0.22 * u, '#2d2a35', 0.5); E(o, 0.28 * u, 0.0, 0.17 * u, 0.22 * u, '#2d2a35', -0.5);
    C(o, -0.27 * u, -0.01 * u, 0.07 * u, '#fff'); C(o, 0.27 * u, -0.01 * u, 0.07 * u, '#fff'); C(o, -0.25 * u, 0, 0.04 * u, INK); C(o, 0.29 * u, 0, 0.04 * u, INK);
    nose(o, u, 0.24, 0.08); smile(o, u, 0.36, 0.06, 'w'); blush(o, u, 0.3, 0.5); },
  // 3 cáo
  (o, u) => { triEar(o, u, 0.46, -0.28, 0.26, 0.6, '#e8692a', '#3a2a2a', 0.08); shade(o, 0, 0.08 * u, 0.76 * u, '#f07a2e', 0.68 * u);
    poly(o, [[-0.76 * u, 0.1 * u], [0, 0.7 * u], [0.76 * u, 0.1 * u], [0.3 * u, 0.12 * u], [0, 0.3 * u], [-0.3 * u, 0.12 * u]], '#fff7ee');
    eyes(o, u, -0.02, 0.3); nose(o, u, 0.42, 0.08); smile(o, u, 0.52, 0.05, 'w'); },
  // 4 ếch
  (o, u) => { C(o, -0.38 * u, -0.38 * u, 0.24 * u, '#5db543'); C(o, 0.38 * u, -0.38 * u, 0.24 * u, '#5db543'); shade(o, 0, 0.12 * u, 0.84 * u, '#6cc24a', 0.6 * u);
    C(o, -0.38 * u, -0.4 * u, 0.15 * u, '#fff'); C(o, 0.38 * u, -0.4 * u, 0.15 * u, '#fff'); C(o, -0.36 * u, -0.38 * u, 0.08 * u, INK); C(o, 0.4 * u, -0.38 * u, 0.08 * u, INK);
    o.strokeStyle = '#2e5e22'; o.lineWidth = 0.06 * u; o.lineCap = 'round'; o.beginPath(); o.arc(0, 0.0, 0.46 * u, 0.25 * Math.PI, 0.75 * Math.PI); o.stroke(); blush(o, u, 0.24, 0.56, 'rgba(255,110,130,.5)');
    C(o, -0.07 * u, 0.06 * u, 0.025 * u, '#2e5e22'); C(o, 0.07 * u, 0.06 * u, 0.025 * u, '#2e5e22'); },
  // 5 heo
  (o, u) => { triEar(o, u, 0.5, -0.38, 0.2, 0.34, '#f58faa', '#ffc6d3', 0.1); shade(o, 0, 0.06 * u, 0.78 * u, '#f9aec0', 0.7 * u);
    eyes(o, u, -0.1, 0.32); E(o, 0, 0.26 * u, 0.28 * u, 0.2 * u, '#f37e9c'); E(o, -0.1 * u, 0.26 * u, 0.05 * u, 0.08 * u, '#a33c5a'); E(o, 0.1 * u, 0.26 * u, 0.05 * u, 0.08 * u, '#a33c5a'); blush(o, u, 0.18, 0.52); },
  // 6 thỏ
  (o, u) => { for (const s of [-1, 1]) { E(o, s * 0.26 * u, -0.66 * u, 0.15 * u, 0.42 * u, '#f3eef5', s * 0.12); E(o, s * 0.26 * u, -0.62 * u, 0.07 * u, 0.3 * u, '#ffb9cc', s * 0.12); }
    shade(o, 0, 0.14 * u, 0.72 * u, '#f6f2f8', 0.64 * u); eyes(o, u, 0.04, 0.28); nose(o, u, 0.26, 0.06, '#f07a9a'); smile(o, u, 0.36, 0.06, 'w');
    o.fillStyle = '#fff'; o.strokeStyle = 'rgba(42,33,64,.4)'; o.lineWidth = 0.02 * u; o.beginPath(); o.roundRect(-0.07 * u, 0.4 * u, 0.14 * u, 0.12 * u, 0.03 * u); o.fill(); o.stroke(); blush(o, u, 0.28, 0.46); },
  // 7 gấu
  (o, u) => { roundEar(o, u, 0.52, -0.5, 0.22, '#8a5a36', '#d7a679'); shade(o, 0, 0.06 * u, 0.78 * u, '#9b6a43', 0.7 * u);
    E(o, 0, 0.3 * u, 0.3 * u, 0.24 * u, '#e0b78a'); eyes(o, u, -0.04, 0.3); nose(o, u, 0.22, 0.1); smile(o, u, 0.36, 0.07, 'w'); },
  // 8 gấu túi
  (o, u) => { roundEar(o, u, 0.6, -0.36, 0.3, '#99a2ae', '#f3f1f5'); shade(o, 0, 0.08 * u, 0.74 * u, '#aab3be', 0.68 * u);
    eyes(o, u, -0.04, 0.32, 'dot', 0.09); E(o, 0, 0.22 * u, 0.15 * u, 0.22 * u, '#3a3644'); C(o, -0.05 * u, 0.12 * u, 0.04 * u, 'rgba(255,255,255,.4)'); smile(o, u, 0.52, 0.06); blush(o, u, 0.3, 0.46); },
  // 9 hổ
  (o, u) => { roundEar(o, u, 0.52, -0.5, 0.2, '#f08a22', '#fff0dd'); shade(o, 0, 0.06 * u, 0.8 * u, '#f59a2f', 0.7 * u);
    o.fillStyle = '#3a2a2a'; for (const s of [-1, 1]) for (const k of [0, 1]) poly(o, [[s * 0.8 * u, (0.0 + k * 0.2) * u], [s * 0.5 * u, (0.04 + k * 0.2) * u], [s * 0.8 * u, (0.1 + k * 0.2) * u]], '#3a2a2a');
    poly(o, [[-0.12 * u, -0.62 * u], [0, -0.36 * u], [0.12 * u, -0.62 * u]], '#3a2a2a'); poly(o, [[-0.32 * u, -0.56 * u], [-0.22 * u, -0.38 * u], [-0.14 * u, -0.58 * u]], '#3a2a2a'); poly(o, [[0.32 * u, -0.56 * u], [0.22 * u, -0.38 * u], [0.14 * u, -0.58 * u]], '#3a2a2a');
    E(o, -0.15 * u, 0.32 * u, 0.2 * u, 0.16 * u, '#fff8ee'); E(o, 0.15 * u, 0.32 * u, 0.2 * u, 0.16 * u, '#fff8ee'); eyes(o, u, -0.08, 0.3); nose(o, u, 0.22, 0.08, '#f07a8c'); smile(o, u, 0.36, 0.06, 'w'); },
  // 10 sư tử
  (o, u) => { o.fillStyle = '#c4621c'; o.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, r = (i % 2 ? 0.86 : 0.98) * u; o.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.04 * u); } o.closePath(); o.fill();
    roundEar(o, u, 0.42, -0.42, 0.14, '#f2b13a', '#fbe1a6'); shade(o, 0, 0.08 * u, 0.6 * u, '#f6c453'); E(o, 0, 0.3 * u, 0.26 * u, 0.18 * u, '#fff0cd');
    eyes(o, u, -0.02, 0.24, 'dot', 0.09); nose(o, u, 0.2, 0.08, '#6b3a1f'); smile(o, u, 0.34, 0.06, 'w'); },
  // 11 bò sữa
  (o, u) => { for (const s of [-1, 1]) { E(o, s * 0.36 * u, -0.66 * u, 0.06 * u, 0.15 * u, '#f3e3c2', s * 0.5); E(o, s * 0.72 * u, -0.22 * u, 0.2 * u, 0.1 * u, '#f2f2f2', s * 0.4); }
    shade(o, 0, 0.0, 0.66 * u, '#ffffff', 0.68 * u); E(o, -0.3 * u, -0.34 * u, 0.2 * u, 0.15 * u, '#2d2a35', 0.4); E(o, 0.42 * u, 0.02 * u, 0.1 * u, 0.12 * u, '#2d2a35');
    eyes(o, u, -0.12, 0.28); E(o, 0, 0.42 * u, 0.4 * u, 0.24 * u, '#f7b2c0'); E(o, -0.14 * u, 0.42 * u, 0.05 * u, 0.07 * u, '#a33c5a'); E(o, 0.14 * u, 0.42 * u, 0.05 * u, 0.07 * u, '#a33c5a'); },
  // 12 gà con
  (o, u) => { E(o, -0.08 * u, -0.74 * u, 0.06 * u, 0.15 * u, '#ffc21a', -0.4); E(o, 0.06 * u, -0.76 * u, 0.06 * u, 0.15 * u, '#ffc21a', 0.3); shade(o, 0, 0.08 * u, 0.78 * u, '#ffd93b', 0.74 * u);
    eyes(o, u, -0.04, 0.3); poly(o, [[-0.13 * u, 0.16 * u], [0, 0.07 * u], [0.13 * u, 0.16 * u], [0, 0.3 * u]], '#f08a1e'); o.strokeStyle = '#c76312'; o.lineWidth = 0.025 * u; o.beginPath(); o.moveTo(-0.13 * u, 0.16 * u); o.lineTo(0.13 * u, 0.16 * u); o.stroke(); blush(o, u, 0.2, 0.48); },
  // 13 cánh cụt
  (o, u) => { shade(o, 0, 0.06 * u, 0.8 * u, '#34416a', 0.74 * u); C(o, -0.22 * u, 0.02 * u, 0.3 * u, '#fafbff'); C(o, 0.22 * u, 0.02 * u, 0.3 * u, '#fafbff'); E(o, 0, 0.32 * u, 0.42 * u, 0.32 * u, '#fafbff');
    eyes(o, u, -0.02, 0.24); poly(o, [[-0.14 * u, 0.16 * u], [0.14 * u, 0.16 * u], [0, 0.34 * u]], '#f59a2f'); blush(o, u, 0.26, 0.42); },
  // 14 cú
  (o, u) => { triEar(o, u, 0.5, -0.4, 0.16, 0.36, '#7a4c30', null, 0.12); shade(o, 0, 0.06 * u, 0.78 * u, '#8a5a3c', 0.74 * u); E(o, 0, 0.36 * u, 0.36 * u, 0.32 * u, '#c79a72');
    for (const s of [-1, 1]) { C(o, s * 0.28 * u, -0.06 * u, 0.25 * u, '#fff4dc'); C(o, s * 0.28 * u, -0.06 * u, 0.15 * u, '#f59a2f'); C(o, s * 0.28 * u, -0.06 * u, 0.09 * u, INK); C(o, s * 0.28 * u - 0.04 * u, -0.1 * u, 0.035 * u, '#fff'); }
    poly(o, [[-0.08 * u, 0.12 * u], [0.08 * u, 0.12 * u], [0, 0.3 * u]], '#f2c14e'); },
  // 15 chuột
  (o, u) => { roundEar(o, u, 0.54, -0.48, 0.3, '#aca7ba', '#ffc2d1'); shade(o, 0, 0.12 * u, 0.7 * u, '#bdb8ca', 0.62 * u); eyes(o, u, 0.02, 0.26); nose(o, u, 0.28, 0.07, '#f07a9a'); smile(o, u, 0.4, 0.05, 'w'); whisk(o, u, 0.3); },
  // 16 kỳ lân
  (o, u) => { triEar(o, u, 0.46, -0.4, 0.16, 0.3, '#f5eefc', '#ffc6e0', 0); shade(o, 0, 0.08 * u, 0.74 * u, '#fbf6ff', 0.7 * u);
    poly(o, [[-0.1 * u, -0.56 * u], [0, -1.02 * u], [0.1 * u, -0.56 * u]], '#f6c945'); o.strokeStyle = '#d9a21f'; o.lineWidth = 0.025 * u; for (const k of [0.68, 0.8]) { o.beginPath(); o.moveTo(-0.07 * u, -k * u); o.lineTo(0.07 * u, -(k + 0.05) * u); o.stroke(); }
    E(o, -0.36 * u, -0.5 * u, 0.2 * u, 0.12 * u, '#ff9cc8', -0.5); E(o, -0.52 * u, -0.3 * u, 0.16 * u, 0.1 * u, '#9ecbff', -1.1); E(o, -0.6 * u, -0.08 * u, 0.13 * u, 0.09 * u, '#c7a6ff', -1.4);
    eyes(o, u, 0.02, 0.28, 'happy'); E(o, 0, 0.38 * u, 0.3 * u, 0.18 * u, '#ffe3f0'); C(o, -0.09 * u, 0.38 * u, 0.03 * u, '#d27aa0'); C(o, 0.09 * u, 0.38 * u, 0.03 * u, '#d27aa0'); blush(o, u, 0.18, 0.46); },
  // 17 ong
  (o, u) => { o.strokeStyle = INK; o.lineWidth = 0.05 * u; o.lineCap = 'round'; for (const s of [-1, 1]) { o.beginPath(); o.moveTo(s * 0.16 * u, -0.6 * u); o.quadraticCurveTo(s * 0.2 * u, -0.92 * u, s * 0.36 * u, -0.92 * u); o.stroke(); C(o, s * 0.36 * u, -0.92 * u, 0.07 * u, INK); }
    E(o, -0.62 * u, -0.36 * u, 0.24 * u, 0.15 * u, 'rgba(220,240,255,.9)', 0.6); E(o, 0.62 * u, -0.36 * u, 0.24 * u, 0.15 * u, 'rgba(220,240,255,.9)', -0.6);
    shade(o, 0, 0.06 * u, 0.74 * u, '#ffd23f', 0.72 * u); o.save(); o.beginPath(); o.ellipse(0, 0.06 * u, 0.74 * u, 0.72 * u, 0, 0, 6.3); o.clip(); o.fillStyle = '#3a2f2a'; o.fillRect(-u, -0.52 * u, 2 * u, 0.16 * u); o.fillRect(-u, 0.56 * u, 2 * u, 0.16 * u); o.restore();
    eyes(o, u, 0.02, 0.28, 'big', 0.08); smile(o, u, 0.34, 0.1); blush(o, u, 0.24, 0.5); },
  // 18 rùa
  (o, u) => { shade(o, 0, 0.1 * u, 0.7 * u, '#8fd07f', 0.66 * u); o.save(); o.beginPath(); o.ellipse(0, 0.1 * u, 0.72 * u, 0.68 * u, 0, 0, 6.3); o.clip();
    E(o, 0, -0.42 * u, 0.9 * u, 0.5 * u, '#3f8f4f'); o.strokeStyle = '#2c6b39'; o.lineWidth = 0.04 * u; for (const x of [-0.36, 0, 0.36]) { o.beginPath(); o.moveTo(x * u, -0.95 * u); o.lineTo(x * u * 1.2, -0.06 * u); o.stroke(); } o.beginPath(); o.moveTo(-u, -0.5 * u); o.lineTo(u, -0.5 * u); o.stroke(); o.restore();
    eyes(o, u, 0.12, 0.28); smile(o, u, 0.44, 0.1); blush(o, u, 0.34, 0.48); },
  // 19 bạch tuộc
  (o, u) => { for (let i = 0; i < 5; i++) C(o, (-0.56 + i * 0.28) * u, 0.62 * u, 0.15 * u, '#9f69d4'); shade(o, 0, -0.06 * u, 0.72 * u, '#b07ce0', 0.74 * u);
    for (const [x, y, r] of [[-0.34, -0.46, 0.07], [0.3, -0.52, 0.05], [0.44, -0.28, 0.04]]) C(o, x * u, y * u, r * u, 'rgba(255,255,255,.3)');
    eyes(o, u, 0.0, 0.28, 'big', 0.09); smile(o, u, 0.36, 0.08); blush(o, u, 0.24, 0.5); },
  // 20 khỉ
  (o, u) => { roundEar(o, u, 0.74, -0.04, 0.22, '#8b5a2b', '#f2c49b'); shade(o, 0, 0.04 * u, 0.74 * u, '#8b5a2b', 0.72 * u);
    C(o, -0.2 * u, -0.06 * u, 0.26 * u, '#f6d0a8'); C(o, 0.2 * u, -0.06 * u, 0.26 * u, '#f6d0a8'); E(o, 0, 0.32 * u, 0.42 * u, 0.3 * u, '#f6d0a8');
    eyes(o, u, -0.06, 0.2); C(o, -0.05 * u, 0.22 * u, 0.03 * u, '#7a4a2a'); C(o, 0.05 * u, 0.22 * u, 0.03 * u, '#7a4a2a'); smile(o, u, 0.4, 0.12); },
  // 21 gấu mèo
  (o, u) => { triEar(o, u, 0.48, -0.36, 0.2, 0.36, '#7d828d', '#ece7ee', 0.04); shade(o, 0, 0.06 * u, 0.78 * u, '#959aa5', 0.7 * u);
    E(o, 0, -0.04 * u, 0.62 * u, 0.17 * u, '#34313d'); E(o, -0.24 * u, -0.28 * u, 0.14 * u, 0.05 * u, '#fff', 0.2); E(o, 0.24 * u, -0.28 * u, 0.14 * u, 0.05 * u, '#fff', -0.2);
    C(o, -0.25 * u, -0.04 * u, 0.08 * u, '#fff'); C(o, 0.25 * u, -0.04 * u, 0.08 * u, '#fff'); C(o, -0.24 * u, -0.04 * u, 0.05 * u, INK); C(o, 0.26 * u, -0.04 * u, 0.05 * u, INK);
    E(o, 0, 0.34 * u, 0.3 * u, 0.22 * u, '#f6f3f7'); nose(o, u, 0.26, 0.08); smile(o, u, 0.4, 0.05, 'w'); },
  // 22 hamster
  (o, u) => { roundEar(o, u, 0.48, -0.5, 0.14, '#e89a4f', '#ffc6c6'); shade(o, 0, 0.08 * u, 0.82 * u, '#f1b26b', 0.7 * u);
    E(o, -0.42 * u, 0.32 * u, 0.32 * u, 0.26 * u, '#fff4e4'); E(o, 0.42 * u, 0.32 * u, 0.32 * u, 0.26 * u, '#fff4e4'); E(o, 0, 0.36 * u, 0.2 * u, 0.2 * u, '#fff4e4');
    eyes(o, u, -0.06, 0.3, 'dot', 0.1); nose(o, u, 0.18, 0.05, '#e46a86'); smile(o, u, 0.28, 0.05, 'w'); blush(o, u, 0.2, 0.56); },
  // 23 cừu
  (o, u) => { for (const s of [-1, 1]) E(o, s * 0.68 * u, -0.06 * u, 0.2 * u, 0.1 * u, '#5a4438', s * 0.4);
    for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; C(o, Math.cos(a) * 0.56 * u, Math.sin(a) * 0.5 * u - 0.12 * u, 0.22 * u, '#ffffff'); C(o, Math.cos(a) * 0.56 * u - 0.04 * u, Math.sin(a) * 0.5 * u - 0.16 * u, 0.1 * u, 'rgba(235,235,245,.9)'); }
    shade(o, 0, 0.18 * u, 0.5 * u, '#f3e3cf', 0.56 * u); C(o, 0, -0.38 * u, 0.24 * u, '#fff'); eyes(o, u, 0.08, 0.2, 'dot', 0.08); nose(o, u, 0.36, 0.06, '#8a5a4a'); smile(o, u, 0.46, 0.05, 'w'); blush(o, u, 0.28, 0.34); },
  // 24 nai
  (o, u) => { o.strokeStyle = '#8a5a30'; o.lineWidth = 0.08 * u; o.lineCap = 'round'; for (const s of [-1, 1]) { o.beginPath(); o.moveTo(s * 0.26 * u, -0.5 * u); o.lineTo(s * 0.42 * u, -0.98 * u); o.moveTo(s * 0.34 * u, -0.74 * u); o.lineTo(s * 0.6 * u, -0.82 * u); o.moveTo(s * 0.4 * u, -0.92 * u); o.lineTo(s * 0.24 * u, -1.0 * u); o.stroke(); }
    for (const s of [-1, 1]) E(o, s * 0.7 * u, -0.26 * u, 0.22 * u, 0.1 * u, '#b8783e', s * 0.5); shade(o, 0, 0.06 * u, 0.7 * u, '#c98b52', 0.72 * u);
    for (const [x, y] of [[-0.2, -0.42], [0.1, -0.5], [0.3, -0.36]]) C(o, x * u, y * u, 0.05 * u, '#fff4e0'); E(o, 0, 0.4 * u, 0.26 * u, 0.2 * u, '#f1d3b0'); eyes(o, u, -0.04, 0.26, 'dot', 0.1); nose(o, u, 0.32, 0.08); },
  // 25 voi
  (o, u) => { E(o, -0.66 * u, 0.0, 0.34 * u, 0.44 * u, '#7f96ba'); E(o, 0.66 * u, 0.0, 0.34 * u, 0.44 * u, '#7f96ba'); E(o, -0.66 * u, 0.02 * u, 0.2 * u, 0.3 * u, '#f3b6c6'); E(o, 0.66 * u, 0.02 * u, 0.2 * u, 0.3 * u, '#f3b6c6');
    shade(o, 0, 0.0, 0.6 * u, '#8fa7c9', 0.64 * u); o.strokeStyle = '#7f96ba'; o.lineWidth = 0.2 * u; o.lineCap = 'round'; o.beginPath(); o.moveTo(0, 0.1 * u); o.quadraticCurveTo(0, 0.6 * u, 0.24 * u, 0.7 * u); o.stroke();
    eyes(o, u, -0.12, 0.24); blush(o, u, 0.16, 0.36); },
  // 26 vịt
  (o, u) => { E(o, 0, -0.78 * u, 0.05 * u, 0.12 * u, '#e9e2cf'); shade(o, 0, 0.06 * u, 0.76 * u, '#fffdf5', 0.74 * u); eyes(o, u, -0.08, 0.28);
    o.fillStyle = '#f59a2f'; o.beginPath(); o.roundRect(-0.3 * u, 0.12 * u, 0.6 * u, 0.24 * u, 0.12 * u); o.fill(); o.fillStyle = '#e07a14'; o.beginPath(); o.roundRect(-0.26 * u, 0.28 * u, 0.52 * u, 0.12 * u, 0.06 * u); o.fill(); blush(o, u, 0.18, 0.52); },
  // 27 hải cẩu
  (o, u) => { shade(o, 0, 0.06 * u, 0.78 * u, '#a7b8c4', 0.72 * u); eyes(o, u, -0.06, 0.3, 'big', 0.1); C(o, -0.13 * u, 0.32 * u, 0.15 * u, '#eef3f6'); C(o, 0.13 * u, 0.32 * u, 0.15 * u, '#eef3f6');
    for (const s of [-1, 1]) for (const [x, y] of [[0.1, 0.3], [0.18, 0.36], [0.12, 0.4]]) C(o, s * x * u, y * u, 0.015 * u, '#566874'); nose(o, u, 0.2, 0.08); },
  // 28 nhím
  (o, u) => { o.fillStyle = '#6f4e37'; o.beginPath(); for (let i = 0; i <= 18; i++) { const a = Math.PI * 0.95 + i / 18 * Math.PI * 1.1, r = (i % 2 ? 0.7 : 1.0) * u; o.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.08 * u); } o.lineTo(0.7 * u, 0.5 * u); o.lineTo(-0.7 * u, 0.5 * u); o.closePath(); o.fill();
    shade(o, 0, 0.24 * u, 0.56 * u, '#f3dcb6', 0.52 * u); eyes(o, u, 0.14, 0.22, 'dot', 0.08); C(o, 0, 0.36 * u, 0.07 * u, INK); smile(o, u, 0.5, 0.05); blush(o, u, 0.36, 0.36); },
  // 29 rồng
  (o, u) => { triEar(o, u, 0.62, -0.18, 0.14, 0.32, '#2f9a82', '#9be3cf', 0.24); for (const s of [-1, 1]) poly(o, [[s * 0.18 * u, -0.56 * u], [s * 0.3 * u, -0.92 * u], [s * 0.34 * u, -0.5 * u]], '#f7e3a1');
    shade(o, 0, 0.06 * u, 0.74 * u, '#3fb39a', 0.7 * u); for (const [x, y] of [[0, -0.48], [-0.16, -0.4], [0.16, -0.4]]) E(o, x * u, y * u, 0.07 * u, 0.05 * u, '#2c8a74');
    eyes(o, u, -0.04, 0.3, 'big', 0.08); E(o, 0, 0.36 * u, 0.32 * u, 0.2 * u, '#7ad3bb'); C(o, -0.1 * u, 0.32 * u, 0.035 * u, '#1d5e50'); C(o, 0.1 * u, 0.32 * u, 0.035 * u, '#1d5e50'); },
  // 30 kỳ giông
  (o, u) => { o.strokeStyle = '#e2588f'; o.lineWidth = 0.1 * u; o.lineCap = 'round'; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { o.beginPath(); o.moveTo(s * 0.6 * u, (0.0 + k * 0.16) * u); o.lineTo(s * 0.92 * u, (-0.06 + k * 0.3) * u); o.stroke(); }
    shade(o, 0, 0.08 * u, 0.76 * u, '#f7a1c4', 0.64 * u); eyes(o, u, -0.04, 0.42, 'dot', 0.09); smile(o, u, 0.3, 0.22); blush(o, u, 0.2, 0.5, 'rgba(230,70,120,.45)'); },
  // 31 cua
  (o, u) => { for (const s of [-1, 1]) { C(o, s * 0.8 * u, -0.1 * u, 0.2 * u, '#d9412f'); poly(o, [[s * 0.8 * u, -0.1 * u], [s * 1.02 * u, -0.26 * u], [s * 0.96 * u, -0.02 * u]], '#fff0'); E(o, s * 0.86 * u, -0.22 * u, 0.06 * u, 0.1 * u, tileBg(31), s * 0.6);
    o.strokeStyle = '#c8392a'; o.lineWidth = 0.07 * u; o.beginPath(); o.moveTo(s * 0.2 * u, -0.26 * u); o.lineTo(s * 0.26 * u, -0.6 * u); o.stroke(); C(o, s * 0.26 * u, -0.66 * u, 0.13 * u, '#fff'); C(o, s * 0.27 * u, -0.64 * u, 0.07 * u, INK); }
    shade(o, 0, 0.18 * u, 0.7 * u, '#e8513f', 0.5 * u); smile(o, u, 0.3, 0.14); blush(o, u, 0.24, 0.44, 'rgba(255,200,160,.55)'); },
  // 32 cá
  (o, u) => { poly(o, [[0.46 * u, 0.06 * u], [0.92 * u, -0.34 * u], [0.92 * u, 0.46 * u]], '#2f86cf'); poly(o, [[-0.24 * u, -0.46 * u], [0.12 * u, -0.74 * u], [0.24 * u, -0.4 * u]], '#2f86cf');
    shade(o, -0.08 * u, 0.06 * u, 0.62 * u, '#4aa3e8', 0.5 * u); o.strokeStyle = 'rgba(255,255,255,.45)'; o.lineWidth = 0.035 * u; for (const x of [0.08, 0.26]) { o.beginPath(); o.arc(x * u, 0.06 * u, 0.2 * u, -1.1, 1.1); o.stroke(); }
    C(o, -0.34 * u, -0.06 * u, 0.15 * u, '#fff'); C(o, -0.36 * u, -0.05 * u, 0.09 * u, INK); C(o, -0.39 * u, -0.09 * u, 0.03 * u, '#fff'); o.strokeStyle = INK; o.lineWidth = 0.045 * u; o.beginPath(); o.arc(-0.5 * u, 0.2 * u, 0.06 * u, -0.3, 1.6); o.stroke();
    C(o, -0.66 * u, -0.6 * u, 0.06 * u, 'rgba(255,255,255,.8)'); C(o, -0.78 * u, -0.8 * u, 0.04 * u, 'rgba(255,255,255,.8)'); },
  // 33 hươu cao cổ
  (o, u) => { o.strokeStyle = '#c98a2e'; o.lineWidth = 0.08 * u; for (const s of [-1, 1]) { o.beginPath(); o.moveTo(s * 0.2 * u, -0.5 * u); o.lineTo(s * 0.24 * u, -0.88 * u); o.stroke(); C(o, s * 0.24 * u, -0.9 * u, 0.09 * u, '#8a5a30'); E(o, s * 0.66 * u, -0.34 * u, 0.2 * u, 0.09 * u, '#e9b148', s * 0.4); }
    shade(o, 0, 0.04 * u, 0.66 * u, '#f5c55a', 0.74 * u); for (const [x, y, r] of [[-0.34, -0.4, 0.12], [0.3, -0.48, 0.1], [0.44, -0.12, 0.08], [-0.48, -0.08, 0.08]]) E(o, x * u, y * u, r * u, r * 0.8 * u, '#b8742a', x);
    E(o, 0, 0.44 * u, 0.36 * u, 0.26 * u, '#f9dfa6'); C(o, -0.12 * u, 0.42 * u, 0.04 * u, '#7a4a2a'); C(o, 0.12 * u, 0.42 * u, 0.04 * u, '#7a4a2a'); eyes(o, u, -0.06, 0.26); },
  // 34 ngựa vằn
  (o, u) => { triEar(o, u, 0.38, -0.46, 0.14, 0.36, '#ffffff', '#3a3440', 0.06); poly(o, [[-0.12 * u, -0.6 * u], [0, -0.86 * u], [0.12 * u, -0.6 * u], [0.06 * u, -0.5 * u], [-0.06 * u, -0.5 * u]], '#2d2a35');
    shade(o, 0, 0.04 * u, 0.62 * u, '#ffffff', 0.72 * u); o.save(); o.beginPath(); o.ellipse(0, 0.04 * u, 0.62 * u, 0.72 * u, 0, 0, 6.3); o.clip(); o.fillStyle = '#2d2a35';
    for (const s of [-1, 1]) for (const y of [-0.5, -0.24, 0.02]) poly(o, [[s * 0.7 * u, (y - 0.06) * u], [s * 0.34 * u, (y + 0.03) * u], [s * 0.7 * u, (y + 0.1) * u]], '#2d2a35');
    o.restore(); E(o, 0, 0.44 * u, 0.36 * u, 0.26 * u, '#4a4452'); C(o, -0.12 * u, 0.42 * u, 0.05 * u, '#1d1a22'); C(o, 0.12 * u, 0.42 * u, 0.05 * u, '#1d1a22'); eyes(o, u, -0.12, 0.26); },
  // 35 hà mã
  (o, u) => { roundEar(o, u, 0.42, -0.6, 0.12, '#8a77a8', '#f3b6c6'); shade(o, 0, -0.14 * u, 0.6 * u, '#9a88b8', 0.52 * u); shade(o, 0, 0.36 * u, 0.74 * u, '#ad9cc8', 0.4 * u);
    eyes(o, u, -0.3, 0.26, 'dot', 0.09); E(o, -0.24 * u, 0.24 * u, 0.06 * u, 0.08 * u, '#5d4c78'); E(o, 0.24 * u, 0.24 * u, 0.06 * u, 0.08 * u, '#5d4c78'); smile(o, u, 0.5, 0.2); blush(o, u, 0.4, 0.56); }
];
export const PET_N = PETS.length;
export function drawPet(o, k, u) { if (!(u > 0.5)) return; const f = PETS[((k % PET_N) + PET_N) % PET_N]; o.save(); f(o, u); o.restore(); }
