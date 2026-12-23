// [w26-perf] Service worker: ảnh bìa dùng bản lưu ngay (cập nhật ngầm); nạp sẵn game khi chạm thẻ (X-GG-Warm) → khung game lấy
// từ bộ nhớ, không tải lần hai; ngoài lúc vừa nạp sẵn thì file game vẫn luôn lấy mạng trước (bản sửa hiện ngay).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8').replace('__VERSION__', 't1').replace('__PRECACHE__', '[]');
const ORIGIN = 'http://gg.test';
const tick = () => new Promise((r) => setTimeout(r, 5));

function makeSW(files) {
  const handlers = {}, stores = new Map(), calls = [];
  let now = 1e12;
  const key = (r) => (typeof r === 'string' ? new URL(r, ORIGIN + '/').href : r.url);
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      match: async (r, o) => { const k = key(r); const hit = m.get(o && o.ignoreSearch ? k.split('?')[0] : k) || m.get(k); return hit ? hit.clone() : undefined; },
      put: async (r, res) => { m.set(key(r).split('?')[0], res); },
      keys: async () => [...m.keys()].map((u) => ({ url: u })),
      addAll: async () => {}
    };
  };
  const caches = {
    open, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n),
    match: async (r, o) => { for (const n of stores.keys()) { const hit = await (await open(n)).match(r, o); if (hit) return hit; } }
  };
  const fetch = async (req) => {
    const u = typeof req === 'string' ? req : req.url; calls.push(new URL(u).pathname);
    const p = new URL(u).pathname, body = files[p];
    if (body == null) return new Response('nf', { status: 404 });
    const r = new Response(body, { status: 200 }); Object.defineProperty(r, 'type', { value: 'basic' }); return r;
  };
  const self = {
    addEventListener: (t, f) => { handlers[t] = f; },
    registration: { scope: ORIGIN + '/' }, location: { origin: ORIGIN }, clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting() {}
  };
  const DateM = class extends Date { static now() { return now; } };
  vm.runInNewContext(SRC, { self, caches, fetch, Response, Request, URL, Promise, setTimeout, clearTimeout, Date: DateM, console });
  async function get(path, init = {}) {
    let p = null; const waits = [];
    const req = new Request(ORIGIN + path, { headers: init.headers || {} });
    const ev = { request: init.navigate ? { mode: 'navigate', url: req.url, method: 'GET', headers: req.headers } : req, respondWith: (x) => { p = x; }, waitUntil: (x) => waits.push(x), preloadResponse: undefined };
    handlers.fetch(ev);
    assert.ok(p, 'service worker phải trả lời ' + path);
    const res = await p; await Promise.all(waits); await tick();
    return res ? await res.text() : null;
  }
  return { get, calls, advance: (ms) => { now += ms; } };
}

const GAME = {
  '/games/x/index.html': '<html><head><link rel="stylesheet" href="../../sdk/hub.css"><link rel="stylesheet" href="style.css"><link rel="modulepreload" href="kit.js"></head><body><script type="module" src="main.js"></script></body></html>',
  '/games/x/style.css': 'body{}', '/games/x/main.js': 'import "./kit.js"', '/games/x/kit.js': 'export {}', '/games/x/game.json': '{"name":"X"}',
  '/games/x/cover.svg': '<svg>v1</svg>'
};

test('ảnh bìa: lần sau lấy bản lưu ngay, mạng chỉ cập nhật ngầm', async () => {
  const files = { ...GAME }; const sw = makeSW(files);
  assert.equal(await sw.get('/games/x/cover.svg'), '<svg>v1</svg>');
  files['/games/x/cover.svg'] = '<svg>v2</svg>';
  assert.equal(await sw.get('/games/x/cover.svg'), '<svg>v1</svg>', 'trả bản lưu, không chờ mạng');
  assert.equal(await sw.get('/games/x/cover.svg'), '<svg>v2</svg>', 'bản mới đã được cập nhật ngầm cho lần sau');
});

test('file game không nạp sẵn: luôn lấy mạng trước', async () => {
  const sw = makeSW({ ...GAME });
  await sw.get('/games/x/main.js'); await sw.get('/games/x/main.js');
  assert.equal(sw.calls.filter((c) => c === '/games/x/main.js').length, 2);
});

test('nạp sẵn khi chạm thẻ: SW tự tải các file trang game dẫn tới; khung game không tải lại', async () => {
  const sw = makeSW({ ...GAME });
  await sw.get('/games/x/index.html', { headers: { 'X-GG-Warm': '1' } });
  await tick();
  for (const f of ['index.html', 'style.css', 'kit.js', 'main.js', 'game.json']) assert.ok(sw.calls.includes('/games/x/' + f), 'đã nạp sẵn ' + f);
  assert.ok(!sw.calls.some((c) => c.includes('/sdk/')), 'không nạp file ngoài thư mục game');
  const n = sw.calls.length;
  assert.match(await sw.get('/games/x/index.html', { navigate: true }), /modulepreload/);
  assert.equal(await sw.get('/games/x/main.js'), 'import "./kit.js"');
  assert.equal(await sw.get('/games/x/game.json'), '{"name":"X"}');
  assert.equal(sw.calls.length, n, 'không hỏi mạng lần hai');
  // hết thời gian ưu tiên → lại mạng trước như cũ
  sw.advance(31000);
  await sw.get('/games/x/main.js');
  assert.equal(sw.calls.length, n + 1);
});
