// [w30-perf] Service worker: file game theo mã băm nội dung (gmap.<băm>.json do build sinh) – đúng mã băm thì dùng bản lưu ngay,
// không hỏi mạng; file giống hệt nhau ở nhiều game chỉ tải một lần; nội dung trên mạng khác mã băm (bản build mới) thì dùng bản mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import vm from 'node:vm';

const ORIGIN = 'http://gg.test';
const tick = () => new Promise((r) => setTimeout(r, 5));
const h10 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

function makeSW(files, map) {
  const SRC = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8').replace('__VERSION__', 't1').replace('__PRECACHE__', '[]').replace('__GMAP__', 'gmap.test.json');
  const handlers = {}, stores = new Map(), calls = [];
  let offline = false;
  const key = (r) => (typeof r === 'string' ? new URL(r, ORIGIN + '/').href : r.url);
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      match: async (r, o) => { const k = key(r); const hit = m.get(o && o.ignoreSearch ? k.split('?')[0] : k) || m.get(k); return hit ? hit.clone() : undefined; },
      put: async (r, res) => { m.set(key(r).split('?')[0], res); },
      keys: async () => [...m.keys()].map((u) => ({ url: u })),
      delete: async (r) => m.delete(key(r)),
      add: async () => {}, addAll: async () => {}
    };
  };
  const caches = {
    open, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n),
    match: async (r, o) => { for (const n of stores.keys()) { const hit = await (await open(n)).match(r, o); if (hit) return hit; } }
  };
  const fetch = async (req) => {
    const u = typeof req === 'string' ? new URL(req, ORIGIN + '/').href : req.url; const p = new URL(u).pathname; calls.push(p);
    if (offline) throw new TypeError('offline');
    if (p === '/gmap.test.json') return mk(JSON.stringify(map));
    const body = files[p];
    if (body == null) return new Response('nf', { status: 404 });
    return mk(body);
  };
  function mk(body) { const r = new Response(body, { status: 200, headers: { 'Content-Type': 'text/javascript' } }); Object.defineProperty(r, 'type', { value: 'basic' }); return r; }
  const self = {
    addEventListener: (t, f) => { handlers[t] = f; }, crypto: webcrypto,
    registration: { scope: ORIGIN + '/', update() {} }, location: { origin: ORIGIN }, clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting() {}
  };
  vm.runInNewContext(SRC, { self, caches, fetch, Response, Request, Headers, URL, Promise, setTimeout, clearTimeout, Date, console, crypto: webcrypto, Uint8Array });
  async function get(path, init = {}) {
    let p = null; const waits = [];
    const req = new Request(ORIGIN + path, { headers: init.headers || {} });
    const ev = { request: init.navigate ? { mode: 'navigate', url: req.url, method: 'GET', headers: req.headers } : req, respondWith: (x) => { p = x; }, waitUntil: (x) => waits.push(x), preloadResponse: undefined };
    handlers.fetch(ev);
    assert.ok(p, 'service worker phải trả lời ' + path);
    const res = await p; await Promise.all(waits); await tick();
    return res ? { text: await res.text(), status: res.status } : null;
  }
  return { get, calls, stores, setOffline: (v) => { offline = v; }, msg: (d) => new Promise((res) => handlers.message({ data: d, ports: [{ postMessage: res }], waitUntil: (x) => x })) };
}

const KIT = 'export const kit = 1;';
const FILES = {
  '/games/a/index.html': '<html><head><script type="module" src="main.js"></script></head></html>',
  '/games/a/main.js': 'import "./kit.js"; // a', '/games/a/kit.js': KIT,
  '/games/b/index.html': '<html><head><title>B</title><script type="module" src="main.js"></script></head></html>',
  '/games/b/main.js': 'import "./kit.js"; // b', '/games/b/kit.js': KIT
};
const MAP = { v: 1, g: {} };
for (const [p, body] of Object.entries(FILES)) { const [, , slug, f] = p.split('/'); (MAP.g[slug] = MAP.g[slug] || {})[f] = h10(body); }

