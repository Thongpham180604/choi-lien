import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canon, diff, patch, live, mix, encIn, decIn, sameIn, keyFor, clock, qn } from '../games/quan-vot/duelnet.js';

// [w25] 34 game đối kháng dùng khung duel.js: online mỗi người một máy (duelnet.js – bản sao giống hệt nhau ở mọi game)
const GAMES = ['ai-nhanh', 'ban-bong-to', 'bom-nong', 'bong-chuyen', 'bong-da-dau', 'cau-long', 'chien-xa', 'cuop-co', 'da-luan-luu', 'dap-chuot-doi', 'dau-kiem', 'dau-quay', 'dua-xe-mini', 'ech-dop-ruoi', 'goi-cau-khi', 'keo-co', 'khuc-con-cau', 'ne-bong', 'nem-tuyet', 'oan-tu-ti', 'phi-thuyen-doi', 'quan-vot', 'ran-anh-sang', 'ran-doi', 'san-sao', 'sumo-bong', 'sung-nuoc', 'tha-dieu', 'thuyen-rong', 'tim-hinh', 'toan-nhanh', 'truot-tuyet', 'vat-tay', 'xe-dung'];
const rd = (g, f) => readFileSync(new URL('../games/' + g + '/' + f, import.meta.url), 'utf8');
// mô phỏng đường truyền: tin đi qua JSON
const wire = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

