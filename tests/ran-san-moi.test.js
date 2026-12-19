import test from 'node:test';
import assert from 'node:assert/strict';
import { create, step, turn } from '../games/ran-san-moi/logic.js';

test('rắn đâm tường thì thua ở chế độ Có tường', () => {
  const s = create({ w: 10, h: 10, mode: 'walls' }); s.food = null;
  let ev; for (let i = 0; i < 20 && s.alive; i++) ev = step(s);
  assert.equal(s.alive, false); assert.equal(ev.reason, 'wall');
});
test('chế độ Xuyên tường: đi qua mép ra mép đối diện', () => {
  const s = create({ w: 10, h: 10, mode: 'wrap' }); s.food = null;
  for (let i = 0; i < 6; i++) step(s);
  assert.ok(s.alive); assert.equal(s.snake[0].x, 1);
});
test('không cho quay ngược đầu', () => {
  const s = create({ w: 10, h: 10 });
  assert.equal(turn(s, 'left'), false);
  assert.equal(turn(s, 'up'), true);
});
test('ăn mồi thì dài ra', () => {
  const s = create({ w: 10, h: 10 });
  const h = s.snake[0]; s.food = { x: h.x + 1, y: h.y };
  const len = s.snake.length;
  const ev = step(s); assert.ok(ev.ate);
  step(s); assert.equal(s.snake.length, len + 1);
});
test('đâm vào thân thì thua, nhưng được đi vào ô đuôi vừa rời', () => {
  const s = create({ w: 10, h: 10 }); s.food = null;
  s.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }]; s.dir = 'right';
  turn(s, 'down'); step(s); assert.ok(s.alive, 'đi vào ô đuôi được');
  const t = create({ w: 10, h: 10 }); t.food = null;
  t.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }]; t.dir = 'right';
  turn(t, 'down'); const ev = step(t); assert.equal(ev.reason, 'self');
});
test('chế độ Vật cản để trống hàng xuất phát', () => {
  for (let k = 0; k < 100; k++) {
    const s = create({ w: 20, h: 20, mode: 'obstacles' });
    assert.ok(s.obstacles.size > 0);
    for (const p of s.snake) assert.ok(!s.obstacles.has(p.x + ',' + p.y));
    for (let x = 0; x < 20; x++) assert.ok(!s.obstacles.has(x + ',10'));
  }
});
import { campaign, createCampaign, reachable, CAMP_LEN } from '../games/ran-san-moi/logic.js';
test('chiến dịch rắn: 30 màn, đường xuất phát trống, không có vùng kín', () => {
  for (let n = 0; n < CAMP_LEN; n++) {
    const c = campaign(n), s = createCampaign(n);
    assert.equal(reachable(s), 400 - s.obstacles.size, 'màn ' + n + ' có vùng kín');
    for (let x = 8; x <= 14; x++) assert.ok(!s.obstacles.has(x + ',10'), 'màn ' + n + ' chắn đường xuất phát');
    assert.ok(s.food && !s.obstacles.has(s.food.x + ',' + s.food.y));
    assert.ok(c.target >= 8 && c.tps > 6);
  }
});
