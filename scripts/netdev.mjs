// Máy chủ thử chơi online trên máy: phục vụ dist/ (giống serve.mjs, cùng CSP) + API mai mối /.netlify/functions/net
// (cùng logic với Netlify Function, lưu trong bộ nhớ – tắt là mất). Không cần cài gì.
//   node scripts/build.mjs && node scripts/netdev.mjs [cổng] [--lat ms] [--jit ms] [--cold ms] [--stale ms] [--fail tỉ lệ]
// [w39] giả điều kiện mạng/Netlify thật để thử: --lat (= --lag) trễ mỗi lượt gọi hàm (ms, gồm cả đi lẫn về), --jit thêm ngẫu
// nhiên 0..jit ms, --cold: lượt gọi đầu sau ≥ 8 s không ai gọi chờ thêm ngần này ms (hàm "nguội"), --stale: đọc/liệt kê của kho
// thấy dữ liệu cũ tới ngần này ms (nhất quán dần), --fail: tỉ lệ lượt gọi trả lỗi 500 (0..1).
// Hai máy cùng mạng LAN: mở http://<ip-máy-này>:<cổng> trên cả hai (WebRTC chỉ chạy trên https hoặc localhost –
// điện thoại vào bằng địa chỉ IP thường bị chặn; thử bằng hai trình duyệt trên máy này, hoặc đăng lên Netlify).
import http from 'node:http';
import zlib from 'node:zlib';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, memoryStore, MAX_BODY } from '../netlify/lib/signal.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.NETDEV_DIST ? path.resolve(process.env.NETDEV_DIST) : path.join(ROOT, 'dist'); // thử bản dựng khác (so trước/sau)
const PORT = +process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 8080;
function opt(name) {
  const A = process.argv; for (let i = 0; i < A.length; i++) { if (A[i].startsWith('--' + name + '=')) return +A[i].slice(name.length + 3) || 0; if (A[i] === '--' + name) return +A[i + 1] || 0; }
  return +process.env['NETDEV_' + name.toUpperCase()] || 0;
}
const LAG = opt('lat') || opt('lag'), JIT = opt('jit'), COLD = opt('cold'), STALE = opt('stale'), FAIL = opt('fail');
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; worker-src 'self' blob:; manifest-src 'self'; base-uri 'self'; form-action 'none'; object-src 'none'";
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const store = STALE ? staleStore(memoryStore(), STALE) : memoryStore();
let calls = 0, lastCall = 0;
// kho "nhất quán dần": mỗi lần đọc thấy trạng thái của một thời điểm ngẫu nhiên trong STALE ms vừa qua (ghi có điều kiện vẫn so bản mới nhất)
export function staleStore(base, ms) {
  const hist = []; // [thời điểm, khoá, giá trị | undefined]
  const at = (k, t) => { let v; let seen = false; for (const h of hist) { if (h[0] > t) break; if (h[1] === k) { v = h[2]; seen = true; } } return seen ? v : undefined; };
  const rec = (k, v) => { hist.push([Date.now(), k, v === undefined ? undefined : JSON.parse(JSON.stringify(v))]); const cut = Date.now() - ms - 1000; while (hist.length && hist[0][0] < cut && hist.length > 5000) hist.shift(); };
  const view = () => Date.now() - Math.random() * ms;
  const known = new Set();
  return {
    _map: base._map,
    async get(k, o) { if (!k.startsWith('m/')) return base.get(k, o); const t = view(); const v = at(k, t); if (v !== undefined) return v; if (!known.has(k)) return base.get(k, o); return null; },
    getWithMetadata: (k, o) => base.getWithMetadata(k, o), // phòng: đọc kèm ETag luôn mới (Netlify: consistency 'strong')
    async setJSON(k, v, o) { const r = await base.setJSON(k, v, o); if (r.modified) { known.add(k); rec(k, v); } return r; },
    async delete(k) { await base.delete(k); known.add(k); rec(k, undefined); },
    async list(o = {}) {
      const t = view(), prefix = o.prefix || '', keys = new Set();
      for (const h of hist) { if (h[0] > t) break; if (!h[1].startsWith(prefix)) continue; if (h[2] === undefined) keys.delete(h[1]); else keys.add(h[1]); }
      return { blobs: [...keys].sort().map((key) => ({ key })) };
    }
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/.netlify/functions/net') {
      calls++;
      const tIn = Date.now(), cold = COLD && tIn - lastCall > 8000; lastCall = tIn;
      const delay = LAG + Math.random() * JIT + (cold ? COLD : 0);
      if (delay) await sleep(delay / 2); // nửa trễ lúc đi
      const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
      if (req.method !== 'POST') { res.writeHead(405, head); return res.end('{"err":"bad"}'); }
      let text = '';
      for await (const c of req) { text += c; if (text.length > MAX_BODY) { res.writeHead(413, head); return res.end('{"err":"bad"}'); } }
      let out;
      if (FAIL && Math.random() < FAIL) { await sleep(delay / 2); res.writeHead(500, head); return res.end('{"err":"server"}'); }
      try { out = await handle(JSON.parse(text), store, { ip: req.socket.remoteAddress, waitStep: 60 }); } catch { out = { err: 'bad' }; }
      if (delay) await sleep(delay / 2); // nửa trễ lúc về
      res.writeHead(200, head); return res.end(JSON.stringify(out));
    }
    if (url.pathname === '/__netdev') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ calls, keys: [...store._map.keys()] })); }
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(DIST, path.normalize(p));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    try {
      let data = await fs.readFile(file);
      const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP };
      if (/\.(html|js|css|json|svg|txt|webmanifest)$/.test(file) && /gzip/.test(req.headers['accept-encoding'] || '')) { data = zlib.gzipSync(data); headers['Content-Encoding'] = 'gzip'; }
      res.writeHead(200, headers); res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(await fs.readFile(path.join(DIST, '404.html')).catch(() => 'Not found'));
    }
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, () => console.log(`Chơi online thử: http://localhost:${PORT}  (API /.netlify/functions/net trong bộ nhớ${LAG ? ', trễ ' + LAG + ' ms' : ''}${JIT ? ' ±' + JIT : ''}${COLD ? ', nguội ' + COLD + ' ms' : ''}${STALE ? ', kho cũ ≤ ' + STALE + ' ms' : ''}${FAIL ? ', lỗi ' + FAIL : ''})`));
}
