// [w40] Chuyển tiếp nhanh qua Netlify Edge Functions (chạy ở máy chủ biên gần người chơi – Việt Nam → Singapore) + Netlify Blobs
// đặt ở vùng ap-southeast-1. Dùng chung cho netlify/edge-functions/rl.mjs (Deno) và máy chủ thử scripts/netdev.mjs (Node).
//
// Vì sao: chuyển tiếp cũ ('x' trong signal.mjs) chạy ở Netlify Function Ohio (gói miễn phí không đổi được vùng) – mỗi tin đi
// Việt Nam → Mỹ → Việt Nam, cộng 3–5 lượt đọc/ghi kho (liệt kê hộp thư, ghi, xoá…) → ping 1,5–3,5 giây. Ở đây:
//   · mỗi chiều của một đường nối là MỘT blob (khoá l/<MÃ>/<lid>/<h|g>), chỉ một máy ghi: {w, s, a, m:[[q, chuỗi]…], hb, ha, x, t}
//     s = số thứ tự tin cuối đã lưu, a = bên này đã nhận tới tin số a của bên kia, m = các tin bên kia CHƯA xác nhận;
//   · gửi (POST {op:'s'}): đọc song song blob của mình + của bên kia → bỏ tin bên kia đã nhận, nối tin mới (bỏ trùng theo số) →
//     ghi có điều kiện (ETag) → trả luôn tin mới của bên kia (nhận kèm, không tốn lượt gọi riêng);
//   · nhận (POST {op:'r'}): luồng trả về liên tục (NDJSON) – máy biên đọc blob của bên kia mỗi ~45 ms (đọc có điều kiện ETag:
//     không đổi thì không tải lại), có gì mới đẩy xuống ngay; luồng dài STREAM_MS rồi đóng, máy khách mở luồng mới trước khi luồng cũ hết.
//     Không đọc được luồng (trình duyệt cũ / proxy gom dữ liệu) → {op:'r', lp:1}: trả ngay khi có tin mới hoặc sau LP_MS (long-poll).
//   · đo ping thật: hb/ha nằm NGOÀI hàng đợi tin (không bị tin đang chờ làm chậm) – máy A ghi hb = giờ của nó, B thấy thì ghi ha = hb.
// Quyền: lid là mã ngẫu nhiên ≥ 10 ký tự chỉ hai máy biết (trao qua máy chủ mai mối có xác thực). Máy chủ mai mối xoá l/<MÃ>/ khi đóng phòng.
// store cần: getWithMetadata(key, {type:'json', etag?}) → {data|null (304), etag} | null, setJSON(key, v, {onlyIfMatch?|onlyIfNew?}) → {modified}.

export const RL_CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
export const RL_LID = /^[a-z0-9]{10,24}$/;
export const RL_MAX_BODY = 96 * 1024;      // một lần gửi
export const RL_MAX_BLOB = 640 * 1024;     // tin chưa được xác nhận của một chiều (bên kia im quá lâu → báo đầy, máy khách đổi đường)
// [w42] luồng ngắn hơn + đọc dày hơn (7 s/45 ms → 4,5 s/25 ms: cùng ~180 lần đọc mỗi luồng – vẫn trong giới hạn CPU 50 ms; tin mới
// tới chậm nhất ~25 ms thay ~45 ms); bên kia im > 2 s thì đọc thưa dần (tới 90 ms) cho đỡ tốn, có tin là dày lại ngay.
// Cùng một máy biên phục vụ cả hai người: lượt gửi đánh thức luồng nhận NGAY (không chờ lượt đọc kho tiếp theo).
export const STREAM_MS = 4500;
export const LP_MS = 1500;
export const STEP_MS = 25;
export const STEP_IDLE = 90;
export const rlKey = (code, lid, side) => 'l/' + code + '/' + lid + '/' + side;
const other = (s) => (s === 'h' ? 'g' : 'h');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// bản nhớ trong máy chạy (cùng một máy biên phục vụ cả hai người → thấy tin ngay, không chờ lượt đọc kho tiếp theo)
const MEM = new Map(), WAKE = new Map();
function memPut(k, v, etag) {
  if (MEM.size > 4000) MEM.clear();
  const o = MEM.get(k); if (!o || o.v.w < v.w) MEM.set(k, { v, etag, t: Date.now() });
  const ws = WAKE.get(k); if (ws) { WAKE.delete(k); for (const f of ws) f(); } // luồng nhận đang chờ khoá này → đẩy xuống ngay
}
function memGet(k, maxAge = 30000) { const o = MEM.get(k); return o && Date.now() - o.t < maxAge ? o : null; }
// ngủ tối đa ms, dậy sớm khi khoá k vừa được ghi trong máy này
function nap(k, ms) {
  return new Promise((res) => {
    let set = WAKE.get(k); if (!set) { if (WAKE.size > 4000) WAKE.clear(); set = new Set(); WAKE.set(k, set); }
    const f = () => { clearTimeout(tm); set.delete(f); res(); };
    const tm = setTimeout(f, ms); set.add(f);
  });
}

