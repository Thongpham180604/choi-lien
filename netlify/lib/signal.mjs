// GameGame – máy chủ "mai mối" (signaling) cho chơi online mỗi người một máy.
// Chỉ giúp hai trình duyệt tìm nhau (trao đổi lời mời/đáp WebRTC); nước đi trong game đi thẳng giữa hai máy (DataChannel).
// Dùng chung cho Netlify Function (netlify/functions/net.mjs, lưu bằng Netlify Blobs) và máy chủ thử trên máy
// (scripts/netdev.mjs, lưu trong bộ nhớ). `store` cần: getWithMetadata(key,{type:'json'}) → {data, etag} | null,
// setJSON(key, value, {onlyIfMatch?, onlyIfNew?}) → {modified}, get(key,{type:'json'}), delete(key), list({prefix}) → {blobs:[{key}]}.
//
// API: POST JSON { a: <hành động>, ... } → JSON
//   create {slug, max, min?, mode?, name}         → {code, tok, seat:0, exp}
//   join   {code, name, tok?}                      → {seat, tok, slug, max, min, mode, names, started, exp} | {err}
//   send   {code, tok, to, d}                      → {ok:1}            (d: đối tượng ≤ 16 KB, gửi vào hộp thư của ghế `to`)
//   poll   {code, tok}                             → {msgs:[{f, d}], names, on, started} | {err}
//   start  {code, tok}                (chủ phòng)  → {ok:1}            (khóa phòng: chỉ người cũ vào lại bằng tok)
//   leave  {code, tok, seat?}         (chủ phòng không có seat = đóng phòng; có seat = mời ghế đó ra) → {ok:1}
// Lỗi: {err: 'bad' | 'nf' (không có phòng / hết hạn) | 'full' | 'started' | 'gone' (ghế đã bị mời ra) | 'auth' | 'busy' | 'rate'}

export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // không có I, L, O, 0, 1 (dễ nhầm)
export const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
export const ROOM_TTL = 2 * 60 * 60 * 1000; // phòng sống 2 giờ (tính từ lần vào phòng gần nhất)
export const MAX_MSG = 16 * 1024;
const MAX_BOX = 120; // tối đa thư chờ trong một hộp thư
const SLUG_RE = /^[a-z0-9-]{1,40}$/;
const TOK_RE = /^[a-f0-9]{32}$/;

