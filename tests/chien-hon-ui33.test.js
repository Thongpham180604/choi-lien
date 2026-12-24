// Chiến Hồn đợt 33 (giao diện kiểu bộ 3D): phông không 404 sau khi build băm tên, skin được nạp, HUD DOM đủ API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const G = path.join(ROOT, 'games/chien-hon');
const SITE_FONTS = readdirSync(path.join(ROOT, 'src/fonts')).filter((f) => f.endsWith('.woff2'));

// map a url() in a game CSS file to the source tree: /fonts/* of the site lives in src/fonts
function resolveUrl(cssFile, u) {
  const abs = path.resolve(path.dirname(cssFile), u), rel = path.relative(ROOT, abs).split(path.sep).join('/');
  return rel.startsWith('fonts/') ? path.join(ROOT, 'src', rel) : abs;
}
for (const css of ['k3d/style.css', 'k3d/ui/skin.css']) {
  test(`${css}: mọi url(...) phông trỏ tới file có thật`, () => {
    const f = path.join(G, css), s = readFileSync(f, 'utf8'), urls = [...s.matchAll(/url\(([^)'"]+\.woff2)\)/g)].map((m) => m[1]);
    assert.ok(urls.length > 0);
    for (const u of urls) assert.ok(existsSync(resolveUrl(f, u)), `${css}: ${u} không tồn tại`);
  });
  test(`${css}: không có file phông trùng tên phông của cổng trong thư mục game (build sẽ đổi tên → 404)`, () => {
    const s = readFileSync(path.join(G, css), 'utf8');
    for (const m of s.matchAll(/url\(([^)'"]+\.woff2)\)/g)) {
      const base = path.basename(m[1]);
      if (SITE_FONTS.includes(base)) assert.match(m[1], /^\.\.\/\.\.\/\.\.\/fonts\//, `${css}: ${m[1]} phải trỏ về /fonts của cổng`);
    }
  });
}
test('k3d/fonts không còn bản sao phông Be Vietnam Pro của cổng', () => {
  for (const f of readdirSync(path.join(G, 'k3d/fonts'))) assert.ok(!SITE_FONTS.includes(f), f);
});
test('index.html nạp skin.css sau phone.css', () => {
  const h = readFileSync(path.join(G, 'index.html'), 'utf8');
  assert.ok(h.indexOf('k3d/ui/skin.css') > h.indexOf('phone.css') && h.indexOf('phone.css') > 0);
});
test('Cài đặt có Đồ họa 3D / 2D cổ điển, bậc chất lượng 3D và luật 3D', () => {
  const s = readFileSync(path.join(G, 'ui.js'), 'utf8');
  for (const k of ["handlers.r3d", "handlers.q3", "'thap'", "'sieu'", "2D cổ điển", "st3", "side3", "par3", "face3"]) assert.ok(s.includes(k), k);
});
test('hud.js xuất HUD với mount/begin/frame/event/end', async () => {
  const s = readFileSync(path.join(G, 'k3d/ui/hud.js'), 'utf8');
  for (const k of ['mount(parent)', 'begin(G)', 'frame(G, dt, o)', 'event(e, G)', 'end()', 'export const HUD']) assert.ok(s.includes(k), k);
});
