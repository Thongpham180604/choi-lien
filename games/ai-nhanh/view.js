// [w20] Khung canvas co giãn (dùng chung, mỗi game giữ một bản sao): kích thước logic W×H đi theo tỉ lệ vùng chơi.
// Điện thoại dọc → sân cao hơn (tới maxH); màn ngang (iPad/máy tính/điện thoại xoay ngang) → sân thấp lại tới minH và rộng ra tới maxW,
// nên mọi thứ được vẽ to hơn thay vì một cột hẹp giữa màn. Đang chơi thì giữ nguyên cỡ (lock), ván mới mới áp cỡ mới.
export function fluidView(o) {
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d'), area = cv.parentElement, app = cv.closest('.app'), top = app && app.querySelector('.top');
  if (app) app.classList.add('fluid');
  const v = { cv, ctx, W: o.W, H: o.H, k: 1, px: 1, lock: false, side: false };
  let last = '';
  function dims(A) { const r0 = o.W / o.H; let w, h;
    if (A <= r0) { w = o.W; h = Math.min(o.maxH || o.H, o.W / A); }
    else { const f = Math.min(1, (A - r0) / ((o.flatAt || 1.3) - r0)); h = o.H - (o.H - (o.minH || o.H)) * f; w = Math.min(o.maxW || o.W, Math.max(o.W, h * A)); }
    return [Math.round(w), Math.round(h)]; }
  function fit() {
    const aw = app ? app.clientWidth : 0, ah = app ? app.clientHeight : 0;
    const sd = !!(app && top && top.childElementCount > 0 && ah > 430 && aw > ah * 1.05);
    if (app && sd !== app.classList.contains('side')) { app.classList.toggle('side', sd); last = ''; requestAnimationFrame(fit); return; }
    const bw = Math.floor(area.clientWidth), bh = Math.floor(area.clientHeight); if (!bw || !bh) return;
    if (!v.lock) { const [w, h] = dims(bw / bh); if (w !== v.W || h !== v.H) { v.W = w; v.H = h; last = ''; if (o.onSize) o.onSize(w, h); } }
    const k = Math.min(bw / v.W, bh / v.H), cw = Math.floor(v.W * k), ch = Math.floor(v.H * k);
    let dpr = Math.min(window.devicePixelRatio || 1, 2); if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (cw * ch)));
    const key = cw + 'x' + ch + '@' + dpr + ':' + v.W + 'x' + v.H; if (key === last) return; last = key;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    v.k = k; v.px = cw * dpr / v.W; ctx.setTransform(v.px, 0, 0, v.px, 0, 0); if (o.onFit) o.onFit(v); }
  v.fit = fit;
  v.setLock = (on) => { v.lock = on; if (!on) fit(); };
  v.begin = () => ctx.setTransform(v.px, 0, 0, v.px, 0, 0);
  v.at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * v.W, (e.clientY - r.top) / r.height * v.H]; };
  v.pointer = (h) => { let down = false;
    cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const [x, y] = v.at(e); h.down && h.down(x, y, e); });
    cv.addEventListener('pointermove', (e) => { const [x, y] = v.at(e); h.move && h.move(x, y, down, e); });
    const up = (e) => { if (!down) return; down = false; const [x, y] = v.at(e); h.up && h.up(x, y, e); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); };
  if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(area); addEventListener('resize', () => fit());
  fit();
  return v;
}
// Lớp nền vẽ sẵn theo cỡ sân + độ phân giải (đổi cỡ thì vẽ lại) – mỗi khung hình chỉ còn một lệnh drawImage
const CACHE = new Map();
export function cached(ctx, id, W, H, paint) {
  const s = Math.min(3, ctx.getTransform().a || 1); let L = CACHE.get(id);
  if (!L || L.W !== W || L.H !== H || L.s !== s) { const c = (L && L.c) || document.createElement('canvas'); c.width = Math.max(1, Math.ceil(W * s)); c.height = Math.max(1, Math.ceil(H * s)); const x = c.getContext('2d'); x.setTransform(s, 0, 0, s, 0, 0); paint(x, W, H); L = { c, W, H, s }; CACHE.set(id, L); }
  ctx.drawImage(L.c, 0, 0, W, H);
}
