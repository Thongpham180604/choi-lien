// Thủ Giường – phép tính thuần cho HUD kiểu "thanh máu / giáp / kinh nghiệm" (không đụng DOM → kiểm thử được bằng node)
// 10 trái tim = 20 máu (mỗi tim 2), nửa tim = 1; giáp 10 biểu tượng = 20 điểm; thanh kinh nghiệm = cấp hồ sơ + XP tạm tính của trận
export const HEARTS = 10;
// trạng thái 1 hàng tim: mảng 'f' (đầy) | 'h' (nửa) | '' (rỗng); maxHp > 20 → mỗi tim vẫn 2 máu, cắt ở 10 tim
export function heartRow(hp, n = HEARTS) {
  const v = Math.max(0, Math.ceil(hp - 1e-6)); const out = new Array(n);
  for (let i = 0; i < n; i++) { const r = v - i * 2; out[i] = r >= 2 ? 'f' : r === 1 ? 'h' : ''; }
  return out;
}
// số tim chứa (khung) theo máu tối đa: 20 → 10
export const heartSlots = (maxHp) => Math.max(1, Math.min(HEARTS, Math.ceil((maxHp || 20) / 2)));
// điểm giáp 0..20 từ mức giảm sát thương thật (giáp đang mặc + nâng cấp đội "Giáp gia cố", bị "phá giáp" thì giảm nửa) – dùng chung mọi loại giáp có trong ARMOR
export function armorPoints(armorRow, protLv = 0, sunder = false) {
  if (!armorRow) return 0;
  const K = 100 / 3; // giáp hắc ngọc (giảm 60%) = đủ 10 biểu tượng
  let red = (armorRow.pts != null ? armorRow.pts / K : armorRow.red || 0) + (protLv || 0) * 0.06; if (sunder) red *= 0.5;
  return Math.max(0, Math.min(20, Math.round(red * K)));
}
// hàng giáp: 'f' | 'h' | '' cho 10 biểu tượng
export const armorRow = (pts) => heartRow(pts);
// XP tạm tính trong trận (cùng công thức cộng lúc kết trận, chưa gồm thưởng thắng/xếp hạng)
export const matchXp = (p) => Math.round(30 + ((p.kills || 0) * 10 + (p.finals || 0) * 25 + (p.beds || 0) * 60) * 0.5);
// cấp + tỉ lệ thanh sau khi cộng thêm xp (không đổi hồ sơ)
export function xpPreview(level, xp, add, need) {
  let lv = level, x = xp + add, n = 0; while (x >= need(lv) && n++ < 500) { x -= need(lv); lv++; }
  return { level: lv, frac: Math.max(0, Math.min(1, x / need(lv))) };
}
// màu thanh độ bền: xanh lá (mới) → vàng → đỏ (sắp hỏng)
export function durColor(frac) { const h = Math.round(Math.max(0, Math.min(1, frac)) * 120); return 'hsl(' + h + ',100%,' + (h < 30 ? 52 : 46) + '%)'; }
// có hiện số lượng ở ô không (khối luôn hiện, đồ khác chỉ khi > 1)
export const showCount = (n, kind) => n > 1 || kind === 'block';
// đơn vị điểm ảnh của HUD (px CSS cho 1 điểm ảnh của tranh): làm tròn theo điểm ảnh thiết bị để luôn sắc nét; cảm ứng: ô ≥ 48 px
export function pixelUnit(u, dpr, touch) {
  const d = Math.max(1, dpr || 1); let px = Math.round(2.6 * u * d) / d; if (touch) px = Math.max(px, 2.4); /* [w27] ô thanh vật phẩm ≥ 48 px trên điện thoại */ return Math.max(1.5, px);
}
// [inv] đổi chỗ 2 ô thanh vật phẩm (kéo-thả trên thanh / trong cửa hàng); v = "a,b" hoặc [a, b]; trả về true nếu đã đổi
export function swapSlots(p, v) {
  const [a, b] = (Array.isArray(v) ? v : String(v).split(',')).map((x) => Math.floor(+x));
  if (!p || !Array.isArray(p.inv) || !(a >= 0 && a < p.inv.length) || !(b >= 0 && b < p.inv.length) || a === b) return false;
  const t = p.inv[a]; p.inv[a] = p.inv[b]; p.inv[b] = t;
  if (p.sel === a || p.sel === b) { p.equipT = 0.18; p.draw = 0; }
  return true;
}
// [chat] trò chuyện nhanh khi chơi online (câu soạn sẵn → không cần gõ phím, an toàn, ai cũng đọc bằng ngôn ngữ của mình)
export const QCHAT = [['GG!', 'GG!'], ['Haha 😂', 'Haha 😂'], ['Cảm ơn nha!', 'Thanks!'], ['Xin lỗi 😅', 'Sorry 😅'], ['Hay lắm! 👏', 'Nice one! 👏'], ['Coi chừng đấy 😈', 'Watch out 😈'], ['Chúc may mắn!', 'Good luck!'], ['Thêm ván nữa?', 'Rematch?']];
// chủ phòng giới hạn: mỗi người tối đa 1 câu / 1.2 s; trả về true nếu được gửi
export function chatOk(p, now, idx) { if (!p || !(idx >= 0 && idx < QCHAT.length) || (idx | 0) !== +idx) return false; if (p.chatT != null && now - p.chatT < 1.2) return false; p.chatT = now; return true; }
