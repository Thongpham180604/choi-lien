// Oẳn Tù Tì – Búa, Bao, Kéo đối đầu. Chọn bí mật trước khi đếm xong; búa đập kéo, kéo cắt bao, bao bọc búa. Ai thắng 5 hiệp trước thắng trận.
import { duel, Hub, T, text } from './duel.js';
import { FONT } from './kit.js';
let W = 360, H = 600; const IC = ['✊', '✋', '✌️'], NM = [['Búa', 'Rock'], ['Bao', 'Paper'], ['Kéo', 'Scissors']];
const BX = [W / 2 - 105, W / 2, W / 2 + 105];
function relay() { const s = Math.min(130, W * 0.3); BX[0] = W / 2 - s; BX[1] = W / 2; BX[2] = W / 2 + s; } // [w20] sân co giãn
const beats = (a, b) => (a === 0 && b === 2) || (a === 2 && b === 1) || (a === 1 && b === 0);
function pickAt(p, i) { const y = i === 0 ? H - 92 : 92; for (let k = 0; k < 3; k++) { const x = i === 0 ? BX[k] : W - BX[k]; if (Math.hypot(p.x - x, p.y - y) < 46) return k; } return -1; }
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  fluid: { minH: 600, maxW: 700, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H, split: 'tb', rounds: 5,
  hint: (mode) => (mode === 'duo' ? T('Mỗi người chạm ô của mình · P1: A S D · P2: J K L', 'Tap your own buttons · P1: A S D · P2: J K L') : T('Chạm Búa/Bao/Kéo hoặc phím A S D (1 2 3)', 'Tap Rock/Paper/Scissors or keys A S D (1 2 3)')),
  init() { return { pick: [-1, -1], t: 0, phase: 'chant', hist: [], streak: 0, res: null }; },
  round(g, mode) { g.pick = [-1, -1]; g.t = 0; g.phase = 'chant'; g.res = null; g.cpuAt = 0.5 + Math.random() * 1.6;
    const h = g.hist, lv = mode === 'cpu' ? Hub.get('lv', 1) : 5; let c = Math.floor(Math.random() * 3);
    // [w21] máy bậc cao đọc thói quen: chuỗi Markov bậc 1 (sau nước X bạn hay ra gì) + tần suất 6 ván gần nhất
    if (h.length >= 3 && Math.random() < 0.12 + 0.065 * lv) { const last = h[h.length - 1], cnt = [0.1, 0.1, 0.1]; for (let i = 1; i < h.length; i++) if (h[i - 1] === last) cnt[h[i]] += 1 + i / h.length; h.slice(-6).forEach((v) => (cnt[v] += 0.5)); const fav = cnt.indexOf(Math.max(...cnt)); c = (fav + 1) % 3; } g.cpuPick = c; },
  // [w25] online: khách bấm phím của P1; lựa chọn của đối thủ được giấu (chỉ thấy “đã chọn”) tới lúc lật tay
  net: { keys: { KeyA: 'KeyJ', KeyS: 'KeyK', KeyD: 'KeyL', Digit1: 'ArrowLeft', Digit2: 'ArrowDown', Digit3: 'ArrowRight' }, mask: (g, me) => (g.phase === 'chant' && g.pick && g.pick[me ^ 1] >= 0 ? { ...g, pick: g.pick.map((p, i) => (i === me ? p : 3)) } : g) },
  key(c, g, api) { const m0 = { KeyA: 0, KeyS: 1, KeyD: 2, Digit1: 0, Digit2: 1, Digit3: 2 }, m1 = { KeyJ: 0, KeyK: 1, KeyL: 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2 };
    if (g.phase !== 'chant') return; if (c in m0 && g.pick[0] < 0) g.pick[0] = m0[c]; else if (c in m1) { if (api.cpu()) { if (g.pick[0] < 0) g.pick[0] = m1[c]; } else if (g.pick[1] < 0) g.pick[1] = m1[c]; } },
  update(dt, g, ctl, api) {
    g.t += dt;
    if (g.phase === 'chant') {
      for (const i of [0, 1]) { const c = ctl[i]; if (c.tap && g.pick[i] < 0) { const k = pickAt(c.tap, i); if (k >= 0) { g.pick[i] = k; Hub.sound.tone(500 + i * 80, 0.04, 'sine', 0.08); } } }
      if (api.cpu() && g.pick[1] < 0 && g.t > g.cpuAt) g.pick[1] = g.cpuPick;
      const beat = Math.floor(g.t / 0.7); if (beat !== g.beat && beat < 4) { g.beat = beat; Hub.sound.tone([392, 440, 494, 660][beat], 0.08, 'triangle', 0.1); }
      if (g.t >= 2.8 || (g.pick[0] >= 0 && g.pick[1] >= 0 && g.t > 2.1)) { g.phase = 'show'; g.t = 0; }
      return;
    }
    if (g.phase === 'show' && g.t > 0.9 && !g.res) {
      const [a, b] = g.pick; if (a >= 0) g.hist.push(a);
      if (a < 0 && b < 0) { g.res = 't'; return api.tie(T('Không ai chọn!', 'Nobody picked!')); }
      if (a < 0 || b < 0) { g.res = 'p'; const w = a < 0 ? 1 : 0; return api.point(w, T('Chậm tay quá!', 'Too slow!')); }
      if (a === b) { g.res = 't'; return api.tie(T('Hòa – cùng ', 'Draw – both ') + T(...NM[a])); }
      const w = beats(a, b) ? 0 : 1; g.res = 'p'; if (api.cpu()) { g.streak = w === 0 ? g.streak + 1 : 0; if (g.streak >= 3) Hub.unlock('streak'); }
      api.P.burst(W / 2, w === 0 ? H / 2 + 80 : H / 2 - 80, w === 0 ? '#7b68c8' : '#e8536f', 24, 160, 0);
      api.point(w, T(...NM[w === 0 ? a : b]) + T(' thắng ', ' beats ') + T(...NM[w === 0 ? b : a]));
    }
  },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    ctx.fillStyle = '#fff4cf'; ctx.fillRect(0, 0, W, H / 2); ctx.fillStyle = '#ece6ff'; ctx.fillRect(0, H / 2, W, H / 2);
    ctx.fillStyle = '#d8cdef'; ctx.fillRect(0, H / 2 - 2, W, 4);
    const show = g.phase === 'show';
    for (const i of [0, 1]) { ctx.save(); if (i === 1) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      const mine = g.pick[i], cpuSide = i === 1 && api.cpu();
      // bàn tay lớn ở giữa nửa sân
      const cy = H / 2 + 120, shake = !show && api.state === 'play' ? Math.sin(t * 9) * 10 : 0;
      ctx.font = '84px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(show && mine >= 0 ? IC[mine] : show ? '❔' : '✊', W / 2, cy + shake - 20); ctx.textBaseline = 'alphabetic';
      if (!show && mine >= 0 && !cpuSide) text(ctx, T('✓ Đã chọn', '✓ Picked'), W / 2, cy + 38, 14, '#3fb47a', 'center', 900);
      if (!cpuSide) for (let k = 0; k < 3; k++) { const x = BX[k], y = H - 92, sel = mine === k; ctx.fillStyle = sel ? (i ? '#e8536f' : '#7b68c8') : '#fff'; ctx.beginPath(); ctx.arc(x, y, 40, 0, 7); ctx.fill(); ctx.strokeStyle = i ? '#f6a6c5' : '#a99be0'; ctx.lineWidth = 3; ctx.stroke();
        ctx.font = '34px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = mine >= 0 && !sel ? 0.35 : 1; ctx.fillText(IC[k], x, y - 4); ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
        text(ctx, T(...NM[k]), x, y + 56, 11, '#655e85', 'center', 800); }
      ctx.restore();
      if (cpuSide && !show) { const done = mine >= 0, lb = done ? T('✓ Máy đã chọn', '✓ CPU picked') : T('Máy đang chọn', 'CPU choosing') + '.'.repeat(1 + Math.floor(t * 3) % 3); ctx.font = '800 14px ' + FONT; const lw = ctx.measureText(lb).width + 28; ctx.fillStyle = done ? 'rgba(63,180,122,.14)' : 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.roundRect(W / 2 - lw / 2, 52, lw, 30, 15); ctx.fill(); text(ctx, lb, W / 2, 72, 14, done ? '#2f9a63' : '#7a7299', 'center', 800); } }
    if (g.phase === 'chant' && api.state === 'play') { const w = ['Oẳn…', 'Tù…', 'Tì!', T('Ra cái gì?', 'Go!')][Math.min(3, Math.floor(g.t / 0.7))]; ctx.save(); ctx.translate(W / 2, H / 2); text(ctx, w, 0, 10, 26, '#352d5c', 'center', 900); if (!api.cpu()) { ctx.rotate(Math.PI); text(ctx, w, 0, 10, 26, '#352d5c', 'center', 900); } ctx.restore(); }
  }
});
