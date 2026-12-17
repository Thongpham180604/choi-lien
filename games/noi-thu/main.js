// Nối Thú – chọn 2 ô cùng con vật, nối được bằng đường không quá 2 lần rẽ thì cả hai biến mất.
import { Hub, T, canvas, pointer, particles, text, panel, EMOJI } from './kit.js';
import { COLS, ROWS, make, path, anyPair, shuffle, gravity, empty } from './logic.js';
const TW = 40, TH = 46, OX = 20, OY = 62, W = 360, H = OY + ROWS * TH + 16;
const C = canvas(W, H), P = particles();
const PIC = ['🐶', '🐱', '🐼', '🦊', '🐸', '🐷', '🐵', '🐰', '🐻', '🐨', '🐯', '🦁', '🐮', '🐔', '🐧', '🐙', '🦄', '🐝', '🐢', '🦀'];
const BG = ['#ffe0e6', '#ffe9d1', '#fff3c4', '#dff5e6', '#dcecff', '#ece4ff'];
const GV = [['', ''], ['Rơi xuống ↓', 'Falls down ↓'], ['Bay lên ↑', 'Floats up ↑'], ['Dồn trái ←', 'Slides left ←'], ['Dồn phải →', 'Slides right →']];
let g, lv, score, time, maxT, sel, line, lineT, hints, mixes, state, tg = 0, combo = 0, comboT = 0, hintPair = null;
function start(n) { lv = n; g = make(Math.random); while (!anyPair(g)) shuffle(g, Math.random); maxT = Math.max(150, 300 - lv * 15); time = maxT; sel = null; line = null; hints = 3; mixes = 2; state = lv === 0 ? 'ready' : 'play'; hintPair = null; }
function reset() { score = 0; start(0); }
function pick(x, y) {
  if (state === 'over') return; if (state === 'ready') { state = 'play'; Hub.started(); }
  const cx = Math.floor((x - OX) / TW), cy = Math.floor((y - OY) / TH);
  if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS || g[cy][cx] < 0) return;
  if (!sel) { sel = [cx, cy]; Hub.sound.play('open'); return; }
  if (sel[0] === cx && sel[1] === cy) { sel = null; return; }
  const p = path(g, sel, [cx, cy]);
  if (!p) { const same = g[cy][cx] === g[sel[1]][sel[0]]; Hub.sound.play(same ? 'error' : 'open'); sel = [cx, cy]; return; }
  line = p; lineT = 0.25;
  for (const [ax, ay] of [sel, [cx, cy]]) { P.burst(OX + ax * TW + TW / 2, OY + ay * TH + TH / 2, '#f2c14e', 8, 90); g[ay][ax] = -1; }
  combo = comboT > 0 ? combo + 1 : 1; comboT = 3; const pts = 10 * combo; score += pts; P.text(OX + cx * TW + TW / 2, OY + cy * TH, '+' + pts, '#e8862a');
  time = Math.min(maxT, time + 2); sel = null; hintPair = null;
  Hub.sound.play('merge', Math.min(8, combo)); if (combo >= 8) Hub.unlock('combo');
  gravity(g, lv % 5);
  if (empty(g)) { score += Math.round(time) * 5; Hub.sound.play('win'); Hub.toast(T('Qua màn ', 'Level ') + (lv + 1) + T('! Thưởng thời gian +', '! Time bonus +') + Math.round(time) * 5); if (lv + 1 >= 3) Hub.unlock('lv3'); if (lv + 1 >= 10) Hub.unlock('lv10'); start(lv + 1); return; }
  if (!anyPair(g)) { shuffle(g, Math.random); while (!anyPair(g)) shuffle(g, Math.random); Hub.toast(T('Hết cặp nối, đã xáo lại', 'No pairs left – shuffled')); }
}
function useHint() { if (state !== 'play' || !hints) return; hintPair = anyPair(g); hints--; Hub.sound.play('bonus'); }
function useMix() { if (state !== 'play' || !mixes) return; do shuffle(g, Math.random); while (!anyPair(g)); mixes--; sel = null; Hub.sound.play('move'); }
function update(dt) {
  tg += dt; P.update(dt); if (lineT > 0) lineT -= dt; comboT -= dt;
  if (state !== 'play') return; time -= dt;
  if (time <= 0) { state = 'over'; if (score >= 2000) Hub.unlock('s2000'); Hub.gameOver({ score, title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Tới màn ', 'Reached level ') + (lv + 1)] }); }
}
function render() {
  const ctx = C.ctx; ctx.fillStyle = '#eaf6ff'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 8, 8, W - 16, 44, 12, '#fff');
  text(ctx, T('Màn ', 'Lv ') + (lv + 1), 18, 26, 13, '#7b68c8', 'left', 900); text(ctx, GV[lv % 5][Hub.lang() === 'en' ? 1 : 0], 18, 43, 10, '#655e85', 'left', 700);
  text(ctx, String(score), W / 2, 36, 20, '#352d5c', 'center', 900);
  text(ctx, '💡' + hints, W - 70, 36, 14, hints ? '#352d5c' : '#bbb', 'center'); text(ctx, '🔀' + mixes, W - 30, 36, 14, mixes ? '#352d5c' : '#bbb', 'center');
  panel(ctx, 8, 54, W - 16, 5, 3, '#dde4f0'); panel(ctx, 8, 54, (W - 16) * Math.max(0, time / maxT), 5, 3, time < 30 ? '#e8536f' : '#3fb47a');
  ctx.textBaseline = 'middle';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const v = g[y][x]; if (v < 0) continue; const X = OX + x * TW, Y = OY + y * TH;
    const s = sel && sel[0] === x && sel[1] === y, h = hintPair && hintPair.some((p) => p[0] === x && p[1] === y) && Math.floor(tg * 4) % 2;
    ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.roundRect(X + 2, Y + 4, TW - 4, TH - 4, 8); ctx.fill();
    panel(ctx, X + 2, Y + 1 - (s ? 2 : 0), TW - 4, TH - 4, 8, s ? '#fde3a0' : h ? '#c8f0d8' : BG[v % 6]);
    ctx.font = '25px ' + EMOJI; ctx.textAlign = 'center'; ctx.fillText(PIC[v], X + TW / 2, Y + TH / 2 - 1 - (s ? 2 : 0));
  }
  ctx.textBaseline = 'alphabetic';
  if (line && lineT > 0) { ctx.strokeStyle = 'rgba(232,83,111,' + Math.min(1, lineT * 6) + ')'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath(); line.forEach(([x, y], i) => { const X = OX + x * TW + TW / 2, Y = OY + y * TH + TH / 2; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke(); }
  P.draw(ctx);
  if (state === 'ready') { ctx.fillStyle = 'rgba(53,45,92,.3)'; ctx.fillRect(0, 0, W, H); panel(ctx, 40, H / 2 - 60, W - 80, 120, 18, '#fff'); text(ctx, T('Nối 2 con giống nhau', 'Connect matching pairs'), W / 2, H / 2 - 22, 17, '#352d5c', 'center', 900); text(ctx, T('Đường nối rẽ tối đa 2 lần', 'The link may turn at most twice'), W / 2, H / 2 + 4, 12, '#655e85', 'center', 700); text(ctx, T('Chạm để bắt đầu', 'Tap to start'), W / 2, H / 2 + 34, 13, '#7b68c8', 'center', 900); }
}
pointer(C.cv, W, H, { down(x, y) { if (y < 56 && state === 'play') { if (x > W - 90 && x < W - 50) return useHint(); if (x >= W - 50) return useMix(); } if (state === 'ready') { state = 'play'; Hub.started(); return; } pick(x, y); } });
addEventListener('keydown', (e) => { if (e.code === 'KeyH') useHint(); if (e.code === 'KeyS') useMix(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 60).start();
window.__t = { get g() { return g; }, get state() { return state; }, get score() { return score; }, pick: (a, b) => { pick(OX + a[0] * TW + 5, OY + a[1] * TH + 5); pick(OX + b[0] * TW + 5, OY + b[1] * TH + 5); }, anyPair: () => anyPair(g), get lv() { return lv; } };
