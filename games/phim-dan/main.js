// Phím Đàn Rơi – chạm đúng phím tối đang rơi, đừng chạm ô trắng và đừng để phím trôi qua.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, seg } from './kit.js';
const W = 360, H = 600, LW = W / 4, TH = 150, C = canvas(W, H), P = particles();
const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880];
let mode = Hub.get('mode', 'classic'), s, state, tg = 0;
function reset() { s = { tiles: [], y0: 0, speed: 380, n: 0, hit: 0, t: 0, note: 4, miss: null, flash: 0 }; for (let i = 0; i < 6; i++) add(); state = 'ready'; P.clear(); }
function add() { let lane; do lane = Math.floor(Math.random() * 4); while (s.tiles.length && s.tiles[s.tiles.length - 1].lane === lane && Math.random() < 0.7); s.tiles.push({ lane, row: s.n++, hit: false }); }
const ty = (t) => H - TH * (t.row + 1) + s.y0;
function press(lane, y) {
  if (Hub.paused || state === 'over') return;
  const next = s.tiles.find((t) => !t.hit); if (!next) return;
  if (state === 'ready') { if (lane !== next.lane) return; state = 'run'; Hub.started(); }
  if (lane === next.lane && (y == null || (y >= ty(next) - 30 && y <= ty(next) + TH + 30))) {
    next.hit = true; s.hit++; s.note = Math.max(0, Math.min(SCALE.length - 1, s.note + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    Hub.sound.tone(SCALE[s.note], 0.3, 'triangle', 0.22); if (s.hit % 4 === 0) Hub.sound.tone(SCALE[s.note] / 2, 0.4, 'sine', 0.12);
    P.burst(lane * LW + LW / 2, ty(next) + TH / 2, '#b3a5f0', 6, 90, 0);
    add(); if (s.hit >= 100) Hub.unlock('t100'); if (s.hit >= 300) Hub.unlock('t300');
    if (mode === 'classic' && s.hit >= 50) finish();
  } else { s.miss = { lane, y: y == null ? ty(next) : Math.floor((y - s.y0) / TH) }; fail(T('Chạm nhầm ô trắng!', 'Wrong tile!')); }
}
function finish() { state = 'over'; const ms = Math.round(s.t * 1000); Hub.unlock('classic'); if (ms < 18000) Hub.unlock('fast'); Hub.gameOver({ score: ms, mode, lower: true, won: true, title: T('Hoàn thành 50 phím!', '50 tiles done!'), format: (v) => (v / 1000).toFixed(2) + ' s', delay: 300 }); }
function fail(msg) { if (state === 'over') return; state = 'over'; s.flash = 1; Hub.sound.play('error'); Hub.vibrate(80); if (mode === 'classic') Hub.gameOver({ title: msg, lines: [s.hit + ' / 50'], delay: 700 }); else Hub.gameOver({ score: s.hit, mode, title: msg, lines: [s.hit + T(' phím', ' tiles')], delay: 700 }); }
function update(dt) {
  tg += dt; P.update(dt); s.flash = Math.max(0, s.flash - dt); if (state !== 'run') return;
  s.t += dt; if (mode === 'endless') s.speed = 380 + s.hit * 3.2; else s.speed = 520;
  s.y0 += s.speed * dt;
  const next = s.tiles.find((t) => !t.hit); if (next && ty(next) > H) { s.y0 -= s.speed * dt * 0; fail(T('Để lọt phím rồi!', 'You missed a tile!')); }
  s.tiles = s.tiles.filter((t) => ty(t) < H + TH || !t.hit);
}
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e6e0f5'; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * LW, 0); ctx.lineTo(i * LW, H); ctx.stroke(); }
  for (const t of s.tiles) { const y = ty(t); if (y > H || y + TH < 0) continue; const g = ctx.createLinearGradient(0, y, 0, y + TH); g.addColorStop(0, t.hit ? '#e6e0f5' : '#4a3f70'); g.addColorStop(1, t.hit ? '#f3eefb' : '#2b2640'); ctx.fillStyle = g; ctx.fillRect(t.lane * LW + 1, y + 1, LW - 2, TH - 2); if (!t.hit && state === 'ready' && t === s.tiles.find((x) => !x.hit)) text(ctx, T('Bắt đầu', 'Start'), t.lane * LW + LW / 2, y + TH / 2 + 5, 14, '#fff'); }
  if (s.miss && s.flash > 0 && Math.floor(s.flash * 8) % 2) { ctx.fillStyle = 'rgba(232,83,111,.6)'; ctx.fillRect(s.miss.lane * LW, 0, LW, H); }
  P.draw(ctx);
  text(ctx, mode === 'classic' ? s.hit + ' / 50' : String(s.hit), W / 2, 44, 30, '#e8536f', 'center', 900);
  if (mode === 'classic') text(ctx, s.t.toFixed(2) + ' s', W / 2, 66, 13, '#655e85', 'center', 800);
  if (state === 'ready') text(ctx, Hub.isTouch ? T('Chạm phím tối đầu tiên', 'Tap the first dark tile') : T('Phím D F J K hoặc chuột', 'Keys D F J K or mouse'), W / 2, H - 20, 13, '#655e85');
}
pointer(C.cv, W, H, { down(x, y) { press(Math.floor(x / LW), y); } });
keys((c) => { const i = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'].indexOf(c); if (i >= 0) press(i, null); });
seg([['classic', '50 phím', '50 tiles'], ['endless', 'Vô tận', 'Endless']], mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { get s() { return s; }, get state() { return state; }, press };
