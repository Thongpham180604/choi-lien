// Ván Trượt Lòng Chảo – hình học lòng chảo, chấm điểm động tác (tách riêng để kiểm thử).
export const F = 200, R = 260, V = 40, G = 900, PX_M = 40; // nửa đáy phẳng, bán kính cong, đoạn thẳng đứng, trọng lực, px/mét
export const L = F + Math.PI * R / 2 + V; // nửa chiều dài mặt cong
export const COPING = R + V;
// vị trí trên mặt lòng chảo theo quãng s (−L..L): x, y (hướng lên), góc pháp tuyến (0 = đứng thẳng trên đáy)
export function surf(s) {
  const sg = s < 0 ? -1 : 1, a = Math.abs(s);
  if (a <= F) return { x: s, y: 0, ang: 0, slope: 0 };
  if (a <= F + Math.PI * R / 2) { const th = (a - F) / R; return { x: sg * (F + R * Math.sin(th)), y: R - R * Math.cos(th), ang: sg * th, slope: Math.sin(th) }; }
  return { x: sg * (F + R), y: R + (a - F - Math.PI * R / 2), ang: sg * Math.PI / 2, slope: 1 };
}
export const FLIPS = [
  { id: 'kick', name: 'Kickflip', pts: 300, dur: 0.38 },
  { id: 'heel', name: 'Heelflip', pts: 300, dur: 0.38 },
  { id: 'tre', name: '360 Flip', pts: 550, dur: 0.48 },
  { id: 'imp', name: 'Impossible', pts: 500, dur: 0.46 }
];
export const GRABS = [
  { id: 'indy', name: 'Indy', pts: 250 },
  { id: 'melon', name: 'Melon', pts: 250 },
  { id: 'nose', name: 'Nosegrab', pts: 350 },
  { id: 'tail', name: 'Tailgrab', pts: 350 }
];
// xoay trong mặt phẳng (lộn vòng): chỉ tiếp đất được khi gần bội số 360°
export function spinN(deg) { return Math.round(Math.abs(deg) / 360); }
export function spinPts(deg) { return [0, 600, 2500, 6000, 11000][Math.min(4, spinN(deg))]; }
export function landOk(rotDeg, tol = 40) { const m = ((Math.abs(rotDeg) % 360) + 360) % 360; return m < tol || m > 360 - tol; }
// lặp lại động tác vừa làm bị giảm điểm
export function variety(recent, id) { const n = recent.filter((r) => r === id).length; return Math.pow(0.5, n); }
export const BOARDS = [
  { id: 'go', name: 'Ván Gỗ', name_en: 'Plank', need: 0, cap: 900, spin: 620, pump: 520, sp: 1, deck: '#c98a4a', grip: '#2a2a30', art: '#ffd36b' },
  { id: 'song', name: 'Sóng Biển', name_en: 'Wave', need: 4, cap: 960, spin: 680, pump: 560, sp: 1.1, deck: '#2fb0e0', grip: '#202a34', art: '#ffffff' },
  { id: 'lua', name: 'Lửa', name_en: 'Blaze', need: 9, cap: 1020, spin: 740, pump: 600, sp: 1.2, deck: '#ff5a2a', grip: '#2a1a1a', art: '#ffd36b' },
  { id: 'neon', name: 'Neon', name_en: 'Neon', need: 15, cap: 1080, spin: 800, pump: 640, sp: 1.3, deck: '#b06bff', grip: '#1a1530', art: '#33e0ff' },
  { id: 'vang', name: 'Hoàng Kim', name_en: 'Golden', need: 22, cap: 1150, spin: 880, pump: 690, sp: 1.45, deck: '#ffcf3f', grip: '#2a2410', art: '#ffffff' }
];
// Công viên & mục tiêu. type: score (điểm 1 lượt), air (mét), spin (độ), combo (số động tác 1 lần bay), letters (S-K-A-T-E), variety (số động tác khác nhau), grab (giây giữ), special
export const PARKS = [
  { id: 'yard', name: 'Sân Sau Nhà Bông', name_en: 'Backyard', sky: ['#7fc4f0', '#d8f0ff'], goals: [['score', 3000], ['air', 2], ['spin', 360], ['letters', 5], ['combo', 3]] },
  { id: 'beach', name: 'Bãi Biển Nắng', name_en: 'Sunny Beach', sky: ['#ff9a6a', '#ffe0a0'], goals: [['score', 8000], ['air', 3], ['grab', 0.8], ['letters', 5], ['variety', 5]] },
  { id: 'roof', name: 'Sân Thượng Phố', name_en: 'City Rooftop', sky: ['#4a6ac0', '#f0b0a0'], goals: [['score', 15000], ['grab', 1.2], ['combo', 4], ['letters', 5], ['air', 3.5]] },
  { id: 'neon', name: 'Đêm Neon', name_en: 'Neon Night', sky: ['#0a0620', '#3a1460'], goals: [['score', 25000], ['spin', 720], ['combo', 5], ['letters', 5], ['special', 1]] },
  { id: 'snow', name: 'Đỉnh Tuyết', name_en: 'Snow Peak', sky: ['#7a90d0', '#e8f0ff'], goals: [['score', 40000], ['combo', 6], ['variety', 8], ['letters', 5], ['air', 4.5]] },
  { id: 'lava', name: 'Miệng Núi Lửa', name_en: 'Volcano Bowl', sky: ['#2a0a10', '#ff5a2a'], goals: [['score', 60000], ['combo', 7], ['air', 5.5], ['letters', 5], ['spin', 1080]] }
];
export const parkNeed = (i) => i * 3; // tổng mục tiêu cần để mở công viên i
export function goalText(g, T) {
  const [t, v] = g;
  switch (t) {
    case 'score': return T('Đạt ' + v.toLocaleString('vi') + ' điểm trong 1 lượt', 'Score ' + v.toLocaleString('en') + ' in one run');
    case 'air': return T('Bay cao ' + v + ' m', 'Get ' + v + ' m of air');
    case 'spin': return T('Tiếp đất một cú xoay ' + v + '°', 'Land a ' + v + '° spin');
    case 'letters': return T('Nhặt đủ chữ S-K-A-T-E', 'Collect S-K-A-T-E');
    case 'combo': return T('Combo ' + v + ' động tác trong 1 lần bay', v + '-trick combo in one air');
    case 'variety': return T(v + ' động tác khác nhau trong 1 lượt', v + ' different tricks in one run');
    case 'grab': return T('Giữ một cú grab ' + v + ' giây', 'Hold a grab for ' + v + 's');
    case 'special': return T('Tiếp đất một tuyệt chiêu', 'Land a special trick');
  }
  return '';
}
