#!/usr/bin/env node
// [w26-perf] Ảnh nhỏ cho hàng nút dưới băng rôn Siêu phẩm (104x58, ảnh 2x = 208x116): bản thu nhỏ của keyart_sm, ~3–5 KB thay vì
// tải cả ảnh 640 px (15–32 KB mỗi ảnh). KHÔNG chạy khi dựng – ảnh nằm sẵn trong src/icons/th/ (commit cùng mã).
// Chạy lại khi đổi/ thêm ảnh băng rôn (build.mjs tự nhận ra ảnh cũ qua mã băm trong index.json và tạm dùng keyart_sm):
//   NODE_PATH=<thư mục có puppeteer-core> node scripts/thumbs.mjs
import { createRequire } from 'node:module';
import { promises as fs } from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src', 'icons', 'th');
const W = 208, H = 116;
await fs.mkdir(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const index = {};
for (const slug of (await fs.readdir(path.join(ROOT, 'games'))).sort()) {
  let meta; try { meta = JSON.parse(await fs.readFile(path.join(ROOT, 'games', slug, 'game.json'), 'utf8')); } catch { continue; }
  if (meta.hidden || !meta.keyart_sm) continue;
  const src = await fs.readFile(path.join(ROOT, 'games', slug, meta.keyart_sm));
  const url = await page.evaluate(async (b64, W, H) => {
    const im = new Image(); im.src = 'data:image/webp;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
    x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    return c.toDataURL('image/webp', 0.82);
  }, src.toString('base64'), W, H);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  await fs.writeFile(path.join(OUT, slug + '.webp'), buf);
  index[slug] = crypto.createHash('sha256').update(src).digest('hex').slice(0, 12);
  console.log(slug, buf.length, 'B');
}
await fs.writeFile(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1) + '\n');
await browser.close();
