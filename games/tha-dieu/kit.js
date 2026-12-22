// Bộ công cụ nhỏ dùng chung cho các game canvas của GameGame (mỗi game giữ một bản sao để tự chạy độc lập).
export const Hub = window.Hub;
export const T = (vi, en) => Hub.t(vi, en);
export const $ = (id) => document.getElementById(id);
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
export const FONT = '"Be Vietnam Pro",system-ui,sans-serif';
export const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function shuffle(a, r = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function fmt(n) { n = Math.round(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); }

// Đợt 16b – canvas phủ kín khung (iPad, máy tính, điện thoại): vùng chơi phóng to hết mức theo tỉ lệ, giữ nét theo devicePixelRatio;
// thanh chế độ/trạng thái (o.top) nằm gọn trong lề thừa sát mép vùng chơi (trên hoặc trái) thay vì chiếm chỗ; lề thừa phủ nền mờ lấy màu từ cảnh.
// o.ext = [VWmax, VHmax]: game tự vẽ cảnh rộng hơn W×H – canvas nở theo khung tới tối đa VWmax×VHmax,
// gốc tọa độ vẫn là góc vùng lõi W×H (view.ox, view.oy = phần nở thêm mỗi bên; view.VW×view.VH = cả cảnh nhìn thấy).
function fit16(cv, W, H, o = {}) {
  const box = cv.parentElement, app = o.app || box.parentElement, top = o.top || null, ext = o.ext || null, W0 = W, H0 = H; let rot = false;
  const ctx = cv.getContext('2d'), view = { ctx, scale: 1, w: W, h: H, resize, ox: 0, oy: 0, VW: W, VH: H, css: 1, onResize: o.onResize };
  const wrap = document.createElement('div'), amb = document.createElement('canvas'), actx = amb.getContext('2d');
  wrap.className = 'kit-amb'; wrap.setAttribute('aria-hidden', 'true'); amb.width = 40; amb.height = 24; wrap.appendChild(amb); app.insertBefore(wrap, app.firstChild);
  app.classList.add('kit-fit'); box.classList.add('fit-box'); if (top) top.classList.add('fit-top');
  let margin = false, last = '';
  const px = (v) => parseFloat(v) || 0;
  function resize() {
    const aw = app.clientWidth, ah = app.clientHeight; if (!aw || !ah) return;
    const cs = getComputedStyle(app), pl = px(cs.paddingLeft), pt = px(cs.paddingTop), iw = aw - pl - px(cs.paddingRight), ih = ah - pt - px(cs.paddingBottom);
    let lay = 'none';
    // [w19] o.rotate: game nằm ngang trên điện thoại dọc → xoay canvas -90° (to gấp ~3 lần, người chơi cầm ngang máy)
    rot = !!o.rotate && Hub.isTouch && ih > iw && Math.min(ih / W0, iw / H0) > 1.3 * Math.min(iw / W0, ih / H0); W = rot ? H0 : W0; H = rot ? W0 : H0;
    // điện thoại xoay ngang: cổng game đặt thanh nhỏ (⋮ ✕) ở mép trái giữa màn – chừa chỗ để thanh cột không bị che
    const gut = innerHeight <= 520 && innerWidth > innerHeight ? Math.max(0, 58 - pl) : 0;
    // có phím ảo của Hub (hai góc dưới): thanh cột không được thò xuống vùng phím
    const padH = document.body.classList.contains('hub-has-pad') ? 200 : 0;
    const s0 = Math.min(iw / W, ih / H), mx = (iw - W * s0) / 2, my = (ih - H * s0) / 2;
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
    cv._rot = view.rot = rot; cv.style.transform = rot ? 'rotate(-90deg)' : '';
    if (rot) { const s = Math.min(bw / H0, bh / W0), cw = Math.floor(W0 * s), chh = Math.floor(H0 * s), dpr = Math.min(window.devicePixelRatio || 1, 3), key = ['r', bw, bh, cw, chh, dpr].join(); W = W0; H = H0; if (key === last) return; last = key;
      cv.style.width = cw + 'px'; cv.style.height = chh + 'px'; cv.style.left = Math.round((bw - cw) / 2) + 'px'; cv.style.top = Math.round((bh - chh) / 2) + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(chh * dpr);
      view.VW = W0; view.VH = H0; view.ox = view.oy = 0; view.css = s; cv._fit = view; view.scale = s * dpr; ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0); wrap.hidden = true; if (view.onResize) view.onResize(view); return; }
    W = W0; H = H0;
    const s = Math.min(bw / W, bh / H), VW = ext ? Math.max(W, Math.min(ext[0], bw / s)) : W, VH = ext ? Math.max(H, Math.min(ext[1], bh / s)) : H;
    const cw = Math.floor(VW * s), chh = Math.floor(VH * s), dpr = Math.min(window.devicePixelRatio || 1, 3);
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
  if (window.ResizeObserver) { const ro = new ResizeObserver(later); ro.observe(app); if (top) ro.observe(top); }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); requestAnimationFrame(resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  return view;
}
// Canvas khớp khung, trả về ngữ cảnh vẽ theo tọa độ game W×H (ext: xem fit16)
export function canvas(W, H, ext, rotate) {
  const cv = $('cv'), app = cv.parentElement.parentElement, view = fit16(cv, W, H, { ext, rotate, top: app.querySelector(':scope > .top') });
  return { cv, view, W, H, get rot() { return !!view.rot; }, get ctx() { return view.ctx; }, get ox() { return view.ox; }, get oy() { return view.oy; }, get VW() { return view.VW; }, get VH() { return view.VH; } };
}
// Chuột/chạm quy về tọa độ game
export function pointer(cv, W, H, h) {
  const at = (e) => { const r = cv.getBoundingClientRect(), f = cv._fit || { VW: W, VH: H, ox: 0, oy: 0 }; return [(e.clientX - r.left) / r.width * f.VW - f.ox, (e.clientY - r.top) / r.height * f.VH - f.oy]; };
  let down = false;
  cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const [x, y] = at(e); h.down && h.down(x, y, e); });
  cv.addEventListener('pointermove', (e) => { const [x, y] = at(e); h.move && h.move(x, y, down, e); });
  const up = (e) => { if (!down) return; down = false; const [x, y] = at(e); h.up && h.up(x, y, e); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
// Bàn phím: trạng thái phím đang giữ + sự kiện nhấn
export function keys(onDown) {
  const held = new Set();
  addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('input,select,textarea')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat && onDown) onDown(e.code, e); held.add(e.code); });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  return held;
}
// Nút chọn chế độ (#seg)
export function seg(list, cur, onPick) {
  const el = $('seg'); if (!el) return;
  const draw = (c) => { el.innerHTML = list.map(([id, vi, en]) => '<button data-m="' + id + '" aria-pressed="' + (id === c) + '">' + T(vi, en) + '</button>').join(''); };
  draw(cur);
  el.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; Hub.sound.play('click'); draw(b.dataset.m); onPick(b.dataset.m); };
  return draw;
}
// Hạt hiệu ứng (không cấp phát mảng mới mỗi khung hình; hạt co lại khi tắt dần, có vòng sóng xung kích và tia lửa)
export function particles() {
  const ps = []; const MAX = 360;
  const add = (p) => { if (ps.length >= MAX) ps.shift(); ps.push(p); return p; };
  return {
    burst(x, y, c, n = 10, sp = 120, g = 300) { if (Hub.reducedMotion) n = Math.min(n, 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.3 + Math.random()); add({ k: 0, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.3, g, life: 0.5 + Math.random() * 0.4, t: 0, c, r: 2 + Math.random() * 2.5 }); } },
    // tia lửa: vệt sáng dài theo hướng bay
    spark(x, y, c, n = 8, sp = 220) { if (Hub.reducedMotion) n = Math.min(n, 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.4 + Math.random() * 0.8); add({ k: 2, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 120, life: 0.25 + Math.random() * 0.25, t: 0, c, r: 1.6 }); } },
    // vòng sóng lan ra
    ring(x, y, c, r = 34, life = 0.45) { if (!Hub.reducedMotion) add({ k: 1, x, y, vx: 0, vy: 0, g: 0, life, t: 0, c, r }); },
    text(x, y, s, c, size = 14) { add({ k: 3, x, y, vx: 0, vy: -42, g: 0, life: 0.95, t: 0, c, s, r: size }); },
    update(dt) { let j = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i]; p.t += dt; if (p.t >= p.life) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; ps[j++] = p; } ps.length = j; },
    draw(ctx) { const a0 = ctx.globalAlpha; for (let i = 0; i < ps.length; i++) { const p = ps[i], f = p.t / p.life, al = 1 - f;
        if (p.k === 3) { const sc = f < 0.15 ? 0.6 + f / 0.15 * 0.5 : f < 0.3 ? 1.1 - (f - 0.15) / 0.15 * 0.1 : 1; ctx.globalAlpha = a0 * Math.min(1, al * 1.6); ctx.font = '900 ' + (p.r * sc).toFixed(1) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,22,60,.55)'; ctx.strokeText(p.s, p.x, p.y); ctx.fillStyle = p.c; ctx.fillText(p.s, p.x, p.y); continue; }
        ctx.globalAlpha = a0 * al;
        if (p.k === 1) { ctx.strokeStyle = p.c; ctx.lineWidth = 3 * al + 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.25 + 0.75 * Math.sqrt(f)), 0, 6.2832); ctx.stroke(); continue; }
        if (p.k === 2) { ctx.strokeStyle = p.c; ctx.lineWidth = p.r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke(); continue; }
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.35 + 0.65 * al), 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = a0; },
    get count() { return ps.length; },
    clear() { ps.length = 0; }
  };
}
export function text(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.fillStyle = color;
  const tf = ctx.getTransform(), sc = tf.a || 1, cw = ctx.canvas.width / sc, mw = align === 'center' ? 2 * Math.min(x, cw - x) - 10 : align === 'right' ? x - 5 : cw - x - 5;
  if (!tf.b && !tf.e && !tf.f && mw > 40 && mw < 2000) { const w = ctx.measureText(s).width; if (w > mw) ctx.font = weight + ' ' + Math.max(7, size * mw / w).toFixed(1) + 'px ' + FONT; }
  ctx.fillText(s, x, y);
}
export function panel(ctx, x, y, w, h, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
// Lời nhắc bắt đầu ở giữa màn: thẻ nổi có nút Chơi đập nhịp, luật ngắn (tự xuống dòng) và kỷ lục (o.best); trả về khung thẻ
export function prompt(ctx, W, H, title, sub, o = {}) {
  const t = Hub.reducedMotion ? 0 : performance.now() / 1000;
  ctx.fillStyle = 'rgba(29,22,56,.46)'; ctx.fillRect(0, 0, W, H);
  const cw = Math.min(W - 28, 310); ctx.font = '700 13px ' + FONT; const L = sub ? wrap(ctx, sub, cw - 32).slice(0, 4) : [];
  const ch = 92 + L.length * 17 + (o.best ? 26 : 0), cx = W / 2 - cw / 2, cy = H / 2 - ch / 2 + 12;
  ctx.save(); ctx.shadowColor = 'rgba(20,12,50,.38)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 9; panel(ctx, cx, cy, cw, ch, 22, '#fff'); ctx.restore();
  const gr = ctx.createLinearGradient(0, cy, 0, cy + 50); gr.addColorStop(0, '#efe9ff'); gr.addColorStop(1, 'rgba(239,233,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(cx, cy, cw, 50, [22, 22, 0, 0]); ctx.fill();
  const pr = 26 + Math.sin(t * 4) * 2; ctx.fillStyle = 'rgba(108,88,191,.18)'; ctx.beginPath(); ctx.arc(W / 2, cy, pr + 8 + (t * 20 % 10), 0, 7); ctx.fill();
  const bg = ctx.createLinearGradient(0, cy - pr, 0, cy + pr); bg.addColorStop(0, '#8b74e6'); bg.addColorStop(1, '#5b45b8'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(W / 2, cy, pr, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(W / 2 - 7, cy - 11); ctx.lineTo(W / 2 + 12, cy); ctx.lineTo(W / 2 - 7, cy + 11); ctx.closePath(); ctx.fill();
  text(ctx, title, W / 2, cy + 58, 20, '#2b2148', 'center', 900);
  L.forEach((l, k) => text(ctx, l, W / 2, cy + 82 + k * 17, 13, '#655e85', 'center', 700));
  if (o.best) { const y = cy + ch - 18; ctx.font = '900 13px ' + FONT; const bw = ctx.measureText(o.best).width; star(ctx, W / 2 - bw / 2 - 8, y - 4.5, 7, '#f2c14e'); text(ctx, o.best, W / 2 + 6, y, 13, '#8a6a1e', 'center', 900); }
  return { x: cx, y: cy, w: cw, h: ch };
}
export function wrap(ctx, s, maxW) { const out = []; let cur = ''; for (const w of String(s).split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
// Đồng xu vẽ tay (thay cho biểu tượng cảm xúc)
export function coin(ctx, x, y, r) { ctx.save(); ctx.fillStyle = '#c98a1e'; ctx.beginPath(); ctx.arc(x, y + r * 0.12, r, 0, 7); ctx.fill(); ctx.fillStyle = '#f6c945'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#e0a52a'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.12, -0.6, 0, 7); ctx.fill(); ctx.restore(); }
// Ngôi sao vẽ tay
export function star(ctx, x, y, r, fill, stroke) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.lineJoin = 'round'; ctx.stroke(); } }
// Dải màu trên đầu thẻ (cắt theo góc bo của thẻ)
export function accent(ctx, x, y, w, h, r, fill, th = 7) { ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip(); ctx.fillStyle = fill; ctx.fillRect(x, y, w, th); ctx.restore(); }
// Bông – linh vật
export function bong(ctx, x, y, r, opt = {}) {
  ctx.save(); ctx.translate(x, y); if (opt.rot) ctx.rotate(opt.rot); const sq = opt.sq || 0; ctx.scale(1 + sq, 1 - sq);
  ctx.fillStyle = opt.c || '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.18)'; ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 1.05, r * 0.3, r * 0.55, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(-r * 0.3 + (opt.look || 0) * r * 0.1, -r * 0.08, r * 0.13, 0, 7); ctx.arc(r * 0.35 + (opt.look || 0) * r * 0.1, -r * 0.08, r * 0.13, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(-r * 0.62, r * 0.28, r * 0.15, 0, 7); ctx.arc(r * 0.66, r * 0.28, r * 0.15, 0, 7); ctx.fill();
  ctx.restore();
}
export const PAL = ['#e8536f', '#f29c3c', '#f2c14e', '#3fb47a', '#4a8fe0', '#7b68c8', '#f6a6c5', '#5ad8d0', '#9aa0b5', '#8a4a3a'];
// Biểu tượng vẽ tay (thay emoji trên canvas cho sắc nét, đồng nhất trên mọi máy): icon(ctx, loại, x, y, bán kính)
const ICO = {
  heart(c, r, o) { c.fillStyle = o.c || '#e8536f'; c.beginPath(); c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.65, -r * 1.05, 0, -r * 0.42); c.bezierCurveTo(r * 0.65, -r * 1.05, r * 1.25, -r * 0.05, 0, r * 0.85); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-r * 0.42, -r * 0.38, r * 0.16, r * 0.24, -0.6, 0, 7); c.fill(); },
  shield(c, r, o) { c.fillStyle = o.c || '#4a8fe0'; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.85, -r * 0.62); c.quadraticCurveTo(r * 0.8, r * 0.55, 0, r); c.quadraticCurveTo(-r * 0.8, r * 0.55, -r * 0.85, -r * 0.62); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(0, -r * 0.72); c.lineTo(0, r * 0.7); c.quadraticCurveTo(-r * 0.55, r * 0.4, -r * 0.6, -r * 0.45); c.closePath(); c.fill(); },
  bolt(c, r, o) { c.fillStyle = o.c || '#f2c14e'; c.beginPath(); c.moveTo(r * 0.2, -r); c.lineTo(-r * 0.6, r * 0.12); c.lineTo(-r * 0.02, r * 0.12); c.lineTo(-r * 0.25, r); c.lineTo(r * 0.62, -r * 0.18); c.lineTo(r * 0.04, -r * 0.18); c.closePath(); c.fill(); c.strokeStyle = 'rgba(53,45,92,.35)'; c.lineWidth = Math.max(1, r * 0.1); c.lineJoin = 'round'; c.stroke(); },
  star(c, r, o) { c.fillStyle = o.c || '#f2c14e'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); if (!o.flat) { c.strokeStyle = o.line || 'rgba(160,110,20,.55)'; c.lineWidth = Math.max(1, r * 0.1); c.lineJoin = 'round'; c.stroke(); } },
  coin(c, r, o) { c.fillStyle = '#b87a10'; c.beginPath(); c.arc(0, r * 0.1, r * 1.06, 0, 7); c.fill(); c.fillStyle = o.c || '#f5c542'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.strokeStyle = '#e0a526'; c.lineWidth = Math.max(1, r * 0.14); c.beginPath(); c.arc(0, 0, r * 0.66, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.4, r * 0.18, r * 0.28, 0.6, 0, 7); c.fill(); },
  bomb(c, r, o) { c.fillStyle = o.c || '#352d5c'; c.beginPath(); c.arc(0, r * 0.12, r * 0.8, 0, 7); c.fill(); c.fillRect(-r * 0.22, -r * 0.82, r * 0.44, r * 0.3); c.strokeStyle = '#b98a5a'; c.lineWidth = Math.max(1, r * 0.14); c.beginPath(); c.moveTo(0, -r * 0.82); c.quadraticCurveTo(r * 0.2, -r * 1.1, r * 0.5, -r * 1.0); c.stroke(); c.fillStyle = '#f29c3c'; c.beginPath(); c.arc(r * 0.55, -r * 1.0, r * 0.2, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(-r * 0.3, -r * 0.15, r * 0.2, 0, 7); c.fill(); },
  medal(c, r, o) { c.fillStyle = '#e8536f'; c.beginPath(); c.moveTo(-r * 0.6, -r); c.lineTo(-r * 0.1, -r); c.lineTo(r * 0.25, -r * 0.1); c.lineTo(-r * 0.25, -r * 0.1); c.closePath(); c.fill(); c.fillStyle = '#4a8fe0'; c.beginPath(); c.moveTo(r * 0.6, -r); c.lineTo(r * 0.1, -r); c.lineTo(-r * 0.25, -r * 0.1); c.lineTo(r * 0.25, -r * 0.1); c.closePath(); c.fill(); c.fillStyle = o.c || '#f2c14e'; c.beginPath(); c.arc(0, r * 0.32, r * 0.62, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.translate(0, r * 0.32); ICO.star(c, r * 0.34, { c: '#fff4c8', flat: 1 }); },
  trophy(c, r, o) { c.fillStyle = o.c || '#f2c14e'; c.strokeStyle = o.c || '#f2c14e'; c.lineWidth = Math.max(1.5, r * 0.16); c.beginPath(); c.arc(-r * 0.62, -r * 0.35, r * 0.3, 0, 7); c.arc(r * 0.62, -r * 0.35, r * 0.3, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-r * 0.62, -r * 0.85); c.lineTo(r * 0.62, -r * 0.85); c.quadraticCurveTo(r * 0.6, r * 0.25, 0, r * 0.3); c.quadraticCurveTo(-r * 0.6, r * 0.25, -r * 0.62, -r * 0.85); c.fill(); c.fillRect(-r * 0.12, r * 0.25, r * 0.24, r * 0.4); c.fillStyle = '#c99a2e'; c.fillRect(-r * 0.45, r * 0.62, r * 0.9, r * 0.28); },
  crown(c, r, o) { c.fillStyle = o.c || '#f2c14e'; c.beginPath(); c.moveTo(-r, r * 0.6); c.lineTo(-r, -r * 0.4); c.lineTo(-r * 0.5, r * 0.05); c.lineTo(0, -r * 0.75); c.lineTo(r * 0.5, r * 0.05); c.lineTo(r, -r * 0.4); c.lineTo(r, r * 0.6); c.closePath(); c.fill(); c.fillStyle = '#e8536f'; c.beginPath(); c.arc(0, r * 0.25, r * 0.16, 0, 7); c.fill(); },
  spread(c, r, o) { c.strokeStyle = o.c || '#7b68c8'; c.lineWidth = Math.max(1.5, r * 0.22); c.lineCap = 'round'; for (const a of [-0.5, 0, 0.5]) { const ax = Math.sin(a), ay = -Math.cos(a); c.beginPath(); c.moveTo(0, r * 0.75); c.lineTo(ax * r * 0.9, ay * r * 0.9); c.stroke(); c.beginPath(); c.arc(ax * r * 0.9, ay * r * 0.9, r * 0.16, 0, 7); c.fillStyle = c.strokeStyle; c.fill(); } },
  magnet(c, r, o) { c.lineWidth = r * 0.5; c.strokeStyle = o.c || '#e8536f'; c.beginPath(); c.arc(0, -r * 0.05, r * 0.6, Math.PI, 0, true); c.stroke(); c.strokeStyle = '#9aa0b5'; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.05); c.lineTo(-r * 0.6, -r * 0.7); c.moveTo(r * 0.6, -r * 0.05); c.lineTo(r * 0.6, -r * 0.7); c.stroke(); },
  clock(c, r, o) { c.fillStyle = '#fff'; c.strokeStyle = o.c || '#6c58bf'; c.lineWidth = Math.max(1.5, r * 0.18); c.beginPath(); c.arc(0, 0, r * 0.85, 0, 7); c.fill(); c.stroke(); c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.5); c.moveTo(0, 0); c.lineTo(r * 0.38, r * 0.15); c.stroke(); },
  flame(c, r, o) { c.fillStyle = o.c || '#f29c3c'; c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.9, -r * 0.2, r * 0.85, r, 0, r); c.bezierCurveTo(-r * 0.85, r, -r * 0.9, -r * 0.1, -r * 0.2, -r * 0.45); c.quadraticCurveTo(-r * 0.1, -r * 0.1, 0, -r); c.fill(); c.fillStyle = '#f2c14e'; c.beginPath(); c.moveTo(0, -r * 0.1); c.bezierCurveTo(r * 0.45, r * 0.3, r * 0.4, r * 0.85, 0, r * 0.85); c.bezierCurveTo(-r * 0.4, r * 0.85, -r * 0.45, r * 0.3, 0, -r * 0.1); c.fill(); },
  cart(c, r, o) { c.strokeStyle = o.c || '#352d5c'; c.fillStyle = o.c || '#352d5c'; c.lineWidth = Math.max(1.5, r * 0.16); c.lineJoin = 'round'; c.beginPath(); c.moveTo(-r, -r * 0.7); c.lineTo(-r * 0.65, -r * 0.7); c.lineTo(-r * 0.4, r * 0.35); c.lineTo(r * 0.7, r * 0.35); c.lineTo(r * 0.9, -r * 0.4); c.lineTo(-r * 0.55, -r * 0.4); c.stroke(); c.beginPath(); c.arc(-r * 0.3, r * 0.72, r * 0.16, 0, 7); c.arc(r * 0.55, r * 0.72, r * 0.16, 0, 7); c.fill(); },
  lock(c, r, o) { c.strokeStyle = o.c || '#8a83a8'; c.lineWidth = r * 0.22; c.beginPath(); c.arc(0, -r * 0.2, r * 0.42, Math.PI, 0); c.stroke(); c.fillStyle = o.c || '#8a83a8'; c.beginPath(); c.roundRect(-r * 0.7, -r * 0.2, r * 1.4, r * 1.05, r * 0.2); c.fill(); },
  check(c, r, o) { c.strokeStyle = o.c || '#3fb47a'; c.lineWidth = r * 0.3; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-r * 0.6, 0); c.lineTo(-r * 0.15, r * 0.45); c.lineTo(r * 0.65, -r * 0.5); c.stroke(); },
  ring(c, r, o) { c.strokeStyle = o.c || '#5ad8d0'; c.lineWidth = r * 0.28; c.beginPath(); c.ellipse(0, 0, r * 0.45, r * 0.85, 0, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = r * 0.1; c.beginPath(); c.ellipse(0, 0, r * 0.45, r * 0.85, 0, -2.4, -1.2); c.stroke(); },
  aid(c, r, o) { c.fillStyle = o.c || '#e8536f'; c.beginPath(); c.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, r * 0.35); c.fill(); c.fillStyle = '#fff'; c.fillRect(-r * 0.18, -r * 0.55, r * 0.36, r * 1.1); c.fillRect(-r * 0.55, -r * 0.18, r * 1.1, r * 0.36); },
  buoy(c, r, o) { c.lineWidth = r * 0.45; for (let k = 0; k < 4; k++) { c.strokeStyle = k % 2 ? '#fff' : (o.c || '#e8536f'); c.beginPath(); c.arc(0, 0, r * 0.68, k * 1.5708, (k + 1) * 1.5708); c.stroke(); } },
  link(c, r, o) { c.strokeStyle = o.c || '#8a83a8'; c.lineWidth = r * 0.24; c.beginPath(); c.ellipse(-r * 0.35, r * 0.2, r * 0.35, r * 0.55, -0.6, 0, 7); c.stroke(); c.beginPath(); c.ellipse(r * 0.35, -r * 0.2, r * 0.35, r * 0.55, -0.6, 0, 7); c.stroke(); },
  gem(c, r, o) { c.fillStyle = o.c || '#5ad8d0'; c.beginPath(); c.moveTo(-r * 0.9, -r * 0.3); c.lineTo(-r * 0.5, -r * 0.8); c.lineTo(r * 0.5, -r * 0.8); c.lineTo(r * 0.9, -r * 0.3); c.lineTo(0, r * 0.9); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(-r * 0.9, -r * 0.3); c.lineTo(-r * 0.5, -r * 0.8); c.lineTo(0, -r * 0.3); c.lineTo(0, r * 0.9); c.closePath(); c.fill(); },
  ticket(c, r, o) { c.fillStyle = o.c || '#f29c3c'; c.beginPath(); c.roundRect(-r, -r * 0.6, r * 2, r * 1.2, r * 0.2); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(-r, 0, r * 0.25, 0, 7); c.arc(r, 0, r * 0.25, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.setLineDash([r * 0.2, r * 0.15]); c.lineWidth = r * 0.12; c.beginPath(); c.moveTo(r * 0.35, -r * 0.5); c.lineTo(r * 0.35, r * 0.5); c.stroke(); c.setLineDash([]); },
  chute(c, r, o) { c.fillStyle = o.c || '#5ad8d0'; c.beginPath(); c.arc(0, -r * 0.15, r * 0.9, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = '#8a83a8'; c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(-r * 0.9, -r * 0.15); c.lineTo(0, r * 0.8); c.lineTo(r * 0.9, -r * 0.15); c.moveTo(0, -r * 0.15); c.lineTo(0, r * 0.8); c.stroke(); },
  gift(c, r, o) { c.fillStyle = o.c || '#e8536f'; c.beginPath(); c.roundRect(-r * 0.8, -r * 0.3, r * 1.6, r * 1.1, r * 0.15); c.fill(); c.fillStyle = '#f2c14e'; c.fillRect(-r * 0.14, -r * 0.3, r * 0.28, r * 1.1); c.fillStyle = o.c || '#e8536f'; c.fillRect(-r * 0.9, -r * 0.58, r * 1.8, r * 0.34); c.fillStyle = '#f2c14e'; c.fillRect(-r * 0.14, -r * 0.58, r * 0.28, r * 0.34); c.beginPath(); c.ellipse(-r * 0.3, -r * 0.75, r * 0.3, r * 0.17, 0.4, 0, 7); c.ellipse(r * 0.3, -r * 0.75, r * 0.3, r * 0.17, -0.4, 0, 7); c.fill(); }
};
export function icon(ctx, kind, x, y, r, o = {}) { const f = ICO[kind]; if (!f) return; ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.a != null) ctx.globalAlpha *= o.a; f(ctx, r, o); ctx.restore(); }
// Biểu tượng + chữ cạnh nhau (thay cho "❤️ 3", "🪙 120"…); trả về bề rộng đã vẽ
export function iconText(ctx, kind, s, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; const tw = ctx.measureText(s).width, r = size * 0.55, w = r * 2 + 5 + tw;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  icon(ctx, kind, x0 + r, y - size * 0.34, r); ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.fillText(s, x0 + r * 2 + 5, y); return w;
}
// Dãy biểu tượng lặp (tim còn lại / tim đã mất mờ đi)
export function icons(ctx, kind, n, max, x, y, r, gap = 4, align = 'left') { const step = r * 2 + gap, w = max * step - gap; let x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x; for (let i = 0; i < max; i++) icon(ctx, kind, x0 + r + i * step, y, r, i < n ? {} : { c: '#d8d2e8' }); }
// Hàng chỉ số HUD: [[loại biểu tượng, chữ], …] canh giữa/trái/phải – thay cho chuỗi emoji
export function hud(ctx, items, x, y, size, color, align = 'center', weight = 800) { ctx.font = weight + ' ' + size + 'px ' + FONT; const gap = size * 0.9, r = size * 0.55, ws = items.map(([, s]) => r * 2 + 4 + ctx.measureText(s).width), tot = ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1); let cx = align === 'center' ? x - tot / 2 : align === 'right' ? x - tot : x;
  items.forEach(([kd, s], i) => { icon(ctx, kd, cx + r, y - size * 0.34, r); ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.fillText(s, cx + r * 2 + 4, y); cx += ws[i] + gap; }); }
