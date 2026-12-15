import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNKS, LEVELS, buildLevel, move, onGround, tileAt, solid, TILE, ROWS, PHYS } from '../games/nhay-vuot-ai/logic.js';

test('các đoạn màn có đủ 12 hàng, cùng độ rộng', () => {
  for (const [k, c] of Object.entries(CHUNKS)) {
    assert.equal(c.length, ROWS, k);
    assert.ok(c.every((r) => r.length === c[0].length), k);
  }
});
// Kiểm tra gần đúng: từ chỗ xuất phát có thể tới đích bằng các cú nhảy trong giới hạn vật lý.
function reachable(lv) {
  const stand = new Map();
  const free = (c, r) => !solid(tileAt(lv, c, r)) && tileAt(lv, c, r) !== '^' && tileAt(lv, c, r) !== '~';
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < lv.w; c++) {
    const below = tileAt(lv, c, r + 1);
    if (free(c, r) && (solid(below) || below === '-')) stand.set(c + ',' + r, { c, r, spring: false });
  }
  for (const e of lv.ents) {
    if (e.t === 'S') { const k = e.x + ',' + e.y; if (stand.has(k)) stand.get(k).spring = true; }
    if (e.t === 'M') for (let c = e.x - 2; c <= e.x + 6; c++) stand.set(c + ',' + (e.y - 1), { c, r: e.y - 1, spring: false });
    if (e.t === 'F') for (let c = e.x; c <= e.x + 2; c++) stand.set(c + ',' + (e.y - 1), { c, r: e.y - 1, spring: false });
  }
  const H = 87 / TILE, g = PHYS.g, v = PHYS.jump, run = PHYS.run;
  const reachX = (dy, vy) => { // thời gian lâu nhất còn ở trên độ cao dy ô → số ô ngang
    const h = dy * TILE, disc = vy * vy - 2 * g * h;
    if (disc < 0) return -1;
    return ((vy + Math.sqrt(disc)) / g * run + 14) / TILE;
  };
  const start = lv.start.x + ',' + lv.start.y;
  const seen = new Set([start]), q = [stand.get(start)];
  while (q.length) {
    const a = q.shift();
    for (const b of stand.values()) {
      const k = b.c + ',' + b.r; if (seen.has(k)) continue;
      const dy = a.r - b.r, dc = Math.abs(b.c - a.c);
      const vy = a.spring ? PHYS.spring : v;
      let ok;
      if (dy <= 0) ok = dc <= reachX(0, vy) + Math.min(-dy, 6) * 0.9 + (dc <= 1 ? 1 : 0);
      else ok = reachX(dy, vy) >= dc && reachX(dy, vy) >= 0;
      if (ok) { seen.add(k); q.push(b); }
    }
  }
  return seen.has(lv.goal.x + ',' + lv.goal.y);
}
test('32 màn, 8 thế giới, màn cuối là trận trùm cuối', () => {
  assert.equal(LEVELS.length, 32);
  assert.ok(LEVELS[31].boss && LEVELS[31].boss.final);
  assert.equal(LEVELS.filter((l) => l.castle).length, 8);
});
test('mọi màn có điểm đầu, đích và tới được đích', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const lv = buildLevel(i);
    assert.ok(lv.start && lv.goal, 'màn ' + i);
    assert.ok(lv.coins >= (LEVELS[i].castle ? 6 : 10), 'màn ' + i + ' xu');
    if (LEVELS[i].castle) assert.ok(lv.ents.some((e) => e.t === 'K'), 'thành ' + i + ' có trùm');
    assert.ok(reachable(lv), 'màn ' + (i + 1) + ' không tới được đích');
  }
});
test('vật lý: rơi xuống đất thì dừng, không xuyên tường, ván một chiều cho nhảy xuyên', () => {
  const lv = buildLevel(0);
  const b = { x: 30, y: 20, w: 14, h: 18, vx: 0, vy: 0 };
  for (let i = 0; i < 240; i++) { b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.g / 120); move(lv, b, 1 / 120); }
  assert.equal(b.y + b.h, 10 * TILE);
  assert.ok(onGround(lv, b));
  // ván một chiều
  const t = { w: 5, h: ROWS, grid: Array.from({ length: ROWS }, (_, r) => [...(r === 6 ? '.---.' : r >= 10 ? '#####' : '.....')]), ents: [] };
  const p = { x: 30, y: 8 * TILE, w: 14, h: 18, vx: 0, vy: -500 };
  for (let i = 0; i < 20; i++) move(t, p, 1 / 120);
  assert.ok(p.y < 6 * TILE, 'nhảy xuyên ván từ dưới');
  p.vy = 0; p.y = 5 * TILE - 30;
  for (let i = 0; i < 120; i++) { p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.g / 120); move(t, p, 1 / 120); }
  assert.equal(p.y + p.h, 6 * TILE, 'đứng được trên ván');
  // tường
  const wlv = { w: 6, h: ROWS, grid: Array.from({ length: ROWS }, (_, r) => [...(r >= 10 ? '######' : '...#..')]) };
  const q = { x: 20, y: 9 * TILE, w: 14, h: 18, vx: 300, vy: 0 };
  for (let i = 0; i < 120; i++) move(wlv, q, 1 / 120);
  assert.ok(q.x + q.w <= 3 * TILE);
});
