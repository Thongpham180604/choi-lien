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
  const box = cv.parentElement, app = o.app || box.parentElement, top = o.top || null, ext = o.ext || null;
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
  if (window.ResizeObserver) { const ro = new ResizeObserver(later); ro.observe(app); if (top) ro.observe(top); }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); requestAnimationFrame(resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  return view;
}
// Canvas khớp khung, trả về ngữ cảnh vẽ theo tọa độ game W×H (ext: xem fit16)
export function canvas(W, H, ext) {
  const cv = $('cv'), app = cv.parentElement.parentElement, view = fit16(cv, W, H, { ext, top: app.querySelector(':scope > .top') });
  return { cv, view, W, H, get ctx() { return view.ctx; }, get ox() { return view.ox; }, get oy() { return view.oy; }, get VW() { return view.VW; }, get VH() { return view.VH; } };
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
// Hạt hiệu ứng
export function particles() {
  let ps = [];
  return {
    burst(x, y, c, n = 10, sp = 120, g = 300) { if (Hub.reducedMotion) n = Math.min(n, 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.3 + Math.random()); ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.3, g, life: 0.5 + Math.random() * 0.45, t: 0, c, r: 2 + Math.random() * 2.6, k: i % 3, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14 }); } if (ps.length > 320) ps.splice(0, ps.length - 320); },
    text(x, y, s, c) { ps.push({ x, y, vx: 0, vy: -46, g: 0, life: 1, t: 0, c, s }); },
    // cập nhật tại chỗ (không tạo mảng mới mỗi khung hình)
    update(dt) { let j = 0; const fr = Math.max(0, 1 - dt * 1.4); for (let i = 0; i < ps.length; i++) { const p = ps[i]; p.t += dt; if (p.t >= p.life) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (!p.s) { p.vx *= fr; p.rot += p.vr * dt; } ps[j++] = p; } ps.length = j; },
    // hạt tròn / mảnh giấy xoay / tia lấp lánh, nhỏ dần rồi mờ; chữ nảy lên có viền cho dễ đọc trên mọi nền
    draw(ctx) { for (const p of ps) { const f = p.t / p.life; ctx.globalAlpha = f < 0.6 ? 1 : (1 - f) / 0.4; ctx.fillStyle = p.c;
      if (p.s) { const k = f < 0.12 ? 0.55 + f / 0.12 * 0.6 : f < 0.24 ? 1.15 - (f - 0.12) * 1.25 : 1; ctx.font = '900 ' + (15 * k).toFixed(1) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,24,64,.35)'; ctx.strokeText(p.s, p.x, p.y); ctx.fillText(p.s, p.x, p.y); continue; }
      const r = p.r * (1 - f * 0.55);
      if (p.k === 1) { const c = Math.cos(p.rot) * r, s = Math.sin(p.rot) * r; ctx.beginPath(); ctx.moveTo(p.x + c, p.y + s); ctx.lineTo(p.x - s * 0.6, p.y + c * 0.6); ctx.lineTo(p.x - c, p.y - s); ctx.lineTo(p.x + s * 0.6, p.y - c * 0.6); ctx.closePath(); ctx.fill(); }
      else if (p.k === 2) { const q = r * 1.7, w = r * 0.42; ctx.beginPath(); ctx.moveTo(p.x, p.y - q); ctx.lineTo(p.x + w, p.y - w); ctx.lineTo(p.x + q, p.y); ctx.lineTo(p.x + w, p.y + w); ctx.lineTo(p.x, p.y + q); ctx.lineTo(p.x - w, p.y + w); ctx.lineTo(p.x - q, p.y); ctx.lineTo(p.x - w, p.y - w); ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill(); } } ctx.globalAlpha = 1; },
    clear() { ps.length = 0; },
    get n() { return ps.length; }
  };
}
export function text(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y);
}
export function panel(ctx, x, y, w, h, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
// Lời nhắc bắt đầu ở giữa màn
export function prompt(ctx, W, H, title, sub) {
  ctx.fillStyle = 'rgba(53,45,92,.35)'; { const f = ctx.canvas._fit; if (f) ctx.fillRect(-f.ox, -f.oy, f.VW, f.VH); else ctx.fillRect(0, 0, W, H); }
  panel(ctx, W / 2 - 140, H / 2 - 46, 280, 92, 18, 'rgba(255,255,255,.95)');
  const fit = (str, size, wt) => { ctx.font = wt + ' ' + size + 'px ' + FONT; const w = ctx.measureText(str).width; return w > 256 ? Math.max(10, Math.floor(size * 256 / w)) : size; };
  text(ctx, title, W / 2, H / 2 - 8, fit(title, 20, 900), '#352d5c', 'center', 900);
  text(ctx, sub, W / 2, H / 2 + 20, fit(sub, 13, 700), '#655e85', 'center', 700);
}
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
// Hồ sơ dài hạn cho game một người: cấp độ (XP qua mọi ván) + 3 nhiệm vụ xoay vòng (khó dần) + mở khoá theo cấp.
// o = { missions: [{ id, stat, n: [mức 1, mức 2, …], vi: 'Làm {n} …', en }], unlocks: [{ lv, vi, en }] }
// Trong ván: career.add(stat, v) cộng dồn · career.max(stat, v) giữ giá trị lớn nhất · career.begin() đầu ván · career.end(xp) cuối ván → các dòng cho Hub.gameOver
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
