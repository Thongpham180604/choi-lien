#!/usr/bin/env node
// Dựng gói dist/ từ src/ và games/: gắn mã băm vào tên file, sinh games.json và service worker.
// Không cần cài thư viện nào: chỉ cần Node 18+.  Chạy: node scripts/build.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { minJs, minCss as minCssSafe, minJson, preMinified, refTarget } from './buildlib.mjs';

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

// Thu gọn CSS không cần thư viện: bỏ chú thích/khoảng trắng, xuống dòng; 0.5 → .5; #aabbcc → #abc.
function minCss(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/;}/g, '}').replace(/:\s+/g, ':')
    .replace(/([\s:,(])0\.(\d)/g, '$1.$2').replace(/([\s:,(])-0\.(\d)/g, '$1-.$2')
    .replace(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3(?![0-9a-fA-F])/g, '#$1$2$3').trim();
}
// Gộp @import url('x.css') cùng thư mục vào file gọi nó: bỏ một vòng tải nối tiếp (app.css → fonts.css → font) trên đường găng.
// Đường dẫn url(...) trong file con vẫn đúng vì hai file nằm chung thư mục.
async function inlineImports(file, s) {
  const re = /@import\s+url\(['"]?([a-z0-9-]+\.css)['"]?\)\s*;/g; let m, out = s;
  while ((m = re.exec(s))) { try { out = out.replace(m[0], await fs.readFile(path.join(path.dirname(file), m[1]), 'utf8')); } catch { /* giữ @import */ } }
  return out;
}

// Cây module tĩnh của một game: các file .js được import (trực tiếp hoặc gián tiếp) từ <script type="module" src="…">, theo thứ tự
// tầng (gần trước). Bỏ file đầu vào (trình duyệt tự thấy) và import động import('…') (chỉ tải khi cần).
// Chiến Hồn / Thủ Giường do nhóm game tự quản lý thẻ nạp sẵn.
const PRELOAD_SKIP = new Set(['chien-hon', 'thu-giuong']);
const IMPORT_RX = /(?:^|[;\s})])(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"](\.{1,2}\/[^'"\s]+\.js)['"]/g;
function moduleGraph(dir, html) {
  const entries = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).filter((u) => /^(\.\/)?[a-z0-9_\/.-]+\.js$/i.test(u));
  const seen = new Set(entries.map((e) => path.resolve(dir, e))), out = [], q = [...seen];
  while (q.length) {
    const f = q.shift(); let src;
    try { src = readFileSync(f, 'utf8'); } catch { continue; }
    src = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(IMPORT_RX)) {
      const d = path.resolve(path.dirname(f), m[1]);
      if (seen.has(d) || !d.startsWith(dir + path.sep)) continue;
      try { readFileSync(d); } catch { continue; }
      seen.add(d); q.push(d); out.push(path.relative(dir, d).split(path.sep).join('/'));
    }
  }
  return out;
}

