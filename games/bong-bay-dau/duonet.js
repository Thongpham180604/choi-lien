// Khung "đấu đôi" – phần online thuần (không đụng DOM → kiểm thử được trong node). Dùng chung, giống hệt nhau ở mọi game nhóm duo.
// Chủ phòng chạy mô phỏng (G.step) với điều khiển của cả hai máy và là nguồn sự thật:
//  · máy khách gửi điều khiển từng nhịp 1/60 s (đánh số q, gộp 2 nhịp/gói); chủ phòng xếp hàng và áp đúng một nhịp mỗi bước;
//  · chủ phòng gửi ảnh chụp trạng thái ~30 lần/giây, chỉ phần thay đổi so với ảnh trước (kênh tin cậy, đúng thứ tự);
//  · máy khách dựng lại trạng thái từ ảnh chụp + chạy lại các nhịp của mình chưa được xác nhận (dự đoán) → điều khiển không trễ;
//    phần lệch khi khớp lại được làm mượt dần (vị trí/góc) thay vì giật;
//  · hiệu ứng (tiếng, hạt, chữ, rung) ghi ở chủ phòng rồi phát lại ở máy khách.
export const TICK = 1 / 60;
export const SNAP_MS = 33;           // chủ phòng: ~30 ảnh chụp/giây
export const SEND_EVERY = 2;         // khách: 1 gói điều khiển mỗi 2 nhịp (30 gói/giây)
export const QMAX = 8;
export const PRED_MAX = 90;          // khách chạy lại tối đa 90 nhịp (1,5 s – [w39] đủ cho đường qua máy chủ) – cũ hơn là gói đã mất (rớt mạng) → không đoán xa               // hàng chờ điều khiển ở chủ phòng: dài hơn thì bỏ bớt nhịp cũ (giữ lại phím vừa bấm)
export const KEEP = ['a', 'lv'];     // khoá trỏ tới dữ liệu tĩnh (đấu trường/màn) – máy khách tự dựng bằng newRound
export const LOCAL = ['view', 'ox']; // trạng thái riêng của phần vẽ (camera…) – không gửi, giữ nguyên ở mỗi máy
export const SKIP = ['mem'];         // bộ nhớ AI – mỗi máy tự giữ

// ---------- số ----------
// trạng thái gửi đủ độ chính xác (JSON giữ nguyên số thực) → máy khách mô phỏng lại khớp đúng từng nhịp với chủ phòng;
// chỉ hiệu ứng mới làm tròn cho gọn
const q3 = (v) => (Number.isInteger(v) ? v : Math.round(v * 1000) / 1000);
const exact = (v) => v;
const isObj = (v) => v !== null && typeof v === 'object';

// ---------- mã hoá trạng thái → cây JSON ----------
// hàm sinh số ngẫu nhiên có trạng thái f.s → {$g:s}; mảng có kiểu → {$t, d}; đối tượng dùng chung → {$r:'đường/dẫn'}
export function enc(S, o = {}) {
  const skipTop = new Set([...(o.keep || KEEP), ...(o.local || LOCAL)]), skip = new Set(o.skip || SKIP), seen = new Map();
  function walk(v, path, top) {
    if (typeof v === 'number') return isFinite(v) ? (Object.is(v, -0) ? { $z: 1 } : exact(v)) : (v > 0 ? 1e9 : v < 0 ? -1e9 : 0); // -0 giữ dấu (atan2…)
    if (typeof v === 'function') return typeof v.s === 'number' ? { $g: v.s } : undefined;
    if (!isObj(v)) return v;
    if (seen.has(v)) return { $r: seen.get(v) };
    seen.set(v, path);
    if (ArrayBuffer.isView(v)) { const d = new Array(v.length); for (let i = 0; i < v.length; i++) d[i] = exact(v[i]); return { $t: v.constructor.name, d }; }
    if (Array.isArray(v)) { const out = new Array(v.length); for (let i = 0; i < v.length; i++) { const w = walk(v[i], path + '/' + i); out[i] = w === undefined ? null : w; } return out; }
    const out = {};
    for (const k of Object.keys(v)) {
      if (top ? skipTop.has(k) : false) continue;
      if (skip.has(k)) continue;
      const w = walk(v[k], path ? path + '/' + k : k, false); if (w !== undefined) out[k] = w;
    }
    return out;
  }
  return walk(S, '', true);
}

