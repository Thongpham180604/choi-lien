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
