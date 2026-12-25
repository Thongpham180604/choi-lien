// [w25] Chơi online mỗi người một máy cho khung đối kháng duel.js (dùng chung, mỗi game giữ một bản sao giống hệt nhau).
// Chủ phòng (host) chạy mô phỏng như chế độ 2 người: điều khiển của mình + điều khiển nhận từ khách. Khách:
//  · gửi điều khiển (cần ảo/phím/chạm, vị trí kéo, các lần chạm, phím riêng của game) ngay khi đổi, tối thiểu ~10 gói/giây;
//  · nhận ảnh chụp trạng thái game 60 lần/giây – cây g của game được chuẩn hoá (số làm tròn) rồi chỉ gửi phần thay đổi
//    so với ảnh trước (kênh tin cậy, đúng thứ tự), 2 giây một ảnh đầy đủ – thường < 1 KB/gói;
//  · vẽ trễ ~35–100 ms (tự chỉnh theo độ giật mạng), nội suy giữa 2 ảnh chụp → chuyển động mượt ở 50–150 ms;
//  · hiệu ứng (hạt, âm thanh) ghi lại ở chủ phòng rồi phát lại đúng lúc trên máy khách.
// Sân dọc (trên/dưới): người điều khiển bên trên thấy sân xoay 180° → ai cũng chơi ở nửa dưới, điều khiển y như chơi một mình.
// Đấu lại: hai bên cùng bấm "Đấu lại" → đổi bên. Rời phòng giữa trận = thua. Mất mạng: trận dừng chờ nối lại (Room 'back').
// Móc tuỳ chọn của từng game: cfg.net = { keys: {mã P1: mã P2}, flip, mask(g, người xem) (giấu lựa chọn bí mật của đối thủ – trả bản sao),
//   tag(), view(v, tag), fx(loại, tên, đối số, tag), toNet(c), fromNet(c) }.
// Phần thuần (chuẩn hoá, so khác, áp dụng, nội suy, mã hoá điều khiển) không đụng DOM → kiểm thử được trong node.
export const SNAP_EVERY = 2, KEY_EVERY = 120, MAXFX = 48; // 120 nhịp/giây → 60 ảnh chụp/giây, ảnh đầy đủ mỗi 2 giây
// [w39] đi qua máy chủ (room.via === 'relay', mạng chặn nối thẳng): 20 ảnh/giây, nghẽn thì thưa hơn; khách gửi điều khiển ≤ 20 gói/giây;
// đồng hồ vẽ cho phép trễ tới ~1,2 s (gói tới theo đợt), ngưỡng "mạng chậm" dài hơn
export const RELAY = { snapEvery: 6, slowEvery: 12, backlog: 24000, inGap: 50, maxD: 1200, quiet: 3500, slow: 3500 };
// [w42] khách tự đoán trước (dự đoán phía khách): dựng lại trận từ ảnh chụp mới nhất rồi tự chạy tiếp cfg.update bằng chính điều khiển
// của mình chưa được chủ phòng áp dụng (chủ phòng báo số thứ tự điều khiển đang dùng q + đã dùng bao lâu qa) → nhân vật của mình phản
// hồi ngay khi bấm (như chơi một mình) thay vì trễ ping + độ trễ vẽ. Đối thủ được đoán giữ nguyên điều khiển gần nhất; ảnh mới về thì
// làm mượt phần lệch. Tắt: cfg.net.pred = false hoặc ?nopred=1. Lỗi khi chạy thử → tự tắt, quay về nội suy.
export const PRED = { max: 320, maxRelay: 450, step: 1000 / 120, tau: 26, maxSteps: 64 };
export const relayOf = (room) => { try { return !!room && room.via === 'relay'; } catch (e) { return false; } };
const ANG = new Set(['a', 'an', 'ang', 'angle', 'rot', 'th', 'theta', 'heading', 'yaw', 'aim', 'spin', 'dir', 'r0']);
const isObj = (v) => v !== null && typeof v === 'object';
export function qn(v) { return Math.abs(v) < 10 ? Math.round(v * 1000) / 1000 : Math.round(v * 100) / 100; }
// ---------- cây trạng thái chuẩn hoá (chỉ dữ liệu thuần: số, chuỗi, đúng/sai, mảng, đối tượng; mảng số kiểu Uint8Array…) ----------
export function canon(v, d = 0) {
  const t = typeof v;
  if (t === 'number') return Number.isFinite(v) ? qn(v) : { $n: v !== v ? 'N' : v > 0 ? 'I' : '-I' };
  if (t === 'string' || t === 'boolean' || v === null) return v;
  if (t !== 'object' || d > 14) return undefined;
  if (Array.isArray(v)) { const a = new Array(v.length); for (let i = 0; i < v.length; i++) { const c = canon(v[i], d + 1); a[i] = c === undefined ? null : c; } return a; }
  if (ArrayBuffer.isView(v)) { if (v instanceof DataView) return undefined; const a = new Array(v.length), f = !/Int|Uint/.test(v.constructor.name); for (let i = 0; i < v.length; i++) a[i] = f ? qn(v[i]) : v[i]; return { $t: v.constructor.name, a }; }
  const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) return undefined;
  const o = {}; for (const k in v) { if (k.charCodeAt(0) === 36) continue; const c = canon(v[k], d + 1); if (c !== undefined) o[k] = c; } return o;
}
// so khác: undefined = không đổi; giá trị thường = gán; [v] = thay cả nhánh; đối tượng = khác bên trong ($d: khoá bị xoá, $l: độ dài mảng mới)
const full = (v) => (isObj(v) ? [v] : v);
export function diff(a, b) {
  if (a === b) return undefined;
  if (!isObj(b)) return isObj(a) || a !== b ? (isObj(a) ? [b] : b) : undefined;
  if (!isObj(a) || Array.isArray(a) !== Array.isArray(b)) return [b];
  const o = {}; let n = 0;
  if (Array.isArray(b)) {
    const L = Math.min(a.length, b.length);
    for (let i = 0; i < L; i++) { const d = diff(a[i], b[i]); if (d !== undefined) { o[i] = d; n++; } }
    for (let i = L; i < b.length; i++) { o[i] = full(b[i]); n++; }
    if (a.length !== b.length) { o.$l = b.length; if (!n && b.length > a.length) n++; }
    if (!n && a.length === b.length) return undefined;
    if (n > Math.max(3, b.length * 0.6)) return [b];
    if (!n) return o;
    return o;
  }
  for (const k in b) { const d = k in a ? diff(a[k], b[k]) : full(b[k]); if (d !== undefined) { o[k] = d; n++; } }
  let del = null; for (const k in a) if (!(k in b)) (del || (del = [])).push(k);
  if (del) { o.$d = del; n++; }
  return n ? o : undefined;
}
// áp phần khác lên cây cũ → cây mới (không sửa cây cũ: hai ảnh chụp liền nhau vẫn dùng để nội suy)
export function patch(a, d) {
  if (d === undefined) return a;
  if (Array.isArray(d)) return d[0];
  if (!isObj(d)) return d;
  if (Array.isArray(a)) { const r = a.slice(0, d.$l != null ? d.$l : a.length); for (const k in d) if (k !== '$l') r[+k] = patch(a[+k], d[k]); return r; }
  const r = isObj(a) ? Object.assign({}, a) : {};
  for (const k in d) { if (k === '$d') { for (const x of d.$d) delete r[x]; } else r[k] = patch(r[k], d[k]); }
  return r;
}
// cây chuẩn hoá → đối tượng thật (mảng kiểu, Infinity/NaN)
export function live(v) {
  if (!isObj(v)) return v;
  if (Array.isArray(v)) return v.map(live);
  if (v.$n) return v.$n === 'N' ? NaN : v.$n === 'I' ? Infinity : -Infinity;
  if (v.$t) { const C = globalThis[v.$t]; return C ? C.from(v.a) : v.a.slice(); }
  const o = {}; for (const k in v) o[k] = live(v[k]); return o;
}
// nội suy hai cây (t: 0 → a, 1 → b). Số nguyên đổi ít (≤ 3) giữ nguyên bậc (chỉ số, điểm, pha…); góc đi đường ngắn;
// mảng đối tượng có x, y ghép theo vị trí gần nhất (đạn/vật mới sinh hoặc biến mất không làm lệch cả mảng)
export function mix(a, b, t, k) {
  if (typeof b === 'number') {
    if (typeof a !== 'number' || a === b) return b;
    if (Number.isInteger(a) && Number.isInteger(b) && Math.abs(b - a) <= 3) return t < 0.5 ? a : b; // chỉ số, điểm, máu, pha, ô lưới
    let d = b - a; if (ANG.has(k) && Math.abs(d) > Math.PI && Math.abs(d) < 7) d -= Math.sign(d) * 2 * Math.PI;
    return a + d * t;
  }
  if (!isObj(b)) return t < 0.5 && a !== undefined && !isObj(a) ? a : b;
  if (b.$n || b.$t) return live(t < 0.5 && isObj(a) && (a.$n || a.$t) ? a : b);
  if (Array.isArray(b)) {
    if (!Array.isArray(a)) return live(b);
    const e = b[0];
    if (isObj(e) && !Array.isArray(e) && typeof e.x === 'number' && typeof e.y === 'number' && a.length) {
      const used = new Uint8Array(a.length), out = new Array(b.length);
      for (let i = 0; i < b.length; i++) { const bi = b[i]; let best = -1, bd = 6400;
        if (isObj(bi) && typeof bi.x === 'number') for (let j = Math.max(0, i - 4); j < Math.min(a.length, i + 5); j++) { const aj = a[j]; if (used[j] || !isObj(aj) || typeof aj.x !== 'number' || (bi.id != null && aj.id !== bi.id)) continue; const dd = (aj.x - bi.x) ** 2 + (aj.y - bi.y) ** 2; if (dd < bd) { bd = dd; best = j; } }
        if (best >= 0) { used[best] = 1; out[i] = mix(a[best], bi, t, k); } else out[i] = live(bi); }
      return out;
    }
    if (a.length !== b.length) return live(t < 0.5 ? a : b);
    const out = new Array(b.length); for (let i = 0; i < b.length; i++) out[i] = mix(a[i], b[i], t, k); return out;
  }
  const o = {}, ao = isObj(a) && !Array.isArray(a) ? a : null;
  for (const key in b) o[key] = mix(ao ? ao[key] : undefined, b[key], t, key);
  return o;
}
// ---------- điều khiển khách → chủ ----------
const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;
export function encIn(c) { const m = [r2(c.x || 0), r2(c.y || 0), c.hold ? 1 : 0]; if (c.pos) m.push(r1(c.pos.x), r1(c.pos.y)); return m; }
export function decIn(m) { const c = { x: Math.max(-1, Math.min(1, +m[0] || 0)), y: Math.max(-1, Math.min(1, +m[1] || 0)), hold: !!m[2] }; if (m.length >= 5) c.pos = { x: +m[3] || 0, y: +m[4] || 0 }; return c; }
export function sameIn(a, b) { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > (i > 2 ? 0.6 : 0.03)) return false; return true; }
// phím riêng của game: map = { mã P1: mã P2 }. Người điều khiển bên 1 (P2) bấm phím P1 → đổi thành phím P2; bên 0 không được dùng phím P2
export function keyFor(c, slot, map) {
  if (!map) return c; let p2 = false; for (const k in map) if (map[k] === c) { p2 = true; break; }
  if (slot === 1) return c in map ? map[c] : p2 ? c : null;
  return p2 && !(c in map) ? null : c;
}
// đồng hồ vẽ của khách: off = (giờ nhận − giờ chủ phòng) nhỏ nhất gần đây, D = độ trễ vẽ theo độ giật
export function clock(big) {
  // D = khoảng giữa 2 ảnh + mức trễ thêm lớn thứ 2/24 gần nhất (≈ phân vị 92 của độ giật) – ít khi phải đứng chờ ảnh mới
  // big() = true khi đi qua máy chủ: trần độ trễ vẽ RELAY.maxD thay cho 250 ms, chỉ đồng bộ lại khi lệch > 3 s
  const E = new Float32Array(48); let n = 0;
  const cap = () => (big && big() ? RELAY.maxD : 250), jump = () => (big && big() ? 3000 : 400);
  const k = { off: null, jit: 8, D: 60, base: 50, extra: 0,
    // khung hình phải chờ ảnh mới → tăng độ trễ vẽ thêm một chút; lâu không phải chờ → giảm dần (mạng/máy chủ phòng ổn định lại)
    starve() { k.extra = Math.min(cap() * 0.64, k.extra + 4); k.D = Math.min(cap(), k.base + k.extra); },
    relax(dt) { if (k.extra > 0) { k.extra = Math.max(0, k.extra - dt * 0.01); k.D = Math.min(cap(), k.base + k.extra); } },
    feed(recv, tm) { const s = recv - tm; if (k.off === null) { k.off = s; return; } let e = s - k.off;
      if (e < 0) { for (let i = 0; i < E.length; i++) E[i] = Math.max(0, E[i] + e); k.off = s; e = 0; } else if (e > jump()) { k.off = s; E.fill(0); e = 0; } else k.off += e * 0.01;
      E[n++ % E.length] = e; k.jit = k.jit * 0.9 + e * 0.1;
      const a = Array.from(E.subarray(0, Math.min(n, E.length))).sort((x, y) => y - x), p = a[Math.min(a.length - 1, Math.floor(a.length * 0.06))] || 0;
      k.base = Math.max(30, 1000 / 60 + p + 10); k.D = Math.min(cap(), k.base + k.extra); },
    at(now) { return k.off === null ? 0 : now - k.off - k.D; } };
  return k;
}

