// Máy chủ mai mối chơi online (netlify/lib/signal.mjs) + các chỗ nối vào web (hub.js, build, netlify.toml)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handle, memoryStore, newCode, CODE_RE, ROOM_TTL } from '../netlify/lib/signal.mjs';

let ipN = 0;
const ip = () => '10.1.' + (ipN >> 8 & 255) + '.' + (ipN++ & 255);
const mk = () => { const store = memoryStore(); return { store, call: (b, o = {}) => handle(b, store, { ip: ip(), ...o }) }; };

test('mã phòng: 6 ký tự, không có chữ dễ nhầm (I, L, O, 0, 1)', () => {
  for (let i = 0; i < 2000; i++) { const c = newCode(); assert.match(c, CODE_RE); assert.doesNotMatch(c, /[ILO01]/); }
});

test('tạo phòng, vào phòng, đủ người, ghế không trùng', async () => {
  const { call } = mk();
  const h = await call({ a: 'create', slug: 'co-caro', max: 3, name: 'An' });
  assert.match(h.code, CODE_RE); assert.equal(h.seat, 0); assert.match(h.tok, /^[a-f0-9]{32}$/);
  const js = await Promise.all([1, 2, 3].map((i) => call({ a: 'join', code: h.code.toLowerCase(), name: 'K' + i })));
  const seats = js.filter((j) => !j.err).map((j) => j.seat).sort();
  assert.deepEqual(seats, [1, 2]);
  assert.equal(js.filter((j) => j.err === 'full').length, 1);
  assert.equal(js[0].slug, 'co-caro'); assert.equal(js[0].max, 3);
  assert.deepEqual((await call({ a: 'join', code: 'ABCDEF', name: 'x' })).err, 'nf');
});

test('gửi / nhận lời mời theo thứ tự, chỉ chủ phòng ↔ khách, giới hạn cỡ', async () => {
  const { call } = mk();
  const h = await call({ a: 'create', slug: 'co-caro', max: 3, name: 'An' });
  const g1 = await call({ a: 'join', code: h.code, name: 'Bình' });
  const g2 = await call({ a: 'join', code: h.code, name: 'Chi' });
  for (let i = 0; i < 5; i++) assert.deepEqual(await call({ a: 'send', code: h.code, tok: g1.tok, to: 0, d: { i } }), { ok: 1 });
  const p = await call({ a: 'poll', code: h.code, tok: h.tok });
  assert.deepEqual(p.msgs.map((m) => m.d.i), [0, 1, 2, 3, 4]);
  assert.ok(p.msgs.every((m) => m.f === 1));
  assert.deepEqual(p.names, ['An', 'Bình', 'Chi']);
  assert.equal((await call({ a: 'poll', code: h.code, tok: h.tok })).msgs.length, 0);
  assert.equal((await call({ a: 'send', code: h.code, tok: g1.tok, to: 2, d: {} })).err, 'bad'); // khách ↛ khách
  assert.equal((await call({ a: 'send', code: h.code, tok: 'f'.repeat(32), to: 0, d: {} })).err, 'auth');
  assert.equal((await call({ a: 'send', code: h.code, tok: g2.tok, to: 0, d: { s: 'x'.repeat(17000) } })).err, 'bad');
  for (let i = 0; i < 120; i++) await call({ a: 'send', code: h.code, tok: h.tok, to: 2, d: { i } });
  assert.equal((await call({ a: 'send', code: h.code, tok: h.tok, to: 2, d: {} })).err, 'rate'); // hộp thư đầy
});

test('bắt đầu khóa phòng; người cũ vào lại bằng tok; bị mời ra thì không vào lại được', async () => {
  const { call } = mk();
  const h = await call({ a: 'create', slug: 'co-vua', name: 'An' });
  const g = await call({ a: 'join', code: h.code, name: 'Bình' });
  assert.equal((await call({ a: 'start', code: h.code, tok: g.tok })).err, 'auth');
  assert.deepEqual(await call({ a: 'start', code: h.code, tok: h.tok }), { ok: 1 });
  assert.equal((await call({ a: 'join', code: h.code, name: 'muộn' })).err, 'started');
  const back = await call({ a: 'join', code: h.code, tok: g.tok, name: 'Bình 2' });
  assert.equal(back.seat, 1); assert.equal(back.tok, g.tok); assert.equal(back.names[1], 'Bình 2');
  assert.deepEqual(await call({ a: 'leave', code: h.code, tok: h.tok, seat: 1 }), { ok: 1 });
  assert.equal((await call({ a: 'join', code: h.code, tok: g.tok })).err, 'gone');
  assert.equal((await call({ a: 'poll', code: h.code, tok: g.tok })).err, 'gone');
  assert.deepEqual(await call({ a: 'leave', code: h.code, tok: h.tok }), { ok: 1 }); // chủ phòng đóng phòng
  assert.equal((await call({ a: 'poll', code: h.code, tok: h.tok })).err, 'nf');
});

