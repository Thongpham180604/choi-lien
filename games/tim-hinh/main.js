// Tìm Hình – hình mẫu hiện ở giữa bàn; ai chạm đúng nút có cùng HÌNH và cùng MÀU trước thì được điểm. Chạm sai bị khoá 1 giây. Ai đủ 7 điểm trước thắng hiệp.
import { duel, Hub, T, icon } from './duel.js';
let GR = null; // chuyển sắc nền dựng một lần
let W = 360; const H = 600, GOAL = 7, SH = ['circle', 'square', 'tri', 'star', 'heart', 'drop'], CO = ['#7b68c8', '#e8536f', '#3fb47a', '#f2a93c', '#4a8fe0', '#352d5c'];
const P1K = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD'], P2K = ['KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL'];
const btn = (i, k) => { const x = W / 2 + ((k % 3) - 1) * Math.min(170, 108 * W / 360), y = H - 150 + ((k / 3) | 0) * 96; return i ? [W - x, H - y] : [x, y]; };
function shape(ctx, s, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath();
  if (s === 'circle') ctx.arc(x, y, r, 0, 7); else if (s === 'square') ctx.roundRect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.25);
  else if (s === 'tri') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); }
  else if (s === 'star') for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r * 1.05; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  else if (s === 'heart') { ctx.moveTo(x, y + r * 0.9); ctx.bezierCurveTo(x - r * 1.4, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.2, x, y + r * 0.9); }
  else { ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r, y + r * 0.1, x, y + r); ctx.quadraticCurveTo(x - r, y + r * 0.1, x, y - r); }
  ctx.closePath(); ctx.fill(); }
function deal(g) { const s = Math.floor(Math.random() * 6), c = Math.floor(Math.random() * 6); g.tgt = [s, c]; g.cnt++;
  for (let i = 0; i < 2; i++) { const opts = [[s, c]], used = new Set([s * 6 + c]); while (opts.length < 6) { const r = Math.random(); let o; if (r < 0.35) o = [s, Math.floor(Math.random() * 6)]; else if (r < 0.7) o = [Math.floor(Math.random() * 6), c]; else o = [Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)]; if (!used.has(o[0] * 6 + o[1])) { used.add(o[0] * 6 + o[1]); opts.push(o); } }
    for (let k = 5; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [opts[k], opts[j]] = [opts[j], opts[k]]; } g.b[i] = opts; }
  g.show = 0; g.ai = null; }
