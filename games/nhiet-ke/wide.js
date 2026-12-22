// Bố cục ngang cho game thiết kế dọc (w19): khi màn hình nằm ngang (điện thoại xoay ngang, iPad, máy tính), vùng chơi chính được phóng to
// hết chiều cao, còn thanh trên (tiêu đề/chuyển màn) và thanh dưới (nút) dời sang một cột bên phải cùng thanh chọn chế độ.
// Game vẫn vẽ theo toạ độ W×H như cũ vào một canvas ẩn; mỗi khung hình chép từng vùng ra canvas hiển thị, toạ độ chạm được đổi ngược lại.
// o: { top, bot } – chiều cao (đơn vị game) thanh trên/dưới; { side } – bề rộng cột bên (mặc định W).
export function wideCanvas(W, H, o) {
  const top = o.top, bot = o.bot, Hm = H - top - bot, S = o.side || W;
  const cv = document.getElementById('cv'), box = cv.parentElement, app = box.parentElement, bar = app.querySelector(':scope > .top');
  const vctx = cv.getContext('2d'), off = document.createElement('canvas'), octx = off.getContext('2d');
  const v = { wide: false, s: 1, k: 1, LW: W, LH: H, ctx: vctx };
  let last = '';
  if (getComputedStyle(app).position === 'static') app.style.position = 'relative';
  // chỉ theo khung cửa sổ (không theo hộp chứa) → không dao động khi thanh chế độ đổi chỗ
  function decide() {
    const iw = innerWidth, ih = innerHeight; if (iw <= ih) return false;
    return Math.min(iw / (W + S), ih / Hm) > Math.min(iw / W, ih / H) * 1.08;
  }
  function placeBar() {
    if (!bar) return;
    const st = bar.style;
    const kids = Array.prototype.slice.call(bar.children);
    if (!v.wide || !bar.childElementCount) { st.position = st.left = st.top = st.width = st.zIndex = st.maxWidth = st.flexDirection = st.transform = ''; kids.forEach((k) => { k.style.flexDirection = ''; }); return; }
    kids.forEach((k) => { k.style.flexDirection = 'row'; });
    const r = cv.getBoundingClientRect(), a = app.getBoundingClientRect(), s = v.s;
    st.position = 'absolute'; st.zIndex = '3'; st.flexDirection = 'row'; st.maxWidth = Math.floor((S - 16) * s) + 'px'; st.width = st.maxWidth;
    st.left = Math.round(r.left - a.left + (W + 8) * s) + 'px'; st.top = Math.round(r.top - a.top + (top + 14) * s) + 'px';
  }
  function resize() {
    const w = decide();
    if (w !== v.wide) { v.wide = w; last = ''; if (!w) placeBar(); }
    if (bar && v.wide && bar.style.position !== 'absolute') { bar.style.position = 'absolute'; }
    const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
    const LW = v.wide ? W + S : W, LH = v.wide ? Hm : H, s = Math.min(bw / LW, bh / LH);
    const cw = Math.floor(LW * s), ch = Math.floor(LH * s);
    let dpr = Math.min(window.devicePixelRatio || 1, 3); if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (cw * ch)));
    const key = [cw, ch, dpr, v.wide].join(); if (key === last) { placeBar(); return; } last = key;
    v.LW = LW; v.LH = LH; v.s = s; v.k = s * dpr;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    if (v.wide) { off.width = Math.ceil(W * v.k); off.height = Math.ceil(H * v.k); octx.setTransform(v.k, 0, 0, v.k, 0, 0); v.ctx = octx; }
    else { off.width = off.height = 1; vctx.setTransform(v.k, 0, 0, v.k, 0, 0); v.ctx = vctx; }
    placeBar();
  }
  // chép các vùng từ canvas ẩn ra canvas hiển thị
  function present() {
    if (!v.wide) return;
    const k = v.k, c = vctx, mw = Math.round(W * k), mh = cv.height, sx = mw, sw = cv.width - mw;
    const tY = Math.round(top * k), bH = Math.round(bot * k), mH = Math.min(off.height - tY, Math.round(Hm * k)), ow = Math.min(off.width, mw);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(off, 0, tY, ow, mH, 0, 0, mw, mh);
    // nền cột bên: kéo giãn mép trái nền game (cùng tông, cùng dải màu dọc) + lớp sáng nhẹ, đường phân cách
    if (o.bg === 'top' && tY > 0) c.drawImage(off, 1, 0, 1, tY, sx, 0, sw, mh); else c.drawImage(off, 0, tY, Math.max(1, Math.round(k)), mH, sx, 0, sw, mh);
    c.fillStyle = o.bg === 'top' ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.32)'; c.fillRect(sx, 0, sw, mh);
    c.fillStyle = 'rgba(108,88,191,.14)'; c.fillRect(sx, Math.round(10 * k), Math.max(1, Math.round(k)), mh - Math.round(20 * k));
    const dx = sx + Math.round((sw - ow) / 2);
    if (tY > 0) c.drawImage(off, 0, 0, ow, tY, dx, 0, ow, tY);
    if (bH > 0) c.drawImage(off, 0, off.height - bH, ow, bH, dx, mh - bH, ow, bH);
  }
  // toạ độ chạm (trên canvas hiển thị) → toạ độ game W×H
  function at(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * v.LW, y = (e.clientY - r.top) / r.height * v.LH;
    if (!v.wide) return [x, y];
    if (x < W) return [x, y + top];
    const xs = x - W - (S - W) / 2;
    if (y < top) return [xs, y];
    if (y >= Hm - bot) return [xs, y - (Hm - bot) + H - bot];
    return [-999, -999];
  }
  let rq = 0; const later = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; resize(); }); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(later); ro.observe(box); ro.observe(app); }
  addEventListener('resize', later); addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); requestAnimationFrame(resize);
  return { cv, W, H, view: v, get ctx() { return v.ctx; }, get wide() { return v.wide; }, at, present, wrap: (fn) => () => { fn(); present(); } };
}
// Chuột/chạm theo toạ độ game (tính cả bố cục ngang)
export function wpointer(C, h) {
  const cv = C.cv; let down = false;
  cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const [x, y] = C.at(e); h.down && h.down(x, y, e); });
  cv.addEventListener('pointermove', (e) => { const [x, y] = C.at(e); h.move && h.move(x, y, down, e); });
  const up = (e) => { if (!down) return; down = false; const [x, y] = C.at(e); h.up && h.up(x, y, e); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
