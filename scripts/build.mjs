#!/usr/bin/env node
// Dựng gói dist/ từ src/ và games/: gắn mã băm vào tên file, sinh games.json và service worker.
// Không cần cài thư viện nào: chỉ cần Node 18+.  Chạy: node scripts/build.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const GAMES = path.join(ROOT, 'games');
const DIST = path.join(ROOT, 'dist');
const HOME_BUDGET = 300 * 1024;
const GAME_BUDGET = 1024 * 1024;
const TEXT = /\.(html|css|js|json|webmanifest|svg|txt)$/;

async function walk(dir, base = dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory()) out.push(...await walk(p, base));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}
const sha = (buf, n = 10) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, n);
const fail = (msg) => { console.error('✗ ' + msg); process.exit(1); };

const REQUIRED = ['name', 'desc', 'cat', 'duration', 'help', 'achievements'];
const CATS = ['puzzle', 'action', 'board', 'memory', 'quiz', 'relax', 'duo'];

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.cp(SRC, DIST, { recursive: true });
  await fs.cp(GAMES, path.join(DIST, 'games'), { recursive: true });

  // 1) Đọc game.json của từng game
  const games = [];
  for (const slug of (await fs.readdir(GAMES)).sort()) {
    const dir = path.join(GAMES, slug);
    if (!(await fs.stat(dir)).isDirectory()) continue;
    if (!/^[a-z0-9-]+$/.test(slug)) fail(`Tên thư mục game "${slug}" chỉ được dùng a-z, 0-9 và dấu gạch ngang.`);
    let meta;
    try { meta = JSON.parse(await fs.readFile(path.join(dir, 'game.json'), 'utf8')); }
    catch (e) { fail(`games/${slug}/game.json lỗi: ${e.message}`); }
    if (meta.hidden) continue;
    for (const k of REQUIRED) if (meta[k] == null) fail(`games/${slug}/game.json thiếu trường "${k}"`);
    if (!CATS.includes(meta.cat)) fail(`games/${slug}: thể loại "${meta.cat}" không hợp lệ (${CATS.join(', ')})`);
    // "orientation": "landscape" = game tự xoay khi điện thoại dựng đứng; cổng game nhường trọn màn hình, không hiện gợi ý xoay
    if (meta.orientation != null && !['landscape', 'portrait', 'any'].includes(meta.orientation)) fail(`games/${slug}: "orientation" phải là landscape, portrait hoặc any`);
    for (const f of ['index.html', 'cover.svg']) {
      try { await fs.access(path.join(dir, f)); } catch { fail(`games/${slug} thiếu file ${f}`); }
    }
    // Ảnh bìa lớn (keyart 1280x720 + bản nhỏ 640x360) cho băng rôn Siêu phẩm: có khai báo thì phải có file .webp thật
    for (const k of ['keyart', 'keyart_sm']) {
      if (meta[k] == null) continue;
      if (!/^[a-z0-9-]+\.webp$/.test(meta[k])) fail(`games/${slug}: "${k}" phải là tên file .webp trong thư mục game`);
      try { await fs.access(path.join(dir, meta[k])); } catch { fail(`games/${slug}: thiếu file ${meta[k]} (khai báo ở "${k}")`); }
    }
    const files = (await walk(dir)).filter((f) => !f.endsWith('.test.js'));
    let size = 0;
    for (const f of files) size += (await fs.stat(path.join(dir, f))).size;
    const budget = meta.premium ? 3 * GAME_BUDGET : GAME_BUDGET; // Siêu phẩm được 3 MB
    if (size > budget) fail(`games/${slug} nặng ${(size / 1024).toFixed(0)} KB, vượt giới hạn ${budget / GAME_BUDGET} MB`);
    // thêm thẻ mô tả cho trang game nếu chưa có
    const ih = path.join(DIST, 'games', slug, 'index.html');
    let html = await fs.readFile(ih, 'utf8');
    if (!/name="description"/.test(html)) {
      const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      html = html.replace('</title>', `</title>\n<meta name="description" content="${esc(meta.desc)}">\n<link rel="icon" href="../../icons/favicon-48.png" type="image/png">`);
      await fs.writeFile(ih, html);
    }
    games.push({ slug, ...meta, files, size });
  }
  games.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  // 1b) Thu gọn CSS/JS của cổng game (bỏ chú thích, khoảng trắng đầu dòng) – an toàn vì mã viết kiểu ES5, không có chuỗi nhiều dòng
  for (const rel of (await walk(DIST)).filter((f) => /^(css|js)\/.*\.(css|js)$/.test(f) || f === 'sdk/hub.css')) {
    const p = path.join(DIST, rel); let s = await fs.readFile(p, 'utf8');
    if (rel.endsWith('.css')) s = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').replace(/\n+/g, '\n').replace(/\s*([{};,>])\s*/g, '$1').replace(/;}/g, '}').replace(/:\s+/g, ':').trim();
    else s = s.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join('\n');
    await fs.writeFile(p, s + '\n');
  }

  // 2) Gắn mã băm cho tài nguyên dùng chung (cache dài hạn)
  const all = await walk(DIST);
  const textFiles = () => walk(DIST).then((l) => l.filter((f) => TEXT.test(f) && !f.startsWith('fonts/OFL')));
  // thứ tự quan trọng: file được tham chiếu phải băm trước file tham chiếu nó (app.js nạp trễ pages.js/pages.css)
  const order = [
    ...all.filter((f) => /^fonts\/.*\.woff2$/.test(f)),
    'css/fonts.css', 'sdk/hub.css', ...all.filter((f) => /^css\/.*\.css$/.test(f) && !['css/fonts.css', 'css/app.css'].includes(f)), 'css/app.css',
    ...all.filter((f) => /^js\/.*\.js$/.test(f) && f !== 'js/app.js'), 'js/app.js', 'sdk/hub.js'
  ];
  const renamed = {};
  for (const rel of order) {
    const abs = path.join(DIST, rel);
    const buf = await fs.readFile(abs);
    const ext = path.extname(rel);
    const base = path.basename(rel, ext);
    const hashedBase = `${base}.${sha(buf, 8)}${ext}`;
    const newRel = path.posix.join(path.posix.dirname(rel), hashedBase);
    await fs.rename(abs, path.join(DIST, newRel));
    renamed[rel] = newRel;
    const needle = new RegExp(`(?<=[/'"(])${(base + ext).replace(/\./g, '\\.')}(?=[\\s'")?#])`, 'g');
    for (const tf of await textFiles()) {
      const p = path.join(DIST, tf);
      const s = await fs.readFile(p, 'utf8');
      if (needle.test(s)) { needle.lastIndex = 0; await fs.writeFile(p, s.replace(needle, hashedBase)); }
      needle.lastIndex = 0;
    }
  }

  // 3) games.json + phiên bản
  const content = crypto.createHash('sha256');
  for (const f of await walk(DIST)) content.update(f).update(await fs.readFile(path.join(DIST, f)));
  const d = new Date();
  const version = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}-${content.digest('hex').slice(0, 6)}`;
  const totalSize = games.reduce((s, g) => s + g.size, 0);
  // Trang chủ chỉ cần thông tin để hiện thẻ game; mô tả, hướng dẫn, điều khiển, thành tích, từ khóa và danh sách file
  // để riêng ở details.json (tải khi mở trang game, khi bắt đầu tìm kiếm hoặc khi tải offline)
  const HEAVY = ['desc', 'help', 'help_en', 'controls', 'achievements', 'tags', 'files'], details = {};
  const light = games.map((g) => {
    const o = { ...g }; details[g.slug] = {};
    for (const k of HEAVY) { if (o[k] !== undefined) details[g.slug][k] = o[k]; delete o[k]; }
    o.achN = (g.achievements || []).length;
    // bỏ các trường mặc định/không dùng ở trang chủ (thứ tự đã nằm sẵn trong mảng)
    delete o.order; delete o.size;
    for (const k of Object.keys(o)) if (o[k] === false || o[k] === '') delete o[k];
    if (o.cardMode === '_best') delete o.cardMode;
    if (Array.isArray(o.players) && o.players.length === 1 && o.players[0] === 1) delete o.players;
    return o;
  });
  await fs.writeFile(path.join(DIST, 'details.json'), JSON.stringify(details));
  // Chỉ mục tìm kiếm nhỏ (mô tả + từ khóa) cho ô tìm nhanh và thẻ xem trước – nhẹ hơn details.json rất nhiều
  const search = {};
  for (const g of games) search[g.slug] = [String(g.desc || ''), (g.tags || []).join(',')];
  await fs.writeFile(path.join(DIST, 'search.json'), JSON.stringify(search));
  // Gom các danh sách chế độ chơi lặp lại thành bảng dùng chung để games.json gọn hơn; app.js bung lại khi tải
  const sets = [], setIdx = new Map();
  const share = (v) => { const k = JSON.stringify(v); if (!setIdx.has(k)) { setIdx.set(k, sets.length); sets.push(v); } return setIdx.get(k); };
  for (const g of light) if (Array.isArray(g.modes)) g.modes = share(g.modes);
  // Mô tả tiếng Anh tách ra games.en.json, chỉ tải khi chọn English
  const en = {}; for (const g of light) { if (g.desc_en) en[g.slug] = g.desc_en; delete g.desc_en; }
  await fs.writeFile(path.join(DIST, 'games.en.json'), JSON.stringify(en));
  await fs.writeFile(path.join(DIST, 'games.json'), JSON.stringify({ version, totalSize, sets, games: light }));

  // 4) Service worker
  const precache = ['./', 'index.html', '404.html', 'games.json', 'games.en.json', 'details.json', 'search.json', 'manifest.webmanifest',
    ...(await walk(DIST)).filter((f) => /^(css|js|sdk|fonts|icons)\//.test(f))];
  const swTpl = await fs.readFile(path.join(DIST, 'sw.js'), 'utf8');
  await fs.writeFile(path.join(DIST, 'sw.js'), swTpl.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(precache)));

  // 5) _headers cho cách đăng kéo thả (khi kéo thả, Netlify không đọc netlify.toml)
  const toml = await fs.readFile(path.join(ROOT, 'netlify.toml'), 'utf8');
  let headers = '';
  for (const block of toml.split('[[headers]]').slice(1)) {
    const f = /for\s*=\s*"([^"]+)"/.exec(block);
    if (!f) continue;
    headers += f[1] + '\n';
    for (const m of block.matchAll(/^\s*([A-Za-z-]+)\s*=\s*"(.*)"\s*$/gm)) if (m[1] !== 'for') headers += `  ${m[1]}: ${m[2]}\n`;
  }
  await fs.writeFile(path.join(DIST, '_headers'), headers);

  // 6) Kiểm tra dung lượng trang chủ
  const html = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|#)/.test(u) && u !== 'games.json');
  let home = Buffer.byteLength(html) + (await fs.stat(path.join(DIST, 'games.json'))).size;
  const seen = new Set();
  for (const r of refs) { if (seen.has(r)) continue; seen.add(r); try { home += (await fs.stat(path.join(DIST, r))).size; } catch { /* */ } }
  for (const f of await walk(DIST)) if (/^fonts\/.*woff2$/.test(f) && !seen.has(f)) home += (await fs.stat(path.join(DIST, f))).size;
  if (home > HOME_BUDGET) fail(`Trang chủ nặng ${(home / 1024).toFixed(0)} KB, vượt 300 KB`);

  console.log(`✓ Đã dựng dist/ – phiên bản ${version}`);
  console.log(`  Trang chủ: ${(home / 1024).toFixed(0)} KB (giới hạn 300 KB, chưa tính bìa game)`);
  for (const g of games) console.log(`  • ${g.slug.padEnd(16)} ${(g.size / 1024).toFixed(0).padStart(4)} KB  ${g.name}`);
  console.log(`  Tổng ${games.length} game, ${(totalSize / 1024).toFixed(0)} KB khi tải offline`);
}
main().catch((e) => fail(e.stack || e.message));