const buckets = new Map();
function rate(ip, cost, now) {
  if (!ip) return true;
  let b = buckets.get(ip); if (!b) { if (buckets.size > 5000) buckets.clear(); b = { t: now, v: 0 }; buckets.set(ip, b); }
  b.v = Math.max(0, b.v - ((now - b.t) / 1000) * 60); b.t = now; // 60 lượt/giây hồi, dồn tối đa 600 (nhiều máy chung một mạng)
  if (b.v + cost > 600) return false; b.v += cost; return true;
}
function check(b) {
  if (!b || typeof b !== 'object') return null;
  const code = typeof b.c === 'string' ? b.c.toUpperCase() : '', lid = typeof b.l === 'string' ? b.l : '', side = b.s;
  if (!RL_CODE.test(code) || !RL_LID.test(lid) || (side !== 'h' && side !== 'g')) return null;
  return { code, lid, side, me: rlKey(code, lid, side), oth: rlKey(code, lid, other(side)) };
}
// [w44] mỗi lượt đọc/ghi kho có hạn giờ: thư viện @netlify/blobs tự thử lại lỗi 429/5xx/mạng SAU 5 GIÂY (tới 5 lần) – trên Edge Function
// thật một lần ghi đôi khi mất 5–12 s (lỗi 501 tạm ~5 % lần ghi, diễn đàn Netlify). Chờ như thế thì lời gửi treo, luồng nhận đứng →
// máy khách tưởng chết. Quá hạn → báo lỗi ngay ('store'), máy khách gửi lại (máy chủ bỏ trùng theo số; lượt ghi trễ là ghi có điều
// kiện ETag nên không ghi đè bản mới hơn).
export const OP_MS = 1500;
export class StoreSlow extends Error { constructor() { super('store slow'); this.name = 'StoreSlow'; } }
function timed(p, ms) {
  let tm; const to = new Promise((_, rej) => { tm = setTimeout(() => rej(new StoreSlow()), ms); });
  p.catch(() => {}); // lượt chạy trễ (thư viện vẫn đang thử lại) không được thành lỗi không ai bắt
  return Promise.race([p, to]).finally(() => clearTimeout(tm));
}
async function read(store, k, etag, ms) {
  const r = await timed(Promise.resolve().then(() => store.getWithMetadata(k, etag ? { type: 'json', etag } : { type: 'json' })), ms || OP_MS);
  if (!r) return null;
  return { v: r.data, etag: r.etag };
}
// phần của bên kia gửi cho máy khách: tin số > a (máy khách đã nhận tới a) + ack/hb/ha/x
function view(o, a) {
  if (!o) return { m: [], a: 0 };
  const out = { m: [], a: o.a | 0 };
  for (const x of o.m || []) if (x[0] > a) out.m.push(x);
  if (o.hb) out.hb = o.hb; if (o.ha) out.ha = o.ha; if (o.x) out.x = 1; out.t = o.t || 0;
  return out;
}

