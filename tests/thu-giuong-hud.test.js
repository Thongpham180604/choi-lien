import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, DEFAULT_KEYS, resolveKeys, keyMap, assignKey, conflictOf, diffKeys, keyName } from '../games/thu-giuong/keys.js';
import { heartRow, heartSlots, armorPoints, matchXp, xpPreview, durColor, showCount, pixelUnit } from '../games/thu-giuong/hudcalc.js';
import { ARMOR } from '../games/thu-giuong/data.js';

test('phím: mặc định không trùng, đủ 9 ô đồ, tra phím → hành động', () => {
  const k = resolveKeys(null); const seen = new Map();
  for (const id in k) for (const c of k[id]) if (c) { assert.ok(!seen.has(c), 'trùng ' + c + ' ' + id + '/' + seen.get(c)); seen.set(c, id); }
  for (let i = 1; i <= 9; i++) assert.deepEqual(k['slot' + i], ['Digit' + i, '']);
  const m = keyMap(k); assert.deepEqual(m.get('Space'), ['jump']); assert.deepEqual(m.get('Mouse0'), ['attack']);
  assert.equal(ACTIONS.length, Object.keys(DEFAULT_KEYS).length);
});
test('phím: gán trùng thì đổi chỗ, lưu gọn, giá trị hỏng về mặc định', () => {
  let k = resolveKeys({}); let r = assignKey(k, 'jump', 0, 'KeyE');
  assert.equal(r.keys.jump[0], 'KeyE'); assert.equal(r.keys.shop[0], 'Space'); assert.deepEqual(r.moved, ['shop', 0]);
  assert.equal(conflictOf(r.keys, 'KeyE', 'jump', 0), null);
  assert.deepEqual(diffKeys(r.keys), { jump: ['KeyE', ''], shop: ['Space', ''] });
  const back = resolveKeys(diffKeys(r.keys)); assert.deepEqual(back, r.keys);
  assert.deepEqual(resolveKeys({ jump: [42, 'Escape'] }).jump, ['', '']);
  r = assignKey(k, 'attack', 1, 'Mouse0'); assert.equal(r.keys.attack[1], 'Mouse0'); assert.notEqual(r.keys.attack[0], 'Mouse0');
  assert.equal(keyName('KeyQ'), 'Q'); assert.equal(keyName('Digit3'), '3'); assert.equal(keyName(''), '—'); assert.equal(keyName('Mouse2', (v, e) => e), 'RMB');
});
test('HUD: tim nửa, khung tim, giáp từ dữ liệu, XP, độ bền', () => {
  assert.deepEqual(heartRow(20), Array(10).fill('f'));
  assert.deepEqual(heartRow(7).slice(0, 5), ['f', 'f', 'f', 'h', '']);
  assert.deepEqual(heartRow(0), Array(10).fill('')); assert.equal(heartRow(0.3)[0], 'h');
  assert.equal(heartSlots(20), 10); assert.equal(heartSlots(12), 6); assert.equal(heartSlots(40), 10);
  const pts = ARMOR.map((a) => armorPoints(a)); for (let i = 1; i < pts.length; i++) assert.ok(pts[i] > pts[i - 1]);
  assert.ok(pts.every((v) => v >= 0 && v <= 20));
  assert.equal(armorPoints(ARMOR[3], 4), 20); assert.ok(armorPoints(ARMOR[2], 0, true) < armorPoints(ARMOR[2]));
  assert.equal(armorPoints({ pts: 12 }), 12); assert.equal(armorPoints(null), 0);
  assert.equal(matchXp({ kills: 2, finals: 1, beds: 1 }), 30 + Math.round((20 + 25 + 60) * 0.5));
  const need = (l) => 120 + (l - 1) * 45; const v = xpPreview(1, 100, 60, need); assert.equal(v.level, 2); assert.ok(v.frac > 0.2 && v.frac < 0.3);
  assert.match(durColor(1), /hsl\(120/); assert.match(durColor(0), /hsl\(0,/);
  assert.equal(showCount(1, 'block'), true); assert.equal(showCount(1, 'melee'), false); assert.equal(showCount(3, 'melee'), true);
  assert.ok(pixelUnit(0.8, 3, true) >= 2.25); const p = pixelUnit(1, 2, false); assert.equal(Math.round(p * 2), p * 2);
});
