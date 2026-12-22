#!/usr/bin/env node
// Sinh ảnh cho bản cài ứng dụng (PWA) – KHÔNG chạy khi dựng, ảnh đã nằm sẵn trong src/icons/ (commit cùng mã).
// Chỉ chạy lại khi đổi logo/màu: cần Chrome + puppeteer-core (ngoài dự án) và Python Pillow để nén PNG 256 màu.
//   node scripts/build.mjs && node scripts/serve.mjs 8176 &   (máy chủ để chụp ảnh màn hình thật)
//   NODE_PATH=<thư mục có puppeteer-core> node scripts/pwa-assets.mjs [cổng]
// Sinh ra: icons/splash/*.png (màn hình chờ iPhone/iPad, 2 chủ đề), icons/sc-*.png (biểu tượng lối tắt 96x96),
//          icons/shots/*.webp (ảnh chụp thật cho hộp thoại cài đặt trên Android/Chrome).
import { createRequire } from 'node:module';
import { promises as fs } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICONS = path.join(ROOT, 'src', 'icons');
const PORT = +process.argv[2] || 8176, BASE = `http://localhost:${PORT}/`;
const fontsDir = (await fs.readdir(path.join(ROOT, 'dist', 'fonts'))).filter((f) => f.endsWith('.woff2'));
const font = (n) => BASE + 'fonts/' + fontsDir.find((f) => f.startsWith(n + '.'));
const FONT_CSS = ['vietnamese', 'latin'].map((s) => [400, 800].map((w) => `@font-face{font-family:B;font-weight:${w};src:url(${font(`bvp-${s}-${w}`)})${s === 'vietnamese' ? ';unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+1EA0-1EF9' : ''}}`).join('')).join('');
// [w20] logo đôi: chủ đề tối = Thiên hà, chủ đề sáng = Hoàng hôn
const logoUri = async (n) => 'data:image/webp;base64,' + (await fs.readFile(path.join(ICONS, `logo-${n}-240.webp`))).toString('base64');
const LOGOS = { dark: await logoUri('gal'), light: await logoUri('sun') };
const TH = {
  dark: { bg: '#08080d', bg2: '#141024', ink: '#f4f4fb', mut: '#9a9ab4', pri: '#8f7dff', glow: 'rgba(143,125,255,.30)', glow2: 'rgba(242,178,50,.12)' },
  light: { bg: '#f3f3f7', bg2: '#e9e5fb', ink: '#111122', mut: '#52526a', pri: '#5a44e0', glow: 'rgba(90,68,224,.16)', glow2: 'rgba(242,178,50,.14)' }
};
// nền một màu trùng background_color của manifest: chuyển từ màn hình chờ sang ứng dụng không bị chớp
// [css rộng, css cao, mật độ điểm ảnh] – dọc; iPad có thêm ngang
const PHONES = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3]];
const PADS = [[744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2]];
function splashHtml(t, w, h, LOGO) {
  const s = Math.min(w, h), logo = Math.round(Math.min(132, s * 0.34));
  return `<!doctype html><style>${FONT_CSS}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
  body{font-family:B,system-ui;background:${t.bg};display:grid;place-items:center;color:${t.ink}}
  .c{display:grid;justify-items:center;gap:${Math.round(logo * 0.16)}px;transform:translateY(-2%)}
  img{width:${logo}px;height:${logo}px;filter:drop-shadow(0 ${Math.round(logo * 0.08)}px ${Math.round(logo * 0.22)}px ${t.glow})}
  b{font-weight:800;font-size:${Math.round(logo * 0.3)}px;letter-spacing:-.03em}b i{font-style:normal;color:${t.pri}}
  small{font-size:${Math.round(logo * 0.105)}px;color:${t.mut};letter-spacing:.18em;text-transform:uppercase;font-weight:800}
  .f{position:fixed;bottom:${Math.round(h * 0.06)}px;left:0;right:0;display:flex;justify-content:center;gap:6px}.f u{width:6px;height:6px;border-radius:9px;background:${t.pri};opacity:.35}.f u:first-child{opacity:1;width:18px}
  </style><div class="c"><img src="${LOGO}"><b>Game<i>Game</i></b><small>Mở là chơi</small></div><div class="f"><u></u><u></u><u></u></div>`;
}
const ICON_GLYPH = {
  explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.5a2.5 2.5 0 0 0 2.6 3.6M16 6h2.5a2.5 2.5 0 0 1-2.6 3.6M12 13v4M8.5 20.5h7M9.5 17h5v3.5h-5z"/>',
  duo: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M15.5 5a3.5 3.5 0 0 1 0 7M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>'
};
function iconHtml(glyph, a, b) {
  return `<!doctype html><style>html,body{margin:0;width:96px;height:96px;background:transparent}div{width:96px;height:96px;border-radius:24px;background:radial-gradient(80% 80% at 30% 20%,${a},${b});display:grid;place-items:center;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18)}
  svg{width:52px;height:52px;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 2px 4px rgba(0,0,0,.3))}</style><div><svg viewBox="0 0 24 24">${glyph}</svg></div>`;
}
const quant = (files) => execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert('RGBA')\n  im.quantize(colors=256,method=Image.FASTOCTREE,dither=Image.FLOYDSTEINBERG).save(f,optimize=True)`, ...files]);
const toWebp = (src, dst) => execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').save(sys.argv[2],'WEBP',quality=80,method=6)`, src, dst]);

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const made = [];
for (const [theme, t] of Object.entries(TH)) {
  for (const [w, h, d] of [...PHONES, ...PADS, ...PADS.map(([x, y, z]) => [y, x, z])]) {
    await p.setViewport({ width: w, height: h, deviceScaleFactor: d });
    await p.setContent(splashHtml(t, w, h, LOGOS[theme]), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    const f = path.join(ICONS, 'splash', `${theme}-${w * d}x${h * d}.png`);
    await p.screenshot({ path: f }); made.push(f);
  }
}
quant(made);
const sc = [['explore', '#8f7dff', '#4b37c9'], ['trophy', '#ffc95c', '#d0801b'], ['duo', '#3fd3a4', '#13866a']];
const icons = [];
await p.setViewport({ width: 96, height: 96, deviceScaleFactor: 1 });
for (const [n, a, c] of sc) { await p.setContent(iconHtml(ICON_GLYPH[n], a, c)); const f = path.join(ICONS, `sc-${n}.png`); await p.screenshot({ path: f, omitBackground: true }); icons.push(f); }
// biểu tượng lối tắt Siêu phẩm: cắt từ ảnh bìa thật của game
const kaFile = path.join(ROOT, 'games', 'chien-hon', 'keyart-sm.webp');
const ka = 'data:image/webp;base64,' + (await fs.readFile(kaFile)).toString('base64');
await p.setContent(`<!doctype html><style>html,body{margin:0;width:96px;height:96px}div{width:96px;height:96px;border-radius:24px;background:url(${ka}) 50% 62%/auto 150%;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18)}</style><div></div>`, { waitUntil: 'load' });
const ch = path.join(ICONS, 'sc-chien-hon.png'); await p.screenshot({ path: ch, omitBackground: true }); icons.push(ch);
quant(icons);
// ảnh chụp màn hình thật: hẹp (điện thoại) và rộng (máy tính), chủ đề tối
await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
for (const [name, w, h, d, hash] of [['home-narrow', 390, 844, 2, '#/'], ['explore-narrow', 390, 844, 2, '#/kham-pha'], ['home-wide', 1280, 720, 1.5, '#/'], ['explore-wide', 1280, 720, 1.5, '#/kham-pha']]) {
  await p.setViewport({ width: w, height: h, deviceScaleFactor: d, isMobile: w < 800, hasTouch: w < 800 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('cl:instNo', String(Date.now() + 864e6)); localStorage.setItem('cl:onb', '1'); } catch (e) { /* */ } });
  await p.goto(BASE + hash, { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 1500));
  const tmp = path.join(ICONS, 'shots', name + '.png'); await p.screenshot({ path: tmp }); toWebp(tmp, tmp.replace(/\.png$/, '.webp')); await fs.rm(tmp);
}
await b.close();
console.log(`✓ ${made.length} màn hình chờ, ${icons.length} biểu tượng lối tắt, 4 ảnh chụp`);