test('duelnet.js giống hệt nhau ở cả 34 game; duel.js gắn đủ móc; game.json bật online', () => {
  const ref = rd('quan-vot', 'duelnet.js');
  for (const g of GAMES) {
    assert.equal(rd(g, 'duelnet.js'), ref, g + '/duelnet.js');
    const d = rd(g, 'duel.js');
    for (const k of ["from './duelnet.js'", 'const NET = netDuel(cfg)', 'NET.modes(MODES)', 'NET.bind({', 'NET.tick(dt)', 'b = NET.rctl()', 'NET.pick(m)', 'NET.again()', 'NET.hud(C.ctx)', 'NET.finish(i)', 'NET.name(i)', 'NET.pt(i, why)', 'NET.pt(-1, why)', 'NET.hold()', "const cpu = () => mode !== 'duo' || NET.on;", "cpu: () => mode !== 'duo', name,"]) assert.ok(d.includes(k), g + ': ' + k);
    assert.ok(!/if \(state === 'ready'\)/.test(d), g + ': ready card must be hidden online');
    assert.equal(JSON.parse(rd(g, 'game.json')).online, true, g + ' game.json online');
    // game có phím riêng (cfg.key) phải khai báo bảng đổi phím P1 → P2 cho khách
    if (/^\s+key\(c, g, api\)/m.test(rd(g, 'main.js'))) assert.ok(/net: \{ keys:/.test(rd(g, 'main.js')), g + ': net.keys');
  }
});

test('canon: làm tròn số, mảng kiểu, Infinity/NaN, bỏ hàm/đối tượng lớp/khoá $', () => {
  class X { constructor() { this.a = 1; } }
  const c = canon({ a: 1.23456, b: 123.456, n: Infinity, m: -Infinity, z: NaN, f() {}, x: new X(), $p: 1, u: undefined, s: 'x', t: true, nil: null, arr: [1, undefined, () => 1], g: new Uint8Array([1, 2, 3]), h: new Float32Array([0.123456]) });
  assert.deepEqual(c, { a: 1.235, b: 123.46, n: { $n: 'I' }, m: { $n: '-I' }, z: { $n: 'N' }, s: 'x', t: true, nil: null, arr: [1, null, null], g: { $t: 'Uint8Array', a: [1, 2, 3] }, h: { $t: 'Float32Array', a: [0.123] } });
  const l = live(c); assert.equal(l.n, Infinity); assert.equal(l.m, -Infinity); assert.ok(Number.isNaN(l.z)); assert.ok(l.g instanceof Uint8Array); assert.deepEqual([...l.g], [1, 2, 3]);
  assert.equal(qn(-0.0004), -0); assert.equal(qn(12.345), 12.35);
  // vòng lặp tham chiếu không treo
  const cyc = { a: 1 }; cyc.self = cyc; assert.doesNotThrow(() => JSON.stringify(canon(cyc)));
});

function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function mutate(o, r, depth = 0) { // đổi ngẫu nhiên một cây trạng thái kiểu game
  for (const k of Object.keys(o)) {
    const v = o[k], p = r();
    if (typeof v === 'number') { if (p < 0.5) o[k] = Number.isInteger(v) && p < 0.2 ? v + 1 : v + (r() - 0.5) * 40; }
    else if (Array.isArray(v)) { if (p < 0.15) v.push(depth < 2 && r() < 0.5 ? { x: r() * 300, y: r() * 600, id: (r() * 1e4) | 0 } : r() * 10); else if (p < 0.3 && v.length) v.splice((r() * v.length) | 0, 1); else if (p < 0.38) o[k] = v.slice(1); else v.forEach((e, i) => { if (e && typeof e === 'object') mutate(e, r, depth + 1); else if (typeof e === 'number' && r() < 0.4) v[i] = e + 1; }); }
    else if (v && typeof v === 'object' && !ArrayBuffer.isView(v)) { if (p < 0.05) delete o[k]; else mutate(v, r, depth + 1); }
    else if (ArrayBuffer.isView(v)) { if (p < 0.6) v[(r() * v.length) | 0] = (r() * 3) | 0; }
    else if (typeof v === 'string' && p < 0.2) o[k] = v + 'x';
    else if (typeof v === 'boolean' && p < 0.2) o[k] = !v;
  }
  if (r() < 0.1) o['k' + ((r() * 5) | 0)] = r() < 0.5 ? { x: 1, y: 2 } : r();
  if (r() < 0.05) o.ph = ['a', 'b', 'c'][(r() * 3) | 0];
}
test('diff/patch: chuỗi 3.000 ảnh chụp qua JSON khớp từng bit với cây gốc', () => {
  const r = rnd(7);
  const g = { p: [{ x: 10, y: 20, sw: 0, hp: 3 }, { x: 300, y: 500, sw: 0.2, hp: 3 }], b: { x: 1, y: 2, vx: 3, vy: 4, tr: [[1, 2], [3, 4]] }, shots: [], grid: new Uint8Array(200), t: 0, ph: 'play', on: true, sc: [0, 0] };
  let base = null, guest = null, bytes = 0, maxB = 0;
  for (let i = 0; i < 3000; i++) {
    mutate(g, r); g.t += 1 / 30;
    const c = canon(g); let msg;
    if (!base || i % 60 === 0) msg = { k: 1, g: c }; else msg = { d: diff(base, c) };
    base = c; const w = wire(msg), s = JSON.stringify(msg).length; bytes += s; maxB = Math.max(maxB, s);
    guest = w.k ? w.g : patch(guest, w.d);
    assert.deepEqual(guest, c, 'step ' + i);
  }
  assert.ok(maxB < 16000, 'max ' + maxB);
});
test('patch không sửa cây cũ (cần giữ 2 ảnh để nội suy)', () => {
  const a = canon({ p: [{ x: 1 }, { x: 2 }], q: { z: 1 } }), frozen = JSON.stringify(a);
  const b = canon({ p: [{ x: 5 }], q: { z: 2, w: 3 } }), n = patch(a, wire(diff(a, b)));
  assert.deepEqual(n, b); assert.equal(JSON.stringify(a), frozen);
  assert.equal(diff(a, a), undefined); assert.equal(diff(canon({ x: 1.0001 }), canon({ x: 1.0002 })), undefined);
});

test('mix: nội suy số thực, giữ nguyên số nguyên, góc đi đường ngắn, mảng vật ghép theo vị trí', () => {
  assert.equal(mix(0, 10.5, 0.5, 'x'), 5.25);
  assert.equal(mix(2, 3, 0.4, 'hp'), 2); assert.equal(mix(2, 3, 0.6, 'hp'), 3); assert.equal(mix(4, 7, 0.4, 'sc'), 4); assert.equal(mix(100, 110, 0.5, 'x'), 105);
  assert.ok(Math.abs(mix(3.1, -3.1, 0.5, 'ang')) > 3.1); // qua ±π, không quay ngược qua 0
  assert.equal(mix('a', 'b', 0.3), 'a'); assert.equal(mix('a', 'b', 0.7), 'b');
  // đạn thứ nhất biến mất: đạn còn lại vẫn nội suy với chính nó
  const a = [{ x: 0, y: 0, id: 1 }, { x: 100, y: 100.5, id: 2 }], b = [{ x: 110, y: 110.5, id: 2 }];
  assert.deepEqual(mix(a, b, 0.5, 's'), [{ x: 105, y: 105.5, id: 2 }]);
  // đạn mới sinh: lấy nguyên
  assert.deepEqual(mix([{ x: 1.5, y: 1.5 }], [{ x: 2.5, y: 2.5 }, { x: 300.5, y: 300.5 }], 0.5, 's'), [{ x: 2, y: 2 }, { x: 300.5, y: 300.5 }]);
  const v = mix(canon({ n: Infinity, g: new Uint8Array([1]) }), canon({ n: Infinity, g: new Uint8Array([2]) }), 0.7, '');
  assert.equal(v.n, Infinity); assert.ok(v.g instanceof Uint8Array); assert.equal(v.g[0], 2);
  // cây mới không dùng chung đối tượng với ảnh chụp (game được phép sửa khi vẽ)
  const s = canon({ p: { tr: [[1, 2]] } }), m = mix(s, s, 0.5, ''); m.p.tr.push([3, 4]); assert.equal(s.p.tr.length, 1);
});

test('điều khiển khách: mã hoá gọn, giới hạn giá trị, so thay đổi', () => {
  const c = { x: 0.7071, y: -0.7071, hold: true, pos: { x: 123.456, y: 456.789 } }, m = encIn(c);
  assert.deepEqual(m, [0.71, -0.71, 1, 123.5, 456.8]); assert.ok(JSON.stringify({ t: 'i', q: 99, c: m }).length < 50);
  assert.deepEqual(decIn(m), { x: 0.71, y: -0.71, hold: true, pos: { x: 123.5, y: 456.8 } });
  assert.deepEqual(decIn([5, -9, 0]), { x: 1, y: -1, hold: false });
  assert.deepEqual(decIn(['a', null]), { x: 0, y: 0, hold: false });
  assert.ok(sameIn([0.5, 0, 0], [0.51, 0, 0])); assert.ok(!sameIn([0.5, 0, 0], [0.6, 0, 0])); assert.ok(!sameIn([0, 0, 0], [0, 0, 1])); assert.ok(!sameIn([0, 0, 0], [0, 0, 0, 1, 1]));
});

test('phím riêng của game: bên 1 bấm phím P1 → phím P2; bên 0 không dùng được phím P2', () => {
  const map = { KeyA: 'KeyJ', KeyS: 'KeyK' };
  assert.equal(keyFor('KeyA', 1, map), 'KeyJ'); assert.equal(keyFor('KeyJ', 1, map), 'KeyJ'); assert.equal(keyFor('KeyZ', 1, map), null);
  assert.equal(keyFor('KeyA', 0, map), 'KeyA'); assert.equal(keyFor('KeyJ', 0, map), null); assert.equal(keyFor('Space', 0, map), 'Space');
  assert.equal(keyFor('KeyQ', 1, null), 'KeyQ');
});

test('đồng hồ vẽ của khách: bám đường nhanh nhất, độ trễ vẽ theo độ giật, đồng bộ lại khi chủ phòng đứng lâu', () => {
  const k = clock(), r = rnd(3); let t = 1000;
  for (let i = 0; i < 300; i++) { t += 33.3; k.feed(t + 60 + r() * 15, t - 1000); }
  assert.ok(k.off >= 1060 && k.off < 1070, 'off ' + k.off); assert.ok(k.D >= 30 && k.D < 80, 'D ' + k.D);
  const rt = k.at(t + 70); assert.ok(rt < t - 1000 && rt > t - 1000 - 120, 'render time ' + (t - 1000 - rt));
  for (let i = 0; i < 300; i++) { t += 33.3; k.feed(t + 60 + r() * 120, t - 1000); }
  assert.ok(k.D > 70 && k.D <= 220, 'jittery D ' + k.D);
  k.feed(t + 5000, t - 1000); assert.ok(k.off > 5000, 'resync after stall');
});

test('ảnh chụp đầy đủ của game lớn nhất (lưới vệt sáng 36×60) vẫn < 16 KB', () => {
  const g = { grid: new Uint8Array(36 * 60).map((_, i) => i % 3), b: [{ x: 1.5, y: 2.5, d: 1, tr: [[1, 2], [3, 4]] }, { x: 3, y: 4, d: 2, tr: [] }], acc: 0.01, sp: 0.1, t: 12.5 };
  const s = JSON.stringify({ t: 's', n: 1, tm: 1, e: ['play', 0, 0, 0, 0, 0, -1, ''], k: 1, g: canon(g) });
  assert.ok(s.length < 16000, 'size ' + s.length);
  g.grid[4] = 0; const d = JSON.stringify(diff(canon({ ...g, grid: new Uint8Array(36 * 60).map((_, i) => i % 3) }), canon(g)));
  assert.ok(d.length < 60, 'delta ' + d);
});
