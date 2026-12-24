// [w33-build] Màn chờ Siêu phẩm / menu Chiến Hồn: service worker tải sẵn file game theo thứ tự (trang + file nó dẫn tới trước,
// rồi three.min.js + module 3D k3d/, font/ảnh sau cùng), bỏ trang thử nghiệm; lưu theo mã băm nên bản cập nhật chỉ tải file đổi.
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
  return { get, calls, stores, files, warm: async (d) => { const w = []; handlers.message({ data: d, waitUntil: (x) => w.push(x) }); await Promise.all(w); await tick(); }, setOffline: (v) => { offline = v; }, msg: (d) => new Promise((res) => handlers.message({ data: d, ports: [{ postMessage: res }], waitUntil: (x) => x })) };
}


const G = '/games/chien-hon/';
const FILES = {
  [G + 'index.html']: '<html><head><link rel="stylesheet" href="style.css"><link rel="modulepreload" href="ui.js"><script type="module" src="main.js"></script></head></html>',
  [G + 'main.js']: 'import "./ui.js"', [G + 'ui.js']: 'export const ui = 1', [G + 'style.css']: 'a{}', [G + 'game.json']: '{}',
  [G + 'adv.js']: 'export const adv = 1', [G + 'cover.svg']: '<svg/>', [G + 'main.test.js']: 'x',
  [G + 'k3d/index.html']: '<html></html>', [G + 'k3d/lab-arm.html']: '<html></html>', [G + 'k3d/main.js']: 'export {}',
  [G + 'k3d/vendor/three.min.js']: 'export const THREE = 1', [G + 'k3d/render3d/view3d.js']: 'export const v = 1',
  [G + 'k3d/fonts/bvp-latin-400.woff2']: 'font', [G + 'k3d/CREDITS.md']: 'md'
};
const mapOf = (files) => { const m = { v: 1, g: { 'chien-hon': {} } }; for (const [p, b] of Object.entries(files)) m.g['chien-hon'][p.slice(G.length)] = h10(b); return m; };
const games = (calls) => calls.filter((c) => c.startsWith(G)).map((c) => c.slice(G.length));

test('WARM_ALL: trang + file nó dẫn tới trước, rồi three.min.js trước module 3D, font cuối; bỏ lab/trang phụ/kiểm thử/ảnh bìa', async () => {
  const sw = makeSW({ ...FILES }, mapOf(FILES));
  await sw.warm({ type: 'WARM_ALL', slug: 'chien-hon' });
  const got = games(sw.calls);
  assert.equal(got[0], 'index.html');
  assert.deepEqual(got.slice(1, 5).sort(), ['game.json', 'main.js', 'style.css', 'ui.js']);
  const rest = got.slice(5);
  assert.equal(rest[0], 'k3d/vendor/three.min.js');
  assert.equal(rest[rest.length - 1], 'k3d/fonts/bvp-latin-400.woff2');
  for (const k of ['adv.js', 'k3d/main.js', 'k3d/render3d/view3d.js']) assert.ok(rest.includes(k), k);
  for (const k of ['k3d/index.html', 'k3d/lab-arm.html', 'main.test.js', 'cover.svg', 'k3d/CREDITS.md']) assert.ok(!got.includes(k), k);
  assert.equal(new Set(got).size, got.length, 'không tải file nào hai lần');
  // khung game mở sau đó: lấy từ bộ nhớ, không hỏi mạng
  const n = sw.calls.length;
  assert.equal((await sw.get(G + 'k3d/vendor/three.min.js')).text, FILES[G + 'k3d/vendor/three.min.js']);
  assert.equal(sw.calls.length, n);
});

test('WARM_ALL only:"k3d/" (menu đã hiện): chỉ tải phần 3D; bản cập nhật chỉ tải lại file đổi', async () => {
  const sw = makeSW({ ...FILES }, mapOf(FILES));
  await sw.warm({ type: 'WARM_ALL', slug: 'chien-hon', only: 'k3d/' });
  assert.deepEqual(games(sw.calls).sort(), ['k3d/fonts/bvp-latin-400.woff2', 'k3d/main.js', 'k3d/render3d/view3d.js', 'k3d/vendor/three.min.js']);
  await sw.warm({ type: 'WARM_ALL', slug: 'chien-hon', only: 'k3d/' });
  assert.equal(games(sw.calls).length, 4, 'lần hai: đã có đủ, không tải gì');
  // bản build mới: chỉ view3d.js đổi
  const F2 = { ...FILES, [G + 'k3d/render3d/view3d.js']: 'export const v = 2' };
  Object.assign(sw.files, F2);
  sw.files['/gmap.0123abcd.json'] = JSON.stringify(mapOf(F2));
  sw.files['/games.json'] = JSON.stringify({ version: 'v2', gm: 'gmap.0123abcd.json', games: [] });
  await sw.get('/games.json'); await tick(); await tick();
  sw.calls.length = 0;
  await sw.warm({ type: 'WARM_ALL', slug: 'chien-hon', only: 'k3d/' });
  assert.deepEqual(games(sw.calls), ['k3d/render3d/view3d.js']);
  // only lạ bị bỏ qua (tải cả game như WARM_ALL thường)… nhưng không cho đường dẫn kiểu ../
  sw.calls.length = 0;
  await sw.warm({ type: 'WARM_ALL', slug: 'chien-hon', only: '../' });
  assert.ok(games(sw.calls).includes('index.html'));
});
