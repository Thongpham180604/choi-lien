// Rót Nước Màu – rót cho mỗi ống chỉ còn một màu. Màn vô hạn, khó dần, có hoàn tác và ống phụ.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel } from './kit.js';
import { CAP, canPour, pour, solved, makeLevel, run, levelKind, reveal } from './logic.js';
const W = 360, H = 560, C = canvas(W, H, [1500, 1100]), P = particles();
const COL = ['#e8536f', '#4a8fe0', '#f2c14e', '#3fb47a', '#9b59d6', '#f29c3c', '#5ad8d0', '#f6a6c5', '#8a4a3a', '#2b2640', '#a8d86a', '#9aa0b5'];
let lv = Hub.get('lv', 0), s, hist, sel, anim, extra, tg = 0, done = false, started = false, moves = 0;
let kind = levelKind(0), hid = [], undos = 0;
function load(n) {
  lv = n; Hub.set('lv', n); kind = levelKind(n); s = makeLevel(n); hist = []; sel = -1; anim = null; extra = false; done = false; moves = 0; undos = 0;
  hid = s.map((t) => (kind.hidden ? Math.max(0, t.length - 1) : 0));
  bar();
  if (kind.hidden || kind.oneEmpty) Hub.toast((kind.hidden ? '🌫 ' + T('Màn bí ẩn: màu dưới bị che', 'Mystery level: lower colours hidden') : '') + (kind.hidden && kind.oneEmpty ? ' · ' : '') + (kind.oneEmpty ? '🔥 ' + T('Chỉ 1 ống trống', 'Only 1 empty tube') : ''), 2400);
}
function bar() {
  $('lvl').textContent = (kind.hidden ? '🌫 ' : '') + (kind.oneEmpty ? '🔥 ' : '') + T('Màn ', 'Level ') + (lv + 1);
  const ul = kind.undo - undos;
  $('undo').disabled = !hist.length || ul <= 0; $('add').disabled = extra;
  $('undo').dataset.n = isFinite(ul) ? ul : '';
}
const snap = () => JSON.stringify({ s, hid });
$('undo').onclick = () => { if (!hist.length || anim || undos >= kind.undo) return; const o = JSON.parse(hist.pop()); if (Array.isArray(o)) { s = o; } else { s = o.s; hid = o.hid; } undos++; sel = -1; Hub.sound.play('move'); bar(); };
$('redo').onclick = () => { load(lv); Hub.sound.play('click'); };
$('add').onclick = () => { if (extra || done) return; hist.push(snap()); s.push([]); hid.push(0); extra = true; Hub.sound.play('bonus'); bar(); };
function layout() {
  // [w19] ống to theo cả khung nhìn thấy (VW×VH), chọn số hàng cho ống to nhất – máy ngang/iPad không còn ống bé tí giữa khoảng trống
  const n = s.length, X0 = -C.ox, Y0 = -C.oy, VW = C.VW, VH = C.VH, top = 104, bot = 58;
  let best = null;
  for (const rows of [1, 2, 3]) { const perRow = Math.ceil(n / rows); if (rows > 1 && perRow < 3) continue; const tw = Math.min(80, (VW - 20) / perRow - 12, (VH - top - bot - (rows - 1) * 64) / rows / 3.4); const sc = tw * (rows === 1 ? 1.5 : 1); if (!best || sc > best.sc) best = { rows, perRow, tw, sc }; }
  const { rows, perRow, tw } = best, th = tw * 3.4, rg = 64, tot = rows * th + (rows - 1) * rg, y0 = Y0 + top + Math.max(6, (VH - top - bot - tot) / 2);
  return s.map((_, i) => { const r = Math.floor(i / perRow), inRow = Math.min(perRow, n - r * perRow), c = i - r * perRow; const gap = Math.min((VW - inRow * tw) / (inRow + 1), tw * 1.15), x0 = X0 + (VW - inRow * tw - (inRow - 1) * gap) / 2; return { x: x0 + c * (tw + gap), y: y0 + r * (th + rg), w: tw, h: th }; });
}
function tap(x, y) {
  if (anim || done) return;
  const L = layout(), i = L.findIndex((b) => x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 30 && y < b.y + b.h + 10);
  if (i < 0) { sel = -1; return; }
  if (!started) { started = true; Hub.started(); }
  if (sel < 0) { if (s[i].length) { sel = i; Hub.sound.play('open'); } return; }
  if (sel === i) { sel = -1; return; }
  if (!canPour(s, sel, i)) { Hub.sound.play('error'); sel = s[i].length ? i : -1; return; }
  hist.push(snap()); if (hist.length > 100) hist.shift();
  const c = s[sel][s[sel].length - 1], n = pour(s, sel, i); moves++;
  if (hid[sel]) { const was = hid[sel]; hid[sel] = reveal(s[sel], hid[sel]); if (hid[sel] < was) Hub.sound.tone(990, 0.08, 'triangle', 0.08); }
  anim = { from: sel, to: i, c, n, t: 0 }; sel = -1; Hub.sound.tone(300 + n * 60, 0.25, 'sine', 0.1); bar();
}
function update(dt) {
  tg += dt; P.update(dt);
  if (anim) { anim.t += dt; if (anim.t > 0.35) { const L = layout()[anim.to]; if (s[anim.to].length === CAP && run(s[anim.to]) === CAP) { P.burst(L.x + L.w / 2, L.y, COL[anim.c], 14, 110); P.ring(L.x + L.w / 2, L.y - 10, COL[anim.c], 30, 0.4); P.spark(L.x + L.w / 2, L.y - 10, '#fff', 8, 160); Hub.sound.play('bonus'); } anim = null; if (solved(s)) win(); } }
}
function win() {
  done = true; Hub.sound.play('win'); P.burst(W / 2, H / 2, '#f2c14e', 40, 200);
  Hub.set('lv', lv + 1); if (lv + 1 >= 10) Hub.unlock('lv10'); if (lv + 1 >= 50) Hub.unlock('lv50'); if (lv + 1 >= 100) Hub.unlock('lv100'); if (!extra && !hist.some(() => false)) Hub.unlock('clean'); Hub.unlock('lv1'); if (kind.hidden && kind.oneEmpty) Hub.unlock('mystery');
  const cur = lv;
  Hub.gameOver({ next: () => load(cur + 1), won: true, score: lv + 1, format: (v) => T('Màn ', 'Level ') + v, title: '🎉 ' + T('Xong màn ', 'Level ') + (lv + 1) + T('!', ' done!'), lines: [T('Số lần rót', 'Pours') + ': ' + moves, T('Thêm ống', 'Extra tube') + ': ' + (extra ? T('có', 'yes') : T('không', 'no'))], delay: 900 });
}
function drawTube(ctx, b, t, lift, hd = 0) {
  const y = b.y - lift, seg = (b.h - 10) / CAP;
  ctx.save(); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x, y + b.h - b.w / 2); ctx.arc(b.x + b.w / 2, y + b.h - b.w / 2, b.w / 2, Math.PI, 0, true); ctx.lineTo(b.x + b.w, y); ctx.closePath();
  ctx.fillStyle = 'rgba(53,45,92,.10)'; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y + b.h + 6, b.w * 0.7, 5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x, y + b.h - b.w / 2); ctx.arc(b.x + b.w / 2, y + b.h - b.w / 2, b.w / 2, Math.PI, 0, true); ctx.lineTo(b.x + b.w, y); ctx.closePath();
  const gl = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0); gl.addColorStop(0, 'rgba(255,255,255,.75)'); gl.addColorStop(0.5, 'rgba(255,255,255,.35)'); gl.addColorStop(1, 'rgba(220,214,245,.6)'); ctx.fillStyle = gl; ctx.fill(); ctx.save(); ctx.clip();
  const tt = performance.now() / 1000;
  t.forEach((c, k) => { const yy = y + b.h - (k + 1) * seg; if (k < hd) { ctx.fillStyle = '#7d7699'; ctx.fillRect(b.x, yy, b.w, seg + 0.5); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(b.x, yy + seg - 2, b.w, 1.5); ctx.fillStyle = '#e9e4ff'; ctx.font = '800 ' + Math.round(seg * 0.5) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', b.x + b.w / 2, yy + seg / 2 + 1); return; } ctx.fillStyle = COL[c]; ctx.fillRect(b.x, yy, b.w, seg + 0.5); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(b.x + b.w * 0.7, yy, b.w * 0.3, seg + 0.5);
    if (k === t.length - 1) { ctx.fillStyle = COL[c]; ctx.beginPath(); ctx.moveTo(b.x, yy); for (let q = 0; q <= 8; q++) ctx.lineTo(b.x + b.w * q / 8, yy - 1.5 + Math.sin(tt * 4 + q * 0.9 + b.x) * 1.3); ctx.lineTo(b.x + b.w, yy + 4); ctx.lineTo(b.x, yy + 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(b.x, yy - 1, b.w, 2.5); } else { ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(b.x, yy, b.w, 2); } });
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.roundRect(b.x + 4, y + 6, 4, b.h - 24, 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(b.x + 10, y + 6, 2, b.h - 30);
  ctx.restore(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#8a7fc4'; ctx.stroke(); ctx.restore();
  const full = t.length === CAP && t.every((c) => c === t[0]);
  if (full) { ctx.fillStyle = '#b98a5a'; ctx.beginPath(); ctx.roundRect(b.x + 3, y - 12, b.w - 6, 12, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(b.x + 5, y - 10, b.w - 10, 2); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(b.x + b.w / 2, y - 18, 3 + Math.sin(tt * 4) * 0.6, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#8a7fc4'; ctx.beginPath(); ctx.roundRect(b.x - 4, y - 3, b.w + 8, 5, 2.5); ctx.fill();
}
const lifts = [];
function render() {
  const ctx = C.ctx, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3eefb'); g.addColorStop(1, '#fdf8f2'); ctx.fillStyle = g; ctx.fillRect(-C.ox, -C.oy, C.VW, C.VH);
  const L = layout();
  L.forEach((b, i) => {
    let t = s[i];
    if (anim && i === anim.to && anim.t < 0.35) t = t.slice(0, t.length - anim.n + Math.floor(anim.n * Math.min(1, anim.t / 0.3)));
    if (anim && i === anim.from && anim.t < 0.35) t = t.concat(new Array(anim.n - Math.floor(anim.n * Math.min(1, anim.t / 0.3))).fill(anim.c));
    lifts[i] = (lifts[i] || 0) + ((sel === i ? 18 : 0) - (lifts[i] || 0)) * 0.3; drawTube(ctx, b, t, lifts[i], Math.min(hid[i] || 0, t.length - 1));
  });
  if (anim && anim.t < 0.3) { const a = L[anim.from], b = L[anim.to]; ctx.lineCap = 'round'; ctx.strokeStyle = COL[anim.c]; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(a.x + a.w / 2, a.y - 8); ctx.quadraticCurveTo((a.x + b.x) / 2 + b.w / 2, Math.min(a.y, b.y) - 60, b.x + b.w / 2, b.y + 4); ctx.stroke(); }
  P.draw(ctx);
  text(ctx, T('Chạm ống để chọn, chạm ống khác để rót', 'Tap a tube, then another to pour'), -C.ox + C.VW / 2, -C.oy + C.VH - 22, 12, '#655e85', 'center', 700);
}
pointer(C.cv, W, H, { down: tap });
keys((c) => { if (c === 'KeyZ') $('undo').click(); });
Hub.on('restart', () => load(lv));
Hub.on('settings', bar);
load(lv); Hub.loop(update, render, 60).start();
window.__t = { get s() { return s; }, tap: (i) => { const b = layout()[i]; tap(b.x + b.w / 2, b.y + b.h / 2); }, get lv() { return lv; }, get anim() { return anim; } };
