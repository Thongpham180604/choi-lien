// Toán Nhanh – hai người cùng giải một phép tính, ai chạm đáp án đúng trước ghi điểm. Chọn sai là bị khóa câu đó! Ai được 7 điểm trước thắng.
import { duel, Hub, T, text } from './duel.js';
import { FONT } from './kit.js';
let W = 360, H = 600, BW = 150, BH = 58, WIDE = false;
// [w20] bố cục co giãn: dọc = hai nửa trên/dưới (nửa trên xoay ngược cho người ngồi đối diện) chừa dải giữa cho băng-rôn và tỉ số;
// ngang = một phép tính chung ở trên, mỗi người một cụm 4 đáp án trái/phải, băng-rôn nằm giữa không che nút.
const BTN = [[0, 0], [0, 0], [0, 0], [0, 0]], Q = [0, 0, 0, 0];
const MID = 60; // nửa dải giữa (dọc)
function layout(w, h) { W = w; H = h; WIDE = W > H * 1.05;
  if (WIDE) { const pw = W / 2 - 30; BW = Math.min(190, (pw - 14) / 2); BH = Math.min(78, (H - 250) / 2 - 8); const y0 = H - 2 * BH - 34; for (let k = 0; k < 4; k++) { BTN[k][0] = W / 4 - BW - 7 + (k % 2) * (BW + 14); BTN[k][1] = y0 + (k >> 1) * (BH + 12); } Q[0] = W / 2 - Math.min(300, W * 0.36); Q[1] = 18; Q[2] = Math.min(600, W * 0.72); Q[3] = 86; return; }
  BW = Math.min(170, (W - 42) / 2); BH = Math.min(70, Math.max(52, (H / 2 - MID - 86 - 40) / 2 - 6)); const bot = H - 22, y0 = bot - 2 * BH - 12;
  for (let k = 0; k < 4; k++) { BTN[k][0] = W / 2 - BW - 7 + (k % 2) * (BW + 14); BTN[k][1] = y0 + (k >> 1) * (BH + 12); }
  Q[0] = 26; Q[1] = H / 2 + MID; Q[2] = W - 52; Q[3] = Math.min(80, y0 - (H / 2 + MID) - 14); }
layout(W, H);
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function question(lv) { const k = Math.random(); let q, a;
  if (lv < 2) { const x = ri(2, 20), y = ri(2, 20); if (k < 0.5) { q = x + ' + ' + y; a = x + y; } else { const m = Math.max(x, y), n = Math.min(x, y); q = m + ' − ' + n; a = m - n; } }
  else if (lv < 4) { if (k < 0.5) { const x = ri(2, 9), y = ri(2, 9); q = x + ' × ' + y; a = x * y; } else { const x = ri(11, 60), y = ri(11, 40); q = x + ' + ' + y; a = x + y; } }
  else { if (k < 0.35) { const y = ri(2, 9), a0 = ri(2, 12); q = (y * a0) + ' : ' + y; a = a0; } else if (k < 0.7) { const x = ri(3, 12), y = ri(3, 12); q = x + ' × ' + y; a = x * y; } else { const x = ri(2, 9), y = ri(2, 9), z = ri(2, 20); q = x + ' × ' + y + ' + ' + z; a = x * y + z; } }
  const opts = new Set([a]); while (opts.size < 4) { const d = ri(-10, 10) || 1; const v = Math.random() < 0.5 ? a + d : a + (Math.random() < 0.5 ? 10 : -10) * (d > 0 ? 1 : -1); if (v >= 0) opts.add(v); }
  return { q, a, opts: [...opts].sort(() => Math.random() - 0.5) }; }
