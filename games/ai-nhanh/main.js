// Ai Nhanh Hơn – chờ tín hiệu xanh rồi chạm thật nhanh. Chạm sớm là phạm quy! Màn sau có tín hiệu giả để đánh lừa.
import { duel, Hub, T, text } from './duel.js';
let W = 360, H = 600; const FAKE = [['CHƯA!', 'WAIT!'], ['ĐỎ', 'RED'], ['BẤM?', 'TAP?'], ['KHOAN', 'HOLD']];
// Màu nền theo trạng thái: [trên, dưới] gradient
const BG = { wait: ['#d9566a', '#a8354b'], fake: ['#f6a849', '#d87422'], go: ['#4cc98a', '#22935d'], idle: ['#8a76d8', '#5d48b4'] };
const grads = {};
function relay() { for (const k in grads) delete grads[k]; } // [w20] sân co giãn
function bg(ctx, k) { let g = grads[k]; if (!g || g.ctx !== ctx) { g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.75); g.addColorStop(0, BG[k][0]); g.addColorStop(1, BG[k][1]); g.ctx = ctx; grads[k] = g; } return g; }
let lv = 1;
const api = duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  fluid: { minH: 560, maxW: 760, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H, split: 'tb', rounds: 5, aiDelay: 0,
  hint: (mode) => (mode === 'duo' ? T('Mỗi người chạm nửa màn của mình · P1 Space · P2 Enter', 'Each player taps their own half · P1 Space · P2 Enter') : T('Chạm hoặc Space khi màn chuyển XANH', 'Tap or press Space when it turns GREEN')),
  init: () => ({ t: 0, go: 0, sig: false, fake: null, fakeT: 0, cpuRT: 0.3, n: 0, rt: null, rts: [], best: Hub.get('rt', 0), pulse: 0, foul: -1, who: -1 }),
  // Máy bậc 1 phản xạ ~0,45 s, bậc 10 ~0,2 s (người giỏi ~0,2 s) – leo bậc là thử thách thật
  round(g) { g.t = 0; g.go = 1.6 + Math.random() * 2.6; g.sig = false; g.fake = null; g.n++; lv = api ? api.lv : 1; g.cpuRT = Math.max(0.17, 0.47 - 0.028 * (lv - 1)) + Math.random() * 0.12; g.rt = null; g.foul = -1; g.who = -1; g.fakeAt = g.n > 1 && Math.random() < 0.6 ? 0.6 + Math.random() * (g.go - 1) : -1; },
  update(dt, g, ctl, a) {
    g.t += dt; g.pulse += dt; if (g.fakeAt > 0 && g.t > g.fakeAt && !g.fake) { g.fake = FAKE[Math.floor(Math.random() * FAKE.length)]; g.fakeT = 0.5; a.sound.tone(300, 0.08, 'square', 0.06); }
    if (g.fake) { g.fakeT -= dt; if (g.fakeT <= 0) { g.fake = null; g.fakeAt = -1; } }
    if (!g.sig && g.t >= g.go) { g.sig = true; g.pulse = 0; a.sound.tone(990, 0.15, 'sine', 0.16); a.P.ring(W / 2, H / 2, '#fff', 160, 0.6); Hub.vibrate && Hub.vibrate(30); }
    for (let i = 0; i < 2; i++) if (ctl[i].a) {
      const y = i ? 150 : H - 150;
      if (!g.sig) { g.foul = i; a.P.burst(W / 2, y, '#ffd0d8', 18, 160, 0); a.sound.tone(150, 0.2, 'sawtooth', 0.08); return a.point(1 - i, (a.net && a.net.on ? a.net.pname(i) : i ? (a.cpu() ? T('Máy', 'CPU') : T('Người trên', 'Top')) : a.cpu() ? T('Bạn', 'You') : T('Người dưới', 'Bottom')) + T(' bấm sớm', ' jumped')); }
      const rt = Math.round((g.t - g.go) * 1000); g.rt = rt; g.who = i; g.rts.push([i, rt]); if (g.rts.length > 5) g.rts.shift();
      a.P.ring(W / 2, y, '#fff', 90); a.P.burst(W / 2, y, '#fff6c8', 16, 200, 0); a.P.text(W / 2, y - 40, rt + ' ms', '#fff', 26);
      if (i === 0) { if (!g.best || rt < g.best) { g.best = rt; Hub.set('rt', rt); } if (rt < 250) Hub.unlock('fast'); }
      return a.point(i, rt + ' ms'); }
  },
  ai(g) { return { x: 0, y: 0, a: g.sig && g.t - g.go > g.cpuRT }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, a) {
    const st = a.state, live = st === 'play';
    const k = live ? (g.sig ? 'go' : g.fake ? 'fake' : 'wait') : 'idle';
    ctx.fillStyle = bg(ctx, k); ctx.fillRect(0, 0, W, H);
    // vân sọc chéo mờ + vòng tròn tín hiệu ở giữa
    ctx.save(); ctx.globalAlpha = 0.06; ctx.strokeStyle = '#fff'; ctx.lineWidth = 18; for (let x = -H; x < W; x += 52) { ctx.beginPath(); ctx.moveTo(x + (t * 14) % 52, 0); ctx.lineTo(x + H + (t * 14) % 52, H); ctx.stroke(); } ctx.restore();
    const R = 70 + (g.sig ? Math.min(1, g.pulse * 6) * 12 : Math.sin(t * 3) * 3);
    ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, H / 2, R + 16, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, 7); ctx.fill();
    ctx.fillStyle = BG[k][1]; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 0.72, 0, 7); ctx.fill();
    if (live && !g.sig) { const p = Math.min(1, g.t / 3); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 0.86, -Math.PI / 2 + t * 3, -Math.PI / 2 + t * 3 + 1.2 + p); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(0, H / 2 - 1.5, W / 2 - R - 20, 3); ctx.fillRect(W / 2 + R + 20, H / 2 - 1.5, W / 2 - R - 20, 3);
    const label = live ? (g.sig ? T('BẤM!', 'TAP!') : g.fake ? T(g.fake[0], g.fake[1]) : T('Chờ…', 'Wait…')) : '';
    const sc = g.sig ? 1 + Math.max(0, 0.25 - g.pulse) * 1.6 : 1;
    const big = (y, rot) => { ctx.save(); ctx.translate(W / 2, y); if (rot) ctx.rotate(Math.PI); ctx.scale(sc, sc); ctx.font = '900 54px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(30,20,60,.28)'; ctx.strokeText(label, 0, 20); ctx.fillStyle = '#fff'; ctx.fillText(label, 0, 20); ctx.restore(); };
    if (label) { big(H - 140, false); big(140, true); }
    if (g.foul >= 0 && st === 'point') { ctx.save(); ctx.translate(W / 2, g.foul ? 150 : H - 150); if (g.foul) ctx.rotate(Math.PI); text(ctx, T('PHẠM QUY!', 'FALSE START!'), 0, 8, 28, '#fff', 'center', 900); ctx.restore(); }
    // lịch sử 5 lần phản xạ gần nhất
    if (g.rts.length) { const y = H - 46; g.rts.forEach(([i, rt], j) => { const x = W / 2 + (j - (g.rts.length - 1) / 2) * 62; ctx.fillStyle = i ? 'rgba(232,83,111,.85)' : 'rgba(108,88,191,.85)'; ctx.beginPath(); ctx.roundRect(x - 28, y - 13, 56, 22, 11); ctx.fill(); text(ctx, rt + '', x, y + 3, 12, '#fff', 'center', 900); }); }
    if (g.best) text(ctx, T('Kỷ lục phản xạ: ', 'Best reaction: ') + g.best + ' ms', W / 2, H - 14, 13, 'rgba(255,255,255,.9)', 'center', 800);
  }
});
