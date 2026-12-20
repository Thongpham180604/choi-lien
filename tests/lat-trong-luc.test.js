import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTrack, levelInfo, ZONES, PER_ZONE, ROWS, SOLID, cell } from '../games/lat-trong-luc/logic.js';

test('40 màn có đích, 3 sao, 2 điểm lưu', () => {
  for (let z = 0; z < ZONES; z++) for (let l = 0; l < PER_ZONE; l++) {
    const tr = makeTrack(levelInfo(z, l));
    assert.equal(tr.ents.filter((e) => e.t === 'goal').length, 1);
    assert.equal(tr.ents.filter((e) => e.t === 'star').length, 3);
    assert.equal(tr.ents.filter((e) => e.t === 'check').length, 2);
    assert.equal(tr.cols.length, tr.len);
  }
});
test('làn bắt buộc luôn thông: cột yêu cầu sàn có sàn, cột yêu cầu trần có trần', () => {
  for (let z = 0; z < ZONES; z++) for (let l = 0; l < PER_ZONE; l += 3) {
    const tr = makeTrack(levelInfo(z, l));
    tr.req.forEach((q, x) => {
      if (q === 1) { assert.equal(cell(tr, x, ROWS - 1), SOLID, z + '-' + l + ' x' + x); assert.equal(cell(tr, x, ROWS - 2), 0); }
      if (q === 2) { assert.equal(cell(tr, x, 0), SOLID, z + '-' + l + ' x' + x); assert.equal(cell(tr, x, 1), 0); }
    });
  }
});
test('đường vô tận kéo dài được và thực thể được sắp xếp', () => {
  const tr = makeTrack({ seed: 77, endless: true }); tr.extend(2000);
  assert.ok(tr.cols.length >= 2000);
  for (let i = 1; i < tr.ents.length; i++) assert.ok(tr.ents[i].x >= tr.ents[i - 1].x);
});