function btnAt(p, i) { for (let k = 0; k < 4; k++) { const [x, y] = BTN[k], px = WIDE ? p.x - (i ? W / 2 : 0) : i === 0 ? p.x : W - p.x, py = WIDE ? p.y : i === 0 ? p.y : H - p.y; if (px >= x - 4 && px <= x + BW + 4 && py >= y - 4 && py <= y + BH + 4) return k; } return -1; }
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  W, H, get split() { return WIDE ? 'lr' : 'tb'; }, rounds: 7, fluid: { minH: 440, maxW: 900, maxH: 820 }, layout,
  bannerY: () => (WIDE ? Q[1] + Q[3] + (BTN[0][1] - Q[1] - Q[3]) / 2 : H / 2),
  drawScore(ctx, wins, name) { if (WIDE) { const y = Q[1] + Q[3] / 2; for (const i of [0, 1]) { const x = i ? W - Q[0] / 2 : Q[0] / 2, c = i ? '#c0405a' : '#6c58bf'; text(ctx, name(i), x, y - 8, 14, c, 'center', 800); text(ctx, String(wins[i]), x, y + 24, 30, c, 'center', 900); } return; }
    ctx.save(); ctx.translate(W / 2, H / 2); for (const i of [0, 1]) { if (i) ctx.rotate(Math.PI); const s = name(i) + '  ' + wins[i]; ctx.font = '900 15px ' + FONT; const w = ctx.measureText(s).width + 26; ctx.fillStyle = i ? 'rgba(232,83,111,.14)' : 'rgba(108,88,191,.14)'; ctx.beginPath(); ctx.roundRect(-w / 2, MID - 46, w, 30, 15); ctx.fill(); text(ctx, s, 0, MID - 26, 15, i ? '#c0405a' : '#6c58bf', 'center', 900); } ctx.restore(); },
  hint: (mode) => (mode === 'duo' ? T('Chạm đáp án ở phía mình · P1: phím 1–4 · P2: 7 8 9 0', 'Tap the answer on your side · P1: keys 1–4 · P2: 7 8 9 0') : T('Chạm đáp án đúng nhanh hơn máy · phím 1–4', 'Tap the right answer before the CPU · keys 1–4')),
  init() { return { q: null, lock: [false, false], lv: 0, t: 0, pickd: [-1, -1], fast: 99 }; },
  round(g) { g.lv = g.lv + 1; g.q = question(Math.floor(g.lv / 2)); g.lock = [false, false]; g.pickd = [-1, -1]; g.t = 0; g.cpuAt = null; },
  net: { keys: { Digit1: 'Digit7', Digit2: 'Digit8', Digit3: 'Digit9', Digit4: 'Digit0', Numpad1: 'Digit7', Numpad2: 'Digit8', Numpad3: 'Digit9', Numpad4: 'Digit0' } }, // [w25] online
  key(c, g, api) { const m0 = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }, m1 = { Digit7: 0, Digit8: 1, Digit9: 2, Digit0: 3 }; if (c in m0) answer(g, api, 0, m0[c]); else if (c in m1 && !api.cpu()) answer(g, api, 1, m1[c]); },
  update(dt, g, ctl, api) { g.t += dt;
    // máy giải nhanh và chính xác hơn theo bậc thang 1..10 (trước đây bậc nào máy cũng như nhau)
    if (g.cpuAt == null) { const L = api.lv || 1, diff = Math.min(2.5, g.lv * 0.12); g.cpuAt = Math.max(0.65, 2.8 - L * 0.2 + Math.random() * (2 - L * 0.12) - diff * 0.3); g.cpuOk = Math.random() < 0.62 + L * 0.035; }
    for (const i of [0, 1]) { const c = ctl[i]; if (c.tap) { const k = btnAt(c.tap, i); if (k >= 0) answer(g, api, i, k); } }
    if (api.cpu() && !g.lock[1] && g.t > g.cpuAt) { const right = g.q.opts.indexOf(g.q.a); answer(g, api, 1, g.cpuOk ? right : (right + 1 + Math.floor(Math.random() * 3)) % 4); }
    if (g.t > 12) api.tie(T('Hết giờ!', 'Time\'s up!')); },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    if (WIDE) { ctx.fillStyle = '#ece6ff'; ctx.fillRect(0, 0, W / 2, H); ctx.fillStyle = '#e3f4e7'; ctx.fillRect(W / 2, 0, W / 2, H); ctx.fillStyle = '#d8cdef'; ctx.fillRect(W / 2 - 2, Q[1] + Q[3] + 8, 4, H); }
    else { ctx.fillStyle = '#e3f4e7'; ctx.fillRect(0, 0, W, H / 2); ctx.fillStyle = '#ece6ff'; ctx.fillRect(0, H / 2, W, H / 2); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, H / 2 - MID + 8, W, 2 * MID - 16); ctx.fillStyle = '#d8cdef'; ctx.fillRect(0, H / 2 - 1, W, 2); }
    if (!g.q || api.state === 'ready') return;
    const qs = api.state === 'count' ? '…' : g.q.q + ' = ?';
    const card = () => { const [x, y, w, h] = Q; ctx.fillStyle = 'rgba(53,45,92,.10)'; ctx.beginPath(); ctx.roundRect(x, y + 4, w, h, 20); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.font = '900 34px ' + FONT; const fs = Math.min(36, h * 0.48, 36 * (w - 30) / Math.max(1, ctx.measureText(qs).width)); text(ctx, qs, x + w / 2, y + h / 2 + fs * 0.36, fs, '#352d5c', 'center', 900); };
    if (WIDE) card();
    for (const i of [0, 1]) { ctx.save(); if (WIDE) { if (i) ctx.translate(W / 2, 0); } else if (i === 1) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      if (!WIDE) card();
      const cpuSide = i === 1 && api.cpu();
      BTN.forEach(([x, y], k) => { const right = g.q.opts[k] === g.q.a, picked = g.pickd[i] === k, reveal = api.state === 'point';
        ctx.globalAlpha = g.lock[i] && !picked ? 0.45 : 1; const fill = reveal && right ? '#3fb47a' : picked ? (right ? '#3fb47a' : '#e8536f') : cpuSide ? '#f3eefb' : '#fff';
        ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.roundRect(x, y + 4, BW, BH, 16); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, BW, BH, 16); ctx.fill(); ctx.strokeStyle = (WIDE ? i : !i) ? '#a99be0' : '#9ed8a8'; ctx.lineWidth = 3; ctx.stroke();
        if (api.state !== 'count') text(ctx, String(g.q.opts[k]), x + BW / 2, y + BH / 2 + 10, Math.min(30, BH * 0.45), picked || (reveal && right) ? '#fff' : '#352d5c', 'center', 900); ctx.globalAlpha = 1; });
      if (g.lock[i] && api.state === 'play') text(ctx, T('Sai rồi – chờ câu sau', 'Wrong – wait for the next one'), WIDE ? W / 4 : W / 2, BTN[0][1] - 10, 13, '#e8536f', 'center', 900);
      ctx.restore(); }
  }
});
function answer(g, api, i, k) { if (api.state !== 'play' || g.lock[i] || !g.q) return; g.lock[i] = true; g.pickd[i] = k;
  if (g.q.opts[k] === g.q.a) { if (i === 0 && api.cpu() && g.t < 1.5) Hub.unlock('fast'); api.P.burst(WIDE ? (i ? W * 0.75 : W / 4) : W / 2, WIDE ? H - 120 : i === 0 ? H - 120 : 120, '#3fb47a', 20, 140, 0); api.point(i, T('Đúng: ', 'Right: ') + g.q.q + ' = ' + g.q.a); }
  else { Hub.sound.tone(180, 0.12, 'sawtooth', 0.08); Hub.vibrate(40); if (g.lock[0] && g.lock[1]) api.tie(T('Cả hai đều sai! Đáp án: ', 'Both wrong! Answer: ') + g.q.a); } }
