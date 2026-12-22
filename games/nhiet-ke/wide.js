// Bố cục ngang cho game thiết kế dọc (w19): khi màn hình nằm ngang (điện thoại xoay ngang, iPad, máy tính), vùng chơi chính được phóng to
// hết chiều cao, còn thanh trên (tiêu đề/chuyển màn) và thanh dưới (nút) dời sang một cột bên phải cùng thanh chọn chế độ.
// Game vẫn vẽ theo toạ độ W×H như cũ vào một canvas ẩn; mỗi khung hình chép từng vùng ra canvas hiển thị, toạ độ chạm được đổi ngược lại.
// o: { top, bot } – chiều cao (đơn vị game) thanh trên/dưới; { side } – bề rộng cột bên (mặc định W).
export function wideCanvas(W, H, o) {
  const top = o.top, bot = o.bot, Hm = H - top - bot, S = o.side || W;
  const cv = document.getElementById('cv'), box = cv.parentElement, app = box.parentElement, bar = app.querySelector(':scope > .top');
  const vctx = cv.getContext('2d'), off = document.createElement('canvas'), octx = off.getContext('2d');
  const v = { wide: false, s: 1, k: 1, LW: W, LH: H, ctx: vctx };
  let last = '', colG = null, infoC = null, infoKey = '';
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
    let dpr = Math.min(window.devicePixelRatio || 1, 2); if (cw * ch * dpr * dpr > 4.2e6) dpr = Math.max(1, Math.sqrt(4.2e6 / (cw * ch)));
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
    // [w20] cột bên có chiều sâu: bóng đổ sát vùng chơi + ánh sáng dịu từ trên xuống + thẻ thông tin (o.info) ở khoảng giữa
    if (!colG || colG.h !== mh || colG.x !== sx) { const g1 = c.createLinearGradient(sx, 0, sx + 18 * k, 0); g1.addColorStop(0, 'rgba(40,28,90,.16)'); g1.addColorStop(1, 'rgba(40,28,90,0)'); const g2 = c.createLinearGradient(0, 0, 0, mh); g2.addColorStop(0, 'rgba(255,255,255,.22)'); g2.addColorStop(0.5, 'rgba(255,255,255,0)'); g2.addColorStop(1, 'rgba(60,40,120,.08)'); colG = { h: mh, x: sx, g1, g2 }; }
    c.fillStyle = colG.g2; c.fillRect(sx, 0, sw, mh); c.fillStyle = colG.g1; c.fillRect(sx, 0, Math.round(18 * k), mh);
    c.fillStyle = 'rgba(108,88,191,.14)'; c.fillRect(sx, Math.round(10 * k), Math.max(1, Math.round(k)), mh - Math.round(20 * k));
    const dx = sx + Math.round((sw - ow) / 2);
    if (o.info) { const y0 = (bar && bar.childElementCount ? top + 14 + bar.offsetHeight / v.s + 12 : top + 12), y1 = Hm - bot - 10; if (y1 - y0 > 90) { const d = o.info(), key = JSON.stringify(d) + '|' + k + '|' + y0 + '|' + y1; if (key !== infoKey) { infoKey = key; if (!infoC) infoC = document.createElement('canvas'); infoC.width = Math.ceil(S * k); infoC.height = Math.ceil((y1 + 20) * k); const q = infoC.getContext('2d'); q.setTransform(k, 0, 0, k, 0, 0); q.clearRect(0, 0, S, y1 + 20); drawInfo(q, 14, y0, S - 28, y1 - y0, d); } c.drawImage(infoC, dx, 0); } /* thẻ chỉ vẽ lại khi nội dung đổi */ }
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
// [w20] Thẻ thông tin ở cột bên (màn hình ngang): tên game, chế độ, tiến độ, số nước, thời gian, gợi ý luật chơi
const IF = '"Be Vietnam Pro",system-ui,sans-serif';
function wrapLines(c, s, w, max) { const out = []; let cur = ''; for (const word of String(s || '').split(' ')) { const t = cur ? cur + ' ' + word : word; if (c.measureText(t).width > w && cur) { out.push(cur); cur = word; if (out.length >= max) break; } else cur = t; } if (cur && out.length < max) out.push(cur); return out; }
function drawInfo(c, x, y, w, h, d) {
  if (!d) return; c.save(); c.shadowColor = 'rgba(40,28,90,.16)'; c.shadowBlur = 14; c.shadowOffsetY = 4; c.fillStyle = 'rgba(255,255,255,.84)'; c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill(); c.restore();
  const hg = c.createLinearGradient(x, y, x + w, y); hg.addColorStop(0, '#7f6ad6'); hg.addColorStop(1, '#b06cc4'); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 18); c.clip(); c.fillStyle = hg; c.fillRect(x, y, w, 50); c.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + 30 + i * 90, y + 50, 22 + (i % 2) * 8, Math.PI, 0); c.fill(); } c.restore();
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '900 17px ' + IF; c.fillText(d.title || '', x + w / 2, y + 23, w - 20); c.font = '800 11.5px ' + IF; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText([d.mode, d.lv].filter(Boolean).join(' · '), x + w / 2, y + 41, w - 20);
  let yy = y + 72; const pad = 16;
  if (d.n) { const f = Math.min(1, d.done / d.n); c.textAlign = 'left'; c.fillStyle = '#655e85'; c.font = '800 11.5px ' + IF; c.fillText(d.doneLabel || 'Đã giải', x + pad, yy); c.textAlign = 'right'; c.fillStyle = '#352d5c'; c.font = '900 13px ' + IF; c.fillText(d.done + ' / ' + d.n, x + w - pad, yy);
    yy += 8; c.fillStyle = '#ece6f6'; c.beginPath(); c.roundRect(x + pad, yy, w - 2 * pad, 8, 4); c.fill(); if (f > 0) { const pg = c.createLinearGradient(x + pad, 0, x + w - pad, 0); pg.addColorStop(0, '#3fb47a'); pg.addColorStop(1, '#7bd389'); c.fillStyle = pg; c.beginPath(); c.roundRect(x + pad, yy, Math.max(8, (w - 2 * pad) * f), 8, 4); c.fill(); } yy += 26; }
  const st = d.stats || []; if (st.length && yy + 46 < y + h) { const cw = (w - 2 * pad - (st.length - 1) * 8) / st.length; st.forEach((q, i) => { const cx = x + pad + i * (cw + 8); c.fillStyle = ['#f4effc', '#eef8f1', '#fff4dc'][i % 3]; c.beginPath(); c.roundRect(cx, yy, cw, 44, 12); c.fill(); c.textAlign = 'center'; c.fillStyle = '#8a83a8'; c.font = '800 10.5px ' + IF; c.fillText(q[0], cx + cw / 2, yy + 16, cw - 6); c.fillStyle = '#352d5c'; c.font = '900 16px ' + IF; c.fillText(String(q[1]), cx + cw / 2, yy + 35, cw - 6); }); yy += 58; }
  if (d.badge && yy + 26 < y + h) { c.font = '900 12.5px ' + IF; const bw = Math.min(w - 2 * pad, c.measureText(d.badge).width + 28); c.fillStyle = d.badgeC || '#3fb47a'; c.beginPath(); c.roundRect(x + w / 2 - bw / 2, yy - 4, bw, 26, 13); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(d.badge, x + w / 2, yy + 13.5, bw - 12); yy += 36; }
  if (d.hint && yy + 20 < y + h) { c.font = '700 12px ' + IF; c.fillStyle = '#655e85'; c.textAlign = 'center'; const L = wrapLines(c, d.hint, w - 2 * pad, Math.max(1, Math.floor((y + h - yy - 4) / 17))); L.forEach((l, i) => c.fillText(l, x + w / 2, yy + 6 + i * 17)); }
}
