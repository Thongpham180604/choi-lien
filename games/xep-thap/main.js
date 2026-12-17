// Xếp Tháp Cao – chạm để thả tầng đang trượt; phần thừa rơi mất. Đặt khít liên tiếp để tầng nở rộng lại.
import { Hub, T, canvas, pointer, keys, particles, text, prompt } from './kit.js';
const W = 360, H = 600, BH = 26, C = canvas(W, H), P = particles();
let st, state, tg = 0, cam = 0;
function hue(i) { const h = (i * 11 + 260) % 360; return 'hsl(' + h + ',62%,' + 72 + '%)'; }
function reset() { st = { tower: [{ x: 80, w: 200 }], cur: null, falls: [], perfect: 0, score: 0 }; spawn(); state = 'ready'; cam = 0; P.clear(); }
function spawn() { const top = st.tower[st.tower.length - 1], n = st.tower.length; st.cur = { x: n % 2 ? -top.w : W, w: top.w, dir: n % 2 ? 1 : -1, sp: Math.min(330, 150 + n * 6) }; }
function drop() {
  if (Hub.paused || state === 'over') return;
  if (state === 'ready') { state = 'run'; Hub.started(); return; } // chạm đầu chỉ để bắt đầu, tầng bắt đầu trượt
  const top = st.tower[st.tower.length - 1], c = st.cur, y = H - 80 - st.tower.length * BH;
  const l = Math.max(c.x, top.x), r = Math.min(c.x + c.w, top.x + top.w);
  if (r - l <= 0) { st.falls.push({ x: c.x, w: c.w, y, vy: 0, c: hue(st.tower.length), rot: 0 }); end(); return; }
  if (Math.abs(c.x - top.x) < 5) {
    st.perfect++; let w = top.w; if (st.perfect >= 3) w = Math.min(220, w + 10);
    st.tower.push({ x: top.x - (w - top.w) / 2, w }); P.burst(W / 2, y - cam, '#ffffff', 14, 120, 0); P.text(W / 2, y - cam - 20, st.perfect > 1 ? T('Hoàn hảo ×', 'Perfect ×') + st.perfect : T('Hoàn hảo!', 'Perfect!'), '#e8862a');
    Hub.sound.tone(500 + Math.min(12, st.perfect) * 60, 0.12, 'triangle', 0.15); st.score += 2; if (st.perfect >= 5) Hub.unlock('perfect5');
  } else {
    st.perfect = 0; st.tower.push({ x: l, w: r - l });
    const cut = c.x < l ? { x: c.x, w: l - c.x } : { x: r, w: c.x + c.w - r };
    st.falls.push({ ...cut, y, vy: 0, c: hue(st.tower.length - 1), rot: 0, vr: (c.x < l ? -1 : 1) * 2 }); Hub.sound.tone(260, 0.08, 'square', 0.1); st.score += 1;
  }
  const n = st.tower.length - 1; if (n >= 25) Hub.unlock('h25'); if (n >= 50) Hub.unlock('h50'); if (n >= 100) Hub.unlock('h100');
  spawn();
}
function end() { state = 'over'; st.cur = null; Hub.sound.play('lose'); Hub.gameOver({ score: st.score, title: T('Tháp dừng ở tầng ', 'Tower ends at floor ') + (st.tower.length - 1), lines: [T('Điểm = số tầng + thưởng đặt khít', 'Score = floors + perfect bonus')], delay: 900 }); }
function update(dt) {
  tg += dt; P.update(dt);
  const target = Math.max(0, st.tower.length * BH - 300); cam += (target - cam) * Math.min(1, dt * 4);
  if (st.cur && state === 'run') { const c = st.cur; c.x += c.dir * c.sp * dt; if (c.x > W - c.w + 60 && c.dir > 0) c.dir = -1; if (c.x < -60 && c.dir < 0) c.dir = 1; }
  for (const f of st.falls) { f.vy += 900 * dt; f.y += f.vy * dt; f.rot += (f.vr || 0) * dt; }
  st.falls = st.falls.filter((f) => f.y - cam < H + 100);
}
function slab(ctx, x, y, w, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, BH); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, w, 5); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x, y + BH - 4, w, 4); }
function render() {
  const ctx = C.ctx, k = Math.min(1, cam / 3000), g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, k > 0.5 ? '#2b2640' : '#bfe6ff'); g.addColorStop(1, k > 0.5 ? '#6b5fa8' : '#fdf3e2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (k > 0.5) { ctx.fillStyle = '#fff'; for (let i = 0; i < 30; i++) ctx.fillRect((i * 73) % W, (i * 131 + cam * 0.1) % H, 2, 2); }
  ctx.save(); ctx.translate(0, cam);
  ctx.fillStyle = '#8fd3a6'; ctx.fillRect(0, H - 80 + BH, W, 200);
  st.tower.forEach((b, i) => slab(ctx, b.x, H - 80 - i * BH, b.w, i ? hue(i) : '#b98a5a'));
  if (st.cur) slab(ctx, st.cur.x, H - 80 - st.tower.length * BH, st.cur.w, hue(st.tower.length));
  for (const f of st.falls) { ctx.save(); ctx.translate(f.x + f.w / 2, f.y + BH / 2); ctx.rotate(f.rot); slab(ctx, -f.w / 2, -BH / 2, f.w, f.c); ctx.restore(); }
  ctx.restore();
  P.draw(ctx);
  text(ctx, String(st.score), W / 2, 64, 42, '#fff', 'center', 900); ctx.strokeStyle = 'rgba(53,45,92,.3)'; ctx.lineWidth = 2; ctx.strokeText(String(st.score), W / 2, 64);
  if (state === 'ready') prompt(ctx, W, H, T('Chạm để bắt đầu', 'Tap to start'), T('Chạm lần nữa để thả tầng, đặt khít được thưởng', 'Then tap to drop; line it up for a bonus'));
}
pointer(C.cv, W, H, { down: drop });
keys((c) => { if (c === 'Space' || c === 'Enter' || c === 'ArrowDown') drop(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get st() { return st; }, get state() { return state; }, drop };
