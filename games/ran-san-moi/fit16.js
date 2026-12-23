// Đợt 16b – canvas phủ kín khung (iPad, máy tính, điện thoại): vùng chơi phóng to hết mức theo tỉ lệ, giữ nét theo devicePixelRatio;
// thanh chế độ/trạng thái (o.top) nằm gọn trong lề thừa sát mép vùng chơi (trên hoặc trái) thay vì chiếm chỗ; lề thừa phủ nền mờ lấy màu từ cảnh.
// o.ext = [VWmax, VHmax]: game tự vẽ cảnh rộng hơn W×H – canvas nở theo khung tới tối đa VWmax×VHmax,
// gốc tọa độ vẫn là góc vùng lõi W×H (view.ox, view.oy = phần nở thêm mỗi bên; view.VW×view.VH = cả cảnh nhìn thấy).
export function fit16(cv, W, H, o = {}) {
  const box = cv.parentElement, app = o.app || box.parentElement, top = o.top || null, ext = o.ext || null;
  const ctx = cv.getContext('2d'), view = { ctx, scale: 1, w: W, h: H, resize, ox: 0, oy: 0, VW: W, VH: H, css: 1, onResize: o.onResize };
  const wrap = document.createElement('div'), amb = document.createElement('canvas'), actx = amb.getContext('2d');
  wrap.className = 'kit-amb'; wrap.setAttribute('aria-hidden', 'true'); amb.width = 40; amb.height = 24; wrap.appendChild(amb); app.insertBefore(wrap, app.firstChild);
  app.classList.add('kit-fit'); box.classList.add('fit-box'); if (top) top.classList.add('fit-top');
  let margin = false, last = '';
  const px = (v) => parseFloat(v) || 0;
  function resize() {
    const aw = app.clientWidth, ah = app.clientHeight; if (!aw || !ah) return;
    const cs = getComputedStyle(app), pl = px(cs.paddingLeft), pt = px(cs.paddingTop); let iw = aw - pl - px(cs.paddingRight), ih = ah - pt - px(cs.paddingBottom);
    let lay = 'none';
    // điện thoại xoay ngang: cổng game đặt thanh nhỏ (⋮ ✕) ở mép trái giữa màn – chừa chỗ để thanh cột không bị che
    const gut = innerHeight <= 520 && innerWidth > innerHeight ? Math.max(0, 58 - pl) : 0;
    // có phím ảo của Hub (hai góc dưới): thanh cột không được thò xuống vùng phím
    const padH = document.body.classList.contains('hub-has-pad') && innerWidth <= innerHeight ? 240 : 0; // [w27] màn ngang: phím ảo nằm bên phải, cột trái trống
    // vùng chơi còn trừ lề dưới chừa cho phím ảo (margin-bottom của .area) – không thì thanh chế độ bị đặt đè lên bàn chơi
    const bcs = getComputedStyle(box), mbx = px(bcs.marginBottom), ihb = Math.max(1, ih - mbx), mr = px(bcs.marginRight); // [w27] lề phải chừa cho phím ảo
    iw = iw - mr;
    const s0 = Math.min(iw / W, ihb / H), mx = (iw - W * s0) / 2, my = (ihb - H * s0) / 2;
    if (top && top.childElementCount && getComputedStyle(top).display !== 'none') {
      app.dataset.lay = 'm-row'; const rw = top.offsetWidth, rh = top.offsetHeight;
      app.dataset.lay = 'm-col'; const cw = top.offsetWidth, ch = top.offsetHeight;
      if (my >= rh + 8 && rw <= iw) { lay = 'over-top'; top.style.left = Math.max(pl, pl + (iw - rw) / 2) + 'px'; top.style.top = Math.max(pt, pt + my - rh - 6) + 'px'; }
      else if (mx >= cw + 12 + gut && Math.max(0, Math.min(my, ih - ch)) + ch <= ih - padH) { lay = 'over-side'; top.style.left = Math.max(pl, pl + mx - cw - 10) + 'px'; top.style.top = (pt + Math.max(0, Math.min(my, ih - ch))) + 'px'; }
      else {
        // không lọt vào lề: so cỡ vùng chơi khi thanh nằm trên (flow) với khi thanh thành cột bên trái (side) – chọn cách cho vùng chơi to hơn
        app.dataset.lay = 'flow'; top.style.left = top.style.top = ''; box.style.marginLeft = '';
        const sf = Math.min(box.clientWidth / W, box.clientHeight / H), ss = Math.min((iw - cw - 12 - gut) / W, ih / H);
        if (ch <= ih - padH && ss > sf * 1.03) { lay = 'side'; top.style.left = (pl + gut) + 'px'; top.style.top = (pt + Math.max(0, (ih - padH - ch) / 2)) + 'px'; }
        else lay = 'flow';
      }
      box.style.marginLeft = lay === 'side' ? (cw + 12 + gut) + 'px' : '';
    }
    app.dataset.lay = lay;
    const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
    const s = Math.min(bw / W, bh / H), VW = ext ? Math.max(W, Math.min(ext[0], bw / s)) : W, VH = ext ? Math.max(H, Math.min(ext[1], bh / s)) : H;
    const cw = Math.floor(VW * s), chh = Math.floor(VH * s), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = [bw, bh, cw, chh, dpr].join(); if (key === last) return; last = key;
    cv.style.width = cw + 'px'; cv.style.height = chh + 'px'; cv.style.left = Math.round((bw - cw) / 2) + 'px'; cv.style.top = Math.round((bh - chh) / 2) + 'px';
    const pw = Math.round(cw * dpr), ph = Math.round(chh * dpr); if (cv.width !== pw) cv.width = pw; if (cv.height !== ph) cv.height = ph;
    view.VW = cw / s; view.VH = chh / s; view.ox = (view.VW - W) / 2; view.oy = (view.VH - H) / 2; view.css = s; cv._fit = view;
    view.scale = s * dpr; ctx.setTransform(view.scale, 0, 0, view.scale, view.ox * view.scale, view.oy * view.scale);
    cv.dataset.core = [Math.round(view.ox * s), Math.round(view.oy * s), Math.round(W * s), Math.round(H * s)].join();
    const bs = app.style, cl = Math.round((bw - cw) / 2 + view.ox * s), ct = Math.round((bh - chh) / 2 + view.oy * s); bs.setProperty('--fit-x', cl + 'px'); bs.setProperty('--fit-y', ct + 'px'); bs.setProperty('--fit-r', Math.round(bw - cl - W * s) + 'px'); bs.setProperty('--fit-b', Math.round(bh - ct - H * s) + 'px'); bs.setProperty('--fit-s', s.toFixed(4));
    margin = bw - cw > 24 || bh - chh > 24; wrap.hidden = !margin; if (margin) tint();
    if (view.onResize) view.onResize(view);
  }
    // cảnh thu nhỏ đặt đúng chỗ, mép cảnh kéo dài ra lề → nền mờ như cảnh nối tiếp ra ngoài
  function tint() {
    try {
      const bw = app.clientWidth, bh = app.clientHeight, r = cv.getBoundingClientRect(), ar = app.getBoundingClientRect(); if (!bw || !bh || !cv.width) return;
      const AW = 40, AH = Math.max(8, Math.min(80, Math.round(AW * bh / bw))); if (amb.width !== AW || amb.height !== AH) { amb.width = AW; amb.height = AH; }
      const k = AW / bw, x0 = (r.left - ar.left) * k, y0 = (r.top - ar.top) * k, w0 = r.width * k, h0 = r.height * k, sw = cv.width, sh = cv.height, e = Math.max(1, sw / 60);
      actx.drawImage(cv, x0, y0, w0, h0);
      if (x0 > 0) { actx.drawImage(cv, 0, 0, e, sh, 0, y0, x0 + 0.5, h0); actx.drawImage(cv, sw - e, 0, e, sh, x0 + w0 - 0.5, y0, AW - x0 - w0 + 0.5, h0); }
      if (y0 > 0) { actx.drawImage(amb, 0, y0 + 0.5, AW, 1, 0, 0, AW, y0 + 0.5); actx.drawImage(amb, 0, y0 + h0 - 1.5, AW, 1, 0, y0 + h0 - 0.5, AW, AH - y0 - h0 + 0.5); }
    } catch (er) { /* */ }
  }
  // nền chỉ cần đổi màu chậm theo cảnh: 1,2 s một lần (đọc ngược canvas lớn tốn kém, không làm mỗi khung hình)
  setInterval(() => { if (margin && !document.hidden) tint(); }, 1200);
  // ResizeObserver: dời sang khung hình kế tiếp (đổi bố cục ngay trong callback gây lỗi "ResizeObserver loop")
  let rq = 0; const later = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; resize(); }); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(later); ro.observe(app); ro.observe(box); if (top) ro.observe(top); }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); requestAnimationFrame(resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  return view;
}
// tọa độ con trỏ → tọa độ game (tính cả phần cảnh nở thêm)
export function fitPoint(cv, W, H, e) { const r = cv.getBoundingClientRect(), f = cv._fit || { VW: W, VH: H, ox: 0, oy: 0 }; return { x: (e.clientX - r.left) / r.width * f.VW - f.ox, y: (e.clientY - r.top) / r.height * f.VH - f.oy }; }
