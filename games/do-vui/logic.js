// Đố Vui Kiến Thức – chọn câu, trộn đáp án, tính điểm.
export function pickQuestions(bank, topic, n = 10, rand = Math.random) {
  let pool = [];
  for (const [k, t] of Object.entries(bank.topics)) if (topic === 'all' || topic === k) t.q.forEach((q, i) => pool.push({ ...q, topic: k, id: k + ':' + i }));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n).map((q) => shuffleAnswers(q, rand));
}
export function shuffleAnswers(q, rand = Math.random) {
  const order = q.a.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { ...q, a: order.map((i) => q.a[i]), c: order.indexOf(q.c) };
}
// Điểm một câu: 100 nếu đúng, cộng thưởng thời gian (tối đa 50) và chuỗi đúng liên tiếp.
export function points(correct, timeLeft, timeLimit, streak) {
  if (!correct) return 0;
  const tb = timeLimit ? Math.round(50 * Math.max(0, timeLeft) / timeLimit) : 0;
  return 100 + tb + Math.min(5, Math.max(0, streak - 1)) * 10;
}
// [w21] Sinh tồn: thời gian mỗi câu giảm dần theo số câu đúng (15s → tối thiểu 5s).
export function survivalLimit(correct) { return Math.max(5, 15 - Math.floor(correct / 2)); }
// [w21] Chạy nước rút 60s: đúng +2s, sai −5s.
export function blitzDelta(ok) { return ok ? 2 : -5; }
// [w21] 50/50: bỏ 2 đáp án sai (trả về chỉ số các đáp án bị ẩn).
export function fiftyFifty(q, rand = Math.random) {
  const wrong = q.a.map((_, i) => i).filter((i) => i !== q.c);
  for (let i = wrong.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [wrong[i], wrong[j]] = [wrong[j], wrong[i]]; }
  return wrong.slice(0, 2);
}
