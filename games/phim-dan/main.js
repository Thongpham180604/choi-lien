// Phím Đàn Rơi – chạm đúng phím tối đang rơi, đừng chạm ô trắng và đừng để phím trôi qua.
import { Hub, T, canvas, pointer, keys, particles, text, prompt, seg, career, baked } from './kit.js';
const W = 360, H = 600, LW = W / 4, TH = 150, C = canvas(W, H, [1400, 600]), P = particles();
const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880];
// Giao diện + nhạc cụ mở theo cấp
const THEMES = [{ bg: '#fffdf8', ln: '#e6e0f5', a: '#4a3f70', b: '#2b2640', hit: ['#e6e0f5', '#f3eefb'], ink: '#e8536f', lv: 1 }, { bg: '#1e1a33', ln: '#2f2950', a: '#7b68c8', b: '#5a49a8', hit: ['#2f2950', '#262042'], ink: '#fde3a0', lv: 2 }, { bg: '#fff3f7', ln: '#f8d8e4', a: '#f06a9a', b: '#c84a7a', hit: ['#fde3ee', '#fff3f7'], ink: '#7b68c8', lv: 4 }, { bg: '#eaf8f2', ln: '#cdeee0', a: '#2f9a6a', b: '#1f6a4a', hit: ['#d4f2e4', '#eaf8f2'], ink: '#e8862a', lv: 7 }];
const CAR = career({
  missions: [
    { id: 'c', stat: 'classic', n: [1, 3, 6], vi: 'Hoàn thành 50 phím {n} lần', en: 'Finish 50 tiles {n} times' },
    { id: 'f', stat: 'fast', lower: true, n: [22, 19, 17, 15], f: (n) => n + ' s', vi: 'Xong 50 phím dưới {n}', en: 'Finish 50 tiles under {n}' },
    { id: 'e', stat: 'endless', n: [60, 120, 200, 300, 420], vi: 'Vô tận: {n} phím', en: 'Endless: {n} tiles' },
    { id: 'r', stat: 'rush', n: [40, 60, 80, 100], vi: 'Nước rút 30 giây: {n} phím', en: '30s Rush: {n} tiles' },
    { id: 't', stat: 'total', n: [150, 400, 800], vi: 'Chạm tổng {n} phím', en: 'Tap {n} tiles in total' }
  ],
  unlocks: [{ lv: 2, vi: 'Giao diện Đêm', en: 'Night theme' }, { lv: 3, vi: 'Nhạc cụ Hộp nhạc', en: 'Music box sound' }, { lv: 4, vi: 'Giao diện Kẹo', en: 'Candy theme' }, { lv: 6, vi: 'Nhạc cụ Chuông', en: 'Bell sound' }, { lv: 7, vi: 'Giao diện Lá', en: 'Leaf theme' }]
});
// Nền mỗi giao diện vẽ sẵn: gradient nhẹ, vạch làn, vân giấy nhạc mờ
const BG = THEMES.map((th, k) => baked(W, H, (c) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.bg); g.addColorStop(1, k === 1 ? '#14112a' : th.hit[0]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = th.ln; c.lineWidth = 1.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(i * LW, 0); c.lineTo(i * LW, H); c.stroke(); }
  c.globalAlpha = 0.25; c.strokeStyle = th.ln; c.lineWidth = 1; for (let y = 40; y < H; y += 150) for (let k2 = 0; k2 < 5; k2++) { c.beginPath(); c.moveTo(0, y + k2 * 7); c.lineTo(W, y + k2 * 7); c.stroke(); } c.globalAlpha = 1; }));
