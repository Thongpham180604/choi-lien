// [w24] Đổi phím trong Hub (src/sdk/hub.js – khối HubKeys thuần) + nối vào thẻ tạm dừng / cổng game
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const hub = readFileSync(new URL('../src/sdk/hub.js', import.meta.url), 'utf8');
const block = hub.slice(hub.indexOf('/* @keys-start */'), hub.indexOf('/* @keys-end */'));
const HK = new Function(block + '; return HubKeys;')();
const plain = (x) => JSON.parse(JSON.stringify(x));

test('info: key / keyCode / nhãn cho mã cũ đọc keyCode', () => {
  assert.deepEqual(plain(HK.info('Space')), { key: ' ', keyCode: 32, label: 'Space', location: 0 });
  assert.equal(HK.info('KeyJ').key, 'j'); assert.equal(HK.info('KeyJ').keyCode, 74);
  assert.equal(HK.info('Digit7').keyCode, 55);
  assert.equal(HK.info('ArrowLeft').keyCode, 37);
  assert.equal(HK.info('ShiftRight').location, 2);
  assert.equal(HK.info('Mouse2').mouse, 2);
  assert.equal(HK.info('Nonsense'), null);
  assert.equal(HK.label('Mouse2', false), 'Chuột phải'); assert.equal(HK.label('Mouse2', true), 'Right click');
});

test('nguồn hợp lệ: không đổi Esc (mở menu) và chuột trái (bấm giao diện)', () => {
  assert.equal(HK.okSource('Escape'), false);
  assert.equal(HK.okSource('Mouse0'), false);
  assert.equal(HK.okSource('Mouse2'), true);
  assert.equal(HK.okSource('KeyJ'), true);
  assert.equal(HK.okTarget('Escape'), true);
  assert.equal(HK.okTarget('Mouse0'), true);
});

test('clean: bỏ mục hỏng / trùng chính nó / không phải đối tượng', () => {
  assert.deepEqual(plain(HK.clean({ KeyJ: 'Space', Escape: 'KeyA', KeyK: 'KeyK', Mouse0: 'KeyX', KeyL: 'bad', Mouse2: 'KeyX' })), { KeyJ: 'Space', Mouse2: 'KeyX' });
  assert.deepEqual(plain(HK.clean(null)), {});
  assert.deepEqual(plain(HK.clean('x')), {});
});

test('parseControls: tách việc + phím từ câu điều khiển trong game.json', () => {
  const r = plain(HK.parseControls('← → hoặc A D chạy · Space / ↑ / W nhảy (giữ để nhảy cao) · X / J / Shift bắn hạt gió'));
  assert.deepEqual(r, [
    { label: 'Chạy', codes: ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'] },
    { label: 'Nhảy (giữ để nhảy cao)', codes: ['Space', 'ArrowUp', 'KeyW'] },
    { label: 'Bắn hạt gió', codes: ['KeyX', 'KeyJ', 'ShiftLeft'] }]);
  const duel = plain(HK.parseControls('P1: A D di chuyển, W nhảy, Space hành động · P2: ← → , ↑ , Enter'));
  assert.deepEqual(duel.map((x) => x.codes), [['KeyA', 'KeyD'], ['KeyW'], ['Space'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Enter']]);
  assert.equal(duel[1].label, 'Nhảy');
  // "2 người" không bị hiểu là phím 2; mũi tên / WASD bung ra đủ 4 phím; dải 1–4
  const xt = plain(HK.parseControls('1 người: mũi tên hoặc W A S D, Space / J bắn · 2 người: P1 W A S D + Space, P2 mũi tên + Enter'));
  assert.ok(!xt.some((x) => x.codes.includes('Digit2') || x.codes.includes('Digit1')));
  assert.deepEqual(xt[1], { label: 'Bắn', codes: ['Space', 'KeyJ'] });
  assert.deepEqual(plain(HK.parseControls('Space tung xúc xắc · 1–4 chọn ngựa'))[1].codes, ['Digit1', 'Digit2', 'Digit3', 'Digit4']);
  assert.deepEqual(plain(HK.parseControls('Nhảy: Space / W')), [{ label: 'Nhảy', codes: ['Space', 'KeyW'] }]);
  assert.deepEqual(plain(HK.parseControls('')), []);
});

test('mọi game.json có controls.keyboard đều đọc được, không ném lỗi', async () => {
  const { readdirSync, existsSync } = await import('node:fs');
  let n = 0;
  for (const g of readdirSync(new URL('../games/', import.meta.url))) {
    const f = new URL('../games/' + g + '/game.json', import.meta.url); if (!existsSync(f)) continue;
    const j = JSON.parse(readFileSync(f, 'utf8')); const c = j.controls || {};
    for (const k of ['keyboard', 'keyboard_en']) if (c[k]) { const r = HK.parseControls(c[k]); n++; r.forEach((x) => x.codes.forEach((code) => assert.ok(HK.info(code), g + ': ' + code))); }
  }
  assert.ok(n > 100);
});

test('xung đột: phím mới vốn là phím của việc khác / đã đổi trước đó', () => {
  const rows = HK.parseControls('Space nhảy · X / J bắn');
  assert.deepEqual(plain(HK.conflicts({}, 'KeyJ', rows)), [{ kind: 'game', label: 'Bắn' }]);
  assert.deepEqual(plain(HK.conflicts({ KeyK: 'Space' }, 'KeyK', rows)), [{ kind: 'remap', target: 'Space' }]);
  assert.deepEqual(plain(HK.conflicts({}, 'KeyQ', rows)), []);
});

test('hub.js: bắt phím ở pha capture, sự kiện tổng hợp có keyCode, Hub.ownKeys, mục trong thẻ tạm dừng', () => {
  assert.match(hub, /root\.addEventListener\(ev, onKeyCap, true\)/);
  assert.match(hub, /e\.stopImmediatePropagation\(\);\s*\n\s*if \(e\.cancelable\) e\.preventDefault\(\);/);
  assert.match(hub, /\['keyCode', 'which'\]\.forEach/);
  assert.match(hub, /ownKeys: false/);
  assert.match(hub, /keysAvail\(\) \? '<button class="hub-sw hub-kopen" data-a="keys">/);
  assert.match(hub, /Core\.set\('keys:' \+ slug, keyMap\)/);
});

test('hub.js: không còn chặn touchend của lần chạm nhanh thứ hai (làm mất click) khi trình duyệt hiểu touch-action', () => {
  // [w40-ios] chỉ chặn khi chưa có touch-action (dtFix = !taOK) hoặc máy vẫn bị phóng to – và khi chặn thì tự phát lại click (không mất lần bấm)
  assert.match(hub, /var dtFix = !taOK/);
  assert.match(hub, /if \(!dtFix\) \{/);
  assert.match(hub, /e\.preventDefault\(\);[^\n]*\n[\s\S]{0,400}new root\.MouseEvent\('click', o\)/);
  assert.match(readFileSync(new URL('../src/sdk/hub.css', import.meta.url), 'utf8'), /html \{[^}]*touch-action: manipulation/);
});

test('cổng game: phím chuyển tiếp vào game có keyCode và đi qua document (không chỉ window)', () => {
  const app = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /var fd = w\.document, tg = fd\.activeElement \|\| fd\.body \|\| w;/);
  assert.match(app, /focusFrame\(true\)/);
  assert.match(app, /Comma\|Period\|Slash/);
});
