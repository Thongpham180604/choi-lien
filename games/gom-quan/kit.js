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

// Canvas khớp khung, trả về ngữ cảnh vẽ theo tọa độ game W×H
export function canvas(W, H) {
  const cv = $('cv'), view = Hub.fitCanvas(cv, W, H);
  return { cv, view, W, H, get ctx() { return view.ctx; } };
}
// Chuột/chạm quy về tọa độ game
export function pointer(cv, W, H, h) {
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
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
  // mảng dùng lại (không cấp phát mỗi khung) · chấm co dần + vòng sóng xung kích + chữ nảy có viền
  const ps = [];
  const add = (o) => { if (ps.length >= 360) ps.splice(0, 40); ps.push(o); };
  return {
    burst(x, y, c, n = 10, sp = 120, g = 300) { const rm = Hub.reducedMotion; if (rm) n = Math.min(n, 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.3 + Math.random()); add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.3, g, life: 0.5 + Math.random() * 0.4, t: 0, c, r: 2 + Math.random() * 2.5, s: null, ring: 0 }); } if (n >= 6 && !rm) add({ x, y, vx: 0, vy: 0, g: 0, life: 0.38, t: 0, c, r: 0, s: null, ring: Math.min(64, 12 + sp * 0.2) }); },
    text(x, y, s, c) { add({ x, y, vx: 0, vy: -44, g: 0, life: 1, t: 0, c, r: 0, s: String(s), ring: 0 }); },
    update(dt) { let j = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i]; p.t += dt; if (p.t >= p.life) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.s) p.vy *= 0.94; ps[j++] = p; } ps.length = j; },
    draw(ctx) { if (!ps.length) return; ctx.save(); for (let i = 0; i < ps.length; i++) { const p = ps[i], k = p.t / p.life;
        if (p.ring) { ctx.globalAlpha = (1 - k) * 0.75; ctx.strokeStyle = p.c; ctx.lineWidth = 3.5 * (1 - k) + 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.ring * (1 - (1 - k) * (1 - k) * (1 - k)), 0, 6.2832); ctx.stroke(); }
        else if (p.s) { const sc = k < 0.12 ? 0.55 + k / 0.12 * 0.6 : k < 0.24 ? 1.15 - (k - 0.12) / 0.12 * 0.15 : 1; ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.font = '900 ' + (15 * sc).toFixed(1) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.strokeText(p.s, p.x, p.y); ctx.fillStyle = p.c; ctx.fillText(p.s, p.x, p.y); }
        else { ctx.globalAlpha = 1 - k * k; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.55), 0, 6.2832); ctx.fill(); } }
      ctx.restore(); },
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
// Ngắt dòng theo bề rộng (đo bằng font hiện tại của ctx)
export function wrap(ctx, s, maxW) { const out = []; let cur = ''; for (const w of String(s).split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
// Đồng xu vẽ tay (thay cho biểu tượng cảm xúc)
export function coin(ctx, x, y, r) { ctx.save(); ctx.fillStyle = '#c98a1e'; ctx.beginPath(); ctx.arc(x, y + r * 0.12, r, 0, 7); ctx.fill(); ctx.fillStyle = '#f6c945'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#e0a52a'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.12, -0.6, 0, 7); ctx.fill(); ctx.restore(); }
// Ngôi sao vẽ tay
export function star(ctx, x, y, r, fill, stroke) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.lineJoin = 'round'; ctx.stroke(); } }
// Lời nhắc bắt đầu ở giữa màn: thẻ nổi có nút Chơi đập nhịp, luật ngắn và kỷ lục
export function prompt(ctx, W, H, title, sub, o = {}) {
  const t = performance.now() / 1000;
  ctx.fillStyle = 'rgba(29,22,56,.5)'; ctx.fillRect(0, 0, W, H);
  const cw = Math.min(W - 36, 300); ctx.font = '700 13px ' + FONT; const L = sub ? wrap(ctx, sub, cw - 36).slice(0, 3) : [];
  const ch = 90 + L.length * 17 + (o.best ? 26 : 0), cx = W / 2 - cw / 2, cy = H / 2 - ch / 2 + 10;
  panel(ctx, cx - 3, cy + 5, cw + 6, ch + 8, 25, 'rgba(20,12,50,.08)'); panel(ctx, cx - 1, cy + 4, cw + 2, ch + 3, 23, 'rgba(20,12,50,.14)'); panel(ctx, cx, cy, cw, ch, 22, '#fff');
  const gr = ctx.createLinearGradient(0, cy, 0, cy + 46); gr.addColorStop(0, '#efe9ff'); gr.addColorStop(1, 'rgba(239,233,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(cx, cy, cw, 46, [22, 22, 0, 0]); ctx.fill();
  // nút Chơi
  const pr = 26 + Math.sin(t * 4) * 2; ctx.fillStyle = 'rgba(108,88,191,.18)'; ctx.beginPath(); ctx.arc(W / 2, cy, pr + 8 + (t * 20 % 10), 0, 7); ctx.fill();
  const bg = ctx.createLinearGradient(0, cy - pr, 0, cy + pr); bg.addColorStop(0, '#8b74e6'); bg.addColorStop(1, '#5b45b8'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(W / 2, cy, pr, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(W / 2 - 7, cy - 11); ctx.lineTo(W / 2 + 12, cy); ctx.lineTo(W / 2 - 7, cy + 11); ctx.closePath(); ctx.fill();
  text(ctx, title, W / 2, cy + 56, 20, '#2b2148', 'center', 900);
  L.forEach((l, k) => text(ctx, l, W / 2, cy + 80 + k * 17, 13, '#655e85', 'center', 700));
  if (o.best) { const y = cy + ch - 18; ctx.font = '900 13px ' + FONT; const bw = ctx.measureText(o.best).width; star(ctx, W / 2 - bw / 2 - 8, y - 4.5, 7, '#f2c14e'); text(ctx, o.best, W / 2 + 6, y, 13, '#8a6a1e', 'center', 900); }
  return { x: cx, y: cy, w: cw, h: ch };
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