// [w33-build] Thu gọn file trong dist/ (xem bước 1c). Trả số liệu trước/sau; report = in từng game (gốc + gzip).
async function minifyDist(games, report) {
  const all = await walk(DIST);
  const jobs = all.filter((f) => (/^(js|sdk)\/.*\.js$/.test(f) || /^games\/[a-z0-9-]+\/.*\.(js|mjs|css|json)$/.test(f)) && !/\.test\.js$/.test(f) && !preMinified(f));
  const before = new Map(), js = [];
  for (const rel of jobs) {
    const p = path.join(DIST, rel), s = await fs.readFile(p, 'utf8'); before.set(rel, s);
    const m = /\.(m?js)$/.test(rel) ? minJs(s) : rel.endsWith('.css') ? minCssSafe(s) : minJson(s);
    if (m.length >= s.length) continue;
    if (/\.m?js$/.test(rel)) js.push([rel, s, m]); else await fs.writeFile(p, m);
  }
  // kiểm cú pháp cả loạt trong một tiến trình Node (vm.SourceTextModule/vm.Script); không chạy được thì từng file bằng node --check
  let bad = null;
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', path.join(ROOT, 'scripts', 'jscheck.mjs')],
    { input: JSON.stringify(js.map((x) => [x[1], x[2]])), maxBuffer: 64 << 20 });
  if (r.status === 0) { try { bad = new Set(JSON.parse(String(r.stdout))); } catch { bad = null; } }
  if (!bad) {
    console.warn('  ! không chạy được scripts/jscheck.mjs – kiểm từng file bằng node --check (chậm hơn)');
    bad = new Set();
    const tmp = path.join(ROOT, '.min-check'); await fs.mkdir(tmp, { recursive: true });
    for (let i = 0; i < js.length; i++) {
      const f = path.join(tmp, 'f.mjs'); await fs.writeFile(f, js[i][2]);
      if (spawnSync(process.execPath, ['--check', f]).status !== 0) bad.add(i);
    }
    await fs.rm(tmp, { recursive: true, force: true });
  }
  for (let i = 0; i < js.length; i++) {
    const [rel, , m] = js[i];
    if (bad.has(i)) { console.warn(`  ! không thu gọn ${rel} (bản thu gọn lỗi cú pháp – giữ bản gốc)`); continue; }
    await fs.writeFile(path.join(DIST, rel), m);
  }
  // dung lượng thật trong dist/ của từng game (để games.json báo đúng dung lượng tải offline)
  for (const g of games) {
    const dir = path.join(DIST, 'games', g.slug); let size = 0;
    for (const f of g.files) size += (await fs.stat(path.join(dir, f))).size;
    g.size = size;
  }
  const raw0 = [...before.values()].reduce((s, x) => s + Buffer.byteLength(x), 0);
  let raw1 = 0; for (const rel of jobs) raw1 += (await fs.stat(path.join(DIST, rel))).size;
  if (report) {
    const gz = (b) => zlib.gzipSync(b, { level: 9 }).length;
    const rows = []; let T = [0, 0, 0, 0];
    for (const g of games) {
      const pre = 'games/' + g.slug + '/'; let a = 0, b = 0, za = 0, zb = 0;
      for (const f of g.files) {
        if (!/\.(js|mjs|css|json|html|svg)$/.test(f)) { const n = (await fs.stat(path.join(DIST, pre + f))).size; a += n; b += n; za += n; zb += n; continue; }
        const now = await fs.readFile(path.join(DIST, pre + f)), was = before.has(pre + f) ? Buffer.from(before.get(pre + f)) : now;
        a += was.length; b += now.length; za += gz(was); zb += gz(now);
      }
      rows.push([g.slug, a, b, za, zb]); T = [T[0] + a, T[1] + b, T[2] + za, T[3] + zb];
    }
    const k = (n) => (n / 1024).toFixed(0).padStart(6);
    console.log('  Thu gọn (KB, gốc → thu gọn | gzip gốc → gzip thu gọn):');
    for (const [s, a, b, za, zb] of rows.sort((x, y) => y[3] - x[3])) console.log(`    ${s.padEnd(18)} ${k(a)} → ${k(b)} | ${k(za)} → ${k(zb)} (${((1 - zb / za) * 100).toFixed(1)}%)`);
    console.log(`    ${'TỔNG'.padEnd(18)} ${k(T[0])} → ${k(T[1])} | ${k(T[2])} → ${k(T[3])} (${((1 - T[3] / T[2]) * 100).toFixed(1)}%)`);
  }
  return { files: jobs.length, js: js.length, bad: bad.size, raw0, raw1 };
}

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.cp(SRC, DIST, { recursive: true });
  await fs.cp(GAMES, path.join(DIST, 'games'), { recursive: true });

  let THUMBS = {};
  try { THUMBS = JSON.parse(await fs.readFile(path.join(SRC, 'icons', 'th', 'index.json'), 'utf8')); } catch { /* chưa có ảnh nhỏ */ }
  await fs.rm(path.join(DIST, 'icons', 'th', 'index.json'), { force: true });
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
    const budget = (meta.budgetMB || (meta.premium ? 3 : 1)) * GAME_BUDGET; // Siêu phẩm được 3 MB; game 3D đặt budgetMB riêng
    if (size > budget) fail(`games/${slug} nặng ${(size / 1024).toFixed(0)} KB, vượt giới hạn ${budget / GAME_BUDGET} MB`);
    // thêm thẻ mô tả cho trang game nếu chưa có
    const ih = path.join(DIST, 'games', slug, 'index.html');
    let html = await fs.readFile(ih, 'utf8');
    if (!/name="description"/.test(html)) {
      const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      html = html.replace('</title>', `</title>\n<meta name="description" content="${esc(meta.desc)}">\n<link rel="icon" href="../../icons/favicon-48.png" type="image/png">`);
      await fs.writeFile(ih, html);
    }
    // [w26-perf] nạp sẵn cả cây module (import tĩnh) ngay khi đọc <head>: trình duyệt không phải đợi tải xong main.js mới biết
    // cần kit.js, rồi mới biết view.js… (mỗi tầng là một vòng mạng, ~150–300 ms trên 4G). Game nào tự khai báo modulepreload thì để nguyên.
    if (!PRELOAD_SKIP.has(slug) && !/rel="modulepreload"/.test(html)) {
      const pre = moduleGraph(dir, html);
      if (pre.length) { html = html.replace('</head>', pre.map((f) => `<link rel="modulepreload" href="${f}">`).join('\n') + '\n</head>'); await fs.writeFile(ih, html); }
    }
    // [w26-perf] ảnh nhỏ cho nút chọn ở băng rôn Siêu phẩm (scripts/thumbs.mjs); chỉ dùng khi đúng là bản thu nhỏ của ảnh hiện tại
    if (meta.keyart_sm && THUMBS[slug]) {
      if (THUMBS[slug] === sha(await fs.readFile(path.join(dir, meta.keyart_sm)), 12)) meta.th = 1;
      else console.warn(`  ! src/icons/th/${slug}.webp cũ hơn ${meta.keyart_sm} – chạy lại scripts/thumbs.mjs (tạm dùng ${meta.keyart_sm})`);
    }
    games.push({ slug, ...meta, files, size });
  }
  games.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  // 1b) Thu gọn CSS của cổng game (gộp @import của app.css); JS của cổng thu gọn ở bước 1c cùng game
  for (const rel of (await walk(DIST)).filter((f) => /^(css|js|sdk)\/.*\.css$/.test(f))) {
    const p = path.join(DIST, rel); const s = await fs.readFile(p, 'utf8');
    await fs.writeFile(p, minCss(rel === 'css/app.css' ? await inlineImports(p, s) : s) + '\n');
  }
  // 1c) [w33-build] Thu gọn JS của cổng game (js/ sdk/) và JS/CSS/JSON của mọi game trong dist/ (mã nguồn, kiểm thử, giới hạn
  // dung lượng game.json vẫn tính trên bản gốc). minJs hiểu chuỗi mẫu `…${}…`; mỗi file JS được kiểm cú pháp lại (như node --check),
  // hỏng thì giữ bản gốc. Thư viện đã thu gọn sẵn (*.min.js) để nguyên. Chạy với --min-report để xem từng game trước/sau (gzip).
  const minStat = await minifyDist(games, process.argv.includes('--min-report'));

  // 2) Gắn mã băm cho tài nguyên dùng chung (cache dài hạn)
  const all = await walk(DIST);
  const textFiles = () => walk(DIST).then((l) => l.filter((f) => TEXT.test(f) && !f.startsWith('fonts/OFL')));
  // thứ tự quan trọng: file được tham chiếu phải băm trước file tham chiếu nó (app.js nạp trễ pages.js/pages.css)
  const order = [
    ...all.filter((f) => /^fonts\/.*\.woff2$/.test(f)),
    'css/fonts.css', 'sdk/hub.css', ...all.filter((f) => /^css\/.*\.css$/.test(f) && !['css/fonts.css', 'css/app.css'].includes(f)), 'css/app.css',
    // sdk trước js/: theme-boot.js nạp sẵn hub.js/hub.css cho link mở thẳng vào game
    'sdk/race.js', 'sdk/net.js', 'sdk/hub.js', ...all.filter((f) => /^js\/.*\.js$/.test(f) && f !== 'js/app.js'), 'js/app.js'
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
      if (!needle.test(s)) { needle.lastIndex = 0; continue; }
      needle.lastIndex = 0;
      // [w33-build] file trong games/ chỉ đổi khi đường dẫn thật sự trỏ tới file của cổng (../../sdk/hub.js, ../../fonts/x.woff2);
      // file trùng tên của chính game (games/chien-hon/k3d/fonts/bvp-latin-400.woff2) giữ nguyên – trước đây bị đổi thành tên băm → 404
      const t = tf.startsWith('games/') ? s.replace(needle, (m, off) => (refTarget(tf, s, off, m) === rel ? hashedBase : m)) : s.replace(needle, hashedBase);
      if (t !== s) await fs.writeFile(p, t);
    }
  }

  // 2b) [w30-perf] Bản đồ băm file game cho service worker: { g: { slug: { "main.js": "<sha256 10 hex>" } } }.
  // SW dùng ngay bản lưu đúng mã băm (không hỏi mạng, không thể cũ), file giống hệt nhau ở nhiều game chỉ tải/lưu một lần.
  // Băm SAU bước 2 (trang game đã đổi tên hub.<băm>.js…) – đúng từng byte máy chủ trả về.
  const gmap = { v: 1, g: {} };
  for (const g of games) {
    const dir = path.join(DIST, 'games', g.slug), o = {};
    for (const f of (await walk(dir)).filter((f) => !f.endsWith('.test.js'))) o[f] = sha(await fs.readFile(path.join(dir, f)), 10);
    gmap.g[g.slug] = o;
  }
  const gmapTxt = JSON.stringify(gmap), gmapName = `gmap.${sha(gmapTxt, 8)}.json`;
  await fs.writeFile(path.join(DIST, gmapName), gmapTxt);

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
    // Danh sách chế độ chơi (tên vi/en) chỉ dùng ở trang game → để ở details.json (gộp vào game khi tải).
    // Trang chủ chỉ cần định dạng điểm của chế độ nào khác scoreFormat (để hiện kỷ lục trên thẻ) → giữ {id, format}.
    if (Array.isArray(o.modes)) {
      details[g.slug].modes = o.modes;
      const fm = o.modes.filter((m) => m && m.format).map((m) => ({ id: m.id, format: m.format }));
      if (fm.length) o.modes = fm; else delete o.modes;
    }
    o.achN = (g.achievements || []).length;
    // bỏ các trường mặc định/không dùng ở trang chủ (thứ tự đã nằm sẵn trong mảng)
    delete o.order; delete o.size;
    for (const k of Object.keys(o)) if (o[k] === false || o[k] === '') delete o[k];
    if (o.cardMode === '_best') delete o.cardMode;
    // gọn hơn: touch/keyboard/gamepad -> "k":"tkg", ngày thêm -> số ngày từ 1970 (app.js bung lại khi tải)
    const k = (o.touch ? 't' : '') + (o.keyboard ? 'k' : '') + (o.gamepad ? 'g' : ''); delete o.touch; delete o.keyboard; delete o.gamepad; if (k) o.k = k;
    if (o.added && /^\d{4}-\d\d-\d\d$/.test(o.added)) o.added = Math.round(Date.parse(o.added + 'T00:00:00Z') / 864e5);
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
  await fs.writeFile(path.join(DIST, 'games.json'), JSON.stringify({ version, totalSize, gm: gmapName, sets, games: light }));

  // 4) Service worker
  // ảnh màn hình chờ iOS, ảnh chụp cho hộp thoại cài đặt và biểu tượng lối tắt chỉ hệ điều hành dùng → không tải sẵn
  // [w30-perf] tải sẵn ngay khi cài: thứ cần để mở web/trang game/chơi offline; phần còn lại (later) tải khi trang báo rảnh
  const LATER_RX = /^(details\.json|games\.en\.json|icons\/(icon-(192|512|maskable-512)\.png|logo-96\.png|logo(-gal|-sun)?-240\.webp))$/;
  const precacheAll = ['./', 'index.html', '404.html', 'offline.html', 'games.json', 'games.en.json', 'details.json', 'search.json', 'manifest.webmanifest', gmapName,
    ...(await walk(DIST)).filter((f) => /^(css|js|sdk|fonts|icons)\//.test(f) && !/^icons\/(splash|shots)\/|^icons\/sc-/.test(f))];
  const precache = precacheAll.filter((f) => !LATER_RX.test(f)), later = precacheAll.filter((f) => LATER_RX.test(f));
  const swTpl = await fs.readFile(path.join(DIST, 'sw.js'), 'utf8');
  await fs.writeFile(path.join(DIST, 'sw.js'), swTpl.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(precache)).replace('__GMAP__', gmapName).replace('/*__LATER__*/', later.map((f) => JSON.stringify(f)).join(',')));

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

  // 5b) Thẻ <head> cho bản cài iOS (mở toàn màn hình, tên dưới biểu tượng); màn hình chờ do theme-boot.js chọn đúng máy
  let html = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');
  { const ver = (await fs.readFile(path.join(ROOT, 'VERSION'), 'utf8').catch(() => '')).trim(); const d = new Date(); const dt = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); html = html.replace(/__VER__/g, ver ? ver + ' · ' + dt : dt); await fs.writeFile(path.join(DIST, 'index.html'), html); }
  const headAdd = [];
  if (!/apple-mobile-web-app-capable/.test(html)) headAdd.push('<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="mobile-web-app-capable" content="yes">', '<meta name="apple-mobile-web-app-title" content="GameGame">');
  // Đã thử nạp sớm ảnh băng rôn Siêu phẩm (ảnh LCP, 51 KB): trên mạng chậm 1.6 Mbps + CPU chậm 4x nó tranh băng thông với
  // app.js nên FCP 860 → 1200 ms, LCP 1950 → 2870 ms (xấu hơn). Vì vậy KHÔNG nạp sớm ảnh; ảnh chỉ tải khi app.js vẽ băng rôn.
  if (headAdd.length) { html = html.replace(/(<link rel="stylesheet")/, headAdd.join('\n') + '\n$1'); await fs.writeFile(path.join(DIST, 'index.html'), html); }

  // 6) Kiểm tra dung lượng trang chủ (chưa tính ảnh game ở games/ – bìa, ảnh băng rôn)
  const refs = [...html.matchAll(/(?:href|src|imagesrcset)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|#|games\/)/.test(u) && u !== 'games.json');
  const homeFiles = [['index.html', Buffer.byteLength(html)], ['games.json', (await fs.stat(path.join(DIST, 'games.json'))).size]];
  const seen = new Set();
  for (const r of refs) { if (seen.has(r)) continue; seen.add(r); try { homeFiles.push([r, (await fs.stat(path.join(DIST, r))).size]); } catch { /* */ } }
  for (const f of await walk(DIST)) if (/^fonts\/.*woff2$/.test(f) && !seen.has(f)) homeFiles.push([f, (await fs.stat(path.join(DIST, f))).size]);
  const home = homeFiles.reduce((s, f) => s + f[1], 0);
  const gz = (f) => (/\.(html|css|js|json|webmanifest|svg)$/.test(f) ? zlib.gzipSync(readFileSync(path.join(DIST, f)), { level: 9 }).length : 0);
  if (process.argv.includes('--sizes') || home > HOME_BUDGET) {
    console.log('  Trang chủ, từng file (gốc / gzip):');
    for (const [f, n] of homeFiles.sort((a, b) => b[1] - a[1])) { const z = gz(f); console.log(`    ${f.padEnd(44)} ${(n / 1024).toFixed(1).padStart(6)} KB${z ? ' / ' + (z / 1024).toFixed(1).padStart(5) + ' KB' : ''}`); }
  }
  if (home > HOME_BUDGET) fail(`Trang chủ nặng ${(home / 1024).toFixed(0)} KB, vượt 300 KB`);
  const homeGz = homeFiles.reduce((s, [f, n]) => s + (gz(f) || n), 0);

  console.log(`✓ Đã dựng dist/ – phiên bản ${version}`);
  console.log(`  Thu gọn ${minStat.files} file (JS ${minStat.js}${minStat.bad ? `, ${minStat.bad} file giữ bản gốc` : ''}): ${(minStat.raw0 / 1048576).toFixed(1)} MB → ${(minStat.raw1 / 1048576).toFixed(1)} MB · từng game: --min-report`);
  console.log(`  Trang chủ: ${(home / 1024).toFixed(0)} KB (giới hạn 300 KB, chưa tính bìa game) · nén gzip ≈ ${(homeGz / 1024).toFixed(0)} KB · chi tiết: node scripts/build.mjs --sizes`);
  for (const g of games) console.log(`  • ${g.slug.padEnd(16)} ${(g.size / 1024).toFixed(0).padStart(4)} KB  ${g.name}`);
  console.log(`  Tổng ${games.length} game, ${(totalSize / 1024).toFixed(0)} KB khi tải offline`);
}
main().catch((e) => fail(e.stack || e.message));
