// GameGame – máy chủ "mai mối" (signaling) cho chơi online mỗi người một máy.
// Chỉ giúp hai trình duyệt tìm nhau (trao đổi lời mời/đáp WebRTC); nước đi trong game đi thẳng giữa hai máy (DataChannel).
// Dùng chung cho Netlify Function (netlify/functions/net.mjs, lưu bằng Netlify Blobs) và máy chủ thử trên máy
// (scripts/netdev.mjs, lưu trong bộ nhớ). `store` cần: getWithMetadata(key,{type:'json'}) → {data, etag} | null,
// setJSON(key, value, {onlyIfMatch?, onlyIfNew?}) → {modified}, get(key,{type:'json'}), delete(key), list({prefix}) → {blobs:[{key}]}.
//
// API: POST JSON { a: <hành động>, ... } → JSON
//   create {slug, max, min?, mode?, name}         → {code, tok, seat:0, exp, sl:[null, lid1, lid2…]}
//   join   {code, name, tok?}                      → {seat, tok, slug, max, min, mode, names, started, exp, sl, simple?} | {err}
//          [w44] simple:1 khi chủ web bật công tắc khẩn HUBNET_SIMPLE=1 → máy khách dùng đường w39 (không Edge, không gom sẵn)
//          [w42] sl = mã đường mai mối nhanh của ghế (Edge Function /api/rl): lời mời/đáp WebRTC đi qua máy chủ biên gần (~50 ms)
//          song song với hộp thư ở đây (Function xa, chậm) – đến trước thì dùng trước.
//   send   {code, tok, to, d}                      → {ok:1}            (d: đối tượng ≤ 16 KB, gửi vào hộp thư của ghế `to`)
//   poll   {code, tok}                             → {msgs:[{f, d, k}], names, on, started} | {err}   (k: mã thư – khách bỏ thư trùng)
//   x      {code, tok, out?:[{to, d}], ack?:[k], w?} → {msgs, names, on, started, ok}  [w39] gửi + nhận trong MỘT lần gọi (chuyển tiếp
//          trong trận: ít lượt gọi hơn một nửa, trễ thấp hơn); w = chờ thư mới tối đa w ms (≤ 1500) khi hộp thư đang trống.
//          Thư KHÔNG bị xoá khi đọc: lượt gọi sau gửi ack (các mã k đã nhận) mới xoá → câu trả lời mất giữa đường không làm mất thư.
//   start  {code, tok}                (chủ phòng)  → {ok:1}            (khóa phòng: chỉ người cũ vào lại bằng tok)
//   leave  {code, tok, seat?}         (chủ phòng không có seat = đóng phòng; có seat = mời ghế đó ra) → {ok:1}
// Lỗi: {err: 'bad' | 'nf' (không có phòng / hết hạn) | 'full' | 'started' | 'gone' (ghế đã bị mời ra) | 'auth' | 'busy' | 'rate'}

export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // không có I, L, O, 0, 1 (dễ nhầm)
export const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
export const ROOM_TTL = 2 * 60 * 60 * 1000; // phòng sống 2 giờ (tính từ lần vào phòng gần nhất)
export const MAX_MSG = 16 * 1024;
export const MAX_OUT = 48 * 1024; // [w39] một gói chuyển tiếp (nhiều tin gộp lại) trong 'x'
export const MAX_BODY = 8 * MAX_OUT + 4096;
const MAX_BOX = 120; // tối đa thư chờ trong một hộp thư
const SLUG_RE = /^[a-z0-9-]{1,40}$/;
const TOK_RE = /^[a-f0-9]{32}$/;

