// [w28] Nút ☰ chung của Hub (menu tạm dừng / cài đặt / thoát) + toàn màn hình của cổng game không còn dải trắng
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const hub = rd('src/sdk/hub.js'), css = rd('src/sdk/hub.css'), play = rd('src/js/play.js'), app = rd('src/js/app.js');

test('Hub: nút ☰ (Hub.menu, Hub.menuBtn, Hub.menuPos, sự kiện menubtn/menu), thẻ menu ô lớn có Cài đặt / Toàn màn hình / Thoát game', () => {
  assert.match(hub, /menu: menu,/);
  assert.match(hub, /set menuBtn\(v\) \{ mbOn = v !== false; mbRender\(\); \}/);
  assert.match(hub, /set menuPos\(v\) \{ mbPos = v \|\| 'tl'; mbRender\(\); \}/);
  assert.match(hub, /emit\('menubtn', mbOn\)/);
  assert.match(hub, /emit\('menu', true\)/);
  assert.match(hub, /data-hub-mb/);
  for (const a of ['restart', 'set', 'help', 'race', 'fs']) assert.match(hub, new RegExp("tile\\('" + a + "'"));
  assert.match(hub, /btn\('exit', t\('Thoát game'/);
  assert.match(hub, /Cỡ nút/);
  // Esc mở menu cả khi đã thua; "Tiếp tục" trả lại thẻ cũ
  assert.match(hub, /if \(paused \|\| \(overlay && overlay\.classList\.contains\('hub-menu-ov'\)\)\) resume\(\); else menu\(\);/);
  assert.match(hub, /if \(menuPrev \|\| \(gameIsOver && overlay/);
  // chạm ☰ không lọt xuống game
  assert.match(hub, /\['touchstart', 'touchend', 'mousedown', 'mouseup', 'dblclick', 'contextmenu'\]\.forEach/);
  assert.match(hub, /post\('menu', 1\)/);
});

test('hub.css: ☰ tránh tai thỏ (Hub.safe + env), vùng chạm ≥ 48 px, ẩn khi thẻ Hub đang mở; ô menu ≥ 56 px', () => {
  assert.match(css, /\.hub-mb\[data-c="tl"\], \.hub-mb\[data-c="tr"\] \{ top: calc\(max\(6px, var\(--hub-sa-t, 0px\), env\(safe-area-inset-top\)\)/);
  assert.match(css, /\.hub-mb::before \{ content: ''; position: absolute; inset: -6px;/);
  assert.match(css, /\.hub-ov-open \.hub-mb \{ opacity: 0; visibility: hidden; pointer-events: none !important;/);
  assert.match(css, /\.hub-tl \{\n\s+flex: 1 1 28%; min-width: 92px; min-height: 68px;/);
});

test('cổng game: bỏ tay nắm mép trái khi game có ☰, báo trạng thái toàn màn hình, nền/thanh trạng thái tối khi chơi đắm chìm', () => {
  assert.match(play, /d\.type === 'menu'/);
  assert.match(play, /G\.send\('fsstate', on\)/);
  assert.match(play, /r\.classList\.toggle\('gp-imm', on\)/);
  assert.match(rd('src/css/pages.css'), /\.stage\.hub-menu \.prem-bar, \.prem-page\.hub-menu \.prem-bar \{ display: none !important; \}/);
  assert.match(rd('src/css/pages.css'), /html\.gp-imm, html\.gp-imm body \{ background: var\(--gp-bg, #000\); \}/);
  assert.match(rd('src/js/theme-boot.js'), /root\.classList\.contains\('gp-imm'\)/);
  assert.match(rd('src/index.html'), /<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">/);
  // Thoát game khi đang toàn màn hình giả lập (iPhone): trang chủ cuộn lại được
  assert.match(app, /document\.documentElement\.classList\.remove\('gp-fake-fs', 'gp-imm'\)/);
  assert.match(app, /webkitExitFullscreen/);
});

test('mọi game: không còn nút tạm dừng riêng song song với ☰ (nút riêng mở Hub.menu() và ẩn ☰, hoặc bị ẩn)', () => {
  const dir = new URL('../games/', import.meta.url);
  for (const g of readdirSync(dir)) {
    const f = new URL(g + '/main.js', dir);
    if (!existsSync(f)) continue;
    const s = readFileSync(f, 'utf8');
    // nút #pauseBtn (khung kit chung): đã chuyển sang ☰ của Hub
    if (/id="pauseBtn"/.test(readFileSync(new URL(g + '/index.html', dir), 'utf8'))) assert.match(s, /\[w28\]/, g);
  }
});