export const ease = { out: (t) => 1 - Math.pow(1 - t, 3), back: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) };

// Nền dựng sẵn một lần (offscreen) rồi vẽ lại mỗi khung hình – gradient/hoạ tiết phức tạp mà không tốn CPU. Gọi lại khi đổi kích thước hoặc chủ đề (key đổi)
export function baked(W, H, paint) { let cv = null, key = null, sc = 0;
  return (ctx, k = 0) => { const s = Math.min(3, Math.max(1, ctx.getTransform().a || 1)); if (!cv || k !== key || s !== sc) { cv = document.createElement('canvas'); cv.width = Math.ceil(W * s); cv.height = Math.ceil(H * s); const c = cv.getContext('2d'); c.scale(s, s); paint(c, W, H); key = k; sc = s; } ctx.drawImage(cv, 0, 0, W, H); }; }
// Viền tối nhẹ quanh khung (tạo chiều sâu)
export function vignette(ctx, W, H, a = 0.32, c = '20,14,44') { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62); g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(1, 'rgba(' + c + ',' + a + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
// Quầng sáng toả tròn (đèn, phép, nổ)
export function glow(ctx, x, y, r, c, a = 0.6) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.globalAlpha = a0; }
// Đổ bóng elip dưới vật thể
export function shadow(ctx, x, y, rx, ry, a = 0.2) { ctx.fillStyle = 'rgba(30,22,60,' + a + ')'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.2832); ctx.fill(); }
export function career(o) {
  const ms = o.missions || [], ul = o.unlocks || [], need = (l) => 100 + 60 * (l - 1);
  const d = Object.assign({ xp: 0, lv: 1, tier: {}, act: [] }, Hub.get('career', {}));
  let run = {}, done = new Set();
  const byId = (id) => ms.find((m) => m.id === id);
  const target = (m) => { const t = d.tier[m.id] || 0, n = m.n; return t < n.length ? n[t] : m.lower ? n[n.length - 1] : Math.round(n[n.length - 1] * Math.pow(1.5, t - n.length + 1)); };
  const reached = (m) => { const v = run[m.stat]; return m.lower ? v != null && v <= target(m) : (v || 0) >= target(m); };
  const label = (m) => T(m.vi, m.en).replace('{n}', m.f ? m.f(target(m)) : fmt(target(m)));
  function fill() { d.act = d.act.filter(byId); const pool = ms.filter((m) => !d.act.includes(m.id)); while (d.act.length < Math.min(3, ms.length) && pool.length) d.act.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id); }
  fill(); const save = () => Hub.set('career', d); save();
  function check() { for (const id of d.act) { const m = byId(id); if (done.has(id) || !reached(m)) continue; done.add(id); Hub.toast('✓ ' + T('Nhiệm vụ: ', 'Mission: ') + label(m)); Hub.sound.play('bonus'); } }
  const api = {
    get lv() { return d.lv; }, get xp() { return d.xp; }, need, run,
    has: (lv) => d.lv >= lv,
    begin() { run = {}; api.run = run; done = new Set(); },
    add(k, v = 1) { run[k] = (run[k] || 0) + v; check(); },
    max(k, v) { if (v > (run[k] || 0)) { run[k] = v; check(); } },
    min(k, v) { if (run[k] == null || v < run[k]) { run[k] = v; check(); } },
    end(xp) {
      const lines = []; let gain = Math.max(5, Math.round(xp || 0));
      for (const id of done) { const m = byId(id); gain += 30 + 20 * (d.tier[id] || 0); lines.push('✓ ' + label(m)); d.tier[id] = (d.tier[id] || 0) + 1; d.act = d.act.filter((x) => x !== id); }
      d.xp += gain; const lv0 = d.lv; while (d.xp >= need(d.lv) && d.lv < 99) { d.xp -= need(d.lv); d.lv++; }
      lines.unshift(T('Cấp ', 'Level ') + d.lv + ' · +' + gain + ' XP');
      if (d.lv > lv0) { lines.unshift('⬆ ' + T('Lên cấp ', 'Level up: ') + d.lv + '!'); for (const u of ul) if (u.lv > lv0 && u.lv <= d.lv) { lines.push('🔓 ' + T(u.vi, u.en)); Hub.toast('🔓 ' + T(u.vi, u.en), 3200); } }
      fill(); save(); done = new Set(); return lines;
    },
    nextUnlock() { return ul.find((u) => u.lv > d.lv); },
    // Thẻ hồ sơ: cấp, thanh XP, 3 nhiệm vụ, mở khoá kế tiếp
    draw(ctx, cx, y, w, dark) {
      const x = cx - w / 2, rows = d.act.length, nu = api.nextUnlock(), h = 48 + rows * 21 + (nu ? 18 : 0), ink = dark ? '#fff' : '#352d5c', mute = dark ? 'rgba(255,255,255,.7)' : '#655e85';
      panel(ctx, x, y, w, h, 14, dark ? 'rgba(20,16,40,.82)' : 'rgba(255,255,255,.94)');
      panel(ctx, x + 10, y + 9, 54, 22, 11, '#7b68c8'); text(ctx, T('Cấp ', 'Lv ') + d.lv, x + 37, y + 25, 12, '#fff', 'center', 900);
      panel(ctx, x + 72, y + 16, w - 82, 8, 4, dark ? 'rgba(255,255,255,.15)' : '#ece6f7'); panel(ctx, x + 72, y + 16, Math.max(8, (w - 82) * d.xp / need(d.lv)), 8, 4, '#f2c14e');
      text(ctx, d.xp + ' / ' + need(d.lv) + ' XP', x + w - 10, y + 40, 10, mute, 'right', 700);
      text(ctx, T('Nhiệm vụ', 'Missions'), x + 12, y + 40, 10, mute, 'left', 800);
      d.act.forEach((id, i) => { const m = byId(id), yy = y + 60 + i * 21, ok = done.has(id), v = Math.min(run[m.stat] || 0, target(m));
        ctx.strokeStyle = ok ? '#3fb47a' : mute; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 12, yy - 10, 12, 12, 3); ctx.stroke(); if (ok) { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 14.5, yy - 4); ctx.lineTo(x + 17.5, yy - 1); ctx.lineTo(x + 22, yy - 8); ctx.stroke(); }
        ctx.font = '700 11px ' + FONT; let s = label(m); while (ctx.measureText(s).width > w - 80 && s.length > 4) s = s.slice(0, -2); if (s !== label(m)) s += '…';
        text(ctx, s, x + 30, yy, 11, ok ? '#3fb47a' : ink, 'left', 700); if (v && !ok && !m.lower) text(ctx, fmt(v) + '/' + fmt(target(m)), x + w - 10, yy, 10, mute, 'right', 700); });
      if (nu) text(ctx, '🔓 ' + T('Cấp ', 'Lv ') + nu.lv + ': ' + T(nu.vi, nu.en), cx, y + h - 8, 10, mute, 'center', 700);
      return h;
    }
  };
  return api;
}
// Thang hạng 10 bậc cho game đấu máy theo lượt: thắng lên bậc, máy mạnh dần (lưu theo game)
export const RANKS = [['Tập sự', 'Rookie'], ['Đồng', 'Bronze'], ['Bạc', 'Silver'], ['Vàng', 'Gold'], ['Bạch kim', 'Platinum'], ['Ngọc bích', 'Jade'], ['Kim cương', 'Diamond'], ['Cao thủ', 'Master'], ['Đại cao thủ', 'Grandmaster'], ['Huyền thoại', 'Legend']];
export function ladder(key = 'ladder') {
  let lv = Math.max(1, Math.min(10, Hub.get(key, 1)));
  const name = () => T('Bậc ', 'Tier ') + lv + ' · ' + T(...RANKS[lv - 1]);
  return {
    get lv() { return lv; }, name,
    win() { if (lv < 10) { lv++; Hub.set(key, lv); return [T('Lên ', 'Promoted: ') + name()]; } return [T('Bạn đã hạ Huyền thoại!', 'You beat the Legend!')]; },
    lose() { return [name() + T(' – thử lại nhé!', ' – try again!')]; }
  };
}
