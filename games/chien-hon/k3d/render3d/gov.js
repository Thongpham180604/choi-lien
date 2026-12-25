// Bộ điều chỉnh chất lượng 3D (Tự động): đoán bậc khởi đầu theo loại máy, giữ khung hình bằng cách hạ độ phân giải TRƯỚC, chỉ hạ bậc khi
// đã hạ hết độ phân giải mà vẫn chậm; nâng lại độ phân giải rất thận trọng (không bao giờ tự nâng bậc trong một phiên) → không dao động.
// Đã học được bậc/độ phân giải hợp với máy → nhớ (localStorage) cho lần sau. Màn bị khoá 30 khung (iPhone Tiết kiệm pin) → không hạ vô ích.
const LS = 'cl:g:chien-hon:gov3';
const ORDER = ['thap', 'vua', 'cao', 'sieu'];
// trần điểm ảnh của bộ đệm 3D theo bậc (triệu px): giữ iPad / màn 4K / điện thoại DPR 3 trong ngân sách GPU và bộ nhớ (iOS ~1,5 GB cả trang)
export const PXCAP = { thap: 0.75e6, vua: 1.35e6, cao: 2.4e6, sieu: 3.7e6 };

let GPU = null;
// chuỗi GPU (không cần WEBGL_debug_renderer_info ở Chrome/Safari mới: RENDERER đã là tên thật hoặc "Apple GPU")
export function gpuName(gl) {
  if (GPU != null) return GPU; GPU = '';
  try { let g = gl, c = null; if (!g) { c = document.createElement('canvas'); g = c.getContext('webgl2') || c.getContext('webgl'); } if (!g) return GPU;
    const x = g.getExtension('WEBGL_debug_renderer_info'); GPU = String((x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || '');
    if (c) { const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } } catch (e) { GPU = ''; }
  return GPU;
}

// loại máy → { cls, q (bậc khởi đầu), why }
export function deviceClass(o = {}) {
  const N = typeof navigator !== 'undefined' ? navigator : {}, ua = N.userAgent || '', cores = N.hardwareConcurrency || 4, mem = N.deviceMemory || 0;
  const ios = o.ios != null ? o.ios : /iP(hone|ad|od)/.test(ua) || (N.platform === 'MacIntel' && N.maxTouchPoints > 1);
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const sw = typeof screen !== 'undefined' ? Math.min(screen.width, screen.height) : 800, android = /Android/i.test(ua);
  const phone = o.phone != null ? o.phone : (touch || ios || android) && sw <= 600;
  const g = (o.gpu != null ? o.gpu : gpuName(o.gl)).toLowerCase();
  const soft = /swiftshader|llvmpipe|software|basic render|microsoft basic|softpipe/.test(g);
  if (soft) return { cls: 'soft', q: 'thap', why: g };
  if (o.weak) return { cls: 'weak', q: 'thap', why: 'weak' };
  if (ios) { // Safari kẹp số nhân (2–4) và giấu GPU ("Apple GPU") → theo cỡ màn: iPhone → Vừa, iPad → Cao (trần điểm ảnh giữ an toàn)
    return phone ? { cls: 'iphone', q: 'vua', why: 'ios phone' } : { cls: 'ipad', q: 'cao', why: 'ios tablet' }; }
  if (android || phone || /adreno|mali|powervr|xclipse/.test(g)) {
    let q = 'thap'; const m = g.match(/adreno[^0-9]*(\d{3})/), mali = g.match(/mali-?g(\d+)/), xc = /xclipse|immortalis/.test(g);
    if (m) { const n = +m[1]; q = n >= 730 ? 'cao' : n >= 640 ? 'vua' : 'thap'; } else if (mali) { const n = +mali[1]; q = n >= 710 ? 'vua' : n >= 76 && n < 100 ? 'vua' : 'thap'; } else if (xc) q = 'vua'; else if (/powervr|vivante|videocore/.test(g)) q = 'thap'; else q = cores >= 8 && mem >= 6 ? 'vua' : 'thap';
    if (mem && mem <= 3) q = 'thap'; if (!phone && q === 'thap' && cores >= 8 && mem >= 6) q = 'vua';
    if (phone && q === 'cao') q = 'vua'; // điện thoại: nóng máy sau vài phút → tối đa Vừa (Cao chọn tay vẫn được)
    return { cls: phone ? 'android' : 'tablet', q, why: g || 'android' }; }
  // máy tính: card rời / Apple M → Cao; đồ hoạ tích hợp Intel/AMD cũ → Vừa; máy rất yếu → Thấp
  if (/nvidia|geforce|quadro|rtx|radeon rx|radeon pro|apple m\d|apple gpu|arc\(tm\)|intel\(r\) arc/.test(g)) return { cls: 'desktop', q: cores >= 4 ? 'cao' : 'vua', why: g };
  if (/intel|uhd|iris|hd graphics|radeon\(tm\)|radeon graphics|vega/.test(g)) return { cls: 'igpu', q: /iris xe|iris\(r\) xe|radeon graphics|780m|680m/.test(g) && cores >= 8 ? 'cao' : 'vua', why: g };
  if (cores <= 2 || (mem && mem <= 2)) return { cls: 'weak', q: 'thap', why: 'cores' };
  return { cls: touch ? 'tablet' : 'desktop', q: cores >= 8 ? 'cao' : 'vua', why: g || 'unknown' };
}

const load = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } };
const save = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) { /* */ } };

