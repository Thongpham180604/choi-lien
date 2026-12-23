// Pháo Binh Đồi – hai xe pháo trên đồi, thay phiên chỉnh góc, lực và chọn đạn. Tính cả gió! Nổ làm sập đất, xe trượt theo. Ai cạn máu trước là thua.
import { turns, Hub, T, text, COLS } from './turns.js';
let W = 400; const H = 440, GRV = 380, HP = 150;
const WEAP = [['💣', 'Thường', 'Shell', 30, 26, 99], ['🔱', 'Ba nòng', 'Triple', 15, 18, 2], ['⛏️', 'Đào đất', 'Digger', 16, 44, 2], ['☄️', 'Hạng nặng', 'Heavy', 50, 32, 1]];
function terrain(seed) { let s = seed; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280); const a = [r() * 6, r() * 6, r() * 6], h = new Float32Array(W); const mid = 0.5 + r() * 0.25;
  for (let x = 0; x < W; x++) { const u = x / W; h[x] = H - (110 + Math.sin(u * 3.1 + a[0]) * 40 + Math.sin(u * 7.3 + a[1]) * 18 + Math.sin(u * 13 + a[2]) * 6 + Math.exp(-((u - mid) ** 2) / 0.02) * 90); } return h; }
const ground = (g, x) => g.h[Math.max(0, Math.min(W - 1, Math.round(x)))];
function boom(g, x, y, r) { for (let k = Math.max(0, Math.floor(x - r)); k <= Math.min(W - 1, Math.ceil(x + r)); k++) { const dy = Math.sqrt(Math.max(0, r * r - (k - x) ** 2)); if (g.h[k] < y + dy) g.h[k] = Math.max(g.h[k], Math.min(H - 6, y + dy)); } }
function muzzle(g, i, ang) { const t = g.tk[i]; return [t.x + Math.cos(ang) * 18, t.y - 12 + Math.sin(ang) * 18]; }
function path(g, i, ang, pow, wind, cb) { let [x, y] = muzzle(g, i, ang); const sp = 200 + pow * 520; let vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp; for (let k = 0; k < 1500; k++) { const dt = 1 / 120; vx += wind * dt; vy += GRV * dt; x += vx * dt; y += vy * dt; if (cb && cb(x, y, k)) return [x, y]; if (x < -40 || x > W + 40 || y > H) return [x, y, true]; if (x >= 0 && x < W && y >= ground(g, x)) return [x, y]; for (const j of [0, 1]) { const t = g.tk[j]; if (k > 6 && Math.hypot(t.x - x, t.y - 6 - y) < 13) return [x, y]; } } return [x, y, true]; }
let G;
// Gợi ý ngắm dạng nhãn nổi phía trên vòng/túi (không đè lên vật ném như dòng chữ sát đáy cũ)
function aimTip(ctx, t, A, W, H) { if (A.state !== 'aim' || !A.human() || A.dragging || t % 6 >= 3) return; const hs = T('Kéo lùi để ngắm & lấy lực · thả tay (hoặc Space)', 'Pull back to aim & power · release (or Space)');
  ctx.font = '800 11px ' + FONTX; const hw = Math.min(W - 16, ctx.measureText(hs).width + 24), a = Math.min(1, (t % 6) * 3, (3 - t % 6) * 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(43,33,72,.8)'; ctx.beginPath(); ctx.roundRect(W / 2 - hw / 2, H - 96, hw, 24, 12); ctx.fill(); text(ctx, hs, W / 2, H - 80, 11, '#fff', 'center', 800); ctx.globalAlpha = 1; }
const FONTX = '"Be Vietnam Pro",system-ui,sans-serif';
turns({
  wide: 800, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  aimHint: false,
  W, H, aimMode: 'pull', pull: 140, angSpeed: 0.8, touchLift: 0,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => { const g = (G = { h: terrain((Math.random() * 99999) | 0), tk: [{ x: 50 + Math.random() * 30, hp: HP, y: 0 }, { x: W - 50 - Math.random() * 30, hp: HP, y: 0 }], wind: 0, shells: [], ammo: [WEAP.map((w) => w[5]), WEAP.map((w) => w[5])], wsel: [0, 0], ang: [-0.8, -Math.PI + 0.8], fx: [], hitN: [0, 0] }); for (const t of g.tk) t.y = ground(g, t.x); return g; },
  aim0: (g, i) => ({ ang: g.ang[i], pow: g.pow ? g.pow[i] : 0.6 }),
  clamp(a, g, i) { if (i === 0) a.ang = Math.max(-Math.PI / 2 - 0.25, Math.min(-0.02, a.ang)); else { if (a.ang > 0) a.ang -= Math.PI * 2; a.ang = Math.max(-Math.PI + 0.02, Math.min(-Math.PI / 2 + 0.25, a.ang)); } },
  start(g, i) { g.wind = Math.round((Math.random() * 2 - 1) * 60); },
  tapAt(x, y, g, A) { const B = wbar(A); if (y > H - 6 - 32 * B.s - 8) { const k = Math.floor((x - B.x0) / (56 * B.s)); if (k >= 0 && k < 4 && g.ammo[A.cur][k] > 0) { g.wsel[A.cur] = k; Hub.sound.tone(620, 0.05, 'sine', 0.05); } return true; } return false; },
  key(c, g, A) { const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(c); if (k >= 0 && A.state === 'aim' && A.human() && g.ammo[A.cur][k] > 0) g.wsel[A.cur] = k; },
  score: (g) => g.tk.map((t) => Math.max(0, Math.round(t.hp)) + ' HP'),
  status: (g, A) => (A.state === 'ready' ? T('Tính gió · chọn đạn ở dưới (1–4)', 'Mind the wind · pick ammo below (1–4)') : (g.wind ? (g.wind < 0 ? '◀ ' : '') + T('Gió ', 'Wind ') + Math.abs(g.wind) + (g.wind > 0 ? ' ▶' : '') : T('Lặng gió', 'Calm'))),
  fire(g, i, a) { g.ang[i] = a.ang; (g.pow ||= [0.6, 0.6])[i] = a.pow; const w = g.wsel[i]; if (WEAP[w][5] < 99) g.ammo[i][w]--; const sp = 200 + a.pow * 520, [mx, my] = muzzle(g, i, a.ang); const angs = w === 1 ? [a.ang - 0.06, a.ang, a.ang + 0.06] : [a.ang];
    g.shells = angs.map((an) => ({ x: mx, y: my, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, w, trail: [], live: true, k: 0 })); if (g.ammo[i][w] <= 0) g.wsel[i] = 0; Hub.sound.tone(90, 0.25, 'sawtooth', 0.12); g.dmgTurn = 0; g.settleT = 0; },
  update(dt, g, A) { for (const s of g.shells) if (s.live) { const n = 3; for (let k = 0; k < n && s.live; k++) { const h = dt / n; s.vx += g.wind * h; s.vy += GRV * h; s.x += s.vx * h; s.y += s.vy * h; s.k++; if (s.k % 2 === 0) s.trail.push([s.x, s.y]);
        let hit = s.x >= 0 && s.x < W && s.y >= ground(g, s.x); for (const t of g.tk) if (s.k > 18 && Math.hypot(t.x - s.x, t.y - 6 - s.y) < 13) hit = true;
        if (s.x < -60 || s.x > W + 60 || s.y > H + 20) s.live = false;
        if (hit) { s.live = false; const [, , , dmg, r] = WEAP[s.w]; boom(g, s.x, s.y, r); g.fx.push({ x: s.x, y: s.y, r, t: 0 }); A.P.burst(s.x, s.y, '#f2a65a', 24, 160, 0); Hub.sound.tone(70, 0.35, 'sawtooth', 0.15);
          g.tk.forEach((t, j) => { const d = Math.hypot(t.x - s.x, t.y - 6 - s.y); if (d < r + 12) { const v = Math.round(dmg * (1 - Math.max(0, d - 8) / (r + 12)) + (d < 14 ? 6 : 0)); t.hp -= v; t.flash = 0.5; t.dmg = v; if (j !== A.cur) g.dmgTurn += v; } }); } } }
    for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 0.6);
    let fall = false; for (const t of g.tk) { const gy = ground(g, t.x); if (t.y < gy - 0.5) { t.y = Math.min(gy, t.y + 160 * dt); fall = true; } else t.y = gy; if (t.flash) t.flash = Math.max(0, t.flash - dt); }
    if (g.shells.some((s) => s.live) || fall) return false; g.settleT += dt; return g.settleT > 0.5; },
  settle(g, i, A) { const humanT = !A.cpu() || i === 0; g.shells = []; if (humanT && g.dmgTurn >= 45) Hub.unlock('direct'); if (g.dmgTurn > 0) g.hitN[i]++;
    const dead = g.tk.map((t) => t.hp <= 0); if (dead[0] || dead[1]) { const w = dead[0] && dead[1] ? -1 : dead[0] ? 1 : 0; if (w >= 0 && humanT && w === i && g.tk[i].hp >= HP) Hub.unlock('flawless'); return A.end(w, [g.tk.map((t) => Math.max(0, t.hp) + ' HP').join(' – ')]); }
    A.next(1 - i, g.dmgTurn ? '-' + g.dmgTurn + ' HP' : T('Trượt!', 'Miss!'), ''); },
  ai(g, i, A) { const tg = g.tk[1 - i]; let best = null, bd = 1e9; const s = i === 0 ? 1 : -1;
    for (let a = 0.15; a <= 1.35; a += 0.05) for (let p = 0.25; p <= 1.001; p += 0.025) { const ang = i === 0 ? -a : -Math.PI + a; const [x, y, miss] = path(g, i, ang, p, g.wind); if (miss) continue; const d = Math.hypot(x - tg.x, y - tg.y + 6) + (Math.hypot(x - g.tk[i].x, y - g.tk[i].y) < 40 ? 500 : 0); if (d < bd) { bd = d; best = { ang, pow: p }; } }
    const am = g.ammo[i]; g.wsel[i] = am[3] && tg.hp > 30 && bd < 30 ? 3 : am[1] && bd < 50 && Math.random() < 0.5 ? 1 : am[2] && tg.hp < 25 ? 2 : 0; return best || { ang: i ? -Math.PI + 0.8 : -0.8, pow: 0.6 }; },
  aiErr: () => ({ ang: 0.035, pow: 0.03 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) { this.drawBody(ctx, g, t, A); aimTip(ctx, t, A, W, H); },
  drawBody(ctx, g, t, A) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#d7ecff'); sky.addColorStop(1, '#fbeffa'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 4; k++) { const x = ((k * 140 + t * g.wind * 0.3) % (W + 120) + W + 120) % (W + 120) - 60; ctx.beginPath(); ctx.ellipse(x, 60 + k * 18, 34, 10, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#8fcf8a'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x < W; x += 2) ctx.lineTo(x, g.h[x]); ctx.lineTo(W, H); ctx.fill(); ctx.strokeStyle = '#5fa85a'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x < W; x += 2) x ? ctx.lineTo(x, g.h[x]) : ctx.moveTo(x, g.h[x]); ctx.stroke();
    ctx.fillStyle = '#c9a77a'; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x < W; x += 2) ctx.lineTo(x, g.h[x] + 18); ctx.lineTo(W, H); ctx.fill(); ctx.globalAlpha = 1;
    g.tk.forEach((tk, j) => { const ang = A.state === 'aim' && A.cur === j ? A.aim.ang : g.ang[j]; ctx.save(); ctx.translate(tk.x, tk.y); ctx.strokeStyle = '#4a4170'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(Math.cos(ang) * 18, -12 + Math.sin(ang) * 18); ctx.stroke(); ctx.lineCap = 'butt'; ctx.fillStyle = tk.flash ? '#fff' : COLS[j]; ctx.beginPath(); ctx.arc(0, -11, 8, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.roundRect(-14, -10, 28, 9, 4); ctx.fill(); ctx.fillStyle = '#4a4170'; ctx.beginPath(); ctx.roundRect(-15, -3, 30, 6, 3); ctx.fill(); ctx.restore();
      const hp = Math.max(0, tk.hp) / HP; ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.fillRect(tk.x - 16, tk.y - 34, 32, 5); ctx.fillStyle = hp > 0.5 ? '#3fb47a' : hp > 0.25 ? '#f2c14e' : '#e8536f'; ctx.fillRect(tk.x - 16, tk.y - 34, 32 * hp, 5); if (tk.flash && tk.dmg) text(ctx, '-' + tk.dmg, tk.x, tk.y - 40 - (0.5 - tk.flash) * 30, 14, '#e8536f', 'center', 900); });
    for (const s of g.shells) { ctx.fillStyle = 'rgba(53,45,92,.25)'; for (const [x, y] of s.trail.slice(-30)) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill(); } if (s.live) { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(s.x, s.y, s.w === 3 ? 5 : 3.5, 0, 7); ctx.fill(); } }
    for (const f of g.fx) { ctx.fillStyle = 'rgba(242,166,90,' + (0.7 - f.t) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.5 + f.t), 0, 7); ctx.fill(); }
    if (A.state === 'aim') { const a = A.aim; ctx.fillStyle = COLS[A.cur]; let n = 0; path(g, A.cur, a.ang, a.pow, 0, (x, y, k) => { if (k % 6 === 0) { ctx.globalAlpha = 0.7 - n / 14; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill(); n++; } return k > 40; }); ctx.globalAlpha = 1;
      text(ctx, Math.round(Math.abs(A.cur === 0 ? -a.ang : Math.PI + a.ang) * 180 / Math.PI) + '° · ' + Math.round(a.pow * 100) + '%', g.tk[A.cur].x, g.tk[A.cur].y - 46, 12, COLS[A.cur], 'center', 900);
      if (A.human()) { const B = wbar(A); ctx.save(); ctx.translate(W / 2, H - 4); ctx.scale(B.s, B.s); ctx.translate(-W / 2, -(H - 4)); } if (A.human()) WEAP.forEach((w, k) => { const x = W / 2 - 112 + k * 56, y = H - 36, on = g.wsel[A.cur] === k, n = g.ammo[A.cur][k]; ctx.globalAlpha = n > 0 ? 1 : 0.35; ctx.fillStyle = on ? COLS[A.cur] : 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.roundRect(x + 2, y, 52, 32, 9); ctx.fill(); wicon(ctx, k, x + 15, y + 16, on ? '#fff' : '#352d5c'); text(ctx, n >= 99 ? '∞' : '×' + n, x + 38, y + 14, 10, on ? '#fff' : '#352d5c', 'center', 900); text(ctx, T(w[1], w[2]), x + 38, y + 27, 7.5, on ? '#fff' : '#655e85', 'center', 800); ctx.globalAlpha = 1; }); if (A.human()) ctx.restore(); }
  }
});