test('khách rời phòng trước khi bắt đầu: ghế trống cho người khác', async () => {
  const { call } = mk();
  const h = await call({ a: 'create', slug: 'co-caro', name: 'An' });
  const g = await call({ a: 'join', code: h.code, name: 'Bình' });
  assert.equal((await call({ a: 'join', code: h.code, name: 'Chi' })).err, 'full');
  await call({ a: 'leave', code: h.code, tok: g.tok });
  assert.equal((await call({ a: 'join', code: h.code, name: 'Chi' })).seat, 1);
});

test('phòng hết hạn sau 2 giờ và được dọn khỏi kho', async () => {
  const { store, call } = mk();
  const t0 = 1_000_000_000_000;
  const h = await call({ a: 'create', slug: 'co-caro', name: 'An' }, { now: t0 });
  await call({ a: 'send', code: h.code, tok: h.tok, to: 0, d: {} }, { now: t0 }).catch(() => {});
  assert.equal((await call({ a: 'poll', code: h.code, tok: h.tok }, { now: t0 + ROOM_TTL - 1000 })).err, undefined);
  assert.equal((await call({ a: 'join', code: h.code, name: 'x' }, { now: t0 + ROOM_TTL + 1 })).err, 'nf');
  // phòng khác hết hạn: lần tạo phòng sau dọn đi (chỉ mục x/)
  const h2 = await call({ a: 'create', slug: 'co-caro', name: 'B' }, { now: t0 });
  await call({ a: 'create', slug: 'co-caro', name: 'C' }, { now: t0 + ROOM_TTL + 5000, sweep: true });
  assert.ok(![...store._map.keys()].some((k) => k.includes(h2.code)), 'phòng cũ đã bị xóa');
});

test('kiểm tra dữ liệu vào và giới hạn tần suất', async () => {
  const { call } = mk();
  assert.equal((await call(null)).err, 'bad');
  assert.equal((await call({ a: 'create', slug: '../x' })).err, 'bad');
  assert.equal((await call({ a: 'poll', code: 'OOOOOO', tok: 'a' })).err, 'bad');
  assert.equal((await call({ a: 'zzz', code: 'ABCDEF' })).err, 'bad');
  const h = await call({ a: 'create', slug: 'co-caro', name: '<b>x</b>\u0000' });
  const j = await call({ a: 'join', code: h.code, name: 'y' });
  assert.ok(!/[<>\u0000]/.test(j.names[0]));
  const store = memoryStore();
  let limited = 0;
  for (let i = 0; i < 600; i++) if ((await handle({ a: 'poll', code: h.code, tok: h.tok }, store, { ip: '9.9.9.9', now: 1 })).err === 'rate') limited++;
  assert.ok(limited > 20, 'một IP gọi dồn dập bị chặn bớt');
});

test('web: Hub.net nạp trễ net.js, build băm net.js, Netlify có thư mục functions, SW không lưu API', () => {
  const hub = readFileSync(new URL('../src/sdk/hub.js', import.meta.url), 'utf8');
  assert.match(hub, /sc\.src = '\.\.\/\.\.\/sdk\/net\.js'/);
  assert.match(hub, /net: net,/);
  const net = readFileSync(new URL('../src/sdk/net.js', import.meta.url), 'utf8');
  assert.match(net, /stun:stun\.l\.google\.com:19302/);
  assert.match(net, /\/\.netlify\/functions\/net/);
  // [w40] TURN duy nhất: Open Relay khoá tĩnh công khai (miễn phí, không tài khoản); có Edge Function chuyển tiếp nhanh
  for (const m of net.matchAll(/turns?:([\w.-]+)/g)) assert.equal(m[1], 'staticauth.openrelay.metered.ca');
  assert.match(net, /'\/api\/rl'/);
  assert.match(readFileSync(new URL('../netlify/edge-functions/rl.mjs', import.meta.url), 'utf8'), /path: '\/api\/rl'/);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
  assert.match(build, /'sdk\/net\.js', 'sdk\/hub\.js'/);
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(toml, /\[functions\]\s*\n\s*directory = "netlify\/functions"/);
  assert.match(toml, /connect-src 'self'/);
  const sw = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /\/\.netlify\//);
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(pkg.dependencies['@netlify/blobs']);
});
