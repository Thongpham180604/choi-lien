// Toán Nhanh – hai người cùng giải một phép tính, ai chạm đáp án đúng trước ghi điểm. Chọn sai là bị khóa câu đó! Ai được 7 điểm trước thắng.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600, BW = 150, BH = 58;
const BTN = [[W / 2 - BW - 6, H - 2 * BH - 34], [W / 2 + 6, H - 2 * BH - 34], [W / 2 - BW - 6, H - BH - 24], [W / 2 + 6, H - BH - 24]];
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function question(lv) { const k = Math.random(); let q, a;
  if (lv < 2) { const x = ri(2, 20), y = ri(2, 20); if (k < 0.5) { q = x + ' + ' + y; a = x + y; } else { const m = Math.max(x, y), n = Math.min(x, y); q = m + ' − ' + n; a = m - n; } }
  else if (lv < 4) { if (k < 0.5) { const x = ri(2, 9), y = ri(2, 9); q = x + ' × ' + y; a = x * y; } else { const x = ri(11, 60), y = ri(11, 40); q = x + ' + ' + y; a = x + y; } }
  else { if (k < 0.35) { const y = ri(2, 9), a0 = ri(2, 12); q = (y * a0) + ' : ' + y; a = a0; } else if (k < 0.7) { const x = ri(3, 12), y = ri(3, 12); q = x + ' × ' + y; a = x * y; } else { const x = ri(2, 9), y = ri(2, 9), z = ri(2, 20); q = x + ' × ' + y + ' + ' + z; a = x * y + z; } }
  const opts = new Set([a]); while (opts.size < 4) { const d = ri(-10, 10) || 1; const v = Math.random() < 0.5 ? a + d : a + (Math.random() < 0.5 ? 10 : -10) * (d > 0 ? 1 : -1); if (v >= 0) opts.add(v); }
  return { q, a, opts: [...opts].sort(() => Math.random() - 0.5) }; }
function btnAt(p, i) { for (let k = 0; k < 4; k++) { const [x, y] = BTN[k], px = i === 0 ? p.x : W - p.x, py = i === 0 ? p.y : H - p.y; if (px >= x && px <= x + BW && py >= y && py <= y + BH) return k; } return -1; }
duel({
  W, H, split: 'tb', rounds: 7,
  hint: (mode) => (mode === 'duo' ? T('Chạm đáp án ở phía mình · P1: phím 1–4 · P2: 7 8 9 0', 'Tap the answer on your side · P1: keys 1–4 · P2: 7 8 9 0') : T('Chạm đáp án đúng nhanh hơn máy · phím 1–4', 'Tap the right answer before the CPU · keys 1–4')),
  init() { return { q: null, lock: [false, false], lv: 0, t: 0, pickd: [-1, -1], fast: 99 }; },
  round(g) { g.lv = g.lv + 1; g.q = question(Math.floor(g.lv / 2)); g.lock = [false, false]; g.pickd = [-1, -1]; g.t = 0; g.cpuAt = null; },
  key(c, g, api) { const m0 = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }, m1 = { Digit7: 0, Digit8: 1, Digit9: 2, Digit0: 3 }; if (c in m0) answer(g, api, 0, m0[c]); else if (c in m1 && !api.cpu()) answer(g, api, 1, m1[c]); },
  update(dt, g, ctl, api) { g.t += dt;
    // máy giải nhanh và chính xác hơn theo bậc thang 1..10 (trước đây bậc nào máy cũng như nhau)
    if (g.cpuAt == null) { const L = api.lv || 1, diff = Math.min(2.5, g.lv * 0.12); g.cpuAt = Math.max(0.9, 2.6 - L * 0.15 + Math.random() * (2 - L * 0.1) - diff * 0.3); g.cpuOk = Math.random() < 0.7 + L * 0.025; }
    for (const i of [0, 1]) { const c = ctl[i]; if (c.tap) { const k = btnAt(c.tap, i); if (k >= 0) answer(g, api, i, k); } }
    if (api.cpu() && !g.lock[1] && g.t > g.cpuAt) { const right = g.q.opts.indexOf(g.q.a); answer(g, api, 1, g.cpuOk ? right : (right + 1 + Math.floor(Math.random() * 3)) % 4); }
    if (g.t > 12) api.tie(T('Hết giờ!', 'Time\'s up!')); },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    ctx.fillStyle = '#e3f4e7'; ctx.fillRect(0, 0, W, H / 2); ctx.fillStyle = '#ece6ff'; ctx.fillRect(0, H / 2, W, H / 2); ctx.fillStyle = '#d8cdef'; ctx.fillRect(0, H / 2 - 2, W, 4);
    for (const i of [0, 1]) { ctx.save(); if (i === 1) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      if (g.q && api.state !== 'ready') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(30, H / 2 + 22, W - 60, 74, 18); ctx.fill(); text(ctx, api.state === 'count' ? '…' : g.q.q + ' = ?', W / 2, H / 2 + 72, 32, '#352d5c', 'center', 900);
        const cpuSide = i === 1 && api.cpu();
        BTN.forEach(([x, y], k) => { const right = g.q.opts[k] === g.q.a, picked = g.pickd[i] === k, reveal = api.state === 'point';
          ctx.globalAlpha = g.lock[i] && !picked ? 0.45 : 1; ctx.fillStyle = reveal && right ? '#3fb47a' : picked ? (right ? '#3fb47a' : '#e8536f') : cpuSide ? '#f3eefb' : '#fff'; ctx.beginPath(); ctx.roundRect(x, y, BW, BH, 16); ctx.fill(); ctx.strokeStyle = i ? '#9ed8a8' : '#a99be0'; ctx.lineWidth = 3; ctx.stroke();
          if (api.state !== 'count') text(ctx, String(g.q.opts[k]), x + BW / 2, y + BH / 2 + 10, 26, picked || (reveal && right) ? '#fff' : '#352d5c', 'center', 900); ctx.globalAlpha = 1; });
        if (g.lock[i] && api.state === 'play') text(ctx, T('Sai rồi – chờ câu sau', 'Wrong – wait for the next one'), W / 2, H / 2 + 120, 13, '#e8536f', 'center', 900); }
      ctx.restore(); }
  }
});
function answer(g, api, i, k) { if (api.state !== 'play' || g.lock[i] || !g.q) return; g.lock[i] = true; g.pickd[i] = k;
  if (g.q.opts[k] === g.q.a) { if (i === 0 && api.cpu() && g.t < 1.5) Hub.unlock('fast'); api.P.burst(W / 2, i === 0 ? H - 120 : 120, '#3fb47a', 20, 140, 0); api.point(i, T('Đúng: ', 'Right: ') + g.q.q + ' = ' + g.q.a); }
  else { Hub.sound.tone(180, 0.12, 'sawtooth', 0.08); Hub.vibrate(40); if (g.lock[0] && g.lock[1]) api.tie(T('Cả hai đều sai! Đáp án: ', 'Both wrong! Answer: ') + g.q.a); } }
