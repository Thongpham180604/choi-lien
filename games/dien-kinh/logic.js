// Đại Hội Điền Kinh – bảng điểm kiểu mười môn phối hợp và mô hình nhảy/ném (thuần, kiểm thử được).
export const EVENTS = [
  { id: 'sprint', name: '100 m', name_en: '100 m', unit: 's', lower: true, tiers: [11.8, 11.0, 10.4] },
  { id: 'hurdles', name: '110 m rào', name_en: '110 m hurdles', unit: 's', lower: true, tiers: [16.5, 15.2, 14.2] },
  { id: 'long', name: 'Nhảy xa', name_en: 'Long jump', unit: 'm', lower: false, tiers: [6.2, 7.0, 7.8] },
  { id: 'jav', name: 'Ném lao', name_en: 'Javelin', unit: 'm', lower: false, tiers: [55, 68, 80] },
  { id: 'high', name: 'Nhảy cao', name_en: 'High jump', unit: 'm', lower: false, tiers: [1.9, 2.06, 2.22] }
];
// điểm theo công thức kiểu mười môn: A·|B − kết quả|^C
const TBL = { sprint: [25.4347, 18, 1.81, 1], hurdles: [5.74352, 28.5, 1.92, 1], long: [0.14354, 220, 1.4, 100], jav: [10.14, 7, 1.08, 1], high: [0.8465, 75, 1.42, 100] };
export function points(id, v) {
  if (!(v > 0)) return 0;
  const [A, B, C, mul] = TBL[id], x = v * mul;
  const d = id === 'sprint' || id === 'hurdles' ? B - x : x - B;
  return d > 0 ? Math.floor(A * Math.pow(d, C)) : 0;
}
export function tierOf(ev, v) { if (!(v > 0)) return 0; return ev.tiers.filter((t) => (ev.lower ? v <= t : v >= t)).length; }
// nhảy xa: v (m/s), góc (độ) → cự ly (m)
export function longJump(v, deg) { const a = deg * Math.PI / 180; return Math.max(0, (v * v / 9.81) * Math.sin(2 * a) * (1 - deg / 120) * 0.98 + 0.5); }
// ném lao: v chạy đà (m/s), góc (độ), lực (0..1)
export function javelin(v, deg, pow = 1) { const vt = (14 + v * 1.55) * (0.8 + 0.2 * pow), a = deg * Math.PI / 180; return Math.max(0, (vt * vt / 9.81) * Math.sin(2 * a) * (1 - Math.pow((deg - 37) / 60, 2)) * 0.98); }
// nhảy cao: tốc độ đà (m/s), chất lượng giậm nhảy & ưỡn người (0..1)
export function highJump(v, qTake, qArch) { const sp = 1 - Math.min(1, Math.abs(v - 7.2) / 4); return 1.55 + 0.45 * sp * qTake + 0.28 * qArch; }
// tốc độ chạy từ nhịp bấm luân phiên (lần/giây)
export function tapSpeed(rate, max = 11.2) { return Math.min(max, rate * 1.25); }
export const HURDLES = Array.from({ length: 10 }, (_, i) => 13.72 + i * 9.14);
export const CHAMPS = [{ name: 'Khu vực', name_en: 'Regional', skill: 0.55 }, { name: 'Quốc gia', name_en: 'National', skill: 0.72 }, { name: 'Thế giới', name_en: 'World', skill: 0.88 }];
// kết quả máy theo kỹ năng 0..1
export function aiMark(id, sk, r = Math.random) {
  const n = (r() - 0.5) * 0.08;
  switch (id) {
    case 'sprint': return +(12.2 - sk * 2.0 + n * 4).toFixed(2);
    case 'hurdles': return +(17.2 - sk * 3.4 + n * 6).toFixed(2);
    case 'long': return +(5.9 + sk * 2.2 + n * 6).toFixed(2);
    case 'jav': return +(48 + sk * 36 + n * 60).toFixed(2);
    case 'high': return +(Math.round((1.78 + sk * 0.46 + n) / 0.03) * 0.03).toFixed(2);
  }
  return 0;
}
