// Ai Nhanh Hơn – chờ tín hiệu xanh rồi chạm thật nhanh. Chạm sớm là phạm quy! Màn sau có tín hiệu giả để đánh lừa.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600, FAKE = [['CHƯA!', 'WAIT!'], ['ĐỎ', 'RED'], ['BẤM?', 'TAP?'], ['KHOAN', 'HOLD']];
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (mode) => (mode === 'duo' ? T('Mỗi người chạm nửa màn của mình · P1 Space · P2 Enter', 'Each player taps their own half · P1 Space · P2 Enter') : T('Chạm hoặc Space khi màn chuyển XANH', 'Tap or press Space when it turns GREEN')),
  init: () => ({ t: 0, go: 0, sig: false, fake: null, fakeT: 0, cpuRT: 0.3, n: 0, rt: null, best: Hub.get('rt', 0) }),
  round(g) { g.t = 0; g.go = 1.6 + Math.random() * 2.6; g.sig = false; g.fake = null; g.n++; g.cpuRT = 0.24 + Math.random() * 0.2; g.rt = null; g.fakeAt = g.n > 1 && Math.random() < 0.6 ? 0.6 + Math.random() * (g.go - 1) : -1; },
  update(dt, g, ctl, api) {
    g.t += dt; if (g.fakeAt > 0 && g.t > g.fakeAt && !g.fake) { g.fake = FAKE[Math.floor(Math.random() * FAKE.length)]; g.fakeT = 0.5; api.sound.tone(300, 0.08, 'square', 0.06); }
    if (g.fake) { g.fakeT -= dt; if (g.fakeT <= 0) { g.fake = null; g.fakeAt = -1; } }
    if (!g.sig && g.t >= g.go) { g.sig = true; api.sound.tone(990, 0.15, 'sine', 0.16); Hub.vibrate && Hub.vibrate(30); }
    for (let i = 0; i < 2; i++) if (ctl[i].a) {
      if (!g.sig) { api.P.burst(W / 2, i ? 150 : H - 150, '#e8536f', 14, 120, 0); return api.point(1 - i, (i ? T('Người trên', 'Top') : api.cpu() ? T('Bạn', 'You') : T('Người dưới', 'Bottom')) + T(' bấm sớm', ' jumped')); }
      const rt = Math.round((g.t - g.go) * 1000); g.rt = rt; if (i === 0) { if (!g.best || rt < g.best) { g.best = rt; Hub.set('rt', rt); } if (rt < 250) Hub.unlock('fast'); }
      return api.point(i, rt + ' ms'); }
  },
  ai(g) { return { x: 0, y: 0, a: g.sig && g.t - g.go > g.cpuRT }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    const st = api.state, live = st === 'play';
    const col = live ? (g.sig ? '#3fb47a' : g.fake ? '#f29c3c' : '#c84a5a') : '#7b68c8';
    ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, H / 2 - 2, W, 4);
    const label = live ? (g.sig ? T('BẤM!', 'TAP!') : g.fake ? T(g.fake[0], g.fake[1]) : T('Chờ…', 'Wait…')) : '';
    if (label) { text(ctx, label, W / 2, H - 140, 54, '#fff', 'center', 900); ctx.save(); ctx.translate(W / 2, 140); ctx.rotate(Math.PI); text(ctx, label, 0, 20, 54, '#fff', 'center', 900); ctx.restore(); }
    if (g.best) text(ctx, T('Kỷ lục phản xạ: ', 'Best reaction: ') + g.best + ' ms', W / 2, H - 20, 13, 'rgba(255,255,255,.85)', 'center', 800);
  }
});
