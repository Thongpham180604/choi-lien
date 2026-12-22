// [w24] Hub.net: gửi có đích – room.send(obj, ghế). Kiểm thử phần định tuyến thuần trong src/sdk/net.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../src/sdk/net.js', import.meta.url), 'utf8');
const win = {}; vm.runInNewContext(src, { window: win });
const R = win.HubNetImpl.route;
const plain = (x) => JSON.parse(JSON.stringify(x));

test('normTo: vắng = cả phòng; số / mảng ghế hợp lệ, bỏ trùng và rác', () => {
  assert.equal(R.normTo(undefined), null);
  assert.equal(R.normTo(null), null);
  assert.deepEqual(plain(R.normTo(0)), [0]);
  assert.deepEqual(plain(R.normTo([2, 2, 1, -1, 1.5, 'x', 99])), [2, 1]);
});

test('khách gửi không đích (máy cũ): chủ phòng nhận + chuyển cho mọi khách khác như trước', () => {
  const map = { 0: 0, 3: 1, 5: 2, 7: 3 }; // sid → ghế trong trận
  const r = R.hostRoute(undefined, 3, map);
  assert.equal(r.self, true);
  assert.deepEqual(plain(r.sids).sort(), [5, 7]);
});

test('khách gửi to = 0: chỉ chủ phòng nhận, không chuyển cho khách nào', () => {
  const r = R.hostRoute(0, 3, { 0: 0, 3: 1, 5: 2, 7: 3 });
  assert.equal(r.self, true);
  assert.deepEqual(plain(r.sids), []);
});

test('khách gửi tới một khách khác: chủ phòng chỉ chuyển, không tự nhận; không gửi ngược lại người gửi', () => {
  const map = { 0: 0, 3: 1, 5: 2, 7: 3 };
  assert.deepEqual(plain(R.hostRoute(2, 3, map)), { self: false, sids: [5] });
  assert.deepEqual(plain(R.hostRoute([1, 3], 3, map)), { self: false, sids: [7] });
  assert.deepEqual(plain(R.hostRoute([0, 3], 3, map)), { self: true, sids: [7] });
});

test('chủ phòng gửi tới ghế cụ thể → đúng mã khách', () => {
  const map = { 0: 0, 3: 1, 5: 2, 7: 3 };
  assert.deepEqual(plain(R.hostTargets([2], map, -1)), [5]);
  assert.deepEqual(plain(R.hostTargets([1, 3], map, -1)).sort(), [3, 7]);
  assert.deepEqual(plain(R.hostTargets([0], map, -1)), []);
});

test('room.send: chủ phòng send(m, 0) vẫn gửi cả phòng (tương thích game gọi send(m, 0) ở cả hai phía)', () => {
  assert.match(src, /đích chỉ là ghế 0[^\n]*\n\s*tt = tt && tt\.filter\(function \(v\) \{ return v !== 0; \}\);\n\s*if \(tt == null \|\| !tt\.length\) \{ toGuests\(msg\); return true; \}/);
  assert.match(src, /msg\.t = tt\.length === 1 \? tt\[0\] : tt/);
  assert.match(src, /var rt = hostRoute\(m\.t, p\.sid, S\.map\)/);
});