function rnd(n) { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return a; }
export function newCode() { const b = rnd(6); let s = ''; for (let i = 0; i < 6; i++) s += ALPHABET[b[i] % ALPHABET.length]; return s; }
function newTok() { return Array.from(rnd(16), (x) => x.toString(16).padStart(2, '0')).join(''); }
// [w42] mã đường mai mối nhanh của từng ghế (qua Edge Function gần người chơi – netlify/lib/relay.mjs): chỉ chủ phòng + người ngồi ghế đó biết
export function newLid() { return Array.from(rnd(18), (x) => (x % 36).toString(36)).join(''); }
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
// [w39] nhớ phòng vài giây trong máy chạy hàm (chỉ cho 'x' – chuyển tiếp liên tục): bớt một lần đọc kho mỗi lượt gọi
const RC = new Map(), RC_TTL = 4000;
function rcGet(code, now) { const e = RC.get(code); return e && now - e.t < RC_TTL && e.room.exp >= now ? e.room : null; }
function rcPut(code, room, now) { if (RC.size > 2000) RC.clear(); RC.set(code, { room, t: now }); }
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
    if (await writeRoom(store, code, cur.room, cur.etag)) { RC.delete(code); return out || { ok: 1 }; }
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  }
  return { err: 'busy' };
}
// [w40] kho của đường chuyển tiếp nhanh (Edge Function, vùng khác) – xoá cùng phòng
let RLS = null;
async function dropRoom(store, code) {
  RC.delete(code);
  if (RLS) { const rl = RLS; rl.list({ prefix: 'l/' + code + '/' }).then(({ blobs }) => Promise.all(blobs.map((b) => rl.delete(b.key).catch(() => {})))).catch(() => {}); }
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
    res = { seat: s, tok: room.seats[s].tok, slug: room.slug, max: room.max, min: room.min, mode: room.mode, exp: room.exp, ...pub(room), ...(room.sl && room.sl[s] ? { sl: room.sl[s] } : {}) };
    return res;
  });
  return out.err ? out : res;
}

