// Đua Thuyền Rồng – mỗi người một làn. Chạm đúng nhịp trống để cả đội chèo mạnh; lệch nhịp thì thuyền chững lại. Kéo lên/xuống để né khúc gỗ. Về đích trước thắng hiệp.
import { duel, Hub, T } from './duel.js';
// Điện thoại dựng đứng: sông chảy dọc, hai làn trái/phải (thuyền to rõ thay vì dải ngang tí hon); màn ngang/máy tính: hai làn trên/dưới như cũ
const PORT = innerHeight > innerWidth * 1.15, W = PORT ? 400 : 640, H = PORT ? 640 : 360, LANE = H / 2, LW = W / 2, LEN = 3600, COL = ['#7b68c8', '#e8536f'];
duel({
  W, H, split: PORT ? 'lr' : 'tb', rounds: 3, aiDelay: 0, // trò canh nhịp: máy tự có sai số theo bậc
  hint: (m) => (m === 'duo' ? (PORT ? T('Chạm đúng nhịp trống để chèo · kéo trái/phải né gỗ', 'Tap on the drum beat to row · drag left/right to dodge logs') : T('Chạm đúng nhịp trống để chèo · kéo lên/xuống né gỗ · P1 Space + W S · P2 Enter + ↑ ↓', 'Tap on the drum beat to row · drag up/down to dodge logs · P1 Space + W S · P2 Enter + ↑ ↓')) : T('Chạm đúng nhịp trống · né khúc gỗ · về đích trước máy!', 'Tap on the beat · dodge logs · beat the CPU to the finish!')),
  // [w25] online: hai máy có thể khác chiều màn (dọc ↔ ngang) – trạng thái không phụ thuộc bố cục, chỉ đổi trục kéo né gỗ
  net: { flip: false, toNet: (c) => (PORT ? { ...c, y: c.x, x: 0 } : c), fromNet: (c) => (PORT ? { ...c, x: c.y, y: 0 } : c) },
  init: () => ({ b: [], obs: [] }),
  round(g) { g.b = [0, 1].map(() => ({ x: 0, v: 0, y: 0, combo: 0, best: 0, slow: 0, fx: '', ft: 0, last: -9, row: 0 })); g.beat = 0; g.bpm = 92; g.t = 0; g.obs = []; let x = 500; while (x < LEN - 200) { g.obs.push({ x, y: Math.random() < 0.5 ? -1 : 1 }); x += 260 + Math.random() * 260; } },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.t += dt; g.bpm = Math.min(150, 92 + g.t * 1.6); const per = 60 / g.bpm; g.beat += dt / per; const ph = g.beat % 1, near = Math.min(ph, 1 - ph) * per; // giây tới nhịp gần nhất
    if (Math.floor(g.beat) !== Math.floor(g.beat - dt / per)) api.sound.tone(90, 0.09, 'sine', 0.12);
    g.b.forEach((b, i) => { const c = ctl[i]; b.slow -= dt; b.ft -= dt; b.row = Math.max(0, b.row - dt * 4);
      b.y = Math.max(-1, Math.min(1, b.y + (PORT ? c.x : c.y) * 3 * dt));
      if (c.a) { const id = Math.round(g.beat); if (id === b.last) { b.v *= 0.85; b.combo = 0; b.fx = T('Chèo 2 lần!', 'Double stroke!'); b.ft = 0.5; }
        else if (near < 0.05) { b.v += 95 + Math.min(60, b.combo * 6); b.combo++; b.fx = T('Hoàn hảo', 'Perfect'); b.ft = 0.5; b.row = 1; api.sound.tone(700, 0.04, 'square', 0.05); }
        else if (near < 0.12) { b.v += 60; b.combo = Math.max(0, b.combo - 1); b.fx = T('Tốt', 'Good'); b.ft = 0.5; b.row = 1; }
        else { b.v *= 0.7; b.combo = 0; b.fx = T('Lệch nhịp', 'Off beat'); b.ft = 0.5; api.sound.tone(170, 0.08, 'sawtooth', 0.04); }
        b.last = id; b.best = Math.max(b.best, b.combo); if (api.cpu() && i === 0 && b.combo >= 20) Hub.unlock('drum'); }
      b.v *= Math.exp(-(b.slow > 0 ? 2.5 : 0.55) * dt); b.v = Math.min(520, b.v); const ox = b.x; b.x += b.v * dt;
      for (const o of g.obs) if (ox < o.x - 30 && b.x >= o.x - 30 && Math.abs(b.y - o.y * 0.6) < 0.55) { b.v *= 0.25; b.slow = 0.6; b.combo = 0; b.fx = T('Đâm gỗ!', 'Log!'); b.ft = 0.7; api.sound.tone(120, 0.15, 'square', 0.06); Hub.vibrate && Hub.vibrate(30); b.hit = true; } });
    const done = g.b.map((b) => b.x >= LEN); if (done[0] || done[1]) { if (done[0] && done[1]) return api.tie(T('Về cùng lúc!', 'Photo finish!')); const w = done[0] ? 0 : 1; if (api.cpu() && w === 0 && !g.b[0].hit) Hub.unlock('clean'); return api.point(w, T('Về đích!', 'Finish!')); }
  },
  ai(g) { const me = g.b[1]; if (!me) return null; const lv = g.lv || 1, per = 60 / g.bpm, ph = g.beat % 1, near = Math.min(ph, 1 - ph) * per, id = Math.round(g.beat);
    let y = 0; const nx = g.obs.find((o) => o.x > me.x - 20 && o.x < me.x + 140 + lv * 10); if (nx && lv >= 2) { const want = -nx.y * 0.8; y = Math.max(-1, Math.min(1, (want - me.y) * 3)); } else y = -me.y * 2;
    const tol = 0.02 + (10 - lv) * 0.013; const a = id !== me.last && near < tol && Math.random() < 0.35 + lv * 0.06; return PORT ? { x: y, y: 0, a } : { x: 0, y: y, a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    if (PORT) return drawV(ctx, g, t);
    for (let i = 0; i < 2; i++) { const b = g.b[i]; const top = i ? 0 : LANE, cam = b ? b.x - 140 : 0; ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, LANE); ctx.clip();
      const wg = ctx.createLinearGradient(0, top, 0, top + LANE); wg.addColorStop(0, '#5fb0dc'); wg.addColorStop(0.5, '#86cbe9'); wg.addColorStop(1, '#5fb0dc'); ctx.fillStyle = wg; ctx.fillRect(0, top, W, LANE); ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 12; k++) { const x = ((k * 97 - cam * 0.9) % W + W) % W, y = top + 20 + (k * 53) % (LANE - 40); ctx.fillRect(x, y, 24, 2); }
      for (const yy of [top, top + LANE - 12]) { ctx.fillStyle = '#6fbf6c'; ctx.fillRect(0, yy, W, 12); ctx.fillStyle = '#4f9f55'; for (let k = 0; k < 14; k++) { const x = ((k * 61 - cam * 1.0) % (W + 40) + W + 40) % (W + 40) - 20; ctx.beginPath(); ctx.arc(x, yy + 6, 8, 0, 7); ctx.fill(); } ctx.fillStyle = '#e8536f'; for (let k = 0; k < 6; k++) { const x = ((k * 131 - cam) % (W + 40) + W + 40) % (W + 40) - 20; ctx.beginPath(); ctx.arc(x, yy + 4, 2.5, 0, 7); ctx.fill(); } } // bờ sông có bụi cây, hoa
      const fx = LEN - cam; if (fx < W + 20) { for (let y = top + 10; y < top + LANE - 10; y += 10) { ctx.fillStyle = (Math.floor((y - top) / 10)) % 2 ? '#fff' : '#352d5c'; ctx.fillRect(fx, y, 8, 10); } }
      for (let m = 500; m < LEN; m += 500) { const x = m - cam; if (x > -20 && x < W + 20) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(m / 100 * 10 + 'm', x, top + 24); } }
      if (g.obs) g.obs.forEach((o) => { const x = o.x - cam, y = top + LANE / 2 + o.y * 0.6 * (LANE / 2 - 30); if (x < -60 || x > W + 60) return; ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 36, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a5a3a'; ctx.beginPath(); ctx.roundRect(x - 30, y - 9, 60, 18, 9); ctx.fill(); ctx.strokeStyle = '#6b4428'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 24, y - 3); ctx.lineTo(x + 18, y - 3); ctx.moveTo(x - 20, y + 3); ctx.lineTo(x + 10, y + 3); ctx.stroke(); ctx.fillStyle = '#d8aa78'; ctx.beginPath(); ctx.ellipse(x + 28, y, 5, 8, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#a8784a'; ctx.beginPath(); ctx.ellipse(x + 28, y, 2.5, 4, 0, 0, 7); ctx.stroke(); });
      if (b) { const x = b.x - cam, y = top + LANE / 2 + b.y * (LANE / 2 - 30); ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-62, -4); ctx.quadraticCurveTo(-90 - b.v * 0.1, 0, -120 - b.v * 0.2, -10); ctx.moveTo(-62, 6); ctx.quadraticCurveTo(-90 - b.v * 0.1, 4, -120 - b.v * 0.2, 16); ctx.stroke(); ctx.fillStyle = 'rgba(20,60,90,.25)'; ctx.beginPath(); ctx.ellipse(4, 12, 70, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.moveTo(-60, -8); ctx.lineTo(50, -8); ctx.quadraticCurveTo(70, -8, 74, -22); ctx.lineTo(78, -10); ctx.quadraticCurveTo(72, 10, 50, 10); ctx.lineTo(-60, 10); ctx.quadraticCurveTo(-74, 0, -60, -8); ctx.fill();
        ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(74, -20, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(76, -21, 1.6, 0, 7); ctx.fill();
        for (let k = 0; k < 5; k++) { const rx = -40 + k * 20, sw = Math.sin(b.row * Math.PI) * 10; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rx, -12, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#9a6a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx, -8); ctx.lineTo(rx - 8 + sw, 18); ctx.stroke(); }
        ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(-58, -6, 7, 0, 7); ctx.fill(); ctx.restore();
        if (b.ft > 0) { ctx.globalAlpha = Math.min(1, b.ft * 2); ctx.font = '900 15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#352d5c'; ctx.fillText(b.fx + (b.combo > 2 ? ' ×' + b.combo : ''), x, y - 30); ctx.globalAlpha = 1; }
        ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.fillRect(160, top + LANE - 18, W - 320, 5); ctx.fillStyle = COL[i]; ctx.fillRect(160, top + LANE - 18, (W - 320) * Math.min(1, b.x / LEN), 5); const o = g.b[1 - i]; if (o) { ctx.fillStyle = COL[1 - i]; ctx.fillRect(160 + (W - 320) * Math.min(1, o.x / LEN) - 2, top + LANE - 21, 4, 11); } }
      ctx.restore(); }
    ctx.fillStyle = '#352d5c'; ctx.fillRect(0, LANE - 2, W, 4);
    // trống giữa màn hình
    const ph = (g.beat || 0) % 1, pulse = Math.max(0, 1 - ph * 4); ctx.fillStyle = '#c94a4a'; ctx.beginPath(); ctx.arc(W - 40, LANE, 20 + pulse * 6, 0, 7); ctx.fill(); ctx.fillStyle = '#f2e2c4'; ctx.beginPath(); ctx.arc(W - 40, LANE, 14 + pulse * 5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(201,74,74,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W - 40, LANE, 14 + (1 - ph) * 26, 0, 7); ctx.stroke();
  }
});
// Bản dọc: mỗi làn là một khúc sông chảy từ trên xuống, thuyền hướng lên trên; tiến độ = quãng đường đi lên
function drawV(ctx, g, t) {
  const BY = H - 140, ph = (g.beat || 0) % 1, pulse = Math.max(0, 1 - ph * 4);
  for (let i = 0; i < 2; i++) { const b = g.b[i], ox = i * LW, cx = LW / 2, cam = b ? b.x : 0, Y = (wx) => BY - (wx - cam), lx = (v) => cx + v * (LW / 2 - 30);
    ctx.save(); ctx.beginPath(); ctx.rect(ox, 0, LW, H); ctx.clip(); ctx.translate(ox, 0);
    const wg = ctx.createLinearGradient(0, 0, LW, 0); wg.addColorStop(0, '#4fa3d4'); wg.addColorStop(0.5, '#8fd0ee'); wg.addColorStop(1, '#4fa3d4'); ctx.fillStyle = wg; ctx.fillRect(0, 0, LW, H);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 14; k++) { const y = ((k * 97 + cam * 0.9) % H + H) % H, x = 22 + (k * 53) % (LW - 44); ctx.fillRect(x, y, 2, 20); }
    for (const xx of [0, LW - 14]) { ctx.fillStyle = '#6fbf6c'; ctx.fillRect(xx, 0, 14, H); ctx.fillStyle = '#4f9f55'; for (let k = 0; k < 16; k++) { const y = ((k * 61 + cam) % (H + 40) + H + 40) % (H + 40) - 20; ctx.beginPath(); ctx.arc(xx + 7, y, 9, 0, 7); ctx.fill(); } ctx.fillStyle = '#f29c3c'; for (let k = 0; k < 6; k++) { const y = ((k * 131 + cam) % (H + 40) + H + 40) % (H + 40) - 20; ctx.beginPath(); ctx.arc(xx + 5, y, 2.5, 0, 7); ctx.fill(); } }
    const fy = Y(LEN); if (fy > -20) for (let x = 14; x < LW - 14; x += 10) { ctx.fillStyle = Math.floor(x / 10) % 2 ? '#fff' : '#352d5c'; ctx.fillRect(x, fy - 8, 10, 8); }
    ctx.textAlign = 'center'; ctx.font = '700 11px system-ui';
    for (let m = 500; m < LEN; m += 500) { const y = Y(m); if (y > -20 && y < H + 20) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(16, y, LW - 32, 1.5); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(m / 100 * 10 + 'm', 30, y - 4); } }
    if (g.obs) for (const o of g.obs) { const y = Y(o.x), x = lx(o.y * 0.6); if (y < -40 || y > H + 40) continue; ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 36, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a5a3a'; ctx.beginPath(); ctx.roundRect(x - 30, y - 9, 60, 18, 9); ctx.fill(); ctx.strokeStyle = '#6b4428'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 24, y - 3); ctx.lineTo(x + 18, y - 3); ctx.moveTo(x - 20, y + 3); ctx.lineTo(x + 10, y + 3); ctx.stroke(); ctx.fillStyle = '#d8aa78'; ctx.beginPath(); ctx.ellipse(x + 28, y, 5, 8, 0, 0, 7); ctx.fill(); }
    if (b) { const x = lx(b.y); ctx.save(); ctx.translate(x, BY); ctx.rotate(-Math.PI / 2); // vẽ thuyền như bản ngang rồi xoay mũi lên trên
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-62, -4); ctx.quadraticCurveTo(-90 - b.v * 0.1, -2, -120 - b.v * 0.2, -14); ctx.moveTo(-62, 6); ctx.quadraticCurveTo(-90 - b.v * 0.1, 8, -120 - b.v * 0.2, 20); ctx.stroke();
      ctx.fillStyle = 'rgba(20,60,90,.25)'; ctx.beginPath(); ctx.ellipse(4, 4, 72, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.moveTo(-60, -10); ctx.lineTo(50, -10); ctx.quadraticCurveTo(74, -10, 80, 0); ctx.quadraticCurveTo(74, 10, 50, 10); ctx.lineTo(-60, 10); ctx.quadraticCurveTo(-74, 0, -60, -10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-56, -10, 104, 4);
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(80, 0, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(83, -3, 1.6, 0, 7); ctx.arc(83, 3, 1.6, 0, 7); ctx.fill();
      for (let k = 0; k < 5; k++) { const rx = -40 + k * 20, sw = Math.sin(b.row * Math.PI) * 10; ctx.strokeStyle = '#9a6a4a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(rx, -5); ctx.lineTo(rx - 8 + sw, -24); ctx.moveTo(rx, 5); ctx.lineTo(rx - 8 + sw, 24); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rx, 0, 6, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(-58, 0, 7, 0, 7); ctx.fill(); ctx.restore();
      if (b.ft > 0) { ctx.globalAlpha = Math.min(1, b.ft * 2); ctx.font = '900 15px system-ui'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; const s = b.fx + (b.combo > 2 ? ' ×' + b.combo : ''); ctx.strokeText(s, cx, BY + 104); ctx.fillStyle = '#352d5c'; ctx.fillText(s, cx, BY + 104); ctx.globalAlpha = 1; }
      // thanh tiến độ dọc cạnh bờ: chấm của mình + vạch của đối thủ
      ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.fillRect(LW - 9, 60, 4, H - 120); ctx.fillStyle = COL[i]; const py = (q) => H - 60 - (H - 120) * Math.min(1, q / LEN); ctx.beginPath(); ctx.arc(LW - 7, py(b.x), 5, 0, 7); ctx.fill(); const o = g.b[1 - i]; if (o) { ctx.fillStyle = COL[1 - i]; ctx.fillRect(LW - 12, py(o.x) - 1.5, 10, 3); } }
    ctx.restore(); }
  ctx.fillStyle = '#352d5c'; ctx.fillRect(LW - 2, 0, 4, H);
  // trống giữa, dưới đáy: nhịp đập + vòng co lại báo nhịp kế tiếp
  const dx = LW, dy = H - 34; ctx.fillStyle = '#c94a4a'; ctx.beginPath(); ctx.arc(dx, dy, 22 + pulse * 6, 0, 7); ctx.fill(); ctx.fillStyle = '#f2e2c4'; ctx.beginPath(); ctx.arc(dx, dy, 15 + pulse * 5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(201,74,74,.7)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(dx, dy, 15 + (1 - ph) * 28, 0, 7); ctx.stroke();
}
