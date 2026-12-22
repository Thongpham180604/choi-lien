// Đoán Chữ – chấm điểm một lượt đoán (xử lý đúng chữ lặp).
// 'g' = đúng chữ đúng chỗ (xanh), 'y' = có chữ nhưng sai chỗ (vàng), 'b' = không có (xám)
export function grade(guess, answer) {
  const res = Array(guess.length).fill('b');
  const left = {};
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) res[i] = 'g';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (res[i] === 'g') continue;
    if (left[guess[i]]) { res[i] = 'y'; left[guess[i]]--; }
  }
  return res;
}
// Trạng thái phím bàn phím ảo: g > y > b
export function keyStates(rows) {
  const rank = { b: 1, y: 2, g: 3 }, out = {};
  for (const { guess, res } of rows) for (let i = 0; i < guess.length; i++) {
    const c = guess[i];
    if (!out[c] || rank[res[i]] > rank[out[c]]) out[c] = res[i];
  }
  return out;
}
export function dailyIndex(seed, n) { return seed % n; }
// [w21] Chế độ Khó: mọi gợi ý đã lộ phải được dùng lại – chữ xanh giữ đúng chỗ, chữ vàng phải có mặt.
// Trả về null nếu hợp lệ, hoặc { pos, ch } (pos ≥ 0: thiếu chữ xanh ở vị trí pos; pos = -1: thiếu chữ vàng ch).
export function hardViolation(guess, rows) {
  for (const { guess: g, res } of rows) {
    for (let i = 0; i < res.length; i++) if (res[i] === 'g' && guess[i] !== g[i]) return { pos: i, ch: g[i] };
    const need = {};
    for (let i = 0; i < res.length; i++) if (res[i] !== 'b') need[g[i]] = (need[g[i]] || 0) + 1;
    for (const ch in need) { let k = 0; for (const c of guess) if (c === ch) k++; if (k < need[ch]) return { pos: -1, ch }; }
  }
  return null;
}
// [w21] Tốc độ: đồng hồ tổng 180s, giải được +20s, thua một từ −30s; điểm mỗi từ theo số lượt.
export const SPEED = { start: 180, win: 20, fail: -30 };
export function speedPoints(tries, hard) { return (7 - tries) * 100 + (hard ? 50 : 0); }