function pick(g, i, k, api) { if (g.lock[i] > 0 || g.show < 0.25 || g.done) return; const o = g.b[i][k]; if (!o) return; const [x, y] = btn(i, k);
  if (o[0] === g.tgt[0] && o[1] === g.tgt[1]) { g.sc[i]++; g.fx = { i, k, t: 0.3 }; api.P.burst(x, y, CO[o[1]], 16, 150, 0); api.sound.tone(880, 0.08, 'triangle', 0.08); if (api.cpu() && i === 0 && g.show < 0.7) Hub.unlock('eagle'); if (g.sc[i] >= GOAL) { g.done = true; if (api.cpu() && i === 0 && g.sc[1] === 0) Hub.unlock('perfect'); return api.point(i, g.sc[0] + ' – ' + g.sc[1]); } deal(g); }
  else { g.lock[i] = 1; api.sound.tone(160, 0.12, 'square', 0.06); Hub.vibrate && Hub.vibrate(30); } }
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  wide: 900, resize(w) { W = w; GR = null; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 2,
  hint: (m) => (m === 'duo' ? T('Chạm nút giống hình mẫu cả HÌNH lẫn MÀU · P1 Q W E / A S D · P2 U I O / J K L', 'Tap the button matching both SHAPE and COLOUR · P1 Q W E / A S D · P2 U I O / J K L') : T('Chạm nút giống hình mẫu cả HÌNH lẫn MÀU (phím Q W E / A S D)', 'Tap the button matching both SHAPE and COLOUR (keys Q W E / A S D)')),
  init: () => ({ b: [[], []], sc: [0, 0], lock: [0, 0], tgt: [0, 0], cnt: 0 }),
  round(g) { g.sc = [0, 0]; g.lock = [0, 0]; g.done = false; g.cnt = 0; deal(g); },
  net: { keys: Object.fromEntries(P1K.map((k, i) => [k, P2K[i]])) }, // [w25] online: khách bấm phím của P1
  key(c, g, api) { let k = P1K.indexOf(c); if (k >= 0) return pick(g, 0, k, api); if (!api.cpu()) { k = P2K.indexOf(c); if (k >= 0) pick(g, 1, k, api); } },
  update(dt, g, ctl, api) { g.lv = api.lv; g.show += dt; g.lock[0] -= dt; g.lock[1] -= dt; if (g.fx) { g.fx.t -= dt; if (g.fx.t <= 0) g.fx = null; }
    for (let i = 0; i < 2; i++) { const c = ctl[i]; if (c.tap) { for (let k = 0; k < 6; k++) { const [x, y] = btn(i, k); if (Math.abs(c.tap.x - x) < 50 && Math.abs(c.tap.y - y) < 44) { pick(g, i, k, api); break; } } } }
    if (api.cpu() && !g.done) { const lv = g.lv || 1; if (!g.ai) { const wrong = Math.random() < 0.16 - lv * 0.012; const k = wrong ? Math.floor(Math.random() * 6) : g.b[1].findIndex((o) => o[0] === g.tgt[0] && o[1] === g.tgt[1]); g.ai = { k, at: 1.6 - lv * 0.1 + Math.random() * (0.55 - lv * 0.03) }; } if (g.show > g.ai.at && g.lock[1] <= 0) { const k = g.ai.k; g.ai = { k: g.b[1].findIndex((o) => o[0] === g.tgt[0] && o[1] === g.tgt[1]), at: g.show + 1.1 }; pick(g, 1, k, api); } } },
  ai: () => ({ x: 0, y: 0, a: false }),
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    if (!GR) { const bg1 = ctx.createLinearGradient(0, H / 2, 0, H); bg1.addColorStop(0, '#e6defa'); bg1.addColorStop(1, '#d4c8f3'); const bg2 = ctx.createLinearGradient(0, 0, 0, H / 2); bg2.addColorStop(0, '#f7c6d4'); bg2.addColorStop(1, '#fbe2ea'); const glow = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 120); glow.addColorStop(0, 'rgba(255,255,255,.7)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); GR = [bg1, bg2, glow]; } ctx.fillStyle = GR[0]; ctx.fillRect(0, H / 2, W, H / 2); ctx.fillStyle = GR[1]; ctx.fillRect(0, 0, W, H / 2);
    ctx.globalAlpha = 0.12; for (let k = 0; k < 18; k++) shape(ctx, SH[k % 6], (k * 83) % W, (k * 149 + 20) % H, 10, '#fff'); ctx.globalAlpha = 1;
    ctx.fillStyle = GR[2]; ctx.fillRect(0, H / 2 - 120, W, 240);
    const pop = Math.max(0, 1 - g.show * 5); ctx.save(); ctx.shadowColor = 'rgba(53,45,92,.3)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(W / 2 - 60, H / 2 - 60, 120, 120, 26); ctx.fill(); ctx.restore(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(W / 2 - 60, H / 2 - 60, 120, 120, 26); ctx.stroke();
    shape(ctx, SH[g.tgt[0]], W / 2, H / 2 + 4, 34 * (1 + pop * 0.3), CO[g.tgt[1]]);
    for (let i = 0; i < 2; i++) { for (let k = 0; k < 6; k++) { const [x0, y] = btn(i, k), o = g.b[i][k]; if (!o) continue; const lock = g.lock[i] > 0, x = x0 + (lock && g.lock[i] > 0.6 ? Math.sin(t * 70) * 5 * (g.lock[i] - 0.6) / 0.4 : 0), hit = g.fx && g.fx.i === i && g.fx.k === k;
        const dy = (i ? -1 : 1) * (hit ? 0 : 4); ctx.fillStyle = i ? '#d98aa2' : '#a998d9'; ctx.beginPath(); ctx.roundRect(x - 46, y - 40 + dy, 92, 80, 18); ctx.fill(); ctx.fillStyle = hit ? '#fff2c9' : lock ? '#e6e1ee' : '#fff'; ctx.beginPath(); ctx.roundRect(x - 46, y - 40, 92, 80, 18); ctx.fill(); ctx.globalAlpha = lock ? 0.35 : 1; shape(ctx, SH[o[0]], x, y + 2, 24, CO[o[1]]); ctx.globalAlpha = 1; if (lock) { ctx.strokeStyle = 'rgba(232,83,111,.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.max(0, g.lock[i])); ctx.stroke(); ctx.lineCap = 'butt'; } if (lock && k === 4) icon(ctx, 'lock', x, y + (i ? 40 : -40) * 0 , 12, { c: '#8a83a8' }); }
      ctx.save(); ctx.translate(W / 2, i ? 110 : H - 110 + 6); if (i) ctx.rotate(Math.PI); ctx.font = '900 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = i ? '#b8384f' : '#4a3a9a'; ctx.fillText('●'.repeat(g.sc[i]) + '○'.repeat(Math.max(0, GOAL - g.sc[i])), 0, -110 + (i ? 0 : 0)); ctx.restore(); }
  }
});
