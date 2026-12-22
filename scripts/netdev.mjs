// Máy chủ thử chơi online trên máy: phục vụ dist/ (giống serve.mjs, cùng CSP) + API mai mối /.netlify/functions/net
// (cùng logic với Netlify Function, lưu trong bộ nhớ – tắt là mất). Không cần cài gì.
//   node scripts/build.mjs && node scripts/netdev.mjs [cổng] [--lag=ms]
// Hai máy cùng mạng LAN: mở http://<ip-máy-này>:<cổng> trên cả hai (WebRTC chỉ chạy trên https hoặc localhost –
// điện thoại vào bằng địa chỉ IP thường bị chặn; thử bằng hai trình duyệt trên máy này, hoặc đăng lên Netlify).
import http from 'node:http';
import zlib from 'node:zlib';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, memoryStore, MAX_MSG } from '../netlify/lib/signal.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = +process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 8080;
const LAG = +((process.argv.find((a) => a.startsWith('--lag=')) || '').slice(6)) || 0;
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; worker-src 'self' blob:; manifest-src 'self'; base-uri 'self'; form-action 'none'; object-src 'none'";
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const store = memoryStore();
let calls = 0;

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/.netlify/functions/net') {
      calls++;
      const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
      if (req.method !== 'POST') { res.writeHead(405, head); return res.end('{"err":"bad"}'); }
      let text = '';
      for await (const c of req) { text += c; if (text.length > MAX_MSG + 2048) { res.writeHead(413, head); return res.end('{"err":"bad"}'); } }
      let out;
      try { out = await handle(JSON.parse(text), store, { ip: req.socket.remoteAddress }); } catch { out = { err: 'bad' }; }
      if (LAG) await new Promise((r) => setTimeout(r, LAG));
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
  createServer().listen(PORT, () => console.log(`Chơi online thử: http://localhost:${PORT}  (API /.netlify/functions/net trong bộ nhớ${LAG ? ', trễ ' + LAG + ' ms' : ''})`));
}