async function put(store, code, me, to, d, now) {
  const { blobs } = await store.list({ prefix: box(code, to) });
  if (blobs.length >= MAX_BOX) return { err: 'rate' };
  const key = box(code, to) + now.toString(36).padStart(9, '0') + '-' + (seq = (seq + 1) % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
  await store.setJSON(key, { f: me, d });
  return { ok: 1 };
}
// lấy (đọc + xoá) tối đa 40 thư cũ nhất trong hộp thư; k = phần cuối của khoá – khách dùng để bỏ thư nhận trùng
// (kho có thể liệt kê chậm/trùng giữa hai lượt gọi chạy song song)
const ACK_RE = /^[0-9a-z]{9}-[0-9a-z]{4}$/;
async function take(store, code, me, del = true) {
  const { blobs } = await store.list({ prefix: box(code, me) });
  const keys = blobs.map((b) => b.key).sort().slice(0, 40);
  const got = await Promise.all(keys.map(async (k) => {
    const v = await store.get(k, { type: 'json' }).catch(() => undefined);
    if (v === undefined || v === null) return null; // chưa đọc được (kho nhất quán dần / lỗi): để lại cho lượt sau, không xoá mất thư
    if (del) await store.delete(k).catch(() => {});
    return typeof v === 'object' ? { f: v.f, d: v.d, k: k.slice(k.lastIndexOf('/') + 1) } : null;
  }));
  return got.filter(Boolean);
}

export async function handle(body, store, opts = {}) {
  const now = opts.now || Date.now();
  if (opts.rlStore) RLS = opts.rlStore;
  if (!body || typeof body !== 'object' || typeof body.a !== 'string') return { err: 'bad' };
  const a = body.a;
  if (!['create', 'join', 'send', 'poll', 'start', 'leave', 'x'].includes(a)) return { err: 'bad' };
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
      const room = { v: 1, slug, max, min, mode: cleanMode(body.mode), t: now, exp: now + ROOM_TTL, started: false, seats: [{ tok, name: cleanName(body.name) }], sl: [null] };
      for (let k = 1; k < max; k++) { room.seats.push(null); room.sl.push(newLid()); }
      // mã trùng phòng cũ đã hết hạn: dọn rồi dùng lại
      const old = await store.get(rk(c), { type: 'json' }).catch(() => null);
      if (old && old.exp >= now) continue;
      if (old) await dropRoom(store, c).catch(() => {});
      if (!(await writeRoom(store, c, room))) continue;
      await store.setJSON('x/' + room.exp + '-' + c, 0).catch(() => {});
      return { code: c, tok, seat: 0, exp: room.exp, sl: room.sl, ...(opts.ice ? { ice: opts.ice } : {}), ...(opts.simple ? { simple: 1 } : {}) };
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
        return { ...out, ...(opts.ice ? { ice: opts.ice } : {}), ...(opts.simple ? { simple: 1 } : {}) }; // [w44] simple: công tắc khẩn (HUBNET_SIMPLE)
      }
      await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
    }
    return { err: 'busy' };
  }

  let room = a === 'x' ? rcGet(code, now) : null;
  if (!room) { const cur = await readRoom(store, code, now); if (!cur) { RC.delete(code); return { err: 'nf' }; } room = cur.room; rcPut(code, room, now); }
  const me = seatOf(room, body.tok);
  if (me < 0) return { err: body.tok && room.gone && room.gone.includes(body.tok) ? 'gone' : 'auth' };

  if (a === 'send') {
    const to = body.to | 0;
    if (to < 0 || to >= room.max || to === me || !room.seats[to]) return { err: 'bad' };
    // chỉ cho chủ phòng ↔ khách (hình sao)
    if (me !== 0 && to !== 0) return { err: 'bad' };
    if (!body.d || typeof body.d !== 'object') return { err: 'bad' };
    const s = JSON.stringify(body.d);
    if (s.length > MAX_MSG) return { err: 'bad' };
    return put(store, code, me, to, body.d, now);
  }
  const hs = me === 0 && room.sl ? { sl: room.sl } : {}; // [w42] chủ phòng: mã đường mai mối nhanh của các ghế
  if (a === 'poll') return { msgs: await take(store, code, me), ...pub(room), ...hs };
  if (a === 'x') {
    const out = Array.isArray(body.out) ? body.out.slice(0, 8) : [];
    for (const o of out) {
      const to = o && o.to | 0;
      if (!o || to < 0 || to >= room.max || to === me || !room.seats[to] || (me !== 0 && to !== 0) || !o.d || typeof o.d !== 'object') return { err: 'bad' };
      if (JSON.stringify(o.d).length > MAX_OUT) return { err: 'bad' };
    }
    const ack = (Array.isArray(body.ack) ? body.ack.slice(0, 120) : []).filter((k) => typeof k === 'string' && ACK_RE.test(k));
    // xoá thư đã nhận + gửi, song song; rồi đọc hộp thư của mình (thư mình vừa gửi nằm ở hộp thư người khác)
    const [res] = await Promise.all([Promise.all(out.map((o) => put(store, code, me, o.to | 0, o.d, now))), Promise.all(ack.map((k) => store.delete(box(code, me) + k).catch(() => {})))]);
    let msgs = await take(store, code, me, false);
    const w = Math.min(1500, Math.max(0, body.w | 0)), end = Date.now() + w, step = opts.waitStep || 120;
    while (!msgs.length && w && Date.now() + step < end) { await new Promise((r) => setTimeout(r, step)); msgs = await take(store, code, me, false); }
    const bad = res.find((r) => r.err);
    return { msgs, ...pub(room), ...hs, ok: res.length - (bad ? 1 : 0), ...(bad ? { werr: bad.err } : {}) };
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
      if (x) { if (r.started) (r.gone = r.gone || []).push(x.tok); r.seats[s] = null; if (r.sl) r.sl[s] = newLid(); } // ghế trống: mã mai mối mới (người cũ không giả được thư của người sau)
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
    async getWithMetadata(k, o = {}) { const e = m.get(k); if (!e) return null; if (o.etag && o.etag === e.etag) return { data: null, etag: e.etag, metadata: {} }; return { data: clone(e.v), etag: e.etag, metadata: {} }; },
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