// Biểu tượng đạn vẽ tay: thường, ba nòng, đào đất, hạng nặng
// [w27] thanh chọn đạn phóng to trên màn nhỏ (nút ≥ ~40 px, vùng chạm cao hơn nút)
function wbar(A) { const s = Math.max(1, Math.min(1.35, 46 / (32 * (A.pxs || 1)))); return { s, x0: W / 2 - 112 * s }; }
function wicon(ctx, k, x, y, c) { ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.lineCap = 'round';
  if (k === 0) { ctx.beginPath(); ctx.arc(x, y + 1, 5.5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 3, y - 4); ctx.quadraticCurveTo(x + 6, y - 9, x + 9, y - 7); ctx.stroke(); }
  else if (k === 1) { for (const d of [-1, 0, 1]) { ctx.beginPath(); ctx.arc(x + d * 6, y + 3 - (d ? 0 : 5), 3, 0, 7); ctx.fill(); } }
  else if (k === 2) { ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y - 6); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill(); ctx.fillRect(x - 1.5, y - 10, 3, 5); }
  else { ctx.beginPath(); ctx.arc(x, y + 2, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.moveTo(x - 5, y - 4); ctx.quadraticCurveTo(x - 7, y - 11, x - 2, y - 12); ctx.quadraticCurveTo(x, y - 7, x + 4, y - 11); ctx.quadraticCurveTo(x + 7, y - 6, x + 5, y - 3); ctx.fill(); }
  ctx.lineCap = 'butt'; }
