import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, RW, RH, MW, MH, START, open, census } from '../games/lau-dai-bi-an/world.js';

test('mọi phòng đúng kích thước 24×14', () => {
  for (const [k, r] of Object.entries(ROOMS)) { assert.equal(r.m.length, RH, k); r.m.forEach((row, y) => assert.equal(row.length, RW, k + ' hàng ' + y)); }
});
test('cửa hai phòng kề nhau khớp nhau, rìa không có phòng thì kín', () => {
  for (const [k, r] of Object.entries(ROOMS)) {
    const [x, y] = k.split(',').map(Number);
    const R = ROOMS[(x + 1) + ',' + y], L = ROOMS[(x - 1) + ',' + y], D = ROOMS[x + ',' + (y + 1)], U = ROOMS[x + ',' + (y - 1)];
    for (let j = 0; j < RH; j++) {
      const a = open(r.m[j][RW - 1]); if (R) assert.equal(a, open(R.m[j][0]), `${k} phải/trái hàng ${j}`); else assert.ok(!a, `${k} rìa phải hở hàng ${j}`);
      if (!L) assert.ok(!open(r.m[j][0]), `${k} rìa trái hở hàng ${j}`);
    }
    for (let i = 0; i < RW; i++) {
      const a = open(r.m[RH - 1][i]); if (D) assert.equal(a, open(D.m[0][i]), `${k} dưới/trên cột ${i}`); else assert.ok(!a, `${k} rìa dưới hở cột ${i}`);
      if (!U) assert.ok(!open(r.m[0][i]), `${k} rìa trên hở cột ${i}`);
    }
    assert.ok(x >= 0 && x < MW && y >= 0 && y < MH);
  }
});
test('có điểm xuất phát, 3 trùm, 3 năng lực, 5 bình máu', () => {
  assert.ok(ROOMS[START].m.some((r) => r.includes('P')));
  assert.equal(Object.values(ROOMS).filter((r) => r.boss != null).length, 3);
  const c = census(); assert.equal(c.items, 3); assert.equal(c.hearts, 5); assert.ok(c.gems >= 12);
});
import { readFileSync } from 'node:fs';
test('thành tích khai báo khớp mã', () => {
  const src = readFileSync(new URL('../games/lau-dai-bi-an/main.js', import.meta.url), 'utf8');
  const meta = JSON.parse(readFileSync(new URL('../games/lau-dai-bi-an/game.json', import.meta.url), 'utf8'));
  const used = new Set([...src.matchAll(/Hub\.unlock\('([a-z0-9]+)'\)/g)].map((m) => m[1]));
  const decl = new Set(meta.achievements.map((a) => a.id));
  assert.deepEqual([...used].sort(), [...decl].sort());
});
