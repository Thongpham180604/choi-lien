// Bed War (thu-giuong) – cảm giác đánh / đổi đồ: khung hình cú chém liên tục, đổi đồ nhanh không bật
import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL } from '../games/thu-giuong/draw.js';

test('feel: cú chém bắt đầu và kết thúc ở tư thế nghỉ, không nhảy cóc giữa các bước nhỏ', () => {
  const o = new Float32Array(6), q = new Float32Array(6);
  for (const [name, K] of Object.entries(FEEL.keys())) {
    FEEL.kfEval(K, 0, o); assert.ok(o.every((v) => v === 0), name + ' đầu');
    FEEL.kfEval(K, 1, o); assert.ok(o.every((v) => Math.abs(v) < 1e-6), name + ' cuối');
    for (let i = 8; i < K.length; i += 8) assert.ok(K[i] > K[i - 8], name + ' thời điểm tăng dần');
    FEEL.kfEval(K, 0, q);
    for (let f = 1 / 4000; f <= 1; f += 1 / 4000) { // liên tục: bước rất nhỏ → thay đổi rất nhỏ
      FEEL.kfEval(K, f, o);
      for (let j = 0; j < 6; j++) { const lim = name.startsWith("TP") || j < 3 ? 0.02 : 1.5; assert.ok(Math.abs(o[j] - q[j]) < lim, `${name} f=${f.toFixed(3)} kênh ${j} nhảy ${o[j] - q[j]}`); }
      q.set(o);
    }
  }
});

test('feel: đổi đồ ≤ 0,2 s, cuộn liên tục hạ tiếp từ độ cao hiện tại (không bật lên)', () => {
  assert.ok(FEEL.dur() <= 0.2 && FEEL.dur() >= 0.12);
  const st = { eq0: 0, eqL: 0 };
  let e = FEEL.equip(st, 0.04); assert.ok(e.prev && e.lower > 0 && e.lower < 1);
  // đổi tiếp giữa lúc đang nâng đồ mới lên
  e = FEEL.equip(st, 0.1); assert.ok(!e.prev); const L = e.lower; assert.ok(L > 0 && L < 1);
  st.eqL = L; st.eq0 = 0.12; e = FEEL.equip(st, 0.12); assert.ok(Math.abs(e.lower - L) < 1e-9, 'bắt đầu đúng độ cao đang thấy');
  let prev = L; for (let t = 0.121; t < 0.12 + FEEL.dur(); t += 0.004) { e = FEEL.equip(st, t); assert.ok(Math.abs(e.lower - prev) < 0.2, 'mượt'); prev = e.lower; }
  e = FEEL.equip(st, 0.12 + FEEL.dur() + 0.001); assert.equal(e.lower, 0);
});