let theme = Hub.get('theme', 0); if (!CAR.has(THEMES[theme].lv)) theme = 0;
const INST = () => (CAR.has(6) ? 2 : CAR.has(3) ? 1 : 0);
function play(f) { const k = INST(); if (k === 0) { Hub.sound.tone(f, 0.3, 'triangle', 0.22); } else if (k === 1) { Hub.sound.tone(f * 2, 0.35, 'sine', 0.16); Hub.sound.tone(f * 4, 0.15, 'sine', 0.05); } else { Hub.sound.tone(f, 0.5, 'sine', 0.2); Hub.sound.tone(f * 2.76, 0.25, 'sine', 0.06); } }
let mode = Hub.get('mode', 'classic'), s, state, tg = 0, barHidden = false;
function reset() { CAR.begin(); s = { tiles: [], y0: 0, speed: 380, n: 0, hit: 0, t: 0, note: 4, miss: null, flash: 0, lf: [0, 0, 0, 0], pop: 0 }; for (let i = 0; i < 6; i++) add(); state = 'ready'; P.clear(); }
function add() { let lane; do lane = Math.floor(Math.random() * 4); while (s.tiles.length && s.tiles[s.tiles.length - 1].lane === lane && Math.random() < 0.7); s.tiles.push({ lane, row: s.n++, hit: false }); }
const ty = (t) => H - TH * (t.row + 1) + s.y0;
function press(lane, y) {
  if (Hub.paused || state === 'over') return;
  const next = s.tiles.find((t) => !t.hit); if (!next) return;
  if (state === 'ready') { if (lane !== next.lane) return; state = 'run'; Hub.started(); }
  if (lane === next.lane && (y == null || (y >= ty(next) - (mode === 'endless' ? 30 : 90) && y <= ty(next) + TH + (mode === 'endless' ? 30 : 90)))) {
    next.hit = true; next.ht = tg; s.hit++; s.note = Math.max(0, Math.min(SCALE.length - 1, s.note + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    play(SCALE[s.note]); CAR.add('total'); if (mode === 'endless') CAR.max('endless', s.hit + 1); if (mode === 'rush') CAR.max('rush', s.hit + 1); if (s.hit % 4 === 0) Hub.sound.tone(SCALE[s.note] / 2, 0.4, 'sine', 0.12);
    P.burst(lane * LW + LW / 2, ty(next) + TH / 2, '#b3a5f0', 6, 90, 0); P.ring(lane * LW + LW / 2, ty(next) + TH / 2, theme === 1 ? '#fde3a0' : '#7b68c8', 40, 0.35); s.lf[lane] = 1; s.pop = 1; if (s.hit % 10 === 0) P.text(W / 2, 110, s.hit + '!', THEMES[theme].ink, 22);
    add(); if (s.hit >= 100) Hub.unlock('t100'); if (s.hit >= 300) Hub.unlock('t300');
    if (mode === 'classic' && s.hit >= 50) finish();
  } else { s.miss = { lane, y: y == null ? ty(next) : Math.floor((y - s.y0) / TH) }; fail(T('Chạm nhầm ô trắng!', 'Wrong tile!')); }
}
function finish() { state = 'over'; const ms = Math.round(s.t * 1000); Hub.unlock('classic'); if (ms < 18000) Hub.unlock('fast'); CAR.add('classic'); CAR.min('fast', s.t); Hub.gameOver({ score: ms, mode, lower: true, won: true, title: T('Hoàn thành 50 phím!', '50 tiles done!'), lines: CAR.end(40 + Math.max(0, 30 - s.t) * 3), format: (v) => (v / 1000).toFixed(2) + ' s', delay: 300 }); }
function rushEnd() { if (state === 'over') return; state = 'over'; Hub.sound.play('win'); Hub.gameOver({ score: s.hit, mode, won: true, title: T('Hết giờ!', 'Time!'), lines: [s.hit + T(' phím trong 30 giây', ' tiles in 30 seconds')].concat(CAR.end(s.hit * 0.8)), delay: 300 }); }
function fail(msg) { if (state === 'over') return; state = 'over'; s.flash = 1; Hub.sound.play('error'); Hub.vibrate(80); if (mode === 'classic') Hub.gameOver({ title: msg, lines: [s.hit + ' / 50'].concat(CAR.end(s.hit / 3)), delay: 700 }); else Hub.gameOver({ score: s.hit, mode, title: msg, lines: [s.hit + T(' phím', ' tiles')].concat(CAR.end(s.hit / 2.5)), delay: 700 }); }
function update(dt) {
  tg += dt; P.update(dt); s.flash = Math.max(0, s.flash - dt); s.pop = Math.max(0, s.pop - dt * 6); for (let i = 0; i < 4; i++) s.lf[i] = Math.max(0, s.lf[i] - dt * 4); if (state !== 'run') return;
  s.t += dt;
  // 50 phím & Nước rút: bàn phím trôi theo từng lần chạm (đo tốc độ tay); Vô tận: phím tự rơi nhanh dần
  if (mode !== 'endless') { if (mode === 'rush' && s.t >= 30) return rushEnd(); const want = s.hit * TH; s.y0 += (want - s.y0) * Math.min(1, dt * 22); }
  else { s.speed = 380 + s.hit * 3.2; s.y0 += s.speed * dt; }
  const next = s.tiles.find((t) => !t.hit); if (mode === 'endless' && next && ty(next) > H) { s.y0 -= s.speed * dt * 0; fail(T('Để lọt phím rồi!', 'You missed a tile!')); }
  s.tiles = s.tiles.filter((t) => ty(t) < H + TH || !t.hit);
}
function render() {
  const ctx = C.ctx, th = THEMES[theme];
  // cảnh nở theo khung: nền cùng dải màu phủ cả phần ngoài 4 làn phím
  if (C.ox > 0.5 || C.oy > 0.5) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.bg); g.addColorStop(1, theme === 1 ? '#14112a' : th.hit[0]); ctx.fillStyle = g; ctx.fillRect(-C.ox, -C.oy, C.VW, C.VH); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(-C.ox, -C.oy, C.ox, C.VH); ctx.fillRect(W, -C.oy, C.ox, C.VH); }
  BG[theme](ctx);
  for (let i = 0; i < 4; i++) if (s.lf[i] > 0) { const g = ctx.createLinearGradient(0, H, 0, 0); g.addColorStop(0, th.a + '55'); g.addColorStop(1, th.a + '00'); ctx.globalAlpha = s.lf[i]; ctx.fillStyle = g; ctx.fillRect(i * LW, 0, LW, H); ctx.globalAlpha = 1; }
  const first = s.tiles.find((x) => !x.hit);
  for (const t of s.tiles) { const y = ty(t); if (y > H || y + TH < 0) continue; const x = t.lane * LW + 3;
    if (t.hit) { const a = Math.min(1, (tg - (t.ht || 0)) * 5); ctx.fillStyle = th.hit[0]; ctx.beginPath(); ctx.roundRect(x, y + 3, LW - 6, TH - 6, 10); ctx.fill();
      if (a < 1) { const sh = (1 - a) * 6; ctx.globalAlpha = 1 - a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - sh, y + 3 - sh, LW - 6 + sh * 2, TH - 6 + sh * 2, 12); ctx.fill(); ctx.globalAlpha = 1; }
      continue; }
    ctx.fillStyle = 'rgba(20,14,40,.18)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 6, LW - 6, TH - 6, 10); ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + TH); g.addColorStop(0, th.a); g.addColorStop(1, th.b); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y + 3, LW - 6, TH - 6, 10); ctx.fill();
    // [w20 g1] phím bóng như phím đàn thật: vệt sáng trên, viền sáng mép, nốt nhạc mờ giữa phím, đế tối
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(x + 4, y + 7, LW - 14, 18, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 1, y + 4, LW - 8, TH - 8, 9); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.roundRect(x + 6, y + TH - 18, LW - 18, 6, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.ellipse(x + LW / 2 - 6, y + TH / 2 + 8, 7, 5.5, -0.4, 0, 7); ctx.fill(); ctx.fillRect(x + LW / 2, y + TH / 2 - 16, 2.2, 24);
    if (state === 'ready' && t === first) { const pu = 1 + Math.sin(tg * 5) * 0.06; ctx.save(); ctx.translate(x + (LW - 6) / 2, y + TH / 2); ctx.scale(pu, pu); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(0, -4, 24, 0, 7); ctx.fill(); ctx.restore(); text(ctx, T('Bắt đầu', 'Start'), t.lane * LW + LW / 2, y + TH / 2 + 5, 14, '#fff'); } }
  // vạch chạm phát sáng ở đáy + phần cảnh nở phía trên mờ dần (phím đi khuất dưới thanh chế độ không bị rối mắt)
  { const g2 = ctx.createLinearGradient(0, H - 60, 0, H); g2.addColorStop(0, th.a + '00'); g2.addColorStop(1, th.a + '30'); ctx.fillStyle = g2; ctx.fillRect(0, H - 60, W, 60); }
  { const run = state === 'run'; if (run !== barHidden) { barHidden = run; const tb = document.querySelector('.top'); if (tb) tb.classList.toggle('playing', run); } }
  if (!Hub.isTouch) for (let i = 0; i < 4; i++) text(ctx, 'DFJK'[i], i * LW + LW / 2, H - 10, 11, theme === 1 ? 'rgba(255,255,255,.35)' : 'rgba(53,45,92,.3)', 'center', 900);
  if (s.miss && s.flash > 0 && Math.floor(s.flash * 8) % 2) { ctx.fillStyle = 'rgba(232,83,111,.6)'; ctx.fillRect(s.miss.lane * LW, 0, LW, H); }
  P.draw(ctx);
  { const k = 1 + s.pop * 0.18; ctx.save(); ctx.translate(W / 2, 44); ctx.scale(k, k); ctx.font = '900 30px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = theme === 1 ? 'rgba(20,16,40,.8)' : 'rgba(255,255,255,.9)'; const sc = mode === 'classic' ? s.hit + ' / 50' : String(s.hit); ctx.strokeText(sc, 0, 0); ctx.fillStyle = th.ink; ctx.fillText(sc, 0, 0); ctx.restore(); }
  if (mode === 'classic' && state === 'run') { ctx.fillStyle = theme === 1 ? 'rgba(255,255,255,.12)' : 'rgba(53,45,92,.1)'; ctx.fillRect(0, 0, W, 4); ctx.fillStyle = th.ink; ctx.fillRect(0, 0, W * s.hit / 50, 4); }
  if (mode === 'classic') text(ctx, s.t.toFixed(2) + ' s', W / 2, 66, 13, theme === 1 ? '#c8c0e8' : '#655e85', 'center', 800);
  if (mode === 'rush') { const left = Math.max(0, 30 - s.t); text(ctx, left.toFixed(1) + ' s', W / 2, 66, 13, left < 5 ? '#e8536f' : theme === 1 ? '#c8c0e8' : '#655e85', 'center', 800); }
  if (state === 'ready') {
    text(ctx, Hub.isTouch ? T('Chạm phím tối đầu tiên', 'Tap the first dark tile') : T('Phím D F J K hoặc chuột', 'Keys D F J K or mouse'), W / 2, H - 20, 13, theme === 1 ? '#c8c0e8' : '#655e85');
    CAR.draw(ctx, W / 2, 80, 290, theme === 1);
    const own = THEMES.filter((t) => CAR.has(t.lv)).length; if (own > 1) { ctx.fillStyle = theme === 1 ? 'rgba(255,255,255,.12)' : 'rgba(53,45,92,.08)'; ctx.beginPath(); ctx.roundRect(W / 2 - 80, 214, 160, 28, 14); ctx.fill(); text(ctx, T('Đổi giao diện (phím T)', 'Change theme (T key)'), W / 2, 233, 11, theme === 1 ? '#fff' : '#655e85', 'center', 800); }
  }
}
function nextTheme() { const own = THEMES.map((t, i) => i).filter((i) => CAR.has(THEMES[i].lv)); theme = own[(own.indexOf(theme) + 1) % own.length]; Hub.set('theme', theme); Hub.sound.play('click'); }
pointer(C.cv, W, H, { down(x, y) { if (state === 'ready' && y > 210 && y < 246 && Math.abs(x - W / 2) < 80 && THEMES.filter((t) => CAR.has(t.lv)).length > 1) return nextTheme(); if (x < -24 || x > W + 24) return; press(Math.max(0, Math.min(3, Math.floor(x / LW))), y); } });
keys((c) => { const i = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'].indexOf(c); if (i >= 0) press(i, null); if (c === 'KeyT' && state === 'ready') nextTheme(); });
seg([['classic', '50 phím', '50 tiles'], ['endless', 'Vô tận', 'Endless'], ['rush', 'Nước rút 30s', '30s Rush']], mode, (m) => { mode = m; Hub.set('mode', m); reset(); });
Hub.on('restart', reset);
reset(); Hub.loop(update, render, 120).start();
window.__t = { CAR, get s() { return s; }, get state() { return state; }, press };