test('file có trong bản đồ băm: lần sau lấy bản lưu, không hỏi mạng', async () => {
  const sw = makeSW({ ...FILES }, MAP);
  assert.equal((await sw.get('/games/a/main.js')).text, FILES['/games/a/main.js']);
  const n = sw.calls.filter((c) => c === '/games/a/main.js').length;
  assert.equal((await sw.get('/games/a/main.js')).text, FILES['/games/a/main.js']);
  assert.equal(sw.calls.filter((c) => c === '/games/a/main.js').length, n, 'lần hai không tải lại');
});

test('file giống hệt nhau ở hai game chỉ tải một lần', async () => {
  const sw = makeSW({ ...FILES }, MAP);
  await sw.get('/games/a/kit.js');
  assert.equal((await sw.get('/games/b/kit.js')).text, KIT);
  assert.ok(!sw.calls.includes('/games/b/kit.js'), 'game b dùng lại bản kit.js của game a');
});

test('mạng trả nội dung khác mã băm (bản build mới): dùng bản mạng, không lưu nhầm theo mã băm', async () => {
  const files = { ...FILES, '/games/a/main.js': 'import "./kit.js"; // a v2' };
  const sw = makeSW(files, MAP);
  assert.equal((await sw.get('/games/a/main.js')).text, 'import "./kit.js"; // a v2');
  assert.equal((await sw.get('/games/a/main.js')).text, 'import "./kit.js"; // a v2');
  assert.equal(sw.calls.filter((c) => c === '/games/a/main.js').length, 2, 'không có bản đúng mã băm → luôn hỏi mạng');
  const blob = sw.stores.get('cl-blob');
  assert.ok(!blob || ![...blob.keys()].some((k) => k.endsWith(MAP.g.a['main.js'])));
});

test('mất mạng: file đã lưu theo mã băm vẫn chạy; trang game được đánh dấu chơi offline được', async () => {
  const sw = makeSW({ ...FILES }, MAP);
  await sw.get('/games/a/index.html', { navigate: true }); await sw.get('/games/a/main.js'); await sw.get('/games/a/kit.js');
  sw.setOffline(true);
  assert.equal((await sw.get('/games/a/main.js')).text, FILES['/games/a/main.js']);
  assert.match((await sw.get('/games/a/index.html', { navigate: true })).text, /main\.js/);
  const r = await sw.msg({ type: 'CACHED_GAMES' });
  assert.deepEqual([...r.slugs], ['a']);
});

test('game ngoài bản đồ: vẫn mạng trước như cũ', async () => {
  const sw = makeSW({ ...FILES, '/games/z/main.js': 'z' }, MAP);
  await sw.get('/games/z/main.js'); await sw.get('/games/z/main.js');
  assert.equal(sw.calls.filter((c) => c === '/games/z/main.js').length, 2);
});

test('bản build mới trên máy chủ (games.json báo bản đồ mới): file đổi lấy bản mới ngay, file không đổi vẫn dùng bản lưu', async () => {
  const files = { ...FILES };
  const sw = makeSW(files, MAP);
  await sw.get('/games/a/main.js'); await sw.get('/games/a/kit.js');
  // máy chủ lên bản mới: main.js của game a đổi, kit.js giữ nguyên
  files['/games/a/main.js'] = 'import "./kit.js"; // a v2';
  const M2 = JSON.parse(JSON.stringify(MAP)); M2.g.a['main.js'] = h10(files['/games/a/main.js']);
  files['/gmap.0123abcd.json'] = JSON.stringify(M2);
  files['/games.json'] = JSON.stringify({ version: 'v2', gm: 'gmap.0123abcd.json', games: [] });
  await sw.get('/games.json'); await tick(); await tick();
  const n = sw.calls.length;
  assert.equal((await sw.get('/games/a/main.js')).text, 'import "./kit.js"; // a v2', 'bản sửa hiện ngay');
  assert.equal((await sw.get('/games/a/kit.js')).text, KIT);
  assert.deepEqual(sw.calls.slice(n), ['/games/a/main.js'], 'chỉ tải đúng file đã đổi');
  assert.equal((await sw.get('/games/a/main.js')).text, 'import "./kit.js"; // a v2');
  assert.equal(sw.calls.slice(n).length, 1, 'bản mới đã được lưu theo mã băm mới');
});