// ---------- khác biệt giữa hai cây ----------
// mảng cùng độ dài → {$a:{chỉ số: vá}}; đối tượng → {khoá: vá} ({$d:1} = xoá); giá trị khác kiểu → {$v: mới}; mảng khác độ dài → mảng mới
const NONE = undefined;
export function diff(a, b) {
  if (a === b) return NONE;
  if (!isObj(b)) return (typeof a === 'number' && typeof b === 'number' && a === b) ? NONE : b === undefined ? { $d: 1 } : b;
  if (Array.isArray(b)) {
    if (!Array.isArray(a) || a.length !== b.length) return b;
    let d = null;
    for (let i = 0; i < b.length; i++) { const x = diff(a[i], b[i]); if (x !== NONE) (d || (d = {}))[i] = x; }
    return d ? { $a: d } : NONE;
  }
  if (!isObj(a) || Array.isArray(a)) return { $v: b };
  let d = null;
  for (const k in b) { const x = k in a ? diff(a[k], b[k]) : { $v: b[k] }; if (x !== NONE) (d || (d = {}))[k] = x; }
  for (const k in a) if (!(k in b)) (d || (d = {}))[k] = { $d: 1 };
  return d || NONE;
}
// áp bản vá vào cây (sửa tại chỗ), trả cây mới
export function patch(o, p) {
  if (!isObj(p) || Array.isArray(p)) return p;
  if ('$v' in p) return p.$v;
  if ('$a' in p) { const arr = Array.isArray(o) ? o : []; for (const i in p.$a) arr[i] = patch(arr[i], p.$a[i]); return arr; }
  const obj = isObj(o) && !Array.isArray(o) ? o : {};
  for (const k in p) { const x = p[k]; if (isObj(x) && x.$d === 1 && Object.keys(x).length === 1) delete obj[k]; else obj[k] = patch(obj[k], x); }
  return obj;
}
export const clone = (t) => (t === undefined ? undefined : JSON.parse(JSON.stringify(t)));

// ---------- giải mã cây → trạng thái mới (đối tượng mới hoàn toàn, mô phỏng tiếp được) ----------
// rng(s) tạo lại hàm ngẫu nhiên tiếp đúng dãy; base: trạng thái dựng sẵn ở máy khách để lấy các khoá tĩnh (KEEP)
export function mulberry(s) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = s >>> 0; return f; }
const TYPED = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, Uint8ClampedArray };
export function dec(tree, base, o = {}) {
  const byPath = new Map(), refs = [];
  function walk(v, path) {
    if (!isObj(v)) return v;
    if (Array.isArray(v)) { const out = new Array(v.length); byPath.set(path, out); for (let i = 0; i < v.length; i++) { out[i] = walk(v[i], path + '/' + i); if (isObj(v[i]) && '$r' in v[i]) refs.push([out, i, v[i].$r]); } return out; }
    if ('$g' in v) return mulberry(v.$g);
    if ('$z' in v) return -0;
    if ('$t' in v) { const T = TYPED[v.$t] || Float64Array, a = new T(v.d.length); for (let i = 0; i < v.d.length; i++) a[i] = v.d[i]; byPath.set(path, a); return a; }
    if ('$r' in v) return null;
    const out = {}; byPath.set(path, out);
    for (const k in v) { const c = v[k]; out[k] = walk(c, path ? path + '/' + k : k); if (isObj(c) && '$r' in c) refs.push([out, k, c.$r]); }
    return out;
  }
  const S = walk(tree, '');
  for (const [obj, k, p] of refs) obj[k] = byPath.has(p) ? byPath.get(p) : null;
  if (base) for (const k of o.keep || KEEP) if (k in base) S[k] = base[k];
  return S;
}

// ---------- điều khiển ----------
// một nhịp: [q, x, y, bits, tx, ty] (x,y ×100; bits: 1 a, 2 b, 4 a vừa bấm, 8 b vừa bấm, 16 a vừa nhả, 32 b vừa nhả)
export function encIn(q, o) {
  const bits = (o.a ? 1 : 0) | (o.b ? 2 : 0) | (o.ap ? 4 : 0) | (o.bp ? 8 : 0) | (o.ar ? 16 : 0) | (o.br ? 32 : 0);
  const e = [q, Math.round((o.x || 0) * 100), Math.round((o.y || 0) * 100), bits];
  if (o.tx != null && o.ty != null) e.push(Math.round(o.tx), Math.round(o.ty));
  return e;
}
const cl1 = (v) => Math.max(-1, Math.min(1, (+v || 0) / 100));
export function decIn(e, o = {}) {
  const b = e[3] | 0; o.x = cl1(e[1]); o.y = cl1(e[2]); o.a = !!(b & 1); o.b = !!(b & 2); o.ap = !!(b & 4); o.bp = !!(b & 8); o.ar = !!(b & 16); o.br = !!(b & 32);
  o.tx = e.length >= 6 && isFinite(e[4]) ? +e[4] : null; o.ty = e.length >= 6 && isFinite(e[5]) ? +e[5] : null;
  return o;
}
// trạng thái giữ (không cạnh) của người khác gửi kèm ảnh chụp: [x, y, bits, tx, ty]
export function encHeld(o) { const e = [Math.round((o.x || 0) * 100), Math.round((o.y || 0) * 100), (o.a ? 1 : 0) | (o.b ? 2 : 0)]; if (o.tx != null && o.ty != null) e.push(Math.round(o.tx), Math.round(o.ty)); return e; }
export function decHeld(e, o = {}) { o.x = cl1(e[0]); o.y = cl1(e[1]); o.a = !!(e[2] & 1); o.b = !!(e[2] & 2); o.ap = o.bp = o.ar = o.br = false; o.tx = e.length >= 5 ? +e[3] : null; o.ty = e.length >= 5 ? +e[4] : null; return o; }