// [w42] làm mượt hai cây chuẩn hoá: số lẻ đi dần về giá trị mới (k = 0..1), số nguyên nhỏ / chữ / cờ lấy ngay giá trị mới,
// chênh quá `jump` (dịch chuyển thật: giao bóng lại, hồi sinh) lấy ngay; khác cấu trúc → lấy cây mới. Mảng vật có x, y (đạn, bóng tuyết…)
// ghép theo id hoặc vị trí gần nhất (vật mới sinh / biến mất không làm vật khác trượt sang chỗ của nó)
const XY = (e) => isObj(e) && !Array.isArray(e) && typeof e.x === 'number' && typeof e.y === 'number';
function pair(a, b, i, used, jump) {
  const bi = b[i]; let best = -1, bd = jump * jump;
  for (let j = Math.max(0, i - 4); j < Math.min(a.length, i + 5); j++) { const aj = a[j]; if (used[j] || !XY(aj) || (bi.id != null && aj.id !== bi.id)) continue; const dd = (aj.x - bi.x) ** 2 + (aj.y - bi.y) ** 2; if (dd < bd) { bd = dd; best = j; } }
  return best;
}
export function blend(a, b, k, key, jump) {
  if (typeof b === 'number') {
    if (typeof a !== 'number' || a === b || (Number.isInteger(a) && Number.isInteger(b) && Math.abs(b - a) <= 3)) return b;
    let d = b - a; if (ANG.has(key) && Math.abs(d) > Math.PI && Math.abs(d) < 7) d -= Math.sign(d) * 2 * Math.PI;
    if (Math.abs(d) > jump) return b;
    const v = qn(a + d * k); return v === a || Math.abs(b - v) < 1e-3 ? b : v; // làm tròn không còn nhích được → tới đích luôn
  }
  if (!isObj(b) || !isObj(a) || b.$n || b.$t || Array.isArray(a) !== Array.isArray(b)) return b;
  if (Array.isArray(b)) {
    if (b.length && XY(b[0])) { const used = new Uint8Array(a.length), o = new Array(b.length); for (let i = 0; i < b.length; i++) { if (!XY(b[i])) { o[i] = b[i]; continue; } const j = pair(a, b, i, used, jump); if (j >= 0) { used[j] = 1; o[i] = blend(a[j], b[i], k, key, jump); } else o[i] = b[i]; } return o; }
    if (a.length !== b.length) return b; const o = new Array(b.length); for (let i = 0; i < b.length; i++) o[i] = blend(a[i], b[i], k, key, jump); return o;
  }
  const o = {}; for (const kk in b) o[kk] = blend(a[kk], b[kk], k, kk, jump); return o;
}
// độ lệch vị trí lớn nhất (các khoá x, y) giữa hai cây – mảng vật ghép như blend, bỏ qua dịch chuyển > 400 – đo chất lượng đoán trước
export function numErr(a, b, d, key) {
  if (typeof b === 'number') { if (key !== 'x' && key !== 'y') return 0; const e = typeof a === 'number' ? Math.abs(a - b) : 0; return e > 400 ? 0 : e; }
  if (!isObj(a) || !isObj(b) || d > 8 || b.$t || b.$n) return 0;
  let m = 0;
  if (Array.isArray(b) && Array.isArray(a) && b.length && XY(b[0])) { const used = new Uint8Array(a.length); for (let i = 0; i < b.length; i++) { if (!XY(b[i])) continue; const j = pair(a, b, i, used, 120); if (j >= 0) { used[j] = 1; const e = numErr(a[j], b[i], d + 1, ''); if (e > m) m = e; } } return m; }
  for (const k in b) { const e = numErr(a[k], b[k], d + 1, k); if (e > m) m = e; } return m;
}
// (kiểm thử) đường dẫn của độ lệch lớn nhất
export function errAt(a, b, p) {
  if (typeof b === 'number') return [typeof a === 'number' && /\.[xy]$/.test(p) ? Math.abs(a - b) : 0, p];
  let m = [0, p]; if (!isObj(a) || !isObj(b)) return m;
  for (const k in b) { const r = errAt(a[k], b[k], p + '.' + k); if (r[0] > m[0] && r[0] <= 400) m = r; } return m;
}
// ================= gắn vào khung duel.js =================
export function netDuel(cfg) {
  const Hub = globalThis.Hub, T = (vi, en) => Hub.t(vi, en), FONT = '"Be Vietnam Pro",system-ui,sans-serif';
  const opt = cfg.net || {}, KM = opt.keys || null, FLIP = () => (opt.flip != null ? !!opt.flip : cfg.split === 'tb');
  const qs = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(''); } })();
  const LAG = Math.max(0, +qs.get('netlag') || 0), NOPRED = qs.get('nopred') === '1' || opt.pred === false;
  let E = null, on = null, cap = 0, fx = [], upd0 = null; const on0 = {};
  const now = () => performance.now();
  const N = {
    get on() { return !!on; }, get host() { return !!on && on.host; }, get guest() { return !!on && !on.host; },
    get flip() { return !!on && on.slot === 1 && FLIP(); }, get slot() { return on ? on.slot : 0; }, get info() { return on; },
    modes(M) { try { if (Hub.net && Hub.net.supported && !M.some((m) => m[0] === 'net')) M.push(['net', '🌐 Online', '🌐 Online']); } catch (e) { /* */ } },
    bind(e) { E = e; try { e.api.net = N; } catch (x) { /* */ } wrap(); for (const k of ['point', 'tie']) { const f = e.api[k]; if (typeof f === 'function') e.api[k] = function (...a) { if (on && on.pdRun) { on.pd.hit = 1; return; } return f.apply(this, a); }; } if (window.__netRounds) cfg.rounds = window.__netRounds; Hub.on('netjoin', (room) => start(room)); Hub.on('pause', () => pz(1)); Hub.on('resume', () => pz(0)); window.__net = N; },
    // chọn chế độ trên thanh chế độ: true = đã xử lý (không đổi chế độ thường)
    pick(m) {
      if (m === 'net') { if (!on) lobby(); return true; }
      if (on) leave(); return false;
    },
    hold() { return !!on && !on.go; },
    name(i) { if (!on) return ''; return i === on.slot ? T('Bạn', 'You') : opp(); },
    // tên thật của người điều khiển bên i (dùng trong câu thông báo của game – giống nhau trên cả hai máy)
    pname(i) { if (!on) return ''; return i === on.slot ? (on.room.names && on.room.names[on.room.me]) || T('Bạn', 'You') : opp(); },
    pt(i, why) { if (!on || !on.host) return; on.pn++; on.pi = i; on.pw = why || ''; },
    snd(nm, i) { if (on && i != null && i >= 0 && nm !== 'click') nm = i === on.slot ? 'bonus' : 'lose'; const c = cap; cap = 0; try { Hub.sound.play(nm); } finally { cap = c; } },
    rctl, tick, hud, finish, again() { return again(); }
  };
  const newPd = () => ({ live: null, base: null, tau: 0, j: -1, taps: [], hc: null, hit: 0, off: '', used: false, lastC: null, gap: 40, n: 0, errs: new Float32Array(120), en: 0, lead: 0,
    get err() { const a = Array.from(this.errs.subarray(0, Math.min(this.en, 120))).sort((x, y) => x - y); return a.length ? [Math.round(a[a.length >> 1] * 10) / 10, Math.round(a[Math.floor(a.length * 0.95)] * 10) / 10] : null; } });
  const opp = () => (on && on.room.names && on.room.names[on.host ? 1 : 0]) || T('Đối thủ', 'Opponent');
  const RL = () => !!on && relayOf(on.room);
  const send = (m) => { if (!on) return; const r = on.room; if (!LAG) { try { r.send(m); } catch (e) { warn(e); } return; }
    const due = Math.max(on.lagT || 0, now() + LAG / 2 + Math.random() * LAG * 0.15); on.lagT = due; setTimeout(() => { if (on && on.room === r) try { r.send(m); } catch (e) { warn(e); } }, due - now()); };
  let warned = 0; const warn = (e) => { if (warned++ < 3) console.warn('duelnet', e && e.message); };
  const GW = () => E.GW, GH = () => E.GH;
  const fl = (p) => (p ? { x: GW() - p.x, y: GH() - p.y } : p);
  const xf = (c) => (N.flip ? Object.assign({}, c, { x: -(c.x || 0), y: -(c.y || 0), pos: fl(c.pos), tap: fl(c.tap) }) : c);
  // ---------- bọc cfg/hạt/âm thanh ----------
  function wrap() {
    const P = E.P;
    for (const k of Object.keys(P)) { const f = P[k]; if (typeof f !== 'function' || k === 'update' || k === 'draw' || k === 'clear') continue;
      P[k] = function (...a) { if (on && on.pdRun) return; if (cap) rec('P', k, a); if (N.flip && typeof a[0] === 'number' && typeof a[1] === 'number') { a[0] = GW() - a[0]; a[1] = GH() - a[1]; } return f.apply(this, a); }; }
    const S = Hub.sound; for (const k of Object.keys(S)) { const f = S[k]; if (typeof f !== 'function') continue; S[k] = function (...a) { if (on && on.pdRun) return; if (cap) rec('S', k, a); return f.apply(this, a); }; }
    const run = (f) => function (...a) { if (!on || !on.host) return f.apply(this, a); cap++; try { return f.apply(this, a); } finally { cap--; } };
    const up = cfg.update; upd0 = up; cfg.update = function (dt, g, c, api) { if (!on) return up.call(this, dt, g, c, api); const me = window.__netbot ? bot(dt) : xf(c[0]), rm = c[1]; on.hc = me; cap++; try { return up.call(this, dt, g, on.slot ? [rm, me] : [me, rm], api); } finally { cap--; } };
    cfg.round = run(cfg.round);
    if (cfg.key) { const k0 = cfg.key; on0.key = k0; cfg.key = function (c, g, api) { if (!on) return k0.call(this, c, g, api); if (!on.host) { on.keys.push(c); return; } const c2 = keyFor(c, on.slot, KM); if (c2) { cap++; try { k0.call(this, c2, g, api); } finally { cap--; } } }; }
    // xoay 180°: vẽ bình thường rồi lật cả khung ảnh tại chỗ (không dùng ctx.rotate – các lớp nền vẽ sẵn của game đọc tỉ lệ từ getTransform().a)
    const flipPix = (ctx) => { const c = ctx.canvas; ctx.save(); ctx.setTransform(-1, 0, 0, -1, c.width, c.height); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(c, 0, 0); ctx.restore(); };
    const d0 = function (ctx, ...a) { const r = draw0.call(this, ctx, ...a); if (N.flip) flipPix(ctx); return r; }, draw0 = cfg.draw; cfg.draw = function (ctx, g, t, api) { if (!on) return d0.call(this, ctx, g, t, api); if (on.host) return d0.call(this, ctx, opt.mask ? opt.mask(g, on.slot) || g : g, t, api); const v = view(); if (!v) { ctx.fillStyle = '#2b2452'; ctx.fillRect(-60, -60, GW() + 120, GH() + 120); return; } return d0.call(this, ctx, v, t, api); };
    if (cfg.drawScore) { const ds = cfg.drawScore; cfg.drawScore = function (ctx, ...a) { if (!N.flip) return ds.call(this, ctx, ...a); flipPix(ctx); try { return ds.call(this, ctx, ...a); } finally { flipPix(ctx); } }; }
  }
  function rec(kind, k, a) { if (fx.length >= MAXFX && kind === 'P') return; const e = [on ? Math.round(on.simT) : 0, kind, k]; for (const v of a) { const c = canon(v); e.push(c === undefined ? null : c); } while (e.length > 3 && e[e.length - 1] === null) e.pop(); fx.push(e); }
  // ---------- sảnh chờ / vào phòng / rời phòng ----------
  function lobby() {
    let p; try { p = Hub.net.lobby({ min: 2, max: 2, mode: 'duel', title: ((Hub.meta && Hub.meta.name) || '') + ' · Online' }); } catch (e) { p = null; }
    Promise.resolve(p).then((room) => { if (room) start(room); else segMark(); }, () => segMark());
  }
  function segMark() { const el = document.getElementById('seg'); if (!el) return; const cur = on ? 'net' : E.mode; el.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === cur))); }
  function start(room) {
    if (!room || (on && on.room === room)) return; if (on) leave(true);
    const prev = E.mode === 'duo' || E.mode === 'net' ? Hub.get('mode', 'cpu') : E.mode;
    on = { room, host: !!room.isHost, slot: room.isHost ? 0 : 1, go: false, prev, m: 0, simT: 0, tick: 0, sn: 0, base: null, buf: [], ck: clock(RL), pn: 0, pi: -1, pw: '',
      rin: { c: { x: 0, y: 0, hold: false }, t: 0 }, taps: [], keys: [], rkeys: [], seq: 0, lastIn: null, lastSend: 0, ended: false, left: false, drop: false, pzMe: 0, pzPeer: 0,
      want: 0, peerWant: 0, tally: [0, 0], st: { n: 0, b: 0, max: 0, k: 0 }, vf: 0, vs: 0, hist: [], pd: newPd(), rtt: 0, lastMsg: now(), pingT: 0, meta: null, kfAsk: 0, fxq: [], shown: false, h: {} };
    E.setMode('duo'); segMark();
    on.h.msg = (m) => msg(m); on.h.leave = () => left(); on.h.close = () => left();
    on.h.drop = () => { if (!on) return; on.drop = true; };
    on.h.back = () => { if (!on) return; on.drop = false; on.lastMsg = now(); if (on.host) { sendStart(true); keyframe(); if (on.endMsg) send(on.endMsg); } else send({ t: 'kf' }); if (on.want) send({ t: 'rm', m: on.want }); if (on.pzMe) send({ t: 'pz', v: 1 }); Hub.toast(T('Đã kết nối lại', 'Reconnected'), 1400); };
    for (const k in on.h) try { room.on(k, on.h[k]); } catch (e) { /* */ }
    Hub.toast(T('Đã vào phòng ', 'Joined room ') + (room.code || '') + ' · ' + T('đấu với ', 'vs ') + opp(), 2200);
    if (on.host) newMatch(); else { on.waitSt = true; send({ t: 'hi' }); }
  }
  function leave(silent) {
    if (!on) return; const r = on.room;
    for (const k in on.h) try { r.off(k, on.h[k]); } catch (e) { /* */ }
    try { r.send({ t: 'bye' }); } catch (e) { /* */ } try { r.close(); } catch (e) { /* */ }
    on = null; fx = []; if (!silent) segMark();
  }
  // đối thủ rời phòng: giữa trận → thắng do đối thủ bỏ cuộc
  function left() {
    if (!on || on.left) return; on.left = true; on.drop = false;
    if (!on.ended) { on.ended = true; on.tally[0]++; Hub.sound.play('win');
      Hub.gameOver({ mode: 'online', won: true, title: T('Bạn thắng!', 'You win!'), lines: [opp() + T(' đã rời trận – bạn thắng do đối thủ bỏ cuộc', ' left the match – you win by forfeit'), T('Tỉ số với ', 'Score vs ') + opp() + ': ' + on.tally[0] + ' – ' + on.tally[1]], delay: 300, againLabel: T('Chơi với máy', 'Play offline') }); }
    else Hub.toast(T('Đối thủ đã rời phòng', 'Your opponent left the room'), 2600);
  }
  // ---------- trận đấu ----------
  function newMatch() { // chủ phòng
    on.m++; if (on.m > 1) on.slot ^= 1; on.want = on.peerWant = 0; on.ended = false; on.endMsg = null; on.sn = 0; on.base = null; on.pn = 0; on.pi = -1; on.pw = '';
    on.rin = { c: { x: 0, y: 0, hold: false }, t: now() }; on.taps = []; on.rkeys = [];
    E.reset(); on.go = true; E.begin(); on.go = false;
    sendStart(false); keyframe();
  }
  function sendStart(resume) { send({ t: 'st', m: on.m, s: on.slot ^ 1, w: E.W, h: E.H, tg: opt.tag ? opt.tag() : 0, r: resume ? 1 : 0, tl: [on.tally[1], on.tally[0]], e: on.ended ? 1 : 0 }); }
  function snap(kf) {
    let g = canon(E.g) || {}; if (opt.mask) g = opt.mask(g, on.slot ^ 1) || g; // lựa chọn bí mật của chủ phòng không rời máy
    const e = [E.state, E.wins[0], E.wins[1], qn(E.cd || 0), qn(E.banner || 0), on.pn, on.pi, on.pw];
    const m = { t: 's', n: ++on.sn, tm: Math.round(on.simT), e };
    if (on.rq) { m.q = on.rq; m.qa = Math.round(on.simT - on.rqT); } if (on.hc) m.hc = encIn(on.hc); // [w42] cho khách tự đoán trước
    if (kf || !on.base || on.sn % KEY_EVERY === 0) { m.k = 1; m.g = g; } else { const d = diff(on.base, g); if (d !== undefined) m.d = d; }
    on.base = g; if (fx.length) { m.f = fx; fx = []; }
    let s = ''; try { s = JSON.stringify(m); } catch (er) { warn(er); return; }
    if (s.length > 15000) { if (m.f) { delete m.f; s = JSON.stringify(m); } if (s.length > 15000) { warn(new Error('snapshot ' + s.length)); return; } }
    on.st.n++; on.st.b += s.length; if (s.length > on.st.max) on.st.max = s.length; if (m.k) on.st.k++;
    send(m);
  }
  function keyframe() { if (on && on.host) snap(true); }
  // chủ phòng: điều khiển của khách cho nhịp này (chạm: mỗi nhịp một lần; quá 0,4 s không có tin → đứng yên)
  function rctl() {
    const r = on.rin, stale = now() - r.t > (RL() ? 1500 : 400), c = stale ? { x: 0, y: 0, hold: false } : Object.assign({}, r.c, r.c.pos ? { pos: Object.assign({}, r.c.pos) } : null);
    c.a = false; if (on.taps.length) { const p = on.taps.shift(); c.a = true; c.tap = p ? { x: p[0], y: p[1] } : null; }
    return c;
  }
  const quiet = () => !!on && on.host && E.state === 'play' && !on.ended && now() - on.lastMsg > (RL() ? RELAY.quiet : 1200);
  // gọi đầu mỗi nhịp 1/120 s của khung (sau phần giảm hiệu ứng). true = bỏ qua mô phỏng nhịp này
  function tick(dt) {
    if (!on) return false;
    const t = now(); if (t - on.pingT > 2000) { on.pingT = t; send({ t: 'pi', c: Math.round(t) }); }
    if (on.host) {
      if (on.left || on.drop || on.pzPeer || quiet()) return true; // đối thủ mất mạng / tạm dừng / im lặng > 1,2 s: trận đứng chờ
      on.simT += dt * 1000; on.tick++;
      if (on.rkeys.length && E.state === 'play' && on0.key) { const ks = on.rkeys.splice(0); cap++; try { for (const c of ks) { const c2 = keyFor(c, on.slot ^ 1, KM); if (c2) on0.key(c2, E.g, E.api); } } finally { cap--; } }
      else if (E.state !== 'play') on.rkeys.length = 0;
      const se = !RL() ? SNAP_EVERY : (on.room.backlog || 0) > RELAY.backlog ? RELAY.slowEvery : RELAY.snapEvery;
      if (on.tick % se === 0) snap(false);
      return false;
    }
    gtick(dt, t); return true;
  }
  // ---------- máy khách ----------
  function gtick(dt, t) {
    // điều khiển của mình
    if (E.state === 'play' && !on.left && !on.ended) {
      let c = window.__netbot ? bot(dt) : xf(E.ctl(0)); if (opt.toNet) c = opt.toNet(c) || c;
      const m = encIn(c); if (c.a) on.taps.push(c.tap ? [r1(c.tap.x), r1(c.tap.y)] : 0);
      if (!sameIn(m, on.lastIn) || on.taps.length || on.keys.length || t - on.lastSend > 90) {
        if (t - on.lastSend > (RL() ? RELAY.inGap : 14) || ((on.taps.length || on.keys.length) && t - on.lastSend > (RL() ? 25 : 0))) { const o = { t: 'i', q: ++on.seq, c: m }; on.hist.push({ q: o.q, t, c: m, tp: on.taps.length ? on.taps.slice() : null }); if (on.hist.length > 400) { on.hist.splice(0, 100); on.pd.j = Math.max(-1, on.pd.j - 100); } if (on.taps.length) o.tp = on.taps.splice(0); if (on.keys.length) o.k = on.keys.splice(0); send(o); on.lastIn = m; on.lastSend = t; } }
    } else { E.ctl(0); on.keys.length = 0; on.taps.length = 0; }
    // trạng thái khung (đếm ngược / ghi điểm…) theo đồng hồ vẽ
    const rt = rtNow(t), s = pickSnap(rt);
    if (s) applyMeta(s);
    while (on.fxq.length && on.fxq[0][0] <= rt + 5) { const e = on.fxq.shift(); if (rt - e[0] > 1500) continue; play(e); }
  }
  function bot(dt) { // chỉ để kiểm thử tự động (window.__netbot): bên 1 dùng máy của game, bên 0 đi ngẫu nhiên
    const v = on.host ? E.g : view(); let c = { x: 0, y: 0, a: false };
    if (v && on.slot === 1 && cfg.ai) { try { c = cfg.ai(v, dt, 10) || c; } catch (e) { /* */ } }
    else { const k = performance.now() / 700; c = { x: Math.sin(k), y: Math.cos(k * 1.3), a: Math.random() < 0.02, hold: Math.random() < 0.5 }; if (c.a) c.tap = { x: Math.random() * GW(), y: GH() * (0.5 + Math.random() * 0.5) }; }
    return c;
  }
  function play(e) { const a = e.slice(3).map(live); if (opt.fx) opt.fx(e[1], e[2], a, on.htag); try { if (e[1] === 'P') { const f = E.P[e[2]]; if (f) f.apply(E.P, a); } else if (e[1] === 'S') { const f = Hub.sound[e[2]]; if (f) f.apply(Hub.sound, a); } } catch (er) { /* */ } }
  function pickSnap(rt) {
    const b = on.buf; if (!b.length) return null;
    let i = b.length - 1; while (i > 0 && b[i - 1].tm > rt) i--;
    // b[i-1].tm <= rt < b[i].tm (hoặc ngoài khoảng)
    const L = b[b.length - 1];
    if (rt >= L.tm) { // ảnh mới chưa tới: đoán tiếp theo đà tối đa 20 ms rồi đứng chờ
      const P = b[b.length - 2], dt = P ? L.tm - P.tm : 0;
      return P && dt > 0 && dt < (RL() ? 260 : 70) && rt - L.tm < (RL() ? 60 : 20) ? { e: L.e, a: (rt - P.tm) / dt, s0: P, s1: L } : { e: L.e, a: 1, s0: L, s1: L }; }
    if (i === 0) return { e: b[0].e, a: 1, s0: b[0], s1: b[0] };
    const s0 = b[i - 1], s1 = b[i], a = Math.max(0, Math.min(1, (rt - s0.tm) / Math.max(1, s1.tm - s0.tm)));
    return { e: a < 0.5 ? s0.e : s1.e, a, s0, s1 };
  }
  // [w42] giờ chủ phòng dùng cho phần trạng thái khung + hiệu ứng + ảnh nội suy khi đã tự đoán trong trận: bỏ phần đệm chống giật
  // (chỉ chậm hơn ảnh mới nhất khoảng một nhịp gửi) → tiếng/hạt/điểm hiện gần đúng lúc với hình đoán trước, không bị kéo lùi về quá khứ
  const rtNow = (t) => { const r = on.ck.at(t); return on.pd && on.pd.used ? r + Math.max(0, on.ck.D - on.pd.gap) : r; };
  const SBX = ['unlock', 'vibrate', 'score', 'toast', 'gameOver', 'started', 'set'];
  function sandbox(f) { // chạy thử cfg.update ở máy khách: không tiếng, không hạt, không thành tích/điểm/rung, không đổi trạng thái khung
    const sv = {}; for (const k of SBX) { const v = Hub[k]; if (typeof v === 'function') { sv[k] = v; try { Hub[k] = () => undefined; } catch (e) { /* */ } } }
    const st = E.state; on.pdRun = true;
    try { E.state = 'play'; f(); } catch (er) { on.pd.off = 'err: ' + (er && er.message); warn(er); } finally { on.pdRun = false; E.state = st; for (const k in sv) try { Hub[k] = sv[k]; } catch (e) { /* */ } }
  }
  function sim1(tau) {
    const pd = on.pd, h = on.hist;
    while (pd.j + 1 < h.length && h[pd.j + 1].t <= tau) { pd.j++; const e = h[pd.j]; if (e.tp) for (const q of e.tp) pd.taps.push(q); }
    const e = pd.j >= 0 ? h[pd.j] : null; let c = e ? decIn(e.c) : { x: 0, y: 0, hold: false };
    if (opt.fromNet) c = opt.fromNet(c) || c;
    c.a = false; if (pd.taps.length) { const q = pd.taps.shift(); c.a = true; c.tap = q ? { x: q[0], y: q[1] } : null; }
    const hc = Object.assign({}, pd.hc, { a: false }), arr = on.slot ? [hc, c] : [c, hc];
    upd0.call(cfg, PRED.step / 1000, pd.live, arr, E.api);
  }
  function stepTo(t) { const pd = on.pd; let n = 0; sandbox(() => { while (pd.tau + PRED.step <= t && n < PRED.maxSteps && !pd.hit && !pd.off) { sim1(pd.tau); pd.tau += PRED.step; n++; } }); if (n >= PRED.maxSteps || pd.hit) pd.tau = Math.max(pd.tau, t - PRED.step); return n; }
  function predict(t) {
    const pd = on.pd, b = on.buf, L = b[b.length - 1];
    if (NOPRED || pd.off || !upd0 || !L || !L.e || L.e[0] !== 'play' || on.ended || on.left || on.drop || on.pzPeer || Hub.paused || window.__netbot === 'nopred') { pd.live = null; pd.base = null; return null; }
    if (pd.base !== L) { // ảnh mới: dựng lại từ ảnh rồi chạy lại các điều khiển của mình chưa được áp dụng
      const h = on.hist; let i = -1; if (L.q) for (let j = h.length - 1; j >= 0 && h[j].q >= L.q; j--) if (h[j].q === L.q) { i = j; break; }
      let rtt = 0; try { rtt = on.room.rtt || 0; } catch (e) { /* */ } rtt = rtt || on.rtt || 60;
      let t0 = i >= 0 ? h[i].t + (L.qa || 0) : L.rv - rtt / 2; // giờ máy này ứng với trạng thái trong ảnh L
      t0 = Math.min(t, Math.max(t0, t - (RL() ? PRED.maxRelay : PRED.max)));
      const prev = pd.live ? canon(pd.live) : null;
      pd.live = live(L.g); pd.tau = t0; pd.hc = L.hc ? decIn(L.hc) : { x: 0, y: 0, hold: false }; pd.hit = 0; pd.taps = []; pd.j = i;
      if (i < 0) { pd.j = -1; while (pd.j + 1 < h.length && h[pd.j + 1].t <= t0) pd.j++; }
      const P0 = b[b.length - 2]; if (P0 && L.tm > P0.tm) pd.gap = pd.gap * 0.9 + Math.min(400, L.tm - P0.tm + 6) * 0.1;
      pd.base = L; stepTo(t); if (pd.off) return null;
      if (prev) { const nc = canon(pd.live), e = numErr(prev, nc, 0); pd.errs[pd.en++ % pd.errs.length] = e; if (window.__pdDbg && e > window.__pdDbg) (pd.dbg || (pd.dbg = [])).push(errAt(prev, nc, '')); }
      pd.lead = Math.round(t - t0); pd.used = true;
    } else stepTo(t);
    return pd.off ? null : pd.live;
  }
  function view() {
    if (!on || !on.buf.length) return null;
    const t = now(), rt = on.ck.at(t), last = on.buf[on.buf.length - 1].tm;
    // chỉ tính là "đói" khi ảnh vẫn đang về đều (chủ phòng dừng hẳn – mất mạng, tạm dừng – không làm tăng độ trễ vẽ)
    if (rt > last + 4) { if (t - on.lastSnapT < 120) { on.vs++; on.ck.starve(); } } else on.ck.relax(on.lastV ? Math.min(100, t - on.lastV) : 16); if (t - on.lastSnapT < 120) on.vf++;
    const pd = on.pd, pv = predict(t), dtv = on.lastV ? Math.min(100, t - on.lastV) : 16; on.lastV = t;
    let c;
    if (pv) { c = canon(pv); pd.n++; }
    else { const p = pickSnap(pd.used ? rtNow(t) : rt); c = p.s0 === p.s1 ? p.s1.g : canon(mix(p.s0.g, p.s1.g, p.a, '')); }
    // làm mượt phần lệch khi ảnh mới sửa lại phần đoán (số lẻ trôi dần, nhảy xa = dịch chuyển thật → đặt luôn)
    if (pd.used && pd.lastC) c = blend(pd.lastC, c, 1 - Math.exp(-dtv / PRED.tau), '', Math.max(GW(), GH()) * 0.18);
    pd.lastC = pd.used ? c : null;
    let v = live(c);
    if (opt.view) v = opt.view(v, on.htag) || v;
    E.g = v; return v;
  }
  function applyMeta(p) {
    const e = p.e, pm = on.meta; on.meta = e;
    const [st, w0, w1, cdv, bn, , pi, pw] = e;
    E.cd = st === 'count' && p.s0.e[0] === 'count' && p.s1.e[0] === 'count' ? p.s0.e[3] + (p.s1.e[3] - p.s0.e[3]) * p.a : cdv;
    E.banner = bn; E.wins = [w0, w1];
    const ps = pm ? pm[0] : null;
    if (st !== ps) {
      if (st === 'count' && ps) Hub.sound.tone(440, 0.08, 'sine', 0.1);
      if (st === 'play' && ps === 'count') { E.set('goT', 0.6); Hub.sound.tone(880, 0.12, 'sine', 0.12); }
      if ((st === 'point' || st === 'over') && ps === 'play') {
        E.set('bannerT', 0); E.set('lastPt', pi);
        if (pi >= 0) { E.set('flash', 1); if (!Hub.reducedMotion) E.set('shake', 7); N.snd('bonus', pi); if (Hub.vibrate) Hub.vibrate(40); E.msg = (pw ? pw + ' · ' : '') + N.name(pi) + T(' ghi điểm!', ' scores!'); }
        else { N.snd('click', -1); E.msg = pw || T('Hòa hiệp này!', 'Round drawn!'); }
      }
    }
    E.state = st;
  }
  function onSnap(m) {
    if (on.waitSt) { if (m.k) send({ t: 'hi' }); return; }
    const rv = now();
    if (m.k) on.base = m.g; else { if (!on.base || m.n !== on.sn + 1) { if (rv - on.kfAsk > 300) { on.kfAsk = rv; send({ t: 'kf' }); } on.sn = m.n; on.base = null; return; } on.base = patch(on.base, m.d); }
    on.sn = m.n; on.ck.feed(rv, m.tm); on.lastSnapT = rv;
    const b = on.buf; if (b.length && m.tm < b[b.length - 1].tm) b.length = 0; // trận mới / chủ phòng đặt lại đồng hồ
    b.push({ tm: m.tm, g: on.base, e: m.e, q: m.q | 0, qa: +m.qa || 0, hc: Array.isArray(m.hc) ? m.hc : null, rv }); if (b.length > 40) b.splice(0, b.length - 40);
    if (m.f) for (const e of m.f) on.fxq.push(e);
    if (on.fxq.length > 200) on.fxq.splice(0, on.fxq.length - 200);
  }
  // ---------- tin nhắn ----------
  function msg(m) {
    if (!on || !m || typeof m !== 'object') return; on.lastMsg = now();
    switch (m.t) {
      case 'pi': send({ t: 'po', c: m.c }); break;
      case 'po': { const r = now() - m.c; if (r >= 0 && r < 10000) on.rtt = on.rtt ? on.rtt * 0.7 + r * 0.3 : r; break; }
      case 'pz': on.pzPeer = m.v ? 1 : 0; break;
      case 'bye': left(); break;
      case 'rm': { const was = on.peerWant; on.peerWant = m.m || 1; if (on.ended && !on.want && was !== on.peerWant) Hub.toast(opp() + T(' muốn đấu lại – bấm “Đấu lại”', ' wants a rematch – press “Rematch”'), 2600); if (on.host && on.want && on.ended) newMatch(); break; }
      case 'end': if (!on.host && (m.m == null || m.m === on.m)) endMatch(m.i, m.w); break;
      // chủ phòng
      case 'hi': if (on.host) { sendStart(true); keyframe(); } break;
      case 'kf': if (on.host) keyframe(); break;
      case 'i': if (on.host && Array.isArray(m.c)) { on.rin = { c: opt.fromNet ? opt.fromNet(decIn(m.c)) || decIn(m.c) : decIn(m.c), t: now() }; if (m.q > (on.rq || 0)) { on.rq = m.q; on.rqT = on.simT; } if (Array.isArray(m.tp)) for (const p of m.tp.slice(0, 8)) on.taps.push(Array.isArray(p) ? p : null); if (on.taps.length > 12) on.taps.splice(0, on.taps.length - 12); if (Array.isArray(m.k)) for (const c of m.k.slice(0, 8)) if (typeof c === 'string') on.rkeys.push(c); } break;
      // khách
      case 'st': if (!on.host) {
        const fresh = m.m !== on.m; on.waitSt = false; on.slot = m.s === 0 ? 0 : 1; on.htag = m.tg; E.size(m.w, m.h);
        if (Array.isArray(m.tl)) on.tally = [m.tl[0] | 0, m.tl[1] | 0];
        if (fresh) { on.m = m.m; on.buf = []; on.base = null; on.sn = 0; on.meta = null; on.fxq = []; on.ended = !!m.e; on.want = on.peerWant = 0; on.ck = clock(RL); on.pd = newPd(); E.P.clear(); if (!on.shown) { on.shown = true; try { Hub.started(); } catch (e) { /* */ } } }
        break; }
      case 's': if (!on.host) onSnap(m); break;
    }
  }
  function pz(v) { if (!on) return; on.pzMe = v; send({ t: 'pz', v }); }
  // ---------- hết trận ----------
  function finish(i) { // chủ phòng (khung gọi sau khi một bên đủ số hiệp thắng)
    if (!on || !on.host || on.ended) return; on.endMsg = { t: 'end', i, w: E.wins.slice(), m: on.m }; send(on.endMsg); endMatch(i, E.wins);
  }
  function endMatch(i, w) {
    if (!on || on.ended) return; on.ended = true;
    const won = i === on.slot, me = w[on.slot] | 0, op = w[on.slot ^ 1] | 0; on.tally[won ? 0 : 1]++;
    try { if (cfg.onEnd) cfg.onEnd(i, 'duo', w, E.g); } catch (e) { /* */ }
    let n = Hub.get('netWins', 0); if (won) { n++; Hub.set('netWins', n); }
    Hub.gameOver({ score: won ? n : null, mode: 'online', won, title: won ? T('Bạn thắng!', 'You win!') : opp() + T(' thắng!', ' wins!'), lines: [T('Tỉ số trận: ', 'Match score: ') + me + ' – ' + op, T('Tỉ số với ', 'Score vs ') + opp() + ': ' + on.tally[0] + ' – ' + on.tally[1]], delay: 300, againLabel: T('Đấu lại (đổi bên)', 'Rematch (swap sides)'), format: (v) => v + T(' trận thắng online', ' online wins') });
  }
  function again() {
    if (!on) return false;
    if (on.left) { const pm = on.prev; leave(); E.setMode(pm || 'cpu'); segMark(); return true; }
    if (!on.ended) { Hub.toast(T('Đang đấu online – hết trận mới đấu lại được', 'Online match in progress – finish it first'), 2000); return true; }
    on.want = on.m + 1; send({ t: 'rm', m: on.want });
    if (on.host && on.peerWant) newMatch();
    return true;
  }
  // ---------- lớp phủ: kết nối, chờ, tạm dừng, đổi bên ----------
  function card(ctx, W, H, t1, t2, col) {
    ctx.save(); ctx.font = '900 17px ' + FONT; const w1 = ctx.measureText(t1).width; ctx.font = '700 13px ' + FONT; const w2 = t2 ? ctx.measureText(t2).width : 0;
    const pw = Math.min(W - 20, Math.max(w1, w2) + 44), ph = t2 ? 74 : 52, x = W / 2 - pw / 2, y = H / 2 - ph / 2;
    ctx.shadowColor = 'rgba(30,20,70,.35)'; ctx.shadowBlur = 20; ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 16); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = col || '#7b68c8'; ctx.beginPath(); ctx.roundRect(x, y, 6, ph, [16, 0, 0, 16]); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#352d5c'; ctx.font = '900 17px ' + FONT; ctx.fillText(t1, W / 2, y + 31);
    if (t2) { ctx.fillStyle = '#655e85'; ctx.font = '700 13px ' + FONT; ctx.fillText(t2, W / 2, y + 55); }
    ctx.restore();
  }
  function hud(ctx) {
    if (!on || !E) return; const W = E.W, H = E.H, t = now();
    try {
      ctx.save();
      // chấm kết nối + độ trễ
      // [w40] ping thật của đường truyền (Hub.net đo ngoài hàng đợi; máy cũ không có thì ping trong game) + đường đi
      let rr = 0, pt = ''; try { rr = on.room.rtt || 0; pt = on.room.path || ''; } catch (e) { /* */ }
      const bad = on.drop || on.left, rtt = Math.round(rr || on.rtt), col = bad ? '#e8536f' : !rtt ? '#9aa0b5' : rtt < 110 ? '#3fb47a' : rtt < 220 ? '#f2a93b' : '#e8536f';
      const label = on.left ? T('Đối thủ đã rời', 'Opponent left') : on.drop ? T('Đang nối lại…', 'Reconnecting…') : (rtt ? rtt + ' ms' : T('Đã kết nối', 'Connected')) + (pt === 'edge' ? ' · ' + T('máy chủ gần', 'near server') : RL() ? ' · ' + T('qua máy chủ', 'via server') : '');
      ctx.font = '800 11px ' + FONT; const lw = ctx.measureText('🌐 ' + label).width + 26, px = cfg.split === 'tb' ? 6 : W / 2 - lw / 2, py = 6; // sân trên/dưới: góc trái (giữa mép trên thường có nhân vật)
      ctx.fillStyle = 'rgba(30,24,60,.55)'; ctx.beginPath(); ctx.roundRect(px, py, lw, 18, 9); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px + 11, py + 9, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('🌐 ' + label, px + 18, py + 9.5);
      // bên của mình lúc đếm ngược
      if (E.state === 'count' && !on.ended) {
        const s = on.slot, side = FLIP() ? T('Bạn ở nửa dưới ▼', 'You are at the bottom ▼') : cfg.split === 'lr' ? (s ? T('Bạn bên phải ▶', 'You are on the right ▶') : T('◀ Bạn bên trái', '◀ You are on the left')) : s ? T('Bạn màu đỏ', 'You are red') : T('Bạn màu tím', 'You are purple');
        ctx.font = '900 14px ' + FONT; const sw = ctx.measureText(side).width + 26, sx = cfg.split === 'lr' && !FLIP() ? (s ? W - sw - 12 : 12) : W / 2 - sw / 2, sy = H - 44;
        ctx.fillStyle = s ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.roundRect(sx, sy, sw, 28, 14); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(side, sx + sw / 2, sy + 15);
      }
      ctx.textBaseline = 'alphabetic';
      if (on.left && on.ended) card(ctx, W, H, T('Đối thủ đã rời phòng', 'Your opponent left'), T('Chọn chế độ khác để chơi tiếp', 'Pick another mode to keep playing'), '#9aa0b5');
      else if (on.drop) card(ctx, W, H, T('Mất kết nối – đang nối lại…', 'Connection lost – reconnecting…'), T('Trận đấu tạm dừng', 'The match is paused'), '#f2a93b');
      else if (!on.host && (on.waitSt || !on.buf.length)) card(ctx, W, H, T('Đang chờ chủ phòng…', 'Waiting for the host…'), T('Đấu với ', 'Playing ') + opp(), '#7b68c8');
      else if (on.pzPeer) card(ctx, W, H, opp() + T(' đang tạm dừng', ' paused the game'), T('Trận đấu tiếp tục khi đối thủ quay lại', 'The match resumes when they are back'), '#f2a93b');
      else if (quiet() || (!on.host && !on.ended && on.buf.length && t - on.lastMsg > (RL() ? RELAY.slow : 1500))) card(ctx, W, H, T('Mạng chậm…', 'Slow connection…'), T('Đang chờ dữ liệu từ đối thủ', 'Waiting for data from your opponent'), '#f2a93b');
      else if (on.ended && on.want && !Hub.over) card(ctx, W, H, T('Chờ ', 'Waiting for ') + opp() + T(' đồng ý đấu lại…', ' to accept the rematch…'), T('Trận mới sẽ đổi bên', 'Sides swap in the new match'), '#7b68c8');
      ctx.restore();
    } catch (e) { try { ctx.restore(); } catch (x) { /* */ } }
    // khách: đồng bộ trạng thái tạm dừng khi cửa sổ ẩn/hiện
    if (Hub.paused !== !!on.pzMe) pz(Hub.paused ? 1 : 0);
  }
  return N;
}
