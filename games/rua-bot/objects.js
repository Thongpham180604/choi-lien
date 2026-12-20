// Vật cần rửa – vẽ vector trong khung 400×300, chia bộ phận để chấm sạch từng phần.
const R = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const lg = (c, x0, y0, x1, y1, a, b) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
function wheel(c, x, y, r, hub = '#c9d2dc') {
  c.fillStyle = '#1e2228'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#3a4048'; c.beginPath(); c.arc(x, y, r * 0.78, 0, 7); c.fill();
  c.fillStyle = lg(c, x - r, y - r, x + r, y + r, '#f2f5f8', hub); c.beginPath(); c.arc(x, y, r * 0.55, 0, 7); c.fill();
  c.strokeStyle = '#8a95a3'; c.lineWidth = r * 0.08; for (let k = 0; k < 5; k++) { const a = k * 1.2566; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.15); c.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); c.stroke(); }
  c.fillStyle = '#6a7480'; c.beginPath(); c.arc(x, y, r * 0.13, 0, 7); c.fill();
}
const win = (c, x, y, w, h, r = 8) => { c.fillStyle = lg(c, x, y, x + w, y + h, '#bfe6ff', '#5d9bd1'); R(c, x, y, w, h, r); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(x + w * 0.15, y + h); c.lineTo(x + w * 0.45, y); c.lineTo(x + w * 0.6, y); c.lineTo(x + w * 0.3, y + h); c.fill(); };
export const OBJECTS = [
  { id: 'bench', vi: 'Ghế công viên', en: 'Park bench', parts: [
    { vi: 'Lưng ghế', en: 'Backrest', d: (c) => { for (let k = 0; k < 3; k++) { c.fillStyle = lg(c, 0, 60 + k * 32, 0, 86 + k * 32, '#d58b4a', '#a8622c'); R(c, 40, 60 + k * 32, 320, 24, 6); c.fill(); } } },
    { vi: 'Mặt ghế', en: 'Seat', d: (c) => { for (let k = 0; k < 2; k++) { c.fillStyle = lg(c, 0, 168 + k * 26, 0, 188 + k * 26, '#e09a58', '#b06a32'); R(c, 30, 168 + k * 26, 340, 20, 6); c.fill(); } } },
    { vi: 'Chân sắt', en: 'Iron legs', d: (c) => { c.fillStyle = '#2f3a44'; for (const x of [50, 330]) { R(c, x, 50, 20, 230, 8); c.fill(); c.beginPath(); c.arc(x + 10, 150, 26, 0, 7); c.lineWidth = 10; c.strokeStyle = '#2f3a44'; c.stroke(); } } }
  ] },
  { id: 'mailbox', vi: 'Hòm thư & hàng rào', en: 'Mailbox & fence', parts: [
    { vi: 'Hàng rào', en: 'Fence', d: (c) => { c.fillStyle = '#f4efe6'; for (let k = 0; k < 9; k++) { const x = 12 + k * 43; c.beginPath(); c.moveTo(x, 290); c.lineTo(x, 120); c.lineTo(x + 15, 100); c.lineTo(x + 30, 120); c.lineTo(x + 30, 290); c.fill(); } c.fillRect(0, 150, 400, 16); c.fillRect(0, 240, 400, 16); } },
    { vi: 'Cột', en: 'Post', d: (c) => { c.fillStyle = lg(c, 180, 0, 220, 0, '#8a5a32', '#5a3418'); c.fillRect(184, 130, 32, 165); } },
    { vi: 'Hòm thư', en: 'Mailbox', d: (c) => { c.fillStyle = lg(c, 0, 50, 0, 140, '#4d7cfe', '#2a4aa8'); c.beginPath(); c.moveTo(130, 140); c.lineTo(130, 90); c.arc(200, 90, 70, Math.PI, 0); c.lineTo(270, 140); c.closePath(); c.fill(); c.fillStyle = '#e23b54'; c.fillRect(262, 60, 10, 50); c.fillRect(262, 60, 30, 18); c.fillStyle = '#ffd166'; c.fillRect(170, 96, 60, 8); } }
  ] },
  { id: 'bike', vi: 'Xe đạp', en: 'Bicycle', parts: [
    { vi: 'Bánh trước', en: 'Front wheel', d: (c) => { c.strokeStyle = '#222'; c.lineWidth = 12; c.beginPath(); c.arc(310, 200, 66, 0, 7); c.stroke(); c.strokeStyle = '#b8c0ca'; c.lineWidth = 2; for (let k = 0; k < 12; k++) { const a = k * 0.5236; c.beginPath(); c.moveTo(310, 200); c.lineTo(310 + Math.cos(a) * 60, 200 + Math.sin(a) * 60); c.stroke(); } c.fillStyle = '#888'; c.beginPath(); c.arc(310, 200, 8, 0, 7); c.fill(); } },
    { vi: 'Bánh sau', en: 'Back wheel', d: (c) => { c.strokeStyle = '#222'; c.lineWidth = 12; c.beginPath(); c.arc(90, 200, 66, 0, 7); c.stroke(); c.strokeStyle = '#b8c0ca'; c.lineWidth = 2; for (let k = 0; k < 12; k++) { const a = k * 0.5236; c.beginPath(); c.moveTo(90, 200); c.lineTo(90 + Math.cos(a) * 60, 200 + Math.sin(a) * 60); c.stroke(); } c.fillStyle = '#888'; c.beginPath(); c.arc(90, 200, 8, 0, 7); c.fill(); } },
    { vi: 'Khung xe', en: 'Frame', d: (c) => { c.strokeStyle = '#e23b54'; c.lineWidth = 13; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); c.moveTo(90, 200); c.lineTo(180, 200); c.lineTo(285, 110); c.lineTo(150, 110); c.closePath(); c.moveTo(180, 200); c.lineTo(140, 80); c.moveTo(285, 110); c.lineTo(310, 200); c.moveTo(285, 110); c.lineTo(278, 70); c.stroke(); c.fillStyle = '#2a2a2a'; R(c, 112, 66, 62, 16, 8); c.fill(); c.strokeStyle = '#2a2a2a'; c.lineWidth = 9; c.beginPath(); c.moveTo(258, 70); c.lineTo(305, 66); c.stroke(); c.fillStyle = '#555'; c.beginPath(); c.arc(180, 200, 16, 0, 7); c.fill(); } }
  ] },
  { id: 'car', vi: 'Ô tô con', en: 'Car', parts: [
    { vi: 'Thân xe', en: 'Body', d: (c) => { c.fillStyle = lg(c, 0, 110, 0, 240, '#ff8a3d', '#c8501a'); c.beginPath(); c.moveTo(20, 230); c.lineTo(20, 170); c.quadraticCurveTo(24, 140, 70, 136); c.lineTo(120, 132); c.lineTo(160, 80); c.lineTo(280, 80); c.lineTo(330, 132); c.quadraticCurveTo(380, 138, 382, 170); c.lineTo(382, 230); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(30, 160, 340, 6); c.fillStyle = '#fff4c0'; R(c, 360, 158, 20, 16, 5); c.fill(); c.fillStyle = '#ff5050'; R(c, 20, 158, 14, 16, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(215, 136); c.lineTo(215, 225); c.stroke(); } },
    { vi: 'Kính xe', en: 'Windows', d: (c) => { win(c, 170, 92, 50, 40, 6); win(c, 228, 92, 60, 40, 6); } },
    { vi: 'Bánh xe', en: 'Wheels', d: (c) => { wheel(c, 95, 232, 38); wheel(c, 305, 232, 38); } }
  ] },
  { id: 'slide', vi: 'Cầu trượt', en: 'Playground slide', parts: [
    { vi: 'Thang', en: 'Ladder', d: (c) => { c.fillStyle = '#4d7cfe'; c.fillRect(60, 60, 14, 230); c.fillRect(120, 60, 14, 230); for (let k = 0; k < 7; k++) c.fillRect(60, 90 + k * 30, 74, 9); } },
    { vi: 'Sàn', en: 'Platform', d: (c) => { c.fillStyle = '#ffd166'; R(c, 50, 50, 120, 22, 6); c.fill(); c.fillStyle = '#e23b54'; c.beginPath(); c.moveTo(50, 50); c.lineTo(110, 10); c.lineTo(170, 50); c.fill(); } },
    { vi: 'Máng trượt', en: 'Slide', d: (c) => { c.fillStyle = lg(c, 160, 60, 380, 280, '#7bd389', '#2f9a5a'); c.beginPath(); c.moveTo(160, 52); c.lineTo(200, 52); c.quadraticCurveTo(260, 200, 390, 250); c.lineTo(390, 285); c.quadraticCurveTo(230, 250, 160, 80); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 4; c.beginPath(); c.moveTo(182, 60); c.quadraticCurveTo(250, 220, 388, 266); c.stroke(); } }
  ] },
  { id: 'boat', vi: 'Thuyền buồm', en: 'Sailboat', parts: [
    { vi: 'Buồm', en: 'Sail', d: (c) => { c.fillStyle = lg(c, 120, 0, 300, 0, '#ffffff', '#e2e8f0'); c.beginPath(); c.moveTo(205, 20); c.lineTo(205, 180); c.lineTo(90, 180); c.closePath(); c.fill(); c.beginPath(); c.moveTo(215, 40); c.lineTo(310, 180); c.lineTo(215, 180); c.closePath(); c.fill(); c.fillStyle = '#e23b54'; c.fillRect(150, 140, 50, 10); } },
    { vi: 'Cột buồm', en: 'Mast', d: (c) => { c.fillStyle = '#8a5a32'; c.fillRect(204, 10, 10, 180); } },
    { vi: 'Thân thuyền', en: 'Hull', d: (c) => { c.fillStyle = lg(c, 0, 190, 0, 270, '#2f6fb0', '#16385e'); c.beginPath(); c.moveTo(30, 190); c.lineTo(380, 190); c.quadraticCurveTo(350, 270, 300, 272); c.lineTo(100, 272); c.quadraticCurveTo(50, 260, 30, 190); c.fill(); c.fillStyle = '#ffffff'; c.fillRect(40, 200, 335, 8); for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(130 + k * 50, 230, 9, 0, 7); c.fillStyle = '#d8eaf8'; c.fill(); } } }
  ] },
  { id: 'fountain', vi: 'Đài phun nước', en: 'Fountain', parts: [
    { vi: 'Bể dưới', en: 'Basin', d: (c) => { c.fillStyle = lg(c, 0, 200, 0, 290, '#d9d2c4', '#a59a86'); c.beginPath(); c.ellipse(200, 220, 180, 34, 0, 0, 7); c.fill(); c.fillRect(20, 220, 360, 50); c.beginPath(); c.ellipse(200, 270, 180, 22, 0, 0, Math.PI); c.fill(); c.fillStyle = '#6fb6e0'; c.beginPath(); c.ellipse(200, 220, 160, 24, 0, 0, 7); c.fill(); } },
    { vi: 'Thân đá', en: 'Pillar', d: (c) => { c.fillStyle = lg(c, 170, 0, 230, 0, '#cfc6b4', '#9a8f7a'); c.beginPath(); c.moveTo(178, 220); c.lineTo(186, 110); c.lineTo(214, 110); c.lineTo(222, 220); c.fill(); } },
    { vi: 'Bát trên', en: 'Top bowl', d: (c) => { c.fillStyle = lg(c, 0, 80, 0, 120, '#e2dccf', '#a59a86'); c.beginPath(); c.moveTo(110, 96); c.quadraticCurveTo(200, 150, 290, 96); c.closePath(); c.fill(); c.beginPath(); c.ellipse(200, 96, 90, 14, 0, 0, 7); c.fill(); c.fillStyle = '#cfc6b4'; c.beginPath(); c.arc(200, 70, 18, 0, 7); c.fill(); c.fillRect(194, 40, 12, 30); c.beginPath(); c.arc(200, 38, 10, 0, 7); c.fill(); } }
  ] },
  { id: 'truck', vi: 'Xe bán đồ ăn', en: 'Food truck', parts: [
    { vi: 'Thùng xe', en: 'Box', d: (c) => { c.fillStyle = lg(c, 0, 40, 0, 230, '#ffe08a', '#f0a33c'); R(c, 20, 40, 250, 190, 14); c.fill(); c.fillStyle = '#5a3418'; R(c, 50, 80, 190, 80, 8); c.fill(); c.fillStyle = '#e23b54'; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(40 + k * 26, 66); c.lineTo(66 + k * 26, 66); c.lineTo(66 + k * 26, 82); c.arc(53 + k * 26, 82, 13, 0, Math.PI); c.fill(); } c.fillStyle = '#fff'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.fillText('YUM', 145, 210); } },
    { vi: 'Cabin', en: 'Cab', d: (c) => { c.fillStyle = lg(c, 0, 90, 0, 230, '#ff8a3d', '#c8501a'); c.beginPath(); c.moveTo(270, 230); c.lineTo(270, 90); c.lineTo(330, 90); c.lineTo(380, 150); c.lineTo(380, 230); c.fill(); win(c, 284, 102, 46, 48, 6); c.fillStyle = '#fff4c0'; R(c, 366, 180, 14, 14, 4); c.fill(); } },
    { vi: 'Bánh xe', en: 'Wheels', d: (c) => { wheel(c, 90, 240, 36); wheel(c, 320, 240, 36); } }
  ] },
  { id: 'tractor', vi: 'Máy cày', en: 'Tractor', parts: [
    { vi: 'Thân máy', en: 'Body', d: (c) => { c.fillStyle = lg(c, 0, 120, 0, 220, '#4fc06a', '#2a7a3e'); R(c, 150, 130, 220, 80, 12); c.fill(); c.fillStyle = '#333'; c.fillRect(320, 80, 12, 52); for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(300, 142 + k * 12, 60, 5); } } },
    { vi: 'Cabin', en: 'Cab', d: (c) => { c.fillStyle = '#2a7a3e'; c.fillRect(70, 40, 12, 150); c.fillRect(170, 40, 12, 100); c.fillStyle = '#4fc06a'; R(c, 60, 30, 132, 18, 6); c.fill(); win(c, 84, 56, 84, 70, 6); c.fillStyle = lg(c, 0, 130, 0, 210, '#4fc06a', '#2a7a3e'); c.fillRect(60, 130, 120, 80); } },
    { vi: 'Bánh xe', en: 'Wheels', d: (c) => { wheel(c, 115, 220, 70, '#ffd166'); wheel(c, 320, 246, 42, '#ffd166'); } }
  ] },
  { id: 'train', vi: 'Đầu máy hơi nước', en: 'Steam engine', parts: [
    { vi: 'Nồi hơi', en: 'Boiler', d: (c) => { c.fillStyle = lg(c, 0, 110, 0, 210, '#e23b54', '#8a1a2a'); R(c, 140, 110, 240, 100, 40); c.fill(); c.fillStyle = '#2a2a2a'; c.fillRect(310, 50, 34, 64); c.fillRect(300, 44, 54, 14); c.fillStyle = '#ffd166'; for (let k = 0; k < 3; k++) c.fillRect(180 + k * 60, 110, 8, 100); c.beginPath(); c.arc(240, 106, 16, Math.PI, 0); c.fill(); } },
    { vi: 'Cabin', en: 'Cab', d: (c) => { c.fillStyle = lg(c, 0, 40, 0, 220, '#3a4a8a', '#1e2a5a'); c.fillRect(30, 60, 120, 160); c.fillStyle = '#2a2a2a'; R(c, 20, 44, 140, 22, 6); c.fill(); win(c, 50, 84, 72, 56, 6); } },
    { vi: 'Bánh xe', en: 'Wheels', d: (c) => { for (const [x, r] of [[80, 42], [200, 42], [300, 34], [362, 26]]) wheel(c, x, 238, r, '#ffd166'); c.fillStyle = '#c9d2dc'; c.fillRect(80, 232, 220, 10); } }
  ] }
];