// hàng chờ điều khiển của khách ở chủ phòng: nhận gói [[q,…],…] (bỏ nhịp cũ/trùng), mỗi bước lấy một nhịp
export function inQueue() {
  // [w39] bộ đệm chống giật tự chỉnh: gói điều khiển về theo đợt thưa (đi qua máy chủ: 150–500 ms một đợt) → cho hàng chờ dài
  // bằng khoảng giữa hai đợt (tối đa 40 nhịp), không bỏ nhịp của khách; mạng nối thẳng (gói đều) → giữ QMAX như cũ
  const Q = { list: [], last: 0, ack: 0, max: QMAX, tAt: 0, gap: 0, cur: { x: 0, y: 0, a: false, b: false, ap: false, bp: false, ar: false, br: false, tx: null, ty: null } };
  Q.push = (entries) => {
    const t = globalThis.performance ? performance.now() : Date.now();
    if (Q.tAt && t - Q.tAt < 1000) { const g = t - Q.tAt; Q.gap = g > Q.gap ? g : Q.gap * 0.97 + g * 0.03; Q.max = Math.max(QMAX, Math.min(40, Math.ceil(Q.gap / 16.7 * 1.3))); }
    Q.tAt = t;
    for (const e of entries || []) if (Array.isArray(e) && e[0] > Q.last) { Q.list.push(e); Q.last = e[0]; }
  };
  Q.take = () => {
    // quá dài (mạng dồn gói) → gộp bớt nhịp cũ nhưng giữ các lần bấm/nhả
    let carry = 0;
    while (Q.list.length > Q.max) { const e = Q.list.shift(); carry |= (e[3] | 0) & 60; Q.ack = e[0]; }
    const e = Q.list.shift();
    if (e) { decIn(e, Q.cur); if (carry) { Q.cur.ap = Q.cur.ap || !!(carry & 4); Q.cur.bp = Q.cur.bp || !!(carry & 8); Q.cur.ar = Q.cur.ar || !!(carry & 16); Q.cur.br = Q.cur.br || !!(carry & 32); } Q.ack = e[0]; }
    else { Q.cur.ap = Q.cur.bp = Q.cur.ar = Q.cur.br = false; }
    return Q.cur;
  };
  Q.reset = () => { Q.list.length = 0; Q.last = 0; Q.ack = 0; Q.max = QMAX; Q.tAt = 0; Q.gap = 0; Object.assign(Q.cur, { x: 0, y: 0, a: false, b: false, ap: false, bp: false, ar: false, br: false, tx: null, ty: null }); };
  return Q;
}

// ---------- hiệu ứng ----------
export function encArgs(args) { return JSON.parse(JSON.stringify(args, (k, v) => (typeof v === 'number' ? q3(v) : v))); }

// ---------- làm mượt khi khớp lại ----------
// so trạng thái đang hiển thị (cũ + độ lệch cũ) với trạng thái mới → độ lệch mới ở các trường vị trí/góc (lệch lớn = dịch chuyển thật → không làm mượt)
export const SMOOTH = { x: 140, y: 140, pos: 140, u: 140, ang: -1.6, face: -1.6, ext: 0.45 };
const wrapA = (a) => { a %= 6.283185307179586; if (a > Math.PI) a -= 6.283185307179586; else if (a < -Math.PI) a += 6.283185307179586; return a; };
export function smoothOffsets(oldS, oldOff, newS, o = {}) {
  const keys = o.smooth || SMOOTH, out = new Map(), skip = new Set([...(o.keep || KEEP), ...(o.local || LOCAL), ...(o.skip || SKIP), 'trail']);
  const seen = new Set();
  function walk(a, b, depth) {
    if (!isObj(a) || !isObj(b) || depth > 4 || seen.has(b) || ArrayBuffer.isView(b)) return;
    seen.add(b);
    if (Array.isArray(b)) { if (!Array.isArray(a) || a.length !== b.length) return; for (let i = 0; i < b.length; i++) walk(a[i], b[i], depth + 1); return; }
    const oo = oldOff.get(a);
    for (const k in b) {
      if (depth === 0 && skip.has(k)) continue;
      if (k === 'trail' || k === 'mem') continue;
      const bv = b[k], av = a[k];
      if (typeof bv === 'number' && typeof av === 'number' && k in keys) {
        const lim = keys[k], disp = av + (oo && oo[k] ? oo[k] : 0);
        let d = disp - bv; if (lim < 0) d = wrapA(d);
        if (Math.abs(d) > 1e-3 && Math.abs(d) < Math.abs(lim)) { let m = out.get(b); if (!m) out.set(b, (m = {})); m[k] = d; }
      } else if (isObj(bv)) walk(av, bv, depth + 1);
    }
  }
  walk(oldS, newS, 0);
  return out;
}
export function applyOffsets(off, sign) { for (const [obj, m] of off) for (const k in m) obj[k] += m[k] * sign; }
export function decayOffsets(off, dt, rate = 12) { const f = Math.exp(-dt * rate); for (const [obj, m] of off) { let any = false; for (const k in m) { m[k] *= f; if (Math.abs(m[k]) < 0.05) delete m[k]; else any = true; } if (!any) off.delete(obj); } }
