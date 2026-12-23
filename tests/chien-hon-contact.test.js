// Chiến Hồn (đợt 26): khung chạm của đòn khớp hình vẽ – không "trúng ma" (lưỡi đã vượt qua đầu mà vẫn mất máu, hộp đánh dài hơn lưỡi vẽ)
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSE, STYLE } from '../games/chien-hon/pose.js';
import { MOVES } from '../games/chien-hon/data.js';

test('móc ngược: khung chạm nằm giữa vòng hất (lưỡi chếch lên qua thân, chưa dựng đứng), theo đà mới lên cao', () => {
  let n = 0;
  for (const S of [POSE, ...Object.values(STYLE)]) { const t = S && S.uppercut; if (!t || t.length < 3) continue; n++;
    const [a, c, f] = t, w0 = a[11], w1 = c[11], w2 = f[11]; if (Math.abs(w2 - w0) < 1 || S === STYLE.dagger) continue; // tay không / dao cầm ngược
    assert.ok(Math.min(w0, w2) <= w1 && w1 <= Math.max(w0, w2), 'góc chạm nằm trong vòng hất');
    assert.ok(Math.abs(w2 - w1) >= 15, 'còn đoạn theo đà sau khung chạm');
    assert.ok(w1 <= 150, 'lưỡi chưa dựng đứng lúc chạm: ' + w1); }
  assert.ok(n >= 8);
});
test('chém bước tới: tầm hộp đánh khớp lưỡi vẽ (kiếm, dao đôi)', () => {
  assert.ok(MOVES.stepCut.hr.b <= 100 && MOVES.stepCut.hr.d <= 90);
});