// bậc khởi đầu (Tự động): đã học từ phiên trước (cùng loại máy) hoặc đoán theo máy
export function startQ(o = {}) { const d = deviceClass(o), L = load(); if (L && L.cls === d.cls && ORDER.indexOf(L.q) >= 0 && ORDER.indexOf(L.q) <= ORDER.indexOf(d.q) + 0) return { ...d, q: L.q, scale: Math.max(0.6, Math.min(1, L.s || 1)), learned: 1 }; return { ...d, scale: 1 }; }

// Gov: gắn vào Stage (dùng st.scale, st.q.minPx, st.alloc) – view3d gọi tick(dt giây, ms CPU của khung) mỗi khung đang đánh
export class Gov {
  constructor(st, o = {}) {
    this.st = st; this.o = o; this.off = 0; this.auto = true; this.cls = o.cls || '';
    this.win = new Float32Array(64); this.n = 0; this.wt = 0; this.cpu = 0; this.hold = 1.2; this.slow = 0; this.good = 0; this.upT = -1e9; this.back = 10; this.block = 0; this.t = 0; this.ceil = 1; this.vs = 1 / 60; this.drops = 0; this.big = 0; this.pin = 0; this.log = [];
  }
  // sau đổi bậc / đổi cỡ: bỏ dữ liệu cũ, chờ một chút
  reset(h = 1) { this.n = 0; this.wt = 0; this.cpu = 0; this.slow = 0; this.good = 0; this.hold = Math.max(this.hold, h); }
  setScale(s) { const st = this.st; s = Math.max(st.q.minPx, Math.min(1, s)); if (Math.abs(s - st.scale) < 0.004) return false; st.scale = s; st.alloc(); return true; }
  // vs: khoảng khung của màn (main.js đo lúc rảnh); dt: khoảng cách khung thật (gồm GPU), cpu: ms JS của khung
  tick(dt, cpu, vs) {
    if (this.off || !this.auto) return; if (vs > 0.004 && vs < 0.045) this.vs = vs;
    this.t += dt; if (dt <= 0) return;
    // khựng lớn (nạp, GC, tab ẩn): bỏ qua một khung lẻ. (đợt 43) Nhưng nếu khung nào cũng > 250 ms (máy quá tải, < 4 khung/giây) thì đó KHÔNG phải
    // khựng lẻ – trước đây bộ điều chỉnh bỏ qua hết nên không bao giờ hạ độ phân giải, trang đứng ở 3 khung/giây mãi → tính như khung 250 ms
    if (dt > 0.25) { if (dt < 3 && ++this.big >= 3) dt = 0.25; else { this.hold = Math.max(this.hold, 0.6); return; } } else this.big = 0;
    if (this.n < 64) this.win[this.n++] = dt; this.wt += dt; this.cpu += cpu || 0; if (this.wt < 0.5) return;
    const n = this.n, a = this.win.subarray(0, n); a.sort(); const med = a[n >> 1], p10 = a[Math.floor(n * 0.1)], p90 = a[Math.floor(n * 0.9)], cpuAvg = this.cpu / n / 1000;
    let sum = 0; for (let i = 0; i < n; i++) sum += Math.min(a[i], 0.1); const avg = sum / n; this.n = 0; this.wt = 0; this.cpu = 0;
    if (this.hold > 0) { this.hold -= 0.5; return; }
    // nhắm 60 khung/giây (màn 120 Hz cũng chỉ đuổi 60); ngân sách = 1/52 s
    const goal = Math.max(this.vs, 1 / 60), budget = goal * 1.16; // màn 120 Hz: vẫn nhắm 60
    // màn bị khoá 30 Hz (iOS Tiết kiệm pin, trình duyệt hãm): main.js đo nhịp màn lúc rảnh (khung không vẽ) → vs = 1/30 → ngân sách 33 ms,
    // không hạ chất lượng vô ích (khoá 30 Hz không phải do GPU quá tải)
    const st = this.st;
    if (avg > budget) { this.good = 0; const sev = avg > budget * 1.6; if (++this.slow >= 2 || sev) { this.slow = 0;
      // vừa nâng đã phải hạ → mức vừa nâng là quá sức: đặt trần thấp hơn nó, khoá nâng lâu hơn (không dao động)
      if (this.t - this.upT < 6) { this.ceil = Math.min(this.ceil, st.scale * 0.97); this.back = Math.min(240, this.back * 2); this.block = this.t + this.back; }
      // hạ độ phân giải trước (diện tích điểm ảnh ~ thời gian GPU), từng bước 6–20 %, tối thiểu minPx của bậc
      if (st.scale > st.q.minPx + 0.004) { const k = Math.max(0.8, Math.min(0.94, Math.sqrt(budget / avg))); this.setScale(st.scale * k); this.hold = 0.5; this.note('px', st.scale); return; }
      // đã hạ hết mà vẫn chậm rõ → hạ một bậc (bậc mới bắt đầu ở 85 % độ phân giải: không nhảy lên rồi lại hạ)
      const i = ORDER.indexOf(st.qid); if (i > 0 && (avg > budget * 1.12 || sev)) {
        // (đợt 43) bậc do người chơi chọn (Cao/Vừa…, onDrop trả false): không hạ bậc được → GIỮ độ phân giải tối thiểu. Trước đây vẫn đặt lại 85 %
        // như vừa hạ bậc → 1 s sau lại hạ về tối thiểu → lặp mãi: canvas đổi cỡ + dựng lại mọi bộ đệm ~1 lần/giây (hình nhoè–nét nhấp nháy, giật)
        if (!this.onDrop || this.onDrop(ORDER[i - 1]) === false) { this.hold = 4; if (!this.pin) { this.pin = 1; this.note('min', st.scale); } return; }
        this.drops++; this.hold = 1.5; this.ceil = 1; this.note('q', ORDER[i - 1]); this.setScale(0.85); this.learn(); } } return; }
    this.slow = 0;
    // dư sức: nâng độ phân giải từng chút (≤ trần đã học, không tự nâng bậc), cần 6 cửa sổ (3 s) liền mượt và CPU < 55% ngân sách
    if (st.scale < this.ceil - 0.01 && avg <= goal * 1.06 && cpuAvg < goal * 0.55 && this.t > this.block) { if (++this.good >= 6) { this.good = 0; this.upT = this.t; this.setScale(Math.min(this.ceil, st.scale * 1.06)); this.hold = 1; this.note('px+', st.scale); this.learn(); } } else this.good = 0;
  }
  note(k, v) { if (this.log.length > 30) this.log.shift(); this.log.push([+this.t.toFixed(1), k, typeof v === 'number' ? +v.toFixed(2) : v]); }
  learn() { if (!this.cls) return; save({ cls: this.cls, q: this.st.qid, s: +this.st.scale.toFixed(2) }); }
}
