// Rót Nước Màu – rót cho mỗi ống chỉ còn một màu. Màn vô hạn, khó dần, có hoàn tác và ống phụ.
import { Hub, T, $, canvas, pointer, keys, particles, text, panel } from './kit.js';
import { CAP, canPour, pour, solved, makeLevel, run } from './logic.js';
const W = 360, H = 560, C = canvas(W, H), P = particles();
const COL = ['#e8536f', '#4a8fe0', '#f2c14e', '#3fb47a', '#9b59d6', '#f29c3c', '#5ad8d0', '#f6a6c5', '#8a4a3a', '#2b2640', '#a8d86a', '#9aa0b5'];
let lv = Hub.get('lv', 0), s, hist, sel, anim, extra, tg = 0, done = false, started = false, moves = 0;
function load(n) { lv = n; Hub.set('lv', n); s = makeLevel(n); hist = []; sel = -1; anim = null; extra = false; done = false; moves = 0; bar(); }
function bar() { $('lvl').textContent = T('Màn ', 'Level ') + (lv + 1); $('undo').disabled = !hist.length; $('add').disabled = extra; }
$('undo').onclick = () => { if (!hist.length || anim) return; s = JSON.parse(hist.pop()); sel = -1; Hub.sound.play('move'); bar(); };
$('redo').onclick = () => { load(lv); Hub.sound.play('click'); };
$('add').onclick = () => { if (extra || done) return; hist.push(JSON.stringify(s)); s.push([]); extra = true; Hub.sound.play('bonus'); bar(); };
function layout() {
  const n = s.length, perRow = n <= 7 ? n : Math.ceil(n / 2), rows = n <= 7 ? 1 : 2, tw = Math.min(54, (W - 20) / perRow - 9), th = tw * 3.4, y0 = Math.max(60, (H - 40 - rows * th - (rows - 1) * 64) / 2 + 10);
  return s.map((_, i) => { const r = Math.floor(i / perRow), inRow = Math.min(perRow, n - r * perRow), c = i - r * perRow; const gap = (W - inRow * tw) / (inRow + 1); return { x: gap + c * (tw + gap), y: y0 + r * (th + 64), w: tw, h: th }; });
}
function tap(x, y) {
  if (anim || done) return;
  const L = layout(), i = L.findIndex((b) => x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 30 && y < b.y + b.h + 10);
  if (i < 0) { sel = -1; return; }
  if (!started) { started = true; Hub.started(); }
  if (sel < 0) { if (s[i].length) { sel = i; Hub.sound.play('open'); } return; }
  if (sel === i) { sel = -1; return; }
  if (!canPour(s, sel, i)) { Hub.sound.play('error'); sel = s[i].length ? i : -1; return; }
  hist.push(JSON.stringify(s)); if (hist.length > 100) hist.shift();
  const c = s[sel][s[sel].length - 1], n = pour(s, sel, i); moves++;
  anim = { from: sel, to: i, c, n, t: 0 }; sel = -1; Hub.sound.tone(300 + n * 60, 0.25, 'sine', 0.1); bar();
}
function update(dt) {
  tg += dt; P.update(dt);
  if (anim) { anim.t += dt; if (anim.t > 0.35) { const L = layout()[anim.to]; if (s[anim.to].length === CAP && run(s[anim.to]) === CAP) { P.burst(L.x + L.w / 2, L.y, COL[anim.c], 14, 110); Hub.sound.play('bonus'); } anim = null; if (solved(s)) win(); } }
}
function win() {
  done = true; Hub.sound.play('win'); P.burst(W / 2, H / 2, '#f2c14e', 40, 200);
  Hub.saveScore(lv + 1); if (lv + 1 >= 10) Hub.unlock('lv10'); if (lv + 1 >= 50) Hub.unlock('lv50'); if (lv + 1 >= 100) Hub.unlock('lv100'); if (!extra && !hist.some(() => false)) Hub.unlock('clean'); Hub.unlock('lv1');
  setTimeout(() => { Hub.toast('🎉 ' + T('Xong màn ', 'Level ') + (lv + 1) + T('!', ' done!') + ' · ' + moves + T(' lần rót', ' pours')); load(lv + 1); }, 900);
}
function drawTube(ctx, b, t, lift) {
  const y = b.y - lift, seg = (b.h - 10) / CAP;
  ctx.save(); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x, y + b.h - b.w / 2); ctx.arc(b.x + b.w / 2, y + b.h - b.w / 2, b.w / 2, Math.PI, 0, true); ctx.lineTo(b.x + b.w, y); ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill(); ctx.save(); ctx.clip();
  t.forEach((c, k) => { ctx.fillStyle = COL[c]; ctx.fillRect(b.x, y + b.h - (k + 1) * seg, b.w, seg + 0.5); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(b.x, y + b.h - (k + 1) * seg, b.w, 3); });
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(b.x + 5, y + 6, 5, b.h - 20);
  ctx.restore(); ctx.lineWidth = 3; ctx.strokeStyle = '#8a7fc4'; ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#8a7fc4'; ctx.fillRect(b.x - 4, y - 3, b.w + 8, 5);
}
function render() {
  const ctx = C.ctx, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3eefb'); g.addColorStop(1, '#fdf8f2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const L = layout();
  L.forEach((b, i) => {
    let t = s[i];
    if (anim && i === anim.to && anim.t < 0.35) t = t.slice(0, t.length - anim.n + Math.floor(anim.n * Math.min(1, anim.t / 0.3)));
    if (anim && i === anim.from && anim.t < 0.35) t = t.concat(new Array(anim.n - Math.floor(anim.n * Math.min(1, anim.t / 0.3))).fill(anim.c));
    drawTube(ctx, b, t, sel === i ? 18 : 0);
  });
  if (anim && anim.t < 0.3) { const a = L[anim.from], b = L[anim.to]; ctx.strokeStyle = COL[anim.c]; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(a.x + a.w / 2, a.y - 8); ctx.quadraticCurveTo((a.x + b.x) / 2 + b.w / 2, Math.min(a.y, b.y) - 60, b.x + b.w / 2, b.y + 4); ctx.stroke(); }
  P.draw(ctx);
  text(ctx, T('Chạm ống để chọn, chạm ống khác để rót', 'Tap a tube, then another to pour'), W / 2, H - 22, 12, '#655e85', 'center', 700);
}
pointer(C.cv, W, H, { down: tap });
keys((c) => { if (c === 'KeyZ') $('undo').click(); });
Hub.on('restart', () => load(lv));
Hub.on('settings', bar);
load(lv); Hub.loop(update, render, 60).start();
window.__t = { get s() { return s; }, tap: (i) => { const b = layout()[i]; tap(b.x + b.w / 2, b.y + b.h / 2); }, get lv() { return lv; }, get anim() { return anim; } };
