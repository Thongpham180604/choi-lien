// [w40-ios] iPhone/iPad Safari: bấm nút liên tục trong game làm trang "phóng to rồi bật lại", giật qua lại.
// Gốc: WebKit tính touch-action hiệu lực theo chuỗi cha nhưng ĐẶT LẠI về auto ở mỗi vùng cuộn (overflow auto/scroll) → html/body
// manipulation không với tới nút trong thẻ .hub-card (overflow: auto), menu, danh sách… → chạm đúp vẫn phóng to.
// (Đo bằng /tmp/ad40/ios/tools/audit-all.cjs trên iPhone 13 giả lập: trước 278/279 game có nút phóng được, sau 0/279.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(path.join(ROOT, p), 'utf8');
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const GAMES = readdirSync(path.join(ROOT, 'games')).filter((s) => existsSync(path.join(ROOT, 'games', s, 'index.html')));

// quy tắc * { … touch-action: manipulation … } (độ ưu tiên 0: rule riêng none/pan-y của game vẫn thắng)
function universalManip(css) {
  return [...strip(css).matchAll(/(^|})\s*\*\s*\{([^}]*)\}/g)].some((m) => /touch-action\s*:\s*manipulation/.test(m[2]));
}

test('hub.css (mọi trang game) và app.css (cổng game) đặt touch-action: manipulation cho MỌI phần tử', () => {
  assert.ok(universalManip(rd('src/sdk/hub.css')), 'hub.css thiếu * { touch-action: manipulation }');
  assert.ok(universalManip(rd('src/css/app.css')), 'app.css thiếu * { touch-action: manipulation }');
  assert.match(strip(rd('src/sdk/hub.css')), /html\s*\{[^}]*touch-action:\s*manipulation/);
});

test('mọi trang game nạp hub.css + hub.js và có viewport width=device-width', () => {
  assert.ok(GAMES.length > 200);
  const bad = [];
  for (const s of GAMES) {
    const h = rd(`games/${s}/index.html`);
    if (!/<link[^>]+hub\.css/.test(h)) bad.push(s + ': hub.css');
    if (!/<script[^>]+hub\.js/.test(h)) bad.push(s + ': hub.js');
    const vp = h.match(/<meta name="viewport" content="([^"]*)"/);
    if (!vp || !/width=device-width/.test(vp[1]) || !/initial-scale=1(\b|,|$)/.test(vp[1])) bad.push(s + ': viewport');
  }
  assert.deepEqual(bad, []);
});

function* files(dir) {
  for (const e of readdirSync(dir)) {
    if (e.startsWith('.') || e === 'node_modules') continue;
    const p = path.join(dir, e);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(css|html|js)$/.test(e)) yield p;
  }
}
test('mọi bề mặt tương tác trong game là manipulation/none/pan-*: không nơi nào đặt lại touch-action: auto', () => {
  const bad = [];
  for (const d of ['games', 'src']) for (const f of files(path.join(ROOT, d))) {
    const s = readFileSync(f, 'utf8');
    if (/touch-action\s*:\s*auto\b/i.test(s) || /touchAction\s*=\s*(['"])(auto)?\1/.test(s) || /setProperty\(\s*['"]touch-action['"]\s*,\s*['"]auto/.test(s)) bad.push(path.relative(ROOT, f));
  }
  assert.deepEqual(bad, []);
});

test('khung game trên điện thoại cao theo svh (không đổi khi thanh công cụ Safari thu/hiện)', () => {
  const css = strip(rd('src/css/pages.css'));
  const stageRules = [...css.matchAll(/([^{}]*\.stage[^{}]*)\{([^}]*)\}/g)].filter((m) => !/\.fs\b|:fullscreen/.test(m[1]) && /height\s*:[^;]*dvh/.test(m[2]));
  assert.deepEqual(stageRules.map((m) => m[1].trim()), []);
});

test('lưới an toàn khi vẫn bị phóng to: trả về 100 % một lần sau khi Safari phóng xong (không ghi thẻ viewport mỗi khung hình)', () => {
  const play = rd('src/js/play.js');
  const m = play.match(/visualViewport\.addEventListener\('resize', function \(\) \{([\s\S]*?)\n  \}\);/);
  assert.ok(m, 'play.js: thiếu trình nghe resize của visualViewport');
  assert.doesNotMatch(m[1], /setAttribute/, 'không được ghi thẻ viewport ngay trong sự kiện resize');
  assert.match(m[1], /setTimeout\(unzoom/);
  // app.js: không kéo trang về chỗ cũ khi đang phóng (giành nhau với việc trả tỉ lệ)
  assert.match(rd('src/js/app.js'), /vv\.scale > 1\.01\) \{ keepY = scrollY; return; \}/);
  // hub.js: dự phòng chạm đúp – chặn lần chạm thứ hai nhưng phát lại click (không mất lần bấm), bỏ qua khi game đã tự chặn chạm
  const hub = rd('src/sdk/hub.js');
  assert.match(hub, /hub\.dtfix/);
  assert.match(hub, /e\.defaultPrevented \|\| tsPrevented/);
  assert.match(hub, /new root\.MouseEvent\('click', o\)/);
});
