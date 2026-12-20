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
// Khung rộng hơn hẳn tỉ lệ game (iPad/máy tính ngang): thanh chế độ/trạng thái thành cột sát cạnh canvas để canvas cao trọn khung;
// phần lề còn trống phủ một bản mờ, nhòe của chính khung hình game (ánh nền) thay vì khoảng trắng
function sideFit(W, H) {
  const cv = $('cv'), app = cv && cv.closest('.app'), top = app && app.querySelector('.top'), area = cv && cv.parentElement;
  if (!top || !area || !window.ResizeObserver || area.parentElement !== app) return;
  const ar = W / H; app.style.setProperty('--ar', ar.toFixed(4));
  let on = null, amb = null, tm = 0;
  const glow = () => { tm = 0; if (!amb || document.hidden || !cv.width) return; try { const c = amb.getContext('2d'); c.drawImage(cv, 0, 0, amb.width, amb.height); } catch (e) { /* */ } };
  const chk = () => { const w = app.clientWidth, h = app.clientHeight; if (!w || !h) return;
    const v = top.childElementCount > 0 && h > 430 && w >= h * ar + 250;
    if (v !== on) { on = v; app.classList.toggle('side', v); }
    const wide = Math.min(w / ar, h) * Math.min(w, h * ar) < w * h * 0.72;
    if (wide && !amb) { amb = document.createElement('canvas'); amb.className = 'amb'; amb.setAttribute('aria-hidden', 'true'); amb.width = 40; amb.height = Math.max(8, Math.round(40 / ar)); app.prepend(amb); setInterval(() => { if (!tm) tm = requestAnimationFrame(glow); }, 250); }
    if (amb) amb.hidden = !wide; };
  new ResizeObserver(chk).observe(app); new MutationObserver(chk).observe(top, { childList: true }); chk();
}
export function canvas(W, H) {
  sideFit(W, H);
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
  let ps = [];
  return {
    burst(x, y, c, n = 10, sp = 120, g = 300) { if (Hub.reducedMotion) n = Math.min(n, 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.3 + Math.random()); ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.3, g, life: 0.5 + Math.random() * 0.4, t: 0, c, r: 2 + Math.random() * 2.5 }); } if (ps.length > 300) ps = ps.slice(-300); },
    text(x, y, s, c) { ps.push({ x, y, vx: 0, vy: -40, g: 0, life: 0.9, t: 0, c, s }); },
    update(dt) { let j = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.t < p.life) ps[j++] = p; } ps.length = j; }, // gọn tại chỗ: không cấp phát mảng mới mỗi khung
    draw(ctx) { if (!ps.length) return; ctx.save(); ctx.font = '900 15px ' + FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,22,60,.55)'; for (const p of ps) { const k = p.t / p.life; ctx.globalAlpha = 1 - k * k; ctx.fillStyle = p.c; if (p.s) { const sc = k < 0.15 ? 0.6 + k / 0.15 * 0.4 : 1; if (sc !== 1) { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(sc, sc); ctx.strokeText(p.s, 0, 0); ctx.fillText(p.s, 0, 0); ctx.restore(); } else { ctx.strokeText(p.s, p.x, p.y); ctx.fillText(p.s, p.x, p.y); } } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.55), 0, 7); ctx.fill(); } } ctx.restore(); },
    clear() { ps = []; }
  };
}
export function text(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y);
}
export function panel(ctx, x, y, w, h, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
// Lời nhắc bắt đầu ở giữa màn
export function prompt(ctx, W, H, title, sub) {
  ctx.fillStyle = 'rgba(53,45,92,.35)'; ctx.fillRect(0, 0, W, H);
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
