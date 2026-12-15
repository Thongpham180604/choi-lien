import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, jump, release, meters, score, PX, PW, PH, GROUND, SPEED_MAX } from '../games/bong-chay/logic.js';

// Bot đơn giản: nhảy trước chướng ngại mặt đất / ong thấp, không nhảy khi gặp ong cao.
function bot(r) {
  const nx = r.obs.find((o) => o.x + o.w > PX && !o.hit);
  if (!nx || (nx.type === 'bee' && nx.high)) return;
  const d = nx.x - (PX + PW);
  if (r.ground && d > 0 && d < r.speed * 0.16 + 10) jump(r);
  else if (!r.ground && r.jumps === 1 && r.vy > 0 && d < 20 && nx.x + nx.w > PX && r.y + PH > nx.y - 4) jump(r);
}
test('cùng hạt giống thì đường chạy giống hệt nhau (chế độ Hôm nay)', () => {
  const a = newRun(42), b = newRun(42);
  for (let i = 0; i < 2400; i++) { bot(a); bot(b); step(a, 1 / 120); step(b, 1 / 120); }
  assert.equal(a.dist, b.dist);
  assert.deepEqual(a.obs.map((o) => [o.type, Math.round(o.x)]), b.obs.map((o) => [o.type, Math.round(o.x)]));
});
test('nhảy đôi tối đa 2 lần, chạm đất thì nạp lại', () => {
  const r = newRun(1);
  assert.equal(jump(r), 'jump'); assert.equal(jump(r), 'jump2'); assert.equal(jump(r), false);
  for (let i = 0; i < 400 && !r.ground; i++) step(r, 1 / 120);
  assert.equal(r.ground, true); assert.equal(r.y, GROUND - PH);
  assert.equal(jump(r), 'jump');
});
test('thả nút sớm thì nhảy thấp hơn', () => {
  const peak = (early) => { const r = newRun(1); r.nextAt = 1e9; jump(r); let top = r.y; for (let i = 0; i < 200; i++) { if (early && i === 6) release(r); step(r, 1 / 120); top = Math.min(top, r.y); } return top; };
  assert.ok(peak(true) > peak(false) + 20);
});
test('đâm vào đá thì thua; có lá chắn thì được đỡ 1 lần', () => {
  const r = newRun(1); r.nextAt = 1e9;
  r.obs.push({ type: 'rock', x: PX + 30, y: GROUND - 24, w: 24, h: 24 });
  for (let i = 0; i < 120 && !r.dead; i++) step(r, 1 / 120);
  assert.equal(r.dead, true);
  const s = newRun(1); s.nextAt = 1e9; s.shield = true;
  s.obs.push({ type: 'rock', x: PX + 30, y: GROUND - 24, w: 24, h: 24 });
  let blocked = false;
  for (let i = 0; i < 120 && !s.dead; i++) if (step(s, 1 / 120).includes('block')) blocked = true;
  assert.equal(blocked, true); assert.equal(s.dead, false); assert.equal(s.shield, false);
});
test('ong bay cao không chạm Bông đang đứng dưới đất', () => {
  const r = newRun(1); r.nextAt = 1e9;
  r.obs.push({ type: 'bee', x: PX + 40, y: GROUND - PH - 46, by: GROUND - PH - 46, w: 26, h: 20, ph: 0, high: true });
  for (let i = 0; i < 200; i++) step(r, 1 / 120);
  assert.equal(r.dead, false);
});
test('luôn có đường thoát: bot đơn giản sống đủ 3 phút ở 40 hạt giống', () => {
  for (let sd = 1; sd <= 40; sd++) {
    const r = newRun(sd);
    while (!r.dead && r.t < 180) { bot(r); step(r, 1 / 120); }
    assert.equal(r.dead, false, 'hạt giống ' + sd + ' chết ở ' + meters(r) + ' m');
  }
});
test('tốc độ tăng dần đến giới hạn; điểm = mét + 5×xu', () => {
  const r = newRun(3); r.nextAt = 1e9;
  for (let i = 0; i < 120 * 200; i++) step(r, 1 / 120);
  assert.equal(r.speed, SPEED_MAX);
  r.coinsGot = 7; assert.equal(score(r), meters(r) + 35);
});
