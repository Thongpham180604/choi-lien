// Bed War – hiệu năng (w39): độ phân giải khởi đầu theo loại máy, trần điểm ảnh máy cảm ứng, bộ chỉnh độ phân giải nhanh không dao động
import test from 'node:test';
import assert from 'node:assert/strict';
import { dprFor, startScale, devClass, resStep, resMin } from '../games/thu-giuong/render.js';

const px = (q, W, H, dev, cls, s = 1) => { const d = dprFor(q, W, H, dev, cls) * s; return Math.round(W * d) * Math.round(H * d); };

test('perf: loại máy', () => {
  assert.equal(devClass(844, 390, true), 'phone');
  assert.equal(devClass(1366, 1024, true), 'tablet');
  assert.equal(devClass(1920, 1080, false), 'desk');
});

test('perf: iPad @2× không bao giờ vẽ đủ 2732×2048, kể cả mức Sắc nét', () => {
  for (const q of [0, 1, 2]) assert.ok(px(q, 1366, 1024, 2, 'tablet') <= 4.2e6 + 1e4, 'q' + q);
  // máy tính 4K vẫn được nét tối đa ở Sắc nét
  assert.ok(px(2, 1920, 1080, 2, 'desk') > 8e6);
});

test('perf: khởi đầu vừa sức GPU tầm trung, không dưới 1 điểm ảnh / điểm ảnh CSS', () => {
  const ph = startScale(0, 844, 390, 3, 'phone'); assert.ok(px(0, 844, 390, 3, 'phone', ph) <= 1.15e6); assert.ok(dprFor(0, 844, 390, 3, 'phone') * ph >= 1.5);
  const ip = startScale(0, 1366, 1024, 2, 'tablet'); assert.ok(px(0, 1366, 1024, 2, 'tablet', ip) <= 1.55e6); assert.ok(dprFor(0, 1366, 1024, 2, 'tablet') * ip >= 1);
  assert.equal(startScale(1, 1920, 1080, 1, 'desk'), 1, 'máy tính 1080p: nét đủ ngay');
  for (const q of [0, 1, 2]) { const s = startScale(q, 1366, 1024, 2, 'tablet'); assert.ok(s > 0 && s <= 1); assert.ok(dprFor(q, 1366, 1024, 2, 'tablet') * s >= 0.999); }
});

// mô phỏng: GPU tốn c ms cho 1 MP; khung = max(16,7 ms vsync, gpu) làm tròn lên bội số vsync (như màn 60 Hz)
function sim(costPerMP, ceilMP, s0, secs, lo = 0.6, jsMs = 3) {
  const a = {}; let s = s0, t = 0; const hist = [];
  while (t < secs * 1000) {
    const gpu = costPerMP * ceilMP * s * s; const iv = Math.ceil(Math.max(gpu, jsMs) / 16.667 - 1e-6) * 16.667;
    t += iv; const ns = resStep(a, t, iv, jsMs, s, lo, 1); if (ns !== s) hist.push([Math.round(t), ns]); s = ns;
  }
  return { s, hist };
}

test('perf: chậm → hạ độ phân giải trong khoảng 1 s', () => {
  // GPU chỉ chịu được ~70% số điểm ảnh của trần: 1 MP ở 1,0 = 24 ms
  const r = sim(24, 1, 1, 1.4);
  assert.ok(r.hist.length >= 1 && r.hist[0][0] <= 1200, 'hạ lần đầu trước 1,2 s: ' + JSON.stringify(r.hist));
  assert.ok(r.s < 0.95);
});

test('perf: ổn định – không dao động lên/xuống, hội tụ dưới ngưỡng chậm', () => {
  for (const c of [18, 24, 30, 40]) {
    const r = sim(c, 1, 1, 180); // 3 phút
    assert.ok(c * r.s * r.s <= 16.7 * 1.02, 'cuối cùng giữ được 60 khung/giây: cost ' + c + ' s=' + r.s);
    assert.ok(r.hist.length <= 16, 'ít lần đổi: ' + JSON.stringify(r.hist));
    // sau 15 s: chỉ còn vài lần thử nâng, mỗi lần cách nhau ≥ 25 s và lần sau chờ lâu hơn
    const late = r.hist.filter((h) => h[0] > 15000).map((h) => h[0]); const probes = late.filter((t, i) => i === 0 || t - late[i - 1] > 6000);
    assert.ok(probes.length <= 3, 'cost ' + c + ': ' + JSON.stringify(r.hist));
    for (let i = 1; i < probes.length; i++) assert.ok(probes[i] - probes[i - 1] >= 25000, JSON.stringify(probes));
  }
});

test('perf: dư sức → nâng dần tới trần', () => {
  const r = sim(8, 1, 0.7, 20); assert.equal(r.s, 1, JSON.stringify(r.hist));
});

test('perf: nghẽn CPU (JS chiếm gần hết khung) → không hạ độ phân giải vô ích', () => {
  const a = {}; let s = 1, t = 0; for (let i = 0; i < 200; i++) { t += 33.3; s = resStep(a, t, 33.3, 30, s, 0.6, 1); }
  assert.equal(s, 1);
});

test('perf: không xuống dưới sàn của mức', () => {
  const r = sim(200, 1, 1, 10, resMin(0)); assert.equal(r.s, resMin(0));
});