// gửi: {op:'s', c, l, s, q:[[số, chuỗi]…], a, hb?, ha?, x?} → {ok, s (đã lưu tới), ...view(bên kia)}
export async function relaySend(body, store, opts = {}) {
  const now = opts.now || Date.now(), K = check(body);
  if (!K) return { err: 'bad' };
  if (!rate(opts.ip, 1, now)) return { err: 'rate' };
  const q = Array.isArray(body.q) ? body.q : [];
  for (const x of q) if (!Array.isArray(x) || typeof x[0] !== 'number' || typeof x[1] !== 'string') return { err: 'bad' };
  const a = Math.max(0, +body.a || 0);
  for (let tries = 0; tries < 5; tries++) {
    // [w42] đường nóng: máy biên này vừa ghi blob của mình (≤ 10 s) → dùng luôn bản nhớ + ETag (ghi có điều kiện: máy khác đã ghi
    // chen vào thì ETag lệch → lượt sau đọc kho như cũ); blob bên kia trong bộ nhớ ≤ 1,5 s → không đọc lại (chỉ dùng để bỏ tin đã
    // xác nhận + gửi kèm – cũ một chút cũng an toàn). Hai lần đọc kho → 0, chỉ còn một lần ghi.
    const mc = tries === 0 ? memGet(K.me, 10000) : null, oc = tries === 0 && mc ? memGet(K.oth, 1500) : null;
    const [mine, oth] = await Promise.all([mc && mc.etag ? { v: mc.v, etag: mc.etag } : read(store, K.me, null, opts.opMs), oc ? { v: oc.v, etag: oc.etag } : read(store, K.oth, null, opts.opMs)]);
    const o = mine && mine.v ? mine.v : { w: 0, s: 0, a: 0, m: [] };
    const ackd = oth && oth.v ? oth.v.a | 0 : 0;
    let m = (o.m || []).filter((x) => x[0] > ackd), s = o.s | 0;
    if (s < ackd) s = ackd; // an toàn
    for (const x of q) { if (x[0] === s + 1) { m.push([x[0], x[1]]); s = x[0]; } } // trùng (gửi lại) → bỏ; hở số → máy khách gửi lại từ s
    const nv = { w: (o.w | 0) + 1, s, a: Math.max(o.a | 0, a), m, t: now };
    if (body.hb) nv.hb = +body.hb || 0; else if (o.hb) nv.hb = o.hb;
    if (body.ha) nv.ha = +body.ha || 0; else if (o.ha) nv.ha = o.ha;
    if (body.x || o.x) nv.x = 1;
    if (JSON.stringify(nv).length > RL_MAX_BLOB) return { err: 'full' };
    const res = await timed(Promise.resolve().then(() => store.setJSON(K.me, nv, mine ? { onlyIfMatch: mine.etag } : { onlyIfNew: true })), opts.opMs || OP_MS);
    if (res && res.modified === false) { await sleep(5 + Math.random() * 25); continue; } // lượt gửi khác của chính máy này chen vào → đọc lại
    memPut(K.me, nv, res && res.etag);
    let ov = oth && oth.v; const mo = memGet(K.oth); if (mo && (!ov || mo.v.w > ov.w)) ov = mo.v;
    return { ok: 1, s, ...view(ov, a) };
  }
  return { err: 'busy' };
}

// nhận: {op:'r', c, l, s, a, lp?} – write(chuỗi) đẩy một dòng xuống máy khách; trả về khi xong (luồng đóng)
export async function relayRecv(body, store, write, opts = {}) {
  const K = check(body); const t0 = Date.now();
  if (!K) { write(JSON.stringify({ err: 'bad' }) + '\n'); return; }
  if (!rate(opts.ip, 1, t0)) { write(JSON.stringify({ err: 'rate' }) + '\n'); return; }
  const lp = !!body.lp, dur = Math.min(opts.streamMs || STREAM_MS, lp ? (opts.lpMs || LP_MS) : 1e9);
  // bước đọc: máy khách xin thưa hơn (đường mai mối: st 60) – không cho dày hơn mặc định
  const step = Math.max(opts.step || STEP_MS, Math.min(200, +body.st || 0)), idle = Math.max(step, opts.stepIdle || STEP_IDLE);
  let a = Math.max(0, +body.a || 0), etag = null, cur = null, sentW = -1, lastOut = 0, ka = 0, lastNew = Date.now();
  if (!lp) write(JSON.stringify({ hi: 1, d: dur }) + '\n'); // dòng đầu ngay: máy khách biết luồng chạy được (không bị gom)
  while (Date.now() - t0 < dur) {
    if (opts.signal && opts.signal.aborted) return;
    try {
      const r = await read(store, K.oth, etag, opts.opMs);
      if (r && r.v) { cur = r.v; etag = r.etag; } else if (!r) { cur = null; etag = null; }
    } catch (e) {
      if (lp) { write(JSON.stringify({ err: 'store' }) + '\n'); return; }
      // [w44] kho lỗi/chậm: báo máy khách (đếm lỗi – hỏng mãi thì đổi đường) nhưng vẫn giữ luồng
      if (Date.now() - lastOut > 1000) { write('{"se":1}\n'); lastOut = Date.now(); }
      await sleep(step * 3); continue;
    }
    const mo = memGet(K.oth); if (mo && (!cur || mo.v.w > cur.w)) cur = mo.v;
    if (cur && cur.w !== sentW && (!lp || view(cur, a).m.length)) { // long-poll: chỉ trả khi có tin mới (hoặc hết giờ)
      const v = view(cur, a); sentW = cur.w;
      if (v.m.length) a = v.m[v.m.length - 1][0];
      write(JSON.stringify(v) + '\n'); lastOut = lastNew = Date.now();
      if (lp && v.m.length) return;
    } else if (!lp && Date.now() - lastOut > 2000) { write('{"k":' + (++ka) + '}\n'); lastOut = Date.now(); } // giữ luồng (máy khách biết còn sống)
    await nap(K.oth, Date.now() - lastNew > 2000 ? idle : step);
  }
  if (lp) write(JSON.stringify(view(cur, a)) + '\n');
}

