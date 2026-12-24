#!/usr/bin/env node
// Dựng gói dist/ từ src/ và games/: gắn mã băm vào tên file, sinh games.json và service worker.
// Không cần cài thư viện nào: chỉ cần Node 18+.  Chạy: node scripts/build.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';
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

// Bỏ khoảng trắng thừa trong mã JS kiểu ES5 (giữ nguyên xuống dòng nên không ảnh hưởng tự chèn dấu chấm phẩy).
// Đọc từng ký tự: chuỗi, biểu thức chính quy và chú thích được giữ/loại đúng; chỉ giữ dấu cách khi hai bên đều là chữ
// (vd. "var a", "return x") hoặc khi bỏ đi sẽ ghép thành toán tử khác ("a - -b", "a + +b").
// Gặp dấu ` (chuỗi mẫu) thì để nguyên cả file; kết quả lỗi cú pháp thì cũng trả về bản gốc.
function squeezeJs(src) {
  if (src.includes('`')) return src;
  const idc = (c) => !!c && /[A-Za-z0-9_$\u0080-\uffff\\]/.test(c);
  const RX_PREV = /[(,=:[!&|?{};+\-*%<>~^]$/;
  const RX_KW = /(?:^|[^A-Za-z0-9_$])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|instanceof)$/;
  let out = '', i = 0, pend = false; const n = src.length;
  const put = (tok) => {
    if (pend) { const a = out[out.length - 1], b = tok[0]; if ((idc(a) && idc(b)) || ((a === '+' || a === '-') && b === a) || (a === '/' && b === '/')) out += ' '; pend = false; }
    out += tok;
  };
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t') { if (out.length && out[out.length - 1] !== '\n') pend = true; i++; continue; }
    // xuống dòng ngay sau ; { , thì bỏ hẳn: dòng sau chắc chắn nối tiếp, không phụ thuộc tự chèn dấu chấm phẩy
    if (c === '\n') { pend = false; while (out.endsWith(' ')) out = out.slice(0, -1); const l = out[out.length - 1]; if (l !== ';' && l !== '{' && l !== ',') out += '\n'; i++; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') return src; j++; } put(src.slice(i, j + 1)); i = j + 1; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) return src; i = e + 2; pend = true; continue; }
    if (c === '/') {
      const prev = out.replace(/ +$/, '');
      if (!prev.length || prev.endsWith('\n') || RX_PREV.test(prev) || RX_KW.test(prev)) {
        let j = i + 1, cls = false;
        while (j < n && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '\n') return src; j++; }
        j++; while (j < n && /[a-z]/.test(src[j])) j++;
        put(src.slice(i, j)); i = j; continue;
      }
    }
    let j = i; if (idc(c)) { while (j < n && idc(src[j])) j++; } else j = i + 1;
    put(src.slice(i, j)); i = j;
  }
  try { new Function(out); } catch (e) { return src; }
  return out;
}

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

  // 1b) Thu gọn CSS/JS của cổng game (bỏ chú thích, khoảng trắng đầu dòng) – an toàn vì mã viết kiểu ES5, không có chuỗi nhiều dòng
  for (const rel of (await walk(DIST)).filter((f) => /^(css|js|sdk)\/.*\.(css|js)$/.test(f))) {
    const p = path.join(DIST, rel); let s = await fs.readFile(p, 'utf8');
    if (rel.endsWith('.css')) s = minCss(rel === 'css/app.css' ? await inlineImports(p, s) : s);
    else { const t = s.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join('\n'); s = squeezeJs(t); }
    await fs.writeFile(p, s + '\n');
  }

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
      if (needle.test(s)) { needle.lastIndex = 0; await fs.writeFile(p, s.replace(needle, hashedBase)); }
      needle.lastIndex = 0;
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
  console.log(`  Trang chủ: ${(home / 1024).toFixed(0)} KB (giới hạn 300 KB, chưa tính bìa game) · nén gzip ≈ ${(homeGz / 1024).toFixed(0)} KB · chi tiết: node scripts/build.mjs --sizes`);
  for (const g of games) console.log(`  • ${g.slug.padEnd(16)} ${(g.size / 1024).toFixed(0).padStart(4)} KB  ${g.name}`);
  console.log(`  Tổng ${games.length} game, ${(totalSize / 1024).toFixed(0)} KB khi tải offline`);
}
main().catch((e) => fail(e.stack || e.message));