function rnd(n) { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return a; }
export function newCode() { const b = rnd(6); let s = ''; for (let i = 0; i < 6; i++) s += ALPHABET[b[i] % ALPHABET.length]; return s; }
function newTok() { return Array.from(rnd(16), (x) => x.toString(16).padStart(2, '0')).join(''); }
function cleanName(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Người chơi'; }
function cleanMode(s) { return s == null ? '' : String(s).replace(/[^\w.-]/g, '').slice(0, 24); }

// Giới hạn tần suất theo IP (trong bộ nhớ của từng máy chạy hàm – nỗ lực tốt nhất, đủ chặn vòng lặp lỗi / spam đơn giản)
const buckets = new Map();
export function rateOk(ip, cost = 1, now = Date.now()) {
  if (!ip) return true;
  let b = buckets.get(ip);
  if (!b) { if (buckets.size > 5000) buckets.clear(); b = { t: now, v: 0 }; buckets.set(ip, b); }
  b.v = Math.max(0, b.v - ((now - b.t) / 1000) * 40); b.t = now; // hồi 40 lượt/giây, tối đa 400 lượt dồn (chuyển tiếp qua máy chủ + nhiều máy chung một mạng)
  if (b.v + cost > 400) return false;
  b.v += cost; return true;
}

const rk = (code) => 'r/' + code;
const box = (code, seat) => 'm/' + code + '/' + seat + '/';
let seq = 0;

async function readRoom(store, code, now) {
  const r = await store.getWithMetadata(rk(code), { type: 'json' });
  if (!r || !r.data) return null;
  if (r.data.exp < now) { await dropRoom(store, code).catch(() => {}); return null; }
  return { room: r.data, etag: r.etag };
}
async function writeRoom(store, code, room, etag) {
  const res = await store.setJSON(rk(code), room, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
  return !!(res && res.modified !== false);
}
// đổi phòng an toàn khi nhiều người cùng ghi (so ETag, thử lại)
async function mutate(store, code, now, fn) {
  for (let i = 0; i < 6; i++) {
    const cur = await readRoom(store, code, now);
    if (!cur) return { err: 'nf' };
    const out = fn(cur.room);
    if (out && out.err) return out;
    if (await writeRoom(store, code, cur.room, cur.etag)) return out || { ok: 1 };
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  }
  return { err: 'busy' };
}
async function dropRoom(store, code) {
  const { blobs } = await store.list({ prefix: 'm/' + code + '/' });
  await Promise.all(blobs.map((b) => store.delete(b.key)));
  await store.delete(rk(code));
}
// dọn phòng hết hạn: chỉ mục x/<hạn>-<mã>
async function sweep(store, now, limit = 15) {
  const { blobs } = await store.list({ prefix: 'x/' });
  let n = 0;
  for (const b of blobs) {
    const m = /^x\/(\d+)-([A-Z2-9]{6})$/.exec(b.key);
    if (!m) { await store.delete(b.key); continue; }
    if (+m[1] >= now) continue;
    const cur = await store.get(rk(m[2]), { type: 'json' }).catch(() => null);
    if (!cur || cur.exp < now) await dropRoom(store, m[2]).catch(() => {});
    await store.delete(b.key);
    if (++n >= limit) break;
  }
  return n;
}
function seatOf(room, tok) { return typeof tok === 'string' && TOK_RE.test(tok) ? room.seats.findIndex((s) => s && s.tok === tok) : -1; }
function pub(room) { return { names: room.seats.map((s) => (s ? s.name : null)), on: room.seats.map((s) => !!s), started: !!room.started }; }

async function joinOnce(store, code, body, now) {
  let res = null;
  const out = await mutate(store, code, now, (room) => {
    let s = seatOf(room, body.tok);
    if (s < 0 && body.tok && room.gone && room.gone.includes(body.tok)) return { err: 'gone' };
    if (s < 0) {
      if (room.started) return { err: 'started' };
      s = room.seats.findIndex((x, i) => i > 0 && !x);
      if (s < 0) return { err: 'full' };
      room.seats[s] = { tok: newTok(), name: cleanName(body.name) };
    } else if (body.name) room.seats[s].name = cleanName(body.name);
    room.exp = Math.max(room.exp, now + ROOM_TTL);
    res = { seat: s, tok: room.seats[s].tok, slug: room.slug, max: room.max, min: room.min, mode: room.mode, exp: room.exp, ...pub(room) };
    return res;
  });
  return out.err ? out : res;
}

export async function handle(body, store, opts = {}) {
  const now = opts.now || Date.now();
  if (!body || typeof body !== 'object' || typeof body.a !== 'string') return { err: 'bad' };
  const a = body.a;
  if (!['create', 'join', 'send', 'poll', 'start', 'leave'].includes(a)) return { err: 'bad' };
  if (!rateOk(opts.ip, a === 'create' ? 10 : 1, now)) return { err: 'rate' };
  const code = typeof body.code === 'string' ? body.code.toUpperCase() : '';
  if (a !== 'create' && !CODE_RE.test(code)) return { err: 'bad' };

  if (a === 'create') {
    const max = Math.max(2, Math.min(8, body.max | 0 || 2)), min = Math.max(2, Math.min(max, body.min | 0 || 2));
    const slug = String(body.slug || '');
    if (!SLUG_RE.test(slug)) return { err: 'bad' };
    if (Math.random() < 0.15 || opts.sweep) await sweep(store, now).catch(() => {});
    const tok = newTok();
    for (let i = 0; i < 8; i++) {
      const c = newCode();
      const room = { v: 1, slug, max, min, mode: cleanMode(body.mode), t: now, exp: now + ROOM_TTL, started: false, seats: [{ tok, name: cleanName(body.name) }] };
      for (let k = 1; k < max; k++) room.seats.push(null);
      // mã trùng phòng cũ đã hết hạn: dọn rồi dùng lại
      const old = await store.get(rk(c), { type: 'json' }).catch(() => null);
      if (old && old.exp >= now) continue;
      if (old) await dropRoom(store, c).catch(() => {});
      if (!(await writeRoom(store, c, room))) continue;
      await store.setJSON('x/' + room.exp + '-' + c, 0).catch(() => {});
      return { code: c, tok, seat: 0, exp: room.exp, ...(opts.ice ? { ice: opts.ice } : {}) };
    }
    return { err: 'busy' };
  }

  if (a === 'join') {
    // ghi có điều kiện (ETag) + đọc lại kiểm tra: hai người cùng vào một lúc không bao giờ nhận trùng ghế
    for (let tries = 0; tries < 5; tries++) {
      const out = await joinOnce(store, code, body, now);
      if (out.err) return out;
      const chk = await store.get(rk(code), { type: 'json' }).catch(() => null);
      if (chk && chk.seats[out.seat] && chk.seats[out.seat].tok === out.tok) {
        await store.setJSON('x/' + out.exp + '-' + code, 0).catch(() => {});
        return opts.ice ? { ...out, ice: opts.ice } : out;
      }
      await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
    }
    return { err: 'busy' };
  }

  const cur = await readRoom(store, code, now);
  if (!cur) return { err: 'nf' };
  const room = cur.room, me = seatOf(room, body.tok);
  if (me < 0) return { err: body.tok && room.gone && room.gone.includes(body.tok) ? 'gone' : 'auth' };

  if (a === 'send') {
    const to = body.to | 0;
    if (to < 0 || to >= room.max || to === me || !room.seats[to]) return { err: 'bad' };
    // chỉ cho chủ phòng ↔ khách (hình sao)
    if (me !== 0 && to !== 0) return { err: 'bad' };
    if (!body.d || typeof body.d !== 'object') return { err: 'bad' };
    const s = JSON.stringify(body.d);
    if (s.length > MAX_MSG) return { err: 'bad' };
    const { blobs } = await store.list({ prefix: box(code, to) });
    if (blobs.length >= MAX_BOX) return { err: 'rate' };
    const key = box(code, to) + now.toString(36).padStart(9, '0') + '-' + (seq = (seq + 1) % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
    await store.setJSON(key, { f: me, d: body.d });
    return { ok: 1 };
  }
  if (a === 'poll') {
    const { blobs } = await store.list({ prefix: box(code, me) });
    const keys = blobs.map((b) => b.key).sort().slice(0, 40);
    const got = await Promise.all(keys.map((k) => store.get(k, { type: 'json' }).catch(() => null)));
    await Promise.all(keys.map((k) => store.delete(k).catch(() => {})));
    return { msgs: got.filter(Boolean), ...pub(room) };
  }
  if (a === 'start') {
    if (me !== 0) return { err: 'auth' };
    return mutate(store, code, now, (r) => { r.started = true; });
  }
  if (a === 'leave') {
    if (me === 0 && body.seat == null) { await dropRoom(store, code); return { ok: 1 }; }
    const s = me === 0 ? body.seat | 0 : me;
    if (s <= 0 || s >= room.max) return { err: 'bad' };
    const out = await mutate(store, code, now, (r) => {
      const x = r.seats[s];
      if (x) { if (r.started) (r.gone = r.gone || []).push(x.tok); r.seats[s] = null; }
    });
    if (!out.err) {
      const { blobs } = await store.list({ prefix: box(code, s) });
      await Promise.all(blobs.map((b) => store.delete(b.key).catch(() => {})));
    }
    return out;
  }
  return { err: 'bad' };
}

// Kho trong bộ nhớ (máy chủ thử + kiểm thử), cùng giao diện tối thiểu với Netlify Blobs
export function memoryStore() {
  const m = new Map(); let n = 0;
  const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  return {
    _map: m,
    async get(k) { const e = m.get(k); return e ? clone(e.v) : null; },
    async getWithMetadata(k) { const e = m.get(k); return e ? { data: clone(e.v), etag: e.etag, metadata: {} } : null; },
    async setJSON(k, v, o = {}) {
      const e = m.get(k);
      if (o.onlyIfNew && e) return { modified: false };
      if (o.onlyIfMatch && (!e || e.etag !== o.onlyIfMatch)) return { modified: false };
      const etag = '"' + (++n) + '"'; m.set(k, { v: clone(v), etag }); return { modified: true, etag };
    },
    async delete(k) { m.delete(k); },
    async list({ prefix = '' } = {}) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, etag: m.get(key).etag })) }; }
  };
}