// [w44] lời hỏi {op:'p'}: trước đây chỉ trả "có" mà KHÔNG đụng kho – kho hỏng trên Edge (MissingBlobsEnvironmentError, vùng không
// hỗ trợ, BlobsConsistencyError, 429…) thì máy khách vẫn chọn đường nhanh rồi kẹt 12 s+. Giờ đọc thử một khoá (có hạn giờ): bl = 1
// kho dùng được, bl = 0 → máy khách không dùng Edge (mai mối + chuyển tiếp qua Function như bản w39). Nhớ kết quả trong máy biên.
let probeC = null;
export async function relayProbe(store, opts = {}) {
  const base = { ok: 1, v: 3, rg: opts.region || '' };
  if (opts.off) return { ok: 0, v: 3, off: 1 };
  if (opts.old) return { ok: 1, v: 2, rg: base.rg };
  if (!store) return { ...base, bl: 0, be: opts.storeErr || 'env' };
  const now = Date.now();
  if (probeC && now < probeC.exp) return { ...base, ...probeC.r };
  const t0 = Date.now(); let r;
  try { await read(store, 'p/probe', null, opts.probeMs || 1500); r = { bl: 1, bms: Date.now() - t0 }; }
  catch (e) { r = { bl: 0, be: e && e.name === 'StoreSlow' ? 'slow' : String((e && e.name) || 'err').slice(0, 40) }; }
  probeC = { r, exp: now + (r.bl ? 30000 : 8000) };
  return { ...base, ...r };
}
export function _probeReset() { probeC = null; }

// HTTP chung (Request → Response) cho Edge Function; netdev dùng relaySend/relayRecv trực tiếp
export async function relayHttp(req, store, opts = {}) {
  const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (req.method !== 'POST') return new Response('{"err":"bad"}', { status: 405, headers: head });
  const text = await req.text();
  if (text.length > RL_MAX_BODY) return new Response('{"err":"bad"}', { status: 413, headers: head });
  let body; try { body = JSON.parse(text); } catch { return new Response('{"err":"bad"}', { status: 400, headers: head }); }
  if (body && body.op === 'p') { // máy khách hỏi: có đường nhanh không (+ [w42] TURN gần, nếu chủ web bật – netlify/lib/ice.mjs)
    const [ice, pr] = await Promise.all([opts.ice ? opts.ice().catch(() => null) : null, relayProbe(store, opts)]);
    return new Response(JSON.stringify({ ...pr, ...(ice ? { ice } : {}) }), { headers: head });
  }
  if (!store || opts.off) return new Response('{"err":"store"}', { status: 503, headers: head }); // [w44] kho không mở được / tắt Edge
  if (body && body.op === 's') {
    try { return new Response(JSON.stringify(await relaySend(body, store, opts)), { headers: head }); }
    catch (e) { return new Response(e && e.name === 'StoreSlow' ? '{"err":"store"}' : '{"err":"server"}', { status: 503, headers: head }); }
  }
  if (body && body.op === 'r') {
    const enc = new TextEncoder(); let ctl; const ac = new AbortController();
    const stream = new ReadableStream({
      start(c) { ctl = c; relayRecv(body, store, (s) => { try { ctl.enqueue(enc.encode(s)); } catch (e) { ac.abort(); } }, { ...opts, signal: ac.signal }).catch(() => {}).finally(() => { try { ctl.close(); } catch (e) { /* */ } }); },
      cancel() { ac.abort(); }
    });
    return new Response(stream, { headers: { ...head, 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no' } });
  }
  return new Response('{"err":"bad"}', { status: 400, headers: head });
}
