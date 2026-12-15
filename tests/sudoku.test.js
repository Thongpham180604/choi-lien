import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, solve, conflicts, isSolved, LEVELS } from '../games/sudoku/logic.js';

test('1.000 đề sudoku (4 mức) đều có đúng một lời giải và khớp đáp án', () => {
  const levels = Object.keys(LEVELS);
  for (let k = 0; k < 1000; k++) {
    const lv = levels[k % 4];
    const { puzzle, solution, givens } = generate(lv);
    assert.equal(puzzle.filter((v) => v).length, givens);
    const r = solve(puzzle, 2);
    assert.equal(r.count, 1, `đề ${k} (${lv}) có ${r.count} lời giải`);
    assert.deepEqual(r.solution, solution);
    assert.equal(conflicts(solution).size, 0);
    for (let i = 0; i < 81; i++) if (puzzle[i]) assert.equal(puzzle[i], solution[i]);
  }
});
test('độ khó: đề khó có ít số cho sẵn hơn đề dễ', () => {
  let e = 0, h = 0;
  for (let k = 0; k < 50; k++) { e += generate('easy').givens; h += generate('expert').givens; }
  assert.ok(e / 50 >= 38 && h / 50 <= 26, `${e / 50} vs ${h / 50}`);
});
test('phát hiện số trùng và kiểm tra giải xong', () => {
  const { solution } = generate('easy');
  const g = solution.slice(); g[0] = g[1];
  assert.ok(conflicts(g).has(0));
  assert.ok(isSolved(solution, solution));
  assert.equal(isSolved(g, solution), false);
});
test('đề hằng ngày giống nhau với cùng hạt giống', () => {
  const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  assert.deepEqual(generate('medium', seeded(42)).puzzle, generate('medium', seeded(42)).puzzle);
});
